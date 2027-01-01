import type { CatalogFilters } from '../games/catalogQuery.ts';
import type { VirtualDeckEntry } from '../types.ts';

export interface GuidedFormatOption {
  id: string;
  label: string;
  totalCards: number;
}

export interface GuidedThemeOption {
  id: string;
  label: string;
  hex: string;
}

export interface GuidedDeckStep {
  id: string;
  title: string;
  shortLabel: string;
  prompt: string;
  targetCount: number;
  filters: CatalogFilters;
  autoFillKind?: 'mtg-lands' | 'pkmn-energy';
  countMatching: (entries: VirtualDeckEntry[]) => number;
}

export function getGuidedFormats(gameId: string): GuidedFormatOption[] {
  if (gameId === 'mtg') {
    return [
      { id: 'standard-60', label: '60-Card Standard', totalCards: 60 },
      { id: 'commander-100', label: '100-Card Commander', totalCards: 100 },
    ];
  }
  if (gameId === 'yugioh') {
    return [
      { id: 'master-40', label: '40-Card Master Duel', totalCards: 40 },
      { id: 'speed-20', label: '20-Card Speed Duel', totalCards: 20 },
    ];
  }
  if (gameId === 'pokemon') {
    return [
      { id: 'standard-60', label: '60-Card Standard', totalCards: 60 },
      { id: 'quick-20', label: '20-Card Quick Deck', totalCards: 20 },
    ];
  }
  return [{ id: 'custom-20', label: '20-Card Deck', totalCards: 20 }];
}

export function getGuidedThemeChoices(gameId: string): {
  prompt: string;
  multi: boolean;
  options: GuidedThemeOption[];
} {
  if (gameId === 'mtg') {
    return {
      prompt: 'Pick 1 or more mana colors for your deck',
      multi: true,
      options: [
        { id: 'W', label: 'White (W)', hex: '#F3EFE0' },
        { id: 'U', label: 'Blue (U)', hex: '#38BDF8' },
        { id: 'B', label: 'Black (B)', hex: '#9D8CB0' },
        { id: 'R', label: 'Red (R)', hex: '#FF5422' },
        { id: 'G', label: 'Green (G)', hex: '#2FC27B' },
      ],
    };
  }
  if (gameId === 'pokemon') {
    return {
      prompt: 'Pick your main Energy type',
      multi: false,
      options: [
        { id: 'Fire', label: 'Fire', hex: '#FF5422' },
        { id: 'Water', label: 'Water', hex: '#38BDF8' },
        { id: 'Grass', label: 'Grass', hex: '#2FC27B' },
        { id: 'Lightning', label: 'Lightning', hex: '#FACC15' },
        { id: 'Psychic', label: 'Psychic', hex: '#A855F7' },
        { id: 'Fighting', label: 'Fighting', hex: '#D97706' },
        { id: 'Darkness', label: 'Darkness', hex: '#94A3B8' },
        { id: 'Metal', label: 'Metal', hex: '#CBD5E1' },
      ],
    };
  }
  if (gameId === 'yugioh') {
    return {
      prompt: 'Pick a Monster Attribute (or leave Any)',
      multi: false,
      options: [
        { id: 'DARK', label: 'DARK', hex: '#A855F7' },
        { id: 'LIGHT', label: 'LIGHT', hex: '#FACC15' },
        { id: 'FIRE', label: 'FIRE', hex: '#FF5422' },
        { id: 'WATER', label: 'WATER', hex: '#38BDF8' },
        { id: 'EARTH', label: 'EARTH', hex: '#D97706' },
        { id: 'WIND', label: 'WIND', hex: '#2FC27B' },
      ],
    };
  }
  return {
    prompt: 'Pick a deck style',
    multi: false,
    options: [
      { id: 'balanced', label: 'Balanced', hex: '#38BDF8' },
      { id: 'aggro', label: 'High Power', hex: '#FF5422' },
      { id: 'shield', label: 'High Shield', hex: '#2FC27B' },
    ],
  };
}

function sumCounts(entries: VirtualDeckEntry[], pred: (e: VirtualDeckEntry) => boolean): number {
  return entries.reduce((sum, e) => (pred(e) ? sum + e.count : sum), 0);
}

function isMtgLandEntry(e: VirtualDeckEntry): boolean {
  return /\bland\b/i.test(`${e.type ?? ''} ${e.stats?.typeLine ?? ''}`);
}

