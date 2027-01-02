export type PlayerId = 'p1' | 'p2';

export type DuelPhase = 'IDLE' | 'SCANNING' | 'SUMMONED' | 'ATTACKING' | 'ACTIVATED';

export type VfxKind = 'scan' | 'summon' | 'attack' | 'defend' | 'activate' | 'counter';

export type VfxPresetId =
  | 'ring-burst'
  | 'portal-vortex'
  | 'beam-lance'
  | 'slash-arc'
  | 'lightning-strike'
  | 'shield-hex'
  | 'arcane-pulse'
  | 'flame-nova';

export type SfxPresetId =
  | 'synth-chime'
  | 'portal-whoosh'
  | 'laser-beam'
  | 'blade-slash'
  | 'thunder-crack'
  | 'shield-bell'
  | 'arcane-activate'
  | 'heavy-impact'
  | 'shutter-click';

export interface Model3DConfig {
  url: string;
  scale?: number;
  yOffset?: number;
  rotationYDeg?: number;
  hologramTint?: boolean;
  animations?: Partial<Record<'idle' | VfxKind, string>>;
}

export interface ActionEffectOverride {
  vfx?: VfxPresetId;
  color?: string;
  sfx?: SfxPresetId;
  customAudioUrl?: string;
}

export type CardEffectsMap = Partial<Record<VfxKind, ActionEffectOverride>>;

export type SyncMode = 'p2p' | 'local' | 'ws';

export type MirrorMode = 'none' | 'flip-y' | 'flip-x';

export type CardInputMethod = 'nfc' | 'voice' | 'glass-scan' | 'touch';

export interface PendingNfcAssign {
  uid: string;
  owner: PlayerId;
  existingCardName?: string | null;
}

export type AppTab = 'setup' | 'library' | 'stats';

export type PlayScope = 'local' | 'online' | 'bot';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export type HoloScreen =
  | 'start-menu'
  | 'online-role'
  | 'select-game'
  | 'select-format'
  | 'select-bot'
  | 'ready-lobby'
  | 'duel'
  | 'post-match'
  | 'holo-library'
  | 'holo-library-action'
  | 'holo-settings';

export interface LobbySyncPayload {
  playScope: PlayScope;
  gameId: string;
  variant: string;
  ready: Record<PlayerId, boolean>;
  phase?: 'lobby' | 'rolling' | 'duel';
  firstTurn?: PlayerId;
}

export interface ZoneDef {
  id: string;
  label: string;
  slots: number;
}

export interface StatField {
  key: string;
  label: string;
  type: 'number' | 'string';
}

export interface VoiceTriggers {
  play?: string[];
  attack?: string[];
  defend?: string[];
  activate?: string[];
  counter?: string[];
  [key: string]: string[] | undefined;
}

export interface CardSource {
  type: 'ygoprodeck' | 'scryfall' | 'pokemontcg' | 'playing-cards' | 'custom';
  apiBaseUrl?: string;
  cardBackHint?: string;
}

export interface VfxTheme {
  primary: string;
  secondary: string;
  accent: string;
  danger?: string;
  defaultSummonVfx: string;
  defaultAttackVfx: string;
  defaultEffects?: CardEffectsMap;
}

export interface CustomCardDef {
  id: string;
  nfcUid?: string;
  name: string;
  type?: string;
  image?: string;
  stats: Record<string, string | number>;
  effect?: string;
  summonVfx?: string;
  attackVfx?: string;
  ledColor?: string;
  model3d?: Model3DConfig;
  effects?: CardEffectsMap;
}

export interface GameConfig {
  $schema?: string;
  id: string;
  name: string;
  startingLife: number;
  lifeVariants?: Record<string, number>;
  lifeLabel: string;
  zones: ZoneDef[];
  statFields: StatField[];
  voiceTriggers: VoiceTriggers;
  cardSource: CardSource;
  vfxTheme: VfxTheme;
  customCards?: CustomCardDef[];
}

export type CardVisualTier =
  | 'model3d-animated'
  | 'model3d-static'
  | 'api-card-3d'
  | 'scan-enhanced-3d'
  | 'procedural-card-3d';

export type TurnStep = 'DRAW' | 'MAIN' | 'BATTLE' | 'END';

export type CardPosition = 'attack' | 'defense';

export type FieldZoneId = 'monster' | 'spell-trap' | 'battlefield' | 'active' | 'bench' | 'hand';

export type StatusCondition = 'burned' | 'poisoned' | 'paralyzed' | 'asleep' | 'confused';

