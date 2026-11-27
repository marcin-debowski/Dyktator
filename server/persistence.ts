import fs from 'node:fs';
import path from 'node:path';
import type { GameEvent } from '../game/types';

export interface StoredGame {
  id: string;
  code: string;
  hostToken: string;
  createdAt: number;
  events: GameEvent[];
  /** Gra porzucona przez hosta – zostaje na dysku, ale nie jest ładowana. */
  archived?: boolean;
}

export interface Store {
  loadAll(): StoredGame[];
  save(game: StoredGame): void;
  remove(id: string): void;
}

/** Zapis każdej gry do data/games/<id>.json (atomowo: plik tymczasowy + rename). */
export function fileStore(dir: string): Store {
  fs.mkdirSync(dir, { recursive: true });
  return {
    loadAll() {
      const out: StoredGame[] = [];
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.json')) continue;
        try {
          const g = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as StoredGame;
          if (g.id && g.code && Array.isArray(g.events) && !g.archived) out.push(g);
        } catch (err) {
          console.warn(`Pomijam uszkodzony zapis ${f}:`, (err as Error).message);
        }
      }
      return out;
    },
    save(game) {
      const file = path.join(dir, `${game.id}.json`);
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(game, null, 1));
      fs.renameSync(tmp, file);
    },
    remove(id) {
      fs.rmSync(path.join(dir, `${id}.json`), { force: true });
    },
  };
}

export function memoryStore(initial: StoredGame[] = []): Store & { games: Map<string, StoredGame> } {
  const games = new Map(initial.map((g) => [g.id, structuredClone(g)]));
  return {
    games,
    loadAll: () => [...games.values()].filter((g) => !g.archived).map((g) => structuredClone(g)),
    save: (g) => void games.set(g.id, structuredClone(g)),
    remove: (id) => void games.delete(id),
  };
}
