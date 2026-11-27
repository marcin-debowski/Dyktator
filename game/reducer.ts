// Stan gry = replay(zdarzenia). apply() zakłada, że zdarzenie przeszło walidację w decide().
import { FACTION_SINGULAR, ROLE_INFO, defaultSettings } from './roles';
import {
  countVotes,
  dictatorAlive,
  findPlayer,
  firstAlive,
  nextAliveAfter,
  outcomeAfterAgenda,
  resolveShots,
  tallyLastChance,
} from './rules';
import { extendTimer, pauseTimer, resumeTimer, startTimer } from './timer';
import type { GameEvent, GameState, LogEntry, Player, PlayerId, Settings, SpecialAction } from './types';
import { detectiveResult } from './roles';

const MIN = 60_000;

function playersFromSettings(settings: Settings): Player[] {
  return settings.players.map((p) => ({
    id: p.id,
    name: p.name.trim(),
    role: null,
    alive: true,
    pin: null,
    shotUsed: false,
  }));
}

const freshRoundUsage = (): GameState['roundUsage'] => ({
  agentShot: false,
  protectedId: null,
  protectorId: null,
  detectiveChecked: false,
});

export function initialState(settings: Settings = defaultSettings()): GameState {
  return {
    phase: 'setup',
    settings,
    players: playersFromSettings(settings),
    round: 0,
    leaderId: null,
    deputyId: null,
    lastGovernment: null,
    rejections: 0,
    agendas: { dem: 0, kom: 0 },
    agendaHistory: [],
    agendaRandom: false,
    votes: {},
    actions: [],
    roundUsage: freshRoundUsage(),
    roundEliminated: [],
    roleDraw: null,
    timer: null,
    announcement: null,
    lastChanceVotes: {},
    result: null,
    log: [],
    seq: 0,
    nextActionId: 1,
  };
}

export function replay(events: GameEvent[], base: GameState = initialState()): GameState {
  return events.reduce(apply, base);
}

/** Nazwa gracza do dziennika. */
function nm(s: GameState, id: PlayerId | null): string {
  return findPlayer(s.players, id)?.name ?? '—';
}

function roleName(s: GameState, id: PlayerId): string {
  const r = findPlayer(s.players, id)?.role;
  return r ? ROLE_INFO[r].name : '?';
}

export function describeAction(s: GameState, a: SpecialAction): string {
  const who = `${roleName(s, a.actorId)} (${nm(s, a.actorId)})`;
  switch (a.kind) {
    case 'shot':
      return `${who} → ${nm(s, a.targetId)}`;
    case 'protect':
      return `${who} chroni → ${nm(s, a.targetId)}`;
    case 'check':
      return `${who} sprawdza → ${nm(s, a.targetId)}`;
  }
}

function withLog(s: GameState, ts: number, text: string, secret = false): GameState {
  const entry: LogEntry = secret ? { ts, text, secret } : { ts, text };
  return { ...s, log: [...s.log, entry] };
}

function updatePlayers(s: GameState, fn: (p: Player) => Player): GameState {
  return { ...s, players: s.players.map(fn) };
}

function timerFor(s: GameState, phase: 'nomination' | 'voting' | 'agenda' | 'lastChance', now: number) {
  const t = s.settings.timers;
  const limit =
    phase === 'nomination'
      ? t.nominationMin * MIN
      : phase === 'voting'
        ? t.votingMin * MIN
        : phase === 'lastChance'
          ? t.lastChanceMin * MIN
          : null;
  return startTimer(limit, now);
}

