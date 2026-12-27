import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isSfxEnabled,
  playActionSfx,
  playKeyClick,
  playLifeTick,
  playSummon,
  setSfxEnabled,
} from './audio/sfx';
import { defaultVfxPresetForKind } from './hologram/vfxShaders';
import { ActionDialog } from './components/ActionDialog';
import { BridgeSchematic } from './components/BridgeSchematic';
import { ExitMatchDialog } from './components/ExitMatchDialog';
import { GameBuilderDialog } from './components/GameBuilderDialog';
import { LibraryDialog } from './components/LibraryDialog';
import { LibraryWorkspace } from './components/LibraryWorkspace';
import { PairingDialog } from './components/PairingDialog';
import { ScanDialog, type PeerScanNotice } from './components/ScanDialog';
import { StatsView } from './components/StatsView';
import { lookupCard } from './games/adapters';
import { BUILT_IN_GAMES, getAllGames, getGameById, isCustomGameId } from './games/registry';
import { HologramStage } from './hologram/HologramStage';
import {
  bindOrRemapNfcUid,
  listLibraryCards,
  mergeRemoteLibrary,
  migrateLegacyCustomCards,
  upsertScannedCard,
} from './library/cardLibrary';
import { ParallaxTracker, type HeadPose } from './parallax/parallaxTracker';
import {
  advanceTurnStep,
  createShuffledDeckShoe,
  detectWinner,
  drawFromDeckShoe,
  extractCardMechanics,
  resolveActivateEffect,
  resolveAttackRule,
  resolveDefendToggle,
  resolveSummonRule,
  type RuleResolution,
} from './rules/rulesEngine';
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
  CardVisualTier,
  DuelState,
  GameConfig,
  LibraryCard,
  MatchRecord,
  MirrorMode,
  PlayerId,
  SyncMessage,
  SyncMode,
  VfxEvent,
  VfxKind,
} from './types';
import { ScreenWakeManager, toggleFullscreen } from './utils/wakeLock';
import { VoiceEngine, isVoiceSupported } from './voice/voiceEngine';

interface DeltaFlash {
  id: number;
  delta: number;
}

