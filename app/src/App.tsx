import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isSfxEnabled,
  playActionSfx,
  playCardFlip,
  playClashLock,
  playCoinSpin,
  playDialTick,
  playKeyClick,
  playLifeTick,
  playSummon,
  playTimerTick,
  playVictoryFanfare,
  setSfxEnabled,
} from './audio/sfx';
import { defaultVfxPresetForKind } from './hologram/vfxShaders';
import { ActionDialog } from './components/ActionDialog';
import { BridgeSchematic } from './components/BridgeSchematic';
import { ExitMatchDialog } from './components/ExitMatchDialog';
import { GameBuilderDialog } from './components/GameBuilderDialog';
import { GameCardCarousel, type GameCarouselItem } from './components/GameCardCarousel';
import { LibraryDialog } from './components/LibraryDialog';
import { LibraryWorkspace } from './components/LibraryWorkspace';
import { NfcAssignDialog } from './components/NfcAssignDialog';
import { NfcOwnedBadge } from './components/NfcOwnedBadge';
import { PairingDialog } from './components/PairingDialog';
import { QuickInviteDialog } from './components/QuickInviteDialog';
import { RadialWheel, type RadialWheelItem } from './components/RadialWheel';
import { ScanDialog, type PeerScanNotice } from './components/ScanDialog';
import { captureBurstScan, type ScanFrameAnalysis } from './scanner/cardScanner';
import { StatsView } from './components/StatsView';
import { lookupCard } from './games/adapters';
import {
  MTG_COLLECTIONS,
  MTG_COLORS,
  MTG_CREATURE_TYPES,
  MTG_SORTS,
  MTG_TYPES,
  PC_SUITS,
  PKMN_COLLECTIONS,
  PKMN_SORTS,
  PKMN_SUBTYPES,
  PKMN_SUPERTYPES,
  PKMN_TYPES,
  YGO_ATTRIBUTES,
  YGO_COLLECTIONS,
  YGO_SORTS,
  YGO_TYPES,
  createDefaultCatalogFilters,
  fetchCatalogPage,
  hydratePokemonCardDetail,
  type CatalogFilters,
} from './games/catalog';
import {
  PLAYING_CARD_THEMES,
  loadPlayingCardTheme,
  savePlayingCardTheme,
  type PlayingCardTheme,
} from './games/playingCardTheme';
import { BUILT_IN_GAMES, getAllGames, getGameById, isCustomGameId } from './games/registry';
import { getSignatureEffect } from './games/signatureEffects';
import {
  HologramStage,
  type ClashVisualSpec,
  type HeroDragFeedback,
  type HoloFieldCardSpec,
  type HoloGalleryItem,
  type HoloGalleryMotion,
  type HoloGallerySpec,
  type HoloHudData,
  type HoloMenuVisual,
  type HudParallaxMode,
  type StageHitResult,
} from './hologram/HologramStage';
import {
  bindOrRemapNfcUid,
  findLibraryCardByNfcUid,
  findLibraryCardByVisualHash,
  listLibraryCards,
  mergeRemoteLibrary,
  migrateLegacyCustomCards,
  toActiveCard,
  upsertScannedCard,
} from './library/cardLibrary';
import {
  buildOwnedLookup,
  createVirtualDeck,
  dealVirtualDeckOpening,
  defaultMaxCopiesForGame,
  deleteVirtualDeck,
  findOwnedLibraryCard,
  getMainDeckCount,
  listVirtualDecks,
  saveVirtualDeck,
  shuffleCards,
  toVirtualDeckEntry,
  upsertDeckEntryCount,
} from './library/deckStore';
import {
  MTG_GUIDED_SPECIES,
  buildGuidedSteps,
  createAutoFillEntries,
  getGuidedFormats,
  getGuidedThemeChoices,
  getMtgColorBlendName,
  suggestGuidedDeckMeta,
} from './library/guidedDeck';
import {
  getStarterDeckById,
  getStarterDecksForGame,
  validateVirtualDeck,
} from './library/starterDecks';
import { ParallaxTracker, type HeadPose } from './parallax/parallaxTracker';
import {
  advanceTurnStep,
  canMtgCreatureBlock,
  createShuffledDeckShoe,
  detectWinner,
  drawFromDeckShoe,
  evaluateBlackjackHand,
  extractCardMechanics,
  findPhaseReminders,
  getAttackGuardReason,
  getEffectiveStats,
  previewCombatOutcome,
  requiredYgoTributes,
  resolveActivateEffect,
  resolveAdjustCounter,
  resolveAdjustMana,
  resolveAttachEnergy,
  resolveAttackRule,
  resolveBlackjackDoubleDown,
  resolveBlackjackHit,
  resolveBlackjackNewRound,
  resolveBlackjackStand,
  resolveCommanderDamage,
  resolveDefendToggle,
  resolveEvolveCard,
  resolveFlipCard,
  resolveModifyStats,
  resolveMultiAttackRule,
  resolvePopChainLink,
  resolvePushChainLink,
  resolveReactionResponse,
  resolveRetreatSwitch,
  resolveReviveFromGraveyard,
  resolveSeatDisplay,
  resolveSendToGraveyard,
  resolveSetStatus,
  resolveSetStatValue,
  resolveSummonRule,
  resolveSummonToken,
  resolveToggleTap,
  resolveYgoContactFusion,
  type ReactionChoice,
  type RuleResolution,
  type SummonOptions,
  type SummonResolution,
} from './rules/rulesEngine';
import {
  getStandardHandLimit,
  getYgoSpellTrapKind,
  isHomebrewCounterCard,
  isPkmnEnergyCard,
  isPkmnTrainerCard,
  isYgoHandActivatableTrap,
  type DeckSearchInstruction,
  type GyCandidate,
  type TargetCandidate,
  type TargetRequest,
} from './rules/cardEffects';
import { getMtgAbilityLabel, getTotalAvailableMtgMana } from './rules/mtgMechanics';
import {
  getPokemonAbilityLabel,
  getPokemonAttackEnergyCost,
  getPokemonMaxHp,
  getPokemonRetreatCost,
} from './rules/pokemonMechanics';
import { findYgoFusionOptions, getYgoFieldAbilityLabel } from './rules/ygoMechanics';
import { getHomebrewTurnEnergy, isHomebrewPureSpellCard } from './rules/homebrewMechanics';
import {
  computeTurnGuidance,
  getHandCardHintBadge,
  getHowToPlayGuide,
  shouldRemindPlayBeforeEndTurn,
} from './rules/turnHints';
import {
  BOT_DIFFICULTY_META,
  chooseBotReaction,
  createBotSession,
  decideNextBotStep,
  resetBotTurnCounters,
  type BotSessionState,
} from './rules/botEngine';
import { clearMatches, listMatches, recordMatch } from './stats/matchStats';
import {
  DirectP2PTransport,
  SameDeviceTransport,
  WebSocketTransport,
  type ConnectionStatus,
  type RoomTransport,
} from './sync/transport';
import type {
  ActionEffectOverride,
  ActiveCard,
  AppTab,
  BotDifficulty,
  CardInputMethod,
  CatalogCard,
  DuelState,
  GameConfig,
  HoloScreen,
  LibraryCard,
  LobbySyncPayload,
  MatchRecord,
  MirrorMode,
  PendingNfcAssign,
  PlayerId,
  PlayScope,
  StatusCondition,
  SyncMessage,
  SyncMode,
  UtilityRollEvent,
  VfxEvent,
  VfxKind,
  VirtualDeck,
} from './types';
import { ScreenWakeManager, toggleFullscreen } from './utils/wakeLock';
import {
  canTriggerNativeInstallPrompt,
  detectInstallPlatform,
  getInstallInstructions,
  isStandaloneInstalled,
  promptNativeInstall,
  subscribePwaInstall,
} from './utils/pwaInstall';
import { VoiceEngine, isVoiceSupported } from './voice/voiceEngine';

interface DeltaFlash {
  id: number;
  delta: number;
}

function createInitialState(gameId: string, variant?: string): DuelState {
  const game = getGameById(gameId);
  const life = (variant && game.lifeVariants?.[variant]) || game.startingLife;
  const isHomebrew =
    game.id !== 'yugioh' &&
    game.id !== 'mtg' &&
    game.id !== 'pokemon' &&
    game.id !== 'playing-cards';
  const startMana = isHomebrew ? getHomebrewTurnEnergy(1) : 0;
  return {
    gameId: game.id,
    variant: variant ?? 'standard',
    phase: 'IDLE',
    turn: 'p1',
    turnNumber: 1,
    step: 'MAIN',
    startedAt: Date.now(),
    winner: null,
    life: { p1: life, p2: life },
    damageDealt: { p1: 0, p2: 0 },
    biggestHit: null,
    cardsPlayed: [],
    activeCard: { p1: null, p2: null },
    field: { p1: [], p2: [] },
    selectedSlot: { p1: null, p2: null },
    targetSlot: { p1: null, p2: null },
    normalSummonedThisTurn: { p1: false, p2: false },
    energyAttachedThisTurn: { p1: false, p2: false },
    supporterPlayedThisTurn: { p1: false, p2: false },
    retreatedThisTurn: { p1: false, p2: false },
    landsPlayedThisTurn: { p1: 0, p2: 0 },
    drawsThisTurn: { p1: 1, p2: 1 },
    playsThisTurn: { p1: 0, p2: 0 },
    handLimitDisabled: { p1: false, p2: false },
    manaPool: { p1: startMana, p2: startMana },
    commanderCastCount: { p1: 0, p2: 0 },
    extraDeck: { p1: [], p2: [] },
    pendingReaction: null,
    spotlight: null,
    warPot: 0,
    blackjackStanding: { p1: false, p2: false },
    blackjackRevealed: false,
    casualMode: false,
    graveyard: { p1: [], p2: [] },
    actionLog: [],
    activePrompt: null,
    deckShoe: game.id === 'playing-cards' ? createShuffledDeckShoe() : undefined,
    lastEvent: 'STANDBY — SCAN OR SUMMON',
  };
}

function buildMatchRecord(
  duel: DuelState,
  localPlayer: PlayerId,
  winner: PlayerId | 'draw' | 'unfinished',
): MatchRecord {
  const endedAt = Date.now();
  const counts = new Map<string, { player: PlayerId; name: string; gameId: string; count: number }>();
  for (const c of duel.cardsPlayed ?? []) {
    const key = `${c.player}::${c.gameId}::${c.name.toLowerCase()}`;
    const existing = counts.get(key);
    if (existing) existing.count++;
    else counts.set(key, { ...c, count: 1 });
  }
  return {
    id: `match-${endedAt}-${Math.random().toString(36).slice(2, 7)}`,
    gameId: duel.gameId,
    variant: duel.variant,
    startedAt: duel.startedAt || endedAt,
    endedAt,
    durationSec: Math.max(1, Math.round((endedAt - (duel.startedAt || endedAt)) / 1000)),
    winner,
    localPlayer,
    finalLife: { ...duel.life },
    turns: duel.turnNumber ?? 1,
    totalDamageDealt: { p1: duel.damageDealt?.p1 ?? 0, p2: duel.damageDealt?.p2 ?? 0 },
    biggestHit: duel.biggestHit ?? null,
    cardsPlayed: Array.from(counts.values()),
    actionCount: duel.actionLog?.length ?? 0,
    logSnapshot: (duel.actionLog ?? []).slice(0, 16),
  };
}

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'DUEL-';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function formatVariantLabel(key: string): string {
  return key
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

function getDefaultVariant(gameId: string): string {
  const game = getGameById(gameId);
  const keys = Object.keys(game.lifeVariants ?? {});
  if (keys.includes('standard')) return 'standard';
  return keys[0] ?? 'standard';
}

function readInitialQueryParams(): {
  room?: string;
  seat?: PlayerId;
  game?: string;
  mode?: SyncMode;
  ws?: string;
  offer?: string;
  online?: boolean;
} {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const room = (sp.get('room') ?? sp.get('join'))?.trim().toUpperCase() || undefined;
  const seatRaw = sp.get('seat')?.toLowerCase();
  const seat: PlayerId | undefined = seatRaw === 'p1' || seatRaw === 'p2' ? seatRaw : undefined;
  const game = sp.get('game')?.trim() || undefined;
  const modeRaw = sp.get('mode')?.toLowerCase();
  const mode: SyncMode | undefined =
    modeRaw === 'p2p' || modeRaw === 'local' || modeRaw === 'ws' ? modeRaw : undefined;
  const ws = sp.get('ws')?.trim() || undefined;
  const offer = sp.get('offer')?.trim() || undefined;
  const online = sp.get('online') === '1';
  return { room, seat, game, mode, ws, offer, online };
}

export function App() {
  const initialParams = useMemo(() => readInitialQueryParams(), []);
  const [view, setView] = useState<'lobby' | 'arena'>('arena');
  const [holoScreen, setHoloScreen] = useState<HoloScreen>(() =>
    initialParams.room && initialParams.seat ? 'ready-lobby' : 'start-menu',
  );
  const [playScope, setPlayScope] = useState<PlayScope>(() =>
    initialParams.online || initialParams.mode === 'ws' ? 'online' : 'local',
  );
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');
  const [botActive, setBotActive] = useState(false);
  const [botStepTick, setBotStepTick] = useState(0);
  const botSessionRef = useRef<BotSessionState | null>(null);
  const [initialOfferToken] = useState<string>(() => initialParams.offer ?? '');
  const [timerMode, setTimerMode] = useState<'off' | 'round-40m' | 'turn-60s'>(() => {
    try {
      const saved = window.localStorage.getItem('tcgfield.timerMode.v1');
      if (saved === 'off' || saved === 'round-40m' || saved === 'turn-60s') return saved;
    } catch {
      // ignore storage errors
    }
    return 'off';
  });
  const [timerRemainingSec, setTimerRemainingSec] = useState<number>(2400);
  useEffect(() => {
    try {
      window.localStorage.setItem('tcgfield.timerMode.v1', timerMode);
    } catch {
      // ignore
    }
    if (timerMode === 'round-40m') setTimerRemainingSec(2400);
    else if (timerMode === 'turn-60s') setTimerRemainingSec(60);
  }, [timerMode]);
  const arenaPointerStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const duelHoldTimerRef = useRef<number | null>(null);
  const duelHoldFiredRef = useRef(false);
  const fieldHitTestRef = useRef<((clientX: number, clientY: number) => string | null) | null>(null);
  const stageHitTestRef = useRef<((clientX: number, clientY: number) => StageHitResult) | null>(null);
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerHeight > window.innerWidth && window.innerWidth < 900
      : false,
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  useEffect(() => {
    const syncOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortrait(portrait);
      if (!portrait) setPortraitDismissed(false);
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);
  const arenaLastTapRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const arenaScrollDragRef = useRef<{ lastY: number; moved: boolean } | null>(null);
  const [menuIndex, setMenuIndex] = useState(0);
  const [lobbyReady, setLobbyReady] = useState<Record<PlayerId, boolean>>({ p1: false, p2: false });
  const [libGalleryIndex, setLibGalleryIndex] = useState(0);
  const [libFilterIdx] = useState(0);
  const [libActionIndex, setLibActionIndex] = useState(0);
  const [startingRollActive, setStartingRollActive] = useState(false);
  const holoScreenRef = useRef(holoScreen);
  holoScreenRef.current = holoScreen;
  const holoDialRef = useRef<((delta: number) => void) | null>(null);
  const holoConfirmRef = useRef<(() => void) | null>(null);
  const holoBackRef = useRef<(() => void) | null>(null);
  const holoFlipRef = useRef<(() => void) | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('setup');
  const [gameVersion, setGameVersion] = useState(0);
  const [selectedGameId, setSelectedGameId] = useState(() =>
    initialParams.game ? getGameById(initialParams.game).id : BUILT_IN_GAMES[0].id,
  );
  const [selectedVariant, setSelectedVariant] = useState(() =>
    getDefaultVariant(initialParams.game ? getGameById(initialParams.game).id : BUILT_IN_GAMES[0].id),
  );
  const [player, setPlayer] = useState<PlayerId>(initialParams.seat ?? 'p1');
  const [syncMode, setSyncMode] = useState<SyncMode>(initialParams.mode ?? 'local');
  const [roomCode, setRoomCode] = useState(() => initialParams.room ?? randomRoomCode());
  const [wsUrl, setWsUrl] = useState<string>(() => {
    if (initialParams.ws) return initialParams.ws;
    try {
      const saved = window.localStorage.getItem('tcgfield.wsUrl.v1');
      if (saved && saved.trim()) return saved.trim();
    } catch {
      // ignore storage errors
    }
    const envUrl = (import.meta.env.VITE_RELAY_WS_URL as string | undefined)?.trim();
    return envUrl || 'wss://tcgfield-relay.azteriisk.workers.dev/ws';
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('tcgfield.wsUrl.v1', wsUrl.trim());
    } catch {
      // ignore storage errors
    }
  }, [wsUrl]);
  const [mirrorMode, setMirrorMode] = useState<MirrorMode>(() => {
    try {
      const saved = window.localStorage.getItem('tcgfield.mirrorMode.v1');
      if (saved === 'none' || saved === 'flip-y' || saved === 'flip-x') return saved;
    } catch {
      // ignore storage errors
    }
    return 'none';
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('tcgfield.mirrorMode.v1', mirrorMode);
    } catch {
      // ignore storage errors
    }
  }, [mirrorMode]);
  const lastGlassMirrorRef = useRef<'flip-y' | 'flip-x'>('flip-y');
  useEffect(() => {
    if (mirrorMode === 'flip-y' || mirrorMode === 'flip-x') {
      lastGlassMirrorRef.current = mirrorMode;
    }
  }, [mirrorMode]);
  const toggleReadableMirror = useCallback(() => {
    playKeyClick();
    setMirrorMode((m) => (m === 'none' ? lastGlassMirrorRef.current : 'none'));
  }, []);
  const [inputMethod, setInputMethod] = useState<CardInputMethod>(() => {
    try {
      const saved = window.localStorage.getItem('tcgfield.inputMethod.v1');
      if (saved === 'nfc' || saved === 'voice' || saved === 'glass-scan' || saved === 'touch') {
        return saved;
      }
      const savedMirror = window.localStorage.getItem('tcgfield.mirrorMode.v1');
      if (!savedMirror || savedMirror === 'none') return 'touch';
    } catch {
      // ignore storage errors
    }
    return 'touch';
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('tcgfield.inputMethod.v1', inputMethod);
    } catch {
      // ignore
    }
  }, [inputMethod]);

  const [duel, setDuel] = useState<DuelState>(() => createInitialState(BUILT_IN_GAMES[0].id));
  const [vfxEvent, setVfxEvent] = useState<VfxEvent | null>(null);
  const [showScanFlash, setShowScanFlash] = useState(false);
  const [arenaShake, setArenaShake] = useState(false);
  const [lifePop, setLifePop] = useState<Record<PlayerId, number>>({ p1: 0, p2: 0 });
  const [deltaFlash, setDeltaFlash] = useState<Record<PlayerId, DeltaFlash | null>>({
    p1: null,
    p2: null,
  });

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [statusDetail, setStatusDetail] = useState('Not connected yet');
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());

  const [pairingOpen, setPairingOpen] = useState(() => Boolean(initialParams.offer));
  const [actionsOpen, setActionsOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanAutoTrigger, setScanAutoTrigger] = useState(false);
  const [scanInitialAnalysis, setScanInitialAnalysis] = useState<ScanFrameAnalysis | null>(null);
  const [scanGuideOn, setScanGuideOn] = useState(false);
  const [nfcAssignOpen, setNfcAssignOpen] = useState(false);
  const [pendingNfcAssign, setPendingNfcAssign] = useState<PendingNfcAssign | null>(null);
  const [nfcDialogListening, setNfcDialogListening] = useState(false);
  const [lastTappedUid, setLastTappedUid] = useState<{ uid: string; ts: number } | null>(null);
  const nfcDialogListeningRef = useRef(false);
  nfcDialogListeningRef.current = nfcDialogListening;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const viewRef = useRef(view);
  viewRef.current = view;
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [dialogLibraryTab, setDialogLibraryTab] = useState<'collection' | 'catalog' | 'decks'>('catalog');
  const [gallerySource, setGallerySource] = useState<'catalog' | 'collection' | 'decks'>('catalog');
  const [galleryFilters, setGalleryFilters] = useState<CatalogFilters>(() =>
    createDefaultCatalogFilters(getGameById(initialParams.game ?? BUILT_IN_GAMES[0].id).cardSource.type),
  );
  const [galleryCatalogCards, setGalleryCatalogCards] = useState<CatalogCard[]>([]);
  const [galleryCatalogTotal, setGalleryCatalogTotal] = useState<number | null>(null);
  const [galleryPage, setGalleryPage] = useState(1);
  const [galleryHasMore, setGalleryHasMore] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryNote, setGalleryNote] = useState<string | null>(null);
  const [galleryCardMenuOpen, setGalleryCardMenuOpen] = useState(false);
  const [galleryCardMenuIdx, setGalleryCardMenuIdx] = useState(0);
  const [galleryVoidMenuOpen, setGalleryVoidMenuOpen] = useState(false);
  const [touchHintsOn, setTouchHintsOn] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('tcgfield.touchHints.v1');
      if (saved === '0') return false;
      if (saved === '1') return true;
      return true;
    } catch {
      return true;
    }
  });
  const [touchGuideOpen, setTouchGuideOpen] = useState(false);
  const [pwaInstalled, setPwaInstalled] = useState(() => isStandaloneInstalled());
  const [pwaCanPrompt, setPwaCanPrompt] = useState(() => canTriggerNativeInstallPrompt());
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [installPillDismissed, setInstallPillDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('tcgfield.installDismissed.v1') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    return subscribePwaInstall(() => {
      setPwaInstalled(isStandaloneInstalled());
      setPwaCanPrompt(canTriggerNativeInstallPrompt());
    });
  }, []);
  const dismissInstallPill = useCallback(() => {
    playKeyClick();
    setInstallPillDismissed(true);
    try {
      window.localStorage.setItem('tcgfield.installDismissed.v1', '1');
    } catch {
      // ignore storage errors
    }
  }, []);
  const setTouchHintsEnabled = useCallback((next: boolean) => {
    setTouchHintsOn(next);
    try {
      window.localStorage.setItem('tcgfield.touchHints.v1', next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);
  const toggleTouchHints = useCallback(() => {
    playKeyClick();
    setTouchHintsOn((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('tcgfield.touchHints.v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const [galleryDeckId, setGalleryDeckId] = useState<string>('');
  const [deckNameDraft, setDeckNameDraft] = useState<string>('');
  const [deckDescDraft, setDeckDescDraft] = useState<string>('');
  const [creatingDeckOpen, setCreatingDeckOpen] = useState<boolean>(false);
  const [newDeckNameDraft, setNewDeckNameDraft] = useState<string>('');
  const [newDeckDescDraft, setNewDeckDescDraft] = useState<string>('');
  const [collectionNfcOnly, setCollectionNfcOnly] = useState<boolean>(false);
  const [guidedSetupOpen, setGuidedSetupOpen] = useState<boolean>(false);
  const [guidedDeckName, setGuidedDeckName] = useState<string>('');
  const [guidedDeckDesc, setGuidedDeckDesc] = useState<string>('');
  const [guidedFormatId, setGuidedFormatId] = useState<string>('');
  const [guidedThemes, setGuidedThemes] = useState<string[]>([]);
  const [guidedMtgSubtype, setGuidedMtgSubtype] = useState<string>('');
  const [guidedMtgColorMatch, setGuidedMtgColorMatch] = useState<'blended' | 'exact'>('blended');
  const [guidedSession, setGuidedSession] = useState<{
    deckId: string;
    gameId: string;
    formatId: string;
    themes: string[];
    mtgSubtype?: string;
    mtgColorMatch?: 'blended' | 'exact';
    stepIdx: number;
  } | null>(null);
  const galleryReturnScreenRef = useRef<HoloScreen>('start-menu');
  const galleryMotionRef = useRef<HoloGalleryMotion>({
    pos: 0,
    vel: 0,
    dragging: false,
    targetIndex: 0,
    lastReportedIndex: 0,
  });
  const galleryHoldTimerRef = useRef<number | null>(null);
  const galleryGestureRef = useRef<{
    x: number;
    y: number;
    startPos: number;
    samples: Array<{ x: number; t: number }>;
    moved: boolean;
    holdFired: boolean;
    wasCoasting: boolean;
    hitZone: 'center-card' | 'left-card' | 'right-card' | 'void';
  } | null>(null);
  const galleryMenuOpenRef = useRef(false);
  galleryMenuOpenRef.current = galleryCardMenuOpen || galleryVoidMenuOpen;
  const galleryCardMenuOpenRef = useRef(false);
  galleryCardMenuOpenRef.current = galleryCardMenuOpen;
  const galleryCardMenuIdxRef = useRef(0);
  galleryCardMenuIdxRef.current = galleryCardMenuIdx;
  const galleryCardActionsRef = useRef<Array<{ id: string; label: string; run: () => void }>>([]);
  const galleryQuickDeckRef = useRef<(() => void) | null>(null);
  const galleryCycleSourceRef = useRef<(() => void) | null>(null);
  const galleryCycleGameRef = useRef<(() => void) | null>(null);
  const galleryActiveCardRef = useRef<ActiveCard | null>(null);
  const galleryDialLastMsRef = useRef(0);
  const handleOpenVirtualHandRef = useRef<(() => void) | null>(null);
  const dismissGalleryHint = useCallback(() => {
    // Hints stay visible until the player explicitly toggles Touch Hints off
  }, []);
  const closeGalleryMenus = useCallback(() => {
    setGalleryCardMenuOpen(false);
    setGalleryVoidMenuOpen(false);
  }, []);
  const resetGalleryScroll = useCallback((idx = 0) => {
    galleryMotionRef.current = {
      pos: idx,
      vel: 0,
      dragging: false,
      targetIndex: idx,
      lastReportedIndex: idx,
    };
    setLibGalleryIndex(idx);
  }, []);
  const openAdvancedLibrary = useCallback((tab: 'collection' | 'catalog' | 'decks') => {
    playKeyClick();
    setGalleryCardMenuOpen(false);
    setGalleryVoidMenuOpen(false);
    setDialogLibraryTab(tab);
    setLibraryOpen(true);
  }, []);
  const openInGameLibrary = useCallback((tab: 'collection' | 'catalog' | 'decks') => {
    playKeyClick();
    if (holoScreenRef.current !== 'holo-library') {
      galleryReturnScreenRef.current =
        holoScreenRef.current === 'holo-library-action' ? 'start-menu' : holoScreenRef.current;
    }
    setGallerySource(tab);
    resetGalleryScroll(0);
    setCardFlipped(false);
    setInspectScroll(0);
    setGalleryCardMenuOpen(false);
    setGalleryVoidMenuOpen(false);
    setHoloScreen('holo-library');
  }, [resetGalleryScroll]);
  const [exitOpen, setExitOpen] = useState(false);
  const [gameBuilderOpen, setGameBuilderOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameConfig | null>(null);
  const [calOverlayOn, setCalOverlayOn] = useState(false);
  const [libraryCards, setLibraryCards] = useState<LibraryCard[]>([]);
  const [libraryCount, setLibraryCount] = useState(0);
  const [libraryRefreshKey, setLibraryRefreshKey] = useState(0);
  const [libraryInitialSubTab, setLibraryInitialSubTab] = useState<'collection' | 'catalog' | 'decks'>('collection');
  const [libraryInitialCatalogGameId, setLibraryInitialCatalogGameId] = useState<string | null>(null);
  const [playingCardTheme, setPlayingCardTheme] = useState<PlayingCardTheme>(() => loadPlayingCardTheme());
  const updatePlayingCardTheme = useCallback((next: PlayingCardTheme) => {
    setPlayingCardTheme(next);
    savePlayingCardTheme(next);
  }, []);
  const [virtualDecks, setVirtualDecks] = useState<VirtualDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [virtualPile, setVirtualPile] = useState<ActiveCard[]>([]);
  const [virtualHand, setVirtualHand] = useState<ActiveCard[]>([]);
  const [virtualCommander, setVirtualCommander] = useState<ActiveCard | null>(null);
  const [virtualHandOpen, setVirtualHandOpen] = useState(false);
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [handCardFlipped, setHandCardFlipped] = useState(false);
  const [handCardMenuOpen, setHandCardMenuOpen] = useState(false);
  const [handDeckMenuOpen, setHandDeckMenuOpen] = useState(false);
  const [pendingTribute, setPendingTribute] = useState<{
    handIdx: number;
    card: ActiveCard;
    required: number;
    faceDown: boolean;
    selectedIds: string[];
  } | null>(null);
  const [pendingGyTarget, setPendingGyTarget] = useState<{
    handIdx?: number;
    card: ActiveCard;
    title: string;
    candidates: GyCandidate[];
  } | null>(null);
  const [pendingTarget, setPendingTarget] = useState<{
    kind: 'summon' | 'activate';
    handIdx?: number;
    instanceId?: string;
    card: ActiveCard;
    faceDown?: boolean;
    isCommanderCast?: boolean;
    request: TargetRequest;
  } | null>(null);
  const [extraDeckOpen, setExtraDeckOpen] = useState(false);
  const [retreatPickerOpen, setRetreatPickerOpen] = useState(false);
  const [multiBlockDraft, setMultiBlockDraft] = useState<Record<string, string | null>>({});
  const [toolsSubWheel, setToolsSubWheel] = useState<'main' | 'more'>('main');

  useEffect(() => {
    setMultiBlockDraft({});
  }, [duel.pendingReaction?.id]);

  useEffect(() => {
    if (!pendingTarget && !extraDeckOpen && !retreatPickerOpen && !pendingTribute && !pendingGyTarget) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingTarget) setPendingTarget(null);
      else if (retreatPickerOpen) setRetreatPickerOpen(false);
      else if (extraDeckOpen) setExtraDeckOpen(false);
      else if (pendingTribute) setPendingTribute(null);
      else if (pendingGyTarget) setPendingGyTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [extraDeckOpen, pendingGyTarget, pendingTarget, pendingTribute, retreatPickerOpen]);
  const [confirmPassWithoutPlay, setConfirmPassWithoutPlay] = useState(false);
  const confirmPassTimerRef = useRef<number | null>(null);
  const [endTurnDiscardPending, setEndTurnDiscardPending] = useState(false);
  const lastAutoDrawTurnRef = useRef<number>(1);
  const virtualPileRef = useRef<ActiveCard[]>([]);
  virtualPileRef.current = virtualPile;
  const handCardGestureRef = useRef<{
    idx: number;
    x: number;
    y: number;
    holdFired: boolean;
    moved: boolean;
    timer: number | null;
  } | null>(null);
  const [handDragUi, setHandDragUi] = useState<{
    idx: number;
    dx: number;
    dy: number;
    zone: 'none' | 'play' | 'set' | 'evolve';
  } | null>(null);
  const duelDragRef = useRef<{
    x: number;
    y: number;
    onHeroCard: boolean;
    active: boolean;
  } | null>(null);
  const [heroDragUi, setHeroDragUi] = useState<{
    dx: number;
    dy: number;
    mode: 'none' | 'attack' | 'blocked' | 'utility';
    label: string;
    attackChoiceIdx: number;
  } | null>(null);
  const warClashTimerRef = useRef<number | null>(null);
  const [deckSearchOpen, setDeckSearchOpen] = useState(false);
  const [deckSearchQuery, setDeckSearchQuery] = useState('');
  const [cardSheetOpen, setCardSheetOpen] = useState(false);
  const [lifePadOpen, setLifePadOpen] = useState(false);
  const [toolsPopoverOpen, setToolsPopoverOpen] = useState(false);

  useEffect(() => {
    if (!toolsPopoverOpen) setToolsSubWheel('main');
  }, [toolsPopoverOpen]);
  const [lifePadTarget, setLifePadTarget] = useState<PlayerId>(player);
  const [customLifeAmount, setCustomLifeAmount] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const handheldPopoverOpenRef = useRef(false);
  handheldPopoverOpenRef.current = cardSheetOpen || lifePadOpen || toolsPopoverOpen || touchGuideOpen;
  const dismissTouchHint = useCallback(() => {
    // Hints stay visible until the player explicitly toggles Touch Hints off
  }, []);
  const closeHandheldPopovers = useCallback(() => {
    setCardSheetOpen(false);
    setLifePadOpen(false);
    setToolsPopoverOpen(false);
    setTouchGuideOpen(false);
  }, []);
  const virtualHandOpenRef = useRef(false);
  virtualHandOpenRef.current = virtualHandOpen;
  const virtualHandRef = useRef<ActiveCard[]>([]);
  virtualHandRef.current = virtualHand;
  const selectedHandIdxRef = useRef<number | null>(null);
  selectedHandIdxRef.current = selectedHandIdx;
  const handCardFlippedRef = useRef(false);
  handCardFlippedRef.current = handCardFlipped;
  const playFromVirtualHandRef = useRef<((idx: number, mode: 'summon' | 'set' | 'peek' | 'discard') => void) | null>(null);
  const drawFromVirtualDeckRef = useRef<((count?: number) => void) | null>(null);

  useEffect(() => {
    if (!virtualHandOpen) {
      setHandCardFlipped(false);
      return;
    }
    if (virtualHand.length === 0) {
      setSelectedHandIdx(null);
      setHandCardFlipped(false);
      return;
    }
    setSelectedHandIdx((cur) =>
      cur === null || cur < 0 || cur >= virtualHand.length
        ? Math.floor((virtualHand.length - 1) / 2)
        : cur,
    );
  }, [virtualHand.length, virtualHandOpen]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [undoStack, setUndoStack] = useState<DuelState[]>([]);
  const [inspectSide, setInspectSide] = useState<'self' | 'enemy'>('self');
  const [localInspectId, setLocalInspectId] = useState<string | null>(null);
  const [viewScope, setViewScope] = useState<'field' | 'my-gy' | 'opp-gy' | 'stat-edit'>('field');
  const [gyIndex, setGyIndex] = useState(0);
  const [clashTargetId, setClashTargetId] = useState<string | null>(null);
  const [privatePeek, setPrivatePeek] = useState<{ card: ActiveCard; expiresAt: number } | null>(null);
  const [peekNextNfc, setPeekNextNfc] = useState(false);
  const [activeRoll, setActiveRoll] = useState<UtilityRollEvent | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const rollIdRef = useRef(1);
  const peekNextNfcRef = useRef(false);
  peekNextNfcRef.current = peekNextNfc;
  const viewScopeRef = useRef(viewScope);
  viewScopeRef.current = viewScope;
  const gyIndexRef = useRef(gyIndex);
  gyIndexRef.current = gyIndex;
  const clashTargetIdRef = useRef(clashTargetId);
  clashTargetIdRef.current = clashTargetId;
  const [setFaceDownMode, setSetFaceDownMode] = useState(false);
  const [reactionChoiceIdx, setReactionChoiceIdx] = useState(0);
  const [holoCallout, setHoloCallout] = useState<{ text: string; color: string; id: number } | null>(null);
  const calloutTimerRef = useRef<number | null>(null);
  const calloutIdRef = useRef(1);

  const flashHoloCallout = useCallback((text: string, color: string, durationMs = 1150) => {
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    setHoloCallout({ text, color, id: calloutIdRef.current++ });
    calloutTimerRef.current = window.setTimeout(() => {
      setHoloCallout(null);
      calloutTimerRef.current = null;
    }, durationMs);
  }, []);

  const handleInstallAppClick = useCallback(async () => {
    playKeyClick();
    if (isStandaloneInstalled()) {
      setPwaInstalled(true);
      flashHoloCallout('ALREADY INSTALLED', '#2FC27B', 1100);
      return;
    }
    const outcome = await promptNativeInstall();
    if (outcome === 'accepted') {
      setPwaInstalled(true);
      setInstallGuideOpen(false);
      flashHoloCallout('INSTALLING TCGFIELD…', '#2FC27B', 1600);
    } else if (outcome === 'manual') {
      setInstallGuideOpen(true);
    }
  }, [flashHoloCallout]);
  const [listeningNfcCardId, setListeningNfcCardId] = useState<string | null>(null);
  const [lastNfcNotice, setLastNfcNotice] = useState('');
  const [peerScanResult, setPeerScanResult] = useState<PeerScanNotice | null>(null);

  const [parallaxMode, setParallaxMode] = useState<'off' | 'tilt' | 'camera'>('off');
  const [parallaxSensorLabel, setParallaxSensorLabel] = useState('');
  const parallaxOn = parallaxMode !== 'off';
  const [headOffset, setHeadOffset] = useState<{ x: number; y: number } | null>(null);
  const [hudParallaxMode, setHudParallaxMode] = useState<HudParallaxMode>('track');
  const [cardFlipped, setCardFlipped] = useState(false);
  const [inspectScroll, setInspectScroll] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [controlsPinned, setControlsPinned] = useState(false);
  const [corsCardImageUrl, setCorsCardImageUrl] = useState<string | null>(null);

  const cardFlippedRef = useRef(false);
  cardFlippedRef.current = cardFlipped;

  const transportRef = useRef<RoomTransport | null>(null);
  const voiceRef = useRef<VoiceEngine | null>(null);
  const parallaxRef = useRef<ParallaxTracker | null>(null);
  const wakeRef = useRef<ScreenWakeManager>(new ScreenWakeManager());
  const listeningNfcRef = useRef<string | null>(null);
  listeningNfcRef.current = listeningNfcCardId;
  const hideTimerRef = useRef<number | null>(null);
  const lastWinnerPromptedRef = useRef<string | null>(null);
  const vfxIdRef = useRef(1);
  const deltaIdRef = useRef(1);

  const anyDialogOpen =
    pairingOpen || actionsOpen || scanOpen || libraryOpen || exitOpen || gameBuilderOpen || nfcAssignOpen;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    if (view === 'arena' && !controlsPinned && !anyDialogOpen) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
        hideTimerRef.current = null;
      }, 4000);
    }
  }, [anyDialogOpen, clearHideTimer, controlsPinned, view]);

  useEffect(() => {
    if (view !== 'arena') return;
    const resetScroll = () => {
      window.scrollTo(0, 0);
    };
    resetScroll();
    window.addEventListener('orientationchange', resetScroll);
    window.visualViewport?.addEventListener('resize', resetScroll);
    return () => {
      window.removeEventListener('orientationchange', resetScroll);
      window.visualViewport?.removeEventListener('resize', resetScroll);
    };
  }, [view]);

  useEffect(() => {
    if (view !== 'arena') {
      clearHideTimer();
      setControlsVisible(false);
      return;
    }
    if (controlsPinned || anyDialogOpen) {
      clearHideTimer();
      return;
    }
    return clearHideTimer;
  }, [anyDialogOpen, clearHideTimer, controlsPinned, view]);

  const refreshLibraryCount = useCallback(async () => {
    const all = await listLibraryCards();
    setLibraryCards(all);
    setLibraryCount(all.length);
    setLibraryRefreshKey((k) => k + 1);
  }, []);

  const refreshVirtualDecks = useCallback(async () => {
    const all = await listVirtualDecks();
    setVirtualDecks(all);
  }, []);

  const ownedLookup = useMemo(() => buildOwnedLookup(libraryCards), [libraryCards]);

  const activeDeck = useMemo(
    () =>
      virtualDecks.find((d) => d.id === activeDeckId) ??
      (activeDeckId ? getStarterDeckById(activeDeckId) : null),
    [activeDeckId, virtualDecks],
  );

  const decksForSelectedGame = useMemo(
    () => virtualDecks.filter((d) => d.gameId === selectedGameId),
    [selectedGameId, virtualDecks],
  );

  const starterDecksForSelectedGame = useMemo(
    () => getStarterDecksForGame(selectedGameId),
    [selectedGameId],
  );

  const refreshMatches = useCallback(async () => {
    const all = await listMatches();
    setMatches(all);
  }, []);

  useEffect(() => {
    void migrateLegacyCustomCards().then(() =>
      Promise.all([refreshLibraryCount(), refreshVirtualDecks(), refreshMatches()]),
    );
  }, [refreshLibraryCount, refreshMatches, refreshVirtualDecks]);

  const allGames = useMemo(() => {
    void gameVersion;
    return getAllGames();
  }, [gameVersion]);

  const game = useMemo(() => {
    void gameVersion;
    return getGameById(selectedGameId);
  }, [selectedGameId, gameVersion]);

  const lifeStep = game.startingLife >= 1000 ? 500 : game.startingLife > 50 ? 10 : 1;

  const sendMsg = useCallback((msg: SyncMessage) => {
    transportRef.current?.send(msg);
  }, []);

  const triggerShake = useCallback(() => {
    setArenaShake(false);
    window.requestAnimationFrame(() => {
      setArenaShake(true);
      window.setTimeout(() => setArenaShake(false), 240);
    });
  }, []);

  const toggleSfx = useCallback(() => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
  }, [sfxOn]);

  const duelRef = useRef(duel);
  duelRef.current = duel;

  const pushUndo = useCallback((snapshot: DuelState) => {
    setUndoStack((prev) => [snapshot, ...prev].slice(0, 12));
  }, []);

  const enemyId: PlayerId = player === 'p1' ? 'p2' : 'p1';
  const myField = duel.field?.[player] ?? [];
  const oppField = duel.field?.[enemyId] ?? [];
  const seatDisplay = useMemo(() => {
    const oppList = duel.field?.[enemyId] ?? [];
    const enemyFocusId =
      duel.selectedSlot?.[enemyId] ??
      (oppList.length > 0 ? oppList[oppList.length - 1].instanceId : null);

    if (!localInspectId && inspectSide === 'enemy' && !enemyFocusId) {
      const base = resolveSeatDisplay(duel, game, player, null);
      return {
        ...base,
        card: null,
        fieldCard: null,
        faceDown: false,
        position: 'attack' as const,
        tapped: false,
        viewingOpponent: true,
        badgeText: undefined,
      };
    }

    return resolveSeatDisplay(
      duel,
      game,
      player,
      localInspectId ?? (inspectSide === 'enemy' ? enemyFocusId : null),
    );
  }, [duel, enemyId, game, inspectSide, localInspectId, player]);
  const myOwnCard = duel.activeCard[player];
  const oppCard = duel.activeCard[enemyId];
  const myCard = seatDisplay.card;
  const viewingEnemyCard = seatDisplay.viewingOpponent;
  const focusedOwnCard = seatDisplay.viewingOpponent
    ? myOwnCard
    : (seatDisplay.fieldCard?.card ?? myOwnCard);
  const cardMechanics = useMemo(
    () => (focusedOwnCard ? extractCardMechanics(game.id, focusedOwnCard) : null),
    [focusedOwnCard, game.id],
  );
  const myBlackjackScore = useMemo(
    () =>
      game.id === 'playing-cards' && duel.variant === 'blackjack'
        ? evaluateBlackjackHand(myField.filter((f) => f.zone === 'hand').map((f) => f.card))
        : null,
    [duel.variant, game.id, myField],
  );
  const readyMtgAttackers = useMemo(
    () =>
      game.id === 'mtg' && duel.turn === player && !duel.winner
        ? myField.filter(
            (fc) =>
              fc.zone === 'battlefield' &&
              extractCardMechanics('mtg', fc.card).cardClass === 'creature' &&
              getAttackGuardReason(duel, game, player, fc.instanceId) === null,
          )
        : [],
    [duel, game, myField, player],
  );
  const activeAbilityLabel = useMemo(() => {
    const fc = seatDisplay.fieldCard;
    if (!fc || seatDisplay.viewingOpponent || fc.faceDown) return null;
    if (game.id === 'pokemon') return getPokemonAbilityLabel(fc);
    if (game.id === 'yugioh') return getYgoFieldAbilityLabel(fc, duel);
    if (game.id === 'mtg') return getMtgAbilityLabel(fc, duel, player);
    return null;
  }, [duel, game.id, player, seatDisplay.fieldCard, seatDisplay.viewingOpponent]);

  const resolveActionEffect = useCallback(
    (kind: VfxKind, card?: ActiveCard | null): ActionEffectOverride => {
      const gameDefault = game.vfxTheme.defaultEffects?.[kind];
      const signature = getSignatureEffect(card, kind);
      const cardOverride = card?.effects?.[kind];
      return {
        vfx: cardOverride?.vfx ?? signature?.vfx ?? gameDefault?.vfx ?? defaultVfxPresetForKind(kind),
        color:
          cardOverride?.color ??
          signature?.color ??
          gameDefault?.color ??
          (kind === 'attack'
            ? '#FF5422'
            : kind === 'defend'
              ? '#F0B43C'
              : kind === 'activate'
                ? '#34D399'
                : kind === 'counter'
                  ? '#F5F2EA'
                  : kind === 'scan'
                    ? '#34D399'
                    : card?.accentColor ?? game.vfxTheme.primary),
        sfx: cardOverride?.sfx ?? signature?.sfx ?? gameDefault?.sfx,
        customAudioUrl: cardOverride?.customAudioUrl ?? signature?.customAudioUrl ?? gameDefault?.customAudioUrl,
      };
    },
    [game.vfxTheme.defaultEffects, game.vfxTheme.primary],
  );

  const fireVfx = useCallback(
    (kind: VfxKind, from: PlayerId, color?: string, broadcast = true, cardForOverride?: ActiveCard | null) => {
      const fx = resolveActionEffect(kind, cardForOverride ?? duel.activeCard[from]);
      const ev: VfxEvent = {
        id: vfxIdRef.current++,
        kind,
        from,
        color: color ?? fx.color ?? '#FF5422',
        preset: fx.vfx,
        sfx: fx.sfx,
        customAudioUrl: fx.customAudioUrl,
        startAt: Date.now() + 80,
      };
      setVfxEvent(ev);
      playActionSfx(kind, { sfx: fx.sfx, customAudioUrl: fx.customAudioUrl });
      if (kind === 'scan') {
        setShowScanFlash(true);
        window.setTimeout(() => setShowScanFlash(false), 220);
      } else if (kind === 'attack' || kind === 'counter' || kind === 'defend') {
        triggerShake();
      }
      if (broadcast) sendMsg({ type: 'TRIGGER_VFX', event: ev });
    },
    [duel.activeCard, resolveActionEffect, sendMsg, triggerShake],
  );

  const flashLifeChange = useCallback((targetPlayer: PlayerId, delta: number) => {
    playLifeTick(delta >= 0);
    setLifePop((prev) => ({ ...prev, [targetPlayer]: prev[targetPlayer] + 1 }));
    const fid = deltaIdRef.current++;
    setDeltaFlash((prev) => ({ ...prev, [targetPlayer]: { id: fid, delta } }));
    window.setTimeout(() => {
      setDeltaFlash((prev) =>
        prev[targetPlayer]?.id === fid ? { ...prev, [targetPlayer]: null } : prev,
      );
    }, 920);
  }, []);

  const applyRuleResolution = useCallback(
    (
      res: Pick<RuleResolution, 'next' | 'summary'> & Partial<RuleResolution>,
      broadcast = true,
      actorForDeck: PlayerId = player,
    ) => {
      const nextLife = { ...res.next.life };
      for (const ch of res.lifeChanges ?? []) {
        nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
        flashLifeChange(ch.player, ch.delta);
      }
      const winner = res.next.winner ?? detectWinner(game, nextLife);
      let finalState: DuelState = { ...res.next, life: nextLife, winner };

      // Handle Hand / Deck side-effects from Reactions, Combat triggers, or Field Abilities!
      if (actorForDeck === player) {
        let nextHand = [...virtualHandRef.current];
        let nextPile = [...virtualPileRef.current];
        let changedHand = false;

        if (res.discardHandIndices && res.discardHandIndices.length > 0) {
          const rm = new Set(res.discardHandIndices);
          nextHand = nextHand.filter((_, i) => !rm.has(i));
          changedHand = true;
        }
        if (res.drawCards && res.drawCards > 0 && nextPile.length > 0) {
          const take = Math.min(res.drawCards, nextPile.length);
          nextHand = [...nextHand, ...nextPile.slice(0, take)];
          nextPile = nextPile.slice(take);
          changedHand = true;
        }
        if (res.drawUntilHandSize && nextHand.length < res.drawUntilHandSize && nextPile.length > 0) {
          const need = Math.min(res.drawUntilHandSize - nextHand.length, nextPile.length);
          nextHand = [...nextHand, ...nextPile.slice(0, need)];
          nextPile = nextPile.slice(need);
          changedHand = true;
        }
        if (res.searchDeck && nextPile.length > 0) {
          const instr = res.searchDeck;
          const found: ActiveCard[] = [];
          const rem: ActiveCard[] = [];
          for (const c of nextPile) {
            if (found.length < instr.maxCount && instr.filter(c)) found.push(c);
            else rem.push(c);
          }
          nextPile = shuffleCards(rem);
          if (instr.destination === 'hand' && found.length > 0) {
            nextHand = [...nextHand, ...found];
            changedHand = true;
          } else if (instr.destination === 'attach-active' && found.length > 0) {
            const pField = (finalState.field?.[player] ?? []).map((fc) => ({ ...fc }));
            const act = pField.find((fc) => fc.zone === 'active') ?? pField[0];
            if (act) act.attachedEnergy = (act.attachedEnergy ?? 0) + found.length;
            finalState = {
              ...finalState,
              field: {
                p1: player === 'p1' ? pField : (finalState.field?.p1 ?? []),
                p2: player === 'p2' ? pField : (finalState.field?.p2 ?? []),
              },
            };
          }
        }
        if (changedHand || res.searchDeck) {
          setVirtualHand(nextHand);
          setVirtualPile(nextPile);
        }
        if (res.openDeckTutor) {
          setVirtualHandOpen(true);
          setDeckSearchOpen(true);
        }
      }

      if (res.returnToOppHand && res.returnToOppHand.length > 0 && botActive && botSessionRef.current) {
        if (actorForDeck === player) {
          botSessionRef.current = {
            ...botSessionRef.current,
            hand: [...botSessionRef.current.hand, ...res.returnToOppHand],
          };
        } else {
          setVirtualHand((h) => [...h, ...res.returnToOppHand!]);
        }
      }

      setDuel(finalState);
      if (broadcast) {
        sendMsg({ type: 'STATE_SYNC', state: finalState });
      }
    },
    [botActive, flashLifeChange, game, player, sendMsg],
  );

  const applyHumanDeckEffects = useCallback(
    (
      res: SummonResolution,
      opts?: { removeHandIdx?: number },
    ) => {
      let nextHand = [...virtualHandRef.current];
      let nextPile = [...virtualPileRef.current];
      const toRemove = new Set<number>();
      if (opts?.removeHandIdx !== undefined) toRemove.add(opts.removeHandIdx);
      for (const idx of res.discardHandIndices ?? []) toRemove.add(idx);

      let extraGyCards: ActiveCard[] = [];
      if (res.discardHandFirst) {
        extraGyCards = nextHand.filter((_, i) => !toRemove.has(i));
        nextHand = [];
      } else if (toRemove.size > 0) {
        nextHand = nextHand.filter((_, i) => !toRemove.has(i));
      }

      // Remove materials pulled directly from Main Deck (e.g. Branded Fusion)
      if (res.removeDeckIndices && res.removeDeckIndices.length > 0) {
        const rmDeck = new Set(res.removeDeckIndices);
        nextPile = shuffleCards(nextPile.filter((_, i) => !rmDeck.has(i)));
      }

      // Return cards from Discard Pile back into Deck (e.g. Super Rod)
      if (res.returnToDeckCards && res.returnToDeckCards.length > 0) {
        nextPile = shuffleCards([...nextPile, ...res.returnToDeckCards]);
      }

      // Return cards from Discard/GY to Hand (e.g. Superior Energy Retrieval, Eternal Witness, Branded in Red)
      if (res.returnToHandCards && res.returnToHandCards.length > 0) {
        nextHand = [...nextHand, ...res.returnToHandCards];
      }

      if (res.drawCards && res.drawCards > 0 && nextPile.length > 0) {
        const take = Math.min(res.drawCards, nextPile.length);
        nextHand = [...nextHand, ...nextPile.slice(0, take)];
        nextPile = nextPile.slice(take);
      }

      let extraLandOnBoard: ActiveCard[] = [];
      let extraBenchOnBoard: ActiveCard[] = [];
      let extraAttachEnergyCount = 0;
      let extraSearchGy: ActiveCard[] = [];
      if (res.searchDeck && nextPile.length > 0) {
        const instr: DeckSearchInstruction = res.searchDeck;
        const found: ActiveCard[] = [];
        const remaining: ActiveCard[] = [];
        for (const c of nextPile) {
          if (found.length < instr.maxCount && instr.filter(c)) {
            found.push(c);
          } else {
            remaining.push(c);
          }
        }
        nextPile = shuffleCards(remaining);
        if (found.length > 0) {
          if (instr.destination === 'hand') {
            nextHand = [...nextHand, ...found];
          } else if (instr.destination === 'graveyard') {
            extraSearchGy = found;
          } else if (instr.destination === 'bench') {
            extraBenchOnBoard = found;
          } else if (instr.destination === 'attach-active') {
            extraAttachEnergyCount = found.length;
          } else if (instr.destination === 'battlefield-tapped') {
            if (instr.secondToHand && found.length >= 2) {
              extraLandOnBoard = [found[0]];
              nextHand = [...nextHand, ...found.slice(1)];
            } else {
              extraLandOnBoard = found;
            }
          }
        }
      }

      // Apply opponent hand bounces / Thoughtseize discards against Bot
      if (botActive && botSessionRef.current) {
        let nextBotHand = [...botSessionRef.current.hand];
        if (res.discardOppHandIndices && res.discardOppHandIndices.length > 0) {
          const rm = new Set(res.discardOppHandIndices);
          nextBotHand = nextBotHand.filter((_, i) => !rm.has(i));
        }
        if (res.returnToOppHand && res.returnToOppHand.length > 0) {
          nextBotHand = [...nextBotHand, ...res.returnToOppHand];
        }
        botSessionRef.current = { ...botSessionRef.current, hand: nextBotHand };
      }

      setVirtualHand(nextHand);
      setVirtualPile(nextPile);

      let finalState = res.next;
      if (extraGyCards.length > 0 || extraSearchGy.length > 0) {
        const curGy = finalState.graveyard ?? { p1: [], p2: [] };
        finalState = {
          ...finalState,
          graveyard: {
            ...curGy,
            [player]: [...extraSearchGy, ...extraGyCards, ...curGy[player]],
          },
        };
      }
      if (extraLandOnBoard.length > 0) {
        for (const landCard of extraLandOnBoard) {
          const placed = resolveSummonRule(finalState, game, player, landCard, {
            isSpecialSummon: true,
          });
          const fList = [...(placed.next.field?.[player] ?? [])];
          if (fList.length > 0) {
            fList[fList.length - 1] = { ...fList[fList.length - 1], tapped: true };
          }
          finalState = {
            ...placed.next,
            field: {
              p1: player === 'p1' ? fList : (placed.next.field?.p1 ?? []),
              p2: player === 'p2' ? fList : (placed.next.field?.p2 ?? []),
            },
          };
        }
      }
      if (extraBenchOnBoard.length > 0) {
        for (const pkCard of extraBenchOnBoard) {
          const placed = resolveSummonRule(finalState, game, player, pkCard, {
            isSpecialSummon: true,
            zone: 'bench',
          });
          finalState = placed.next;
        }
      }
      if (extraAttachEnergyCount > 0) {
        const pField = (finalState.field?.[player] ?? []).map((fc) => ({ ...fc }));
        const target =
          pField.find((fc) => fc.instanceId === finalState.selectedSlot?.[player]) ??
          pField.find((fc) => fc.zone === 'active') ??
          pField[0];
        if (target) {
          target.attachedEnergy = (target.attachedEnergy ?? 0) + extraAttachEnergyCount;
        }
        finalState = {
          ...finalState,
          field: {
            p1: player === 'p1' ? pField : (finalState.field?.p1 ?? []),
            p2: player === 'p2' ? pField : (finalState.field?.p2 ?? []),
          },
        };
      }
      return finalState;
    },
    [botActive, game, player],
  );

  const handleSummon = useCallback(
    (
      targetPlayer: PlayerId,
      rawCard: ActiveCard,
      broadcast = true,
      extraOpts?: SummonOptions & { removeHandIdx?: number },
    ): SummonResolution => {
      const ownedHit = !rawCard.nfcUid
        ? findOwnedLibraryCard(ownedLookup, game.id, rawCard.id, rawCard.name)
        : null;
      const card: ActiveCard = ownedHit ? { ...rawCard, nfcUid: ownedHit.nfcUids[0] } : rawCard;
      const res = resolveSummonRule(duelRef.current, game, targetPlayer, card, {
        faceDown: extraOpts?.faceDown ?? (targetPlayer === player ? setFaceDownMode : false),
        zone: extraOpts?.zone,
        tributeIds: extraOpts?.tributeIds,
        isSpecialSummon: extraOpts?.isSpecialSummon,
        isCommanderCast: extraOpts?.isCommanderCast,
        commanderInZone: extraOpts?.commanderInZone ?? (targetPlayer === player ? virtualCommander : undefined),
        hand: extraOpts?.hand ?? (targetPlayer === player ? virtualHandRef.current : undefined),
        deckPile: extraOpts?.deckPile ?? (targetPlayer === player ? virtualPileRef.current : undefined),
        opponentHand:
          extraOpts?.opponentHand ??
          (botActive && targetPlayer === player ? botSessionRef.current?.hand : undefined),
        sourceHandIndex: extraOpts?.sourceHandIndex ?? extraOpts?.removeHandIdx,
        gyTarget: extraOpts?.gyTarget,
        targetInstanceId: extraOpts?.targetInstanceId,
        targetPlayer: extraOpts?.targetPlayer,
        modeId: extraOpts?.modeId,
        bypassReaction: extraOpts?.bypassReaction,
        bypassMana: extraOpts?.bypassMana,
      });

      if (res.blocked) {
        if (targetPlayer === player) {
          if (res.needsTributes && extraOpts?.removeHandIdx !== undefined) {
            playKeyClick();
            setPendingTribute({
              handIdx: extraOpts.removeHandIdx,
              card,
              required: res.needsTributes,
              faceDown: Boolean(extraOpts.faceDown ?? setFaceDownMode),
              selectedIds: [],
            });
            return res;
          }
          if (res.needsGyTarget) {
            playKeyClick();
            setPendingGyTarget({
              handIdx: extraOpts?.removeHandIdx,
              card,
              title: res.needsGyTarget.title,
              candidates: res.needsGyTarget.candidates,
            });
            return res;
          }
          if (res.needsTarget) {
            playKeyClick();
            setPendingTarget({
              kind: 'summon',
              handIdx: extraOpts?.removeHandIdx,
              card,
              faceDown: Boolean(extraOpts?.faceDown ?? setFaceDownMode),
              isCommanderCast: extraOpts?.isCommanderCast,
              request: res.needsTarget,
            });
            return res;
          }
          playKeyClick();
          flashHoloCallout(
            (res.blockReason ?? res.summary).slice(0, 44).toUpperCase(),
            '#E5A93B',
            2000,
          );
        }
        return res;
      }

      pushUndo(duelRef.current);
      if (confirmPassTimerRef.current !== null) {
        window.clearTimeout(confirmPassTimerRef.current);
        confirmPassTimerRef.current = null;
      }
      setConfirmPassWithoutPlay(false);

      let finalState = res.next;
      if (targetPlayer === player) {
        finalState = applyHumanDeckEffects(res, { removeHandIdx: extraOpts?.removeHandIdx });
      }
      for (const ch of res.lifeChanges ?? []) {
        flashLifeChange(ch.player, ch.delta);
      }
      setDuel(finalState);

      if (targetPlayer === player) {
        setInspectSide('self');
        setLocalInspectId(null);
        setCardFlipped(false);
        setInspectScroll(0);
        const mech = extractCardMechanics(game.id, card);
        const effFaceDown = Boolean(extraOpts?.faceDown ?? setFaceDownMode);
        if (res.callout) {
          flashHoloCallout(res.callout, res.calloutColor ?? '#2FC27B', 1550);
        } else if (effFaceDown) {
          flashHoloCallout('SET FACE-DOWN', '#E5A93B', 1250);
        } else if (game.id === 'yugioh' && mech.cardClass === 'spell') {
          flashHoloCallout(`SPELL: ${card.name.slice(0, 18).toUpperCase()}`, '#2FC27B', 1400);
        } else if (game.id === 'yugioh' && mech.cardClass === 'trap') {
          flashHoloCallout('TRAP SET FACE-DOWN', '#E5A93B', 1300);
        } else if (game.id === 'mtg' && mech.cardClass === 'instant') {
          flashHoloCallout(`CAST ${card.name.slice(0, 14).toUpperCase()} → GY`, '#38BDF8', 1350);
        } else {
          flashHoloCallout('SUMMONING', '#22FF99', 1150);
        }
      } else {
        flashHoloCallout(card.name.toUpperCase().slice(0, 18), card.accentColor ?? '#38BDF8', 1100);
      }

      const vfxKind: VfxKind =
        (game.id === 'yugioh' && (extractCardMechanics('yugioh', card).cardClass === 'spell' || extractCardMechanics('yugioh', card).cardClass === 'trap')) ||
        (game.id === 'mtg' && extractCardMechanics('mtg', card).cardClass === 'instant') ||
        (game.id === 'pokemon' && (isPkmnEnergyCard(card) || isPkmnTrainerCard(card)))
          ? 'activate'
          : 'summon';
      fireVfx(vfxKind, targetPlayer, card.accentColor ?? '#FF5422', false, card);
      if (broadcast) {
        void upsertScannedCard(game, card, {
          visualHash: card.visualHash,
          scanThumbUrl: card.scanThumbUrl,
        }).then(() => refreshLibraryCount());
        sendMsg({ type: 'SUMMON_CARD', player: targetPlayer, card, startAt: Date.now() + 80 });
        sendMsg({ type: 'STATE_SYNC', state: finalState });
      }
      return res;
    },
    [
      applyHumanDeckEffects,
      botActive,
      fireVfx,
      flashHoloCallout,
      flashLifeChange,
      game,
      ownedLookup,
      player,
      pushUndo,
      refreshLibraryCount,
      sendMsg,
      setFaceDownMode,
      virtualCommander,
    ],
  );

  const dealBlackjackOpeningHands = useCallback(
    async (baseState: DuelState, gameCfg: GameConfig) => {
      let cur = baseState;
      for (let i = 0; i < 2; i++) {
        const d1 = drawFromDeckShoe(cur);
        const c1 = await lookupCard(gameCfg, d1.cardCode);
        cur = resolveBlackjackHit({ ...cur, deckShoe: d1.nextShoe }, player, c1, { isOpeningDeal: true }).next;

        const d2 = drawFromDeckShoe(cur);
        const c2 = await lookupCard(gameCfg, d2.cardCode);
        // Dealer's 1st card is the face-up Upcard; 2nd card is the hidden Hole Card!
        cur = resolveBlackjackHit({ ...cur, deckShoe: d2.nextShoe }, enemyId, c2, {
          faceDown: i === 1,
          isOpeningDeal: true,
        }).next;
      }
      const pScore = evaluateBlackjackHand((cur.field?.[player] ?? []).map((fc) => fc.card));
      const dScore = evaluateBlackjackHand((cur.field?.[enemyId] ?? []).map((fc) => fc.card));
      // If Player got Natural Blackjack (21) and Dealer doesn't, immediately hand turn to Dealer so round never stalls!
      let openingTurn: PlayerId = player;
      if (pScore.isBlackjack && !dScore.isBlackjack && !cur.winner) {
        openingTurn = enemyId;
      }
      cur = {
        ...cur,
        turn: openingTurn,
        lastEvent: pScore.isBlackjack
          ? 'NATURAL BLACKJACK (21)! DEALER TURN'
          : 'OPENING HANDS DEALT — PUSH ↑ HIT · PULL ↓ STAND',
      };
      setDuel(cur);
      sendMsg({ type: 'STATE_SYNC', state: cur });
      flashHoloCallout(
        pScore.isBlackjack ? 'BLACKJACK · 21!' : `HAND: ${pScore.soft ? 'SOFT ' : ''}${pScore.total}`,
        pScore.isBlackjack ? '#2FC27B' : '#38BDF8',
        1500,
      );
    },
    [enemyId, flashHoloCallout, player, sendMsg],
  );

  const handleBlackjackDoubleDown = useCallback(async () => {
    const cur = duelRef.current;
    if (cur.gameId !== 'playing-cards' || cur.variant !== 'blackjack' || cur.winner || cur.blackjackStanding?.[player]) {
      return;
    }
    const { cardCode, nextShoe } = drawFromDeckShoe(cur);
    const card = await lookupCard(game, cardCode);
    pushUndo(cur);
    const res = resolveBlackjackDoubleDown({ ...cur, deckShoe: nextShoe }, player, card);
    setDuel(res.next);
    sendMsg({ type: 'STATE_SYNC', state: res.next });
    fireVfx('summon', player, '#E5A93B', false, card);
    flashHoloCallout(
      res.score.isBust ? `DOUBLE DOWN BUST (${res.score.total})!` : `DOUBLE DOWN · STAND (${res.score.total})`,
      res.score.isBust ? '#FF5422' : '#E5A93B',
      1500,
    );
  }, [fireVfx, flashHoloCallout, game, player, pushUndo, sendMsg]);

  const handleDrawRandomCard = useCallback(
    async (targetPlayer: PlayerId = player) => {
      const { cardCode, nextShoe } = drawFromDeckShoe(duelRef.current);
      const withShoe = { ...duelRef.current, deckShoe: nextShoe };
      const card = await lookupCard(game, cardCode);
      if (game.id === 'playing-cards' && duelRef.current.variant === 'blackjack') {
        pushUndo(duelRef.current);
        const res = resolveBlackjackHit(withShoe, targetPlayer, card);
        setDuel(res.next);
        sendMsg({ type: 'STATE_SYNC', state: res.next });
        fireVfx('summon', targetPlayer, card.accentColor ?? '#10b981', false, card);
        if (res.score.isBust) {
          flashHoloCallout(`BUST (${res.score.total})!`, '#FF5422', 1600);
        } else if (res.score.total === 21) {
          flashHoloCallout('21! PULL ↓ TO STAND', '#2FC27B', 1400);
        } else {
          flashHoloCallout(`HIT · ${res.score.soft ? 'SOFT ' : ''}${res.score.total}`, '#38BDF8', 1100);
        }
        return;
      }
      // War: flip card onto field and auto-resolve clash (with instant Bot flip when VS BOT is on!)
      pushUndo(duelRef.current);
      const placed = resolveSummonRule(withShoe, game, targetPlayer, card);
      setDuel(placed.next);
      setInspectSide('self');
      setLocalInspectId(null);
      fireVfx('summon', targetPlayer, card.accentColor ?? '#38BDF8', false, card);
      flashHoloCallout(`FLIPPED ${card.name.toUpperCase()}`, '#38BDF8', 950);
      sendMsg({ type: 'STATE_SYNC', state: placed.next });

      if (game.id === 'playing-cards' && duelRef.current.variant !== 'blackjack') {
        if (warClashTimerRef.current !== null) window.clearTimeout(warClashTimerRef.current);
        const other: PlayerId = targetPlayer === 'p1' ? 'p2' : 'p1';
        if (botActive && targetPlayer === player) {
          warClashTimerRef.current = window.setTimeout(() => {
            void (async () => {
              const latest = duelRef.current;
              if (latest.winner || latest.gameId !== 'playing-cards') return;
              const botDraw = drawFromDeckShoe(latest);
              const botCard = await lookupCard(game, botDraw.cardCode);
              const botPlaced = resolveSummonRule(
                { ...latest, deckShoe: botDraw.nextShoe },
                game,
                enemyId,
                botCard,
              );
              setDuel(botPlaced.next);
              fireVfx('summon', enemyId, botCard.accentColor ?? '#FF5422', false, botCard);
              flashHoloCallout(`BOT FLIPS ${botCard.name.toUpperCase()}`, '#FF5422', 850);

              warClashTimerRef.current = window.setTimeout(() => {
                const preClash = duelRef.current;
                if (preClash.winner || preClash.gameId !== 'playing-cards') return;
                const clashRes = resolveAttackRule(preClash, game, player);
                applyRuleResolution(clashRes, false);
                flashHoloCallout(
                  clashRes.summary.slice(0, 34).toUpperCase(),
                  clashRes.next.warPot ? '#E5A93B' : '#2FC27B',
                  1700,
                );
                fireVfx('attack', player);
              }, 620);
            })();
          }, 480);
        } else if ((placed.next.field?.[other]?.length ?? 0) > 0) {
          warClashTimerRef.current = window.setTimeout(() => {
            const preClash = duelRef.current;
            if (preClash.winner || preClash.gameId !== 'playing-cards') return;
            const clashRes = resolveAttackRule(preClash, game, targetPlayer);
            applyRuleResolution(clashRes, true);
            flashHoloCallout(
              clashRes.summary.slice(0, 34).toUpperCase(),
              clashRes.next.warPot ? '#E5A93B' : '#2FC27B',
              1700,
            );
            fireVfx('attack', targetPlayer);
          }, 520);
        }
      }
    },
    [applyRuleResolution, botActive, enemyId, fireVfx, flashHoloCallout, game, player, pushUndo, sendMsg],
  );

  const handleReaction = useCallback(
    (choice: ReactionChoice) => {
      pushUndo(duelRef.current);
      const res = resolveReactionResponse(duelRef.current, game, player, {
        ...choice,
        responderHand: choice.responderHand ?? virtualHandRef.current,
      });
      if (res.consumeResponderHandIndex !== undefined) {
        const rmIdx = res.consumeResponderHandIndex;
        setVirtualHand((h) => h.filter((_, i) => i !== rmIdx));
      }
      setMultiBlockDraft({});
      applyRuleResolution(res, true, duelRef.current.pendingReaction?.actor === player ? player : enemyId);
      if (choice.action === 'activate-trap' || choice.action === 'counter-spell' || choice.action === 'hand-trap') {
        fireVfx('counter', player);
        flashHoloCallout(res.summary.slice(0, 34).toUpperCase(), '#E5A93B', 1500);
      } else if (choice.action === 'block') {
        fireVfx('defend', player);
      } else if (choice.action === 'pass' && res.lifeChanges.length > 0) {
        fireVfx('attack', enemyId);
      }
    },
    [applyRuleResolution, enemyId, fireVfx, flashHoloCallout, game, player, pushUndo],
  );

  const handleSelectMySlot = useCallback(
    (instanceId: string) => {
      playKeyClick();
      setLocalInspectId(null);
      setInspectSide('self');
      setCardFlipped(false);
      setInspectScroll(0);
      setDuel((prev) => {
        const next: DuelState = {
          ...prev,
          selectedSlot: { p1: prev.selectedSlot?.p1 ?? null, p2: prev.selectedSlot?.p2 ?? null, [player]: instanceId },
        };
        sendMsg({ type: 'STATE_SYNC', state: next });
        return next;
      });
    },
    [player, sendMsg],
  );

  const handleTargetOppSlot = useCallback(
    (instanceId: string) => {
      playKeyClick();
      setLocalInspectId(instanceId);
      setDuel((prev) => ({
        ...prev,
        targetSlot: { p1: prev.targetSlot?.p1 ?? null, p2: prev.targetSlot?.p2 ?? null, [player]: instanceId },
      }));
    },
    [player],
  );

  const handleAttackAction = useCallback(
    (actor: PlayerId = player, attackIndex = 0, targetIdOverride?: string) => {
      const res = resolveAttackRule(duelRef.current, game, actor, attackIndex, {
        targetId: targetIdOverride,
        opponentHand: botActive && actor === player ? botSessionRef.current?.hand : undefined,
      });
      setClashTargetId(null);
      if (res.blocked) {
        playKeyClick();
        setDuel(res.next);
        flashHoloCallout(res.blockReason ?? res.summary.slice(0, 34).toUpperCase(), '#E5A93B', 1850);
        return;
      }
      pushUndo(duelRef.current);
      applyRuleResolution(res, true, actor);
      if (res.next.pendingReaction) {
        flashHoloCallout('WAITING FOR RESPONSE', '#E5A93B', 1200);
      } else if (game.id === 'pokemon' || game.id === 'custom-template' || game.cardSource.type === 'custom') {
        flashHoloCallout(res.summary.slice(0, 46).toUpperCase(), '#FF5422', 1650);
      } else {
        flashHoloCallout('ATTACK', '#FF5422', 1000);
      }
      fireVfx('attack', actor);
    },
    [applyRuleResolution, botActive, fireVfx, flashHoloCallout, game, player, pushUndo],
  );

  const handleMultiAttackAll = useCallback(() => {
    const d = duelRef.current;
    if (d.gameId !== 'mtg' || d.turn !== player || d.winner) return;
    const readyIds = (d.field?.[player] ?? [])
      .filter((fc) => getAttackGuardReason(d, game, player, fc.instanceId) === null)
      .map((fc) => fc.instanceId);
    if (readyIds.length === 0) {
      flashHoloCallout('NO READY CREATURES TO ATTACK', '#E5A93B', 1400);
      return;
    }
    const res = resolveMultiAttackRule(d, game, player, readyIds);
    if (res.blocked) {
      playKeyClick();
      flashHoloCallout(res.blockReason ?? 'ATTACK BLOCKED', '#E5A93B', 1500);
      return;
    }
    pushUndo(d);
    applyRuleResolution(res, true, player);
    flashHoloCallout(
      res.next.pendingReaction
        ? `ATTACKING WITH ${readyIds.length} · BLOCKERS?`
        : `ALL-OUT ATTACK (${readyIds.length})!`,
      '#FF5422',
      1500,
    );
    fireVfx('attack', player);
  }, [applyRuleResolution, fireVfx, flashHoloCallout, game, player, pushUndo]);

  const handlePullHeroAction = useCallback(() => {
    const d = duelRef.current;
    if (d.turn !== player || d.winner) return;
    if (game.id === 'playing-cards') {
      if (d.variant === 'blackjack' && !d.blackjackStanding?.[player]) {
        playKeyClick();
        pushUndo(d);
        const r = resolveBlackjackStand(d, player);
        setDuel(r.next);
        sendMsg({ type: 'STATE_SYNC', state: r.next });
        flashHoloCallout('STAND · DEALER TURN', '#E5A93B', 1350);
      }
      return;
    }
    const fc =
      (d.field?.[player] ?? []).find((x) => x.instanceId === d.selectedSlot?.[player]) ??
      (d.field?.[player] ?? [])[0];
    if (!fc) return;
    if (game.id === 'yugioh') {
      pushUndo(d);
      if (fc.zone === 'spell-trap') {
        const res = resolveActivateEffect(d, game, player, fc.instanceId);
        if (res.blocked) {
          playKeyClick();
          flashHoloCallout(
            (res.blockReason ?? res.summary).slice(0, 36).toUpperCase(),
            '#E5A93B',
            1600,
          );
          return;
        }
        applyRuleResolution(res, true);
        flashHoloCallout(
          fc.faceDown ? `ACTIVATED ${fc.card.name.slice(0, 14).toUpperCase()}` : `${fc.card.name.slice(0, 16).toUpperCase()} EFFECT`,
          '#2FC27B',
          1350,
        );
        fireVfx('activate', player);
        return;
      }
      if (fc.faceDown) {
        const r = resolveFlipCard(d, game, player, fc.instanceId);
        setDuel(r.next);
        sendMsg({ type: 'STATE_SYNC', state: r.next });
        flashHoloCallout('FLIP FACE-UP!', '#E5A93B', 1200);
        fireVfx('activate', player);
      } else {
        const r = resolveDefendToggle(d, game, player);
        setDuel(r.next);
        sendMsg({ type: 'STATE_SYNC', state: r.next });
        flashHoloCallout(
          fc.position === 'attack' ? 'DEFENSE 90°' : 'ATTACK POSITION',
          '#38BDF8',
          1100,
        );
        fireVfx('defend', player);
      }
      return;
    }
    if (game.id === 'mtg') {
      pushUndo(d);
      playKeyClick();
      const r = resolveToggleTap(d, player, fc.instanceId);
      setDuel(r.next);
      sendMsg({ type: 'STATE_SYNC', state: r.next });
      const isLand = extractCardMechanics('mtg', fc.card).cardClass === 'land';
      flashHoloCallout(
        !fc.tapped ? (isLand ? 'TAP LAND · +1 MANA' : 'TAPPED 90°') : 'UNTAPPED',
        isLand && !fc.tapped ? '#2FC27B' : '#E5A93B',
        1150,
      );
      return;
    }
    if (game.id === 'pokemon') {
      playKeyClick();
      const r = resolveAttachEnergy(d, player, fc.instanceId);
      setDuel(r.next);
      sendMsg({ type: 'STATE_SYNC', state: r.next });
      const blocked = /already attached/i.test(r.summary);
      flashHoloCallout(
        blocked ? '1 ENERGY / TURN LIMIT' : `+1 ENERGY ⚡ (${(fc.attachedEnergy ?? 0) + 1})`,
        blocked ? '#E5A93B' : '#FACC15',
        1300,
      );
      if (!blocked) fireVfx('activate', player, '#FACC15');
      return;
    }
    // Homebrew / custom
    pushUndo(d);
    const r = resolveDefendToggle(d, game, player);
    setDuel(r.next);
    sendMsg({ type: 'STATE_SYNC', state: r.next });
    flashHoloCallout(
      fc.position === 'attack' ? 'SHIELD STANCE 90°' : 'ATTACK STANCE',
      '#38BDF8',
      1150,
    );
    fireVfx('defend', player);
  }, [fireVfx, flashHoloCallout, game, player, pushUndo, sendMsg]);

  const handleUtilityRoll = useCallback(
    (kind: UtilityRollEvent['kind'], broadcast = true, incoming?: UtilityRollEvent) => {
      const roll: UtilityRollEvent =
        incoming ??
        (() => {
          const sides = kind === 'coin' ? 2 : kind === 'd20' ? 20 : 6;
          const val = Math.floor(Math.random() * sides) + 1;
          const result = kind === 'coin' ? (val === 1 ? 'HEADS' : 'TAILS') : String(val);
          return {
            id: rollIdRef.current++,
            kind,
            actor: player,
            result,
            numericValue: val,
            ts: Date.now(),
          };
        })();
      setActiveRoll(roll);
      playCoinSpin();
      const label = kind === 'coin' ? `COIN: ${roll.result}` : `${kind.toUpperCase()}: ${roll.result}`;
      flashHoloCallout(label, kind === 'coin' ? '#E5A93B' : kind === 'd20' ? '#A855F7' : '#38BDF8', 2900);
      if (broadcast) sendMsg({ type: 'UTILITY_ROLL', roll });
    },
    [flashHoloCallout, player, sendMsg],
  );

  const handlePrivateInspectCard = useCallback(
    (card: ActiveCard) => {
      if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
      setClashTargetId(null);
      setViewScope('field');
      setPrivatePeek({ card, expiresAt: Date.now() + 12000 });
      setCardFlipped(true);
      setInspectScroll(0);
      flashHoloCallout('PRIVATE PEEK', '#38BDF8', 1300);
      peekTimerRef.current = window.setTimeout(() => {
        setPrivatePeek(null);
        setCardFlipped(false);
        peekTimerRef.current = null;
      }, 12000);
    },
    [flashHoloCallout],
  );

  const dealVirtualDeck = useCallback(
    (deck: VirtualDeck, opts?: { applyVariant?: boolean; preserveOppExtraDeck?: ActiveCard[] }) => {
      const { hand, pile, extraDeck, commander, recommendedVariant } = dealVirtualDeckOpening(deck, ownedLookup);
      setVirtualHand(hand);
      setVirtualPile(pile);
      setVirtualCommander(commander);
      setActiveDeckId(deck.id);
      setSelectedHandIdx(null);
      setHandCardFlipped(false);
      setDeckSearchOpen(false);
      setDeckSearchQuery('');
      setExtraDeckOpen(false);
      if (opts?.applyVariant && recommendedVariant) {
        setSelectedVariant(recommendedVariant);
        const fresh = createInitialState(deck.gameId, recommendedVariant);
        fresh.extraDeck = {
          p1: player === 'p1' ? extraDeck : (opts.preserveOppExtraDeck ?? []),
          p2: player === 'p2' ? extraDeck : (opts.preserveOppExtraDeck ?? []),
        };
        setDuel(fresh);
        sendMsg({ type: 'STATE_SYNC', state: fresh });
      } else {
        setDuel((prev) => {
          const oppExtra = opts?.preserveOppExtraDeck ?? (prev.extraDeck?.[enemyId] ?? []);
          const next: DuelState = {
            ...prev,
            extraDeck: {
              p1: player === 'p1' ? extraDeck : oppExtra,
              p2: player === 'p2' ? extraDeck : oppExtra,
            },
          };
          sendMsg({ type: 'STATE_SYNC', state: next });
          return next;
        });
      }
      flashHoloCallout(
        commander
          ? `COMMANDER SHUFFLED (99+1)`
          : extraDeck.length > 0
            ? `SHUFFLED · ${hand.length} HAND + ${extraDeck.length} EXTRA`
            : `SHUFFLED · ${hand.length} DRAWN`,
        '#2FC27B',
        1300,
      );
    },
    [enemyId, flashHoloCallout, ownedLookup, player, sendMsg],
  );

  const shuffleVirtualPile = useCallback(() => {
    if (virtualPile.length === 0) {
      flashHoloCallout('DECK EMPTY', '#FF5422', 1000);
      return;
    }
    setVirtualPile((p) => shuffleCards(p));
    playDialTick();
    flashHoloCallout('DECK SHUFFLED', '#38BDF8', 950);
  }, [flashHoloCallout, virtualPile.length]);

  const returnHandCardToDeck = useCallback(
    (handIdx: number) => {
      const card = virtualHand[handIdx];
      if (!card) return;
      setVirtualHand((h) => h.filter((_, i) => i !== handIdx));
      setVirtualPile((p) => shuffleCards([...p, card]));
      setSelectedHandIdx(null);
      setHandCardFlipped(false);
      playDialTick();
      flashHoloCallout('SHUFFLED INTO DECK', '#38BDF8', 950);
    },
    [flashHoloCallout, virtualHand],
  );

  const drawFromVirtualDeck = useCallback(
    (count = 1, opts?: { byEffect?: boolean }) => {
      if (virtualPileRef.current.length === 0) {
        flashHoloCallout('DECK EMPTY', '#FF5422', 1100);
        return;
      }
      const d = duelRef.current;
      const byEffect = Boolean(opts?.byEffect);
      if (!byEffect && !d.casualMode) {
        const alreadyDrew = (d.drawsThisTurn?.[player] ?? 0) >= 1;
        if (alreadyDrew) {
          playKeyClick();
          flashHoloCallout(
            (d.turnNumber ?? 1) === 1
              ? 'TURN 1: START WITH 5 · USE EFFECT DRAW IF NEEDED'
              : '1 DRAW / TURN LIMIT · USE DECK OPTIONS FOR EFFECT DRAW',
            '#E5A93B',
            2000,
          );
          return;
        }
      }
      const n = Math.min(count, virtualPileRef.current.length);
      const drawn = virtualPileRef.current.slice(0, n);
      const nextHandLen = virtualHandRef.current.length + drawn.length;
      setVirtualPile((p) => p.slice(n));
      setVirtualHand((h) => [...h, ...drawn]);
      if (!byEffect) {
        setDuel((prev) => {
          const nextDraws = {
            p1: (prev.drawsThisTurn?.p1 ?? 0) + (player === 'p1' ? n : 0),
            p2: (prev.drawsThisTurn?.p2 ?? 0) + (player === 'p2' ? n : 0),
          };
          const next = { ...prev, drawsThisTurn: nextDraws };
          sendMsg({ type: 'STATE_SYNC', state: next });
          return next;
        });
      }
      playDialTick();
      const handLimit = getStandardHandLimit(game.id);
      if (handLimit && !d.handLimitDisabled?.[player] && nextHandLen > handLimit) {
        flashHoloCallout(`DRAW +${n} · OVER HAND LIMIT (${nextHandLen}/${handLimit})`, '#E5A93B', 1450);
      } else {
        flashHoloCallout(byEffect ? `EFFECT DRAW +${n}` : `DRAW +${n}`, '#38BDF8', 950);
      }
    },
    [flashHoloCallout, game.id, player, sendMsg],
  );

  const playFromVirtualHand = useCallback(
    (handIdx: number, mode: 'summon' | 'set' | 'peek' | 'discard') => {
      const card = virtualHandRef.current[handIdx];
      if (!card) return;
      if (mode === 'peek') {
        handlePrivateInspectCard(card);
        return;
      }
      if (mode === 'discard') {
        setVirtualHand((h) => h.filter((_, i) => i !== handIdx));
        pushUndo(duelRef.current);
        const curGy = duelRef.current.graveyard ?? { p1: [], p2: [] };
        const next: DuelState = {
          ...duelRef.current,
          graveyard: { ...curGy, [player]: [card, ...curGy[player]] },
          lastEvent: `${player.toUpperCase()} DISCARDED ${card.name.toUpperCase()} TO GY`,
        };
        setDuel(next);
        sendMsg({ type: 'STATE_SYNC', state: next });
        playKeyClick();
        const limit = getStandardHandLimit(game.id);
        const remainingLen = Math.max(0, virtualHandRef.current.length - 1);
        if (endTurnDiscardPending && limit !== null && remainingLen <= limit) {
          setEndTurnDiscardPending(false);
          flashHoloCallout(`HAND AT ${remainingLen}/${limit} · READY TO END TURN`, '#2FC27B', 1400);
        } else {
          flashHoloCallout('DISCARDED TO GY', '#A855F7', 950);
        }
        return;
      }

      if (mode === 'set') {
        const res = handleSummon(player, card, true, {
          faceDown: true,
          removeHandIdx: handIdx,
        });
        if (!res.blocked) {
          setVirtualHandOpen(false);
        }
        return;
      }

      // mode === 'summon' (Play / Summon / Activate Spell / Set Trap)
      const res = handleSummon(player, card, true, {
        faceDown: false,
        removeHandIdx: handIdx,
      });
      if (!res.blocked) {
        setVirtualHandOpen(false);
      }
    },
    [endTurnDiscardPending, flashHoloCallout, game.id, handlePrivateInspectCard, handleSummon, player, pushUndo, sendMsg],
  );

  const tutorFromVirtualPile = useCallback(
    (pileIdx: number) => {
      const card = virtualPile[pileIdx];
      if (!card) return;
      const rest = shuffleCards(virtualPile.filter((_, i) => i !== pileIdx));
      setVirtualPile(rest);
      setVirtualHand((h) => [...h, card]);
      setDeckSearchOpen(false);
      setDeckSearchQuery('');
      playKeyClick();
      flashHoloCallout(`TUTOR: ${card.name.slice(0, 12).toUpperCase()}`, '#2FC27B', 1100);
    },
    [flashHoloCallout, virtualPile],
  );

  playFromVirtualHandRef.current = playFromVirtualHand;
  drawFromVirtualDeckRef.current = drawFromVirtualDeck;

  const handleCycleScope = useCallback(() => {
    playKeyClick();
    if (holoScreenRef.current === 'duel' && game.cardSource.type !== 'playing-cards') {
      if (virtualHandOpenRef.current) {
        // Close Fanned Hand and continue into MY GY so rig players can reach every scope
        setVirtualHandOpen(false);
        setClashTargetId(null);
        setCardFlipped(false);
        setInspectScroll(0);
        setGyIndex(0);
        setViewScope('my-gy');
        flashHoloCallout(
          `YOUR GY (${duelRef.current.graveyard?.[player]?.length ?? 0})`,
          '#A855F7',
          1100,
        );
        return;
      }
      if (viewScopeRef.current === 'field') {
        handleOpenVirtualHandRef.current?.();
        return;
      }
    }
    setClashTargetId(null);
    setCardFlipped(false);
    setInspectScroll(0);
    setGyIndex(0);
    setViewScope((prev) => {
      const next =
        prev === 'field' ? 'my-gy' : prev === 'my-gy' ? 'opp-gy' : prev === 'opp-gy' ? 'stat-edit' : 'field';
      const label =
        next === 'field'
          ? 'FIELD VIEW'
          : next === 'my-gy'
            ? `YOUR GY (${duelRef.current.graveyard?.[player]?.length ?? 0})`
            : next === 'opp-gy'
              ? `OPP GY (${duelRef.current.graveyard?.[enemyId]?.length ?? 0})`
              : 'ATK EDIT MODE';
      flashHoloCallout(label, next === 'field' ? '#38BDF8' : next === 'stat-edit' ? '#2FC27B' : '#A855F7', 1100);
      return next;
    });
  }, [enemyId, flashHoloCallout, game.cardSource.type, player]);

  const handleCarouselStep = useCallback(
    (delta: number) => {
      playDialTick();
      const d = duelRef.current;
      const scope = viewScopeRef.current;
      if (scope === 'my-gy' || scope === 'opp-gy') {
        const list = d.graveyard?.[scope === 'my-gy' ? player : enemyId] ?? [];
        if (list.length === 0) return;
        setCardFlipped(false);
        setInspectScroll(0);
        setGyIndex((idx) => (idx + Math.sign(delta) + list.length) % list.length);
        return;
      }
      if (scope === 'stat-edit') {
        const step = game.id === 'yugioh' ? 100 : 1;
        if (d.selectedSlot?.[player] && (d.field?.[player]?.length ?? 0) > 0) {
          const r = resolveModifyStats(d, player, Math.sign(delta) * step, 0);
          setDuel(r.next);
          sendMsg({ type: 'STATE_SYNC', state: r.next });
        } else {
          const deltaLp = Math.sign(delta) * (game.startingLife >= 1000 ? 100 : 1);
          flashLifeChange(player, deltaLp);
          setDuel((prev) => {
            const nextLife = { ...prev.life, [player]: Math.max(0, prev.life[player] + deltaLp) };
            return { ...prev, life: nextLife, winner: prev.winner ?? detectWinner(game, nextLife) };
          });
          sendMsg({ type: 'LIFE_DELTA', player, delta: deltaLp });
        }
        return;
      }
      // Seamless MINE <-> OPP field carousel
      setClashTargetId(null);
      setPrivatePeek(null);
      const myList = (d.field?.[player] ?? []).map((fc) => ({ side: 'self' as const, id: fc.instanceId }));
      const oppList = (d.field?.[enemyId] ?? []).map((fc) => ({ side: 'enemy' as const, id: fc.instanceId }));
      const combined = [...myList, ...oppList];
      if (combined.length === 0) return;
      const curId = localInspectId ?? d.selectedSlot?.[inspectSide === 'enemy' ? enemyId : player] ?? null;
      let curIdx = combined.findIndex((item) => item.id === curId);
      if (curIdx < 0) curIdx = 0;
      const nextIdx = (curIdx + Math.sign(delta) + combined.length) % combined.length;
      const target = combined[nextIdx];
      setCardFlipped(false);
      setInspectScroll(0);
      if (target.side === 'self') {
        setInspectSide('self');
        setLocalInspectId(null);
        setDuel((prev) => {
          const next: DuelState = {
            ...prev,
            selectedSlot: { p1: prev.selectedSlot?.p1 ?? null, p2: prev.selectedSlot?.p2 ?? null, [player]: target.id },
          };
          sendMsg({ type: 'STATE_SYNC', state: next });
          return next;
        });
      } else {
        setInspectSide('enemy');
        setLocalInspectId(target.id);
        setDuel((prev) => ({
          ...prev,
          targetSlot: { p1: prev.targetSlot?.p1 ?? null, p2: prev.targetSlot?.p2 ?? null, [player]: target.id },
        }));
      }
    },
    [enemyId, flashLifeChange, game, inspectSide, localInspectId, player, sendMsg],
  );

  const handleSmartAttackOrClash = useCallback(
    (attackIndex = 0) => {
      const d = duelRef.current;
      // In MY GY scope, ACTION revives the currently viewed GY card!
      if (viewScopeRef.current === 'my-gy') {
        const list = d.graveyard?.[player] ?? [];
        if (list.length === 0) return;
        const idx = Math.min(gyIndexRef.current, list.length - 1);
        const r = resolveReviveFromGraveyard(d, game, player, idx);
        setDuel(r.next);
        sendMsg({ type: 'STATE_SYNC', state: r.next });
        setViewScope('field');
        setGyIndex(0);
        flashHoloCallout('REVIVED', '#2FC27B', 1100);
        fireVfx('summon', player);
        return;
      }
      // If clash preview is already open, confirm the attack!
      if (clashTargetIdRef.current) {
        const tid = clashTargetIdRef.current;
        setClashTargetId(null);
        handleAttackAction(player, attackIndex, tid);
        return;
      }
      // If looking at an enemy monster, open Side-by-Side 3D Duel Clash Preview first!
      const oppMonsters = (d.field?.[enemyId] ?? []).filter(
        (fc) => fc.zone === 'monster' || fc.zone === 'battlefield' || fc.zone === 'active',
      );
      if (inspectSide === 'enemy' && localInspectId && oppMonsters.some((fc) => fc.instanceId === localInspectId)) {
        playClashLock();
        setClashTargetId(localInspectId);
        const prev = previewCombatOutcome(d, game, player, d.selectedSlot?.[player], localInspectId);
        if (prev) {
          flashHoloCallout(
            prev.outcomeLabel,
            prev.outcomeTone === 'win' ? '#2FC27B' : prev.outcomeTone === 'loss' ? '#FF5422' : '#E5A93B',
            2600,
          );
        }
        return;
      }
      handleAttackAction(player, attackIndex);
    },
    [enemyId, fireVfx, flashHoloCallout, game, handleAttackAction, inspectSide, localInspectId, player, sendMsg],
  );

  const handleSummonTokenQuick = useCallback(
    (atk?: number, def?: number, name?: string) => {
      pushUndo(duelRef.current);
      const defAtk = atk ?? (game.id === 'mtg' ? 1 : 2000);
      const defDef = def ?? defAtk;
      const r = resolveSummonToken(duelRef.current, game, player, defAtk, defDef, name);
      setDuel(r.next);
      sendMsg({ type: 'STATE_SYNC', state: r.next });
      flashHoloCallout(`TOKEN ${defAtk}/${defDef}`, '#34D399', 1100);
      fireVfx('summon', player, '#34D399');
    },
    [fireVfx, flashHoloCallout, game, player, pushUndo, sendMsg],
  );

  const handleChainPush = useCallback(() => {
    const card = duelRef.current.activeCard[player];
    if (!card) return;
    const r = resolvePushChainLink(duelRef.current, player, card);
    setDuel(r.next);
    sendMsg({ type: 'STATE_SYNC', state: r.next });
    flashHoloCallout(`CHAIN LINK ${r.linkNumber}`, '#E5A93B', 1300);
    fireVfx('activate', player, '#E5A93B');
  }, [fireVfx, flashHoloCallout, player, sendMsg]);

  const handleChainPop = useCallback(() => {
    const r = resolvePopChainLink(duelRef.current);
    if (!r.resolved) return;
    setDuel(r.next);
    sendMsg({ type: 'STATE_SYNC', state: r.next });
    flashHoloCallout(`RESOLVE CL${r.resolved.linkNumber}`, '#2FC27B', 1400);
    fireVfx('counter', r.resolved.owner, '#2FC27B');
  }, [fireVfx, flashHoloCallout, sendMsg]);

  const handleDefendAction = useCallback(
    (actor: PlayerId = player) => {
      pushUndo(duelRef.current);
      const { next } = resolveDefendToggle(duelRef.current, game, actor);
      setDuel(next);
      sendMsg({ type: 'STATE_SYNC', state: next });
      fireVfx('defend', actor);
    },
    [fireVfx, game, player, pushUndo, sendMsg],
  );

  const handleActivateAction = useCallback(
    (actor: PlayerId = player, instanceIdOverride?: string, targetInstanceId?: string) => {
      const res = resolveActivateEffect(duelRef.current, game, actor, instanceIdOverride, {
        hand: actor === player ? virtualHandRef.current : undefined,
        targetInstanceId,
      });
      if (res.blocked) {
        if (actor === player && res.needsTarget) {
          const fc =
            (instanceIdOverride
              ? (duelRef.current.field?.[actor] ?? []).find((x) => x.instanceId === instanceIdOverride)
              : undefined) ??
            (duelRef.current.field?.[actor] ?? []).find((x) => x.instanceId === duelRef.current.selectedSlot?.[actor]);
          if (fc) {
            playKeyClick();
            setPendingTarget({
              kind: 'activate',
              instanceId: fc.instanceId,
              card: fc.card,
              request: res.needsTarget,
            });
            return;
          }
        }
        playKeyClick();
        flashHoloCallout((res.blockReason ?? res.summary).slice(0, 40).toUpperCase(), '#E5A93B', 1750);
        return;
      }
      pushUndo(duelRef.current);
      applyRuleResolution(res, true, actor);
      flashHoloCallout(res.summary.slice(0, 40).toUpperCase(), '#2FC27B', 1500);
      fireVfx('activate', actor);
    },
    [applyRuleResolution, fireVfx, flashHoloCallout, game, player, pushUndo],
  );

  const handleLifeDelta = useCallback(
    (targetPlayer: PlayerId, delta: number, broadcast = true) => {
      if (broadcast) pushUndo(duelRef.current);
      flashLifeChange(targetPlayer, delta);
      setDuel((prev) => {
        const nextLife = { ...prev.life, [targetPlayer]: Math.max(0, prev.life[targetPlayer] + delta) };
        const winner = prev.winner ?? detectWinner(game, nextLife);
        return {
          ...prev,
          life: nextLife,
          winner,
          lastEvent: `${targetPlayer.toUpperCase()} ${delta >= 0 ? '+' : ''}${delta} ${game.lifeLabel}`,
        };
      });
      if (broadcast) sendMsg({ type: 'LIFE_DELTA', player: targetPlayer, delta });
    },
    [flashLifeChange, game, pushUndo, sendMsg],
  );

  const handlePayHalfLife = useCallback(
    (targetPlayer: PlayerId) => {
      const cur = duelRef.current.life[targetPlayer];
      const cost = Math.floor(cur / 2); // Official Yu-Gi-Oh! rounding: remaining LP = ceil(LP / 2)
      if (cost <= 0) return;
      handleLifeDelta(targetPlayer, -cost);
      flashHoloCallout(`PAY HALF (-${cost})`, '#FF5422', 1150);
    },
    [flashHoloCallout, handleLifeDelta],
  );

  const handleQuickGlassScan = useCallback(async () => {
    playKeyClick();
    setDuel((prev) => ({ ...prev, phase: 'SCANNING', lastEvent: 'SCANNING GLASS...' }));
    flashHoloCallout('SCANNING GLASS', '#2FC27B', 1400);
    parallaxRef.current?.pause();
    try {
      const res = await captureBurstScan({
        apply45DegUnwarp: true,
        durationMs: 700,
        onFlash: () => {
          setShowScanFlash(true);
          window.setTimeout(() => setShowScanFlash(false), 180);
        },
      });
      const match = await findLibraryCardByVisualHash(game.id, res.visualHash, 12);
      if (match) {
        const card = toActiveCard(match.card);
        handleSummon(player, {
          ...card,
          visualHash: res.visualHash,
          scanThumbUrl: res.previewDataUrl,
        });
        flashHoloCallout(`MATCH: ${card.name.slice(0, 14)}`, '#2FC27B', 1400);
      } else {
        setDuel((prev) => ({ ...prev, phase: prev.activeCard[player] ? 'SUMMONED' : 'IDLE' }));
        setScanInitialAnalysis(res);
        setScanAutoTrigger(false);
        setScanOpen(true);
      }
    } catch {
      setDuel((prev) => ({ ...prev, phase: prev.activeCard[player] ? 'SUMMONED' : 'IDLE' }));
      setScanInitialAnalysis(null);
      setScanAutoTrigger(false);
      setScanOpen(true);
    } finally {
      if (parallaxOn) void parallaxRef.current?.resume();
    }
  }, [flashHoloCallout, game.id, handleSummon, parallaxOn, player]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const [restored, ...rest] = prev;
      lastWinnerPromptedRef.current = null;
      setDuel(restored);
      sendMsg({ type: 'STATE_SYNC', state: restored });
      playKeyClick();
      return rest;
    });
  }, [sendMsg]);

  const handleStepOrTurn = useCallback(
    (endTurn: boolean) => {
      const cur = duelRef.current;
      if (endTurn && cur.turn === player && !cur.winner) {
        // 1. Hand Size Limit check at End Phase (5 in Yu-Gi-Oh!, 7 in MTG; bypassable if card effect removes limit)
        const handLimit = getStandardHandLimit(game.id);
        const limitDisabled = Boolean(cur.handLimitDisabled?.[player]) || Boolean(cur.casualMode);
        if (handLimit !== null && !limitDisabled && virtualHandRef.current.length > handLimit) {
          const excess = virtualHandRef.current.length - handLimit;
          playKeyClick();
          setEndTurnDiscardPending(true);
          setVirtualHandOpen(true);
          flashHoloCallout(
            `HAND LIMIT (${handLimit}): DISCARD ${excess} CARD${excess > 1 ? 'S' : ''} TO END TURN`,
            '#E5A93B',
            2400,
          );
          return;
        }

        // 2. Soft non-blocking reminder if player hasn't played any card this turn yet
        if (
          !confirmPassWithoutPlay &&
          shouldRemindPlayBeforeEndTurn({
            duel: cur,
            game,
            player,
            myField: cur.field?.[player] ?? [],
            hand: virtualHandRef.current,
            deckPile: virtualPileRef.current,
          })
        ) {
          playKeyClick();
          setConfirmPassWithoutPlay(true);
          if (confirmPassTimerRef.current !== null) window.clearTimeout(confirmPassTimerRef.current);
          confirmPassTimerRef.current = window.setTimeout(() => {
            setConfirmPassWithoutPlay(false);
            confirmPassTimerRef.current = null;
          }, 5500);
          flashHoloCallout(
            'NO CARD PLAYED THIS TURN · OPEN ▲ HAND OR TAP PASS ANYWAY',
            '#E5A93B',
            2600,
          );
          return;
        }
      }

      if (confirmPassTimerRef.current !== null) {
        window.clearTimeout(confirmPassTimerRef.current);
        confirmPassTimerRef.current = null;
      }
      setConfirmPassWithoutPlay(false);
      setEndTurnDiscardPending(false);
      playKeyClick();
      setClashTargetId(null);
      pushUndo(cur);
      setDuel((prev) => {
        const next = advanceTurnStep(prev, endTurn);
        sendMsg({ type: 'STATE_SYNC', state: next });
        const reminder = findPhaseReminders(next, next.turn, next.step);
        if (reminder) {
          flashHoloCallout(reminder, '#E5A93B', 1800);
        } else {
          flashHoloCallout(
            endTurn
              ? next.turn === player
                ? 'YOUR TURN'
                : 'OPP TURN'
              : `${next.step} PHASE`,
            next.turn === player ? '#38BDF8' : '#E5A93B',
            1050,
          );
        }
        return next;
      });
    },
    [confirmPassWithoutPlay, flashHoloCallout, game, player, pushUndo, sendMsg],
  );

  // Auto-save match and transition smoothly to 3D Post-Match Victory screen inside the hologram
  useEffect(() => {
    if (view !== 'arena' || holoScreen !== 'duel' || !duel.winner) return;
    const key = `${duel.startedAt}:${duel.winner}`;
    if (lastWinnerPromptedRef.current === key) return;
    lastWinnerPromptedRef.current = key;
    void recordMatch(buildMatchRecord(duelRef.current, player, duel.winner)).then(() => refreshMatches());
    playVictoryFanfare();
    const timer = window.setTimeout(() => {
      setMenuIndex(0);
      setCardFlipped(false);
      setClashTargetId(null);
      setHoloScreen('post-match');
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [duel.startedAt, duel.winner, holoScreen, player, refreshMatches, view]);

  const attachTransport = useCallback(
    (transport: RoomTransport) => {
      transportRef.current?.disconnect();
      transportRef.current = transport;
      setConnectionStatus(transport.status);
      transport.onStatus((st, detail) => {
        setConnectionStatus(st);
        setStatusDetail(detail ?? st);
      });
      transport.onMessage((msg) => {
        if (msg.type === 'STATE_SYNC') {
          setDuel(msg.state);
        } else if (msg.type === 'LOBBY_SYNC') {
          const lb = msg.lobby;
          setPlayScope(lb.playScope);
          setSelectedGameId(lb.gameId);
          setSelectedVariant(lb.variant);
          setLobbyReady(lb.ready);
          if (lb.phase === 'duel' && lb.firstTurn) {
            const fresh = {
              ...createInitialState(lb.gameId, lb.variant),
              turn: lb.firstTurn,
              lastEvent: `${lb.firstTurn.toUpperCase()} GOES FIRST`,
            };
            lastWinnerPromptedRef.current = null;
            setDuel(fresh);
            setHoloScreen('duel');
            setMenuIndex(0);
          }
        } else if (msg.type === 'SUMMON_CARD') {
          handleSummon(msg.player, msg.card, false);
        } else if (msg.type === 'TRIGGER_VFX') {
          setVfxEvent(msg.event);
          playActionSfx(msg.event.kind, {
            sfx: msg.event.sfx,
            customAudioUrl: msg.event.customAudioUrl,
          });
          if (msg.event.kind === 'attack' || msg.event.kind === 'counter' || msg.event.kind === 'defend') {
            triggerShake();
          }
          setDuel((prev) => ({
            ...prev,
            phase:
              msg.event.kind === 'attack'
                ? 'ATTACKING'
                : msg.event.kind === 'scan'
                  ? 'SCANNING'
                  : msg.event.kind === 'counter' || msg.event.kind === 'activate' || msg.event.kind === 'defend'
                    ? 'ACTIVATED'
                    : 'SUMMONED',
          }));
        } else if (msg.type === 'LIFE_DELTA') {
          handleLifeDelta(msg.player, msg.delta, false);
        } else if (msg.type === 'LIBRARY_SYNC') {
          void mergeRemoteLibrary(msg.cards).then(() => refreshLibraryCount());
        } else if (msg.type === 'SCAN_RESULT') {
          setPeerScanResult({ player: msg.player, artScore: msg.artScore, ts: msg.ts });
        } else if (msg.type === 'UTILITY_ROLL') {
          handleUtilityRoll(msg.roll.kind, false, msg.roll);
        } else if (msg.type === 'NFC_TAP') {
          if (nfcDialogListeningRef.current) {
            setPendingNfcAssign({ uid: msg.uid, owner: msg.owner ?? player, existingCardName: null });
            playKeyClick();
            return;
          }
          if (listeningNfcRef.current) {
            const targetId = listeningNfcRef.current;
            setListeningNfcCardId(null);
            void bindOrRemapNfcUid(targetId, msg.uid).then((res) => {
              if (res) {
                setLastNfcNotice(
                  res.reassignedFrom
                    ? `Remapped ${msg.uid.toUpperCase()} from "${res.reassignedFrom}" to "${res.card.name}".`
                    : `Linked ${msg.uid.toUpperCase()} to "${res.card.name}".`,
                );
                void refreshLibraryCount();
              }
            });
            return;
          }
          if (viewRef.current === 'lobby' && activeTabRef.current === 'library') {
            setLastTappedUid({ uid: msg.uid, ts: Date.now() });
            playKeyClick();
            return;
          }
          void findLibraryCardByNfcUid(msg.uid, game.id).then((libHit) => {
            if (viewRef.current === 'arena' && holoScreenRef.current === 'holo-library') {
              if (libHit) {
                playKeyClick();
                flashHoloCallout(`OWNED: ${libHit.name.slice(0, 14).toUpperCase()}`, '#2FC27B', 1400);
              } else if (galleryActiveCardRef.current) {
                const targetCard = galleryActiveCardRef.current;
                playSummon();
                void upsertScannedCard(game, targetCard, { nfcUid: msg.uid }).then(() =>
                  refreshLibraryCount(),
                );
                flashHoloCallout(`TAGGED: ${targetCard.name.slice(0, 14).toUpperCase()}`, '#2FC27B', 1500);
              } else {
                playSummon();
                flashHoloCallout('NEW NFC TAG', '#E5A93B', 1400);
                setPendingNfcAssign({ uid: msg.uid, owner: msg.owner ?? player, existingCardName: null });
                setNfcAssignOpen(true);
              }
              return;
            }
            if (libHit) {
              const card = toActiveCard(libHit);
              if (peekNextNfcRef.current && (msg.owner ?? player) === player) {
                setPeekNextNfc(false);
                handlePrivateInspectCard(card);
              } else {
                void upsertScannedCard(game, card, { nfcUid: msg.uid }).then(() =>
                  refreshLibraryCount(),
                );
                handleSummon(msg.owner ?? duel.turn, card, false);
              }
            } else {
              // Unassigned tag -> capture it directly inside gameplay so user can bind & summon!
              playSummon();
              flashHoloCallout('NEW NFC TAG', '#E5A93B', 1600);
              setPendingNfcAssign({ uid: msg.uid, owner: msg.owner ?? player, existingCardName: null });
              setNfcAssignOpen(true);
            }
          });
        } else if (msg.type === 'CONSOLE_INPUT') {
          // Route physical controls through the 3D Card Library (hands-free rig control)
          if (viewRef.current === 'arena' && holoScreenRef.current === 'holo-library') {
            if (msg.control === 'encoder' && typeof msg.delta === 'number') {
              if (galleryCardMenuOpenRef.current) {
                const count = galleryCardActionsRef.current.length;
                if (count > 0) {
                  playDialTick();
                  const step = Math.sign(msg.delta) || 1;
                  setGalleryCardMenuIdx((i) => (i + step + count) % count);
                }
              } else if (cardFlippedRef.current) {
                playDialTick();
                setInspectScroll((s) => Math.max(0, Math.min(1, s + msg.delta! * 0.18)));
              } else {
                const nowMs = performance.now();
                const rapid = nowMs - galleryDialLastMsRef.current < 220;
                galleryDialLastMsRef.current = nowMs;
                if (rapid) {
                  const m = galleryMotionRef.current;
                  m.targetIndex = null;
                  m.vel = Math.max(-18, Math.min(18, m.vel + (Math.sign(msg.delta) || 1) * 4.2));
                } else {
                  holoDialRef.current?.(msg.delta);
                }
              }
              return;
            }
            if (msg.action === 'flip' || msg.action === 'inspect') {
              if (galleryCardMenuOpenRef.current) {
                playKeyClick();
                setGalleryCardMenuOpen(false);
              } else {
                holoFlipRef.current?.();
              }
              return;
            }
            if (msg.action === 'attack' || msg.action === 'activate') {
              if (galleryCardMenuOpenRef.current) {
                const act = galleryCardActionsRef.current[galleryCardMenuIdxRef.current];
                act?.run();
              } else if (galleryActiveCardRef.current) {
                playKeyClick();
                setGalleryVoidMenuOpen(false);
                setGalleryCardMenuIdx(0);
                setGalleryCardMenuOpen(true);
              }
              return;
            }
            if (msg.action === 'defend') {
              galleryQuickDeckRef.current?.();
              return;
            }
            if (msg.action === 'cycle_scope') {
              galleryCycleSourceRef.current?.();
              return;
            }
            if (msg.action === 'end_turn') {
              galleryCycleGameRef.current?.();
              return;
            }
            if (msg.action === 'next_step') {
              if (galleryMenuOpenRef.current) {
                playKeyClick();
                closeGalleryMenus();
              } else {
                holoBackRef.current?.();
              }
              return;
            }
            return;
          }
          // Route physical controls through Hologram Console OS when not inside live duel
          if (viewRef.current === 'arena' && holoScreenRef.current !== 'duel') {
            if (msg.control === 'encoder' && typeof msg.delta === 'number') {
              holoDialRef.current?.(msg.delta);
              return;
            }
            if (msg.action === 'flip' || msg.action === 'inspect') {
              holoFlipRef.current?.();
              return;
            }
            if (msg.action === 'attack' || msg.action === 'activate') {
              holoConfirmRef.current?.();
              return;
            }
            if (msg.action === 'next_step' || msg.action === 'end_turn') {
              holoBackRef.current?.();
              return;
            }
            return;
          }
          if (viewRef.current === 'arena' && holoScreenRef.current === 'duel' && virtualHandOpenRef.current && msg.player === player) {
            const len = virtualHandRef.current.length;
            if (msg.control === 'encoder' && typeof msg.delta === 'number' && len > 0) {
              const dir = Math.sign(msg.delta) || 1;
              playDialTick();
              setHandCardFlipped(false);
              setSelectedHandIdx((cur) => ((cur ?? 0) + dir + len) % len);
              return;
            }
            if (msg.action === 'flip' || msg.action === 'inspect') {
              playCardFlip();
              setHandCardFlipped((f) => !f);
              return;
            }
            if (msg.action === 'attack' || msg.action === 'activate') {
              const idx = selectedHandIdxRef.current;
              if (idx !== null && idx < len) playFromVirtualHandRef.current?.(idx, 'summon');
              return;
            }
            if (msg.action === 'defend') {
              const idx = selectedHandIdxRef.current;
              if (idx !== null && idx < len) playFromVirtualHandRef.current?.(idx, 'set');
              return;
            }
            if (msg.action === 'cycle_scope') {
              handleCycleScope();
              return;
            }
            if (msg.action === 'next_step') {
              playKeyClick();
              setVirtualHandOpen(false);
              return;
            }
            if (msg.action === 'end_turn') {
              drawFromVirtualDeckRef.current?.(1);
              return;
            }
            return;
          }
          if (msg.control === 'encoder' && typeof msg.delta === 'number') {
            const opts = getReactionOptions(duelRef.current);
            if (msg.player === player && opts.length > 0) {
              playKeyClick();
              setReactionChoiceIdx((idx) => (idx + Math.sign(msg.delta!) + opts.length) % opts.length);
            } else if (cardFlippedRef.current && msg.player === player) {
              playKeyClick();
              setInspectScroll((s) => Math.max(0, Math.min(1, s + msg.delta! * 0.18)));
            } else if (msg.player === player) {
              handleCarouselStep(msg.delta);
            } else {
              const step = game.startingLife >= 1000 ? 100 : 1;
              handleLifeDelta(msg.player, msg.delta * step, false);
            }
          } else if (msg.action === 'inspect' || msg.action === 'flip') {
            playKeyClick();
            setCardFlipped((prev) => !prev);
            setInspectScroll(0);
          } else if (msg.action === 'cycle_scope' && msg.player === player) {
            handleCycleScope();
          } else if (msg.action === 'coin') {
            handleUtilityRoll('coin', true);
          } else if (msg.action === 'd6') {
            handleUtilityRoll('d6', true);
          } else if (msg.action === 'attack') {
            const opts = getReactionOptions(duelRef.current);
            if (msg.player === player && opts.length > 0) {
              const picked = opts[Math.min(reactionChoiceIdx, opts.length - 1)];
              if (picked) handleReaction(picked.choice);
            } else if (
              msg.player === player &&
              duelRef.current.turn === player &&
              game.cardSource.type !== 'playing-cards' &&
              (duelRef.current.field?.[player]?.length ?? 0) === 0
            ) {
              handleOpenVirtualHandRef.current?.();
            } else if (msg.player === player && game.cardSource.type === 'playing-cards') {
              void handleDrawRandomCard(player);
            } else if (msg.player === player) {
              handleSmartAttackOrClash(0);
            } else {
              handleAttackAction(msg.player);
            }
          } else if (msg.action === 'defend') {
            const fc = duelRef.current.field?.[msg.player]?.find(
              (x) => x.instanceId === duelRef.current.selectedSlot?.[msg.player],
            );
            if (fc?.faceDown) {
              const r = resolveFlipCard(duelRef.current, game, msg.player, fc.instanceId);
              setDuel(r.next);
              sendMsg({ type: 'STATE_SYNC', state: r.next });
              flashHoloCallout('FLIP SUMMON', '#E5A93B', 1100);
              fireVfx('activate', msg.player);
            } else {
              handleDefendAction(msg.player);
            }
          } else if (msg.action === 'activate') {
            handleActivateAction(msg.player);
          } else if (msg.action === 'counter') {
            setDuel((prev) => ({ ...prev, phase: 'ACTIVATED', activePrompt: null }));
            fireVfx('counter', msg.player, undefined, false);
          } else if (msg.action === 'next_step') {
            if (clashTargetIdRef.current && msg.player === player) {
              setClashTargetId(null);
              flashHoloCallout('CLASH CANCELLED', '#A8A296', 800);
            } else {
              const opts = getReactionOptions(duelRef.current);
              if (msg.player === player && opts.some((o) => o.choice.action === 'pass')) {
                handleReaction({ action: 'pass' });
              } else {
                handleStepOrTurn(false);
              }
            }
          } else if (msg.action === 'end_turn') {
            handleStepOrTurn(true);
          } else if (msg.action === 'scan') {
            fireVfx('scan', msg.player, undefined, false);
            if (msg.player === player) {
              void handleQuickGlassScan();
            }
          }
        }
      });
    },
    [
      duel.turn,
      fireVfx,
      game,
      handleActivateAction,
      handleAttackAction,
      handleDefendAction,
      handleLifeDelta,
      handleStepOrTurn,
      handleSummon,
      player,
      refreshLibraryCount,
      triggerShake,
    ],
  );

  const getReactionOptions = useCallback(
    (d: DuelState): Array<{ label: string; choice: ReactionChoice }> => {
      const rx = d.pendingReaction;
      if (!rx || rx.responder !== player) return [];
      const mySlots = d.field?.[player] ?? [];
      if (rx.kind === 'trap-response') {
        return [
          { label: 'ACTIVATE SET', choice: { action: 'activate-trap' } },
          { label: 'PASS', choice: { action: 'pass' } },
        ];
      }
      if (rx.kind === 'counter-spell') {
        return [
          { label: 'COUNTER', choice: { action: 'counter-spell' } },
          { label: 'PASS', choice: { action: 'pass' } },
        ];
      }
      if (rx.kind === 'declare-blocker') {
        return [
          ...mySlots
            .filter(
              (fc) =>
                fc.zone === 'battlefield' &&
                !fc.tapped &&
                extractCardMechanics('mtg', fc.card).cardClass === 'creature',
            )
            .slice(0, 4)
            .map((fc) => ({
              label: `BLK: ${fc.card.name.slice(0, 15)}`,
              choice: { action: 'block' as const, instanceId: fc.instanceId },
            })),
          { label: 'NO BLOCK', choice: { action: 'pass' } },
        ];
      }
      if (rx.kind === 'promote-bench') {
        return mySlots
          .filter((fc) => fc.zone === 'bench')
          .slice(0, 5)
          .map((fc) => ({
            label: `PROMOTE: ${fc.card.name.slice(0, 10)}`,
            choice: { action: 'promote' as const, instanceId: fc.instanceId },
          }));
      }
      return [];
    },
    [player],
  );

  const reactionOptions = useMemo(() => getReactionOptions(duel), [duel, getReactionOptions]);

  useEffect(() => {
    setReactionChoiceIdx(0);
  }, [duel.pendingReaction?.id]);

  const connectLocal = useCallback(() => {
    attachTransport(new SameDeviceTransport(roomCode));
  }, [attachTransport, roomCode]);

  const connectWs = useCallback(() => {
    attachTransport(new WebSocketTransport(wsUrl, roomCode));
  }, [attachTransport, roomCode, wsUrl]);

  const attachP2P = useCallback(
    (transport: DirectP2PTransport) => {
      attachTransport(transport);
    },
    [attachTransport],
  );

  const openQuickInvite = useCallback(() => {
    playKeyClick();
    closeHandheldPopovers();
    const trimmedWs = wsUrl.trim();
    if (trimmedWs.toLowerCase().startsWith('ws')) {
      setSyncMode('ws');
      if (!transportRef.current || syncMode !== 'ws') {
        attachTransport(new WebSocketTransport(trimmedWs, roomCode));
      }
    }
    setInviteOpen(true);
  }, [attachTransport, closeHandheldPopovers, roomCode, syncMode, wsUrl]);

  const handleOpenVirtualHand = useCallback(() => {
    dismissTouchHint();
    closeHandheldPopovers();
    if (virtualHand.length === 0 && virtualPile.length === 0) {
      const targetDeck =
        activeDeck?.gameId === game.id
          ? activeDeck
          : decksForSelectedGame[0] ?? starterDecksForSelectedGame[0];
      if (targetDeck) {
        dealVirtualDeck(targetDeck);
        playDialTick();
        setVirtualHandOpen(true);
      } else {
        openInGameLibrary('decks');
      }
      return;
    }
    playDialTick();
    setVirtualHandOpen(true);
  }, [
    activeDeck,
    closeHandheldPopovers,
    dealVirtualDeck,
    decksForSelectedGame,
    dismissTouchHint,
    game.id,
    openInGameLibrary,
    starterDecksForSelectedGame,
    virtualHand.length,
    virtualPile.length,
  ]);
  handleOpenVirtualHandRef.current = handleOpenVirtualHand;

  const handleSendActiveToGy = useCallback(() => {
    const res = resolveSendToGraveyard(duelRef.current, player);
    if (res.next === duelRef.current) {
      flashHoloCallout('NO CARD TO SEND', '#E5A93B', 1000);
      return;
    }
    pushUndo(duelRef.current);
    playKeyClick();
    setDuel(res.next);
    sendMsg({ type: 'STATE_SYNC', state: res.next });
    setCardSheetOpen(false);
    setCardFlipped(false);
    flashHoloCallout('SENT TO GY', '#FF5422', 1100);
  }, [flashHoloCallout, player, pushUndo, sendMsg]);

  useEffect(() => {
    setLifePadTarget(player);
  }, [player]);

  useEffect(() => {
    if (mirrorMode !== 'none' || holoScreen !== 'duel' || virtualHandOpen || controlsVisible) {
      closeHandheldPopovers();
    }
  }, [closeHandheldPopovers, controlsVisible, holoScreen, mirrorMode, virtualHandOpen]);

  useEffect(() => {
    if (holoScreen !== 'holo-library' || controlsVisible) {
      closeGalleryMenus();
    }
  }, [closeGalleryMenus, controlsVisible, holoScreen]);

  useEffect(() => {
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
    if (galleryHoldTimerRef.current !== null) {
      window.clearTimeout(galleryHoldTimerRef.current);
      galleryHoldTimerRef.current = null;
    }
  }, [holoScreen]);

  useEffect(() => {
    const engine = new VoiceEngine(
      game,
      (cmd) => {
        setVoiceNote(`"${cmd.transcript}"`);
        sendMsg({
          type: 'VOICE_TRIGGER',
          player,
          intent: cmd.intent,
          transcript: cmd.transcript,
          cardQuery: cmd.cardQuery,
        });
        if (cmd.intent === 'half_life') {
          handlePayHalfLife(player);
        } else if (cmd.intent === 'coin') {
          handleUtilityRoll('coin', true);
        } else if (cmd.intent === 'dice') {
          handleUtilityRoll(cmd.dieSides === 20 ? 'd20' : 'd6', true);
        } else if (cmd.intent === 'inspect' && cmd.cardQuery) {
          void lookupCard(game, cmd.cardQuery).then((card) => handlePrivateInspectCard(card));
        } else if (cmd.intent === 'graveyard') {
          setViewScope(cmd.graveSide === 'enemy' ? 'opp-gy' : 'my-gy');
          setGyIndex(0);
          setCardFlipped(false);
          flashHoloCallout(cmd.graveSide === 'enemy' ? 'OPP GY' : 'YOUR GY', '#A855F7', 1100);
        } else if (cmd.intent === 'token') {
          handleSummonTokenQuick(cmd.tokenAtk, cmd.tokenDef);
        } else if (cmd.intent === 'stat_mod') {
          const r =
            typeof cmd.statSetValue === 'number'
              ? resolveSetStatValue(duelRef.current, player, cmd.statTarget ?? 'atk', cmd.statSetValue)
              : resolveModifyStats(
                  duelRef.current,
                  player,
                  cmd.statTarget === 'def' ? 0 : (cmd.statDelta ?? 500),
                  cmd.statTarget === 'def' ? (cmd.statDelta ?? 500) : 0,
                );
          setDuel(r.next);
          sendMsg({ type: 'STATE_SYNC', state: r.next });
          flashHoloCallout(r.summary.slice(0, 22), '#2FC27B', 1300);
        } else if (cmd.intent === 'chain') {
          if (cmd.chainAction === 'resolve') handleChainPop();
          else handleChainPush();
        } else if (cmd.intent === 'attack') {
          handleSmartAttackOrClash(0);
        } else if (cmd.intent === 'defend') {
          handleDefendAction(player);
        } else if (cmd.intent === 'counter') {
          setDuel((prev) => ({ ...prev, phase: 'ACTIVATED', activePrompt: null, lastEvent: cmd.transcript }));
          fireVfx('counter', player);
        } else if (cmd.intent === 'activate' && !cmd.cardQuery) {
          handleActivateAction(player);
        } else if (cmd.cardQuery) {
          void lookupCard(game, cmd.cardQuery).then((card) => handleSummon(player, card));
        } else {
          setDuel((prev) => ({ ...prev, phase: 'SCANNING', lastEvent: 'TAP CARD ON GLASS' }));
          fireVfx('scan', player);
          setScanAutoTrigger(true);
          setScanOpen(true);
        }
      },
      (listening, note) => {
        setVoiceOn(listening);
        if (note) setVoiceNote(note);
      },
    );
    voiceRef.current = engine;
    return () => engine.stop();
  }, [fireVfx, game, handleActivateAction, handleAttackAction, handleDefendAction, handleSummon, player, sendMsg]);

  useEffect(() => {
    voiceRef.current?.setGame(game);
  }, [game]);

  useEffect(() => {
    const wake = wakeRef.current;
    if (view === 'arena') {
      void wake.enable();
      if (!transportRef.current && syncMode === 'local') connectLocal();
      else if (!transportRef.current && syncMode === 'ws' && wsUrl.trim().toLowerCase().startsWith('ws')) connectWs();
      if (inputMethod === 'voice' && isVoiceSupported()) {
        voiceRef.current?.start();
      }
    } else {
      void wake.disable();
      voiceRef.current?.stop();
      parallaxRef.current?.stop();
      setParallaxMode('off');
      setParallaxSensorLabel('');
      setHeadOffset(null);
    }
    return () => {
      void wake.disable();
    };
  }, [connectLocal, connectWs, inputMethod, syncMode, view, wsUrl]);

  const toggleParallax = useCallback(async (explicitNext?: 'off' | 'tilt' | 'camera') => {
    playKeyClick();
    const targetMode: 'off' | 'tilt' | 'camera' =
      explicitNext ??
      (parallaxMode === 'off'
        ? mirrorMode === 'none'
          ? 'tilt'
          : 'camera'
        : parallaxMode === 'tilt'
          ? 'camera'
          : 'off');

    if (targetMode === 'off') {
      parallaxRef.current?.stop();
      setParallaxMode('off');
      setParallaxSensorLabel('');
      setHeadOffset(null);
      flashHoloCallout('PARALLAX: OFF', '#94A3B8', 950);
      return;
    }

    const tracker =
      parallaxRef.current ??
      new ParallaxTracker(
        (pose: HeadPose) => {
          setHeadOffset({ x: pose.x, y: pose.y });
          const nextLabel =
            pose.mode === 'gyro'
              ? 'GYRO TILT'
              : pose.mode === 'pointer'
                ? 'MOUSE TILT'
                : pose.mode === 'facedetector'
                  ? 'FACE TRACK'
                  : 'LOW-LIGHT HEAD';
          setParallaxSensorLabel((prev) => {
            if (prev !== nextLabel) return nextLabel;
            return prev;
          });
        },
        (msg) => {
          setDuel((prev) => ({ ...prev, lastEvent: msg }));
          flashHoloCallout(msg.slice(0, 26).toUpperCase(), '#FF5422', 1600);
          setParallaxMode('off');
          setParallaxSensorLabel('');
          setHeadOffset(null);
        },
      );
    parallaxRef.current = tracker;
    const ok = await tracker.start(targetMode);
    if (ok) {
      setParallaxMode(targetMode);
      setParallaxSensorLabel(targetMode === 'tilt' ? 'GYRO / MOUSE TILT' : 'CAMERA HEAD');
      flashHoloCallout(
        targetMode === 'tilt' ? 'PARALLAX: TILT ON' : 'PARALLAX: CAMERA ON',
        '#2FC27B',
        1200,
      );
    } else {
      setParallaxMode('off');
      setParallaxSensorLabel('');
      setHeadOffset(null);
    }
  }, [flashHoloCallout, mirrorMode, parallaxMode]);

  const handleSummonRef = useRef(handleSummon);
  handleSummonRef.current = handleSummon;
  const sendMsgRef = useRef(sendMsg);
  sendMsgRef.current = sendMsg;

  useEffect(() => {
    const onExternalPose = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ x: number; y: number; hudMode?: HudParallaxMode } | null>
      ).detail;
      if (!detail) {
        setParallaxMode('off');
        setParallaxSensorLabel('');
        setHeadOffset(null);
      } else {
        setParallaxMode('camera');
        setParallaxSensorLabel('EXTERNAL POSE');
        setHeadOffset({ x: detail.x, y: detail.y });
        if (detail.hudMode) setHudParallaxMode(detail.hudMode);
      }
    };
    const onExternalInspect = (ev: Event) => {
      const detail = (ev as CustomEvent<{ flipped?: boolean; scroll?: number } | null>).detail;
      if (!detail) return;
      if (typeof detail.flipped === 'boolean') setCardFlipped(detail.flipped);
      if (typeof detail.scroll === 'number') {
        setInspectScroll(Math.max(0, Math.min(1, detail.scroll)));
      }
    };
    const onExternalSummon = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ player: PlayerId; card: ActiveCard; scanFlash?: boolean } | null>
      ).detail;
      if (!detail?.card) return;
      if (detail.scanFlash) {
        setShowScanFlash(true);
        window.setTimeout(() => setShowScanFlash(false), 240);
      }
      handleSummonRef.current(detail.player, detail.card, true);
    };
    const onExternalReset = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ p1Card: ActiveCard | null; p2Card: ActiveCard | null } | null>
      ).detail;
      if (!detail) return;
      const g = getGameById(duelRef.current.gameId);
      const startLife =
        (duelRef.current.variant && g.lifeVariants?.[duelRef.current.variant]) || g.startingLife;
      const fieldP1 = detail.p1Card
        ? [
            {
              instanceId: 'reset-p1-0',
              zone: 'monster' as const,
              card: detail.p1Card,
              position: 'attack' as const,
              summonedOnTurn: 1,
            },
          ]
        : [];
      const fieldP2 = detail.p2Card
        ? [
            {
              instanceId: 'reset-p2-0',
              zone: 'monster' as const,
              card: detail.p2Card,
              position: 'attack' as const,
              summonedOnTurn: 1,
            },
          ]
        : [];
      const next: DuelState = {
        ...createInitialState(g.id, duelRef.current.variant),
        phase: detail.p1Card || detail.p2Card ? 'SUMMONED' : 'IDLE',
        turn: 'p1',
        turnNumber: 1,
        step: 'MAIN',
        life: { p1: startLife, p2: startLife },
        activeCard: { p1: detail.p1Card, p2: detail.p2Card },
        field: { p1: fieldP1, p2: fieldP2 },
        selectedSlot: {
          p1: fieldP1[0]?.instanceId ?? null,
          p2: fieldP2[0]?.instanceId ?? null,
        },
        casualMode: Boolean(duelRef.current.casualMode),
        winner: null,
        lastEvent: detail.p1Card ? `${detail.p1Card.name} ready` : 'STANDBY — SCAN OR SUMMON',
      };
      setHoloCallout(null);
      setUndoStack([]);
      setCardFlipped(false);
      setInspectScroll(0);
      setInspectSide('self');
      setLocalInspectId(null);
      setViewScope('field');
      setGyIndex(0);
      setClashTargetId(null);
      setPrivatePeek(null);
      lastWinnerPromptedRef.current = null;
      setDuel(next);
      sendMsgRef.current({ type: 'STATE_SYNC', state: next });
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (view !== 'arena') return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (holoScreenRef.current !== 'duel') {
        if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          holoDialRef.current?.(1);
        } else if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          holoDialRef.current?.(-1);
        } else if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          holoConfirmRef.current?.();
        } else if (ev.key === 'Backspace' || ev.key === 'Escape') {
          ev.preventDefault();
          if (holoScreenRef.current === 'holo-library' && galleryMenuOpenRef.current) {
            closeGalleryMenus();
          } else {
            holoBackRef.current?.();
          }
        } else if (ev.key === 'f' || ev.key === 'F') {
          holoFlipRef.current?.();
        } else if (cardFlippedRef.current && ev.key === 'ArrowDown') {
          ev.preventDefault();
          setInspectScroll((s) => Math.max(0, Math.min(1, s + 0.18)));
        } else if (cardFlippedRef.current && ev.key === 'ArrowUp') {
          ev.preventDefault();
          setInspectScroll((s) => Math.max(0, Math.min(1, s - 0.18)));
        }
        return;
      }
      if (virtualHandOpenRef.current) {
        const len = virtualHandRef.current.length;
        if (ev.key === 'ArrowRight' && len > 0) {
          ev.preventDefault();
          playDialTick();
          setHandCardFlipped(false);
          setSelectedHandIdx((cur) => ((cur ?? 0) + 1) % len);
        } else if (ev.key === 'ArrowLeft' && len > 0) {
          ev.preventDefault();
          playDialTick();
          setHandCardFlipped(false);
          setSelectedHandIdx((cur) => ((cur ?? 0) - 1 + len) % len);
        } else if (ev.key === 'f' || ev.key === 'F') {
          ev.preventDefault();
          playCardFlip();
          setHandCardFlipped((f) => !f);
        } else if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          const idx = selectedHandIdxRef.current;
          if (idx !== null && idx < len) playFromVirtualHandRef.current?.(idx, 'summon');
        } else if (ev.key === 'Escape' || ev.key === 'Backspace' || ev.key === 'h' || ev.key === 'H') {
          ev.preventDefault();
          playKeyClick();
          setVirtualHandOpen(false);
        }
        return;
      }
      if (ev.key === 'Escape' && handheldPopoverOpenRef.current) {
        ev.preventDefault();
        closeHandheldPopovers();
        return;
      }
      if (ev.key === 'h' || ev.key === 'H') {
        playKeyClick();
        setVirtualHandOpen(true);
        return;
      }
      if (ev.key === 'f' || ev.key === 'F') {
        playCardFlip();
        setCardFlipped((prev) => !prev);
        setInspectScroll(0);
      } else if (ev.key === 's' || ev.key === 'S') {
        void handleQuickGlassScan();
      } else if (ev.key === 'ArrowRight') {
        handleCarouselStep(1);
      } else if (ev.key === 'ArrowLeft') {
        handleCarouselStep(-1);
      } else if (ev.key === 'Escape' && clashTargetIdRef.current) {
        setClashTargetId(null);
      } else if (cardFlippedRef.current && ev.key === 'ArrowDown') {
        ev.preventDefault();
        setInspectScroll((s) => Math.max(0, Math.min(1, s + 0.18)));
      } else if (cardFlippedRef.current && ev.key === 'ArrowUp') {
        ev.preventDefault();
        setInspectScroll((s) => Math.max(0, Math.min(1, s - 0.18)));
      }
    };
    window.addEventListener('tcgfield:set-head-offset', onExternalPose);
    window.addEventListener('tcgfield:set-inspect', onExternalInspect);
    window.addEventListener('tcgfield:summon-card', onExternalSummon);
    window.addEventListener('tcgfield:reset-demo', onExternalReset);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('tcgfield:set-head-offset', onExternalPose);
      window.removeEventListener('tcgfield:set-inspect', onExternalInspect);
      window.removeEventListener('tcgfield:summon-card', onExternalSummon);
      window.removeEventListener('tcgfield:reset-demo', onExternalReset);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [view]);

  // Disconnect transport & parallax strictly on true app unmount (never on lobby <-> arena switch!)
  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current !== null) window.clearTimeout(singleTapTimerRef.current);
      transportRef.current?.disconnect();
      parallaxRef.current?.stop();
    };
  }, []);

  const activeMyFieldCard = useMemo(
    () =>
      (duel.field?.[player] ?? []).find((f) => f.instanceId === duel.selectedSlot?.[player]) ??
      (duel.field?.[player] ?? [])[0] ??
      null,
    [duel.field, duel.selectedSlot, player],
  );

  const activeOppFieldCard = useMemo(
    () =>
      (duel.field?.[enemyId] ?? []).find((f) => f.instanceId === (localInspectId ?? duel.targetSlot?.[player] ?? duel.selectedSlot?.[enemyId])) ??
      (duel.field?.[enemyId] ?? [])[0] ??
      null,
    [duel.field, duel.selectedSlot, duel.targetSlot, enemyId, localInspectId, player],
  );

  const gyList = useMemo(
    () =>
      viewScope === 'my-gy'
        ? (duel.graveyard?.[player] ?? [])
        : viewScope === 'opp-gy'
          ? (duel.graveyard?.[enemyId] ?? [])
          : [],
    [duel.graveyard, enemyId, player, viewScope],
  );

  const gyCurrentCard = gyList.length > 0 ? gyList[Math.min(gyIndex, gyList.length - 1)] : null;

  const clashPreviewObj = useMemo(() => {
    if (!clashTargetId) return null;
    return previewCombatOutcome(duel, game, player, activeMyFieldCard?.instanceId, clashTargetId);
  }, [activeMyFieldCard?.instanceId, clashTargetId, duel, game, player]);

  const clashVisualSpec = useMemo<ClashVisualSpec | null>(() => {
    if (!clashPreviewObj || !clashPreviewObj.defender) return null;
    return {
      oppCard: clashPreviewObj.defenderFaceDown
        ? { id: 'hidden-clash', name: 'Set Card', stats: {}, source: 'custom' }
        : clashPreviewObj.defender.card,
      oppFaceDown: clashPreviewObj.defenderFaceDown,
      oppPosition: clashPreviewObj.defender.position,
      outcomeLabel: clashPreviewObj.outcomeLabel,
      outcomeTone: clashPreviewObj.outcomeTone,
    };
  }, [clashPreviewObj]);

  const focusFieldCardById = useCallback(
    (instanceId: string) => {
      const curField = duelRef.current.field;
      const inMy = (curField?.[player] ?? []).some((fc) => fc.instanceId === instanceId);
      if (inMy) {
        playDialTick();
        setClashTargetId(null);
        setPrivatePeek(null);
        setInspectSide('self');
        setLocalInspectId(null);
        setCardFlipped(false);
        setInspectScroll(0);
        setDuel((prev) => {
          const next: DuelState = {
            ...prev,
            selectedSlot: {
              p1: prev.selectedSlot?.p1 ?? null,
              p2: prev.selectedSlot?.p2 ?? null,
              [player]: instanceId,
            },
          };
          sendMsg({ type: 'STATE_SYNC', state: next });
          return next;
        });
        return true;
      }
      const inOpp = (curField?.[enemyId] ?? []).some((fc) => fc.instanceId === instanceId);
      if (inOpp) {
        playDialTick();
        setClashTargetId(null);
        setPrivatePeek(null);
        setInspectSide('enemy');
        setLocalInspectId(instanceId);
        setCardFlipped(false);
        setInspectScroll(0);
        return true;
      }
      return false;
    },
    [enemyId, player, sendMsg],
  );

  const stageActiveCard = useMemo<ActiveCard | null>(() => {
    if (privatePeek && privatePeek.expiresAt > Date.now()) return privatePeek.card;
    if (clashVisualSpec && activeMyFieldCard) return activeMyFieldCard.card;
    if (viewScope === 'my-gy' || viewScope === 'opp-gy') return gyCurrentCard;
    return myCard;
  }, [activeMyFieldCard, clashVisualSpec, gyCurrentCard, myCard, privatePeek, viewScope]);

  const stageFaceDown =
    privatePeek && privatePeek.expiresAt > Date.now()
      ? false
      : clashVisualSpec
        ? Boolean(activeMyFieldCard?.faceDown)
        : viewScope === 'my-gy' || viewScope === 'opp-gy'
          ? false
          : seatDisplay.faceDown;

  // Multi-card 3D battlefield spec (all non-focused cards on the active side rendered in 3D space)
  const fieldBoardSpec = useMemo<HoloFieldCardSpec[] | null>(() => {
    if (
      holoScreen !== 'duel' ||
      viewScope !== 'field' ||
      clashVisualSpec ||
      (privatePeek && privatePeek.expiresAt > Date.now())
    ) {
      return null;
    }
    const viewingOpp = seatDisplay.viewingOpponent || inspectSide === 'enemy';
    const sideList = viewingOpp ? oppField : myField;
    if (sideList.length <= 1) return null;

    const heroId = seatDisplay.fieldCard?.instanceId ?? (viewingOpp ? activeOppFieldCard?.instanceId : activeMyFieldCard?.instanceId);
    const others = sideList.filter((fc) => fc.instanceId !== heroId);
    if (others.length === 0) return null;

    const isMtgLandFc = (fc: (typeof others)[number]) =>
      game.id === 'mtg' &&
      (/\bland\b/i.test(fc.card.type ?? '') || /\bland\b/i.test(String(fc.card.stats?.typeLine ?? '')));

    const toSpec = (fc: (typeof others)[number], override?: Partial<HoloFieldCardSpec>): HoloFieldCardSpec => {
      const hidden = Boolean(fc.faceDown) || (viewingOpp && game.id === 'playing-cards' && duel.variant === 'blackjack' && !duel.blackjackRevealed);
      const isBackrow = fc.zone === 'spell-trap' || fc.zone === 'bench';
      let badgeLabel: string | undefined;
      let badgeColor: string | undefined;

      if (hidden) {
        badgeLabel = 'SET';
        badgeColor = '#E5A93B';
      } else if (game.id === 'yugioh' && fc.position === 'defense') {
        badgeLabel = 'DEF';
        badgeColor = '#38BDF8';
      } else if (game.id === 'mtg' && fc.tapped) {
        badgeLabel = 'TAP';
        badgeColor = '#E5A93B';
      } else if (game.id === 'mtg' && (fc.counters ?? 0) > 0) {
        badgeLabel = `+${fc.counters}/+${fc.counters}`;
        badgeColor = '#2FC27B';
      } else if (game.id === 'pokemon' && (fc.attachedEnergy ?? 0) > 0) {
        badgeLabel = `⚡${fc.attachedEnergy}`;
        badgeColor = '#FACC15';
      } else if (game.id === 'pokemon' && fc.zone === 'bench') {
        badgeLabel = 'BENCH';
        badgeColor = '#38BDF8';
      }

      return {
        instanceId: fc.instanceId,
        card: hidden ? { id: `hidden-${fc.instanceId}`, name: 'Set Card', stats: {}, source: 'custom' } : fc.card,
        position: fc.position,
        faceDown: hidden,
        tapped: Boolean(fc.tapped),
        backrow: isBackrow,
        badgeLabel,
        badgeColor,
        ownedNfc: Boolean(fc.card.nfcUid),
        ...override,
      };
    };

    if (game.id === 'mtg') {
      const nonLands = others.filter((fc) => !isMtgLandFc(fc));
      const lands = others.filter((fc) => isMtgLandFc(fc));
      const specs = nonLands.map((fc) => toSpec(fc, { backrow: false }));
      if (lands.length > 0) {
        const topLand = lands[lands.length - 1];
        specs.push(
          toSpec(topLand, {
            backrow: true,
            tapped: lands.every((l) => Boolean(l.tapped)),
            badgeLabel: lands.length > 1 ? `×${lands.length} LAND` : 'LAND',
            badgeColor: '#2FC27B',
          }),
        );
      }
      return specs;
    }

    return others.map((fc) => toSpec(fc));
  }, [
    activeMyFieldCard?.instanceId,
    activeOppFieldCard?.instanceId,
    clashVisualSpec,
    duel.blackjackRevealed,
    duel.variant,
    game.id,
    holoScreen,
    inspectSide,
    myField,
    oppField,
    privatePeek,
    seatDisplay.fieldCard?.instanceId,
    seatDisplay.viewingOpponent,
    viewScope,
  ]);

  const stageScopeTint =
    privatePeek && privatePeek.expiresAt > Date.now()
      ? '#38BDF8'
      : viewScope === 'my-gy' || viewScope === 'opp-gy'
        ? '#A855F7'
        : viewScope === 'stat-edit'
          ? '#2FC27B'
          : !clashVisualSpec && duel.turn === enemyId
            ? '#FF5422'
            : !clashVisualSpec && seatDisplay.viewingOpponent
              ? '#E5A93B'
              : !clashVisualSpec && holoScreen === 'duel'
                ? '#38BDF8'
                : undefined;

  // Auto-swap view to opponent's side on opponent's turn (strictly masking face-down cards & hand),
  // and auto-return to your own side + run your 1-card Draw Phase when your turn begins on Turn 2+.
  const prevDuelTurnRef = useRef<PlayerId>(duel.turn);
  useEffect(() => {
    if (holoScreen !== 'duel') {
      prevDuelTurnRef.current = duel.turn;
      lastAutoDrawTurnRef.current = duel.turnNumber ?? 1;
      return;
    }
    if (prevDuelTurnRef.current !== duel.turn) {
      prevDuelTurnRef.current = duel.turn;
      setClashTargetId(null);
      setCardFlipped(false);
      setInspectScroll(0);
      setLocalInspectId(null);
      setViewScope('field');
      setConfirmPassWithoutPlay(false);
      setEndTurnDiscardPending(false);
      setPendingTribute(null);
      setPendingGyTarget(null);
      if (duel.turn === enemyId) {
        setInspectSide('enemy');
        setCardSheetOpen(false);
        setVirtualHandOpen(false);
      } else {
        setInspectSide('self');
        const curTurnNum = duel.turnNumber ?? 1;
        if (
          curTurnNum > 1 &&
          lastAutoDrawTurnRef.current !== curTurnNum &&
          game.cardSource.type !== 'playing-cards' &&
          virtualPileRef.current.length > 0 &&
          (duelRef.current.drawsThisTurn?.[player] ?? 0) === 0
        ) {
          lastAutoDrawTurnRef.current = curTurnNum;
          const [drawn, ...rest] = virtualPileRef.current;
          if (drawn) {
            setVirtualPile(rest);
            setVirtualHand((h) => [...h, drawn]);
            setDuel((prev) => {
              const next: DuelState = {
                ...prev,
                drawsThisTurn: {
                  p1: (prev.drawsThisTurn?.p1 ?? 0) + (player === 'p1' ? 1 : 0),
                  p2: (prev.drawsThisTurn?.p2 ?? 0) + (player === 'p2' ? 1 : 0),
                },
              };
              sendMsg({ type: 'STATE_SYNC', state: next });
              return next;
            });
            playDialTick();
            flashHoloCallout(`DRAW PHASE · +1 ${drawn.name.slice(0, 16).toUpperCase()}`, '#38BDF8', 1500);
          }
        }
      }
    }
  }, [duel.turn, duel.turnNumber, enemyId, flashHoloCallout, game.cardSource.type, holoScreen, player, sendMsg]);

  // While watching opponent's turn, keep hero spotlight tracking their newest played card
  const oppSelectedSlotId = duel.selectedSlot?.[enemyId] ?? null;
  useEffect(() => {
    if (holoScreen === 'duel' && duel.turn === enemyId && inspectSide === 'enemy') {
      setLocalInspectId(null);
      setCardFlipped(false);
    }
  }, [duel.turn, enemyId, holoScreen, inspectSide, oppSelectedSlotId]);

  const stageStatMods = useMemo(() => {
    const fc =
      clashVisualSpec || viewScope === 'stat-edit'
        ? activeMyFieldCard
        : seatDisplay.fieldCard;
    if (!fc || (!fc.atkMod && !fc.defMod)) return null;
    return { atkMod: fc.atkMod, defMod: fc.defMod };
  }, [activeMyFieldCard, clashVisualSpec, seatDisplay.fieldCard, viewScope]);

  // Reset 60 s turn shot clock on turn change & tick active timer every 1 s
  useEffect(() => {
    if (timerMode === 'turn-60s') setTimerRemainingSec(60);
  }, [duel.turn, duel.turnNumber, timerMode]);

  useEffect(() => {
    if (view !== 'arena' || holoScreen !== 'duel' || timerMode === 'off' || duel.winner) return;
    const id = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          if (prev === 1) {
            playTimerTick();
            flashHoloCallout('TIME UP', '#FF5422', 1800);
          }
          return 0;
        }
        const next = prev - 1;
        if (next <= 15) playTimerTick();
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [duel.winner, flashHoloCallout, holoScreen, timerMode, view]);

  const formattedTimer = `${Math.floor(timerRemainingSec / 60)}:${String(timerRemainingSec % 60).padStart(2, '0')}`;

  const holoHudData = useMemo<HoloHudData>(() => {
    const shortBigTag = (
      card: ActiveCard | null | undefined,
      fc?: { atkMod?: number; defMod?: number; counters?: number } | null,
    ): { text?: string; color?: string } => {
      if (!card) return {};
      if (game.cardSource.type === 'playing-cards') {
        const rank = String(card.stats.rank ?? '').trim();
        const suit = String(card.stats.suit ?? '').trim().slice(0, 1);
        return { text: `${rank} ${suit}`.trim() || undefined };
      }
      if (game.id === 'yugioh') {
        const ygoKind = getYgoSpellTrapKind(card);
        if (ygoKind === 'normal-spell' || ygoKind === 'continuous-spell') {
          return { text: 'SPELL', color: '#2FC27B' };
        }
        if (ygoKind === 'normal-trap' || ygoKind === 'continuous-trap') {
          return { text: 'TRAP', color: '#EC4899' };
        }
      } else if (game.id === 'mtg') {
        const mClass = extractCardMechanics('mtg', card).cardClass;
        if (mClass === 'land') return { text: 'LAND', color: '#2FC27B' };
        if (mClass === 'instant') return { text: 'SPELL', color: '#38BDF8' };
      } else if (game.id === 'pokemon') {
        if (isPkmnTrainerCard(card)) return { text: 'TRAINER', color: '#38BDF8' };
        if (isPkmnEnergyCard(card)) return { text: 'ENERGY', color: '#FACC15' };
      }
      const primaryKey = game.statFields[0]?.key;
      const primaryVal = primaryKey ? card.stats[primaryKey] : undefined;
      if (primaryVal !== undefined && primaryVal !== null && primaryVal !== '' && String(primaryVal) !== '-') {
        if (fc && (fc.atkMod || fc.counters || /dark magician girl/i.test(card.name)) && (primaryKey === 'atk' || primaryKey === 'power')) {
          const eff = getEffectiveStats(
            {
              instanceId: '',
              zone: 'monster',
              card,
              position: 'attack',
              summonedOnTurn: 1,
              atkMod: fc.atkMod,
              defMod: fc.defMod,
              counters: fc.counters,
            },
            duel,
          );
          const modTotal = eff.atkMod + (fc.counters ?? 0);
          return {
            text: `${game.statFields[0].label} ${eff.atk}`.slice(0, 14),
            color: modTotal > 0 ? '#2FC27B' : modTotal < 0 ? '#FF5422' : undefined,
          };
        }
        return { text: `${game.statFields[0].label} ${String(primaryVal)}`.slice(0, 14) };
      }
      return { text: card.name.slice(0, 14) };
    };

    const maxLife =
      (duel.variant && game.lifeVariants?.[duel.variant]) || game.startingLife;

    const activeReactionOpt =
      reactionOptions.length > 0
        ? reactionOptions[Math.min(reactionChoiceIdx, reactionOptions.length - 1)]
        : null;

    const chainCount = duel.chainStack?.length ?? 0;

    const isMyTurn = duel.turn === player;
    const oppTurnLabel = botActive ? `BOT TURN (${BOT_DIFFICULTY_META[botDifficulty].label})` : "OPPONENT'S TURN";

    let bannerText: string | undefined;
    let bannerColor: string | undefined;
    if (duel.winner) {
      bannerText = duel.winner === 'draw' ? 'DRAW' : `${duel.winner.toUpperCase()} VICTORY`;
      bannerColor = '#FF5422';
    } else if (activeReactionOpt) {
      bannerText = activeReactionOpt.label;
      bannerColor = '#E5A93B';
    } else if (clashPreviewObj) {
      bannerText = clashPreviewObj.outcomeLabel;
      bannerColor =
        clashPreviewObj.outcomeTone === 'win'
          ? '#2FC27B'
          : clashPreviewObj.outcomeTone === 'loss'
            ? '#FF5422'
            : '#E5A93B';
    } else if (holoCallout) {
      bannerText = holoCallout.text;
      bannerColor = holoCallout.color;
    } else if (privatePeek && privatePeek.expiresAt > Date.now()) {
      bannerText = 'PRIVATE PEEK';
      bannerColor = '#38BDF8';
    } else if (viewScope === 'my-gy') {
      bannerText = gyList.length > 0 ? `YOUR GY ${Math.min(gyIndex, gyList.length - 1) + 1}/${gyList.length}` : 'YOUR GY EMPTY';
      bannerColor = '#A855F7';
    } else if (viewScope === 'opp-gy') {
      bannerText = gyList.length > 0 ? `OPP GY ${Math.min(gyIndex, gyList.length - 1) + 1}/${gyList.length}` : 'OPP GY EMPTY';
      bannerColor = '#A855F7';
    } else if (viewScope === 'stat-edit') {
      bannerText = 'ATK EDIT · TURN DIAL';
      bannerColor = '#2FC27B';
    } else if (chainCount > 0) {
      bannerText = `CHAIN ${chainCount}`;
      bannerColor = '#E5A93B';
    } else if (!isMyTurn) {
      bannerText = seatDisplay.faceDown ? `${oppTurnLabel} · SET CARD` : oppTurnLabel;
      bannerColor = '#FF5422';
    } else if (seatDisplay.viewingOpponent) {
      bannerText = seatDisplay.faceDown ? 'YOUR TURN · OPP SET' : 'YOUR TURN · OPP FIELD';
      bannerColor = '#E5A93B';
    } else if (seatDisplay.badgeText) {
      bannerText = `YOUR TURN · ${seatDisplay.badgeText}`;
      bannerColor = '#38BDF8';
    } else if (game.id === 'mtg' && (duel.commanderDamage?.[player] ?? 0) >= 15) {
      bannerText = `CMDR DMG ${duel.commanderDamage?.[player] ?? 0}/21`;
      bannerColor = '#FF5422';
    } else if (timerMode !== 'off' && timerRemainingSec > 0 && timerRemainingSec <= 15) {
      bannerText = `TIME ${formattedTimer}`;
      bannerColor = '#FF5422';
    } else if (duel.phase === 'SCANNING') {
      bannerText = 'SCANNING';
      bannerColor = '#22FF99';
    } else {
      bannerText = `YOUR TURN · ${duel.step}`;
      bannerColor = '#38BDF8';
    }

    const oppVisibleCard =
      duel.field?.[enemyId]?.find((f) => f.instanceId === (localInspectId ?? duel.selectedSlot?.[enemyId]))?.faceDown ||
      (game.id === 'playing-cards' && duel.variant === 'blackjack' && !duel.blackjackRevealed)
        ? null
        : (activeOppFieldCard?.card ?? oppCard);

    const youTagObj =
      clashVisualSpec && activeMyFieldCard
        ? shortBigTag(activeMyFieldCard.card, activeMyFieldCard)
        : activeMyFieldCard?.faceDown
          ? { text: 'SET CARD' }
          : shortBigTag(activeMyFieldCard?.card, activeMyFieldCard);

    const oppTagObj =
      clashPreviewObj?.defenderFaceDown
        ? { text: 'SET ???', color: '#E5A93B' }
        : shortBigTag(
            clashPreviewObj?.defender ? clashPreviewObj.defender.card : oppVisibleCard,
            clashPreviewObj?.defender ?? activeOppFieldCard,
          );

    return {
      youLife: duel.life[player],
      youDelta: deltaFlash[player]?.delta ?? null,
      youTag: youTagObj.text,
      youTagColor: youTagObj.color,
      youTurn: duel.turn === player,
      oppLife: duel.life[enemyId],
      oppDelta: deltaFlash[enemyId]?.delta ?? null,
      oppTag: oppTagObj.text,
      oppTagColor: oppTagObj.color,
      oppTurn: duel.turn === enemyId,
      lifeLabel: game.lifeLabel,
      maxLife,
      lowerIsBetter: game.id === 'pokemon',
      bannerText,
      bannerColor,
      accentHex: stageScopeTint ?? (seatDisplay.faceDown ? '#E5A93B' : (stageActiveCard?.accentColor ?? game.vfxTheme.primary ?? '#FF5422')),
    };
  }, [activeMyFieldCard, activeOppFieldCard, botActive, botDifficulty, clashPreviewObj, clashVisualSpec, deltaFlash, duel.blackjackRevealed, duel.chainStack?.length, duel.commanderDamage, duel.field, duel.life, duel.phase, duel.selectedSlot, duel.step, duel.turn, duel.variant, duel.winner, enemyId, formattedTimer, game.cardSource.type, game.id, game.lifeLabel, game.lifeVariants, game.startingLife, game.statFields, game.vfxTheme.primary, gyIndex, gyList.length, holoCallout, localInspectId, myCard, oppCard, player, privatePeek, reactionChoiceIdx, reactionOptions, seatDisplay.badgeText, seatDisplay.faceDown, seatDisplay.fieldCard, seatDisplay.viewingOpponent, stageActiveCard?.accentColor, stageScopeTint, timerMode, timerRemainingSec, viewScope]);

  const cycleHudParallaxMode = useCallback(() => {
    playKeyClick();
    setHudParallaxMode((m) => (m === 'track' ? 'fixed' : m === 'fixed' ? 'flat' : 'track'));
  }, []);

  // -------------------------------------------------------------------------
  // In-Game 3D Floating Bobbing Card Gallery (Catalog / Collection / Decks)
  // -------------------------------------------------------------------------
  const LIB_FILTERS = useMemo(() => ['all', 'yugioh', 'mtg', 'pokemon', 'nfc'] as const, []);
  const libFilterKey = LIB_FILTERS[libFilterIdx % LIB_FILTERS.length];
  const holoLibCards = useMemo<LibraryCard[]>(() => {
    const base =
      libFilterKey === 'all'
        ? libraryCards
        : libFilterKey === 'nfc'
          ? libraryCards.filter((c) => c.nfcUids.length > 0)
          : libraryCards.filter((c) => c.gameId === libFilterKey);
    return base;
  }, [libFilterKey, libraryCards]);

  // Reset gallery filters & pagination cleanly when switching game cartridges
  const prevGalleryGameIdRef = useRef(game.id);
  useEffect(() => {
    if (prevGalleryGameIdRef.current !== game.id) {
      prevGalleryGameIdRef.current = game.id;
      setGalleryFilters(createDefaultCatalogFilters(game.cardSource.type));
      setGalleryCatalogCards([]);
      setGalleryCatalogTotal(null);
      setGalleryPage(1);
      setGalleryHasMore(false);
      setGalleryNote(null);
      resetGalleryScroll(0);
      setCardFlipped(false);
      setInspectScroll(0);
      setGalleryDeckId('');
    }
  }, [game.cardSource.type, game.id, resetGalleryScroll]);

  // Debounced live API fetch for the in-game 3D Catalog
  useEffect(() => {
    if (holoScreen !== 'holo-library' || gallerySource !== 'catalog') return;
    const ac = new AbortController();
    const timer = window.setTimeout(() => {
      setGalleryLoading(true);
      setGalleryNote(null);
      void fetchCatalogPage(game, galleryFilters, galleryPage, ac.signal)
        .then((res) => {
          if (ac.signal.aborted) return;
          setGalleryCatalogCards((prev) => {
            if (galleryPage === 1) return res.cards;
            const seen = new Set(prev.map((c) => c.id));
            return [...prev, ...res.cards.filter((c) => !seen.has(c.id))];
          });
          setGalleryCatalogTotal(res.total);
          setGalleryHasMore(res.hasMore);
          setGalleryNote(res.note ?? null);
        })
        .catch((err) => {
          if (ac.signal.aborted || (err as Error)?.name === 'AbortError') return;
          setGalleryNote('Catalog unreachable — retry or check connection.');
        })
        .finally(() => {
          if (!ac.signal.aborted) setGalleryLoading(false);
        });
    }, galleryPage === 1 ? 240 : 0);
    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [galleryFilters, galleryPage, gallerySource, game, holoScreen]);

  const activeGalleryDeck = useMemo(() => {
    if (galleryDeckId) {
      const hit =
        virtualDecks.find((d) => d.id === galleryDeckId && d.gameId === game.id) ??
        getStarterDeckById(galleryDeckId);
      if (hit && hit.gameId === game.id) return hit;
    }
    return (
      (activeDeck?.gameId === game.id ? activeDeck : null) ??
      decksForSelectedGame[0] ??
      starterDecksForSelectedGame[0] ??
      null
    );
  }, [activeDeck, decksForSelectedGame, galleryDeckId, game.id, starterDecksForSelectedGame, virtualDecks]);

  const galleryDeckCountMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeGalleryDeck) return map;
    for (const e of activeGalleryDeck.entries) {
      map.set(e.cardId, e.count);
      if (e.externalCardId) map.set(e.externalCardId, e.count);
      map.set(e.name.toLowerCase(), e.count);
    }
    return map;
  }, [activeGalleryDeck]);

  const galleryItems = useMemo<HoloGalleryItem[]>(() => {
    const q = galleryFilters.query.trim().toLowerCase();
    if (gallerySource === 'catalog') {
      return galleryCatalogCards.map((c) => {
        const ownedHit = findOwnedLibraryCard(ownedLookup, game.id, c.id, c.name);
        const cnt =
          galleryDeckCountMap.get(`${game.id}:${c.id}`) ??
          galleryDeckCountMap.get(c.id) ??
          galleryDeckCountMap.get(c.name.toLowerCase()) ??
          0;
        const card: ActiveCard = {
          id: c.id,
          name: c.name,
          type: c.type,
          imageUrl: c.imageUrl,
          stats: c.stats,
          effect: c.effect,
          accentColor: c.accentColor ?? game.vfxTheme.primary,
          nfcUid: ownedHit?.nfcUids[0] ?? c.nfcUid,
          model3d: c.model3d,
          effects: c.effects,
          source: c.source,
        };
        return {
          id: c.id,
          card,
          ownedNfc: Boolean(ownedHit || c.nfcUid),
          ownedCount: ownedHit?.nfcUids.length ?? (c.nfcUid ? 1 : 0),
          deckCount: cnt,
        };
      });
    }

    if (gallerySource === 'collection') {
      return libraryCards
        .filter((c) => c.gameId === game.id)
        .filter((c) => !collectionNfcOnly || c.nfcUids.length > 0)
        .filter(
          (c) =>
            !q ||
            c.name.toLowerCase().includes(q) ||
            (c.effect?.toLowerCase().includes(q) ?? false),
        )
        .map((c) => {
          const card = toActiveCard(c);
          const cnt =
            galleryDeckCountMap.get(c.id) ??
            galleryDeckCountMap.get(c.externalCardId ?? '') ??
            galleryDeckCountMap.get(c.name.toLowerCase()) ??
            0;
          return {
            id: c.id,
            card,
            ownedNfc: c.nfcUids.length > 0,
            ownedCount: c.nfcUids.length,
            deckCount: cnt,
          };
        });
    }

    // 'decks'
    if (!activeGalleryDeck) return [];
    return activeGalleryDeck.entries
      .filter((e) => !q || e.name.toLowerCase().includes(q))
      .map((e) => {
        const ownedHit = findOwnedLibraryCard(ownedLookup, game.id, e.cardId, e.name);
        const card: ActiveCard = {
          id: e.externalCardId ?? e.cardId,
          name: e.name,
          type: e.type,
          imageUrl: e.imageUrl ?? ownedHit?.imageUrl,
          scanThumbUrl: ownedHit?.scanThumbUrl,
          stats: e.stats,
          effect: e.effect ?? ownedHit?.effect,
          accentColor: e.accentColor ?? ownedHit?.accentColor ?? game.vfxTheme.primary,
          nfcUid: ownedHit?.nfcUids[0],
          model3d: ownedHit?.model3d,
          effects: ownedHit?.effects,
          source: ownedHit ? ownedHit.source : 'api',
        };
        return {
          id: e.cardId,
          card,
          ownedNfc: Boolean(ownedHit),
          ownedCount: ownedHit?.nfcUids.length ?? 0,
          deckCount: e.count,
        };
      });
  }, [
    activeGalleryDeck,
    galleryCatalogCards,
    galleryDeckCountMap,
    galleryFilters.query,
    gallerySource,
    game.id,
    game.vfxTheme.primary,
    libraryCards,
    ownedLookup,
  ]);

  const safeGalleryIdx =
    galleryItems.length > 0 ? Math.max(0, Math.min(galleryItems.length - 1, libGalleryIndex)) : 0;
  const galleryTrueTotal =
    gallerySource !== 'catalog'
      ? galleryItems.length
      : galleryCatalogTotal !== null
        ? galleryCatalogTotal
        : !galleryHasMore
          ? galleryItems.length
          : null;
  const galleryCountLabel =
    galleryItems.length === 0
      ? '0'
      : galleryTrueTotal !== null
        ? `${safeGalleryIdx + 1}/${galleryTrueTotal.toLocaleString()}`
        : `#${safeGalleryIdx + 1}`;
  const activeGalleryItem = galleryItems.length > 0 ? galleryItems[safeGalleryIdx] : null;
  const activeHoloLibCard = useMemo<LibraryCard | null>(() => {
    if (!activeGalleryItem) {
      return holoLibCards.length > 0
        ? holoLibCards[Math.min(libGalleryIndex, holoLibCards.length - 1)]
        : null;
    }
    const existing = libraryCards.find(
      (c) =>
        c.gameId === game.id &&
        (c.externalCardId === activeGalleryItem.card.id ||
          c.id === activeGalleryItem.id ||
          c.name.toLowerCase() === activeGalleryItem.card.name.toLowerCase()),
    );
    if (existing) return existing;
    return {
      id: `${game.id}:${activeGalleryItem.card.id}`,
      gameId: game.id,
      apiSource: game.cardSource.type,
      externalCardId: activeGalleryItem.card.id,
      name: activeGalleryItem.card.name,
      type: activeGalleryItem.card.type,
      imageUrl: activeGalleryItem.card.imageUrl,
      stats: activeGalleryItem.card.stats,
      effect: activeGalleryItem.card.effect,
      accentColor: activeGalleryItem.card.accentColor,
      categories: [],
      nfcUids: activeGalleryItem.card.nfcUid ? [activeGalleryItem.card.nfcUid] : [],
      scanCount: 0,
      firstScannedAt: Date.now(),
      lastScannedAt: Date.now(),
      updatedAt: Date.now(),
      source: activeGalleryItem.card.source,
    };
  }, [activeGalleryItem, game.cardSource.type, game.id, holoLibCards, libGalleryIndex, libraryCards]);

  // Proactive catalog prefetch: stay ~14 cards ahead (and buffer page 2 immediately after page 1)
  useEffect(() => {
    if (
      holoScreen === 'holo-library' &&
      gallerySource === 'catalog' &&
      galleryHasMore &&
      !galleryLoading &&
      galleryCatalogCards.length > 0 &&
      (safeGalleryIdx >= galleryCatalogCards.length - 14 ||
        (galleryPage === 1 && galleryCatalogCards.length <= 24))
    ) {
      setGalleryPage((p) => p + 1);
    }
  }, [
    galleryCatalogCards.length,
    galleryHasMore,
    galleryLoading,
    galleryPage,
    gallerySource,
    holoScreen,
    safeGalleryIdx,
  ]);

  // Proactive TCGdex stat hydration for the focused Pokémon card + immediate neighbors (0, +1, +2, -1)
  const hydratedPokemonIdsRef = useRef<Set<string>>(new Set());
  const galleryItemsLatestRef = useRef<HoloGalleryItem[]>(galleryItems);
  galleryItemsLatestRef.current = galleryItems;
  useEffect(() => {
    if (
      holoScreen !== 'holo-library' ||
      gallerySource !== 'catalog' ||
      game.cardSource.type !== 'pokemontcg'
    ) {
      return;
    }
    const items = galleryItemsLatestRef.current;
    if (items.length === 0) return;
    const offsets = [0, 1, 2, -1];
    const toHydrate: ActiveCard[] = [];
    for (const off of offsets) {
      const idx = safeGalleryIdx + off;
      if (idx < 0 || idx >= items.length) continue;
      const c = items[idx].card;
      if (c.source === 'api' && c.stats?.hp === '-' && !hydratedPokemonIdsRef.current.has(c.id)) {
        hydratedPokemonIdsRef.current.add(c.id);
        toHydrate.push(c);
      }
    }
    if (toHydrate.length === 0) return;
    let cancelled = false;
    void Promise.all(toHydrate.map((c) => hydratePokemonCardDetail(c))).then((results) => {
      if (cancelled) return;
      const updates = new Map<string, ActiveCard>();
      results.forEach((hydrated, i) => {
        if (hydrated !== toHydrate[i]) updates.set(toHydrate[i].id, hydrated);
      });
      if (updates.size === 0) return;
      setGalleryCatalogCards((prev) =>
        prev.map((item) => {
          const h = updates.get(item.id);
          return h
            ? {
                ...item,
                type: h.type,
                stats: h.stats,
                effect: h.effect,
              }
            : item;
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [galleryItems.length, gallerySource, game.cardSource.type, holoScreen, safeGalleryIdx]);

  const handleGalleryDeckDelta = useCallback(
    async (delta: 1 | -1) => {
      if (!activeGalleryItem || game.cardSource.type === 'playing-cards') return;
      playKeyClick();
      let target = virtualDecks.find((d) => d.id === activeGalleryDeck?.id);
      if (!target) {
        if (delta < 0) return;
        const baseName = activeGalleryDeck
          ? `${activeGalleryDeck.name} (Custom)`
          : `${game.name} Deck`;
        if (activeGalleryDeck) {
          target = await createVirtualDeck(game.id, baseName, activeGalleryDeck.description);
          target = await saveVirtualDeck({
            ...target,
            entries: activeGalleryDeck.entries.map((e) => ({ ...e, stats: { ...e.stats } })),
          });
        } else {
          target = await createVirtualDeck(game.id, baseName);
        }
        setGalleryDeckId(target.id);
        setActiveDeckId(target.id);
      }
      const entry = toVirtualDeckEntry(game.id, activeGalleryItem.card);
      const nextEntries = upsertDeckEntryCount(
        target.entries,
        entry,
        delta,
        defaultMaxCopiesForGame(game.id),
      );
      const saved = await saveVirtualDeck({ ...target, entries: nextEntries });
      await refreshVirtualDecks();
      setActiveDeckId(saved.id);
      setGalleryDeckId(saved.id);
      const total = nextEntries.reduce((s, e) => s + e.count, 0);
      flashHoloCallout(
        delta > 0 ? `+1 DECK (${total})` : `-1 DECK (${total})`,
        delta > 0 ? '#A855F7' : '#FF5422',
        950,
      );
    },
    [activeGalleryDeck, activeGalleryItem, flashHoloCallout, game.cardSource.type, game.id, game.name, refreshVirtualDecks, virtualDecks],
  );

  const handleGallerySummonActive = useCallback(async () => {
    if (!activeGalleryItem) return;
    playSummon();
    let card = activeGalleryItem.card;
    if (game.cardSource.type === 'pokemontcg' && card.source === 'api' && card.stats?.hp === '-') {
      card = await hydratePokemonCardDetail(card);
    }
    setCardFlipped(false);
    setInspectScroll(0);
    setHoloScreen('duel');
    handleSummon(player, card);
  }, [activeGalleryItem, game.cardSource.type, handleSummon, player]);

  const updateGalleryFilters = useCallback(
    (patch: Partial<CatalogFilters>) => {
      setGalleryFilters((prev) => ({ ...prev, ...patch }));
      setGalleryPage(1);
      resetGalleryScroll(0);
      setCardFlipped(false);
      setInspectScroll(0);
    },
    [resetGalleryScroll],
  );

  const glideGalleryTo = useCallback(
    (idx: number) => {
      if (galleryItems.length === 0) return;
      const clamped = Math.max(0, Math.min(galleryItems.length - 1, idx));
      const m = galleryMotionRef.current;
      m.vel = 0;
      m.dragging = false;
      m.targetIndex = clamped;
      setCardFlipped(false);
      setInspectScroll(0);
    },
    [galleryItems.length],
  );

  const handleGalleryIndexChange = useCallback((idx: number) => {
    playDialTick();
    setLibGalleryIndex((prev) => {
      if (prev !== idx) {
        setCardFlipped(false);
        setInspectScroll(0);
      }
      return idx;
    });
  }, []);

  const collectionCountsByGame = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of libraryCards) {
      counts[c.gameId] = (counts[c.gameId] ?? 0) + 1;
    }
    return counts;
  }, [libraryCards]);

  useEffect(() => {
    setDeckNameDraft(activeGalleryDeck?.name ?? '');
    setDeckDescDraft(activeGalleryDeck?.description ?? '');
  }, [activeGalleryDeck?.id, activeGalleryDeck?.name, activeGalleryDeck?.description]);

  const guidedSteps = useMemo(
    () =>
      guidedSession && guidedSession.gameId === game.id
        ? buildGuidedSteps(guidedSession.gameId, guidedSession.formatId, guidedSession.themes, {
            mtgSubtype: guidedSession.mtgSubtype,
            mtgColorMatch: guidedSession.mtgColorMatch,
          })
        : [],
    [game.id, guidedSession],
  );
  const activeGuidedStep =
    guidedSession && guidedSteps.length > 0
      ? guidedSteps[Math.max(0, Math.min(guidedSteps.length - 1, guidedSession.stepIdx))]
      : null;
  const guidedDeckObj = useMemo(
    () =>
      guidedSession
        ? (virtualDecks.find((d) => d.id === guidedSession.deckId) ?? null)
        : null,
    [guidedSession, virtualDecks],
  );

  const handleSaveActiveDeckDetails = useCallback(
    async (rawName: string, rawDesc: string) => {
      const trimmed = rawName.trim();
      if (!trimmed || !activeGalleryDeck) return;
      const cleanDesc = rawDesc.trim() || undefined;
      playKeyClick();
      const isCustom = virtualDecks.some((d) => d.id === activeGalleryDeck.id);
      if (isCustom) {
        const saved = await saveVirtualDeck({
          ...activeGalleryDeck,
          name: trimmed,
          description: cleanDesc,
        });
        await refreshVirtualDecks();
        setGalleryDeckId(saved.id);
        setActiveDeckId(saved.id);
        flashHoloCallout(`SAVED: ${trimmed.slice(0, 18).toUpperCase()}`, '#2FC27B', 1100);
      } else {
        // Fork built-in starter deck under the user's chosen name & description
        const created = await createVirtualDeck(game.id, trimmed, cleanDesc);
        const saved = await saveVirtualDeck({
          ...created,
          entries: activeGalleryDeck.entries.map((e) => ({ ...e, stats: { ...e.stats } })),
        });
        await refreshVirtualDecks();
        setGalleryDeckId(saved.id);
        setActiveDeckId(saved.id);
        flashHoloCallout(`SAVED AS: ${trimmed.slice(0, 18).toUpperCase()}`, '#2FC27B', 1150);
      }
    },
    [activeGalleryDeck, flashHoloCallout, game.id, refreshVirtualDecks, virtualDecks],
  );

  const handleCreateNamedDeck = useCallback(
    async (rawName: string, rawDesc = '') => {
      const trimmed = rawName.trim() || `${game.name} Deck ${decksForSelectedGame.length + 1}`;
      const cleanDesc = rawDesc.trim() || undefined;
      playKeyClick();
      const created = await createVirtualDeck(game.id, trimmed, cleanDesc);
      await refreshVirtualDecks();
      setGalleryDeckId(created.id);
      setActiveDeckId(created.id);
      setCreatingDeckOpen(false);
      setNewDeckNameDraft('');
      setNewDeckDescDraft('');
      resetGalleryScroll(0);
      flashHoloCallout(`CREATED: ${trimmed.slice(0, 18).toUpperCase()}`, '#A855F7', 1150);
      return created;
    },
    [decksForSelectedGame.length, flashHoloCallout, game.id, game.name, refreshVirtualDecks, resetGalleryScroll],
  );

  const openGuidedDeckSetup = useCallback(() => {
    playKeyClick();
    const formats = getGuidedFormats(game.id);
    const themeSpec = getGuidedThemeChoices(game.id);
    setGuidedFormatId(formats[0]?.id ?? 'standard');
    setGuidedThemes(themeSpec.options[0] ? [themeSpec.options[0].id] : []);
    setGuidedMtgSubtype('');
    setGuidedMtgColorMatch('blended');
    setGuidedDeckName('');
    setGuidedDeckDesc('');
    setCreatingDeckOpen(false);
    setGuidedSetupOpen(true);
  }, [game.id]);

  const startGuidedDeckBuild = useCallback(async () => {
    const formats = getGuidedFormats(game.id);
    const fmt = guidedFormatId || formats[0]?.id || 'standard';
    const themes = guidedThemes;
    const opts =
      game.id === 'mtg'
        ? { mtgSubtype: guidedMtgSubtype.trim() || undefined, mtgColorMatch: guidedMtgColorMatch }
        : {};
    const steps = buildGuidedSteps(game.id, fmt, themes, opts);
    if (steps.length === 0) return;
    const suggested = suggestGuidedDeckMeta(game.id, fmt, themes, opts);
    const finalName = guidedDeckName.trim() || suggested.name;
    const finalDesc = guidedDeckDesc.trim() || suggested.description;
    const created = await createVirtualDeck(game.id, finalName, finalDesc);
    await refreshVirtualDecks();
    setGalleryDeckId(created.id);
    setActiveDeckId(created.id);
    setGuidedSession({
      deckId: created.id,
      gameId: game.id,
      formatId: fmt,
      themes,
      mtgSubtype: opts.mtgSubtype,
      mtgColorMatch: opts.mtgColorMatch,
      stepIdx: 0,
    });
    setGuidedSetupOpen(false);
    setGalleryVoidMenuOpen(false);
    setGallerySource('catalog');
    setGalleryFilters(steps[0].filters);
    setGalleryPage(1);
    resetGalleryScroll(0);
    setCardFlipped(false);
    flashHoloCallout(`STEP 1: ${steps[0].title}`, '#2FC27B', 1400);
  }, [
    flashHoloCallout,
    game.id,
    guidedDeckDesc,
    guidedDeckName,
    guidedFormatId,
    guidedMtgColorMatch,
    guidedMtgSubtype,
    guidedThemes,
    refreshVirtualDecks,
    resetGalleryScroll,
  ]);

  const goToGuidedStep = useCallback(
    (nextStepIdx: number) => {
      if (!guidedSession || guidedSteps.length === 0) return;
      const clamped = Math.max(0, Math.min(guidedSteps.length - 1, nextStepIdx));
      const step = guidedSteps[clamped];
      playKeyClick();
      setGuidedSession({ ...guidedSession, stepIdx: clamped });
      setGallerySource('catalog');
      setGalleryFilters(step.filters);
      setGalleryPage(1);
      resetGalleryScroll(0);
      setCardFlipped(false);
      flashHoloCallout(`STEP ${clamped + 1}/${guidedSteps.length}: ${step.title}`, '#2FC27B', 1200);
    },
    [flashHoloCallout, guidedSession, guidedSteps, resetGalleryScroll],
  );

  const handleGuidedAutoFill = useCallback(async () => {
    if (!guidedSession || !activeGuidedStep?.autoFillKind || !guidedDeckObj) return;
    playKeyClick();
    const curCount = activeGuidedStep.countMatching(guidedDeckObj.entries);
    const needed = Math.max(1, activeGuidedStep.targetCount - curCount);
    const additions = createAutoFillEntries(activeGuidedStep.autoFillKind, guidedSession.themes, needed);
    let nextEntries = [...guidedDeckObj.entries];
    for (const add of additions) {
      nextEntries = upsertDeckEntryCount(nextEntries, add, add.count, 40);
    }
    const saved = await saveVirtualDeck({ ...guidedDeckObj, entries: nextEntries });
    await refreshVirtualDecks();
    setGalleryDeckId(saved.id);
    setActiveDeckId(saved.id);
    flashHoloCallout(
      `+${needed} ${activeGuidedStep.autoFillKind === 'mtg-lands' ? 'BASIC LANDS' : 'BASIC ENERGY'} ADDED`,
      '#2FC27B',
      1300,
    );
  }, [activeGuidedStep, flashHoloCallout, guidedDeckObj, guidedSession, refreshVirtualDecks]);

  const classifyGalleryHit = useCallback(
    (clientX: number, clientY: number): 'center-card' | 'left-card' | 'right-card' | 'void' => {
      if (galleryItems.length === 0) return 'void';
      const hit = stageHitTestRef.current?.(clientX, clientY);
      if (hit) {
        if (hit.kind === 'gallery-center') return 'center-card';
        if (hit.kind === 'gallery-left' && safeGalleryIdx > 0) return 'left-card';
        if (hit.kind === 'gallery-right' && safeGalleryIdx < galleryItems.length - 1) return 'right-card';
        return 'void';
      }
      return 'void';
    },
    [galleryItems.length, safeGalleryIdx],
  );

  const gallerySpec = useMemo<HoloGallerySpec | null>(() => {
    if (holoScreen !== 'holo-library') return null;
    return {
      items: galleryItems,
      activeIndex: safeGalleryIdx,
      loading: galleryLoading,
    };
  }, [galleryItems, galleryLoading, holoScreen, safeGalleryIdx]);

  const galleryCardActions = useMemo(() => {
    if (!activeGalleryItem) return [];
    const actions: Array<{ id: string; label: string; variant: 'active' | 'primary' | 'default'; run: () => void }> = [];
    if (game.cardSource.type !== 'playing-cards') {
      actions.push({
        id: 'add-deck',
        label: `+ ADD TO DECK${(activeGalleryItem.deckCount ?? 0) > 0 ? ` (×${activeGalleryItem.deckCount})` : ''}`,
        variant: 'active',
        run: () => void handleGalleryDeckDelta(1),
      });
      if ((activeGalleryItem.deckCount ?? 0) > 0) {
        actions.push({
          id: 'remove-deck',
          label: '− REMOVE FROM DECK',
          variant: 'default',
          run: () => void handleGalleryDeckDelta(-1),
        });
      }
    }
    actions.push({
      id: 'summon',
      label: 'SUMMON TO ARENA',
      variant: 'primary',
      run: () => {
        setGalleryCardMenuOpen(false);
        void handleGallerySummonActive();
      },
    });
    actions.push({
      id: 'flip',
      label: cardFlipped ? 'SHOW FRONT' : 'FLIP / STATS',
      variant: 'default',
      run: () => {
        playCardFlip();
        setCardFlipped((f) => !f);
        setInspectScroll(0);
        setGalleryCardMenuOpen(false);
      },
    });
    if (game.cardSource.type !== 'playing-cards' && activeGalleryDeck && activeGalleryDeck.entries.length > 0) {
      actions.push({
        id: 'play-deck',
        label: 'PLAY ACTIVE DECK',
        variant: 'default',
        run: () => {
          setGalleryCardMenuOpen(false);
          dealVirtualDeck(activeGalleryDeck, { applyVariant: true });
          setVirtualHandOpen(true);
          setHoloScreen('duel');
        },
      });
    }
    if (activeHoloLibCard) {
      actions.push({
        id: 'tag-nfc',
        label: 'TAG NFC',
        variant: 'default',
        run: () => {
          playKeyClick();
          setGalleryCardMenuOpen(false);
          setPendingNfcAssign(null);
          setNfcAssignOpen(true);
        },
      });
    }
    return actions;
  }, [
    activeGalleryDeck,
    activeGalleryItem,
    activeHoloLibCard,
    cardFlipped,
    dealVirtualDeck,
    game.cardSource.type,
    handleGalleryDeckDelta,
    handleGallerySummonActive,
  ]);

  galleryCardActionsRef.current = galleryCardActions;
  galleryActiveCardRef.current = activeGalleryItem?.card ?? null;
  galleryQuickDeckRef.current = () => {
    if (game.cardSource.type === 'playing-cards') {
      const idx = PLAYING_CARD_THEMES.findIndex((th) => th.id === playingCardTheme.id);
      const next = PLAYING_CARD_THEMES[(idx + 1) % PLAYING_CARD_THEMES.length];
      playKeyClick();
      updatePlayingCardTheme(next);
      flashHoloCallout(`THEME: ${next.name.toUpperCase()}`, '#A855F7', 1100);
    } else {
      void handleGalleryDeckDelta(1);
    }
  };
  galleryCycleSourceRef.current = () => {
    playKeyClick();
    setGalleryCardMenuOpen(false);
    setGalleryVoidMenuOpen(false);
    const order: Array<'catalog' | 'collection' | 'decks'> =
      game.cardSource.type === 'playing-cards'
        ? ['catalog', 'collection']
        : ['catalog', 'collection', 'decks'];
    const next = order[(order.indexOf(gallerySource) + 1) % order.length];
    setGallerySource(next);
    resetGalleryScroll(0);
    setCardFlipped(false);
    flashHoloCallout(
      next === 'catalog' ? 'VIEW: ALL CARDS' : next === 'collection' ? 'VIEW: MY CARDS' : 'VIEW: DECKS',
      '#A855F7',
      1100,
    );
  };
  galleryCycleGameRef.current = () => {
    playKeyClick();
    setGalleryCardMenuOpen(false);
    setGalleryVoidMenuOpen(false);
    const idx = Math.max(0, allGames.findIndex((g) => g.id === selectedGameId));
    const nextGame = allGames[(idx + 1) % allGames.length];
    setSelectedGameId(nextGame.id);
    setSelectedVariant(getDefaultVariant(nextGame.id));
    flashHoloCallout(`GAME: ${nextGame.name.toUpperCase()}`, '#38BDF8', 1100);
  };

  const formatOptions = useMemo(() => {
    const variants = Object.entries(game.lifeVariants ?? {});
    if (variants.length > 0) {
      return variants.map(([key, total]) => ({
        key,
        label: `${formatVariantLabel(key)} (${total} ${game.lifeLabel})`,
        sub: `INPUT: ${inputMethod.toUpperCase()}`,
      }));
    }
    return [
      {
        key: 'standard',
        label: `STANDARD (${game.startingLife} ${game.lifeLabel})`,
        sub: `INPUT: ${inputMethod.toUpperCase()}`,
      },
    ];
  }, [game.lifeLabel, game.lifeVariants, game.startingLife, inputMethod]);

  const startSyncedDuelFromLobby = useCallback(
    (forceScope?: PlayScope) => {
      if (startingRollActive) return;
      setStartingRollActive(true);
      const firstTurn: PlayerId = Math.random() < 0.5 ? 'p1' : 'p2';
      const rollEv: UtilityRollEvent = {
        id: rollIdRef.current++,
        kind: 'coin',
        actor: player,
        result: firstTurn === 'p1' ? 'P1 FIRST' : 'P2 FIRST',
        numericValue: firstTurn === 'p1' ? 1 : 2,
        ts: Date.now(),
      };
      setActiveRoll(rollEv);
      sendMsg({ type: 'UTILITY_ROLL', roll: rollEv });
      playCoinSpin();
      flashHoloCallout(`FIRST TURN: ${firstTurn.toUpperCase()}`, '#E5A93B', 1350);

      const lobbyMsg: LobbySyncPayload = {
        playScope: forceScope ?? playScope,
        gameId: selectedGameId,
        variant: selectedVariant,
        ready: { p1: true, p2: true },
        phase: 'duel',
        firstTurn,
      };
      sendMsg({ type: 'LOBBY_SYNC', lobby: lobbyMsg });

      window.setTimeout(() => {
        const fresh: DuelState = {
          ...createInitialState(selectedGameId, selectedVariant),
          turn: firstTurn,
          lastEvent: `${firstTurn.toUpperCase()} GOES FIRST`,
        };
        lastWinnerPromptedRef.current = null;
        setUndoStack([]);
        setInspectSide('self');
        setLocalInspectId(null);
        setViewScope('field');
        setGyIndex(0);
        setClashTargetId(null);
        setPrivatePeek(null);
        setCardFlipped(false);
        setInspectScroll(0);
        setDuel(fresh);
        if (activeDeck && activeDeck.gameId === selectedGameId && activeDeck.entries.length > 0) {
          dealVirtualDeck(activeDeck);
        }
        sendMsg({ type: 'STATE_SYNC', state: fresh });
        setHoloScreen('duel');
        setStartingRollActive(false);
      }, 1250);
    },
    [activeDeck, dealVirtualDeck, flashHoloCallout, playScope, player, selectedGameId, selectedVariant, sendMsg, startingRollActive],
  );

  const startBotDuel = useCallback(
    (diffOverride?: BotDifficulty) => {
      const diff = diffOverride ?? botDifficulty;
      const g = getGameById(selectedGameId);
      setBotDifficulty(diff);
      setPlayScope('bot');
      setBotActive(true);
      transportRef.current?.disconnect();
      transportRef.current = null;

      // Pick a player deck matching the selected game & format (e.g. 100-card Commander)
      let chosenDeck: VirtualDeck | null = null;
      if (g.cardSource.type !== 'playing-cards') {
        const wantSize =
          g.id === 'mtg'
            ? selectedVariant === 'commander'
              ? 100
              : 60
            : g.id === 'yugioh'
              ? selectedVariant === 'speed-duel'
                ? 20
                : 40
              : null;
        const deckTotal = (d: VirtualDeck) => getMainDeckCount(d);
        if (
          activeDeck &&
          activeDeck.gameId === g.id &&
          activeDeck.entries.length > 0 &&
          (!wantSize || deckTotal(activeDeck) === wantSize)
        ) {
          chosenDeck = activeDeck;
        } else {
          const allForGame = [...decksForSelectedGame, ...starterDecksForSelectedGame];
          chosenDeck =
            (wantSize ? allForGame.find((d) => deckTotal(d) === wantSize) : null) ??
            allForGame[0] ??
            null;
        }
      }

      botSessionRef.current = createBotSession(g.id, chosenDeck?.id ?? null, selectedVariant, diff);
      setBotStepTick((n) => n + 1);

      const botExtra = botSessionRef.current.extraDeck ?? [];
      const fresh: DuelState = {
        ...createInitialState(g.id, selectedVariant),
        turn: player,
        turnNumber: 1,
        extraDeck: {
          p1: player === 'p1' ? [] : botExtra,
          p2: player === 'p2' ? [] : botExtra,
        },
        lastEvent: `VS ${BOT_DIFFICULTY_META[diff].label} BOT — YOUR TURN`,
      };
      lastWinnerPromptedRef.current = null;
      setUndoStack([]);
      setInspectSide('self');
      setLocalInspectId(null);
      setViewScope('field');
      setGyIndex(0);
      setClashTargetId(null);
      setPrivatePeek(null);
      setCardFlipped(false);
      setInspectScroll(0);
      setPendingTarget(null);
      setPendingTribute(null);
      setPendingGyTarget(null);
      setRetreatPickerOpen(false);
      setMultiBlockDraft({});
      setDuel(fresh);
      if (chosenDeck) {
        dealVirtualDeck(chosenDeck, { preserveOppExtraDeck: botExtra });
        setVirtualHandOpen(true);
      } else {
        setVirtualHand([]);
        setVirtualPile([]);
        setVirtualCommander(null);
        setVirtualHandOpen(false);
        if (g.id === 'playing-cards' && selectedVariant === 'blackjack') {
          void dealBlackjackOpeningHands(fresh, g);
        }
      }
      flashHoloCallout(
        `VS ${BOT_DIFFICULTY_META[diff].label} BOT · YOUR TURN`,
        BOT_DIFFICULTY_META[diff].color,
        1500,
      );
      setHoloScreen('duel');
    },
    [
      activeDeck,
      botDifficulty,
      dealBlackjackOpeningHands,
      dealVirtualDeck,
      decksForSelectedGame,
      flashHoloCallout,
      player,
      selectedGameId,
      selectedVariant,
      starterDecksForSelectedGame,
    ],
  );

  // Live AI Bot Orchestrator — runs paced actions during Bot turns & responds to PendingReactions
  useEffect(() => {
    if (view !== 'arena' || holoScreen !== 'duel' || !botActive || duel.winner) return;

    const meta = BOT_DIFFICULTY_META[botDifficulty];

    // Case 1: Bot needs to respond to a pending reaction (Trap / Hand Trap / Block / Counter / Promote Bench)
    if (duel.pendingReaction && duel.pendingReaction.responder === enemyId) {
      const timer = window.setTimeout(() => {
        const cur = duelRef.current;
        if (!cur.pendingReaction || cur.pendingReaction.responder !== enemyId || cur.winner) return;
        const bHand = botSessionRef.current?.hand ?? [];
        const choice = chooseBotReaction(cur, game, enemyId, botDifficulty, undefined, bHand);
        const res = resolveReactionResponse(cur, game, enemyId, { ...choice, responderHand: bHand });
        if (res.consumeResponderHandIndex !== undefined && botSessionRef.current) {
          const rmIdx = res.consumeResponderHandIndex;
          botSessionRef.current = {
            ...botSessionRef.current,
            hand: botSessionRef.current.hand.filter((_, i) => i !== rmIdx),
          };
        }
        applyRuleResolution(res, false, cur.pendingReaction.actor === player ? player : enemyId);
        if (choice.action === 'activate-trap' || choice.action === 'counter-spell' || choice.action === 'hand-trap') {
          fireVfx('counter', enemyId);
          flashHoloCallout(
            choice.action === 'hand-trap'
              ? `BOT: ${(cur.pendingReaction.handTrapCardName ?? 'HAND TRAP').slice(0, 18).toUpperCase()}!`
              : 'BOT COUNTERS!',
            '#E5A93B',
            1300,
          );
        } else if (choice.action === 'block') {
          fireVfx('defend', enemyId);
          flashHoloCallout('BOT BLOCKS!', '#38BDF8', 1100);
        } else if (choice.action === 'promote') {
          playSummon();
          flashHoloCallout('BOT PROMOTES', '#2FC27B', 1000);
        } else if (res.lifeChanges.length > 0) {
          fireVfx('attack', player);
        }
      }, Math.round(meta.paceMs * 0.72));
      return () => window.clearTimeout(timer);
    }

    // Case 2: It's the Bot's turn and no reaction is blocking it
    if (duel.turn !== enemyId || duel.pendingReaction) return;

    const timer = window.setTimeout(() => {
      const cur = duelRef.current;
      if (cur.turn !== enemyId || cur.pendingReaction || cur.winner) return;

      if (!botSessionRef.current) {
        botSessionRef.current = createBotSession(
          game.id,
          activeDeck?.id ?? null,
          cur.variant ?? selectedVariant,
          botDifficulty,
        );
      }
      const bot = resetBotTurnCounters(botSessionRef.current, cur.turnNumber ?? 1);
      botSessionRef.current = bot;

      const action = decideNextBotStep(cur, bot, game, enemyId);

      if (action.type === 'draw') {
        const [drawn, ...rest] = bot.pile;
        if (drawn) {
          botSessionRef.current = { ...bot, hand: [...bot.hand, drawn], pile: rest, drewThisTurn: true };
          playDialTick();
          flashHoloCallout(`BOT DRAWS (${rest.length} LEFT)`, meta.color, 800);
        } else {
          botSessionRef.current = { ...bot, drewThisTurn: true };
        }
        setBotStepTick((n) => n + 1);
        return;
      }

      if (action.type === 'summon') {
        const card = bot.hand[action.handIndex];
        if (!card) {
          botSessionRef.current = { ...bot, playsThisTurn: bot.playsThisTurn + 1 };
          setBotStepTick((n) => n + 1);
          return;
        }
        const res = resolveSummonRule(cur, game, enemyId, card, {
          faceDown: Boolean(action.faceDown),
          tributeIds: action.tributeIds,
          isSpecialSummon: action.isSpecialSummon,
          gyTarget: action.gyTarget,
          targetInstanceId: action.targetInstanceId,
          targetPlayer: action.targetPlayer,
          modeId: action.modeId,
          commanderInZone: bot.commander,
          hand: bot.hand,
          deckPile: bot.pile,
          opponentHand: virtualHandRef.current,
          sourceHandIndex: action.handIndex,
        });
        if (res.blocked) {
          botSessionRef.current = { ...bot, playsThisTurn: bot.playsThisTurn + 1 };
          setBotStepTick((n) => n + 1);
          return;
        }
        const removeSet = new Set<number>([action.handIndex, ...(res.discardHandIndices ?? [])]);
        let nextHand = res.discardHandFirst ? [] : bot.hand.filter((_, i) => !removeSet.has(i));
        let nextPile = [...bot.pile];
        if (res.removeDeckIndices && res.removeDeckIndices.length > 0) {
          const rmD = new Set(res.removeDeckIndices);
          nextPile = shuffleCards(nextPile.filter((_, i) => !rmD.has(i)));
        }
        if (res.returnToDeckCards && res.returnToDeckCards.length > 0) {
          nextPile = shuffleCards([...nextPile, ...res.returnToDeckCards]);
        }
        if (res.returnToHandCards && res.returnToHandCards.length > 0) {
          nextHand = [...nextHand, ...res.returnToHandCards];
        }
        if (res.drawCards && res.drawCards > 0 && nextPile.length > 0) {
          const take = Math.min(res.drawCards, nextPile.length);
          nextHand = [...nextHand, ...nextPile.slice(0, take)];
          nextPile = nextPile.slice(take);
        }
        let nextState = res.next;
        if (res.searchDeck && nextPile.length > 0) {
          const instr = res.searchDeck;
          const found: ActiveCard[] = [];
          const rem: ActiveCard[] = [];
          for (const c of nextPile) {
            if (found.length < instr.maxCount && instr.filter(c)) found.push(c);
            else rem.push(c);
          }
          nextPile = shuffleCards(rem);
          if (instr.destination === 'hand') {
            nextHand = [...nextHand, ...found];
          } else if (instr.destination === 'graveyard' && found.length > 0) {
            const curGy = nextState.graveyard ?? { p1: [], p2: [] };
            nextState = {
              ...nextState,
              graveyard: { ...curGy, [enemyId]: [...found, ...curGy[enemyId]] },
            };
          } else if (instr.destination === 'bench' && found.length > 0) {
            for (const pk of found) {
              nextState = resolveSummonRule(nextState, game, enemyId, pk, { isSpecialSummon: true, zone: 'bench' }).next;
            }
          } else if (instr.destination === 'attach-active' && found.length > 0) {
            const bf = (nextState.field?.[enemyId] ?? []).map((fc) => ({ ...fc }));
            const act = bf.find((fc) => fc.zone === 'active') ?? bf[0];
            if (act) act.attachedEnergy = (act.attachedEnergy ?? 0) + found.length;
            nextState = {
              ...nextState,
              field: {
                p1: enemyId === 'p1' ? bf : (nextState.field?.p1 ?? []),
                p2: enemyId === 'p2' ? bf : (nextState.field?.p2 ?? []),
              },
            };
          } else if (instr.destination === 'battlefield-tapped' && found.length > 0) {
            const toBoard = instr.secondToHand && found.length >= 2 ? [found[0]] : found;
            if (instr.secondToHand && found.length >= 2) nextHand = [...nextHand, ...found.slice(1)];
            for (const landC of toBoard) {
              nextState = resolveSummonRule(nextState, game, enemyId, landC, { isSpecialSummon: true }).next;
            }
          }
        }
        if (res.returnToOppHand && res.returnToOppHand.length > 0) {
          setVirtualHand((h) => [...h, ...res.returnToOppHand!]);
        }
        if (res.discardOppHandIndices && res.discardOppHandIndices.length > 0) {
          const rmH = new Set(res.discardOppHandIndices);
          setVirtualHand((h) => h.filter((_, i) => !rmH.has(i)));
        }
        const isLand = /\bland\b/i.test(card.type ?? '') || /\bland\b/i.test(String(card.stats?.typeLine ?? ''));
        botSessionRef.current = {
          ...bot,
          hand: nextHand,
          pile: nextPile,
          extraDeck: nextState.extraDeck?.[enemyId] ?? bot.extraDeck,
          playsThisTurn: bot.playsThisTurn + 1,
          landsPlayedThisTurn: bot.landsPlayedThisTurn + (isLand ? 1 : 0),
        };
        for (const ch of res.lifeChanges ?? []) {
          flashLifeChange(ch.player, ch.delta);
        }
        setDuel(nextState);
        flashHoloCallout(
          (res.callout ?? action.label).slice(0, 28),
          action.faceDown ? '#E5A93B' : (res.calloutColor ?? meta.color),
          1150,
        );
        fireVfx('summon', enemyId, card.accentColor ?? meta.color, false, card);
        return;
      }

      if (action.type === 'cast-commander' && bot.commander) {
        const cmd = bot.commander;
        const res = resolveSummonRule(cur, game, enemyId, cmd, {
          faceDown: false,
          isCommanderCast: true,
          commanderInZone: bot.commander,
          opponentHand: virtualHandRef.current,
        });
        if (res.blocked) {
          botSessionRef.current = { ...bot, playsThisTurn: bot.playsThisTurn + 1 };
          setBotStepTick((n) => n + 1);
          return;
        }
        botSessionRef.current = {
          ...bot,
          playsThisTurn: bot.playsThisTurn + 1,
          commanderCastCount: bot.commanderCastCount + 1,
        };
        setDuel(res.next);
        flashHoloCallout(`BOT CMD: ${cmd.name.slice(0, 16).toUpperCase()}`, '#E5A93B', 1200);
        fireVfx('summon', enemyId, '#E5A93B', false, cmd);
        return;
      }

      if (action.type === 'activate-field') {
        const res = resolveActivateEffect(cur, game, enemyId, action.instanceId, { hand: bot.hand });
        botSessionRef.current = { ...bot, playsThisTurn: bot.playsThisTurn + 1 };
        if (!res.blocked) {
          applyRuleResolution(res, false, enemyId);
          flashHoloCallout(res.summary.slice(0, 32).toUpperCase(), '#A855F7', 1250);
          fireVfx('activate', enemyId);
        } else {
          setBotStepTick((n) => n + 1);
        }
        return;
      }

      if (action.type === 'attach-energy') {
        const nextHand =
          typeof action.handIndex === 'number'
            ? bot.hand.filter((_, i) => i !== action.handIndex)
            : bot.hand;
        botSessionRef.current = {
          ...bot,
          hand: nextHand,
          energyAttachedThisTurn: true,
          playsThisTurn: bot.playsThisTurn + 1,
        };
        const res = resolveAttachEnergy(cur, enemyId, action.targetInstanceId);
        setDuel(res.next);
        playDialTick();
        flashHoloCallout('BOT ATTACHES ENERGY', '#38BDF8', 900);
        return;
      }

      if (action.type === 'evolve') {
        const evo = bot.hand[action.handIndex];
        if (evo) {
          const res = resolveEvolveCard(cur, game, enemyId, action.targetInstanceId, evo);
          if (res.blocked) {
            botSessionRef.current = { ...bot, playsThisTurn: bot.playsThisTurn + 1 };
            setBotStepTick((n) => n + 1);
            return;
          }
          let nextPile = [...bot.pile];
          let nextState = res.next;
          if (res.searchDeck && res.searchDeck.destination === 'attach-active') {
            let added = 0;
            const rem: ActiveCard[] = [];
            for (const c of nextPile) {
              if (added < res.searchDeck.maxCount && res.searchDeck.filter(c)) added += 1;
              else rem.push(c);
            }
            nextPile = shuffleCards(rem);
            if (added > 0) {
              const bf = (nextState.field?.[enemyId] ?? []).map((fc) => ({ ...fc }));
              const target = bf.find((fc) => fc.instanceId === action.targetInstanceId) ?? bf[0];
              if (target) target.attachedEnergy = (target.attachedEnergy ?? 0) + added;
              nextState = {
                ...nextState,
                field: {
                  p1: enemyId === 'p1' ? bf : (nextState.field?.p1 ?? []),
                  p2: enemyId === 'p2' ? bf : (nextState.field?.p2 ?? []),
                },
              };
            }
          }
          botSessionRef.current = {
            ...bot,
            hand: bot.hand.filter((_, i) => i !== action.handIndex),
            pile: nextPile,
            playsThisTurn: bot.playsThisTurn + 1,
          };
          setDuel(nextState);
          flashHoloCallout(res.callout ?? `BOT EVOLVES: ${evo.name.slice(0, 14).toUpperCase()}`, '#A855F7', 1150);
          fireVfx('summon', enemyId, evo.accentColor ?? '#A855F7', false, evo);
        }
        return;
      }

      if (action.type === 'attack') {
        const idsToMark = action.attackerIds && action.attackerIds.length > 0 ? action.attackerIds : [action.attackerInstanceId];
        botSessionRef.current = {
          ...bot,
          attackedIds: [...bot.attackedIds, ...idsToMark],
        };
        const preSelected: DuelState = {
          ...cur,
          selectedSlot: {
            p1: cur.selectedSlot?.p1 ?? null,
            p2: cur.selectedSlot?.p2 ?? null,
            [enemyId]: action.attackerInstanceId,
          },
        };
        const res =
          game.id === 'mtg' && action.attackerIds && action.attackerIds.length > 1
            ? resolveMultiAttackRule(preSelected, game, enemyId, action.attackerIds)
            : resolveAttackRule(preSelected, game, enemyId, action.attackIndex ?? 0, {
                attackerId: action.attackerInstanceId,
                targetId: action.targetInstanceId,
                opponentHand: virtualHandRef.current,
              });
        applyRuleResolution(res, false, enemyId);
        flashHoloCallout(action.label.slice(0, 28), '#FF5422', 1150);
        fireVfx('attack', enemyId);
        return;
      }

      if (action.type === 'playing-card') {
        botSessionRef.current = { ...bot, playsThisTurn: bot.playsThisTurn + 1 };
        if (action.action === 'stand') {
          const r = resolveBlackjackStand(cur, enemyId);
          setDuel(r.next);
          flashHoloCallout('BOT STANDS', '#E5A93B', 1000);
          return;
        }
        void (async () => {
          const { cardCode, nextShoe } = drawFromDeckShoe(duelRef.current);
          const withShoe = { ...duelRef.current, deckShoe: nextShoe };
          const card = await lookupCard(game, cardCode);
          if (action.action === 'hit') {
            const r = resolveBlackjackHit(withShoe, enemyId, card);
            setDuel(r.next);
            fireVfx('summon', enemyId, '#10b981', false, card);
            flashHoloCallout(`BOT HITS: ${card.name.toUpperCase()}`, '#38BDF8', 1000);
          } else {
            const r = resolveSummonRule(withShoe, game, enemyId, card);
            setDuel(r.next);
            fireVfx('summon', enemyId, card.accentColor ?? '#38BDF8', false, card);
            flashHoloCallout(`BOT PLAYS ${card.name.toUpperCase()}`, '#38BDF8', 1000);
          }
        })();
        return;
      }

      // End turn -> hand control back to the human player
      const nextState = advanceTurnStep(cur, true);
      setDuel(nextState);
      playKeyClick();
      flashHoloCallout('YOUR TURN', '#38BDF8', 1100);
    }, meta.paceMs);

    return () => window.clearTimeout(timer);
  }, [
    activeDeck?.id,
    applyRuleResolution,
    botActive,
    botDifficulty,
    botStepTick,
    duel,
    enemyId,
    fireVfx,
    flashHoloCallout,
    game,
    holoScreen,
    player,
    selectedVariant,
    view,
  ]);

  const startDemoDuel = useCallback(() => {
    const isYgo = selectedGameId === 'yugioh';
    const isMtg = selectedGameId === 'mtg';
    const isPkmn = selectedGameId === 'pokemon';
    const demoGameId = isYgo ? 'yugioh' : isMtg ? 'mtg' : isPkmn ? 'pokemon' : selectedGameId;
    const demoVariant = isYgo ? 'speed-duel' : selectedVariant;
    const demoGame = getGameById(demoGameId);

    const p1Card: ActiveCard = isYgo
      ? {
          id: '46986414',
          name: 'Dark Magician',
          type: 'Normal Monster',
          imageUrl: 'https://images.ygoprodeck.com/images/cards/46986414.jpg',
          effect: 'The ultimate wizard in terms of attack and defense.',
          stats: { atk: 2500, def: 2100, level: 7, attribute: 'DARK' },
          position: 'attack',
          accentColor: '#A855F7',
          source: 'api',
        }
      : isMtg
        ? {
            id: 'mtg-shivan-dragon',
            name: 'Shivan Dragon',
            type: 'Creature — Dragon',
            imageUrl: 'https://cards.scryfall.io/normal/front/1/f/1fcff1e0-2745-448d-a27b-e31719e222e9.jpg',
            effect: 'Flying. {R}: Shivan Dragon gets +1/+0 until end of turn.',
            stats: { power: '5', toughness: '5', manaCost: '{4}{R}{R}', typeLine: 'Creature — Dragon' },
            position: 'attack',
            accentColor: '#FF5422',
            source: 'api',
          }
        : isPkmn
          ? {
              id: 'pkmn-charizard',
              name: 'Charizard',
              type: 'Pokémon · Stage 2',
              imageUrl: 'https://images.pokemontcg.io/base1/4_hires.png',
              effect: 'Fire Spin (100): Discard 2 Energy cards attached to Charizard.',
              stats: { hp: 120, types: 'Fire', weakness: 'Water ×2', stage: 'Stage 2', attack: 'Fire Spin (100)' },
              position: 'attack',
              accentColor: '#FF5422',
              source: 'api',
            }
          : {
              id: demoGame.customCards?.[0]?.id ?? 'demo-p1',
              name: demoGame.customCards?.[0]?.name ?? 'Vanguard Unit',
              stats: { atk: 2500, def: 2100 },
              position: 'attack',
              accentColor: demoGame.vfxTheme.primary,
              source: 'custom',
            };

    const p2Card: ActiveCard = isYgo
      ? {
          id: '89631139',
          name: 'Blue-Eyes White Dragon',
          type: 'Normal Monster',
          imageUrl: 'https://images.ygoprodeck.com/images/cards/89631139.jpg',
          effect: 'This legendary dragon is a powerful engine of destruction.',
          stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT' },
          position: 'attack',
          accentColor: '#38BDF8',
          source: 'api',
        }
      : isMtg
        ? {
            id: 'mtg-serra-angel',
            name: 'Serra Angel',
            type: 'Creature — Angel',
            effect: 'Flying, Vigilance.',
            stats: { power: '4', toughness: '4', manaCost: '{3}{W}{W}', typeLine: 'Creature — Angel' },
            position: 'attack',
            accentColor: '#E5A93B',
            source: 'offline-fallback',
          }
        : isPkmn
          ? {
              id: 'pkmn-blastoise',
              name: 'Blastoise',
              type: 'Pokémon · Stage 2',
              imageUrl: 'https://images.pokemontcg.io/base1/2_hires.png',
              effect: 'Hydro Pump (60): Weakness ×2 vs Fire!',
              stats: { hp: 100, types: 'Water', weakness: 'Lightning ×2', stage: 'Stage 2', attack: 'Hydro Pump (60)' },
              position: 'attack',
              accentColor: '#38BDF8',
              source: 'api',
            }
          : {
              id: demoGame.customCards?.[1]?.id ?? 'demo-p2',
              name: demoGame.customCards?.[1]?.name ?? 'Rival Unit',
              stats: { atk: 3000, def: 2500 },
              position: 'attack',
              accentColor: '#38BDF8',
              source: 'custom',
            };

    const mfCard: ActiveCard = {
      id: '44095762',
      name: 'Mirror Force',
      type: 'Normal Trap',
      imageUrl: 'https://images.ygoprodeck.com/images/cards/44095762.jpg',
      effect: "When an opponent's monster declares an attack: Destroy all your opponent's Attack Position monsters.",
      stats: { type: 'TRAP' },
      position: 'defense',
      accentColor: '#E5A93B',
      source: 'api',
    };

    const pikaBench: ActiveCard = {
      id: 'pkmn-pikachu',
      name: 'Pikachu',
      type: 'Pokémon · Basic',
      imageUrl: 'https://images.pokemontcg.io/base1/58_hires.png',
      effect: 'Thunder Jolt (30).',
      stats: { hp: 40, types: 'Lightning', stage: 'Basic', attack: 'Thunder Jolt (30)' },
      position: 'attack',
      accentColor: '#FACC15',
      source: 'api',
    };

    const p1Zone = isYgo ? 'monster' : isPkmn ? 'active' : 'battlefield';
    const mySlots = [
      {
        instanceId: 'demo-p1-main',
        zone: p1Zone as 'monster' | 'active' | 'battlefield',
        card: p1Card,
        position: 'attack' as const,
        summonedOnTurn: 1,
        ...(isPkmn ? { attachedEnergy: 3 } : {}),
      },
      ...(isYgo
        ? [
            {
              instanceId: 'demo-mf-p1',
              zone: 'spell-trap' as const,
              card: mfCard,
              position: 'defense' as const,
              faceDown: true,
              summonedOnTurn: 1,
            },
          ]
        : []),
      ...(isPkmn
        ? [
            {
              instanceId: 'demo-pika-bench',
              zone: 'bench' as const,
              card: pikaBench,
              position: 'attack' as const,
              summonedOnTurn: 1,
            },
          ]
        : []),
    ];
    const oppSlots = [
      {
        instanceId: 'demo-p2-main',
        zone: p1Zone as 'monster' | 'active' | 'battlefield',
        card: p2Card,
        position: 'attack' as const,
        summonedOnTurn: 1,
        ...(isPkmn ? { attachedEnergy: 3 } : {}),
      },
    ];

    const calloutTitle = isYgo
      ? 'DEMO: DM vs BEWD'
      : isMtg
        ? 'DEMO: SHIVAN vs SERRA'
        : isPkmn
          ? 'DEMO: ZARD vs BLASTOISE'
          : 'DEMO DUEL';

    const demoState: DuelState = {
      ...createInitialState(demoGameId, demoVariant),
      phase: 'SUMMONED',
      turn: player,
      turnNumber: 2,
      step: 'MAIN',
      activeCard: { p1: player === 'p1' ? p1Card : p2Card, p2: player === 'p2' ? p1Card : p2Card },
      field: { p1: player === 'p1' ? mySlots : oppSlots, p2: player === 'p2' ? mySlots : oppSlots },
      selectedSlot: { p1: player === 'p1' ? 'demo-p1-main' : 'demo-p2-main', p2: player === 'p2' ? 'demo-p1-main' : 'demo-p2-main' },
      ...(isMtg ? { manaPool: { p1: 6, p2: 5 }, commanderDamage: { p1: 0, p2: 0 } } : {}),
      lastEvent: calloutTitle,
    };

    if (isYgo) {
      setSelectedGameId('yugioh');
      setSelectedVariant('speed-duel');
    }
    lastWinnerPromptedRef.current = null;
    setUndoStack([]);
    setInspectSide('self');
    setLocalInspectId(null);
    setViewScope('field');
    setGyIndex(0);
    setClashTargetId(null);
    setPrivatePeek(null);
    setCardFlipped(false);
    setInspectScroll(0);
    setDuel(demoState);
    if (timerMode === 'round-40m') setTimerRemainingSec(2400);
    else if (timerMode === 'turn-60s') setTimerRemainingSec(60);
    sendMsg({ type: 'STATE_SYNC', state: demoState });
    setHoloScreen('duel');
    playSummon();
    fireVfx('summon', player, p1Card.accentColor);
    flashHoloCallout(calloutTitle, '#E5A93B', 1400);
  }, [fireVfx, flashHoloCallout, player, selectedGameId, selectedVariant, sendMsg, timerMode]);

  const cycleInputMethod = useCallback(() => {
    setInputMethod((m) =>
      m === 'nfc' ? 'voice' : m === 'voice' ? 'glass-scan' : m === 'glass-scan' ? 'touch' : 'nfc',
    );
  }, []);

  const handleHoloDial = useCallback(
    (delta: number) => {
      playDialTick();
      const d = Math.sign(delta) || 1;
      if (holoScreen === 'start-menu') {
        setMenuIndex((i) => (i + d + 6) % 6);
      } else if (holoScreen === 'online-role') {
        setMenuIndex((i) => (i + d + 3) % 3);
      } else if (holoScreen === 'select-game') {
        const idx = Math.max(0, allGames.findIndex((g) => g.id === selectedGameId));
        const nextGame = allGames[(idx + d + allGames.length) % allGames.length];
        setSelectedGameId(nextGame.id);
        setSelectedVariant(getDefaultVariant(nextGame.id));
      } else if (holoScreen === 'select-format') {
        const total = formatOptions.length + 1; // last item cycles input method!
        setMenuIndex((i) => (i + d + total) % total);
      } else if (holoScreen === 'select-bot') {
        setMenuIndex((i) => (i + d + 3) % 3);
      } else if (holoScreen === 'ready-lobby') {
        setMenuIndex((i) => (i + d + 8) % 8);
      } else if (holoScreen === 'post-match') {
        setMenuIndex((i) => (i + d + 4) % 4);
      } else if (holoScreen === 'holo-library') {
        if (cardFlipped) {
          setInspectScroll((s) => Math.max(0, Math.min(1, s + d * 0.18)));
        } else if (galleryItems.length > 0) {
          const cur =
            galleryMotionRef.current.targetIndex !== null
              ? galleryMotionRef.current.targetIndex
              : Math.round(galleryMotionRef.current.pos);
          glideGalleryTo(cur + d);
        }
      } else if (holoScreen === 'holo-library-action') {
        setLibActionIndex((i) => (i + d + 5) % 5);
      } else if (holoScreen === 'holo-settings') {
        setMenuIndex((i) => (i + d + 12) % 12);
      }
    },
    [allGames, cardFlipped, formatOptions.length, galleryItems.length, glideGalleryTo, holoScreen, selectedGameId],
  );

  const handleHoloBack = useCallback(() => {
    playKeyClick();
    setCardFlipped(false);
    setInspectScroll(0);
    if (holoScreen === 'start-menu') {
      flashHoloCallout('HOME MENU', '#38BDF8', 750);
    } else if (holoScreen === 'online-role') {
      setMenuIndex(1);
      setHoloScreen('start-menu');
    } else if (holoScreen === 'select-game') {
      setMenuIndex(0);
      setHoloScreen(playScope === 'online' ? 'online-role' : 'start-menu');
    } else if (holoScreen === 'select-format') {
      setMenuIndex(0);
      setHoloScreen('select-game');
    } else if (holoScreen === 'select-bot') {
      setMenuIndex(0);
      setHoloScreen('select-format');
    } else if (holoScreen === 'ready-lobby') {
      setMenuIndex(0);
      setHoloScreen('select-format');
    } else if (holoScreen === 'holo-library') {
      closeGalleryMenus();
      setHoloScreen(galleryReturnScreenRef.current || 'start-menu');
    } else if (holoScreen === 'holo-library-action') {
      setHoloScreen('holo-library');
    } else if (holoScreen === 'holo-settings' || holoScreen === 'post-match') {
      setMenuIndex(0);
      setHoloScreen('start-menu');
    }
  }, [closeGalleryMenus, holoScreen, playScope]);

  const handleHoloFlip = useCallback(() => {
    if (holoScreen === 'holo-library') {
      playCardFlip();
      setCardFlipped((f) => !f);
      setInspectScroll(0);
    } else if (holoScreen === 'holo-library-action') {
      playKeyClick();
      setHoloScreen('holo-library');
    } else {
      handleHoloBack();
    }
  }, [handleHoloBack, holoScreen]);

  const handleHoloConfirm = useCallback(() => {
    playKeyClick();
    if (holoScreen === 'start-menu') {
      const idx = menuIndex % 6;
      if (idx === 0) {
        setMenuIndex(0);
        setBotActive(false);
        setPlayScope('local');
        setSyncMode('p2p');
        setLobbyReady({ p1: false, p2: false });
        setHoloScreen('select-game');
      } else if (idx === 1) {
        setMenuIndex(0);
        setPlayScope('bot');
        setLobbyReady({ p1: false, p2: false });
        setHoloScreen('select-game');
      } else if (idx === 2) {
        setMenuIndex(0);
        setBotActive(false);
        setPlayScope('online');
        setSyncMode('p2p');
        setLobbyReady({ p1: false, p2: false });
        setHoloScreen('online-role');
      } else if (idx === 3) {
        openInGameLibrary(game.cardSource.type === 'playing-cards' ? 'catalog' : 'decks');
      } else if (idx === 4) {
        openInGameLibrary('catalog');
      } else {
        setMenuIndex(0);
        setHoloScreen('holo-settings');
      }
    } else if (holoScreen === 'online-role') {
      const idx = menuIndex % 3;
      if (idx === 2) {
        openQuickInvite();
      } else {
        setPlayer(idx === 0 ? 'p1' : 'p2');
        if (wsUrl.trim().toLowerCase().startsWith('wss://')) {
          setSyncMode('ws');
          attachTransport(new WebSocketTransport(wsUrl.trim(), roomCode));
        }
        setMenuIndex(0);
        setHoloScreen('select-game');
      }
    } else if (holoScreen === 'select-game') {
      setMenuIndex(0);
      setHoloScreen('select-format');
    } else if (holoScreen === 'select-format') {
      if (menuIndex >= formatOptions.length) {
        cycleInputMethod();
      } else {
        const chosen = formatOptions[menuIndex];
        setSelectedVariant(chosen.key);
        if (playScope === 'bot') {
          setMenuIndex(botDifficulty === 'easy' ? 0 : botDifficulty === 'medium' ? 1 : 2);
          setHoloScreen('select-bot');
        } else {
          setMenuIndex(0);
          setHoloScreen('ready-lobby');
        }
      }
    } else if (holoScreen === 'select-bot') {
      const diffs: BotDifficulty[] = ['easy', 'medium', 'hard'];
      const chosenDiff = diffs[menuIndex % 3];
      startBotDuel(chosenDiff);
    } else if (holoScreen === 'ready-lobby') {
      const idx = menuIndex % 8;
      if (idx === 0) {
        const nextReady = { ...lobbyReady, [player]: !lobbyReady[player] };
        setLobbyReady(nextReady);
        sendMsg({
          type: 'LOBBY_SYNC',
          lobby: { playScope, gameId: selectedGameId, variant: selectedVariant, ready: nextReady, phase: 'lobby' },
        });
        if (nextReady.p1 && nextReady.p2) {
          startSyncedDuelFromLobby();
        }
      } else if (idx === 1) {
        setBotActive(false);
        startSyncedDuelFromLobby();
      } else if (idx === 2) {
        setMenuIndex(botDifficulty === 'easy' ? 0 : botDifficulty === 'medium' ? 1 : 2);
        setPlayScope('bot');
        setHoloScreen('select-bot');
      } else if (idx === 3) {
        setBotActive(false);
        startDemoDuel();
      } else if (idx === 4) {
        openInGameLibrary(game.cardSource.type === 'playing-cards' ? 'catalog' : 'decks');
      } else if (idx === 5) {
        toggleReadableMirror();
      } else if (idx === 6) {
        openQuickInvite();
      } else {
        setPlayer((p) => (p === 'p1' ? 'p2' : 'p1'));
      }
    } else if (holoScreen === 'post-match') {
      const idx = menuIndex % 4;
      if (idx === 0) {
        if (playScope === 'bot' || botActive) {
          startBotDuel(botDifficulty);
        } else {
          startSyncedDuelFromLobby();
        }
      } else if (idx === 1) {
        setMenuIndex(0);
        setHoloScreen('select-game');
      } else if (idx === 2) {
        setMenuIndex(0);
        setHoloScreen('start-menu');
      } else {
        setActiveTab('stats');
        setView('lobby');
      }
    } else if (holoScreen === 'holo-library') {
      if (activeGalleryItem) {
        if (!cardFlipped) {
          playCardFlip();
          setCardFlipped(true);
          setInspectScroll(0);
        } else {
          void handleGallerySummonActive();
        }
      } else {
        openAdvancedLibrary('catalog');
      }
    } else if (holoScreen === 'holo-library-action') {
      if (!activeHoloLibCard) {
        setHoloScreen('holo-library');
        return;
      }
      const act = libActionIndex % 5;
      const active = toActiveCard(activeHoloLibCard);
      if (act === 0) {
        setSelectedGameId(activeHoloLibCard.gameId);
        setPendingNfcAssign(null);
        setNfcAssignOpen(true);
      } else if (act === 1) {
        setSelectedGameId(activeHoloLibCard.gameId);
        setScanAutoTrigger(false);
        setScanInitialAnalysis(null);
        setScanOpen(true);
      } else if (act === 2) {
        fireVfx('attack', player, active.accentColor);
      } else if (act === 3) {
        setSelectedGameId(activeHoloLibCard.gameId);
        setSelectedVariant(getDefaultVariant(activeHoloLibCard.gameId));
        const base = createInitialState(activeHoloLibCard.gameId, getDefaultVariant(activeHoloLibCard.gameId));
        const res = resolveSummonRule(base, getGameById(activeHoloLibCard.gameId), player, active);
        setDuel(res.next);
        setHoloScreen('duel');
        playSummon();
      } else {
        openInGameLibrary('catalog');
      }
    } else if (holoScreen === 'holo-settings') {
      const idx = menuIndex % 12;
      if (idx === 0) toggleReadableMirror();
      else if (idx === 1) toggleTouchHints();
      else if (idx === 2) void handleInstallAppClick();
      else if (idx === 3) setPlayer((p) => (p === 'p1' ? 'p2' : 'p1'));
      else if (idx === 4) cycleInputMethod();
      else if (idx === 5) setPairingOpen(true);
      else if (idx === 6) void toggleParallax();
      else if (idx === 7) setCalOverlayOn((c) => !c);
      else if (idx === 8) toggleSfx();
      else if (idx === 9)
        setTimerMode((m) => (m === 'off' ? 'round-40m' : m === 'round-40m' ? 'turn-60s' : 'off'));
      else if (idx === 10) {
        setEditingGame(null);
        setGameBuilderOpen(true);
      } else {
        setActiveTab('stats');
        setView('lobby');
      }
    }
  }, [
    attachTransport,
    activeGalleryItem,
    activeHoloLibCard,
    botActive,
    botDifficulty,
    cardFlipped,
    cycleInputMethod,
    fireVfx,
    formatOptions,
    game.cardSource.type,
    handleGallerySummonActive,
    holoScreen,
    libActionIndex,
    lobbyReady,
    menuIndex,
    openAdvancedLibrary,
    openInGameLibrary,
    openQuickInvite,
    playScope,
    player,
    roomCode,
    selectedGameId,
    selectedVariant,
    sendMsg,
    startBotDuel,
    startDemoDuel,
    startSyncedDuelFromLobby,
    toggleParallax,
    toggleReadableMirror,
    toggleSfx,
    toggleTouchHints,
    wsUrl,
  ]);

  holoDialRef.current = handleHoloDial;
  holoConfirmRef.current = handleHoloConfirm;
  holoBackRef.current = handleHoloBack;
  holoFlipRef.current = handleHoloFlip;

  const isGlassConsole = mirrorMode !== 'none';
  const menuNavHint = isGlassConsole
    ? 'DIAL ↻ CHOOSE · ACTION ↵ SELECT · PHASE ⌫ BACK'
    : 'TAP SIDES / SWIPE ↔ · TAP CENTER TO SELECT';

  const activeMenuVisual = useMemo<HoloMenuVisual | null>(() => {
    if (holoScreen === 'duel' || holoScreen === 'holo-library') return null;

    if (holoScreen === 'start-menu') {
      const isStdCards = game.cardSource.type === 'playing-cards';
      const items: Array<{ title: string; sub: string; icon: HoloMenuVisual['icon']; color: string; badges?: HoloMenuVisual['badges'] }> = [
        { title: 'PLAY LOCAL', sub: 'OTHER SIDE OF THIS UNIT · 45° BRIDGE', icon: 'local', color: '#FF5422', badges: [{ label: `SEAT ${player.toUpperCase()}`, color: '#E5A93B' }] },
        { title: 'VS BOT', sub: 'SOLO MATCH · EASY / MEDIUM / HARD AI', icon: 'vfx', color: '#2FC27B', badges: [{ label: `AI: ${BOT_DIFFICULTY_META[botDifficulty].label}`, color: BOT_DIFFICULTY_META[botDifficulty].color }] },
        { title: 'PLAY ONLINE', sub: 'PLAY WITH A FRIEND ANYWHERE', icon: 'online', color: '#38BDF8', badges: [{ label: connectionStatus === 'connected' ? 'LINKED' : 'HOST OR JOIN', color: '#38BDF8' }] },
        { title: isStdCards ? 'CARD THEME' : 'VIRTUAL DECKS', sub: isStdCards ? 'CUSTOMIZE 52-CARD PRESETS & COLORS' : 'BUILD DECKS & 1-CLICK STARTER PRE-CONS', icon: 'library', color: '#A855F7', badges: [{ label: isStdCards ? playingCardTheme.name.toUpperCase() : `${virtualDecks.length} DECKS`, color: '#A855F7' }] },
        { title: 'ALL CARDS', sub: 'BROWSE CARDS & NFC COLLECTION', icon: 'library', color: '#38BDF8', badges: [{ label: `${libraryCount} SAVED`, color: '#38BDF8' }] },
        { title: 'SETTINGS', sub: 'OPTICS · SEAT · INPUT · PAIR · STATS', icon: 'settings', color: '#2FC27B', badges: [{ label: mirrorMode === 'none' ? 'HANDHELD' : '45° GLASS', color: '#2FC27B' }] },
      ];
      const curIdx = menuIndex % 6;
      const cur = items[curIdx];
      return {
        eyebrow: 'TCGFIELD // MAIN MENU',
        title: cur.title,
        subtitle: cur.sub,
        icon: cur.icon,
        accentHex: cur.color,
        index: curIdx,
        total: 6,
        badges: cur.badges,
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'online-role') {
      const items = [
        { title: 'HOST MATCH', sub: 'CREATE ROOM CODE & SHARE QR · P1', icon: 'online' as const, color: '#38BDF8' },
        { title: 'JOIN MATCH', sub: 'ENTER FRIEND ROOM CODE · P2', icon: 'online' as const, color: '#2FC27B' },
        { title: 'INVITE / QR LINK', sub: 'SHARE ROOM CODE OR SCAN QR', icon: 'ready' as const, color: '#E5A93B' },
      ];
      const cur = items[menuIndex % 3];
      return {
        eyebrow: `ONLINE MATCH // ${roomCode}`,
        title: cur.title,
        subtitle: cur.sub,
        icon: cur.icon,
        accentHex: cur.color,
        index: menuIndex % 3,
        total: 3,
        badges: [{ label: connectionStatus === 'connected' ? 'ONLINE LINKED' : 'ROOM READY', color: cur.color }],
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'select-game') {
      const gIdx = Math.max(0, allGames.findIndex((g) => g.id === selectedGameId));
      const g = allGames[gIdx];
      return {
        eyebrow: `${playScope === 'online' ? 'ONLINE' : playScope === 'bot' ? 'VS BOT' : 'LOCAL BRIDGE'} // SELECT GAME`,
        title: g.name,
        subtitle: `${g.startingLife} ${g.lifeLabel} · 1V1 MATCH`,
        icon: 'game',
        accentHex: g.vfxTheme.primary || '#FF5422',
        index: gIdx,
        total: allGames.length,
        badges: [{ label: `${gIdx + 1} / ${allGames.length}`, color: g.vfxTheme.primary || '#E5A93B' }],
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'select-bot') {
      const diffs: BotDifficulty[] = ['easy', 'medium', 'hard'];
      const curIdx = menuIndex % 3;
      const d = diffs[curIdx];
      const m = BOT_DIFFICULTY_META[d];
      return {
        eyebrow: `${game.name.toUpperCase()} // BOT DIFFICULTY`,
        title: m.title,
        subtitle: m.subtitle,
        icon: 'vfx',
        accentHex: m.color,
        index: curIdx,
        total: 3,
        badges: [
          { label: 'EASY', color: d === 'easy' ? '#2FC27B' : '#66625B' },
          { label: 'MEDIUM', color: d === 'medium' ? '#E5A93B' : '#66625B' },
          { label: 'HARD', color: d === 'hard' ? '#FF5422' : '#66625B' },
        ],
        footerHint: isGlassConsole
          ? 'DIAL ↻ DIFFICULTY · ACTION ↵ START · PHASE ⌫ BACK'
          : 'TAP SIDES FOR DIFFICULTY · TAP CENTER TO START',
      };
    }

    if (holoScreen === 'select-format') {
      const isInputRow = menuIndex >= formatOptions.length;
      return {
        eyebrow: `${game.name.toUpperCase()} // FORMAT & INPUT`,
        title: isInputRow ? `INPUT: ${inputMethod.toUpperCase()}` : formatOptions[menuIndex].label,
        subtitle: isInputRow ? 'CYCLE TOUCH / NFC / VOICE / GLASS SCAN' : formatOptions[menuIndex].sub,
        icon: isInputRow ? (inputMethod === 'nfc' ? 'nfc' : inputMethod === 'glass-scan' ? 'scan' : 'settings') : 'game',
        accentHex: isInputRow ? '#38BDF8' : '#E5A93B',
        index: menuIndex % (formatOptions.length + 1),
        total: formatOptions.length + 1,
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'ready-lobby') {
      const isStdCards = game.cardSource.type === 'playing-cards';
      const items = [
        { title: lobbyReady[player] ? 'CANCEL READY' : 'READY UP', sub: 'SYNC WITH OPPONENT TO START COIN FLIP' },
        { title: 'START NOW', sub: '1-PHONE / INSTANT COIN FLIP → DUEL' },
        {
          title: `VS BOT (${BOT_DIFFICULTY_META[botDifficulty].label})`,
          sub: 'SOLO MATCH VS AI · EASY / MEDIUM / HARD',
        },
        {
          title: 'DEMO DUEL',
          sub:
            selectedGameId === 'mtg'
              ? 'SHIVAN DRAGON vs SERRA ANGEL'
              : selectedGameId === 'pokemon'
                ? 'CHARIZARD vs BLASTOISE'
                : 'DM + SET TRAP vs BLUE-EYES',
        },
        {
          title: isStdCards ? 'CARD THEME' : 'VIRTUAL DECKS',
          sub: isStdCards
            ? 'CUSTOMIZE 52-CARD PRESETS & COLORS'
            : activeDeck?.gameId === selectedGameId
              ? `ACTIVE: ${activeDeck.name.toUpperCase()}`
              : 'BUILD OR PICK STARTER PRE-CON DECK',
        },
        {
          title: mirrorMode === 'none' ? 'ARM 45° GLASS' : 'HANDHELD MODE',
          sub:
            mirrorMode === 'none'
              ? 'SWITCH TO MIRRORED BRIDGE (HIDES TOUCH)'
              : 'SWITCH TO UPRIGHT TOUCH CONTROLS',
        },
        { title: 'INVITE FRIEND / QR', sub: `ROOM ${roomCode} · 1-SCAN CLOUD LINK` },
        {
          title: 'SWITCH SEAT (SOLO)',
          sub: `PLAYING ${player.toUpperCase()} · TAP TO FLIP P1↔P2`,
        },
      ];
      const curIdx = menuIndex % 8;
      const cur = items[curIdx];
      return {
        eyebrow: `${playScope === 'online' ? 'ONLINE LOBBY' : 'LOCAL BRIDGE'} // ${roomCode}`,
        title: cur.title,
        subtitle: cur.sub,
        icon: curIdx === 2 || curIdx === 3 ? 'vfx' : curIdx === 4 ? 'library' : curIdx === 5 ? 'settings' : 'ready',
        accentHex:
          curIdx === 2
            ? '#2FC27B'
            : curIdx === 3
              ? '#E5A93B'
              : curIdx === 4
                ? '#A855F7'
                : curIdx === 5
                  ? '#2FC27B'
                  : lobbyReady.p1 && lobbyReady.p2
                    ? '#2FC27B'
                    : '#38BDF8',
        index: curIdx,
        total: 8,
        badges: [
          { label: lobbyReady.p1 ? 'P1 READY' : 'P1 WAIT', color: lobbyReady.p1 ? '#2FC27B' : '#A8A296' },
          { label: lobbyReady.p2 ? 'P2 READY' : 'P2 WAIT', color: lobbyReady.p2 ? '#2FC27B' : '#A8A296' },
        ],
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'post-match') {
      const items = [
        { title: 'REMATCH', sub: 'NEW COIN FLIP · SAME GAME' },
        { title: 'SWITCH GAME', sub: 'PICK ANOTHER CARTRIDGE' },
        { title: 'MAIN MENU', sub: 'RETURN TO CONSOLE HOME' },
        { title: 'UPRIGHT STATS', sub: 'VIEW SAVED MATCH HISTORY' },
      ];
      const cur = items[menuIndex % 4];
      const winText =
        duel.winner === 'draw' ? 'DRAW' : duel.winner ? `${duel.winner.toUpperCase()} WINS` : 'MATCH OVER';
      return {
        eyebrow: `${winText} // ${duel.life.p1} vs ${duel.life.p2} ${game.lifeLabel}`,
        title: cur.title,
        subtitle: cur.sub,
        icon: 'victory',
        accentHex: '#E5A93B',
        index: menuIndex % 4,
        total: 4,
        badges: [
          { label: `TURNS ${duel.turnNumber}`, color: '#38BDF8' },
          ...(duel.biggestHit ? [{ label: `MAX ${duel.biggestHit.amount}`, color: '#FF5422' }] : []),
        ],
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'holo-library-action') {
      const actions = [
        { title: 'ASSIGN NFC TAG', sub: 'READ & BIND NTAG215 TO THIS CARD', icon: 'nfc' as const, color: '#E5A93B' },
        { title: 'ENROLL GLASS SCAN', sub: 'CAPTURE 45° VISUAL HASH OFFLINE', icon: 'scan' as const, color: '#38BDF8' },
        { title: 'PREVIEW FX', sub: 'FIRE SUMMON / ATTACK SHADER', icon: 'vfx' as const, color: '#FF5422' },
        { title: 'SOLO TEST DUEL', sub: 'SUMMON DIRECTLY IN ARENA', icon: 'local' as const, color: '#2FC27B' },
        { title: 'ALL CARDS & DECKS', sub: 'BROWSE CATALOG & BUILD VIRTUAL DECKS', icon: 'library' as const, color: '#A855F7' },
      ];
      const cur = actions[libActionIndex % 5];
      return {
        eyebrow: activeHoloLibCard ? activeHoloLibCard.name.toUpperCase().slice(0, 22) : 'CARD ACTIONS',
        title: cur.title,
        subtitle: cur.sub,
        icon: cur.icon,
        accentHex: cur.color,
        index: libActionIndex % 5,
        total: 5,
        badges: activeHoloLibCard?.nfcUids.length
          ? [{ label: `NFC: ${activeHoloLibCard.nfcUids[0].slice(0, 11)}`, color: '#2FC27B' }]
          : [{ label: 'NO NFC TAG', color: '#A8A296' }],
        footerHint: menuNavHint,
      };
    }

    if (holoScreen === 'holo-settings') {
      const timerLabel =
        timerMode === 'round-40m' ? '40M ROUND' : timerMode === 'turn-60s' ? '60S TURN' : 'OFF';
      const items = [
        { title: `OPTICS: ${mirrorMode === 'none' ? 'READABLE' : '45° GLASS'}`, sub: 'SWITCH UPRIGHT HANDHELD ↔ 45° GLASS' },
        { title: touchHintsOn ? 'GAME HINTS: ON' : 'GAME HINTS: OFF', sub: 'REMINDERS FOR LEGAL PLAYS & GESTURES' },
        {
          title: pwaInstalled ? 'APP INSTALLED ✓' : 'INSTALL APP',
          sub: pwaInstalled
            ? 'RUNNING AS STANDALONE HOME SCREEN APP'
            : pwaCanPrompt
              ? '1-TAP ADD TO HOME SCREEN (FULL SCREEN)'
              : 'ADD TCGFIELD TO YOUR HOME SCREEN',
        },
        { title: `SEAT: ${player.toUpperCase()}`, sub: 'SWITCH BETWEEN PLAYER 1 & PLAYER 2' },
        { title: `INPUT: ${inputMethod.toUpperCase()}`, sub: 'CYCLE TOUCH / NFC / VOICE / GLASS SCAN' },
        { title: 'PAIR / HARDWARE SETUP', sub: 'ROOM LINK · QR CODE · CONTROLLER SETUP' },
        {
          title:
            parallaxMode === 'off'
              ? 'PARALLAX: OFF'
              : parallaxMode === 'tilt'
                ? 'PARALLAX: TILT'
                : 'PARALLAX: CAMERA',
          sub:
            parallaxMode === 'off'
              ? 'TAP FOR GYRO / MOUSE / CAMERA DEPTH'
              : parallaxSensorLabel || 'ACTIVE 3D WINDOW DEPTH',
        },
        { title: calOverlayOn ? 'CAL GRID: ON' : 'CAL GRID: OFF', sub: '202×252 MM 45° ALIGNMENT GUIDE' },
        { title: sfxOn ? 'AUDIO SFX: ON' : 'AUDIO SFX: MUTE', sub: 'SUMMON, ATTACK & CHIME CUES' },
        { title: `TIMER: ${timerLabel}`, sub: 'OPTIONAL 40M MATCH OR 60S TURN CLOCK' },
        { title: 'CUSTOM GAME BUILDER', sub: 'CREATE OR EDIT HOMEBREW CARTRIDGES' },
        { title: 'MATCH STATS', sub: 'OPEN SAVED MATCH HISTORY & LEDGER' },
      ];
      const curIdx = menuIndex % 12;
      const cur = items[curIdx];
      return {
        eyebrow: 'CONSOLE // SETTINGS',
        title: cur.title,
        subtitle: cur.sub,
        icon: 'settings',
        accentHex: '#2FC27B',
        index: curIdx,
        total: 12,
        footerHint: menuNavHint,
      };
    }

    return null;
  }, [activeDeck?.gameId, activeDeck?.name, activeHoloLibCard, allGames, botDifficulty, calOverlayOn, connectionStatus, duel.biggestHit, duel.life.p1, duel.life.p2, duel.turnNumber, duel.winner, formatOptions, game.cardSource.type, game.lifeLabel, game.name, holoScreen, inputMethod, isGlassConsole, libActionIndex, libraryCount, lobbyReady, menuIndex, menuNavHint, mirrorMode, parallaxMode, parallaxSensorLabel, playScope, player, playingCardTheme.name, roomCode, selectedGameId, sfxOn, timerMode, touchHintsOn, virtualDecks.length]);

  const turnGuidance = useMemo(
    () =>
      computeTurnGuidance({
        duel,
        game,
        player,
        myField,
        focusedFieldCard: seatDisplay.viewingOpponent ? null : (seatDisplay.fieldCard ?? activeMyFieldCard),
        hand: virtualHand,
        cardFlipped,
        viewingOpponent: seatDisplay.viewingOpponent,
        isGlassConsole,
      }),
    [activeMyFieldCard, cardFlipped, duel, game, isGlassConsole, myField, player, seatDisplay.fieldCard, seatDisplay.viewingOpponent, virtualHand],
  );

  const howToPlayGuide = useMemo(
    () => getHowToPlayGuide(game, duel.variant, isGlassConsole),
    [duel.variant, game, isGlassConsole],
  );

  const commanderOnBoard = useMemo(
    () =>
      Boolean(
        virtualCommander &&
          myField.some((fc) => fc.card.name.toLowerCase() === virtualCommander.name.toLowerCase()),
      ),
    [myField, virtualCommander],
  );

  const heroDragFeedback = useMemo<HeroDragFeedback | null>(
    () => (heroDragUi ? { dy: heroDragUi.dy, mode: heroDragUi.mode } : null),
    [heroDragUi],
  );

  const launchArena = (startScreen: HoloScreen = 'start-menu') => {
    playKeyClick();
    lastWinnerPromptedRef.current = null;
    setUndoStack([]);
    setInspectSide('self');
    setLocalInspectId(null);
    setViewScope('field');
    setGyIndex(0);
    setClashTargetId(null);
    setPrivatePeek(null);
    setCardFlipped(false);
    setInspectScroll(0);
    setMenuIndex(0);
    setLobbyReady({ p1: false, p2: false });
    setDuel(createInitialState(selectedGameId, selectedVariant));
    if (activeDeck && activeDeck.gameId === selectedGameId && activeDeck.entries.length > 0) {
      dealVirtualDeck(activeDeck);
    }
    setHoloScreen(startScreen);
    setView('arena');
  };

  const launchArenaWithVirtualDeck = (deck: VirtualDeck) => {
    playKeyClick();
    const { recommendedVariant } = dealVirtualDeckOpening(deck, ownedLookup);
    const variant = recommendedVariant ?? getDefaultVariant(deck.gameId);
    setSelectedGameId(deck.gameId);
    setSelectedVariant(variant);
    lastWinnerPromptedRef.current = null;
    setUndoStack([]);
    setInspectSide('self');
    setLocalInspectId(null);
    setViewScope('field');
    setGyIndex(0);
    setClashTargetId(null);
    setPrivatePeek(null);
    setCardFlipped(false);
    setInspectScroll(0);
    setMenuIndex(0);
    setLobbyReady({ p1: false, p2: false });
    const fresh = createInitialState(deck.gameId, variant);
    setDuel(fresh);
    sendMsg({ type: 'STATE_SYNC', state: fresh });
    dealVirtualDeck(deck);
    setVirtualHandOpen(true);
    setHoloScreen('duel');
    setView('arena');
  };

  const handleSaveAndExit = async (
    dest: 'stats' | 'setup',
    winner: PlayerId | 'draw' | 'unfinished',
  ) => {
    await recordMatch(buildMatchRecord(duelRef.current, player, winner));
    await refreshMatches();
    setExitOpen(false);
    setUndoStack([]);
    lastWinnerPromptedRef.current = null;
    setActiveTab(dest);
    setView('lobby');
  };

  const handleSaveAndRematch = async (winner: PlayerId | 'draw' | 'unfinished') => {
    await recordMatch(buildMatchRecord(duelRef.current, player, winner));
    await refreshMatches();
    const fresh = createInitialState(game.id, selectedVariant);
    setUndoStack([]);
    setInspectSide('self');
    setCardFlipped(false);
    setInspectScroll(0);
    lastWinnerPromptedRef.current = null;
    setDuel(fresh);
    sendMsg({ type: 'STATE_SYNC', state: fresh });
    setExitOpen(false);
  };

  const handleDiscardAndExit = () => {
    setExitOpen(false);
    setUndoStack([]);
    lastWinnerPromptedRef.current = null;
    setActiveTab('setup');
    setView('lobby');
  };

  const pairingDialogEl = (
    <PairingDialog
      open={pairingOpen}
      onClose={() => setPairingOpen(false)}
      syncMode={syncMode}
      onSyncModeChange={setSyncMode}
      roomCode={roomCode}
      onRoomCodeChange={setRoomCode}
      wsUrl={wsUrl}
      onWsUrlChange={setWsUrl}
      gameId={selectedGameId}
      player={player}
      internetMode={playScope === 'online'}
      initialOfferToken={initialOfferToken}
      connectionStatus={connectionStatus}
      statusDetail={statusDetail}
      onConnectLocal={connectLocal}
      onConnectWs={connectWs}
      onAttachP2P={attachP2P}
    />
  );

  if (view === 'lobby') {
    return (
      <main className="lobby">
        <div className="bench">
          <header className="masthead">
            <div className="brand-lockup">
              <div className="brand-badge-sq" aria-hidden="true">
                /\
              </div>
              <div>
                <h1 className="brand-title">TCGField</h1>
                <div className="spec-tags">
                  <span className="spec-tag">DUAL 45°</span>
                  <span className="spec-tag">PEPPER&apos;S GHOST</span>
                  <span className="spec-tag">UPRIGHT CONSOLE</span>
                </div>
              </div>
            </div>

            <nav className="masthead-tabs" aria-label="Workspace sections">
              <button
                type="button"
                className={activeTab === 'setup' ? 'tab-btn active' : 'tab-btn'}
                aria-current={activeTab === 'setup' ? 'page' : undefined}
                onClick={() => {
                  playKeyClick();
                  setActiveTab('setup');
                }}
              >
                01 SETUP
              </button>
              <button
                type="button"
                className={activeTab === 'library' ? 'tab-btn active' : 'tab-btn'}
                aria-current={activeTab === 'library' ? 'page' : undefined}
                onClick={() => {
                  playKeyClick();
                  setActiveTab('library');
                }}
              >
                02 LIBRARY [{libraryCount}]
              </button>
              <button
                type="button"
                className={activeTab === 'stats' ? 'tab-btn active' : 'tab-btn'}
                aria-current={activeTab === 'stats' ? 'page' : undefined}
                onClick={() => {
                  playKeyClick();
                  setActiveTab('stats');
                  void refreshMatches();
                }}
              >
                03 STATS [{matches.length}]
              </button>
            </nav>

            <div className="masthead-actions">
              <button
                type="button"
                className="keycap keycap-signal"
                onClick={() => {
                  playKeyClick();
                  setView('arena');
                }}
              >
                ← CONSOLE
              </button>
              <button
                type="button"
                className="keycap"
                onClick={toggleSfx}
                aria-pressed={sfxOn}
              >
                <span className="led-dot" data-on={sfxOn} />
                <span>SFX {sfxOn ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </header>

          {activeTab === 'setup' && (
            <>
              <div className="preflight-strip" role="status">
                <span className="preflight-item">
                  <span className={`dot dot-${connectionStatus}`} />
                  <strong>LINK:</strong>{' '}
                  {connectionStatus === 'connected'
                    ? syncMode.toUpperCase()
                    : 'UNPAIRED'}
                </span>
                <span className="preflight-item">
                  <strong>OPTICS:</strong>{' '}
                  {mirrorMode === 'flip-y'
                    ? '45° FLIP Y'
                    : mirrorMode === 'flip-x'
                      ? 'FLIP X'
                      : 'FLAT'}
                </span>
                <span className="preflight-item">
                  <strong>VOICE:</strong> {isVoiceSupported() ? 'READY' : 'UNAVAIL'}
                </span>
                <span className="preflight-item">
                  <strong>SFX:</strong> {sfxOn ? 'ON' : 'MUTE'}
                </span>
                <span className="preflight-steps">
                  1. PAIR UPRIGHT → 2. BRIGHTNESS 100% → 3. ARM &amp; PLACE SCREEN-DOWN
                </span>
              </div>

              <div className="bench-grid">
                {/* LEFT RACK: Game Cartridges + Mode */}
                <section className="rack-panel" aria-labelledby="rack-games-heading">
                  <div className="rack-head">
                    <span id="rack-games-heading" className="rack-index">
                      01 // GAME CARTRIDGES
                    </span>
                    <div className="row-gap" style={{ gap: 8 }}>
                      <span className="rack-meta">{allGames.length} LOADED</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          playKeyClick();
                          setEditingGame(null);
                          setGameBuilderOpen(true);
                        }}
                      >
                        + NEW GAME
                      </button>
                    </div>
                  </div>

                  <div className="cartridge-list" role="radiogroup" aria-label="Select game cartridge">
                    {allGames.map((g) => {
                      const selected = selectedGameId === g.id;
                      const isCustom = isCustomGameId(g.id);
                      return (
                        <label key={g.id} className="cartridge">
                          <input
                            type="radio"
                            name="tcg-game"
                            checked={selected}
                            onChange={() => {
                              playKeyClick();
                              setSelectedGameId(g.id);
                              setSelectedVariant(getDefaultVariant(g.id));
                            }}
                          />
                          <span className="cartridge-name">{g.name}</span>
                          <span className="cartridge-spec">
                            {g.startingLife} {g.lifeLabel} · {g.cardSource.type.toUpperCase()}
                            {isCustom ? ' · USER' : ''}
                          </span>
                          <span className="cartridge-state">
                            {isCustom && (
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditingGame(g);
                                  setGameBuilderOpen(true);
                                }}
                              >
                                EDIT
                              </button>
                            )}
                            <span>{selected ? '■ ARMED' : '○'}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {game.lifeVariants && Object.keys(game.lifeVariants).length > 0 && (
                    <div className="stack">
                      <span className="label">Rule Variant</span>
                      <div className="segmented">
                        {Object.entries(game.lifeVariants).map(([key, total]) => (
                          <button
                            key={key}
                            type="button"
                            className={selectedVariant === key ? 'seg active' : 'seg'}
                            onClick={() => {
                              playKeyClick();
                              setSelectedVariant(key);
                            }}
                          >
                            {formatVariantLabel(key)} ({total})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {game.cardSource.type === 'playing-cards' ? (
                    <div className="stack">
                      <div className="row-between wrap">
                        <span className="label">Playing Card Set Theme</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => {
                            playKeyClick();
                            setLibraryInitialCatalogGameId(game.id);
                            setLibraryInitialSubTab('catalog');
                            setActiveTab('library');
                          }}
                        >
                          Customize Colors →
                        </button>
                      </div>
                      <select
                        className="select-input"
                        aria-label="Playing card set theme"
                        value={playingCardTheme.id}
                        onChange={(e) => {
                          const preset = PLAYING_CARD_THEMES.find((p) => p.id === e.target.value);
                          if (preset) updatePlayingCardTheme(preset);
                        }}
                      >
                        {PLAYING_CARD_THEMES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}{p.fourColorSuits ? ' (4-Color Suits)' : ''}
                          </option>
                        ))}
                        {!PLAYING_CARD_THEMES.some((p) => p.id === playingCardTheme.id) && (
                          <option value={playingCardTheme.id}>Custom Palette</option>
                        )}
                      </select>
                    </div>
                  ) : (
                    <div className="stack">
                      <div className="row-between wrap">
                        <span className="label">Virtual Deck (Play Without Physical Cards)</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => {
                            playKeyClick();
                            setLibraryInitialCatalogGameId(null);
                            setLibraryInitialSubTab('decks');
                            setActiveTab('library');
                          }}
                        >
                          Build Deck →
                        </button>
                      </div>
                      <select
                        className="select-input"
                        aria-label="Virtual deck for arena"
                        value={activeDeck?.gameId === selectedGameId ? activeDeck.id : ''}
                        onChange={(e) => setActiveDeckId(e.target.value || null)}
                      >
                        <option value="">None — Physical Cards / NFC / Scan</option>
                        {decksForSelectedGame.length > 0 && (
                          <optgroup label="Your Virtual Decks">
                            {decksForSelectedGame.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.entries.reduce((s, x) => s + x.count, 0)} cards)
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {starterDecksForSelectedGame.length > 0 && (
                          <optgroup label="1-Click Starter Pre-Con Decks">
                            {starterDecksForSelectedGame.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.entries.reduce((s, x) => s + x.count, 0)} cards)
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>
                  )}
                </section>

                {/* RIGHT RACK: Interactive Optical Bridge Seat + Pre-Mount Sync */}
                <section className="rack-panel" aria-labelledby="rack-bridge-heading">
                  <div className="rack-head">
                    <span id="rack-bridge-heading" className="rack-index">
                      02 // BRIDGE SEAT &amp; LINK
                    </span>
                    <span className="rack-meta">PAIR BEFORE MOUNT</span>
                  </div>

                  <BridgeSchematic player={player} onSelectPlayer={setPlayer} />

                  <div className="stack">
                    <span className="label">Mount Mode (Optics Orientation)</span>
                    <div className="segmented">
                      <button
                        type="button"
                        className={mirrorMode === 'flip-y' ? 'seg active' : 'seg'}
                        onClick={() => {
                          playKeyClick();
                          setMirrorMode('flip-y');
                        }}
                      >
                        Bridge 45° · Flip Y
                      </button>
                      <button
                        type="button"
                        className={mirrorMode === 'none' ? 'seg active' : 'seg'}
                        onClick={() => {
                          playKeyClick();
                          setMirrorMode('none');
                        }}
                      >
                        Handheld · Flat
                      </button>
                    </div>
                  </div>

                  <fieldset className="input-method-fieldset">
                    <legend className="label">Card Input Method</legend>
                    <div className="input-method-grid">
                      {(
                        [
                          { id: 'nfc', title: 'NFC Tags', sub: 'PN532 / Web NFC tap' },
                          { id: 'voice', title: 'Voice Cues', sub: 'Auto-arm mic triggers' },
                          { id: 'glass-scan', title: 'Glass Scan', sub: '45° visual brackets' },
                          { id: 'touch', title: 'Touch / Manual', sub: 'Upright dock & search' },
                        ] as Array<{ id: CardInputMethod; title: string; sub: string }>
                      ).map((opt) => (
                        <label key={opt.id} className="input-method-card">
                          <input
                            type="radio"
                            name="card-input-method"
                            value={opt.id}
                            checked={inputMethod === opt.id}
                            onChange={() => {
                              playKeyClick();
                              setInputMethod(opt.id);
                            }}
                          />
                          <span className="input-method-copy">
                            <span className="input-method-title">{opt.title}</span>
                            <span className="input-method-sub">{opt.sub}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="input-method-hint">
                      {inputMethod === 'nfc' && (
                        <>
                          <span>
                            Tap NTAG215 sleeves on the center ring. Unassigned tags open the bind prompt mid-game.
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              playKeyClick();
                              setActiveTab('library');
                            }}
                          >
                            Open Tag Station
                          </button>
                        </>
                      )}
                      {inputMethod === 'voice' && (
                        <span>
                          {isVoiceSupported()
                            ? 'Mic auto-arms in Arena. Say "Summon Dark Magician", "Attack", "Defend", "Flip a coin", or "Inspect …".'
                            : 'SpeechRecognition unavailable in this browser — try Chrome/Edge or Glass Scan.'}
                        </span>
                      )}
                      {inputMethod === 'glass-scan' && (
                        <span>
                          Projects 63:88 corner brackets on the glass. Tap SCAN (or S) for a 1-tap burst that auto-summons recognized cards offline.
                        </span>
                      )}
                      {inputMethod === 'touch' && (
                        <span>
                          No NFC or mic required. Use ACTIONS, Library search, and quick cards on the auto-hiding upright dock.
                        </span>
                      )}
                    </div>
                  </fieldset>

                  <div className="stack">
                    <span className="label">Sync Transport (Nearby Phones First)</span>
                    <div className="segmented">
                      <button
                        type="button"
                        className={syncMode === 'p2p' ? 'seg active' : 'seg'}
                        onClick={() => {
                          playKeyClick();
                          setSyncMode('p2p');
                        }}
                      >
                        Direct P2P
                      </button>
                      <button
                        type="button"
                        className={syncMode === 'local' ? 'seg active' : 'seg'}
                        onClick={() => {
                          playKeyClick();
                          setSyncMode('local');
                        }}
                      >
                        2-Tab Local
                      </button>
                      <button
                        type="button"
                        className={syncMode === 'ws' ? 'seg active' : 'seg'}
                        onClick={() => {
                          playKeyClick();
                          setSyncMode('ws');
                        }}
                      >
                        WS / ESP32
                      </button>
                    </div>
                    <button
                      type="button"
                      className="keycap"
                      onClick={() => {
                        playKeyClick();
                        setPairingOpen(true);
                      }}
                    >
                      <span className={`dot dot-${connectionStatus}`} />
                      <span>
                        {connectionStatus === 'connected'
                          ? `LINKED (${syncMode.toUpperCase()}) — MANAGE`
                          : 'PAIR PHONES (UPRIGHT)'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="keycap keycap-signal launch-key"
                    onClick={() => launchArena('start-menu')}
                  >
                    ENTER HOLOGRAM CONSOLE →
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => launchArena('duel')}
                  >
                    Quick-Start Duel (Skip Start Menu)
                  </button>

                  <p className="muted-note">
                    Inside the arena, the canvas locks to pure <code>#000000</code> so only projected artwork and HUD marks reflect off the 45° glass. Setup, Library, and Stats always stay upright here.
                  </p>
                </section>
              </div>
            </>
          )}

          {activeTab === 'library' && (
            <LibraryWorkspace
              mode="page"
              visible={activeTab === 'library'}
              activeGameId={selectedGameId}
              activeDeckId={activeDeckId}
              initialSubTab={libraryInitialSubTab}
              initialCatalogGameId={libraryInitialCatalogGameId}
              playingCardTheme={playingCardTheme}
              onPlayingCardThemeChange={updatePlayingCardTheme}
              canSyncPeer={connectionStatus === 'connected'}
              listeningForNfcCardId={listeningNfcCardId}
              lastNfcNotice={lastNfcNotice}
              lastTappedUid={lastTappedUid}
              onRequestListenNfc={setListeningNfcCardId}
              onSyncPeer={(cards: LibraryCard[]) => sendMsg({ type: 'LIBRARY_SYNC', cards })}
              onSummonCard={(gameId, card) => {
                setSelectedGameId(gameId);
                setSelectedVariant(getDefaultVariant(gameId));
                const base = createInitialState(gameId, getDefaultVariant(gameId));
                const { next } = resolveSummonRule(base, getGameById(gameId), player, card);
                lastWinnerPromptedRef.current = null;
                setUndoStack([]);
                setInspectSide('self');
                setDuel(next);
                playSummon();
                setHoloScreen('duel');
                setView('arena');
              }}
              onPlayVirtualDeck={launchArenaWithVirtualDeck}
              onDecksChanged={() => void refreshVirtualDecks()}
              onLibraryChanged={() => void refreshLibraryCount()}
              refreshKey={libraryRefreshKey}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              matches={matches}
              libraryCards={libraryCards}
              onClearHistory={async () => {
                await clearMatches();
                await refreshMatches();
              }}
              onLaunchSetup={() => setActiveTab('setup')}
            />
          )}

          <footer className="bench-foot">
            <span>TCGFIELD · OPEN-SOURCE 1V1 TABLETOP PROJECTION</span>
            <span>OPEN-SOURCE · NO ACCOUNT NEEDED · SAVED ON DEVICE</span>
          </footer>
        </div>

        {pairingDialogEl}

      <QuickInviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roomCode={roomCode}
        onNewRoomCode={() => setRoomCode(randomRoomCode())}
        wsUrl={wsUrl}
        gameId={game.id}
        gameName={game.name}
        player={player}
        connectionStatus={connectionStatus}
        onOpenAdvancedPairing={() => setPairingOpen(true)}
      />

        <GameBuilderDialog
          open={gameBuilderOpen}
          editingGame={editingGame}
          onClose={() => setGameBuilderOpen(false)}
          onSaved={(saved) => {
            setGameVersion((v) => v + 1);
            setSelectedGameId(saved.id);
            setSelectedVariant(getDefaultVariant(saved.id));
          }}
          onDeleted={(deletedId) => {
            setGameVersion((v) => v + 1);
            if (selectedGameId === deletedId) {
              setSelectedGameId(BUILT_IN_GAMES[0].id);
              setSelectedVariant(getDefaultVariant(BUILT_IN_GAMES[0].id));
            }
          }}
        />
      </main>
    );
  }

  const mirrorClass =
    mirrorMode === 'flip-y' ? 'stage-mirror-y' : mirrorMode === 'flip-x' ? 'stage-mirror-x' : '';
  const handActiveInDuel = holoScreen === 'duel' && virtualHandOpen;
  const selectedHandCard =
    selectedHandIdx !== null && selectedHandIdx >= 0 && selectedHandIdx < virtualHand.length
      ? virtualHand[selectedHandIdx]
      : null;

  return (
    <main
      className={[
        'arena',
        arenaShake ? 'shake' : '',
        handActiveInDuel ? 'arena-hand-dim' : '',
        holoScreen === 'holo-library' ? 'arena-gallery-mode' : '',
        mirrorMode === 'none' && controlsVisible ? 'controls-open-flat' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('.gallery-hold-menu') ||
          target?.closest('.handheld-popover') ||
          target?.closest('.game-scrim-overlay') ||
          target?.closest('.void-wheel-orb') ||
          target?.closest('dialog')
        ) {
          return;
        }
        if (holoScreen === 'holo-library') {
          e.preventDefault();
          playKeyClick();
          dismissGalleryHint();
          const zone = classifyGalleryHit(e.clientX, e.clientY);
          if (zone === 'center-card') {
            setGalleryVoidMenuOpen(false);
            setGalleryCardMenuOpen(true);
          } else if (zone === 'left-card') {
            glideGalleryTo(safeGalleryIdx - 1);
            setGalleryVoidMenuOpen(false);
            setGalleryCardMenuOpen(true);
          } else if (zone === 'right-card') {
            glideGalleryTo(safeGalleryIdx + 1);
            setGalleryVoidMenuOpen(false);
            setGalleryCardMenuOpen(true);
          } else {
            setGalleryCardMenuOpen(false);
            setGalleryVoidMenuOpen(true);
          }
          return;
        }
        if (holoScreen === 'duel' && !virtualHandOpen) {
          e.preventDefault();
          playKeyClick();
          dismissTouchHint();
          const hit = stageHitTestRef.current?.(e.clientX, e.clientY) ?? { kind: 'void' as const };
          if (hit.kind === 'field-card') {
            focusFieldCardById(hit.instanceId);
            setLifePadOpen(false);
            setToolsPopoverOpen(false);
            setCardSheetOpen(true);
            return;
          }
          setLifePadOpen(false);
          if (hit.kind === 'hero-card' && stageActiveCard) {
            setToolsPopoverOpen(false);
            setCardSheetOpen(true);
          } else {
            setCardSheetOpen(false);
            setToolsPopoverOpen(true);
          }
        }
      }}
      onPointerDown={(e) => {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('.touch-overlay') ||
          target?.closest('.virtual-hand-overlay') ||
          target?.closest('.holo-corner-pill') ||
          target?.closest('.dock-peek-btn') ||
          target?.closest('.floating-hand-pill') ||
          target?.closest('.void-action-pill') ||
          target?.closest('.void-wheel-orb') ||
          target?.closest('.void-center-orb-dock') ||
          target?.closest('.game-scrim-overlay') ||
          target?.closest('.install-app-pill') ||
          target?.closest('.guided-step-bar') ||
          target?.closest('.portrait-rotate-banner') ||
          target?.closest('.handheld-rail') ||
          target?.closest('.handheld-popover') ||
          target?.closest('.handheld-reaction-bar') ||
          target?.closest('.handheld-gesture-hint') ||
          target?.closest('.gallery-hold-menu') ||
          target?.closest('.gallery-empty-pill') ||
          target?.closest('dialog')
        ) {
          arenaPointerStartRef.current = null;
          arenaScrollDragRef.current = null;
          galleryGestureRef.current = null;
          duelDragRef.current = null;
          return;
        }

        if (holoScreen === 'holo-library') {
          if (galleryHoldTimerRef.current !== null) {
            window.clearTimeout(galleryHoldTimerRef.current);
            galleryHoldTimerRef.current = null;
          }
          if (galleryCardMenuOpen || galleryVoidMenuOpen) {
            arenaPointerStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
            galleryGestureRef.current = null;
            return;
          }
          const m = galleryMotionRef.current;
          const wasCoasting = Math.abs(m.vel) > 0.5;
          m.vel = 0;
          m.targetIndex = null;
          const hitZone = classifyGalleryHit(e.clientX, e.clientY);
          const nowPerf = performance.now();
          const gesture = {
            x: e.clientX,
            y: e.clientY,
            startPos: m.pos,
            samples: [{ x: e.clientX, t: nowPerf }],
            moved: false,
            holdFired: false,
            wasCoasting,
            hitZone,
          };
          galleryGestureRef.current = gesture;
          arenaScrollDragRef.current = cardFlipped ? { lastY: e.clientY, moved: false } : null;

          galleryHoldTimerRef.current = window.setTimeout(() => {
            galleryHoldTimerRef.current = null;
            if (galleryGestureRef.current !== gesture || gesture.moved) return;
            gesture.holdFired = true;
            m.dragging = false;
            m.vel = 0;
            playKeyClick();
            dismissGalleryHint();
            if (gesture.hitZone === 'center-card') {
              setGalleryVoidMenuOpen(false);
              setGalleryCardMenuOpen(true);
            } else if (gesture.hitZone === 'left-card') {
              glideGalleryTo(safeGalleryIdx - 1);
              setGalleryVoidMenuOpen(false);
              setGalleryCardMenuOpen(true);
            } else if (gesture.hitZone === 'right-card') {
              glideGalleryTo(safeGalleryIdx + 1);
              setGalleryVoidMenuOpen(false);
              setGalleryCardMenuOpen(true);
            } else {
              setGalleryCardMenuOpen(false);
              setGalleryVoidMenuOpen(true);
            }
          }, 380);
          return;
        }

        arenaPointerStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
        duelHoldFiredRef.current = false;
        if (duelHoldTimerRef.current !== null) {
          window.clearTimeout(duelHoldTimerRef.current);
          duelHoldTimerRef.current = null;
        }
        const stageHit =
          holoScreen === 'duel' && !virtualHandOpen
            ? (stageHitTestRef.current?.(e.clientX, e.clientY) ?? { kind: 'void' as const })
            : { kind: 'void' as const };
        if (holoScreen === 'duel' && cardFlipped) {
          arenaScrollDragRef.current = { lastY: e.clientY, moved: false };
          duelDragRef.current = null;
        } else {
          arenaScrollDragRef.current = null;
          const onHeroCard =
            holoScreen === 'duel' &&
            !virtualHandOpen &&
            !cardSheetOpen &&
            !lifePadOpen &&
            !toolsPopoverOpen &&
            !touchGuideOpen &&
            Boolean(stageActiveCard) &&
            stageHit.kind === 'hero-card';
          duelDragRef.current =
            holoScreen === 'duel' && !virtualHandOpen
              ? { x: e.clientX, y: e.clientY, onHeroCard, active: false }
              : null;
          if (onHeroCard && e.button === 0) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore synthetic pointer capture errors
            }
          }
        }
        if (
          holoScreen === 'duel' &&
          !virtualHandOpen &&
          !cardSheetOpen &&
          !lifePadOpen &&
          !toolsPopoverOpen &&
          !touchGuideOpen
        ) {
          duelHoldTimerRef.current = window.setTimeout(() => {
            duelHoldTimerRef.current = null;
            duelHoldFiredRef.current = true;
            duelDragRef.current = null;
            setHeroDragUi(null);
            playKeyClick();
            dismissTouchHint();
            if (stageHit.kind === 'field-card') {
              focusFieldCardById(stageHit.instanceId);
              setLifePadOpen(false);
              setToolsPopoverOpen(false);
              setCardSheetOpen(true);
              return;
            }
            setLifePadOpen(false);
            if (stageHit.kind === 'hero-card' && stageActiveCard) {
              setToolsPopoverOpen(false);
              setCardSheetOpen(true);
            } else {
              setCardSheetOpen(false);
              setToolsPopoverOpen(true);
            }
          }, 420);
        }
      }}
      onPointerMove={(e) => {
        if (holoScreen === 'holo-library' && galleryGestureRef.current) {
          const g = galleryGestureRef.current;
          const dx = e.clientX - g.x;
          const dy = e.clientY - g.y;
          if (Math.hypot(dx, dy) > 10 && galleryHoldTimerRef.current !== null) {
            window.clearTimeout(galleryHoldTimerRef.current);
            galleryHoldTimerRef.current = null;
          }
          if (cardFlipped && arenaScrollDragRef.current && Math.abs(dy) >= Math.abs(dx)) {
            const sdy = e.clientY - arenaScrollDragRef.current.lastY;
            if (Math.abs(sdy) > 3) {
              arenaScrollDragRef.current.moved = true;
              g.moved = true;
              arenaScrollDragRef.current.lastY = e.clientY;
              setInspectScroll((s) => Math.max(0, Math.min(1, s - sdy / 220)));
            }
            return;
          }
          if (
            !cardFlipped &&
            !g.holdFired &&
            galleryItems.length > 0 &&
            (Math.abs(dx) > 8 || galleryMotionRef.current.dragging)
          ) {
            g.moved = true;
            const m = galleryMotionRef.current;
            m.dragging = true;
            m.targetIndex = null;
            const cardPx = Math.max(115, Math.min(240, window.innerWidth * 0.25));
            const maxIdx = Math.max(0, galleryItems.length - 1);
            let nextPos = g.startPos - dx / cardPx;
            if (nextPos < 0) nextPos *= 0.28;
            else if (nextPos > maxIdx) nextPos = maxIdx + (nextPos - maxIdx) * 0.28;
            m.pos = nextPos;
            const nowPerf = performance.now();
            g.samples.push({ x: e.clientX, t: nowPerf });
            while (g.samples.length > 2 && nowPerf - g.samples[0].t > 95) {
              g.samples.shift();
            }
            dismissGalleryHint();
          }
          return;
        }

        if (duelHoldTimerRef.current !== null && arenaPointerStartRef.current) {
          if (
            Math.hypot(
              e.clientX - arenaPointerStartRef.current.x,
              e.clientY - arenaPointerStartRef.current.y,
            ) > 10
          ) {
            window.clearTimeout(duelHoldTimerRef.current);
            duelHoldTimerRef.current = null;
          }
        }
        // Live push-UP-to-attack / pull-DOWN-for-utility drag feedback on the hero card
        const dDrag = duelDragRef.current;
        if (
          dDrag &&
          dDrag.onHeroCard &&
          holoScreen === 'duel' &&
          !cardFlipped &&
          !virtualHandOpen &&
          duel.turn === player &&
          !duel.winner
        ) {
          const dx = e.clientX - dDrag.x;
          const dy = e.clientY - dDrag.y;
          const dragCommitPx = Math.max(36, Math.min(50, window.innerHeight * 0.11));
          if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.05) {
            dDrag.active = true;
            if (dy < -12) {
              if (seatDisplay.viewingOpponent) {
                setHeroDragUi({
                  dx,
                  dy,
                  mode: 'attack',
                  label: dy < -dragCommitPx ? 'RELEASE: TARGET ATTACK' : 'PUSH ↑ TO TARGET',
                  attackChoiceIdx: 0,
                });
              } else if (game.id === 'playing-cards') {
                setHeroDragUi({
                  dx,
                  dy,
                  mode: 'attack',
                  label:
                    duel.variant === 'blackjack'
                      ? dy < -dragCommitPx
                        ? 'RELEASE: HIT (+1 CARD)'
                        : 'PUSH ↑ TO HIT'
                      : dy < -dragCommitPx
                        ? 'RELEASE: FLIP & CLASH'
                        : 'PUSH ↑ TO FLIP',
                  attackChoiceIdx: 0,
                });
              } else {
                const guard = getAttackGuardReason(duel, game, player);
                if (guard) {
                  setHeroDragUi({
                    dx,
                    dy,
                    mode: 'blocked',
                    label: guard,
                    attackChoiceIdx: 0,
                  });
                } else {
                  const multiAttacks = cardMechanics?.attacks ?? [];
                  const pickIdx =
                    multiAttacks.length > 1 && dx > 34
                      ? 1
                      : 0;
                  const chosen = multiAttacks[pickIdx];
                  const atkLabel =
                    multiAttacks.length > 1 && chosen
                      ? `${chosen.name.toUpperCase()} (${chosen.damage})`
                      : 'ATTACK!';
                  setHeroDragUi({
                    dx,
                    dy,
                    mode: 'attack',
                    label: dy < -dragCommitPx ? `RELEASE: ${atkLabel}` : `PUSH ↑ ${atkLabel}`,
                    attackChoiceIdx: pickIdx,
                  });
                }
              }
            } else if (dy > 12 && !seatDisplay.viewingOpponent && turnGuidance.pullActionLabel) {
              setHeroDragUi({
                dx,
                dy,
                mode: 'utility',
                label:
                  dy > dragCommitPx
                    ? `RELEASE: ${turnGuidance.pullActionLabel}`
                    : `PULL ↓ ${turnGuidance.pullActionLabel}`,
                attackChoiceIdx: 0,
              });
            } else {
              setHeroDragUi(null);
            }
          } else if (dDrag.active && Math.abs(dy) <= 12) {
            setHeroDragUi(null);
          }
        }
        const drag = arenaScrollDragRef.current;
        if (!drag || !cardFlipped) return;
        const dy = e.clientY - drag.lastY;
        if (Math.abs(dy) > 3) {
          drag.moved = true;
          drag.lastY = e.clientY;
          setInspectScroll((s) => Math.max(0, Math.min(1, s - dy / 220)));
        }
      }}
      onPointerCancel={() => {
        if (galleryHoldTimerRef.current !== null) {
          window.clearTimeout(galleryHoldTimerRef.current);
          galleryHoldTimerRef.current = null;
        }
        if (duelHoldTimerRef.current !== null) {
          window.clearTimeout(duelHoldTimerRef.current);
          duelHoldTimerRef.current = null;
        }
        duelHoldFiredRef.current = false;
        duelDragRef.current = null;
        setHeroDragUi(null);
        galleryGestureRef.current = null;
        galleryMotionRef.current.dragging = false;
        arenaPointerStartRef.current = null;
        arenaScrollDragRef.current = null;
      }}
      onPointerUp={(e) => {
        if (galleryHoldTimerRef.current !== null) {
          window.clearTimeout(galleryHoldTimerRef.current);
          galleryHoldTimerRef.current = null;
        }
        if (duelHoldTimerRef.current !== null) {
          window.clearTimeout(duelHoldTimerRef.current);
          duelHoldTimerRef.current = null;
        }
        if (holoScreen === 'holo-library') {
          const start = arenaPointerStartRef.current;
          arenaPointerStartRef.current = null;
          arenaScrollDragRef.current = null;
          if (galleryCardMenuOpen || galleryVoidMenuOpen) {
            if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 18) {
              closeGalleryMenus();
            }
            galleryGestureRef.current = null;
            return;
          }
          const g = galleryGestureRef.current;
          galleryGestureRef.current = null;
          if (!g || g.holdFired) return;
          const m = galleryMotionRef.current;
          if (m.dragging) {
            m.dragging = false;
            const first = g.samples[0];
            const last = g.samples[g.samples.length - 1];
            const dtMs = last.t - first.t;
            const cardPx = Math.max(115, Math.min(240, window.innerWidth * 0.25));
            if (dtMs >= 12) {
              const rawVel = -((last.x - first.x) / cardPx) / (dtMs / 1000);
              const clampedVel = Math.max(-24, Math.min(24, rawVel));
              m.vel = Math.abs(clampedVel) < 0.55 ? 0 : clampedVel;
            } else {
              m.vel = 0;
            }
            return;
          }
          if (g.moved || g.wasCoasting) return;
          if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 18) {
            if (g.hitZone === 'center-card') {
              playCardFlip();
              setCardFlipped((f) => !f);
              setInspectScroll(0);
              dismissGalleryHint();
            } else if (g.hitZone === 'left-card') {
              glideGalleryTo(safeGalleryIdx - 1);
            } else if (g.hitZone === 'right-card') {
              glideGalleryTo(safeGalleryIdx + 1);
            }
          }
          return;
        }

        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        const drag = arenaScrollDragRef.current;
        arenaScrollDragRef.current = null;
        const start = arenaPointerStartRef.current;
        arenaPointerStartRef.current = null;
        const dDrag = duelDragRef.current;
        duelDragRef.current = null;
        const curHeroDrag = heroDragUi;
        if (curHeroDrag) setHeroDragUi(null);
        if (duelHoldFiredRef.current) {
          duelHoldFiredRef.current = false;
          return;
        }
        if (drag?.moved) {
          return;
        }
        if (!start) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        const now = Date.now();
        const dragCommitPx = Math.max(36, Math.min(50, window.innerHeight * 0.11));

        // Direct manipulation on Hero Card in Duel: Push UP -> Attack / Hit / Target; Pull DOWN -> Defend / Tap / +Energy / Stand
        if (
          dDrag?.onHeroCard &&
          holoScreen === 'duel' &&
          !virtualHandOpen &&
          !cardFlipped &&
          duel.turn === player &&
          !duel.winner &&
          Math.abs(dy) > dragCommitPx &&
          Math.abs(dy) > Math.abs(dx) * 1.05
        ) {
          dismissTouchHint();
          if (dy < -dragCommitPx) {
            if (seatDisplay.viewingOpponent && activeOppFieldCard) {
              playClashLock();
              setClashTargetId(activeOppFieldCard.instanceId);
              setInspectSide('self');
              setLocalInspectId(null);
            } else if (game.cardSource.type === 'playing-cards') {
              void handleDrawRandomCard(player);
            } else {
              handleSmartAttackOrClash(curHeroDrag?.attackChoiceIdx ?? 0);
            }
          } else if (dy > dragCommitPx && !seatDisplay.viewingOpponent) {
            handlePullHeroAction();
          }
          arenaLastTapRef.current = null;
          return;
        }

        // Vertical swipe UP from empty void / lower area -> Open floating fanned hand (or draw playing card)
        if (
          holoScreen === 'duel' &&
          !virtualHandOpen &&
          !cardFlipped &&
          !dDrag?.onHeroCard &&
          dy < -dragCommitPx &&
          Math.abs(dy) > Math.abs(dx) * 1.2
        ) {
          dismissTouchHint();
          if (game.cardSource.type === 'playing-cards') {
            void handleDrawRandomCard(player);
          } else {
            handleOpenVirtualHand();
          }
          arenaLastTapRef.current = null;
          return;
        }
        // Horizontal swipe -> Dial / Field Carousel
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          dismissTouchHint();
          if (holoScreen !== 'duel') handleHoloDial(dx < 0 ? 1 : -1);
          else handleCarouselStep(dx < 0 ? 1 : -1);
          arenaLastTapRef.current = null;
          return;
        }
        // Direct tap on 3D Console Menus (left=prev, center=select, right=next)
        if (holoScreen !== 'duel' && Math.hypot(dx, dy) < 18) {
          const ratio = e.clientX / Math.max(1, window.innerWidth);
          if (ratio < 0.28) handleHoloDial(-1);
          else if (ratio > 0.72) handleHoloDial(1);
          else handleHoloConfirm();
          arenaLastTapRef.current = null;
          return;
        }
        // Light-dismiss open popovers on empty tap
        if (
          holoScreen === 'duel' &&
          Math.hypot(dx, dy) < 18 &&
          (cardSheetOpen || lifePadOpen || toolsPopoverOpen || touchGuideOpen)
        ) {
          closeHandheldPopovers();
          arenaLastTapRef.current = null;
          return;
        }
        // Pure Void Duel tap: raycasted exact card hit (flanking focuses, hero flips, void never steals card tap!)
        if (holoScreen === 'duel' && !virtualHandOpen && !controlsVisible && Math.hypot(dx, dy) < 18) {
          dismissTouchHint();
          const hit = stageHitTestRef.current?.(e.clientX, e.clientY) ?? { kind: 'void' as const };
          if (hit.kind === 'field-card' && focusFieldCardById(hit.instanceId)) {
            arenaLastTapRef.current = { x: e.clientX, y: e.clientY, t: now };
            return;
          }
          if (hit.kind === 'hero-card' && stageActiveCard) {
            playCardFlip();
            setCardFlipped((f) => !f);
            setInspectScroll(0);
          } else if (!stageActiveCard) {
            if (game.cardSource.type === 'playing-cards') {
              void handleDrawRandomCard(player);
            } else {
              handleOpenVirtualHand();
            }
          }
          arenaLastTapRef.current = { x: e.clientX, y: e.clientY, t: now };
        } else {
          arenaLastTapRef.current = { x: e.clientX, y: e.clientY, t: now };
        }
      }}
      onWheel={(e) => {
        if (holoScreen === 'holo-library' && !cardFlipped && galleryItems.length > 0) {
          const m = galleryMotionRef.current;
          m.targetIndex = null;
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (Math.abs(delta) > 2) {
            m.vel = Math.max(-18, Math.min(18, m.vel + (delta / 90) * 3.4));
            dismissGalleryHint();
          }
          return;
        }
        if (!cardFlipped) return;
        setInspectScroll((s) => Math.max(0, Math.min(1, s + Math.sign(e.deltaY) * 0.14)));
      }}
    >
      {/* MIRRORED OPTICAL PROJECTION LAYER — everything reflected in the 45° glass */}
      <div className={`projection-layer ${mirrorClass}`}>
        <HologramStage
          game={game}
          player={player}
          phase={duel.phase}
          activeCard={
            holoScreen === 'holo-library'
              ? (activeHoloLibCard ? toActiveCard(activeHoloLibCard) : null)
              : stageActiveCard
          }
          cardPosition={clashVisualSpec ? activeMyFieldCard?.position : seatDisplay.position}
          faceDown={holoScreen === 'holo-library' ? false : stageFaceDown}
          tapped={seatDisplay.tapped}
          fieldPips={holoScreen === 'duel' ? seatDisplay.fieldPips : []}
          fieldBoard={fieldBoardSpec}
          fieldHitTestRef={fieldHitTestRef}
          stageHitTestRef={stageHitTestRef}
          projectionMirrorMode={mirrorMode}
          vfxEvent={vfxEvent}
          mirrorMode="none"
          headOffset={parallaxOn ? headOffset : null}
          hudData={
            holoScreen === 'holo-library'
              ? {
                  ...holoHudData,
                  bannerText:
                    activeGalleryItem
                      ? activeGalleryItem.card.name.toUpperCase()
                      : `${game.name.toUpperCase()} · HOLD FOR MENU`,
                  bannerColor: '#A855F7',
                  accentHex: '#A855F7',
                }
              : holoHudData
          }
          hudParallaxMode={hudParallaxMode}
          cardFlipped={cardFlipped}
          inspectScroll={inspectScroll}
          clashPreview={holoScreen === 'duel' ? clashVisualSpec : null}
          utilityRoll={activeRoll}
          scopeTintHex={holoScreen === 'holo-library' ? '#A855F7' : stageScopeTint}
          statMods={holoScreen === 'duel' ? stageStatMods : null}
          menuVisual={activeMenuVisual}
          gallery={gallerySpec}
          galleryMotionRef={galleryMotionRef}
          onGalleryIndexChange={handleGalleryIndexChange}
          showScoreHud={holoScreen === 'duel'}
          heroDragFeedback={holoScreen === 'duel' ? heroDragFeedback : null}
          playingCardTheme={playingCardTheme}
          onVisualTierChange={(_, corsUrl) => {
            setCorsCardImageUrl(corsUrl ?? null);
          }}
        />

        {/* Smooth radial black vignette dissolves stray 3D particles/beams before the OLED edge */}
        <div className="projection-vignette" aria-hidden="true" />

        {/* CORS-safe 3D HTML Card Layer for third-party custom URLs that block WebGL CORS */}
        {corsCardImageUrl && stageActiveCard && !cardFlipped && !stageFaceDown && !clashVisualSpec && (
          <div className="cors-3d-card-wrap" aria-hidden="true">
            <div
              className={`cors-3d-card ${stageActiveCard.position === 'defense' ? 'defense' : ''}`}
              style={stageActiveCard.accentColor ? { borderColor: stageActiveCard.accentColor } : undefined}
            >
              <img src={corsCardImageUrl} alt="" referrerPolicy="no-referrer" />
              {stageActiveCard.nfcUid && <NfcOwnedBadge count={1} size="md" />}
            </div>
          </div>
        )}

        {showScanFlash && <div className="scan-flash" aria-hidden="true" />}

        {holoScreen === 'duel' &&
          ((inputMethod === 'glass-scan' && !stageActiveCard && !clashVisualSpec) ||
            duel.phase === 'SCANNING' ||
            scanGuideOn) && (
          <div
            className={duel.phase === 'SCANNING' ? 'glass-scan-guide scanning' : 'glass-scan-guide'}
            aria-hidden="true"
          >
            <div className="glass-scan-frame">
              <span className="gs-corner gs-tl" />
              <span className="gs-corner gs-tr" />
              <span className="gs-corner gs-bl" />
              <span className="gs-corner gs-br" />
              {duel.phase === 'SCANNING' && <div className="gs-sweep-line" />}
              <span className="gs-caption">
                {duel.phase === 'SCANNING' ? 'SCANNING GLASS…' : 'ALIGN CARD FACE'}
              </span>
            </div>
          </div>
        )}

        {calOverlayOn && (
          <div className="cal-overlay" aria-label="Optical alignment calibration grid">
            <div className="cal-pane-box">
              <span className="cal-corner cal-tl">TL ↑</span>
              <span className="cal-corner cal-tr">TR ↑</span>
              <span className="cal-corner cal-bl">BL ↓</span>
              <span className="cal-corner cal-br">BR ↓</span>
              <div className="cal-safe-inset" />
              <div className="cal-cross-h" />
              <div className="cal-cross-v" />
              <div className="cal-spec-center">
                202 × 252 mm PANE · 45° · {mirrorMode.toUpperCase()}
              </div>
              <div className="cal-swatches" aria-hidden="true">
                <span style={{ background: '#000000' }}>#000</span>
                <span style={{ background: '#1A1A18' }}>#1A1</span>
                <span style={{ background: '#F2EFE9', color: '#111110' }}>#F2E</span>
                <span style={{ background: '#FF5422', color: '#0B0B0A' }}>#FF5</span>
              </div>
            </div>
          </div>
        )}

        {/* Legacy 2D DOM telemetry kept screen-reader/automation accessible while true 3D Three.js renders all visuals */}
        <div className="optical-hud diegetic sr-only-hud" aria-live="polite">
          <div className="holo-crown">
            <div className={`holo-turn-line ${duel.turn === player ? 'your-turn' : ''}`}>
              <span className="holo-dot" aria-hidden="true" />
              <span>
                {duel.turn === player ? 'YOUR TURN' : botActive ? `BOT (${BOT_DIFFICULTY_META[botDifficulty].label})` : 'OPP TURN'} · T{duel.turnNumber ?? 1} ·{' '}
                {duel.step ?? 'MAIN'}
              </span>
              {(duel.phase === 'SCANNING' || duel.phase === 'ATTACKING') && (
                <span className={`holo-phase-inline ${duel.phase.toLowerCase()}`}>
                  · {duel.phase}
                </span>
              )}
            </div>
            {duel.winner ? (
              <div className="holo-victory">
                {duel.winner === 'draw' ? 'DRAW' : `${duel.winner.toUpperCase()} VICTORY`}
              </div>
            ) : (
              duel.actionLog?.[0] && (
                <div className="holo-whisper">{duel.actionLog[0].summary}</div>
              )
            )}
          </div>

          <div className="holo-wing wing-you">
            <div className="holo-eyebrow">
              YOU · {player.toUpperCase()} · {game.lifeLabel}
            </div>
            <div className="holo-life-row">
              <div key={`life-${lifePop[player]}`} className="holo-life-val pop">
                {duel.life[player]}
              </div>
              {deltaFlash[player] && (
                <span
                  key={`delta-${deltaFlash[player]!.id}`}
                  className={deltaFlash[player]!.delta >= 0 ? 'delta-tag pos' : 'delta-tag neg'}
                >
                  {deltaFlash[player]!.delta >= 0 ? '+' : ''}
                  {deltaFlash[player]!.delta}
                </span>
              )}
            </div>
            <div
              className={`holo-rule ${duel.turn === player ? 'active-you' : ''}`}
              aria-hidden="true"
            />
            {myCard ? (
              <div className="holo-card-info">
                <div className="holo-card-title">
                  {viewingEnemyCard ? 'OPP · ' : ''}
                  {myCard.name}
                </div>
                <div className="holo-stat-line">
                  {game.statFields.map((sf) => {
                    const val = myCard.stats[sf.key];
                    if (val === undefined || val === null || val === '') return null;
                    return (
                      <span key={sf.key} className="holo-stat-item">
                        <em>{sf.label}</em> {String(val)}
                      </span>
                    );
                  })}
                  {(game.id === 'yugioh' || game.id === 'mtg') && (
                    <span className="holo-stat-item accent">
                      {myCard.position === 'defense'
                        ? game.id === 'mtg'
                          ? 'BLK'
                          : 'DEF'
                        : 'ATK'}
                    </span>
                  )}
                  {game.id === 'pokemon' && (myCard.damageTaken ?? 0) > 0 && (
                    <span className="holo-stat-item accent">DMG {myCard.damageTaken}</span>
                  )}
                </div>
                {myCard.effect && <div className="holo-card-effect">{myCard.effect}</div>}
              </div>
            ) : (
              voiceNote && <div className="holo-card-effect muted">{voiceNote}</div>
            )}
          </div>

          <div className="holo-stage-spacer" aria-hidden="true" />

          <div className="holo-wing wing-opp">
            <div className="holo-eyebrow">
              OPP · {enemyId.toUpperCase()} · {game.lifeLabel}
            </div>
            <div className="holo-life-row opp">
              {deltaFlash[enemyId] && (
                <span
                  key={`delta-${deltaFlash[enemyId]!.id}`}
                  className={deltaFlash[enemyId]!.delta >= 0 ? 'delta-tag pos' : 'delta-tag neg'}
                >
                  {deltaFlash[enemyId]!.delta >= 0 ? '+' : ''}
                  {deltaFlash[enemyId]!.delta}
                </span>
              )}
              <div key={`life-${lifePop[enemyId]}`} className="holo-life-val pop">
                {duel.life[enemyId]}
              </div>
            </div>
            <div
              className={`holo-rule opp ${duel.turn === enemyId ? 'active-opp' : ''}`}
              aria-hidden="true"
            />
            {oppCard && (
              <div className="holo-card-info opp">
                <div className="holo-card-title">{oppCard.name}</div>
                <div className="holo-stat-line opp">
                  {game.statFields.slice(0, 3).map((sf) => {
                    const val = oppCard.stats[sf.key];
                    if (val === undefined || val === null || val === '') return null;
                    return (
                      <span key={sf.key} className="holo-stat-item">
                        <em>{sf.label}</em> {String(val)}
                      </span>
                    );
                  })}
                  {(game.id === 'yugioh' || game.id === 'mtg') && (
                    <span className="holo-stat-item accent">
                      {oppCard.position === 'defense'
                        ? game.id === 'mtg'
                          ? 'BLK'
                          : 'DEF'
                        : 'ATK'}
                    </span>
                  )}
                  {game.id === 'pokemon' && (oppCard.damageTaken ?? 0) > 0 && (
                    <span className="holo-stat-item accent">DMG {oppCard.damageTaken}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* UN-MIRRORED, AUTO-HIDING TOUCH CONTROLS (reads upright when tapping your phone) */}
      <div
        className={controlsVisible ? 'touch-overlay visible' : 'touch-overlay hidden'}
        onPointerDown={(e) => {
          e.stopPropagation();
          revealControls();
        }}
      >
        {holoScreen !== 'duel' ? (
          <div className="touch-row">
            <button type="button" className="dock-btn" onClick={() => handleHoloDial(-1)} aria-label="Previous menu item">
              ◀
            </button>
            <button type="button" className="dock-btn" onClick={() => handleHoloDial(1)} aria-label="Next menu item">
              ▶
            </button>
            <button type="button" className="dock-btn primary" onClick={handleHoloConfirm}>
              {holoScreen === 'holo-library' ? 'OPTIONS' : 'SELECT'}
            </button>
            <button type="button" className="dock-btn" onClick={handleHoloBack}>
              {holoScreen === 'holo-library' ? `FILTER: ${libFilterKey.toUpperCase()}` : 'BACK'}
            </button>
            {holoScreen === 'holo-library' && (
              <button
                type="button"
                className={cardFlipped ? 'dock-btn active' : 'dock-btn'}
                onClick={handleHoloFlip}
              >
                {cardFlipped ? 'FRONT' : 'FLIP'}
              </button>
            )}
            <button
              type="button"
              className="dock-btn"
              onClick={() => openInGameLibrary('catalog')}
              title="Browse all cards, artwork & saved collection"
            >
              CARDS
            </button>
            <button
              type="button"
              className="dock-btn"
              onClick={() =>
                openInGameLibrary(game.cardSource.type === 'playing-cards' ? 'catalog' : 'decks')
              }
              title={
                game.cardSource.type === 'playing-cards'
                  ? 'Customize playing card deck theme & colors'
                  : 'Create, edit, or pick Virtual Decks & Starter Pre-Cons'
              }
            >
              {game.cardSource.type === 'playing-cards' ? 'THEME' : 'DECKS'}
            </button>
            <button
              type="button"
              className="dock-btn"
              onClick={() => {
                playKeyClick();
                setMenuIndex(0);
                setHoloScreen('start-menu');
              }}
            >
              MENU
            </button>
            <button
              type="button"
              className={mirrorMode === 'none' ? 'dock-btn active' : 'dock-btn'}
              onClick={toggleReadableMirror}
              aria-pressed={mirrorMode === 'none'}
              title={
                mirrorMode === 'none'
                  ? "Switch back to 45° Pepper's Ghost glass projection"
                  : "Flip screen upright so it's readable without the 45° glass"
              }
            >
              {mirrorMode === 'none' ? '45° GLASS' : 'READABLE'}
            </button>
            <button
              type="button"
              className="dock-btn"
              onClick={(e) => {
                e.stopPropagation();
                playKeyClick();
                clearHideTimer();
                setControlsPinned(false);
                setControlsVisible(false);
              }}
            >
              HIDE
            </button>
            <button
              type="button"
              className="dock-btn ghost"
              onClick={() => {
                playKeyClick();
                setActiveTab('setup');
                setView('lobby');
              }}
            >
              BENCH
            </button>
          </div>
        ) : (
          <>
        {duel.pendingReaction ? (
          <div className="rule-prompt-bar" role="status">
            <span>
              <strong>{duel.pendingReaction.kind.replace('-', ' ').toUpperCase()}:</strong>{' '}
              {duel.pendingReaction.responder === player
                ? duel.pendingReaction.detail
                : `Waiting for ${duel.pendingReaction.responder.toUpperCase()} response…`}
            </span>
            {duel.pendingReaction.responder === player && (
              <div className="row-gap wrap" style={{ gap: 5 }}>
                {duel.pendingReaction.kind === 'trap-response' && (
                  <button
                    type="button"
                    className="dock-btn primary"
                    onClick={() => handleReaction({ action: 'activate-trap' })}
                  >
                    ACTIVATE SET
                  </button>
                )}
                {duel.pendingReaction.kind === 'counter-spell' && (
                  <button
                    type="button"
                    className="dock-btn primary"
                    onClick={() => handleReaction({ action: 'counter-spell' })}
                  >
                    COUNTER
                  </button>
                )}
                {duel.pendingReaction.kind === 'declare-blocker' &&
                  myField
                    .filter(
                      (fc) =>
                        fc.zone === 'battlefield' &&
                        !fc.tapped &&
                        extractCardMechanics('mtg', fc.card).cardClass === 'creature',
                    )
                    .slice(0, 3)
                    .map((fc) => (
                      <button
                        key={fc.instanceId}
                        type="button"
                        className="dock-btn active"
                        onClick={() => handleReaction({ action: 'block', instanceId: fc.instanceId })}
                      >
                        BLK: {fc.card.name.slice(0, 16)}
                      </button>
                    ))}
                {duel.pendingReaction.kind === 'promote-bench' &&
                  myField
                    .filter((fc) => fc.zone === 'bench')
                    .slice(0, 4)
                    .map((fc) => (
                      <button
                        key={fc.instanceId}
                        type="button"
                        className="dock-btn primary"
                        onClick={() => handleReaction({ action: 'promote', instanceId: fc.instanceId })}
                      >
                        {fc.card.name.slice(0, 12)}
                      </button>
                    ))}
                {duel.pendingReaction.kind !== 'promote-bench' && (
                  <button
                    type="button"
                    className="dock-btn ghost"
                    onClick={() => handleReaction({ action: 'pass' })}
                  >
                    PASS
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          duel.activePrompt && (
            <div className="rule-prompt-bar" role="status">
              <span>
                <strong>{duel.activePrompt.title}:</strong> {duel.activePrompt.detail}
              </span>
              <div className="row-gap" style={{ gap: 5 }}>
                <button
                  type="button"
                  className="dock-btn primary"
                  onClick={() => {
                    const act = duel.activePrompt?.suggestedAction ?? 'activate';
                    if (act === 'counter') {
                      setDuel((prev) => ({ ...prev, activePrompt: null, phase: 'ACTIVATED' }));
                      fireVfx('counter', player);
                    } else {
                      handleActivateAction(player);
                    }
                  }}
                >
                  {duel.activePrompt.suggestedAction === 'counter' ? 'COUNTER' : 'ACTIVATE'}
                </button>
                <button
                  type="button"
                  className="dock-btn ghost"
                  onClick={() => setDuel((prev) => ({ ...prev, activePrompt: null }))}
                >
                  DISMISS
                </button>
              </div>
            </div>
          )
        )}

        {(myField.length > 0 || oppField.length > 0) && (
          <div className="field-strip" aria-label="Active tabletop slots">
            {myField.map((fc) => {
              const sel = duel.selectedSlot?.[player] === fc.instanceId;
              return (
                <button
                  key={fc.instanceId}
                  type="button"
                  className={`slot-chip ${sel ? 'selected' : ''} ${fc.faceDown ? 'facedown' : ''}`}
                  onClick={() => handleSelectMySlot(fc.instanceId)}
                >
                  {fc.faceDown ? `SET: ${fc.card.name.slice(0, 9)}` : fc.card.name.slice(0, 11)}
                  {fc.tapped ? ' ↷' : ''}
                  {(fc.attachedEnergy ?? 0) > 0 ? ` ⚡${fc.attachedEnergy}` : ''}
                  {(fc.counters ?? 0) > 0 ? ` +${fc.counters}` : ''}
                </button>
              );
            })}
            {oppField.length > 0 && <span className="slot-sep">vs</span>}
            {oppField.map((fc) => {
              const hideOpp =
                Boolean(fc.faceDown) ||
                (game.id === 'playing-cards' && duel.variant === 'blackjack' && !duel.blackjackRevealed);
              const tgt = duel.targetSlot?.[player] === fc.instanceId;
              return (
                <button
                  key={fc.instanceId}
                  type="button"
                  className={`slot-chip opp ${tgt ? 'targeted' : ''}`}
                  onClick={() => handleTargetOppSlot(fc.instanceId)}
                >
                  {hideOpp ? '[SET CARD]' : fc.card.name.slice(0, 11)}
                </button>
              );
            })}
          </div>
        )}

        <div className="row-between wrap" style={{ gap: 8 }}>
          <div className="touch-hint">
            TOUCH CONTROLS · UN-MIRRORED · {controlsPinned ? 'PINNED' : 'AUTO-HIDES 4S'} · GY{' '}
            {duel.graveyard?.p1.length ?? 0}/{duel.graveyard?.p2.length ?? 0}
            {timerMode !== 'off' && (
              <span style={{ color: timerRemainingSec <= 15 ? '#FF5422' : '#E5A93B', marginLeft: 8, fontWeight: 700 }}>
                · ⏱ {formattedTimer}
              </span>
            )}
          </div>
          {duel.actionLog?.[0] && (
            <div className="rule-log-line" title={duel.actionLog[0].summary}>
              [{duel.actionLog[0].summary}]
            </div>
          )}
        </div>

        <div className="touch-row">
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleLifeDelta(player, -lifeStep)}
          >
            YOU -{lifeStep}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleLifeDelta(player, lifeStep)}
          >
            YOU +{lifeStep}
          </button>
          {(game.id === 'yugioh' || duel.life[player] > 1) && (
            <button
              type="button"
              className="dock-btn"
              onClick={() => handlePayHalfLife(player)}
              title="Pay half your LP (rounds remaining LP up per official Yu-Gi-Oh! rules)"
            >
              ÷2 LP
            </button>
          )}
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleLifeDelta(enemyId, -lifeStep)}
          >
            OPP -{lifeStep}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleLifeDelta(enemyId, lifeStep)}
          >
            OPP +{lifeStep}
          </button>
          <button type="button" className="dock-btn" onClick={() => handleStepOrTurn(false)}>
            NEXT STEP
          </button>
          <button type="button" className="dock-btn" onClick={() => handleStepOrTurn(true)}>
            END TURN
          </button>
          {game.id === 'playing-cards' && duel.variant === 'blackjack' ? (
            <>
              <button
                type="button"
                className="dock-btn primary"
                disabled={Boolean(duel.blackjackStanding?.[player] || duel.winner)}
                onClick={() => void handleDrawRandomCard(player)}
              >
                HIT {myBlackjackScore ? `(${myBlackjackScore.total})` : ''}
              </button>
              <button
                type="button"
                className="dock-btn"
                disabled={Boolean(duel.blackjackStanding?.[player] || duel.winner)}
                onClick={() => {
                  playKeyClick();
                  const r = resolveBlackjackStand(duelRef.current, player);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                }}
              >
                STAND
              </button>
              {myField.filter((f) => f.zone === 'hand').length === 2 &&
                !duel.blackjackStanding?.[player] &&
                !duel.winner && (
                  <button
                    type="button"
                    className="dock-btn active"
                    onClick={() => void handleBlackjackDoubleDown()}
                  >
                    DOUBLE DOWN
                  </button>
                )}
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  const next = resolveBlackjackNewRound(duelRef.current);
                  setDuel(next);
                  sendMsg({ type: 'STATE_SYNC', state: next });
                  void dealBlackjackOpeningHands(next, game);
                }}
              >
                NEW ROUND
              </button>
            </>
          ) : (
            game.id === 'playing-cards' && (
              <button
                type="button"
                className="dock-btn active"
                onClick={() => void handleDrawRandomCard(player)}
              >
                FLIP ({duel.deckShoe?.length ?? 52}){(duel.warPot ?? 0) > 0 ? ` · POT ${duel.warPot}` : ''}
              </button>
            )
          )}
          {game.id === 'yugioh' && (
            <>
              <button
                type="button"
                className={setFaceDownMode ? 'dock-btn active' : 'dock-btn'}
                onClick={() => {
                  playKeyClick();
                  setSetFaceDownMode((v) => !v);
                }}
                title="Summon/Set next card face-down hidden from opponent"
              >
                {setFaceDownMode ? 'MODE: SET' : 'MODE: FACE-UP'}
              </button>
              {seatDisplay.fieldCard?.faceDown && !seatDisplay.viewingOpponent && (
                <button
                  type="button"
                  className="dock-btn active"
                  onClick={() => {
                    playKeyClick();
                    const r = resolveFlipCard(duelRef.current, game, player);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    flashHoloCallout('FLIP SUMMON', '#E5A93B', 1100);
                    fireVfx('activate', player);
                  }}
                >
                  FLIP UP
                </button>
              )}
              {(duel.graveyard?.[player]?.length ?? 0) > 0 && (
                <button
                  type="button"
                  className="dock-btn"
                  onClick={() => {
                    playKeyClick();
                    const r = resolveReviveFromGraveyard(duelRef.current, game, player, 0);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                  }}
                >
                  REVIVE GY
                </button>
              )}
            </>
          )}
          {game.id === 'mtg' && (
            <>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  const r = resolveToggleTap(duelRef.current, player);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                }}
              >
                {seatDisplay.tapped ? 'UNTAP' : 'TAP'}
              </button>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  const r = resolveAdjustCounter(duelRef.current, player, 1);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                }}
              >
                +1/+1
              </button>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  const next = resolveAdjustMana(duelRef.current, player, 1);
                  setDuel(next);
                  sendMsg({ type: 'STATE_SYNC', state: next });
                }}
              >
                MANA {duel.manaPool?.[player] ?? 0}
              </button>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  pushUndo(duelRef.current);
                  const r = resolveCommanderDamage(duelRef.current, enemyId, 1);
                  applyRuleResolution(r, true);
                  flashHoloCallout(
                    `CMDR ${r.next.commanderDamage?.[enemyId] ?? 0}/21`,
                    (r.next.commanderDamage?.[enemyId] ?? 0) >= 15 ? '#FF5422' : '#E5A93B',
                    1100,
                  );
                }}
                title="Deal +1 Commander Damage to opponent (21 is lethal!)"
              >
                CMDR +1 ({duel.commanderDamage?.[enemyId] ?? 0}/21)
              </button>
            </>
          )}
          {game.id === 'pokemon' && (
            <>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  const r = resolveAttachEnergy(duelRef.current, player);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                }}
              >
                +ENERGY
              </button>
              {myField.some((f) => f.zone === 'bench') && (() => {
                const activeMon = myField.find((f) => f.zone === 'active') ?? myField[0];
                const retCost = activeMon ? getPokemonRetreatCost(activeMon.card) : 1;
                const benchMons = myField.filter((f) => f.zone === 'bench');
                return (
                  <button
                    type="button"
                    className="dock-btn"
                    onClick={() => {
                      playKeyClick();
                      if (benchMons.length >= 2) {
                        setRetreatPickerOpen(true);
                        return;
                      }
                      const bench = benchMons[0];
                      if (!bench) return;
                      const r = resolveRetreatSwitch(duelRef.current, player, bench.instanceId);
                      if (r.blocked) {
                        flashHoloCallout((r.blockReason ?? r.summary).slice(0, 42).toUpperCase(), '#E5A93B', 1750);
                        return;
                      }
                      pushUndo(duelRef.current);
                      applyRuleResolution(r, true, player);
                    }}
                  >
                    {retCost === 0 ? 'FREE RETREAT' : `RETREAT (${retCost}⚡)`}
                  </button>
                );
              })()}
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  const order: Array<StatusCondition | null> = [null, 'poisoned', 'burned', 'paralyzed', 'asleep', 'confused'];
                  const cur = seatDisplay.fieldCard?.statusCondition ?? null;
                  const nextStatus = order[(order.indexOf(cur) + 1) % order.length];
                  const r = resolveSetStatus(duelRef.current, player, nextStatus);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                }}
              >
                {seatDisplay.fieldCard?.statusCondition
                  ? seatDisplay.fieldCard.statusCondition.slice(0, 3).toUpperCase()
                  : 'STATUS'}
              </button>
            </>
          )}
          <button
            type="button"
            className={duel.casualMode ? 'dock-btn active' : 'dock-btn'}
            onClick={() => {
              playKeyClick();
              setDuel((prev) => ({ ...prev, casualMode: !prev.casualMode }));
            }}
            title="Toggle Strict tabletop rules vs Casual house rules"
          >
            {duel.casualMode ? 'CASUAL' : 'STRICT'}
          </button>
          {cardMechanics && cardMechanics.attacks.length > 1 ? (
            cardMechanics.attacks.slice(0, 3).map((atk, idx) => {
              const eCost =
                game.id === 'pokemon' && seatDisplay.fieldCard
                  ? getPokemonAttackEnergyCost(seatDisplay.fieldCard, atk, duel, player, game.startingLife)
                  : null;
              return (
                <button
                  key={`${atk.name}-${idx}`}
                  type="button"
                  className="dock-btn primary"
                  onClick={() => handleSmartAttackOrClash(idx)}
                >
                  ATK {idx + 1}: {atk.name.slice(0, 10)} ({atk.damage}
                  {eCost !== null ? ` · ${eCost}⚡` : ''})
                </button>
              );
            })
          ) : (
            <button
              type="button"
              className="dock-btn primary"
              onClick={() => handleSmartAttackOrClash(0)}
            >
              {clashTargetId ? 'CONFIRM ATK' : viewScope === 'my-gy' ? 'REVIVE' : 'ATK'}
            </button>
          )}
          {clashTargetId && (
            <button
              type="button"
              className="dock-btn ghost"
              onClick={() => {
                playKeyClick();
                setClashTargetId(null);
              }}
            >
              CANCEL
            </button>
          )}
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleCarouselStep(-1)}
            aria-label="Previous card in field or graveyard"
            title="Carousel Left (Dial Left / Left Arrow)"
          >
            ◀
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleCarouselStep(1)}
            aria-label="Next card in field or graveyard"
            title="Carousel Right (Dial Right / Right Arrow)"
          >
            ▶
          </button>
          <button
            type="button"
            className={viewScope !== 'field' ? 'dock-btn active' : 'dock-btn'}
            onClick={handleCycleScope}
            title="Cycle view scope: HAND / FIELD / MY GY / OPP GY / ATK EDIT (Dial Hold)"
          >
            {viewScope === 'field'
              ? 'FIELD'
              : viewScope === 'my-gy'
                ? 'MY GY'
                : viewScope === 'opp-gy'
                  ? 'OPP GY'
                  : 'ATK EDIT'}
          </button>
          {myOwnCard && (game.id === 'yugioh' || game.id === 'mtg') && (
            <>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  const amt = game.id === 'yugioh' ? -500 : -1;
                  const r = resolveModifyStats(duelRef.current, player, amt, 0);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                  flashHoloCallout(r.summary.slice(0, 22), '#FF5422', 1100);
                }}
              >
                {game.id === 'yugioh' ? 'ATK -500' : '-1/-0'}
              </button>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  const amt = game.id === 'yugioh' ? 500 : 1;
                  const r = resolveModifyStats(duelRef.current, player, amt, 0);
                  setDuel(r.next);
                  sendMsg({ type: 'STATE_SYNC', state: r.next });
                  flashHoloCallout(r.summary.slice(0, 22), '#2FC27B', 1100);
                }}
              >
                {game.id === 'yugioh' ? 'ATK +500' : '+1/+0'}
              </button>
            </>
          )}
          <button type="button" className="dock-btn" onClick={() => handleUtilityRoll('coin', true)}>
            COIN
          </button>
          <button type="button" className="dock-btn" onClick={() => handleUtilityRoll('d6', true)}>
            D6
          </button>
          {(game.id === 'yugioh' || game.id === 'mtg') && (
            <button type="button" className="dock-btn" onClick={() => handleSummonTokenQuick()}>
              TOKEN
            </button>
          )}
          <button type="button" className="dock-btn" onClick={handleChainPush} title="Push active card to Chain Stack">
            CH+{(duel.chainStack?.length ?? 0) > 0 ? duel.chainStack!.length : ''}
          </button>
          {(duel.chainStack?.length ?? 0) > 0 && (
            <button type="button" className="dock-btn active" onClick={handleChainPop}>
              RES CL{duel.chainStack!.length}
            </button>
          )}
          <button
            type="button"
            className={peekNextNfc ? 'dock-btn active' : 'dock-btn'}
            onClick={() => {
              playKeyClick();
              setPeekNextNfc((p) => !p);
              flashHoloCallout(!peekNextNfc ? 'PEEK NEXT NFC' : 'SUMMON MODE', '#38BDF8', 950);
            }}
            title="Privately inspect the next NFC tap on your glass only"
          >
            {peekNextNfc ? 'PEEK ON' : 'PEEK'}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleDefendAction(player)}
          >
            DEF
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => handleActivateAction(player)}
          >
            ACT
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              pushUndo(duelRef.current);
              setDuel((prev) => ({ ...prev, phase: 'ACTIVATED', activePrompt: null }));
              fireVfx('counter', player);
            }}
          >
            CTR
          </button>
          <button
            type="button"
            className="dock-btn"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo last action"
          >
            UNDO
          </button>
          {myOwnCard && oppCard && (
            <button
              type="button"
              className={inspectSide === 'enemy' ? 'dock-btn active' : 'dock-btn'}
              onClick={() => {
                playKeyClick();
                setInspectSide((s) => (s === 'self' ? 'enemy' : 'self'));
              }}
            >
              {inspectSide === 'enemy' ? 'VIEW: OPP' : 'VIEW: MINE'}
            </button>
          )}
        </div>

        <div className="touch-row">
          <button
            type="button"
            className={
              voiceOn
                ? 'dock-btn active'
                : inputMethod === 'voice'
                  ? 'dock-btn mode-primary'
                  : 'dock-btn'
            }
            disabled={!isVoiceSupported()}
            onClick={() => {
              playKeyClick();
              if (voiceOn) voiceRef.current?.stop();
              else voiceRef.current?.start();
            }}
            title={isVoiceSupported() ? 'Toggle voice trigger listener' : 'Voice API unavailable'}
          >
            {voiceOn ? 'MIC ON' : 'MIC'}
          </button>
          <button
            type="button"
            className={inputMethod === 'glass-scan' ? 'dock-btn mode-primary' : 'dock-btn'}
            onClick={() => {
              if (inputMethod === 'glass-scan') {
                void handleQuickGlassScan();
              } else {
                playKeyClick();
                setScanInitialAnalysis(null);
                setScanAutoTrigger(false);
                setScanOpen(true);
              }
            }}
            title={
              inputMethod === 'glass-scan'
                ? 'Run 1-tap burst scan with auto-summon (S)'
                : 'Open glass-tap visual scanner'
            }
          >
            SCAN
          </button>
          <button
            type="button"
            className={inputMethod === 'nfc' ? 'dock-btn mode-primary' : 'dock-btn'}
            onClick={() => {
              playKeyClick();
              setPendingNfcAssign(null);
              setNfcAssignOpen(true);
            }}
            title="Read or assign an NFC tag to the active card or any card"
          >
            TAG
          </button>
          {inputMethod === 'glass-scan' && (
            <button
              type="button"
              className={scanGuideOn ? 'dock-btn active' : 'dock-btn'}
              onClick={() => {
                playKeyClick();
                setScanGuideOn((g) => !g);
              }}
              title="Keep 45° glass alignment brackets visible"
            >
              GUIDE
            </button>
          )}
          <button
            type="button"
            className="dock-btn"
            onClick={() => openInGameLibrary('catalog')}
            title="Browse all cards, artwork & saved collection"
          >
            CARDS
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() =>
              openInGameLibrary(game.cardSource.type === 'playing-cards' ? 'catalog' : 'decks')
            }
            title={
              game.cardSource.type === 'playing-cards'
                ? 'Customize playing card deck theme & colors'
                : 'Create, edit, or switch Virtual Decks & Starter Pre-Cons'
            }
          >
            {game.cardSource.type === 'playing-cards' ? 'THEME' : 'DECKS'}
          </button>
          {game.cardSource.type !== 'playing-cards' &&
            (activeDeck?.gameId === game.id || decksForSelectedGame.length > 0 || starterDecksForSelectedGame.length > 0 || virtualHand.length > 0 || virtualPile.length > 0) && (
            <>
              <button
                type="button"
                className="dock-btn"
                disabled={virtualPile.length === 0 && !activeDeck && starterDecksForSelectedGame.length === 0}
                onClick={() => {
                  if (virtualPile.length === 0 && virtualHand.length === 0) {
                    const target = activeDeck?.gameId === game.id ? activeDeck : decksForSelectedGame[0] ?? starterDecksForSelectedGame[0];
                    if (target) dealVirtualDeck(target);
                  } else {
                    drawFromVirtualDeck(1);
                  }
                }}
                title="Draw 1 card from your private virtual deck"
              >
                DRAW ({virtualPile.length})
              </button>
              <button
                type="button"
                className={virtualHandOpen ? 'dock-btn active' : 'dock-btn'}
                onClick={() => {
                  playKeyClick();
                  if (!virtualHandOpen && virtualHand.length === 0 && virtualPile.length === 0) {
                    const target = activeDeck?.gameId === game.id ? activeDeck : decksForSelectedGame[0] ?? starterDecksForSelectedGame[0];
                    if (target) dealVirtualDeck(target);
                  }
                  setVirtualHandOpen((o) => !o);
                }}
                title="Open private upright Virtual Hand & Deck tray (never mirrored or sent to opponent)"
              >
                HAND ({virtualHand.length})
              </button>
            </>
          )}
          <button
            type="button"
            className={cardFlipped ? 'dock-btn active' : 'dock-btn'}
            onClick={() => {
              playCardFlip();
              setCardFlipped((prev) => !prev);
              setInspectScroll(0);
            }}
            title="Flip 3D card to inspect full stats and description (F / Dial Press)"
          >
            {cardFlipped ? 'BACK' : 'FLIP'}
          </button>
          {cardFlipped && (
            <>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  setInspectScroll((s) => Math.max(0, s - 0.25));
                }}
                aria-label="Scroll card back up"
              >
                ▲
              </button>
              <button
                type="button"
                className="dock-btn"
                onClick={() => {
                  playKeyClick();
                  setInspectScroll((s) => Math.min(1, s + 0.25));
                }}
                aria-label="Scroll card back down"
              >
                ▼
              </button>
            </>
          )}
          <button
            type="button"
            className={parallaxOn ? 'dock-btn active' : 'dock-btn'}
            onClick={() => void toggleParallax()}
            title="Cycle 3D Window Parallax (Off / Gyro & Mouse Tilt / Camera Head Track)"
          >
            {parallaxMode === 'off' ? 'PRLX' : parallaxMode === 'tilt' ? 'PRLX TILT' : 'PRLX CAM'}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={cycleHudParallaxMode}
            title="Cycle 3D HUD parallax behavior (Track / Fixed / Flat)"
          >
            {hudParallaxMode === 'track'
              ? 'HUD: TRACK'
              : hudParallaxMode === 'fixed'
                ? 'HUD: FIXED'
                : 'HUD: FLAT'}
          </button>
          <button type="button" className="dock-btn" onClick={toggleSfx}>
            {sfxOn ? 'SFX' : 'MUTE'}
          </button>
          <button
            type="button"
            className="dock-btn primary"
            onClick={() => {
              playKeyClick();
              setActionsOpen(true);
            }}
          >
            ACTIONS
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              playKeyClick();
              setPairingOpen(true);
            }}
          >
            <span className={`dot dot-${connectionStatus}`} />
            <span>PAIR</span>
          </button>
          <button
            type="button"
            className={mirrorMode === 'none' ? 'dock-btn active' : 'dock-btn'}
            onClick={toggleReadableMirror}
            aria-pressed={mirrorMode === 'none'}
            title={
              mirrorMode === 'none'
                ? "Switch back to 45° Pepper's Ghost glass projection"
                : "Flip screen upright so it's readable without the 45° glass"
            }
          >
            {mirrorMode === 'none' ? '45° GLASS' : 'READABLE'}
          </button>
          <button
            type="button"
            className={calOverlayOn ? 'dock-btn active' : 'dock-btn'}
            onClick={() => {
              playKeyClick();
              setCalOverlayOn((c) => !c);
            }}
            title="Toggle 202×252 mm 45° optical alignment calibration overlay"
          >
            {calOverlayOn ? 'CAL ON' : 'CAL'}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              playKeyClick();
              void toggleFullscreen();
            }}
          >
            FULL
          </button>
          <button
            type="button"
            className={controlsPinned ? 'dock-btn active' : 'dock-btn'}
            onClick={() => {
              playKeyClick();
              setControlsPinned((p) => !p);
            }}
          >
            {controlsPinned ? 'PINNED' : 'AUTO'}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={(e) => {
              e.stopPropagation();
              playKeyClick();
              clearHideTimer();
              setControlsPinned(false);
              setControlsVisible(false);
            }}
          >
            HIDE
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              playKeyClick();
              setMenuIndex(0);
              setClashTargetId(null);
              setCardFlipped(false);
              setHoloScreen('start-menu');
            }}
          >
            MENU
          </button>
          <button
            type="button"
            className="dock-btn ghost"
            onClick={() => {
              playKeyClick();
              setExitOpen(true);
            }}
          >
            EXIT
          </button>
        </div>
          </>
        )}
      </div>

      {/* Whisper-quiet diegetic top corner controls (never need the emergency bottom dock) */}
      {holoScreen !== 'start-menu' && (
        <button
          type="button"
          className={`holo-corner-pill tl ${holoScreen === 'duel' && mirrorMode !== 'none' ? 'dimmed' : ''}`}
          onClick={() => {
            if (holoScreen === 'duel') {
              playKeyClick();
              setMenuIndex(0);
              setClashTargetId(null);
              setCardFlipped(false);
              setHoloScreen('start-menu');
            } else {
              handleHoloBack();
            }
          }}
        >
          {holoScreen === 'duel' ? '‹ MENU' : '‹ BACK'}
        </button>
      )}
      <button
        type="button"
        className={`holo-corner-pill tr ${holoScreen === 'duel' && mirrorMode !== 'none' ? 'dimmed' : ''}`}
        onClick={toggleReadableMirror}
        aria-pressed={mirrorMode === 'none'}
        title={
          mirrorMode === 'none'
            ? "Flip optics for 45° Pepper's Ghost glass bridge (hides touch controls)"
            : "Switch to upright Handheld Touch Mode (no print needed)"
        }
      >
        {mirrorMode === 'none' ? '45° GLASS' : 'HANDHELD'}
      </button>

      {/* Subtle bottom-right menu trigger — opens clean native sheet for the current screen */}
      <button
        type="button"
        className={
          toolsPopoverOpen || galleryVoidMenuOpen || controlsVisible
            ? 'dock-peek-btn open'
            : 'dock-peek-btn'
        }
        aria-label="Open menu"
        aria-expanded={toolsPopoverOpen || galleryVoidMenuOpen || controlsVisible}
        onClick={(e) => {
          e.stopPropagation();
          playKeyClick();
          clearHideTimer();
          if (holoScreen === 'duel') {
            dismissTouchHint();
            setCardSheetOpen(false);
            setLifePadOpen(false);
            setControlsVisible(false);
            setToolsPopoverOpen((v) => !v);
          } else if (holoScreen === 'holo-library') {
            dismissGalleryHint();
            setGalleryCardMenuOpen(false);
            setControlsVisible(false);
            setGalleryVoidMenuOpen((v) => !v);
          } else {
            setMenuIndex(0);
            setHoloScreen((cur) => (cur === 'holo-settings' ? 'start-menu' : 'holo-settings'));
          }
        }}
      >
        {toolsPopoverOpen || galleryVoidMenuOpen ? '×' : '•••'}
      </button>

      {/* Pure Void 3D Card Library — zero persistent top/bottom bars; hold card or void for options */}
      {holoScreen === 'holo-library' && !controlsVisible && (
        <>
          {/* Guided Deck Builder Floating Progress Bar (1-tap Add, Auto-Fill Basics, Next Step) */}
          {guidedSession &&
            guidedSession.gameId === game.id &&
            activeGuidedStep &&
            !galleryVoidMenuOpen &&
            !galleryCardMenuOpen &&
            !touchGuideOpen && (() => {
              const curCount = guidedDeckObj ? activeGuidedStep.countMatching(guidedDeckObj.entries) : 0;
              const deckTotal = guidedDeckObj ? guidedDeckObj.entries.reduce((s, e) => s + e.count, 0) : 0;
              const isLast = guidedSession.stepIdx >= guidedSteps.length - 1;
              return (
                <div className="guided-step-bar" role="region" aria-label="Guided deck builder step">
                  <div className="guided-step-copy">
                    <strong>
                      STEP {guidedSession.stepIdx + 1}/{guidedSteps.length} · {activeGuidedStep.title}{' '}
                      ({curCount}/{activeGuidedStep.targetCount})
                    </strong>
                    <span>
                      {guidedDeckObj?.name ?? 'New Deck'} ({deckTotal} total) — {activeGuidedStep.prompt}
                    </span>
                  </div>
                  <div className="guided-step-actions">
                    {activeGalleryItem && (
                      <button
                        type="button"
                        className="dock-btn primary"
                        onClick={() => void handleGalleryDeckDelta(1)}
                      >
                        +1 ADD{(activeGalleryItem.deckCount ?? 0) > 0 ? ` (×${activeGalleryItem.deckCount})` : ''}
                      </button>
                    )}
                    {activeGuidedStep.autoFillKind && curCount < activeGuidedStep.targetCount && (
                      <button
                        type="button"
                        className="dock-btn active"
                        onClick={() => void handleGuidedAutoFill()}
                      >
                        + AUTO-FILL {activeGuidedStep.autoFillKind === 'mtg-lands' ? 'LANDS' : 'ENERGY'}
                      </button>
                    )}
                    {guidedSession.stepIdx > 0 && (
                      <button
                        type="button"
                        className="dock-btn"
                        onClick={() => goToGuidedStep(guidedSession.stepIdx - 1)}
                      >
                        ◀ PREV
                      </button>
                    )}
                    {!isLast ? (
                      <button
                        type="button"
                        className="dock-btn active"
                        onClick={() => goToGuidedStep(guidedSession.stepIdx + 1)}
                      >
                        NEXT: {guidedSteps[guidedSession.stepIdx + 1].shortLabel.toUpperCase()} ▸
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="dock-btn primary"
                        onClick={() => {
                          playKeyClick();
                          setGuidedSession(null);
                          setGallerySource('decks');
                          setGalleryVoidMenuOpen(true);
                          resetGalleryScroll(0);
                          flashHoloCallout('DECK READY · ADD NOTES BELOW', '#2FC27B', 1400);
                        }}
                      >
                        FINISH DECK ✓
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Exit guided deck builder"
                      title="Exit guided builder"
                      onClick={() => {
                        playKeyClick();
                        setGuidedSession(null);
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })()}

          {touchHintsOn &&
            !guidedSession &&
            !galleryCardMenuOpen &&
            !galleryVoidMenuOpen &&
            !touchGuideOpen &&
            galleryItems.length > 0 &&
            mirrorMode === 'none' && (
              <div className="handheld-gesture-hint" role="note">
                <span>
                  {cardFlipped
                    ? 'DRAG ↑↓ SCROLL · TAP CARD TO FLIP BACK'
                    : 'SWIPE ↔ BROWSE · TAP FLIP · HOLD CARD FOR DECK · HOLD VOID FOR FILTERS'}
                </span>
                <button
                  type="button"
                  aria-label="How to play gesture guide"
                  title="Touch gesture guide"
                  onClick={() => {
                    playKeyClick();
                    setTouchGuideOpen(true);
                  }}
                >
                  ?
                </button>
                <button
                  type="button"
                  aria-label="Turn off touch hints"
                  title="Turn off hints (re-enable anytime in Menu or Settings)"
                  onClick={() => {
                    playKeyClick();
                    setTouchHintsEnabled(false);
                    flashHoloCallout('HINTS OFF · RE-ENABLE IN MENU', '#A8A296', 1400);
                  }}
                >
                  ×
                </button>
              </div>
            )}

          {galleryItems.length === 0 && !galleryVoidMenuOpen && (
            <div className={`gallery-empty-pill ${mirrorClass}`} role="status">
              <span>
                {galleryLoading
                  ? 'Loading 3D cards…'
                  : galleryNote
                    ? galleryNote
                    : gallerySource === 'collection'
                      ? 'No saved cards yet — hold background to switch view'
                      : gallerySource === 'decks'
                        ? 'Deck is empty — browse All Cards to add cards'
                        : 'No matching cards — hold background to adjust filters'}
              </span>
              {!galleryLoading && (
                <div className="gallery-empty-pill-actions">
                  {gallerySource === 'decks' && (
                    <>
                      <button
                        type="button"
                        className="rail-btn primary"
                        onClick={() => {
                          setGalleryVoidMenuOpen(true);
                          openGuidedDeckSetup();
                        }}
                      >
                        GUIDED BUILD
                      </button>
                      <button
                        type="button"
                        className="rail-btn"
                        onClick={() => {
                          playKeyClick();
                          setGallerySource('catalog');
                          resetGalleryScroll(0);
                          setCardFlipped(false);
                        }}
                      >
                        ALL CARDS
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="rail-btn"
                    onClick={() => {
                      playKeyClick();
                      setGalleryVoidMenuOpen(true);
                    }}
                  >
                    OPTIONS
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Hold-on-Card Radial Wheel (GTA/Fortnite style over 70% dim; mirrors cleanly on 45° glass) */}
          {galleryCardMenuOpen && activeGalleryItem && (
            <RadialWheel
              title={activeGalleryItem.card.name}
              subtitle={
                (activeGalleryItem.deckCount ?? 0) > 0
                  ? `×${activeGalleryItem.deckCount} IN DECK`
                  : (activeGalleryItem.ownedCount ?? 0) > 0
                    ? `OWNED ×${activeGalleryItem.ownedCount}`
                    : 'CARD ACTIONS'
              }
              mirrorClass={mirrorClass}
              ariaLabel="Card options wheel"
              onClose={() => setGalleryCardMenuOpen(false)}
              items={galleryCardActions.slice(0, 8).map((act): RadialWheelItem => ({
                id: act.id,
                label: act.label.replace(/\s*\([^)]*\)/g, '').slice(0, 14),
                detail: act.label,
                icon:
                  /add|deck|\+/i.test(act.label)
                    ? 'plus'
                    : /remove|delete|-/i.test(act.label)
                      ? 'minus'
                      : /flip|stat|read/i.test(act.label)
                        ? 'flip'
                        : /nfc|assign/i.test(act.label)
                          ? 'spark'
                          : /summon|play/i.test(act.label)
                            ? 'sword'
                            : 'cards',
                tone:
                  act.variant === 'primary'
                    ? 'primary'
                    : act.variant === 'active'
                      ? 'active'
                      : 'default',
                onSelect: act.run,
              }))}
            />
          )}

          {/* Hold-on-Background / Void Menu (70% dimmed centered game panel) */}
          {galleryVoidMenuOpen && (
            <div
              className="game-scrim-overlay"
              onClick={() => setGalleryVoidMenuOpen(false)}
            >
            <section
              className={`handheld-popover gallery-hold-menu gallery-void-menu ${mirrorClass}`}
              aria-label="Library view and filters"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="handheld-popover-head">
                <div className="row-gap" style={{ gap: 8, minWidth: 0 }}>
                  <strong className="handheld-popover-title">LIBRARY & FILTERS</strong>
                  <span className="rack-index">
                    {galleryCountLabel}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Close library menu"
                  onClick={() => setGalleryVoidMenuOpen(false)}
                >
                  ×
                </button>
              </div>

              <div className="gallery-menu-section">
                <span className="gallery-menu-label">VIEW</span>
                <div className="handheld-btn-grid" role="group" aria-label="Library source">
                  <button
                    type="button"
                    className="dock-btn"
                    aria-pressed={gallerySource === 'catalog'}
                    onClick={() => {
                      playKeyClick();
                      setGallerySource('catalog');
                      resetGalleryScroll(0);
                      setCardFlipped(false);
                    }}
                  >
                    ALL CARDS
                  </button>
                  <button
                    type="button"
                    className="dock-btn"
                    aria-pressed={gallerySource === 'collection'}
                    onClick={() => {
                      playKeyClick();
                      setGallerySource('collection');
                      resetGalleryScroll(0);
                      setCardFlipped(false);
                    }}
                  >
                    MY CARDS
                  </button>
                  {game.cardSource.type !== 'playing-cards' && (
                    <button
                      type="button"
                      className="dock-btn"
                      aria-pressed={gallerySource === 'decks'}
                      onClick={() => {
                        playKeyClick();
                        setGallerySource('decks');
                        resetGalleryScroll(0);
                        setCardFlipped(false);
                      }}
                    >
                      DECKS
                    </button>
                  )}
                </div>

                {gallerySource === 'decks' && game.cardSource.type !== 'playing-cards' && (
                  <>
                    <div className="gallery-menu-row">
                      <select
                        className="select-input gallery-menu-select"
                        aria-label="Select deck"
                        value={activeGalleryDeck?.id ?? ''}
                        onChange={(e) => {
                          playKeyClick();
                          setGalleryDeckId(e.target.value);
                          setActiveDeckId(e.target.value);
                          setCreatingDeckOpen(false);
                          setGuidedSetupOpen(false);
                          resetGalleryScroll(0);
                        }}
                      >
                        {decksForSelectedGame.length > 0 && (
                          <optgroup label="Your Decks">
                            {decksForSelectedGame.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.entries.reduce((s, x) => s + x.count, 0)})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {starterDecksForSelectedGame.length > 0 && (
                          <optgroup label="Starter Pre-Cons">
                            {starterDecksForSelectedGame.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.entries.reduce((s, x) => s + x.count, 0)})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      <button
                        type="button"
                        className="dock-btn"
                        onClick={() => {
                          playKeyClick();
                          setGuidedSetupOpen(false);
                          setNewDeckNameDraft('');
                          setCreatingDeckOpen((v) => !v);
                        }}
                      >
                        + NEW DECK
                      </button>
                      <button
                        type="button"
                        className="dock-btn active"
                        onClick={openGuidedDeckSetup}
                      >
                        GUIDED BUILD
                      </button>
                    </div>

                    {/* Inline Create Named Deck Form */}
                    {creatingDeckOpen && (
                      <form
                        className="stack deck-inline-form"
                        style={{ gap: 8 }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleCreateNamedDeck(newDeckNameDraft, newDeckDescDraft);
                        }}
                      >
                        <input
                          type="text"
                          className="select-input gallery-menu-search"
                          aria-label="New deck name"
                          placeholder={`Name your ${game.name.split(':')[0]} deck…`}
                          value={newDeckNameDraft}
                          onChange={(e) => setNewDeckNameDraft(e.target.value)}
                          autoFocus
                        />
                        <textarea
                          rows={2}
                          className="select-input deck-desc-textarea"
                          aria-label="New deck description"
                          placeholder="Optional deck description or strategy notes…"
                          value={newDeckDescDraft}
                          onChange={(e) => setNewDeckDescDraft(e.target.value)}
                        />
                        <div className="gallery-menu-row">
                          <button type="submit" className="dock-btn primary">
                            CREATE DECK
                          </button>
                          <button
                            type="button"
                            className="dock-btn ghost"
                            onClick={() => setCreatingDeckOpen(false)}
                          >
                            CANCEL
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Guided Deck Builder Setup Wizard */}
                    {guidedSetupOpen && (() => {
                      const formats = getGuidedFormats(game.id);
                      const themeSpec = getGuidedThemeChoices(game.id);
                      const suggestedMeta = suggestGuidedDeckMeta(
                        game.id,
                        guidedFormatId || formats[0]?.id || 'standard',
                        guidedThemes,
                        game.id === 'mtg'
                          ? { mtgSubtype: guidedMtgSubtype, mtgColorMatch: guidedMtgColorMatch }
                          : {},
                      );
                      return (
                        <div className="guided-wizard-card">
                          <div className="handheld-popover-head" style={{ marginBottom: 4 }}>
                            <strong className="gallery-menu-label" style={{ color: '#6ee7b7' }}>
                              GUIDED DECK BUILDER · {game.name.split(':')[0].toUpperCase()}
                            </strong>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label="Close guided setup"
                              onClick={() => setGuidedSetupOpen(false)}
                            >
                              ×
                            </button>
                          </div>
                          <input
                            type="text"
                            className="select-input gallery-menu-search"
                            aria-label="Guided deck name"
                            placeholder={`Deck name (e.g. ${suggestedMeta.name})…`}
                            value={guidedDeckName}
                            onChange={(e) => setGuidedDeckName(e.target.value)}
                          />
                          {formats.length > 1 && (
                            <div className="handheld-btn-grid">
                              {formats.map((f) => (
                                <button
                                  key={f.id}
                                  type="button"
                                  className="dock-btn"
                                  aria-pressed={guidedFormatId === f.id}
                                  onClick={() => {
                                    playKeyClick();
                                    setGuidedFormatId(f.id);
                                  }}
                                >
                                  {f.label}
                                </button>
                              ))}
                            </div>
                          )}
                          <span className="muted-note" style={{ fontSize: '0.74rem' }}>
                            {themeSpec.prompt}
                            {game.id === 'mtg' && guidedThemes.length > 0
                              ? ` — ${getMtgColorBlendName(guidedThemes)}`
                              : ''}
                          </span>
                          <div className="handheld-btn-grid">
                            {themeSpec.options.map((opt) => {
                              const picked = guidedThemes.includes(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  className="dock-btn"
                                  aria-pressed={picked}
                                  style={picked ? { borderColor: opt.hex, color: opt.hex } : undefined}
                                  onClick={() => {
                                    playKeyClick();
                                    if (themeSpec.multi) {
                                      setGuidedThemes((prev) =>
                                        prev.includes(opt.id)
                                          ? prev.filter((x) => x !== opt.id)
                                          : [...prev, opt.id],
                                      );
                                    } else {
                                      setGuidedThemes((prev) => (prev[0] === opt.id ? [] : [opt.id]));
                                    }
                                  }}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>

                          {game.id === 'mtg' && guidedThemes.length >= 2 && (
                            <div className="handheld-btn-grid" role="group" aria-label="Color blend mode">
                              <button
                                type="button"
                                className="dock-btn"
                                aria-pressed={guidedMtgColorMatch === 'blended'}
                                onClick={() => {
                                  playKeyClick();
                                  setGuidedMtgColorMatch('blended');
                                }}
                              >
                                BLENDED COLORS (MONO + GOLD)
                              </button>
                              <button
                                type="button"
                                className="dock-btn"
                                aria-pressed={guidedMtgColorMatch === 'exact'}
                                onClick={() => {
                                  playKeyClick();
                                  setGuidedMtgColorMatch('exact');
                                }}
                              >
                                MULTICOLOR GOLD ONLY
                              </button>
                            </div>
                          )}

                          {game.id === 'mtg' && (
                            <>
                              <span className="muted-note" style={{ fontSize: '0.74rem' }}>
                                Optional: Focus on a species / creature type (Humans, Vampires, Goblins…)
                              </span>
                              <div className="gallery-menu-row">
                                <select
                                  className="select-input gallery-chip-select"
                                  aria-label="Guided Magic species filter"
                                  value={
                                    MTG_GUIDED_SPECIES.includes(guidedMtgSubtype as (typeof MTG_GUIDED_SPECIES)[number])
                                      ? guidedMtgSubtype
                                      : ''
                                  }
                                  onChange={(e) => {
                                    playKeyClick();
                                    setGuidedMtgSubtype(e.target.value);
                                  }}
                                >
                                  <option value="">Any Species / Tribe</option>
                                  {MTG_GUIDED_SPECIES.map((sp) => (
                                    <option key={sp} value={sp}>
                                      {sp}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  className="select-input gallery-chip-select"
                                  aria-label="Custom species or creature type"
                                  placeholder="Or type any species…"
                                  value={guidedMtgSubtype}
                                  onChange={(e) => setGuidedMtgSubtype(e.target.value)}
                                />
                              </div>
                            </>
                          )}

                          <textarea
                            rows={2}
                            className="select-input deck-desc-textarea"
                            aria-label="Guided deck description"
                            placeholder={`Description (optional): ${suggestedMeta.description}`}
                            value={guidedDeckDesc}
                            onChange={(e) => setGuidedDeckDesc(e.target.value)}
                          />

                          <button
                            type="button"
                            className="dock-btn primary"
                            onClick={() => void startGuidedDeckBuild()}
                          >
                            START GUIDED BUILD ▸
                          </button>
                        </div>
                      );
                    })()}

                    {/* Inline Deck Name & Description Editor (and Delete for custom decks) */}
                    {activeGalleryDeck && !creatingDeckOpen && !guidedSetupOpen && (() => {
                      const isCustom = virtualDecks.some((d) => d.id === activeGalleryDeck.id);
                      const isDirty =
                        deckNameDraft.trim() !== activeGalleryDeck.name ||
                        deckDescDraft.trim() !== (activeGalleryDeck.description ?? '').trim();
                      return (
                        <form
                          className="stack deck-details-editor"
                          style={{ gap: 7 }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveActiveDeckDetails(deckNameDraft, deckDescDraft);
                          }}
                        >
                          <div className="gallery-menu-row">
                            <input
                              type="text"
                              className="select-input gallery-menu-search"
                              aria-label="Deck name"
                              placeholder="Deck name…"
                              value={deckNameDraft}
                              onChange={(e) => setDeckNameDraft(e.target.value)}
                            />
                            <button
                              type="submit"
                              className={isDirty ? 'dock-btn primary' : 'dock-btn'}
                              disabled={!deckNameDraft.trim() || (!isDirty && isCustom)}
                            >
                              {isCustom ? 'SAVE' : 'SAVE COPY'}
                            </button>
                            {isCustom && (
                              <button
                                type="button"
                                className="dock-btn ghost"
                                onClick={() => {
                                  playKeyClick();
                                  void deleteVirtualDeck(activeGalleryDeck.id).then(async () => {
                                    await refreshVirtualDecks();
                                    setGalleryDeckId('');
                                    flashHoloCallout('DECK DELETED', '#FF5422', 950);
                                  });
                                }}
                              >
                                DELETE
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            className="select-input deck-desc-textarea"
                            aria-label="Deck description"
                            placeholder="Deck description, gameplan, combos, or win conditions…"
                            value={deckDescDraft}
                            onChange={(e) => setDeckDescDraft(e.target.value)}
                          />
                        </form>
                      );
                    })()}

                    {activeGalleryDeck && (() => {
                      const v = validateVirtualDeck(activeGalleryDeck);
                      return (
                        <div className="gallery-deck-meta">
                          <span
                            className={
                              v.status === 'ready'
                                ? 'badge badge-ok'
                                : v.status === 'warn'
                                  ? 'badge badge-warn'
                                  : 'badge'
                            }
                            title={v.detail}
                          >
                            {v.label}
                          </span>
                        </div>
                      );
                    })()}
                  </>
                )}

                {gallerySource === 'collection' && (
                  <div className="handheld-btn-grid">
                    <button
                      type="button"
                      className="dock-btn"
                      aria-pressed={!collectionNfcOnly}
                      onClick={() => {
                        playKeyClick();
                        setCollectionNfcOnly(false);
                        resetGalleryScroll(0);
                      }}
                    >
                      ALL SAVED ({collectionCountsByGame[game.id] ?? 0})
                    </button>
                    <button
                      type="button"
                      className="dock-btn"
                      aria-pressed={collectionNfcOnly}
                      onClick={() => {
                        playKeyClick();
                        setCollectionNfcOnly(true);
                        resetGalleryScroll(0);
                      }}
                    >
                      NFC TAGGED ONLY
                    </button>
                  </div>
                )}
              </div>

              <div className="gallery-menu-section">
                <span className="gallery-menu-label">GAME COLLECTIONS</span>
                <div className="handheld-btn-grid" role="group" aria-label="Game collections">
                  {allGames.map((g) => {
                    const savedCnt = collectionCountsByGame[g.id] ?? 0;
                    const shortName =
                      g.id === 'mtg'
                        ? 'Magic'
                        : g.id === 'playing-cards'
                          ? 'Cards'
                          : g.id === 'custom-template'
                            ? 'Homebrew'
                            : g.name.split(' ')[0];
                    return (
                      <button
                        key={g.id}
                        type="button"
                        className="dock-btn"
                        aria-pressed={game.id === g.id}
                        onClick={() => {
                          playKeyClick();
                          setSelectedGameId(g.id);
                          setSelectedVariant(getDefaultVariant(g.id));
                          setCreatingDeckOpen(false);
                          setGuidedSetupOpen(false);
                        }}
                      >
                        {shortName}
                        {savedCnt > 0 ? ` (${savedCnt})` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="gallery-menu-section">
                <span className="gallery-menu-label">SEARCH</span>
                <div className="gallery-menu-row">
                  <input
                    type="search"
                    className="select-input gallery-menu-search"
                    aria-label="Search cards"
                    placeholder="Search cards…"
                    value={galleryFilters.query}
                    onChange={(e) => updateGalleryFilters({ query: e.target.value })}
                  />
                  {galleryFilters.query && (
                    <button
                      type="button"
                      className="dock-btn ghost"
                      onClick={() => updateGalleryFilters({ query: '' })}
                    >
                      CLEAR
                    </button>
                  )}
                </div>
              </div>

              <div className="gallery-menu-section">
                <span className="gallery-menu-label">
                  {game.cardSource.type === 'playing-cards' ? 'SUIT & THEME' : 'FILTERS'}
                </span>
                <div className="handheld-btn-grid">
                  {game.cardSource.type === 'ygoprodeck' && (
                    <>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Yu-Gi-Oh collection"
                        value={galleryFilters.ygoArchetype ?? ''}
                        onChange={(e) => updateGalleryFilters({ ygoArchetype: e.target.value || undefined })}
                      >
                        <option value="">All Collections</option>
                        {YGO_COLLECTIONS.map((col) => (
                          <option key={col.id} value={col.id}>{col.label}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Yu-Gi-Oh type"
                        value={galleryFilters.ygoType ?? ''}
                        onChange={(e) => updateGalleryFilters({ ygoType: e.target.value || undefined })}
                      >
                        <option value="">All Types</option>
                        {YGO_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Yu-Gi-Oh attribute"
                        value={galleryFilters.ygoAttribute ?? ''}
                        onChange={(e) => updateGalleryFilters({ ygoAttribute: e.target.value || undefined })}
                      >
                        <option value="">All Attrs</option>
                        {YGO_ATTRIBUTES.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Sort Yu-Gi-Oh cards"
                        value={galleryFilters.sort}
                        onChange={(e) => updateGalleryFilters({ sort: e.target.value })}
                      >
                        {YGO_SORTS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </>
                  )}

                  {game.cardSource.type === 'scryfall' && (
                    <>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by MTG set collection"
                        value={galleryFilters.mtgSet ?? ''}
                        onChange={(e) => updateGalleryFilters({ mtgSet: e.target.value || undefined })}
                      >
                        <option value="">All Sets</option>
                        {MTG_COLLECTIONS.map((col) => (
                          <option key={col.id} value={col.id}>{col.label}</option>
                        ))}
                      </select>
                      {MTG_COLORS.map((c) => {
                        const active = galleryFilters.mtgColors?.includes(c.id) ?? false;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className="dock-btn"
                            aria-pressed={active}
                            onClick={() => {
                              const prev = galleryFilters.mtgColors ?? [];
                              const next = active ? prev.filter((x) => x !== c.id) : [...prev, c.id];
                              updateGalleryFilters({
                                mtgColors: next,
                                mtgColorIdentity: undefined,
                                mtgColorMatch: galleryFilters.mtgColorMatch ?? 'blended',
                              });
                            }}
                          >
                            {c.label}
                          </button>
                        );
                      })}
                      {(galleryFilters.mtgColors?.length ?? 0) >= 2 && (
                        <button
                          type="button"
                          className="dock-btn active"
                          title="Switch between Blended colors (mono + gold cards in your colors) and Multicolor Gold only"
                          onClick={() => {
                            playKeyClick();
                            updateGalleryFilters({
                              mtgColorMatch:
                                galleryFilters.mtgColorMatch === 'exact' ? 'blended' : 'exact',
                            });
                          }}
                        >
                          {galleryFilters.mtgColorMatch === 'exact' ? 'GOLD ONLY' : 'BLENDED'}
                        </button>
                      )}
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by MTG species or creature type"
                        value={galleryFilters.mtgSubtype ?? ''}
                        onChange={(e) => updateGalleryFilters({ mtgSubtype: e.target.value || undefined })}
                      >
                        <option value="">All Species</option>
                        {MTG_CREATURE_TYPES.map((sp) => (
                          <option key={sp} value={sp}>{sp}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by MTG type"
                        value={galleryFilters.mtgType ?? ''}
                        onChange={(e) => updateGalleryFilters({ mtgType: e.target.value || undefined })}
                      >
                        <option value="">All Types</option>
                        {MTG_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Sort MTG cards"
                        value={galleryFilters.sort}
                        onChange={(e) => updateGalleryFilters({ sort: e.target.value })}
                      >
                        {MTG_SORTS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </>
                  )}

                  {game.cardSource.type === 'pokemontcg' && (
                    <>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Pokémon set collection"
                        value={galleryFilters.pkmnSet ?? ''}
                        onChange={(e) => updateGalleryFilters({ pkmnSet: e.target.value || undefined })}
                      >
                        <option value="">All Sets</option>
                        {PKMN_COLLECTIONS.map((col) => (
                          <option key={col.id} value={col.id}>{col.label}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Pokémon category"
                        value={galleryFilters.pkmnSupertype ?? ''}
                        onChange={(e) => updateGalleryFilters({ pkmnSupertype: e.target.value || undefined })}
                      >
                        <option value="">All Categories</option>
                        {PKMN_SUPERTYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Pokémon energy type"
                        value={galleryFilters.pkmnType ?? ''}
                        onChange={(e) => updateGalleryFilters({ pkmnType: e.target.value || undefined })}
                      >
                        <option value="">All Types</option>
                        {PKMN_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by Pokémon stage"
                        value={galleryFilters.pkmnSubtype ?? ''}
                        onChange={(e) => updateGalleryFilters({ pkmnSubtype: e.target.value || undefined })}
                      >
                        <option value="">All Stages</option>
                        {PKMN_SUBTYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Sort Pokémon cards"
                        value={galleryFilters.sort}
                        onChange={(e) => updateGalleryFilters({ sort: e.target.value })}
                      >
                        {PKMN_SORTS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </>
                  )}

                  {game.cardSource.type === 'playing-cards' && (
                    <>
                      <select
                        className="select-input gallery-chip-select"
                        aria-label="Filter by suit"
                        value={galleryFilters.pcSuit ?? ''}
                        onChange={(e) => updateGalleryFilters({ pcSuit: e.target.value || undefined })}
                      >
                        <option value="">All Suits</option>
                        {PC_SUITS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {PLAYING_CARD_THEMES.map((th) => (
                        <button
                          key={th.id}
                          type="button"
                          className="dock-btn"
                          aria-pressed={playingCardTheme.id === th.id}
                          onClick={() => {
                            playKeyClick();
                            updatePlayingCardTheme(th);
                          }}
                        >
                          {th.name}
                        </button>
                      ))}
                    </>
                  )}

                  <button
                    type="button"
                    className="dock-btn ghost"
                    onClick={() => updateGalleryFilters(createDefaultCatalogFilters(game.cardSource.type))}
                  >
                    RESET FILTERS
                  </button>
                </div>
              </div>

              <div className="gallery-menu-footer">
                {game.cardSource.type !== 'playing-cards' &&
                  activeGalleryDeck &&
                  activeGalleryDeck.entries.length > 0 && (
                    <button
                      type="button"
                      className="dock-btn primary"
                      onClick={() => {
                        setGalleryVoidMenuOpen(false);
                        dealVirtualDeck(activeGalleryDeck, { applyVariant: true });
                        setVirtualHandOpen(true);
                        setHoloScreen('duel');
                      }}
                    >
                      PLAY DECK ({activeGalleryDeck.entries.reduce((s, e) => s + e.count, 0)})
                    </button>
                  )}
                <button
                  type="button"
                  className={touchHintsOn ? 'dock-btn active' : 'dock-btn'}
                  onClick={toggleTouchHints}
                >
                  HINTS: {touchHintsOn ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className="dock-btn ghost"
                  onClick={() => openAdvancedLibrary(gallerySource)}
                >
                  BULK IMPORT / STUDIO
                </button>
              </div>
            </section>
            </div>
          )}
        </>
      )}

      {/* Pure Void Duel Overlays — zero persistent bars; radial wheel & visual card spotlights over 70% dim */}
      {holoScreen === 'duel' && !virtualHandOpen && !controlsVisible && (
        <>
          {/* Dramatic Visual Reaction / Target-Lock Spotlight (over 70% dimmed play space) */}
          {duel.pendingReaction?.responder === player ? (() => {
            const rx = duel.pendingReaction!;

            // 1. Promote Bench Pokémon -> Visual Card Spotlight Carousel
            if (rx.kind === 'promote-bench') {
              const benchCards = myField.filter((fc) => fc.zone === 'bench');
              return (
                <GameCardCarousel
                  title="PROMOTE TO ACTIVE"
                  countBadge={`${benchCards.length} BENCH`}
                  mirrorClass={mirrorClass}
                  ariaLabel="Choose Benched Pokémon to promote"
                  onClose={() => {
                    if (benchCards[0]) handleReaction({ action: 'promote', instanceId: benchCards[0].instanceId });
                  }}
                  items={benchCards.map((fc): GameCarouselItem => ({
                    id: fc.instanceId,
                    card: fc.card,
                    title: fc.card.name,
                    statBadge: `HP ${Math.max(0, getPokemonMaxHp(fc) - (fc.damageTaken ?? 0))} · ${fc.attachedEnergy ?? 0}⚡`,
                    actionBadge: 'MAKE ACTIVE',
                    tone: 'primary',
                    onSelect: () => handleReaction({ action: 'promote', instanceId: fc.instanceId }),
                  }))}
                />
              );
            }

            // 2. Single-Attacker MTG Blocker -> Visual Card Spotlight Carousel
            if (rx.kind === 'declare-blocker' && (rx.attackerIds?.length ?? 0) <= 1) {
              const atkId = rx.attackerIds?.[0] ?? rx.sourceInstanceId;
              const atkFc = atkId ? oppField.find((f) => f.instanceId === atkId) : undefined;
              const legalBlockers = myField.filter(
                (fc) =>
                  fc.zone === 'battlefield' &&
                  !fc.tapped &&
                  extractCardMechanics('mtg', fc.card).cardClass === 'creature' &&
                  (!atkFc || canMtgCreatureBlock(atkFc, fc, duel, enemyId, player)),
              );
              return (
                <GameCardCarousel
                  title={atkFc ? `BLOCK ${atkFc.card.name.toUpperCase()}?` : 'DECLARE BLOCKER'}
                  countBadge={atkFc ? `${getEffectiveStats(atkFc, duel).atk}/${getEffectiveStats(atkFc, duel).def}` : undefined}
                  mirrorClass={mirrorClass}
                  ariaLabel="Declare blocker"
                  onClose={() => handleReaction({ action: 'pass' })}
                  secondaryAction={{
                    label: 'NO BLOCK · TAKE HIT',
                    onClick: () => handleReaction({ action: 'pass' }),
                  }}
                  items={legalBlockers.map((fc): GameCarouselItem => {
                    const eff = getEffectiveStats(fc, duel);
                    return {
                      id: fc.instanceId,
                      card: fc.card,
                      title: fc.card.name,
                      statBadge: `${eff.atk}/${eff.def}`,
                      actionBadge: 'BLOCK',
                      tone: 'active',
                      onSelect: () => handleReaction({ action: 'block', instanceId: fc.instanceId }),
                    };
                  })}
                />
              );
            }

            // 3. Multi-Attacker MTG Blocker Assignment -> Visual Spotlight over 70% dim
            if (rx.kind === 'declare-blocker' && (rx.attackerIds?.length ?? 0) > 1) {
              const incomingIds = rx.attackerIds ?? [];
              const untappedCreatures = myField.filter(
                (fc) =>
                  fc.zone === 'battlefield' &&
                  !fc.tapped &&
                  extractCardMechanics('mtg', fc.card).cardClass === 'creature',
              );
              return (
                <div className="game-scrim-overlay" role="dialog" aria-modal="true" aria-label="Assign blockers">
                  <div className={`game-reaction-spotlight ${mirrorClass}`} onClick={(e) => e.stopPropagation()}>
                    <div className="game-carousel-head">
                      <div className="game-carousel-title-row">
                        <h2 className="game-carousel-title">ASSIGN BLOCKERS</h2>
                        <span className="game-carousel-count">{incomingIds.length} INCOMING</span>
                      </div>
                    </div>
                    <div className="game-multiblock-grid">
                      {incomingIds.map((atkId) => {
                        const atkFc = oppField.find((f) => f.instanceId === atkId);
                        if (!atkFc) return null;
                        const assignedId = multiBlockDraft[atkId] ?? null;
                        const assignedFc = assignedId
                          ? untappedCreatures.find((b) => b.instanceId === assignedId) ?? null
                          : null;
                        const takenByOthers = new Set(
                          Object.entries(multiBlockDraft)
                            .filter(([k, v]) => k !== atkId && Boolean(v))
                            .map(([, v]) => v as string),
                        );
                        const legalBlockers = untappedCreatures.filter(
                          (b) =>
                            (!takenByOthers.has(b.instanceId) || b.instanceId === assignedId) &&
                            canMtgCreatureBlock(atkFc, b, duel, enemyId, player),
                        );
                        const atkEff = getEffectiveStats(atkFc, duel);
                        return (
                          <button
                            key={atkId}
                            type="button"
                            className={`game-multiblock-row ${assignedFc ? 'blocked' : ''}`}
                            disabled={legalBlockers.length === 0}
                            onClick={() => {
                              playKeyClick();
                              const curIdx = assignedId
                                ? legalBlockers.findIndex((b) => b.instanceId === assignedId)
                                : -1;
                              const nextBlocker =
                                curIdx + 1 < legalBlockers.length
                                  ? legalBlockers[curIdx + 1].instanceId
                                  : null;
                              setMultiBlockDraft((prev) => ({ ...prev, [atkId]: nextBlocker }));
                            }}
                          >
                            {atkFc.card.imageUrl && (
                              <img src={atkFc.card.imageUrl} alt={atkFc.card.name} className="game-mini-art" referrerPolicy="no-referrer" />
                            )}
                            <div className="game-multiblock-meta">
                              <strong>{atkFc.card.name}</strong>
                              <span>{atkEff.atk}/{atkEff.def}</span>
                            </div>
                            <span className="game-multiblock-pill">
                              {assignedFc
                                ? `BLK: ${assignedFc.card.name.slice(0, 14)}`
                                : legalBlockers.length > 0
                                  ? 'TAP TO BLOCK'
                                  : 'UNBLOCKABLE'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="game-carousel-footer">
                      <button
                        type="button"
                        className="game-big-btn ghost"
                        onClick={() => handleReaction({ action: 'pass' })}
                      >
                        TAKE ALL
                      </button>
                      <button
                        type="button"
                        className="game-big-btn primary"
                        onClick={() => handleReaction({ action: 'block', blockerAssignments: multiBlockDraft })}
                      >
                        CONFIRM BLOCKS
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            // 4. Trap / Hand Trap / Counterspell -> Dramatic Card Art Spotlight + Giant ACTIVATE / PASS
            const reactiveCard: ActiveCard | null =
              (rx.handTrapIndex !== undefined ? virtualHand[rx.handTrapIndex] : null) ??
              myField.find((fc) => fc.zone === 'spell-trap' && fc.faceDown)?.card ??
              rx.sourceCard ??
              null;
            const actionLabel =
              rx.kind === 'hand-trap'
                ? `ACTIVATE ${(rx.handTrapCardName ?? 'HAND TRAP').slice(0, 18).toUpperCase()}`
                : rx.kind === 'counter-spell'
                  ? `CAST ${(rx.handTrapCardName ?? 'COUNTER').slice(0, 18).toUpperCase()}`
                  : 'ACTIVATE TRAP';
            const fireAction = () => {
              if (rx.kind === 'hand-trap') handleReaction({ action: 'hand-trap' });
              else if (rx.kind === 'counter-spell') handleReaction({ action: 'counter-spell' });
              else handleReaction({ action: 'activate-trap' });
            };

            return (
              <div
                className="game-scrim-overlay"
                role="dialog"
                aria-modal="true"
                aria-label="Reactive response"
                onClick={() => handleReaction({ action: 'pass' })}
              >
                <div className={`game-reaction-spotlight ${mirrorClass}`} onClick={(e) => e.stopPropagation()}>
                  <span className="game-reaction-kicker">{rx.kind.replace('-', ' ').toUpperCase()}</span>
                  {reactiveCard?.imageUrl && (
                    <img
                      src={reactiveCard.imageUrl}
                      alt={reactiveCard.name}
                      className="game-reaction-card-art"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <h2 className="game-reaction-headline">
                    {(rx.handTrapCardName ?? reactiveCard?.name ?? 'RESPONSE').toUpperCase()}
                  </h2>
                  <div className="game-carousel-footer">
                    <button
                      type="button"
                      className="game-big-btn ghost"
                      onClick={() => handleReaction({ action: 'pass' })}
                    >
                      PASS
                    </button>
                    <button
                      type="button"
                      className="game-big-btn primary"
                      onClick={fireAction}
                    >
                      ⚡ {actionLabel}
                    </button>
                  </div>
                </div>
              </div>
            );
          })() : (clashTargetId || duel.activePrompt) ? (
            <div className={`handheld-reaction-bar ${mirrorClass}`} role="status">
              {clashTargetId ? (
                <>
                  <span className="handheld-reaction-copy">
                    <strong>TARGET LOCKED</strong>
                  </span>
                  <div className="handheld-btn-grid">
                    <button
                      type="button"
                      className="dock-btn primary"
                      onClick={() => handleSmartAttackOrClash(0)}
                    >
                      CONFIRM ATK
                    </button>
                    <button
                      type="button"
                      className="dock-btn ghost"
                      onClick={() => {
                        playKeyClick();
                        setClashTargetId(null);
                      }}
                    >
                      CANCEL
                    </button>
                  </div>
                </>
              ) : (
                duel.activePrompt && (
                  <>
                    <span className="handheld-reaction-copy">
                      <strong>{duel.activePrompt.title}</strong>
                    </span>
                    <div className="handheld-btn-grid">
                      <button
                        type="button"
                        className="dock-btn primary"
                        onClick={() => {
                          const act = duel.activePrompt?.suggestedAction ?? 'activate';
                          if (act === 'counter') {
                            setDuel((prev) => ({ ...prev, activePrompt: null, phase: 'ACTIVATED' }));
                            fireVfx('counter', player);
                          } else {
                            handleActivateAction(player);
                          }
                        }}
                      >
                        {duel.activePrompt.suggestedAction === 'counter' ? 'COUNTER' : 'ACTIVATE'}
                      </button>
                      <button
                        type="button"
                        className="dock-btn ghost"
                        onClick={() => setDuel((prev) => ({ ...prev, activePrompt: null }))}
                      >
                        PASS
                      </button>
                    </div>
                  </>
                )
              )}
            </div>
          ) : null}

          {/* Live Diegetic Push-UP / Pull-DOWN Indicator while grabbing the hero card */}
          {heroDragUi && heroDragUi.mode !== 'none' && (
            <div
              className={`hero-drag-cue ${heroDragUi.dy < 0 ? 'top' : 'bottom'} tone-${heroDragUi.mode} ${Math.abs(heroDragUi.dy) > 54 ? 'armed' : ''}`}
              role="status"
            >
              {heroDragUi.mode === 'attack' &&
              heroDragUi.dy < 0 &&
              !seatDisplay.viewingOpponent &&
              (cardMechanics?.attacks.length ?? 0) > 1 ? (
                <div className="hero-drag-split">
                  {cardMechanics!.attacks.slice(0, 2).map((atk, idx) => (
                    <span
                      key={atk.name}
                      className={heroDragUi.attackChoiceIdx === idx ? 'hero-drag-opt active' : 'hero-drag-opt'}
                    >
                      ▲ {atk.name.toUpperCase()} ({atk.damage})
                    </span>
                  ))}
                </div>
              ) : (
                <span>
                  {heroDragUi.dy < 0 ? (heroDragUi.mode === 'blocked' ? '✕ ' : '▲ ') : '▼ '}
                  {heroDragUi.label}
                </span>
              )}
            </div>
          )}

          {/* Subtle floating Push-Up shimmer above hero card when Hints are ON and card can legally attack */}
          {mirrorMode === 'none' &&
            touchHintsOn &&
            turnGuidance.heroReadyToAttack &&
            !heroDragUi &&
            !cardFlipped &&
            !cardSheetOpen &&
            !lifePadOpen &&
            !toolsPopoverOpen &&
            !touchGuideOpen &&
            !duel.pendingReaction &&
            !clashTargetId &&
            !duel.winner && (
              <div className="hero-ready-shimmer" aria-hidden="true">
                ▲ PUSH ↑ {turnGuidance.heroAttackLabel}
              </div>
            )}

          {/* Minimal 1-tap Void Edge Triggers in Touch Mode (auto-hides whenever ANY game wheel, carousel, or reaction is open!) */}
          {mirrorMode === 'none' &&
            !cardSheetOpen &&
            !lifePadOpen &&
            !toolsPopoverOpen &&
            !touchGuideOpen &&
            !pendingTarget &&
            !pendingTribute &&
            !pendingGyTarget &&
            !extraDeckOpen &&
            !retreatPickerOpen &&
            !duel.pendingReaction &&
            !duel.winner && (
              <>
                <button
                  type="button"
                  className={[
                    'void-action-pill',
                    'void-hand-trigger',
                    turnGuidance.emphasis === 'hand' ? 'pulse-hint' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    dismissTouchHint();
                    if (game.cardSource.type === 'playing-cards') {
                      void handleDrawRandomCard(player);
                    } else {
                      handleOpenVirtualHand();
                    }
                  }}
                >
                  {game.cardSource.type === 'playing-cards'
                    ? duel.variant === 'blackjack'
                      ? `▲ HIT${myBlackjackScore ? ` (${myBlackjackScore.total})` : ''}`
                      : '▲ FLIP'
                    : `▲ HAND (${virtualHand.length})`}
                </button>

                <div className="void-center-orb-dock">
                  <button
                    type="button"
                    className="void-wheel-orb"
                    aria-label="Open command wheel"
                    title="Open Command Wheel"
                    onClick={() => {
                      playKeyClick();
                      dismissTouchHint();
                      setToolsSubWheel('main');
                      setToolsPopoverOpen(true);
                    }}
                  >
                    <span className="void-wheel-orb-glyph" aria-hidden="true">✦</span>
                  </button>

                  {readyMtgAttackers.length >= 2 && (
                    <button
                      type="button"
                      className="void-action-pill void-multi-attack-trigger"
                      onClick={() => {
                        dismissTouchHint();
                        handleMultiAttackAll();
                      }}
                    >
                      ⚔ ALL ({readyMtgAttackers.length})
                    </button>
                  )}
                </div>

                {duel.turn === player && (
                  <button
                    type="button"
                    className={[
                      'void-action-pill',
                      'void-turn-trigger',
                      confirmPassWithoutPlay ? 'warn-confirm' : '',
                      turnGuidance.emphasis === 'end-turn' ||
                      (game.id === 'playing-cards' && duel.variant === 'blackjack' && turnGuidance.emphasis === 'pull-utility')
                        ? 'pulse-hint'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      dismissTouchHint();
                      if (game.id === 'playing-cards' && duel.variant === 'blackjack') {
                        handlePullHeroAction();
                      } else {
                        handleStepOrTurn(true);
                      }
                    }}
                  >
                    {game.id === 'playing-cards' && duel.variant === 'blackjack'
                      ? 'STAND ▸'
                      : confirmPassWithoutPlay
                        ? 'PASS ANYWAY ▸'
                        : 'END TURN ▸'}
                  </button>
                )}
              </>
            )}

          {/* Smart Obvious-Action Coach Pill (Master Duel / MTG Arena style legal-action reminder; toggleable ON/OFF) */}
          {touchHintsOn &&
            !heroDragUi &&
            !cardSheetOpen &&
            !lifePadOpen &&
            !toolsPopoverOpen &&
            !touchGuideOpen &&
            !pendingTarget &&
            !pendingTribute &&
            !pendingGyTarget &&
            !extraDeckOpen &&
            !retreatPickerOpen &&
            !duel.pendingReaction &&
            !duel.activePrompt &&
            !clashTargetId &&
            !duel.winner && (
              <div className={`handheld-gesture-hint ${mirrorClass}`} role="note">
                <span>{turnGuidance.text}</span>
                {mirrorMode === 'none' && (
                  <>
                    <button
                      type="button"
                      aria-label="How to play and quick rules"
                      title="Open How to Play & Quick Rules"
                      onClick={() => {
                        playKeyClick();
                        setTouchGuideOpen(true);
                      }}
                    >
                      ?
                    </button>
                    <button
                      type="button"
                      aria-label="Turn off hints"
                      title="Turn off hints (re-enable anytime in Match Menu or Settings)"
                      onClick={() => {
                        playKeyClick();
                        setTouchHintsEnabled(false);
                        flashHoloCallout('HINTS OFF · RE-ENABLE IN MENU', '#A8A296', 1400);
                      }}
                    >
                      ×
                    </button>
                  </>
                )}
              </div>
            )}

          {/* Card Action Radial Wheel (GTA/Fortnite style over 70% dimmed play space) */}
          {cardSheetOpen && stageActiveCard && (() => {
            const wheelItems: RadialWheelItem[] = [];
            if (seatDisplay.viewingOpponent) {
              wheelItems.push(
                {
                  id: 'target-atk',
                  label: 'TARGET ATK',
                  detail: 'LOCK ATTACK TARGET',
                  icon: 'sword',
                  tone: 'primary',
                  onSelect: () => {
                    if (activeOppFieldCard) {
                      playClashLock();
                      setClashTargetId(activeOppFieldCard.instanceId);
                      setInspectSide('self');
                      setLocalInspectId(null);
                    }
                    setCardSheetOpen(false);
                  },
                },
                {
                  id: 'flip-3d',
                  label: 'FLIP / STATS',
                  detail: 'READ CARD EFFECT',
                  icon: 'flip',
                  tone: 'sky',
                  onSelect: () => {
                    playCardFlip();
                    setCardFlipped((f) => !f);
                    setInspectScroll(0);
                    setCardSheetOpen(false);
                  },
                },
                {
                  id: 'my-field',
                  label: 'MY FIELD',
                  detail: 'RETURN TO YOUR SIDE',
                  icon: 'shield',
                  tone: 'active',
                  onSelect: () => {
                    playKeyClick();
                    setInspectSide('self');
                    setLocalInspectId(null);
                    setCardSheetOpen(false);
                  },
                },
              );
            } else {
              // 1. Primary Attack(s)
              if (cardMechanics && cardMechanics.attacks.length > 1) {
                cardMechanics.attacks.slice(0, 2).forEach((atk, idx) => {
                  const eCost =
                    game.id === 'pokemon' && seatDisplay.fieldCard
                      ? getPokemonAttackEnergyCost(seatDisplay.fieldCard, atk, duel, player, game.startingLife)
                      : null;
                  wheelItems.push({
                    id: `atk-${idx}`,
                    label: atk.name.slice(0, 12).toUpperCase(),
                    detail: `${atk.damage} DMG${eCost !== null ? ` · ${eCost}⚡` : ''}`,
                    badge: eCost !== null ? `${atk.damage}·${eCost}⚡` : `${atk.damage}`,
                    icon: 'sword',
                    tone: 'primary',
                    onSelect: () => {
                      handleSmartAttackOrClash(idx);
                      setCardSheetOpen(false);
                    },
                  });
                });
              } else {
                wheelItems.push({
                  id: 'atk-0',
                  label: clashTargetId ? 'CONFIRM ATK' : viewScope === 'my-gy' ? 'REVIVE' : 'ATTACK',
                  detail: clashTargetId ? 'EXECUTE CLASH' : 'DECLARE ATTACK',
                  icon: 'sword',
                  tone: 'primary',
                  onSelect: () => {
                    handleSmartAttackOrClash(0);
                    setCardSheetOpen(false);
                  },
                });
              }

              // 2. Signature Field Ability (Pokémon / Yu-Gi-Oh! / MTG)
              if (activeAbilityLabel && seatDisplay.fieldCard) {
                wheelItems.push({
                  id: 'ability',
                  label: 'ABILITY',
                  detail: activeAbilityLabel,
                  badge: '✦',
                  icon: 'spark',
                  tone: 'active',
                  onSelect: () => {
                    handleActivateAction(player, seatDisplay.fieldCard!.instanceId);
                    setCardSheetOpen(false);
                  },
                });
              }

              // 3. Game-specific tactical actions
              if (game.id === 'yugioh') {
                wheelItems.push({
                  id: 'ygo-pos',
                  label: seatDisplay.position === 'defense' ? 'TO ATTACK' : 'TO DEFENSE',
                  detail: 'SWITCH BATTLE POSITION',
                  icon: 'shield',
                  tone: 'amber',
                  onSelect: () => {
                    handleDefendAction(player);
                    setCardSheetOpen(false);
                  },
                });
                if (seatDisplay.fieldCard?.faceDown) {
                  wheelItems.push({
                    id: 'ygo-flip-up',
                    label: 'FLIP UP',
                    detail: 'FLIP SUMMON / REVEAL',
                    icon: 'eye',
                    tone: 'active',
                    onSelect: () => {
                      playKeyClick();
                      const r = resolveFlipCard(duelRef.current, game, player);
                      setDuel(r.next);
                      sendMsg({ type: 'STATE_SYNC', state: r.next });
                      flashHoloCallout('FLIP SUMMON', '#E5A93B', 1100);
                      fireVfx('activate', player);
                      setCardSheetOpen(false);
                    },
                  });
                } else if (!activeAbilityLabel) {
                  wheelItems.push({
                    id: 'ygo-act',
                    label: 'ACTIVATE',
                    detail: 'TRIGGER CARD EFFECT',
                    icon: 'spark',
                    tone: 'purple',
                    onSelect: () => {
                      handleActivateAction(player);
                      setCardSheetOpen(false);
                    },
                  });
                }
                wheelItems.push({
                  id: 'ygo-atk-up',
                  label: 'ATK +500',
                  detail: 'BOOST ATTACK POWER',
                  badge: '+500',
                  icon: 'plus',
                  tone: 'active',
                  onSelect: () => {
                    const r = resolveModifyStats(duelRef.current, player, 500, 0);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    flashHoloCallout('ATK +500', '#2FC27B', 950);
                    setCardSheetOpen(false);
                  },
                });
                wheelItems.push({
                  id: 'ygo-atk-dn',
                  label: 'ATK -500',
                  detail: 'REDUCE ATTACK POWER',
                  badge: '-500',
                  icon: 'minus',
                  tone: 'danger',
                  onSelect: () => {
                    const r = resolveModifyStats(duelRef.current, player, -500, 0);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    flashHoloCallout('ATK -500', '#FF5422', 950);
                    setCardSheetOpen(false);
                  },
                });
              } else if (game.id === 'mtg') {
                if (readyMtgAttackers.length >= 2) {
                  wheelItems.push({
                    id: 'mtg-all',
                    label: 'ATTACK ALL',
                    detail: `SWING WITH ${readyMtgAttackers.length} CREATURES`,
                    badge: `${readyMtgAttackers.length}`,
                    icon: 'swords',
                    tone: 'primary',
                    onSelect: () => {
                      setCardSheetOpen(false);
                      handleMultiAttackAll();
                    },
                  });
                }
                wheelItems.push({
                  id: 'mtg-tap',
                  label: seatDisplay.tapped ? 'UNTAP' : 'TAP',
                  detail: seatDisplay.tapped ? 'READY PERMANENT' : 'TAP FOR MANA / EFFECT',
                  icon: 'tap',
                  tone: 'sky',
                  onSelect: () => {
                    playKeyClick();
                    const r = resolveToggleTap(duelRef.current, player);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    setCardSheetOpen(false);
                  },
                });
                wheelItems.push({
                  id: 'mtg-cnt',
                  label: '+1/+1',
                  detail: 'ADD +1/+1 COUNTER',
                  badge: '+1',
                  icon: 'plus',
                  tone: 'active',
                  onSelect: () => {
                    playKeyClick();
                    const r = resolveAdjustCounter(duelRef.current, player, 1);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    setCardSheetOpen(false);
                  },
                });
                wheelItems.push({
                  id: 'mtg-mana',
                  label: 'MANA +1',
                  detail: `FLOATING: ${duel.manaPool?.[player] ?? 0}`,
                  badge: `${duel.manaPool?.[player] ?? 0}`,
                  icon: 'bolt',
                  tone: 'amber',
                  onSelect: () => {
                    playKeyClick();
                    const next = resolveAdjustMana(duelRef.current, player, 1);
                    setDuel(next);
                    sendMsg({ type: 'STATE_SYNC', state: next });
                    setCardSheetOpen(false);
                  },
                });
              } else if (game.id === 'pokemon') {
                wheelItems.push({
                  id: 'pk-energy',
                  label: '+ENERGY',
                  detail: `CURRENT: ${seatDisplay.fieldCard?.attachedEnergy ?? 0}⚡`,
                  badge: '+1⚡',
                  icon: 'bolt',
                  tone: 'amber',
                  onSelect: () => {
                    playKeyClick();
                    const r = resolveAttachEnergy(duelRef.current, player);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    setCardSheetOpen(false);
                  },
                });
                if (myField.some((f) => f.zone === 'bench')) {
                  const activeMon = myField.find((f) => f.zone === 'active') ?? myField[0];
                  const retCost = activeMon ? getPokemonRetreatCost(activeMon.card) : 1;
                  const benchMons = myField.filter((f) => f.zone === 'bench');
                  wheelItems.push({
                    id: 'pk-retreat',
                    label: retCost === 0 ? 'FREE SWITCH' : 'RETREAT',
                    detail: retCost === 0 ? '0 ENERGY COST' : `COST: ${retCost}⚡`,
                    badge: `${retCost}⚡`,
                    icon: 'retreat',
                    tone: 'sky',
                    onSelect: () => {
                      playKeyClick();
                      setCardSheetOpen(false);
                      if (benchMons.length >= 2) {
                        setRetreatPickerOpen(true);
                        return;
                      }
                      const bench = benchMons[0];
                      if (!bench) return;
                      const r = resolveRetreatSwitch(duelRef.current, player, bench.instanceId);
                      if (r.blocked) {
                        flashHoloCallout((r.blockReason ?? r.summary).slice(0, 42).toUpperCase(), '#E5A93B', 1750);
                        return;
                      }
                      pushUndo(duelRef.current);
                      applyRuleResolution(r, true, player);
                    },
                  });
                }
                wheelItems.push({
                  id: 'pk-status',
                  label: seatDisplay.fieldCard?.statusCondition
                    ? seatDisplay.fieldCard.statusCondition.slice(0, 6).toUpperCase()
                    : 'STATUS',
                  detail: 'CYCLE CONDITION',
                  icon: 'spark',
                  tone: 'purple',
                  onSelect: () => {
                    playKeyClick();
                    const order: Array<StatusCondition | null> = [null, 'poisoned', 'burned', 'paralyzed', 'asleep', 'confused'];
                    const cur = seatDisplay.fieldCard?.statusCondition ?? null;
                    const nextStatus = order[(order.indexOf(cur) + 1) % order.length];
                    const r = resolveSetStatus(duelRef.current, player, nextStatus);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    setCardSheetOpen(false);
                  },
                });
              } else {
                wheelItems.push(
                  {
                    id: 'hb-def',
                    label: 'SHIELD',
                    detail: 'TOGGLE STANCE',
                    icon: 'shield',
                    tone: 'amber',
                    onSelect: () => {
                      handleDefendAction(player);
                      setCardSheetOpen(false);
                    },
                  },
                  {
                    id: 'hb-act',
                    label: 'ACTIVATE',
                    detail: 'TRIGGER EFFECT',
                    icon: 'spark',
                    tone: 'purple',
                    onSelect: () => {
                      handleActivateAction(player);
                      setCardSheetOpen(false);
                    },
                  },
                );
              }

              // 4. Universal Flip 3D & Send to GY
              wheelItems.push(
                {
                  id: 'flip-3d',
                  label: 'FLIP / STATS',
                  detail: 'INSPECT CARD TEXT',
                  icon: 'flip',
                  tone: 'sky',
                  onSelect: () => {
                    playCardFlip();
                    setCardFlipped((f) => !f);
                    setInspectScroll(0);
                    setCardSheetOpen(false);
                  },
                },
                {
                  id: 'to-gy',
                  label: 'SEND TO GY',
                  detail: 'DISCARD FROM FIELD',
                  icon: 'trash',
                  tone: 'danger',
                  onSelect: handleSendActiveToGy,
                },
              );
            }

            return (
              <RadialWheel
                title={stageActiveCard.name}
                subtitle={
                  seatDisplay.viewingOpponent
                    ? 'OPPONENT CARD'
                    : seatDisplay.position === 'defense'
                      ? 'DEFENSE STANCE'
                      : 'ACTIVE FIELD CARD'
                }
                mirrorClass={mirrorClass}
                ariaLabel="Active card action wheel"
                onClose={() => setCardSheetOpen(false)}
                items={wheelItems}
              />
            );
          })()}

          {/* Arcade Life Scoreboard Overlay (centered over 70% dim scrim) */}
          {lifePadOpen && (
            <div
              className="game-scrim-overlay"
              role="dialog"
              aria-modal="true"
              aria-label="Life and score controls"
              onClick={() => setLifePadOpen(false)}
            >
            <section
              className={`game-scoreboard-panel ${mirrorClass}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="game-carousel-head">
                <h2 className="game-carousel-title">{game.lifeLabel} SCOREBOARD</h2>
                <button
                  type="button"
                  className="game-close-orb"
                  aria-label="Close life pad"
                  onClick={() => setLifePadOpen(false)}
                >
                  ×
                </button>
              </div>

              <div className="game-score-targets" role="group" aria-label="Select player life counter">
                <button
                  type="button"
                  className={`game-score-card ${lifePadTarget === player ? 'active' : ''}`}
                  aria-pressed={lifePadTarget === player}
                  onClick={() => {
                    playKeyClick();
                    setLifePadTarget(player);
                  }}
                >
                  <span>YOU ({player.toUpperCase()})</span>
                  <strong>{duel.life[player]}</strong>
                </button>
                <button
                  type="button"
                  className={`game-score-card enemy ${lifePadTarget === enemyId ? 'active' : ''}`}
                  aria-pressed={lifePadTarget === enemyId}
                  onClick={() => {
                    playKeyClick();
                    setLifePadTarget(enemyId);
                  }}
                >
                  <span>OPP ({enemyId.toUpperCase()})</span>
                  <strong>{duel.life[enemyId]}</strong>
                </button>
              </div>

              <div className="game-score-grid">
                {game.id === 'yugioh' ? (
                  <>
                    {[-2000, -1000, -500, -100, 500, 1000].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`game-big-btn ${d < 0 ? 'danger' : 'active'}`}
                        onClick={() => handleLifeDelta(lifePadTarget, d)}
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="game-big-btn amber"
                      onClick={() => handlePayHalfLife(lifePadTarget)}
                    >
                      ÷2 LP
                    </button>
                  </>
                ) : (
                  <>
                    {[-5, -1, 1, 5].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`game-big-btn ${d < 0 ? 'danger' : 'active'}`}
                        onClick={() => handleLifeDelta(lifePadTarget, d)}
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                    {game.id === 'mtg' && (
                      <button
                        type="button"
                        className="game-big-btn amber"
                        onClick={() => {
                          pushUndo(duelRef.current);
                          const r = resolveCommanderDamage(duelRef.current, enemyId, 1);
                          applyRuleResolution(r, true);
                          flashHoloCallout(
                            `CMDR ${r.next.commanderDamage?.[enemyId] ?? 0}/21`,
                            (r.next.commanderDamage?.[enemyId] ?? 0) >= 15 ? '#FF5422' : '#E5A93B',
                            1100,
                          );
                        }}
                      >
                        CMDR +1 ({duel.commanderDamage?.[enemyId] ?? 0}/21)
                      </button>
                    )}
                  </>
                )}
              </div>

              <form
                className="life-custom-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Math.abs(Math.round(Number(customLifeAmount)));
                  if (amt > 0) {
                    handleLifeDelta(lifePadTarget, -amt);
                    setCustomLifeAmount('');
                  }
                }}
              >
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  className="game-carousel-search"
                  placeholder="CUSTOM AMOUNT..."
                  aria-label="Custom life amount"
                  value={customLifeAmount}
                  onChange={(e) => setCustomLifeAmount(e.target.value)}
                />
                <button
                  type="button"
                  className="game-big-btn danger"
                  onClick={() => {
                    const amt = Math.abs(Math.round(Number(customLifeAmount)));
                    if (amt > 0) {
                      handleLifeDelta(lifePadTarget, -amt);
                      setCustomLifeAmount('');
                    }
                  }}
                >
                  −
                </button>
                <button
                  type="button"
                  className="game-big-btn active"
                  onClick={() => {
                    const amt = Math.abs(Math.round(Number(customLifeAmount)));
                    if (amt > 0) {
                      handleLifeDelta(lifePadTarget, amt);
                      setCustomLifeAmount('');
                    }
                  }}
                >
                  +
                </button>
              </form>
            </section>
            </div>
          )}

          {/* GTA / Fortnite Duel Command Wheel (2-layer Main & Tools Wheel over 70% dim!) */}
          {toolsPopoverOpen && (() => {
            const turnStatus =
              duel.turn === player
                ? `YOUR TURN · ${duel.step}`
                : botActive
                  ? `BOT (${BOT_DIFFICULTY_META[botDifficulty].label})`
                  : 'OPP TURN';

            if (toolsSubWheel === 'more') {
              const moreItems: RadialWheelItem[] = [
                {
                  id: 'coin',
                  label: 'COIN FLIP',
                  detail: 'HEADS OR TAILS',
                  icon: 'dice',
                  tone: 'amber',
                  onSelect: () => {
                    handleUtilityRoll('coin', true);
                    setToolsPopoverOpen(false);
                  },
                },
                {
                  id: 'd6',
                  label: 'ROLL D6',
                  detail: '1 TO 6 DIE ROLL',
                  icon: 'dice',
                  tone: 'sky',
                  onSelect: () => {
                    handleUtilityRoll('d6', true);
                    setToolsPopoverOpen(false);
                  },
                },
                {
                  id: 'decks',
                  label: game.cardSource.type === 'playing-cards' ? 'THEME' : 'DECKS',
                  detail: 'SWITCH OR BUILD DECKS',
                  icon: 'cards',
                  tone: 'purple',
                  onSelect: () => {
                    setToolsPopoverOpen(false);
                    openInGameLibrary(game.cardSource.type === 'playing-cards' ? 'catalog' : 'decks');
                  },
                },
                {
                  id: 'bot',
                  label: botActive ? `BOT: ${BOT_DIFFICULTY_META[botDifficulty].label}` : 'BOT: OFF',
                  detail: 'CYCLE AI DIFFICULTY',
                  icon: 'bot',
                  tone: botActive ? 'active' : 'default',
                  onSelect: () => {
                    playKeyClick();
                    if (!botActive) {
                      botSessionRef.current = createBotSession(
                        game.id,
                        activeDeck?.id ?? null,
                        duel.variant ?? selectedVariant,
                        'easy',
                      );
                      setBotDifficulty('easy');
                      setBotActive(true);
                      setPlayScope('bot');
                      flashHoloCallout('BOT ON · EASY', '#2FC27B', 1100);
                    } else if (botDifficulty === 'easy') {
                      setBotDifficulty('medium');
                      if (botSessionRef.current) botSessionRef.current.difficulty = 'medium';
                      flashHoloCallout('BOT · MEDIUM', '#E5A93B', 1100);
                    } else if (botDifficulty === 'medium') {
                      setBotDifficulty('hard');
                      if (botSessionRef.current) botSessionRef.current.difficulty = 'hard';
                      flashHoloCallout('BOT · HARD', '#FF5422', 1100);
                    } else {
                      setBotActive(false);
                      setPlayScope('local');
                      flashHoloCallout('BOT OFF', '#A8A296', 950);
                    }
                  },
                },
                {
                  id: 'token-or-phase',
                  label: game.id === 'yugioh' || game.id === 'mtg' ? 'TOKEN' : `PHASE: ${duel.step}`,
                  detail: game.id === 'yugioh' || game.id === 'mtg' ? 'SUMMON TOKEN' : 'ADVANCE PHASE',
                  icon: 'spark',
                  tone: 'default',
                  onSelect: () => {
                    if (game.id === 'yugioh' || game.id === 'mtg') {
                      handleSummonTokenQuick();
                      setToolsPopoverOpen(false);
                    } else {
                      handleStepOrTurn(false);
                    }
                  },
                },
                {
                  id: 'invite',
                  label: 'INVITE QR',
                  detail: '2P LINK & PARALLAX',
                  icon: 'qr',
                  tone: 'sky',
                  onSelect: openQuickInvite,
                },
                {
                  id: 'guide',
                  label: 'RULES',
                  detail: touchHintsOn ? 'GUIDE · HINTS ON' : 'GUIDE · HINTS OFF',
                  icon: 'help',
                  tone: 'active',
                  onSelect: () => {
                    playKeyClick();
                    setToolsPopoverOpen(false);
                    setTouchGuideOpen(true);
                  },
                },
                {
                  id: 'back',
                  label: 'BACK',
                  detail: 'MAIN COMMAND WHEEL',
                  icon: 'undo',
                  tone: 'default',
                  onSelect: () => {
                    playKeyClick();
                    setToolsSubWheel('main');
                  },
                },
              ];
              return (
                <RadialWheel
                  title="MATCH TOOLS"
                  subtitle={turnStatus}
                  mirrorClass={mirrorClass}
                  ariaLabel="Match utilities wheel"
                  onClose={() => setToolsPopoverOpen(false)}
                  items={moreItems}
                />
              );
            }

            const mainItems: RadialWheelItem[] = [];
            if (game.cardSource.type === 'playing-cards' && duel.variant === 'blackjack') {
              mainItems.push(
                {
                  id: 'bj-hit',
                  label: 'HIT',
                  detail: myBlackjackScore ? `HAND TOTAL: ${myBlackjackScore.total}` : 'DRAW CARD',
                  badge: myBlackjackScore ? `${myBlackjackScore.total}` : undefined,
                  icon: 'plus',
                  tone: 'primary',
                  disabled: Boolean(duel.blackjackStanding?.[player] || duel.winner),
                  onSelect: () => {
                    setToolsPopoverOpen(false);
                    void handleDrawRandomCard(player);
                  },
                },
                {
                  id: 'bj-stand',
                  label: 'STAND',
                  detail: 'HOLD CURRENT HAND',
                  icon: 'shield',
                  tone: 'sky',
                  disabled: Boolean(duel.blackjackStanding?.[player] || duel.winner),
                  onSelect: () => {
                    playKeyClick();
                    const r = resolveBlackjackStand(duelRef.current, player);
                    setDuel(r.next);
                    sendMsg({ type: 'STATE_SYNC', state: r.next });
                    setToolsPopoverOpen(false);
                  },
                },
              );
              if (
                myField.filter((f) => f.zone === 'hand').length === 2 &&
                !duel.blackjackStanding?.[player] &&
                !duel.winner
              ) {
                mainItems.push({
                  id: 'bj-double',
                  label: 'DOUBLE DOWN',
                  detail: '1 CARD + AUTO STAND',
                  badge: '2×',
                  icon: 'bolt',
                  tone: 'amber',
                  onSelect: () => {
                    setToolsPopoverOpen(false);
                    void handleBlackjackDoubleDown();
                  },
                });
              }
              mainItems.push({
                id: 'bj-new',
                label: 'NEW ROUND',
                detail: 'DEAL FRESH HANDS',
                icon: 'shuffle',
                tone: 'active',
                onSelect: () => {
                  playKeyClick();
                  const next = resolveBlackjackNewRound(duelRef.current);
                  setDuel(next);
                  sendMsg({ type: 'STATE_SYNC', state: next });
                  setToolsPopoverOpen(false);
                  void dealBlackjackOpeningHands(next, game);
                },
              });
            } else if (game.cardSource.type === 'playing-cards') {
              mainItems.push({
                id: 'war-flip',
                label: 'FLIP CARD',
                detail: `${duel.deckShoe?.length ?? 52} IN SHOE`,
                badge: `${duel.deckShoe?.length ?? 52}`,
                icon: 'cards',
                tone: 'primary',
                onSelect: () => {
                  setToolsPopoverOpen(false);
                  void handleDrawRandomCard(player);
                },
              });
            } else {
              mainItems.push({
                id: 'open-hand',
                label: 'HAND',
                detail: `${virtualHand.length} CARDS IN HAND`,
                badge: `${virtualHand.length}`,
                icon: 'hand',
                tone: 'active',
                onSelect: handleOpenVirtualHand,
              });
              mainItems.push({
                id: 'end-turn',
                label: 'END TURN',
                detail: 'PASS TO OPPONENT',
                icon: 'turn',
                tone: 'primary',
                onSelect: () => {
                  handleStepOrTurn(true);
                  setToolsPopoverOpen(false);
                },
              });
            }

            if (game.id === 'yugioh' && (duel.extraDeck?.[player]?.length ?? 0) > 0) {
              mainItems.push({
                id: 'extra-deck',
                label: 'EXTRA DECK',
                detail: `${duel.extraDeck?.[player]?.length ?? 0} FUSION MONSTERS`,
                badge: `${duel.extraDeck?.[player]?.length ?? 0}`,
                icon: 'layers',
                tone: 'purple',
                onSelect: () => {
                  playKeyClick();
                  setToolsPopoverOpen(false);
                  setExtraDeckOpen(true);
                },
              });
            } else if (readyMtgAttackers.length >= 2) {
              mainItems.push({
                id: 'attack-all',
                label: 'ATTACK ALL',
                detail: `SWING WITH ${readyMtgAttackers.length} CREATURES`,
                badge: `${readyMtgAttackers.length}`,
                icon: 'swords',
                tone: 'primary',
                onSelect: () => {
                  setToolsPopoverOpen(false);
                  handleMultiAttackAll();
                },
              });
            } else if (game.cardSource.type !== 'playing-cards') {
              mainItems.push({
                id: 'graveyard',
                label: 'GRAVEYARD',
                detail: `${duel.graveyard?.[player]?.length ?? 0} IN GY`,
                badge: `${duel.graveyard?.[player]?.length ?? 0}`,
                icon: 'trash',
                tone: 'default',
                onSelect: () => {
                  handleCycleScope();
                  setToolsPopoverOpen(false);
                },
              });
            }

            mainItems.push({
              id: 'life-pad',
              label: `${game.lifeLabel} PAD`,
              detail: `${duel.life[player]} VS ${duel.life[enemyId]}`,
              icon: 'heart',
              tone: 'amber',
              onSelect: () => {
                playKeyClick();
                setToolsPopoverOpen(false);
                setLifePadOpen(true);
              },
            });

            if (oppCard) {
              mainItems.push({
                id: 'opp-field',
                label: inspectSide === 'enemy' ? 'MY FIELD' : 'OPP FIELD',
                detail: 'INSPECT OTHER SIDE',
                icon: 'eye',
                tone: 'sky',
                onSelect: () => {
                  playKeyClick();
                  setLocalInspectId(null);
                  setInspectSide((s) => (s === 'self' ? 'enemy' : 'self'));
                  setToolsPopoverOpen(false);
                },
              });
            } else {
              mainItems.push({
                id: 'undo',
                label: 'UNDO',
                detail: undoStack.length > 0 ? `${undoStack.length} SAVED` : 'NO HISTORY',
                icon: 'undo',
                tone: 'default',
                disabled: undoStack.length === 0,
                onSelect: () => {
                  if (undoStack.length === 0) return;
                  handleUndo();
                  setToolsPopoverOpen(false);
                },
              });
            }

            mainItems.push(
              {
                id: 'more-tools',
                label: 'MORE ▸',
                detail: 'DICE · DECKS · BOT',
                icon: 'menu',
                tone: 'default',
                onSelect: () => {
                  playKeyClick();
                  setToolsSubWheel('more');
                },
              },
              {
                id: 'exit-match',
                label: 'EXIT',
                detail: 'RETURN TO MENU',
                icon: 'exit',
                tone: 'danger',
                onSelect: () => {
                  playKeyClick();
                  setToolsPopoverOpen(false);
                  setExitOpen(true);
                },
              },
            );

            return (
              <RadialWheel
                title="COMMAND"
                subtitle={turnStatus}
                mirrorClass={mirrorClass}
                ariaLabel="Match command wheel"
                onClose={() => setToolsPopoverOpen(false)}
                items={mainItems}
              />
            );
          })()}
        </>
      )}

      {/* Pure Void Floating Fanned Virtual Hand (dims cleanly when any Radial Wheel or Card Carousel opens!) */}
      {holoScreen === 'duel' && virtualHandOpen && (
        <aside
          className={[
            'virtual-hand-overlay',
            mirrorClass,
            handCardMenuOpen ||
            handDeckMenuOpen ||
            deckSearchOpen ||
            extraDeckOpen ||
            pendingTarget ||
            pendingTribute ||
            pendingGyTarget
              ? 'modal-behind'
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-label="Private floating fanned virtual hand"
          onClick={() => {
            if (handCardMenuOpen || handDeckMenuOpen || deckSearchOpen) {
              setHandCardMenuOpen(false);
              setHandDeckMenuOpen(false);
              setDeckSearchOpen(false);
              return;
            }
            playKeyClick();
            setVirtualHandOpen(false);
          }}
          onContextMenu={(e) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest('.handheld-popover') || target?.closest('.fan-card-slot')) return;
            e.preventDefault();
            playKeyClick();
            setHandCardMenuOpen(false);
            setHandDeckMenuOpen(true);
          }}
        >
          {/* Minimal projection-grade game badges (no cramped tiny bar; tapping ✦ DECK opens Deck Wheel) */}
          <div className="virtual-hand-float-pills" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="hand-void-pill"
              onClick={() => {
                playKeyClick();
                setHandCardMenuOpen(false);
                setHandDeckMenuOpen((v) => !v);
              }}
              title="Open Deck Command Wheel (draw, search, shuffle, mulligan, switch deck)"
            >
              ✦ HAND {virtualHand.length}
              {getStandardHandLimit(game.id) && !duel.handLimitDisabled?.[player]
                ? `/${getStandardHandLimit(game.id)}`
                : ''}{' '}
              · DECK {virtualPile.length}
              {game.id === 'mtg'
                ? ` · MANA ${getTotalAvailableMtgMana(duel, player)}`
                : game.id === 'custom-template'
                  ? ` · ENERGY ${duel.manaPool?.[player] ?? getHomebrewTurnEnergy(duel.turnNumber ?? 1)}⚡`
                  : ''}
            </button>
            {game.id === 'yugioh' && (duel.extraDeck?.[player]?.length ?? 0) > 0 && (
              <button
                type="button"
                className="hand-void-pill active"
                title="View your Extra Deck Fusion monsters & Contact Fusions"
                onClick={() => {
                  playKeyClick();
                  setHandCardMenuOpen(false);
                  setHandDeckMenuOpen(false);
                  setExtraDeckOpen(true);
                }}
              >
                EXTRA ({duel.extraDeck?.[player]?.length ?? 0})
              </button>
            )}
            <button
              type="button"
              className={
                (duel.drawsThisTurn?.[player] ?? 0) >= 1 && !duel.casualMode
                  ? 'hand-void-pill'
                  : 'hand-void-pill primary'
              }
              disabled={virtualPile.length === 0}
              onClick={() => drawFromVirtualDeck(1)}
              title="1 normal draw per turn (use Deck Options for card-effect draws)"
            >
              {(duel.drawsThisTurn?.[player] ?? 0) >= 1 && !duel.casualMode ? 'DRAWN (1/TURN)' : '+ DRAW'}
            </button>
            {virtualCommander && !commanderOnBoard && (
              <button
                type="button"
                className="hand-void-pill active"
                title={`Cast Commander ${virtualCommander.name} from Command Zone`}
                onClick={() => {
                  const res = handleSummon(player, virtualCommander, true, { isCommanderCast: true });
                  if (!res.blocked) {
                    setHandCardMenuOpen(false);
                    setHandDeckMenuOpen(false);
                    setVirtualHandOpen(false);
                  }
                }}
              >
                CMD: {virtualCommander.name.split(',')[0].slice(0, 14)}
              </button>
            )}
          </div>

          {/* Hand Limit End-Phase Discard Banner (5 in Yu-Gi-Oh!, 7 in MTG; bypassable for irregular card effects) */}
          {endTurnDiscardPending && (() => {
            const lim = getStandardHandLimit(game.id) ?? 5;
            const excess = Math.max(0, virtualHand.length - lim);
            return (
              <div className="hand-limit-banner" role="alert" onClick={(e) => e.stopPropagation()}>
                <span>
                  {excess > 0
                    ? `HAND LIMIT (${lim}): HOLD ANY CARD → SEND TO GY (DISCARD ${excess} MORE)`
                    : `HAND AT ${virtualHand.length}/${lim} — READY TO END TURN`}
                </span>
                <div className="row-gap" style={{ gap: 6 }}>
                  {excess > 0 && selectedHandIdx !== null && (
                    <button
                      type="button"
                      className="dock-btn primary"
                      onClick={() => playFromVirtualHand(selectedHandIdx, 'discard')}
                    >
                      DISCARD SELECTED
                    </button>
                  )}
                  {excess === 0 ? (
                    <button
                      type="button"
                      className="dock-btn primary"
                      onClick={() => {
                        setEndTurnDiscardPending(false);
                        setVirtualHandOpen(false);
                        handleStepOrTurn(true);
                      }}
                    >
                      END TURN ▸
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="dock-btn ghost"
                      title="Use if a card effect removes your hand size limit"
                      onClick={() => {
                        setDuel((prev) => ({
                          ...prev,
                          handLimitDisabled: {
                            p1: prev.handLimitDisabled?.p1 ?? false,
                            p2: prev.handLimitDisabled?.p2 ?? false,
                            [player]: true,
                          },
                        }));
                        setEndTurnDiscardPending(false);
                        setVirtualHandOpen(false);
                        flashHoloCallout('HAND LIMIT REMOVED (CARD EFFECT)', '#38BDF8', 1500);
                      }}
                    >
                      NO LIMIT (EFFECT)
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Glowing Void Drop Zones when dragging a card UP from Virtual Hand */}
          {handDragUi && handDragUi.dy < -20 && (() => {
            const dragCard = virtualHand[handDragUi.idx];
            const ygoKind = game.id === 'yugioh' && dragCard ? getYgoSpellTrapKind(dragCard) : null;
            const ygoTribs =
              game.id === 'yugioh' && dragCard && ygoKind === 'monster'
                ? requiredYgoTributes(dragCard)
                : 0;
            const primaryDropLabel =
              game.id === 'yugioh'
                ? ygoKind === 'normal-spell' || ygoKind === 'continuous-spell'
                  ? 'DROP TO ACTIVATE SPELL'
                  : ygoKind === 'normal-trap' || ygoKind === 'continuous-trap'
                    ? dragCard && isYgoHandActivatableTrap(dragCard, myField)
                      ? 'DROP TO ACTIVATE FROM HAND'
                      : 'DROP TO SET TRAP'
                    : ygoTribs > 0
                      ? `TRIBUTE (${ygoTribs}) & SUMMON`
                      : 'DROP TO SUMMON'
                : game.id === 'pokemon' && dragCard
                  ? isPkmnEnergyCard(dragCard)
                    ? 'DROP TO ATTACH ENERGY ⚡'
                    : isPkmnTrainerCard(dragCard)
                      ? 'DROP TO PLAY TRAINER'
                      : 'DROP TO PLAY POKÉMON'
                  : game.id === 'mtg'
                    ? 'DROP TO PLAY / CAST'
                    : 'DROP TO PLAY';

            return (
              <div className="hand-drop-zones" aria-live="polite">
                <div className={`hand-drop-zone primary ${handDragUi.zone === 'play' ? 'armed' : ''}`}>
                  ▲ {primaryDropLabel}
                </div>
                {game.id === 'yugioh' && (
                  <div className={`hand-drop-zone set ${handDragUi.zone === 'set' ? 'armed' : ''}`}>
                    ◆ {ygoKind === 'monster' ? 'DROP TO SET DEF' : 'DROP TO SET FACE-DOWN'}
                  </div>
                )}
                {game.id === 'pokemon' && myField.length > 0 && dragCard && !isPkmnEnergyCard(dragCard) && !isPkmnTrainerCard(dragCard) && (
                  <div className={`hand-drop-zone evolve ${handDragUi.zone === 'evolve' ? 'armed' : ''}`}>
                    ✦ DROP TO EVOLVE ACTIVE
                  </div>
                )}
              </div>
            );
          })()}

          <div
            className="virtual-hand-fan"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                if (handCardMenuOpen || handDeckMenuOpen || deckSearchOpen) {
                  setHandCardMenuOpen(false);
                  setHandDeckMenuOpen(false);
                  setDeckSearchOpen(false);
                } else {
                  playKeyClick();
                  setVirtualHandOpen(false);
                }
              }
            }}
          >
            {virtualHand.length === 0 ? (
              <div className="gallery-empty-pill" onClick={(e) => e.stopPropagation()}>
                <span>Hand is empty — tap + DRAW or pick a deck.</span>
                <div className="gallery-empty-pill-actions">
                  <button
                    type="button"
                    className="rail-btn primary"
                    disabled={virtualPile.length === 0}
                    onClick={() => drawFromVirtualDeck(1)}
                  >
                    + DRAW
                  </button>
                  <button
                    type="button"
                    className="rail-btn"
                    onClick={() => setHandDeckMenuOpen(true)}
                  >
                    DECKS
                  </button>
                </div>
              </div>
            ) : (
              virtualHand.map((card, idx) => {
                const n = virtualHand.length;
                const center = (n - 1) / 2;
                const rel = idx - center;
                const norm = n <= 1 ? 0 : rel / Math.max(1, center);
                const angleDeg = rel * Math.min(7.5, 32 / Math.max(1, n - 1));
                const arcY = norm * norm * Math.min(34, n * 5);
                const isSelected = selectedHandIdx === idx;
                const isFlipped = isSelected && handCardFlipped;
                const isDraggingThis = handDragUi?.idx === idx;
                const statEntries = Object.entries(card.stats).filter(
                  ([, v]) => v !== undefined && v !== null && String(v).trim() !== '' && v !== '-',
                );
                const roleBadge = touchHintsOn
                  ? getHandCardHintBadge(game.id, card, turnGuidance.highlightLandsInHand)
                  : null;
                const isPkmnEvoCard =
                  game.id === 'pokemon' &&
                  /\bstage\s*[12]\b/i.test(`${card.type ?? ''} ${card.stats?.stage ?? ''}`);

                return (
                  <button
                    key={`${card.id}-h${idx}`}
                    type="button"
                    data-dense={n >= 6 ? 'true' : undefined}
                    className={[
                      'fan-card-slot',
                      isSelected ? 'selected' : '',
                      isDraggingThis ? 'dragging-hand-card' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={
                      {
                        '--fan-angle': `${angleDeg.toFixed(2)}deg`,
                        '--fan-arc-y': `${arcY.toFixed(1)}px`,
                        '--fan-z': String(isDraggingThis ? 80 : isSelected ? 45 : 10 + idx),
                        ...(isDraggingThis
                          ? {
                              transform: `translate(${Math.max(-140, Math.min(140, handDragUi!.dx))}px, ${Math.max(-190, Math.min(60, handDragUi!.dy))}px) scale(1.12)`,
                            }
                          : {}),
                      } as React.CSSProperties
                    }
                    aria-pressed={isSelected}
                    aria-label={`${card.name}${isFlipped ? ' (stats back showing)' : ''}`}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      playKeyClick();
                      setSelectedHandIdx(idx);
                      setHandDeckMenuOpen(false);
                      setHandCardMenuOpen(true);
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (e.button !== 0) return;
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore synthetic pointer capture errors
                      }
                      const prev = handCardGestureRef.current;
                      if (prev?.timer) window.clearTimeout(prev.timer);
                      const g: {
                        idx: number;
                        x: number;
                        y: number;
                        holdFired: boolean;
                        moved: boolean;
                        timer: number | null;
                      } = {
                        idx,
                        x: e.clientX,
                        y: e.clientY,
                        holdFired: false,
                        moved: false,
                        timer: null,
                      };
                      g.timer = window.setTimeout(() => {
                        g.holdFired = true;
                        g.timer = null;
                        setHandDragUi(null);
                        playKeyClick();
                        setSelectedHandIdx(idx);
                        setHandDeckMenuOpen(false);
                        setHandCardMenuOpen(true);
                      }, 400);
                      handCardGestureRef.current = g;
                    }}
                    onPointerMove={(e) => {
                      const g = handCardGestureRef.current;
                      if (!g || g.idx !== idx) return;
                      const dx = e.clientX - g.x;
                      const dy = e.clientY - g.y;
                      if (Math.hypot(dx, dy) > 8) {
                        g.moved = true;
                        if (g.timer) {
                          window.clearTimeout(g.timer);
                          g.timer = null;
                        }
                      }
                      if (dy < -14) {
                        const zone: 'none' | 'play' | 'set' | 'evolve' =
                          dy < -46
                            ? game.id === 'yugioh' && dx > 52
                              ? 'set'
                              : game.id === 'pokemon' && myField.length > 0 && (dx > 52 || isPkmnEvoCard)
                                ? 'evolve'
                                : 'play'
                            : 'none';
                        setHandDragUi({ idx, dx, dy, zone });
                      } else if (handDragUi?.idx === idx) {
                        setHandDragUi(null);
                      }
                    }}
                    onPointerCancel={() => {
                      const g = handCardGestureRef.current;
                      if (g?.timer) window.clearTimeout(g.timer);
                      handCardGestureRef.current = null;
                      setHandDragUi(null);
                    }}
                    onLostPointerCapture={() => {
                      setHandDragUi((cur) => (cur?.idx === idx ? null : cur));
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      try {
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                      } catch {
                        // ignore
                      }
                      const g = handCardGestureRef.current;
                      if (g?.timer) window.clearTimeout(g.timer);
                      handCardGestureRef.current = null;
                      const lastZone = handDragUi?.idx === idx ? handDragUi.zone : 'none';
                      setHandDragUi(null);
                      if (!g || g.holdFired) return;
                      const dx = e.clientX - g.x;
                      const dy = e.clientY - g.y;
                      // Drag UP into Drop Zone -> Summon / Set Face-Down / Evolve directly!
                      if (dy < -46 && (Math.abs(dy) > Math.abs(dx) * 0.65 || lastZone !== 'none')) {
                        setHandCardMenuOpen(false);
                        setHandDeckMenuOpen(false);
                        if (lastZone === 'set' && game.id === 'yugioh') {
                          playFromVirtualHand(idx, 'set');
                        } else if (lastZone === 'evolve' && game.id === 'pokemon' && myField.length > 0) {
                          const targetSlot =
                            myField.find((fc) => fc.zone === 'active') ?? myField[0];
                          const evoRes = resolveEvolveCard(duelRef.current, game, player, targetSlot.instanceId, card);
                          if (evoRes.blocked) {
                            playKeyClick();
                            flashHoloCallout((evoRes.blockReason ?? evoRes.summary).slice(0, 44).toUpperCase(), '#E5A93B', 1850);
                            return;
                          }
                          pushUndo(duelRef.current);
                          const nextHandAfterEvo = virtualHandRef.current.filter((_, i) => i !== idx);
                          virtualHandRef.current = nextHandAfterEvo;
                          setVirtualHand(nextHandAfterEvo);
                          applyRuleResolution(evoRes, true, player);
                          fireVfx('summon', player, card.accentColor ?? '#A855F7', true, card);
                          flashHoloCallout(`EVOLVED → ${card.name.slice(0, 14).toUpperCase()}`, '#A855F7', 1350);
                          setVirtualHandOpen(false);
                        } else {
                          playFromVirtualHand(idx, 'summon');
                        }
                        return;
                      }
                      // Swipe DOWN -> Close hand back to duel
                      if (dy > 64 && Math.abs(dy) > Math.abs(dx) * 1.3) {
                        playKeyClick();
                        setHandCardMenuOpen(false);
                        setHandDeckMenuOpen(false);
                        setVirtualHandOpen(false);
                        return;
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (handCardMenuOpen || handDeckMenuOpen) {
                        setHandCardMenuOpen(false);
                        setHandDeckMenuOpen(false);
                        return;
                      }
                      if (isSelected) {
                        playCardFlip();
                        setHandCardFlipped((f) => !f);
                      } else {
                        playDialTick();
                        setSelectedHandIdx(idx);
                        setHandCardFlipped(false);
                      }
                    }}
                  >
                    <div className={isFlipped ? 'fan-card-inner flipped' : 'fan-card-inner'}>
                      <div className="fan-card-front">
                        {card.imageUrl ? (
                          <img src={card.imageUrl} alt={card.name} draggable={false} referrerPolicy="no-referrer" />
                        ) : (
                          <div
                            className="fan-card-front-empty"
                            style={
                              card.accentColor
                                ? { borderColor: card.accentColor }
                                : undefined
                            }
                          >
                            <span className="fan-front-type">
                              {(card.type ?? game.name).slice(0, 14).toUpperCase()}
                            </span>
                            <strong className="fan-front-title">{card.name}</strong>
                            {statEntries.length > 0 && (
                              <div className="fan-front-stat-pills">
                                {statEntries.slice(0, 3).map(([k, v]) => (
                                  <span key={k}>
                                    {k.slice(0, 3).toUpperCase()} {String(v)}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {roleBadge && (
                          <span className={`fan-role-pill tone-${roleBadge.tone}`}>
                            {roleBadge.label}
                          </span>
                        )}
                        {card.nfcUid && <NfcOwnedBadge count={1} size="sm" />}
                        <span className="fan-card-front-label">{card.name}</span>
                      </div>

                      <div className="fan-card-back">
                        <div className="fan-back-head">
                          <strong>{card.name}</strong>
                          <small>
                            {card.type ?? game.name}
                            {card.nfcUid ? ' · NFC OWNED' : ' · VIRTUAL'}
                          </small>
                        </div>
                        {statEntries.length > 0 && (
                          <div className="fan-back-stats">
                            {statEntries.slice(0, 4).map(([k, v]) => {
                              const labelMap: Record<string, string> = {
                                attribute: 'ATTR',
                                toughness: 'TGH',
                                manacost: 'COST',
                                typeline: 'TYPE',
                              };
                              const chipLabel = labelMap[k.toLowerCase()] ?? k.toUpperCase();
                              const rawVal = String(v);
                              const chipVal =
                                k.toLowerCase() === 'attack'
                                  ? rawVal.replace(/\s*\([^)]*\)\s*$/, '').trim() || rawVal
                                  : rawVal;
                              return (
                                <span key={k} className="fan-stat-chip">
                                  <em>{chipLabel}</em>
                                  {chipVal}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        <div className="fan-back-effect">
                          {card.effect?.trim() || 'No effect text recorded.'}
                        </div>
                        <span className="fan-back-hint">TAP TO FLIP · SWIPE ↑ PLAY</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Contextual pure-text gesture caption inside Virtual Hand (works for both Touch & 45° Console) */}
          {touchHintsOn &&
            !handDragUi &&
            !handCardMenuOpen &&
            !handDeckMenuOpen &&
            !deckSearchOpen &&
            virtualHand.length > 0 && (
              <p className="virtual-hand-whisper" aria-hidden="true">
                {isGlassConsole
                  ? 'DIAL ↻ SCROLL · PRESS DIAL FLIP · ACTION PLAY · PHASE CLOSE'
                  : game.id === 'yugioh'
                    ? 'DRAG ↑ SUMMON · DRAG ↗ SET FACE-DOWN · TAP CARD TO FLIP · TAP OUTSIDE TO CLOSE'
                    : game.id === 'mtg' && turnGuidance.highlightLandsInHand
                      ? 'YOU CAN PLAY A LAND · DRAG ANY CARD ↑ TO PLAY · TAP CARD TO READ'
                      : 'DRAG ANY CARD ↑ TO PLAY · TAP CARD TO FLIP & READ · TAP OUTSIDE TO CLOSE'}
              </p>
            )}

          {/* Hold-on-Card Radial Wheel inside Virtual Hand */}
          {handCardMenuOpen && selectedHandCard && selectedHandIdx !== null && (() => {
            const playLabel =
              game.id === 'yugioh'
                ? (() => {
                    const k = getYgoSpellTrapKind(selectedHandCard);
                    if (k === 'normal-spell' || k === 'continuous-spell') return 'ACTIVATE';
                    if (k === 'normal-trap' || k === 'continuous-trap') return 'SET TRAP';
                    const req = requiredYgoTributes(selectedHandCard);
                    return req > 0 ? `TRIBUTE ${req}` : 'SUMMON';
                  })()
                : game.id === 'pokemon' && isPkmnEnergyCard(selectedHandCard)
                  ? 'ATTACH ⚡'
                  : game.id === 'pokemon' && isPkmnTrainerCard(selectedHandCard)
                    ? 'TRAINER'
                    : game.id === 'custom-template' && isHomebrewCounterCard(selectedHandCard)
                      ? 'SET COUNTER'
                      : game.id === 'custom-template' && isHomebrewPureSpellCard(selectedHandCard)
                        ? 'CAST SPELL'
                        : 'PLAY';

            const handCardItems: RadialWheelItem[] = [
              {
                id: 'hc-play',
                label: playLabel,
                detail: 'PLAY TO ARENA',
                icon: 'sword',
                tone: 'primary',
                onSelect: () => {
                  setHandCardMenuOpen(false);
                  playFromVirtualHand(selectedHandIdx, 'summon');
                },
              },
            ];
            if (game.id === 'yugioh') {
              handCardItems.push({
                id: 'hc-set',
                label: 'SET DOWN',
                detail: 'PLACE FACE-DOWN',
                icon: 'shield',
                tone: 'amber',
                onSelect: () => {
                  setHandCardMenuOpen(false);
                  playFromVirtualHand(selectedHandIdx, 'set');
                },
              });
            }
            handCardItems.push(
              {
                id: 'hc-flip',
                label: handCardFlipped ? 'SHOW ART' : 'READ TEXT',
                detail: 'FLIP CARD OVER',
                icon: 'flip',
                tone: 'sky',
                onSelect: () => {
                  playCardFlip();
                  setHandCardFlipped((f) => !f);
                  setHandCardMenuOpen(false);
                },
              },
              {
                id: 'hc-peek',
                label: 'PEEK 3D',
                detail: 'PRIVATE HOLOGRAM',
                icon: 'eye',
                tone: 'purple',
                onSelect: () => {
                  setHandCardMenuOpen(false);
                  playFromVirtualHand(selectedHandIdx, 'peek');
                  setVirtualHandOpen(false);
                },
              },
              {
                id: 'hc-deck',
                label: 'TO DECK',
                detail: 'SHUFFLE BACK IN',
                icon: 'shuffle',
                tone: 'default',
                onSelect: () => {
                  setHandCardMenuOpen(false);
                  returnHandCardToDeck(selectedHandIdx);
                },
              },
              {
                id: 'hc-gy',
                label: 'DISCARD',
                detail: 'SEND TO GRAVEYARD',
                icon: 'trash',
                tone: 'danger',
                onSelect: () => {
                  setHandCardMenuOpen(false);
                  playFromVirtualHand(selectedHandIdx, 'discard');
                },
              },
            );

            return (
              <RadialWheel
                title={selectedHandCard.name}
                subtitle={selectedHandCard.type ?? game.name}
                mirrorClass={mirrorClass}
                ariaLabel="Hand card action wheel"
                onClose={() => setHandCardMenuOpen(false)}
                items={handCardItems}
              />
            );
          })()}

          {/* Deck Options Radial Wheel inside Virtual Hand */}
          {handDeckMenuOpen && (() => {
            const deckWheelItems: RadialWheelItem[] = [
              {
                id: 'dk-draw',
                label: 'DRAW +1',
                detail: `${virtualPile.length} LEFT IN DECK`,
                badge: '+1',
                icon: 'plus',
                tone: 'primary',
                disabled: virtualPile.length === 0,
                onSelect: () => {
                  drawFromVirtualDeck(1);
                  setHandDeckMenuOpen(false);
                },
              },
              {
                id: 'dk-eff-draw',
                label: 'EFFECT DRAW',
                detail: 'BYPASS 1/TURN LIMIT',
                badge: '✦',
                icon: 'spark',
                tone: 'active',
                disabled: virtualPile.length === 0,
                onSelect: () => {
                  drawFromVirtualDeck(1, { byEffect: true });
                  setHandDeckMenuOpen(false);
                },
              },
              {
                id: 'dk-search',
                label: 'SEARCH',
                detail: 'VISUAL DECK TUTOR',
                icon: 'search',
                tone: 'sky',
                disabled: virtualPile.length === 0,
                onSelect: () => {
                  playKeyClick();
                  setHandDeckMenuOpen(false);
                  setDeckSearchOpen(true);
                },
              },
              {
                id: 'dk-shuffle',
                label: 'SHUFFLE',
                detail: 'RANDOMIZE DECK',
                icon: 'shuffle',
                tone: 'default',
                disabled: virtualPile.length < 2,
                onSelect: () => {
                  shuffleVirtualPile();
                  setHandDeckMenuOpen(false);
                },
              },
            ];

            if (game.id === 'yugioh' && (duel.extraDeck?.[player]?.length ?? 0) > 0) {
              deckWheelItems.push({
                id: 'dk-extra',
                label: 'EXTRA DECK',
                detail: `${duel.extraDeck?.[player]?.length ?? 0} FUSIONS`,
                badge: `${duel.extraDeck?.[player]?.length ?? 0}`,
                icon: 'layers',
                tone: 'purple',
                onSelect: () => {
                  playKeyClick();
                  setHandDeckMenuOpen(false);
                  setExtraDeckOpen(true);
                },
              });
            } else if (getStandardHandLimit(game.id) !== null) {
              deckWheelItems.push({
                id: 'dk-limit',
                label: duel.handLimitDisabled?.[player] ? 'LIMIT: OFF' : `LIMIT: ${getStandardHandLimit(game.id)}`,
                detail: 'TOGGLE HAND CAP',
                icon: 'shield',
                tone: duel.handLimitDisabled?.[player] ? 'active' : 'default',
                onSelect: () => {
                  playKeyClick();
                  setDuel((prev) => {
                    const nextOff = !prev.handLimitDisabled?.[player];
                    flashHoloCallout(
                      nextOff
                        ? 'HAND LIMIT: OFF (CARD EFFECT)'
                        : `HAND LIMIT: ${getStandardHandLimit(game.id)} CARDS`,
                      '#38BDF8',
                      1250,
                    );
                    return {
                      ...prev,
                      handLimitDisabled: {
                        p1: prev.handLimitDisabled?.p1 ?? false,
                        p2: prev.handLimitDisabled?.p2 ?? false,
                        [player]: nextOff,
                      },
                    };
                  });
                },
              });
            }

            if (activeDeck && activeDeck.gameId === game.id) {
              deckWheelItems.push({
                id: 'dk-mulligan',
                label: 'MULLIGAN',
                detail: 'REDRAW OPENING HAND',
                icon: 'undo',
                tone: 'amber',
                onSelect: () => {
                  dealVirtualDeck(activeDeck);
                  setHandDeckMenuOpen(false);
                },
              });
            }

            deckWheelItems.push(
              {
                id: 'dk-build',
                label: 'DECKS',
                detail: 'EDIT OR SWITCH DECK',
                icon: 'cards',
                tone: 'purple',
                onSelect: () => {
                  setHandDeckMenuOpen(false);
                  openInGameLibrary('decks');
                },
              },
              {
                id: 'dk-close',
                label: 'TO ARENA',
                detail: 'CLOSE VIRTUAL HAND',
                icon: 'close',
                tone: 'danger',
                onSelect: () => {
                  playKeyClick();
                  setHandDeckMenuOpen(false);
                  setVirtualHandOpen(false);
                },
              },
            );

            return (
              <RadialWheel
                title="DECK WHEEL"
                subtitle={`HAND ${virtualHand.length} · DECK ${virtualPile.length}`}
                mirrorClass={mirrorClass}
                ariaLabel="Deck options wheel"
                onClose={() => setHandDeckMenuOpen(false)}
                items={deckWheelItems}
                footer={
                  decksForSelectedGame.length > 0 || starterDecksForSelectedGame.length > 0 ? (
                    <select
                      className="game-wheel-deck-select"
                      aria-label="Switch active virtual deck"
                      value={activeDeck?.gameId === game.id ? activeDeck.id : ''}
                      onChange={(e) => {
                        const chosen =
                          virtualDecks.find((d) => d.id === e.target.value) ??
                          getStarterDeckById(e.target.value);
                        if (chosen) {
                          dealVirtualDeck(chosen, { applyVariant: true });
                          setHandDeckMenuOpen(false);
                        }
                      }}
                    >
                      {decksForSelectedGame.length > 0 && (
                        <optgroup label="Your Decks">
                          {decksForSelectedGame.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {starterDecksForSelectedGame.length > 0 && (
                        <optgroup label="Starter Pre-Cons">
                          {starterDecksForSelectedGame.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  ) : undefined
                }
              />
            );
          })()}

          {/* Visual Deck Tutor Card Carousel */}
          {deckSearchOpen && (
            <GameCardCarousel
              title="SEARCH DECK"
              countBadge={`${virtualPile.length} CARDS`}
              mirrorClass={mirrorClass}
              ariaLabel="Search remaining deck"
              onClose={() => setDeckSearchOpen(false)}
              searchValue={deckSearchQuery}
              onSearchChange={setDeckSearchQuery}
              searchPlaceholder="FILTER BY CARD NAME..."
              items={virtualPile
                .map((card, idx) => ({ card, idx }))
                .filter(
                  ({ card }) =>
                    !deckSearchQuery.trim() ||
                    card.name.toLowerCase().includes(deckSearchQuery.trim().toLowerCase()),
                )
                .slice(0, 30)
                .map(({ card, idx }): GameCarouselItem => ({
                  id: `${card.id}-${idx}`,
                  card,
                  title: card.name,
                  statBadge: card.nfcUid ? '✓ NFC OWNED' : (card.type ?? game.name).slice(0, 18),
                  actionBadge: 'ADD TO HAND',
                  tone: 'sky',
                  onSelect: () => tutorFromVirtualPile(idx),
                }))}
            />
          )}
        </aside>
      )}

      {/* Visual Yu-Gi-Oh! Tribute Card Carousel (tap big card art to sacrifice!) */}
      {holoScreen === 'duel' && pendingTribute && (() => {
        const myMonsters = myField.filter((fc) => fc.zone === 'monster');
        const ready = pendingTribute.selectedIds.length === pendingTribute.required;
        return (
          <GameCardCarousel
            title={`TRIBUTE FOR ${pendingTribute.card.name.toUpperCase()}`}
            countBadge={`${pendingTribute.selectedIds.length}/${pendingTribute.required}`}
            mirrorClass={mirrorClass}
            ariaLabel="Select monsters to tribute"
            onClose={() => setPendingTribute(null)}
            secondaryAction={{
              label: 'CANCEL',
              onClick: () => setPendingTribute(null),
            }}
            primaryAction={{
              label: `TRIBUTE & SUMMON (${pendingTribute.selectedIds.length}/${pendingTribute.required})`,
              disabled: !ready,
              onClick: () => {
                const pt = pendingTribute;
                setPendingTribute(null);
                const res = handleSummon(player, pt.card, true, {
                  faceDown: pt.faceDown,
                  tributeIds: pt.selectedIds,
                  removeHandIdx: pt.handIdx,
                });
                if (!res.blocked) {
                  setVirtualHandOpen(false);
                }
              },
            }}
            items={myMonsters.map((fc): GameCarouselItem => {
              const picked = pendingTribute.selectedIds.includes(fc.instanceId);
              return {
                id: fc.instanceId,
                card: fc.card,
                title: fc.card.name,
                statBadge: `ATK ${fc.card.stats.atk ?? 0} · LV ${fc.card.stats.level ?? '?'}`,
                actionBadge: picked ? '✓ SACRIFICE' : 'TAP TO PICK',
                tone: picked ? 'amber' : 'default',
                selected: picked,
                onSelect: () => {
                  playKeyClick();
                  setPendingTribute((cur) => {
                    if (!cur) return null;
                    const exists = cur.selectedIds.includes(fc.instanceId);
                    if (exists) {
                      return {
                        ...cur,
                        selectedIds: cur.selectedIds.filter((id) => id !== fc.instanceId),
                      };
                    }
                    if (cur.selectedIds.length >= cur.required) {
                      return {
                        ...cur,
                        selectedIds: [...cur.selectedIds.slice(1), fc.instanceId],
                      };
                    }
                    return { ...cur, selectedIds: [...cur.selectedIds, fc.instanceId] };
                  });
                },
              };
            })}
          />
        );
      })()}

      {/* Visual Graveyard Revive Card Carousel (Monster Reborn, Return of the Dragon Lords, etc.) */}
      {holoScreen === 'duel' && pendingGyTarget && (
        <GameCardCarousel
          title={pendingGyTarget.title}
          countBadge={`${pendingGyTarget.candidates.length} IN GY`}
          mirrorClass={mirrorClass}
          ariaLabel="Choose monster from Graveyard"
          onClose={() => setPendingGyTarget(null)}
          secondaryAction={{
            label: 'CANCEL',
            onClick: () => setPendingGyTarget(null),
          }}
          items={pendingGyTarget.candidates.map((cand): GameCarouselItem => ({
            id: `${cand.owner}-${cand.graveIndex}-${cand.card.id}`,
            card: cand.card,
            title: cand.card.name,
            statBadge: `ATK ${cand.card.stats.atk ?? 0} / DEF ${cand.card.stats.def ?? 0}`,
            actionBadge: cand.owner === player ? 'YOUR GY · REVIVE' : 'OPP GY · STEAL',
            tone: cand.owner === player ? 'active' : 'purple',
            onSelect: () => {
              const pg = pendingGyTarget;
              setPendingGyTarget(null);
              const res = handleSummon(player, pg.card, true, {
                faceDown: false,
                gyTarget: { owner: cand.owner, graveIndex: cand.graveIndex },
                removeHandIdx: pg.handIdx,
              });
              if (!res.blocked) {
                setVirtualHandOpen(false);
              }
            },
          }))}
        />
      )}

      {/* Visual Interactive Target / Mode Card Carousel (MTG, Pokémon, Yu-Gi-Oh!, Homebrew) */}
      {holoScreen === 'duel' && pendingTarget && (() => {
        const allFieldCards = [...myField, ...oppField];
        const resolveCandCard = (cand: TargetCandidate): ActiveCard | undefined => {
          if (cand.kind === 'field' && cand.instanceId) {
            return allFieldCards.find((fc) => fc.instanceId === cand.instanceId)?.card;
          }
          if (cand.kind === 'gy' && cand.owner && cand.graveIndex !== undefined) {
            return duel.graveyard?.[cand.owner]?.[cand.graveIndex];
          }
          return undefined;
        };
        return (
          <GameCardCarousel
            title={pendingTarget.request.title}
            countBadge={`${pendingTarget.request.candidates.length} OPTIONS`}
            mirrorClass={mirrorClass}
            ariaLabel={pendingTarget.request.title}
            onClose={() => setPendingTarget(null)}
            secondaryAction={{
              label: 'CANCEL',
              onClick: () => setPendingTarget(null),
            }}
            items={pendingTarget.request.candidates.map((cand: TargetCandidate): GameCarouselItem => ({
              id: cand.id,
              card: resolveCandCard(cand),
              title: cand.label,
              statBadge: cand.sublabel,
              actionBadge: cand.kind === 'mode' ? 'CHOOSE MODE' : 'SELECT TARGET',
              crestKind:
                cand.kind === 'player'
                  ? cand.owner === enemyId
                    ? 'opponent'
                    : 'player'
                  : cand.kind === 'mode'
                    ? 'mode'
                    : 'spell',
              tone:
                cand.tone === 'danger'
                  ? 'danger'
                  : cand.tone === 'buff'
                    ? 'active'
                    : 'sky',
              onSelect: () => {
                playKeyClick();
                const pt = pendingTarget;
                setPendingTarget(null);
                if (pt.kind === 'summon') {
                  const res = handleSummon(player, pt.card, true, {
                    faceDown: pt.faceDown,
                    isCommanderCast: pt.isCommanderCast,
                    removeHandIdx: pt.handIdx,
                    targetInstanceId: cand.kind === 'field' ? cand.instanceId : undefined,
                    targetPlayer: cand.kind === 'player' ? cand.owner : undefined,
                    gyTarget:
                      cand.kind === 'gy' && cand.owner && cand.graveIndex !== undefined
                        ? { owner: cand.owner, graveIndex: cand.graveIndex }
                        : undefined,
                    modeId: cand.kind === 'mode' ? cand.modeId : undefined,
                  });
                  if (!res.blocked) {
                    setVirtualHandOpen(false);
                  }
                } else if (pt.kind === 'activate') {
                  handleActivateAction(
                    player,
                    pt.instanceId,
                    cand.kind === 'field' ? cand.instanceId : undefined,
                  );
                }
              },
            }))}
          />
        );
      })()}

      {/* Visual Yu-Gi-Oh! Extra Deck Card Carousel (big glowing Fusion Monster card art over 70% dim!) */}
      {holoScreen === 'duel' && extraDeckOpen && game.id === 'yugioh' && (() => {
        const extraCards = duel.extraDeck?.[player] ?? [];
        const contactOptions = findYgoFusionOptions({
          mode: 'contact',
          state: duel,
          actor: player,
          hand: virtualHand,
        });
        const contactByIdx = new Map(contactOptions.map((o) => [o.extraIndex, o]));
        return (
          <GameCardCarousel
            title="EXTRA DECK"
            countBadge={`${extraCards.length}`}
            mirrorClass={mirrorClass}
            ariaLabel="Extra Deck Fusion Monsters"
            onClose={() => setExtraDeckOpen(false)}
            emptyText="EXTRA DECK EMPTY"
            items={extraCards.map((fc, idx): GameCarouselItem => {
              const contact = contactByIdx.get(idx);
              return {
                id: `${fc.id}-${idx}`,
                card: fc,
                title: fc.name,
                statBadge: `${fc.stats.atk ?? '?'} / ${fc.stats.def ?? '?'} · LV ${fc.stats.level ?? '?'}`,
                actionBadge: contact ? '⚡ CONTACT FUSION' : undefined,
                tone: contact ? 'primary' : 'purple',
                onSelect: () => {
                  if (!contact) {
                    playKeyClick();
                    flashHoloCallout('CAST A FUSION SPELL FROM HAND', '#A855F7', 1500);
                    return;
                  }
                  playKeyClick();
                  const r = resolveYgoContactFusion(duelRef.current, player, idx);
                  if (r.blocked) {
                    flashHoloCallout((r.blockReason ?? r.summary).slice(0, 42).toUpperCase(), '#E5A93B', 1750);
                    return;
                  }
                  pushUndo(duelRef.current);
                  applyRuleResolution(r, true, player);
                  fireVfx('summon', player, '#A855F7', true, fc);
                  flashHoloCallout(`CONTACT FUSION: ${fc.name.slice(0, 16).toUpperCase()}`, '#A855F7', 1650);
                  setExtraDeckOpen(false);
                  setVirtualHandOpen(false);
                },
              };
            })}
          />
        );
      })()}

      {/* Visual Pokémon Bench Retreat Card Carousel */}
      {holoScreen === 'duel' && retreatPickerOpen && game.id === 'pokemon' && (() => {
        const activeMon = myField.find((f) => f.zone === 'active') ?? myField[0];
        const retCost = activeMon ? getPokemonRetreatCost(activeMon.card) : 1;
        const benchMons = myField.filter((f) => f.zone === 'bench');
        return (
          <GameCardCarousel
            title={`RETREAT ${activeMon?.card.name.toUpperCase() ?? ''}`}
            countBadge={retCost === 0 ? 'FREE' : `${retCost}⚡`}
            mirrorClass={mirrorClass}
            ariaLabel="Choose Benched Pokémon to switch in"
            onClose={() => setRetreatPickerOpen(false)}
            secondaryAction={{
              label: 'CANCEL',
              onClick: () => setRetreatPickerOpen(false),
            }}
            items={benchMons.map((bm): GameCarouselItem => {
              const remHp = Math.max(0, getPokemonMaxHp(bm) - (bm.damageTaken ?? 0));
              return {
                id: bm.instanceId,
                card: bm.card,
                title: bm.card.name,
                statBadge: `HP ${remHp} · ${bm.attachedEnergy ?? 0}⚡`,
                actionBadge: 'MAKE ACTIVE',
                tone: 'sky',
                onSelect: () => {
                  playKeyClick();
                  const r = resolveRetreatSwitch(duelRef.current, player, bm.instanceId);
                  if (r.blocked) {
                    flashHoloCallout((r.blockReason ?? r.summary).slice(0, 42).toUpperCase(), '#E5A93B', 1750);
                    return;
                  }
                  pushUndo(duelRef.current);
                  applyRuleResolution(r, true, player);
                  flashHoloCallout(`SWITCHED → ${bm.card.name.slice(0, 14).toUpperCase()}`, '#38BDF8', 1300);
                  setRetreatPickerOpen(false);
                },
              };
            })}
          />
        );
      })()}

      {/* Portrait Rotation Recommendation Overlay (dismissible, auto-hides on landscape) */}
      {isPortrait && !portraitDismissed && mirrorMode === 'none' && (
        <div
          className="portrait-rotate-banner"
          role="dialog"
          aria-modal="false"
          aria-label="Rotate phone to landscape"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="portrait-rotate-card">
            <div className="portrait-phone-icon" aria-hidden="true">
              <span className="portrait-phone-screen" />
            </div>
            <strong>ROTATE TO LANDSCAPE</strong>
            <p>
              Turn your phone sideways for the full 3D hologram arena, fanned hand, and touch controls.
            </p>
            <button
              type="button"
              className="dock-btn"
              onClick={() => {
                playKeyClick();
                setPortraitDismissed(true);
              }}
            >
              CONTINUE IN PORTRAIT
            </button>
          </div>
        </div>
      )}

      {/* Subtle, dismissible Install App pill on Start Menu (hidden once already installed) */}
      {holoScreen === 'start-menu' &&
        mirrorMode === 'none' &&
        !pwaInstalled &&
        !installPillDismissed &&
        !installGuideOpen &&
        !controlsVisible && (
          <div className="install-app-pill" role="region" aria-label="Install TCGField app">
            <button
              type="button"
              className="install-app-btn"
              onClick={() => void handleInstallAppClick()}
            >
              ⬇ {pwaCanPrompt ? 'INSTALL APP' : 'ADD TO HOME SCREEN'}
            </button>
            <button
              type="button"
              className="install-app-close"
              aria-label="Dismiss install banner"
              title="Dismiss (still available in Settings)"
              onClick={dismissInstallPill}
            >
              ×
            </button>
          </div>
        )}

      {/* Platform-Specific Install App Sheet (70% dim centered overlay) */}
      {installGuideOpen && (() => {
        const info = getInstallInstructions(detectInstallPlatform());
        return (
          <div
            className="game-scrim-overlay"
            onClick={() => setInstallGuideOpen(false)}
          >
          <section
            className={`handheld-popover touch-guide-sheet ${mirrorClass}`}
            aria-label="Install TCGField instructions"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="handheld-popover-head">
              <strong className="handheld-popover-title">{info.headline}</strong>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close install instructions"
                onClick={() => setInstallGuideOpen(false)}
              >
                ×
              </button>
            </div>
            <ol className="guide-rules-list">
              {info.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="gallery-menu-footer" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="dock-btn ghost"
                onClick={() => {
                  dismissInstallPill();
                  setInstallGuideOpen(false);
                }}
              >
                HIDE PILL
              </button>
              <button
                type="button"
                className="dock-btn primary"
                onClick={() => {
                  playKeyClick();
                  setInstallGuideOpen(false);
                }}
              >
                GOT IT
              </button>
            </div>
          </section>
          </div>
        );
      })()}

      {/* Game-Specific Controls & Quick Rules Guide (70% dim centered overlay) */}
      {touchGuideOpen && (
        <div
          className="game-scrim-overlay"
          onClick={() => setTouchGuideOpen(false)}
        >
        <section
          className={`handheld-popover touch-guide-sheet ${mirrorClass}`}
          aria-label="How to play and quick rules"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="handheld-popover-head">
            <strong className="handheld-popover-title">{howToPlayGuide.title}</strong>
            <button
              type="button"
              className="icon-btn"
              aria-label="Close guide"
              onClick={() => setTouchGuideOpen(false)}
            >
              ×
            </button>
          </div>
          <div className="gallery-menu-section">
            <span className="gallery-menu-label">
              {isGlassConsole ? 'CONSOLE CONTROLS' : 'DIRECT TOUCH CONTROLS'}
            </span>
            <div className="touch-guide-grid">
              {howToPlayGuide.controls.map((row) => (
                <div key={row.key} className="touch-guide-row">
                  <span className="touch-guide-key">{row.key}</span>
                  <span>{row.desc}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="gallery-menu-section" style={{ marginBottom: 0 }}>
            <span className="gallery-menu-label">QUICK RULES</span>
            <ul className="guide-rules-list">
              {howToPlayGuide.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
          <div className="gallery-menu-footer" style={{ marginTop: 12 }}>
            <button
              type="button"
              className={touchHintsOn ? 'dock-btn active' : 'dock-btn'}
              onClick={toggleTouchHints}
            >
              TURN HINTS: {touchHintsOn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className="dock-btn primary"
              onClick={() => {
                playKeyClick();
                setTouchGuideOpen(false);
              }}
            >
              GOT IT
            </button>
          </div>
        </section>
        </div>
      )}

      {pairingDialogEl}

      <QuickInviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roomCode={roomCode}
        onNewRoomCode={() => setRoomCode(randomRoomCode())}
        wsUrl={wsUrl}
        gameId={game.id}
        gameName={game.name}
        player={player}
        connectionStatus={connectionStatus}
        onOpenAdvancedPairing={() => setPairingOpen(true)}
      />

      <ActionDialog
        open={actionsOpen}
        onClose={() => setActionsOpen(false)}
        game={game}
        player={player}
        onSummon={(p, c) => handleSummon(p, c)}
        onDrawRandomCard={(p) => void handleDrawRandomCard(p)}
        onTriggerVfx={(kind) => fireVfx(kind, player)}
        onLifeDelta={(p, d) => handleLifeDelta(p, d)}
        onCustomSaved={() => {
          setGameVersion((v) => v + 1);
          void refreshLibraryCount();
        }}
      />

      <ExitMatchDialog
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        duel={duel}
        game={game}
        localPlayer={player}
        onSaveAndExit={(dest, winner) => void handleSaveAndExit(dest, winner)}
        onSaveAndRematch={(winner) => void handleSaveAndRematch(winner)}
        onDiscardAndExit={handleDiscardAndExit}
      />

      <ScanDialog
        open={scanOpen}
        onClose={() => {
          setScanOpen(false);
          setScanAutoTrigger(false);
          setScanInitialAnalysis(null);
        }}
        game={game}
        player={player}
        autoTrigger={scanAutoTrigger}
        initialAnalysis={scanInitialAnalysis}
        peerScanResult={peerScanResult}
        onBeforeBurst={() => parallaxRef.current?.pause()}
        onAfterBurst={() => {
          if (parallaxOn) void parallaxRef.current?.resume();
        }}
        onScanFlash={() => {
          setShowScanFlash(true);
          window.setTimeout(() => setShowScanFlash(false), 180);
        }}
        onBroadcastScanResult={(artScore, matchedCardId, visualHash) => {
          sendMsg({
            type: 'SCAN_RESULT',
            player,
            artScore,
            matchedCardId,
            visualHash,
            ts: Date.now(),
          });
        }}
        onSummonResolved={(card) => handleSummon(player, card)}
      />

      <NfcAssignDialog
        open={nfcAssignOpen}
        onClose={() => {
          setNfcAssignOpen(false);
          setPendingNfcAssign(null);
        }}
        game={game}
        player={player}
        activeCard={myOwnCard}
        pending={pendingNfcAssign}
        onRequestListenUid={setNfcDialogListening}
        onLibraryChanged={() => void refreshLibraryCount()}
        onAssignedAndSummon={(card, uid, owner, summonNow) => {
          setLastNfcNotice(`Linked ${uid} to "${card.name}".`);
          flashHoloCallout(`TAGGED: ${card.name.slice(0, 14)}`, '#2FC27B', 1300);
          if (summonNow) {
            handleSummon(owner, card, true);
          }
        }}
      />

      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        activeGameId={game.id}
        activeDeckId={activeDeckId}
        initialSubTab={dialogLibraryTab}
        initialCatalogGameId={game.id}
        playingCardTheme={playingCardTheme}
        onPlayingCardThemeChange={updatePlayingCardTheme}
        canSyncPeer={connectionStatus === 'connected'}
        listeningForNfcCardId={listeningNfcCardId}
        lastNfcNotice={lastNfcNotice}
        onRequestListenNfc={setListeningNfcCardId}
        onSyncPeer={(cards: LibraryCard[]) => sendMsg({ type: 'LIBRARY_SYNC', cards })}
        onSummonCard={(gameId, card) => {
          if (gameId !== game.id) {
            setSelectedGameId(gameId);
            setSelectedVariant(getDefaultVariant(gameId));
          }
          handleSummon(player, card);
        }}
        onPlayVirtualDeck={(deck) => {
          if (deck.gameId !== game.id) {
            setSelectedGameId(deck.gameId);
            setSelectedVariant(getDefaultVariant(deck.gameId));
          }
          dealVirtualDeck(deck);
          setVirtualHandOpen(true);
          setHoloScreen('duel');
        }}
        onDecksChanged={() => void refreshVirtualDecks()}
        onLibraryChanged={() => void refreshLibraryCount()}
        refreshKey={libraryRefreshKey}
      />
    </main>
  );
}
