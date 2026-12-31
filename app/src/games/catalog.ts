import type { CatalogCard, GameConfig } from '../types';
import { getQuickCards } from './adapters';
import {
  CATALOG_PAGE_SIZE,
  buildPokemonQuery,
  buildScryfallQuery,
  buildYgoCatalogUrl,
  type CatalogFilters,
} from './catalogQuery';
import { getCustomCardsForGame } from './registry';

export { CATALOG_PAGE_SIZE, buildPokemonQuery, buildScryfallQuery, buildYgoCatalogUrl };
export type { CatalogFilters };

const CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_HOST_GAP_MS = 350;

export interface CatalogPageResult {
  cards: CatalogCard[];
  total: number | null;
  hasMore: boolean;
  fromCache: boolean;
  note?: string;
}

// ============================================================================
// Game-Specific Filter Options
// ============================================================================

export const YGO_TYPES = [
  'Normal Monster',
  'Effect Monster',
  'Flip Effect Monster',
  'Ritual Monster',
  'Fusion Monster',
  'Synchro Monster',
  'XYZ Monster',
  'Pendulum Effect Monster',
  'Link Monster',
  'Spell Card',
  'Trap Card',
] as const;

export const YGO_ATTRIBUTES = ['DARK', 'LIGHT', 'WATER', 'FIRE', 'EARTH', 'WIND', 'DIVINE'] as const;

export const YGO_RACES = [
  'Dragon',
  'Spellcaster',
  'Warrior',
  'Fiend',
  'Zombie',
  'Machine',
  'Fairy',
  'Beast',
  'Beast-Warrior',
  'Winged Beast',
  'Aqua',
  'Pyro',
  'Rock',
  'Thunder',
  'Cyberse',
  'Normal',
  'Continuous',
  'Equip',
  'Field',
  'Quick-Play',
  'Counter',
] as const;

export const YGO_LEVELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const;

export const YGO_SORTS = [
  { id: 'name', label: 'Name (A–Z)' },
  { id: 'atk', label: 'ATK (High)' },
  { id: 'def', label: 'DEF (High)' },
  { id: 'level', label: 'Level' },
  { id: 'new', label: 'Newest' },
] as const;

export const MTG_COLORS = [
  { id: 'W', label: 'W', name: 'White', hex: '#F3EFE0' },
  { id: 'U', label: 'U', name: 'Blue', hex: '#38BDF8' },
  { id: 'B', label: 'B', name: 'Black', hex: '#8B7B99' },
  { id: 'R', label: 'R', name: 'Red', hex: '#FF5422' },
  { id: 'G', label: 'G', name: 'Green', hex: '#2FC27B' },
  { id: 'C', label: 'C', name: 'Colorless', hex: '#A39D92' },
] as const;

export const MTG_TYPES = [
  'Creature',
  'Instant',
  'Sorcery',
  'Enchantment',
  'Artifact',
  'Planeswalker',
  'Land',
] as const;

export const MTG_RARITIES = ['common', 'uncommon', 'rare', 'mythic'] as const;

export const MTG_CMCS = [
  { id: '<=2', label: 'MV 0–2' },
  { id: '=3', label: 'MV 3' },
  { id: '=4', label: 'MV 4' },
  { id: '>=5', label: 'MV 5+' },
] as const;

export const MTG_SORTS = [
  { id: 'edhrec', label: 'Popular' },
  { id: 'name', label: 'Name (A–Z)' },
  { id: 'released', label: 'Newest' },
  { id: 'cmc', label: 'Mana Value' },
  { id: 'rarity', label: 'Rarity' },
] as const;

export const PKMN_SUPERTYPES = ['Pokémon', 'Trainer', 'Energy'] as const;

export const PKMN_TYPES = [
  'Fire',
  'Water',
  'Grass',
  'Lightning',
  'Psychic',
  'Fighting',
  'Darkness',
  'Metal',
  'Dragon',
  'Fairy',
  'Colorless',
] as const;

export const PKMN_SUBTYPES = [
  'Basic',
  'Stage 1',
  'Stage 2',
  'ex',
  'V',
  'VMAX',
  'VSTAR',
  'Supporter',
  'Item',
  'Stadium',
  'Special',
] as const;

export const PKMN_SORTS = [
  { id: 'name', label: 'Name (A–Z)' },
  { id: '-set.releaseDate', label: 'Newest' },
  { id: '-hp', label: 'HP (High)' },
] as const;

export const PC_SUITS = ['Spades', 'Hearts', 'Diamonds', 'Clubs', 'Wild'] as const;

