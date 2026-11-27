import { useState } from 'react';
import { timerView } from '../ui/game-ui';
import { useHost } from './HostApp';
import { CheckRoleModal, ConfirmModal, Modal } from './modals';

type Step = { key: string; label: string };
const STEPS: Step[] = [
  { key: 'nomination', label: 'Wybór zastępcy' },
  { key: 'voting', label: 'Głosowanie' },
  { key: 'agenda', label: 'Agenda' },
  { key: 'roundEnd', label: 'Koniec rundy' },
];

export function HostTopBar({ hidden, setHidden, title }: { hidden: boolean; setHidden: (v: boolean) => void; title?: string }) {
  const { state, now, cmd, undo, payload } = useHost();
  const [menu, setMenu] = useState(false);
  const [checkRole, setCheckRole] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const { abandon, newCode } = useHost();
  const tv = timerView(state.timer, now);

  const a = state.announcement;
  const roundEnd = a?.kind === 'agenda' && a.seq === state.seq && now - a.at < 10_000;
  const activeKey = roundEnd ? 'roundEnd' : state.phase;
  const activeIdx = STEPS.findIndex((s) => s.key === activeKey);
  const showSteps = activeIdx >= 0;

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, background: 'var(--surface)', borderRadius: 14, padding: '14px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div className="display" style={{ fontWeight: 700, fontSize: 24, letterSpacing: 4 }}>Dyktator</div>
          <div style={{ fontSize: 14, color: 'var(--text-3)' }}>{title ?? `Runda ${state.round}`}</div>
          <GameCodeChip code={payload.code} connected={payload.clockConnected} onClick={() => setMenu(true)} />
        </div>

        {showSteps && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 13 }}>
            {STEPS.map((s, i) => {
              const done = i < activeIdx;
              const active = i === activeIdx;
              const label = s.key === 'agenda' && state.agendaRandom ? 'Agenda (losowa)' : s.label;
              return (
                <span
                  key={s.key}
                  style={
                    active
                      ? { padding: '6px 12px', borderRadius: 999, background: 'var(--gold)', color: 'var(--gold-ink)', fontWeight: 600 }
                      : done
                        ? { padding: '6px 12px', borderRadius: 999, background: 'var(--surface-2)', color: 'var(--text-3)' }
                        : { padding: '6px 12px', borderRadius: 999, border: '1px solid var(--border)', color: 'var(--text-3)' }
                  }
                >
                  {done ? '✓ ' : ''}
                  {label}
                </span>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {tv && (
            <div
              className={`tabular${tv.expired ? ' timer-expired' : ''}`}
              title={tv.countUp ? 'Faza bez limitu – czas, który upłynął' : undefined}
              style={{ fontFamily: 'var(--font-display)', fontSize: 30, marginRight: 6, color: tv.danger ? 'var(--kom-light)' : tv.countUp ? 'var(--text-3)' : 'var(--text)', opacity: tv.paused ? 0.6 : 1 }}
            >
              {tv.expired ? 'Czas minął' : tv.text}
            </div>
          )}
          {tv && (
            <button type="button" className="btn" onClick={() => cmd({ type: tv.paused ? 'RESUME_TIMER' : 'PAUSE_TIMER' })}>
              {tv.paused ? 'Wznów' : 'Pauza'}
            </button>
          )}
          {tv && (
            <button type="button" className="btn" disabled={tv.countUp} onClick={() => cmd({ type: 'EXTEND_TIMER' })}>
              +1 min
            </button>
          )}
          <button type="button" className="btn" disabled={!payload.canUndo} onClick={undo} title="Cofnij ostatnie zdarzenie">
            Cofnij
          </button>
          <button type="button" className="btn btn-outline-gold" onClick={() => setHidden(!hidden)} aria-pressed={hidden}>
            {hidden ? 'Pokaż tajne dane' : 'Ukryj tajne dane'}
          </button>
          <button type="button" className="btn" onClick={() => setMenu(true)} aria-label="Menu">
            ☰
          </button>
        </div>
      </div>

      {menu && (
        <Modal onClose={() => setMenu(false)}>
          <div className="panel-title">Menu hosta</div>
          <button type="button" className="btn btn-lg" style={{ justifyContent: 'flex-start' }} onClick={() => { setMenu(false); setCheckRole(true); }}>
            Sprawdź rolę (tryb gracza, PIN gracza)
          </button>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'var(--surface-2)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 13, color: 'var(--text-3)' }}>Kod gry</span>
              <span className="display" style={{ fontSize: 28, letterSpacing: 6 }}>{payload.code}</span>
              <span style={{ fontSize: 13, color: payload.clockConnected ? 'var(--ok-light)' : 'var(--gold)' }}>
                {payload.clockConnected ? 'Zegar połączony' : 'Zegar niepołączony'}
              </span>
            </div>
            <button type="button" className="btn" onClick={newCode}>
              Wygeneruj nowy kod
            </button>
          </div>
          {payload.lanUrls[0] && (
            <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
              Adres Zegara: <span style={{ color: 'var(--gold)' }}>{payload.lanUrls[0]}/zegar</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <button type="button" className="btn btn-outline-red" onClick={() => { setMenu(false); setConfirmAbandon(true); }}>
              Porzuć grę
            </button>
            <button type="button" className="btn btn-gold" onClick={() => setMenu(false)}>
              Zamknij
            </button>
          </div>
        </Modal>
      )}
      {checkRole && <CheckRoleModal players={state.players} hostPin={state.settings.hostPin} onClose={() => setCheckRole(false)} />}
      {confirmAbandon && (
        <ConfirmModal
          title="Porzucić grę?"
          text="Bieżąca gra zostanie zakończona bez wyniku i powstanie nowa z nowym kodem. Tego nie da się cofnąć."
          confirm="Porzuć grę"
          danger
          onCancel={() => setConfirmAbandon(false)}
          onConfirm={() => {
            setConfirmAbandon(false);
            abandon();
          }}
        />
      )}
    </>
  );
}

/** Kod gry + status Zegara (zielona kropka = połączony). Klik otwiera menu z opcją nowego kodu. */
export function GameCodeChip({ code, connected, onClick }: { code: string; connected: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      title={connected ? 'Zegar połączony' : 'Zegar niepołączony – wpisz ten kod na tablecie'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        minHeight: 36,
        padding: '0 12px',
        borderRadius: 999,
        border: `1px solid ${connected ? 'var(--ok)' : 'var(--gold)'}`,
        background: connected ? 'var(--ok-bg)' : 'var(--gold-bg)',
        color: 'var(--text-2)',
        fontSize: 13,
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: connected ? 'var(--ok-dot)' : 'var(--gold)' }} />
      Kod
      <span className="display tabular" style={{ fontSize: 18, letterSpacing: 3, color: 'var(--text)' }}>{code}</span>
      {!connected && <span style={{ color: 'var(--gold)' }}>· brak Zegara</span>}
    </button>
  );
}

export function formatClock(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
