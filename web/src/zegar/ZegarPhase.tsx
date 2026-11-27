import type { PublicState } from '../../../game/publicView';
import { Icon } from '../ui/common';
import { AgendaTrack, PHASE_NAME, RejectionDots, timerView } from '../ui/game-ui';
import { HeaderRight } from './FullscreenButton';

function hintFor(state: PublicState): string {
  switch (state.phase) {
    case 'nomination':
      return 'Lider wskazuje w Pokoju Gry swojego zastępcę';
    case 'voting':
      return 'Udaj się do Pokoju Gry i oddaj głos: popieram / sprzeciw';
    case 'agenda':
      return state.agendaRandom
        ? 'Dwa odrzucenia z rzędu – host odkrywa wierzchnią kartę talii'
        : 'Lider odrzuca 1 z 3 kart, zastępca wybiera 1 z 2 pozostałych';
    default:
      return '';
  }
}

export function ZegarPhase({ state, now }: { state: PublicState; now: number }) {
  const name = (id: string | null) => state.players.find((p) => p.id === id)?.name ?? '—';
  const tv = timerView(state.timer, now);
  const aliveCount = state.players.filter((p) => p.alive).length;
  const phaseLabel = state.phase === 'agenda' && state.agendaRandom ? 'Losowa agenda' : PHASE_NAME[state.phase];

  return (
    <div style={{ width: 1280, height: 800, display: 'flex', padding: 40, gap: 32 }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="display" style={{ fontWeight: 700, fontSize: 32, letterSpacing: 6 }}>Dyktator</div>
          <HeaderRight><div className="display" style={{ fontSize: 22, letterSpacing: 2, color: 'var(--text-3)' }}>Runda {state.round}</div></HeaderRight>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'var(--surface)', borderRadius: 16, padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="display" style={{ fontSize: 28, letterSpacing: 4, color: 'var(--gold)' }}>{phaseLabel}</div>
            {tv?.paused && !tv.expired && (
              <span className="display" style={{ fontSize: 16, letterSpacing: 2, padding: '4px 10px', borderRadius: 6, background: 'var(--surface-2)', color: 'var(--text-2)' }}>
                Pauza
              </span>
            )}
          </div>
          <TimerDisplay tv={tv} />
          <div style={{ fontSize: 18, color: 'var(--text-2)', textAlign: 'center' }}>{hintFor(state)}</div>
          <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
            <PersonCard label="Lider" name={name(state.leaderId)} />
            <div style={{ display: 'flex', alignItems: 'center', color: 'var(--text-3)' }}>{Icon.arrow(28)}</div>
            <PersonCard label="Zastępca" name={state.deputyId ? name(state.deputyId) : '—'} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
          <AgendaTrack faction="dem" count={state.agendas.dem} />
          <AgendaTrack faction="kom" count={state.agendas.kom} />
        </div>

        <RejectionDots count={state.rejections} />
      </div>

      <PlayersColumn state={state} aliveCount={aliveCount} />
    </div>
  );
}

function TimerDisplay({ tv }: { tv: ReturnType<typeof timerView> }) {
  if (!tv) return null;
  if (tv.expired) {
    return (
      <div className="display timer-expired" style={{ fontWeight: 500, fontSize: 132, lineHeight: 1.29, color: 'var(--kom-light)', letterSpacing: 2 }}>
        Czas minął
      </div>
    );
  }
  return (
    <div
      className="tabular"
      style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 500,
        fontSize: 170,
        lineHeight: 1,
        color: tv.danger ? 'var(--kom-light)' : tv.countUp ? 'var(--text-2)' : 'var(--text)',
        opacity: tv.paused ? 0.6 : 1,
      }}
    >
      {tv.text}
    </div>
  );
}

function PersonCard({ label, name }: { label: string; name: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'var(--surface-2)', borderRadius: 12, padding: '12px 28px', minWidth: 180 }}>
      <div style={{ fontSize: 13, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-3)' }}>{label}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, whiteSpace: 'nowrap' }}>{name}</div>
    </div>
  );
}

export function PlayersColumn({ state, aliveCount }: { state: PublicState; aliveCount: number }) {
  const name = (id: string) => state.players.find((p) => p.id === id)?.name ?? '—';
  const many = state.players.length > 14;
  return (
    <div style={{ width: 300, display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--surface)', borderRadius: 16, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div className="display" style={{ fontSize: 20, letterSpacing: 2 }}>Gracze</div>
        <div style={{ fontSize: 14, color: 'var(--text-3)' }}>
          {aliveCount} / {state.players.length} żyje
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: many ? 2 : 6, overflow: 'hidden' }}>
        {state.players.map((p) => {
          const isLeader = p.id === state.leaderId;
          const isDeputy = p.id === state.deputyId;
          const hl = isLeader || isDeputy;
          const badge = isLeader ? 'Lider' : isDeputy ? 'Zastępca' : !p.alive ? 'Wyeliminowany' : '';
          return (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: many ? '3px 10px' : '6px 10px', borderRadius: 8, background: hl ? 'var(--gold-bg)' : undefined }}>
              <span style={{ fontSize: many ? 14 : 16, color: p.alive ? 'var(--text)' : 'var(--text-dead)', textDecoration: p.alive ? undefined : 'line-through', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.name}
              </span>
              <span style={{ fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: hl ? 'var(--gold)' : 'var(--text-4)', flex: 'none', marginLeft: 8 }}>{badge}</span>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 'auto', borderTop: '1px solid var(--divider)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-3)' }}>Kolejni liderzy</div>
        <div style={{ fontSize: 15, color: 'var(--text-soft)' }}>{state.nextLeaders.map(name).join(' · ') || '—'}</div>
      </div>
    </div>
  );
}