function isMtgCreatureEntry(e: VirtualDeckEntry): boolean {
  return /\bcreature\b/i.test(`${e.type ?? ''} ${e.stats?.typeLine ?? ''}`);
}

function isMtgLegendaryCreature(e: VirtualDeckEntry): boolean {
  const t = `${e.type ?? ''} ${e.stats?.typeLine ?? ''}`;
  return /\blegendary\b/i.test(t) && /\bcreature\b/i.test(t);
}

function isYgoSpellEntry(e: VirtualDeckEntry): boolean {
  return /\bspell\b/i.test(`${e.type ?? ''} ${e.stats?.attribute ?? ''}`);
}

function isYgoTrapEntry(e: VirtualDeckEntry): boolean {
  return /\btrap\b/i.test(`${e.type ?? ''} ${e.stats?.attribute ?? ''}`);
}

function isPkmnEnergyEntry(e: VirtualDeckEntry): boolean {
  return /\benergy\b/i.test(`${e.type ?? ''} ${e.name}`);
}

function isPkmnTrainerEntry(e: VirtualDeckEntry): boolean {
  return /\btrainer\b/i.test(`${e.type ?? ''} ${e.stats?.types ?? ''}`);
}

export interface GuidedDeckOptions {
  mtgSubtype?: string;
  mtgColorMatch?: 'blended' | 'exact';
}

export const MTG_GUIDED_SPECIES = [
  'Human',
  'Vampire',
  'Goblin',
  'Dragon',
  'Elf',
  'Zombie',
  'Angel',
  'Wizard',
  'Merfolk',
  'Dinosaur',
  'Knight',
  'Sliver',
  'Cat',
  'Demon',
  'Spirit',
  'Soldier',
  'Rogue',
  'Eldrazi',
] as const;

const WUBRG_ORDER = ['W', 'U', 'B', 'R', 'G'];

const MTG_BLEND_NAMES: Record<string, string> = {
  W: 'Mono-White',
  U: 'Mono-Blue',
  B: 'Mono-Black',
  R: 'Mono-Red',
  G: 'Mono-Green',
  WU: 'Azorius',
  UB: 'Dimir',
  BR: 'Rakdos',
  RG: 'Gruul',
  WG: 'Selesnya',
  WB: 'Orzhov',
  UR: 'Izzet',
  BG: 'Golgari',
  WR: 'Boros',
  UG: 'Simic',
  WUB: 'Esper',
  UBR: 'Grixis',
  BRG: 'Jund',
  WRG: 'Naya',
  WUG: 'Bant',
  WBG: 'Abzan',
  WUR: 'Jeskai',
  UBG: 'Sultai',
  WBR: 'Mardu',
  URG: 'Temur',
  WUBRG: '5-Color',
};

export function getMtgColorBlendName(colors: string[]): string {
  const unique = Array.from(new Set(colors.map((c) => c.toUpperCase()))).filter((c) =>
    WUBRG_ORDER.includes(c),
  );
  unique.sort((a, b) => WUBRG_ORDER.indexOf(a) - WUBRG_ORDER.indexOf(b));
  const key = unique.join('');
  if (!key) return 'Colorless';
  return MTG_BLEND_NAMES[key] ?? `${unique.join('/')} Blend`;
}

export function suggestGuidedDeckMeta(
  gameId: string,
  formatId: string,
  themes: string[],
  opts: GuidedDeckOptions = {},
): { name: string; description: string } {
  const formatLabel = getGuidedFormats(gameId).find((f) => f.id === formatId)?.label ?? 'Custom Deck';
  if (gameId === 'mtg') {
    const blend = getMtgColorBlendName(themes);
    const species = opts.mtgSubtype?.trim();
    const matchNote =
      themes.length >= 2
        ? opts.mtgColorMatch === 'exact'
          ? 'multicolor gold'
          : 'blended color'
        : 'mono-color';
    return {
      name: species ? `${blend} ${species}s` : `${blend} Deck`,
      description: `${formatLabel} · ${blend}${species ? ` ${species}` : ''} (${matchNote}) deck.`,
    };
  }
  const themeTag = themes.length > 0 ? `${themes.join('/')} ` : '';
  const shortGame = gameId === 'yugioh' ? 'Yu-Gi-Oh!' : gameId === 'pokemon' ? 'Pokémon' : 'Homebrew';
  return {
    name: `${themeTag}${shortGame} Deck`,
    description: `${formatLabel}${themes.length > 0 ? ` · ${themes.join('/')}` : ''} deck.`,
  };
}

