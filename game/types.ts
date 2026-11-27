// Typy domeny gry „Dyktator”. Moduł game/ nie ma żadnego I/O – tylko dane i czyste funkcje.

export type PlayerId = string;

/** Frakcja z perspektywy zasad: dem = Demokraci, kom = Komuniści, neu = Neutralni. */
export type Faction = 'dem' | 'kom' | 'neu';
/** Agendy są tylko dwóch rodzajów. */
export type AgendaFaction = 'dem' | 'kom';

export type Role =
  | 'demokrata'
  | 'doktor'
  | 'detektyw'
  | 'komunista'
  | 'dyktator'
  | 'agent'
  | 'szaleniec';

export const ALL_ROLES: Role[] = [
  'demokrata',
  'doktor',
  'detektyw',
  'komunista',
  'dyktator',
  'agent',
  'szaleniec',
];

export type RolePool = Record<Role, number>;

export interface PlayerSetup {
  id: PlayerId;
  name: string;
}

export interface Settings {
  /** Kolejność = ranking (kolejność losowania ról i liderów). */
  players: PlayerSetup[];
  rolePool: RolePool;
  timers: { nominationMin: number; votingMin: number; lastChanceMin: number };
  hostPin: string;
  /** Czy na Zegarze ogłaszać, że strzał został zablokowany przez Doktora. */
  announceDoctorSaves: boolean;
}

export interface Player {
  id: PlayerId;
  name: string;
  role: Role | null;
  alive: boolean;
  /** Opcjonalny PIN gracza do ponownego podglądu roli. */
  pin: string | null;
  /** Zwykły Komunista: czy zużył swój jedyny strzał w grze. */
  shotUsed: boolean;
}

export type Phase =
  | 'setup'
  | 'roleDraw'
  | 'nomination'
  | 'voting'
  | 'agenda'
  | 'lastChance'
  | 'gameOver';

export type Vote = 'za' | 'przeciw';

export type ActionKind = 'shot' | 'protect' | 'check';

export interface SpecialAction {
  id: string;
  kind: ActionKind;
  actorId: PlayerId;
  targetId: PlayerId;
  /** Tylko dla 'check': wynik pokazywany od razu hostowi. */
  checkResult?: Faction;
}

export interface TimerState {
  /** null = faza bez limitu (np. Agenda) – licznik czasu, który upłynął. */
  limitMs: number | null;
  /** Czas, który upłynął przed bieżącym okresem działania. */
  elapsedMs: number;
  /** Znacznik czasu startu bieżącego okresu; null = pauza. */
  runningSince: number | null;
}

export interface VoteAnnouncement {
  kind: 'vote';
  seq: number;
  at: number;
  accepted: boolean;
  /** Głosowanie unieważnione, bo zginął lider albo zastępca. */
  annulled: 'leader' | 'deputy' | null;
  za: number;
  przeciw: number;
  eliminated: PlayerId[];
  /** Gracze uratowani przez Doktora (na Zegarze tylko przy włączonym przełączniku). */
  saved: PlayerId[];
  /** Drugie odrzucenie z rzędu: teraz losowa agenda. */
  randomAgendaNext: boolean;
  nextLeaderId: PlayerId | null;
}

export interface AgendaAnnouncement {
  kind: 'agenda';
  seq: number;
  at: number;
  faction: AgendaFaction;
  random: boolean;
  dem: number;
  kom: number;
  /** Wszyscy wyeliminowani w tej rundzie. */
  eliminated: PlayerId[];
  nextLeaderId: PlayerId | null;
}

export type Announcement = VoteAnnouncement | AgendaAnnouncement;

export type WinReason =
  | 'fiveDem'
  | 'fiveKomDictatorDead'
  | 'lastChanceHit'
  | 'lastChanceMiss'
  | 'lastChanceTie';

export interface GameResult {
  winner: AgendaFaction;
  reason: WinReason;
  /** Ostatnia szansa: kogo wskazano (null przy remisie / braku głosów). */
  accusedId: PlayerId | null;
  tally: Record<PlayerId, number> | null;
}

export interface LogEntry {
  ts: number;
  text: string;
  /** Wpis tajny – tylko dla hosta (dziennik i tak nie trafia do Zegara). */
  secret?: boolean;
}

export interface RoleDrawState {
  /** Indeks gracza (w rankingu), który teraz losuje. */
  current: number;
  /** Czy bieżący gracz już odkrył kartę (czeka na „Zapamiętałem, zakryj”). */
  revealed: boolean;
}

