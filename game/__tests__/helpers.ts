import { decide } from '../commands';
import { defaultSettings } from '../roles';
import { apply, initialState, replay } from '../reducer';
import { eligibleDeputies } from '../rules';
import type { Command, GameEvent, GameState, PlayerId, Settings } from '../types';

/**
 * Losowanie z random() ≈ 1 zostawia talię w kolejności puli, więc przy domyślnej puli:
 * p1–p5 Demokrata, p6 Doktor, p7 Detektyw, p8–p9 Komunista, p10 Dyktator, p11 Agent, p12 Szaleniec.
 */
export const R = {
  dem: ['p1', 'p2', 'p3', 'p4', 'p5'],
  doktor: 'p6',
  detektyw: 'p7',
  kom1: 'p8',
  kom2: 'p9',
  dyktator: 'p10',
  agent: 'p11',
  szaleniec: 'p12',
};

export class TestGame {
  events: GameEvent[] = [];
  state: GameState = initialState();
  now = 1_000_000;

  run(cmd: Command): GameState {
    this.now += 1000;
    const r = decide(this.state, cmd, { now: this.now, random: () => 0.999999 });
    if (!r.ok) throw new Error(`${cmd.type}: ${r.error}`);
    this.events.push(r.event);
    this.state = apply(this.state, r.event);
    return this.state;
  }

  /** Zwraca komunikat błędu albo null, gdy komenda przeszła (wtedy nic nie zmienia). */
  error(cmd: Command): string | null {
    const r = decide(this.state, cmd, { now: this.now, random: () => 0.5 });
    return r.ok ? null : r.error;
  }

  undo(): GameState {
    this.events.pop();
    this.state = replay(this.events);
    return this.state;
  }

  player(id: PlayerId) {
    return this.state.players.find((p) => p.id === id)!;
  }

  // ---- skróty ----
  nominate(deputyId: PlayerId) {
    return this.run({ type: 'NOMINATE_DEPUTY', deputyId });
  }
  vote(ids: PlayerId[], vote: 'za' | 'przeciw') {
    for (const id of ids) this.run({ type: 'CAST_VOTE', playerId: id, vote });
  }
  /** Wszyscy żyjący głosują tak samo (opcjonalnie z wyjątkami). */
  voteAll(vote: 'za' | 'przeciw', except: PlayerId[] = []) {
    this.vote(
      this.state.players.filter((p) => p.alive && !except.includes(p.id)).map((p) => p.id),
      vote,
    );
  }
  shoot(actorId: PlayerId, targetId: PlayerId) {
    return this.run({ type: 'REPORT_ACTION', kind: 'shot', actorId, targetId });
  }
  protect(targetId: PlayerId, actorId = R.doktor) {
    return this.run({ type: 'REPORT_ACTION', kind: 'protect', actorId, targetId });
  }
  endVoting() {
    return this.run({ type: 'END_VOTING' });
  }
  enact(faction: 'dem' | 'kom') {
    return this.run({ type: 'ENACT_AGENDA', faction });
  }
  /** Pierwszy dozwolony zastępca (z pominięciem podanych). */
  firstEligible(skip: PlayerId[] = []): PlayerId {
    const s = this.state;
    return eligibleDeputies(s.players, s.leaderId, s.lastGovernment).find((id) => !skip.includes(id))!;
  }
  /** Pełna runda: nominacja, wszyscy Za, uchwalenie agendy. */
  playRound(faction: 'dem' | 'kom', skipDeputies: PlayerId[] = []) {
    this.nominate(this.firstEligible(skipDeputies));
    this.voteAll('za');
    this.endVoting();
    return this.enact(faction);
  }
  /** Odrzucone głosowanie. */
  rejectOnce() {
    this.nominate(this.firstEligible());
    this.voteAll('przeciw');
    return this.endVoting();
  }
}

export function newGame(settings: Partial<Settings> = {}): TestGame {
  const g = new TestGame();
  g.run({ type: 'SAVE_SETTINGS', settings: { ...defaultSettings(), hostPin: '1234', ...settings } });
  g.run({ type: 'START_ROLE_DRAW' });
  for (let i = 0; i < g.state.players.length; i++) {
    g.run({ type: 'DRAW_ROLE' });
    g.run({ type: 'CONFIRM_ROLE', pin: null });
  }
  return g;
}
