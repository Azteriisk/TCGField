import { findLibraryCardByNfcUid, listLibraryCards, toActiveCard } from '../library/cardLibrary';
import type { ActiveCard, CustomCardDef, GameConfig, LibraryCard } from '../types';
import { getCustomCardsForGame } from './registry';

const YGO_OFFLINE_FALLBACK: ActiveCard[] = [
  {
    id: '46986414',
    name: 'Dark Magician',
    type: 'Spellcaster / Normal',
    imageUrl: 'https://images.ygoprodeck.com/images/cards/46986414.jpg',
    stats: { atk: 2500, def: 2100, level: 7, attribute: 'DARK' },
    effect: 'The ultimate wizard in terms of attack and defense.',
    accentColor: '#a855f7',
    source: 'offline-fallback',
  },
  {
    id: '89631139',
    name: 'Blue-Eyes White Dragon',
    type: 'Dragon / Normal',
    imageUrl: 'https://images.ygoprodeck.com/images/cards/89631139.jpg',
    stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT' },
    effect: 'This legendary dragon is a powerful engine of destruction. Virtually invincible, very few have faced this awesome creature and lived to tell the tale.',
    accentColor: '#38bdf8',
    source: 'offline-fallback',
  },
  {
    id: '44095762',
    name: 'Mirror Force',
    type: 'Trap Card',
    imageUrl: 'https://images.ygoprodeck.com/images/cards/44095762.jpg',
    stats: { atk: 0, def: 0, level: 0, attribute: 'TRAP' },
    effect: "When an opponent's monster declares an attack: Destroy all your opponent's Attack Position monsters.",
    accentColor: '#ec4899',
    source: 'offline-fallback',
  },
];

const MTG_OFFLINE_FALLBACK: ActiveCard[] = [
  {
    id: 'mtg-lightning-bolt',
    name: 'Lightning Bolt',
    type: 'Instant',
    imageUrl: 'https://cards.scryfall.io/normal/front/7/7/77c6fa74-5543-42ac-9ead-0e890b188e99.jpg',
    stats: { power: '3 DMG', toughness: '-', manaCost: '{R}', typeLine: 'Instant' },
    effect: 'Lightning Bolt deals 3 damage to any target.',
    accentColor: '#f97316',
    source: 'offline-fallback',
  },
  {
    id: 'mtg-shivan-dragon',
    name: 'Shivan Dragon',
    type: 'Creature — Dragon',
    imageUrl: 'https://cards.scryfall.io/normal/front/1/f/1fcff1e0-2745-448d-a27b-e31719e222e9.jpg',
    stats: { power: '5', toughness: '5', manaCost: '{4}{R}{R}', typeLine: 'Creature — Dragon' },
    effect: 'Flying. {R}: Shivan Dragon gets +1/+0 until end of turn.',
    accentColor: '#ef4444',
    source: 'offline-fallback',
  },
  {
    id: 'mtg-counterspell',
    name: 'Counterspell',
    type: 'Instant',
    imageUrl: 'https://cards.scryfall.io/normal/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg',
    stats: { power: '-', toughness: '-', manaCost: '{U}{U}', typeLine: 'Instant' },
    effect: 'Counter target spell.',
    accentColor: '#3b82f6',
    source: 'offline-fallback',
  },
];

const POKEMON_OFFLINE_FALLBACK: ActiveCard[] = [
  {
    id: 'pkmn-charizard',
    name: 'Charizard',
    type: 'Pokémon · Stage 2',
    imageUrl: 'https://images.pokemontcg.io/base1/4_hires.png',
    stats: { hp: 120, types: 'Fire', stage: 'Stage 2', attack: 'Fire Spin (100)' },
    effect: '[Ability] Energy Burn: As often as you like during your turn, you may turn all Energy attached to Charizard into Fire Energy. Fire Spin (100): Discard 2 Energy cards attached to Charizard.',
    accentColor: '#f97316',
    source: 'offline-fallback',
  },
  {
    id: 'pkmn-pikachu',
    name: 'Pikachu',
    type: 'Pokémon · Basic',
    imageUrl: 'https://images.pokemontcg.io/base1/58_hires.png',
    stats: { hp: 40, types: 'Lightning', stage: 'Basic', attack: 'Thunder Jolt (30)' },
    effect: 'Gnaw (10). Thunder Jolt (30): Flip a coin. If tails, Pikachu does 10 damage to itself.',
    accentColor: '#facc15',
    source: 'offline-fallback',
  },
  {
    id: 'pkmn-mewtwo',
    name: 'Mewtwo',
    type: 'Pokémon · Basic',
    imageUrl: 'https://images.pokemontcg.io/base1/10_hires.png',
    stats: { hp: 60, types: 'Psychic', stage: 'Basic', attack: 'Psychic (10)' },
    effect: 'Psychic (10+): Does 10 damage plus 10 more damage for each Energy card attached to the Defending Pokémon. Barrier: Discard 1 Psychic Energy to prevent all effects of attacks next turn.',
    accentColor: '#a855f7',
    source: 'offline-fallback',
  },
];

