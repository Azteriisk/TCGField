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

export type AppTab = 'setup' | 'library' | 'stats';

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

export interface ParsedAttackOption {
  name: string;
  damage: number;
  cost?: string;
  text?: string;
}

export interface CardMechanics {
  cardClass: 'monster' | 'spell' | 'trap' | 'creature' | 'instant' | 'pokemon' | 'playing-card' | 'custom';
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
  | { type: 'PING'; ts: number };
