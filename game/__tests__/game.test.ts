import { describe, expect, it } from 'vitest';
import { communistKnowledge } from '../rules';
import { replay } from '../reducer';
import { R, TestGame, newGame } from './helpers';
import { defaultSettings } from '../roles';

describe('losowanie ról', () => {
  it('przypisuje role wg talii i po ostatnim graczu startuje runda 1', () => {
    const g = newGame();
    expect(g.player('p10').role).toBe('dyktator');
    expect(g.player('p8').role).toBe('komunista');
    expect(g.state.phase).toBe('nomination');
    expect(g.state.round).toBe(1);
    expect(g.state.leaderId).toBe('p1');
    expect(g.state.timer?.limitMs).toBe(15 * 60_000);
  });

  it('Komunista zna sojusznika i Dyktatora, Dyktator nie zna Komunistów', () => {
    const g = newGame();
    expect(communistKnowledge(g.state.players, 'p8')).toEqual({ allies: ['p9'], dictatorId: 'p10' });
    expect(communistKnowledge(g.state.players, 'p10')).toBeNull();
  });

  it('wymaga poprawnych ustawień i odkrycia karty przed zakryciem', () => {
    const g = new TestGame();
    g.run({ type: 'SAVE_SETTINGS', settings: { ...defaultSettings(), hostPin: '' } });
    expect(g.error({ type: 'START_ROLE_DRAW' })).toMatch(/PIN/);
    g.run({ type: 'SAVE_SETTINGS', settings: { ...defaultSettings(), hostPin: '1111' } });
    g.run({ type: 'START_ROLE_DRAW' });
    expect(g.error({ type: 'CONFIRM_ROLE', pin: null })).toMatch(/odkryj/);
    g.run({ type: 'DRAW_ROLE' });
    expect(g.error({ type: 'CONFIRM_ROLE', pin: '12' })).toMatch(/4 cyfry/);
    g.run({ type: 'CONFIRM_ROLE', pin: '4321' });
    expect(g.player('p1').pin).toBe('4321');
    expect(g.state.roleDraw).toEqual({ current: 1, revealed: false });
  });
});

describe('wybór zastępcy', () => {
  it('lider nie może wskazać siebie ani martwego', () => {
    const g = newGame();
    expect(g.error({ type: 'NOMINATE_DEPUTY', deputyId: 'p1' })).toMatch(/siebie/);
  });

  it('ograniczenie kadencji po zatwierdzonym rządzie', () => {
    const g = newGame();
    g.nominate('p5');
    g.voteAll('za');
    g.endVoting();
    g.enact('dem');
    // runda 2: lider p2; zablokowani p1 (poprzedni lider) i p5 (poprzedni zastępca)
    expect(g.state.leaderId).toBe('p2');
    expect(g.error({ type: 'NOMINATE_DEPUTY', deputyId: 'p1' })).toMatch(/kadencji/);
    expect(g.error({ type: 'NOMINATE_DEPUTY', deputyId: 'p5' })).toMatch(/kadencji/);
    expect(g.error({ type: 'NOMINATE_DEPUTY', deputyId: 'p3' })).toBeNull();
  });

  it('odrzucony rząd nie wprowadza ograniczenia kadencji', () => {
    const g = newGame();
    g.nominate('p5');
    g.voteAll('przeciw');
    g.endVoting();
    expect(g.state.lastGovernment).toBeNull();
    expect(g.error({ type: 'NOMINATE_DEPUTY', deputyId: 'p5' })).toBeNull();
  });

  it('upłynięcie czasu: lider przechodzi dalej, licznik odrzuceń bez zmian', () => {
    const g = newGame();
    g.run({ type: 'PASS_LEADERSHIP' });
    expect(g.state.leaderId).toBe('p2');
    expect(g.state.rejections).toBe(0);
    expect(g.state.phase).toBe('nomination');
  });
});