export function buildGuidedSteps(
  gameId: string,
  formatId: string,
  themes: string[],
  opts: GuidedDeckOptions = {},
): GuidedDeckStep[] {
  if (gameId === 'mtg') {
    const colors = themes.length > 0 ? themes : ['R'];
    const isCommander = formatId === 'commander-100';
    const subtype = opts.mtgSubtype?.trim() || undefined;
    const colorMatch = opts.mtgColorMatch ?? 'blended';
    const blendName = getMtgColorBlendName(colors);
    const colorFilterPatch: Partial<CatalogFilters> =
      colorMatch === 'exact' && colors.length >= 2
        ? { mtgColors: colors, mtgColorMatch: 'exact' }
        : { mtgColorIdentity: colors, mtgColorMatch: 'blended' };
    const steps: GuidedDeckStep[] = [];

    if (isCommander) {
      steps.push({
        id: 'commander',
        title: subtype ? `PICK ${subtype.toUpperCase()} COMMANDER` : 'PICK YOUR COMMANDER',
        shortLabel: 'Commander',
        prompt: `Choose 1 Legendary ${subtype ?? 'Creature'} to lead your ${blendName} Commander deck.`,
        targetCount: 1,
        filters: {
          query: '',
          sort: 'edhrec',
          ...colorFilterPatch,
          mtgSubtype: subtype,
          mtgCommanderOnly: true,
        },
        countMatching: (entries) => Math.min(1, sumCounts(entries, isMtgLegendaryCreature)),
      });
    }

    steps.push(
      {
        id: 'lands',
        title: 'ADD LANDS',
        shortLabel: 'Lands',
        prompt: `Add ${isCommander ? 37 : 24} ${blendName} Lands — or tap + Auto-Fill Basics.`,
        targetCount: isCommander ? 37 : 24,
        filters: {
          query: '',
          sort: 'edhrec',
          mtgType: 'Land',
          mtgColorIdentity: colors,
        },
        autoFillKind: 'mtg-lands',
        countMatching: (entries) => sumCounts(entries, isMtgLandEntry),
      },
      {
        id: 'creatures',
        title: subtype ? `ADD ${subtype.toUpperCase()}S` : 'ADD CREATURES',
        shortLabel: subtype ? `${subtype}s` : 'Creatures',
        prompt: subtype
          ? `Pick ${isCommander ? 30 : 22} ${blendName} ${subtype} creatures across your mana curve.`
          : `Pick ${isCommander ? 30 : 22} ${blendName} Creatures across low and high mana costs.`,
        targetCount: isCommander ? 30 : 22,
        filters: {
          query: '',
          sort: 'edhrec',
          mtgType: 'Creature',
          mtgSubtype: subtype,
          ...colorFilterPatch,
        },
        countMatching: (entries) => sumCounts(entries, isMtgCreatureEntry),
      },
      {
        id: 'spells',
        title: 'ADD SPELLS & SUPPORT',
        shortLabel: 'Spells',
        prompt: `Round out your ${blendName} deck with ${isCommander ? 32 : 14} Instants, Sorceries, Enchantments, or Artifacts.`,
        targetCount: isCommander ? 32 : 14,
        filters: {
          query: '',
          sort: 'edhrec',
          mtgType: 'Noncreature',
          ...colorFilterPatch,
        },
        countMatching: (entries) =>
          sumCounts(entries, (e) => !isMtgLandEntry(e) && !isMtgCreatureEntry(e)),
      },
    );
    return steps;
  }

  if (gameId === 'yugioh') {
    const isSpeed = formatId === 'speed-20';
    const attr = themes[0] || undefined;
    return [
      {
        id: 'monsters',
        title: 'ADD MONSTERS',
        shortLabel: 'Monsters',
        prompt: `Pick ${isSpeed ? 10 : 20} Monsters (mix Level 1–4 starters with boss monsters).`,
        targetCount: isSpeed ? 10 : 20,
        filters: {
          query: '',
          sort: 'atk',
          ygoType: 'Effect Monster',
          ygoAttribute: attr,
        },
        countMatching: (entries) =>
          sumCounts(entries, (e) => !isYgoSpellEntry(e) && !isYgoTrapEntry(e)),
      },
      {
        id: 'spells',
        title: 'ADD SPELL CARDS',
        shortLabel: 'Spells',
        prompt: `Add ${isSpeed ? 6 : 12} Spell cards for draw power, removal, and boosts.`,
        targetCount: isSpeed ? 6 : 12,
        filters: {
          query: '',
          sort: 'name',
          ygoType: 'Spell Card',
        },
        countMatching: (entries) => sumCounts(entries, isYgoSpellEntry),
      },
      {
        id: 'traps',
        title: 'ADD TRAP CARDS',
        shortLabel: 'Traps',
        prompt: `Add ${isSpeed ? 4 : 8} Trap cards to set face-down and counter attacks.`,
        targetCount: isSpeed ? 4 : 8,
        filters: {
          query: '',
          sort: 'name',
          ygoType: 'Trap Card',
        },
        countMatching: (entries) => sumCounts(entries, isYgoTrapEntry),
      },
    ];
  }

  if (gameId === 'pokemon') {
    const isQuick = formatId === 'quick-20';
    const pkmnType = themes[0] || 'Fire';
    return [
      {
        id: 'pokemon',
        title: `ADD ${pkmnType.toUpperCase()} POKÉMON`,
        shortLabel: 'Pokémon',
        prompt: `Pick ${isQuick ? 8 : 18} Basic Pokémon and their Evolutions.`,
        targetCount: isQuick ? 8 : 18,
        filters: {
          query: '',
          sort: '-hp',
          pkmnSupertype: 'Pokémon',
          pkmnType,
        },
        countMatching: (entries) =>
          sumCounts(entries, (e) => !isPkmnEnergyEntry(e) && !isPkmnTrainerEntry(e)),
      },
      {
        id: 'trainers',
        title: 'ADD TRAINERS',
        shortLabel: 'Trainers',
        prompt: `Add ${isQuick ? 6 : 28} Supporters, Items, and Stadiums to power up your deck.`,
        targetCount: isQuick ? 6 : 28,
        filters: {
          query: '',
          sort: 'name',
          pkmnSupertype: 'Trainer',
        },
        countMatching: (entries) => sumCounts(entries, isPkmnTrainerEntry),
      },
      {
        id: 'energy',
        title: 'ADD ENERGY',
        shortLabel: 'Energy',
        prompt: `Add ${isQuick ? 6 : 14} Energy cards — or tap + Auto-Fill Basic Energy.`,
        targetCount: isQuick ? 6 : 14,
        filters: {
          query: '',
          sort: 'name',
          pkmnSupertype: 'Energy',
        },
        autoFillKind: 'pkmn-energy',
        countMatching: (entries) => sumCounts(entries, isPkmnEnergyEntry),
      },
    ];
  }

  // Homebrew / Custom
  return [
    {
      id: 'creatures',
      title: 'ADD CARDS TO DECK',
      shortLabel: 'Cards',
      prompt: 'Swipe through your Homebrew cards and tap +1 ADD to build your 20-card deck.',
      targetCount: 20,
      filters: { query: '', sort: 'name' },
      countMatching: (entries) => entries.reduce((s, e) => s + e.count, 0),
    },
  ];
}