export interface GameState {
  phase: Phase;
  settings: Settings;
  /** Gracze w kolejności rankingu. */
  players: Player[];
  round: number;
  leaderId: PlayerId | null;
  deputyId: PlayerId | null;
  /** Ostatni zatwierdzony rząd (do ograniczenia kadencji). */
  lastGovernment: { leaderId: PlayerId; deputyId: PlayerId } | null;
  /** Odrzucone głosowania z rzędu (0 lub 1 – przy 2 od razu losowa agenda). */
  rejections: number;
  agendas: { dem: number; kom: number };
  agendaHistory: { round: number; faction: AgendaFaction; random: boolean }[];
  /** Faza Agenda jest losowa (po drugim odrzuceniu). */
  agendaRandom: boolean;
  votes: Record<PlayerId, Vote>;
  /** Akcje zgłoszone w bieżącym głosowaniu (jeszcze nierozstrzygnięte). */
  actions: SpecialAction[];
  /** Zużycie umiejętności „co rundę” (runda = do uchwalenia agendy). */
  roundUsage: {
    agentShot: boolean;
    /** Kogo Doktor chroni w tej rundzie (ochrona trwa do końca rundy, dopóki Doktor żyje). */
    protectedId: PlayerId | null;
    protectorId: PlayerId | null;
    detectiveChecked: boolean;
  };
  roundEliminated: PlayerId[];
  roleDraw: RoleDrawState | null;
  timer: TimerState | null;
  announcement: Announcement | null;
  lastChanceVotes: Record<PlayerId, PlayerId>;
  result: GameResult | null;
  log: LogEntry[];
  /** Liczba zastosowanych zdarzeń (numer kolejnego zdarzenia). */
  seq: number;
  /** Licznik do nadawania id akcjom. */
  nextActionId: number;
}

// ---------- Zdarzenia (event sourcing) ----------

interface Base {
  ts: number;
}

export type GameEvent = Base &
  (
    | { type: 'SETTINGS_SAVED'; settings: Settings }
    /** Role przypisane graczom w kolejności rankingu (potasowane przy starcie losowania). */
    | { type: 'ROLE_DRAW_STARTED'; roles: Role[] }
    /** Bieżący gracz odkrył swoją kartę. */
    | { type: 'ROLE_DRAWN' }
    | { type: 'ROLE_CONFIRMED'; pin: string | null }
    | { type: 'DEPUTY_NOMINATED'; deputyId: PlayerId }
    | { type: 'LEADERSHIP_PASSED' }
    | { type: 'VOTE_CAST'; playerId: PlayerId; vote: Vote | null }
    | { type: 'ACTION_REPORTED'; kind: ActionKind; actorId: PlayerId; targetId: PlayerId }
    | { type: 'ACTION_WITHDRAWN'; actionId: string }
    | { type: 'VOTING_ENDED' }
    | { type: 'AGENDA_ENACTED'; faction: AgendaFaction }
    | { type: 'TIMER_PAUSED' }
    | { type: 'TIMER_RESUMED' }
    | { type: 'TIMER_EXTENDED'; ms: number }
    | { type: 'LAST_CHANCE_VOTE'; voterId: PlayerId; candidateId: PlayerId | null }
    | { type: 'LAST_CHANCE_RESOLVED' }
    | { type: 'NEW_GAME_STARTED' }
  );

export type GameEventType = GameEvent['type'];

// ---------- Komendy od hosta ----------

export type Command =
  | { type: 'SAVE_SETTINGS'; settings: Settings }
  | { type: 'START_ROLE_DRAW' }
  | { type: 'DRAW_ROLE' }
  | { type: 'CONFIRM_ROLE'; pin: string | null }
  | { type: 'NOMINATE_DEPUTY'; deputyId: PlayerId }
  | { type: 'PASS_LEADERSHIP' }
  | { type: 'CAST_VOTE'; playerId: PlayerId; vote: Vote | null }
  | { type: 'REPORT_ACTION'; kind: ActionKind; actorId: PlayerId; targetId: PlayerId }
  | { type: 'WITHDRAW_ACTION'; actionId: string }
  | { type: 'END_VOTING' }
  | { type: 'ENACT_AGENDA'; faction: AgendaFaction }
  | { type: 'PAUSE_TIMER' }
  | { type: 'RESUME_TIMER' }
  | { type: 'EXTEND_TIMER' }
  | { type: 'LAST_CHANCE_VOTE'; voterId: PlayerId; candidateId: PlayerId | null }
  | { type: 'RESOLVE_LAST_CHANCE' }
  | { type: 'NEW_GAME' };