describe('głosowanie i odrzucenia', () => {
  it('remis = odrzucenie, lider przechodzi, licznik +1', () => {
    const g = newGame();
    g.nominate('p5');
    g.vote(['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], 'za');
    g.vote(['p7', 'p8', 'p9', 'p10', 'p11', 'p12'], 'przeciw');
    g.endVoting();
    expect(g.state.rejections).toBe(1);
    expect(g.state.leaderId).toBe('p2');
    expect(g.state.phase).toBe('nomination');
    expect(g.state.announcement).toMatchObject({ kind: 'vote', accepted: false, za: 6, przeciw: 6 });
  });

  it('brak głosu = nieważny', () => {
    const g = newGame();
    g.nominate('p5');
    g.vote(['p1', 'p2'], 'za');
    g.vote(['p3'], 'przeciw');
    g.endVoting();
    expect(g.state.phase).toBe('agenda');
  });

  it('drugie odrzucenie z rzędu → losowa agenda, licznik 0, kadencje wyczyszczone', () => {
    const g = newGame();
    g.playRound('dem'); // zatwierdzony rząd p1+p2 → ograniczenia
    expect(g.state.lastGovernment).not.toBeNull();
    g.rejectOnce(); // lider p2 → p3
    expect(g.state.rejections).toBe(1);
    g.rejectOnce(); // lider p3 → p4, losowa agenda
    expect(g.state.phase).toBe('agenda');
    expect(g.state.agendaRandom).toBe(true);
    expect(g.state.rejections).toBe(0);
    expect(g.state.lastGovernment).toBeNull();
    expect(g.state.leaderId).toBe('p4');
    expect(g.state.announcement).toMatchObject({ kind: 'vote', randomAgendaNext: true });

    g.enact('kom');
    expect(g.state.agendaHistory.at(-1)).toEqual({ round: 2, faction: 'kom', random: true });
    expect(g.state.announcement).toMatchObject({ kind: 'agenda', random: true, faction: 'kom' });
    // po losowej agendzie lider nie przesuwa się drugi raz
    expect(g.state.leaderId).toBe('p4');
    expect(g.state.round).toBe(3);
    expect(g.state.phase).toBe('nomination');
  });

  it('przyjęcie zeruje licznik odrzuceń', () => {
    const g = newGame();
    g.rejectOnce();
    expect(g.state.rejections).toBe(1);
    g.nominate(g.firstEligible());
    g.voteAll('za');
    g.endVoting();
    expect(g.state.rejections).toBe(0);
    g.enact('dem');
    expect(g.state.rejections).toBe(0);
  });

  it('martwi nie głosują', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p3');
    g.voteAll('przeciw');
    g.endVoting();
    g.nominate('p5');
    expect(g.error({ type: 'CAST_VOTE', playerId: 'p3', vote: 'za' })).toMatch(/Martwi/);
  });

  it('po zwykłej agendzie następny lider = kolejny żyjący po bieżącym', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p2');
    g.voteAll('za');
    g.endVoting();
    g.enact('dem');
    expect(g.state.leaderId).toBe('p3');
    expect(g.state.announcement).toMatchObject({ kind: 'agenda', eliminated: ['p2'], nextLeaderId: 'p3' });
  });
});