const PLAYING_CARD_SUITS: Record<string, { name: string; symbol: string; color: string; accent: string }> = {
  s: { name: 'Spades', symbol: '♠', color: 'Black', accent: '#38bdf8' },
  spade: { name: 'Spades', symbol: '♠', color: 'Black', accent: '#38bdf8' },
  spades: { name: 'Spades', symbol: '♠', color: 'Black', accent: '#38bdf8' },
  '♠': { name: 'Spades', symbol: '♠', color: 'Black', accent: '#38bdf8' },
  c: { name: 'Clubs', symbol: '♣', color: 'Black', accent: '#38bdf8' },
  club: { name: 'Clubs', symbol: '♣', color: 'Black', accent: '#38bdf8' },
  clubs: { name: 'Clubs', symbol: '♣', color: 'Black', accent: '#38bdf8' },
  '♣': { name: 'Clubs', symbol: '♣', color: 'Black', accent: '#38bdf8' },
  h: { name: 'Hearts', symbol: '♥', color: 'Red', accent: '#f43f5e' },
  heart: { name: 'Hearts', symbol: '♥', color: 'Red', accent: '#f43f5e' },
  hearts: { name: 'Hearts', symbol: '♥', color: 'Red', accent: '#f43f5e' },
  '♥': { name: 'Hearts', symbol: '♥', color: 'Red', accent: '#f43f5e' },
  d: { name: 'Diamonds', symbol: '♦', color: 'Red', accent: '#f43f5e' },
  diamond: { name: 'Diamonds', symbol: '♦', color: 'Red', accent: '#f43f5e' },
  diamonds: { name: 'Diamonds', symbol: '♦', color: 'Red', accent: '#f43f5e' },
  '♦': { name: 'Diamonds', symbol: '♦', color: 'Red', accent: '#f43f5e' },
};

const PLAYING_CARD_RANKS: Record<string, { rank: string; label: string; value: number }> = {
  a: { rank: 'A', label: 'Ace', value: 14 },
  ace: { rank: 'A', label: 'Ace', value: 14 },
  '2': { rank: '2', label: '2', value: 2 },
  two: { rank: '2', label: '2', value: 2 },
  '3': { rank: '3', label: '3', value: 3 },
  three: { rank: '3', label: '3', value: 3 },
  '4': { rank: '4', label: '4', value: 4 },
  four: { rank: '4', label: '4', value: 4 },
  '5': { rank: '5', label: '5', value: 5 },
  five: { rank: '5', label: '5', value: 5 },
  '6': { rank: '6', label: '6', value: 6 },
  six: { rank: '6', label: '6', value: 6 },
  '7': { rank: '7', label: '7', value: 7 },
  seven: { rank: '7', label: '7', value: 7 },
  '8': { rank: '8', label: '8', value: 8 },
  eight: { rank: '8', label: '8', value: 8 },
  '9': { rank: '9', label: '9', value: 9 },
  nine: { rank: '9', label: '9', value: 9 },
  '10': { rank: '10', label: '10', value: 10 },
  ten: { rank: '10', label: '10', value: 10 },
  j: { rank: 'J', label: 'Jack', value: 11 },
  jack: { rank: 'J', label: 'Jack', value: 11 },
  q: { rank: 'Q', label: 'Queen', value: 12 },
  queen: { rank: 'Q', label: 'Queen', value: 12 },
  k: { rank: 'K', label: 'King', value: 13 },
  king: { rank: 'K', label: 'King', value: 13 },
};

