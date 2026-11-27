// Wiadomości WebSocket między klientami a serwerem.
import type { Command, GameState } from '../game/types';
import type { PublicState } from '../game/publicView';

export type ClientMessage =
  | { t: 'host:create' }
  | { t: 'host:resume'; gameId: string; hostToken: string }
  /** Przejęcie hosta na innym urządzeniu: kod gry + PIN hosta. */
  | { t: 'host:claim'; code: string; pin: string }
  | { t: 'host:command'; command: Command }
  | { t: 'host:undo' }
  | { t: 'host:newCode' }
  /** Porzuca bieżącą grę i zakłada nową (ten sam host). */
  | { t: 'host:abandon' }
  | { t: 'clock:join'; code: string }
  /** Zegar sam odłącza się od gry (ukryta opcja na tablecie). */
  | { t: 'clock:leave' }
  | { t: 'ping' };

export interface HostSession {
  gameId: string;
  code: string;
  hostToken: string;
}

export interface HostPayload {
  state: GameState;
  code: string;
  clockConnected: boolean;
  canUndo: boolean;
  /** Adresy, pod którymi tablet może otworzyć aplikację w sieci lokalnej. */
  lanUrls: string[];
}

export type ServerMessage =
  | { t: 'host:welcome'; session: HostSession; serverNow: number }
  | ({ t: 'host:state'; serverNow: number } & HostPayload)
  | { t: 'host:error'; message: string }
  /** Sesja hosta nieważna (np. gra usunięta) – klient powinien utworzyć nową. */
  | { t: 'host:unknown' }
  | { t: 'clock:state'; code: string; state: PublicState; serverNow: number }
  | { t: 'clock:notFound' }
  /** Host wygenerował nowy kod – Zegar musi wpisać go ponownie. */
  | { t: 'clock:kicked' }
  | { t: 'pong'; serverNow: number };
