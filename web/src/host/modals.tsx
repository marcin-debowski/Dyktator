import { useEffect, useState, type ReactNode } from 'react';
import { FACTION_NAME, ROLE_INFO } from '../../../game/roles';
import { communistKnowledge, findPlayer } from '../../../game/rules';
import type { Player, PlayerId } from '../../../game/types';
import { digitsOnly } from '../ui/common';
import { FACTION_COLORS } from '../ui/game-ui';

export function Modal({ children, onClose, wide = false }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" style={wide ? { width: 'min(760px, 100%)' } : undefined}>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  title,
  text,
  confirm,
  cancel = 'Anuluj',
  danger = false,
  onConfirm,
  onCancel,
  extra,
}: {
  title: string;
  text?: ReactNode;
  confirm: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  extra?: ReactNode;
}) {
  return (
    <Modal onClose={onCancel}>
      <div className="panel-title">{title}</div>
      {text && <div style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--text-2)' }}>{text}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={onCancel}>
          {cancel}
        </button>
        {extra}
        <button type="button" className={danger ? 'btn btn-outline-red' : 'btn btn-gold'} onClick={onConfirm} autoFocus>
          {confirm}
        </button>
      </div>
    </Modal>
  );
}

/** Pole na 4-cyfrowy PIN (ukryte znaki, klawiatura numeryczna). */
export function PinInput({ value, onChange, autoFocus, width = 180, placeholder = '4 cyfry' }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; width?: number; placeholder?: string }) {
  return (
    <input
      className="input"
      type="password"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      maxLength={4}
      placeholder={placeholder}
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(digitsOnly(e.target.value))}
      style={{ width, letterSpacing: value ? 8 : undefined, fontSize: 18 }}
    />
  );
}

export function PinModal({ title, hint, pin, onOk, onCancel }: { title: string; hint?: string; pin: string; onOk: () => void; onCancel: () => void }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const check = (val: string) => {
    if (val.length < 4) return;
    if (val === pin) onOk();
    else {
      setErr('Zły PIN');
      setV('');
    }
  };
  return (
    <Modal onClose={onCancel}>
      <div className="panel-title">{title}</div>
      {hint && <div style={{ fontSize: 14, color: 'var(--text-3)' }}>{hint}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          check(v);
        }}
        style={{ display: 'flex', gap: 10, alignItems: 'center' }}
      >
        <PinInput
          value={v}
          autoFocus
          onChange={(x) => {
            setV(x);
            setErr('');
            if (x.length === 4) check(x);
          }}
        />
        <span style={{ color: 'var(--kom-ink)', fontSize: 14 }}>{err}</span>
      </form>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </Modal>
  );
}

/** Karta roli z opisem; Komunista widzi sojuszników i Dyktatora. */
export function RoleCard({ player, players, width = 420 }: { player: Player; players: Player[]; width?: number }) {
  const role = player.role;
  if (!role) return null;
  const info = ROLE_INFO[role];
  const c = FACTION_COLORS[info.faction];
  const know = communistKnowledge(players, player.id);
  const nm = (id: PlayerId | null) => findPlayer(players, id)?.name ?? '—';
  return (
    <div className="flip">
      <div
        className="flip-inner"
        style={{ width, borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 10, background: c.bg, border: `2px solid ${c.main}`, color: c.card }}
      >
        <div style={{ fontSize: 13, letterSpacing: 3, textTransform: 'uppercase', opacity: 0.85 }}>{FACTION_NAME[info.faction]}</div>
        <div className="display" style={{ fontWeight: 700, fontSize: 52, lineHeight: 1.05 }}>{info.name}</div>
        <div style={{ fontSize: 16, lineHeight: 1.5 }}>{info.description}</div>
        {know && (
          <div style={{ marginTop: 4, padding: '10px 12px', borderRadius: 8, background: 'rgba(0,0,0,0.25)', fontSize: 15 }}>
            {know.allies.length === 1 ? 'Twój sojusznik' : 'Twoi sojusznicy'}: {know.allies.map(nm).join(', ') || '—'} · Dyktator: {nm(know.dictatorId)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Sprawdź rolę: gracz wybiera siebie, wpisuje PIN, widzi swoją kartę. */
export function CheckRoleModal({ players, hostPin, onClose }: { players: Player[]; hostPin: string; onClose: () => void }) {
  const [who, setWho] = useState<PlayerId | null>(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [shown, setShown] = useState(false);
  const p = findPlayer(players, who);
  const expected = p?.pin ?? hostPin;

  const tryPin = (v: string) => {
    if (v.length < 4) return;
    if (v === expected) setShown(true);
    else {
      setErr('Zły PIN');
      setPin('');
    }
  };

  return (
    <div className="modal-backdrop" style={{ background: 'var(--bg)' }}>
      <div style={{ width: 'min(900px, 100%)', display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center' }}>
        <div className="display" style={{ fontSize: 18, letterSpacing: 3, color: 'var(--gold)' }}>Sprawdź rolę · tryb gracza</div>
        {!p && (
          <>
            <div style={{ fontSize: 18, color: 'var(--text-2)' }}>Kim jesteś?</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, width: '100%' }}>
              {players.map((x) => (
                <button key={x.id} type="button" className="btn btn-lg" onClick={() => setWho(x.id)} style={{ justifyContent: 'flex-start', fontSize: 16 }}>
                  {x.name}
                </button>
              ))}
            </div>
          </>
        )}
        {p && !shown && (
          <div className="panel" style={{ alignItems: 'center', minWidth: 420 }}>
            <div className="display" style={{ fontSize: 40 }}>{p.name}</div>
            <div style={{ fontSize: 15, color: 'var(--text-3)', textAlign: 'center' }}>
              {p.pin ? 'Wpisz swój PIN, żeby zobaczyć rolę.' : 'Przy losowaniu nie ustawiono PIN-u – poproś hosta o wpisanie PIN-u hosta.'}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                tryPin(pin);
              }}
            >
              <PinInput
                value={pin}
                autoFocus
                onChange={(v) => {
                  setPin(v);
                  setErr('');
                  if (v.length === 4) tryPin(v);
                }}
              />
            </form>
            <div style={{ color: 'var(--kom-ink)', fontSize: 14, minHeight: 18 }}>{err}</div>
            <button type="button" className="btn btn-ghost" onClick={() => { setWho(null); setPin(''); setErr(''); }}>
              To nie ja
            </button>
          </div>
        )}
        {p && shown && (
          <>
            <div style={{ fontSize: 16, color: 'var(--text-2)' }}>{p.name}, Twoja rola to</div>
            <RoleCard player={p} players={players} />
          </>
        )}
        <button type="button" className="btn btn-gold btn-lg" onClick={onClose}>
          {shown ? 'Zapamiętałem, zakryj' : 'Zamknij'}
        </button>
      </div>
    </div>
  );
}
