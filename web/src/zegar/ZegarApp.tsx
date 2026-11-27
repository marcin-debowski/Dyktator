import { useEffect, useState } from 'react';
import type { PublicState } from '../../../game/publicView';
import { useGameSocket, useServerNow, useSocketStatus } from '../net/socket';
import { OfflineBar, Stage } from '../ui/common';
import { ZegarAnnouncement } from './ZegarAnnouncement';
import { ZegarGameOver, ZegarLastChance } from './ZegarEnd';
import { ZegarKod } from './ZegarKod';
import { ZegarPhase } from './ZegarPhase';
import { ZegarWaiting } from './ZegarWaiting';
import { ScreenTransition, type EnterVariant } from './ScreenTransition';
import { HiddenLeave } from './HiddenLeave';
import { enterFullscreen } from '../ui/fullscreen';

const CODE_KEY = 'dyktator.zegar.code';
/** Jak długo pokazywać ogłoszenie (albo do kolejnej akcji hosta). */
const ANNOUNCE_MS = 10_000;

export function ZegarApp() {
  const [code, setCode] = useState<string | null>(() => localStorage.getItem(CODE_KEY));
  const [state, setState] = useState<PublicState | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const sock = useGameSocket((s) => {
    const saved = localStorage.getItem(CODE_KEY);
    if (saved) s.send({ t: 'clock:join', code: saved });
  });
  const status = useSocketStatus(sock);
  const now = useServerNow(sock, 250);

  useEffect(
    () =>
      sock?.subscribe((m) => {
        if (m.t === 'clock:state') {
          localStorage.setItem(CODE_KEY, m.code);
          setCode(m.code);
          setState(m.state);
          setError('');
          setPending(false);
        } else if (m.t === 'clock:notFound') {
          localStorage.removeItem(CODE_KEY);
          setCode(null);
          setState(null);
          setPending(false);
          setError('Nie ma gry o tym kodzie. Sprawdź kod na laptopie hosta.');
        } else if (m.t === 'clock:kicked') {
          localStorage.removeItem(CODE_KEY);
          setCode(null);
          setState(null);
          setError('Host wygenerował nowy kod gry. Wpisz nowy kod z laptopa hosta.');
        }
      }),
    [sock],
  );

  // Ekran blokady wygaszania (Wake Lock), żeby tablet nie gasł w trakcie gry.
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const req = async () => {
      try {
        lock = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<typeof lock> } }).wakeLock?.request('screen') ?? null;
      } catch {
        /* brak wsparcia albo brak HTTPS – trudno */
      }
    };
    req();
    const onVis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  const offline = status !== 'open';

  if (!code || !state) {
    return (
      <>
        <OfflineBar show={status === 'closed'} />
        <Stage width={1280} height={800}>
          <ZegarKod
            error={error}
            pending={pending || (!!code && !state)}
            disabled={offline}
            onSubmit={(c) => {
              void enterFullscreen(); // dotknięcie „Połącz z grą” = gest użytkownika
              setError('');
              setPending(true);
              localStorage.setItem(CODE_KEY, c);
              if (!sock?.send({ t: 'clock:join', code: c })) setPending(false);
            }}
            onChange={() => setError('')}
          />
        </Stage>
      </>
    );
  }

  const a = state.announcement;
  const showAnnouncement =
    a !== null && a.seq === state.seq && now - a.at < ANNOUNCE_MS && (state.phase === 'nomination' || state.phase === 'agenda' || state.phase === 'voting');

  let screen;
  let key: string;
  let enter: EnterVariant = 'soft';
  let sweep: string | undefined;
  if (state.phase === 'setup' || state.phase === 'roleDraw') {
    screen = <ZegarWaiting state={state} code={code} />;
    key = 'waiting';
  } else if (state.phase === 'gameOver') {
    screen = <ZegarGameOver state={state} />;
    key = 'gameOver';
    enter = 'big';
    sweep = state.result?.winner === 'kom' ? '#D6453B' : '#4A86E0';
  } else if (state.phase === 'lastChance') {
    screen = <ZegarLastChance state={state} now={now} />;
    key = 'lastChance';
    enter = 'big';
    sweep = '#D6453B';
  } else if (showAnnouncement) {
    screen = <ZegarAnnouncement state={state} announcement={a!} />;
    key = `ann-${a!.seq}`;
    enter = 'big';
    sweep =
      a!.kind === 'agenda'
        ? a!.faction === 'dem' ? '#4A86E0' : '#D6453B'
        : a!.annulled ? '#A8A29A' : a!.accepted ? '#2F7A4A' : '#E9B949';
  } else {
    screen = <ZegarPhase state={state} now={now} />;
    key = 'phase';
  }

  return (
    <>
      <OfflineBar show={offline} text="Brak połączenia z laptopem hosta – łączę ponownie…" />
      <Stage width={1280} height={800}>
        <div style={{ position: 'relative', width: 1280, height: 800 }}>
          <ScreenTransition screenKey={key} enter={enter} sweep={sweep}>
            {screen}
          </ScreenTransition>
          <HiddenLeave
            onLeave={() => {
              sock?.send({ t: 'clock:leave' });
              localStorage.removeItem(CODE_KEY);
              setCode(null);
              setState(null);
              setError('');
            }}
          />
        </div>
      </Stage>
    </>
  );
}
