import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FACTION_SINGULAR, ROLE_INFO } from '../../../game/roles';
import {
  availableAbilityUser,
  availableShooters,
  countVotes,
  dictatorAlive,
  eligibleDeputies,
  findPlayer,
  nextAliveAfter,
  resolveShots,
  termLimited,
} from '../../../game/rules';
import { timerExpired } from '../../../game/timer';
import { describeAction } from '../../../game/reducer';
import type { ActionKind, GameState, Player, PlayerId, Vote } from '../../../game/types';
import { FACTION_COLORS } from '../ui/game-ui';
import { useHost } from './HostApp';
import { HostTopBar, formatClock } from './HostTopBar';
import { ConfirmModal } from './modals';

const MASK = '• • • • •';

/** Co się stanie po „Zakończ głosowanie” – ta sama logika co w reducerze. */
function forecast(s: GameState) {
  const protect = s.actions.find((a) => a.kind === 'protect');
  const protectorId = protect?.actorId ?? s.roundUsage.protectorId;
  const protectedId = protect?.targetId ?? s.roundUsage.protectedId;
  const effective = protectorId && findPlayer(s.players, protectorId)?.alive ? protectedId : null;
  const shots = resolveShots(s.actions, effective, s.players);
  const count = countVotes(s.votes, s.players, shots.killed);
  const leaderKilled = !!s.leaderId && shots.killed.includes(s.leaderId);
  const deputyKilled = !!s.deputyId && shots.killed.includes(s.deputyId);
  return { shots, count, leaderKilled, deputyKilled, protectedId: effective };
}

export function HostPanel() {
  const { state } = useHost();
  const [hidden, setHidden] = useState(false);
  const fc = useMemo(() => forecast(state), [state]);

  return (
    <div style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <HostTopBar hidden={hidden} setHidden={setHidden} />
        <PhaseBanner />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
          <PlayersTable hidden={hidden} fc={fc} />
          <div style={{ flex: '1 1 400px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <VotePanel hidden={hidden} fc={fc} />
            <ActionsPanel hidden={hidden} />
            <AgendaPanel hidden={hidden} />
            <LogPanel hidden={hidden} />
          </div>
        </div>
      </div>
      <TimeoutPrompt />
    </div>
  );
}

/** Krótka instrukcja, co host robi teraz. */
function PhaseBanner() {
  const { state, cmd } = useHost();
  const leader = findPlayer(state.players, state.leaderId)?.name ?? '—';
  let text = '';
  if (state.phase === 'nomination') text = `${leader} (lider) wskazuje zastępcę w Pokoju Gry – kliknij wybranego gracza w tabeli.`;
  if (state.phase === 'voting') text = 'Gracze przychodzą pojedynczo: zapisz głos Za / Przeciw i zgłoszone akcje specjalne. Na koniec „Zakończ głosowanie”.';
  if (state.phase === 'agenda')
    text = state.agendaRandom
      ? 'Losowa agenda: odkryj wierzchnią kartę talii i kliknij wynik w panelu Agenda.'
      : 'Lider dostaje 3 karty, odrzuca 1, zastępca wybiera 1 z 2. Kliknij uchwaloną agendę w panelu Agenda.';
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '10px 16px', borderRadius: 12, background: 'var(--gold-bg)', color: 'var(--gold-text)', fontSize: 15 }}>
      <span>{text}</span>
      {state.phase === 'nomination' && (
        <button type="button" className="btn" onClick={() => cmd({ type: 'PASS_LEADERSHIP' })}>
          Przekaż rolę lidera dalej
        </button>
      )}
    </div>
  );
}

const pill = (on: boolean, bg: string, fg: string): CSSProperties =>
  on
    ? { height: 36, padding: '0 12px', borderRadius: 6, fontSize: 13, border: 'none', background: bg, color: fg, fontWeight: 600 }
    : { height: 36, padding: '0 12px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-4)' };

