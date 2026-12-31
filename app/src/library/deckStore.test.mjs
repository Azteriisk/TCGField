import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOwnedLookup,
  buildShuffledVirtualPile,
  findOwnedLibraryCard,
  getDeckSummary,
  getOpeningHandSize,
  upsertDeckEntryCount,
} from './deckStore.ts';
import {
  CATALOG_PAGE_SIZE,
  buildPokemonQuery,
  buildScryfallQuery,
  buildYgoCatalogUrl,
} from '../games/catalogQuery.ts';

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