function parsePlayingCard(query: string): ActiveCard | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  if (q.includes('joker')) {
    return {
      id: 'pc-joker',
      name: 'Joker ★',
      type: 'Wild Card',
      stats: { rank: 'JOKER', suit: '★', value: 15, color: 'Wild' },
      accentColor: '#fbbf24',
      source: 'offline-fallback',
    };
  }

  // Natural form: "ace of spades", "10 of diamonds"
  const nat = q.match(/^([a-z0-9]+)\s+(?:of\s+)?([a-z♠♥♦♣]+)$/);
  // Shorthand form: "AS", "QH", "10D", "7C"
  const short = !nat ? q.match(/^(10|[ajqk2-9])([schd♠♥♦♣])$/) : null;
  const match = nat ?? short;
  if (!match) return null;

  const rankInfo = PLAYING_CARD_RANKS[match[1]];
  const suitInfo = PLAYING_CARD_SUITS[match[2]];
  if (!rankInfo || !suitInfo) return null;

  return {
    id: `pc-${rankInfo.rank.toLowerCase()}-${suitInfo.name.toLowerCase()}`,
    name: `${rankInfo.rank} ${suitInfo.symbol} ${rankInfo.label} of ${suitInfo.name}`,
    type: `Playing Card · ${suitInfo.color}`,
    stats: {
      rank: rankInfo.rank,
      suit: `${suitInfo.symbol} ${suitInfo.name}`,
      value: rankInfo.value,
      color: suitInfo.color,
    },
    accentColor: suitInfo.accent,
    source: 'offline-fallback',
  };
}

const PLAYING_CARDS_QUICK: ActiveCard[] = [
  'Ace of Spades',
  'Queen of Hearts',
  'King of Diamonds',
  '10 of Clubs',
  'Joker',
]
  .map((q) => parsePlayingCard(q))
  .filter((c): c is ActiveCard => c !== null);

function fromCustomDef(card: CustomCardDef): ActiveCard {
  return {
    id: card.id,
    name: card.name,
    type: card.type,
    imageUrl: card.image && (card.image.startsWith('http') || card.image.startsWith('data:')) ? card.image : undefined,
    stats: card.stats,
    effect: card.effect,
    accentColor: card.ledColor,
    nfcUid: card.nfcUid,
    model3d: card.model3d,
    effects: card.effects,
    source: 'custom',
  };
}

function matchCustomCard(gameId: string, query: string): ActiveCard | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const list = getCustomCardsForGame(gameId);
  const byUid = list.find((c) => c.nfcUid && c.nfcUid.toLowerCase() === q);
  if (byUid) return fromCustomDef(byUid);
  const byName = list.find(
    (c) => c.name.toLowerCase() === q || c.name.toLowerCase().includes(q) || c.id.toLowerCase() === q,
  );
  return byName ? fromCustomDef(byName) : null;
}

export function getQuickCards(game: GameConfig): ActiveCard[] {
  const custom = getCustomCardsForGame(game.id).map(fromCustomDef);
  if (game.cardSource.type === 'ygoprodeck') return [...custom, ...YGO_OFFLINE_FALLBACK];
  if (game.cardSource.type === 'scryfall') return [...custom, ...MTG_OFFLINE_FALLBACK];
  if (game.cardSource.type === 'pokemontcg') return [...custom, ...POKEMON_OFFLINE_FALLBACK];
  if (game.cardSource.type === 'playing-cards') return [...custom, ...PLAYING_CARDS_QUICK];
  return custom;
}