describe('akcje specjalne', () => {
  it('tylko w fazie Głosowania', () => {
    const g = newGame();
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom1, targetId: 'p1' })).toMatch(/Głosowania/);
    g.nominate('p5');
    g.voteAll('za');
    g.endVoting();
    expect(g.state.phase).toBe('agenda');
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom1, targetId: 'p1' })).toMatch(/Głosowania/);
  });

  it('Dyktator i zwykli gracze nie strzelają', () => {
    const g = newGame();
    g.nominate('p5');
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.dyktator, targetId: 'p1' })).toMatch(/strzału/);
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: 'p3', targetId: 'p1' })).toMatch(/strzału/);
  });

  it('Komunista ma 1 strzał na całą grę, każdy osobno', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p3');
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom1, targetId: 'p4' })).toMatch(/strzału/);
    g.voteAll('za');
    g.endVoting();
    g.enact('kom');
    g.nominate(g.firstEligible());
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom1, targetId: 'p4' })).toMatch(/strzału/);
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom2, targetId: 'p4' })).toBeNull();
  });

  it('Agent ma 1 strzał na rundę – także przez kilka głosowań – i odzyskuje go w nowej rundzie', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.agent, 'p3');
    g.voteAll('przeciw');
    g.endVoting(); // odrzucone, ta sama runda
    expect(g.state.round).toBe(1);
    g.nominate(g.firstEligible());
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.agent, targetId: 'p4' })).toMatch(/strzału/);
    g.voteAll('za');
    g.endVoting();
    g.enact('dem');
    g.nominate(g.firstEligible());
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.agent, targetId: 'p4' })).toBeNull();
  });

  it('wycofane zgłoszenie oddaje strzał', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p3');
    const id = g.state.actions[0].id;
    g.run({ type: 'WITHDRAW_ACTION', actionId: id });
    g.voteAll('za');
    g.endVoting();
    expect(g.player('p3').alive).toBe(true);
    expect(g.player(R.kom1).shotUsed).toBe(false);
  });

  it('strzał zablokowany przez Doktora nie zabija, ale strzał Komunisty przepada', () => {
    const g = newGame();
    g.nominate('p5');
    g.protect('p3');
    g.shoot(R.kom1, 'p3');
    g.voteAll('za');
    g.endVoting();
    expect(g.player('p3').alive).toBe(true);
    expect(g.player(R.kom1).shotUsed).toBe(true);
    expect(g.state.announcement).toMatchObject({ eliminated: [], saved: ['p3'] });
    expect(g.state.log.some((l) => l.secret && /zablokowany przez Doktora/.test(l.text))).toBe(true);
  });

  it('Doktor może chronić siebie', () => {
    const g = newGame();
    g.nominate('p5');
    g.protect(R.doktor);
    g.shoot(R.kom1, R.doktor);
    g.voteAll('za');
    g.endVoting();
    expect(g.player(R.doktor).alive).toBe(true);
  });

  it('ochrona Doktora trwa przez całą rundę (kolejne głosowanie po odrzuceniu)', () => {
    const g = newGame();
    g.nominate('p5');
    g.protect('p3');
    g.voteAll('przeciw');
    g.endVoting();
    g.nominate(g.firstEligible());
    expect(g.error({ type: 'REPORT_ACTION', kind: 'protect', actorId: R.doktor, targetId: 'p4' })).toMatch(/rundzie/);
    g.shoot(R.kom1, 'p3');
    g.voteAll('za');
    g.endVoting();
    expect(g.player('p3').alive).toBe(true);
    // nowa runda – ochrona wygasa
    g.enact('dem');
    expect(g.state.roundUsage.protectedId).toBeNull();
    g.nominate(g.firstEligible());
    g.shoot(R.kom2, 'p3');
    g.voteAll('za');
    g.endVoting();
    expect(g.player('p3').alive).toBe(false);
  });

  it('ochrona wygasa, gdy Doktor zginie', () => {
    const g = newGame();
    g.nominate('p5');
    g.protect('p3');
    g.shoot(R.kom1, R.doktor);
    g.voteAll('przeciw');
    g.endVoting();
    expect(g.player(R.doktor).alive).toBe(false);
    g.nominate(g.firstEligible());
    g.shoot(R.agent, 'p3');
    g.voteAll('za');
    g.endVoting();
    expect(g.player('p3').alive).toBe(false);
  });

  it('ochrona i strzał rozstrzygane jednocześnie: Doktor zabity w tym głosowaniu i tak chroni', () => {
    const g = newGame();
    g.nominate('p5');
    g.protect('p3');
    g.shoot(R.kom1, R.doktor);
    g.shoot(R.agent, 'p3');
    g.voteAll('za');
    g.endVoting();
    expect(g.player(R.doktor).alive).toBe(false);
    expect(g.player('p3').alive).toBe(true);
  });

  it('Detektyw: wynik od razu, Dyktator jako Demokrata, raz na rundę', () => {
    const g = newGame();
    g.nominate('p5');
    g.run({ type: 'REPORT_ACTION', kind: 'check', actorId: R.detektyw, targetId: R.dyktator });
    expect(g.state.actions[0].checkResult).toBe('dem');
    expect(g.error({ type: 'REPORT_ACTION', kind: 'check', actorId: R.detektyw, targetId: R.kom1 })).toMatch(
      /rundzie/,
    );
    g.voteAll('przeciw');
    g.endVoting();
    g.nominate(g.firstEligible());
    expect(g.error({ type: 'REPORT_ACTION', kind: 'check', actorId: R.detektyw, targetId: R.kom1 })).toMatch(
      /rundzie/,
    );
  });

  it('martwy gracz nie wykonuje akcji i nie może być celem', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, R.agent);
    g.voteAll('przeciw');
    g.endVoting();
    g.nominate(g.firstEligible());
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.agent, targetId: 'p3' })).toMatch(/Martwi/);
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom2, targetId: R.agent })).toMatch(/Cel/);
  });

  it('zabicie Szaleńca jest odnotowane w dzienniku', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, R.szaleniec);
    g.voteAll('za');
    g.endVoting();
    expect(g.state.log.some((l) => /cel Szaleńca osiągnięty/.test(l.text))).toBe(true);
  });
});

