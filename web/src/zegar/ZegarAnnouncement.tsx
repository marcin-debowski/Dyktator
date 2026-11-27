import type { ReactNode } from 'react';
import type { PublicAnnouncement, PublicState } from '../../../game/publicView';
import { Icon } from '../ui/common';
import { AgendaTrack } from '../ui/game-ui';
import { HeaderRight } from './FullscreenButton';

/** Pełnoekranowe ogłoszenie: uchwalona agenda (projekt ZegarAgenda) albo wynik głosowania. */
export function ZegarAnnouncement({ state, announcement: a }: { state: PublicState; announcement: PublicAnnouncement }) {
  const name = (id: string | null) => state.players.find((p) => p.id === id)?.name ?? '—';

  const round = a.kind === 'agenda' ? state.round - 1 : state.round;
  const sub = a.kind === 'agenda' ? 'koniec rundy' : 'wynik głosowania';

  return (
    <div style={{ width: 1280, height: 800, display: 'flex', flexDirection: 'column', padding: 40, gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="display" style={{ fontWeight: 700, fontSize: 32, letterSpacing: 6 }}>Dyktator</div>
        <HeaderRight><div className="display" style={{ fontSize: 22, letterSpacing: 2, color: 'var(--text-3)' }}>
          Runda {round} · {sub}
        </div>
        </HeaderRight>
      </div>

      {a.kind === 'agenda' ? <AgendaHero a={a} /> : <VoteHero a={a} rejections={state.rejections} />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
        <AgendaTrack faction="dem" count={state.agendas.dem} fresh={a.kind === 'agenda' && a.faction === 'dem'} />
        <AgendaTrack faction="kom" count={state.agendas.kom} fresh={a.kind === 'agenda' && a.faction === 'kom'} />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, background: 'var(--surface)', borderRadius: 12, padding: '16px 20px', minHeight: 60 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ color: 'var(--text-2)', display: 'flex' }}>{Icon.cross()}</span>
          {a.eliminated.length > 0 ? (
            <span style={{ fontSize: 18 }}>
              {a.kind === 'agenda' ? 'W tej rundzie wyeliminowano' : 'Po głosowaniu wyeliminowano'}:{' '}
              <strong style={{ fontWeight: 600 }}>{a.eliminated.map(name).join(', ')}</strong>
            </span>
          ) : (
            <span style={{ fontSize: 18, color: 'var(--text-2)' }}>
              {a.kind === 'agenda' ? 'W tej rundzie nikt nie został wyeliminowany' : 'Nikt nie został wyeliminowany'}
            </span>
          )}
          {a.kind === 'vote' && a.saved.length > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 18, color: 'var(--ok-light)', marginLeft: 12 }}>
              {Icon.shield(20)} Doktor uratował: <strong style={{ fontWeight: 600 }}>{a.saved.map(name).join(', ')}</strong>
            </span>
          )}
        </div>
        {a.nextLeaderId && (
          <div style={{ fontSize: 16, color: 'var(--text-3)', flex: 'none' }}>
            {a.kind === 'vote' && a.annulled === 'deputy' ? 'Lider' : 'Następny lider'}: {name(a.nextLeaderId)}
          </div>
        )}
      </div>
    </div>
  );
}

function Hero({ bg, border, children }: { bg: string; border: string; children: ReactNode }) {
  return (
    <div className="announce-pop" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: bg, border: `2px solid ${border}`, borderRadius: 20, padding: 32 }}>
      {children}
    </div>
  );
}

function Warning({ color, children }: { color: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, fontSize: 20, color }}>
      {Icon.warning()}
      {children}
    </div>
  );
}

function AgendaHero({ a }: { a: Extract<PublicAnnouncement, { kind: 'agenda' }> }) {
  const dem = a.faction === 'dem';
  const count = dem ? a.dem : a.kom;
  return (
    <Hero bg={dem ? 'var(--dem-bg)' : 'var(--kom-bg)'} border={dem ? 'var(--dem)' : 'var(--kom)'}>
      <div className="display" style={{ fontSize: 30, letterSpacing: 6, color: dem ? 'var(--dem-ink)' : 'var(--kom-ink)' }}>
        Uchwalono agendę{a.random ? ' (losowa)' : ''}
      </div>
      <div className="display announce-word" style={{ fontWeight: 700, fontSize: 132, lineHeight: 1, letterSpacing: 4, color: '#fff' }}>
        {dem ? 'Demokratyczną' : 'Komunistyczną'}
      </div>
      {count === 4 && (
        <Warning color={dem ? 'var(--dem-card)' : '#F8D3CE'}>
          {dem ? 'Demokratom brakuje już tylko 1 agendy do zwycięstwa' : 'Komunistom brakuje już tylko 1 agendy do przejęcia władzy'}
        </Warning>
      )}
    </Hero>
  );
}

function VoteHero({ a, rejections }: { a: Extract<PublicAnnouncement, { kind: 'vote' }>; rejections: number }) {
  if (a.annulled) {
    return (
      <Hero bg="var(--surface)" border="var(--border)">
        <div className="display" style={{ fontSize: 30, letterSpacing: 6, color: 'var(--text-2)' }}>Głosowanie</div>
        <div className="display announce-word" style={{ fontWeight: 700, fontSize: 132, lineHeight: 1.15, letterSpacing: 4 }}>Unieważnione</div>
        <div style={{ fontSize: 22, color: 'var(--text-2)', marginTop: 8 }}>
          {a.annulled === 'leader'
            ? 'Lider został wyeliminowany – rola lidera przechodzi na następnego gracza.'
            : 'Zastępca został wyeliminowany – lider wybiera nowego zastępcę.'}
        </div>
      </Hero>
    );
  }

  const ok = a.accepted;
  return (
    <Hero bg={ok ? 'var(--ok-bg)' : 'var(--gold-ink)'} border={ok ? 'var(--ok)' : 'var(--gold)'}>
      <div className="display" style={{ fontSize: 30, letterSpacing: 6, color: ok ? 'var(--ok-light)' : 'var(--gold-light)' }}>
        Wynik głosowania
      </div>
      <div className="display announce-word" style={{ fontWeight: 700, fontSize: 132, lineHeight: 1.15, letterSpacing: 4, color: '#fff' }}>
        {ok ? 'Przyjęte' : 'Odrzucone'}
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
        <Count label="Za" value={a.za} bg="rgba(47,122,74,0.35)" color="var(--ok-light)" />
        <Count label="Przeciw" value={a.przeciw} bg="rgba(214,69,59,0.3)" color="var(--kom-ink)" />
      </div>
      {ok && <div style={{ fontSize: 20, color: 'var(--ok-light)' }}>Lider i zastępca wybierają agendę</div>}
      {!ok && a.randomAgendaNext && (
        <Warning color="var(--gold-light)">Drugie odrzucenie z rzędu – losowa agenda z wierzchu talii!</Warning>
      )}
      {!ok && !a.randomAgendaNext && rejections === 1 && (
        <Warning color="var(--gold-text)">Kolejne odrzucenie = losowa agenda</Warning>
      )}
    </Hero>
  );
}

function Count({ label, value, bg, color }: { label: string; value: number; bg: string; color: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 170, padding: '10px 24px', borderRadius: 12, background: bg }}>
      <div style={{ fontSize: 14, letterSpacing: 2, textTransform: 'uppercase', color }}>{label}</div>
      <div className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 64, lineHeight: 1.1 }}>{value}</div>
    </div>
  );
}
