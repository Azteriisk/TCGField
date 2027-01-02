import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOwnedLookup,
  buildShuffledVirtualPile,
  dealVirtualDeckOpening,
  findOwnedLibraryCard,
  getDeckSummary,
  getExtraDeckCount,
  getMainDeckCount,
  getOpeningHandSize,
  shuffleCards,
  upsertDeckEntryCount,
} from './deckStore.ts';
import {
  CATALOG_PAGE_SIZE,
  buildPokemonQuery,
  buildScryfallQuery,
  buildTcgdexCatalogUrl,
  buildYgoCatalogUrl,
} from '../games/catalogQuery.ts';
import {
  buildGuidedSteps,
  createAutoFillEntries,
  getGuidedFormats,
  getGuidedThemeChoices,
  getMtgColorBlendName,
  suggestGuidedDeckMeta,
} from './guidedDeck.ts';
import {
  STARTER_PRECON_DECKS,
  validateVirtualDeck,
} from './starterDecks.ts';
import {
  PLAYING_CARD_THEMES,
  isLightHex,
  resolvePlayingCardSuitInk,
} from '../games/playingCardTheme.ts';

function makeLibCard(overrides = {}) {
  return {
    id: 'yugioh:46986414',
    gameId: 'yugioh',
    apiSource: 'ygoprodeck',
    externalCardId: '46986414',
    name: 'Dark Magician',
    type: 'Normal Monster',
    imageUrl: 'https://images.ygoprodeck.com/images/cards/46986414.jpg',
    stats: { atk: 2500, def: 2100 },
    categories: [],
    nfcUids: [],
    scanCount: 1,
    firstScannedAt: 1000,
    lastScannedAt: 1000,
    updatedAt: 1000,
    source: 'api',
    ...overrides,
  };
}

test('buildOwnedLookup indexes only NFC-registered cards and matches by ID or name', () => {
  const owned = makeLibCard({ nfcUids: ['04:AA:BB:CC:DD'] });
  const unowned = makeLibCard({
    id: 'yugioh:89631139',
    externalCardId: '89631139',
    name: 'Blue-Eyes White Dragon',
    nfcUids: [],
  });
  const lookup = buildOwnedLookup([owned, unowned]);

  assert.equal(findOwnedLibraryCard(lookup, 'yugioh', '46986414', 'Different')?.id, 'yugioh:46986414');
  assert.equal(findOwnedLibraryCard(lookup, 'yugioh', 'yugioh:46986414', 'Different')?.id, 'yugioh:46986414');
  assert.equal(findOwnedLibraryCard(lookup, 'yugioh', '99999999', 'dark magician')?.id, 'yugioh:46986414');
  assert.equal(findOwnedLibraryCard(lookup, 'yugioh', '89631139', 'Blue-Eyes White Dragon'), null);
  assert.equal(findOwnedLibraryCard(lookup, 'mtg', '46986414', 'Dark Magician'), null);
});

test('upsertDeckEntryCount respects copy limits and allows extra Basic Land/Energy copies', () => {
  const dm = {
    cardId: 'yugioh:46986414',
    externalCardId: '46986414',
    name: 'Dark Magician',
    type: 'Normal Monster',
    stats: { atk: 2500 },
  };
  let entries = upsertDeckEntryCount([], dm, 2, 3);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].count, 2);

  entries = upsertDeckEntryCount(entries, dm, 5, 3);
  assert.equal(entries[0].count, 3);

  entries = upsertDeckEntryCount(entries, dm, -3, 3);
  assert.equal(entries.length, 0);

  const forest = {
    cardId: 'mtg:forest',
    externalCardId: 'forest',
    name: 'Forest',
    type: 'Basic Land — Forest',
    stats: {},
  };
  const landEntries = upsertDeckEntryCount([], forest, 16, 4);
  assert.equal(landEntries[0].count, 16);
});

