import { useState } from 'react';
import { ROLE_INFO } from '../../../game/roles';
import { findPlayer } from '../../../game/rules';
import { FACTION_COLORS, reasonText, winnerName } from '../ui/game-ui';
import { useHost } from './HostApp';
import { LogPanel } from './HostPanel';
import { GameCodeChip } from './HostTopBar';
import { ConfirmModal } from './modals';

export function HostGameOver() {
  const { state, cmd, undo, payload } = useHost();
  const [confirmUndo, setConfirmUndo] = useState(false);
  const r = state.result!;
  const c = FACTION_COLORS[r.winner];
  const accused = findPlayer(state.players, r.accusedId)?.name ?? null;

  return (
    <div style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, background: 'var(--surface)', borderRadius: 14, padding: '14px 20px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div className="display" style={{ fontWeight: 700, fontSize: 24, letterSpacing: 4 }}>Dyktator</div>
            <div style={{ fontSize: 14, color: 'var(--text-3)' }}>Koniec gry</div>
            <GameCodeChip code={payload.code} connected={payload.clockConnected} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" disabled={!payload.canUndo} onClick={() => setConfirmUndo(true)}>
              Cofnij
            </button>
            <button type="button" className="btn btn-gold btn-lg" onClick={() => cmd({ type: 'NEW_GAME' })}>
              Nowa gra (ci sami gracze)
            </button>
          </div>
        </div>

        <div className="announce-pop" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '32px 24px', borderRadius: 18, background: c.bg, border: `2px solid ${c.main}` }}>
          <div className="display" style={{ fontSize: 22, letterSpacing: 6, color: c.card }}>Wygrywają</div>
          <div className="display" style={{ fontWeight: 700, fontSize: 88, lineHeight: 1, letterSpacing: 5 }}>{winnerName(r.winner)}</div>
          <div style={{ fontSize: 18, color: c.card, textAlign: 'center' }}>{reasonText(r.reason, accused)}</div>
          <div style={{ fontSize: 15, color: 'var(--text-2)' }}>
            Agendy: Demokraci {state.agendas.dem} / 5 · Komuniści {state.agendas.kom} / 5 · rund: {state.round}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
          <div className="panel" style={{ flex: '1 1 560px', minWidth: 0 }}>
            <div className="panel-title">Role graczy</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
              {state.players.map((p) => {
                const info = p.role ? ROLE_INFO[p.role] : null;
                const fc = info ? FACTION_COLORS[info.faction] : FACTION_COLORS.neu;
                const votes = r.tally?.[p.id];
                return (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, background: fc.bg, borderLeft: `4px solid ${fc.main}` }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: 15, textDecoration: p.alive ? undefined : 'line-through', color: p.alive ? 'var(--text)' : 'var(--text-3)' }}>{p.name}</span>
                      <span className="display" style={{ fontSize: 18, color: fc.light }}>{info?.name}</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'right' }}>
                      {p.alive ? 'przeżył(a)' : 'wyeliminowany(-a)'}
                      {p.role === 'szaleniec' && !p.alive && <span style={{ display: 'block', color: 'var(--neu-light)' }}>cel osiągnięty</span>}
                      {votes !== undefined && <span style={{ display: 'block' }}>wskazania: {votes}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ flex: '1 1 400px', minWidth: 0 }}>
            <LogPanel hidden={false} maxHeight={480} />
          </div>
        </div>
      </div>
      {confirmUndo && (
        <ConfirmModal
          title="Cofnąć koniec gry?"
          text="Ostatnie zdarzenie (np. uchwalenie ostatniej agendy albo rozstrzygnięcie Ostatniej szansy) zostanie cofnięte. Zegar już pokazał role – gracze je znają."
          confirm="Cofnij"
          danger
          onCancel={() => setConfirmUndo(false)}
          onConfirm={() => {
            setConfirmUndo(false);
            undo();
          }}
        />
      )}
    </div>
  );
}