export interface FieldCard {
  instanceId: string;
  zone: FieldZoneId;
  card: ActiveCard;
  faceDown?: boolean;
  position: CardPosition;
  tapped?: boolean;
  summonedOnTurn: number;
  hasAttackedThisTurn?: boolean;
  damageTaken?: number;
  attachedEnergy?: number;
  counters?: number;
  atkMod?: number;
  defMod?: number;
  tempAtkMod?: number;
  tempDefMod?: number;
  hpMod?: number;
  loyalty?: number;
  protectedUntilTurn?: number;
  effectsNegatedUntilTurn?: number;
  cannotAttackUntilTurn?: number;
  usedAbilityThisTurn?: boolean;
  isCommander?: boolean;
  isToken?: boolean;
  keywordsGrantedUntilTurn?: Record<string, number>;
  statusCondition?: StatusCondition | null;
}

export interface ChainLinkEntry {
  id: number;
  linkNumber: number;
  owner: PlayerId;
  card: ActiveCard;
  note?: string;
}

export interface UtilityRollEvent {
  id: number;
  kind: 'coin' | 'd6' | 'd20';
  actor: PlayerId;
  result: string;
  numericValue: number;
  ts: number;
}

export interface PendingReaction {
  id: number;
  kind: 'trap-response' | 'declare-blocker' | 'counter-spell' | 'promote-bench' | 'hand-trap';
  actor: PlayerId;
  responder: PlayerId;
  sourceInstanceId?: string;
  targetInstanceId?: string;
  attackerIds?: string[];
  blockerAssignments?: Record<string, string | null>;
  attackIndex?: number;
  sourceCard: ActiveCard;
  detail: string;
  handTrapCardName?: string;
  handTrapIndex?: number;
  handTrapReason?: 'attack' | 'search-draw' | 'summon-effect' | 'cast-spell';
  pendingSpellTargetId?: string;
  pendingSpellPlayerTarget?: PlayerId;
}

export interface CardSpotlight {
  card: ActiveCard;
  owner: PlayerId;
  faceDown?: boolean;
  label?: string;
  expiresAt: number;
}

export interface ParsedAttackOption {
  name: string;
  damage: number;
  cost?: string;
  text?: string;
}

export interface CardMechanics {
  cardClass:
    | 'monster'
    | 'spell'
    | 'trap'
    | 'creature'
    | 'land'
    | 'permanent'
    | 'instant'
    | 'pokemon'
    | 'playing-card'
    | 'custom';
  keywords: string[];
  triggers: string[];          // Detected trigger hints (e.g. "On Summon", "Once Per Turn", "On Opponent Attack")
  attacks: ParsedAttackOption[];
}

export interface MatchLogEntry {
  id: number;
  turn: number;
  actor: PlayerId;
  summary: string;
  ts: number;
}

export interface RulePrompt {
  id: number;
  title: string;
  detail: string;
  suggestedAction?: VfxKind;
}

export interface ActiveCard {
  id: string;
  name: string;
  type?: string;
  imageUrl?: string;
  scanThumbUrl?: string;
  visualHash?: string;
  stats: Record<string, string | number>;
  effect?: string;
  accentColor?: string;
  nfcUid?: string;
  model3d?: Model3DConfig;
  effects?: CardEffectsMap;
  position?: CardPosition;
  tapped?: boolean;
  damageTaken?: number;
  usedEffectThisTurn?: boolean;
  source: 'api' | 'offline-fallback' | 'custom';
}

export interface LibraryCard {
  id: string;
  gameId: string;
  apiSource: CardSource['type'];
  externalCardId?: string;
  name: string;
  type?: string;
  imageUrl?: string;
  scanThumbUrl?: string;       // Optional unwarped local thumbnail from glass scan
  visualHash?: string;         // 64-bit hex perceptual hash (8x8 luma) for offline re-ID
  stats: Record<string, string | number>;
  effect?: string;
  accentColor?: string;
  model3d?: Model3DConfig;
  effects?: CardEffectsMap;
  categories: string[];
  nfcUids: string[];           // Normalized uppercase NTAG215 UIDs (0..N)
  scanCount: number;
  firstScannedAt: number;
  lastScannedAt: number;
  updatedAt: number;
  source: ActiveCard['source'];
}

export interface CatalogCard extends ActiveCard {
  gameId: string;
  thumbUrl?: string;
  setLabel?: string;
  rarity?: string;
}

export interface VirtualDeckEntry {
  cardId: string;
  externalCardId?: string;
  name: string;
  type?: string;
  imageUrl?: string;
  thumbUrl?: string;
  stats: Record<string, string | number>;
  effect?: string;
  accentColor?: string;
  count: number;
  section?: 'main' | 'extra' | 'side';
}