export function createDefaultCatalogFilters(sourceType: GameConfig['cardSource']['type']): CatalogFilters {
  if (sourceType === 'scryfall') return { query: '', sort: 'edhrec', mtgColors: [] };
  if (sourceType === 'pokemontcg') return { query: '', sort: '-set.releaseDate' };
  if (sourceType === 'ygoprodeck') return { query: '', sort: 'name' };
  return { query: '', sort: 'name' };
}

// ============================================================================
// Polite Rate Limiter + TTL Cache
// ============================================================================

const pageCache = new Map<string, { expiresAt: number; result: CatalogPageResult }>();
const scryfallRawPageCache = new Map<
  string,
  { expiresAt: number; cards: CatalogCard[]; totalCards: number; hasMore: boolean }
>();
const lastHostFetchMs = new Map<string, number>();

async function waitForHostSlot(urlStr: string, signal?: AbortSignal): Promise<void> {
  let host = 'default';
  try {
    host = new URL(urlStr).hostname.toLowerCase();
  } catch {
    // ignore
  }
  const now = Date.now();
  const prev = lastHostFetchMs.get(host) ?? 0;
  const waitMs = Math.max(0, MIN_HOST_GAP_MS - (now - prev));
  if (waitMs > 0) {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, waitMs);
      const onAbort = () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
  lastHostFetchMs.set(host, Date.now());
}

function combineSignals(a?: AbortSignal, timeoutMs = 12000): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (a) {
    if (a.aborted) controller.abort();
    else a.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      a?.removeEventListener('abort', onAbort);
    },
  };
}

// ============================================================================
// Local Zero-API Generators (Playing Cards & Custom Games)
// ============================================================================

const ALL_PC_SUITS: Array<{ name: string; symbol: string; color: string; accent: string }> = [
  { name: 'Spades', symbol: '♠', color: 'Black', accent: '#38BDF8' },
  { name: 'Hearts', symbol: '♥', color: 'Red', accent: '#F43F5E' },
  { name: 'Diamonds', symbol: '♦', color: 'Red', accent: '#F43F5E' },
  { name: 'Clubs', symbol: '♣', color: 'Black', accent: '#38BDF8' },
];

const ALL_PC_RANKS: Array<{ rank: string; label: string; value: number }> = [
  { rank: 'A', label: 'Ace', value: 14 },
  { rank: '2', label: '2', value: 2 },
  { rank: '3', label: '3', value: 3 },
  { rank: '4', label: '4', value: 4 },
  { rank: '5', label: '5', value: 5 },
  { rank: '6', label: '6', value: 6 },
  { rank: '7', label: '7', value: 7 },
  { rank: '8', label: '8', value: 8 },
  { rank: '9', label: '9', value: 9 },
  { rank: '10', label: '10', value: 10 },
  { rank: 'J', label: 'Jack', value: 11 },
  { rank: 'Q', label: 'Queen', value: 12 },
  { rank: 'K', label: 'King', value: 13 },
];

