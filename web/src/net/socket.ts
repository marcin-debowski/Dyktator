import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ClientMessage, ServerMessage } from '../../../shared/protocol';

export type SocketStatus = 'connecting' | 'open' | 'closed';

/**
 * WebSocket z automatycznym ponownym łączeniem. Po każdym (ponownym) połączeniu
 * wywołuje onOpen – tam klient wysyła resume/join.
 */
export class GameSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<(m: ServerMessage) => void>();
  private statusListeners = new Set<() => void>();
  private retry = 0;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  status: SocketStatus = 'connecting';
  /** serverNow - Date.now(), aktualizowane przy każdej wiadomości. */
  clockOffset = 0;

  constructor(private onOpen: (s: GameSocket) => void) {
    this.connect();
    window.addEventListener('online', this.reconnectNow);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  private url() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/ws`;
  }

  private setStatus(s: SocketStatus) {
    this.status = s;
    for (const l of this.statusListeners) l();
  }

  private connect = () => {
    if (this.stopped) return;
    this.setStatus('connecting');
    const ws = new WebSocket(this.url());
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.setStatus('open');
      this.onOpen(this);
      this.pingTimer = setInterval(() => this.send({ t: 'ping' }), 15_000);
    };
    ws.onmessage = (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if ('serverNow' in msg && typeof msg.serverNow === 'number') this.clockOffset = msg.serverNow - Date.now();
      for (const l of this.listeners) l(msg);
    };
    ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.ws = null;
      if (this.stopped) return;
      this.setStatus('closed');
      const delay = Math.min(3000, 300 * 2 ** this.retry++);
      this.timer = setTimeout(this.connect, delay);
    };
    ws.onerror = () => ws.close();
  };

  private reconnectNow = () => {
    if (this.ws || this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.connect();
  };

  private onVisible = () => {
    if (document.visibilityState === 'visible') this.reconnectNow();
  };

  send(msg: ClientMessage): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  subscribe(fn: (m: ServerMessage) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  subscribeStatus = (fn: () => void) => {
    this.statusListeners.add(fn);
    return () => void this.statusListeners.delete(fn);
  };

  getStatus = () => this.status;

  close() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    window.removeEventListener('online', this.reconnectNow);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.ws?.close();
  }
}

/** Tworzy gniazdo w efekcie (bezpieczne dla StrictMode) i zamyka je przy odmontowaniu. */
export function useGameSocket(onOpen: (s: GameSocket) => void): GameSocket | null {
  const [sock, setSock] = useState<GameSocket | null>(null);
  const cb = useRef(onOpen);
  cb.current = onOpen;
  useEffect(() => {
    const s = new GameSocket((x) => cb.current(x));
    setSock(s);
    return () => s.close();
  }, []);
  return sock;
}

export function useSocketStatus(sock: GameSocket | null): SocketStatus {
  return useSyncExternalStore(
    sock ? sock.subscribeStatus : () => () => {},
    sock ? sock.getStatus : () => 'connecting' as SocketStatus,
  );
}

/** Aktualny czas serwera, odświeżany co `ms` milisekund. */
export function useServerNow(sock: GameSocket | null, ms = 250): number {
  const [now, setNow] = useState(() => Date.now() + (sock?.clockOffset ?? 0));
  const ref = useRef(sock);
  ref.current = sock;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + (ref.current?.clockOffset ?? 0)), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
