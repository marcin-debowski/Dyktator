// Pokoje gier: log zdarzeń, połączenia Hosta i Zegara, rozsyłanie stanu.
// Niezależne od biblioteki WebSocket – dostaje „połączenia” z metodą send().
import { randomBytes, randomInt } from 'node:crypto';
import { decide } from '../game/commands';
import { toPublicState } from '../game/publicView';
import { apply, replay } from '../game/reducer';
import type { GameState } from '../game/types';
import type { ClientMessage, ServerMessage } from '../shared/protocol';
import type { Store, StoredGame } from './persistence';

export interface Conn {
  send(msg: ServerMessage): void;
  kind: 'host' | 'clock' | null;
  roomId: string | null;
}

interface Room {
  stored: StoredGame;
  state: GameState;
  hosts: Set<Conn>;
  clocks: Set<Conn>;
}

export interface RoomOptions {
  now?: () => number;
  random?: () => number;
  lanUrls?: () => string[];
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private now: () => number;
  private random: () => number;
  private lanUrls: () => string[];

  constructor(
    private store: Store,
    opts: RoomOptions = {},
  ) {
    this.now = opts.now ?? Date.now;
    this.random = opts.random ?? Math.random;
    this.lanUrls = opts.lanUrls ?? (() => []);
    for (const g of store.loadAll()) {
      try {
        this.rooms.set(g.id, { stored: g, state: replay(g.events), hosts: new Set(), clocks: new Set() });
      } catch (err) {
        console.warn(`Nie udało się odtworzyć gry ${g.id}:`, (err as Error).message);
      }
    }
  }

  get roomCount() {
    return this.rooms.size;
  }

  findByCode(code: string): Room | undefined {
    for (const r of this.rooms.values()) if (r.stored.code === code) return r;
    return undefined;
  }

  private newCode(): string {
    const used = new Set([...this.rooms.values()].map((r) => r.stored.code));
    for (let i = 0; i < 1000; i++) {
      const c = String(randomInt(0, 10_000)).padStart(4, '0');
      if (!used.has(c)) return c;
    }
    throw new Error('Brak wolnych kodów gry');
  }

  private persist(room: Room) {
    this.store.save(room.stored);
  }

  private hostPayload(room: Room): ServerMessage {
    return {
      t: 'host:state',
      serverNow: this.now(),
      state: room.state,
      code: room.stored.code,
      clockConnected: room.clocks.size > 0,
      canUndo: room.stored.events.length > 0,
      lanUrls: this.lanUrls(),
    };
  }

  private clockPayload(room: Room): ServerMessage {
    return { t: 'clock:state', code: room.stored.code, state: toPublicState(room.state), serverNow: this.now() };
  }

  private broadcast(room: Room) {
    const h = this.hostPayload(room);
    for (const c of room.hosts) c.send(h);
    if (room.clocks.size) {
      const p = this.clockPayload(room);
      for (const c of room.clocks) c.send(p);
    }
  }

  private detach(conn: Conn) {
    if (!conn.roomId) return;
    const room = this.rooms.get(conn.roomId);
    conn.roomId = null;
    const wasClock = conn.kind === 'clock';
    conn.kind = null;
    if (!room) return;
    room.hosts.delete(conn);
    room.clocks.delete(conn);
    if (wasClock) this.broadcast(room);
  }

  private attachHost(conn: Conn, room: Room) {
    this.detach(conn);
    conn.kind = 'host';
    conn.roomId = room.stored.id;
    room.hosts.add(conn);
    const { id, code, hostToken } = room.stored;
    conn.send({ t: 'host:welcome', session: { gameId: id, code, hostToken }, serverNow: this.now() });
    conn.send(this.hostPayload(room));
  }

  private hostRoom(conn: Conn): Room | undefined {
    if (conn.kind !== 'host' || !conn.roomId) return undefined;
    return this.rooms.get(conn.roomId);
  }

  createGame(): Room {
    const id = `${new Date(this.now()).toISOString().slice(0, 10)}-${randomBytes(4).toString('hex')}`;
    const stored: StoredGame = {
      id,
      code: this.newCode(),
      hostToken: randomBytes(16).toString('hex'),
      createdAt: this.now(),
      events: [],
    };
    const room: Room = { stored, state: replay([]), hosts: new Set(), clocks: new Set() };
    this.rooms.set(id, room);
    this.persist(room);
    return room;
  }

  handle(conn: Conn, msg: ClientMessage) {
    switch (msg.t) {
      case 'ping':
        return conn.send({ t: 'pong', serverNow: this.now() });

      case 'host:create':
        return this.attachHost(conn, this.createGame());

      case 'host:resume': {
        const room = this.rooms.get(msg.gameId);
        if (!room || room.stored.hostToken !== msg.hostToken) return conn.send({ t: 'host:unknown' });
        return this.attachHost(conn, room);
      }

      case 'host:claim': {
        const room = this.findByCode(String(msg.code));
        const pin = room?.state.settings.hostPin;
        if (!room || !pin || pin !== msg.pin)
          return conn.send({ t: 'host:error', message: 'Zły kod gry albo PIN hosta.' });
        return this.attachHost(conn, room);
      }

      case 'host:command': {
        const room = this.hostRoom(conn);
        if (!room) return conn.send({ t: 'host:error', message: 'Brak uprawnień hosta.' });
        const r = decide(room.state, msg.command, { now: this.now(), random: this.random });
        if (!r.ok) return conn.send({ t: 'host:error', message: r.error });
        room.stored.events.push(r.event);
        room.state = apply(room.state, r.event);
        this.persist(room);
        return this.broadcast(room);
      }

      case 'host:undo': {
        const room = this.hostRoom(conn);
        if (!room) return conn.send({ t: 'host:error', message: 'Brak uprawnień hosta.' });
        if (room.stored.events.length === 0) return conn.send({ t: 'host:error', message: 'Nie ma czego cofnąć.' });
        room.stored.events.pop();
        room.state = replay(room.stored.events);
        this.persist(room);
        return this.broadcast(room);
      }

      case 'host:newCode': {
        const room = this.hostRoom(conn);
        if (!room) return conn.send({ t: 'host:error', message: 'Brak uprawnień hosta.' });
        room.stored.code = this.newCode();
        for (const c of [...room.clocks]) {
          c.send({ t: 'clock:kicked' });
          this.detach(c);
        }
        this.persist(room);
        for (const h of room.hosts) {
          const { id, code, hostToken } = room.stored;
          h.send({ t: 'host:welcome', session: { gameId: id, code, hostToken }, serverNow: this.now() });
        }
        return this.broadcast(room);
      }

      case 'host:abandon': {
        const room = this.hostRoom(conn);
        if (!room) return conn.send({ t: 'host:error', message: 'Brak uprawnień hosta.' });
        room.stored.archived = true;
        this.persist(room);
        this.rooms.delete(room.stored.id);
        for (const c of [...room.clocks]) {
          c.send({ t: 'clock:kicked' });
          c.roomId = null;
          c.kind = null;
        }
        for (const h of room.hosts) {
          h.roomId = null;
          h.kind = null;
        }
        return this.attachHost(conn, this.createGame());
      }

      case 'clock:leave': {
        if (conn.kind === 'clock') this.detach(conn);
        return;
      }

      case 'clock:join': {
        const room = this.findByCode(String(msg.code));
        if (!room) return conn.send({ t: 'clock:notFound' });
        this.detach(conn);
        conn.kind = 'clock';
        conn.roomId = room.stored.id;
        room.clocks.add(conn);
        return this.broadcast(room);
      }
    }
  }

  disconnect(conn: Conn) {
    this.detach(conn);
  }
}
