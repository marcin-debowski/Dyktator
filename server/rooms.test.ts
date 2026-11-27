import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { defaultSettings } from '../game/roles';
import type { ClientMessage, ServerMessage } from '../shared/protocol';
import { startServer } from './app';
import { memoryStore } from './persistence';
import { RoomManager, type Conn } from './rooms';

class FakeConn implements Conn {
  kind: Conn['kind'] = null;
  roomId: string | null = null;
  inbox: ServerMessage[] = [];
  send(m: ServerMessage) {
    this.inbox.push(m);
  }
  last<T extends ServerMessage['t']>(t: T): Extract<ServerMessage, { t: T }> | undefined {
    return [...this.inbox].reverse().find((m) => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  }
}

function setup() {
  const store = memoryStore();
  const rooms = new RoomManager(store, { random: () => 0.999999 });
  const host = new FakeConn();
  rooms.handle(host, { t: 'host:create' });
  const session = host.last('host:welcome')!.session;
  return { store, rooms, host, session };
}

const settings = { ...defaultSettings(), hostPin: '1234' };

describe('RoomManager', () => {
  it('tworzy grę z 4-cyfrowym kodem', () => {
    const { session, host } = setup();
    expect(session.code).toMatch(/^\d{4}$/);
    expect(host.last('host:state')?.clockConnected).toBe(false);
  });

  it('Zegar ze złym kodem dostaje notFound, z dobrym – stan publiczny; host widzi połączenie', () => {
    const { rooms, host, session } = setup();
    const clock = new FakeConn();
    const wrong = session.code === '0000' ? '0001' : '0000';
    rooms.handle(clock, { t: 'clock:join', code: wrong });
    expect(clock.last('clock:notFound')).toBeDefined();
    rooms.handle(clock, { t: 'clock:join', code: session.code });
    expect(clock.last('clock:state')?.state.phase).toBe('setup');
    expect(host.last('host:state')?.clockConnected).toBe(true);
    rooms.disconnect(clock);
    expect(host.last('host:state')?.clockConnected).toBe(false);
  });

  it('Zegar nie może wysyłać komend hosta', () => {
    const { rooms, session } = setup();
    const clock = new FakeConn();
    rooms.handle(clock, { t: 'clock:join', code: session.code });
    rooms.handle(clock, { t: 'host:command', command: { type: 'SAVE_SETTINGS', settings } });
    expect(clock.last('host:error')?.message).toMatch(/uprawnień/);
  });

  it('Zegar może sam się odłączyć – host od razu to widzi', () => {
    const { rooms, host, session } = setup();
    const clock = new FakeConn();
    rooms.handle(clock, { t: 'clock:join', code: session.code });
    expect(host.last('host:state')?.clockConnected).toBe(true);
    rooms.handle(clock, { t: 'clock:leave' });
    expect(host.last('host:state')?.clockConnected).toBe(false);
    expect(clock.roomId).toBeNull();
  });

  it('host nie może się „odłączyć jako Zegar”', () => {
    const { rooms, host } = setup();
    rooms.handle(host, { t: 'clock:leave' });
    expect(host.kind).toBe('host');
    expect(host.roomId).not.toBeNull();
  });

  it('nowy kod rozłącza dotychczasowy Zegar', () => {
    const { rooms, host, session } = setup();
    const clock = new FakeConn();
    rooms.handle(clock, { t: 'clock:join', code: session.code });
    rooms.handle(host, { t: 'host:newCode' });
    expect(clock.last('clock:kicked')).toBeDefined();
    const newCode = host.last('host:welcome')!.session.code;
    expect(newCode).not.toBe(session.code);
    expect(host.last('host:state')?.clockConnected).toBe(false);
    const again = new FakeConn();
    rooms.handle(again, { t: 'clock:join', code: session.code });
    expect(again.last('clock:notFound')).toBeDefined();
  });

  it('komendy trafiają do logu, błędy walidacji wracają do hosta, Cofnij usuwa zdarzenie', () => {
    const { rooms, host, store, session } = setup();
    rooms.handle(host, { t: 'host:command', command: { type: 'START_ROLE_DRAW' } });
    expect(host.last('host:error')?.message).toMatch(/PIN/);
    rooms.handle(host, { t: 'host:command', command: { type: 'SAVE_SETTINGS', settings } });
    rooms.handle(host, { t: 'host:command', command: { type: 'START_ROLE_DRAW' } });
    expect(host.last('host:state')?.state.phase).toBe('roleDraw');
    expect(store.games.get(session.gameId)?.events).toHaveLength(2);
    rooms.handle(host, { t: 'host:undo' });
    expect(host.last('host:state')?.state.phase).toBe('setup');
    expect(store.games.get(session.gameId)?.events).toHaveLength(1);
  });

  it('host wznawia sesję tokenem, zły token = host:unknown', () => {
    const { rooms, session } = setup();
    const h2 = new FakeConn();
    rooms.handle(h2, { t: 'host:resume', gameId: session.gameId, hostToken: 'zly' });
    expect(h2.last('host:unknown')).toBeDefined();
    rooms.handle(h2, { t: 'host:resume', gameId: session.gameId, hostToken: session.hostToken });
    expect(h2.last('host:state')).toBeDefined();
  });

  it('przejęcie hosta na innym urządzeniu wymaga PIN-u hosta', () => {
    const { rooms, host, session } = setup();
    const other = new FakeConn();
    rooms.handle(other, { t: 'host:claim', code: session.code, pin: '' });
    expect(other.last('host:error')).toBeDefined();
    rooms.handle(host, { t: 'host:command', command: { type: 'SAVE_SETTINGS', settings } });
    rooms.handle(other, { t: 'host:claim', code: session.code, pin: '9999' });
    expect(other.last('host:welcome')).toBeUndefined();
    rooms.handle(other, { t: 'host:claim', code: session.code, pin: '1234' });
    expect(other.last('host:welcome')?.session.hostToken).toBe(session.hostToken);
  });

  it('po restarcie serwera gra jest odtwarzana z zapisu', () => {
    const { rooms, host, store, session } = setup();
    rooms.handle(host, { t: 'host:command', command: { type: 'SAVE_SETTINGS', settings } });
    rooms.handle(host, { t: 'host:command', command: { type: 'START_ROLE_DRAW' } });
    const restarted = new RoomManager(memoryStore(store.loadAll()));
    const h = new FakeConn();
    restarted.handle(h, { t: 'host:resume', gameId: session.gameId, hostToken: session.hostToken });
    expect(h.last('host:state')?.state.phase).toBe('roleDraw');
    const clock = new FakeConn();
    restarted.handle(clock, { t: 'clock:join', code: session.code });
    expect(clock.last('clock:state')).toBeDefined();
  });

  it('porzucenie gry tworzy nową i rozłącza Zegar', () => {
    const { rooms, host, session } = setup();
    const clock = new FakeConn();
    rooms.handle(clock, { t: 'clock:join', code: session.code });
    rooms.handle(host, { t: 'host:abandon' });
    expect(clock.last('clock:kicked')).toBeDefined();
    expect(host.last('host:welcome')!.session.gameId).not.toBe(session.gameId);
    expect(rooms.roomCount).toBe(1);
  });
});

describe('serwer WebSocket (integracja)', () => {
  let close: (() => Promise<void>) | null = null;
  afterEach(async () => {
    await close?.();
    close = null;
  });

  function client(port: number) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const inbox: ServerMessage[] = [];
    const waiters: { pred: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }[] = [];
    ws.on('message', (d) => {
      const m = JSON.parse(String(d)) as ServerMessage;
      inbox.push(m);
      for (const w of [...waiters]) if (w.pred(m)) {
        waiters.splice(waiters.indexOf(w), 1);
        w.resolve(m);
      }
    });
    const open = new Promise((r) => ws.on('open', r));
    return {
      inbox,
      open,
      send: (m: ClientMessage) => ws.send(JSON.stringify(m)),
      waitFor: <T extends ServerMessage['t']>(t: T, pred: (m: Extract<ServerMessage, { t: T }>) => boolean = () => true) =>
        new Promise<Extract<ServerMessage, { t: T }>>((resolve, reject) => {
          const seen = inbox.find((m) => m.t === t && pred(m as Extract<ServerMessage, { t: T }>));
          if (seen) return resolve(seen as Extract<ServerMessage, { t: T }>);
          const timer = setTimeout(() => reject(new Error('timeout ' + t)), 2000);
          waiters.push({
            pred: (m) => m.t === t && pred(m as Extract<ServerMessage, { t: T }>),
            resolve: (m) => {
              clearTimeout(timer);
              resolve(m as Extract<ServerMessage, { t: T }>);
            },
          });
        }),
    };
  }

  it('Host i Zegar synchronizują się, a Zegar nigdy nie dostaje ról przed końcem gry', async () => {
    const srv = startServer({ port: 0, host: '127.0.0.1', store: memoryStore() });
    close = srv.close;
    const port = await srv.ready;

    const host = client(port);
    await host.open;
    const welcome = host.waitFor('host:welcome');
    host.send({ t: 'host:create' });
    const { session } = await welcome;

    const clock = client(port);
    await clock.open;
    const joined = clock.waitFor('clock:state');
    const hostSees = host.waitFor('host:state', (m) => m.clockConnected);
    clock.send({ t: 'clock:join', code: session.code });
    await joined;
    await hostSees;

    host.send({ t: 'host:command', command: { type: 'SAVE_SETTINGS', settings } });
    host.send({ t: 'host:command', command: { type: 'START_ROLE_DRAW' } });
    for (let i = 0; i < 12; i++) {
      host.send({ t: 'host:command', command: { type: 'DRAW_ROLE' } });
      host.send({ t: 'host:command', command: { type: 'CONFIRM_ROLE', pin: null } });
    }
    const drawn = await host.waitFor('host:state', (m) => m.state.phase === 'nomination');
    // Role są tasowane losowo – strzelec i cel ze stanu hosta (cel ≠ lider p1 i zastępca p5).
    const shooter = drawn.state.players.find((p) => p.role === 'komunista')!.id;
    const target = drawn.state.players.find((p) => !['p1', 'p5', shooter].includes(p.id) && p.role !== 'doktor')!.id;
    host.send({ t: 'host:command', command: { type: 'NOMINATE_DEPUTY', deputyId: 'p5' } });
    host.send({ t: 'host:command', command: { type: 'REPORT_ACTION', kind: 'shot', actorId: shooter, targetId: target } });
    host.send({ t: 'host:command', command: { type: 'END_VOTING' } });

    const after = await clock.waitFor('clock:state', (m) => m.state.announcement?.kind === 'vote');
    expect(after.state.players.find((p) => p.id === target)?.alive).toBe(false);
    expect(host.inbox.filter((m) => m.t === 'host:error')).toEqual([]);

    const hostState = await host.waitFor('host:state', (m) => m.state.seq === after.state.seq);
    expect(hostState.state.players.some((p) => p.role === 'dyktator')).toBe(true);

    const everything = JSON.stringify(clock.inbox);
    for (const word of ['dyktator', 'komunista', 'agent', 'szaleniec', 'doktor', 'detektyw', 'hostPin', 'hostToken', '"role"', 'actions'])
      expect(everything.toLowerCase()).not.toContain(word.toLowerCase());
  });
});
