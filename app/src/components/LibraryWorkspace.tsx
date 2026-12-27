import { useCallback, useEffect, useMemo, useState } from 'react';
import { SFX_PRESETS, defaultSfxForKind, playActionSfx } from '../audio/sfx';
import { isStoredAssetUrl, saveLocalAsset } from '../library/assetStore';
import { refreshCardFromApi } from '../games/adapters';
import { getAllGames, getGameById, saveCustomCard } from '../games/registry';
import { VFX_PRESETS, defaultVfxPresetForKind } from '../hologram/vfxShaders';
import {
  bindOrRemapNfcUid,
  deleteLibraryCard,
  exportLibraryJson,
  importLibraryJson,
  listLibraryCards,
  removeNfcUid,
  toActiveCard,
  updateCardCategories,
  updateCardMediaAndEffects,
  upsertScannedCard,
} from '../library/cardLibrary';
import type {
  ActiveCard,
  CardEffectsMap,
  LibraryCard,
  Model3DConfig,
  SfxPresetId,
  VfxKind,
  VfxPresetId,
} from '../types';

const FX_ACTIONS: Array<{ id: VfxKind; label: string }> = [
  { id: 'summon', label: 'Summon' },
  { id: 'attack', label: 'Attack' },
  { id: 'defend', label: 'Defend' },
  { id: 'activate', label: 'Activate' },
  { id: 'counter', label: 'Counter' },
];

export interface LibraryWorkspaceProps {
  mode: 'page' | 'dialog';
  visible: boolean;
  activeGameId: string;
  canSyncPeer: boolean;
  listeningForNfcCardId: string | null;
  lastNfcNotice: string;
  onRequestListenNfc: (cardId: string | null) => void;
  onSyncPeer: (cards: LibraryCard[]) => void;
  onSummonCard: (gameId: string, card: ActiveCard) => void;
  onLibraryChanged: () => void;
  onAfterSummon?: () => void;
  onCloseDialog?: () => void;
  refreshKey: number;
}

interface NdefReadingEventLike {
  serialNumber?: string;
}

interface NdefReaderLike {
  scan(): Promise<void>;
  onreading: ((ev: NdefReadingEventLike) => void) | null;
}

type NdefReaderCtor = new () => NdefReaderLike;

