import type { Faction, Role, RolePool, Settings } from './types';

export interface RoleInfo {
  name: string;
  faction: Faction;
  description: string;
}

export const ROLE_INFO: Record<Role, RoleInfo> = {
  demokrata: {
    name: 'Demokrata',
    faction: 'dem',
    description: 'Nie dopuść do uchwalenia 5 agend komunistycznych. Uchwalcie 5 demokratycznych.',
  },
  doktor: {
    name: 'Doktor',
    faction: 'dem',
    description: 'Co rundę chronisz jednego gracza przed strzałem. Zgłoś to hostowi w trakcie głosowania.',
  },
  detektyw: {
    name: 'Detektyw',
    faction: 'dem',
    description: 'Co rundę sprawdzasz u hosta frakcję jednego gracza. Dyktator wyjdzie Ci jako Demokrata.',
  },
  komunista: {
    name: 'Komunista',
    faction: 'kom',
    description: 'Przejmijcie władzę: 5 agend komunistycznych. Masz 1 strzał na całą grę.',
  },
  dyktator: {
    name: 'Dyktator',
    faction: 'kom',
    description: 'Doprowadź komunistów do władzy i przeżyj. Nie wiesz, kto jest komunistą.',
  },
  agent: {
    name: 'Agent Specjalny',
    faction: 'neu',
    description: 'Co rundę możesz oddać 1 strzał. Twój cel: dwaj komuniści, którzy nie są Dyktatorem.',
  },
  szaleniec: {
    name: 'Szaleniec',
    faction: 'neu',
    description: 'Wygrywasz, jeśli zostaniesz wyeliminowany.',
  },
};

export const FACTION_NAME: Record<Faction, string> = {
  dem: 'Demokraci',
  kom: 'Komuniści',
  neu: 'Neutralny',
};

/** Nazwa frakcji w liczbie pojedynczej (wynik Detektywa). */
export const FACTION_SINGULAR: Record<Faction, string> = {
  dem: 'Demokrata',
  kom: 'Komunista',
  neu: 'Neutralny',
};

export function roleFaction(role: Role): Faction {
  return ROLE_INFO[role].faction;
}

/** Co zobaczy Detektyw: Dyktator wychodzi jako Demokrata. */
export function detectiveResult(role: Role): Faction {
  if (role === 'dyktator') return 'dem';
  return roleFaction(role);
}

export function emptyPool(): RolePool {
  return { demokrata: 0, doktor: 0, detektyw: 0, komunista: 0, dyktator: 0, agent: 0, szaleniec: 0 };
}

/** Domyślna pula dla 12 graczy. */
export const DEFAULT_POOL_12: RolePool = {
  demokrata: 5,
  doktor: 1,
  detektyw: 1,
  komunista: 2,
  dyktator: 1,
  agent: 1,
  szaleniec: 1,
};

/**
 * Sugerowana pula dla dowolnej liczby graczy: zaczyna od puli dla 12
 * i dopasowuje liczbę zwykłych Demokratów (host może to potem edytować).
 */
export function suggestedPool(playerCount: number): RolePool {
  const pool = { ...DEFAULT_POOL_12 };
  const special = poolSize(pool) - pool.demokrata;
  pool.demokrata = Math.max(0, playerCount - special);
  return pool;
}

export function poolSize(pool: RolePool): number {
  return Object.values(pool).reduce((a, b) => a + b, 0);
}

export function poolToDeck(pool: RolePool): Role[] {
  const deck: Role[] = [];
  for (const [role, n] of Object.entries(pool) as [Role, number][]) {
    for (let i = 0; i < n; i++) deck.push(role);
  }
  return deck;
}

export function defaultSettings(): Settings {
  return {
    players: Array.from({ length: 12 }, (_, i) => ({
      id: `p${i + 1}`,
      name: `Gracz ${String(i + 1).padStart(2, '0')}`,
    })),
    rolePool: { ...DEFAULT_POOL_12 },
    timers: { nominationMin: 15, votingMin: 15, lastChanceMin: 5 },
    hostPin: '',
    announceDoctorSaves: false,
  };
}

/** Walidacja ustawień – zwraca listę błędów (pusta = OK). */
export function validateSettings(s: Settings): string[] {
  const errors: string[] = [];
  const n = s.players.length;
  if (n < 3) errors.push('Potrzeba co najmniej 3 graczy.');
  const names = s.players.map((p) => p.name.trim());
  if (names.some((x) => x === '')) errors.push('Każdy gracz musi mieć imię.');
  const lower = names.map((x) => x.toLowerCase());
  if (new Set(lower).size !== lower.length) errors.push('Imiona graczy muszą być różne.');
  if (new Set(s.players.map((p) => p.id)).size !== n) errors.push('Zduplikowane identyfikatory graczy.');
  const size = poolSize(s.rolePool);
  if (size !== n) errors.push(`Liczba ról (${size}) musi być równa liczbie graczy (${n}).`);
  if (s.rolePool.dyktator !== 1) errors.push('W puli musi być dokładnie 1 Dyktator.');
  if (Object.values(s.rolePool).some((v) => !Number.isInteger(v) || v < 0))
    errors.push('Liczby ról muszą być nieujemnymi liczbami całkowitymi.');
  const t = s.timers;
  if ([t.nominationMin, t.votingMin, t.lastChanceMin].some((m) => !(m > 0)))
    errors.push('Czasy faz muszą być dodatnie.');
  if (!/^\d{4}$/.test(s.hostPin)) errors.push('PIN hosta musi mieć 4 cyfry.');
  return errors;
}
