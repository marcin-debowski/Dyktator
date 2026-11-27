import { useEffect, useState } from 'react';
import { Icon } from '../ui/common';
import { useHost } from './HostApp';
import { Modal, PinInput, PinModal, RoleCard } from './modals';

/** Losowanie ról – tryb gracza na laptopie hosta. */
export function HostRoleDraw() {
  const { state, cmd, undo } = useHost();
  const rd = state.roleDraw!;
  const players = state.players;
  const current = players[rd.current];
  const left = players.length - rd.current;
  const [pin, setPin] = useState('');
  const [askPin, setAskPin] = useState(false);
  const [hostMenu, setHostMenu] = useState(false);

  // Nowy gracz → czyste pole PIN.
  useEffect(() => setPin(''), [rd.current]);

  const pinOk = pin === '' || pin.length === 4;

  return (
    <div style={{ minHeight: '100vh', padding: 32, display: 'flex', gap: 24 }}>
      <div className="panel" style={{ width: 280, flex: 'none', gap: 10, alignSelf: 'stretch' }}>
        <div className="panel-title">Kolejka losowania</div>
        <div style={{ fontSize: 13, color: 'var(--text-3)' }}>Według rankingu: pierwszy losuje gracz z czoła</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
          {players.map((p, k) => {
            const now = k === rd.current;
            const done = k < rd.current;
            return (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 8, fontSize: 15, background: now ? 'var(--gold-bg)' : undefined, color: now ? 'var(--text)' : done ? 'var(--text-4)' : 'var(--text-soft)' }}>
                <span>{p.name}</span>
                <span style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: now ? 'var(--gold)' : 'var(--text-4)' }}>
                  {done ? 'wylosował' : now ? 'teraz' : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className="display" style={{ fontSize: 18, letterSpacing: 3, color: 'var(--gold)' }}>Losowanie ról · tryb gracza</div>
            <div style={{ fontSize: 14, color: 'var(--text-3)' }}>Panel hosta jest zasłonięty. Host może się odwrócić.</div>
          </div>
          <button type="button" className="btn" onClick={() => setAskPin(true)}>
            Wróć do panelu hosta (PIN)
          </button>
        </div>

        {!rd.revealed ? (
          <div style={{ flex: 1, background: 'var(--surface)', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
            <div style={{ fontSize: 16, color: 'var(--text-2)' }}>Teraz losuje</div>
            <div className="display" style={{ fontWeight: 700, fontSize: 64, lineHeight: 1, textTransform: 'none' }}>{current.name}</div>
            <div style={{ fontSize: 16, color: 'var(--text-2)' }}>Wybierz jedną z zakrytych kart · zostało {left}</div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(6, left)}, minmax(0, 1fr))`, gap: 14, width: '100%', maxWidth: Math.min(6, left) * 136 }}>
              {Array.from({ length: left }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className="card-back"
                  aria-label="Zakryta karta roli"
                  onClick={() => cmd({ type: 'DRAW_ROLE' })}
                  style={{ height: 170, borderRadius: 12, border: '2px solid var(--kom)', background: '#2A1412', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--kom)' }}
                >
                  {Icon.star(44)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, background: 'var(--surface)', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
            <div style={{ fontSize: 16, color: 'var(--text-2)' }}>{current.name}, Twoja rola to</div>
            <RoleCard player={current} players={players} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pinOk) cmd({ type: 'CONFIRM_ROLE', pin: pin || null });
              }}
              style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}
            >
              <label className="field">
                PIN do ponownego sprawdzenia roli (opcjonalny)
                <PinInput value={pin} onChange={setPin} />
              </label>
              <button type="submit" className="btn btn-gold" disabled={!pinOk} style={{ padding: '0 22px', fontSize: 15 }}>
                Zapamiętałem, zakryj
              </button>
            </form>
            {!pinOk && <div className="hint">PIN musi mieć 4 cyfry (albo zostaw puste).</div>}
          </div>
        )}
      </div>

      {askPin && (
        <PinModal
          title="PIN hosta"
          hint="Wyjście z trybu gracza do panelu hosta."
          pin={state.settings.hostPin}
          onCancel={() => setAskPin(false)}
          onOk={() => {
            setAskPin(false);
            setHostMenu(true);
          }}
        />
      )}
      {hostMenu && (
        <Modal onClose={() => setHostMenu(false)}>
          <div className="panel-title">Panel hosta · losowanie</div>
          <div style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--text-2)' }}>
            Wylosowało {rd.current} z {players.length} graczy. Losowanie kończy się automatycznie po ostatnim graczu – potem otworzy się panel rundy.
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-4)' }}>
            „Cofnij ostatni krok” cofa odkrycie albo zakrycie karty. „Przerwij losowanie” wraca do ustawień, a role zostaną rozlosowane od nowa.
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline-red"
              onClick={() => {
                // Cofamy wszystkie kroki losowania łącznie z jego startem (ROLE_DRAW_STARTED).
                const steps = rd.current * 2 + (rd.revealed ? 1 : 0) + 1;
                for (let i = 0; i < steps; i++) undo();
                setHostMenu(false);
              }}
            >
              Przerwij losowanie
            </button>
            <button
              type="button"
              className="btn"
              disabled={rd.current === 0 && !rd.revealed}
              onClick={() => {
                undo();
                setHostMenu(false);
              }}
            >
              Cofnij ostatni krok
            </button>
            <button type="button" className="btn btn-gold" autoFocus onClick={() => setHostMenu(false)}>
              Wróć do losowania
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