export function LibraryWorkspace({
  mode,
  visible,
  activeGameId,
  canSyncPeer,
  listeningForNfcCardId,
  lastNfcNotice,
  onRequestListenNfc,
  onSyncPeer,
  onSummonCard,
  onLibraryChanged,
  onAfterSummon,
  onCloseDialog,
  refreshKey,
}: LibraryWorkspaceProps) {
  const [cards, setCards] = useState<LibraryCard[]>([]);
  const [gameFilter, setGameFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [nfcOnly, setNfcOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [uidDrafts, setUidDrafts] = useState<Record<string, string>>({});
  const [catDrafts, setCatDrafts] = useState<Record<string, string>>({});
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [fxActionTab, setFxActionTab] = useState<Record<string, VfxKind>>({});
  const [modelDrafts, setModelDrafts] = useState<Record<string, Model3DConfig>>({});
  const [effectsDrafts, setEffectsDrafts] = useState<Record<string, CardEffectsMap>>({});
  const [effectTextDrafts, setEffectTextDrafts] = useState<Record<string, string>>({});

  // Quick-add custom card state (shown on upright page mode)
  const allGames = getAllGames();
  const [newGameId, setNewGameId] = useState<string>(activeGameId || allGames[0].id);
  const [newName, setNewName] = useState('');
  const [newStat1, setNewStat1] = useState('40');
  const [newStat2, setNewStat2] = useState('25');
  const [newEffect, setNewEffect] = useState('');
  const [newUid, setNewUid] = useState('');
  const [newColor, setNewColor] = useState('#FF5422');

  useEffect(() => {
    if (activeGameId) setNewGameId(activeGameId);
  }, [activeGameId]);

  const loadCards = useCallback(async () => {
    const all = await listLibraryCards();
    setCards(all);
  }, []);

  useEffect(() => {
    if (visible) {
      void loadCards();
    }
  }, [loadCards, visible, refreshKey]);

  useEffect(() => {
    if (lastNfcNotice) setNotice(lastNfcNotice);
  }, [lastNfcNotice]);

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    for (const c of cards) {
      for (const cat of c.categories) set.add(cat);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [cards]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (gameFilter !== 'all' && c.gameId !== gameFilter) return false;
      if (categoryFilter !== 'all' && !c.categories.includes(categoryFilter)) return false;
      if (nfcOnly && c.nfcUids.length === 0) return false;
      if (q) {
        const hit =
          c.name.toLowerCase().includes(q) ||
          (c.type?.toLowerCase().includes(q) ?? false) ||
          (c.effect?.toLowerCase().includes(q) ?? false) ||
          c.categories.some((cat) => cat.toLowerCase().includes(q)) ||
          c.nfcUids.some((u) => u.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [cards, categoryFilter, gameFilter, nfcOnly, search]);

  const handleBindUid = async (card: LibraryCard, explicitUid?: string) => {
    const raw = (explicitUid ?? uidDrafts[card.id] ?? '').trim();
    if (!raw) return;
    const res = await bindOrRemapNfcUid(card.id, raw);
    if (!res) return;
    setUidDrafts((prev) => ({ ...prev, [card.id]: '' }));
    if (res.reassignedFrom) {
      setNotice(`Remapped ${raw.toUpperCase()} from "${res.reassignedFrom}" to "${card.name}".`);
    } else {
      setNotice(`Linked ${raw.toUpperCase()} to "${card.name}".`);
    }
    await loadCards();
    onLibraryChanged();
  };

  const handleRemoveUid = async (card: LibraryCard, uid: string) => {
    await removeNfcUid(card.id, uid);
    setNotice(`Removed NFC tag ${uid} from "${card.name}".`);
    await loadCards();
    onLibraryChanged();
  };

  const handleListenTap = async (card: LibraryCard) => {
    if (listeningForNfcCardId === card.id) {
      onRequestListenNfc(null);
      setNotice('Stopped listening for NFC tap.');
      return;
    }
    onRequestListenNfc(card.id);
    setNotice(`Listening for next NFC tap (ESP32 or phone) to bind to "${card.name}"...`);

    const NdefCtor = (window as unknown as { NDEFReader?: NdefReaderCtor }).NDEFReader;
    if (NdefCtor) {
      try {
        const reader = new NdefCtor();
        reader.onreading = (ev) => {
          if (ev.serialNumber) {
            onRequestListenNfc(null);
            void handleBindUid(card, ev.serialNumber);
          }
        };
        await reader.scan();
      } catch {
        // Fallback silently to incoming ESP32 NFC_TAP messages
      }
    }
  };

  const handleAddCategory = async (card: LibraryCard) => {
    const raw = (catDrafts[card.id] ?? '').trim();
    if (!raw) return;
    await updateCardCategories(card.id, [...card.categories, raw]);
    setCatDrafts((prev) => ({ ...prev, [card.id]: '' }));
    await loadCards();
    onLibraryChanged();
  };

  const handleRemoveCategory = async (card: LibraryCard, cat: string) => {
    await updateCardCategories(
      card.id,
      card.categories.filter((c) => c !== cat),
    );
    await loadCards();
    onLibraryChanged();
  };

  const handleRefreshApi = async (card: LibraryCard) => {
    setRefreshingId(card.id);
    try {
      const game = getGameById(card.gameId);
      const fresh = await refreshCardFromApi(game, card);
      if (fresh) {
        await upsertScannedCard(game, fresh, { incrementScan: false });
        setNotice(`Refreshed API data for "${card.name}".`);
        await loadCards();
        onLibraryChanged();
      } else {
        setNotice(`Could not reach API for "${card.name}". Kept cached data.`);
      }
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDelete = async (card: LibraryCard) => {
    await deleteLibraryCard(card.id);
    setNotice(`Removed "${card.name}" from your library.`);
    await loadCards();
    onLibraryChanged();
  };

  const getModelDraft = (card: LibraryCard): Model3DConfig =>
    modelDrafts[card.id] ?? card.model3d ?? { url: '', scale: 1, hologramTint: false, animations: {} };

  const patchModelDraft = (card: LibraryCard, patch: Partial<Model3DConfig>) => {
    const cur = getModelDraft(card);
    setModelDrafts((prev) => ({
      ...prev,
      [card.id]: { ...cur, ...patch },
    }));
  };

  const getEffectsDraft = (card: LibraryCard): CardEffectsMap =>
    effectsDrafts[card.id] ?? card.effects ?? {};

  const patchActionEffect = (
    card: LibraryCard,
    action: VfxKind,
    patch: { vfx?: VfxPresetId; color?: string; sfx?: SfxPresetId; customAudioUrl?: string },
  ) => {
    const cur = getEffectsDraft(card);
    setEffectsDrafts((prev) => ({
      ...prev,
      [card.id]: {
        ...cur,
        [action]: { ...(cur[action] ?? {}), ...patch },
      },
    }));
  };

  const handleSaveFxAndModel = async (card: LibraryCard) => {
    const m = getModelDraft(card);
    const fx = getEffectsDraft(card);
    const effectText =
      effectTextDrafts[card.id] !== undefined ? effectTextDrafts[card.id] : card.effect;
    await updateCardMediaAndEffects(card.id, {
      model3d: m.url.trim() ? { ...m, url: m.url.trim() } : undefined,
      effects: fx,
      effect: effectText?.trim() || undefined,
    });
    setNotice(`Saved description, 3D model & FX/sound for "${card.name}".`);
    await loadCards();
    onLibraryChanged();
  };

  const handlePickGlbFile = async (card: LibraryCard, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const assetUri = await saveLocalAsset(file, 'model3d');
    patchModelDraft(card, { url: assetUri });
    setNotice(
      `Stored "${file.name}" offline in IndexedDB — click Save Description / 3D / FX to keep it across reloads.`,
    );
  };

  const handlePickAudioFile = async (
    card: LibraryCard,
    action: VfxKind,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const assetUri = await saveLocalAsset(file, 'audio');
    patchActionEffect(card, action, { customAudioUrl: assetUri });
    setNotice(
      `Stored audio "${file.name}" offline for ${action.toUpperCase()} — click Save Description / 3D / FX.`,
    );
  };

  const handleExport = async () => {
    const json = await exportLibraryJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tcgfield-library-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${cards.length} card(s) to JSON backup.`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importLibraryJson(text);
      setNotice(`Imported library backup (+${res.added} new, ${res.updated} merged).`);
      await loadCards();
      onLibraryChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to import JSON.');
    }
  };

  const handleQuickAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const targetGame = getGameById(newGameId);
    const firstStat = targetGame.statFields[0]?.key ?? 'power';
    const secondStat = targetGame.statFields[1]?.key ?? 'shield';
    const id = `custom-${newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const cardDef = {
      id,
      nfcUid: newUid.trim().toUpperCase() || undefined,
      name: newName.trim(),
      type: 'Custom Card',
      stats: {
        [firstStat]: Number.isNaN(Number(newStat1)) ? newStat1 : Number(newStat1),
        [secondStat]: Number.isNaN(Number(newStat2)) ? newStat2 : Number(newStat2),
      },
      effect: newEffect.trim() || undefined,
      ledColor: newColor,
    };
    saveCustomCard(targetGame.id, cardDef);
    await upsertScannedCard(
      targetGame,
      {
        id: cardDef.id,
        name: cardDef.name,
        type: cardDef.type,
        stats: cardDef.stats,
        effect: cardDef.effect,
        accentColor: cardDef.ledColor,
        nfcUid: cardDef.nfcUid,
        source: 'custom',
      },
      { nfcUid: cardDef.nfcUid, incrementScan: false },
    );
    setNewName('');
    setNewEffect('');
    setNewUid('');
    setNotice(`Added "${cardDef.name}" to ${targetGame.name} library.`);
    await loadCards();
    onLibraryChanged();
  };

  const gameName = (id: string) => allGames.find((g) => g.id === id)?.name ?? id;
  const nfcCount = cards.filter((c) => c.nfcUids.length > 0).length;
  const newGameObj = getGameById(newGameId);

  return (
    <div className={mode === 'page' ? 'rack-panel library-page-shell' : 'stack'}>
      <div className={mode === 'page' ? 'rack-head' : 'dialog-header'}>
        <div className="row-gap wrap">
          {mode === 'page' ? (
            <>
              <span className="rack-index">02 // CARD LIBRARY &amp; NFC TAGS</span>
              <span className="rack-meta">
                {cards.length} SAVED · {nfcCount} NFC LINKED
              </span>
            </>
          ) : (
            <h1 id="library-title">Card Library ({cards.length})</h1>
          )}
          {gameFilter === 'all' && activeGameId && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setGameFilter(activeGameId)}
            >
              Active: {gameName(activeGameId)}
            </button>
          )}
        </div>
        <div className="row-gap wrap">
          <button
            type="button"
            className="btn btn-sm"
            disabled={!canSyncPeer || cards.length === 0}
            title={canSyncPeer ? 'Push library to paired phone' : 'Pair a second phone to sync'}
            onClick={() => {
              onSyncPeer(cards);
              setNotice(`Sent ${cards.length} card(s) to paired device.`);
            }}
          >
            Sync Peer
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void handleExport()}>
            Export JSON
          </button>
          <label className="btn btn-sm file-btn">
            Import
            <input type="file" accept="application/json" hidden onChange={(e) => void handleImport(e)} />
          </label>
          {mode === 'dialog' && (
            <form method="dialog">
              <button
                type="submit"
                className="btn btn-ghost"
                autoFocus
                onClick={() => onCloseDialog?.()}
              >
                Close
              </button>
            </form>
          )}
        </div>
      </div>

      {notice && <p className="muted-note">{notice}</p>}

      {mode === 'page' && (
        <details className="fx-details quick-add-drawer">
          <summary className="fx-summary">+ New Custom Card (Pre-Build &amp; Bind NFC Outside Holder)</summary>
          <form className="fx-body stack" onSubmit={(e) => void handleQuickAddCustom(e)}>
            <div className="row-gap wrap">
              <select
                className="select-input"
                aria-label="Target game for custom card"
                value={newGameId}
                onChange={(e) => setNewGameId(e.target.value)}
              >
                {allGames.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                className="text-input grow"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Card name (e.g. Ember Hound)"
              />
              <input
                type="color"
                className="color-input"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                aria-label="Accent color"
              />
            </div>
            <div className="row-gap wrap">
              <input
                type="text"
                className="text-input grow"
                value={newStat1}
                onChange={(e) => setNewStat1(e.target.value)}
                placeholder={newGameObj.statFields[0]?.label ?? 'Stat 1'}
              />
              <input
                type="text"
                className="text-input grow"
                value={newStat2}
                onChange={(e) => setNewStat2(e.target.value)}
                placeholder={newGameObj.statFields[1]?.label ?? 'Stat 2'}
              />
              <input
                type="text"
                className="text-input grow"
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                placeholder="Optional NFC UID (04:AA:BB:...)"
              />
            </div>
            <textarea
              className="code-box"
              rows={2}
              value={newEffect}
              onChange={(e) => setNewEffect(e.target.value)}
              placeholder="Card description, keywords (Flying, Piercing, deal 3 damage), and trigger notes..."
              aria-label="New card description"
            />
            <div className="row-gap">
              <button type="submit" className="btn btn-primary" disabled={!newName.trim()}>
                Save Custom Card
              </button>
            </div>
          </form>
        </details>
      )}

      <div className={mode === 'page' ? 'stack' : 'dialog-section stack'}>
        <div className="segmented">
          <button
            type="button"
            className={gameFilter === 'all' ? 'seg active' : 'seg'}
            onClick={() => setGameFilter('all')}
          >
            All Games
          </button>
          {allGames.map((g) => (
            <button
              key={g.id}
              type="button"
              className={gameFilter === g.id ? 'seg active' : 'seg'}
              onClick={() => setGameFilter(g.id)}
            >
              {g.name}
            </button>
          ))}
        </div>

        <div className="row-gap wrap">
          <input
            type="search"
            className="text-input grow"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cards, descriptions, categories, or NFC UIDs..."
            aria-label="Search card library"
          />
          <label className="check-inline">
            <input
              type="checkbox"
              checked={nfcOnly}
              onChange={(e) => setNfcOnly(e.target.checked)}
            />
            <span>NFC Only</span>
          </label>
        </div>

        {allCategories.length > 0 && (
          <div className="chip-row">
            <button
              type="button"
              className={categoryFilter === 'all' ? 'chip chip-active' : 'chip'}
              onClick={() => setCategoryFilter('all')}
            >
              All Categories
            </button>
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={categoryFilter === cat ? 'chip chip-active' : 'chip'}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className={
          mode === 'page'
            ? 'library-grid-page'
            : 'dialog-section library-list'
        }
      >
        {filtered.length === 0 ? (
          <p className="muted-note">
            No cards match yet. Every card you scan, summon, or tap with NFC is automatically saved here for quick offline lookup and NFC remapping.
          </p>
        ) : (
          filtered.map((card) => {
            const thumb = card.imageUrl ?? card.scanThumbUrl;
            const canRefresh =
              card.apiSource === 'ygoprodeck' ||
              card.apiSource === 'scryfall' ||
              card.apiSource === 'pokemontcg';
            const isListening = listeningForNfcCardId === card.id;
            const statPreview = Object.entries(card.stats)
              .slice(0, 4)
              .map(([k, v]) => `${k.toUpperCase()} ${v}`)
              .join(' · ');

            return (
              <article key={card.id} className="lib-card">
                <div className="lib-card-top">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt=""
                      className={mode === 'page' ? 'lib-thumb lib-thumb-lg' : 'lib-thumb'}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div
                      className={
                        mode === 'page'
                          ? 'lib-thumb lib-thumb-lg lib-thumb-empty'
                          : 'lib-thumb lib-thumb-empty'
                      }
                      style={{ borderColor: card.accentColor ?? 'var(--border-hard)' }}
                    >
                      {card.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="stack grow" style={{ gap: 4 }}>
                    <div className="row-between wrap">
                      <strong className="lib-name">{card.name}</strong>
                      <div className="row-gap" style={{ gap: 4 }}>
                        {card.nfcUids.length > 0 && (
                          <span className="badge badge-ok">NFC {card.nfcUids.length}</span>
                        )}
                        <span className="badge">{gameName(card.gameId)}</span>
                      </div>
                    </div>
                    <div className="lib-meta">
                      <span>{card.source === 'api' ? `API: ${card.apiSource}` : card.source}</span>
                      <span>Scanned {card.scanCount}×</span>
                      {statPreview && <span>{statPreview}</span>}
                    </div>
                    {card.effect && <p className="lib-effect-preview">{card.effect}</p>}

                    <div className="chip-row">
                      {card.categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className="chip"
                          title={`Remove category "${cat}"`}
                          onClick={() => void handleRemoveCategory(card, cat)}
                        >
                          {cat} ×
                        </button>
                      ))}
                      <form
                        className="inline-add"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleAddCategory(card);
                        }}
                      >
                        <input
                          type="text"
                          className="mini-input"
                          value={catDrafts[card.id] ?? ''}
                          onChange={(e) =>
                            setCatDrafts((prev) => ({ ...prev, [card.id]: e.target.value }))
                          }
                          placeholder="+ category"
                          aria-label={`Add category to ${card.name}`}
                        />
                      </form>
                    </div>
                  </div>
                </div>

                <div className="lib-nfc-row">
                  <div className="chip-row grow">
                    <span className="label" style={{ alignSelf: 'center' }}>
                      NFC:
                    </span>
                    {card.nfcUids.length === 0 ? (
                      <span className="muted-note">Unlinked</span>
                    ) : (
                      card.nfcUids.map((uid) => (
                        <button
                          key={uid}
                          type="button"
                          className="chip chip-nfc"
                          title="Click to unlink NFC tag"
                          onClick={() => void handleRemoveUid(card, uid)}
                        >
                          {uid} ×
                        </button>
                      ))
                    )}
                  </div>
                  <div className="row-gap wrap">
                    <input
                      type="text"
                      className="mini-input uid-input"
                      value={uidDrafts[card.id] ?? ''}
                      onChange={(e) =>
                        setUidDrafts((prev) => ({ ...prev, [card.id]: e.target.value }))
                      }
                      placeholder="04:AA:BB:..."
                      aria-label={`NFC UID for ${card.name}`}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!(uidDrafts[card.id] ?? '').trim()}
                      onClick={() => void handleBindUid(card)}
                    >
                      Pair / Remap
                    </button>
                    <button
                      type="button"
                      className={isListening ? 'btn btn-sm btn-active' : 'btn btn-sm'}
                      onClick={() => void handleListenTap(card)}
                    >
                      {isListening ? 'Listening...' : 'Listen Tap'}
                    </button>
                  </div>
                </div>

                <div className="row-between wrap">
                  <div className="row-gap wrap">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onSummonCard(card.gameId, toActiveCard(card));
                        onAfterSummon?.();
                      }}
                    >
                      {mode === 'page' ? 'Summon in Arena' : 'Summon'}
                    </button>
                    {canRefresh && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={refreshingId === card.id}
                        onClick={() => void handleRefreshApi(card)}
                      >
                        {refreshingId === card.id ? '...' : 'Refresh API'}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => void handleDelete(card)}
                  >
                    Delete
                  </button>
                </div>

                <details className="fx-details">
                  <summary className="fx-summary">
                    Description, 3D Model (.glb) &amp; Custom FX / Sound
                    {card.model3d?.url ? ' · [3D]' : ''}
                    {card.effects && Object.keys(card.effects).length > 0 ? ' · [FX]' : ''}
                  </summary>
                  {(() => {
                    const md = getModelDraft(card);
                    const fx = getEffectsDraft(card);
                    const activeAct = fxActionTab[card.id] ?? 'attack';
                    const actOverride = fx[activeAct] ?? {};
                    const descDraft =
                      effectTextDrafts[card.id] !== undefined
                        ? effectTextDrafts[card.id]
                        : (card.effect ?? '');
                    return (
                      <div className="fx-body stack">
                        <span className="label">Card Description / Effect Text</span>
                        <textarea
                          className="code-box"
                          rows={3}
                          value={descDraft}
                          onChange={(e) =>
                            setEffectTextDrafts((prev) => ({ ...prev, [card.id]: e.target.value }))
                          }
                          placeholder="Write card attacks, triggers, keywords (e.g. Flying, Piercing, deal 3 damage)..."
                          aria-label={`Card description for ${card.name}`}
                        />
                        <span className="label">3D Model &amp; Animation Clips (Optional)</span>
                        <div className="row-gap wrap">
                          <input
                            type="text"
                            className="text-input grow"
                            value={md.url}
                            onChange={(e) => patchModelDraft(card, { url: e.target.value })}
                            placeholder="https://.../*.glb or load offline file"
                          />
                          <label className="btn btn-sm file-btn">
                            Load .glb
                            <input
                              type="file"
                              accept=".glb,.gltf"
                              hidden
                              onChange={(e) => void handlePickGlbFile(card, e)}
                            />
                          </label>
                        </div>
                        {isStoredAssetUrl(md.url) && (
                          <span className="badge badge-ok">Stored Offline (IndexedDB)</span>
                        )}
                        <div className="row-gap wrap">
                          <label className="check-inline">
                            <span>Scale</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0.1"
                              max="5"
                              className="mini-input"
                              style={{ width: 64 }}
                              value={md.scale ?? 1}
                              onChange={(e) =>
                                patchModelDraft(card, { scale: Number(e.target.value) || 1 })
                              }
                            />
                          </label>
                          <label className="check-inline">
                            <input
                              type="checkbox"
                              checked={Boolean(md.hologramTint)}
                              onChange={(e) =>
                                patchModelDraft(card, { hologramTint: e.target.checked })
                              }
                            />
                            <span>Hologram Tint</span>
                          </label>
                        </div>
                        <div className="fx-grid">
                          {(['idle', 'summon', 'attack', 'defend', 'activate'] as const).map(
                            (clipKey) => (
                              <input
                                key={clipKey}
                                type="text"
                                className="mini-input"
                                style={{ width: '100%' }}
                                placeholder={`${clipKey} clip`}
                                value={md.animations?.[clipKey] ?? ''}
                                onChange={(e) =>
                                  patchModelDraft(card, {
                                    animations: {
                                      ...(md.animations ?? {}),
                                      [clipKey]: e.target.value || undefined,
                                    },
                                  })
                                }
                              />
                            ),
                          )}
                        </div>

                        <span className="label" style={{ marginTop: 4 }}>
                          Custom Effects &amp; Sound by Action
                        </span>
                        <div className="chip-row">
                          {FX_ACTIONS.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              className={activeAct === a.id ? 'chip chip-active' : 'chip'}
                              onClick={() =>
                                setFxActionTab((prev) => ({ ...prev, [card.id]: a.id }))
                              }
                            >
                              {a.label}
                            </button>
                          ))}
                        </div>
                        <div className="row-gap wrap">
                          <select
                            className="select-input grow"
                            aria-label="VFX preset"
                            value={actOverride.vfx ?? defaultVfxPresetForKind(activeAct)}
                            onChange={(e) =>
                              patchActionEffect(card, activeAct, {
                                vfx: e.target.value as VfxPresetId,
                              })
                            }
                          >
                            {VFX_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                VFX: {p.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="color"
                            className="color-input"
                            aria-label="Action VFX color"
                            value={actOverride.color ?? card.accentColor ?? '#D94318'}
                            onChange={(e) =>
                              patchActionEffect(card, activeAct, { color: e.target.value })
                            }
                          />
                        </div>
                        <div className="row-gap wrap">
                          <select
                            className="select-input grow"
                            aria-label="SFX preset"
                            value={actOverride.sfx ?? defaultSfxForKind(activeAct)}
                            onChange={(e) =>
                              patchActionEffect(card, activeAct, {
                                sfx: e.target.value as SfxPresetId,
                              })
                            }
                          >
                            {SFX_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                SFX: {p.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => playActionSfx(activeAct, actOverride)}
                          >
                            Test Sound
                          </button>
                        </div>
                        <div className="row-gap wrap">
                          <input
                            type="text"
                            className="text-input grow"
                            placeholder="Optional custom audio URL (.mp3/.wav/.ogg)"
                            value={actOverride.customAudioUrl ?? ''}
                            onChange={(e) =>
                              patchActionEffect(card, activeAct, {
                                customAudioUrl: e.target.value || undefined,
                              })
                            }
                          />
                          <label className="btn btn-sm file-btn">
                            Load Audio
                            <input
                              type="file"
                              accept="audio/*"
                              hidden
                              onChange={(e) => void handlePickAudioFile(card, activeAct, e)}
                            />
                          </label>
                        </div>
                        {isStoredAssetUrl(actOverride.customAudioUrl) && (
                          <span className="badge badge-ok">Audio Stored Offline (IndexedDB)</span>
                        )}
                        <div className="row-gap">
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => void handleSaveFxAndModel(card)}
                          >
                            Save Description / 3D / FX
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </details>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
