import { describe, expect, it } from 'vitest';
import { toPublicState } from '../publicView';
import { ALL_ROLES } from '../types';
import { ROLE_INFO } from '../roles';
import { R, newGame } from './helpers';

/** Słowa, które nie mogą pojawić się w stanie Zegara przed końcem gry. */
const SECRET_WORDS = [
  ...ALL_ROLES,
  ...ALL_ROLES.map((r) => ROLE_INFO[r].name),
  'role',
  'pin',
  'shotUsed',
  'actions',
  'checkResult',
  'protect',
  'votes',
  'log',
];

function leaks(obj: unknown): string[] {
  const json = JSON.stringify(obj);
  return SECRET_WORDS.filter((w) => json.includes(`"${w}"`) || json.toLowerCase().includes(w.toLowerCase() + '"'));
}

describe('stan publiczny dla Zegara', () => {
  it('detektor przecieków działa (pełny stan hosta jest „nieszczelny”)', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p3');
    expect(leaks(g.state)).toEqual(expect.arrayContaining(['dyktator', 'role', 'actions', 'pin']));
  });

  it('nie zawiera ról, PIN-ów, głosów, akcji ani wyników Detektywa w trakcie gry', () => {
    const g = newGame();
    g.nominate('p5');
    g.vote(['p1', 'p2'], 'za');
    g.protect('p3');
    g.shoot(R.kom1, 'p3');
    g.run({ type: 'REPORT_ACTION', kind: 'check', actorId: R.detektyw, targetId: R.kom2 });
    expect(leaks(toPublicState(g.state))).toEqual([]);
    g.endVoting();
    expect(leaks(toPublicState(g.state))).toEqual([]);
    g.enact('kom');
    expect(leaks(toPublicState(g.state))).toEqual([]);
  });

  it('zablokowany strzał nie jest ogłaszany, chyba że włączono przełącznik', () => {
    for (const announceDoctorSaves of [false, true]) {
      const g = newGame({ announceDoctorSaves });
      g.nominate('p5');
      g.protect('p3');
      g.shoot(R.kom1, 'p3');
      g.endVoting();
      const a = toPublicState(g.state).announcement;
      expect(a?.kind === 'vote' && a.saved).toEqual(announceDoctorSaves ? ['p3'] : []);
    }
  });

  it('śmierć Dyktatora pokazuje tylko eliminację, bez roli', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.agent, R.dyktator);
    g.endVoting();
    const pub = toPublicState(g.state);
    expect(pub.players.find((p) => p.id === R.dyktator)).toEqual({ id: R.dyktator, name: 'Gracz 10', alive: false });
    expect(leaks(pub)).toEqual([]);
  });

  it('w trakcie Ostatniej szansy wciąż bez ról', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('kom');
    g.run({ type: 'LAST_CHANCE_VOTE', voterId: 'p1', candidateId: R.dyktator });
    expect(g.state.phase).toBe('lastChance');
    expect(leaks(toPublicState(g.state))).toEqual([]);
  });

  it('na końcu gry ujawnia wszystkie role', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('dem');
    const pub = toPublicState(g.state);
    expect(pub.result?.winner).toBe('dem');
    expect(pub.result?.roles[R.dyktator]).toBe('dyktator');
    expect(Object.keys(pub.result!.roles)).toHaveLength(12);
  });

  it('podaje kolejnych liderów i liczniki', () => {
    const g = newGame();
    g.rejectOnce();
    const pub = toPublicState(g.state);
    expect(pub.leaderId).toBe('p2');
    expect(pub.nextLeaders).toEqual(['p3', 'p4', 'p5']);
    expect(pub.rejections).toBe(1);
  });
});