function PlayersTable({ hidden, fc }: { hidden: boolean; fc: ReturnType<typeof forecast> }) {
  const { state, cmd } = useHost();
  const nominating = state.phase === 'nomination';
  const voting = state.phase === 'voting';
  const eligible = eligibleDeputies(state.players, state.leaderId, state.lastGovernment);
  const limited = termLimited(state.players, state.lastGovernment);
  const shotTargets = new Set(state.actions.filter((a) => a.kind === 'shot').map((a) => a.targetId));
  const name = (id: PlayerId | null) => findPlayer(state.players, id)?.name ?? '—';
  const cols = '140px 160px 1fr 130px';

  const status = (p: Player): { text: string; color: string } => {
    if (!p.alive) return { text: 'Wyeliminowany', color: 'var(--text-3)' };
    if (voting && !hidden && shotTargets.has(p.id)) return { text: fc.shots.saved.includes(p.id) ? 'Cel (chroniony)' : 'Cel strzału', color: 'var(--kom-ink)' };
    if (p.id === state.leaderId) return { text: 'Lider', color: 'var(--gold)' };
    if (p.id === state.deputyId) return { text: 'Zastępca', color: 'var(--gold)' };
    return { text: 'Żyje', color: 'var(--text-3)' };
  };

  return (
    <div className="panel" style={{ flex: '999 1 560px', minWidth: 0 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <div className="panel-title">{voting ? 'Gracze i głosy' : nominating ? 'Gracze · wybór zastępcy' : 'Gracze'}</div>
        <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
          Lider: {name(state.leaderId)} · Zastępca: {state.deputyId ? name(state.deputyId) : '—'}
        </div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: 620, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 12, padding: '8px 10px', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-4)', borderBottom: '1px solid var(--divider)' }}>
            <span>Gracz</span>
            <span>Rola (tajna)</span>
            <span>{voting ? 'Głos' : nominating ? 'Zastępca' : ''}</span>
            <span>Status</span>
          </div>
          {state.players.map((p) => {
            const info = p.role ? ROLE_INFO[p.role] : null;
            const st = status(p);
            const canPick = nominating && p.alive && p.id !== state.leaderId && eligible.includes(p.id);
            const isLimited = nominating && p.alive && p.id !== state.leaderId && !eligible.includes(p.id) && limited.includes(p.id);
            const v: Vote | undefined = state.votes[p.id];
            return (
              <div
                key={p.id}
                onClick={canPick ? () => cmd({ type: 'NOMINATE_DEPUTY', deputyId: p.id }) : undefined}
                role={canPick ? 'button' : undefined}
                tabIndex={canPick ? 0 : undefined}
                onKeyDown={canPick ? (e) => (e.key === 'Enter' || e.key === ' ') && cmd({ type: 'NOMINATE_DEPUTY', deputyId: p.id }) : undefined}
                className={canPick ? 'row-pick' : undefined}
                style={{
                  display: 'grid',
                  gridTemplateColumns: cols,
                  gap: 12,
                  alignItems: 'center',
                  minHeight: 48,
                  padding: '6px 10px',
                  borderBottom: '1px solid var(--row-divider)',
                  opacity: !p.alive ? 0.45 : nominating && !canPick && p.id !== state.leaderId ? 0.5 : 1,
                  cursor: canPick ? 'pointer' : undefined,
                  background: p.id === state.leaderId || p.id === state.deputyId ? 'rgba(46,42,28,0.6)' : undefined,
                  borderRadius: 6,
                }}
              >
                <span style={{ fontSize: 15, textDecoration: p.alive ? undefined : 'line-through', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                <span style={{ fontSize: 14, color: hidden ? 'var(--text-4)' : info ? FACTION_COLORS[info.faction].light : 'var(--text-4)' }}>
                  {hidden ? MASK : (info?.name ?? '—')}
                </span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {voting && p.alive && (
                    <>
                      <button type="button" style={pill(v === 'za', 'var(--ok)', '#E8F7EC')} onClick={() => cmd({ type: 'CAST_VOTE', playerId: p.id, vote: 'za' })}>
                        Za
                      </button>
                      <button type="button" style={pill(v === 'przeciw', 'var(--kom-strong)', '#FCE9E7')} onClick={() => cmd({ type: 'CAST_VOTE', playerId: p.id, vote: 'przeciw' })}>
                        Przeciw
                      </button>
                      <button type="button" style={pill(v === undefined, '#4A4A52', 'var(--text)')} onClick={() => cmd({ type: 'CAST_VOTE', playerId: p.id, vote: null })}>
                        Brak
                      </button>
                    </>
                  )}
                  {canPick && <span style={{ fontSize: 13, color: 'var(--gold)' }}>Wybierz na zastępcę →</span>}
                  {isLimited && <span style={{ fontSize: 13, color: 'var(--text-4)' }}>ograniczenie kadencji</span>}
                </div>
                <span style={{ fontSize: 13, color: st.color }}>{st.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function VotePanel({ hidden, fc }: { hidden: boolean; fc: ReturnType<typeof forecast> }) {
  const { state, cmd } = useHost();
  const voting = state.phase === 'voting';
  const [confirm, setConfirm] = useState(false);
  const name = (id: PlayerId | null) => findPlayer(state.players, id)?.name ?? '—';
  const c = voting ? fc.count : null;
  const last = state.announcement?.kind === 'vote' ? state.announcement : null;

  const notes: string[] = [];
  if (voting && !hidden) {
    for (const id of fc.shots.killed) {
      if (state.votes[id]) notes.push(`Unieważniony zostanie głos: ${name(id)} (zgłoszony strzał).`);
    }
    for (const id of fc.shots.saved) notes.push(`Strzał w: ${name(id)} zostanie zablokowany przez Doktora.`);
    if (fc.leaderKilled) notes.push('Strzał w lidera – głosowanie zostanie unieważnione, rola lidera przejdzie dalej.');
    else if (fc.deputyKilled) notes.push('Strzał w zastępcę – głosowanie zostanie unieważnione, lider wybierze nowego zastępcę.');
  }

  let prognosis = '';
  let progColor = 'var(--text-2)';
  if (c) {
    if (!hidden && (fc.leaderKilled || fc.deputyKilled)) {
      prognosis = 'Prognoza: głosowanie unieważnione';
      progColor = 'var(--gold)';
    } else if (c.accepted) {
      prognosis = `Prognoza: przechodzi (${c.za} : ${c.przeciw})`;
      progColor = 'var(--ok-light)';
    } else {
      prognosis = `Prognoza: odrzucone (${c.za} : ${c.przeciw})${state.rejections >= 1 ? ' → losowa agenda' : ''}`;
      progColor = 'var(--kom-ink)';
    }
    if (hidden) prognosis = prognosis.replace(/\(.*\)/, '').trim();
  }

  return (
    <div className="panel">
      <div className="panel-title">Wynik głosowania</div>
      {c ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            <Stat label="Za" value={c.za} bg="var(--ok-bg)" color="var(--ok-light)" />
            <Stat label="Przeciw" value={c.przeciw} bg="var(--kom-bg)" color="var(--kom-ink)" />
            <Stat label="Nieważne" value={c.invalid} bg="var(--surface-2)" color="var(--text-2)" />
          </div>
          <div style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {notes.map((n) => (
              <span key={n}>{n}</span>
            ))}
            <span style={{ color: 'var(--text-3)' }}>Brak głosu = nieważny. Remis oznacza odrzucenie.</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, color: progColor }}>{prognosis}</span>
            <button type="button" className="btn btn-gold" onClick={() => setConfirm(true)}>
              Zakończ głosowanie
            </button>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.5 }}>
          {last ? (
            <>
              Ostatnie głosowanie:{' '}
              <strong style={{ color: last.annulled ? 'var(--gold)' : last.accepted ? 'var(--ok-light)' : 'var(--kom-ink)' }}>
                {last.annulled ? 'unieważnione' : last.accepted ? 'przyjęte' : 'odrzucone'}
              </strong>{' '}
              (Za {last.za} : Przeciw {last.przeciw})
              {last.eliminated.length > 0 && <> · wyeliminowano: {last.eliminated.map(name).join(', ')}</>}
            </>
          ) : (
            'Głosowanie zacznie się po wyborze zastępcy.'
          )}
        </div>
      )}
      {confirm && (
        <ConfirmModal
          title="Zakończyć głosowanie?"
          text={
            <>
              Aplikacja rozstrzygnie akcje specjalne (ochrona → strzały), unieważni głosy zabitych, policzy wynik i opublikuje go na Zegarze.
              {c && c.invalid > 0 && (
                <>
                  <br />
                  <span style={{ color: 'var(--gold)' }}>Nieważnych głosów: {c.invalid}.</span>
                </>
              )}
            </>
          }
          confirm="Zakończ głosowanie"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            cmd({ type: 'END_VOTING' });
          }}
        />
      )}
    </div>
  );
}

function Stat({ label, value, bg, color }: { label: string; value: number; bg: string; color: string }) {
  return (
    <div style={{ background: bg, borderRadius: 10, padding: '10px 12px' }}>
      <div style={{ fontSize: 12, color, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 34 }}>{value}</div>
    </div>
  );
}

function ActionsPanel({ hidden }: { hidden: boolean }) {
  const { state, cmd } = useHost();
  const voting = state.phase === 'voting';
  const name = (id: PlayerId | null) => findPlayer(state.players, id)?.name ?? '—';
  const alive = state.players.filter((p) => p.alive);
  const shooters = availableShooters(state);
  const doctors = availableAbilityUser(state, 'protect');
  const detectives = availableAbilityUser(state, 'check');

  const [shooter, setShooter] = useState('');
  const [shotTarget, setShotTarget] = useState('');
  const [protTarget, setProtTarget] = useState('');
  const [checkTarget, setCheckTarget] = useState('');

  // Reset wyborów, gdy lista dostępnych się zmieni.
  useEffect(() => {
    if (shooter && !shooters.some((s) => s.playerId === shooter)) setShooter('');
  }, [shooters, shooter]);
  useEffect(() => {
    setShotTarget('');
    setProtTarget('');
    setCheckTarget('');
  }, [state.phase, state.round]);

  const report = (kind: ActionKind, actorId: string, targetId: string, reset: () => void) => {
    cmd({ type: 'REPORT_ACTION', kind, actorId, targetId });
    reset();
  };

  const roleName = (id: string) => {
    const r = findPlayer(state.players, id)?.role;
    return r ? ROLE_INFO[r].name : '';
  };

  const doctorStatus = () => {
    const doc = state.players.find((p) => p.role === 'doktor');
    if (!doc) return 'Brak Doktora w grze.';
    if (!doc.alive) return 'Doktor nie żyje.';
    if (state.roundUsage.protectedId) return `Doktor chroni w tej rundzie: ${name(state.roundUsage.protectedId)}.`;
    if (state.actions.some((a) => a.kind === 'protect')) return 'Ochrona zgłoszona (lista poniżej).';
    return '';
  };
  const detectiveStatus = () => {
    const det = state.players.find((p) => p.role === 'detektyw');
    if (!det) return 'Brak Detektywa w grze.';
    if (!det.alive) return 'Detektyw nie żyje.';
    if (state.roundUsage.detectiveChecked || state.actions.some((a) => a.kind === 'check')) return 'Detektyw już sprawdzał w tej rundzie.';
    return '';
  };

  const disabledNote =
    state.phase === 'agenda'
      ? 'W fazie Agendy nie wolno zgłaszać akcji specjalnych.'
      : 'Aktywne tylko w fazie Głosowania.';

  return (
    <div className="panel">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <div className="panel-title">Strzały i umiejętności</div>
        <span className="hint">ogłaszane po głosowaniu</span>
      </div>
      {hidden ? (
        <div style={{ fontSize: 14, color: 'var(--text-4)', padding: '18px 0', textAlign: 'center' }}>Tajne dane ukryte</div>
      ) : !voting ? (
        <div style={{ fontSize: 14, color: 'var(--text-3)' }}>{disabledNote}</div>
      ) : (
        <>
          {/* Strzał */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <label className="field">
              Strzelec
              <select className="select" value={shooter} onChange={(e) => setShooter(e.target.value)}>
                <option value="">{shooters.length ? 'Wybierz strzelca…' : 'Nikt nie ma strzału'}</option>
                {shooters.map((s) => (
                  <option key={s.playerId} value={s.playerId}>
                    {name(s.playerId)} · {roleName(s.playerId)} ({s.label})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Cel
              <select className="select" value={shotTarget} onChange={(e) => setShotTarget(e.target.value)}>
                <option value="">Wybierz gracza…</option>
                {alive.filter((p) => p.id !== shooter).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button type="button" className="btn btn-outline-red" disabled={!shooter || !shotTarget} onClick={() => report('shot', shooter, shotTarget, () => { setShooter(''); setShotTarget(''); })}>
            Zgłoś strzał
          </button>

          {/* Doktor i Detektyw */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, borderTop: '1px solid var(--divider)', paddingTop: 12 }}>
            <AbilityBox
              title={`Doktor chroni${doctors[0] ? ` (${name(doctors[0])})` : ''}`}
              status={doctorStatus()}
              enabled={doctors.length > 0}
              options={alive}
              value={protTarget}
              onChange={setProtTarget}
              button="Chroń"
              color="var(--ok-light)"
              onSubmit={() => report('protect', doctors[0], protTarget, () => setProtTarget(''))}
            />
            <AbilityBox
              title={`Detektyw sprawdza${detectives[0] ? ` (${name(detectives[0])})` : ''}`}
              status={detectiveStatus()}
              enabled={detectives.length > 0}
              options={alive.filter((p) => p.id !== detectives[0])}
              value={checkTarget}
              onChange={setCheckTarget}
              button="Sprawdź"
              color="var(--dem-light)"
              onSubmit={() => report('check', detectives[0], checkTarget, () => setCheckTarget(''))}
            />
          </div>

          {/* Zgłoszenia */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--divider)', paddingTop: 12, fontSize: 14 }}>
            {state.actions.length === 0 && <span style={{ color: 'var(--text-4)' }}>Brak zgłoszeń w tym głosowaniu.</span>}
            {state.actions.map((a) => {
              const res = a.kind === 'check' && a.checkResult ? a.checkResult : null;
              return (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span>{describeAction(state, a)}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
                    {a.kind === 'shot' && <span style={{ color: 'var(--kom-ink)' }}>strzał · oczekuje</span>}
                    {a.kind === 'protect' && <span style={{ color: 'var(--ok-light)' }}>ochrona</span>}
                    {res && (
                      <span style={{ color: FACTION_COLORS[res].light, fontWeight: 600, fontSize: 15 }}>wynik: {FACTION_SINGULAR[res]}</span>
                    )}
                    <button type="button" className="btn btn-ghost" style={{ minHeight: 36, padding: '0 8px', fontSize: 13 }} onClick={() => cmd({ type: 'WITHDRAW_ACTION', actionId: a.id })}>
                      Usuń
                    </button>
                  </span>
                </div>
              );
            })}
            <div className="hint">Dyktator zawsze wychodzi Detektywowi jako Demokrata.</div>
          </div>
        </>
      )}
    </div>
  );
}

function AbilityBox(props: {
  title: string;
  status: string;
  enabled: boolean;
  options: Player[];
  value: string;
  onChange: (v: string) => void;
  button: string;
  color: string;
  onSubmit: () => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 12, color: props.color }}>{props.title}</span>
      {props.enabled ? (
        <div style={{ display: 'flex', gap: 6 }}>
          <select className="select" style={{ flex: 1 }} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
            <option value="">Gracz…</option>
            {props.options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn" disabled={!props.value} onClick={props.onSubmit}>
            {props.button}
          </button>
        </div>
      ) : (
        <span style={{ fontSize: 13, color: 'var(--text-4)', minHeight: 44, display: 'flex', alignItems: 'center' }}>{props.status}</span>
      )}
      {props.enabled && props.status && <span className="hint">{props.status}</span>}
    </div>
  );
}

function AgendaPanel({ hidden }: { hidden: boolean }) {
  const { state, cmd } = useHost();
  const active = state.phase === 'agenda';
  const dAlive = dictatorAlive(state.players);
  const [pending, setPending] = useState<'dem' | 'kom' | null>(null);
  return (
    <div className="panel" style={active ? { outline: '2px solid var(--gold)', outlineOffset: -2 } : undefined}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div className="panel-title">Agenda</div>
        <span className="hint">{active && state.agendaRandom ? 'losowa – wierzchnia karta talii' : 'aktywne w fazie Agenda'}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, opacity: active ? 1 : 0.55 }}>
        <button type="button" disabled={!active} onClick={() => setPending('dem')} style={{ height: 52, borderRadius: 8, border: '2px solid var(--dem)', background: 'var(--dem-bg)', color: 'var(--dem-ink)', fontSize: 15, fontWeight: 600 }}>
          Uchwalono demokratyczną
        </button>
        <button type="button" disabled={!active} onClick={() => setPending('kom')} style={{ height: 52, borderRadius: 8, border: '2px solid var(--kom)', background: 'var(--kom-bg)', color: 'var(--kom-ink)', fontSize: 15, fontWeight: 600 }}>
          Uchwalono komunistyczną
        </button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 14, color: 'var(--text-2)' }}>
        <span>
          Demokraci <strong style={{ color: 'var(--dem-light)' }}>{state.agendas.dem} / 5</strong>
        </span>
        <span>
          Komuniści <strong style={{ color: 'var(--kom-light)' }}>{state.agendas.kom} / 5</strong>
        </span>
        <span>
          Odrzucone <strong style={{ color: 'var(--gold)' }}>{state.rejections} / 2</strong>
        </span>
        <span>
          Dyktator:{' '}
          {hidden ? (
            <strong style={{ color: 'var(--text-4)' }}>•••</strong>
          ) : (
            <strong style={{ color: dAlive ? 'var(--ok-light)' : 'var(--kom-ink)' }}>{dAlive ? 'żyje' : 'nie żyje'}</strong>
          )}
        </span>
      </div>
      {pending && (
        <ConfirmModal
          title={pending === 'dem' ? 'Uchwalono agendę demokratyczną?' : 'Uchwalono agendę komunistyczną?'}
          text={state.agendaRandom ? 'Agenda losowa (z wierzchu talii). Zegar pokaże ogłoszenie.' : 'Zegar pokaże pełnoekranowe ogłoszenie i zacznie się kolejna runda.'}
          confirm="Tak, uchwal"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            cmd({ type: 'ENACT_AGENDA', faction: pending });
            setPending(null);
          }}
        />
      )}
    </div>
  );
}

