import { BUILT_IN_GAMES, getCustomCardsForGame } from '../games/registry';
import type { ActiveCard, CardEffectsMap, GameConfig, LibraryCard, Model3DConfig } from '../types';

const DB_NAME = 'tcgfield-library-v1';
const DB_VERSION = 1;
const STORE_NAME = 'cards';
const MIGRATION_KEY = 'tcgfield.libraryMigrated.v1';

// In-memory fallback used when IndexedDB is unavailable (e.g. strict private browsing)
const memoryStore = new Map<string, LibraryCard>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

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

async function getAllRaw(): Promise<LibraryCard[]> {
  const db = await openDb();
  if (!db) return Array.from(memoryStore.values());
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as LibraryCard[]) ?? []);
      req.onerror = () => resolve(Array.from(memoryStore.values()));
    } catch {
      resolve(Array.from(memoryStore.values()));
    }
  });
}

async function getRaw(id: string): Promise<LibraryCard | null> {
  const db = await openDb();
  if (!db) return memoryStore.get(id) ?? null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as LibraryCard | undefined) ?? null);
      req.onerror = () => resolve(memoryStore.get(id) ?? null);
    } catch {
      resolve(memoryStore.get(id) ?? null);
    }
  });
}

async function putRaw(card: LibraryCard): Promise<void> {
  memoryStore.set(card.id, card);
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(card);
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
  if (!db) return;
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

export function normalizeNfcUid(uid: string): string {
  return uid.trim().toUpperCase();
}

export function hammingDistanceHex(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 64;
  let dist = Math.abs(a.length - b.length) * 4;
  for (let i = 0; i < len; i++) {
    const na = parseInt(a[i], 16);
    const nb = parseInt(b[i], 16);
    if (Number.isNaN(na) || Number.isNaN(nb)) return 64;
    let x = na ^ nb;
    while (x) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
}

export function toActiveCard(card: LibraryCard): ActiveCard {
  return {
    id: card.externalCardId ?? card.id,
    name: card.name,
    type: card.type,
    imageUrl: card.imageUrl,
    scanThumbUrl: card.scanThumbUrl,
    visualHash: card.visualHash,
    stats: { ...card.stats },
    effect: card.effect,
    accentColor: card.accentColor,
    nfcUid: card.nfcUids[0],
    model3d: card.model3d,
    effects: card.effects,
    source: card.source,
  };
}

function canonicalLibraryId(game: GameConfig, card: ActiveCard): string {
  if (card.source === 'custom' || card.id.startsWith(`${game.id}:`)) {
    return card.id;
  }
  if (card.id.startsWith('local-')) {
    const slug = card.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return `${game.id}:local-${slug || card.id}`;
  }
  return `${game.id}:${card.id}`;
}

export async function listLibraryCards(filter?: {
  gameId?: string;
  category?: string;
  nfcOnly?: boolean;
  query?: string;
}): Promise<LibraryCard[]> {
  let list = await getAllRaw();
  if (filter?.gameId && filter.gameId !== 'all') {
    list = list.filter((c) => c.gameId === filter.gameId);
  }
  if (filter?.category && filter.category !== 'all') {
    const targetCat = filter.category.toLowerCase();
    list = list.filter((c) => c.categories.some((cat) => cat.toLowerCase() === targetCat));
  }
  if (filter?.nfcOnly) {
    list = list.filter((c) => c.nfcUids.length > 0);
  }
  if (filter?.query && filter.query.trim()) {
    const q = filter.query.trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.type?.toLowerCase().includes(q) ?? false) ||
        c.categories.some((cat) => cat.toLowerCase().includes(q)) ||
        c.nfcUids.some((u) => u.toLowerCase().includes(q)),
    );
  }
  return list.sort((a, b) => b.lastScannedAt - a.lastScannedAt);
}

export async function getLibraryCardById(id: string): Promise<LibraryCard | null> {
  return getRaw(id);
}

