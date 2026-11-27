import { useEffect, useRef, useState } from 'react';

const HOLD_MS = 2000;
/** Po tylu ms bez decyzji okno potwierdzenia samo się zamyka. */
const AUTO_CANCEL_MS = 15_000;

/**
 * Ukryte odłączanie Zegara: niewidoczny obszar nad logo „DYKTATOR”.
 * Przytrzymanie przez 2 s → potwierdzenie → onLeave().
 */
export function HiddenLeave({ onLeave }: { onLeave: () => void }) {
  const [holding, setHolding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHold = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };

  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), AUTO_CANCEL_MS);
    return () => clearTimeout(t);
  }, [confirm]);

  useEffect(() => cancelHold, []);

  return (
    <>
      <div
        aria-hidden="true"
        onPointerDown={(e) => {
          e.preventDefault();
          setHolding(true);
          timer.current = setTimeout(() => {
            setHolding(false);
            setConfirm(true);
          }, HOLD_MS);
        }}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          position: 'absolute',
          left: 24,
          top: 24,
          width: 330,
          height: 84,
          zIndex: 20,
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
      >
        {/* Delikatny pasek postępu – widoczny tylko podczas przytrzymania. */}
        {holding && <div className="hold-progress" style={{ animationDuration: `${HOLD_MS}ms` }} />}
      </div>

      {confirm && (
        <div className="modal-backdrop" style={{ zIndex: 30 }} onPointerDown={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <div className="modal" role="dialog" aria-modal="true" style={{ width: 560, padding: 32, gap: 20 }}>
            <div className="display" style={{ fontSize: 30, letterSpacing: 3 }}>Odłączyć Zegar od gry?</div>
            <div style={{ fontSize: 18, lineHeight: 1.5, color: 'var(--text-2)' }}>
              Tablet przestanie pokazywać tę grę. Żeby wrócić, trzeba będzie ponownie wpisać kod z laptopa hosta.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button type="button" className="btn btn-lg" onClick={() => setConfirm(false)} autoFocus>
                Anuluj
              </button>
              <button
                type="button"
                className="btn btn-lg btn-outline-red"
                onClick={() => {
                  setConfirm(false);
                  onLeave();
                }}
              >
                Odłącz
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