export function LogPanel({ hidden, maxHeight = 320 }: { hidden: boolean; maxHeight?: number }) {
  const { state } = useHost();
  const ref = useRef<HTMLDivElement>(null);
  const entries = state.log.filter((l) => !(hidden && l.secret));
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);
  return (
    <div className="panel" style={{ gap: 8 }}>
      <div className="panel-title">Dziennik</div>
      <div ref={ref} style={{ maxHeight, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
        {entries.map((l, i) => (
          <div key={i} style={{ display: 'flex', gap: 12, fontSize: 13 }}>
            <span className="tabular" style={{ color: 'var(--text-4)', flex: 'none' }}>{formatClock(l.ts)}</span>
            <span style={{ color: l.secret ? 'var(--text-2)' : 'var(--text-soft)' }}>
              {l.text}
              {l.secret && <span style={{ color: 'var(--text-4)', fontSize: 11, marginLeft: 6 }}>(tajne)</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Monit po upływie czasu wyboru zastępcy. */
function TimeoutPrompt() {
  const { state, now, cmd } = useHost();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const t = state.timer;
  if (state.phase !== 'nomination' || !t || !timerExpired(t, now)) return null;
  const key = `${state.seq}`;
  if (dismissed === key) return null;
  const next = state.leaderId ? nextAliveAfter(state.players, state.leaderId) : null;
  const nm = (id: PlayerId | null) => findPlayer(state.players, id)?.name ?? '—';
  return (
    <ConfirmModal
      title="Czas minął – przekazać rolę lidera?"
      text={`Minął czas na wskazanie zastępcy (lider: ${nm(state.leaderId)}). Rola lidera przejdzie na ${nm(next)}. To nie liczy się jako odrzucone głosowanie.`}
      confirm="Przekaż rolę lidera"
      cancel="Jeszcze nie"
      onCancel={() => setDismissed(key)}
      onConfirm={() => cmd({ type: 'PASS_LEADERSHIP' })}
      extra={
        <button type="button" className="btn" onClick={() => cmd({ type: 'EXTEND_TIMER' })}>
          +1 min
        </button>
      }
    />
  );
}