function getPlayingCardsCatalog(game: GameConfig, filters: CatalogFilters, page: number): CatalogPageResult {
  const all: CatalogCard[] = [];
  for (const s of ALL_PC_SUITS) {
    for (const r of ALL_PC_RANKS) {
      all.push({
        id: `pc-${r.rank.toLowerCase()}-${s.name.toLowerCase()}`,
        gameId: game.id,
        name: `${r.rank} ${s.symbol} ${r.label} of ${s.name}`,
        type: `Playing Card · ${s.color}`,
        stats: { rank: r.rank, suit: `${s.symbol} ${s.name}`, value: r.value, color: s.color },
        accentColor: s.accent,
        setLabel: s.name,
        source: 'offline-fallback',
      });
    }
  }
  all.push({
    id: 'pc-joker',
    gameId: game.id,
    name: 'Joker ★',
    type: 'Wild Card',
    stats: { rank: 'JOKER', suit: '★', value: 15, color: 'Wild' },
    accentColor: '#FBBF24',
    setLabel: 'Wild',
    source: 'offline-fallback',
  });

  const q = filters.query.trim().toLowerCase();
  const filtered = all.filter((c) => {
    if (filters.pcSuit && c.setLabel?.toLowerCase() !== filters.pcSuit.toLowerCase()) return false;
    if (q && !c.name.toLowerCase().includes(q) && !String(c.stats.rank).toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const start = (page - 1) * CATALOG_PAGE_SIZE;
  const slice = filtered.slice(start, start + CATALOG_PAGE_SIZE);
  return {
    cards: slice,
    total: filtered.length,
    hasMore: start + slice.length < filtered.length,
    fromCache: true,
    note: 'Built-in 53-card deck (zero API calls)',
  };
}

function getCustomCatalog(game: GameConfig, filters: CatalogFilters, page: number): CatalogPageResult {
  const q = filters.query.trim().toLowerCase();
  const all: CatalogCard[] = getCustomCardsForGame(game.id)
    .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.effect?.toLowerCase().includes(q) ?? false))
    .map((c) => ({
      id: c.id,
      gameId: game.id,
      name: c.name,
      type: c.type,
      imageUrl: c.image && (c.image.startsWith('http') || c.image.startsWith('data:')) ? c.image : undefined,
      thumbUrl: c.image && (c.image.startsWith('http') || c.image.startsWith('data:')) ? c.image : undefined,
      stats: c.stats,
      effect: c.effect,
      accentColor: c.ledColor,
      nfcUid: c.nfcUid,
      model3d: c.model3d,
      effects: c.effects,
      source: 'custom',
    }));
  const start = (page - 1) * CATALOG_PAGE_SIZE;
  const slice = all.slice(start, start + CATALOG_PAGE_SIZE);
  return {
    cards: slice,
    total: all.length,
    hasMore: start + slice.length < all.length,
    fromCache: true,
    note: 'Local custom cards (zero API calls)',
  };
}

// ============================================================================
// Main Paginated Fetch Entrypoint
// ============================================================================

export async function fetchCatalogPage(
  game: GameConfig,
  filters: CatalogFilters,
  page: number,
  callerSignal?: AbortSignal,
): Promise<CatalogPageResult> {
  const safePage = Math.max(1, Math.floor(page));
  const sourceType = game.cardSource.type;

  if (sourceType === 'playing-cards') {
    return getPlayingCardsCatalog(game, filters, safePage);
  }
  if (sourceType === 'custom') {
    return getCustomCatalog(game, filters, safePage);
  }

  const cacheKey = `${game.id}|${JSON.stringify(filters)}|${safePage}`;
  const cached = pageCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.result, fromCache: true };
  }

  // ---- Yu-Gi-Oh! (YGOPRODeck v7 num/offset pagination) ----
  if (sourceType === 'ygoprodeck') {
    const base = game.cardSource.apiBaseUrl ?? 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
    const url = buildYgoCatalogUrl(base, filters, safePage, CATALOG_PAGE_SIZE);
    await waitForHostSlot(url, callerSignal);
    const { signal, cleanup } = combineSignals(callerSignal, 12000);
    try {
      const res = await fetch(url, { signal });
      if (res.status === 400) {
        const empty: CatalogPageResult = { cards: [], total: 0, hasMore: false, fromCache: false };
        pageCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: empty });
        return empty;
      }
      if (!res.ok) throw new Error(`YGOPRODeck HTTP ${res.status}`);
      const json = (await res.json()) as {
        data?: Array<{
          id: number;
          name: string;
          type?: string;
          race?: string;
          desc?: string;
          atk?: number;
          def?: number;
          level?: number;
          attribute?: string;
          card_images?: Array<{ image_url_small?: string; image_url?: string; image_url_cropped?: string }>;
        }>;
        meta?: { total_rows?: number; rows_remaining?: number };
      };
      const raw = json.data ?? [];
      const cards: CatalogCard[] = raw.map((c) => {
        const img = c.card_images?.[0];
        return {
          id: String(c.id),
          gameId: game.id,
          name: c.name,
          type: c.type,
          imageUrl: img?.image_url ?? img?.image_url_cropped,
          thumbUrl: img?.image_url_small ?? img?.image_url,
          stats: {
            atk: c.atk ?? '-',
            def: c.def ?? '-',
            level: c.level ?? '-',
            attribute: c.attribute ?? '-',
          },
          effect: c.desc,
          accentColor: game.vfxTheme.primary,
          setLabel: c.race ?? c.attribute,
          source: 'api',
        };
      });
      const total = typeof json.meta?.total_rows === 'number' ? json.meta.total_rows : null;
      const hasMore =
        typeof json.meta?.rows_remaining === 'number'
          ? json.meta.rows_remaining > 0
          : cards.length === CATALOG_PAGE_SIZE;
      const result: CatalogPageResult = { cards, total, hasMore, fromCache: false };
      pageCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });
      return result;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' && callerSignal?.aborted) throw err;
      if (safePage === 1) {
        const q = filters.query.trim().toLowerCase();
        const fb = getQuickCards(game)
          .filter((c) => !q || c.name.toLowerCase().includes(q))
          .map((c) => ({ ...c, gameId: game.id, thumbUrl: c.imageUrl }));
        return {
          cards: fb,
          total: fb.length,
          hasMore: false,
          fromCache: false,
          note: 'YGOPRODeck unreachable — showing cached starter cards.',
        };
      }
      throw err;
    } finally {
      cleanup();
    }
  }

  // ---- Magic: The Gathering (Scryfall 175-card page cached, sliced to 24/page) ----
  if (sourceType === 'scryfall') {
    const base = game.cardSource.apiBaseUrl ?? 'https://api.scryfall.com';
    const qStr = buildScryfallQuery(filters);
    const sortOrder = filters.sort || 'edhrec';
    const globalStart = (safePage - 1) * CATALOG_PAGE_SIZE;
    const apiPage = Math.floor(globalStart / 175) + 1;
    const sliceOffset = globalStart % 175;
    const rawKey = `${qStr}|${sortOrder}|p${apiPage}`;

    let bucket = scryfallRawPageCache.get(rawKey);
    let fromCache = false;
    if (bucket && bucket.expiresAt > Date.now()) {
      fromCache = true;
    } else {
      const url = new URL(`${base}/cards/search`);
      url.searchParams.set('q', qStr);
      url.searchParams.set('order', sortOrder);
      url.searchParams.set('page', String(apiPage));
      url.searchParams.set('unique', 'cards');
      await waitForHostSlot(url.toString(), callerSignal);
      const { signal, cleanup } = combineSignals(callerSignal, 12000);
      try {
        const res = await fetch(url.toString(), { signal });
        if (res.status === 404) {
          bucket = { expiresAt: Date.now() + CACHE_TTL_MS, cards: [], totalCards: 0, hasMore: false };
        } else if (!res.ok) {
          throw new Error(`Scryfall HTTP ${res.status}`);
        } else {
          const json = (await res.json()) as {
            total_cards?: number;
            has_more?: boolean;
            data?: Array<{
              id: string;
              name: string;
              type_line?: string;
              oracle_text?: string;
              power?: string;
              toughness?: string;
              mana_cost?: string;
              rarity?: string;
              set_name?: string;
              image_uris?: { small?: string; normal?: string; art_crop?: string };
              card_faces?: Array<{
                name?: string;
                oracle_text?: string;
                image_uris?: { small?: string; normal?: string; art_crop?: string };
              }>;
            }>;
          };
          const mapped: CatalogCard[] = (json.data ?? []).map((c) => {
            const fullImg =
              c.image_uris?.normal ??
              c.card_faces?.[0]?.image_uris?.normal ??
              c.image_uris?.art_crop ??
              c.card_faces?.[0]?.image_uris?.art_crop;
            const thumbImg =
              c.image_uris?.small ??
              c.card_faces?.[0]?.image_uris?.small ??
              fullImg;
            const oracle =
              c.oracle_text ??
              c.card_faces
                ?.map((f) => `${f.name ?? ''}: ${f.oracle_text ?? ''}`.trim())
                .filter(Boolean)
                .join(' // ');
            return {
              id: c.id,
              gameId: game.id,
              name: c.name,
              type: c.type_line,
              imageUrl: fullImg,
              thumbUrl: thumbImg,
              stats: {
                power: c.power ?? '-',
                toughness: c.toughness ?? '-',
                manaCost: c.mana_cost ?? '-',
                typeLine: c.type_line ?? '-',
              },
              effect: oracle,
              rarity: c.rarity,
              setLabel: c.set_name,
              accentColor: game.vfxTheme.primary,
              source: 'api',
            };
          });
          bucket = {
            expiresAt: Date.now() + CACHE_TTL_MS,
            cards: mapped,
            totalCards: typeof json.total_cards === 'number' ? json.total_cards : mapped.length,
            hasMore: Boolean(json.has_more),
          };
        }
        scryfallRawPageCache.set(rawKey, bucket);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' && callerSignal?.aborted) throw err;
        if (safePage === 1) {
          const q = filters.query.trim().toLowerCase();
          const fb = getQuickCards(game)
            .filter((c) => !q || c.name.toLowerCase().includes(q))
            .map((c) => ({ ...c, gameId: game.id, thumbUrl: c.imageUrl }));
          return {
            cards: fb,
            total: fb.length,
            hasMore: false,
            fromCache: false,
            note: 'Scryfall unreachable — showing cached starter cards.',
          };
        }
        throw err;
      } finally {
        cleanup();
      }
    }

    const slice = bucket.cards.slice(sliceOffset, sliceOffset + CATALOG_PAGE_SIZE);
    const hasMore = sliceOffset + slice.length < bucket.cards.length || bucket.hasMore;
    const result: CatalogPageResult = {
      cards: slice,
      total: bucket.totalCards,
      hasMore,
      fromCache,
      note: fromCache ? 'Served from cached Scryfall batch (no extra API call)' : undefined,
    };
    pageCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });
    return result;
  }

  // ---- Pokémon TCG (pokemontcg.io v2 page/pageSize) ----
  const base = game.cardSource.apiBaseUrl ?? 'https://api.pokemontcg.io/v2/cards';
  const url = new URL(base);
  const qStr = buildPokemonQuery(filters);
  if (qStr) url.searchParams.set('q', qStr);
  url.searchParams.set('page', String(safePage));
  url.searchParams.set('pageSize', String(CATALOG_PAGE_SIZE));
  if (filters.sort) url.searchParams.set('orderBy', filters.sort);

  await waitForHostSlot(url.toString(), callerSignal);
  const { signal, cleanup } = combineSignals(callerSignal, 12000);
  try {
    const res = await fetch(url.toString(), { signal });
    if (!res.ok) throw new Error(`Pokémon TCG HTTP ${res.status}`);
    const json = (await res.json()) as {
      totalCount?: number;
      data?: Array<{
        id: string;
        name: string;
        supertype?: string;
        subtypes?: string[];
        hp?: string;
        types?: string[];
        rarity?: string;
        set?: { name?: string };
        abilities?: Array<{ name: string; text?: string }>;
        attacks?: Array<{ name: string; damage?: string; text?: string }>;
        weaknesses?: Array<{ type: string; value?: string }>;
        resistances?: Array<{ type: string; value?: string }>;
        images?: { large?: string; small?: string };
      }>;
    };
    const cards: CatalogCard[] = (json.data ?? []).map((c) => {
      const atk = c.attacks?.[0];
      const atkText = atk ? `${atk.name}${atk.damage ? ` (${atk.damage})` : ''}` : '-';
      const descParts: string[] = [];
      for (const ab of c.abilities ?? []) {
        descParts.push(`[Ability] ${ab.name}${ab.text ? `: ${ab.text}` : ''}`);
      }
      for (const a of c.attacks ?? []) {
        descParts.push(`${a.name}${a.damage ? ` (${a.damage})` : ''}${a.text ? `: ${a.text}` : ''}`);
      }
      if (c.weaknesses && c.weaknesses.length > 0) {
        descParts.push(
          `Weakness: ${c.weaknesses.map((w) => `${w.type} ${w.value ?? ''}`.trim()).join(', ')}`,
        );
      }
      return {
        id: c.id,
        gameId: game.id,
        name: c.name,
        type: [c.supertype, ...(c.subtypes ?? [])].filter(Boolean).join(' · '),
        imageUrl: c.images?.large ?? c.images?.small,
        thumbUrl: c.images?.small ?? c.images?.large,
        stats: {
          hp: c.hp ? Number(c.hp) || c.hp : '-',
          types: c.types?.join('/') ?? '-',
          stage: c.subtypes?.[0] ?? c.supertype ?? '-',
          attack: atkText,
          ...(c.weaknesses?.[0]?.type
            ? { weakness: `${c.weaknesses[0].type}${c.weaknesses[0].value ? ` ${c.weaknesses[0].value}` : ''}` }
            : {}),
          ...(c.resistances?.[0]?.type
            ? { resistance: `${c.resistances[0].type}${c.resistances[0].value ? ` ${c.resistances[0].value}` : ''}` }
            : {}),
        },
        effect: descParts.join(' | ') || undefined,
        rarity: c.rarity,
        setLabel: c.set?.name,
        accentColor: game.vfxTheme.primary,
        source: 'api',
      };
    });
    const total = typeof json.totalCount === 'number' ? json.totalCount : null;
    const hasMore =
      total !== null
        ? safePage * CATALOG_PAGE_SIZE < total
        : cards.length === CATALOG_PAGE_SIZE;
    const result: CatalogPageResult = { cards, total, hasMore, fromCache: false };
    pageCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });
    return result;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' && callerSignal?.aborted) throw err;
    if (safePage === 1) {
      const q = filters.query.trim().toLowerCase();
      const fb = getQuickCards(game)
        .filter((c) => !q || c.name.toLowerCase().includes(q))
        .map((c) => ({ ...c, gameId: game.id, thumbUrl: c.imageUrl }));
      return {
        cards: fb,
        total: fb.length,
        hasMore: false,
        fromCache: false,
        note: 'Pokémon TCG API timed out or unreachable — showing starter cards.',
      };
    }
    throw err;
  } finally {
    cleanup();
  }
}