test('getDeckSummary and buildShuffledVirtualPile track NFC ownership and expand copy counts', () => {
  const ownedDm = makeLibCard({ nfcUids: ['04:11:22:33:44'] });
  const lookup = buildOwnedLookup([ownedDm]);

  const deck = {
    id: 'deck-1',
    name: 'Yugi Mix',
    gameId: 'yugioh',
    createdAt: 1,
    updatedAt: 1,
    entries: [
      {
        cardId: 'yugioh:46986414',
        externalCardId: '46986414',
        name: 'Dark Magician',
        type: 'Normal Monster',
        stats: { atk: 2500 },
        count: 3,
      },
      {
        cardId: 'yugioh:89631139',
        externalCardId: '89631139',
        name: 'Blue-Eyes White Dragon',
        type: 'Normal Monster',
        stats: { atk: 3000 },
        count: 2,
      },
    ],
  };

  const summary = getDeckSummary(deck, lookup);
  assert.deepEqual(summary, {
    totalCards: 5,
    uniqueCards: 2,
    ownedCopies: 3,
    virtualCopies: 2,
    ownedUnique: 1,
  });

  const pile = buildShuffledVirtualPile(deck, lookup, () => 0.5);
  assert.equal(pile.length, 5);
  assert.equal(pile.filter((c) => c.nfcUid === '04:11:22:33:44').length, 3);
  assert.equal(pile.filter((c) => !c.nfcUid).length, 2);

  assert.equal(getOpeningHandSize('yugioh'), 5);
  assert.equal(getOpeningHandSize('mtg'), 7);
  assert.equal(getOpeningHandSize('pokemon'), 7);
});

test('catalog query builders enforce pagination cap and game-specific filters', () => {
  const ygoUrl = new URL(
    buildYgoCatalogUrl('https://db.ygoprodeck.com/api/v7/cardinfo.php', {
      query: 'Blue-Eyes',
      sort: 'atk',
      ygoAttribute: 'LIGHT',
      ygoRace: 'Dragon',
      ygoLevel: '8',
    }, 2),
  );
  assert.equal(ygoUrl.searchParams.get('num'), String(CATALOG_PAGE_SIZE));
  assert.equal(ygoUrl.searchParams.get('offset'), String(CATALOG_PAGE_SIZE));
  assert.equal(ygoUrl.searchParams.get('fname'), 'Blue-Eyes');
  assert.equal(ygoUrl.searchParams.get('attribute'), 'LIGHT');
  assert.equal(ygoUrl.searchParams.get('race'), 'Dragon');
  assert.equal(ygoUrl.searchParams.get('level'), '8');
  assert.equal(ygoUrl.searchParams.get('sort'), 'atk');

  assert.equal(
    buildScryfallQuery({ query: 'Dragon', sort: 'edhrec', mtgColors: ['R', 'G'], mtgType: 'Creature', mtgRarity: 'rare', mtgCmc: '>=5' }),
    'Dragon c:rg t:creature r:rare cmc>=5',
  );
  assert.equal(buildScryfallQuery({ query: '', sort: 'edhrec', mtgColors: [] }), 'game:paper');

  assert.equal(
    buildPokemonQuery({ query: 'Charizard', sort: 'name', pkmnSupertype: 'Pokémon', pkmnType: 'Fire', pkmnSubtype: 'Stage 2' }),
    'name:"*Charizard*" supertype:Pokémon types:Fire subtypes:"Stage 2"',
  );
});

