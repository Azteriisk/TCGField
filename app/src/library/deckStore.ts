import type { ActiveCard, LibraryCard, VirtualDeck, VirtualDeckEntry } from '../types';

const DB_NAME = 'tcgfield-decks-v1';
const DB_VERSION = 1;
const STORE_NAME = 'decks';
const LS_FALLBACK_KEY = 'tcgfield.virtualDecks.v1';

const memoryStore = new Map<string, VirtualDeck>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function readLocalFallback(): VirtualDeck[] {
  try {
    if (typeof localStorage === 'undefined') return Array.from(memoryStore.values());
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return Array.from(memoryStore.values());
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as VirtualDeck[]) : Array.from(memoryStore.values());
  } catch {
    return Array.from(memoryStore.values());
  }
}

function writeLocalFallback(decks: VirtualDeck[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(decks));
    }
  } catch {
    // ignore storage quota errors
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('gameId', 'gameId', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function getAllRaw(): Promise<VirtualDeck[]> {
  const db = await openDb();
  if (!db) {
    const ls = readLocalFallback();
    for (const d of ls) memoryStore.set(d.id, d);
    return Array.from(memoryStore.values());
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as VirtualDeck[]) ?? []);
      req.onerror = () => resolve(readLocalFallback());
    } catch {
      resolve(readLocalFallback());
    }
  });
}

async function getRaw(id: string): Promise<VirtualDeck | null> {
  const db = await openDb();
  if (!db) return memoryStore.get(id) ?? readLocalFallback().find((d) => d.id === id) ?? null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as VirtualDeck | undefined) ?? null);
      req.onerror = () => resolve(memoryStore.get(id) ?? null);
    } catch {
      resolve(memoryStore.get(id) ?? null);
    }
  });
}

