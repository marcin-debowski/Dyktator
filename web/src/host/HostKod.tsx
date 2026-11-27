import { useState } from 'react';
import { Icon, Stage, navigate, styles } from '../ui/common';
import { useHost } from './HostApp';
import { ConfirmModal, Modal, PinInput } from './modals';
import { digitsOnly } from '../ui/common';

export function HostKod({ onNext }: { onNext: () => void }) {
  const { payload, newCode, abandon, state, claim } = useHost();
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimCode, setClaimCode] = useState('');
  const [claimPin, setClaimPin] = useState('');
  const c = payload.clockConnected;
  const url = payload.lanUrls[0];
  const hasProgress = state.log.length > 0;

  return (
    <Stage width={1280} height={800}>
      <div style={{ width: 1280, height: 800, padding: 48, display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" style={styles.backLink} onClick={() => navigate('/')}>
            {Icon.back()}Wstecz
          </button>
          <div className="display" style={{ fontWeight: 700, fontSize: 26, letterSpacing: 6 }}>Dyktator · Host</div>
          <div style={{ width: 80 }} />
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, background: 'var(--surface)', borderRadius: 20, padding: 40 }}>
          <div style={{ fontSize: 18, color: 'var(--text-2)' }}>Kod gry · wpisz go na urządzeniu Zegara</div>
          <div style={{ display: 'flex', gap: 16 }}>
            {payload.code.split('').map((d, i) => (
              <div key={i} style={{ width: 130, height: 160, borderRadius: 16, background: 'var(--surface-2)', border: '2px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 104 }}>
                {d}
              </div>
            ))}
          </div>
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minHeight: 44,
              marginTop: 8,
              padding: '0 18px',
              borderRadius: 999,
              fontSize: 16,
              ...(c
                ? { border: '1px solid var(--ok)', background: 'var(--ok-bg)', color: 'var(--ok-light)' }
                : { border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-soft)' }),
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: c ? 'var(--ok-dot)' : 'var(--gold)' }} />
            {c ? 'Zegar połączony' : 'Czekam na połączenie Zegara…'}
          </div>
          <div style={{ fontSize: 15, color: 'var(--text-3)', textAlign: 'center', lineHeight: 1.6 }}>
            {url ? (
              <>
                Na tablecie (w tej samej sieci Wi-Fi) otwórz:{' '}
                <span style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)', fontSize: 20, letterSpacing: 1 }}>{url}/zegar</span>
                {payload.lanUrls.length > 1 && (
                  <div style={{ fontSize: 13, color: 'var(--text-4)' }}>
                    Inne adresy tego laptopa: {payload.lanUrls.slice(1).map((u) => `${u}/zegar`).join(' · ')}
                  </div>
                )}
              </>
            ) : (
              'Laptop nie jest w żadnej sieci. Włącz hotspot albo połącz się z Wi-Fi, żeby tablet mógł się połączyć.'
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-lg" onClick={newCode}>
              Wygeneruj nowy kod
            </button>
            {!hasProgress && (
              <button type="button" className="btn btn-lg btn-ghost" onClick={() => setClaimOpen(true)}>
                Przejmij grę z innego urządzenia
              </button>
            )}
            {hasProgress && (
              <button type="button" className="btn btn-lg btn-ghost" onClick={() => setConfirmAbandon(true)}>
                Porzuć grę i zacznij od zera
              </button>
            )}
          </div>
          {c ? (
            <button type="button" className="btn btn-gold btn-lg" onClick={onNext}>
              Dalej: ustawienia i losowanie ról {Icon.arrow()}
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button type="button" className="btn btn-ghost" onClick={onNext} title="Zegar można podłączyć później">
                Pomiń
              </button>
              <span style={{ display: 'flex', alignItems: 'center', height: 48, padding: '0 22px', borderRadius: 10, background: 'var(--surface-2)', color: 'var(--text-4)', fontSize: 15 }}>
                Dalej: losowanie ról (po połączeniu Zegara)
              </span>
            </div>
          )}
        </div>
      </div>
      {claimOpen && (
        <Modal onClose={() => setClaimOpen(false)}>
          <div className="panel-title">Przejmij grę</div>
          <div style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.5 }}>
            Gdy gra toczy się na innym laptopie (np. tamten się rozładował), wpisz jej kod i PIN hosta. To urządzenie stanie się panelem hosta tej gry.
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (claimCode.length === 4 && claimPin.length === 4) {
                claim(claimCode, claimPin);
                setClaimOpen(false);
              }
            }}
            style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}
          >
            <label className="field">
              Kod gry
              <input className="input" inputMode="numeric" autoFocus value={claimCode} onChange={(e) => setClaimCode(digitsOnly(e.target.value))} placeholder="0000" style={{ width: 120, fontSize: 18, letterSpacing: 4 }} />
            </label>
            <label className="field">
              PIN hosta
              <PinInput value={claimPin} onChange={setClaimPin} width={120} />
            </label>
            <button type="submit" className="btn btn-gold" disabled={claimCode.length !== 4 || claimPin.length !== 4}>
              Przejmij
            </button>
          </form>
        </Modal>
      )}
      {confirmAbandon && (
        <ConfirmModal
          title="Porzucić bieżącą grę?"
          text="Zostanie utworzona nowa gra z nowym kodem. Zapis starej gry zostaje na dysku, ale nie da się do niej wrócić z aplikacji."
          confirm="Porzuć i utwórz nową"
          danger
          onConfirm={() => {
            setConfirmAbandon(false);
            abandon();
          }}
          onCancel={() => setConfirmAbandon(false)}
        />
      )}
    </Stage>
  );
}
