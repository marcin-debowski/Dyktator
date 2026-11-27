import type { PublicState } from '../../../game/publicView';
import { Icon } from '../ui/common';
import { HeaderRight } from './FullscreenButton';

/** Poczekalnia (do zaprojektowania): „Połączono z grą, czekamy na hosta” + logo. */
export function ZegarWaiting({ state, code }: { state: PublicState; code: string }) {
  const drawing = state.phase === 'roleDraw';
  return (
    <div style={{ width: 1280, height: 800, padding: 48, display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="display" style={{ fontWeight: 700, fontSize: 26, letterSpacing: 6 }}>Dyktator · Zegar</div>
        <HeaderRight>
          <div style={{ fontSize: 15, color: 'var(--text-3)' }}>
            Kod gry <span className="display" style={{ color: 'var(--text)', letterSpacing: 4, fontSize: 18, marginLeft: 6 }}>{code}</span>
          </div>
        </HeaderRight>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, background: 'var(--surface)', borderRadius: 20, padding: 40 }}>
        <div style={{ color: 'var(--gold)' }}>{Icon.star(96)}</div>
        <div className="display" style={{ fontWeight: 700, fontSize: 96, letterSpacing: 16, lineHeight: 1 }}>Dyktator</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 18px', borderRadius: 999, border: '1px solid var(--ok)', background: 'var(--ok-bg)', color: 'var(--ok-light)', fontSize: 16 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--ok-dot)' }} />
          Połączono z grą
        </div>
        <div style={{ fontSize: 22, color: 'var(--text-2)' }} className="waiting-dots">
          {drawing ? 'Trwa losowanie ról na laptopie hosta' : 'Czekamy na hosta'}
        </div>
        {drawing && (
          <div style={{ fontSize: 16, color: 'var(--text-3)' }}>Podchodźcie po kolei według rankingu. Nie zaglądajcie innym przez ramię!</div>
        )}
      </div>

      {state.players.length > 0 && drawing && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {state.players.map((p) => (
            <span key={p.id} style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--surface-2)', color: 'var(--text-soft)', fontSize: 15 }}>
              {p.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