describe('eliminacje w trakcie głosowania', () => {
  it('głosy zabitych są unieważniane i mogą zmienić wynik', () => {
    const g = newGame();
    g.nominate('p5');
    g.vote(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'], 'za');
    g.vote(['p8', 'p9', 'p10', 'p11', 'p12'], 'przeciw');
    // 7:5 → zabijamy dwóch głosujących Za (nie lidera ani zastępcy) → 5:5 = odrzucone
    g.shoot(R.kom1, 'p3');
    g.shoot(R.agent, 'p4');
    g.endVoting();
    expect(g.state.announcement).toMatchObject({ za: 5, przeciw: 5, accepted: false, eliminated: ['p3', 'p4'] });
    expect(g.state.rejections).toBe(1);
  });

  it('zginął lider → głosowanie unieważnione, nowy lider, licznik bez zmian', () => {
    const g = newGame();
    g.rejectOnce(); // lider p2, odrzucenia = 1
    g.nominate('p5');
    g.shoot(R.kom1, 'p2');
    g.voteAll('za');
    g.endVoting();
    expect(g.state.phase).toBe('nomination');
    expect(g.state.leaderId).toBe('p3');
    expect(g.state.deputyId).toBeNull();
    expect(g.state.rejections).toBe(1);
    expect(g.state.lastGovernment).toBeNull();
    expect(g.state.announcement).toMatchObject({ annulled: 'leader', accepted: false, eliminated: ['p2'] });
  });

  it('zginął zastępca → ten sam lider wybiera nowego zastępcę, licznik bez zmian', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p5');
    g.voteAll('przeciw');
    g.endVoting();
    expect(g.state.phase).toBe('nomination');
    expect(g.state.leaderId).toBe('p1');
    expect(g.state.rejections).toBe(0);
    expect(g.state.announcement).toMatchObject({ annulled: 'deputy' });
    expect(g.error({ type: 'NOMINATE_DEPUTY', deputyId: 'p5' })).toMatch(/martwego/);
  });

  it('zginęli lider i zastępca → reguła lidera', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p1');
    g.shoot(R.agent, 'p5');
    g.endVoting();
    expect(g.state.announcement).toMatchObject({ annulled: 'leader' });
    expect(g.state.leaderId).toBe('p2');
  });
});