test('STARTER_PRECON_DECKS contains 16 curated decks including 100-card singleton MTG Commander', () => {
  assert.equal(STARTER_PRECON_DECKS.length, 16);
  const gameCounts = { yugioh: 0, mtg: 0, pokemon: 0, 'custom-template': 0 };
  let commanderCount = 0;
  for (const deck of STARTER_PRECON_DECKS) {
    gameCounts[deck.gameId] += 1;
    const total = deck.entries.reduce((s, e) => s + e.count, 0);
    const seenIds = new Set();
    for (const entry of deck.entries) {
      assert.equal(seenIds.has(entry.cardId), false, `${deck.id} duplicate cardId ${entry.cardId}`);
      seenIds.add(entry.cardId);
    }
    if (deck.gameId === 'custom-template') {
      assert.equal(total, 20, `${deck.id} should have 20 cards`);
    } else if (deck.gameId === 'yugioh') {
      const mainTotal = getMainDeckCount(deck);
      const extraTotal = getExtraDeckCount(deck);
      assert.ok(mainTotal === 40 || mainTotal === 20, `${deck.id} Main Deck should have 40 or 20 cards (got ${mainTotal})`);
      assert.ok(extraTotal > 0 && extraTotal <= (mainTotal === 20 ? 6 : 15), `${deck.id} Extra Deck should have legal Fusion count (got ${extraTotal})`);
    } else if (deck.gameId === 'mtg') {
      assert.ok(total === 100 || total === 60, `${deck.id} should have 100 or 60 cards (got ${total})`);
      if (total === 100) {
        commanderCount += 1;
        for (const entry of deck.entries) {
          const isBasic = Boolean(entry.type && /basic\s+land/i.test(entry.type));
          if (!isBasic) {
            assert.equal(entry.count, 1, `Commander ${deck.id}/${entry.name} must be singleton`);
          }
        }
      }
    } else if (deck.gameId === 'pokemon') {
      assert.ok(total === 60 || total === 20, `${deck.id} should have 60 or 20 cards (got ${total})`);
    }
    if (deck.gameId !== 'custom-template') {
      for (const entry of deck.entries) {
        assert.match(entry.imageUrl ?? '', /^https:\/\//, `${deck.id}/${entry.name} missing https imageUrl`);
        if (deck.gameId === 'pokemon') {
          assert.match(
            entry.imageUrl ?? '',
            /^https:\/\/assets\.tcgdex\.net\//,
            `${deck.id}/${entry.name} should use CORS-safe assets.tcgdex.net`,
          );
        }
      }
    }
    assert.equal(validateVirtualDeck(deck).status, 'ready', `${deck.id} should validate ready`);
  }
  assert.equal(commanderCount, 3, 'Expected 3 100-card MTG Commander starter decks');
  assert.deepEqual(gameCounts, { yugioh: 4, mtg: 6, pokemon: 4, 'custom-template': 2 });
});

test('dealVirtualDeckOpening separates Yu-Gi-Oh! Extra Deck Fusions from Main Deck and opening hand', () => {
  const albazDeck = STARTER_PRECON_DECKS.find((d) => d.id === 'precon-ygo-branded');
  assert.ok(albazDeck);
  const lookup = buildOwnedLookup([]);
  const dealt = dealVirtualDeckOpening(albazDeck, lookup, () => 0.42);
  assert.equal(dealt.hand.length, 5);
  assert.equal(dealt.pile.length, 35);
  assert.equal(dealt.extraDeck.length, 10);
  const isFusion = (c) => /fusion/i.test(c.type ?? '');
  assert.equal(dealt.extraDeck.every(isFusion), true, 'All Extra Deck cards should be Fusion Monsters');
  assert.equal([...dealt.hand, ...dealt.pile].some(isFusion), false, 'Extra Deck Fusions must never shuffle into Main Deck or Hand');
});

test('dealVirtualDeckOpening separates MTG Commander into Command Zone and shuffles the 99', () => {
  const urDragonDeck = STARTER_PRECON_DECKS.find((d) => d.id === 'precon-mtg-edh-urdragon');
  assert.ok(urDragonDeck);
  const lookup = buildOwnedLookup([]);
  const dealt = dealVirtualDeckOpening(urDragonDeck, lookup, () => 0.25);
  assert.equal(dealt.commander?.name, 'The Ur-Dragon');
  assert.equal(dealt.hand.length, 7);
  assert.equal(dealt.pile.length, 92);
  assert.equal(dealt.recommendedVariant, 'commander');
  assert.equal(
    [...dealt.hand, ...dealt.pile].some((c) => c.name === 'The Ur-Dragon'),
    false,
    'Commander should not be shuffled into the 99',
  );

  const burnDeck = STARTER_PRECON_DECKS.find((d) => d.id === 'precon-mtg-burn');
  assert.ok(burnDeck);
  const burnDealt = dealVirtualDeckOpening(burnDeck, lookup, () => 0.5);
  assert.equal(burnDealt.commander, null);
  assert.equal(burnDealt.hand.length, 7);
  assert.equal(burnDealt.pile.length, 53);
  assert.equal(burnDealt.recommendedVariant, 'standard');

  const ygo40 = STARTER_PRECON_DECKS.find((d) => d.id === 'precon-ygo-yugi');
  const ygo20 = STARTER_PRECON_DECKS.find((d) => d.id === 'precon-ygo-speed-red-eyes');
  assert.equal(dealVirtualDeckOpening(ygo40, lookup, () => 0.5).recommendedVariant, 'standard');
  assert.equal(dealVirtualDeckOpening(ygo20, lookup, () => 0.5).recommendedVariant, 'speed-duel');

  const sample = [1, 2, 3, 4, 5, 6];
  const shuffled = shuffleCards(sample, () => 0.1);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), sample);
  assert.notDeepEqual(shuffled, sample);
});

