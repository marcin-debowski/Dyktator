import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useState } from 'react';
import { FACTION_NAME, ROLE_INFO, poolSize, suggestedPool, validateSettings } from '../../../game/roles';
import { ALL_ROLES, type PlayerSetup, type Role, type Settings } from '../../../game/types';
import { Icon } from '../ui/common';
import { FACTION_COLORS } from '../ui/game-ui';
import { useHost } from './HostApp';
import { PinInput } from './modals';

const DRAFT_KEY = 'dyktator.host.settingsDraft';

function newId() {
  return `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

function loadDraft(fallback: Settings): Settings {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
    if (d && Array.isArray(d.players) && d.rolePool && d.timers) return d;
  } catch {
    /* ignoruj */
  }
  return fallback;
}

export function HostSettings({ onBack }: { onBack: () => void }) {
  const { state, cmd, payload } = useHost();
  const [s, setS] = useState<Settings>(() => loadDraft(state.settings));

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(s));
  }, [s]);

  const errors = validateSettings(s);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** Zmiana liczby graczy: jeśli pula pasowała, dopasuj liczbę zwykłych Demokratów. */
  const setPlayers = (players: PlayerSetup[]) =>
    setS((prev) => {
      let rolePool = prev.rolePool;
      const delta = players.length - prev.players.length;
      if (delta !== 0 && poolSize(prev.rolePool) === prev.players.length) {
        rolePool = { ...rolePool, demokrata: Math.max(0, rolePool.demokrata + delta) };
      }
      return { ...prev, players, rolePool };
    });

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = s.players.findIndex((p) => p.id === active.id);
    const to = s.players.findIndex((p) => p.id === over.id);
    setPlayers(arrayMove(s.players, from, to));
  };

  const addPlayer = () => {
    const n = s.players.length + 1;
    let name = `Gracz ${String(n).padStart(2, '0')}`;
    while (s.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) name += '+';
    setPlayers([...s.players, { id: newId(), name }]);
  };

  const setRole = (role: Role, n: number) => setS((prev) => ({ ...prev, rolePool: { ...prev.rolePool, [role]: Math.max(0, n) } }));

  const start = () => {
    if (errors.length) return;
    const clean: Settings = { ...s, players: s.players.map((p) => ({ ...p, name: p.name.trim() })) };
    cmd({ type: 'SAVE_SETTINGS', settings: clean });
    cmd({ type: 'START_ROLE_DRAW' });
    localStorage.removeItem(DRAFT_KEY);
  };

  const size = poolSize(s.rolePool);
  const factionCount = (f: 'dem' | 'kom' | 'neu') => ALL_ROLES.filter((r) => ROLE_INFO[r].faction === f).reduce((a, r) => a + s.rolePool[r], 0);

  return (
    <div style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, background: 'var(--surface)', borderRadius: 14, padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
            <div className="display" style={{ fontWeight: 700, fontSize: 24, letterSpacing: 4 }}>Dyktator</div>
            <div style={{ fontSize: 14, color: 'var(--text-3)' }}>Panel hosta · Ustawienia gry</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 14, color: 'var(--text-3)' }}>
            <span>
              Kod gry <strong className="display" style={{ color: 'var(--text)', letterSpacing: 3, fontSize: 18 }}>{payload.code}</strong>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: payload.clockConnected ? 'var(--ok-light)' : 'var(--text-3)' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: payload.clockConnected ? 'var(--ok-dot)' : 'var(--gold)' }} />
              {payload.clockConnected ? 'Zegar połączony' : 'Zegar niepołączony'}
            </span>
            <button type="button" className="btn" onClick={onBack}>
              {Icon.back()} Kod gry
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
          {/* Gracze */}
          <div className="panel" style={{ flex: '1 1 460px', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <div className="panel-title">Gracze i ranking</div>
              <div style={{ fontSize: 13, color: 'var(--text-3)' }}>{s.players.length} graczy · przeciągnij, żeby ustawić kolejność</div>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-4)' }}>
              Ranking wyznacza kolejność losowania ról i kolejność liderów. Pierwszy na liście jest liderem w rundzie 1.
            </div>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={s.players.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {s.players.map((p, i) => (
                    <PlayerRow
                      key={p.id}
                      index={i}
                      player={p}
                      canRemove={s.players.length > 3}
                      onRename={(name) => setPlayers(s.players.map((x) => (x.id === p.id ? { ...x, name } : x)))}
                      onRemove={() => setPlayers(s.players.filter((x) => x.id !== p.id))}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            <button type="button" className="btn" onClick={addPlayer} style={{ alignSelf: 'flex-start' }}>
              + Dodaj gracza
            </button>
          </div>

          <div style={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Pula ról */}
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <div className="panel-title">Pula ról</div>
                <div style={{ fontSize: 14, color: size === s.players.length ? 'var(--ok-light)' : 'var(--kom-ink)' }}>
                  {size} / {s.players.length} ról
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {ALL_ROLES.map((r) => {
                  const info = ROLE_INFO[r];
                  const c = FACTION_COLORS[info.faction];
                  const bad = r === 'dyktator' && s.rolePool[r] !== 1;
                  return (
                    <div key={r} style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 12, padding: '4px 0', borderBottom: '1px solid var(--row-divider)' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                        <span style={{ fontSize: 15, color: c.light, fontWeight: 500 }}>{info.name}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-4)' }}>{FACTION_NAME[info.faction]}</span>
                      </div>
                      <Stepper value={s.rolePool[r]} onChange={(n) => setRole(r, n)} bad={bad} />
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 14, fontSize: 13 }}>
                  <span style={{ color: 'var(--dem-light)' }}>Demokraci {factionCount('dem')}</span>
                  <span style={{ color: 'var(--kom-light)' }}>Komuniści {factionCount('kom')}</span>
                  <span style={{ color: 'var(--neu-light)' }}>Neutralni {factionCount('neu')}</span>
                </div>
                <button type="button" className="btn" onClick={() => setS((prev) => ({ ...prev, rolePool: suggestedPool(prev.players.length) }))}>
                  Pula domyślna
                </button>
              </div>
            </div>

            {/* Czasy i bezpieczeństwo */}
            <div className="panel">
              <div className="panel-title">Czasy faz</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
                {(
                  [
                    ['nominationMin', 'Wybór zastępcy'],
                    ['votingMin', 'Głosowanie'],
                    ['lastChanceMin', 'Ostatnia szansa'],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="field">
                    {label} (min)
                    <input
                      className="input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={120}
                      value={s.timers[k]}
                      onChange={(e) => setS((prev) => ({ ...prev, timers: { ...prev.timers, [k]: Number(e.target.value) } }))}
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="panel-title">PIN hosta i ogłoszenia</div>
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <label className="field">
                  PIN hosta (4 cyfry)
                  <PinInput value={s.hostPin} onChange={(hostPin) => setS((prev) => ({ ...prev, hostPin }))} />
                </label>
                <div style={{ fontSize: 13, color: 'var(--text-4)', flex: '1 1 200px', lineHeight: 1.5 }}>
                  Chroni wyjście z trybu losowania ról i przejęcie gry na innym urządzeniu. Zapamiętaj go!
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, cursor: 'pointer', fontSize: 15 }}>
                <Toggle checked={s.announceDoctorSaves} onChange={(announceDoctorSaves) => setS((prev) => ({ ...prev, announceDoctorSaves }))} />
                Ogłaszaj na Zegarze uratowanie przez Doktora
              </label>
              <div style={{ fontSize: 13, color: 'var(--text-4)', marginTop: -6 }}>
                Wyłączone: strzał zablokowany przez Doktora widzi tylko host w dzienniku.
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 14, color: 'var(--kom-ink)', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {errors.map((e) => <span key={e}>{e}</span>)}
          </div>
          <button type="button" className="btn btn-gold btn-lg" onClick={start} disabled={errors.length > 0}>
            Dalej: losowanie ról {Icon.arrow()}
          </button>
        </div>
        {state.phase !== 'setup' && <div className="hint">Losowanie już trwa.</div>}
      </div>
    </div>
  );
}

function PlayerRow({
  player,
  index,
  canRemove,
  onRename,
  onRemove,
}: {
  player: PlayerSetup;
  index: number;
  canRemove: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: player.id });
  return (
    <div
      ref={setNodeRef}
      style={{
        display: 'grid',
        gridTemplateColumns: '44px 36px 1fr 44px',
        alignItems: 'center',
        gap: 8,
        padding: '4px 6px',
        borderRadius: 10,
        background: isDragging ? 'var(--gold-bg)' : 'var(--surface-2)',
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 2 : undefined,
        position: 'relative',
      }}
    >
      <button
        type="button"
        aria-label={`Przeciągnij ${player.name}`}
        {...attributes}
        {...listeners}
        style={{ height: 44, border: 'none', background: 'transparent', color: 'var(--text-4)', cursor: 'grab', touchAction: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        {Icon.grip()}
      </button>
      <span className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: index === 0 ? 'var(--gold)' : 'var(--text-3)', textAlign: 'center' }}>
        {index + 1}
      </span>
      <input className="input" value={player.name} maxLength={24} onChange={(e) => onRename(e.target.value)} aria-label={`Imię gracza ${index + 1}`} style={{ background: 'var(--surface)' }} />
      <button type="button" className="btn btn-ghost" disabled={!canRemove} onClick={onRemove} aria-label={`Usuń ${player.name}`} style={{ padding: 0, fontSize: 20 }}>
        ×
      </button>
    </div>
  );
}

function Stepper({ value, onChange, bad }: { value: number; onChange: (n: number) => void; bad?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <button type="button" className="btn" style={{ width: 44, padding: 0, fontSize: 20 }} onClick={() => onChange(value - 1)} disabled={value <= 0} aria-label="Mniej">
        −
      </button>
      <span className="tabular" style={{ width: 32, textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: 22, color: bad ? 'var(--kom-light)' : 'var(--text)' }}>
        {value}
      </span>
      <button type="button" className="btn" style={{ width: 44, padding: 0, fontSize: 20 }} onClick={() => onChange(value + 1)} aria-label="Więcej">
        +
      </button>
    </div>
  );
}

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      style={{ width: 52, height: 30, borderRadius: 999, border: `1px solid ${checked ? 'var(--gold)' : 'var(--border)'}`, background: checked ? 'var(--gold)' : 'var(--surface-2)', position: 'relative', flex: 'none', padding: 0 }}
    >
      <span style={{ position: 'absolute', top: 3, left: checked ? 25 : 3, width: 22, height: 22, borderRadius: '50%', background: checked ? 'var(--gold-ink)' : 'var(--text-3)', transition: 'left 120ms ease' }} />
    </button>
  );
}
