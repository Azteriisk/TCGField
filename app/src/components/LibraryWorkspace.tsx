import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SFX_PRESETS, defaultSfxForKind, playActionSfx, playKeyClick, playSummon } from '../audio/sfx';
import {
  CATALOG_PAGE_SIZE,
  MTG_CMCS,
  MTG_COLORS,
  MTG_CREATURE_TYPES,
  MTG_RARITIES,
  MTG_SORTS,
  MTG_TYPES,
  PC_SUITS,
  PKMN_SORTS,
  PKMN_SUBTYPES,
  PKMN_SUPERTYPES,
  PKMN_TYPES,
  YGO_ATTRIBUTES,
  YGO_LEVELS,
  YGO_RACES,
  YGO_SORTS,
  YGO_TYPES,
  createDefaultCatalogFilters,
  fetchCatalogPage,
  type CatalogFilters,
} from '../games/catalog';
import {
  DEFAULT_PLAYING_CARD_THEME,
  PLAYING_CARD_THEMES,
  isLightHex,
  resolvePlayingCardSuitInk,
  type PlayingCardTheme,
} from '../games/playingCardTheme';
import { refreshCardFromApi, lookupCard } from '../games/adapters';
import { getAllGames, getGameById, saveCustomCard } from '../games/registry';
import { VFX_PRESETS, defaultVfxPresetForKind } from '../hologram/vfxShaders';
import { isStoredAssetUrl, saveLocalAsset } from '../library/assetStore';
import {
  bindOrRemapNfcUid,
  deleteLibraryCard,
  exportLibraryJson,
  findLibraryCardByNfcUid,
  importLibraryJson,
  listLibraryCards,
  normalizeNfcUid,
  removeNfcUid,
  toActiveCard,
  updateCardCategories,
  updateCardMediaAndEffects,
  upsertScannedCard,
} from '../library/cardLibrary';
import { parseDecklist } from '../library/deckImport';
import {
  buildOwnedLookup,
  createVirtualDeck,
  defaultMaxCopiesForGame,
  deleteVirtualDeck,
  duplicateVirtualDeck,
  exportDeckJson,
  findOwnedLibraryCard,
  getDeckSummary,
  listVirtualDecks,
  saveVirtualDeck,
  toVirtualDeckEntry,
  upsertDeckEntryCount,
} from '../library/deckStore';
import {
  STARTER_PRECON_DECKS,
  validateVirtualDeck,
} from '../library/starterDecks';
import type {
  ActiveCard,
  CardEffectsMap,
  CatalogCard,
  LibraryCard,
  Model3DConfig,
  SfxPresetId,
  VfxKind,
  VfxPresetId,
  VirtualDeck,
  VirtualDeckEntry,
} from '../types';
import { CardDetailDialog, type InspectableCard } from './CardDetailDialog';
import { NfcOwnedBadge, NfcOwnedPill } from './NfcOwnedBadge';

const FX_ACTIONS: Array<{ id: VfxKind; label: string }> = [
  { id: 'summon', label: 'Summon' },
  { id: 'attack', label: 'Attack' },
  { id: 'defend', label: 'Defend' },
  { id: 'activate', label: 'Activate' },
  { id: 'counter', label: 'Counter' },
];

type LibrarySubTab = 'collection' | 'catalog' | 'decks';

