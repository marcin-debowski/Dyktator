import { ROLE_INFO } from '../../../game/roles';
import type { PublicState } from '../../../game/publicView';
import { AgendaTrack, FACTION_COLORS, reasonText, timerView, winnerName } from '../ui/game-ui';
import { HeaderRight } from './FullscreenButton';

/** Ostatnia szansa (do zaprojektowania). */
export function ZegarLastChance({ state, now }: { state: PublicState; now: number }) {
  const tv = timerView(state.timer, now);
  const alive = state.players.filter((p) => p.alive);
  return (
    <div style={{ width: 1280, height: 800, display: 'flex', flexDirection: 'column', padding: 40, gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="display" style={{ fontWeight: 700, fontSize: 32, letterSpacing: 6 }}>Dyktator</div>
        <HeaderRight><div className="display" style={{ fontSize: 22, letterSpacing: 2, color: 'var(--text-3)' }}>Ostatnia szansa</div></HeaderRight>
      </div>

      <div className="announce-pop" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, background: 'var(--kom-bg)', border: '2px solid var(--kom)', borderRadius: 20, padding: 28 }}>
        <div className="display" style={{ fontSize: 28, letterSpacing: 6, color: 'var(--kom-ink)' }}>Komuniści uchwalili 5 agend</div>
        <div className="display announce-word" style={{ fontWeight: 700, fontSize: 76, lineHeight: 1.05, letterSpacing: 3, color: '#fff', textAlign: 'center' }}>
          Demokraci, wskażcie Dyktatora!
        </div>
        {tv && (
          tv.expired ? (
            <div className="display timer-expired" style={{ fontSize: 96, lineHeight: 1.2, color: 'var(--kom-light)' }}>Czas minął</div>
          ) : (
            <div className="tabular" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: 140, lineHeight: 1, color: tv.danger ? 'var(--kom-light)' : '#fff', opacity: tv.paused ? 0.6 : 1 }}>
              {tv.text}
            </div>
          )
        )}
        <div style={{ fontSize: 19, color: '#F8D3CE', textAlign: 'center', maxWidth: 820 }}>
          Wszyscy żyjący wspólnie wskazują u hosta, kto jest Dyktatorem. Trafienie – wygrywają Demokraci. Pudło albo remis – Komuniści przejmują władzę.
        </div>
      </div>

      <div style={{ background: 'var(--surface)', borderRadius: 16, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="display" style={{ fontSize: 18, letterSpacing: 2 }}>Podejrzani</div>
          <div style={{ fontSize: 14, color: 'var(--text-3)' }}>{alive.length} żyje</div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {alive.map((p) => (
            <span key={p.id} style={{ padding: '8px 14px', borderRadius: 8, background: 'var(--surface-2)', fontSize: 17, fontFamily: 'var(--font-display)' }}>
              {p.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Koniec gry (do zaprojektowania): zwycięska frakcja + ujawnienie wszystkich ról. */
export function ZegarGameOver({ state }: { state: PublicState }) {
  const r = state.result;
  if (!r) return null;
  const c = FACTION_COLORS[r.winner];
  const accused = state.players.find((p) => p.id === r.accusedId)?.name ?? null;
  const cols = state.players.length > 12 ? 5 : 4;

  return (
    <div style={{ width: 1280, height: 800, display: 'flex', flexDirection: 'column', padding: 40, gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="display" style={{ fontWeight: 700, fontSize: 32, letterSpacing: 6 }}>Dyktator</div>
        <HeaderRight><div className="display" style={{ fontSize: 22, letterSpacing: 2, color: 'var(--text-3)' }}>Koniec gry · runda {state.round}</div></HeaderRight>
      </div>

      <div className="announce-pop" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, background: c.bg, border: `2px solid ${c.main}`, borderRadius: 20, padding: '28px 32px' }}>
        <div className="display" style={{ fontSize: 26, letterSpacing: 6, color: c.card }}>Wygrywają</div>
        <div className="display announce-word" style={{ fontWeight: 700, fontSize: 120, lineHeight: 1, letterSpacing: 6, color: '#fff' }}>{winnerName(r.winner)}</div>
        <div style={{ fontSize: 20, color: c.card, textAlign: 'center' }}>{reasonText(r.reason, accused)}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
        <AgendaTrack faction="dem" count={state.agendas.dem} compact />
        <AgendaTrack faction="kom" count={state.agendas.kom} compact />
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: '1fr', gap: 8 }}>
        {state.players.map((p) => {
          const role = r.roles[p.id];
          const info = role ? ROLE_INFO[role] : null;
          const fc = info ? FACTION_COLORS[info.faction] : FACTION_COLORS.neu;
          return (
            <div key={p.id} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, padding: '6px 14px', borderRadius: 10, background: fc.bg, borderLeft: `4px solid ${fc.main}`, opacity: p.alive ? 1 : 0.6 }}>
              <div style={{ fontSize: 15, color: p.alive ? 'var(--text)' : 'var(--text-3)', textDecoration: p.alive ? undefined : 'line-through', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {p.name}
              </div>
              <div className="display" style={{ fontSize: 20, letterSpacing: 1, color: fc.light, whiteSpace: 'nowrap' }}>
                {info?.name ?? '?'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