export function apply(prev: GameState, e: GameEvent): GameState {
  const s0: GameState = { ...prev, seq: prev.seq + 1 };
  const ts = e.ts;

  switch (e.type) {
    case 'SETTINGS_SAVED': {
      const s = { ...initialState(e.settings), log: s0.log, seq: s0.seq };
      return withLog(s, ts, `Zapisano ustawienia: ${e.settings.players.length} graczy`);
    }

    case 'ROLE_DRAW_STARTED': {
      let s: GameState = {
        ...s0,
        phase: 'roleDraw',
        players: s0.players.map((p, i) => ({ ...p, role: e.roles[i] ?? null, alive: true, pin: null })),
        roleDraw: { current: 0, revealed: false },
      };
      s = withLog(s, ts, 'Rozpoczęto losowanie ról');
      return s;
    }

    case 'ROLE_DRAWN': {
      const rd = s0.roleDraw!;
      const p = s0.players[rd.current];
      const s = { ...s0, roleDraw: { ...rd, revealed: true } };
      return withLog(s, ts, `${p.name} – rola: ${roleName(s0, p.id)}`, true);
    }

    case 'ROLE_CONFIRMED': {
      const rd = s0.roleDraw!;
      const idx = rd.current;
      let s: GameState = { ...s0, players: s0.players.map((p, i) => (i === idx ? { ...p, pin: e.pin } : p)) };
      const next = idx + 1;
      if (next < s.players.length) {
        return { ...s, roleDraw: { current: next, revealed: false } };
      }
      // Wszyscy wylosowali – runda 1.
      const leaderId = firstAlive(s.players);
      s = {
        ...s,
        roleDraw: null,
        phase: 'nomination',
        round: 1,
        leaderId,
        deputyId: null,
        timer: timerFor(s, 'nomination', ts),
      };
      return withLog(s, ts, `Wszyscy wylosowali role. Runda 1, lider: ${nm(s, leaderId)}`);
    }

    case 'DEPUTY_NOMINATED': {
      const s: GameState = {
        ...s0,
        deputyId: e.deputyId,
        phase: 'voting',
        votes: {},
        actions: [],
        timer: timerFor(s0, 'voting', ts),
      };
      return withLog(s, ts, `Lider ${nm(s, s.leaderId)} → zastępca: ${nm(s, e.deputyId)}`);
    }

    case 'LEADERSHIP_PASSED': {
      const from = s0.leaderId!;
      const to = nextAliveAfter(s0.players, from);
      const s: GameState = { ...s0, leaderId: to, deputyId: null, timer: timerFor(s0, 'nomination', ts) };
      return withLog(s, ts, `Czas minął – rola lidera przechodzi z ${nm(s, from)} na ${nm(s, to)}`);
    }

    case 'VOTE_CAST': {
      const votes = { ...s0.votes };
      if (e.vote === null) delete votes[e.playerId];
      else votes[e.playerId] = e.vote;
      return { ...s0, votes };
    }

    case 'ACTION_REPORTED': {
      const target = findPlayer(s0.players, e.targetId)!;
      const action: SpecialAction = {
        id: `a${s0.nextActionId}`,
        kind: e.kind,
        actorId: e.actorId,
        targetId: e.targetId,
        ...(e.kind === 'check' ? { checkResult: detectiveResult(target.role!) } : {}),
      };
      const s: GameState = { ...s0, actions: [...s0.actions, action], nextActionId: s0.nextActionId + 1 };
      const who = `${roleName(s, e.actorId)} (${nm(s, e.actorId)})`;
      const text =
        e.kind === 'shot'
          ? `${who}: strzał → ${nm(s, e.targetId)}`
          : e.kind === 'protect'
            ? `${who}: ochrona → ${nm(s, e.targetId)}`
            : `${who}: sprawdzenie → ${nm(s, e.targetId)} = ${FACTION_SINGULAR[action.checkResult!]}`;
      return withLog(s, ts, text, true);
    }

    case 'ACTION_WITHDRAWN': {
      const a = s0.actions.find((x) => x.id === e.actionId)!;
      const s = { ...s0, actions: s0.actions.filter((x) => x.id !== e.actionId) };
      return withLog(s, ts, `Wycofano zgłoszenie: ${describeAction(s0, a)}`, true);
    }

    case 'VOTING_ENDED':
      return endVoting(s0, ts);

    case 'AGENDA_ENACTED':
      return enactAgenda(s0, e.faction, ts);

    case 'TIMER_PAUSED':
      return withLog({ ...s0, timer: s0.timer && pauseTimer(s0.timer, ts) }, ts, 'Pauza');
    case 'TIMER_RESUMED':
      return withLog({ ...s0, timer: s0.timer && resumeTimer(s0.timer, ts) }, ts, 'Wznowiono odliczanie');
    case 'TIMER_EXTENDED':
      return withLog(
        { ...s0, timer: s0.timer && extendTimer(s0.timer, e.ms, ts) },
        ts,
        `Dodano ${Math.round(e.ms / MIN)} min`,
      );

    case 'LAST_CHANCE_VOTE': {
      const votes = { ...s0.lastChanceVotes };
      if (e.candidateId === null) delete votes[e.voterId];
      else votes[e.voterId] = e.candidateId;
      const s = { ...s0, lastChanceVotes: votes };
      return e.candidateId === null
        ? s
        : withLog(s, ts, `Ostatnia szansa: ${nm(s, e.voterId)} → ${nm(s, e.candidateId)}`, true);
    }

    case 'LAST_CHANCE_RESOLVED': {
      const t = tallyLastChance(s0.lastChanceVotes, s0.players);
      const s: GameState = {
        ...s0,
        phase: 'gameOver',
        timer: null,
        result: { winner: t.winner, reason: t.reason, accusedId: t.accusedId, tally: t.tally },
      };
      const text =
        t.reason === 'lastChanceTie'
          ? 'Ostatnia szansa: remis – wygrywają Komuniści'
          : t.reason === 'lastChanceHit'
            ? `Ostatnia szansa: wskazano: ${nm(s, t.accusedId)} – to Dyktator! Wygrywają Demokraci`
            : `Ostatnia szansa: wskazano: ${nm(s, t.accusedId)} – pudło. Wygrywają Komuniści`;
      return withLog(s, ts, text);
    }

    case 'NEW_GAME_STARTED': {
      const s = { ...initialState(s0.settings), seq: s0.seq };
      return withLog(s, ts, 'Nowa gra – ci sami gracze');
    }
  }
}