export interface VirtualDeck {
  id: string;
  name: string;
  gameId: string;
  description?: string;
  entries: VirtualDeckEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface MatchRecord {
  id: string;
  gameId: string;
  variant: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  winner: PlayerId | 'draw' | 'unfinished';
  localPlayer: PlayerId;
  finalLife: Record<PlayerId, number>;
  turns: number;
  totalDamageDealt: Record<PlayerId, number>;
  biggestHit: { player: PlayerId; amount: number; cardName: string } | null;
  cardsPlayed: Array<{ player: PlayerId; name: string; gameId: string; count: number }>;
  actionCount: number;
  logSnapshot: MatchLogEntry[];
}

export interface DuelState {
  gameId: string;
  variant: string;
  phase: DuelPhase;
  turn: PlayerId;
  turnNumber: number;
  step: TurnStep;
  startedAt: number;
  winner: PlayerId | 'draw' | null;
  life: Record<PlayerId, number>;
  damageDealt: Record<PlayerId, number>;
  biggestHit: { player: PlayerId; amount: number; cardName: string } | null;
  cardsPlayed: Array<{ player: PlayerId; name: string; gameId: string }>;
  activeCard: Record<PlayerId, ActiveCard | null>;
  field?: Record<PlayerId, FieldCard[]>;
  selectedSlot?: Record<PlayerId, string | null>;
  targetSlot?: Record<PlayerId, string | null>;
  normalSummonedThisTurn?: Record<PlayerId, boolean>;
  energyAttachedThisTurn?: Record<PlayerId, boolean>;
  supporterPlayedThisTurn?: Record<PlayerId, boolean>;
  retreatedThisTurn?: Record<PlayerId, boolean>;
  landsPlayedThisTurn?: Record<PlayerId, number>;
  drawsThisTurn?: Record<PlayerId, number>;
  playsThisTurn?: Record<PlayerId, number>;
  handLimitDisabled?: Record<PlayerId, boolean>;
  manaPool?: Record<PlayerId, number>;
  opponentLostLifeThisTurn?: Record<PlayerId, boolean>;
  permanentLeftThisTurn?: Record<PlayerId, boolean>;
  damageAbsorbedThisTurn?: Record<PlayerId, number>;
  lifeGainedThisTurn?: Record<PlayerId, number>;
  commanderCastCount?: Record<PlayerId, number>;
  extraDeck?: Record<PlayerId, ActiveCard[]>;
  playerProtectedUntilTurn?: Record<PlayerId, number>;
  sentToGyThisTurn?: Record<PlayerId, string[]>;
  pendingReaction?: PendingReaction | null;
  spotlight?: CardSpotlight | null;
  chainStack?: ChainLinkEntry[];
  commanderDamage?: Record<PlayerId, number>;
  lastRoll?: UtilityRollEvent | null;
  warPot?: number;
  blackjackStanding?: Record<PlayerId, boolean>;
  blackjackRevealed?: boolean;
  casualMode?: boolean;
  graveyard: Record<PlayerId, ActiveCard[]>;
  actionLog: MatchLogEntry[];
  activePrompt: RulePrompt | null;
  deckShoe?: string[];
  lastEvent: string;
}

export interface VfxEvent {
  id: number;
  kind: VfxKind;
  from: PlayerId;
  color: string;
  preset?: VfxPresetId;
  sfx?: SfxPresetId;
  customAudioUrl?: string;
  startAt: number;
}

export type SyncMessage =
  | { type: 'STATE_SYNC'; state: DuelState }
  | { type: 'SUMMON_CARD'; player: PlayerId; card: ActiveCard; startAt: number }
  | { type: 'TRIGGER_VFX'; event: VfxEvent }
  | { type: 'LIFE_DELTA'; player: PlayerId; delta: number }
  | { type: 'VOICE_TRIGGER'; player: PlayerId; intent: string; transcript: string; cardQuery?: string }
  | { type: 'NFC_TAP'; uid: string; owner?: PlayerId }
  | { type: 'CONSOLE_INPUT'; player: PlayerId; control: string; delta?: number; action?: string }
  | { type: 'LIBRARY_SYNC'; cards: LibraryCard[] }
  | { type: 'SCAN_RESULT'; player: PlayerId; artScore: number; matchedCardId?: string; visualHash?: string; ts: number }
  | { type: 'UTILITY_ROLL'; roll: UtilityRollEvent }
  | { type: 'LOBBY_SYNC'; lobby: LobbySyncPayload }
  | { type: 'PING'; ts: number };