async function putRaw(deck: VirtualDeck): Promise<void> {
  memoryStore.set(deck.id, deck);
  const db = await openDb();
  if (!db) {
    writeLocalFallback(Array.from(memoryStore.values()));
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(deck);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteRaw(id: string): Promise<void> {
  memoryStore.delete(id);
  const db = await openDb();
  if (!db) {
    writeLocalFallback(Array.from(memoryStore.values()));
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// Pure NFC Ownership Lookup Helpers
// ============================================================================

export interface OwnedLookup {
  byId: Map<string, LibraryCard>;
  byName: Map<string, LibraryCard>;
}

/**
 * Indexes ONLY library cards that have at least one registered NFC tag UID.
 * Supports lookup by canonical ID, `${gameId}:${externalCardId}`, or game-scoped name.
 */
export function buildOwnedLookup(libraryCards: LibraryCard[]): OwnedLookup {
  const byId = new Map<string, LibraryCard>();
  const byName = new Map<string, LibraryCard>();

  for (const card of libraryCards) {
    if (!card || !Array.isArray(card.nfcUids) || card.nfcUids.length === 0) continue;

    byId.set(card.id, card);
    if (card.externalCardId) {
      byId.set(`${card.gameId}:${card.externalCardId}`, card);
      byId.set(card.externalCardId, card);
    }

    const nameKey = `${card.gameId}::${card.name.trim().toLowerCase()}`;
    const existing = byName.get(nameKey);
    if (
      !existing ||
      card.nfcUids.length > existing.nfcUids.length ||
      (card.nfcUids.length === existing.nfcUids.length && card.updatedAt > existing.updatedAt)
    ) {
      byName.set(nameKey, card);
    }
  }

  return { byId, byName };
}

export function findOwnedLibraryCard(
  lookup: OwnedLookup,
  gameId: string,
  cardId: string,
  name: string,
): LibraryCard | null {
  if (cardId) {
    const exact = lookup.byId.get(cardId);
    if (exact && exact.gameId === gameId) return exact;
    const scoped = lookup.byId.get(`${gameId}:${cardId}`);
    if (scoped) return scoped;
  }
  const nameKey = `${gameId}::${name.trim().toLowerCase()}`;
  return lookup.byName.get(nameKey) ?? null;
}

// ============================================================================
// Pure Virtual Deck Helpers
// ============================================================================

export function defaultMaxCopiesForGame(gameId: string): number {
  if (gameId === 'yugioh') return 3;
  if (gameId === 'playing-cards') return 1;
  return 4;
}

export function getOpeningHandSize(gameId: string): number {
  if (gameId === 'yugioh') return 5;
  if (gameId === 'mtg' || gameId === 'pokemon') return 7;
  return 5;
}

export function isExtraDeckEntry(
  gameId: string,
  entry: Pick<VirtualDeckEntry, 'type' | 'section'>,
): boolean {
  if (entry.section === 'extra') return true;
  if (gameId === 'yugioh' && entry.type) {
    return /\b(fusion|synchro|xyz|link)\b/i.test(entry.type);
  }
  return false;
}

export function getMainDeckCount(deck: VirtualDeck): number {
  return deck.entries.reduce(
    (s, e) => (isExtraDeckEntry(deck.gameId, e) || e.section === 'side' ? s : s + Math.max(0, e.count)),
    0,
  );
}

export function getExtraDeckCount(deck: VirtualDeck): number {
  return deck.entries.reduce(
    (s, e) => (isExtraDeckEntry(deck.gameId, e) ? s + Math.max(0, e.count) : s),
    0,
  );
}

export function toVirtualDeckEntry(
  gameId: string,
  card: ActiveCard,
  thumbUrl?: string,
): VirtualDeckEntry {
  const externalCardId = card.id.startsWith(`${gameId}:`)
    ? card.id.slice(gameId.length + 1)
    : card.id;
  const section: VirtualDeckEntry['section'] =
    gameId === 'yugioh' && card.type && /\b(fusion|synchro|xyz|link)\b/i.test(card.type)
      ? 'extra'
      : 'main';
  return {
    cardId: card.id.startsWith(`${gameId}:`) ? card.id : `${gameId}:${card.id}`,
    externalCardId,
    name: card.name,
    type: card.type,
    imageUrl: card.imageUrl,
    thumbUrl: thumbUrl ?? card.imageUrl ?? card.scanThumbUrl,
    stats: { ...card.stats },
    effect: card.effect,
    accentColor: card.accentColor,
    count: 1,
    section,
  };
}

export function upsertDeckEntryCount(
  entries: VirtualDeckEntry[],
  entry: Omit<VirtualDeckEntry, 'count'>,
  delta: number,
  maxCopies = 4,
): VirtualDeckEntry[] {
  const isUnlimitedBasic = Boolean(entry.type && /basic\s+(land|energy)/i.test(entry.type));
  const cap = isUnlimitedBasic ? 40 : Math.max(1, maxCopies);
  const idx = entries.findIndex(
    (e) =>
      e.cardId === entry.cardId ||
      (entry.externalCardId && e.externalCardId === entry.externalCardId && e.name.toLowerCase() === entry.name.toLowerCase()),
  );

  if (idx < 0) {
    if (delta <= 0) return entries;
    return [
      ...entries,
      {
        ...entry,
        stats: { ...entry.stats },
        count: Math.min(cap, delta),
      },
    ];
  }

  const nextCount = entries[idx].count + delta;
  if (nextCount <= 0) {
    return entries.filter((_, i) => i !== idx);
  }
  const clamped = Math.min(cap, nextCount);
  const copy = [...entries];
  copy[idx] = {
    ...copy[idx],
    ...entry,
    imageUrl: entry.imageUrl ?? copy[idx].imageUrl,
    thumbUrl: entry.thumbUrl ?? copy[idx].thumbUrl,
    effect: entry.effect ?? copy[idx].effect,
    count: clamped,
  };
  return copy;
}

export function getDeckSummary(
  deck: VirtualDeck,
  owned: OwnedLookup,
): {
  totalCards: number;
  uniqueCards: number;
  ownedCopies: number;
  virtualCopies: number;
  ownedUnique: number;
} {
  let totalCards = 0;
  let ownedCopies = 0;
  let ownedUnique = 0;
  for (const e of deck.entries) {
    const qty = Math.max(0, e.count);
    totalCards += qty;
    const isOwned = Boolean(findOwnedLibraryCard(owned, deck.gameId, e.cardId, e.name));
    if (isOwned) {
      ownedCopies += qty;
      ownedUnique += 1;
    }
  }
  return {
    totalCards,
    uniqueCards: deck.entries.length,
    ownedCopies,
    virtualCopies: Math.max(0, totalCards - ownedCopies),
    ownedUnique,
  };
}

export function secureRandomFloat(): number {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  return Math.random();
}

export function shuffleCards<T>(
  cards: readonly T[],
  rng: () => number = secureRandomFloat,
): T[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function entryToActiveCard(
  deck: VirtualDeck,
  entry: VirtualDeckEntry,
  owned: OwnedLookup,
): ActiveCard {
  const ownedMatch = findOwnedLibraryCard(owned, deck.gameId, entry.cardId, entry.name);
  return {
    id: entry.externalCardId ?? entry.cardId,
    name: entry.name,
    type: entry.type,
    imageUrl: entry.imageUrl ?? ownedMatch?.imageUrl,
    scanThumbUrl: ownedMatch?.scanThumbUrl,
    stats: { ...entry.stats },
    effect: entry.effect ?? ownedMatch?.effect,
    accentColor: entry.accentColor ?? ownedMatch?.accentColor,
    nfcUid: ownedMatch?.nfcUids[0],
    model3d: ownedMatch?.model3d,
    effects: ownedMatch?.effects,
    source: ownedMatch ? ownedMatch.source : 'api',
  };
}

export function buildShuffledVirtualPile(
  deck: VirtualDeck,
  owned: OwnedLookup,
  rng: () => number = secureRandomFloat,
): ActiveCard[] {
  const pile: ActiveCard[] = [];
  for (const entry of deck.entries) {
    if (isExtraDeckEntry(deck.gameId, entry) || entry.section === 'side') continue;
    const qty = Math.max(0, entry.count);
    for (let i = 0; i < qty; i++) {
      pile.push(entryToActiveCard(deck, entry, owned));
    }
  }
  return shuffleCards(pile, rng);
}

export interface VirtualDeckOpening {
  hand: ActiveCard[];
  pile: ActiveCard[];
  extraDeck: ActiveCard[];
  commander: ActiveCard | null;
  recommendedVariant: string | null;
}

/**
 * Shuffles a virtual deck using unbiased Fisher-Yates and deals the opening hand.
 * For 100-card MTG Commander decks, separates the Commander (first Legendary
 * Creature/Planeswalker) into the Command Zone and shuffles the remaining 99.
 * For Yu-Gi-Oh! decks, separates Extra Deck monsters (Fusion/Synchro/Xyz/Link)
 * into `extraDeck` so they are never drawn into the Main Deck hand.
 */
export function dealVirtualDeckOpening(
  deck: VirtualDeck,
  owned: OwnedLookup,
  rng: () => number = secureRandomFloat,
): VirtualDeckOpening {
  const mainTotal = getMainDeckCount(deck);
  const firstEntry = deck.entries[0];
  const isMtgCommander =
    deck.gameId === 'mtg' &&
    mainTotal === 100 &&
    Boolean(firstEntry && firstEntry.count === 1 && /legendary\s+(creature|planeswalker)/i.test(firstEntry.type ?? ''));

  let commander: ActiveCard | null = null;
  const rawPile: ActiveCard[] = [];
  const extraDeck: ActiveCard[] = [];

  for (let idx = 0; idx < deck.entries.length; idx++) {
    const entry = deck.entries[idx];
    if (entry.section === 'side') continue;
    const qty = Math.max(0, entry.count);
    if (isExtraDeckEntry(deck.gameId, entry)) {
      for (let i = 0; i < qty; i++) {
        extraDeck.push(entryToActiveCard(deck, entry, owned));
      }
      continue;
    }
    if (isMtgCommander && idx === 0) {
      commander = entryToActiveCard(deck, entry, owned);
      continue;
    }
    for (let i = 0; i < qty; i++) {
      rawPile.push(entryToActiveCard(deck, entry, owned));
    }
  }

  const shuffled = shuffleCards(rawPile, rng);
  const opening = getOpeningHandSize(deck.gameId);

  let recommendedVariant: string | null = null;
  if (deck.gameId === 'mtg') {
    recommendedVariant = mainTotal === 100 ? 'commander' : 'standard';
  } else if (deck.gameId === 'yugioh') {
    recommendedVariant = mainTotal >= 40 ? 'standard' : 'speed-duel';
  }

  return {
    hand: shuffled.slice(0, opening),
    pile: shuffled.slice(opening),
    extraDeck,
    commander,
    recommendedVariant,
  };
}

// ============================================================================
// Persistence CRUD
// ============================================================================

export async function listVirtualDecks(gameId?: string): Promise<VirtualDeck[]> {
  let all = await getAllRaw();
  if (gameId && gameId !== 'all') {
    all = all.filter((d) => d.gameId === gameId);
  }
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getVirtualDeck(id: string): Promise<VirtualDeck | null> {
  return getRaw(id);
}

export async function saveVirtualDeck(deck: VirtualDeck): Promise<VirtualDeck> {
  const updated: VirtualDeck = { ...deck, updatedAt: Date.now() };
  await putRaw(updated);
  return updated;
}

export async function createVirtualDeck(
  gameId: string,
  name: string,
  description?: string,
): Promise<VirtualDeck> {
  const now = Date.now();
  const deck: VirtualDeck = {
    id: `deck-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Deck',
    gameId,
    description: description?.trim() || undefined,
    entries: [],
    createdAt: now,
    updatedAt: now,
  };
  await putRaw(deck);
  return deck;
}

export async function deleteVirtualDeck(id: string): Promise<void> {
  await deleteRaw(id);
}

export async function duplicateVirtualDeck(deck: VirtualDeck): Promise<VirtualDeck> {
  const now = Date.now();
  const copy: VirtualDeck = {
    ...deck,
    id: `deck-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${deck.name} (Copy)`,
    entries: deck.entries.map((e) => ({ ...e, stats: { ...e.stats } })),
    createdAt: now,
    updatedAt: now,
  };
  await putRaw(copy);
  return copy;
}

export function exportDeckJson(deck: VirtualDeck): string {
  return JSON.stringify(
    {
      schema: 'tcgfield-deck-v1',
      exportedAt: new Date().toISOString(),
      deck,
    },
    null,
    2,
  );
}
