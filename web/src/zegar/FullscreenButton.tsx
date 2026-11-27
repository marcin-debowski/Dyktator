import type { ReactNode } from 'react';
import { enterFullscreen, exitFullscreen, fullscreenSupported, isStandalone, useFullscreen } from '../ui/fullscreen';

/**
 * Przełącznik pełnego ekranu w nagłówku Zegara – w kolorze i rozmiarze napisu „Runda N”,
 * bez ramki i tła. Poza pełnym ekranem: „rozszerz”, na pełnym ekranie: „zmniejsz”.
 * Ukryty, gdy Zegar działa jako aplikacja z ekranu głównego (tam nie ma z czego wychodzić).
 */
export function FullscreenIcon() {
  const full = useFullscreen();
  if (!fullscreenSupported() || isStandalone()) return null;
  const label = full ? 'Zamknij pełny ekran' : 'Pełny ekran';
  return (
    <button type="button" className="fs-icon" aria-label={label} title={label} onClick={() => void (full ? exitFullscreen() : enterFullscreen())}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {full ? (
          // narożniki skierowane do środka = zmniejsz
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        ) : (
          // narożniki na zewnątrz = rozszerz
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        )}
      </svg>
    </button>
  );
}

/** Prawa strona nagłówka Zegara: tekst (np. „Runda 4”) + ikona pełnego ekranu. */
export function HeaderRight({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {children}
      <FullscreenIcon />
    </div>
  );
}