const MTG_BASIC_LANDS: Record<string, Omit<VirtualDeckEntry, 'count'>> = {
  W: {
    cardId: 'mtg:09ac862f-0a51-44dd-b86f-9412b8218b13',
    externalCardId: '09ac862f-0a51-44dd-b86f-9412b8218b13',
    name: 'Plains',
    type: 'Basic Land — Plains',
    imageUrl: 'https://cards.scryfall.io/normal/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423',
    stats: { power: '-', toughness: '-', manaCost: '', typeLine: 'Basic Land — Plains' },
    effect: '{T}: Add {W}.',
    accentColor: '#F3EFE0',
  },
  U: {
    cardId: 'mtg:1335d293-3dd2-4f13-bd2c-22181f4528ee',
    externalCardId: '1335d293-3dd2-4f13-bd2c-22181f4528ee',
    name: 'Island',
    type: 'Basic Land — Island',
    imageUrl: 'https://cards.scryfall.io/normal/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424',
    stats: { power: '-', toughness: '-', manaCost: '', typeLine: 'Basic Land — Island' },
    effect: '{T}: Add {U}.',
    accentColor: '#38BDF8',
  },
  B: {
    cardId: 'mtg:b233b117-9369-45c1-80c5-cc857386b6be',
    externalCardId: 'b233b117-9369-45c1-80c5-cc857386b6be',
    name: 'Swamp',
    type: 'Basic Land — Swamp',
    imageUrl: 'https://cards.scryfall.io/normal/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437',
    stats: { power: '-', toughness: '-', manaCost: '', typeLine: 'Basic Land — Swamp' },
    effect: '{T}: Add {B}.',
    accentColor: '#9D8CB0',
  },
  R: {
    cardId: 'mtg:85177bd7-6c50-48da-b692-ae5fe7bd357c',
    externalCardId: '85177bd7-6c50-48da-b692-ae5fe7bd357c',
    name: 'Mountain',
    type: 'Basic Land — Mountain',
    imageUrl: 'https://cards.scryfall.io/normal/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439',
    stats: { power: '-', toughness: '-', manaCost: '', typeLine: 'Basic Land — Mountain' },
    effect: '{T}: Add {R}.',
    accentColor: '#FF5422',
  },
  G: {
    cardId: 'mtg:2e781bfd-f8cb-4d20-b977-4359f3a21311',
    externalCardId: '2e781bfd-f8cb-4d20-b977-4359f3a21311',
    name: 'Forest',
    type: 'Basic Land — Forest',
    imageUrl: 'https://cards.scryfall.io/normal/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317',
    stats: { power: '-', toughness: '-', manaCost: '', typeLine: 'Basic Land — Forest' },
    effect: '{T}: Add {G}.',
    accentColor: '#2FC27B',
  },
};

