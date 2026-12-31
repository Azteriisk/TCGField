import type { VirtualDeck } from '../types';

const PRECON_TS = 1798000000000;

/**
 * 6 verified 20-card Starter Pre-Con Decks (Yu-Gi-Oh!, MTG, Pokémon TCG) so two
 * players can jump into a full virtual duel in 5 seconds with zero API wait or
 * physical cards.
 */
export const STARTER_PRECON_DECKS: VirtualDeck[] = [
  {
    id: 'precon-ygo-yugi',
    name: 'Yugi — Dark Spellcaster',
    gameId: 'yugioh',
    description: '20-card Speed Duel starter built around Dark Magician, Summoned Skull & Mirror Force.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'yugioh:46986414',
        externalCardId: '46986414',
        name: 'Dark Magician',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/46986414.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/46986414.jpg',
        stats: { atk: 2500, def: 2100, level: 7, attribute: 'DARK' },
        effect: 'The ultimate wizard in terms of attack and defense.',
        accentColor: '#A855F7',
        count: 3,
      },
      {
        cardId: 'yugioh:38033121',
        externalCardId: '38033121',
        name: 'Dark Magician Girl',
        type: 'Effect Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/38033121.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/38033121.jpg',
        stats: { atk: 2000, def: 1700, level: 6, attribute: 'DARK' },
        effect: 'Gains 300 ATK for every "Dark Magician" or "Magician of Black Chaos" in the GY.',
        accentColor: '#EC4899',
        count: 3,
      },
      {
        cardId: 'yugioh:70781052',
        externalCardId: '70781052',
        name: 'Summoned Skull',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/70781052.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/70781052.jpg',
        stats: { atk: 2500, def: 1200, level: 6, attribute: 'DARK' },
        effect: 'A fiend with dark powers for confusing the enemy. Among the Fiend-Type monsters, this monster boasts considerable force.',
        accentColor: '#8B5CF6',
        count: 3,
      },
      {
        cardId: 'yugioh:91152256',
        externalCardId: '91152256',
        name: 'Celtic Guardian',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/91152256.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/91152256.jpg',
        stats: { atk: 1400, def: 1200, level: 4, attribute: 'EARTH' },
        effect: 'An elf who learned to wield a sword, he baffles enemies with lightning-swift attacks.',
        accentColor: '#2FC27B',
        count: 3,
      },
      {
        cardId: 'yugioh:40640057',
        externalCardId: '40640057',
        name: 'Kuriboh',
        type: 'Effect Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/40640057.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/40640057.jpg',
        stats: { atk: 300, def: 200, level: 1, attribute: 'DARK' },
        effect: "During damage calculation, if your opponent's monster attacks (Quick Effect): You can discard this card; you take no battle damage from that battle.",
        accentColor: '#E5A93B',
        count: 2,
      },
      {
        cardId: 'yugioh:83764718',
        externalCardId: '83764718',
        name: 'Monster Reborn',
        type: 'Spell Card',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/83764718.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/83764718.jpg',
        stats: { atk: '-', def: '-', level: '-', attribute: 'SPELL' },
        effect: 'Target 1 monster in either GY; Special Summon it.',
        accentColor: '#2FC27B',
        count: 2,
      },
      {
        cardId: 'yugioh:53129443',
        externalCardId: '53129443',
        name: 'Dark Hole',
        type: 'Spell Card',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/53129443.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/53129443.jpg',
        stats: { atk: '-', def: '-', level: '-', attribute: 'SPELL' },
        effect: 'Destroy all monsters on the field.',
        accentColor: '#A855F7',
        count: 2,
      },
      {
        cardId: 'yugioh:44095762',
        externalCardId: '44095762',
        name: 'Mirror Force',
        type: 'Trap Card',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/44095762.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/44095762.jpg',
        stats: { atk: '-', def: '-', level: '-', attribute: 'TRAP' },
        effect: "When an opponent's monster declares an attack: Destroy all your opponent's Attack Position monsters.",
        accentColor: '#EC4899',
        count: 2,
      },
    ],
  },
  {
    id: 'precon-ygo-kaiba',
    name: 'Kaiba — Blue-Eyes Assault',
    gameId: 'yugioh',
    description: '20-card Speed Duel starter anchored by Blue-Eyes White Dragon, Raigeki & Vorse Raider.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'yugioh:89631139',
        externalCardId: '89631139',
        name: 'Blue-Eyes White Dragon',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/89631139.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/89631139.jpg',
        stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT' },
        effect: 'This legendary dragon is a powerful engine of destruction. Virtually invincible, very few have faced this awesome creature and lived to tell the tale.',
        accentColor: '#38BDF8',
        count: 3,
      },
      {
        cardId: 'yugioh:14898066',
        externalCardId: '14898066',
        name: 'Vorse Raider',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/14898066.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/14898066.jpg',
        stats: { atk: 1900, def: 1200, level: 4, attribute: 'DARK' },
        effect: 'This wicked Beast-Warrior does every dirty deed placed before him.',
        accentColor: '#FF5422',
        count: 3,
      },
      {
        cardId: 'yugioh:97590747',
        externalCardId: '97590747',
        name: 'La Jinn the Mystical Genie of the Lamp',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/97590747.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/97590747.jpg',
        stats: { atk: 1800, def: 1000, level: 4, attribute: 'DARK' },
        effect: 'A genie of the lamp that is at the beck and call of its master.',
        accentColor: '#E5A93B',
        count: 3,
      },
      {
        cardId: 'yugioh:5053103',
        externalCardId: '5053103',
        name: 'Battle Ox',
        type: 'Normal Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/5053103.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/5053103.jpg',
        stats: { atk: 1700, def: 1000, level: 4, attribute: 'EARTH' },
        effect: 'A monster with tremendous power, it destroys enemies with a swing of its axe.',
        accentColor: '#F59E0B',
        count: 3,
      },
      {
        cardId: 'yugioh:17985575',
        externalCardId: '17985575',
        name: 'Lord of D.',
        type: 'Effect Monster',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/17985575.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/17985575.jpg',
        stats: { atk: 1200, def: 1100, level: 4, attribute: 'DARK' },
        effect: 'Neither player can target Dragon monsters on the field with card effects.',
        accentColor: '#38BDF8',
        count: 2,
      },
      {
        cardId: 'yugioh:12580477',
        externalCardId: '12580477',
        name: 'Raigeki',
        type: 'Spell Card',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/12580477.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/12580477.jpg',
        stats: { atk: '-', def: '-', level: '-', attribute: 'SPELL' },
        effect: 'Destroy all monsters your opponent controls.',
        accentColor: '#38BDF8',
        count: 2,
      },
      {
        cardId: 'yugioh:5318639',
        externalCardId: '5318639',
        name: 'Mystical Space Typhoon',
        type: 'Spell Card',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/5318639.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/5318639.jpg',
        stats: { atk: '-', def: '-', level: '-', attribute: 'SPELL' },
        effect: 'Target 1 Spell/Trap on the field; destroy that target.',
        accentColor: '#2FC27B',
        count: 2,
      },
      {
        cardId: 'yugioh:14315573',
        externalCardId: '14315573',
        name: 'Negate Attack',
        type: 'Trap Card',
        imageUrl: 'https://images.ygoprodeck.com/images/cards/14315573.jpg',
        thumbUrl: 'https://images.ygoprodeck.com/images/cards_small/14315573.jpg',
        stats: { atk: '-', def: '-', level: '-', attribute: 'TRAP' },
        effect: "When an opponent's monster declares an attack: Target the attacking monster; negate the attack, then end the Battle Phase.",
        accentColor: '#E5A93B',
        count: 2,
      },
    ],
  },
  {
    id: 'precon-mtg-burn',
    name: 'Red Burn Aggro',
    gameId: 'mtg',
    description: '20-card fast mono-red pack featuring Lightning Bolt, Goblin Guide & Shivan Dragon.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'mtg:77c6fa74-5543-42ac-9ead-0e890b188e99',
        externalCardId: '77c6fa74-5543-42ac-9ead-0e890b188e99',
        name: 'Lightning Bolt',
        type: 'Instant',
        imageUrl: 'https://cards.scryfall.io/normal/front/7/7/77c6fa74-5543-42ac-9ead-0e890b188e99.jpg',
        thumbUrl: 'https://cards.scryfall.io/normal/front/7/7/77c6fa74-5543-42ac-9ead-0e890b188e99.jpg',
        stats: { power: '3 DMG', toughness: '-', manaCost: '{R}', typeLine: 'Instant' },
        effect: 'Lightning Bolt deals 3 damage to any target.',
        accentColor: '#FF5422',
        count: 4,
      },
      {
        cardId: 'mtg:3c0f5411-1940-410f-96ce-6f92513f753a',
        externalCardId: '3c0f5411-1940-410f-96ce-6f92513f753a',
        name: 'Goblin Guide',
        type: 'Creature — Goblin Scout',
        imageUrl: 'https://cards.scryfall.io/normal/front/3/c/3c0f5411-1940-410f-96ce-6f92513f753a.jpg?1783930165',
        thumbUrl: 'https://cards.scryfall.io/normal/front/3/c/3c0f5411-1940-410f-96ce-6f92513f753a.jpg?1783930165',
        stats: { power: '2', toughness: '2', manaCost: '{R}', typeLine: 'Creature — Goblin Scout' },
        effect: 'Haste. Whenever Goblin Guide attacks, defending player reveals the top card of their library. If it is a land card, that player puts it into their hand.',
        accentColor: '#F97316',
        count: 4,
      },
      {
        cardId: 'mtg:d6bfa227-4309-40ed-952c-279595eab17e',
        externalCardId: 'd6bfa227-4309-40ed-952c-279595eab17e',
        name: 'Monastery Swiftspear',
        type: 'Creature — Human Monk',
        imageUrl: 'https://cards.scryfall.io/normal/front/d/6/d6bfa227-4309-40ed-952c-279595eab17e.jpg?1783920066',
        thumbUrl: 'https://cards.scryfall.io/normal/front/d/6/d6bfa227-4309-40ed-952c-279595eab17e.jpg?1783920066',
        stats: { power: '1', toughness: '2', manaCost: '{R}', typeLine: 'Creature — Human Monk' },
        effect: 'Haste. Prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.)',
        accentColor: '#EF4444',
        count: 3,
      },
      {
        cardId: 'mtg:1fcff1e0-2745-448d-a27b-e31719e222e9',
        externalCardId: '1fcff1e0-2745-448d-a27b-e31719e222e9',
        name: 'Shivan Dragon',
        type: 'Creature — Dragon',
        imageUrl: 'https://cards.scryfall.io/normal/front/1/f/1fcff1e0-2745-448d-a27b-e31719e222e9.jpg',
        thumbUrl: 'https://cards.scryfall.io/normal/front/1/f/1fcff1e0-2745-448d-a27b-e31719e222e9.jpg',
        stats: { power: '5', toughness: '5', manaCost: '{4}{R}{R}', typeLine: 'Creature — Dragon' },
        effect: 'Flying. {R}: Shivan Dragon gets +1/+0 until end of turn.',
        accentColor: '#FF5422',
        count: 2,
      },
      {
        cardId: 'mtg:85177bd7-6c50-48da-b692-ae5fe7bd357c',
        externalCardId: '85177bd7-6c50-48da-b692-ae5fe7bd357c',
        name: 'Mountain',
        type: 'Basic Land — Mountain',
        imageUrl: 'https://cards.scryfall.io/normal/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439',
        thumbUrl: 'https://cards.scryfall.io/normal/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439',
        stats: { power: '-', toughness: '-', manaCost: '-', typeLine: 'Basic Land — Mountain' },
        effect: '{T}: Add {R}.',
        accentColor: '#EF4444',
        count: 7,
      },
    ],
  },
  {
    id: 'precon-mtg-azorius',
    name: 'Azorius Sky Control',
    gameId: 'mtg',
    description: '20-card blue/white control pack with Serra Angel, Counterspell & Swords to Plowshares.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'mtg:b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d',
        externalCardId: 'b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d',
        name: 'Serra Angel',
        type: 'Creature — Angel',
        imageUrl: 'https://cards.scryfall.io/normal/front/b/8/b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d.jpg?1787563091',
        thumbUrl: 'https://cards.scryfall.io/normal/front/b/8/b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d.jpg?1787563091',
        stats: { power: '4', toughness: '4', manaCost: '{3}{W}{W}', typeLine: 'Creature — Angel' },
        effect: 'Flying, Vigilance.',
        accentColor: '#E5A93B',
        count: 3,
      },
      {
        cardId: 'mtg:4f616706-ec97-4923-bb1e-11a69fbaa1f8',
        externalCardId: '4f616706-ec97-4923-bb1e-11a69fbaa1f8',
        name: 'Counterspell',
        type: 'Instant',
        imageUrl: 'https://cards.scryfall.io/normal/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg',
        thumbUrl: 'https://cards.scryfall.io/normal/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg',
        stats: { power: '-', toughness: '-', manaCost: '{U}{U}', typeLine: 'Instant' },
        effect: 'Counter target spell.',
        accentColor: '#38BDF8',
        count: 4,
      },
      {
        cardId: 'mtg:f7e12477-d59f-442b-a678-1be746d0b7be',
        externalCardId: 'f7e12477-d59f-442b-a678-1be746d0b7be',
        name: 'Swords to Plowshares',
        type: 'Instant',
        imageUrl: 'https://cards.scryfall.io/normal/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810',
        thumbUrl: 'https://cards.scryfall.io/normal/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810',
        stats: { power: '-', toughness: '-', manaCost: '{W}', typeLine: 'Instant' },
        effect: 'Exile target creature. Its controller gains life equal to its power.',
        accentColor: '#F3EFE0',
        count: 3,
      },
      {
        cardId: 'mtg:bbc99a51-1501-4525-a3cc-f48249b64bed',
        externalCardId: 'bbc99a51-1501-4525-a3cc-f48249b64bed',
        name: 'Opt',
        type: 'Instant',
        imageUrl: 'https://cards.scryfall.io/normal/front/b/b/bbc99a51-1501-4525-a3cc-f48249b64bed.jpg?1783907102',
        thumbUrl: 'https://cards.scryfall.io/normal/front/b/b/bbc99a51-1501-4525-a3cc-f48249b64bed.jpg?1783907102',
        stats: { power: '-', toughness: '-', manaCost: '{U}', typeLine: 'Instant' },
        effect: 'Scry 1. Draw a card.',
        accentColor: '#38BDF8',
        count: 3,
      },
      {
        cardId: 'mtg:1335d293-3dd2-4f13-bd2c-22181f4528ee',
        externalCardId: '1335d293-3dd2-4f13-bd2c-22181f4528ee',
        name: 'Island',
        type: 'Basic Land — Island',
        imageUrl: 'https://cards.scryfall.io/normal/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424',
        thumbUrl: 'https://cards.scryfall.io/normal/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424',
        stats: { power: '-', toughness: '-', manaCost: '-', typeLine: 'Basic Land — Island' },
        effect: '{T}: Add {U}.',
        accentColor: '#38BDF8',
        count: 4,
      },
      {
        cardId: 'mtg:09ac862f-0a51-44dd-b86f-9412b8218b13',
        externalCardId: '09ac862f-0a51-44dd-b86f-9412b8218b13',
        name: 'Plains',
        type: 'Basic Land — Plains',
        imageUrl: 'https://cards.scryfall.io/normal/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423',
        thumbUrl: 'https://cards.scryfall.io/normal/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423',
        stats: { power: '-', toughness: '-', manaCost: '-', typeLine: 'Basic Land — Plains' },
        effect: '{T}: Add {W}.',
        accentColor: '#F3EFE0',
        count: 3,
      },
    ],
  },
  {
    id: 'precon-pkmn-charizard',
    name: 'Charizard Fire Strike',
    gameId: 'pokemon',
    description: '20-card Base Set Fire quick-deck featuring the full Charmander → Charizard evolution line.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'pokemon:base1-4',
        externalCardId: 'base1-4',
        name: 'Charizard',
        type: 'Pokémon · Stage 2',
        imageUrl: 'https://images.pokemontcg.io/base1/4_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/4_hires.png',
        stats: { hp: 120, types: 'Fire', stage: 'Stage 2', attack: 'Fire Spin (100)', weakness: 'Water ×2' },
        effect: '[Ability] Energy Burn: Turn all Energy attached to Charizard into Fire Energy. Fire Spin (100): Discard 2 Energy cards attached to Charizard.',
        accentColor: '#F97316',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-24',
        externalCardId: 'base1-24',
        name: 'Charmeleon',
        type: 'Pokémon · Stage 1',
        imageUrl: 'https://images.pokemontcg.io/base1/24_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/24_hires.png',
        stats: { hp: 80, types: 'Fire', stage: 'Stage 1', attack: 'Flamethrower (50)', weakness: 'Water ×2' },
        effect: 'Slash (30). Flamethrower (50): Discard 1 Fire Energy card attached to Charmeleon.',
        accentColor: '#FF5422',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-46',
        externalCardId: 'base1-46',
        name: 'Charmander',
        type: 'Pokémon · Basic',
        imageUrl: 'https://images.pokemontcg.io/base1/46_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/46_hires.png',
        stats: { hp: 50, types: 'Fire', stage: 'Basic', attack: 'Ember (30)', weakness: 'Water ×2' },
        effect: 'Scratch (10). Ember (30): Discard 1 Fire Energy card attached to Charmander.',
        accentColor: '#F97316',
        count: 3,
      },
      {
        cardId: 'pokemon:base1-12',
        externalCardId: 'base1-12',
        name: 'Ninetales',
        type: 'Pokémon · Stage 1',
        imageUrl: 'https://images.pokemontcg.io/base1/12_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/12_hires.png',
        stats: { hp: 80, types: 'Fire', stage: 'Stage 1', attack: 'Fire Blast (80)', weakness: 'Water ×2' },
        effect: 'Lure. Fire Blast (80): Discard 1 Fire Energy card attached to Ninetales.',
        accentColor: '#E5A93B',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-68',
        externalCardId: 'base1-68',
        name: 'Vulpix',
        type: 'Pokémon · Basic',
        imageUrl: 'https://images.pokemontcg.io/base1/68_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/68_hires.png',
        stats: { hp: 50, types: 'Fire', stage: 'Basic', attack: 'Confuse Ray (10)', weakness: 'Water ×2' },
        effect: 'Confuse Ray (10): Flip a coin. If heads, the Defending Pokémon is now Confused.',
        accentColor: '#F97316',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-88',
        externalCardId: 'base1-88',
        name: 'Professor Oak',
        type: 'Trainer',
        imageUrl: 'https://images.pokemontcg.io/base1/88_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/88_hires.png',
        stats: { hp: '-', types: 'Trainer', stage: 'Trainer', attack: '-' },
        effect: 'Discard your hand, then draw 7 cards.',
        accentColor: '#38BDF8',
        count: 1,
      },
      {
        cardId: 'pokemon:base1-91',
        externalCardId: 'base1-91',
        name: 'Bill',
        type: 'Trainer',
        imageUrl: 'https://images.pokemontcg.io/base1/91_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/91_hires.png',
        stats: { hp: '-', types: 'Trainer', stage: 'Trainer', attack: '-' },
        effect: 'Draw 2 cards.',
        accentColor: '#38BDF8',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-98',
        externalCardId: 'base1-98',
        name: 'Fire Energy',
        type: 'Basic Energy',
        imageUrl: 'https://images.pokemontcg.io/base1/98_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/98_hires.png',
        stats: { hp: '-', types: 'Fire', stage: 'Basic Energy', attack: '-' },
        effect: 'Provides 1 Fire Energy.',
        accentColor: '#FF5422',
        count: 6,
      },
    ],
  },
  {
    id: 'precon-pkmn-blastoise',
    name: 'Blastoise Hydro Wave',
    gameId: 'pokemon',
    description: '20-card Base Set Water quick-deck with Blastoise, Mewtwo & Pikachu.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'pokemon:base1-2',
        externalCardId: 'base1-2',
        name: 'Blastoise',
        type: 'Pokémon · Stage 2',
        imageUrl: 'https://images.pokemontcg.io/base1/2_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/2_hires.png',
        stats: { hp: 100, types: 'Water', stage: 'Stage 2', attack: 'Hydro Pump (40+)', weakness: 'Lightning ×2' },
        effect: '[Ability] Rain Dance: Attach as many Water Energy cards as you like to your Water Pokémon. Hydro Pump (40+).',
        accentColor: '#38BDF8',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-42',
        externalCardId: 'base1-42',
        name: 'Wartortle',
        type: 'Pokémon · Stage 1',
        imageUrl: 'https://images.pokemontcg.io/base1/42_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/42_hires.png',
        stats: { hp: 70, types: 'Water', stage: 'Stage 1', attack: 'Bite (40)', weakness: 'Lightning ×2' },
        effect: 'Withdraw. Bite (40).',
        accentColor: '#38BDF8',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-63',
        externalCardId: 'base1-63',
        name: 'Squirtle',
        type: 'Pokémon · Basic',
        imageUrl: 'https://images.pokemontcg.io/base1/63_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/63_hires.png',
        stats: { hp: 40, types: 'Water', stage: 'Basic', attack: 'Bubble (10)', weakness: 'Lightning ×2' },
        effect: 'Bubble (10): Flip a coin. If heads, the Defending Pokémon is now Paralyzed. Withdraw.',
        accentColor: '#38BDF8',
        count: 3,
      },
      {
        cardId: 'pokemon:base1-10',
        externalCardId: 'base1-10',
        name: 'Mewtwo',
        type: 'Pokémon · Basic',
        imageUrl: 'https://images.pokemontcg.io/base1/10_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/10_hires.png',
        stats: { hp: 60, types: 'Psychic', stage: 'Basic', attack: 'Psychic (10+)', weakness: 'Psychic ×2' },
        effect: 'Psychic (10+): Does 10 damage plus 10 more for each Energy attached to the Defending Pokémon. Barrier.',
        accentColor: '#A855F7',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-58',
        externalCardId: 'base1-58',
        name: 'Pikachu',
        type: 'Pokémon · Basic',
        imageUrl: 'https://images.pokemontcg.io/base1/58_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/58_hires.png',
        stats: { hp: 40, types: 'Lightning', stage: 'Basic', attack: 'Thunder Jolt (30)', weakness: 'Fighting ×2' },
        effect: 'Gnaw (10). Thunder Jolt (30): Flip a coin. If tails, Pikachu does 10 damage to itself.',
        accentColor: '#FACC15',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-88',
        externalCardId: 'base1-88',
        name: 'Professor Oak',
        type: 'Trainer',
        imageUrl: 'https://images.pokemontcg.io/base1/88_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/88_hires.png',
        stats: { hp: '-', types: 'Trainer', stage: 'Trainer', attack: '-' },
        effect: 'Discard your hand, then draw 7 cards.',
        accentColor: '#38BDF8',
        count: 1,
      },
      {
        cardId: 'pokemon:base1-91',
        externalCardId: 'base1-91',
        name: 'Bill',
        type: 'Trainer',
        imageUrl: 'https://images.pokemontcg.io/base1/91_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/91_hires.png',
        stats: { hp: '-', types: 'Trainer', stage: 'Trainer', attack: '-' },
        effect: 'Draw 2 cards.',
        accentColor: '#38BDF8',
        count: 2,
      },
      {
        cardId: 'pokemon:base1-102',
        externalCardId: 'base1-102',
        name: 'Water Energy',
        type: 'Basic Energy',
        imageUrl: 'https://images.pokemontcg.io/base1/102_hires.png',
        thumbUrl: 'https://images.pokemontcg.io/base1/102_hires.png',
        stats: { hp: '-', types: 'Water', stage: 'Basic Energy', attack: '-' },
        effect: 'Provides 1 Water Energy.',
        accentColor: '#38BDF8',
        count: 6,
      },
    ],
  },
  {
    id: 'precon-custom-homebrew',
    name: 'Homebrew Starter Deck',
    gameId: 'custom-template',
    description: '12-card template starter featuring Spark Cat, Cardboard Dragon & Mirror Ward.',
    createdAt: PRECON_TS,
    updatedAt: PRECON_TS,
    entries: [
      {
        cardId: 'custom-template:starter-spark-cat',
        externalCardId: 'starter-spark-cat',
        name: 'Spark Cat',
        type: 'Creature',
        stats: { power: 30, shield: 15, cost: 2 },
        effect: 'When played, flash cyan LEDs and deal 10 bonus zap damage.',
        accentColor: '#06b6d4',
        count: 4,
      },
      {
        cardId: 'custom-template:starter-cardboard-dragon',
        externalCardId: 'starter-cardboard-dragon',
        name: 'Cardboard Dragon',
        type: 'Boss',
        stats: { power: 55, shield: 40, cost: 5 },
        effect: 'Breathes holographic fire across the glass toward your opponent.',
        accentColor: '#f97316',
        count: 4,
      },
      {
        cardId: 'custom-template:starter-reverse-uno',
        externalCardId: 'starter-reverse-uno',
        name: 'Mirror Ward',
        type: 'Counter',
        stats: { power: 0, shield: 35, cost: 1 },
        effect: 'Reflect the incoming attack VFX back to the attacker.',
        accentColor: '#a855f7',
        count: 4,
      },
    ],
  },
];