test('playing card theme presets resolve 2-color vs 4-color suits and stock luminance', () => {
  assert.equal(PLAYING_CARD_THEMES.length, 6);
  const field = PLAYING_CARD_THEMES.find((t) => t.id === 'field-instrument');
  const royal = PLAYING_CARD_THEMES.find((t) => t.id === 'casino-royal');
  const neon = PLAYING_CARD_THEMES.find((t) => t.id === 'cyber-neon');
  assert.equal(isLightHex(field.stockHex), false);
  assert.equal(isLightHex(royal.stockHex), true);
  assert.equal(resolvePlayingCardSuitInk(field, '♦'), field.redSuitHex);
  assert.equal(resolvePlayingCardSuitInk(field, '♣'), field.blackSuitHex);
  assert.equal(resolvePlayingCardSuitInk(neon, '♦'), '#38BDF8');
  assert.equal(resolvePlayingCardSuitInk(neon, '♣'), '#2FC27B');
  assert.equal(resolvePlayingCardSuitInk(neon, '★', true), neon.accentHex);
});

test('validateVirtualDeck enforces format sizes and copy limits while allowing basic lands/energy', () => {
  const ygoOver = {
    id: 't1',
    name: 'Over',
    gameId: 'yugioh',
    createdAt: 0,
    updatedAt: 0,
    entries: [{ cardId: 'a', name: 'DM', stats: {}, count: 4 }],
  };
  assert.equal(validateVirtualDeck(ygoOver).status, 'warn');

  const mtgLands = {
    id: 't2',
    name: 'Lands',
    gameId: 'mtg',
    createdAt: 0,
    updatedAt: 0,
    entries: [
      { cardId: 'b', name: 'Mountain', type: 'Basic Land — Mountain', stats: {}, count: 24 },
      { cardId: 'c', name: 'Bolt', type: 'Instant', stats: {}, count: 4 },
      ...Array.from({ length: 8 }, (_, i) => ({
        cardId: `f${i}`,
        name: `Filler ${i}`,
        type: 'Creature',
        stats: {},
        count: 4,
      })),
    ],
  };
  assert.equal(validateVirtualDeck(mtgLands).status, 'ready');
  assert.match(validateVirtualDeck(mtgLands).label, /STANDARD READY/);

  const mtgCmdrDup = {
    id: 't-cmdr-dup',
    name: 'Duplicate Commander',
    gameId: 'mtg',
    createdAt: 0,
    updatedAt: 0,
    entries: [
      { cardId: 'm-sol', name: 'Sol Ring', type: 'Artifact', stats: {}, count: 2 },
      { cardId: 'm-mtn', name: 'Mountain', type: 'Basic Land — Mountain', stats: {}, count: 98 },
    ],
  };
  assert.equal(validateVirtualDeck(mtgCmdrDup).status, 'warn');
  assert.equal(validateVirtualDeck(mtgCmdrDup).label, 'COMMANDER SINGLETON');

  const pkmnBuild = {
    id: 't3',
    name: 'Short',
    gameId: 'pokemon',
    createdAt: 0,
    updatedAt: 0,
    entries: [
      { cardId: 'e', name: 'Fire Energy', type: 'Basic Energy', stats: {}, count: 10 },
      { cardId: 'p', name: 'Charmander', type: 'Pokémon · Basic', stats: {}, count: 4 },
    ],
  };
  assert.equal(validateVirtualDeck(pkmnBuild).status, 'build');
});

test('buildTcgdexCatalogUrl maps filters, stage, sort, and pagination cleanly', () => {
  const url = new URL(
    buildTcgdexCatalogUrl(
      {
        query: 'Charizard',
        sort: '-hp',
        pkmnSupertype: 'Pokémon',
        pkmnType: 'Fire',
        pkmnSubtype: 'Stage 2',
      },
      2,
      24,
    ),
  );
  assert.equal(url.origin + url.pathname, 'https://api.tcgdex.net/v2/en/cards');
  assert.equal(url.searchParams.get('image'), 'notnull:');
  assert.equal(url.searchParams.get('category'), 'Pokemon');
  assert.equal(url.searchParams.get('types'), 'Fire');
  assert.equal(url.searchParams.get('stage'), 'Stage2');
  assert.equal(url.searchParams.get('name'), 'Charizard');
  assert.equal(url.searchParams.get('sort:field'), 'hp');
  assert.equal(url.searchParams.get('sort:order'), 'DESC');
  assert.equal(url.searchParams.get('pagination:page'), '2');
  assert.equal(url.searchParams.get('pagination:itemsPerPage'), '24');
});

