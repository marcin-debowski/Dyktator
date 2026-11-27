import { useState } from 'react';
import { ROLE_INFO } from '../../../game/roles';
import { findPlayer, tallyLastChance } from '../../../game/rules';
import type { PlayerId } from '../../../game/types';
import { FACTION_COLORS } from '../ui/game-ui';
import { useHost } from './HostApp';
import { LogPanel } from './HostPanel';
import { HostTopBar } from './HostTopBar';
import { ConfirmModal } from './modals';

/** Ostatnia szansa – host wpisuje, kto kogo wskazuje, i rozstrzyga. */
export function HostLastChance() {
  const { state, cmd } = useHost();
  const [hidden, setHidden] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const alive = state.players.filter((p) => p.alive);
  const name = (id: PlayerId | null) => findPlayer(state.players, id)?.name ?? '—';
  const t = tallyLastChance(state.lastChanceVotes, state.players);
  const sorted = [...alive].sort((a, b) => (t.tally[b.id] ?? 0) - (t.tally[a.id] ?? 0));
  const max = Math.max(1, ...Object.values(t.tally));
  const voted = Object.keys(state.lastChanceVotes).filter((id) => findPlayer(state.players, id)?.alive).length;

  // „Prowadzi” liczone bez wiedzy o roli (żeby nie zdradzić Dyktatora przy ukrytych danych).
  const entries = Object.entries(t.tally);
  const top = Math.max(0, ...entries.map(([, n]) => n));
  const leaders = entries.filter(([, n]) => n === top && n > 0).map(([id]) => id);
  const lead = leaders.length === 1 ? `Prowadzi: ${name(leaders[0])} (${top})` : leaders.length > 1 ? `Remis (${top} : ${top}) – remis oznacza wygraną Komunistów` : 'Brak wskazań';

  return (
    <div style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <HostTopBar hidden={hidden} setHidden={setHidden} title="Panel hosta · Ostatnia szansa" />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderRadius: 12, background: 'var(--kom-bg)', border: '1px solid var(--kom)', color: 'var(--kom-card)', fontSize: 15, lineHeight: 1.5 }}>
          Komuniści uchwalili 5 agend, a Dyktator żyje. Wszyscy żyjący wspólnie wskazują, kto jest Dyktatorem – wpisz, kto na kogo głosuje.
          Głos Dyktatora się nie liczy. Wygrywa kandydat z największą liczbą głosów; remis = przegrana Demokratów.
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
          <div className="panel" style={{ flex: '1 1 520px', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div className="panel-title">Głosy</div>
              <span style={{ fontSize: 13, color: 'var(--text-3)' }}>
                {voted} / {alive.length} oddało głos
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {alive.map((p) => {
                const info = p.role ? ROLE_INFO[p.role] : null;
                const isDictator = p.role === 'dyktator';
                return (
                  <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '140px 130px 1fr', gap: 12, alignItems: 'center', padding: '6px 4px', borderBottom: '1px solid var(--row-divider)' }}>
                    <span style={{ fontSize: 15 }}>{p.name}</span>
                    <span style={{ fontSize: 13, color: hidden ? 'var(--text-4)' : info ? FACTION_COLORS[info.faction].light : 'var(--text-4)' }}>
                      {hidden ? '• • • • •' : info?.name}
                      {!hidden && isDictator && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-4)' }}>głos się nie liczy</span>}
                    </span>
                    <select
                      className="select"
                      value={state.lastChanceVotes[p.id] ?? ''}
                      onChange={(e) => cmd({ type: 'LAST_CHANCE_VOTE', voterId: p.id, candidateId: e.target.value || null })}
                    >
                      <option value="">— nie wskazał(a) —</option>
                      {alive.map((c) => (
                        <option key={c.id} value={c.id}>
                          wskazuje: {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ flex: '1 1 400px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="panel">
              <div className="panel-title">Wskazania</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sorted.map((p) => {
                  const n = t.tally[p.id] ?? 0;
                  return (
                    <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '130px 1fr 36px', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 15 }}>{p.name}</span>
                      <div style={{ height: 14, borderRadius: 7, background: 'var(--surface-2)', overflow: 'hidden' }}>
                        <div style={{ width: `${(n / max) * 100}%`, height: '100%', background: n === top && n > 0 ? 'var(--gold)' : 'var(--text-4)', transition: 'width 200ms ease' }} />
                      </div>
                      <span className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 20, textAlign: 'right' }}>{n}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderTop: '1px solid var(--divider)', paddingTop: 12 }}>
                <span style={{ fontSize: 15, color: leaders.length === 1 ? 'var(--gold)' : 'var(--kom-ink)' }}>{lead}</span>
                <button type="button" className="btn btn-gold btn-lg" onClick={() => setConfirm(true)}>
                  Rozstrzygnij
                </button>
              </div>
              <div className="hint">Liczniki nie uwzględniają głosu Dyktatora.</div>
            </div>
            <LogPanel hidden={hidden} maxHeight={240} />
          </div>
        </div>
      </div>
      {confirm && (
        <ConfirmModal
          title="Rozstrzygnąć Ostatnią szansę?"
          text={leaders.length === 1 ? `Wskazany zostanie ${name(leaders[0])}. Zegar ujawni wynik i wszystkie role.` : 'Remis albo brak wskazań – wygrywają Komuniści. Zegar ujawni wszystkie role.'}
          confirm="Rozstrzygnij"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            cmd({ type: 'RESOLVE_LAST_CHANCE' });
          }}
        />
      )}
    </div>
  );
}