export function getStarterDecksForGame(gameId: string): VirtualDeck[] {
  return STARTER_PRECON_DECKS.filter((d) => d.gameId === gameId);
}

export function getStarterDeckById(id: string): VirtualDeck | null {
  return STARTER_PRECON_DECKS.find((d) => d.id === id) ?? null;
}

export interface DeckValidationResult {
  status: 'ready' | 'build' | 'warn';
  label: string;
  detail: string;
  overLimitCards: string[];
}

/**
 * Advisory format & copy-limit checker for virtual decks.
 */
export function validateVirtualDeck(deck: VirtualDeck): DeckValidationResult {
  const total = deck.entries.reduce((s, e) => s + Math.max(0, e.count), 0);
  if (total === 0) {
    return {
      status: 'build',
      label: 'EMPTY DECK',
      detail: 'Add cards from All Cards (Catalog) or paste a decklist to play.',
      overLimitCards: [],
    };
  }

  const maxCopies = deck.gameId === 'yugioh' ? 3 : deck.gameId === 'playing-cards' ? 1 : 4;
  const overLimitCards = deck.entries
    .filter((e) => {
      const isBasic = Boolean(e.type && /basic\s+(land|energy)/i.test(e.type));
      return !isBasic && e.count > maxCopies;
    })
    .map((e) => `${e.name} (×${e.count})`);

  if (overLimitCards.length > 0) {
    return {
      status: 'warn',
      label: `COPY LIMIT >${maxCopies}`,
      detail: `Over standard ${maxCopies}-copy limit: ${overLimitCards.join(', ')}`,
      overLimitCards,
    };
  }

  if (deck.gameId === 'yugioh') {
    if (total >= 20 && total <= 30) {
      return {
        status: 'ready',
        label: `SPEED DUEL READY (${total})`,
        detail: 'Valid 20–30 card Speed Duel deck size (max 3 copies each).',
        overLimitCards: [],
      };
    }
    if (total >= 40 && total <= 60) {
      return {
        status: 'ready',
        label: `MASTER DUEL READY (${total})`,
        detail: 'Valid 40–60 card Yu-Gi-Oh! Main Deck size (max 3 copies each).',
        overLimitCards: [],
      };
    }
    return {
      status: total > 60 ? 'warn' : 'build',
      label: total > 60 ? `OVER 60 (${total})` : `${total}/20 SPEED · ${total}/40 MAIN`,
      detail: 'Yu-Gi-Oh! decks use 20–30 cards (Speed Duel) or 40–60 cards (Master Rule).',
      overLimitCards: [],
    };
  }

  if (deck.gameId === 'mtg') {
    if (total === 20) {
      return {
        status: 'ready',
        label: 'JUMPSTART READY (20)',
        detail: 'Ready for quick 20-card Jumpstart / tabletop play.',
        overLimitCards: [],
      };
    }
    if (total === 40 || total === 60 || total === 100) {
      const fmt = total === 40 ? 'LIMITED' : total === 60 ? 'STANDARD' : 'COMMANDER';
      return {
        status: 'ready',
        label: `${fmt} READY (${total})`,
        detail: `Matches ${total}-card Magic: The Gathering deck size.`,
        overLimitCards: [],
      };
    }
    return {
      status: 'build',
      label: `${total}/20 QUICK · ${total}/60 STD`,
      detail: 'MTG decks typically use 20 (Jumpstart), 40 (Limited), 60 (Standard), or 100 (Commander).',
      overLimitCards: [],
    };
  }

  if (deck.gameId === 'pokemon') {
    if (total === 20 || total === 40 || total === 60) {
      const fmt = total === 20 ? 'QUICK 20' : total === 40 ? 'PRERELEASE' : 'STANDARD';
      return {
        status: 'ready',
        label: `${fmt} READY (${total})`,
        detail: `Matches ${total}-card Pokémon TCG deck size.`,
        overLimitCards: [],
      };
    }
    return {
      status: total > 60 ? 'warn' : 'build',
      label: total > 60 ? `OVER 60 (${total})` : `${total}/20 QUICK · ${total}/60 STD`,
      detail: 'Pokémon TCG decks use 20 (quick), 40 (prerelease), or 60 cards (Standard).',
      overLimitCards: [],
    };
  }

  return {
    status: 'ready',
    label: `READY (${total})`,
    detail: 'Ready for virtual play in the Arena.',
    overLimitCards: [],
  };
}
