import type { LibraryCard, MatchRecord, PlayerId } from '../types';

const DB_NAME = 'tcgfield-stats-v1';
const DB_VERSION = 1;
const STORE_NAME = 'matches';

// In-memory fallback used when IndexedDB is unavailable (e.g. strict private browsing)
const memoryMatches = new Map<string, MatchRecord>();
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
          store.createIndex('endedAt', 'endedAt', { unique: false });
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

export async function recordMatch(rec: MatchRecord): Promise<void> {
  memoryMatches.set(rec.id, rec);
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listMatches(): Promise<MatchRecord[]> {
  const db = await openDb();
  if (!db) {
    return Array.from(memoryMatches.values()).sort((a, b) => b.endedAt - a.endedAt);
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = ((req.result as MatchRecord[]) ?? []).slice();
        rows.sort((a, b) => b.endedAt - a.endedAt);
        resolve(rows);
      };
      req.onerror = () => {
        resolve(Array.from(memoryMatches.values()).sort((a, b) => b.endedAt - a.endedAt));
      };
    } catch {
      resolve(Array.from(memoryMatches.values()).sort((a, b) => b.endedAt - a.endedAt));
    }
  });
}

export async function clearMatches(): Promise<void> {
  memoryMatches.clear();
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function exportMatchesJson(): Promise<string> {
  const matches = await listMatches();
  return JSON.stringify(
    {
      schema: 'tcgfield-stats-v1',
      exportedAt: new Date().toISOString(),
      matches,
    },
    null,
    2,
  );
}

export interface GameStatsBreakdown {
  gameId: string;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRatePct: number;
}

export interface TopCardStat {
  name: string;
  gameId: string;
  plays: number;
  wins: number;
}

export interface StatsSummary {
  totalMatches: number;
  completedMatches: number;
  localWins: number;
  localLosses: number;
  draws: number;
  winRatePct: number;
  avgTurns: number;
  totalDamage: number;
  biggestHit: { player: PlayerId; amount: number; cardName: string; gameId: string } | null;
  libraryTotal: number;
  nfcLinkedCount: number;
  byGame: GameStatsBreakdown[];
  topCards: TopCardStat[];
}

export function computeStatsSummary(
  matches: MatchRecord[],
  libraryCards: LibraryCard[],
): StatsSummary {
  let completedMatches = 0;
  let localWins = 0;
  let localLosses = 0;
  let draws = 0;
  let totalTurns = 0;
  let totalDamage = 0;
  let biggestHit: StatsSummary['biggestHit'] = null;

  const gameMap = new Map<string, { matches: number; wins: number; losses: number; draws: number }>();
  const cardMap = new Map<string, { name: string; gameId: string; plays: number; wins: number }>();

  for (const m of matches) {
    totalTurns += m.turns || 0;
    totalDamage += (m.totalDamageDealt?.p1 ?? 0) + (m.totalDamageDealt?.p2 ?? 0);

    if (m.biggestHit && (!biggestHit || m.biggestHit.amount > biggestHit.amount)) {
      biggestHit = { ...m.biggestHit, gameId: m.gameId };
    }

    let g = gameMap.get(m.gameId);
    if (!g) {
      g = { matches: 0, wins: 0, losses: 0, draws: 0 };
      gameMap.set(m.gameId, g);
    }
    g.matches++;

    if (m.winner !== 'unfinished') {
      completedMatches++;
      if (m.winner === 'draw') {
        draws++;
        g.draws++;
      } else if (m.winner === m.localPlayer) {
        localWins++;
        g.wins++;
      } else {
        localLosses++;
        g.losses++;
      }
    }

    for (const c of m.cardsPlayed ?? []) {
      const key = `${c.gameId}::${c.name.toLowerCase()}`;
      let entry = cardMap.get(key);
      if (!entry) {
        entry = { name: c.name, gameId: c.gameId, plays: 0, wins: 0 };
        cardMap.set(key, entry);
      }
      entry.plays += Math.max(1, c.count || 1);
      if (m.winner === c.player) {
        entry.wins += 1;
      }
    }
  }

  const byGame: GameStatsBreakdown[] = Array.from(gameMap.entries())
    .map(([gameId, g]) => {
      const decided = g.wins + g.losses;
      return {
        gameId,
        matches: g.matches,
        wins: g.wins,
        losses: g.losses,
        draws: g.draws,
        winRatePct: decided > 0 ? Math.round((g.wins / decided) * 100) : 0,
      };
    })
    .sort((a, b) => b.matches - a.matches);

  const topCards: TopCardStat[] = Array.from(cardMap.values())
    .sort((a, b) => b.plays - a.plays || b.wins - a.wins || a.name.localeCompare(b.name))
    .slice(0, 8);

  const decidedTotal = localWins + localLosses;

  return {
    totalMatches: matches.length,
    completedMatches,
    localWins,
    localLosses,
    draws,
    winRatePct: decidedTotal > 0 ? Math.round((localWins / decidedTotal) * 100) : 0,
    avgTurns: matches.length > 0 ? Number((totalTurns / matches.length).toFixed(1)) : 0,
    totalDamage,
    biggestHit,
    libraryTotal: libraryCards.length,
    nfcLinkedCount: libraryCards.filter((c) => c.nfcUids.length > 0).length,
    byGame,
    topCards,
  };
}
