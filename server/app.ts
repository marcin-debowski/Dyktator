import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../shared/protocol';
import { fileStore, type Store } from './persistence';
import { RoomManager, type Conn } from './rooms';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

/** Adresy IPv4 w sieci lokalnej (Wi-Fi / hotspot), prywatne zakresy najpierw. */
export function lanAddresses(): string[] {
  const out: { ip: string; virtual: boolean }[] = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    // Karty wirtualne (VirtualBox, WSL/Hyper-V, Docker, VMware) – na koniec listy.
    const virtual = /virtualbox|vbox|vethernet|wsl|hyper-v|docker|vmware|vmnet|loopback/i.test(name);
    for (const a of list ?? []) {
      // Prefiksy MAC: VirtualBox 0a:00:27 / 08:00:27, Hyper-V 00:15:5d, VMware 00:50:56.
      const vmac = /^(0a:00:27|08:00:27|00:15:5d|00:50:56)/i.test(a.mac);
      if (a.family === 'IPv4' && !a.internal) out.push({ ip: a.address, virtual: virtual || vmac });
    }
  }
  const score = ({ ip, virtual }: { ip: string; virtual: boolean }) =>
    (virtual ? 10 : 0) +
    (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : ip.startsWith('169.254.') ? 4 : 3);
  return out.sort((a, b) => score(a) - score(b)).map((x) => x.ip);
}

/**
 * Publiczne adresy aplikacji z PUBLIC_URL (po przecinku), np. „http://192.168.0.56:3000”.
 * Potrzebne w Dockerze i w chmurze, gdzie serwer nie widzi adresu, pod którym widzą go inni.
 */
export function publicUrls(): string[] {
  return (process.env.PUBLIC_URL ?? '')
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export interface ServerOptions {
  port: number;
  host?: string;
  staticDir?: string;
  store?: Store;
  dataDir?: string;
}

export function startServer(opts: ServerOptions) {
  const store = opts.store ?? fileStore(opts.dataDir ?? path.resolve('data/games'));
  let actualPort = opts.port;
  const rooms = new RoomManager(store, {
    lanUrls: () => {
      const pub = publicUrls();
      return pub.length ? pub : lanAddresses().map((ip) => `http://${ip}:${actualPort}`);
    },
  });

  const staticDir = opts.staticDir;
  const server = http.createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
      return;
    }
    if (!staticDir || !fs.existsSync(staticDir)) {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Brak zbudowanego frontendu. Uruchom: npm run build (albo npm start).');
      return;
    }
    const url = new URL(req.url ?? '/', 'http://x');
    let rel = decodeURIComponent(url.pathname);
    let file = path.normalize(path.join(staticDir, rel));
    if (!file.startsWith(path.normalize(staticDir))) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      // Trasy aplikacji (/host, /zegar) → index.html
      rel = '/index.html';
      file = path.join(staticDir, rel);
    }
    const ext = path.extname(file);
    const headers: Record<string, string> = { 'content-type': MIME[ext] ?? 'application/octet-stream' };
    headers['cache-control'] = rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });

  const wss = new WebSocketServer({ server, path: '/ws' });
  const alive = new WeakMap<WebSocket, boolean>();

  wss.on('connection', (ws) => {
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    const conn: Conn = {
      kind: null,
      roomId: null,
      send: (msg: ServerMessage) => {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
      },
    };
    ws.on('message', (data) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof (msg as { t?: unknown }).t !== 'string') return;
      try {
        rooms.handle(conn, msg);
      } catch (err) {
        console.error('Błąd obsługi wiadomości', msg.t, err);
        conn.send({ t: 'host:error', message: 'Błąd serwera: ' + (err as Error).message });
      }
    });
    ws.on('close', () => rooms.disconnect(conn));
    ws.on('error', () => rooms.disconnect(conn));
  });

  // Wykrywanie zerwanych połączeń (tablet uśpiony, wyszedł z Wi-Fi).
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, 10_000);

  const ready = new Promise<number>((resolve) => {
    server.listen(opts.port, opts.host ?? '0.0.0.0', () => {
      const addr = server.address();
      actualPort = typeof addr === 'object' && addr ? addr.port : opts.port;
      resolve(actualPort);
    });
  });

  return {
    ready,
    rooms,
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(heartbeat);
        for (const ws of wss.clients) ws.terminate();
        wss.close();
        server.close(() => resolve());
      }),
  };
}