export interface LibraryWorkspaceProps {
  mode: 'page' | 'dialog';
  visible: boolean;
  activeGameId: string;
  activeDeckId?: string | null;
  initialSubTab?: LibrarySubTab;
  initialCatalogGameId?: string | null;
  playingCardTheme?: PlayingCardTheme;
  onPlayingCardThemeChange?: (next: PlayingCardTheme) => void;
  canSyncPeer: boolean;
  listeningForNfcCardId: string | null;
  lastNfcNotice: string;
  lastTappedUid?: { uid: string; ts: number } | null;
  onRequestListenNfc: (cardId: string | null) => void;
  onSyncPeer: (cards: LibraryCard[]) => void;
  onSummonCard: (gameId: string, card: ActiveCard) => void;
  onPlayVirtualDeck?: (deck: VirtualDeck) => void;
  onDecksChanged?: () => void;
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
  activeDeckId = null,
  initialSubTab = 'collection',
  initialCatalogGameId = null,
  playingCardTheme = DEFAULT_PLAYING_CARD_THEME,
  onPlayingCardThemeChange,
  canSyncPeer,
  listeningForNfcCardId,
  lastNfcNotice,
  lastTappedUid = null,
  onRequestListenNfc,
  onSyncPeer,
  onSummonCard,
  onPlayVirtualDeck,
  onDecksChanged,
  onLibraryChanged,
  onAfterSummon,
  onCloseDialog,
  refreshKey,
}: LibraryWorkspaceProps) {
  const allGames = getAllGames();
  const deckBuildableGames = useMemo(
    () => allGames.filter((g) => g.cardSource.type !== 'playing-cards'),
    [allGames],
  );
  const [subTab, setSubTab] = useState<LibrarySubTab>(initialSubTab);
  const tabRefs = useRef<Record<LibrarySubTab, HTMLButtonElement | null>>({
    collection: null,
    catalog: null,
    decks: null,
  });

  // Collection state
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

  // Quick-add custom card state
  const [newGameId, setNewGameId] = useState<string>(activeGameId || allGames[0].id);
  const [newName, setNewName] = useState('');
  const [newStat1, setNewStat1] = useState('40');
  const [newStat2, setNewStat2] = useState('25');
  const [newEffect, setNewEffect] = useState('');
  const [newUid, setNewUid] = useState('');
  const [newColor, setNewColor] = useState('#FF5422');

  // Integrated Batch NFC Tag Station state
  const [stationUid, setStationUid] = useState('');
  const [stationQuery, setStationQuery] = useState('');
  const [stationGameId, setStationGameId] = useState<string>(activeGameId || allGames[0].id);
  const [stationExisting, setStationExisting] = useState<string | null>(null);
  const [stationBusy, setStationBusy] = useState(false);
  const [stationListening, setStationListening] = useState(false);
  const [batchKeepArmed, setBatchKeepArmed] = useState(true);

  // Decklist Import (.ydk / text) & Rapid NFC Sweep state
  const [deckGameId, setDeckGameId] = useState<string>(activeGameId || allGames[0].id);
  const [deckTag, setDeckTag] = useState('');
  const [deckText, setDeckText] = useState('');
  const [deckBusy, setDeckBusy] = useState(false);
  const [deckProgress, setDeckProgress] = useState('');
  const [sweepActive, setSweepActive] = useState(false);
  const [sweepSkippedIds, setSweepSkippedIds] = useState<string[]>([]);
  const [sweepHandledTs, setSweepHandledTs] = useState<number>(0);

  // Virtual Decks state
  const [decks, setDecks] = useState<VirtualDeck[]>([]);
  const [builderDeckId, setBuilderDeckId] = useState<string | null>(activeDeckId);
  const [newDeckName, setNewDeckName] = useState('');
  const [newDeckGameId, setNewDeckGameId] = useState<string>(activeGameId || allGames[0].id);
  const [newDeckPaste, setNewDeckPaste] = useState('');
  const [newDeckBusy, setNewDeckBusy] = useState(false);
  const [deckEditName, setDeckEditName] = useState('');
  const [deckEditDesc, setDeckEditDesc] = useState('');
  const [preconFilter, setPreconFilter] = useState<string>('all');
  const [inspectedCard, setInspectedCard] = useState<InspectableCard | null>(null);

  // All Cards Catalog state (rate-limited, viewport-gated)
  const [catalogGameId, setCatalogGameId] = useState<string>(activeGameId || allGames[0].id);
  const catalogGame = useMemo(() => getGameById(catalogGameId), [catalogGameId]);
  const [catalogFilters, setCatalogFilters] = useState<CatalogFilters>(() =>
    createDefaultCatalogFilters(getGameById(activeGameId || allGames[0].id).cardSource.type),
  );
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [catalogOwnedOnly, setCatalogOwnedOnly] = useState(false);
  const [catalogItems, setCatalogItems] = useState<CatalogCard[]>([]);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotal, setCatalogTotal] = useState<number | null>(null);
  const [catalogHasMore, setCatalogHasMore] = useState(false);
  const [catalogNote, setCatalogNote] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const catalogAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (visible) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab, visible]);

  useEffect(() => {
    if (visible && initialCatalogGameId) {
      setCatalogGameId(initialCatalogGameId);
      setCatalogFilters(createDefaultCatalogFilters(getGameById(initialCatalogGameId).cardSource.type));
    }
  }, [initialCatalogGameId, visible]);

  useEffect(() => {
    if (activeDeckId) setBuilderDeckId(activeDeckId);
  }, [activeDeckId]);

  useEffect(() => {
    if (activeGameId) {
      setNewGameId(activeGameId);
      setStationGameId(activeGameId);
      setDeckGameId(activeGameId);
      const activeObj = getGameById(activeGameId);
      if (activeObj.cardSource.type !== 'playing-cards') {
        setNewDeckGameId(activeGameId);
      }
    }
  }, [activeGameId]);

  // Debounce catalog search query (400 ms) so typing never spams upstream APIs
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(catalogFilters.query);
    }, 400);
    return () => window.clearTimeout(t);
  }, [catalogFilters.query]);

  const effectiveFilters = useMemo<CatalogFilters>(
    () => ({ ...catalogFilters, query: debouncedQuery }),
    [catalogFilters, debouncedQuery],
  );

  const loadCards = useCallback(async () => {
    const all = await listLibraryCards();
    setCards(all);
  }, []);

  const loadDecks = useCallback(async () => {
    const all = await listVirtualDecks();
    setDecks(all);
  }, []);

  useEffect(() => {
    if (visible) {
      void Promise.all([loadCards(), loadDecks()]);
    }
  }, [loadCards, loadDecks, visible, refreshKey]);

  useEffect(() => {
    if (lastNfcNotice) setNotice(lastNfcNotice);
  }, [lastNfcNotice]);

  // NFC ownership lookup (indexes ONLY cards with >= 1 bound NFC tag)
  const ownedLookup = useMemo(() => buildOwnedLookup(cards), [cards]);

  const savedCardIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of cards) {
      set.add(c.id);
      if (c.externalCardId) set.add(`${c.gameId}:${c.externalCardId}`);
    }
    return set;
  }, [cards]);

  const builderDeck = useMemo(
    () => decks.find((d) => d.id === builderDeckId) ?? null,
    [builderDeckId, decks],
  );

  useEffect(() => {
    if (builderDeck) {
      setDeckEditName(builderDeck.name);
      setDeckEditDesc(builderDeck.description ?? '');
    }
  }, [builderDeck]);

  const matchingCatalogDecks = useMemo(
    () => decks.filter((d) => d.gameId === catalogGameId),
    [catalogGameId, decks],
  );

  const activeCatalogDeck = useMemo(() => {
    if (builderDeck && builderDeck.gameId === catalogGameId) return builderDeck;
    return matchingCatalogDecks[0] ?? null;
  }, [builderDeck, catalogGameId, matchingCatalogDecks]);

  // Map entry key -> count in active deck for fast copy-count chips
  const deckEntryCounts = useCallback(
    (deck: VirtualDeck | null, gameId: string, cardId: string, name: string): number => {
      if (!deck || deck.gameId !== gameId) return 0;
      const canon = cardId.startsWith(`${gameId}:`) ? cardId : `${gameId}:${cardId}`;
      const ext = cardId.startsWith(`${gameId}:`) ? cardId.slice(gameId.length + 1) : cardId;
      const hit = deck.entries.find(
        (e) =>
          e.cardId === canon ||
          (e.externalCardId === ext && e.name.toLowerCase() === name.trim().toLowerCase()),
      );
      return hit?.count ?? 0;
    },
    [],
  );

  // Switch catalog game resets filters cleanly to that game's defaults
  const handleSelectCatalogGame = (nextGameId: string) => {
    playKeyClick();
    setCatalogGameId(nextGameId);
    setCatalogFilters(createDefaultCatalogFilters(getGameById(nextGameId).cardSource.type));
    setDebouncedQuery('');
    setCatalogItems([]);
    setCatalogPage(1);
    setCatalogTotal(null);
    setCatalogHasMore(false);
    setCatalogNote('');
    setCatalogError('');
  };

  // Fetch a single page of catalog cards (only when visible & on ALL CARDS tab)
  const runCatalogFetch = useCallback(
    async (pageNum: number, append: boolean) => {
      if (!visible || subTab !== 'catalog') return;
      if (catalogOwnedOnly) {
        // Zero network calls when viewing NFC-owned filter!
        setCatalogError('');
        setCatalogNote('Showing your NFC-verified owned cards.');
        setCatalogHasMore(false);
        return;
      }
      catalogAbortRef.current?.abort();
      const controller = new AbortController();
      catalogAbortRef.current = controller;
      setCatalogLoading(true);
      setCatalogError('');
      try {
        const res = await fetchCatalogPage(catalogGame, effectiveFilters, pageNum, controller.signal);
        if (controller.signal.aborted) return;
        setCatalogItems((prev) => {
          if (!append) return res.cards;
          const seen = new Set(prev.map((c) => `${c.gameId}:${c.id}`));
          return [...prev, ...res.cards.filter((c) => !seen.has(`${c.gameId}:${c.id}`))];
        });
        setCatalogPage(pageNum);
        setCatalogTotal(res.total);
        setCatalogHasMore(res.hasMore);
        setCatalogNote(res.note ?? '');
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setCatalogError(err instanceof Error ? err.message : 'Failed to load catalog page.');
      } finally {
        if (catalogAbortRef.current === controller) {
          setCatalogLoading(false);
        }
      }
    },
    [catalogGame, catalogOwnedOnly, effectiveFilters, subTab, visible],
  );

  // Trigger page 1 on tab open / game switch / filter change
  useEffect(() => {
    if (!visible || subTab !== 'catalog') return;
    void runCatalogFetch(1, false);
    return () => {
      catalogAbortRef.current?.abort();
    };
  }, [runCatalogFetch, subTab, visible]);

  // Viewport-gated infinite pagination sentinel (only loads next 24 when scrolled into view)
  useEffect(() => {
    if (!visible || subTab !== 'catalog' || catalogOwnedOnly || !catalogHasMore || catalogLoading) {
      return;
    }
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !catalogLoading && catalogHasMore) {
          void runCatalogFetch(catalogPage + 1, true);
        }
      },
      { rootMargin: '240px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [catalogHasMore, catalogLoading, catalogOwnedOnly, catalogPage, runCatalogFetch, subTab, visible]);

  const displayedCatalogCards = useMemo<CatalogCard[]>(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (catalogOwnedOnly) {
      return cards
        .filter((c) => c.gameId === catalogGameId && c.nfcUids.length > 0)
        .filter((c) => {
          if (!q) return true;
          return (
            c.name.toLowerCase().includes(q) ||
            (c.type?.toLowerCase().includes(q) ?? false) ||
            (c.effect?.toLowerCase().includes(q) ?? false)
          );
        })
        .map((c) => ({
          ...toActiveCard(c),
          gameId: c.gameId,
          thumbUrl: c.imageUrl ?? c.scanThumbUrl,
          setLabel: c.categories[0] ?? 'NFC Owned',
        }));
    }
    if (catalogGame.cardSource.type === 'custom') {
      const seen = new Set(catalogItems.map((c) => c.name.trim().toLowerCase()));
      const extras: CatalogCard[] = cards
        .filter((c) => c.gameId === catalogGameId && !seen.has(c.name.trim().toLowerCase()))
        .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.effect?.toLowerCase().includes(q) ?? false))
        .map((c) => ({
          ...toActiveCard(c),
          gameId: c.gameId,
          thumbUrl: c.imageUrl ?? c.scanThumbUrl,
          setLabel: 'Custom',
        }));
      return [...catalogItems, ...extras];
    }
    return catalogItems;
  }, [cards, catalogGame.cardSource.type, catalogGameId, catalogItems, catalogOwnedOnly, debouncedQuery]);

  const isPlayingCardsCatalog = catalogGame.cardSource.type === 'playing-cards';

  const patchPlayingCardTheme = (patch: Partial<PlayingCardTheme>) => {
    onPlayingCardThemeChange?.({
      ...playingCardTheme,
      ...patch,
      id: patch.id ?? 'custom',
      name: patch.name ?? 'Custom Palette',
    });
  };

  // Add/update card copy count inside a virtual deck (creates deck automatically if none exists!)
  const handleAdjustDeckCard = async (
    gameId: string,
    card: ActiveCard,
    delta: number,
    thumbUrl?: string,
    explicitDeck?: VirtualDeck | null,
  ) => {
    let targetDeck = explicitDeck ?? (builderDeck?.gameId === gameId ? builderDeck : null);
    if (!targetDeck) {
      targetDeck = decks.find((d) => d.gameId === gameId) ?? null;
    }
    if (!targetDeck) {
      if (delta <= 0) return;
      targetDeck = await createVirtualDeck(gameId, `${getGameById(gameId).name} Deck`);
      setBuilderDeckId(targetDeck.id);
    }
    const entryBase = toVirtualDeckEntry(gameId, card, thumbUrl);
    const { count: _ignored, ...rest } = entryBase;
    void _ignored;
    const nextEntries = upsertDeckEntryCount(
      targetDeck.entries,
      rest,
      delta,
      defaultMaxCopiesForGame(gameId),
    );
    const updated = await saveVirtualDeck({ ...targetDeck, entries: nextEntries });
    setDecks((prev) =>
      [updated, ...prev.filter((d) => d.id !== updated.id)].sort((a, b) => b.updatedAt - a.updatedAt),
    );
    setBuilderDeckId(updated.id);
    onDecksChanged?.();
    const newQty = deckEntryCounts(updated, gameId, card.id, card.name);
    setNotice(
      newQty > 0
        ? `"${card.name}" ×${newQty} in "${updated.name}".`
        : `Removed "${card.name}" from "${updated.name}".`,
    );
  };

  const handleAdjustDeckEntry = async (deck: VirtualDeck, entry: VirtualDeckEntry, delta: number) => {
    const { count: _ignored, ...rest } = entry;
    void _ignored;
    const nextEntries = upsertDeckEntryCount(
      deck.entries,
      rest,
      delta,
      defaultMaxCopiesForGame(deck.gameId),
    );
    const updated = await saveVirtualDeck({ ...deck, entries: nextEntries });
    setDecks((prev) =>
      [updated, ...prev.filter((d) => d.id !== updated.id)].sort((a, b) => b.updatedAt - a.updatedAt),
    );
    onDecksChanged?.();
  };

  const handleSaveCatalogCard = async (card: CatalogCard) => {
    const gameObj = getGameById(card.gameId);
    await upsertScannedCard(gameObj, card, { incrementScan: false });
    await loadCards();
    onLibraryChanged();
    setNotice(`Saved "${card.name}" into My Collection.`);
  };

  const handleCreateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newDeckName.trim() || `${getGameById(newDeckGameId).name} Deck`;
    setNewDeckBusy(true);
    try {
      const created = await createVirtualDeck(newDeckGameId, name);
      let finalDeck = created;
      if (newDeckPaste.trim()) {
        const parsed = parseDecklist(newDeckPaste);
        const targetGame = getGameById(newDeckGameId);
        let entries: VirtualDeckEntry[] = [];
        for (const item of parsed) {
          try {
            const card = await lookupCard(targetGame, item.query);
            const entryBase = toVirtualDeckEntry(newDeckGameId, card, card.imageUrl);
            const { count: _ignored, ...rest } = entryBase;
            void _ignored;
            entries = upsertDeckEntryCount(
              entries,
              rest,
              item.count,
              defaultMaxCopiesForGame(newDeckGameId),
            );
          } catch {
            // continue past failed lookups
          }
        }
        finalDeck = await saveVirtualDeck({ ...created, entries });
      }
      await loadDecks();
      setBuilderDeckId(finalDeck.id);
      setNewDeckName('');
      setNewDeckPaste('');
      onDecksChanged?.();
      setNotice(
        `Created virtual deck "${finalDeck.name}" (${finalDeck.entries.reduce((s, x) => s + x.count, 0)} cards).`,
      );
    } finally {
      setNewDeckBusy(false);
    }
  };

  const handleRenameBuilderDeck = async () => {
    if (!builderDeck || !deckEditName.trim()) return;
    const updated = await saveVirtualDeck({
      ...builderDeck,
      name: deckEditName.trim(),
      description: deckEditDesc.trim() || undefined,
    });
    setDecks((prev) =>
      [updated, ...prev.filter((d) => d.id !== updated.id)].sort((a, b) => b.updatedAt - a.updatedAt),
    );
    onDecksChanged?.();
    setNotice(`Saved details for "${updated.name}".`);
  };

  const handleDuplicateDeck = async (deck: VirtualDeck) => {
    const copy = await duplicateVirtualDeck(deck);
    await loadDecks();
    setBuilderDeckId(copy.id);
    onDecksChanged?.();
    setNotice(`Duplicated "${deck.name}" → "${copy.name}".`);
  };

  const handleDeleteDeck = async (deck: VirtualDeck) => {
    await deleteVirtualDeck(deck.id);
    await loadDecks();
    if (builderDeckId === deck.id) setBuilderDeckId(null);
    onDecksChanged?.();
    setNotice(`Deleted virtual deck "${deck.name}".`);
  };

  const handleExportDeck = (deck: VirtualDeck) => {
    const json = exportDeckJson(deck);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tcgfield-deck-${deck.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported "${deck.name}" to JSON.`);
  };

  const handleSavePreconCopy = async (precon: VirtualDeck) => {
    const now = Date.now();
    const copy: VirtualDeck = {
      ...precon,
      id: `deck-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      entries: precon.entries.map((e) => ({ ...e, stats: { ...e.stats } })),
      createdAt: now,
      updatedAt: now,
    };
    const saved = await saveVirtualDeck(copy);
    await loadDecks();
    setBuilderDeckId(saved.id);
    onDecksChanged?.();
    setNotice(`Saved editable copy of "${precon.name}" to your Virtual Decks.`);
  };

  // Accessible tab keyboard navigation (ArrowLeft / ArrowRight / Home / End)
  const TAB_ORDER: LibrarySubTab[] = ['collection', 'catalog', 'decks'];
  const handleTabKeyDown = (e: React.KeyboardEvent, cur: LibrarySubTab) => {
    const idx = TAB_ORDER.indexOf(cur);
    let next: LibrarySubTab | null = null;
    if (e.key === 'ArrowRight') next = TAB_ORDER[(idx + 1) % TAB_ORDER.length];
    else if (e.key === 'ArrowLeft') next = TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length];
    else if (e.key === 'Home') next = TAB_ORDER[0];
    else if (e.key === 'End') next = TAB_ORDER[TAB_ORDER.length - 1];
    if (next) {
      e.preventDefault();
      playKeyClick();
      setSubTab(next);
      tabRefs.current[next]?.focus();
    }
  };

  // ================= Existing Collection Handlers =================

  const checkStationExisting = useCallback(async (raw: string) => {
    const norm = normalizeNfcUid(raw);
    if (norm.length < 4) {
      setStationExisting(null);
      return;
    }
    const hit = await findLibraryCardByNfcUid(norm);
    setStationExisting(hit ? `${hit.name} (${hit.gameId})` : null);
  }, []);

  useEffect(() => {
    if (lastTappedUid?.uid) {
      const norm = normalizeNfcUid(lastTappedUid.uid);
      setStationUid(norm);
      void checkStationExisting(norm);
      setNotice(`Tag Station read UID ${norm} — search or pick a card to assign.`);
    }
  }, [checkStationExisting, lastTappedUid]);

  const handleToggleStationReader = async () => {
    if (stationListening) {
      setStationListening(false);
      setNotice('Batch NFC reader stopped.');
      return;
    }
    setStationListening(true);
    setNotice('Batch NFC reader armed — tap sleeves on your phone (Web NFC) or ESP32 PN532.');
    const NdefCtor = (window as unknown as { NDEFReader?: NdefReaderCtor }).NDEFReader;
    if (NdefCtor) {
      try {
        const reader = new NdefCtor();
        reader.onreading = (ev) => {
          if (ev.serialNumber) {
            const norm = normalizeNfcUid(ev.serialNumber);
            setStationUid(norm);
            void checkStationExisting(norm);
            setNotice(`Read ${norm} — pick a card below to assign.`);
          }
        };
        await reader.scan();
      } catch {
        setNotice('Listening for ESP32 PN532 taps (Web NFC unavailable in this browser).');
      }
    }
  };

  const handleStationAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeNfcUid(stationUid);
    if (!norm || !stationQuery.trim()) {
      setNotice('Enter both a Tag UID and a card name to assign.');
      return;
    }
    setStationBusy(true);
    try {
      const targetGame = getGameById(stationGameId);
      const card = await lookupCard(targetGame, stationQuery.trim());
      const saved = await upsertScannedCard(targetGame, card, { nfcUid: norm, incrementScan: false });
      const res = await bindOrRemapNfcUid(saved.id, norm);
      setNotice(
        res?.reassignedFrom
          ? `Remapped ${norm} from "${res.reassignedFrom}" to "${card.name}".`
          : `Assigned ${norm} to "${card.name}" (${targetGame.name}).`,
      );
      setStationQuery('');
      if (!batchKeepArmed) setStationListening(false);
      setStationUid('');
      setStationExisting(null);
      await loadCards();
      onLibraryChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to look up or bind card.');
    } finally {
      setStationBusy(false);
    }
  };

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

  const untaggedQueue = useMemo(() => {
    return filtered.filter((c) => c.nfcUids.length === 0 && !sweepSkippedIds.includes(c.id));
  }, [filtered, sweepSkippedIds]);

  const sweepTarget = sweepActive ? (untaggedQueue[0] ?? null) : null;

  const handleImportDeckFile = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setDeckText(text);
    if (!deckTag.trim()) {
      setDeckTag(file.name.replace(/\.(ydk|txt)$/i, '').replace(/[_-]+/g, ' ').trim());
    }
    ev.target.value = '';
  };

  const handleImportDecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    const entries = parseDecklist(deckText);
    if (entries.length === 0) {
      setNotice('No valid card lines found. Paste a .ydk passcode list or "4 Lightning Bolt" style decklist.');
      return;
    }
    const targetGame = getGameById(deckGameId);
    const tag = deckTag.trim();
    setDeckBusy(true);
    let ok = 0;
    try {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        setDeckProgress(`Importing ${i + 1} / ${entries.length}…`);
        try {
          const card = await lookupCard(targetGame, entry.query);
          const saved = await upsertScannedCard(targetGame, card, { incrementScan: false });
          if (tag && !saved.categories.includes(tag)) {
            await updateCardCategories(saved.id, [...saved.categories, tag]);
          }
          ok += 1;
        } catch {
          // continue
        }
      }
      if (tag) setCategoryFilter(tag);
      setGameFilter(deckGameId);
      setDeckText('');
      setNotice(
        `Imported ${ok} of ${entries.length} unique card(s) into ${targetGame.name}${tag ? ` (tagged "${tag}")` : ''}.`,
      );
      await loadCards();
      onLibraryChanged();
    } finally {
      setDeckBusy(false);
      setDeckProgress('');
    }
  };

  const bindUidForSweep = useCallback(
    async (rawUid: string) => {
      if (!sweepTarget) return;
      const norm = normalizeNfcUid(rawUid);
      if (!norm) return;
      const res = await bindOrRemapNfcUid(sweepTarget.id, norm);
      if (!res) return;
      playSummon();
      const remaining = Math.max(0, untaggedQueue.length - 1);
      setNotice(`SWEEP: Bound ${norm} to "${sweepTarget.name}" (${remaining} untagged left).`);
      await loadCards();
      onLibraryChanged();
      if (remaining === 0) {
        setSweepActive(false);
        setNotice('Rapid NFC Sweep complete — every card in this view is tagged!');
      }
    },
    [loadCards, onLibraryChanged, sweepTarget, untaggedQueue.length],
  );

  useEffect(() => {
    if (!sweepActive || !sweepTarget || !lastTappedUid?.uid) return;
    if (lastTappedUid.ts === sweepHandledTs) return;
    setSweepHandledTs(lastTappedUid.ts);
    void bindUidForSweep(lastTappedUid.uid);
  }, [bindUidForSweep, lastTappedUid, sweepActive, sweepHandledTs, sweepTarget]);

  const handleToggleSweep = async () => {
    if (sweepActive) {
      setSweepActive(false);
      setNotice('Rapid NFC Sweep paused.');
      return;
    }
    setSweepSkippedIds([]);
    if (filtered.filter((c) => c.nfcUids.length === 0).length === 0) {
      setNotice('All cards in the current filter already have NFC tags!');
      return;
    }
    setSweepActive(true);
    setNotice('Rapid NFC Sweep armed — tap sleeved tags one by one to bind and auto-advance.');
    const NdefCtor = (window as unknown as { NDEFReader?: NdefReaderCtor }).NDEFReader;
    if (NdefCtor) {
      try {
        const reader = new NdefCtor();
        reader.onreading = (ev) => {
          if (ev.serialNumber) void bindUidForSweep(ev.serialNumber);
        };
        await reader.scan();
      } catch {
        // Fallback to ESP32 PN532 stream
      }
    }
  };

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
        // Fallback silently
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
        setNotice(`Updated "${card.name}".`);
        await loadCards();
        onLibraryChanged();
      } else {
        setNotice(`Could not refresh "${card.name}" right now.`);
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
    setModelDrafts((prev) => ({ ...prev, [card.id]: { ...cur, ...patch } }));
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
      [card.id]: { ...cur, [action]: { ...(cur[action] ?? {}), ...patch } },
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
    setNotice(`Stored "${file.name}" offline — click Save Description / 3D / FX.`);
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
    setNotice(`Stored audio "${file.name}" offline for ${action.toUpperCase()}.`);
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
  const catalogSrcType = catalogGame.cardSource.type;
  const activeCatalogDeckSummary = activeCatalogDeck
    ? getDeckSummary(activeCatalogDeck, ownedLookup)
    : null;

  return (
    <div className={mode === 'page' ? 'rack-panel library-page-shell' : 'stack'}>
      <div className={mode === 'page' ? 'rack-head' : 'dialog-header'}>
        <div className="row-gap wrap">
          {mode === 'page' ? (
            <>
              <span className="rack-index">02 // LIBRARY, CATALOG &amp; VIRTUAL DECKS</span>
              <span className="rack-meta">
                {cards.length} SAVED · {nfcCount} NFC OWNED · {decks.length} DECKS
              </span>
            </>
          ) : (
            <h1 id="library-title">Library &amp; Decks</h1>
          )}
        </div>
        <div className="row-gap wrap">
          {subTab === 'collection' && (
            <>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!canSyncPeer || cards.length === 0}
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
            </>
          )}
          {mode === 'dialog' && (
            <form method="dialog">
              <button type="submit" className="btn btn-ghost" autoFocus onClick={() => onCloseDialog?.()}>
                Close
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Accessible 3-Tab Sub-Navigation */}
      <div className="lib-tablist" role="tablist" aria-label="Library sections">
        <button
          ref={(el) => {
            tabRefs.current.collection = el;
          }}
          type="button"
          id="lib-tab-collection"
          role="tab"
          className="lib-tab"
          aria-selected={subTab === 'collection'}
          tabIndex={subTab === 'collection' ? 0 : -1}
          onKeyDown={(e) => handleTabKeyDown(e, 'collection')}
          onClick={() => {
            playKeyClick();
            setSubTab('collection');
          }}
        >
          My Collection ({cards.length})
        </button>
        <button
          ref={(el) => {
            tabRefs.current.catalog = el;
          }}
          type="button"
          id="lib-tab-catalog"
          role="tab"
          className="lib-tab"
          aria-selected={subTab === 'catalog'}
          tabIndex={subTab === 'catalog' ? 0 : -1}
          onKeyDown={(e) => handleTabKeyDown(e, 'catalog')}
          onClick={() => {
            playKeyClick();
            setSubTab('catalog');
          }}
        >
          All Cards (Catalog)
        </button>
        <button
          ref={(el) => {
            tabRefs.current.decks = el;
          }}
          type="button"
          id="lib-tab-decks"
          role="tab"
          className="lib-tab"
          aria-selected={subTab === 'decks'}
          tabIndex={subTab === 'decks' ? 0 : -1}
          onKeyDown={(e) => handleTabKeyDown(e, 'decks')}
          onClick={() => {
            playKeyClick();
            setSubTab('decks');
          }}
        >
          Virtual Decks ({decks.length})
        </button>
      </div>

      {notice && <p className="muted-note">{notice}</p>}

      {/* ===================== TAB 1: MY COLLECTION ===================== */}
      <div role="tabpanel" aria-labelledby="lib-tab-collection" hidden={subTab !== 'collection'}>
        <div className="stack" style={{ gap: 12 }}>
          <details className="fx-details nfc-station-drawer" open={mode === 'page'}>
              <summary className="fx-summary">NFC Tag Station (Read, Search &amp; Batch-Assign Deck)</summary>
              <form className="fx-body stack" onSubmit={(e) => void handleStationAssign(e)}>
                <div className="row-between wrap">
                  <span className="muted-note">
                    Tap a blank or existing NTAG215 sleeve on your PN532 reader or phone, then search any card to bind offline.
                  </span>
                  <label className="check-inline">
                    <input
                      type="checkbox"
                      checked={batchKeepArmed}
                      onChange={(e) => setBatchKeepArmed(e.target.checked)}
                    />
                    <span>Keep Batch Mode Armed</span>
                  </label>
                </div>
                <div className="row-gap wrap">
                  <div className="stack grow" style={{ gap: 4 }}>
                    <label htmlFor="station-uid-input" className="label">
                      Tag UID
                    </label>
                    <div className="row-gap">
                      <input
                        id="station-uid-input"
                        type="text"
                        className="text-input grow uid-input"
                        value={stationUid}
                        onChange={(e) => {
                          setStationUid(e.target.value);
                          void checkStationExisting(e.target.value);
                        }}
                        pattern="[0-9A-Fa-f:\-\s]{4,}"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="04:AA:BB:CC:DD..."
                      />
                      <button
                        type="button"
                        className={stationListening ? 'btn btn-active' : 'btn'}
                        onClick={() => void handleToggleStationReader()}
                      >
                        {stationListening ? 'Listening…' : 'Read Tag'}
                      </button>
                    </div>
                    {stationExisting && (
                      <span className="muted-note">
                        Currently linked to <strong>{stationExisting}</strong> (assigning will remap).
                      </span>
                    )}
                  </div>
                  <div className="stack grow" style={{ gap: 4 }}>
                    <label htmlFor="station-card-input" className="label">
                      Game &amp; Card Lookup
                    </label>
                    <div className="row-gap wrap">
                      <select
                        className="select-input"
                        aria-label="Game for NFC tag assignment"
                        value={stationGameId}
                        onChange={(e) => setStationGameId(e.target.value)}
                      >
                        {allGames.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                      <input
                        id="station-card-input"
                        type="text"
                        className="text-input grow"
                        value={stationQuery}
                        onChange={(e) => setStationQuery(e.target.value)}
                        placeholder="e.g. Dark Magician, Mirror Force..."
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={stationBusy || !stationUid.trim() || !stationQuery.trim()}
                      >
                        {stationBusy ? 'Binding…' : 'Assign Tag'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </details>

          <details className="fx-details nfc-station-drawer">
              <summary className="fx-summary">Decklist Import (.ydk / Text) &amp; Rapid NFC Sweep</summary>
              <div className="fx-body stack">
                <form className="stack" onSubmit={(e) => void handleImportDecklist(e)}>
                  <div className="row-gap wrap">
                    <select
                      className="select-input"
                      aria-label="Game for decklist import"
                      value={deckGameId}
                      onChange={(e) => setDeckGameId(e.target.value)}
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
                      value={deckTag}
                      onChange={(e) => setDeckTag(e.target.value)}
                      placeholder="Optional deck tag (e.g. Yugi Deck)"
                    />
                    <label className="btn btn-sm file-btn">
                      Load .ydk / .txt
                      <input type="file" accept=".ydk,.txt,text/plain" hidden onChange={(e) => void handleImportDeckFile(e)} />
                    </label>
                  </div>
                  <textarea
                    className="code-box"
                    rows={4}
                    value={deckText}
                    onChange={(e) => setDeckText(e.target.value)}
                    placeholder={'Paste .ydk passcodes (46986414) or text lines:\n3 Dark Magician\n4 Lightning Bolt\n2 Charizard ex (OBF 125)'}
                  />
                  <div className="row-between wrap" style={{ gap: 8 }}>
                    <span className="muted-note">
                      Imports up to 60 unique cards at once for instant offline play.
                    </span>
                    <button type="submit" className="btn btn-primary" disabled={deckBusy || !deckText.trim()}>
                      {deckBusy ? deckProgress || 'Importing…' : 'Import Deck'}
                    </button>
                  </div>
                </form>

                <div className="row-between wrap" style={{ gap: 8, paddingTop: 8, borderTop: '1px solid rgba(245,242,234,0.12)' }}>
                  {sweepActive && sweepTarget ? (
                    <>
                      <span className="status-line">
                        <span className="dot dot-connected" />
                        <strong>
                          SWEEP 1 / {untaggedQueue.length}: {sweepTarget.name}
                        </strong>{' '}
                        — tap next NFC sleeve now
                      </span>
                      <div className="row-gap" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setSweepSkippedIds((prev) => [...prev, sweepTarget.id])}
                        >
                          Skip
                        </button>
                        <button type="button" className="btn btn-sm btn-active" onClick={() => setSweepActive(false)}>
                          Stop Sweep
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="muted-note">
                        {filtered.filter((c) => c.nfcUids.length === 0).length} untagged card(s) in current view.
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={filtered.filter((c) => c.nfcUids.length === 0).length === 0}
                        onClick={() => void handleToggleSweep()}
                      >
                        Start Rapid NFC Sweep
                      </button>
                    </>
                  )}
                </div>
              </div>
            </details>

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

          <div className="stack">
            <div className="segmented">
              <button
                type="button"
                className={gameFilter === 'all' ? 'seg active' : 'seg'}
                onClick={() => setGameFilter('all')}
              >
                All Games ({cards.length})
              </button>
              {allGames.map((g) => {
                const cnt = cards.filter((c) => c.gameId === g.id).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={gameFilter === g.id ? 'seg active' : 'seg'}
                    onClick={() => setGameFilter(g.id)}
                  >
                    {g.name} ({cnt})
                  </button>
                );
              })}
            </div>

            <div className="row-gap wrap">
              <input
                type="search"
                className="text-input grow"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved cards, descriptions, categories, or NFC UIDs..."
                aria-label="Search card library"
              />
              <label className="check-inline">
                <input type="checkbox" checked={nfcOnly} onChange={(e) => setNfcOnly(e.target.checked)} />
                <span>NFC Owned Only</span>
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

          <div className={mode === 'page' ? 'library-grid-page' : 'library-list'}>
            {filtered.length === 0 ? (
              <div className="stack" style={{ gap: 8 }}>
                <p className="muted-note">
                  No saved cards match yet. Cards you scan, summon, or tap with NFC appear here — or browse every official card in <strong>All Cards (Catalog)</strong>.
                </p>
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      playKeyClick();
                      setSubTab('catalog');
                    }}
                  >
                    Browse All Cards →
                  </button>
                </div>
              </div>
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
                const deckMatch =
                  builderDeck?.gameId === card.gameId
                    ? builderDeck
                    : decks.find((d) => d.gameId === card.gameId) ?? null;
                const qtyInDeck = deckEntryCounts(deckMatch, card.gameId, card.id, card.name);

                return (
                  <article key={card.id} className="lib-card">
                    <div className="lib-card-top">
                      <button
                        type="button"
                        className="lib-thumb-wrap catalog-art-btn"
                        aria-label={`Inspect ${card.name}`}
                        onClick={() =>
                          setInspectedCard({
                            ...toActiveCard(card),
                            gameId: card.gameId,
                            thumbUrl: thumb,
                            setLabel: card.categories[0],
                          })
                        }
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            loading="lazy"
                            decoding="async"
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
                        {card.nfcUids.length > 0 && (
                          <NfcOwnedBadge count={card.nfcUids.length} size="sm" />
                        )}
                      </button>

                      <div className="stack grow" style={{ gap: 4 }}>
                        <div className="row-between wrap">
                          <strong className="lib-name">{card.name}</strong>
                          <div className="row-gap" style={{ gap: 4 }}>
                            {card.nfcUids.length > 0 && <NfcOwnedPill count={card.nfcUids.length} />}
                            <span className="badge">{gameName(card.gameId)}</span>
                          </div>
                        </div>
                        <div className="lib-meta">
                          <span>{card.source === 'api' ? 'Catalog' : card.source}</span>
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
                        {getGameById(card.gameId).cardSource.type !== 'playing-cards' &&
                          (qtyInDeck > 0 && deckMatch ? (
                            <div className="copy-stepper" aria-label={`${card.name} copies in ${deckMatch.name}`}>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  void handleAdjustDeckCard(card.gameId, toActiveCard(card), -1, thumb, deckMatch)
                                }
                              >
                                −
                              </button>
                              <span className="copy-qty">×{qtyInDeck}</span>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  void handleAdjustDeckCard(card.gameId, toActiveCard(card), 1, thumb, deckMatch)
                                }
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() =>
                                void handleAdjustDeckCard(card.gameId, toActiveCard(card), 1, thumb, deckMatch)
                              }
                            >
                              + Deck
                            </button>
                          ))}
                        {canRefresh && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={refreshingId === card.id}
                            onClick={() => void handleRefreshApi(card)}
                          >
                            {refreshingId === card.id ? '...' : 'Refresh Card'}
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
                              placeholder="Write card attacks, triggers, keywords..."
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
                              <span className="badge badge-ok">Saved on Device</span>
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
                              <span className="badge badge-ok">Audio Saved on Device</span>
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
      </div>

      {/* ===================== TAB 2: ALL CARDS (CATALOG) ===================== */}
      <div role="tabpanel" aria-labelledby="lib-tab-catalog" hidden={subTab !== 'catalog'}>
        <div className="stack" style={{ gap: 12 }}>
          {isPlayingCardsCatalog ? (
            <section className="pc-theme-studio stack" aria-label="Playing Card Set Theme and Colors">
              <div className="row-between wrap" style={{ gap: 8 }}>
                <div className="stack" style={{ gap: 2 }}>
                  <span className="rack-index">PLAYING CARD SET THEME &amp; COLORS</span>
                  <span className="muted-note">
                    Standard 52-card + Joker decks share the same cards — customize your deck&apos;s look here and it updates live in the 3D hologram.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => onPlayingCardThemeChange?.(DEFAULT_PLAYING_CARD_THEME)}
                >
                  Reset Theme
                </button>
              </div>

              <div className="pc-preset-row" role="group" aria-label="Theme presets">
                {PLAYING_CARD_THEMES.map((preset) => {
                  const active = playingCardTheme.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={active ? 'pc-preset-btn active' : 'pc-preset-btn'}
                      aria-pressed={active}
                      onClick={() => {
                        playKeyClick();
                        onPlayingCardThemeChange?.(preset);
                      }}
                    >
                      <span className="pc-swatch-dots" aria-hidden="true">
                        <span style={{ background: preset.stockHex }} />
                        <span style={{ background: preset.redSuitHex }} />
                        <span style={{ background: preset.accentHex }} />
                      </span>
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pc-color-controls">
                <label className="pc-color-field">
                  <span>Stock</span>
                  <input
                    type="color"
                    className="color-input"
                    value={playingCardTheme.stockHex}
                    onChange={(e) => patchPlayingCardTheme({ stockHex: e.target.value })}
                  />
                </label>
                <label className="pc-color-field">
                  <span>♠♣ Ink</span>
                  <input
                    type="color"
                    className="color-input"
                    value={playingCardTheme.blackSuitHex}
                    onChange={(e) => patchPlayingCardTheme({ blackSuitHex: e.target.value })}
                  />
                </label>
                <label className="pc-color-field">
                  <span>♥♦ Ink</span>
                  <input
                    type="color"
                    className="color-input"
                    value={playingCardTheme.redSuitHex}
                    onChange={(e) => patchPlayingCardTheme({ redSuitHex: e.target.value })}
                  />
                </label>
                <label className="pc-color-field">
                  <span>Trim</span>
                  <input
                    type="color"
                    className="color-input"
                    value={playingCardTheme.accentHex}
                    onChange={(e) => patchPlayingCardTheme({ accentHex: e.target.value })}
                  />
                </label>
                <label className="pc-color-field">
                  <span>Back</span>
                  <input
                    type="color"
                    className="color-input"
                    value={playingCardTheme.backHex}
                    onChange={(e) => patchPlayingCardTheme({ backHex: e.target.value })}
                  />
                </label>
                <label className="check-inline" style={{ marginLeft: 4 }}>
                  <input
                    type="checkbox"
                    checked={playingCardTheme.fourColorSuits}
                    onChange={(e) => patchPlayingCardTheme({ fourColorSuits: e.target.checked })}
                  />
                  <span>4-Color Suits (♦ Blue · ♣ Green)</span>
                </label>
              </div>
            </section>
          ) : (
            <div className="deck-builder-bar">
              <div className="row-gap wrap grow">
                <span className="label">Building Deck:</span>
                <select
                  className="select-input"
                  aria-label="Active virtual deck for catalog"
                  value={activeCatalogDeck?.id ?? ''}
                  onChange={(e) => setBuilderDeckId(e.target.value || null)}
                >
                  {matchingCatalogDecks.length === 0 ? (
                    <option value="">Auto-create on + Deck</option>
                  ) : (
                    matchingCatalogDecks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.entries.reduce((s, x) => s + x.count, 0)})
                      </option>
                    ))
                  )}
                </select>
                {activeCatalogDeck && activeCatalogDeckSummary && (
                  <span className="muted-note">
                    <strong>{activeCatalogDeckSummary.totalCards}</strong> cards ·{' '}
                    <span style={{ color: 'var(--felt)' }}>
                      {activeCatalogDeckSummary.ownedCopies} NFC owned
                    </span>{' '}
                    · {activeCatalogDeckSummary.virtualCopies} virtual
                  </span>
                )}
              </div>
              <div className="row-gap wrap">
                {catalogSrcType === 'custom' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setNewGameId(catalogGameId);
                      setSubTab('collection');
                    }}
                  >
                    + New Custom Card
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setNewDeckGameId(catalogGameId);
                    setSubTab('decks');
                  }}
                >
                  Manage Decks
                </button>
                {activeCatalogDeck && onPlayVirtualDeck && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={activeCatalogDeck.entries.length === 0}
                    onClick={() => onPlayVirtualDeck(activeCatalogDeck)}
                  >
                    Play Deck →
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Game Selector */}
          <div className="segmented">
            {allGames.map((g) => (
              <button
                key={g.id}
                type="button"
                className={catalogGameId === g.id ? 'seg active' : 'seg'}
                onClick={() => handleSelectCatalogGame(g.id)}
              >
                {g.name}
              </button>
            ))}
          </div>

          {/* Game-Specific Filter Bar */}
          <div className="catalog-filter-bar">
            <div className="row-gap wrap">
              <input
                type="search"
                className="text-input grow"
                value={catalogFilters.query}
                onChange={(e) => setCatalogFilters((f) => ({ ...f, query: e.target.value }))}
                placeholder={`Search all ${catalogGame.name} cards...`}
                aria-label="Search full card catalog"
              />
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={catalogOwnedOnly}
                  onChange={(e) => setCatalogOwnedOnly(e.target.checked)}
                />
                <span>Owned (NFC) Only</span>
              </label>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setCatalogFilters(createDefaultCatalogFilters(catalogSrcType));
                  setDebouncedQuery('');
                  setCatalogOwnedOnly(false);
                }}
              >
                Reset Filters
              </button>
            </div>

            {catalogSrcType === 'ygoprodeck' && (
              <div className="row-gap wrap">
                <select
                  className="select-input"
                  aria-label="Yu-Gi-Oh card type"
                  value={catalogFilters.ygoType ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, ygoType: e.target.value || undefined }))
                  }
                >
                  <option value="">All Card Types</option>
                  {YGO_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Yu-Gi-Oh attribute"
                  value={catalogFilters.ygoAttribute ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, ygoAttribute: e.target.value || undefined }))
                  }
                >
                  <option value="">All Attributes</option>
                  {YGO_ATTRIBUTES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Yu-Gi-Oh monster type or race"
                  value={catalogFilters.ygoRace ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, ygoRace: e.target.value || undefined }))
                  }
                >
                  <option value="">All Races / Props</option>
                  {YGO_RACES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Yu-Gi-Oh level"
                  value={catalogFilters.ygoLevel ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, ygoLevel: e.target.value || undefined }))
                  }
                >
                  <option value="">Any Level</option>
                  {YGO_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      Level {lv}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Sort order"
                  value={catalogFilters.sort}
                  onChange={(e) => setCatalogFilters((f) => ({ ...f, sort: e.target.value }))}
                >
                  {YGO_SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sort: {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {catalogSrcType === 'scryfall' && (
              <div className="row-gap wrap">
                <div className="mtg-color-pills" role="group" aria-label="Magic colors">
                  {MTG_COLORS.map((col) => {
                    const active = (catalogFilters.mtgColors ?? []).includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        className={active ? 'color-pip active' : 'color-pip'}
                        style={{ '--pip-hex': col.hex } as React.CSSProperties}
                        aria-pressed={active}
                        title={`Toggle ${col.name}`}
                        onClick={() => {
                          playKeyClick();
                          setCatalogFilters((f) => {
                            const cur = f.mtgColors ?? [];
                            return {
                              ...f,
                              mtgColors: cur.includes(col.id)
                                ? cur.filter((x) => x !== col.id)
                                : [...cur, col.id],
                            };
                          });
                        }}
                      >
                        {col.label}
                      </button>
                    );
                  })}
                </div>
                {(catalogFilters.mtgColors?.length ?? 0) >= 2 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    title="Toggle Blended color identity (mono + multicolor) vs Multicolor Gold only"
                    onClick={() => {
                      playKeyClick();
                      setCatalogFilters((f) => ({
                        ...f,
                        mtgColorMatch: f.mtgColorMatch === 'exact' ? 'blended' : 'exact',
                      }));
                    }}
                  >
                    {catalogFilters.mtgColorMatch === 'exact' ? 'Gold Only' : 'Blended Colors'}
                  </button>
                )}
                <select
                  className="select-input"
                  aria-label="Magic species or creature type"
                  value={catalogFilters.mtgSubtype ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, mtgSubtype: e.target.value || undefined }))
                  }
                >
                  <option value="">All Species</option>
                  {MTG_CREATURE_TYPES.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Magic card type"
                  value={catalogFilters.mtgType ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, mtgType: e.target.value || undefined }))
                  }
                >
                  <option value="">All Types</option>
                  {MTG_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Magic rarity"
                  value={catalogFilters.mtgRarity ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, mtgRarity: e.target.value || undefined }))
                  }
                >
                  <option value="">Any Rarity</option>
                  {MTG_RARITIES.map((r) => (
                    <option key={r} value={r}>
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Magic mana value"
                  value={catalogFilters.mtgCmc ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, mtgCmc: e.target.value || undefined }))
                  }
                >
                  <option value="">Any MV</option>
                  {MTG_CMCS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Sort order"
                  value={catalogFilters.sort}
                  onChange={(e) => setCatalogFilters((f) => ({ ...f, sort: e.target.value }))}
                >
                  {MTG_SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sort: {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {catalogSrcType === 'pokemontcg' && (
              <div className="row-gap wrap">
                <select
                  className="select-input"
                  aria-label="Pokemon supertype"
                  value={catalogFilters.pkmnSupertype ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, pkmnSupertype: e.target.value || undefined }))
                  }
                >
                  <option value="">All Supertypes</option>
                  {PKMN_SUPERTYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Pokemon element type"
                  value={catalogFilters.pkmnType ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, pkmnType: e.target.value || undefined }))
                  }
                >
                  <option value="">All Energy Types</option>
                  {PKMN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Pokemon subtype"
                  value={catalogFilters.pkmnSubtype ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, pkmnSubtype: e.target.value || undefined }))
                  }
                >
                  <option value="">All Subtypes</option>
                  {PKMN_SUBTYPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  aria-label="Sort order"
                  value={catalogFilters.sort}
                  onChange={(e) => setCatalogFilters((f) => ({ ...f, sort: e.target.value }))}
                >
                  {PKMN_SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sort: {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {catalogSrcType === 'playing-cards' && (
              <div className="row-gap wrap">
                <select
                  className="select-input"
                  aria-label="Card suit"
                  value={catalogFilters.pcSuit ?? ''}
                  onChange={(e) =>
                    setCatalogFilters((f) => ({ ...f, pcSuit: e.target.value || undefined }))
                  }
                >
                  <option value="">All Suits</option>
                  {PC_SUITS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="row-between wrap" style={{ gap: 6 }}>
              <span className="rack-meta">
                {catalogLoading
                  ? 'LOADING CARDS…'
                  : `SHOWING ${displayedCatalogCards.length}${catalogTotal !== null && !catalogOwnedOnly ? ` OF ${catalogTotal.toLocaleString()}` : ''}`}
              </span>
              {catalogNote && <span className="muted-note">{catalogNote}</span>}
            </div>
          </div>

          {catalogError && <p className="muted-note" style={{ color: 'var(--signal)' }}>{catalogError}</p>}

          {displayedCatalogCards.length === 0 && !catalogLoading ? (
            <p className="muted-note">
              {catalogOwnedOnly
                ? 'No NFC-verified owned cards match this game/search yet. Link NFC tags in My Collection!'
                : 'No cards matched those filters. Try broadening your search or resetting filters.'}
            </p>
          ) : (
            <div className="catalog-grid">
              {displayedCatalogCards.map((card, idx) => {
                const ownedCard = findOwnedLibraryCard(ownedLookup, card.gameId, card.id, card.name);
                const imgSrc = card.thumbUrl ?? card.imageUrl;
                const isSaved = savedCardIds.has(`${card.gameId}:${card.id}`);
                const qtyInDeck = deckEntryCounts(activeCatalogDeck, card.gameId, card.id, card.name);
                const deferred = idx >= 8;

                return (
                  <article
                    key={`${card.gameId}:${card.id}`}
                    className={deferred ? 'catalog-card catalog-card-deferred' : 'catalog-card'}
                  >
                    <button
                      type="button"
                      className="catalog-art-wrap catalog-art-btn"
                      aria-label={`Inspect ${card.name}`}
                      onClick={() => setInspectedCard(card)}
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={card.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="catalog-art-img"
                        />
                      ) : isPlayingCardsCatalog ? (
                        (() => {
                          const rankRaw = String(card.stats.rank ?? 'A').toUpperCase();
                          const isJoker = rankRaw.includes('JOKER') || card.name.toLowerCase().includes('joker');
                          const suit = String(card.stats.suit ?? '♠').slice(0, 1);
                          const ink = resolvePlayingCardSuitInk(playingCardTheme, suit, isJoker);
                          const light = isLightHex(playingCardTheme.stockHex);
                          return (
                            <div
                              className="pc-card-preview"
                              style={{
                                background: playingCardTheme.stockHex,
                                borderColor: ink,
                                color: ink,
                              }}
                            >
                              <span className="pc-corner-tl">
                                <strong>{isJoker ? '★' : rankRaw}</strong>
                                <small>{isJoker ? 'W' : suit}</small>
                              </span>
                              <div
                                className="pc-well"
                                style={{
                                  background: playingCardTheme.wellHex,
                                  borderColor: light ? 'rgba(20,20,19,0.22)' : `${playingCardTheme.accentHex}55`,
                                }}
                              >
                                <span className="pc-center-pip">{isJoker ? '✦' : suit}</span>
                                {isJoker && <small style={{ color: playingCardTheme.accentHex }}>WILD</small>}
                              </div>
                              <span className="pc-corner-br">
                                <strong>{isJoker ? '★' : rankRaw}</strong>
                                <small>{isJoker ? 'W' : suit}</small>
                              </span>
                            </div>
                          );
                        })()
                      ) : (
                        <div className="catalog-art-fallback" style={{ borderColor: card.accentColor ?? 'var(--rule)' }}>
                          <span>{card.stats.rank ? String(card.stats.rank) : card.name.slice(0, 2).toUpperCase()}</span>
                          <small>{card.stats.suit ? String(card.stats.suit) : card.type ?? catalogGame.name}</small>
                        </div>
                      )}
                      {ownedCard && (
                        <NfcOwnedBadge count={ownedCard.nfcUids.length} size="md" />
                      )}
                    </button>

                    <div className="catalog-card-body">
                      <strong className="catalog-card-name" title={card.name}>
                        {card.name}
                      </strong>
                      <span className="catalog-card-sub">
                        {card.type ?? card.setLabel ?? catalogGame.name}
                      </span>
                      <div className="catalog-card-actions">
                        {!isPlayingCardsCatalog &&
                          (qtyInDeck > 0 && activeCatalogDeck ? (
                            <div className="copy-stepper">
                              <button
                                type="button"
                                className="btn btn-sm"
                                aria-label={`Remove one ${card.name} from deck`}
                                onClick={() =>
                                  void handleAdjustDeckCard(card.gameId, card, -1, imgSrc, activeCatalogDeck)
                                }
                              >
                                −
                              </button>
                              <span className="copy-qty">×{qtyInDeck}</span>
                              <button
                                type="button"
                                className="btn btn-sm"
                                aria-label={`Add another ${card.name} to deck`}
                                onClick={() =>
                                  void handleAdjustDeckCard(card.gameId, card, 1, imgSrc, activeCatalogDeck)
                                }
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() =>
                                void handleAdjustDeckCard(card.gameId, card, 1, imgSrc, activeCatalogDeck)
                              }
                            >
                              + Deck
                            </button>
                          ))}
                        <button
                          type="button"
                          className={isPlayingCardsCatalog ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
                          title={isSaved ? 'Already in My Collection' : 'Save card to local collection'}
                          onClick={() => void handleSaveCatalogCard(card)}
                        >
                          {isSaved ? 'Saved ✓' : 'Save'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => {
                            const enriched: ActiveCard = ownedCard
                              ? { ...card, nfcUid: ownedCard.nfcUids[0] }
                              : card;
                            onSummonCard(card.gameId, enriched);
                            onAfterSummon?.();
                          }}
                        >
                          Summon
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Viewport Sentinel + Manual Fallback for Next 24 Cards */}
          {!catalogOwnedOnly && catalogHasMore && (
            <div ref={sentinelRef} className="catalog-load-more">
              <button
                type="button"
                className="btn"
                disabled={catalogLoading}
                onClick={() => void runCatalogFetch(catalogPage + 1, true)}
              >
                {catalogLoading ? 'Loading next 24…' : `Load ${CATALOG_PAGE_SIZE} More`}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ===================== TAB 3: VIRTUAL DECKS ===================== */}
      <div role="tabpanel" aria-labelledby="lib-tab-decks" hidden={subTab !== 'decks'}>
        <div className="stack" style={{ gap: 14 }}>
          {/* 1-Click Starter Pre-Con Decks */}
          <section className="precon-section stack" aria-label="1-Click Starter Pre-Con Decks">
            <div className="row-between wrap" style={{ gap: 8 }}>
              <div className="stack" style={{ gap: 2 }}>
                <span className="rack-index">1-CLICK STARTER PRE-CON DECKS (PLAY INSTANTLY)</span>
                <span className="muted-note">
                  Ready-made starter decks across Yu-Gi-Oh!, MTG, Pokémon &amp; Homebrew — ready to shuffle and play immediately.
                </span>
              </div>
              <div className="chip-row">
                {[
                  { id: 'all', label: `All (${STARTER_PRECON_DECKS.length})` },
                  { id: 'yugioh', label: 'Yu-Gi-Oh!' },
                  { id: 'mtg', label: 'MTG' },
                  { id: 'pokemon', label: 'Pokémon' },
                  { id: 'custom-template', label: 'Homebrew' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={preconFilter === opt.id ? 'chip chip-active' : 'chip'}
                    onClick={() => setPreconFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="precon-grid">
              {STARTER_PRECON_DECKS.filter((d) => preconFilter === 'all' || d.gameId === preconFilter).map((precon) => {
                const summary = getDeckSummary(precon, ownedLookup);
                const validation = validateVirtualDeck(precon);
                const cover = precon.entries[0];
                return (
                  <article key={precon.id} className="precon-card">
                    <div className="row-gap" style={{ alignItems: 'flex-start' }}>
                      <div className="lib-thumb-wrap">
                        {cover?.thumbUrl || cover?.imageUrl ? (
                          <img
                            src={cover.thumbUrl ?? cover.imageUrl}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="lib-thumb"
                          />
                        ) : (
                          <div className="lib-thumb lib-thumb-empty">{precon.name.slice(0, 2).toUpperCase()}</div>
                        )}
                      </div>
                      <div className="stack grow" style={{ gap: 4 }}>
                        <strong className="lib-name">{precon.name}</strong>
                        <div className="chip-row">
                          <span className="badge">{gameName(precon.gameId)}</span>
                          <span className="badge badge-ok" title={validation.detail}>
                            {validation.label}
                          </span>
                          {summary.ownedCopies > 0 && (
                            <NfcOwnedPill count={summary.ownedCopies} />
                          )}
                        </div>
                        {precon.description && <p className="muted-note" style={{ fontSize: '0.72rem' }}>{precon.description}</p>}
                      </div>
                    </div>
                    <div className="row-gap wrap" style={{ gap: 6 }}>
                      {onPlayVirtualDeck && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => onPlayVirtualDeck(precon)}
                        >
                          Play Now →
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void handleSavePreconCopy(precon)}
                      >
                        + Save Copy
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <details className="fx-details nfc-station-drawer" open={decks.length === 0}>
            <summary className="fx-summary">+ Create New Virtual Deck (Play Without Physical Cards)</summary>
            <form className="fx-body stack" onSubmit={(e) => void handleCreateDeck(e)}>
              <div className="row-gap wrap">
                <select
                  className="select-input"
                  aria-label="Game for virtual deck"
                  value={newDeckGameId}
                  onChange={(e) => setNewDeckGameId(e.target.value)}
                >
                  {deckBuildableGames.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  className="text-input grow"
                  value={newDeckName}
                  onChange={(e) => setNewDeckName(e.target.value)}
                  placeholder="Deck name (e.g. Friday Locals, Burn, Charizard ex)"
                />
                <button type="submit" className="btn btn-primary" disabled={newDeckBusy}>
                  {newDeckBusy ? 'Creating…' : 'Create Deck'}
                </button>
              </div>
              <textarea
                className="code-box"
                rows={3}
                value={newDeckPaste}
                onChange={(e) => setNewDeckPaste(e.target.value)}
                placeholder={'Optional: paste .ydk passcodes or decklist lines to auto-populate\n3 Dark Magician\n3 Blue-Eyes White Dragon'}
              />
            </form>
          </details>

          {decks.length === 0 ? (
            <div className="stack" style={{ gap: 8 }}>
              <p className="muted-note">
                No virtual decks saved yet. Build one above or browse <strong>All Cards (Catalog)</strong> and tap <strong>+ Deck</strong> to play anywhere without carrying physical sleeves.
              </p>
              <div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    playKeyClick();
                    setSubTab('catalog');
                  }}
                >
                  Browse All Cards to Build →
                </button>
              </div>
            </div>
          ) : (
            <div className="deck-grid">
              {decks.map((deck) => {
                const summary = getDeckSummary(deck, ownedLookup);
                const validation = validateVirtualDeck(deck);
                const cover = deck.entries.find((e) => e.thumbUrl || e.imageUrl);
                const ownedPct = summary.totalCards > 0
                  ? Math.round((summary.ownedCopies / summary.totalCards) * 100)
                  : 0;
                const isSelected = builderDeck?.id === deck.id;

                return (
                  <article
                    key={deck.id}
                    className={isSelected ? 'deck-card deck-card-active' : 'deck-card'}
                  >
                    <div className="row-gap" style={{ alignItems: 'flex-start' }}>
                      <div className="lib-thumb-wrap">
                        {cover?.thumbUrl || cover?.imageUrl ? (
                          <img
                            src={cover.thumbUrl ?? cover.imageUrl}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="lib-thumb"
                          />
                        ) : (
                          <div className="lib-thumb lib-thumb-empty">{deck.name.slice(0, 2).toUpperCase()}</div>
                        )}
                      </div>
                      <div className="stack grow" style={{ gap: 4 }}>
                        <div className="row-between wrap">
                          <strong className="lib-name">{deck.name}</strong>
                          <div className="row-gap" style={{ gap: 4 }}>
                            <span
                              className={
                                validation.status === 'ready'
                                  ? 'badge badge-ok'
                                  : validation.status === 'warn'
                                    ? 'badge badge-warn'
                                    : 'badge'
                              }
                              title={validation.detail}
                            >
                              {validation.label}
                            </span>
                            <span className="badge">{gameName(deck.gameId)}</span>
                          </div>
                        </div>
                        <div className="lib-meta">
                          <span>{summary.totalCards} cards ({summary.uniqueCards} unique)</span>
                          <span style={{ color: 'var(--felt)' }}>{summary.ownedCopies} NFC owned</span>
                          <span>{summary.virtualCopies} virtual</span>
                        </div>
                        {deck.description && (
                          <p className="muted-note" style={{ fontSize: '0.72rem', margin: 0 }}>
                            {deck.description}
                          </p>
                        )}
                        <div className="deck-owned-meter" title={`${ownedPct}% NFC-verified owned`}>
                          <div className="deck-owned-fill" style={{ width: `${ownedPct}%` }} />
                        </div>
                      </div>
                    </div>

                    <div className="row-between wrap" style={{ gap: 6 }}>
                      <div className="row-gap wrap" style={{ gap: 6 }}>
                        {onPlayVirtualDeck && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={summary.totalCards === 0}
                            onClick={() => onPlayVirtualDeck(deck)}
                          >
                            Play Deck →
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setBuilderDeckId(deck.id)}
                        >
                          {isSelected ? 'Editing' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setBuilderDeckId(deck.id);
                            handleSelectCatalogGame(deck.gameId);
                            setSubTab('catalog');
                          }}
                        >
                          + Cards
                        </button>
                      </div>
                      <div className="row-gap" style={{ gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => void handleDuplicateDeck(deck)}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => handleExportDeck(deck)}
                        >
                          Export
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => void handleDeleteDeck(deck)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Active Deck Contents Editor */}
          {builderDeck && (() => {
            const summary = getDeckSummary(builderDeck, ownedLookup);
            const validation = validateVirtualDeck(builderDeck);
            return (
              <section className="deck-editor-panel stack" aria-label={`Edit ${builderDeck.name}`}>
                <div className="row-between wrap" style={{ gap: 8 }}>
                  <div className="row-gap wrap grow">
                    <input
                      type="text"
                      className="text-input"
                      style={{ maxWidth: 280 }}
                      value={deckEditName}
                      onChange={(e) => setDeckEditName(e.target.value)}
                      aria-label="Deck name"
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void handleRenameBuilderDeck()}
                    >
                      Save Details
                    </button>
                    <span
                      className={
                        validation.status === 'ready'
                          ? 'badge badge-ok'
                          : validation.status === 'warn'
                            ? 'badge badge-warn'
                            : 'badge'
                      }
                      title={validation.detail}
                    >
                      {validation.label}
                    </span>
                    <span className="rack-meta">
                      {summary.totalCards} TOTAL · {summary.ownedCopies} OWNED · {summary.virtualCopies} VIRTUAL
                    </span>
                  </div>
                  <div className="row-gap wrap">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        handleSelectCatalogGame(builderDeck.gameId);
                        setSubTab('catalog');
                      }}
                    >
                      + Browse All Cards
                    </button>
                    {onPlayVirtualDeck && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={summary.totalCards === 0}
                        onClick={() => onPlayVirtualDeck(builderDeck)}
                      >
                        Load &amp; Play in Arena →
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  className="code-box"
                  rows={2}
                  value={deckEditDesc}
                  onChange={(e) => setDeckEditDesc(e.target.value)}
                  placeholder="Deck description, gameplan, combos, or sideboard notes…"
                  aria-label="Deck description"
                />

                {builderDeck.entries.length === 0 ? (
                  <p className="muted-note">
                    This deck is empty. Click <strong>+ Browse All Cards</strong> to add cards with full artwork!
                  </p>
                ) : (
                  <div className="catalog-grid">
                    {builderDeck.entries.map((entry) => {
                      const owned = findOwnedLibraryCard(
                        ownedLookup,
                        builderDeck.gameId,
                        entry.cardId,
                        entry.name,
                      );
                      const img = entry.thumbUrl ?? entry.imageUrl;
                      return (
                        <article key={entry.cardId} className="catalog-card">
                          <button
                            type="button"
                            className="catalog-art-wrap catalog-art-btn"
                            aria-label={`Inspect ${entry.name}`}
                            onClick={() =>
                              setInspectedCard({
                                id: entry.externalCardId ?? entry.cardId,
                                gameId: builderDeck.gameId,
                                name: entry.name,
                                type: entry.type,
                                imageUrl: entry.imageUrl,
                                thumbUrl: entry.thumbUrl,
                                stats: { ...entry.stats },
                                effect: entry.effect,
                                accentColor: entry.accentColor,
                                nfcUid: owned?.nfcUids[0],
                                source: owned ? owned.source : 'api',
                              })
                            }
                          >
                            {img ? (
                              <img
                                src={img}
                                alt={entry.name}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="catalog-art-img"
                              />
                            ) : (
                              <div className="catalog-art-fallback">
                                <span>{entry.name.slice(0, 2).toUpperCase()}</span>
                                <small>{entry.type ?? gameName(builderDeck.gameId)}</small>
                              </div>
                            )}
                            {owned ? (
                              <NfcOwnedBadge count={owned.nfcUids.length} size="md" />
                            ) : (
                              <span className="virtual-card-corner" title="Virtual card (no NFC tag bound yet)">
                                VIRTUAL
                              </span>
                            )}
                          </button>
                          <div className="catalog-card-body">
                            <strong className="catalog-card-name" title={entry.name}>
                              {entry.name}
                            </strong>
                            <div className="row-between">
                              <div className="copy-stepper">
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => void handleAdjustDeckEntry(builderDeck, entry, -1)}
                                >
                                  −
                                </button>
                                <span className="copy-qty">×{entry.count}</span>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => void handleAdjustDeckEntry(builderDeck, entry, 1)}
                                >
                                  +
                                </button>
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                onClick={() => void handleAdjustDeckEntry(builderDeck, entry, -entry.count)}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}
        </div>
      </div>

      <CardDetailDialog
        card={inspectedCard}
        gameName={inspectedCard ? gameName(inspectedCard.gameId) : ''}
        ownedCount={
          inspectedCard
            ? (findOwnedLibraryCard(
                ownedLookup,
                inspectedCard.gameId,
                inspectedCard.id,
                inspectedCard.name,
              )?.nfcUids.length ?? 0)
            : 0
        }
        isSaved={
          inspectedCard
            ? savedCardIds.has(`${inspectedCard.gameId}:${inspectedCard.id}`)
            : false
        }
        hideDeckControls={
          inspectedCard ? getGameById(inspectedCard.gameId).cardSource.type === 'playing-cards' : false
        }
        playingCardTheme={playingCardTheme}
        activeDeckName={
          inspectedCard
            ? (
                (builderDeck?.gameId === inspectedCard.gameId
                  ? builderDeck
                  : decks.find((d) => d.gameId === inspectedCard.gameId))?.name ?? null
              )
            : null
        }
        qtyInDeck={
          inspectedCard
            ? deckEntryCounts(
                builderDeck?.gameId === inspectedCard.gameId
                  ? builderDeck
                  : decks.find((d) => d.gameId === inspectedCard.gameId) ?? null,
                inspectedCard.gameId,
                inspectedCard.id,
                inspectedCard.name,
              )
            : 0
        }
        onClose={() => setInspectedCard(null)}
        onAdjustDeck={(delta) => {
          if (!inspectedCard) return;
          void handleAdjustDeckCard(
            inspectedCard.gameId,
            inspectedCard,
            delta,
            inspectedCard.thumbUrl ?? inspectedCard.imageUrl,
          );
        }}
        onSaveToCollection={() => {
          if (!inspectedCard) return;
          void handleSaveCatalogCard({
            ...inspectedCard,
            thumbUrl: inspectedCard.thumbUrl ?? inspectedCard.imageUrl,
          });
        }}
        onSummon={() => {
          if (!inspectedCard) return;
          const owned = findOwnedLibraryCard(
            ownedLookup,
            inspectedCard.gameId,
            inspectedCard.id,
            inspectedCard.name,
          );
          onSummonCard(
            inspectedCard.gameId,
            owned ? { ...inspectedCard, nfcUid: owned.nfcUids[0] } : inspectedCard,
          );
          onAfterSummon?.();
        }}
      />
    </div>
  );
}