describe('koniec gry', () => {
  it('5 agend demokratycznych → wygrywają Demokraci', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('dem');
    expect(g.state.phase).toBe('gameOver');
    expect(g.state.result).toMatchObject({ winner: 'dem', reason: 'fiveDem' });
  });

  it('5 komunistycznych, Dyktator nie żyje → wygrywają Demokraci', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.agent, R.dyktator);
    g.voteAll('za');
    g.endVoting();
    g.enact('kom');
    expect(g.state.phase).toBe('nomination'); // śmierć Dyktatora nie kończy gry
    for (let i = 0; i < 4; i++) g.playRound('kom');
    expect(g.state.result).toMatchObject({ winner: 'dem', reason: 'fiveKomDictatorDead' });
  });

  it('5 komunistycznych, Dyktator żyje → Ostatnia szansa', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('kom');
    expect(g.state.phase).toBe('lastChance');
    expect(g.state.timer?.limitMs).toBe(5 * 60_000);
    expect(g.error({ type: 'REPORT_ACTION', kind: 'shot', actorId: R.kom1, targetId: 'p1' })).not.toBeNull();
  });

  it('Ostatnia szansa: trafienie → Demokraci; głos Dyktatora ignorowany', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('kom');
    for (const v of ['p1', 'p2', 'p3']) g.run({ type: 'LAST_CHANCE_VOTE', voterId: v, candidateId: R.dyktator });
    for (const v of ['p4', 'p5', R.dyktator]) g.run({ type: 'LAST_CHANCE_VOTE', voterId: v, candidateId: 'p6' });
    g.run({ type: 'RESOLVE_LAST_CHANCE' });
    expect(g.state.result).toMatchObject({ winner: 'dem', reason: 'lastChanceHit', accusedId: R.dyktator });
  });

  it('Ostatnia szansa: remis → Komuniści', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('kom');
    g.run({ type: 'LAST_CHANCE_VOTE', voterId: 'p1', candidateId: R.dyktator });
    g.run({ type: 'LAST_CHANCE_VOTE', voterId: 'p2', candidateId: 'p6' });
    g.run({ type: 'RESOLVE_LAST_CHANCE' });
    expect(g.state.result).toMatchObject({ winner: 'kom', reason: 'lastChanceTie' });
  });

  it('Ostatnia szansa: pudło → Komuniści', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('kom');
    g.run({ type: 'LAST_CHANCE_VOTE', voterId: 'p1', candidateId: 'p6' });
    g.run({ type: 'RESOLVE_LAST_CHANCE' });
    expect(g.state.result).toMatchObject({ winner: 'kom', reason: 'lastChanceMiss' });
  });

  it('nowa gra zachowuje graczy i ustawienia', () => {
    const g = newGame();
    for (let i = 0; i < 5; i++) g.playRound('dem');
    g.run({ type: 'NEW_GAME' });
    expect(g.state.phase).toBe('setup');
    expect(g.state.settings.hostPin).toBe('1234');
    expect(g.state.players.every((p) => p.alive && p.role === null)).toBe(true);
    g.run({ type: 'START_ROLE_DRAW' });
    expect(g.state.phase).toBe('roleDraw');
  });
});

describe('timer w zdarzeniach', () => {
  it('pauza, +1 min, wznowienie', () => {
    const g = newGame();
    g.run({ type: 'PAUSE_TIMER' });
    expect(g.error({ type: 'PAUSE_TIMER' })).toMatch(/zatrzymany/);
    g.run({ type: 'EXTEND_TIMER' });
    expect(g.state.timer?.limitMs).toBe(16 * 60_000);
    g.run({ type: 'RESUME_TIMER' });
    expect(g.state.timer?.runningSince).not.toBeNull();
  });
  it('faza Agenda nie ma limitu', () => {
    const g = newGame();
    g.nominate('p5');
    g.voteAll('za');
    g.endVoting();
    expect(g.state.timer?.limitMs).toBeNull();
    expect(g.error({ type: 'EXTEND_TIMER' })).toMatch(/limitu/);
  });
});

describe('event sourcing', () => {
  it('Cofnij przywraca stan sprzed ostatniego zdarzenia (np. eliminację)', () => {
    const g = newGame();
    g.nominate('p5');
    g.shoot(R.kom1, 'p3');
    g.voteAll('za');
    const before = JSON.stringify(g.state);
    g.endVoting();
    expect(g.player('p3').alive).toBe(false);
    g.undo();
    expect(JSON.stringify(g.state)).toBe(before);
  });

  it('replay całego logu daje ten sam stan (odtworzenie po restarcie)', () => {
    const g = newGame();
    g.playRound('dem');
    g.rejectOnce();
    g.nominate(g.firstEligible());
    g.shoot(R.agent, 'p4');
    expect(replay(JSON.parse(JSON.stringify(g.events)))).toEqual(g.state);
  });
});
