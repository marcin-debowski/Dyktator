import { useState } from 'react';
import { Icon, digitsOnly, navigate, styles } from '../ui/common';

export function ZegarKod({
  error,
  pending,
  disabled,
  onSubmit,
  onChange,
}: {
  error: string;
  pending: boolean;
  disabled: boolean;
  onSubmit: (code: string) => void;
  onChange: () => void;
}) {
  const [code, setCode] = useState('');
  const ready = code.length === 4 && !pending && !disabled;

  return (
    <div style={{ width: 1280, height: 800, padding: 48, display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button type="button" style={styles.backLink} onClick={() => navigate('/')}>
          {Icon.back()}Wstecz
        </button>
        <div className="display" style={{ fontWeight: 700, fontSize: 26, letterSpacing: 6 }}>Dyktator · Zegar</div>
        <div style={{ width: 80 }} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onSubmit(code);
        }}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22, background: 'var(--surface)', borderRadius: 20, padding: 40 }}
      >
        <div className="display" style={{ fontSize: 40, letterSpacing: 3 }}>Dołącz do gry</div>
        <label htmlFor="kod" style={{ fontSize: 18, color: 'var(--text-2)' }}>Wpisz 4-cyfrowy kod widoczny na laptopie hosta</label>
        <input
          id="kod"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          autoComplete="off"
          autoFocus
          placeholder="0000"
          value={code}
          onChange={(e) => {
            setCode(digitsOnly(e.target.value));
            onChange();
          }}
          style={{
            width: 420,
            height: 140,
            borderRadius: 16,
            border: `2px solid ${error ? 'var(--kom)' : 'var(--border)'}`,
            background: 'var(--surface-2)',
            color: 'var(--text)',
            textAlign: 'center',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 96,
            letterSpacing: 32,
            paddingLeft: 32,
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={!ready}
          style={
            ready
              ? { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: 420, height: 60, borderRadius: 12, border: 'none', background: 'var(--gold)', color: 'var(--gold-ink)', fontWeight: 600, fontSize: 18 }
              : { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 420, height: 60, borderRadius: 12, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-4)', fontSize: 18 }
          }
        >
          {pending ? 'Łączę…' : 'Połącz z grą'}
          {ready && Icon.arrow(20)}
        </button>
        <div style={{ fontSize: 14, color: 'var(--kom-ink)', minHeight: 20 }}>{error}</div>
      </form>
    </div>
  );
}
