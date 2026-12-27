import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionDialog } from './components/ActionDialog';
import { LibraryDialog } from './components/LibraryDialog';
import { PairingDialog } from './components/PairingDialog';
import { ScanDialog, type PeerScanNotice } from './components/ScanDialog';
import { lookupCard } from './games/adapters';
import { BUILT_IN_GAMES, getGameById } from './games/registry';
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
  DirectP2PTransport,
  SameDeviceTransport,
  WebSocketTransport,
  type ConnectionStatus,
  type RoomTransport,
} from './sync/transport';
import type {
  ActiveCard,
  DuelState,
  LibraryCard,
  MirrorMode,
  PlayerId,
  SyncMessage,
  SyncMode,
  VfxEvent,
  VfxKind,
} from './types';
import { ScreenWakeManager, toggleFullscreen } from './utils/wakeLock';
import { VoiceEngine, isVoiceSupported } from './voice/voiceEngine';

function createInitialState(gameId: string, variant?: string): DuelState {
  const game = getGameById(gameId);
  const life =
    (variant && game.lifeVariants?.[variant]) || game.startingLife;
  return {
    gameId: game.id,
    variant: variant ?? 'standard',
    phase: 'IDLE',
    turn: 'p1',
    life: { p1: life, p2: life },
    activeCard: { p1: null, p2: null },
    lastEvent: 'Ready to duel',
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
  return keys[0] ?? 'standard';
}

export function App() {
  const [view, setView] = useState<'lobby' | 'arena'>('lobby');
  const [gameVersion, setGameVersion] = useState(0);
  const [selectedGameId, setSelectedGameId] = useState(BUILT_IN_GAMES[0].id);
  const [selectedVariant, setSelectedVariant] = useState(() => getDefaultVariant(BUILT_IN_GAMES[0].id));
  const [player, setPlayer] = useState<PlayerId>('p1');
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [roomCode, setRoomCode] = useState(() => randomRoomCode());
  const [wsUrl, setWsUrl] = useState('ws://192.168.1.50:8787/ws');
  const [mirrorMode, setMirrorMode] = useState<MirrorMode>('flip-y');

  const [duel, setDuel] = useState<DuelState>(() => createInitialState(BUILT_IN_GAMES[0].id));
  const [vfxEvent, setVfxEvent] = useState<VfxEvent | null>(null);
  const [showScanFlash, setShowScanFlash] = useState(false);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [statusDetail, setStatusDetail] = useState('Not connected yet');
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');

  const [pairingOpen, setPairingOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanAutoTrigger, setScanAutoTrigger] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryCount, setLibraryCount] = useState(0);
  const [libraryRefreshKey, setLibraryRefreshKey] = useState(0);
  const [listeningNfcCardId, setListeningNfcCardId] = useState<string | null>(null);
  const [lastNfcNotice, setLastNfcNotice] = useState('');
  const [peerScanResult, setPeerScanResult] = useState<PeerScanNotice | null>(null);

  const [parallaxOn, setParallaxOn] = useState(false);
  const [headOffset, setHeadOffset] = useState<{ x: number; y: number } | null>(null);

  const transportRef = useRef<RoomTransport | null>(null);
  const voiceRef = useRef<VoiceEngine | null>(null);
  const parallaxRef = useRef<ParallaxTracker | null>(null);
  const wakeRef = useRef<ScreenWakeManager>(new ScreenWakeManager());
  const listeningNfcRef = useRef<string | null>(null);
  listeningNfcRef.current = listeningNfcCardId;
  const vfxIdRef = useRef(1);

  const refreshLibraryCount = useCallback(async () => {
    const all = await listLibraryCards();
    setLibraryCount(all.length);
    setLibraryRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    void migrateLegacyCustomCards().then(() => refreshLibraryCount());
  }, [refreshLibraryCount]);

  const game = useMemo(() => {
    void gameVersion;
    return getGameById(selectedGameId);
  }, [selectedGameId, gameVersion]);

  const sendMsg = useCallback((msg: SyncMessage) => {
    transportRef.current?.send(msg);
  }, []);

  const fireVfx = useCallback(
    (kind: VfxKind, from: PlayerId, color?: string, broadcast = true) => {
      const ev: VfxEvent = {
        id: vfxIdRef.current++,
        kind,
        from,
        color:
          color ??
          (kind === 'attack'
            ? game.vfxTheme.danger ?? game.vfxTheme.accent
            : kind === 'counter'
              ? game.vfxTheme.secondary
              : game.vfxTheme.primary),
        startAt: Date.now() + 80,
      };
      setVfxEvent(ev);
      if (kind === 'scan') {
        setShowScanFlash(true);
        window.setTimeout(() => setShowScanFlash(false), 240);
      }
      if (broadcast) sendMsg({ type: 'TRIGGER_VFX', event: ev });
    },
    [game, sendMsg],
  );

  const handleSummon = useCallback(
    (targetPlayer: PlayerId, card: ActiveCard, broadcast = true) => {
      setDuel((prev) => ({
        ...prev,
        phase: 'SUMMONED',
        activeCard: { ...prev.activeCard, [targetPlayer]: card },
        lastEvent: `${targetPlayer.toUpperCase()} summoned ${card.name}`,
      }));
      fireVfx('summon', targetPlayer, card.accentColor ?? game.vfxTheme.primary, false);
      if (broadcast) {
        void upsertScannedCard(game, card, {
          visualHash: card.visualHash,
          scanThumbUrl: card.scanThumbUrl,
        }).then(() => refreshLibraryCount());
        sendMsg({ type: 'SUMMON_CARD', player: targetPlayer, card, startAt: Date.now() + 80 });
      }
    },
    [fireVfx, game, refreshLibraryCount, sendMsg],
  );

  const handleLifeDelta = useCallback(
    (targetPlayer: PlayerId, delta: number, broadcast = true) => {
      setDuel((prev) => ({
        ...prev,
        life: { ...prev.life, [targetPlayer]: Math.max(0, prev.life[targetPlayer] + delta) },
        lastEvent: `${targetPlayer.toUpperCase()} ${delta >= 0 ? '+' : ''}${delta} ${game.lifeLabel}`,
      }));
      if (broadcast) sendMsg({ type: 'LIFE_DELTA', player: targetPlayer, delta });
    },
    [game.lifeLabel, sendMsg],
  );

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
          setDuel((prev) => ({
            ...prev,
            phase:
              msg.event.kind === 'attack'
                ? 'ATTACKING'
                : msg.event.kind === 'scan'
                  ? 'SCANNING'
                  : msg.event.kind === 'counter'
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
            fireVfx('attack', msg.player, undefined, false);
          } else if (msg.action === 'scan') {
            fireVfx('scan', msg.player, undefined, false);
          }
        }
      });
    },
    [duel.turn, fireVfx, game, handleLifeDelta, handleSummon, refreshLibraryCount],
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

  // Voice engine setup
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
          setDuel((prev) => ({ ...prev, phase: 'ATTACKING', lastEvent: cmd.transcript }));
          fireVfx('attack', player);
        } else if (cmd.intent === 'counter' || cmd.intent === 'defend') {
          setDuel((prev) => ({ ...prev, phase: 'ACTIVATED', lastEvent: cmd.transcript }));
          fireVfx('counter', player);
        } else if (cmd.cardQuery) {
          void lookupCard(game, cmd.cardQuery).then((card) => handleSummon(player, card));
        } else {
          setDuel((prev) => ({ ...prev, phase: 'SCANNING', lastEvent: 'Tap card on glass to scan' }));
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
  }, [fireVfx, game, handleSummon, player, sendMsg]);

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
    setDuel(createInitialState(selectedGameId, selectedVariant));
    setView('arena');
  };

  const cycleMirror = () => {
    setMirrorMode((m) => (m === 'flip-y' ? 'flip-x' : m === 'flip-x' ? 'none' : 'flip-y'));
  };

  const enemyId: PlayerId = player === 'p1' ? 'p2' : 'p1';
  const myCard = duel.activeCard[player] ?? duel.activeCard[enemyId];

  if (view === 'lobby') {
    return (
      <main className="lobby">
        <section className="lobby-card">
          <div className="brand-row">
            <img src="/icon.svg" alt="" className="brand-mark" />
            <div>
              <h1 className="brand-title">TCGField</h1>
              <p className="brand-sub">Dual-phone eye-level Pepper&apos;s Ghost hologram arena</p>
            </div>
          </div>

          <div className="field-group">
            <span className="label">Select Game</span>
            <div className="game-grid">
              {BUILT_IN_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={selectedGameId === g.id ? 'game-tile active' : 'game-tile'}
                  onClick={() => {
                    setSelectedGameId(g.id);
                    setSelectedVariant(getDefaultVariant(g.id));
                  }}
                >
                  <strong>{g.name}</strong>
                  <span>
                    {g.startingLife} {g.lifeLabel} · {g.cardSource.type}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {game.lifeVariants && Object.keys(game.lifeVariants).length > 0 && (
            <div className="field-group">
              <span className="label">Mode / Variant</span>
              <div className="segmented">
                {Object.entries(game.lifeVariants).map(([key, total]) => (
                  <button
                    key={key}
                    type="button"
                    className={selectedVariant === key ? 'seg active' : 'seg'}
                    onClick={() => setSelectedVariant(key)}
                  >
                    {formatVariantLabel(key)} ({total})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="field-group">
            <span className="label">This Device&apos;s Seat</span>
            <div className="segmented">
              <button
                type="button"
                className={player === 'p1' ? 'seg active' : 'seg'}
                onClick={() => setPlayer('p1')}
              >
                Player 1 (Front Pane / Screen Down)
              </button>
              <button
                type="button"
                className={player === 'p2' ? 'seg active' : 'seg'}
                onClick={() => setPlayer('p2')}
              >
                Player 2 (Back Pane / Screen Down)
              </button>
            </div>
          </div>

          <div className="field-group">
            <span className="label">Sync Mode (Nearby Phones First)</span>
            <div className="segmented">
              <button
                type="button"
                className={syncMode === 'p2p' ? 'seg active' : 'seg'}
                onClick={() => setSyncMode('p2p')}
              >
                Direct P2P (No Server)
              </button>
              <button
                type="button"
                className={syncMode === 'local' ? 'seg active' : 'seg'}
                onClick={() => setSyncMode('local')}
              >
                2-Tab Local Test
              </button>
              <button
                type="button"
                className={syncMode === 'ws' ? 'seg active' : 'seg'}
                onClick={() => setSyncMode('ws')}
              >
                WebSocket / ESP32
              </button>
            </div>
          </div>

          <div className="row-gap wrap">
            <button type="button" className="btn btn-primary launch-btn grow" onClick={launchArena}>
              Launch Hologram Arena
            </button>
            <button type="button" className="btn" onClick={() => setLibraryOpen(true)}>
              Card Library ({libraryCount})
            </button>
          </div>

          <p className="muted-note">
            Tip: Set phone brightness to 100% before placing it in the bridge. Pure <code>#000000</code> pixels turn invisible on the 45° filmed glass.
          </p>
        </section>

        <LibraryDialog
          open={libraryOpen}
          onClose={() => setLibraryOpen(false)}
          activeGameId={selectedGameId}
          canSyncPeer={connectionStatus === 'connected'}
          listeningForNfcCardId={listeningNfcCardId}
          lastNfcNotice={lastNfcNotice}
          onRequestListenNfc={setListeningNfcCardId}
          onSyncPeer={(cards: LibraryCard[]) => sendMsg({ type: 'LIBRARY_SYNC', cards })}
          onSummonCard={(gameId, card) => {
            setSelectedGameId(gameId);
            setSelectedVariant(getDefaultVariant(gameId));
            setDuel({
              ...createInitialState(gameId, getDefaultVariant(gameId)),
              phase: 'SUMMONED',
              activeCard: { p1: player === 'p1' ? card : null, p2: player === 'p2' ? card : null },
              lastEvent: `${player.toUpperCase()} summoned ${card.name}`,
            });
            setView('arena');
          }}
          onLibraryChanged={() => void refreshLibraryCount()}
          refreshKey={libraryRefreshKey}
        />
      </main>
    );
  }

  return (
    <main className="arena">
      <HologramStage
        game={game}
        player={player}
        phase={duel.phase}
        activeCard={myCard}
        vfxEvent={vfxEvent}
        mirrorMode={mirrorMode}
        headOffset={parallaxOn ? headOffset : null}
      />

      {showScanFlash && <div className="scan-flash" aria-hidden="true" />}

      <div className="arena-hud">
        <div className="hud-top">
          <div className="life-pill">
            <div className="life-tag">
              YOU ({player.toUpperCase()}) · {game.lifeLabel}
            </div>
            <div className="life-val">{duel.life[player]}</div>
          </div>

          <div
            className={`phase-badge ${
              duel.phase === 'SCANNING' ? 'scanning' : duel.phase === 'ATTACKING' ? 'attacking' : ''
            }`}
          >
            {duel.phase}
          </div>

          <div className="life-pill enemy">
            <div className="life-tag">
              OPP ({enemyId.toUpperCase()}) · {game.lifeLabel}
            </div>
            <div className="life-val">{duel.life[enemyId]}</div>
          </div>
        </div>

        <div className="hud-bottom">
          <div className="card-readout">
            <div className="card-name">{myCard ? myCard.name : duel.lastEvent}</div>
            {myCard ? (
              <div className="stat-strip">
                {game.statFields.map((sf) => {
                  const val = myCard.stats[sf.key];
                  if (val === undefined || val === null || val === '') return null;
                  return (
                    <span key={sf.key}>
                      <strong>{sf.label}</strong> {String(val)}
                    </span>
                  );
                })}
              </div>
            ) : (
              voiceNote && <div className="muted-note">{voiceNote}</div>
            )}
          </div>

          <div className="control-dock">
            <button
              type="button"
              className={voiceOn ? 'btn btn-active' : 'btn'}
              disabled={!isVoiceSupported()}
              onClick={() => (voiceOn ? voiceRef.current?.stop() : voiceRef.current?.start())}
              title={isVoiceSupported() ? 'Toggle voice trigger listener' : 'Voice API unavailable in this browser'}
            >
              {voiceOn ? 'Mic ON' : 'Mic OFF'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setScanAutoTrigger(false);
                setScanOpen(true);
              }}
            >
              Scan
            </button>
            <button type="button" className="btn" onClick={() => setLibraryOpen(true)}>
              Library ({libraryCount})
            </button>
            <button
              type="button"
              className={parallaxOn ? 'btn btn-active' : 'btn'}
              onClick={() => void toggleParallax()}
              title="Experimental selfie-camera head-tracked window parallax"
            >
              {parallaxOn ? 'Parallax ON' : 'Parallax (Beta)'}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setActionsOpen(true)}>
              Actions
            </button>
            <button type="button" className="btn" onClick={() => setPairingOpen(true)}>
              <span className={`dot dot-${connectionStatus}`} style={{ display: 'inline-block', marginRight: 6 }} />
              Pair
            </button>
            <button type="button" className="btn" onClick={cycleMirror}>
              {mirrorMode === 'flip-y' ? 'Flip Y' : mirrorMode === 'flip-x' ? 'Flip X' : 'Flat'}
            </button>
            <button type="button" className="btn" onClick={() => void toggleFullscreen()}>
              Full
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setView('lobby')}>
              Exit
            </button>
          </div>
        </div>
      </div>

      <PairingDialog
        open={pairingOpen}
        onClose={() => setPairingOpen(false)}
        syncMode={syncMode}
        onSyncModeChange={setSyncMode}
        roomCode={roomCode}
        onRoomCodeChange={setRoomCode}
        wsUrl={wsUrl}
        onWsUrlChange={setWsUrl}
        connectionStatus={connectionStatus}
        statusDetail={statusDetail}
        onConnectLocal={connectLocal}
        onConnectWs={connectWs}
        onAttachP2P={attachP2P}
      />

      <ActionDialog
        open={actionsOpen}
        onClose={() => setActionsOpen(false)}
        game={game}
        player={player}
        onSummon={(p, c) => handleSummon(p, c)}
        onTriggerVfx={(kind) => fireVfx(kind, player)}
        onLifeDelta={(p, d) => handleLifeDelta(p, d)}
        onCustomSaved={() => {
          setGameVersion((v) => v + 1);
          void refreshLibraryCount();
        }}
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