function createInitialState(gameId: string, variant?: string): DuelState {
  const game = getGameById(gameId);
  const life = (variant && game.lifeVariants?.[variant]) || game.startingLife;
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

function formatVisualTierBadge(tier: CardVisualTier, gameCardSource: string): string {
  switch (tier) {
    case 'model3d-animated':
      return '3D ANIM';
    case 'model3d-static':
      return '3D MODEL';
    case 'api-card-3d':
      return gameCardSource === 'playing-cards' ? 'DECK ART' : 'API CARD';
    case 'scan-enhanced-3d':
      return 'SCAN ENH';
    default:
      return 'CARD TEXT';
  }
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
  return keys[0] ?? 'standard';
}

function readInitialQueryParams(): {
  room?: string;
  seat?: PlayerId;
  game?: string;
  mode?: SyncMode;
  ws?: string;
} {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const room = sp.get('room')?.trim().toUpperCase() || undefined;
  const seatRaw = sp.get('seat')?.toLowerCase();
  const seat: PlayerId | undefined = seatRaw === 'p1' || seatRaw === 'p2' ? seatRaw : undefined;
  const game = sp.get('game')?.trim() || undefined;
  const modeRaw = sp.get('mode')?.toLowerCase();
  const mode: SyncMode | undefined =
    modeRaw === 'p2p' || modeRaw === 'local' || modeRaw === 'ws' ? modeRaw : undefined;
  const ws = sp.get('ws')?.trim() || undefined;
  return { room, seat, game, mode, ws };
}

export function App() {
  const initialParams = useMemo(() => readInitialQueryParams(), []);
  const [view, setView] = useState<'lobby' | 'arena'>('lobby');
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
  const [wsUrl, setWsUrl] = useState(initialParams.ws ?? 'ws://192.168.1.50:8787/ws');
  const [mirrorMode, setMirrorMode] = useState<MirrorMode>('flip-y');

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

  const [pairingOpen, setPairingOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanAutoTrigger, setScanAutoTrigger] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [gameBuilderOpen, setGameBuilderOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameConfig | null>(null);
  const [calOverlayOn, setCalOverlayOn] = useState(false);
  const [libraryCards, setLibraryCards] = useState<LibraryCard[]>([]);
  const [libraryCount, setLibraryCount] = useState(0);
  const [libraryRefreshKey, setLibraryRefreshKey] = useState(0);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [undoStack, setUndoStack] = useState<DuelState[]>([]);
  const [inspectSide, setInspectSide] = useState<'self' | 'enemy'>('self');
  const [listeningNfcCardId, setListeningNfcCardId] = useState<string | null>(null);
  const [lastNfcNotice, setLastNfcNotice] = useState('');
  const [peerScanResult, setPeerScanResult] = useState<PeerScanNotice | null>(null);

  const [parallaxOn, setParallaxOn] = useState(false);
  const [headOffset, setHeadOffset] = useState<{ x: number; y: number } | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [controlsPinned, setControlsPinned] = useState(false);
  const [visualTier, setVisualTier] = useState<CardVisualTier>('procedural-card-3d');
  const [corsCardImageUrl, setCorsCardImageUrl] = useState<string | null>(null);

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
    pairingOpen || actionsOpen || scanOpen || libraryOpen || exitOpen || gameBuilderOpen;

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
    if (view !== 'arena') {
      clearHideTimer();
      setControlsVisible(true);
      return;
    }
    if (controlsPinned || anyDialogOpen) {
      clearHideTimer();
      setControlsVisible(true);
      return;
    }
    revealControls();
    return clearHideTimer;
  }, [anyDialogOpen, clearHideTimer, controlsPinned, revealControls, view]);

  const refreshLibraryCount = useCallback(async () => {
    const all = await listLibraryCards();
    setLibraryCards(all);
    setLibraryCount(all.length);
    setLibraryRefreshKey((k) => k + 1);
  }, []);

  const refreshMatches = useCallback(async () => {
    const all = await listMatches();
    setMatches(all);
  }, []);

  useEffect(() => {
    void migrateLegacyCustomCards().then(() => Promise.all([refreshLibraryCount(), refreshMatches()]));
  }, [refreshLibraryCount, refreshMatches]);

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
  const myOwnCard = duel.activeCard[player];
  const oppCard = duel.activeCard[enemyId];
  const myCard =
    inspectSide === 'enemy' && oppCard
      ? oppCard
      : (myOwnCard ?? oppCard);
  const viewingEnemyCard = Boolean(oppCard && myCard?.id === oppCard.id && (inspectSide === 'enemy' || !myOwnCard));
  const cardMechanics = useMemo(
    () => (myOwnCard ? extractCardMechanics(game.id, myOwnCard) : null),
    [game.id, myOwnCard],
  );

  const resolveActionEffect = useCallback(
    (kind: VfxKind, card?: ActiveCard | null): ActionEffectOverride => {
      const gameDefault = game.vfxTheme.defaultEffects?.[kind];
      const cardOverride = card?.effects?.[kind];
      return {
        vfx: cardOverride?.vfx ?? gameDefault?.vfx ?? defaultVfxPresetForKind(kind),
        color:
          cardOverride?.color ??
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
        sfx: cardOverride?.sfx ?? gameDefault?.sfx,
        customAudioUrl: cardOverride?.customAudioUrl ?? gameDefault?.customAudioUrl,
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
    (res: RuleResolution, broadcast = true) => {
      const nextLife = { ...res.next.life };
      for (const ch of res.lifeChanges) {
        nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
        flashLifeChange(ch.player, ch.delta);
      }
      const winner = res.next.winner ?? detectWinner(game, nextLife);
      const finalState: DuelState = { ...res.next, life: nextLife, winner };
      setDuel(finalState);
      if (broadcast) {
        sendMsg({ type: 'STATE_SYNC', state: finalState });
      }
    },
    [flashLifeChange, game, sendMsg],
  );

  const handleSummon = useCallback(
    (targetPlayer: PlayerId, card: ActiveCard, broadcast = true) => {
      pushUndo(duelRef.current);
      const { next } = resolveSummonRule(duelRef.current, game, targetPlayer, card);
      setDuel(next);
      if (targetPlayer === player) setInspectSide('self');
      fireVfx('summon', targetPlayer, card.accentColor ?? '#FF5422', false, card);
      if (broadcast) {
        void upsertScannedCard(game, card, {
          visualHash: card.visualHash,
          scanThumbUrl: card.scanThumbUrl,
        }).then(() => refreshLibraryCount());
        sendMsg({ type: 'SUMMON_CARD', player: targetPlayer, card, startAt: Date.now() + 80 });
        sendMsg({ type: 'STATE_SYNC', state: next });
      }
    },
    [fireVfx, game, player, pushUndo, refreshLibraryCount, sendMsg],
  );

  const handleDrawRandomCard = useCallback(
    async (targetPlayer: PlayerId = player) => {
      const { cardCode, nextShoe } = drawFromDeckShoe(duelRef.current);
      setDuel((prev) => ({ ...prev, deckShoe: nextShoe }));
      const card = await lookupCard(game, cardCode);
      handleSummon(targetPlayer, card);
    },
    [game, handleSummon, player],
  );

  const handleAttackAction = useCallback(
    (actor: PlayerId = player, attackIndex = 0) => {
      pushUndo(duelRef.current);
      const res = resolveAttackRule(duelRef.current, game, actor, attackIndex);
      applyRuleResolution(res, true);
      fireVfx('attack', actor);
    },
    [applyRuleResolution, fireVfx, game, player, pushUndo],
  );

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
    (actor: PlayerId = player) => {
      pushUndo(duelRef.current);
      const res = resolveActivateEffect(duelRef.current, game, actor);
      applyRuleResolution(res, true);
      fireVfx('activate', actor);
    },
    [applyRuleResolution, fireVfx, game, player, pushUndo],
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
      playKeyClick();
      pushUndo(duelRef.current);
      setDuel((prev) => {
        const next = advanceTurnStep(prev, endTurn);
        sendMsg({ type: 'STATE_SYNC', state: next });
        return next;
      });
    },
    [pushUndo, sendMsg],
  );

  // Auto-open Exit/Summary dialog once when a match reaches a winner
  useEffect(() => {
    if (view !== 'arena' || !duel.winner) return;
    const key = `${duel.startedAt}:${duel.winner}`;
    if (lastWinnerPromptedRef.current === key) return;
    lastWinnerPromptedRef.current = key;
    const timer = window.setTimeout(() => setExitOpen(true), 650);
    return () => window.clearTimeout(timer);
  }, [duel.startedAt, duel.winner, view]);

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
        } else if (msg.type === 'NFC_TAP') {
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
          } else {
            void lookupCard(game, msg.uid).then((card) => {
              void upsertScannedCard(game, card, { nfcUid: msg.uid }).then(() =>
                refreshLibraryCount(),
              );
              handleSummon(msg.owner ?? duel.turn, card, false);
            });
          }
        } else if (msg.type === 'LIBRARY_SYNC') {
          void mergeRemoteLibrary(msg.cards).then(() => refreshLibraryCount());
        } else if (msg.type === 'SCAN_RESULT') {
          setPeerScanResult({ player: msg.player, artScore: msg.artScore, ts: msg.ts });
        } else if (msg.type === 'CONSOLE_INPUT') {
          if (msg.control === 'encoder' && typeof msg.delta === 'number') {
            const step = game.startingLife >= 1000 ? 100 : 1;
            handleLifeDelta(msg.player, msg.delta * step, false);
          } else if (msg.action === 'attack') {
            handleAttackAction(msg.player);
          } else if (msg.action === 'defend') {
            handleDefendAction(msg.player);
          } else if (msg.action === 'activate') {
            handleActivateAction(msg.player);
          } else if (msg.action === 'counter') {
            setDuel((prev) => ({ ...prev, phase: 'ACTIVATED', activePrompt: null }));
            fireVfx('counter', msg.player, undefined, false);
          } else if (msg.action === 'next_step') {
            handleStepOrTurn(false);
          } else if (msg.action === 'end_turn') {
            handleStepOrTurn(true);
          } else if (msg.action === 'scan') {
            fireVfx('scan', msg.player, undefined, false);
            if (msg.player === player) {
              setScanAutoTrigger(true);
              setScanOpen(true);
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
        if (cmd.intent === 'attack') {
          handleAttackAction(player);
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
    } else {
      void wake.disable();
      voiceRef.current?.stop();
      parallaxRef.current?.stop();
      setParallaxOn(false);
      setHeadOffset(null);
    }
    return () => {
      void wake.disable();
    };
  }, [connectLocal, syncMode, view]);

  const toggleParallax = useCallback(async () => {
    playKeyClick();
    if (parallaxOn) {
      parallaxRef.current?.stop();
      setParallaxOn(false);
      setHeadOffset(null);
      return;
    }
    const tracker =
      parallaxRef.current ??
      new ParallaxTracker(
        (pose: HeadPose) => {
          setHeadOffset(pose.detected ? { x: pose.x, y: pose.y } : { x: 0, y: 0 });
        },
        (msg) => {
          setDuel((prev) => ({ ...prev, lastEvent: msg }));
          setParallaxOn(false);
          setHeadOffset(null);
        },
      );
    parallaxRef.current = tracker;
    const ok = await tracker.start();
    setParallaxOn(ok);
  }, [parallaxOn]);

  useEffect(() => {
    return () => {
      transportRef.current?.disconnect();
      parallaxRef.current?.stop();
    };
  }, []);

  const launchArena = () => {
    playKeyClick();
    lastWinnerPromptedRef.current = null;
    setUndoStack([]);
    setInspectSide('self');
    setDuel(createInitialState(selectedGameId, selectedVariant));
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

  const cycleMirror = () => {
    playKeyClick();
    setMirrorMode((m) => (m === 'flip-y' ? 'flip-x' : m === 'flip-x' ? 'none' : 'flip-y'));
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

                  <button type="button" className="keycap keycap-signal launch-key" onClick={launchArena}>
                    ARM HOLOGRAM ARENA →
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
              canSyncPeer={connectionStatus === 'connected'}
              listeningForNfcCardId={listeningNfcCardId}
              lastNfcNotice={lastNfcNotice}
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
                setView('arena');
              }}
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
            <span>MIT · ZERO ACCOUNT · LOCAL-FIRST INDEXEDDB</span>
          </footer>
        </div>

        {pairingDialogEl}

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

  return (
    <main
      className={[
        'arena',
        arenaShake ? 'shake' : '',
        mirrorMode === 'none' && controlsVisible ? 'controls-open-flat' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={() => revealControls()}
    >
      {/* MIRRORED OPTICAL PROJECTION LAYER — everything reflected in the 45° glass */}
      <div className={`projection-layer ${mirrorClass}`}>
        <HologramStage
          game={game}
          player={player}
          phase={duel.phase}
          activeCard={myCard}
          cardPosition={myCard?.position ?? 'attack'}
          vfxEvent={vfxEvent}
          mirrorMode="none"
          headOffset={parallaxOn ? headOffset : null}
          onVisualTierChange={(tier, corsUrl) => {
            setVisualTier(tier);
            setCorsCardImageUrl(corsUrl ?? null);
          }}
        />

        {/* CORS-safe 3D HTML Card Layer for APIs that block WebGL texture CORS (e.g. YGOProDeck) */}
        {corsCardImageUrl && myCard && (
          <div className="cors-3d-card-wrap" aria-hidden="true">
            <div
              className={`cors-3d-card ${myCard.position === 'defense' ? 'defense' : ''}`}
              style={myCard.accentColor ? { borderColor: myCard.accentColor } : undefined}
            >
              <img src={corsCardImageUrl} alt="" referrerPolicy="no-referrer" />
            </div>
          </div>
        )}

        {showScanFlash && <div className="scan-flash" aria-hidden="true" />}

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

        <div className="optical-hud" aria-live="polite">
          <div className="hud-top">
            <div className="life-module">
              <div className="life-tag">
                YOU ({player.toUpperCase()}) · {game.lifeLabel}
              </div>
              <div className="life-val-row">
                <div key={`life-${lifePop[player]}`} className="life-val pop">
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
            </div>

            <div className="hud-center-stack">
              <div className={`turn-chip ${duel.turn === player ? 'your-turn' : ''}`}>
                {duel.turn === player ? 'YOUR TURN' : 'OPP TURN'} · T{duel.turnNumber ?? 1} ·{' '}
                {duel.step ?? 'MAIN'}
              </div>
              <div
                className={`phase-badge ${
                  duel.phase === 'SCANNING' ? 'scanning' : duel.phase === 'ATTACKING' ? 'attacking' : ''
                }`}
              >
                {duel.phase}
              </div>
              {duel.winner && (
                <div className="victory-banner">
                  {duel.winner === 'draw'
                    ? 'DRAW'
                    : `${duel.winner.toUpperCase()} VICTORY`}
                </div>
              )}
              {duel.actionLog?.[0] && !duel.winner && (
                <div className="ruling-banner">{duel.actionLog[0].summary}</div>
              )}
            </div>

            <div className="life-module enemy">
              <div className="life-tag">
                OPP ({enemyId.toUpperCase()}) · {game.lifeLabel}
              </div>
              <div className="life-val-row">
                {deltaFlash[enemyId] && (
                  <span
                    key={`delta-${deltaFlash[enemyId]!.id}`}
                    className={deltaFlash[enemyId]!.delta >= 0 ? 'delta-tag pos' : 'delta-tag neg'}
                  >
                    {deltaFlash[enemyId]!.delta >= 0 ? '+' : ''}
                    {deltaFlash[enemyId]!.delta}
                  </span>
                )}
                <div key={`life-${lifePop[enemyId]}`} className="life-val pop">
                  {duel.life[enemyId]}
                </div>
              </div>
            </div>
          </div>

          <div className="hud-bottom">
            <div className="card-readout">
              <div className="row-between wrap" style={{ gap: 6 }}>
                <div className="card-name">
                  {viewingEnemyCard ? 'OPP · ' : ''}
                  {myCard ? myCard.name : duel.lastEvent}
                </div>
                {myCard && (
                  <div className="row-gap" style={{ gap: 4 }}>
                    <span className="tier-badge">
                      {formatVisualTierBadge(visualTier, game.cardSource.type)}
                    </span>
                    {(game.id === 'yugioh' || game.id === 'mtg') && (
                      <span className="tier-badge">
                        {myCard.position === 'defense'
                          ? game.id === 'mtg'
                            ? 'BLK'
                            : 'DEF'
                          : 'ATK'}
                      </span>
                    )}
                    {game.id === 'pokemon' && (myCard.damageTaken ?? 0) > 0 && (
                      <span className="tier-badge">DMG {myCard.damageTaken}</span>
                    )}
                  </div>
                )}
              </div>
              {myCard ? (
                <>
                  <div className="stat-strip">
                    {game.statFields.map((sf) => {
                      const val = myCard.stats[sf.key];
                      if (val === undefined || val === null || val === '') return null;
                      return (
                        <span key={sf.key} className="stat-box">
                          <strong>{sf.label}</strong>
                          {String(val)}
                        </span>
                      );
                    })}
                  </div>
                  {myCard.effect && <div className="card-effect-text">{myCard.effect}</div>}
                  {cardMechanics && !viewingEnemyCard && cardMechanics.keywords.length > 0 && (
                    <div className="row-gap wrap" style={{ gap: 4 }}>
                      {cardMechanics.keywords.slice(0, 4).map((kw) => (
                        <span key={kw} className="mech-chip">
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                voiceNote && <div className="life-tag">{voiceNote}</div>
              )}
            </div>

            <div className="card-readout enemy-readout">
              <div className="row-between wrap" style={{ gap: 6 }}>
                <div className="card-name">
                  {oppCard ? `OPP · ${oppCard.name}` : 'OPP SLOT · EMPTY'}
                </div>
                {oppCard && (
                  <div className="row-gap" style={{ gap: 4 }}>
                    {(game.id === 'yugioh' || game.id === 'mtg') && (
                      <span className="tier-badge">
                        {oppCard.position === 'defense'
                          ? game.id === 'mtg'
                            ? 'BLK'
                            : 'DEF'
                          : 'ATK'}
                      </span>
                    )}
                    {game.id === 'pokemon' && (oppCard.damageTaken ?? 0) > 0 && (
                      <span className="tier-badge">DMG {oppCard.damageTaken}</span>
                    )}
                  </div>
                )}
              </div>
              {oppCard ? (
                <>
                  <div className="stat-strip">
                    {game.statFields.slice(0, 3).map((sf) => {
                      const val = oppCard.stats[sf.key];
                      if (val === undefined || val === null || val === '') return null;
                      return (
                        <span key={sf.key} className="stat-box">
                          <strong>{sf.label}</strong>
                          {String(val)}
                        </span>
                      );
                    })}
                  </div>
                  {oppCard.effect && <div className="card-effect-text">{oppCard.effect}</div>}
                </>
              ) : (
                <div className="life-tag">GY {duel.graveyard?.[enemyId]?.length ?? 0}</div>
              )}
            </div>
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
        {duel.activePrompt && (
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
        )}

        <div className="row-between wrap" style={{ gap: 8 }}>
          <div className="touch-hint">
            TOUCH CONTROLS · UN-MIRRORED · {controlsPinned ? 'PINNED' : 'AUTO-HIDES 4S'} · GY{' '}
            {duel.graveyard?.p1.length ?? 0}/{duel.graveyard?.p2.length ?? 0}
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
          {game.id === 'playing-cards' && (
            <button
              type="button"
              className="dock-btn active"
              onClick={() => void handleDrawRandomCard(player)}
            >
              DRAW ({duel.deckShoe?.length ?? 52})
            </button>
          )}
          {cardMechanics && cardMechanics.attacks.length > 1 ? (
            cardMechanics.attacks.slice(0, 3).map((atk, idx) => (
              <button
                key={`${atk.name}-${idx}`}
                type="button"
                className="dock-btn primary"
                onClick={() => handleAttackAction(player, idx)}
              >
                ATK {idx + 1}: {atk.name.slice(0, 10)} ({atk.damage})
              </button>
            ))
          ) : (
            <button
              type="button"
              className="dock-btn primary"
              onClick={() => handleAttackAction(player)}
            >
              ATK
            </button>
          )}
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
            className={voiceOn ? 'dock-btn active' : 'dock-btn'}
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
            className="dock-btn"
            onClick={() => {
              playKeyClick();
              setScanAutoTrigger(false);
              setScanOpen(true);
            }}
          >
            SCAN
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              playKeyClick();
              setLibraryOpen(true);
            }}
          >
            LIB [{libraryCount}]
          </button>
          <button
            type="button"
            className={parallaxOn ? 'dock-btn active' : 'dock-btn'}
            onClick={() => void toggleParallax()}
            title="Experimental selfie-camera head-tracked window parallax"
          >
            {parallaxOn ? 'PRLX ON' : 'PRLX'}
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
          <button type="button" className="dock-btn" onClick={cycleMirror}>
            {mirrorMode === 'flip-y' ? 'FLIP Y' : mirrorMode === 'flip-x' ? 'FLIP X' : 'FLAT'}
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
            className="dock-btn ghost"
            onClick={() => {
              playKeyClick();
              setExitOpen(true);
            }}
          >
            EXIT
          </button>
        </div>
      </div>

      {pairingDialogEl}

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
        }}
        game={game}
        player={player}
        autoTrigger={scanAutoTrigger}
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

      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        activeGameId={game.id}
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
        onLibraryChanged={() => void refreshLibraryCount()}
        refreshKey={libraryRefreshKey}
      />
    </main>
  );
}