export async function findLibraryCardByNfcUid(uid: string, gameId?: string): Promise<LibraryCard | null> {
  const norm = normalizeNfcUid(uid);
  if (!norm) return null;
  const all = await getAllRaw();
  const matches = all.filter((c) => c.nfcUids.includes(norm));
  if (matches.length === 0) return null;
  if (gameId) {
    const exactGame = matches.find((c) => c.gameId === gameId);
    if (exactGame) return exactGame;
  }
  return matches.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export async function findLibraryCardByVisualHash(
  gameId: string,
  hash: string,
  maxHamming = 12,
): Promise<{ card: LibraryCard; distance: number } | null> {
  if (!hash) return null;
  const all = await getAllRaw();
  let best: { card: LibraryCard; distance: number } | null = null;
  for (const card of all) {
    if (card.gameId !== gameId || !card.visualHash) continue;
    const distance = hammingDistanceHex(hash, card.visualHash);
    if (distance <= maxHamming && (!best || distance < best.distance)) {
      best = { card, distance };
    }
  }
  return best;
}

async function stripUidFromOtherCards(uid: string, keepCardId: string, now: number): Promise<string | undefined> {
  const all = await getAllRaw();
  let reassignedFrom: string | undefined;
  for (const other of all) {
    if (other.id === keepCardId) continue;
    if (other.nfcUids.includes(uid)) {
      reassignedFrom = other.name;
      await putRaw({
        ...other,
        nfcUids: other.nfcUids.filter((u) => u !== uid),
        updatedAt: now,
      });
    }
  }
  return reassignedFrom;
}

export async function upsertScannedCard(
  game: GameConfig,
  card: ActiveCard,
  opts?: {
    categories?: string[];
    nfcUid?: string;
    visualHash?: string;
    scanThumbUrl?: string;
    incrementScan?: boolean;
  },
): Promise<LibraryCard> {
  const now = Date.now();
  const id = canonicalLibraryId(game, card);
  const existing = await getRaw(id);
  const increment = opts?.incrementScan !== false;
  const incomingUid = normalizeNfcUid(opts?.nfcUid ?? card.nfcUid ?? '');

  if (incomingUid) {
    await stripUidFromOtherCards(incomingUid, id, now);
  }

  const mergedCategories = Array.from(
    new Set([
      ...(existing?.categories ?? []),
      ...(opts?.categories ?? []).map((c) => c.trim()).filter(Boolean),
    ]),
  );

  const mergedUids = Array.from(
    new Set([...(existing?.nfcUids ?? []), ...(incomingUid ? [incomingUid] : [])]),
  );

  const shouldRefreshMeta = !existing || card.source === 'api' || card.source === 'custom';

  const record: LibraryCard = {
    id,
    gameId: game.id,
    apiSource: existing?.apiSource ?? game.cardSource.type,
    externalCardId: card.source === 'api' ? card.id : (existing?.externalCardId ?? card.id),
    name: shouldRefreshMeta ? card.name : existing.name,
    type: shouldRefreshMeta ? (card.type ?? existing?.type) : existing.type,
    imageUrl: card.imageUrl ?? existing?.imageUrl,
    scanThumbUrl: opts?.scanThumbUrl ?? card.scanThumbUrl ?? existing?.scanThumbUrl,
    visualHash: opts?.visualHash ?? card.visualHash ?? existing?.visualHash,
    stats: shouldRefreshMeta ? { ...card.stats } : existing.stats,
    effect: card.effect ?? existing?.effect,
    accentColor: card.accentColor ?? existing?.accentColor ?? game.vfxTheme.primary,
    model3d: card.model3d ?? existing?.model3d,
    effects: card.effects ?? existing?.effects,
    categories: mergedCategories,
    nfcUids: mergedUids,
    scanCount: (existing?.scanCount ?? 0) + (increment ? 1 : 0),
    firstScannedAt: existing?.firstScannedAt ?? now,
    lastScannedAt: increment ? now : (existing?.lastScannedAt ?? now),
    updatedAt: now,
    source: card.source === 'api' ? 'api' : (existing?.source ?? card.source),
  };

  await putRaw(record);
  return record;
}

export async function updateCardCategories(cardId: string, categories: string[]): Promise<LibraryCard | null> {
  const existing = await getRaw(cardId);
  if (!existing) return null;
  const cleaned = Array.from(new Set(categories.map((c) => c.trim()).filter(Boolean)));
  const updated: LibraryCard = { ...existing, categories: cleaned, updatedAt: Date.now() };
  await putRaw(updated);
  return updated;
}

export async function updateCardMediaAndEffects(
  cardId: string,
  patch: { model3d?: Model3DConfig; effects?: CardEffectsMap; effect?: string },
): Promise<LibraryCard | null> {
  const existing = await getRaw(cardId);
  if (!existing) return null;
  const updated: LibraryCard = {
    ...existing,
    model3d: patch.model3d && patch.model3d.url.trim() ? patch.model3d : undefined,
    effects: patch.effects && Object.keys(patch.effects).length > 0 ? patch.effects : undefined,
    effect: patch.effect !== undefined ? (patch.effect.trim() || undefined) : existing.effect,
    updatedAt: Date.now(),
  };
  await putRaw(updated);
  return updated;
}

export async function updateCardDescription(cardId: string, effect: string): Promise<LibraryCard | null> {
  const existing = await getRaw(cardId);
  if (!existing) return null;
  const updated: LibraryCard = {
    ...existing,
    effect: effect.trim() || undefined,
    updatedAt: Date.now(),
  };
  await putRaw(updated);
  return updated;
}

export async function bindOrRemapNfcUid(
  cardId: string,
  nfcUid: string,
): Promise<{ card: LibraryCard; reassignedFrom?: string } | null> {
  const norm = normalizeNfcUid(nfcUid);
  if (!norm) return null;
  const existing = await getRaw(cardId);
  if (!existing) return null;
  const now = Date.now();
  const reassignedFrom = await stripUidFromOtherCards(norm, cardId, now);
  const updated: LibraryCard = {
    ...existing,
    nfcUids: Array.from(new Set([...existing.nfcUids, norm])),
    updatedAt: now,
  };
  await putRaw(updated);
  return { card: updated, reassignedFrom };
}

export async function removeNfcUid(cardId: string, nfcUid: string): Promise<LibraryCard | null> {
  const norm = normalizeNfcUid(nfcUid);
  const existing = await getRaw(cardId);
  if (!existing) return null;
  const updated: LibraryCard = {
    ...existing,
    nfcUids: existing.nfcUids.filter((u) => u !== norm),
    updatedAt: Date.now(),
  };
  await putRaw(updated);
  return updated;
}

export async function deleteLibraryCard(cardId: string): Promise<void> {
  await deleteRaw(cardId);
}

export async function mergeRemoteLibrary(
  remoteCards: LibraryCard[],
): Promise<{ added: number; updated: number }> {
  let added = 0;
  let updated = 0;
  const localMap = new Map((await getAllRaw()).map((c) => [c.id, c]));

  for (const remote of remoteCards) {
    if (!remote || !remote.id || !remote.name || !remote.gameId) continue;
    const local = localMap.get(remote.id);
    if (!local) {
      const cleaned: LibraryCard = {
        ...remote,
        categories: Array.isArray(remote.categories) ? remote.categories : [],
        nfcUids: Array.isArray(remote.nfcUids)
          ? Array.from(new Set(remote.nfcUids.map(normalizeNfcUid).filter(Boolean)))
          : [],
        scanCount: Math.max(0, Number(remote.scanCount) || 0),
        firstScannedAt: remote.firstScannedAt || Date.now(),
        lastScannedAt: remote.lastScannedAt || Date.now(),
        updatedAt: remote.updatedAt || Date.now(),
      };
      localMap.set(cleaned.id, cleaned);
      added++;
      continue;
    }

    const remoteWins = (remote.updatedAt || 0) >= (local.updatedAt || 0);
    const merged: LibraryCard = {
      ...(remoteWins ? remote : local),
      imageUrl: remoteWins
        ? (remote.imageUrl ?? local.imageUrl)
        : (local.imageUrl ?? remote.imageUrl),
      scanThumbUrl: remoteWins
        ? (remote.scanThumbUrl ?? local.scanThumbUrl)
        : (local.scanThumbUrl ?? remote.scanThumbUrl),
      visualHash: remoteWins
        ? (remote.visualHash ?? local.visualHash)
        : (local.visualHash ?? remote.visualHash),
      model3d: remoteWins
        ? (remote.model3d ?? local.model3d)
        : (local.model3d ?? remote.model3d),
      effects: remoteWins
        ? (remote.effects ?? local.effects)
        : (local.effects ?? remote.effects),
      categories: Array.from(
        new Set([...(local.categories ?? []), ...(remote.categories ?? [])]),
      ),
      nfcUids: Array.from(
        new Set([
          ...(remoteWins ? remote.nfcUids ?? [] : local.nfcUids ?? []),
          ...(remoteWins ? local.nfcUids ?? [] : remote.nfcUids ?? []),
        ].map(normalizeNfcUid).filter(Boolean)),
      ),
      scanCount: Math.max(local.scanCount || 0, remote.scanCount || 0),
      firstScannedAt: Math.min(
        local.firstScannedAt || Number.MAX_SAFE_INTEGER,
        remote.firstScannedAt || Number.MAX_SAFE_INTEGER,
      ),
      lastScannedAt: Math.max(local.lastScannedAt || 0, remote.lastScannedAt || 0),
      updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
    };
    if (!Number.isFinite(merged.firstScannedAt)) merged.firstScannedAt = merged.lastScannedAt;
    localMap.set(merged.id, merged);
    updated++;
  }

  // Conflict-free NFC UID pass: newest updatedAt card keeps any colliding UID
  const ordered = Array.from(localMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const claimedUids = new Set<string>();
  for (const card of ordered) {
    const uniqueUids = card.nfcUids.filter((uid) => {
      if (claimedUids.has(uid)) return false;
      claimedUids.add(uid);
      return true;
    });
    await putRaw({ ...card, nfcUids: uniqueUids });
  }

  return { added, updated };
}

export async function exportLibraryJson(): Promise<string> {
  const cards = await listLibraryCards();
  return JSON.stringify(
    {
      schema: 'tcgfield-library-v1',
      exportedAt: new Date().toISOString(),
      cards,
    },
    null,
    2,
  );
}

export async function importLibraryJson(raw: string): Promise<{ added: number; updated: number }> {
  const parsed = JSON.parse(raw) as unknown;
  let cards: LibraryCard[] = [];
  if (Array.isArray(parsed)) {
    cards = parsed as LibraryCard[];
  } else if (parsed && typeof parsed === 'object' && 'cards' in parsed && Array.isArray((parsed as { cards: unknown }).cards)) {
    cards = (parsed as { cards: LibraryCard[] }).cards;
  } else {
    throw new Error('Invalid library backup format.');
  }
  return mergeRemoteLibrary(cards);
}

export async function migrateLegacyCustomCards(): Promise<void> {
  try {
    if (localStorage.getItem(MIGRATION_KEY) === '1') return;
  } catch {
    // Continue even if localStorage is blocked
  }

  for (const game of BUILT_IN_GAMES) {
    const customs = getCustomCardsForGame(game.id);
    for (const c of customs) {
      const existing = await getRaw(c.id);
      if (existing) continue;
      await upsertScannedCard(
        game,
        {
          id: c.id,
          name: c.name,
          type: c.type,
          imageUrl:
            c.image && (c.image.startsWith('http') || c.image.startsWith('data:'))
              ? c.image
              : undefined,
          stats: c.stats,
          effect: c.effect,
          accentColor: c.ledColor,
          nfcUid: c.nfcUid,
          source: 'custom',
        },
        { incrementScan: false },
      );
    }
  }

  try {
    localStorage.setItem(MIGRATION_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}