const PKMN_BASIC_ENERGY: Record<string, Omit<VirtualDeckEntry, 'count'>> = {
  Fire: {
    cardId: 'pokemon:base1-98',
    externalCardId: 'base1-98',
    name: 'Fire Energy',
    type: 'Basic Energy',
    imageUrl: 'https://assets.tcgdex.net/en/base/base1/98/high.webp',
    stats: { hp: '-', types: 'Energy', stage: 'Basic Energy', attack: '-' },
    accentColor: '#FF5422',
  },
  Water: {
    cardId: 'pokemon:base1-102',
    externalCardId: 'base1-102',
    name: 'Water Energy',
    type: 'Basic Energy',
    imageUrl: 'https://assets.tcgdex.net/en/base/base1/102/high.webp',
    stats: { hp: '-', types: 'Energy', stage: 'Basic Energy', attack: '-' },
    accentColor: '#38BDF8',
  },
  Grass: {
    cardId: 'pokemon:base1-99',
    externalCardId: 'base1-99',
    name: 'Grass Energy',
    type: 'Basic Energy',
    imageUrl: 'https://assets.tcgdex.net/en/base/base1/99/high.webp',
    stats: { hp: '-', types: 'Energy', stage: 'Basic Energy', attack: '-' },
    accentColor: '#2FC27B',
  },
  Lightning: {
    cardId: 'pokemon:base1-100',
    externalCardId: 'base1-100',
    name: 'Lightning Energy',
    type: 'Basic Energy',
    imageUrl: 'https://assets.tcgdex.net/en/base/base1/100/high.webp',
    stats: { hp: '-', types: 'Energy', stage: 'Basic Energy', attack: '-' },
    accentColor: '#FACC15',
  },
  Psychic: {
    cardId: 'pokemon:base1-101',
    externalCardId: 'base1-101',
    name: 'Psychic Energy',
    type: 'Basic Energy',
    imageUrl: 'https://assets.tcgdex.net/en/base/base1/101/high.webp',
    stats: { hp: '-', types: 'Energy', stage: 'Basic Energy', attack: '-' },
    accentColor: '#A855F7',
  },
  Fighting: {
    cardId: 'pokemon:base1-97',
    externalCardId: 'base1-97',
    name: 'Fighting Energy',
    type: 'Basic Energy',
    imageUrl: 'https://assets.tcgdex.net/en/base/base1/97/high.webp',
    stats: { hp: '-', types: 'Energy', stage: 'Basic Energy', attack: '-' },
    accentColor: '#D97706',
  },
};

export function createAutoFillEntries(
  kind: 'mtg-lands' | 'pkmn-energy',
  themes: string[],
  countNeeded: number,
): VirtualDeckEntry[] {
  const total = Math.max(1, Math.min(40, Math.round(countNeeded)));
  if (kind === 'mtg-lands') {
    const valid = themes.filter((c) => Boolean(MTG_BASIC_LANDS[c]));
    const list = valid.length > 0 ? valid : ['R'];
    const base = Math.floor(total / list.length);
    let rem = total % list.length;
    return list.map((c) => {
      const add = base + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
      return { ...MTG_BASIC_LANDS[c], count: Math.max(1, add) };
    });
  }
  const key = themes.find((t) => Boolean(PKMN_BASIC_ENERGY[t])) ?? 'Fire';
  return [{ ...PKMN_BASIC_ENERGY[key], count: total }];
}
