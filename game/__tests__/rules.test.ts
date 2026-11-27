import { describe, expect, it } from 'vitest';
import { defaultSettings, detectiveResult, suggestedPool, validateSettings } from '../roles';
import {
  countVotes,
  eligibleDeputies,
  nextAliveAfter,
  outcomeAfterAgenda,
  resolveShots,
  tallyLastChance,
  termLimited,
  upcomingLeaders,
} from '../rules';
import { extendTimer, formatMs, pauseTimer, resumeTimer, startTimer, timerRemaining } from '../timer';
import type { Player, Role, SpecialAction } from '../types';

function mk(n: number, dead: number[] = [], roles: Partial<Record<number, Role>> = {}): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Gracz ${i + 1}`,
    role: roles[i + 1] ?? 'demokrata',
    alive: !dead.includes(i + 1),
    pin: null,
    shotUsed: false,
  }));
}

const shot = (actorId: string, targetId: string, id = 'a'): SpecialAction => ({ id, kind: 'shot', actorId, targetId });

describe('rotacja lidera', () => {
  it('przechodzi na następnego w rankingu', () => {
    expect(nextAliveAfter(mk(5), 'p2')).toBe('p3');
  });
  it('pomija martwych', () => {
    expect(nextAliveAfter(mk(6, [3, 4]), 'p2')).toBe('p5');
  });
  it('zawija się na początek listy, pomijając martwych', () => {
    expect(nextAliveAfter(mk(6, [6, 1]), 'p5')).toBe('p2');
  });
  it('liczy od pozycji martwego lidera (lider zginął)', () => {
    expect(nextAliveAfter(mk(6, [3]), 'p3')).toBe('p4');
  });
  it('null, gdy nikt inny nie żyje', () => {
    expect(nextAliveAfter(mk(3, [2, 3]), 'p1')).toBeNull();
  });
  it('kolejni liderzy: 3 następni żyjący', () => {
    expect(upcomingLeaders(mk(8, [6, 7]), 'p4', 3)).toEqual(['p5', 'p8', 'p1']);
  });
  it('kolejni liderzy przy małej liczbie żyjących nie powtarzają graczy', () => {
    expect(upcomingLeaders(mk(4, [3, 4]), 'p1', 3)).toEqual(['p2']);
  });
});

describe('ograniczenie kadencji', () => {
  const gov = { leaderId: 'p1', deputyId: 'p2' };
  it('brak zatwierdzonego rządu = brak ograniczeń', () => {
    expect(termLimited(mk(12), null)).toEqual([]);
  });
  it('przy >5 żyjących blokuje lidera i zastępcę ostatniego rządu', () => {
    expect(termLimited(mk(12), gov)).toEqual(['p1', 'p2']);
    const ok = eligibleDeputies(mk(12), 'p3', gov);
    expect(ok).not.toContain('p1');
    expect(ok).not.toContain('p2');
    expect(ok).not.toContain('p3');
  });
  it('przy ≤5 żyjących blokuje tylko ostatniego zastępcę', () => {
    const players = mk(8, [6, 7, 8]); // 5 żyje
    expect(termLimited(players, gov)).toEqual(['p2']);
    expect(eligibleDeputies(players, 'p3', gov)).toEqual(['p1', 'p4', 'p5']);
  });
  it('wyklucza lidera i martwych', () => {
    expect(eligibleDeputies(mk(6, [4]), 'p1', null)).toEqual(['p2', 'p3', 'p5', 'p6']);
  });
  it('gdy ograniczenie nie zostawia nikogo, przestaje obowiązywać', () => {
    // żyją p1, p2, p3; lider p3; zablokowany p2 (≤5) → zostaje p1. Teraz lider p1, ostatni zastępca p2, żyje p1+p2.
    const players = mk(4, [3, 4]);
    expect(eligibleDeputies(players, 'p1', { leaderId: 'p3', deputyId: 'p2' })).toEqual(['p2']);
  });
});

describe('liczenie głosów', () => {
  const players = mk(6, [6]);
  it('Za > Przeciw → przyjęte', () => {
    const r = countVotes({ p1: 'za', p2: 'za', p3: 'przeciw' }, players);
    expect(r).toEqual({ za: 2, przeciw: 1, invalid: 2, accepted: true });
  });
  it('remis = odrzucenie', () => {
    const r = countVotes({ p1: 'za', p2: 'przeciw' }, players);
    expect(r.accepted).toBe(false);
  });
  it('0 : 0 = odrzucenie', () => {
    expect(countVotes({}, players).accepted).toBe(false);
  });
  it('unieważnia głosy graczy zabitych w tej rundzie', () => {
    const r = countVotes({ p1: 'za', p2: 'za', p3: 'przeciw', p4: 'przeciw', p5: 'za' }, players, ['p5']);
    expect(r).toEqual({ za: 2, przeciw: 2, invalid: 1, accepted: false });
  });
  it('ignoruje głosy martwych przed głosowaniem', () => {
    const r = countVotes({ p6: 'za', p1: 'przeciw' }, players);
    expect(r.za).toBe(0);
    expect(r.przeciw).toBe(1);
  });
});

describe('rozstrzyganie strzałów', () => {
  const players = mk(6);
  it('strzał zabija', () => {
    expect(resolveShots([shot('p1', 'p2')], null, players)).toEqual({ killed: ['p2'], saved: [], shooters: ['p1'] });
  });
  it('ochrona Doktora blokuje strzał, ale strzelec go zużywa', () => {
    expect(resolveShots([shot('p1', 'p2')], 'p2', players)).toEqual({ killed: [], saved: ['p2'], shooters: ['p1'] });
  });
  it('dwa strzały w ten sam cel = jedna eliminacja', () => {
    const r = resolveShots([shot('p1', 'p3', 'a'), shot('p2', 'p3', 'b')], null, players);
    expect(r.killed).toEqual(['p3']);
    expect(r.shooters).toEqual(['p1', 'p2']);
  });
  it('ochrona działa tylko na chronionego', () => {
    const r = resolveShots([shot('p1', 'p3', 'a'), shot('p2', 'p4', 'b')], 'p3', players);
    expect(r).toEqual({ killed: ['p4'], saved: ['p3'], shooters: ['p1', 'p2'] });
  });
  it('strzał martwego strzelca lub w martwego się nie liczy', () => {
    const r = resolveShots([shot('p1', 'p2', 'a'), shot('p3', 'p4', 'b')], null, mk(6, [1, 4]));
    expect(r).toEqual({ killed: [], saved: [], shooters: [] });
  });
});

describe('warunki końca gry po agendzie', () => {
  it('5 demokratycznych → Demokraci', () => {
    expect(outcomeAfterAgenda({ dem: 5, kom: 4 }, true)).toEqual({ kind: 'win', winner: 'dem', reason: 'fiveDem' });
  });
  it('5 komunistycznych i Dyktator nie żyje → Demokraci', () => {
    expect(outcomeAfterAgenda({ dem: 2, kom: 5 }, false)).toEqual({
      kind: 'win',
      winner: 'dem',
      reason: 'fiveKomDictatorDead',
    });
  });
  it('5 komunistycznych i Dyktator żyje → Ostatnia szansa', () => {
    expect(outcomeAfterAgenda({ dem: 2, kom: 5 }, true)).toEqual({ kind: 'lastChance' });
  });
  it('mniej niż 5 → gramy dalej (śmierć Dyktatora nie kończy gry)', () => {
    expect(outcomeAfterAgenda({ dem: 4, kom: 4 }, false)).toEqual({ kind: 'continue' });
  });
});

describe('Ostatnia szansa', () => {
  // p5 = Dyktator
  const players = mk(7, [7], { 5: 'dyktator', 2: 'komunista' });
  it('trafienie Dyktatora → Demokraci', () => {
    const r = tallyLastChance({ p1: 'p5', p2: 'p3', p3: 'p5', p4: 'p5' }, players);
    expect(r).toMatchObject({ accusedId: 'p5', winner: 'dem', reason: 'lastChanceHit' });
  });
  it('pudło → Komuniści', () => {
    const r = tallyLastChance({ p1: 'p3', p2: 'p3', p3: 'p5' }, players);
    expect(r).toMatchObject({ accusedId: 'p3', winner: 'kom', reason: 'lastChanceMiss' });
  });
  it('remis → Komuniści', () => {
    const r = tallyLastChance({ p1: 'p5', p2: 'p3' }, players);
    expect(r).toMatchObject({ accusedId: null, winner: 'kom', reason: 'lastChanceTie' });
  });
  it('brak głosów → Komuniści', () => {
    expect(tallyLastChance({}, players).winner).toBe('kom');
  });
  it('głos Dyktatora się nie liczy (rozbija remis na korzyść Demokratów)', () => {
    // bez ignorowania: p5 ma 2, p3 ma 2 → remis. Z ignorowaniem głosu Dyktatora na p3: p5 wygrywa.
    const r = tallyLastChance({ p1: 'p5', p4: 'p5', p2: 'p3', p5: 'p3' }, players);
    expect(r.tally).toEqual({ p5: 2, p3: 1 });
    expect(r).toMatchObject({ accusedId: 'p5', winner: 'dem' });
  });
  it('głosy martwych i na martwych się nie liczą', () => {
    const r = tallyLastChance({ p7: 'p3', p1: 'p7', p2: 'p5' }, players);
    expect(r.tally).toEqual({ p5: 1 });
  });
});

describe('Detektyw', () => {
  it('Dyktator wychodzi jako Demokrata', () => expect(detectiveResult('dyktator')).toBe('dem'));
  it('Komunista wychodzi jako Komunista', () => expect(detectiveResult('komunista')).toBe('kom'));
  it('Neutralni wychodzą jako Neutralny', () => {
    expect(detectiveResult('agent')).toBe('neu');
    expect(detectiveResult('szaleniec')).toBe('neu');
  });
  it('Doktor wychodzi jako Demokrata', () => expect(detectiveResult('doktor')).toBe('dem'));
});

describe('ustawienia', () => {
  const ok = { ...defaultSettings(), hostPin: '1234' };
  it('domyślne ustawienia z PIN-em są poprawne', () => expect(validateSettings(ok)).toEqual([]));
  it('suma ról musi równać się liczbie graczy', () => {
    expect(validateSettings({ ...ok, rolePool: { ...ok.rolePool, demokrata: 4 } }).join()).toMatch(/Liczba ról/);
  });
  it('dokładnie 1 Dyktator', () => {
    const e = validateSettings({ ...ok, rolePool: { ...ok.rolePool, dyktator: 2, demokrata: 4 } });
    expect(e.join()).toMatch(/Dyktator/);
  });
  it('PIN hosta 4 cyfry', () => expect(validateSettings({ ...ok, hostPin: '12a4' }).join()).toMatch(/PIN/));
  it('imiona unikalne i niepuste', () => {
    const players = ok.players.map((p, i) => ({ ...p, name: i === 1 ? 'gracz 01' : p.name }));
    expect(validateSettings({ ...ok, players }).join()).toMatch(/różne/);
  });
  it('sugerowana pula dopasowuje liczbę Demokratów', () => {
    expect(suggestedPool(10).demokrata).toBe(3);
    expect(suggestedPool(12).demokrata).toBe(5);
  });
});

describe('timer', () => {
  it('odlicza, pauzuje i wznawia', () => {
    let t = startTimer(60_000, 0);
    expect(timerRemaining(t, 10_000)).toBe(50_000);
    t = pauseTimer(t, 10_000);
    expect(timerRemaining(t, 99_000)).toBe(50_000);
    t = resumeTimer(t, 100_000);
    expect(timerRemaining(t, 110_000)).toBe(40_000);
  });
  it('nie schodzi poniżej zera', () => {
    expect(timerRemaining(startTimer(1000, 0), 5000)).toBe(0);
  });
  it('+1 min po upływie czasu liczy się od teraz', () => {
    const t = extendTimer(startTimer(60_000, 0), 60_000, 90_000);
    expect(timerRemaining(t, 90_000)).toBe(60_000);
  });
  it('faza bez limitu', () => {
    expect(timerRemaining(startTimer(null, 0), 5000)).toBeNull();
  });
  it('format mm:ss', () => {
    expect(formatMs(522_000)).toBe('08:42');
    expect(formatMs(500)).toBe('00:01');
  });
});
