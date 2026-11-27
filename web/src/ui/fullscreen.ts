import { useSyncExternalStore } from 'react';

// Fullscreen API z prefiksami WebKit (starsze Safari / iPadOS).
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export function fullscreenSupported(): boolean {
  const el = document.documentElement as FsEl;
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
}

export function isFullscreen(): boolean {
  const d = document as FsDoc;
  return !!(d.fullscreenElement ?? d.webkitFullscreenElement);
}

/**
 * Czy aplikację uruchomiono z ekranu głównego (bez paska przeglądarki).
 * Sprawdzane RAZ przy starcie: później `display-mode: fullscreen` pasuje też do pełnego ekranu
 * włączonego przyciskiem (Fullscreen API) albo klawiszem F11, a tego nie chcemy brać za tryb aplikacji.
 */
const launchedStandalone: boolean = (() => {
  if (typeof window === 'undefined') return false;
  const mm = (q: string) => window.matchMedia?.(q).matches ?? false;
  return (
    mm('(display-mode: standalone)') ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (mm('(display-mode: fullscreen)') && !isFullscreen())
  );
})();

export function isStandalone(): boolean {
  return launchedStandalone;
}

/**
 * Włącza pełny ekran (musi być wywołane w obsłudze dotknięcia/kliknięcia)
 * i próbuje zablokować orientację poziomą. Błędy są ciche – to tylko udogodnienie.
 */
export async function enterFullscreen(): Promise<void> {
  if (isFullscreen() || isStandalone()) return;
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else await el.webkitRequestFullscreen?.();
  } catch {
    return;
  }
  try {
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* blokada orientacji nie wszędzie jest dostępna */
  }
}

/** Wyjście z pełnego ekranu (np. przyciskiem „zmniejsz” w nagłówku Zegara). */
export async function exitFullscreen(): Promise<void> {
  const d = document as FsDoc;
  try {
    if (d.fullscreenElement && d.exitFullscreen) await d.exitFullscreen();
    else if (d.webkitFullscreenElement) await d.webkitExitFullscreen?.();
  } catch {
    /* ignoruj */
  }
}

function subscribe(cb: () => void) {
  document.addEventListener('fullscreenchange', cb);
  document.addEventListener('webkitfullscreenchange', cb);
  return () => {
    document.removeEventListener('fullscreenchange', cb);
    document.removeEventListener('webkitfullscreenchange', cb);
  };
}

/** true, gdy strona jest w trybie pełnoekranowym przeglądarki (Fullscreen API). */
export function useFullscreen(): boolean {
  return useSyncExternalStore(subscribe, isFullscreen);
}
