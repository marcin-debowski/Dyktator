import { Icon, Stage, navigate } from './ui/common';
import { enterFullscreen } from './ui/fullscreen';

const tile = {
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  background: 'var(--surface)',
  borderRadius: 18,
  padding: 32,
  minHeight: 300,
  textAlign: 'left',
  color: 'var(--text)',
  font: 'inherit',
} as const;

export function Start() {
  return (
    <Stage width={1280} height={800}>
      <div style={{ width: 1280, height: 800, padding: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div className="display" style={{ fontWeight: 700, fontSize: 72, letterSpacing: 12, lineHeight: 1 }}>Dyktator</div>
          <div style={{ fontSize: 18, color: 'var(--text-2)' }}>Czym jest to urządzenie?</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 24, width: '100%', maxWidth: 960 }}>
          <button type="button" onClick={() => {
              void enterFullscreen();
              navigate('/zegar');
            }} style={{ ...tile, border: '2px solid var(--border)' }}>
            <div style={{ width: 64, height: 64, borderRadius: 14, background: 'var(--gold-bg)', color: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{Icon.clock()}</div>
            <div className="display" style={{ fontWeight: 500, fontSize: 40, letterSpacing: 3 }}>Zegar</div>
            <div style={{ fontSize: 16, lineHeight: 1.5, color: 'var(--text-2)' }}>
              Ekran dla wszystkich graczy: czas fazy, lider i zastępca, uchwalone agendy, kto żyje. Bez żadnych tajnych informacji.
            </div>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--gold)' }}>
              Najlepiej na tablecie, w poziomie {Icon.arrow()}
            </div>
          </button>

          <button type="button" onClick={() => navigate('/host')} style={{ ...tile, border: '2px solid var(--kom)' }}>
            <div style={{ width: 64, height: 64, borderRadius: 14, background: 'var(--kom-bg)', color: 'var(--kom-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{Icon.laptop()}</div>
            <div className="display" style={{ fontWeight: 500, fontSize: 40, letterSpacing: 3 }}>Host</div>
            <div style={{ fontSize: 16, lineHeight: 1.5, color: 'var(--text-2)' }}>
              Panel mistrza gry: role graczy, sterowanie fazami, głosy, strzały i agendy. Tajne dane, chronione PIN-em.
            </div>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--kom-light)' }}>
              Laptop prowadzącego {Icon.arrow()}
            </div>
          </button>
        </div>

        <div style={{ fontSize: 14, color: 'var(--text-3)' }}>Najpierw uruchom Hosta. Pokaże kod gry, który wpiszesz na Zegarze.</div>
      </div>
    </Stage>
  );
}
