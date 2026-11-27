// Czyste funkcje zasad. Każda dostaje dane wejściowe i zwraca wynik – bez mutacji.
import type {
  AgendaFaction,
  GameState,
  Player,
  PlayerId,
  SpecialAction,
  Vote,
  WinReason,
} from './types';

export function findPlayer(players: Player[], id: PlayerId | null): Player | undefined {
  if (id === null) return undefined;
  return players.find((p) => p.id === id);
}

export function alivePlayers(players: Player[]): Player[] {
  return players.filter((p) => p.alive);
}

/**
 * Następny żyjący gracz po `fromId` w kolejności rankingu (z zawinięciem).
 * `fromId` może być martwy – liczymy od jego pozycji. Gdy nikt inny nie żyje, zwraca null.
 */
export function nextAliveAfter(players: Player[], fromId: PlayerId): PlayerId | null {
  const start = players.findIndex((p) => p.id === fromId);
  if (start < 0) return null;
  for (let k = 1; k <= players.length; k++) {
    const p = players[(start + k) % players.length];
    if (p.alive && p.id !== fromId) return p.id;
  }
  return null;
}

/** Pierwszy żyjący gracz w rankingu (lider pierwszej rundy). */
export function firstAlive(players: Player[]): PlayerId | null {
  return players.find((p) => p.alive)?.id ?? null;
}

/** Kolejni liderzy: `n` następnych żyjących po bieżącym liderze (bez powtórzeń). */
export function upcomingLeaders(players: Player[], leaderId: PlayerId | null, n: number): PlayerId[] {
  if (leaderId === null) return [];
  const out: PlayerId[] = [];
  let cur = leaderId;
  for (let i = 0; i < n; i++) {
    const nx = nextAliveAfter(players, cur);
    if (nx === null || nx === leaderId || out.includes(nx)) break;
    out.push(nx);
    cur = nx;
  }
  return out;
}

/**
 * Gracze zablokowani przez ograniczenie kadencji.
 * Lider i zastępca ostatniego zatwierdzonego rządu; przy ≤5 żyjących tylko zastępca
 * (wyjątek z Secret Hitler).
 */
export function termLimited(
  players: Player[],
  lastGovernment: GameState['lastGovernment'],
): PlayerId[] {
  if (!lastGovernment) return [];
  const aliveCount = alivePlayers(players).length;
  return aliveCount <= 5 ? [lastGovernment.deputyId] : [lastGovernment.leaderId, lastGovernment.deputyId];
}

/**
 * Kogo lider może wskazać na zastępcę. Gdyby ograniczenie kadencji nie zostawiło nikogo,
 * przestaje ono obowiązywać.
 */
export function eligibleDeputies(
  players: Player[],
  leaderId: PlayerId | null,
  lastGovernment: GameState['lastGovernment'],
): PlayerId[] {
  const candidates = players.filter((p) => p.alive && p.id !== leaderId).map((p) => p.id);
  const blocked = termLimited(players, lastGovernment);
  const allowed = candidates.filter((id) => !blocked.includes(id));
  return allowed.length > 0 ? allowed : candidates;
}

// ---------- Akcje specjalne ----------

export interface ShotResolution {
  /** Zabici (bez duplikatów, w kolejności zgłoszeń). */
  killed: PlayerId[];
  /** Cele strzałów zablokowanych przez Doktora. */
  saved: PlayerId[];
  /** Strzelcy, którym trzeba odliczyć strzał (także zablokowany). */
  shooters: PlayerId[];
}

/**
 * Rozstrzyga strzały: najpierw ochrona Doktora, potem strzały.
 * Strzał w chronionego nie zabija; dwa strzały w tego samego gracza to jedna eliminacja.
 */
export function resolveShots(
  actions: SpecialAction[],
  protectedId: PlayerId | null,
  players: Player[],
): ShotResolution {
  const killed: PlayerId[] = [];
  const saved: PlayerId[] = [];
  const shooters: PlayerId[] = [];
  for (const a of actions) {
    if (a.kind !== 'shot') continue;
    const shooter = findPlayer(players, a.actorId);
    const target = findPlayer(players, a.targetId);
    if (!shooter?.alive || !target?.alive) continue;
    shooters.push(a.actorId);
    if (a.targetId === protectedId) {
      if (!saved.includes(a.targetId)) saved.push(a.targetId);
    } else if (!killed.includes(a.targetId)) {
      killed.push(a.targetId);
    }
  }
  return { killed, saved, shooters };
}

/** Kto ma jeszcze strzał (z uwzględnieniem strzałów już zgłoszonych w tym głosowaniu). */
export function availableShooters(
  state: Pick<GameState, 'players' | 'actions' | 'roundUsage'>,
): { playerId: PlayerId; label: string }[] {
  const pending = new Set(state.actions.filter((a) => a.kind === 'shot').map((a) => a.actorId));
  const out: { playerId: PlayerId; label: string }[] = [];
  for (const p of state.players) {
    if (!p.alive || pending.has(p.id)) continue;
    if (p.role === 'komunista' && !p.shotUsed) out.push({ playerId: p.id, label: '1 strzał na grę' });
    if (p.role === 'agent' && !state.roundUsage.agentShot)
      out.push({ playerId: p.id, label: 'strzał w tej rundzie' });
  }
  return out;
}