function endVoting(s0: GameState, ts: number): GameState {
  let s = s0;
  const logs: { text: string; secret?: boolean }[] = [];

  // 1. Akcje specjalne: ochrona Doktora → strzały.
  let usage = { ...s.roundUsage };
  const protect = s.actions.find((a) => a.kind === 'protect');
  if (protect) usage = { ...usage, protectedId: protect.targetId, protectorId: protect.actorId };
  if (s.actions.some((a) => a.kind === 'check')) usage = { ...usage, detectiveChecked: true };
  const protectorAlive = usage.protectorId !== null && !!findPlayer(s.players, usage.protectorId)?.alive;
  const effectiveProtected = protectorAlive ? usage.protectedId : null;

  const shots = resolveShots(s.actions, effectiveProtected, s.players);
  for (const id of shots.shooters) {
    const role = findPlayer(s.players, id)?.role;
    if (role === 'agent') usage = { ...usage, agentShot: true };
  }
  const shooterSet = new Set(shots.shooters);
  s = updatePlayers(s, (p) => ({
    ...p,
    shotUsed: p.shotUsed || (p.role === 'komunista' && shooterSet.has(p.id)),
  }));

  for (const id of shots.saved) logs.push({ text: `Strzał w: ${nm(s, id)} zablokowany przez Doktora`, secret: true });

  // 2.–3. Głosy zabitych unieważnione, liczenie (na stanie sprzed eliminacji).
  const count = countVotes(s.votes, s.players, shots.killed);

  const killedSet = new Set(shots.killed);
  s = updatePlayers(s, (p) => (killedSet.has(p.id) ? { ...p, alive: false } : p));
  for (const id of shots.killed) {
    logs.push({ text: `Wyeliminowano: ${nm(s, id)}` });
    if (findPlayer(s.players, id)?.role === 'szaleniec')
      logs.push({ text: `${nm(s, id)} to Szaleniec – cel Szaleńca osiągnięty`, secret: true });
  }

  s = {
    ...s,
    roundUsage: usage,
    roundEliminated: [...s.roundEliminated, ...shots.killed],
    actions: [],
    votes: {},
  };

  const leaderKilled = s.leaderId !== null && killedSet.has(s.leaderId);
  const deputyKilled = s.deputyId !== null && killedSet.has(s.deputyId);

  let annulled: 'leader' | 'deputy' | null = null;
  let randomAgendaNext = false;
  const oldLeader = s.leaderId!;

  if (leaderKilled) {
    annulled = 'leader';
    const next = nextAliveAfter(s.players, oldLeader);
    s = { ...s, leaderId: next, deputyId: null, phase: 'nomination', timer: timerFor(s, 'nomination', ts) };
    logs.push({ text: `Lider zginął – głosowanie unieważnione. Nowy lider: ${nm(s, next)}` });
  } else if (deputyKilled) {
    annulled = 'deputy';
    s = { ...s, deputyId: null, phase: 'nomination', timer: timerFor(s, 'nomination', ts) };
    logs.push({ text: `Zastępca zginął – głosowanie unieważnione. ${nm(s, s.leaderId)} wybiera nowego zastępcę` });
  } else if (count.accepted) {
    s = {
      ...s,
      phase: 'agenda',
      agendaRandom: false,
      rejections: 0,
      lastGovernment: { leaderId: s.leaderId!, deputyId: s.deputyId! },
      timer: timerFor(s, 'agenda', ts),
    };
    logs.push({ text: `Głosowanie przyjęte (Za ${count.za} : Przeciw ${count.przeciw}, nieważne ${count.invalid})` });
  } else {
    const rejections = s.rejections + 1;
    const next = nextAliveAfter(s.players, oldLeader);
    logs.push({ text: `Głosowanie odrzucone (Za ${count.za} : Przeciw ${count.przeciw}, nieważne ${count.invalid})` });
    if (rejections >= 2) {
      randomAgendaNext = true;
      s = {
        ...s,
        rejections: 0,
        lastGovernment: null,
        leaderId: next,
        deputyId: null,
        phase: 'agenda',
        agendaRandom: true,
        timer: timerFor(s, 'agenda', ts),
      };
      logs.push({ text: `Drugie odrzucenie z rzędu – losowa agenda. Ograniczenia kadencji wyczyszczone. Następny lider: ${nm(s, next)}` });
    } else {
      s = { ...s, rejections, leaderId: next, deputyId: null, phase: 'nomination', timer: timerFor(s, 'nomination', ts) };
      logs.push({ text: `Lider przechodzi na: ${nm(s, next)}` });
    }
  }

  s = {
    ...s,
    announcement: {
      kind: 'vote',
      seq: s.seq,
      at: ts,
      accepted: annulled === null && count.accepted,
      annulled,
      za: count.za,
      przeciw: count.przeciw,
      eliminated: shots.killed,
      saved: shots.saved,
      randomAgendaNext,
      nextLeaderId: s.phase === 'agenda' && !s.agendaRandom ? null : s.leaderId,
    },
  };

  for (const l of logs) s = withLog(s, ts, l.text, l.secret);
  return s;
}