export async function lookupCard(game: GameConfig, query: string): Promise<ActiveCard> {
  const trimmed = query.trim();
  if (!trimmed) {
    const first = getQuickCards(game)[0];
    if (first) return first;
    throw new Error('Enter a card name or NFC UID.');
  }

  // Check IndexedDB library NFC UID bindings first for instant offline summons
  const libByUid = await findLibraryCardByNfcUid(trimmed, game.id);
  if (libByUid) return toActiveCard(libByUid);

  // Always check local custom cards & NFC UID bindings next
  const customMatch = matchCustomCard(game.id, trimmed);
  if (customMatch) return customMatch;

  if (game.cardSource.type === 'ygoprodeck') {
    const base = game.cardSource.apiBaseUrl ?? 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
    const isPasscode = /^\d{5,10}$/.test(trimmed);
    try {
      let res = await fetch(
        isPasscode
          ? `${base}?id=${encodeURIComponent(trimmed)}`
          : `${base}?fname=${encodeURIComponent(trimmed)}`,
      );
      if (!res.ok && isPasscode) {
        res = await fetch(`${base}?fname=${encodeURIComponent(trimmed)}`);
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        data?: Array<{
          id: number;
          name: string;
          type?: string;
          desc?: string;
          atk?: number;
          def?: number;
          level?: number;
          attribute?: string;
          card_images?: Array<{ image_url_cropped?: string; image_url?: string }>;
        }>;
      };
      const c = json.data?.[0];
      if (c) {
        return {
          id: String(c.id),
          name: c.name,
          type: c.type,
          imageUrl: c.card_images?.[0]?.image_url ?? c.card_images?.[0]?.image_url_cropped,
          stats: {
            atk: c.atk ?? '-',
            def: c.def ?? '-',
            level: c.level ?? '-',
            attribute: c.attribute ?? '-',
          },
          effect: c.desc,
          accentColor: game.vfxTheme.primary,
          source: 'api',
        };
      }
    } catch {
      const libMatches = await listLibraryCards({ gameId: game.id, query: trimmed });
      if (libMatches.length > 0) return toActiveCard(libMatches[0]);
      const fb = YGO_OFFLINE_FALLBACK.find((c) => c.name.toLowerCase().includes(trimmed.toLowerCase()));
      if (fb) return fb;
    }
    return {
      id: `local-${Date.now()}`,
      name: trimmed,
      type: 'Summoned Card',
      stats: { atk: 2000, def: 1500, level: 4, attribute: 'DARK' },
      accentColor: game.vfxTheme.primary,
      source: 'offline-fallback',
    };
  }

  if (game.cardSource.type === 'scryfall') {
    const base = game.cardSource.apiBaseUrl ?? 'https://api.scryfall.com';
    try {
      const res = await fetch(`${base}/cards/named?fuzzy=${encodeURIComponent(trimmed)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const c = (await res.json()) as {
        id: string;
        name: string;
        type_line?: string;
        oracle_text?: string;
        power?: string;
        toughness?: string;
        mana_cost?: string;
        image_uris?: { art_crop?: string; normal?: string };
        card_faces?: Array<{
          name?: string;
          oracle_text?: string;
          image_uris?: { art_crop?: string; normal?: string };
        }>;
      };
      const fullImg =
        c.image_uris?.normal ??
        c.card_faces?.[0]?.image_uris?.normal ??
        c.image_uris?.art_crop ??
        c.card_faces?.[0]?.image_uris?.art_crop;
      const oracle =
        c.oracle_text ??
        c.card_faces
          ?.map((f) => `${f.name ?? ''}: ${f.oracle_text ?? ''}`.trim())
          .filter(Boolean)
          .join(' // ');
      return {
        id: c.id,
        name: c.name,
        type: c.type_line,
        imageUrl: fullImg,
        stats: {
          power: c.power ?? '-',
          toughness: c.toughness ?? '-',
          manaCost: c.mana_cost ?? '-',
          typeLine: c.type_line ?? '-',
        },
        effect: oracle,
        accentColor: game.vfxTheme.primary,
        source: 'api',
      };
    } catch {
      const libMatches = await listLibraryCards({ gameId: game.id, query: trimmed });
      if (libMatches.length > 0) return toActiveCard(libMatches[0]);
      const fb = MTG_OFFLINE_FALLBACK.find((c) => c.name.toLowerCase().includes(trimmed.toLowerCase()));
      if (fb) return fb;
    }
    return {
      id: `local-${Date.now()}`,
      name: trimmed,
      type: 'Creature',
      stats: { power: '3', toughness: '3', manaCost: '{2}{U}', typeLine: 'Creature' },
      accentColor: game.vfxTheme.primary,
      source: 'offline-fallback',
    };
  }

  if (game.cardSource.type === 'pokemontcg') {
    try {
      const listRes = await fetch(
        `https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(trimmed)}&image=notnull:&pagination:page=1&pagination:itemsPerPage=1`,
      );
      if (!listRes.ok) throw new Error(`TCGdex HTTP ${listRes.status}`);
      const list = (await listRes.json()) as Array<{ id?: string; name?: string; image?: string }>;
      const brief = Array.isArray(list) ? list[0] : undefined;
      if (brief?.id) {
        const detailRes = await fetch(
          `https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(brief.id)}`,
        );
        if (detailRes.ok) {
          const c = (await detailRes.json()) as {
            id?: string;
            name?: string;
            category?: string;
            stage?: string;
            hp?: number;
            types?: string[];
            image?: string;
            description?: string;
            abilities?: Array<{ name?: string; effect?: string }>;
            attacks?: Array<{ name?: string; damage?: string | number; effect?: string }>;
            weaknesses?: Array<{ type?: string; value?: string }>;
            resistances?: Array<{ type?: string; value?: string }>;
          };
          const atk0 = c.attacks?.[0];
          const atkText = atk0
            ? `${atk0.name ?? 'Attack'}${atk0.damage !== undefined && atk0.damage !== '' ? ` (${atk0.damage})` : ''}`
            : '-';
          const descParts: string[] = [];
          for (const ab of c.abilities ?? []) {
            descParts.push(`[Ability] ${ab.name ?? ''}${ab.effect ? `: ${ab.effect}` : ''}`.trim());
          }
          for (const a of c.attacks ?? []) {
            const dmg = a.damage !== undefined && a.damage !== '' ? ` (${a.damage})` : '';
            descParts.push(`${a.name ?? ''}${dmg}${a.effect ? `: ${a.effect}` : ''}`.trim());
          }
          if (c.weaknesses && c.weaknesses.length > 0) {
            descParts.push(
              `Weakness: ${c.weaknesses.map((w) => `${w.type ?? ''} ${w.value ?? ''}`.trim()).join(', ')}`,
            );
          }
          if (descParts.length === 0 && c.description) descParts.push(c.description);
          const imgBase = (c.image ?? brief.image)?.replace(/\/+$/, '');
          return {
            id: c.id ?? brief.id,
            name: c.name ?? brief.name ?? trimmed,
            type: [c.category === 'Pokemon' ? 'Pokémon' : c.category, c.stage].filter(Boolean).join(' · '),
            imageUrl: imgBase ? `${imgBase}/high.webp` : undefined,
            stats: {
              hp: typeof c.hp === 'number' ? c.hp : '-',
              types: c.types?.join('/') ?? '-',
              stage: c.stage ?? c.category ?? '-',
              attack: atkText,
              ...(c.weaknesses?.[0]?.type
                ? { weakness: `${c.weaknesses[0].type}${c.weaknesses[0].value ? ` ${c.weaknesses[0].value}` : ''}` }
                : {}),
              ...(c.resistances?.[0]?.type
                ? { resistance: `${c.resistances[0].type}${c.resistances[0].value ? ` ${c.resistances[0].value}` : ''}` }
                : {}),
            },
            effect: descParts.join(' | ') || undefined,
            accentColor: game.vfxTheme.primary,
            source: 'api',
          };
        }
      }
    } catch {
      const libMatches = await listLibraryCards({ gameId: game.id, query: trimmed });
      if (libMatches.length > 0) return toActiveCard(libMatches[0]);
      const fb = POKEMON_OFFLINE_FALLBACK.find((c) => c.name.toLowerCase().includes(trimmed.toLowerCase()));
      if (fb) return fb;
    }
    return {
      id: `local-${Date.now()}`,
      name: trimmed,
      type: 'Pokémon',
      stats: { hp: 100, types: 'Colorless', stage: 'Basic', attack: 'Tackle (30)' },
      accentColor: game.vfxTheme.primary,
      source: 'offline-fallback',
    };
  }

  if (game.cardSource.type === 'playing-cards') {
    const parsed = parsePlayingCard(trimmed);
    if (parsed) return parsed;
    return {
      id: `pc-raw-${Date.now()}`,
      name: trimmed,
      type: 'Playing Card',
      stats: { rank: trimmed.slice(0, 2).toUpperCase(), suit: '?', value: 0, color: '-' },
      accentColor: game.vfxTheme.primary,
      source: 'offline-fallback',
    };
  }

  // Custom game fallback if no match found
  return {
    id: `custom-${Date.now()}`,
    name: trimmed,
    type: 'Homebrew Card',
    stats: { power: 25, shield: 15, cost: 2 },
    accentColor: game.vfxTheme.primary,
    source: 'custom',
  };
}

export async function refreshCardFromApi(game: GameConfig, card: LibraryCard): Promise<ActiveCard | null> {
  if (
    game.cardSource.type !== 'ygoprodeck' &&
    game.cardSource.type !== 'scryfall' &&
    game.cardSource.type !== 'pokemontcg'
  ) {
    return null;
  }
  const fresh = await lookupCard(game, card.name);
  return fresh.source === 'api' ? fresh : null;
}
