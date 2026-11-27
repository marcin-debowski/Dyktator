import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Command } from '../../../game/types';
import type { HostPayload, HostSession } from '../../../shared/protocol';
import { useGameSocket, useServerNow, useSocketStatus, type GameSocket } from '../net/socket';
import { OfflineBar, Toast } from '../ui/common';
import { HostGameOver } from './HostGameOver';
import { HostKod } from './HostKod';
import { HostLastChance } from './HostLastChance';
import { HostPanel } from './HostPanel';
import { HostRoleDraw } from './HostRoleDraw';
import { HostSettings } from './HostSettings';

const SESSION_KEY = 'dyktator.host.session';

export interface HostApi {
  payload: HostPayload;
  state: HostPayload['state'];
  now: number;
  online: boolean;
  cmd: (c: Command) => void;
  undo: () => void;
  newCode: () => void;
  abandon: () => void;
  /** Przejęcie istniejącej gry (kod gry + PIN hosta) na tym urządzeniu. */
  claim: (code: string, pin: string) => void;
  /** Wyświetl komunikat (np. błąd walidacji po stronie klienta). */
  toast: (msg: string) => void;
}

const Ctx = createContext<HostApi | null>(null);
export function useHost(): HostApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useHost poza HostApp');
  return v;
}

function loadSession(): HostSession | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function HostApp() {
  const [payload, setPayload] = useState<HostPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Kroki przed losowaniem: ekran kodu → ustawienia. */
  const [setupStep, setSetupStep] = useState<'code' | 'settings'>('code');

  const sock = useGameSocket((s) => {
    const session = loadSession();
    if (session) s.send({ t: 'host:resume', gameId: session.gameId, hostToken: session.hostToken });
    else s.send({ t: 'host:create' });
  });
  const status = useSocketStatus(sock);
  const now = useServerNow(sock, 250);

  useEffect(
    () =>
      sock?.subscribe((m) => {
        switch (m.t) {
          case 'host:welcome':
            localStorage.setItem(SESSION_KEY, JSON.stringify(m.session));
            break;
          case 'host:unknown':
            localStorage.removeItem(SESSION_KEY);
            sock?.send({ t: 'host:create' });
            break;
          case 'host:state':
            setPayload((prev) => {
              // Po „Nowej grze” z ekranu końca gry od razu do ustawień.
              if (prev?.state.phase === 'gameOver' && m.state.phase === 'setup') setSetupStep('settings');
              return { state: m.state, code: m.code, clockConnected: m.clockConnected, canUndo: m.canUndo, lanUrls: m.lanUrls };
            });
            break;
          case 'host:error':
            setError(m.message);
            break;
        }
      }),
    [sock],
  );

  const online = status === 'open';
  const send = useCallback(
    (msg: Parameters<GameSocket['send']>[0]) => {
      if (!sock?.send(msg)) setError('Brak połączenia z serwerem – spróbuj za chwilę.');
    },
    [sock],
  );

  const api: HostApi | null = payload
    ? {
        payload,
        state: payload.state,
        now,
        online,
        cmd: (command) => send({ t: 'host:command', command }),
        undo: () => send({ t: 'host:undo' }),
        newCode: () => send({ t: 'host:newCode' }),
        abandon: () => {
          setSetupStep('code');
          send({ t: 'host:abandon' });
        },
        claim: (code, pin) => send({ t: 'host:claim', code, pin }),
        toast: setError,
      }
    : null;

  const clearError = useCallback(() => setError(null), []);

  if (!api) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', fontSize: 18 }}>
        <OfflineBar show={status === 'closed'} />
        Łączenie z serwerem gry…
      </div>
    );
  }

  const phase = api.state.phase;
  let screen;
  if (phase === 'setup') {
    screen = setupStep === 'code' ? <HostKod onNext={() => setSetupStep('settings')} /> : <HostSettings onBack={() => setSetupStep('code')} />;
  } else if (phase === 'roleDraw') screen = <HostRoleDraw />;
  else if (phase === 'lastChance') screen = <HostLastChance />;
  else if (phase === 'gameOver') screen = <HostGameOver />;
  else screen = <HostPanel />;

  return (
    <Ctx.Provider value={api}>
      <OfflineBar show={!online} />
      {screen}
      <Toast message={error} onDone={clearError} />
    </Ctx.Provider>
  );
}