function enactAgenda(s0: GameState, faction: 'dem' | 'kom', ts: number): GameState {
  const random = s0.agendaRandom;
  const agendas = { ...s0.agendas, [faction]: s0.agendas[faction] + 1 };
  let s: GameState = {
    ...s0,
    agendas,
    agendaHistory: [...s0.agendaHistory, { round: s0.round, faction, random }],
    rejections: 0,
    agendaRandom: false,
  };
  s = withLog(
    s,
    ts,
    `Runda ${s.round}: uchwalono agendę ${faction === 'dem' ? 'demokratyczną' : 'komunistyczną'}${random ? ' (losowa)' : ''}`,
  );

  const outcome = outcomeAfterAgenda(agendas, dictatorAlive(s.players));
  if (outcome.kind === 'win') {
    s = {
      ...s,
      phase: 'gameOver',
      timer: null,
      result: { winner: outcome.winner, reason: outcome.reason, accusedId: null, tally: null },
    };
    return withLog(
      s,
      ts,
      outcome.reason === 'fiveDem'
        ? 'Demokraci uchwalili 5 agend – wygrywają Demokraci'
        : 'Komuniści uchwalili 5 agend, ale Dyktator nie żyje – wygrywają Demokraci',
    );
  }
  if (outcome.kind === 'lastChance') {
    s = { ...s, phase: 'lastChance', lastChanceVotes: {}, deputyId: null, timer: timerFor(s, 'lastChance', ts) };
    return withLog(s, ts, 'Komuniści uchwalili 5 agend – Ostatnia szansa: Demokraci wskazują Dyktatora');
  }

  // Koniec rundy. Po losowej agendzie lider już przeszedł przy odrzuceniu.
  const nextLeader = random ? s.leaderId : nextAliveAfter(s.players, s.leaderId!);
  const eliminated = s.roundEliminated;
  s = {
    ...s,
    round: s.round + 1,
    leaderId: nextLeader,
    deputyId: null,
    phase: 'nomination',
    roundUsage: freshRoundUsage(),
    roundEliminated: [],
    timer: timerFor(s, 'nomination', ts),
    announcement: {
      kind: 'agenda',
      seq: s.seq,
      at: ts,
      faction,
      random,
      dem: agendas.dem,
      kom: agendas.kom,
      eliminated,
      nextLeaderId: nextLeader,
    },
  };
  return withLog(s, ts, `Runda ${s.round}, lider: ${nm(s, nextLeader)}`);
}