test('guidedDeck generates game-native steps, Basic Land/Energy auto-fill, and collection queries', () => {
  const mtgCmdSteps = buildGuidedSteps('mtg', 'commander-100', ['R', 'U']);
  assert.equal(mtgCmdSteps.length, 4);
  assert.equal(mtgCmdSteps[0].id, 'commander');
  assert.equal(mtgCmdSteps[1].id, 'lands');
  assert.equal(mtgCmdSteps[1].targetCount, 37);

  const landQuery = buildScryfallQuery(mtgCmdSteps[1].filters);
  assert.match(landQuery, /id<=ru/);
  assert.match(landQuery, /t:land/);

  const autoLands = createAutoFillEntries('mtg-lands', ['R', 'U'], 24);
  assert.equal(autoLands.length, 2);
  assert.equal(autoLands[0].count + autoLands[1].count, 24);
  assert.equal(autoLands[0].name, 'Mountain');
  assert.equal(autoLands[1].name, 'Island');

  const pkmnEnergy = createAutoFillEntries('pkmn-energy', ['Water'], 12);
  assert.equal(pkmnEnergy[0].name, 'Water Energy');
  assert.equal(pkmnEnergy[0].count, 12);

  assert.ok(getGuidedFormats('yugioh').length === 2);
  assert.ok(getGuidedThemeChoices('mtg').options.length === 5);

  const ygoColUrl = new URL(buildYgoCatalogUrl('', { query: '', sort: 'name', ygoArchetype: 'Blue-Eyes' }, 1, 24));
  assert.equal(ygoColUrl.searchParams.get('archetype'), 'Blue-Eyes');

  const pkmnSetUrl = new URL(buildTcgdexCatalogUrl({ query: '', sort: 'name', pkmnSet: 'sv03.5' }, 1, 24));
  assert.equal(pkmnSetUrl.searchParams.get('set.id'), 'sv03.5');

  assert.match(buildScryfallQuery({ query: '', sort: 'edhrec', mtgSet: 'blb' }), /e:blb/);

  // MTG species (Vampire / Goblin / Human) + Blended vs Gold-only color query
  assert.equal(
    buildScryfallQuery({
      query: '',
      sort: 'edhrec',
      mtgColors: ['B', 'R'],
      mtgColorMatch: 'blended',
      mtgSubtype: 'Vampire',
      mtgType: 'Creature',
    }),
    'id<=br t:creature t:vampire',
  );
  assert.equal(
    buildScryfallQuery({
      query: '',
      sort: 'edhrec',
      mtgColors: ['B', 'R'],
      mtgColorMatch: 'exact',
      mtgSubtype: 'Vampire',
    }),
    'c:br t:vampire',
  );

  assert.equal(getMtgColorBlendName(['R', 'B']), 'Rakdos');
  assert.equal(getMtgColorBlendName(['W', 'U', 'B']), 'Esper');

  const vampSteps = buildGuidedSteps('mtg', 'commander-100', ['B', 'R'], {
    mtgSubtype: 'Vampire',
    mtgColorMatch: 'blended',
  });
  assert.equal(vampSteps[0].title, 'PICK VAMPIRE COMMANDER');
  assert.equal(vampSteps[2].title, 'ADD VAMPIRES');
  assert.match(buildScryfallQuery(vampSteps[2].filters), /id<=br/);
  assert.match(buildScryfallQuery(vampSteps[2].filters), /t:vampire/);

  const meta = suggestGuidedDeckMeta('mtg', 'standard-60', ['B', 'R'], {
    mtgSubtype: 'Vampire',
    mtgColorMatch: 'blended',
  });
  assert.equal(meta.name, 'Rakdos Vampires');
  assert.match(meta.description, /Rakdos Vampire/i);
});
