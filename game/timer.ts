import type { TimerState } from './types';

// Timer przechowuje tylko znaczniki czasu – klienci liczą odliczanie lokalnie.

export function startTimer(limitMs: number | null, now: number): TimerState {
  return { limitMs, elapsedMs: 0, runningSince: now };
}

export function timerElapsed(t: TimerState, now: number): number {
  return t.elapsedMs + (t.runningSince !== null ? Math.max(0, now - t.runningSince) : 0);
}

/** Pozostały czas (>= 0) albo null dla faz bez limitu. */
export function timerRemaining(t: TimerState, now: number): number | null {
  if (t.limitMs === null) return null;
  return Math.max(0, t.limitMs - timerElapsed(t, now));
}

export function timerExpired(t: TimerState, now: number): boolean {
  const r = timerRemaining(t, now);
  return r !== null && r <= 0;
}

export function pauseTimer(t: TimerState, now: number): TimerState {
  if (t.runningSince === null) return t;
  return { ...t, elapsedMs: timerElapsed(t, now), runningSince: null };
}

export function resumeTimer(t: TimerState, now: number): TimerState {
  if (t.runningSince !== null) return t;
  return { ...t, runningSince: now };
}

export function extendTimer(t: TimerState, ms: number, now: number): TimerState {
  if (t.limitMs === null) return t;
  // Jeśli czas już minął, +1 min liczy się od teraz, a nie od momentu upłynięcia limitu.
  const elapsed = timerElapsed(t, now);
  const base = Math.max(t.limitMs, elapsed);
  return { ...t, limitMs: base + ms };
}

export function formatMs(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