/** Żyjący gracz o danej roli, który może teraz użyć umiejętności. */
export function availableAbilityUser(
  state: Pick<GameState, 'players' | 'actions' | 'roundUsage'>,
  kind: 'protect' | 'check',
): PlayerId[] {
  const role = kind === 'protect' ? 'doktor' : 'detektyw';
  const used = kind === 'protect' ? state.roundUsage.protectedId !== null : state.roundUsage.detectiveChecked;
  if (used) return [];
  const pending = new Set(state.actions.filter((a) => a.kind === kind).map((a) => a.actorId));
  return state.players.filter((p) => p.alive && p.role === role && !pending.has(p.id)).map((p) => p.id);
}

// ---------- Głosowanie ----------

export interface VoteCount {
  za: number;
  przeciw: number;
  /** Żyjący bez głosu + głosy unieważnione (zabici w tej rundzie). */
  invalid: number;
  accepted: boolean;
}

/**
 * Liczy głosy. Głosy graczy z `killed` są unieważniane, głosy martwych przed głosowaniem
 * są ignorowane. Za > Przeciw → przyjęte; remis → odrzucone.
 */
export function countVotes(
  votes: Record<PlayerId, Vote>,
  players: Player[],
  killed: PlayerId[] = [],
): VoteCount {
  let za = 0;
  let przeciw = 0;
  let invalid = 0;
  for (const p of players) {
    if (!p.alive) continue;
    const v = votes[p.id];
    if (killed.includes(p.id) || v === undefined) invalid++;
    else if (v === 'za') za++;
    else przeciw++;
  }
  return { za, przeciw, invalid, accepted: za > przeciw };
}

// ---------- Warunki zwycięstwa ----------

export type AgendaOutcome =
  | { kind: 'continue' }
  | { kind: 'lastChance' }
  | { kind: 'win'; winner: AgendaFaction; reason: WinReason };

export function outcomeAfterAgenda(
  agendas: { dem: number; kom: number },
  dictatorAlive: boolean,
): AgendaOutcome {
  if (agendas.dem >= 5) return { kind: 'win', winner: 'dem', reason: 'fiveDem' };
  if (agendas.kom >= 5) {
    if (!dictatorAlive) return { kind: 'win', winner: 'dem', reason: 'fiveKomDictatorDead' };
    return { kind: 'lastChance' };
  }
  return { kind: 'continue' };
}

export interface LastChanceTally {
  tally: Record<PlayerId, number>;
  accusedId: PlayerId | null;
  winner: AgendaFaction;
  reason: WinReason;
}

/**
 * Ostatnia szansa: liczą się głosy żyjących, oprócz Dyktatora. Remis o pierwsze miejsce
 * (lub brak głosów) = przegrana Demokratów.
 */
export function tallyLastChance(votes: Record<PlayerId, PlayerId>, players: Player[]): LastChanceTally {
  const tally: Record<PlayerId, number> = {};
  for (const [voterId, candidateId] of Object.entries(votes)) {
    const voter = findPlayer(players, voterId);
    const cand = findPlayer(players, candidateId);
    if (!voter?.alive || !cand?.alive) continue;
    if (voter.role === 'dyktator') continue;
    tally[candidateId] = (tally[candidateId] ?? 0) + 1;
  }
  const entries = Object.entries(tally);
  const max = Math.max(0, ...entries.map(([, n]) => n));
  const top = entries.filter(([, n]) => n === max && n > 0).map(([id]) => id);
  if (top.length !== 1) return { tally, accusedId: null, winner: 'kom', reason: 'lastChanceTie' };
  const accusedId = top[0];
  const hit = findPlayer(players, accusedId)?.role === 'dyktator';
  return { tally, accusedId, winner: hit ? 'dem' : 'kom', reason: hit ? 'lastChanceHit' : 'lastChanceMiss' };
}

export function dictatorAlive(players: Player[]): boolean {
  return players.some((p) => p.role === 'dyktator' && p.alive);
}

/** Wiedza Komunisty na start: pozostali zwykli Komuniści i Dyktator. */
export function communistKnowledge(
  players: Player[],
  playerId: PlayerId,
): { allies: PlayerId[]; dictatorId: PlayerId | null } | null {
  const me = findPlayer(players, playerId);
  if (me?.role !== 'komunista') return null;
  return {
    allies: players.filter((p) => p.role === 'komunista' && p.id !== playerId).map((p) => p.id),
    dictatorId: players.find((p) => p.role === 'dyktator')?.id ?? null,
  };
}
