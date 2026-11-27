// decide(): komenda hosta → zdarzenie albo błąd. Tu siedzi cała walidacja zasad.
import { poolToDeck, validateSettings } from './roles';
import {
  availableAbilityUser,
  availableShooters,
  eligibleDeputies,
  findPlayer,
  nextAliveAfter,
} from './rules';
import type { Command, GameEvent, GameState, Role } from './types';

export interface DecideContext {
  now: number;
  /** Liczba z [0, 1) – wstrzykiwana, żeby testy były deterministyczne. */
  random: () => number;
}

export type DecideResult = { ok: true; event: GameEvent } | { ok: false; error: string };

const fail = (error: string): DecideResult => ({ ok: false, error });

export function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const TIMED_PHASES = new Set(['nomination', 'voting', 'agenda', 'lastChance']);

export function decide(state: GameState, cmd: Command, ctx: DecideContext): DecideResult {
  const ts = ctx.now;
  const ok = (event: GameEvent): DecideResult => ({ ok: true, event });
  const alive = (id: string) => !!findPlayer(state.players, id)?.alive;

  switch (cmd.type) {
    case 'SAVE_SETTINGS': {
      if (state.phase !== 'setup') return fail('Ustawienia można zmieniać tylko przed losowaniem ról.');
      if (!Array.isArray(cmd.settings?.players)) return fail('Nieprawidłowe ustawienia.');
      return ok({ type: 'SETTINGS_SAVED', settings: cmd.settings, ts });
    }

    case 'START_ROLE_DRAW': {
      if (state.phase !== 'setup') return fail('Losowanie ról już się odbyło.');
      const errors = validateSettings(state.settings);
      if (errors.length) return fail(errors.join(' '));
      const roles: Role[] = shuffle(poolToDeck(state.settings.rolePool), ctx.random);
      return ok({ type: 'ROLE_DRAW_STARTED', roles, ts });
    }

    case 'DRAW_ROLE': {
      if (state.phase !== 'roleDraw' || !state.roleDraw) return fail('Nie trwa losowanie ról.');
      if (state.roleDraw.revealed) return fail('Karta jest już odkryta.');
      return ok({ type: 'ROLE_DRAWN', ts });
    }

    case 'CONFIRM_ROLE': {
      if (state.phase !== 'roleDraw' || !state.roleDraw?.revealed) return fail('Najpierw odkryj kartę.');
      if (cmd.pin !== null && !/^\d{4}$/.test(cmd.pin)) return fail('PIN gracza musi mieć 4 cyfry.');
      return ok({ type: 'ROLE_CONFIRMED', pin: cmd.pin, ts });
    }

    case 'NOMINATE_DEPUTY': {
      if (state.phase !== 'nomination') return fail('Zastępcę wybiera się w fazie Wyboru zastępcy.');
      if (cmd.deputyId === state.leaderId) return fail('Lider nie może wskazać siebie.');
      if (!alive(cmd.deputyId)) return fail('Nie można wskazać martwego gracza.');
      if (!eligibleDeputies(state.players, state.leaderId, state.lastGovernment).includes(cmd.deputyId))
        return fail('Ten gracz nie może zostać zastępcą (ograniczenie kadencji).');
      return ok({ type: 'DEPUTY_NOMINATED', deputyId: cmd.deputyId, ts });
    }

    case 'PASS_LEADERSHIP': {
      if (state.phase !== 'nomination') return fail('Rolę lidera przekazuje się w fazie Wyboru zastępcy.');
      if (!state.leaderId || nextAliveAfter(state.players, state.leaderId) === null)
        return fail('Nie ma komu przekazać roli lidera.');
      return ok({ type: 'LEADERSHIP_PASSED', ts });
    }

    case 'CAST_VOTE': {
      if (state.phase !== 'voting') return fail('Głosuje się tylko w fazie Głosowania.');
      if (!alive(cmd.playerId)) return fail('Martwi gracze nie głosują.');
      if (cmd.vote !== null && cmd.vote !== 'za' && cmd.vote !== 'przeciw') return fail('Nieprawidłowy głos.');
      return ok({ type: 'VOTE_CAST', playerId: cmd.playerId, vote: cmd.vote, ts });
    }

    case 'REPORT_ACTION': {
      if (state.phase !== 'voting') return fail('Akcje specjalne zgłasza się tylko w fazie Głosowania.');
      const { kind, actorId, targetId } = cmd;
      if (!alive(actorId)) return fail('Martwi gracze nie wykonują akcji.');
      if (!alive(targetId)) return fail('Cel musi żyć.');
      if (kind === 'shot') {
        if (actorId === targetId) return fail('Nie można strzelić do siebie.');
        if (!availableShooters(state).some((x) => x.playerId === actorId))
          return fail('Ten gracz nie ma teraz strzału.');
      } else if (kind === 'protect') {
        if (!availableAbilityUser(state, 'protect').includes(actorId))
          return fail('Doktor już chronił kogoś w tej rundzie (albo to nie Doktor).');
      } else if (kind === 'check') {
        if (actorId === targetId) return fail('Detektyw nie sprawdza siebie.');
        if (!availableAbilityUser(state, 'check').includes(actorId))
          return fail('Detektyw już sprawdzał w tej rundzie (albo to nie Detektyw).');
      } else {
        return fail('Nieznana akcja.');
      }
      return ok({ type: 'ACTION_REPORTED', kind, actorId, targetId, ts });
    }

    case 'WITHDRAW_ACTION': {
      if (state.phase !== 'voting') return fail('Zgłoszenia można wycofać tylko przed końcem głosowania.');
      if (!state.actions.some((a) => a.id === cmd.actionId)) return fail('Nie ma takiego zgłoszenia.');
      return ok({ type: 'ACTION_WITHDRAWN', actionId: cmd.actionId, ts });
    }

    case 'END_VOTING': {
      if (state.phase !== 'voting') return fail('Nie trwa głosowanie.');
      return ok({ type: 'VOTING_ENDED', ts });
    }

    case 'ENACT_AGENDA': {
      if (state.phase !== 'agenda') return fail('Agendę uchwala się w fazie Agenda.');
      if (cmd.faction !== 'dem' && cmd.faction !== 'kom') return fail('Nieprawidłowa agenda.');
      return ok({ type: 'AGENDA_ENACTED', faction: cmd.faction, ts });
    }

    case 'PAUSE_TIMER': {
      if (!TIMED_PHASES.has(state.phase) || !state.timer) return fail('Brak aktywnego timera.');
      if (state.timer.runningSince === null) return fail('Timer już jest zatrzymany.');
      return ok({ type: 'TIMER_PAUSED', ts });
    }

    case 'RESUME_TIMER': {
      if (!TIMED_PHASES.has(state.phase) || !state.timer) return fail('Brak aktywnego timera.');
      if (state.timer.runningSince !== null) return fail('Timer już działa.');
      return ok({ type: 'TIMER_RESUMED', ts });
    }

    case 'EXTEND_TIMER': {
      if (!TIMED_PHASES.has(state.phase) || !state.timer || state.timer.limitMs === null)
        return fail('Ta faza nie ma limitu czasu.');
      return ok({ type: 'TIMER_EXTENDED', ms: 60_000, ts });
    }

    case 'LAST_CHANCE_VOTE': {
      if (state.phase !== 'lastChance') return fail('Nie trwa Ostatnia szansa.');
      if (!alive(cmd.voterId)) return fail('Głosują tylko żyjący.');
      if (cmd.candidateId !== null && !alive(cmd.candidateId)) return fail('Można wskazać tylko żyjącego gracza.');
      return ok({ type: 'LAST_CHANCE_VOTE', voterId: cmd.voterId, candidateId: cmd.candidateId, ts });
    }

    case 'RESOLVE_LAST_CHANCE': {
      if (state.phase !== 'lastChance') return fail('Nie trwa Ostatnia szansa.');
      return ok({ type: 'LAST_CHANCE_RESOLVED', ts });
    }

    case 'NEW_GAME': {
      if (state.phase !== 'gameOver') return fail('Nową grę można zacząć po zakończeniu bieżącej.');
      return ok({ type: 'NEW_GAME_STARTED', ts });
    }
  }
  return fail('Nieznana komenda.');
}
