// Filtr stanu dla Zegara. Tylko to, co wolno zobaczyć wszystkim graczom.
// Role trafiają tu dopiero w fazie gameOver.
import { upcomingLeaders } from './rules';
import type { AgendaFaction, Announcement, GameState, Phase, PlayerId, Role, TimerState, WinReason } from './types';

export interface PublicPlayer {
  id: PlayerId;
  name: string;
  alive: boolean;
}

export type PublicAnnouncement =
  | {
      kind: 'vote';
      seq: number;
      at: number;
      accepted: boolean;
      annulled: 'leader' | 'deputy' | null;
      za: number;
      przeciw: number;
      eliminated: PlayerId[];
      saved: PlayerId[];
      randomAgendaNext: boolean;
      nextLeaderId: PlayerId | null;
    }
  | {
      kind: 'agenda';
      seq: number;
      at: number;
      faction: AgendaFaction;
      random: boolean;
      dem: number;
      kom: number;
      eliminated: PlayerId[];
      nextLeaderId: PlayerId | null;
    };

export interface PublicState {
  phase: Phase;
  round: number;
  players: PublicPlayer[];
  leaderId: PlayerId | null;
  deputyId: PlayerId | null;
  nextLeaders: PlayerId[];
  agendas: { dem: number; kom: number };
  rejections: number;
  agendaRandom: boolean;
  timer: TimerState | null;
  announcement: PublicAnnouncement | null;
  seq: number;
  result: {
    winner: AgendaFaction;
    reason: WinReason;
    accusedId: PlayerId | null;
    roles: Record<PlayerId, Role>;
  } | null;
}

function publicAnnouncement(a: Announcement | null, announceSaves: boolean): PublicAnnouncement | null {
  if (!a) return null;
  if (a.kind === 'vote') {
    return {
      kind: 'vote',
      seq: a.seq,
      at: a.at,
      accepted: a.accepted,
      annulled: a.annulled,
      za: a.za,
      przeciw: a.przeciw,
      eliminated: [...a.eliminated],
      saved: announceSaves ? [...a.saved] : [],
      randomAgendaNext: a.randomAgendaNext,
      nextLeaderId: a.nextLeaderId,
    };
  }
  return {
    kind: 'agenda',
    seq: a.seq,
    at: a.at,
    faction: a.faction,
    random: a.random,
    dem: a.dem,
    kom: a.kom,
    eliminated: [...a.eliminated],
    nextLeaderId: a.nextLeaderId,
  };
}

/** Budowane jawnie pole po polu (białą listą), żeby nic tajnego nie przeciekło przypadkiem. */
export function toPublicState(s: GameState): PublicState {
  const over = s.phase === 'gameOver' && s.result !== null;
  return {
    phase: s.phase,
    round: s.round,
    players: s.players.map((p) => ({ id: p.id, name: p.name, alive: p.alive })),
    leaderId: s.leaderId,
    deputyId: s.deputyId,
    nextLeaders: upcomingLeaders(s.players, s.leaderId, 3),
    agendas: { ...s.agendas },
    rejections: s.rejections,
    agendaRandom: s.agendaRandom,
    timer: s.timer ? { ...s.timer } : null,
    announcement: publicAnnouncement(s.announcement, s.settings.announceDoctorSaves),
    seq: s.seq,
    result: over
      ? {
          winner: s.result!.winner,
          reason: s.result!.reason,
          accusedId: s.result!.accusedId,
          roles: Object.fromEntries(s.players.filter((p) => p.role).map((p) => [p.id, p.role!])),
        }
      : null,
  };
}
