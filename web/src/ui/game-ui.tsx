// Elementy wspólne dla Zegara i Hosta.
import type { CSSProperties } from 'react';
import { timerElapsed, timerRemaining, formatMs } from '../../../game/timer';
import type { AgendaFaction, Faction, TimerState, WinReason } from '../../../game/types';

export const PHASE_NAME: Record<string, string> = {
  setup: 'Przygotowanie',
  roleDraw: 'Losowanie ról',
  nomination: 'Wybór zastępcy',
  voting: 'Głosowanie',
  agenda: 'Wybór agendy',
  lastChance: 'Ostatnia szansa',
  gameOver: 'Koniec gry',
};

export const FACTION_COLORS: Record<Faction, { main: string; light: string; bg: string; card: string }> = {
  dem: { main: 'var(--dem)', light: 'var(--dem-light)', bg: 'var(--dem-bg)', card: 'var(--dem-card)' },
  kom: { main: 'var(--kom)', light: 'var(--kom-light)', bg: 'var(--kom-bg)', card: 'var(--kom-card)' },
  neu: { main: 'var(--neu)', light: 'var(--neu-light)', bg: 'var(--neu-bg)', card: 'var(--neu-card)' },
};

export function winnerName(w: AgendaFaction) {
  return w === 'dem' ? 'Demokraci' : 'Komuniści';
}

export function reasonText(reason: WinReason, accusedName: string | null): string {
  switch (reason) {
    case 'fiveDem':
      return 'Demokraci uchwalili 5 agend demokratycznych.';
    case 'fiveKomDictatorDead':
      return 'Komuniści uchwalili 5 agend, ale Dyktator nie żyje – nie ma komu przejąć władzy.';
    case 'lastChanceHit':
      return `Ostatnia szansa: Demokraci wskazali Dyktatora – ${accusedName}.`;
    case 'lastChanceMiss':
      return `Ostatnia szansa: wskazano ${accusedName}, a to nie Dyktator.`;
    case 'lastChanceTie':
      return 'Ostatnia szansa zakończyła się remisem – Dyktator pozostał w ukryciu.';
  }
}

export interface TimerView {
  text: string;
  /** Ostatnia minuta odliczania. */
  danger: boolean;
  expired: boolean;
  paused: boolean;
  /** Faza bez limitu – licznik w górę. */
  countUp: boolean;
}

export function timerView(t: TimerState | null, now: number): TimerView | null {
  if (!t) return null;
  const paused = t.runningSince === null;
  const rem = timerRemaining(t, now);
  if (rem === null) {
    return { text: formatMs(Math.floor(timerElapsed(t, now) / 1000) * 1000), danger: false, expired: false, paused, countUp: true };
  }
  return { text: formatMs(rem), danger: rem <= 60_000, expired: rem <= 0, paused, countUp: false };
}

const slotBase: CSSProperties = { height: 44, borderRadius: 6 };

export function AgendaTrack({
  faction,
  count,
  fresh = false,
  compact = false,
}: {
  faction: AgendaFaction;
  count: number;
  /** Podświetl ostatni (właśnie uchwalony) slot. */
  fresh?: boolean;
  compact?: boolean;
}) {
  const c = FACTION_COLORS[faction];
  return (
    <div style={{ background: 'var(--surface)', borderRadius: 16, padding: compact ? '14px 16px' : '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div className="display" style={{ fontSize: 20, letterSpacing: 2, color: c.light }}>
          {faction === 'dem' ? 'Demokraci' : 'Komuniści'}
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>{count} / 5</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
        {[0, 1, 2, 3, 4].map((i) => {
          const on = i < count;
          const isFresh = fresh && i === count - 1;
          return (
            <div
              key={i}
              className={isFresh ? 'slot-fresh' : undefined}
              style={
                on
                  ? { ...slotBase, background: c.main, ...(isFresh ? { outline: '3px solid #fff', outlineOffset: 2 } : {}) }
                  : { ...slotBase, border: '2px dashed var(--border)' }
              }
            />
          );
        })}
      </div>
    </div>
  );
}

export function RejectionDots({ count }: { count: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--gold-ink)', borderRadius: 12, padding: '12px 18px', color: 'var(--gold-light)', fontSize: 16 }}>
      <span className="display" style={{ letterSpacing: 1 }}>Odrzucone głosowania</span>
      {[0, 1].map((i) => (
        <span
          key={i}
          style={
            i < count
              ? { width: 16, height: 16, borderRadius: '50%', background: 'var(--gold)' }
              : { width: 16, height: 16, borderRadius: '50%', border: '2px solid var(--gold)' }
          }
        />
      ))}
      {count >= 1 ? (
        <span style={{ color: 'var(--gold-text)' }}>Kolejne odrzucenie = losowa agenda</span>
      ) : (
        <span style={{ color: 'var(--text-3)' }}>Dwa odrzucenia z rzędu = losowa agenda</span>
      )}
    </div>
  );
}
