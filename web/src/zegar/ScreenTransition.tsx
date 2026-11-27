import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export type EnterVariant = 'soft' | 'big';

const OUT_MS = 650;

/**
 * Przejście między ekranami Zegara. Gdy zmienia się `screenKey`, poprzedni ekran
 * (zamrożony) rozpływa się, a nowy wjeżdża. Opcjonalnie przez ekran przechodzi pas w kolorze `sweep`.
 * Zmiany w obrębie tego samego ekranu (np. tykający timer) nie wywołują animacji.
 */
export function ScreenTransition({
  screenKey,
  enter,
  sweep,
  children,
}: {
  screenKey: string;
  enter: EnterVariant;
  sweep?: string;
  children: ReactNode;
}) {
  const lastKey = useRef(screenKey);
  const lastNode = useRef<ReactNode>(children);
  const [out, setOut] = useState<{ key: string; node: ReactNode } | null>(null);
  const [band, setBand] = useState<{ id: string; color: string } | null>(null);

  useLayoutEffect(() => {
    if (lastKey.current === screenKey) return;
    // lastNode wciąż trzyma ostatni wygląd poprzedniego ekranu.
    setOut({ key: lastKey.current, node: lastNode.current });
    setBand(sweep ? { id: screenKey, color: sweep } : null);
    lastKey.current = screenKey;
    const t = setTimeout(() => setOut(null), OUT_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenKey]);

  useEffect(() => {
    lastNode.current = children;
  });

  return (
    <div style={{ position: 'relative', width: 1280, height: 800, overflow: 'hidden' }}>
      {out && (
        <div key={`out-${out.key}`} className="scr scr-out" aria-hidden="true">
          {out.node}
        </div>
      )}
      <div key={screenKey} className={`scr scr-in-${enter}`}>
        {children}
      </div>
      {band && (
        <div
          key={`band-${band.id}`}
          className="scr-sweep"
          style={{ '--sweep': band.color } as CSSProperties}
          onAnimationEnd={() => setBand(null)}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
