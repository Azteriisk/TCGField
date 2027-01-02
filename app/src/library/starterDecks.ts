import type { VirtualDeck } from '../types';

const PRECON_TS = 1798000000000;

/**
 * 16 curated Starter Pre-Con Decks across Magic: The Gathering (3x 100-card
 * Singleton Commander + 3x 60-card Constructed), Yu-Gi-Oh! (3x 40-card Master
 * Duel + 1x 20-card Speed Duel), Pokémon (3x 60-card Standard + 1x 20-card
 * Retro Base Set), and Homebrew (2x 20-card decks) — ready to shuffle and play
 * immediately with verified artwork, stats, and oracle/effect text.
 */
export const STARTER_PRECON_DECKS: VirtualDeck[] = [
  {
    "id": "precon-ygo-yugi",
    "name": "[40] Dark Magician — Spellcaster Control",
    "gameId": "yugioh",
    "description": "40-card Master Duel control deck built around Dark Magician, Eternal Soul, Dark Magical Circle & hand traps.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "yugioh:46986415",
        "externalCardId": "46986415",
        "name": "Dark Magician",
        "type": "Normal Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/46986415.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/46986415.jpg",
        "stats": {
          "atk": 2500,
          "def": 2100,
          "level": 7,
          "attribute": "DARK"
        },
        "effect": "''The ultimate wizard in terms of attack and defense.''",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "yugioh:38033125",
        "externalCardId": "38033125",
        "name": "Dark Magician Girl",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/38033125.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/38033125.jpg",
        "stats": {
          "atk": 2000,
          "def": 1700,
          "level": 6,
          "attribute": "DARK"
        },
        "effect": "Gains 300 ATK for every \"Dark Magician\" or \"Magician of Black Chaos\" in the GY.",
        "accentColor": "#EC4899",
        "count": 2
      },
      {
        "cardId": "yugioh:7084129",
        "externalCardId": "7084129",
        "name": "Magician's Rod",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/7084129.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/7084129.jpg",
        "stats": {
          "atk": 1600,
          "def": 100,
          "level": 3,
          "attribute": "DARK"
        },
        "effect": "When this card is Normal Summoned: You can add 1 Spell/Trap from your Deck to your hand, that specifically lists the card \"Dark Magician\" in its text. During your opponent's turn, if you activate a Spell/Trap Card or effect while this card is in your GY (except during the Damage Step): You can Tribute 1 Spellcaster monster; add this card to your hand. You can only use each effect of \"Magician's Rod\" once per turn.",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "yugioh:97631303",
        "externalCardId": "97631303",
        "name": "Magicians' Souls",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/97631303.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/97631303.jpg",
        "stats": {
          "atk": 0,
          "def": 0,
          "level": 1,
          "attribute": "DARK"
        },
        "effect": "You can send up to 2 Spells/Traps from your hand and/or field to the GY; draw that many cards. If this card is in your hand: You can send 1 Level 6 or higher Spellcaster monster from your Deck to the GY, then activate 1 of these effects;\r\n● Special Summon this card.\r\n● Send this card to the GY, then, you can Special Summon 1 \"Dark Magician\" or 1 \"Dark Magician Girl\" from your GY.\r\nYou can only use each effect of \"Magicians' Souls\" once per turn.",
        "accentColor": "#8B5CF6",
        "count": 3
      },
      {
        "cardId": "yugioh:12266229",
        "externalCardId": "12266229",
        "name": "Illusion of Chaos",
        "type": "Ritual Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/12266229.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/12266229.jpg",
        "stats": {
          "atk": 2100,
          "def": 2500,
          "level": 7,
          "attribute": "DARK"
        },
        "effect": "You can Ritual Summon this card with \"Chaos Form\". You can reveal this card in your hand; add 1 \"Dark Magician\", or 1 non-Ritual Monster that mentions it, from your Deck to your hand, then place 1 card from your hand on top of the Deck. When your opponent activates a monster effect (Quick Effect): You can return this card to the hand, and if you do, Special Summon 1 \"Dark Magician\" from your GY, and if you do that, negate that activated effect. You can only use each effect of \"Illusion of Chaos\" once per turn.",
        "accentColor": "#6366F1",
        "count": 3
      },
      {
        "cardId": "yugioh:30603688",
        "externalCardId": "30603688",
        "name": "Apprentice Illusion Magician",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/30603688.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/30603688.jpg",
        "stats": {
          "atk": 2000,
          "def": 1700,
          "level": 6,
          "attribute": "DARK"
        },
        "effect": "You can Special Summon this card (from your hand) by discarding 1 card. If this card is Normal or Special Summoned: You can add 1 \"Dark Magician\" from your Deck to your hand. During damage calculation, if your other DARK Spellcaster monster battles an opponent's monster (Quick Effect): You can send this card from your hand or face-up field to the GY; that monster you control gains 2000 ATK/DEF during that damage calculation only.",
        "accentColor": "#A855F7",
        "count": 2
      },
      {
        "cardId": "yugioh:14558127",
        "externalCardId": "14558127",
        "name": "Ash Blossom & Joyous Spring",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/14558127.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/14558127.jpg",
        "stats": {
          "atk": 0,
          "def": 1800,
          "level": 3,
          "attribute": "FIRE"
        },
        "effect": "When a card or effect is activated that includes any of these effects (Quick Effect): You can discard this card; negate that effect.\r\n● Add a card from the Deck to the hand.\r\n● Special Summon from the Deck.\r\n● Send a card from the Deck to the GY.\r\nYou can only use this effect of \"Ash Blossom & Joyous Spring\" once per turn.",
        "accentColor": "#F43F5E",
        "count": 2
      },
      {
        "cardId": "yugioh:97268402",
        "externalCardId": "97268402",
        "name": "Effect Veiler",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/97268402.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/97268402.jpg",
        "stats": {
          "atk": 0,
          "def": 0,
          "level": 1,
          "attribute": "LIGHT"
        },
        "effect": "During your opponent's Main Phase (Quick Effect): You can send this card from your hand to the GY, then target 1 Effect Monster your opponent controls; negate the effects of that face-up monster your opponent controls, until the end of this turn.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:47222536",
        "externalCardId": "47222536",
        "name": "Dark Magical Circle",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/47222536.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/47222536.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "When this card is activated: Look at the top 3 cards of your Deck, then you can reveal 1 of them that is \"Dark Magician\" or a Spell/Trap that mentions \"Dark Magician\", and add it to your hand, also place the remaining cards on top of your Deck in any order. If \"Dark Magician\" is Normal or Special Summoned to your field (except during the Damage Step): You can target 1 card your opponent controls; banish it. You can only use each effect of \"Dark Magical Circle\" once per turn.",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "yugioh:23020408",
        "externalCardId": "23020408",
        "name": "Soul Servant",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/23020408.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/23020408.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Place 1 card on top of the Deck from your hand, Deck, or GY, that is \"Dark Magician\" or specifically lists \"Dark Magician\" or \"Dark Magician Girl\" in its text, except \"Soul Servant\". During your Main Phase: You can banish this card from your GY; draw cards equal to the number of \"Palladium\" monsters, \"Dark Magician\", and/or \"Dark Magician Girl\", with different names, on the field and in the GYs. You can only use this effect of \"Soul Servant\" once per turn.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "yugioh:59514116",
        "externalCardId": "59514116",
        "name": "Secrets of Dark Magic",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/59514116.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/59514116.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Activate 1 of the following effects;\r\n● Fusion Summon 1 Fusion Monster from your Extra Deck, using monsters from your hand or field, including \"Dark Magician\" or \"Dark Magician Girl\".\r\n● Ritual Summon 1 Ritual Monster from your hand, by Tributing monsters from your hand or field, including \"Dark Magician\" or \"Dark Magician Girl\", whose total Levels equal or exceed the Level of the Ritual Monster.",
        "accentColor": "#EC4899",
        "count": 2
      },
      {
        "cardId": "yugioh:21862633",
        "externalCardId": "21862633",
        "name": "Piercing the Darkness",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/21862633.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/21862633.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "If you Normal or Special Summon a non-Token Normal Monster(s) (except during the Damage Step): You can draw 1 card. When an attack is declared involving an opponent's monster and a monster you control that is a Level 5 or higher Normal Monster, or was Ritual Summoned using a Normal Monster, or was Fusion, Synchro, or Xyz Summoned using a Normal Monster as material: You can make that monster you control gain ATK equal to that opponent's monster's ATK, until the end of this turn. You can only use each effect of \"Piercing the Darkness\" once per turn.",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "yugioh:83764719",
        "externalCardId": "83764719",
        "name": "Monster Reborn",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/83764719.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/83764719.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Target 1 monster in either GY; Special Summon it.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "yugioh:18144506",
        "externalCardId": "18144506",
        "name": "Harpie's Feather Duster",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/18144506.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/18144506.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Destroy all Spell and Trap Cards your opponent controls.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "yugioh:48680970",
        "externalCardId": "48680970",
        "name": "Eternal Soul",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/48680970.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/48680970.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Every \"Dark Magician\" in your Monster Zone is unaffected by your opponent's card effects. If this face-up card leaves the field: Destroy all monsters you control. You can only use the following effect of \"Eternal Soul\" once per turn. You can activate 1 of these effects;\r\n● Special Summon 1 \"Dark Magician\" from your hand or GY.\r\n● Add 1 \"Dark Magic Attack\" or \"Thousand Knives\" from your Deck to your hand.",
        "accentColor": "#8B5CF6",
        "count": 3
      },
      {
        "cardId": "yugioh:10045474",
        "externalCardId": "10045474",
        "name": "Infinite Impermanence",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/10045474.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/10045474.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Target 1 face-up monster your opponent controls; negate its effects (until the end of this turn), then, if this card was Set before activation and is on the field at resolution, for the rest of this turn all other Spell/Trap effects in this column are negated. If you control no cards, you can activate this card from your hand.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:41420027",
        "externalCardId": "41420027",
        "name": "Solemn Judgment",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/41420027.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/41420027.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "When a monster(s) would be Summoned, OR a Spell/Trap Card is activated: Pay half your LP; negate the Summon or activation, and if you do, destroy that card.",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "yugioh:44095762",
        "externalCardId": "44095762",
        "name": "Mirror Force",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/44095762.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/44095762.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "When an opponent's monster declares an attack: Destroy all your opponent's Attack Position monsters.",
        "accentColor": "#EC4899",
        "count": 1
      },
      {
        "cardId": "yugioh:50237654",
        "externalCardId": "50237654",
        "name": "The Dark Magicians",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/50237654.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/50237654.jpg",
        "stats": { "atk": 2800, "def": 2300, "level": 8, "attribute": "DARK", "race": "Spellcaster" },
        "effect": "\"Dark Magician\" or \"Dark Magician Girl\" + 1 Spellcaster monster\nOnce per turn, if a Spell/Trap Card or effect is activated: You can draw 1 card. If this card is destroyed: You can Special Summon both 1 \"Dark Magician\" and 1 \"Dark Magician Girl\" from your hand, Deck, and/or GY.",
        "accentColor": "#A855F7",
        "count": 2,
        "section": "extra"
      },
      {
        "cardId": "yugioh:37818794",
        "externalCardId": "37818794",
        "name": "Red-Eyes Dark Dragoon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/37818794.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/37818794.jpg",
        "stats": { "atk": 3000, "def": 2500, "level": 8, "attribute": "DARK", "race": "Spellcaster" },
        "effect": "\"Dark Magician\" + \"Red-Eyes Black Dragon\" or 1 Dragon Effect Monster\nCannot be destroyed by card effects. Neither player can target this card with card effects. During your Main Phase: You can destroy 1 monster your opponent controls, and if you do, inflict damage to your opponent equal to that monster's original ATK.",
        "accentColor": "#A855F7",
        "count": 1,
        "section": "extra"
      },
      {
        "cardId": "yugioh:75380687",
        "externalCardId": "75380687",
        "name": "Amulet Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/75380687.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/75380687.jpg",
        "stats": { "atk": 2900, "def": 2500, "level": 8, "attribute": "DARK", "race": "Dragon" },
        "effect": "\"Dark Magician\" + 1 Dragon monster\nIf this card is Special Summoned: Banish Spells in any GY(s), and this card gains 100 ATK for each card banished.",
        "accentColor": "#A855F7",
        "count": 1,
        "section": "extra"
      },
      {
        "cardId": "yugioh:85059922",
        "externalCardId": "85059922",
        "name": "Master of Chaos",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/85059922.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/85059922.jpg",
        "stats": { "atk": 3000, "def": 2500, "level": 8, "attribute": "DARK", "race": "Spellcaster" },
        "effect": "\"Dark Magician\" + 1 \"Chaos\" or \"Black Luster Soldier\" Ritual Monster\nIf this card is Fusion Summoned: You can target 1 LIGHT or DARK monster in your GY; Special Summon it. You can Tribute 1 LIGHT and 1 DARK monster; banish all monsters your opponent controls.",
        "accentColor": "#A855F7",
        "count": 1,
        "section": "extra"
      }
    ]
  },
  {
    "id": "precon-ygo-kaiba",
    "name": "[40] Blue-Eyes — Dragon Assault",
    "gameId": "yugioh",
    "description": "40-card Master Duel powerhouse pairing Blue-Eyes White Dragon, Alternative & Jet Dragon with Trade-In draw power.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "yugioh:89631142",
        "externalCardId": "89631142",
        "name": "Blue-Eyes White Dragon",
        "type": "Normal Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/89631142.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/89631142.jpg",
        "stats": {
          "atk": 3000,
          "def": 2500,
          "level": 8,
          "attribute": "LIGHT"
        },
        "effect": "This legendary dragon is a powerful engine of destruction. Virtually invincible, very few have faced this awesome creature and lived to tell the tale.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "yugioh:38517737",
        "externalCardId": "38517737",
        "name": "Blue-Eyes Alternative White Dragon",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/38517737.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/38517737.jpg",
        "stats": {
          "atk": 3000,
          "def": 2500,
          "level": 8,
          "attribute": "LIGHT"
        },
        "effect": "Cannot be Normal Summoned/Set. Must first be Special Summoned (from your hand) by revealing \"Blue-Eyes White Dragon\" in your hand. You can only Special Summon \"Blue-Eyes Alternative White Dragon\" once per turn this way. This card's name becomes \"Blue-Eyes White Dragon\" while it is on the field or in the Graveyard. Once per turn: You can target 1 monster your opponent controls; destroy it. This card cannot attack the turn this effect is activated.",
        "accentColor": "#60A5FA",
        "count": 3
      },
      {
        "cardId": "yugioh:30576089",
        "externalCardId": "30576089",
        "name": "Blue-Eyes Jet Dragon",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/30576089.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/30576089.jpg",
        "stats": {
          "atk": 3000,
          "def": 0,
          "level": 8,
          "attribute": "LIGHT"
        },
        "effect": "Other cards you control cannot be destroyed by your opponent's card effects. You can only use each of the following effects of \"Blue-Eyes Jet Dragon\" once per turn, and can only activate them while \"Blue-Eyes White Dragon\" is on your field or in your GY. If a card(s) on the field is destroyed by battle or card effect: You can Special Summon this card from the GY (if it was there when the card was destroyed) or hand (even if not). At the start of the Damage Step, if this card battles: You can target 1 card your opponent controls; return it to the hand.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:45467446",
        "externalCardId": "45467446",
        "name": "Dragon Spirit of White",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/45467446.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/45467446.jpg",
        "stats": {
          "atk": 2500,
          "def": 2000,
          "level": 8,
          "attribute": "LIGHT"
        },
        "effect": "(This card is always treated as a \"Blue-Eyes\" card.)\r\nThis card is treated as a Normal Monster while in the hand or GY. When this card is Normal or Special Summoned: You can target 1 Spell/Trap your opponent controls; banish it. If your opponent controls a monster (Quick Effect): You can Tribute this card; Special Summon 1 \"Blue-Eyes White Dragon\" from your hand.",
        "accentColor": "#93C5FD",
        "count": 2
      },
      {
        "cardId": "yugioh:8240199",
        "externalCardId": "8240199",
        "name": "Sage with Eyes of Blue",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/8240199.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/8240199.jpg",
        "stats": {
          "atk": 0,
          "def": 1500,
          "level": 1,
          "attribute": "LIGHT"
        },
        "effect": "When this card is Normal Summoned: You can add 1 Level 1 LIGHT Tuner from your Deck to your hand, except \"Sage with Eyes of Blue\". You can discard this card, then target 1 Effect Monster you control; send it to the GY, and if you do, Special Summon 1 \"Blue-Eyes\" monster from your Deck. You can only use this effect of \"Sage with Eyes of Blue\" once per turn.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "yugioh:71039903",
        "externalCardId": "71039903",
        "name": "The White Stone of Ancients",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/71039903.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/71039903.jpg",
        "stats": {
          "atk": 600,
          "def": 500,
          "level": 1,
          "attribute": "LIGHT"
        },
        "effect": "Once per turn, during the End Phase, if this card is in the GY because it was sent there this turn: You can Special Summon 1 \"Blue-Eyes\" monster from your Deck. You can banish this card from your GY, then target 1 \"Blue-Eyes\" monster in your GY; add it to your hand. You can only use this effect of \"The White Stone of Ancients\" once per turn.",
        "accentColor": "#E5A93B",
        "count": 3
      },
      {
        "cardId": "yugioh:66961194",
        "externalCardId": "66961194",
        "name": "Dictator of D.",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/66961194.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/66961194.jpg",
        "stats": {
          "atk": 1200,
          "def": 1100,
          "level": 4,
          "attribute": "DARK"
        },
        "effect": "While you control a \"Blue-Eyes\" monster, you choose the attack targets for your opponent's attacks. You can only use each of the following effects of \"Dictator of D.\" once per turn. You can send 1 \"Blue-Eyes White Dragon\" from your hand or Deck to the GY; Special Summon this card from your hand. You can discard 1 \"Blue-Eyes White Dragon\", or 1 card that mentions it, then target 1 \"Blue-Eyes\" monster in your GY; Special Summon it.",
        "accentColor": "#6366F1",
        "count": 3
      },
      {
        "cardId": "yugioh:14558127",
        "externalCardId": "14558127",
        "name": "Ash Blossom & Joyous Spring",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/14558127.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/14558127.jpg",
        "stats": {
          "atk": 0,
          "def": 1800,
          "level": 3,
          "attribute": "FIRE"
        },
        "effect": "When a card or effect is activated that includes any of these effects (Quick Effect): You can discard this card; negate that effect.\r\n● Add a card from the Deck to the hand.\r\n● Special Summon from the Deck.\r\n● Send a card from the Deck to the GY.\r\nYou can only use this effect of \"Ash Blossom & Joyous Spring\" once per turn.",
        "accentColor": "#F43F5E",
        "count": 2
      },
      {
        "cardId": "yugioh:48800175",
        "externalCardId": "48800175",
        "name": "The Melody of Awakening Dragon",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/48800175.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/48800175.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Discard 1 card; add up to 2 Dragon monsters with 3000 or more ATK and 2500 or less DEF from your Deck to your hand.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "yugioh:6853254",
        "externalCardId": "6853254",
        "name": "Return of the Dragon Lords",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/6853254.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/6853254.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Target 1 Level 7 or 8 Dragon monster in your GY; Special Summon it. If a Dragon monster(s) you control would be destroyed by battle or card effect, you can banish this card from your GY instead.",
        "accentColor": "#2FC27B",
        "count": 3
      },
      {
        "cardId": "yugioh:38120068",
        "externalCardId": "38120068",
        "name": "Trade-In",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/38120068.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/38120068.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Discard 1 Level 8 monster; draw 2 cards.",
        "accentColor": "#E5A93B",
        "count": 3
      },
      {
        "cardId": "yugioh:93437091",
        "externalCardId": "93437091",
        "name": "Bingo Machine, Go!!!",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/93437091.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/93437091.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Reveal 3 cards from your Deck that each meets at least 1 of the criteria listed below, your opponent randomly picks 1 for you to add to your hand, and you shuffle the rest into your Deck. You can only activate 1 \"Bingo Machine, Go!!!\" per turn.\r\n● \"Blue-Eyes\" monster\r\n● Spell/Trap that specifically lists the card \"Blue-Eyes White Dragon\" or \"Blue-Eyes Ultimate Dragon\", except \"Bingo Machine, Go!!!\"",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:12580477",
        "externalCardId": "12580477",
        "name": "Raigeki",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/12580477.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/12580477.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Destroy all monsters your opponent controls.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "yugioh:83764719",
        "externalCardId": "83764719",
        "name": "Monster Reborn",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/83764719.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/83764719.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Target 1 monster in either GY; Special Summon it.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "yugioh:62089826",
        "externalCardId": "62089826",
        "name": "True Light",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/62089826.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/62089826.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Your opponent cannot target \"Blue-Eyes White Dragon\" in your Monster Zone with card effects. If this face-up card is sent from the Spell & Trap Zone to the GY: Destroy all monsters you control. You can only use the following effect of \"True Light\" once per turn. You can activate 1 of these effects;\r\n● Special Summon 1 \"Blue-Eyes White Dragon\" from your hand or GY.\r\n● Set 1 Spell/Trap directly from your Deck, that specifically lists \"Blue-Eyes White Dragon\" in its text, with a different name from the cards you control and in your GY.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:10045474",
        "externalCardId": "10045474",
        "name": "Infinite Impermanence",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/10045474.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/10045474.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Target 1 face-up monster your opponent controls; negate its effects (until the end of this turn), then, if this card was Set before activation and is on the field at resolution, for the rest of this turn all other Spell/Trap effects in this column are negated. If you control no cards, you can activate this card from your hand.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:82732705",
        "externalCardId": "82732705",
        "name": "Skill Drain",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/82732705.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/82732705.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Activate by paying 1000 LP. Negate the effects of all face-up monsters while they are face-up on the field (but their effects can still be activated).",
        "accentColor": "#EF4444",
        "count": 2
      },
      {
        "cardId": "yugioh:2129638",
        "externalCardId": "2129638",
        "name": "Blue-Eyes Twin Burst Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/2129638.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/2129638.jpg",
        "stats": { "atk": 3000, "def": 2500, "level": 10, "attribute": "LIGHT", "race": "Dragon" },
        "effect": "\"Blue-Eyes White Dragon\" + \"Blue-Eyes White Dragon\"\nMust be either Fusion Summoned, or Special Summoned by sending 2 \"Blue-Eyes White Dragon\" you control to the GY. Cannot be destroyed by battle. Can make up to 2 attacks on monsters during each Battle Phase.",
        "accentColor": "#38BDF8",
        "count": 2,
        "section": "extra"
      },
      {
        "cardId": "yugioh:23995346",
        "externalCardId": "23995346",
        "name": "Blue-Eyes Ultimate Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/23995346.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/23995346.jpg",
        "stats": { "atk": 4500, "def": 3800, "level": 12, "attribute": "LIGHT", "race": "Dragon" },
        "effect": "\"Blue-Eyes White Dragon\" + \"Blue-Eyes White Dragon\" + \"Blue-Eyes White Dragon\"",
        "accentColor": "#38BDF8",
        "count": 1,
        "section": "extra"
      },
      {
        "cardId": "yugioh:56532353",
        "externalCardId": "56532353",
        "name": "Neo Blue-Eyes Ultimate Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/56532353.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/56532353.jpg",
        "stats": { "atk": 4500, "def": 3800, "level": 12, "attribute": "LIGHT", "race": "Dragon" },
        "effect": "\"Blue-Eyes White Dragon\" + \"Blue-Eyes White Dragon\" + \"Blue-Eyes White Dragon\"\nAt the end of the Damage Step, if this is the only face-up card you control and it attacked: Send 1 \"Blue-Eyes\" Fusion Monster from your Extra Deck to the GY; this card can attack again.",
        "accentColor": "#38BDF8",
        "count": 1,
        "section": "extra"
      }
    ]
  },
  {
    "id": "precon-ygo-branded",
    "name": "[40] Branded Albaz — Fusion Tempo",
    "gameId": "yugioh",
    "description": "40-card modern Fusion strategy featuring Fallen of Albaz, Aluber, Bystials & Branded Fusion.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "yugioh:68468459",
        "externalCardId": "68468459",
        "name": "Fallen of Albaz",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/68468459.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/68468459.jpg",
        "stats": {
          "atk": 1800,
          "def": 0,
          "level": 4,
          "attribute": "DARK"
        },
        "effect": "If this card is Normal or Special Summoned (except during the Damage Step): You can discard 1 card; Fusion Summon 1 Fusion Monster from your Extra Deck, using monsters on either field as Fusion Material, including this card, but you cannot use other monsters you control as Fusion Material. You can only use this effect of \"Fallen of Albaz\" once per turn.",
        "accentColor": "#FF5422",
        "count": 3
      },
      {
        "cardId": "yugioh:62962630",
        "externalCardId": "62962630",
        "name": "Aluber the Jester of Despia",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/62962630.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/62962630.jpg",
        "stats": {
          "atk": 1800,
          "def": 0,
          "level": 4,
          "attribute": "DARK"
        },
        "effect": "If this card is Normal or Special Summoned: You can add 1 \"Branded\" Spell/Trap from your Deck to your hand. If a face-up Fusion Monster you control is destroyed by battle, or leaves the field because of an opponent's card effect, while this card is in your GY: You can target 1 Effect Monster your opponent controls; Special Summon this card, and if you do, negate the targeted monster's effects until the end of this turn. You can only use 1 \"Aluber the Jester of Despia\" effect per turn, and only once that turn.",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "yugioh:55273560",
        "externalCardId": "55273560",
        "name": "Incredible Ecclesia, the Virtuous",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/55273560.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/55273560.jpg",
        "stats": {
          "atk": 1500,
          "def": 1500,
          "level": 4,
          "attribute": "LIGHT"
        },
        "effect": "If your opponent controls more monsters than you do, you can Special Summon this card (from your hand). You can only Special Summon \"Incredible Ecclesia, the Virtuous\" once per turn this way. You can only use each of the following effects of \"Incredible Ecclesia, the Virtuous\" once per turn. During the Main Phase (Quick Effect): You can Tribute this card; Special Summon 1 \"Swordsoul\" monster or 1 \"Fallen of Albaz\" from your hand or Deck. During the End Phase, if a Fusion Monster(s) was sent to your GY this turn: Add this card from the GY to your hand.",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "yugioh:95515789",
        "externalCardId": "95515789",
        "name": "Blazing Cartesia, the Virtuous",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/95515789.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/95515789.jpg",
        "stats": {
          "atk": 1500,
          "def": 1500,
          "level": 4,
          "attribute": "LIGHT"
        },
        "effect": "If you control \"Fallen of Albaz\" or it is in your GY: You can Special Summon this card from your hand. During the Main Phase (Quick Effect): You can Fusion Summon 1 Level 8 or higher Fusion Monster from your Extra Deck, using monsters from your hand or field as material. During the End Phase, if a Fusion Monster(s) was sent to your GY this turn: You can add this card from the GY to your hand. You can only use each effect of \"Blazing Cartesia, the Virtuous\" once per turn.",
        "accentColor": "#F43F5E",
        "count": 2
      },
      {
        "cardId": "yugioh:45883110",
        "externalCardId": "45883110",
        "name": "Guiding Quem, the Virtuous",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/45883110.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/45883110.jpg",
        "stats": {
          "atk": 1500,
          "def": 1500,
          "level": 4,
          "attribute": "LIGHT"
        },
        "effect": "(This card is always treated as a \"Dogmatika\" and \"Despia\" card.)\r\nIf this card is Normal or Special Summoned: You can send 1 \"Fallen of Albaz\" or 1 card that mentions it from your Deck to the GY. If a card(s) leaves the Extra Deck (except during the Damage Step): You can target 1 \"Fallen of Albaz\", or 1 monster that mentions it, in your GY, except \"Guiding Quem, the Virtuous\"; Special Summon it. You can only use each effect of \"Guiding Quem, the Virtuous\" once per turn.",
        "accentColor": "#EC4899",
        "count": 2
      },
      {
        "cardId": "yugioh:36577931",
        "externalCardId": "36577931",
        "name": "Despian Tragedy",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/36577931.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/36577931.jpg",
        "stats": {
          "atk": 400,
          "def": 400,
          "level": 1,
          "attribute": "DARK"
        },
        "effect": "If this card is sent to the GY, or banished, by a card effect: You can add 1 \"Despia\" monster from your Deck to your hand, except \"Despian Tragedy\". You can banish this card from your GY, then target 1 \"Branded\" Spell/Trap in your GY; Set it to your field. You can only use 1 \"Despian Tragedy\" effect per turn, and only once that turn.",
        "accentColor": "#8B5CF6",
        "count": 2
      },
      {
        "cardId": "yugioh:32731036",
        "externalCardId": "32731036",
        "name": "The Bystial Lubellion",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/32731036.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/32731036.jpg",
        "stats": {
          "atk": 2500,
          "def": 3000,
          "level": 8,
          "attribute": "LIGHT"
        },
        "effect": "Cannot be Normal Summoned/Set. Must be Special Summoned (from your hand or GY) by Tributing 1 Level 6 or higher DARK Dragon monster. You can only Special Summon \"The Bystial Lubellion\" once per turn this way. You can send this card from your hand to the GY; add 1 \"Bystial\" monster from your Deck to your hand, except \"The Bystial Lubellion\". During your Main Phase: You can place 1 \"Branded\" Continuous Spell/Trap from your Deck face-up on your field. You can only use each effect of \"The Bystial Lubellion\" once per turn.",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "yugioh:33854624",
        "externalCardId": "33854624",
        "name": "Bystial Magnamhut",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/33854624.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/33854624.jpg",
        "stats": {
          "atk": 2500,
          "def": 2000,
          "level": 6,
          "attribute": "DARK"
        },
        "effect": "You can target 1 LIGHT or DARK monster in either GY; banish it, and if you do, Special Summon this card from your hand. This is a Quick Effect if your opponent controls a monster. If this card is Special Summoned: You can activate this effect; during the End Phase of this turn, add 1 Dragon monster from your Deck or GY to your hand, except \"Bystial Magnamhut\". You can only use each effect of \"Bystial Magnamhut\" once per turn.",
        "accentColor": "#FF5422",
        "count": 2
      },
      {
        "cardId": "yugioh:14558127",
        "externalCardId": "14558127",
        "name": "Ash Blossom & Joyous Spring",
        "type": "Tuner Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/14558127.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/14558127.jpg",
        "stats": {
          "atk": 0,
          "def": 1800,
          "level": 3,
          "attribute": "FIRE"
        },
        "effect": "When a card or effect is activated that includes any of these effects (Quick Effect): You can discard this card; negate that effect.\r\n● Add a card from the Deck to the hand.\r\n● Special Summon from the Deck.\r\n● Send a card from the Deck to the GY.\r\nYou can only use this effect of \"Ash Blossom & Joyous Spring\" once per turn.",
        "accentColor": "#F43F5E",
        "count": 3
      },
      {
        "cardId": "yugioh:44362883",
        "externalCardId": "44362883",
        "name": "Branded Fusion",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/44362883.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/44362883.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Fusion Summon 1 Fusion Monster that mentions \"Fallen of Albaz\" as material from your Extra Deck, using 2 monsters from your hand, Deck, or field as material. You cannot Special Summon from the Extra Deck, except Fusion Monsters, the turn you activate this card. You can only activate 1 \"Branded Fusion\" per turn.",
        "accentColor": "#FF5422",
        "count": 3
      },
      {
        "cardId": "yugioh:36637374",
        "externalCardId": "36637374",
        "name": "Branded Opening",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/36637374.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/36637374.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Discard 1 card, then take 1 \"Despia\" monster from your Deck, and either add it to your hand or Special Summon it in Defense Position, also for the rest of this turn after this card resolves, you cannot Special Summon monsters from the Extra Deck, except Fusion Monsters. If a Fusion Monster(s) you control would be destroyed by card effect, you can banish this card from your GY instead. You can only use each effect of \"Branded Opening\" once per turn.",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "yugioh:82738008",
        "externalCardId": "82738008",
        "name": "Branded in Red",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/82738008.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/82738008.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Target 1 \"Despia\" monster or \"Fallen of Albaz\" in your GY; add it to your hand, then you can apply the following effect.\r\n● Fusion Summon 1 Level 8 or higher Fusion Monster from your Extra Deck, by banishing Fusion Materials mentioned on it from your hand or field, but it cannot attack directly this turn.\r\nYou can only activate 1 \"Branded in Red\" per turn.",
        "accentColor": "#EF4444",
        "count": 2
      },
      {
        "cardId": "yugioh:18973184",
        "externalCardId": "18973184",
        "name": "Branded Lost",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/18973184.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/18973184.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "The activation of your cards and effects that include an effect that Fusion Summons a Fusion Monster cannot be negated, also your opponent cannot activate cards or effects when a monster is Fusion Summoned this way. If you Fusion Summon a Fusion Monster: You can add 1 \"Fallen of Albaz\", or 1 monster that mentions it, from your Deck to your hand. You can only use this effect of \"Branded Lost\" once per turn.",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "yugioh:48130397",
        "externalCardId": "48130397",
        "name": "Super Polymerization",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/48130397.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/48130397.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Discard 1 card; Fusion Summon 1 Fusion Monster from your Extra Deck, using monsters from either field as Fusion Material. Neither player can activate cards or effects in response to this card's activation.",
        "accentColor": "#2FC27B",
        "count": 2
      },
      {
        "cardId": "yugioh:81439174",
        "externalCardId": "81439174",
        "name": "Foolish Burial",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/81439174.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/81439174.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Send 1 monster from your Deck to the Graveyard.",
        "accentColor": "#8B5CF6",
        "count": 1
      },
      {
        "cardId": "yugioh:24224830",
        "externalCardId": "24224830",
        "name": "Called by the Grave",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/24224830.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/24224830.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Target 1 monster in your opponent's GY; banish it, and if you do, until the end of the next turn, its effects are negated, as well as the activated effects and effects on the field of monsters with the same original name.",
        "accentColor": "#2FC27B",
        "count": 2
      },
      {
        "cardId": "yugioh:10045474",
        "externalCardId": "10045474",
        "name": "Infinite Impermanence",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/10045474.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/10045474.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Target 1 face-up monster your opponent controls; negate its effects (until the end of this turn), then, if this card was Set before activation and is on the field at resolution, for the rest of this turn all other Spell/Trap effects in this column are negated. If you control no cards, you can activate this card from your hand.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:17751597",
        "externalCardId": "17751597",
        "name": "Branded Retribution",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/17751597.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/17751597.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "When a Spell/Trap Card, or monster effect, is activated that includes an effect that Special Summons a monster(s): Return to the Extra Deck, 1 face-up Fusion Monster you control, or 2 Fusion Monsters in your GY, that mention \"Fallen of Albaz\" as material, and if you do, negate the activation, and if you do that, destroy that card. You can banish this card from your GY, then target 1 \"Branded\" Spell/Trap in your GY, except \"Branded Retribution\"; add it to your hand. You can only use 1 \"Branded Retribution\" effect per turn, and only once that turn.",
        "accentColor": "#EC4899",
        "count": 2
      },
      {
        "cardId": "yugioh:44146295",
        "externalCardId": "44146295",
        "name": "Mirrorjade the Iceblade Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/44146295.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/44146295.jpg",
        "stats": { "atk": 3000, "def": 2500, "level": 8, "attribute": "DARK", "race": "Wyrm" },
        "effect": "\"Fallen of Albaz\" + 1 Fusion, Synchro, Xyz, or Link Monster\nOnce per turn (Quick Effect): Send 1 Fusion Monster from your Extra Deck to the GY that mentions \"Fallen of Albaz\"; banish 1 monster on the field. If this card leaves the field because of an opponent's card: Destroy all opponent's monsters during the End Phase.",
        "accentColor": "#38BDF8",
        "count": 2,
        "section": "extra"
      },
      {
        "cardId": "yugioh:70534340",
        "externalCardId": "70534340",
        "name": "Lubellion the Searing Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/70534340.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/70534340.jpg",
        "stats": { "atk": 2500, "def": 3000, "level": 8, "attribute": "LIGHT", "race": "Dragon" },
        "effect": "1 DARK monster + \"Fallen of Albaz\"\nIf this card is Fusion Summoned: You can discard 1 card; Fusion Summon 1 Level 8 or lower Fusion Monster from your Extra Deck (except \"Lubellion the Searing Dragon\") using field/GY materials. Cannot attack the turn this effect is used.",
        "accentColor": "#FF5422",
        "count": 2,
        "section": "extra"
      },
      {
        "cardId": "yugioh:87746184",
        "externalCardId": "87746184",
        "name": "Albion the Branded Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/87746184.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/87746184.jpg",
        "stats": { "atk": 2500, "def": 2000, "level": 8, "attribute": "DARK", "race": "Dragon" },
        "effect": "\"Fallen of Albaz\" + 1 LIGHT monster\nIf this card is Fusion Summoned: You can Fusion Summon 1 Level 8 or lower Fusion Monster from your Extra Deck by banishing materials from hand, field, or GY. During the End Phase if sent to GY this turn: Add 1 \"Branded\" Spell/Trap from your Deck.",
        "accentColor": "#A855F7",
        "count": 2,
        "section": "extra"
      },
      {
        "cardId": "yugioh:24915933",
        "externalCardId": "24915933",
        "name": "Granguignol the Dusk Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/24915933.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/24915933.jpg",
        "stats": { "atk": 2500, "def": 2500, "level": 8, "attribute": "LIGHT", "race": "Spellcaster" },
        "effect": "\"Blazing Cartesia, the Virtuous\" + 1 LIGHT or DARK monster\nIf this card is Fusion Summoned: Send 1 Level 6 or higher LIGHT or DARK monster from your Deck or Extra Deck to the GY.",
        "accentColor": "#E5A93B",
        "count": 1,
        "section": "extra"
      },
      {
        "cardId": "yugioh:11321089",
        "externalCardId": "11321089",
        "name": "Guardian Chimera",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/11321089.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/11321089.jpg",
        "stats": { "atk": 3300, "def": 3300, "level": 9, "attribute": "DARK", "race": "Beast" },
        "effect": "3 monsters with different names\nIf Fusion Summoned by a Spell: Draw cards equal to hand materials used and destroy opponent cards equal to field materials used.",
        "accentColor": "#FF5422",
        "count": 1,
        "section": "extra"
      },
      {
        "cardId": "yugioh:41209827",
        "externalCardId": "41209827",
        "name": "Starving Venom Fusion Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/41209827.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/41209827.jpg",
        "stats": { "atk": 2800, "def": 2000, "level": 8, "attribute": "DARK", "race": "Dragon" },
        "effect": "2 DARK monsters on the field\nIf Fusion Summoned: Gains ATK equal to 1 opponent's Special Summoned monster until end of turn. If destroyed: Destroy all opponent's Special Summoned monsters.",
        "accentColor": "#A855F7",
        "count": 1,
        "section": "extra"
      },
      {
        "cardId": "yugioh:54757758",
        "externalCardId": "54757758",
        "name": "Mudragon of the Swamp",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/54757758.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/54757758.jpg",
        "stats": { "atk": 1900, "def": 1600, "level": 4, "attribute": "WATER", "race": "Wyrm" },
        "effect": "2 monsters with the same Attribute\nYour opponent cannot target this card or monsters sharing its Attribute with card effects.",
        "accentColor": "#38BDF8",
        "count": 1,
        "section": "extra"
      }
    ]
  },
  {
    "id": "precon-ygo-speed-red-eyes",
    "name": "[20] Speed Duel — Red-Eyes & Fiends",
    "gameId": "yugioh",
    "description": "20-card fast Speed Duel deck built around Red-Eyes Black Dragon, Summoned Skull & Jinzo.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "yugioh:74677426",
        "externalCardId": "74677426",
        "name": "Red-Eyes Black Dragon",
        "type": "Normal Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/74677426.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/74677426.jpg",
        "stats": {
          "atk": 2400,
          "def": 2000,
          "level": 7,
          "attribute": "DARK"
        },
        "effect": "''A ferocious dragon with a deadly attack.''",
        "accentColor": "#EF4444",
        "count": 3
      },
      {
        "cardId": "yugioh:70781053",
        "externalCardId": "70781053",
        "name": "Summoned Skull",
        "type": "Normal Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/70781053.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/70781053.jpg",
        "stats": {
          "atk": 2500,
          "def": 1200,
          "level": 6,
          "attribute": "DARK"
        },
        "effect": "A fiend with dark powers for confusing the enemy. Among the Fiend-Type monsters, this monster boasts considerable force.\n\n(This card is always treated as an \"Archfiend\" card.)",
        "accentColor": "#8B5CF6",
        "count": 2
      },
      {
        "cardId": "yugioh:77585513",
        "externalCardId": "77585513",
        "name": "Jinzo",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/77585513.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/77585513.jpg",
        "stats": {
          "atk": 2400,
          "def": 1500,
          "level": 6,
          "attribute": "DARK"
        },
        "effect": "Trap Cards, and their effects on the field, cannot be activated. Negate all Trap effects on the field.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "yugioh:93969023",
        "externalCardId": "93969023",
        "name": "Black Metal Dragon",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/93969023.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/93969023.jpg",
        "stats": {
          "atk": 600,
          "def": 600,
          "level": 1,
          "attribute": "DARK"
        },
        "effect": "You can target 1 \"Red-Eyes\" monster you control; equip this monster from your hand or field to that target. It gains 600 ATK. If this card is sent from the field to the GY: You can add 1 \"Red-Eyes\" card from your Deck to your hand.",
        "accentColor": "#F97316",
        "count": 3
      },
      {
        "cardId": "yugioh:14898066",
        "externalCardId": "14898066",
        "name": "Vorse Raider",
        "type": "Normal Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/14898066.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/14898066.jpg",
        "stats": {
          "atk": 1900,
          "def": 1200,
          "level": 4,
          "attribute": "DARK"
        },
        "effect": "This wicked Beast-Warrior does every horrid thing imaginable, and loves it! His axe bears the marks of his countless victims.",
        "accentColor": "#FF5422",
        "count": 2
      },
      {
        "cardId": "yugioh:40640057",
        "externalCardId": "40640057",
        "name": "Kuriboh",
        "type": "Effect Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/40640057.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/40640057.jpg",
        "stats": {
          "atk": 300,
          "def": 200,
          "level": 1,
          "attribute": "DARK"
        },
        "effect": "During damage calculation, if your opponent's monster attacks (Quick Effect): You can discard this card; you take no battle damage from that battle.",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "yugioh:92353449",
        "externalCardId": "92353449",
        "name": "Red-Eyes Insight",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/92353449.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/92353449.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Send 1 \"Red-Eyes\" monster from your hand or Deck to the Graveyard; add 1 \"Red-Eyes\" Spell/Trap Card from your Deck to your hand, except \"Red-Eyes Insight\". You can only activate 1 \"Red-Eyes Insight\" per turn.",
        "accentColor": "#EF4444",
        "count": 2
      },
      {
        "cardId": "yugioh:83764719",
        "externalCardId": "83764719",
        "name": "Monster Reborn",
        "type": "Spell Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/83764719.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/83764719.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "SPELL"
        },
        "effect": "Target 1 monster in either GY; Special Summon it.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "yugioh:44095762",
        "externalCardId": "44095762",
        "name": "Mirror Force",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/44095762.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/44095762.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "When an opponent's monster declares an attack: Destroy all your opponent's Attack Position monsters.",
        "accentColor": "#EC4899",
        "count": 2
      },
      {
        "cardId": "yugioh:37390589",
        "externalCardId": "37390589",
        "name": "Kunai with Chain",
        "type": "Trap Card",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/37390589.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/37390589.jpg",
        "stats": {
          "atk": "-",
          "def": "-",
          "level": "-",
          "attribute": "TRAP"
        },
        "effect": "Activate 1 or both of these effects (simultaneously).\n● When an opponent's monster declares an attack: Target the attacking monster; change that target to Defense Position.\n● Target 1 face-up monster you control; equip this card to that target. It gains 500 ATK.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "yugioh:11901678",
        "externalCardId": "11901678",
        "name": "Black Skull Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/11901678.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/11901678.jpg",
        "stats": { "atk": 3200, "def": 2500, "level": 9, "attribute": "DARK", "race": "Dragon" },
        "effect": "\"Summoned Skull\" + \"Red-Eyes Black Dragon\"\n(Always treated as an \"Archfiend\" card.)",
        "accentColor": "#FF5422",
        "count": 2,
        "section": "extra"
      },
      {
        "cardId": "yugioh:21140872",
        "externalCardId": "21140872",
        "name": "Red-Eyes Slash Dragon",
        "type": "Fusion Monster",
        "imageUrl": "https://images.ygoprodeck.com/images/cards/21140872.jpg",
        "thumbUrl": "https://images.ygoprodeck.com/images/cards_small/21140872.jpg",
        "stats": { "atk": 2800, "def": 2400, "level": 7, "attribute": "DARK", "race": "Dragon" },
        "effect": "\"Red-Eyes Black Dragon\" + 1 Warrior monster\nWhen a \"Red-Eyes\" monster declares an attack: Equip 1 monster from GY (+200 ATK). Negates targeting effects by sending an Equip Card to GY.",
        "accentColor": "#FF5422",
        "count": 1,
        "section": "extra"
      }
    ]
  },
  {
    "id": "precon-mtg-edh-urdragon",
    "name": "[Commander 100] The Ur-Dragon — 5C Dragons",
    "gameId": "mtg",
    "description": "100-card singleton Commander deck led by The Ur-Dragon with ramp, cost reducers & iconic dragons across all 5 colors.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "mtg:10d42b35-844f-4a64-9981-c6118d45e826",
        "externalCardId": "10d42b35-844f-4a64-9981-c6118d45e826",
        "name": "The Ur-Dragon",
        "type": "Legendary Creature — Dragon Avatar",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/0/10d42b35-844f-4a64-9981-c6118d45e826.jpg?1783915607",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/0/10d42b35-844f-4a64-9981-c6118d45e826.jpg?1783915607",
        "stats": {
          "power": "10",
          "toughness": "10",
          "manaCost": "{4}{W}{U}{B}{R}{G}",
          "typeLine": "Legendary Creature — Dragon Avatar"
        },
        "effect": "Eminence — As long as The Ur-Dragon is in the command zone or on the battlefield, other Dragon spells you cast cost {1} less to cast.\nFlying\nWhenever one or more Dragons you control attack, draw that many cards, then you may put a permanent card from your hand onto the battlefield.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:a934590b-5c70-4f07-af67-fbe817a99531",
        "externalCardId": "a934590b-5c70-4f07-af67-fbe817a99531",
        "name": "Miirym, Sentinel Wyrm",
        "type": "Legendary Creature — Dragon Spirit",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/9/a934590b-5c70-4f07-af67-fbe817a99531.jpg?1783922689",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/9/a934590b-5c70-4f07-af67-fbe817a99531.jpg?1783922689",
        "stats": {
          "power": "6",
          "toughness": "6",
          "manaCost": "{3}{G}{U}{R}",
          "typeLine": "Legendary Creature — Dragon Spirit"
        },
        "effect": "Flying, ward {2}\nWhenever another nontoken Dragon you control enters, create a token that's a copy of it, except the token isn't legendary.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:6dd0b9b0-55f4-4ce7-a916-6f23687f3fe4",
        "externalCardId": "6dd0b9b0-55f4-4ce7-a916-6f23687f3fe4",
        "name": "Tiamat",
        "type": "Legendary Creature — Dragon God",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/d/6dd0b9b0-55f4-4ce7-a916-6f23687f3fe4.jpg?1783926443",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/d/6dd0b9b0-55f4-4ce7-a916-6f23687f3fe4.jpg?1783926443",
        "stats": {
          "power": "7",
          "toughness": "7",
          "manaCost": "{2}{W}{U}{B}{R}{G}",
          "typeLine": "Legendary Creature — Dragon God"
        },
        "effect": "Flying\nWhen Tiamat enters, if you cast it, search your library for up to five Dragon cards not named Tiamat that each have different names, reveal them, put them into your hand, then shuffle.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:0cb48015-627b-49cd-8dc3-d446e82b8172",
        "externalCardId": "0cb48015-627b-49cd-8dc3-d446e82b8172",
        "name": "Lathliss, Dragon Queen",
        "type": "Legendary Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/c/0cb48015-627b-49cd-8dc3-d446e82b8172.jpg?1783907068",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/c/0cb48015-627b-49cd-8dc3-d446e82b8172.jpg?1783907068",
        "stats": {
          "power": "6",
          "toughness": "6",
          "manaCost": "{4}{R}{R}",
          "typeLine": "Legendary Creature — Dragon"
        },
        "effect": "Flying\nWhenever another nontoken Dragon you control enters, create a 5/5 red Dragon creature token with flying.\n{1}{R}: Dragons you control get +1/+0 until end of turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:904ff94a-4db4-44a6-8593-89c32905b3fc",
        "externalCardId": "904ff94a-4db4-44a6-8593-89c32905b3fc",
        "name": "Terror of the Peaks",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/0/904ff94a-4db4-44a6-8593-89c32905b3fc.jpg?1783911813",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/0/904ff94a-4db4-44a6-8593-89c32905b3fc.jpg?1783911813",
        "stats": {
          "power": "5",
          "toughness": "4",
          "manaCost": "{3}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nSpells your opponents cast that target this creature cost an additional 3 life to cast.\nWhenever another creature you control enters, this creature deals damage equal to that creature's power to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:df459109-d6ab-4b1d-9570-c7677ff4a014",
        "externalCardId": "df459109-d6ab-4b1d-9570-c7677ff4a014",
        "name": "Utvara Hellkite",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/f/df459109-d6ab-4b1d-9570-c7677ff4a014.jpg?1783913307",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/f/df459109-d6ab-4b1d-9570-c7677ff4a014.jpg?1783913307",
        "stats": {
          "power": "6",
          "toughness": "6",
          "manaCost": "{6}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nWhenever a Dragon you control attacks, create a 6/6 red Dragon creature token with flying.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:77ceba8b-de19-4db8-b5a7-f5df49bf241f",
        "externalCardId": "77ceba8b-de19-4db8-b5a7-f5df49bf241f",
        "name": "Old Gnawbone",
        "type": "Legendary Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/7/77ceba8b-de19-4db8-b5a7-f5df49bf241f.jpg?1783926458",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/7/77ceba8b-de19-4db8-b5a7-f5df49bf241f.jpg?1783926458",
        "stats": {
          "power": "7",
          "toughness": "7",
          "manaCost": "{5}{G}{G}",
          "typeLine": "Legendary Creature — Dragon"
        },
        "effect": "Flying\nWhenever a creature you control deals combat damage to a player, create that many Treasure tokens.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:848c1951-90fa-4f01-9aed-76f1afcd9995",
        "externalCardId": "848c1951-90fa-4f01-9aed-76f1afcd9995",
        "name": "Goldspan Dragon",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/4/848c1951-90fa-4f01-9aed-76f1afcd9995.jpg?1783903774",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/4/848c1951-90fa-4f01-9aed-76f1afcd9995.jpg?1783903774",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{3}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying, haste\nWhenever this creature attacks or becomes the target of a spell, create a Treasure token.\nTreasures you control have \"{T}, Sacrifice this artifact: Add two mana of any one color.\"",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:c569fab1-6901-40ab-b958-001698819585",
        "externalCardId": "c569fab1-6901-40ab-b958-001698819585",
        "name": "Atarka, World Render",
        "type": "Legendary Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/5/c569fab1-6901-40ab-b958-001698819585.jpg?1783907034",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/5/c569fab1-6901-40ab-b958-001698819585.jpg?1783907034",
        "stats": {
          "power": "6",
          "toughness": "4",
          "manaCost": "{5}{R}{G}",
          "typeLine": "Legendary Creature — Dragon"
        },
        "effect": "Flying, trample\nWhenever a Dragon you control attacks, it gains double strike until end of turn.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:4452d99e-23c2-408d-9eb8-ef31aefafa9d",
        "externalCardId": "4452d99e-23c2-408d-9eb8-ef31aefafa9d",
        "name": "Dragonlord Dromoka",
        "type": "Legendary Creature — Elder Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/4/4452d99e-23c2-408d-9eb8-ef31aefafa9d.jpg?1783907031",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/4/4452d99e-23c2-408d-9eb8-ef31aefafa9d.jpg?1783907031",
        "stats": {
          "power": "5",
          "toughness": "7",
          "manaCost": "{4}{G}{W}",
          "typeLine": "Legendary Creature — Elder Dragon"
        },
        "effect": "This spell can't be countered.\nFlying, lifelink\nYour opponents can't cast spells during your turn.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:9ee837b8-c280-4a5b-acdf-71247ab096f5",
        "externalCardId": "9ee837b8-c280-4a5b-acdf-71247ab096f5",
        "name": "Dragonlord Silumgar",
        "type": "Legendary Creature — Elder Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/e/9ee837b8-c280-4a5b-acdf-71247ab096f5.jpg?1783921840",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/e/9ee837b8-c280-4a5b-acdf-71247ab096f5.jpg?1783921840",
        "stats": {
          "power": "3",
          "toughness": "5",
          "manaCost": "{4}{U}{B}",
          "typeLine": "Legendary Creature — Elder Dragon"
        },
        "effect": "Flying, deathtouch\nWhen Dragonlord Silumgar enters, gain control of target creature or planeswalker for as long as you control Dragonlord Silumgar.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:a9f39d28-08eb-4eff-ae55-abd377877a27",
        "externalCardId": "a9f39d28-08eb-4eff-ae55-abd377877a27",
        "name": "Dragonlord Ojutai",
        "type": "Legendary Creature — Elder Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/9/a9f39d28-08eb-4eff-ae55-abd377877a27.jpg?1783923228",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/9/a9f39d28-08eb-4eff-ae55-abd377877a27.jpg?1783923228",
        "stats": {
          "power": "5",
          "toughness": "4",
          "manaCost": "{3}{W}{U}",
          "typeLine": "Legendary Creature — Elder Dragon"
        },
        "effect": "Flying\nDragonlord Ojutai has hexproof as long as it's untapped.\nWhenever Dragonlord Ojutai deals combat damage to a player, look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:e6bd7225-b39f-4b3b-8c36-dbc2c09f6e50",
        "externalCardId": "e6bd7225-b39f-4b3b-8c36-dbc2c09f6e50",
        "name": "Scourge of Valkas",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/6/e6bd7225-b39f-4b3b-8c36-dbc2c09f6e50.jpg?1783926202",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/6/e6bd7225-b39f-4b3b-8c36-dbc2c09f6e50.jpg?1783926202",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{2}{R}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nWhenever this creature or another Dragon you control enters, it deals X damage to any target, where X is the number of Dragons you control.\n{R}: This creature gets +1/+0 until end of turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:d33eca2e-fef0-42fd-9970-46d5bdb4bd4b",
        "externalCardId": "d33eca2e-fef0-42fd-9970-46d5bdb4bd4b",
        "name": "Hellkite Courser",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/3/d33eca2e-fef0-42fd-9970-46d5bdb4bd4b.jpg?1783907069",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/3/d33eca2e-fef0-42fd-9970-46d5bdb4bd4b.jpg?1783907069",
        "stats": {
          "power": "6",
          "toughness": "5",
          "manaCost": "{4}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nWhen this creature enters, you may put a commander you own from the command zone onto the battlefield. It gains haste. Return it to the command zone at the beginning of the next end step.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:50027d69-8bb0-444c-8e9b-4c9afd91cbda",
        "externalCardId": "50027d69-8bb0-444c-8e9b-4c9afd91cbda",
        "name": "Savage Ventmaw",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/0/50027d69-8bb0-444c-8e9b-4c9afd91cbda.jpg?1783908909",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/0/50027d69-8bb0-444c-8e9b-4c9afd91cbda.jpg?1783908909",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{4}{R}{G}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nWhenever this creature attacks, add {R}{R}{R}{G}{G}{G}. Until end of turn, you don't lose this mana as steps and phases end.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:e4510ee2-8a2e-4fe5-94af-df420a6a35a0",
        "externalCardId": "e4510ee2-8a2e-4fe5-94af-df420a6a35a0",
        "name": "Balefire Dragon",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/4/e4510ee2-8a2e-4fe5-94af-df420a6a35a0.jpg?1783907975",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/4/e4510ee2-8a2e-4fe5-94af-df420a6a35a0.jpg?1783907975",
        "stats": {
          "power": "6",
          "toughness": "6",
          "manaCost": "{5}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nWhenever this creature deals combat damage to a player, it deals that much damage to each creature that player controls.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:3836dddd-a7e4-499f-ad49-ce298aa65720",
        "externalCardId": "3836dddd-a7e4-499f-ad49-ce298aa65720",
        "name": "Ancient Copper Dragon",
        "type": "Creature — Elder Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/8/3836dddd-a7e4-499f-ad49-ce298aa65720.jpg?1783922745",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/8/3836dddd-a7e4-499f-ad49-ce298aa65720.jpg?1783922745",
        "stats": {
          "power": "6",
          "toughness": "5",
          "manaCost": "{4}{R}{R}",
          "typeLine": "Creature — Elder Dragon"
        },
        "effect": "Flying\nWhenever this creature deals combat damage to a player, roll a d20. You create a number of Treasure tokens equal to the result.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:27ce43cb-44f4-4d94-8700-d9f3cc043989",
        "externalCardId": "27ce43cb-44f4-4d94-8700-d9f3cc043989",
        "name": "Bladewing the Risen",
        "type": "Legendary Creature — Zombie Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/7/27ce43cb-44f4-4d94-8700-d9f3cc043989.jpg?1783935513",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/7/27ce43cb-44f4-4d94-8700-d9f3cc043989.jpg?1783935513",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{3}{B}{B}{R}{R}",
          "typeLine": "Legendary Creature — Zombie Dragon"
        },
        "effect": "Flying\nWhen Bladewing enters, you may return target Dragon permanent card from your graveyard to the battlefield.\n{B}{R}: Dragon creatures get +1/+1 until end of turn.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:c91c3606-d037-4b97-a7b6-ab1ed09bc976",
        "externalCardId": "c91c3606-d037-4b97-a7b6-ab1ed09bc976",
        "name": "Scalelord Reckoner",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/9/c91c3606-d037-4b97-a7b6-ab1ed09bc976.jpg?1783935950",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/9/c91c3606-d037-4b97-a7b6-ab1ed09bc976.jpg?1783935950",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{3}{W}{W}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\nWhenever a Dragon you control becomes the target of a spell or ability an opponent controls, destroy target nonland permanent that player controls.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:7f5cf828-17b2-4105-9a9a-ee0ab720c2ee",
        "externalCardId": "7f5cf828-17b2-4105-9a9a-ee0ab720c2ee",
        "name": "Klauth, Unrivaled Ancient",
        "type": "Legendary Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/f/7f5cf828-17b2-4105-9a9a-ee0ab720c2ee.jpg?1783926239",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/f/7f5cf828-17b2-4105-9a9a-ee0ab720c2ee.jpg?1783926239",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{5}{R}{G}",
          "typeLine": "Legendary Creature — Dragon"
        },
        "effect": "Flying, haste\nWhenever Klauth attacks, add X mana in any combination of colors, where X is the total power of attacking creatures. Spend this mana only to cast spells. Until end of turn, you don't lose this mana as steps and phases end.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:ac148784-b7b6-4aae-bffb-a4cf09f56971",
        "externalCardId": "ac148784-b7b6-4aae-bffb-a4cf09f56971",
        "name": "Rith, Liberated Primeval",
        "type": "Legendary Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/c/ac148784-b7b6-4aae-bffb-a4cf09f56971.jpg?1783921278",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/c/ac148784-b7b6-4aae-bffb-a4cf09f56971.jpg?1783921278",
        "stats": {
          "power": "5",
          "toughness": "5",
          "manaCost": "{2}{R}{G}{W}",
          "typeLine": "Legendary Creature — Dragon"
        },
        "effect": "Flying, ward {2}\nOther Dragons you control have ward {2}.\nAt the beginning of your end step, if a creature or planeswalker an opponent controlled was dealt excess damage this turn, create a 4/4 red Dragon creature token with flying.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:a485edea-07cd-48dd-97e7-daeba85553d6",
        "externalCardId": "a485edea-07cd-48dd-97e7-daeba85553d6",
        "name": "Dragonmaster Outcast",
        "type": "Creature — Human Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/4/a485edea-07cd-48dd-97e7-daeba85553d6.jpg?1783907071",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/4/a485edea-07cd-48dd-97e7-daeba85553d6.jpg?1783907071",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}",
          "typeLine": "Creature — Human Shaman"
        },
        "effect": "At the beginning of your upkeep, if you control six or more lands, create a 5/5 red Dragon creature token with flying.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:7b0a2799-197e-4d61-ab23-67d974458a05",
        "externalCardId": "7b0a2799-197e-4d61-ab23-67d974458a05",
        "name": "Dragonspeaker Shaman",
        "type": "Creature — Human Barbarian Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/b/7b0a2799-197e-4d61-ab23-67d974458a05.jpg?1783926111",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/b/7b0a2799-197e-4d61-ab23-67d974458a05.jpg?1783926111",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{R}{R}",
          "typeLine": "Creature — Human Barbarian Shaman"
        },
        "effect": "Dragon spells you cast cost {2} less to cast.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:be6fa0dc-74e7-4fad-9bdd-8e986612577a",
        "externalCardId": "be6fa0dc-74e7-4fad-9bdd-8e986612577a",
        "name": "Dragonlord's Servant",
        "type": "Creature — Goblin Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/e/be6fa0dc-74e7-4fad-9bdd-8e986612577a.jpg?1783907072",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/e/be6fa0dc-74e7-4fad-9bdd-8e986612577a.jpg?1783907072",
        "stats": {
          "power": "1",
          "toughness": "3",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Shaman"
        },
        "effect": "Dragon spells you cast cost {1} less to cast.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:9a47573a-601e-4738-acef-16118289f939",
        "externalCardId": "9a47573a-601e-4738-acef-16118289f939",
        "name": "Rivaz of the Claw",
        "type": "Legendary Creature — Lizard Warlock",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/a/9a47573a-601e-4738-acef-16118289f939.jpg?1783921278",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/a/9a47573a-601e-4738-acef-16118289f939.jpg?1783921278",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{1}{B}{R}",
          "typeLine": "Legendary Creature — Lizard Warlock"
        },
        "effect": "Menace\n{T}: Add two mana in any combination of colors. Spend this mana only to cast Dragon creature spells.\nOnce during each of your turns, you may cast a Dragon creature spell from your graveyard.\nWhenever you cast a Dragon creature spell from your graveyard, it gains \"When this creature dies, exile it.\"",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:492c2f9a-51e7-4e0f-9899-23bf43ea988b",
        "externalCardId": "492c2f9a-51e7-4e0f-9899-23bf43ea988b",
        "name": "Birds of Paradise",
        "type": "Creature — Bird",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/9/492c2f9a-51e7-4e0f-9899-23bf43ea988b.jpg?1783903230",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/9/492c2f9a-51e7-4e0f-9899-23bf43ea988b.jpg?1783903230",
        "stats": {
          "power": "0",
          "toughness": "1",
          "manaCost": "{G}",
          "typeLine": "Creature — Bird"
        },
        "effect": "Flying\n{T}: Add one mana of any color.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:ba86688d-18f0-4b5c-a797-42bf125a6c9f",
        "externalCardId": "ba86688d-18f0-4b5c-a797-42bf125a6c9f",
        "name": "Bloom Tender",
        "type": "Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/a/ba86688d-18f0-4b5c-a797-42bf125a6c9f.jpg?1783904436",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/a/ba86688d-18f0-4b5c-a797-42bf125a6c9f.jpg?1783904436",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{G}",
          "typeLine": "Creature — Elf Druid"
        },
        "effect": "Vivid — {T}: For each color among permanents you control, add one mana of that color.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:145dcac4-2c53-4ae9-9ede-24dc07474b01",
        "externalCardId": "145dcac4-2c53-4ae9-9ede-24dc07474b01",
        "name": "Faeburrow Elder",
        "type": "Creature — Treefolk Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/4/145dcac4-2c53-4ae9-9ede-24dc07474b01.jpg?1783911522",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/4/145dcac4-2c53-4ae9-9ede-24dc07474b01.jpg?1783911522",
        "stats": {
          "power": "0",
          "toughness": "0",
          "manaCost": "{1}{G}{W}",
          "typeLine": "Creature — Treefolk Druid"
        },
        "effect": "Vigilance\nThis creature gets +1/+1 for each color among permanents you control.\n{T}: For each color among permanents you control, add one mana of that color.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:8ee443cc-e17a-493b-9c93-1f9e141a30e4",
        "externalCardId": "8ee443cc-e17a-493b-9c93-1f9e141a30e4",
        "name": "Sol Ring",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/e/8ee443cc-e17a-493b-9c93-1f9e141a30e4.jpg?1789644446",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/e/8ee443cc-e17a-493b-9c93-1f9e141a30e4.jpg?1789644446",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add {C}{C}.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:c6b6117c-faab-4bbb-b851-07bd8061ef03",
        "externalCardId": "c6b6117c-faab-4bbb-b851-07bd8061ef03",
        "name": "Arcane Signet",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/6/c6b6117c-faab-4bbb-b851-07bd8061ef03.jpg?1789644435",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/6/c6b6117c-faab-4bbb-b851-07bd8061ef03.jpg?1789644435",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add one mana of any color in your commander's color identity.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:9b29492a-8bdd-4806-8d1b-3058ed277cc1",
        "externalCardId": "9b29492a-8bdd-4806-8d1b-3058ed277cc1",
        "name": "Chromatic Lantern",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/b/9b29492a-8bdd-4806-8d1b-3058ed277cc1.jpg?1787743253",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/b/9b29492a-8bdd-4806-8d1b-3058ed277cc1.jpg?1787743253",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}",
          "typeLine": "Artifact"
        },
        "effect": "Lands you control have \"{T}: Add one mana of any color.\"\n{T}: Add one mana of any color.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:bc99f300-29c0-44e7-9560-7bbd1dda7556",
        "externalCardId": "bc99f300-29c0-44e7-9560-7bbd1dda7556",
        "name": "Fellwar Stone",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/c/bc99f300-29c0-44e7-9560-7bbd1dda7556.jpg?1789599840",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/c/bc99f300-29c0-44e7-9560-7bbd1dda7556.jpg?1789599840",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add one mana of any color that a land an opponent controls could produce.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:4bfa71d4-4125-4404-9c24-979401bae592",
        "externalCardId": "4bfa71d4-4125-4404-9c24-979401bae592",
        "name": "Herald's Horn",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/b/4bfa71d4-4125-4404-9c24-979401bae592.jpg?1783913840",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/b/4bfa71d4-4125-4404-9c24-979401bae592.jpg?1783913840",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}",
          "typeLine": "Artifact"
        },
        "effect": "As this artifact enters, choose a creature type.\nCreature spells you cast of the chosen type cost {1} less to cast.\nAt the beginning of your upkeep, look at the top card of your library. If it's a creature card of the chosen type, you may reveal it and put it into your hand.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:c4589226-6072-409b-b598-ebd87f675a6a",
        "externalCardId": "c4589226-6072-409b-b598-ebd87f675a6a",
        "name": "Urza's Incubator",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/4/c4589226-6072-409b-b598-ebd87f675a6a.jpg?1783911208",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/4/c4589226-6072-409b-b598-ebd87f675a6a.jpg?1783911208",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}",
          "typeLine": "Artifact"
        },
        "effect": "As this artifact enters, choose a creature type.\nCreature spells of the chosen type cost {2} less to cast.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:6340e0f3-7f9c-4d71-8daf-e1be5505eb5b",
        "externalCardId": "6340e0f3-7f9c-4d71-8daf-e1be5505eb5b",
        "name": "The Great Henge",
        "type": "Legendary Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/3/6340e0f3-7f9c-4d71-8daf-e1be5505eb5b.jpg?1783915629",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/3/6340e0f3-7f9c-4d71-8daf-e1be5505eb5b.jpg?1783915629",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{7}{G}{G}",
          "typeLine": "Legendary Artifact"
        },
        "effect": "This spell costs {X} less to cast, where X is the greatest power among creatures you control.\n{T}: Add {G}{G}. You gain 2 life.\nWhenever a nontoken creature you control enters, put a +1/+1 counter on it and draw a card.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:08005be9-fbf4-43e6-a742-b1fb8196c4a5",
        "externalCardId": "08005be9-fbf4-43e6-a742-b1fb8196c4a5",
        "name": "Lightning Greaves",
        "type": "Artifact — Equipment",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/8/08005be9-fbf4-43e6-a742-b1fb8196c4a5.jpg?1783903738",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/8/08005be9-fbf4-43e6-a742-b1fb8196c4a5.jpg?1783903738",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact — Equipment"
        },
        "effect": "Equipped creature has haste and shroud. (It can't be the target of spells or abilities.)\nEquip {0}",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:39ac7ad0-e570-4209-988c-7c0f9b9d2004",
        "externalCardId": "39ac7ad0-e570-4209-988c-7c0f9b9d2004",
        "name": "Dragon Tempest",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/9/39ac7ad0-e570-4209-988c-7c0f9b9d2004.jpg?1783907139",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/9/39ac7ad0-e570-4209-988c-7c0f9b9d2004.jpg?1783907139",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever a creature you control with flying enters, it gains haste until end of turn.\nWhenever a Dragon you control enters, it deals X damage to any target, where X is the number of Dragons you control.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:b58c4033-f764-42f6-966f-b7202a2babbf",
        "externalCardId": "b58c4033-f764-42f6-966f-b7202a2babbf",
        "name": "Garruk's Uprising",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/5/b58c4033-f764-42f6-966f-b7202a2babbf.jpg?1783904546",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/5/b58c4033-f764-42f6-966f-b7202a2babbf.jpg?1783904546",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Enchantment"
        },
        "effect": "When this enchantment enters, if you control a creature with power 4 or greater, draw a card.\nCreatures you control have trample. (Each of those creatures can deal excess combat damage to the player or planeswalker it's attacking.)\nWhenever a creature you control with power 4 or greater enters, draw a card.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:c2a6453e-a373-44ec-807a-15c0c8b1af57",
        "externalCardId": "c2a6453e-a373-44ec-807a-15c0c8b1af57",
        "name": "Rhythm of the Wild",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/2/c2a6453e-a373-44ec-807a-15c0c8b1af57.jpg?1783913277",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/2/c2a6453e-a373-44ec-807a-15c0c8b1af57.jpg?1783913277",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}{G}",
          "typeLine": "Enchantment"
        },
        "effect": "Creature spells you control can't be countered.\nNontoken creatures you control have riot. (They enter with your choice of a +1/+1 counter or haste.)",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:5cedb54a-a6f6-48aa-acdf-01c988c1c37d",
        "externalCardId": "5cedb54a-a6f6-48aa-acdf-01c988c1c37d",
        "name": "Temur Ascendancy",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/c/5cedb54a-a6f6-48aa-acdf-01c988c1c37d.jpg?1783907019",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/c/5cedb54a-a6f6-48aa-acdf-01c988c1c37d.jpg?1783907019",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{G}{U}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Creatures you control have haste.\nWhenever a creature you control with power 4 or greater enters, you may draw a card.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:8efbc925-54ac-4dda-82af-9091b1cf2fda",
        "externalCardId": "8efbc925-54ac-4dda-82af-9091b1cf2fda",
        "name": "Elemental Bond",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/e/8efbc925-54ac-4dda-82af-9091b1cf2fda.jpg?1783907049",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/e/8efbc925-54ac-4dda-82af-9091b1cf2fda.jpg?1783907049",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever a creature you control with power 3 or greater enters, draw a card.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:19bdedb2-768b-4adf-8193-917a10c8f729",
        "externalCardId": "19bdedb2-768b-4adf-8193-917a10c8f729",
        "name": "Kindred Discovery",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/9/19bdedb2-768b-4adf-8193-917a10c8f729.jpg?1783903239",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/9/19bdedb2-768b-4adf-8193-917a10c8f729.jpg?1783903239",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{U}{U}",
          "typeLine": "Enchantment"
        },
        "effect": "As this enchantment enters, choose a creature type.\nWhenever a creature you control of the chosen type enters or attacks, draw a card.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:861b5889-0183-4bee-afeb-a4b2aa700a8e",
        "externalCardId": "861b5889-0183-4bee-afeb-a4b2aa700a8e",
        "name": "Smothering Tithe",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/6/861b5889-0183-4bee-afeb-a4b2aa700a8e.jpg?1797249405",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/6/861b5889-0183-4bee-afeb-a4b2aa700a8e.jpg?1797249405",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{W}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever an opponent draws a card, that player may pay {2}. If the player doesn't, you create a Treasure token. (It's an artifact with \"{T}, Sacrifice this token: Add one mana of any color.\")",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:e60deb92-f7dd-4f4e-9036-e47dd586f985",
        "externalCardId": "e60deb92-f7dd-4f4e-9036-e47dd586f985",
        "name": "Cultivate",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/6/e60deb92-f7dd-4f4e-9036-e47dd586f985.jpg?1783903229",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/6/e60deb92-f7dd-4f4e-9036-e47dd586f985.jpg?1783903229",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:90c423cc-1264-4067-9c50-e7c88c68ef2d",
        "externalCardId": "90c423cc-1264-4067-9c50-e7c88c68ef2d",
        "name": "Kodama's Reach",
        "type": "Sorcery — Arcane",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/0/90c423cc-1264-4067-9c50-e7c88c68ef2d.jpg?1783904544",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/0/90c423cc-1264-4067-9c50-e7c88c68ef2d.jpg?1783904544",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Sorcery — Arcane"
        },
        "effect": "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:c1aac0f5-1d01-4673-b8d3-878d9a1d423c",
        "externalCardId": "c1aac0f5-1d01-4673-b8d3-878d9a1d423c",
        "name": "Farseek",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/1/c1aac0f5-1d01-4673-b8d3-878d9a1d423c.jpg?1783903231",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/1/c1aac0f5-1d01-4673-b8d3-878d9a1d423c.jpg?1783903231",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:b7c47024-5e08-4b17-b41a-7647f8b814b9",
        "externalCardId": "b7c47024-5e08-4b17-b41a-7647f8b814b9",
        "name": "Rampant Growth",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/7/b7c47024-5e08-4b17-b41a-7647f8b814b9.jpg?1783907042",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/7/b7c47024-5e08-4b17-b41a-7647f8b814b9.jpg?1783907042",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:7afc4a15-5ff8-457a-aa62-803b2d78d912",
        "externalCardId": "7afc4a15-5ff8-457a-aa62-803b2d78d912",
        "name": "Nature's Lore",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/a/7afc4a15-5ff8-457a-aa62-803b2d78d912.jpg?1783903228",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/a/7afc4a15-5ff8-457a-aa62-803b2d78d912.jpg?1783903228",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for a Forest card, put that card onto the battlefield, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:99bf792f-963e-4509-8d3c-7db129c6a77f",
        "externalCardId": "99bf792f-963e-4509-8d3c-7db129c6a77f",
        "name": "Three Visits",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/9/99bf792f-963e-4509-8d3c-7db129c6a77f.jpg?1783903227",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/9/99bf792f-963e-4509-8d3c-7db129c6a77f.jpg?1783903227",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for a Forest card, put it onto the battlefield, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:860c0808-3ec1-4182-bf83-783720a02780",
        "externalCardId": "860c0808-3ec1-4182-bf83-783720a02780",
        "name": "Skyshroud Claim",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/6/860c0808-3ec1-4182-bf83-783720a02780.jpg?1783906031",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/6/860c0808-3ec1-4182-bf83-783720a02780.jpg?1783906031",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for up to two Forest cards, put them onto the battlefield, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:f7e12477-d59f-442b-a678-1be746d0b7be",
        "externalCardId": "f7e12477-d59f-442b-a678-1be746d0b7be",
        "name": "Swords to Plowshares",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{W}",
          "typeLine": "Instant"
        },
        "effect": "Exile target creature. Its controller gains life equal to its power.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:22e08a78-55b7-46b0-bd1a-a51548fc1861",
        "externalCardId": "22e08a78-55b7-46b0-bd1a-a51548fc1861",
        "name": "Path to Exile",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/2/22e08a78-55b7-46b0-bd1a-a51548fc1861.jpg?1789599789",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/2/22e08a78-55b7-46b0-bd1a-a51548fc1861.jpg?1789599789",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{W}",
          "typeLine": "Instant"
        },
        "effect": "Exile target creature. Its controller may search their library for a basic land card, put that card onto the battlefield tapped, then shuffle.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03",
        "externalCardId": "aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03",
        "name": "Assassin's Trophy",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/a/aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03.jpg?1783903757",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/a/aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03.jpg?1783903757",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{B}{G}",
          "typeLine": "Instant"
        },
        "effect": "Destroy target permanent an opponent controls. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:407183c6-c962-4f8c-867e-abc309b6c573",
        "externalCardId": "407183c6-c962-4f8c-867e-abc309b6c573",
        "name": "Anguished Unmaking",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/0/407183c6-c962-4f8c-867e-abc309b6c573.jpg?1783903759",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/0/407183c6-c962-4f8c-867e-abc309b6c573.jpg?1783903759",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{W}{B}",
          "typeLine": "Instant"
        },
        "effect": "Exile target nonland permanent. You lose 3 life.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:400b43aa-c1d2-4435-b863-061f43889422",
        "externalCardId": "400b43aa-c1d2-4435-b863-061f43889422",
        "name": "Beast Within",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/0/400b43aa-c1d2-4435-b863-061f43889422.jpg?1783903232",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/0/400b43aa-c1d2-4435-b863-061f43889422.jpg?1783903232",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Instant"
        },
        "effect": "Destroy target permanent. Its controller creates a 3/3 green Beast creature token.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:fb8d8106-b9bd-405c-886e-72fc301c65e1",
        "externalCardId": "fb8d8106-b9bd-405c-886e-72fc301c65e1",
        "name": "Chaos Warp",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/b/fb8d8106-b9bd-405c-886e-72fc301c65e1.jpg?1787743253",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/b/fb8d8106-b9bd-405c-886e-72fc301c65e1.jpg?1787743253",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Instant"
        },
        "effect": "The owner of target permanent shuffles it into their library, then reveals the top card of their library. If it's a permanent card, they put it onto the battlefield.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "externalCardId": "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "name": "Counterspell",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg?1783909630",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg?1783909630",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{U}{U}",
          "typeLine": "Instant"
        },
        "effect": "Counter target spell.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:5eb843ef-b223-40d0-a461-54b16d188d0e",
        "externalCardId": "5eb843ef-b223-40d0-a461-54b16d188d0e",
        "name": "Arcane Denial",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/e/5eb843ef-b223-40d0-a461-54b16d188d0e.jpg?1783903242",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/e/5eb843ef-b223-40d0-a461-54b16d188d0e.jpg?1783903242",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{U}",
          "typeLine": "Instant"
        },
        "effect": "Counter target spell. Its controller may draw up to two cards at the beginning of the next turn's upkeep.\nYou draw a card at the beginning of the next turn's upkeep.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:e32c67d1-187f-40df-b3b3-6036f5c92834",
        "externalCardId": "e32c67d1-187f-40df-b3b3-6036f5c92834",
        "name": "Heroic Intervention",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/3/e32c67d1-187f-40df-b3b3-6036f5c92834.jpg?1783915629",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/3/e32c67d1-187f-40df-b3b3-6036f5c92834.jpg?1783915629",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Instant"
        },
        "effect": "Permanents you control gain hexproof and indestructible until end of turn.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:483fa1cb-1e35-44f2-a143-98c0f107f5ca",
        "externalCardId": "483fa1cb-1e35-44f2-a143-98c0f107f5ca",
        "name": "Teferi's Protection",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/8/483fa1cb-1e35-44f2-a143-98c0f107f5ca.jpg?1783921926",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/8/483fa1cb-1e35-44f2-a143-98c0f107f5ca.jpg?1783921926",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{W}",
          "typeLine": "Instant"
        },
        "effect": "Until your next turn, your life total can't change and you gain protection from everything. All permanents you control phase out. (While they're phased out, they're treated as though they don't exist. They phase in before you untap during your untap step.)\nExile Teferi's Protection.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:11721b88-2654-482c-b9d4-80e54efdbf63",
        "externalCardId": "11721b88-2654-482c-b9d4-80e54efdbf63",
        "name": "Crux of Fate",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/1/11721b88-2654-482c-b9d4-80e54efdbf63.jpg?1783935910",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/1/11721b88-2654-482c-b9d4-80e54efdbf63.jpg?1783935910",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{B}{B}",
          "typeLine": "Sorcery"
        },
        "effect": "Choose one —\n• Destroy all Dragon creatures.\n• Destroy all non-Dragon creatures.",
        "accentColor": "#A855F7",
        "count": 1
      },
      {
        "cardId": "mtg:7d4b1d44-126e-4987-9a9f-f0f9627a09cb",
        "externalCardId": "7d4b1d44-126e-4987-9a9f-f0f9627a09cb",
        "name": "Blasphemous Act",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/d/7d4b1d44-126e-4987-9a9f-f0f9627a09cb.jpg?1783903234",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/d/7d4b1d44-126e-4987-9a9f-f0f9627a09cb.jpg?1783903234",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{8}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "This spell costs {1} less to cast for each creature on the battlefield.\nBlasphemous Act deals 13 damage to each creature.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe",
        "externalCardId": "dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe",
        "name": "Cyclonic Rift",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/f/dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe.jpg?1783913339",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/f/dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe.jpg?1783913339",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{U}",
          "typeLine": "Instant"
        },
        "effect": "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U} (You may cast this spell for its overload cost. If you do, change \"target\" in its text to \"each.\")",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:317686d8-b762-4598-b74a-8b1fa6b899ba",
        "externalCardId": "317686d8-b762-4598-b74a-8b1fa6b899ba",
        "name": "Patriarch's Bidding",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/1/317686d8-b762-4598-b74a-8b1fa6b899ba.jpg?1783926786",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/1/317686d8-b762-4598-b74a-8b1fa6b899ba.jpg?1783926786",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{B}{B}",
          "typeLine": "Sorcery"
        },
        "effect": "Each player chooses a creature type. Each player returns all creature cards of a type chosen this way from their graveyard to the battlefield.",
        "accentColor": "#A855F7",
        "count": 1
      },
      {
        "cardId": "mtg:1ac6cb62-45da-4e9a-84c6-09e6eacf0664",
        "externalCardId": "1ac6cb62-45da-4e9a-84c6-09e6eacf0664",
        "name": "Command Tower",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/a/1ac6cb62-45da-4e9a-84c6-09e6eacf0664.jpg?1789644465",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/a/1ac6cb62-45da-4e9a-84c6-09e6eacf0664.jpg?1789644465",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add one mana of any color in your commander's color identity.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:cc14b1ee-5def-42df-8ef6-0d91dba39e3a",
        "externalCardId": "cc14b1ee-5def-42df-8ef6-0d91dba39e3a",
        "name": "Exotic Orchard",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/c/cc14b1ee-5def-42df-8ef6-0d91dba39e3a.jpg?1789599911",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/c/cc14b1ee-5def-42df-8ef6-0d91dba39e3a.jpg?1789599911",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add one mana of any color that a land an opponent controls could produce.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:b1aaa7b0-1cac-4a92-b880-7ef1ac00618f",
        "externalCardId": "b1aaa7b0-1cac-4a92-b880-7ef1ac00618f",
        "name": "Path of Ancestry",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/1/b1aaa7b0-1cac-4a92-b880-7ef1ac00618f.jpg?1785759407",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/1/b1aaa7b0-1cac-4a92-b880-7ef1ac00618f.jpg?1785759407",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "This land enters tapped.\n{T}: Add one mana of any color in your commander's color identity. When that mana is spent to cast a creature spell that shares a creature type with your commander, scry 1. (Look at the top card of your library. You may put that card on the bottom.)",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:d0c552da-874e-49eb-b221-47220b8b7786",
        "externalCardId": "d0c552da-874e-49eb-b221-47220b8b7786",
        "name": "Haven of the Spirit Dragon",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/0/d0c552da-874e-49eb-b221-47220b8b7786.jpg?1783906982",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/0/d0c552da-874e-49eb-b221-47220b8b7786.jpg?1783906982",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a Dragon creature spell.\n{2}, {T}, Sacrifice this land: Return target Dragon creature card or Ugin planeswalker card from your graveyard to your hand.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:257a5ae9-f754-4c45-a47d-5196f1b625b7",
        "externalCardId": "257a5ae9-f754-4c45-a47d-5196f1b625b7",
        "name": "Crucible of the Spirit Dragon",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/5/257a5ae9-f754-4c45-a47d-5196f1b625b7.jpg?1783926160",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/5/257a5ae9-f754-4c45-a47d-5196f1b625b7.jpg?1783926160",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add {C}.\n{1}, {T}: Put a storage counter on this land.\n{T}, Remove X storage counters from this land: Add X mana in any combination of colors. Spend this mana only to cast Dragon spells or activate abilities of Dragons.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:3aad15a2-8a1b-4460-9b06-e85863081878",
        "externalCardId": "3aad15a2-8a1b-4460-9b06-e85863081878",
        "name": "Cavern of Souls",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/a/3aad15a2-8a1b-4460-9b06-e85863081878.jpg?1783913719",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/a/3aad15a2-8a1b-4460-9b06-e85863081878.jpg?1783913719",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can't be countered.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:a70cb6d9-3955-4064-917b-11dec26440c5",
        "externalCardId": "a70cb6d9-3955-4064-917b-11dec26440c5",
        "name": "The World Tree",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/7/a70cb6d9-3955-4064-917b-11dec26440c5.jpg?1783928169",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/7/a70cb6d9-3955-4064-917b-11dec26440c5.jpg?1783928169",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "This land enters tapped.\n{T}: Add {G}.\nAs long as you control six or more lands, lands you control have \"{T}: Add one mana of any color.\"\n{W}{W}{U}{U}{B}{B}{R}{R}{G}{G}, {T}, Sacrifice this land: Search your library for any number of God cards, put them onto the battlefield, then shuffle.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:1ee8255a-44f6-4faa-9843-15432bf751ea",
        "externalCardId": "1ee8255a-44f6-4faa-9843-15432bf751ea",
        "name": "Stomping Ground",
        "type": "Land — Mountain Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/e/1ee8255a-44f6-4faa-9843-15432bf751ea.jpg?1784065855",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/e/1ee8255a-44f6-4faa-9843-15432bf751ea.jpg?1784065855",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Mountain Forest"
        },
        "effect": "({T}: Add {R} or {G}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:a83903c7-fd51-4526-aed2-359e946fea36",
        "externalCardId": "a83903c7-fd51-4526-aed2-359e946fea36",
        "name": "Steam Vents",
        "type": "Land — Island Mountain",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/8/a83903c7-fd51-4526-aed2-359e946fea36.jpg?1784036844",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/8/a83903c7-fd51-4526-aed2-359e946fea36.jpg?1784036844",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Island Mountain"
        },
        "effect": "({T}: Add {U} or {R}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:63e4dc07-c742-41bd-8301-861637908fd1",
        "externalCardId": "63e4dc07-c742-41bd-8301-861637908fd1",
        "name": "Breeding Pool",
        "type": "Land — Forest Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/3/63e4dc07-c742-41bd-8301-861637908fd1.jpg?1784036820",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/3/63e4dc07-c742-41bd-8301-861637908fd1.jpg?1784036820",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Forest Island"
        },
        "effect": "({T}: Add {G} or {U}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:1b7eb998-3ec0-4cbc-a416-5a1e3e5a7316",
        "externalCardId": "1b7eb998-3ec0-4cbc-a416-5a1e3e5a7316",
        "name": "Blood Crypt",
        "type": "Land — Swamp Mountain",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/b/1b7eb998-3ec0-4cbc-a416-5a1e3e5a7316.jpg?1784036817",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/b/1b7eb998-3ec0-4cbc-a416-5a1e3e5a7316.jpg?1784036817",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Swamp Mountain"
        },
        "effect": "({T}: Add {B} or {R}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd",
        "externalCardId": "ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd",
        "name": "Overgrown Tomb",
        "type": "Land — Swamp Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/d/ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd.jpg?1793894789",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/d/ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd.jpg?1793894789",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Swamp Forest"
        },
        "effect": "({T}: Add {B} or {G}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:a7758cc6-4e18-48a5-8720-5f42b5cd9d31",
        "externalCardId": "a7758cc6-4e18-48a5-8720-5f42b5cd9d31",
        "name": "Sacred Foundry",
        "type": "Land — Mountain Plains",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/7/a7758cc6-4e18-48a5-8720-5f42b5cd9d31.jpg?1784036842",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/7/a7758cc6-4e18-48a5-8720-5f42b5cd9d31.jpg?1784036842",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Mountain Plains"
        },
        "effect": "({T}: Add {R} or {W}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:b9b0589d-f327-46a7-8bac-06b7654c547a",
        "externalCardId": "b9b0589d-f327-46a7-8bac-06b7654c547a",
        "name": "Temple Garden",
        "type": "Land — Forest Plains",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/9/b9b0589d-f327-46a7-8bac-06b7654c547a.jpg?1784036854",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/9/b9b0589d-f327-46a7-8bac-06b7654c547a.jpg?1784036854",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Forest Plains"
        },
        "effect": "({T}: Add {G} or {W}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:5525d6a6-e532-4047-9da4-bfae7927fecc",
        "externalCardId": "5525d6a6-e532-4047-9da4-bfae7927fecc",
        "name": "Watery Grave",
        "type": "Land — Island Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/5/5525d6a6-e532-4047-9da4-bfae7927fecc.jpg?1784036860",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/5/5525d6a6-e532-4047-9da4-bfae7927fecc.jpg?1784036860",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Island Swamp"
        },
        "effect": "({T}: Add {U} or {B}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6",
        "externalCardId": "8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6",
        "name": "Godless Shrine",
        "type": "Land — Plains Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/f/8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6.jpg?1784036826",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/f/8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6.jpg?1784036826",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Plains Swamp"
        },
        "effect": "({T}: Add {W} or {B}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:b7285986-7e08-4969-86ef-452dc5bfdd9f",
        "externalCardId": "b7285986-7e08-4969-86ef-452dc5bfdd9f",
        "name": "Hallowed Fountain",
        "type": "Land — Plains Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/7/b7285986-7e08-4969-86ef-452dc5bfdd9f.jpg?1784036830",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/7/b7285986-7e08-4969-86ef-452dc5bfdd9f.jpg?1784036830",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Plains Island"
        },
        "effect": "({T}: Add {W} or {U}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:4e11ea8a-f895-438d-a3b7-f070238e4161",
        "externalCardId": "4e11ea8a-f895-438d-a3b7-f070238e4161",
        "name": "Wooded Foothills",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/e/4e11ea8a-f895-438d-a3b7-f070238e4161.jpg?1783911232",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/e/4e11ea8a-f895-438d-a3b7-f070238e4161.jpg?1783911232",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Mountain or Forest card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:bd1d13f7-fd38-4f0b-a8e0-1eac78668117",
        "externalCardId": "bd1d13f7-fd38-4f0b-a8e0-1eac78668117",
        "name": "Windswept Heath",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/d/bd1d13f7-fd38-4f0b-a8e0-1eac78668117.jpg?1783911233",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/d/bd1d13f7-fd38-4f0b-a8e0-1eac78668117.jpg?1783911233",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Plains card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:579743fe-f71e-4cb2-8629-d6b02ed1591d",
        "externalCardId": "579743fe-f71e-4cb2-8629-d6b02ed1591d",
        "name": "Bloodstained Mire",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/7/579743fe-f71e-4cb2-8629-d6b02ed1591d.jpg?1783911241",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/7/579743fe-f71e-4cb2-8629-d6b02ed1591d.jpg?1783911241",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Swamp or Mountain card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:71e491c5-8c07-449b-b2f1-ffa052e6d311",
        "externalCardId": "71e491c5-8c07-449b-b2f1-ffa052e6d311",
        "name": "Scalding Tarn",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/1/71e491c5-8c07-449b-b2f1-ffa052e6d311.jpg?1783926793",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/1/71e491c5-8c07-449b-b2f1-ffa052e6d311.jpg?1783926793",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for an Island or Mountain card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:88231c0d-0cc8-44ec-bf95-81d1710ac141",
        "externalCardId": "88231c0d-0cc8-44ec-bf95-81d1710ac141",
        "name": "Misty Rainforest",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/8/88231c0d-0cc8-44ec-bf95-81d1710ac141.jpg?1783926795",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/8/88231c0d-0cc8-44ec-bf95-81d1710ac141.jpg?1783926795",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Island card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:85177bd7-6c50-48da-b692-ae5fe7bd357c",
        "externalCardId": "85177bd7-6c50-48da-b692-ae5fe7bd357c",
        "name": "Mountain",
        "type": "Basic Land — Mountain",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Mountain"
        },
        "effect": "({T}: Add {R}.)",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:2e781bfd-f8cb-4d20-b977-4359f3a21311",
        "externalCardId": "2e781bfd-f8cb-4d20-b977-4359f3a21311",
        "name": "Forest",
        "type": "Basic Land — Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Forest"
        },
        "effect": "({T}: Add {G}.)",
        "accentColor": "#2FC27B",
        "count": 4
      },
      {
        "cardId": "mtg:1335d293-3dd2-4f13-bd2c-22181f4528ee",
        "externalCardId": "1335d293-3dd2-4f13-bd2c-22181f4528ee",
        "name": "Island",
        "type": "Basic Land — Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Island"
        },
        "effect": "({T}: Add {U}.)",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "mtg:b233b117-9369-45c1-80c5-cc857386b6be",
        "externalCardId": "b233b117-9369-45c1-80c5-cc857386b6be",
        "name": "Swamp",
        "type": "Basic Land — Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Swamp"
        },
        "effect": "({T}: Add {B}.)",
        "accentColor": "#A855F7",
        "count": 2
      },
      {
        "cardId": "mtg:09ac862f-0a51-44dd-b86f-9412b8218b13",
        "externalCardId": "09ac862f-0a51-44dd-b86f-9412b8218b13",
        "name": "Plains",
        "type": "Basic Land — Plains",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Plains"
        },
        "effect": "({T}: Add {W}.)",
        "accentColor": "#F3EFE0",
        "count": 2
      }
    ]
  },
  {
    "id": "precon-mtg-edh-atraxa",
    "name": "[Commander 100] Atraxa — Proliferate & Counters",
    "gameId": "mtg",
    "description": "100-card singleton 4-color Commander deck led by Atraxa, Praetors' Voice with +1/+1 counters, proliferate & control.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "mtg:d0d33d52-3d28-4635-b985-51e126289259",
        "externalCardId": "d0d33d52-3d28-4635-b985-51e126289259",
        "name": "Atraxa, Praetors' Voice",
        "type": "Legendary Creature — Phyrexian Angel Horror",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1783930136",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1783930136",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{G}{W}{U}{B}",
          "typeLine": "Legendary Creature — Phyrexian Angel Horror"
        },
        "effect": "Flying, vigilance, deathtouch, lifelink\nAt the beginning of your end step, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:6fb36f7b-6d31-413d-8392-ae4f8ca3c0c4",
        "externalCardId": "6fb36f7b-6d31-413d-8392-ae4f8ca3c0c4",
        "name": "Deepglow Skate",
        "type": "Creature — Fish",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/f/6fb36f7b-6d31-413d-8392-ae4f8ca3c0c4.jpg?1783906045",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/f/6fb36f7b-6d31-413d-8392-ae4f8ca3c0c4.jpg?1783906045",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{4}{U}",
          "typeLine": "Creature — Fish"
        },
        "effect": "When this creature enters, double the number of each kind of counter on any number of target permanents.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:1d58d08d-cd62-416d-8d8e-7d9c56d5c4da",
        "externalCardId": "1d58d08d-cd62-416d-8d8e-7d9c56d5c4da",
        "name": "Evolution Sage",
        "type": "Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/d/1d58d08d-cd62-416d-8d8e-7d9c56d5c4da.jpg?1783904546",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/d/1d58d08d-cd62-416d-8d8e-7d9c56d5c4da.jpg?1783904546",
        "stats": {
          "power": "3",
          "toughness": "2",
          "manaCost": "{2}{G}",
          "typeLine": "Creature — Elf Druid"
        },
        "effect": "Landfall — Whenever a land you control enters, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:3c520263-6bad-4521-ba9e-192ca8223b07",
        "externalCardId": "3c520263-6bad-4521-ba9e-192ca8223b07",
        "name": "Flux Channeler",
        "type": "Creature — Human Wizard",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/c/3c520263-6bad-4521-ba9e-192ca8223b07.jpg?1783915442",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/c/3c520263-6bad-4521-ba9e-192ca8223b07.jpg?1783915442",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{U}",
          "typeLine": "Creature — Human Wizard"
        },
        "effect": "Whenever you cast a noncreature spell, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:f10db847-6598-49a5-8f10-67afd5187d32",
        "externalCardId": "f10db847-6598-49a5-8f10-67afd5187d32",
        "name": "Thrummingbird",
        "type": "Creature — Phyrexian Bird Horror",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/1/f10db847-6598-49a5-8f10-67afd5187d32.jpg?1783906041",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/1/f10db847-6598-49a5-8f10-67afd5187d32.jpg?1783906041",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{U}",
          "typeLine": "Creature — Phyrexian Bird Horror"
        },
        "effect": "Flying\nWhenever this creature deals combat damage to a player, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:29538ff4-e28f-44d9-af23-6796edd56268",
        "externalCardId": "29538ff4-e28f-44d9-af23-6796edd56268",
        "name": "Corpsejack Menace",
        "type": "Creature — Fungus",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/9/29538ff4-e28f-44d9-af23-6796edd56268.jpg?1783934724",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/9/29538ff4-e28f-44d9-af23-6796edd56268.jpg?1783934724",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{2}{B}{G}",
          "typeLine": "Creature — Fungus"
        },
        "effect": "If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:107c8aa8-c8f8-4cbf-821b-bd2cb33354f0",
        "externalCardId": "107c8aa8-c8f8-4cbf-821b-bd2cb33354f0",
        "name": "Winding Constrictor",
        "type": "Creature — Snake",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/0/107c8aa8-c8f8-4cbf-821b-bd2cb33354f0.jpg?1783936732",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/0/107c8aa8-c8f8-4cbf-821b-bd2cb33354f0.jpg?1783936732",
        "stats": {
          "power": "2",
          "toughness": "3",
          "manaCost": "{B}{G}",
          "typeLine": "Creature — Snake"
        },
        "effect": "If one or more counters would be put on an artifact or creature you control, that many plus one of each of those kinds of counters are put on that permanent instead.\nIf you would get one or more counters, you get that many plus one of each of those kinds of counters instead.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:82c8cac8-29ce-43cc-bdb4-428c614d8545",
        "externalCardId": "82c8cac8-29ce-43cc-bdb4-428c614d8545",
        "name": "Vorel of the Hull Clade",
        "type": "Legendary Creature — Human Merfolk",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/2/82c8cac8-29ce-43cc-bdb4-428c614d8545.jpg?1783913841",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/2/82c8cac8-29ce-43cc-bdb4-428c614d8545.jpg?1783913841",
        "stats": {
          "power": "1",
          "toughness": "4",
          "manaCost": "{1}{G}{U}",
          "typeLine": "Legendary Creature — Human Merfolk"
        },
        "effect": "{G}{U}, {T}: Double the number of each kind of counter on target artifact, creature, or land.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:92613468-205e-488b-930d-11908477e9f8",
        "externalCardId": "92613468-205e-488b-930d-11908477e9f8",
        "name": "Vorinclex, Monstrous Raider",
        "type": "Legendary Creature — Phyrexian Praetor",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/2/92613468-205e-488b-930d-11908477e9f8.jpg?1783928202",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/2/92613468-205e-488b-930d-11908477e9f8.jpg?1783928202",
        "stats": {
          "power": "6",
          "toughness": "6",
          "manaCost": "{4}{G}{G}",
          "typeLine": "Legendary Creature — Phyrexian Praetor"
        },
        "effect": "Trample, haste\nIf you would put one or more counters on a permanent or player, put twice that many of each of those kinds of counters on that permanent or player instead.\nIf an opponent would put one or more counters on a permanent or player, they put half that many of each of those kinds of counters on that permanent or player instead, rounded down.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:1d21ae20-2ef5-4dc0-aced-97497e6a8025",
        "externalCardId": "1d21ae20-2ef5-4dc0-aced-97497e6a8025",
        "name": "Kalonian Hydra",
        "type": "Creature — Hydra",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/d/1d21ae20-2ef5-4dc0-aced-97497e6a8025.jpg?1783917137",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/d/1d21ae20-2ef5-4dc0-aced-97497e6a8025.jpg?1783917137",
        "stats": {
          "power": "0",
          "toughness": "0",
          "manaCost": "{3}{G}{G}",
          "typeLine": "Creature — Hydra"
        },
        "effect": "Trample\nThis creature enters with four +1/+1 counters on it.\nWhenever this creature attacks, double the number of +1/+1 counters on each creature you control.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:22be6c55-f95e-498e-b6d2-65b7ed57d2d3",
        "externalCardId": "22be6c55-f95e-498e-b6d2-65b7ed57d2d3",
        "name": "Fathom Mage",
        "type": "Creature — Human Wizard",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/2/22be6c55-f95e-498e-b6d2-65b7ed57d2d3.jpg?1783923228",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/2/22be6c55-f95e-498e-b6d2-65b7ed57d2d3.jpg?1783923228",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{2}{G}{U}",
          "typeLine": "Creature — Human Wizard"
        },
        "effect": "Evolve (Whenever a creature you control enters, if that creature has greater power or toughness than this creature, put a +1/+1 counter on this creature.)\nWhenever a +1/+1 counter is put on this creature, you may draw a card.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:6f4436d1-7c6a-4ad2-8eba-d5949f960650",
        "externalCardId": "6f4436d1-7c6a-4ad2-8eba-d5949f960650",
        "name": "Master Biomancer",
        "type": "Creature — Elf Wizard",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/f/6f4436d1-7c6a-4ad2-8eba-d5949f960650.jpg?1783912516",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/f/6f4436d1-7c6a-4ad2-8eba-d5949f960650.jpg?1783912516",
        "stats": {
          "power": "2",
          "toughness": "4",
          "manaCost": "{2}{G}{U}",
          "typeLine": "Creature — Elf Wizard"
        },
        "effect": "Each other creature you control enters with a number of additional +1/+1 counters on it equal to this creature's power and as a Mutant in addition to its other types.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:312fab72-52f7-4b65-a493-6d4359e292b1",
        "externalCardId": "312fab72-52f7-4b65-a493-6d4359e292b1",
        "name": "Crystalline Crawler",
        "type": "Artifact Creature — Construct",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/1/312fab72-52f7-4b65-a493-6d4359e292b1.jpg?1783906022",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/1/312fab72-52f7-4b65-a493-6d4359e292b1.jpg?1783906022",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{4}",
          "typeLine": "Artifact Creature — Construct"
        },
        "effect": "Converge — This creature enters with a +1/+1 counter on it for each color of mana spent to cast it.\nRemove a +1/+1 counter from this creature: Add one mana of any color.\n{T}: Put a +1/+1 counter on this creature.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:5272436e-74f0-44c4-a291-ea8ebc3f1525",
        "externalCardId": "5272436e-74f0-44c4-a291-ea8ebc3f1525",
        "name": "Walking Ballista",
        "type": "Artifact Creature — Construct",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/2/5272436e-74f0-44c4-a291-ea8ebc3f1525.jpg?1783930088",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/2/5272436e-74f0-44c4-a291-ea8ebc3f1525.jpg?1783930088",
        "stats": {
          "power": "0",
          "toughness": "0",
          "manaCost": "{X}{X}",
          "typeLine": "Artifact Creature — Construct"
        },
        "effect": "This creature enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on this creature.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:cc387ccf-f746-4855-81e5-64f5a5e0fdda",
        "externalCardId": "cc387ccf-f746-4855-81e5-64f5a5e0fdda",
        "name": "Hangarback Walker",
        "type": "Artifact Creature — Construct",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/c/cc387ccf-f746-4855-81e5-64f5a5e0fdda.jpg?1783903740",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/c/cc387ccf-f746-4855-81e5-64f5a5e0fdda.jpg?1783903740",
        "stats": {
          "power": "0",
          "toughness": "0",
          "manaCost": "{X}{X}",
          "typeLine": "Artifact Creature — Construct"
        },
        "effect": "This creature enters with X +1/+1 counters on it.\nWhen this creature dies, create a 1/1 colorless Thopter artifact creature token with flying for each +1/+1 counter on this creature.\n{1}, {T}: Put a +1/+1 counter on this creature.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:6bf721b0-2b5a-4085-b50c-89cbe7420673",
        "externalCardId": "6bf721b0-2b5a-4085-b50c-89cbe7420673",
        "name": "Ezuri, Claw of Progress",
        "type": "Legendary Creature — Phyrexian Elf Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/b/6bf721b0-2b5a-4085-b50c-89cbe7420673.jpg?1783921838",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/b/6bf721b0-2b5a-4085-b50c-89cbe7420673.jpg?1783921838",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{2}{G}{U}",
          "typeLine": "Legendary Creature — Phyrexian Elf Warrior"
        },
        "effect": "Whenever a creature you control with power 2 or less enters, you get an experience counter.\nAt the beginning of combat on your turn, put X +1/+1 counters on another target creature you control, where X is the number of experience counters you have.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:8afad106-a49b-4910-959e-228c109ea983",
        "externalCardId": "8afad106-a49b-4910-959e-228c109ea983",
        "name": "Reyhan, Last of the Abzan",
        "type": "Legendary Creature — Human Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/a/8afad106-a49b-4910-959e-228c109ea983.jpg?1783934777",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/a/8afad106-a49b-4910-959e-228c109ea983.jpg?1783934777",
        "stats": {
          "power": "0",
          "toughness": "0",
          "manaCost": "{1}{B}{G}",
          "typeLine": "Legendary Creature — Human Warrior"
        },
        "effect": "Reyhan enters with three +1/+1 counters on it.\nWhenever a creature you control dies or is put into the command zone, if it had one or more +1/+1 counters on it, you may put that many +1/+1 counters on target creature.\nPartner (You can have two commanders if both have partner.)",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:53876046-cdb8-4157-96cd-7832d3ad2549",
        "externalCardId": "53876046-cdb8-4157-96cd-7832d3ad2549",
        "name": "Shalai, Voice of Plenty",
        "type": "Legendary Creature — Angel",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/3/53876046-cdb8-4157-96cd-7832d3ad2549.jpg?1783907119",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/3/53876046-cdb8-4157-96cd-7832d3ad2549.jpg?1783907119",
        "stats": {
          "power": "3",
          "toughness": "4",
          "manaCost": "{3}{W}",
          "typeLine": "Legendary Creature — Angel"
        },
        "effect": "Flying\nYou, planeswalkers you control, and other creatures you control have hexproof.\n{4}{G}{G}: Put a +1/+1 counter on each creature you control.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:e81eddc2-8311-4618-849d-3717cdf83681",
        "externalCardId": "e81eddc2-8311-4618-849d-3717cdf83681",
        "name": "Rishkar, Peema Renegade",
        "type": "Legendary Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/8/e81eddc2-8311-4618-849d-3717cdf83681.jpg?1783908624",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/8/e81eddc2-8311-4618-849d-3717cdf83681.jpg?1783908624",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{G}",
          "typeLine": "Legendary Creature — Elf Druid"
        },
        "effect": "When Rishkar enters, put a +1/+1 counter on each of up to two target creatures.\nEach creature you control with a counter on it has \"{T}: Add {G}.\"",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:be573ae7-967a-4b98-9058-ec3ff82ff63f",
        "externalCardId": "be573ae7-967a-4b98-9058-ec3ff82ff63f",
        "name": "Gyre Sage",
        "type": "Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/e/be573ae7-967a-4b98-9058-ec3ff82ff63f.jpg?1783917142",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/e/be573ae7-967a-4b98-9058-ec3ff82ff63f.jpg?1783917142",
        "stats": {
          "power": "1",
          "toughness": "2",
          "manaCost": "{1}{G}",
          "typeLine": "Creature — Elf Druid"
        },
        "effect": "Evolve (Whenever a creature you control enters, if that creature has greater power or toughness than this creature, put a +1/+1 counter on this creature.)\n{T}: Add {G} for each +1/+1 counter on this creature.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:b3d8c95e-09b9-46d6-80e9-95adb2c2ea9d",
        "externalCardId": "b3d8c95e-09b9-46d6-80e9-95adb2c2ea9d",
        "name": "Incubation Druid",
        "type": "Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/3/b3d8c95e-09b9-46d6-80e9-95adb2c2ea9d.jpg?1783917139",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/3/b3d8c95e-09b9-46d6-80e9-95adb2c2ea9d.jpg?1783917139",
        "stats": {
          "power": "0",
          "toughness": "2",
          "manaCost": "{1}{G}",
          "typeLine": "Creature — Elf Druid"
        },
        "effect": "{T}: Add one mana of any type that a land you control could produce. If this creature has a +1/+1 counter on it, add three mana of that type instead.\n{3}{G}{G}: Adapt 3. (If this creature has no +1/+1 counters on it, put three +1/+1 counters on it.)",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:ba86688d-18f0-4b5c-a797-42bf125a6c9f",
        "externalCardId": "ba86688d-18f0-4b5c-a797-42bf125a6c9f",
        "name": "Bloom Tender",
        "type": "Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/a/ba86688d-18f0-4b5c-a797-42bf125a6c9f.jpg?1783904436",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/a/ba86688d-18f0-4b5c-a797-42bf125a6c9f.jpg?1783904436",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{G}",
          "typeLine": "Creature — Elf Druid"
        },
        "effect": "Vivid — {T}: For each color among permanents you control, add one mana of that color.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:492c2f9a-51e7-4e0f-9899-23bf43ea988b",
        "externalCardId": "492c2f9a-51e7-4e0f-9899-23bf43ea988b",
        "name": "Birds of Paradise",
        "type": "Creature — Bird",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/9/492c2f9a-51e7-4e0f-9899-23bf43ea988b.jpg?1783903230",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/9/492c2f9a-51e7-4e0f-9899-23bf43ea988b.jpg?1783903230",
        "stats": {
          "power": "0",
          "toughness": "1",
          "manaCost": "{G}",
          "typeLine": "Creature — Bird"
        },
        "effect": "Flying\n{T}: Add one mana of any color.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:400382a4-aea2-4827-b06a-1b0b3745908b",
        "externalCardId": "400382a4-aea2-4827-b06a-1b0b3745908b",
        "name": "Noble Hierarch",
        "type": "Creature — Human Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/0/400382a4-aea2-4827-b06a-1b0b3745908b.jpg?1783930143",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/0/400382a4-aea2-4827-b06a-1b0b3745908b.jpg?1783930143",
        "stats": {
          "power": "0",
          "toughness": "1",
          "manaCost": "{G}",
          "typeLine": "Creature — Human Druid"
        },
        "effect": "Exalted (Whenever a creature you control attacks alone, that creature gets +1/+1 until end of turn.)\n{T}: Add {G}, {W}, or {U}.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:39704000-65d3-4d39-849e-a3b617376bbc",
        "externalCardId": "39704000-65d3-4d39-849e-a3b617376bbc",
        "name": "Eternal Witness",
        "type": "Creature — Human Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/9/39704000-65d3-4d39-849e-a3b617376bbc.jpg?1783915632",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/9/39704000-65d3-4d39-849e-a3b617376bbc.jpg?1783915632",
        "stats": {
          "power": "2",
          "toughness": "1",
          "manaCost": "{1}{G}{G}",
          "typeLine": "Creature — Human Shaman"
        },
        "effect": "When this creature enters, you may return target card from your graveyard to your hand.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:2d389264-e2d2-4589-9636-faa11fe46710",
        "externalCardId": "2d389264-e2d2-4589-9636-faa11fe46710",
        "name": "Tekuthal, Inquiry Dominus",
        "type": "Legendary Creature — Phyrexian Horror",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/d/2d389264-e2d2-4589-9636-faa11fe46710.jpg?1783906040",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/d/2d389264-e2d2-4589-9636-faa11fe46710.jpg?1783906040",
        "stats": {
          "power": "3",
          "toughness": "5",
          "manaCost": "{2}{U}{U}",
          "typeLine": "Legendary Creature — Phyrexian Horror"
        },
        "effect": "Flying\nIf you would proliferate, proliferate twice instead.\n{1}{U/P}{U/P}, Remove three counters from among other artifacts, creatures, and planeswalkers you control: Put an indestructible counter on Tekuthal. ({U/P} can be paid with either {U} or 2 life.)",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:0be4e5f6-a1fc-4a91-aafe-f963878cd1b3",
        "externalCardId": "0be4e5f6-a1fc-4a91-aafe-f963878cd1b3",
        "name": "Kami of Whispered Hopes",
        "type": "Creature — Spirit",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/b/0be4e5f6-a1fc-4a91-aafe-f963878cd1b3.jpg?1783903765",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/b/0be4e5f6-a1fc-4a91-aafe-f963878cd1b3.jpg?1783903765",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{2}{G}",
          "typeLine": "Creature — Spirit"
        },
        "effect": "If one or more +1/+1 counters would be put on a permanent you control, that many plus one +1/+1 counters are put on that permanent instead.\n{T}: Add X mana of any one color, where X is this creature's power.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:f3537373-ef54-4578-9d05-6216420ee349",
        "externalCardId": "f3537373-ef54-4578-9d05-6216420ee349",
        "name": "Esper Sentinel",
        "type": "Artifact Creature — Human Soldier",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/3/f3537373-ef54-4578-9d05-6216420ee349.jpg?1783926893",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/3/f3537373-ef54-4578-9d05-6216420ee349.jpg?1783926893",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{W}",
          "typeLine": "Artifact Creature — Human Soldier"
        },
        "effect": "Whenever an opponent casts their first noncreature spell each turn, draw a card unless that player pays {X}, where X is this creature's power.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:8ee443cc-e17a-493b-9c93-1f9e141a30e4",
        "externalCardId": "8ee443cc-e17a-493b-9c93-1f9e141a30e4",
        "name": "Sol Ring",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/e/8ee443cc-e17a-493b-9c93-1f9e141a30e4.jpg?1789644446",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/e/8ee443cc-e17a-493b-9c93-1f9e141a30e4.jpg?1789644446",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add {C}{C}.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:c6b6117c-faab-4bbb-b851-07bd8061ef03",
        "externalCardId": "c6b6117c-faab-4bbb-b851-07bd8061ef03",
        "name": "Arcane Signet",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/6/c6b6117c-faab-4bbb-b851-07bd8061ef03.jpg?1789644435",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/6/c6b6117c-faab-4bbb-b851-07bd8061ef03.jpg?1789644435",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add one mana of any color in your commander's color identity.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:15175742-11ae-4819-a5bd-412084b0b686",
        "externalCardId": "15175742-11ae-4819-a5bd-412084b0b686",
        "name": "Astral Cornucopia",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/5/15175742-11ae-4819-a5bd-412084b0b686.jpg?1783903744",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/5/15175742-11ae-4819-a5bd-412084b0b686.jpg?1783903744",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{X}{X}{X}",
          "typeLine": "Artifact"
        },
        "effect": "This artifact enters with X charge counters on it.\n{T}: Choose a color. Add one mana of that color for each charge counter on this artifact.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:e4ed0052-d6dd-4f69-8313-10863baefac9",
        "externalCardId": "e4ed0052-d6dd-4f69-8313-10863baefac9",
        "name": "Everflowing Chalice",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/4/e4ed0052-d6dd-4f69-8313-10863baefac9.jpg?1783906021",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/4/e4ed0052-d6dd-4f69-8313-10863baefac9.jpg?1783906021",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{0}",
          "typeLine": "Artifact"
        },
        "effect": "Multikicker {2} (You may pay an additional {2} any number of times as you cast this spell.)\nThis artifact enters with a charge counter on it for each time it was kicked.\n{T}: Add {C} for each charge counter on this artifact.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:9341ed06-53db-4604-b60a-3ea9129afbc2",
        "externalCardId": "9341ed06-53db-4604-b60a-3ea9129afbc2",
        "name": "The Ozolith",
        "type": "Legendary Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/3/9341ed06-53db-4604-b60a-3ea9129afbc2.jpg?1783931006",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/3/9341ed06-53db-4604-b60a-3ea9129afbc2.jpg?1783931006",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}",
          "typeLine": "Legendary Artifact"
        },
        "effect": "Whenever a creature you control leaves the battlefield, if it had counters on it, put those counters on The Ozolith.\nAt the beginning of combat on your turn, if The Ozolith has counters on it, you may move all counters from The Ozolith onto target creature.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:dce72636-08e4-484e-ad81-4d1597a31ffb",
        "externalCardId": "dce72636-08e4-484e-ad81-4d1597a31ffb",
        "name": "Contagion Engine",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/c/dce72636-08e4-484e-ad81-4d1597a31ffb.jpg?1783941712",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/c/dce72636-08e4-484e-ad81-4d1597a31ffb.jpg?1783941712",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{6}",
          "typeLine": "Artifact"
        },
        "effect": "When this artifact enters, put a -1/-1 counter on each creature target player controls.\n{4}, {T}: Proliferate twice. (Choose any number of permanents and/or players, then give each another counter of each kind already there. Then do it again.)",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:08005be9-fbf4-43e6-a742-b1fb8196c4a5",
        "externalCardId": "08005be9-fbf4-43e6-a742-b1fb8196c4a5",
        "name": "Lightning Greaves",
        "type": "Artifact — Equipment",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/8/08005be9-fbf4-43e6-a742-b1fb8196c4a5.jpg?1783903738",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/8/08005be9-fbf4-43e6-a742-b1fb8196c4a5.jpg?1783903738",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact — Equipment"
        },
        "effect": "Equipped creature has haste and shroud. (It can't be the target of spells or abilities.)\nEquip {0}",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:f2c4f80e-84a0-463b-82c3-5c6503809351",
        "externalCardId": "f2c4f80e-84a0-463b-82c3-5c6503809351",
        "name": "Doubling Season",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/2/f2c4f80e-84a0-463b-82c3-5c6503809351.jpg?1783909062",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/2/f2c4f80e-84a0-463b-82c3-5c6503809351.jpg?1783909062",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{4}{G}",
          "typeLine": "Enchantment"
        },
        "effect": "If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:c0f1a736-8b12-4f58-a031-bf1733f65c51",
        "externalCardId": "c0f1a736-8b12-4f58-a031-bf1733f65c51",
        "name": "Branching Evolution",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/0/c0f1a736-8b12-4f58-a031-bf1733f65c51.jpg?1783911212",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/0/c0f1a736-8b12-4f58-a031-bf1733f65c51.jpg?1783911212",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Enchantment"
        },
        "effect": "If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on that creature instead.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:99cfd1a8-49fd-4cc0-96f2-f9f159ce5d55",
        "externalCardId": "99cfd1a8-49fd-4cc0-96f2-f9f159ce5d55",
        "name": "Hardened Scales",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/9/99cfd1a8-49fd-4cc0-96f2-f9f159ce5d55.jpg?1783903765",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/9/99cfd1a8-49fd-4cc0-96f2-f9f159ce5d55.jpg?1783903765",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{G}",
          "typeLine": "Enchantment"
        },
        "effect": "If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:40441345-23ca-47e4-b349-bd13d986e41e",
        "externalCardId": "40441345-23ca-47e4-b349-bd13d986e41e",
        "name": "Inexorable Tide",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/0/40441345-23ca-47e4-b349-bd13d986e41e.jpg?1783938420",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/0/40441345-23ca-47e4-b349-bd13d986e41e.jpg?1783938420",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{U}{U}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever you cast a spell, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:5296e353-2efc-4d72-a877-7957eff630b9",
        "externalCardId": "5296e353-2efc-4d72-a877-7957eff630b9",
        "name": "Cathars' Crusade",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/2/5296e353-2efc-4d72-a877-7957eff630b9.jpg?1783908185",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/2/5296e353-2efc-4d72-a877-7957eff630b9.jpg?1783908185",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{W}{W}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever a creature you control enters, put a +1/+1 counter on each creature you control.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:9f37c5b6-a59c-45cd-9a99-e9357fe9ea1b",
        "externalCardId": "9f37c5b6-a59c-45cd-9a99-e9357fe9ea1b",
        "name": "Rhystic Study",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/f/9f37c5b6-a59c-45cd-9a99-e9357fe9ea1b.jpg?1783919146",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/f/9f37c5b6-a59c-45cd-9a99-e9357fe9ea1b.jpg?1783919146",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{U}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:861b5889-0183-4bee-afeb-a4b2aa700a8e",
        "externalCardId": "861b5889-0183-4bee-afeb-a4b2aa700a8e",
        "name": "Smothering Tithe",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/6/861b5889-0183-4bee-afeb-a4b2aa700a8e.jpg?1797249405",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/6/861b5889-0183-4bee-afeb-a4b2aa700a8e.jpg?1797249405",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{W}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever an opponent draws a card, that player may pay {2}. If the player doesn't, you create a Treasure token. (It's an artifact with \"{T}, Sacrifice this token: Add one mana of any color.\")",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:6ada256f-2e55-4c1f-b4d3-d7b10b498956",
        "externalCardId": "6ada256f-2e55-4c1f-b4d3-d7b10b498956",
        "name": "Sylvan Library",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/a/6ada256f-2e55-4c1f-b4d3-d7b10b498956.jpg?1783918436",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/a/6ada256f-2e55-4c1f-b4d3-d7b10b498956.jpg?1783918436",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Enchantment"
        },
        "effect": "At the beginning of your draw step, you may draw two additional cards. If you do, choose two cards in your hand drawn this turn. For each of those cards, pay 4 life or put the card on top of your library.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:fec1ffcd-84d3-44b3-b1d5-b33a4fee348a",
        "externalCardId": "fec1ffcd-84d3-44b3-b1d5-b33a4fee348a",
        "name": "Simic Ascendancy",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/e/fec1ffcd-84d3-44b3-b1d5-b33a4fee348a.jpg?1783913844",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/e/fec1ffcd-84d3-44b3-b1d5-b33a4fee348a.jpg?1783913844",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{G}{U}",
          "typeLine": "Enchantment"
        },
        "effect": "{1}{G}{U}: Put a +1/+1 counter on target creature you control.\nWhenever one or more +1/+1 counters are put on a creature you control, put that many growth counters on this enchantment.\nAt the beginning of your upkeep, if this enchantment has twenty or more growth counters on it, you win the game.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:3462a3d0-5552-49fa-9eb7-100960c55891",
        "externalCardId": "3462a3d0-5552-49fa-9eb7-100960c55891",
        "name": "Oko, Thief of Crowns",
        "type": "Legendary Planeswalker — Oko",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/4/3462a3d0-5552-49fa-9eb7-100960c55891.jpg?1791803810",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/4/3462a3d0-5552-49fa-9eb7-100960c55891.jpg?1791803810",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}{U}",
          "typeLine": "Legendary Planeswalker — Oko"
        },
        "effect": "+2: Create a Food token. (It's an artifact with \"{2}, {T}, Sacrifice this token: You gain 3 life.\")\n+1: Target artifact or creature loses all abilities and becomes a green Elk creature with base power and toughness 3/3.\n−5: Exchange control of target artifact or creature you control and target creature an opponent controls with power 3 or less.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:5d10b752-d9cb-419d-a5c4-d4ee1acb655e",
        "externalCardId": "5d10b752-d9cb-419d-a5c4-d4ee1acb655e",
        "name": "Teferi, Hero of Dominaria",
        "type": "Legendary Planeswalker — Teferi",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/d/5d10b752-d9cb-419d-a5c4-d4ee1acb655e.jpg?1783934963",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/d/5d10b752-d9cb-419d-a5c4-d4ee1acb655e.jpg?1783934963",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{W}{U}",
          "typeLine": "Legendary Planeswalker — Teferi"
        },
        "effect": "+1: Draw a card. At the beginning of the next end step, untap up to two lands.\n−3: Put target nonland permanent into its owner's library third from the top.\n−8: You get an emblem with \"Whenever you draw a card, exile target permanent an opponent controls.\"",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:4a30bcfa-6f95-450f-aea7-885983d7c6a5",
        "externalCardId": "4a30bcfa-6f95-450f-aea7-885983d7c6a5",
        "name": "Ajani, Mentor of Heroes",
        "type": "Legendary Planeswalker — Ajani",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/a/4a30bcfa-6f95-450f-aea7-885983d7c6a5.jpg?1783939407",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/a/4a30bcfa-6f95-450f-aea7-885983d7c6a5.jpg?1783939407",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{G}{W}",
          "typeLine": "Legendary Planeswalker — Ajani"
        },
        "effect": "+1: Distribute three +1/+1 counters among one, two, or three target creatures you control.\n+1: Look at the top four cards of your library. You may reveal an Aura, creature, or planeswalker card from among them and put it into your hand. Put the rest on the bottom of your library in any order.\n−8: You gain 100 life.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:576ba8db-fad9-4c48-96be-a8a7e5f43039",
        "externalCardId": "576ba8db-fad9-4c48-96be-a8a7e5f43039",
        "name": "Tamiyo, Field Researcher",
        "type": "Legendary Planeswalker — Tamiyo",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/7/576ba8db-fad9-4c48-96be-a8a7e5f43039.jpg?1783908070",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/7/576ba8db-fad9-4c48-96be-a8a7e5f43039.jpg?1783908070",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}{W}{U}",
          "typeLine": "Legendary Planeswalker — Tamiyo"
        },
        "effect": "+1: Choose up to two target creatures. Until your next turn, whenever either of those creatures deals combat damage, you draw a card.\n−2: Tap up to two target nonland permanents. They don't untap during their controller's next untap step.\n−7: Draw three cards. You get an emblem with \"You may cast spells from your hand without paying their mana costs.\"",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:9f1fa1c5-ff87-4bbc-89aa-dbebc91eada0",
        "externalCardId": "9f1fa1c5-ff87-4bbc-89aa-dbebc91eada0",
        "name": "Vraska, Betrayal's Sting",
        "type": "Legendary Planeswalker — Vraska",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/f/9f1fa1c5-ff87-4bbc-89aa-dbebc91eada0.jpg?1783904555",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/f/9f1fa1c5-ff87-4bbc-89aa-dbebc91eada0.jpg?1783904555",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{4}{B}{B/P}",
          "typeLine": "Legendary Planeswalker — Vraska"
        },
        "effect": "Compleated ({B/P} can be paid with {B} or 2 life. If life was paid, this planeswalker enters with two fewer loyalty counters.)\n0: You draw a card and lose 1 life. Proliferate.\n−2: Target creature becomes a Treasure artifact with \"{T}, Sacrifice this artifact: Add one mana of any color\" and loses all other card types and abilities.\n−9: If target player has fewer than nine poison counters, they get a number of poison counters equal to the difference.",
        "accentColor": "#A855F7",
        "count": 1
      },
      {
        "cardId": "mtg:e60deb92-f7dd-4f4e-9036-e47dd586f985",
        "externalCardId": "e60deb92-f7dd-4f4e-9036-e47dd586f985",
        "name": "Cultivate",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/6/e60deb92-f7dd-4f4e-9036-e47dd586f985.jpg?1783903229",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/6/e60deb92-f7dd-4f4e-9036-e47dd586f985.jpg?1783903229",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:90c423cc-1264-4067-9c50-e7c88c68ef2d",
        "externalCardId": "90c423cc-1264-4067-9c50-e7c88c68ef2d",
        "name": "Kodama's Reach",
        "type": "Sorcery — Arcane",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/0/90c423cc-1264-4067-9c50-e7c88c68ef2d.jpg?1783904544",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/0/90c423cc-1264-4067-9c50-e7c88c68ef2d.jpg?1783904544",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{G}",
          "typeLine": "Sorcery — Arcane"
        },
        "effect": "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:c1aac0f5-1d01-4673-b8d3-878d9a1d423c",
        "externalCardId": "c1aac0f5-1d01-4673-b8d3-878d9a1d423c",
        "name": "Farseek",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/1/c1aac0f5-1d01-4673-b8d3-878d9a1d423c.jpg?1783903231",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/1/c1aac0f5-1d01-4673-b8d3-878d9a1d423c.jpg?1783903231",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:7afc4a15-5ff8-457a-aa62-803b2d78d912",
        "externalCardId": "7afc4a15-5ff8-457a-aa62-803b2d78d912",
        "name": "Nature's Lore",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/a/7afc4a15-5ff8-457a-aa62-803b2d78d912.jpg?1783903228",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/a/7afc4a15-5ff8-457a-aa62-803b2d78d912.jpg?1783903228",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Sorcery"
        },
        "effect": "Search your library for a Forest card, put that card onto the battlefield, then shuffle.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:29ad5bb3-927d-41d0-a000-3826ea117e52",
        "externalCardId": "29ad5bb3-927d-41d0-a000-3826ea117e52",
        "name": "Tezzeret's Gambit",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/9/29ad5bb3-927d-41d0-a000-3826ea117e52.jpg?1783906052",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/9/29ad5bb3-927d-41d0-a000-3826ea117e52.jpg?1783906052",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{U/P}",
          "typeLine": "Sorcery"
        },
        "effect": "({U/P} can be paid with either {U} or 2 life.)\nDraw two cards, then proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:8e30deb6-9e1f-4545-ae30-c30ba6c7b3a0",
        "externalCardId": "8e30deb6-9e1f-4545-ae30-c30ba6c7b3a0",
        "name": "Contentious Plan",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/e/8e30deb6-9e1f-4545-ae30-c30ba6c7b3a0.jpg?1783933466",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/e/8e30deb6-9e1f-4545-ae30-c30ba6c7b3a0.jpg?1783933466",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{U}",
          "typeLine": "Sorcery"
        },
        "effect": "Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)\nDraw a card.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:8b817b17-27cf-4f6b-baf2-4c4dbb3e71d1",
        "externalCardId": "8b817b17-27cf-4f6b-baf2-4c4dbb3e71d1",
        "name": "Experimental Augury",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/b/8b817b17-27cf-4f6b-baf2-4c4dbb3e71d1.jpg?1783906043",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/b/8b817b17-27cf-4f6b-baf2-4c4dbb3e71d1.jpg?1783906043",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{U}",
          "typeLine": "Instant"
        },
        "effect": "Look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order. Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:f7e12477-d59f-442b-a678-1be746d0b7be",
        "externalCardId": "f7e12477-d59f-442b-a678-1be746d0b7be",
        "name": "Swords to Plowshares",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{W}",
          "typeLine": "Instant"
        },
        "effect": "Exile target creature. Its controller gains life equal to its power.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:22e08a78-55b7-46b0-bd1a-a51548fc1861",
        "externalCardId": "22e08a78-55b7-46b0-bd1a-a51548fc1861",
        "name": "Path to Exile",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/2/22e08a78-55b7-46b0-bd1a-a51548fc1861.jpg?1789599789",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/2/22e08a78-55b7-46b0-bd1a-a51548fc1861.jpg?1789599789",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{W}",
          "typeLine": "Instant"
        },
        "effect": "Exile target creature. Its controller may search their library for a basic land card, put that card onto the battlefield tapped, then shuffle.",
        "accentColor": "#F3EFE0",
        "count": 1
      },
      {
        "cardId": "mtg:aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03",
        "externalCardId": "aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03",
        "name": "Assassin's Trophy",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/a/aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03.jpg?1783903757",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/a/aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03.jpg?1783903757",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{B}{G}",
          "typeLine": "Instant"
        },
        "effect": "Destroy target permanent an opponent controls. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:407183c6-c962-4f8c-867e-abc309b6c573",
        "externalCardId": "407183c6-c962-4f8c-867e-abc309b6c573",
        "name": "Anguished Unmaking",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/0/407183c6-c962-4f8c-867e-abc309b6c573.jpg?1783903759",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/0/407183c6-c962-4f8c-867e-abc309b6c573.jpg?1783903759",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{W}{B}",
          "typeLine": "Instant"
        },
        "effect": "Exile target nonland permanent. You lose 3 life.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "externalCardId": "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "name": "Counterspell",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg?1783909630",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg?1783909630",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{U}{U}",
          "typeLine": "Instant"
        },
        "effect": "Counter target spell.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:83d0b761-d694-4232-9f40-5bd8c82a05f1",
        "externalCardId": "83d0b761-d694-4232-9f40-5bd8c82a05f1",
        "name": "Swan Song",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/3/83d0b761-d694-4232-9f40-5bd8c82a05f1.jpg?1783906053",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/3/83d0b761-d694-4232-9f40-5bd8c82a05f1.jpg?1783906053",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{U}",
          "typeLine": "Instant"
        },
        "effect": "Counter target enchantment, instant, or sorcery spell. Its controller creates a 2/2 blue Bird creature token with flying.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:e32c67d1-187f-40df-b3b3-6036f5c92834",
        "externalCardId": "e32c67d1-187f-40df-b3b3-6036f5c92834",
        "name": "Heroic Intervention",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/3/e32c67d1-187f-40df-b3b3-6036f5c92834.jpg?1783915629",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/3/e32c67d1-187f-40df-b3b3-6036f5c92834.jpg?1783915629",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{G}",
          "typeLine": "Instant"
        },
        "effect": "Permanents you control gain hexproof and indestructible until end of turn.",
        "accentColor": "#2FC27B",
        "count": 1
      },
      {
        "cardId": "mtg:dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe",
        "externalCardId": "dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe",
        "name": "Cyclonic Rift",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/f/dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe.jpg?1783913339",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/f/dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe.jpg?1783913339",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{U}",
          "typeLine": "Instant"
        },
        "effect": "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U} (You may cast this spell for its overload cost. If you do, change \"target\" in its text to \"each.\")",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "mtg:3892f1c5-937e-4ef4-b6f9-e0c0ded070d0",
        "externalCardId": "3892f1c5-937e-4ef4-b6f9-e0c0ded070d0",
        "name": "Supreme Verdict",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/8/3892f1c5-937e-4ef4-b6f9-e0c0ded070d0.jpg?1783912514",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/8/3892f1c5-937e-4ef4-b6f9-e0c0ded070d0.jpg?1783912514",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{W}{W}{U}",
          "typeLine": "Sorcery"
        },
        "effect": "This spell can't be countered.\nDestroy all creatures.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:1ac6cb62-45da-4e9a-84c6-09e6eacf0664",
        "externalCardId": "1ac6cb62-45da-4e9a-84c6-09e6eacf0664",
        "name": "Command Tower",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/a/1ac6cb62-45da-4e9a-84c6-09e6eacf0664.jpg?1789644465",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/a/1ac6cb62-45da-4e9a-84c6-09e6eacf0664.jpg?1789644465",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add one mana of any color in your commander's color identity.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:cc14b1ee-5def-42df-8ef6-0d91dba39e3a",
        "externalCardId": "cc14b1ee-5def-42df-8ef6-0d91dba39e3a",
        "name": "Exotic Orchard",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/c/cc14b1ee-5def-42df-8ef6-0d91dba39e3a.jpg?1789599911",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/c/cc14b1ee-5def-42df-8ef6-0d91dba39e3a.jpg?1789599911",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add one mana of any color that a land an opponent controls could produce.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:22017ec2-3552-4865-af76-dba042b141f5",
        "externalCardId": "22017ec2-3552-4865-af76-dba042b141f5",
        "name": "Karn's Bastion",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/2/22017ec2-3552-4865-af76-dba042b141f5.jpg?1783906011",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/2/22017ec2-3552-4865-af76-dba042b141f5.jpg?1783906011",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add {C}.\n{4}, {T}: Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:ce46c4e2-a515-41d7-8d70-d20cf4925996",
        "externalCardId": "ce46c4e2-a515-41d7-8d70-d20cf4925996",
        "name": "Gavony Township",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/e/ce46c4e2-a515-41d7-8d70-d20cf4925996.jpg?1783917097",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/e/ce46c4e2-a515-41d7-8d70-d20cf4925996.jpg?1783917097",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}: Add {C}.\n{2}{G}{W}, {T}: Put a +1/+1 counter on each creature you control.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:e2a27742-08c1-4153-af7f-25a7a98f585e",
        "externalCardId": "e2a27742-08c1-4153-af7f-25a7a98f585e",
        "name": "Reliquary Tower",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/2/e2a27742-08c1-4153-af7f-25a7a98f585e.jpg?1783903721",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/2/e2a27742-08c1-4153-af7f-25a7a98f585e.jpg?1783903721",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "You have no maximum hand size.\n{T}: Add {C}.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:63e4dc07-c742-41bd-8301-861637908fd1",
        "externalCardId": "63e4dc07-c742-41bd-8301-861637908fd1",
        "name": "Breeding Pool",
        "type": "Land — Forest Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/3/63e4dc07-c742-41bd-8301-861637908fd1.jpg?1784036820",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/3/63e4dc07-c742-41bd-8301-861637908fd1.jpg?1784036820",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Forest Island"
        },
        "effect": "({T}: Add {G} or {U}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:b7285986-7e08-4969-86ef-452dc5bfdd9f",
        "externalCardId": "b7285986-7e08-4969-86ef-452dc5bfdd9f",
        "name": "Hallowed Fountain",
        "type": "Land — Plains Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/7/b7285986-7e08-4969-86ef-452dc5bfdd9f.jpg?1784036830",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/7/b7285986-7e08-4969-86ef-452dc5bfdd9f.jpg?1784036830",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Plains Island"
        },
        "effect": "({T}: Add {W} or {U}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:b9b0589d-f327-46a7-8bac-06b7654c547a",
        "externalCardId": "b9b0589d-f327-46a7-8bac-06b7654c547a",
        "name": "Temple Garden",
        "type": "Land — Forest Plains",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/9/b9b0589d-f327-46a7-8bac-06b7654c547a.jpg?1784036854",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/9/b9b0589d-f327-46a7-8bac-06b7654c547a.jpg?1784036854",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Forest Plains"
        },
        "effect": "({T}: Add {G} or {W}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:5525d6a6-e532-4047-9da4-bfae7927fecc",
        "externalCardId": "5525d6a6-e532-4047-9da4-bfae7927fecc",
        "name": "Watery Grave",
        "type": "Land — Island Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/5/5525d6a6-e532-4047-9da4-bfae7927fecc.jpg?1784036860",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/5/5525d6a6-e532-4047-9da4-bfae7927fecc.jpg?1784036860",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Island Swamp"
        },
        "effect": "({T}: Add {U} or {B}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6",
        "externalCardId": "8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6",
        "name": "Godless Shrine",
        "type": "Land — Plains Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/f/8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6.jpg?1784036826",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/f/8fbd1ae0-3d4c-492a-a1ea-85a95fa3d7b6.jpg?1784036826",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Plains Swamp"
        },
        "effect": "({T}: Add {W} or {B}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd",
        "externalCardId": "ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd",
        "name": "Overgrown Tomb",
        "type": "Land — Swamp Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/d/ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd.jpg?1793894789",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/d/ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd.jpg?1793894789",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Swamp Forest"
        },
        "effect": "({T}: Add {B} or {G}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:88231c0d-0cc8-44ec-bf95-81d1710ac141",
        "externalCardId": "88231c0d-0cc8-44ec-bf95-81d1710ac141",
        "name": "Misty Rainforest",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/8/88231c0d-0cc8-44ec-bf95-81d1710ac141.jpg?1783926795",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/8/88231c0d-0cc8-44ec-bf95-81d1710ac141.jpg?1783926795",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Island card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:bd1d13f7-fd38-4f0b-a8e0-1eac78668117",
        "externalCardId": "bd1d13f7-fd38-4f0b-a8e0-1eac78668117",
        "name": "Windswept Heath",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/d/bd1d13f7-fd38-4f0b-a8e0-1eac78668117.jpg?1783911233",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/d/bd1d13f7-fd38-4f0b-a8e0-1eac78668117.jpg?1783911233",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Plains card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:8f85e12c-196b-4459-b81f-0c9c854e9f57",
        "externalCardId": "8f85e12c-196b-4459-b81f-0c9c854e9f57",
        "name": "Flooded Strand",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/f/8f85e12c-196b-4459-b81f-0c9c854e9f57.jpg?1783911240",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/f/8f85e12c-196b-4459-b81f-0c9c854e9f57.jpg?1783911240",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Plains or Island card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:6e288374-2b71-4ace-b1d2-a19fee6cb4af",
        "externalCardId": "6e288374-2b71-4ace-b1d2-a19fee6cb4af",
        "name": "Polluted Delta",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/e/6e288374-2b71-4ace-b1d2-a19fee6cb4af.jpg?1783911240",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/e/6e288374-2b71-4ace-b1d2-a19fee6cb4af.jpg?1783911240",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for an Island or Swamp card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:94c229ea-90da-4aa0-bfda-b162fb3b5b8b",
        "externalCardId": "94c229ea-90da-4aa0-bfda-b162fb3b5b8b",
        "name": "Verdant Catacombs",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/4/94c229ea-90da-4aa0-bfda-b162fb3b5b8b.jpg?1783926791",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/4/94c229ea-90da-4aa0-bfda-b162fb3b5b8b.jpg?1783926791",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Swamp or Forest card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:9db3ba6d-eb7f-4f5b-9a3b-c6239c3baa42",
        "externalCardId": "9db3ba6d-eb7f-4f5b-9a3b-c6239c3baa42",
        "name": "Marsh Flats",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/d/9db3ba6d-eb7f-4f5b-9a3b-c6239c3baa42.jpg?1783926796",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/d/9db3ba6d-eb7f-4f5b-9a3b-c6239c3baa42.jpg?1783926796",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "{T}, Pay 1 life, Sacrifice this land: Search your library for a Plains or Swamp card, put it onto the battlefield, then shuffle.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:2b74bb81-fb9a-40e5-a941-e517430b52f5",
        "externalCardId": "2b74bb81-fb9a-40e5-a941-e517430b52f5",
        "name": "Indatha Triome",
        "type": "Land — Plains Swamp Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/b/2b74bb81-fb9a-40e5-a941-e517430b52f5.jpg?1783931001",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/b/2b74bb81-fb9a-40e5-a941-e517430b52f5.jpg?1783931001",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Plains Swamp Forest"
        },
        "effect": "({T}: Add {W}, {B}, or {G}.)\nThis land enters tapped.\nCycling {3} ({3}, Discard this card: Draw a card.)",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:cc520518-2063-4b57-a0d4-10cf62a7175e",
        "externalCardId": "cc520518-2063-4b57-a0d4-10cf62a7175e",
        "name": "Zagoth Triome",
        "type": "Land — Swamp Forest Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/c/cc520518-2063-4b57-a0d4-10cf62a7175e.jpg?1783930997",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/c/cc520518-2063-4b57-a0d4-10cf62a7175e.jpg?1783930997",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Swamp Forest Island"
        },
        "effect": "({T}: Add {B}, {G}, or {U}.)\nThis land enters tapped.\nCycling {3} ({3}, Discard this card: Draw a card.)",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:7363f1fb-9af3-4212-921f-d59533faf0e5",
        "externalCardId": "7363f1fb-9af3-4212-921f-d59533faf0e5",
        "name": "Spara's Headquarters",
        "type": "Land — Forest Plains Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/3/7363f1fb-9af3-4212-921f-d59533faf0e5.jpg?1783923052",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/3/7363f1fb-9af3-4212-921f-d59533faf0e5.jpg?1783923052",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Forest Plains Island"
        },
        "effect": "({T}: Add {G}, {W}, or {U}.)\nThis land enters tapped.\nCycling {3} ({3}, Discard this card: Draw a card.)",
        "accentColor": "#E5A93B",
        "count": 1
      },
      {
        "cardId": "mtg:2e781bfd-f8cb-4d20-b977-4359f3a21311",
        "externalCardId": "2e781bfd-f8cb-4d20-b977-4359f3a21311",
        "name": "Forest",
        "type": "Basic Land — Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Forest"
        },
        "effect": "({T}: Add {G}.)",
        "accentColor": "#2FC27B",
        "count": 5
      },
      {
        "cardId": "mtg:1335d293-3dd2-4f13-bd2c-22181f4528ee",
        "externalCardId": "1335d293-3dd2-4f13-bd2c-22181f4528ee",
        "name": "Island",
        "type": "Basic Land — Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Island"
        },
        "effect": "({T}: Add {U}.)",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "mtg:09ac862f-0a51-44dd-b86f-9412b8218b13",
        "externalCardId": "09ac862f-0a51-44dd-b86f-9412b8218b13",
        "name": "Plains",
        "type": "Basic Land — Plains",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Plains"
        },
        "effect": "({T}: Add {W}.)",
        "accentColor": "#F3EFE0",
        "count": 3
      },
      {
        "cardId": "mtg:b233b117-9369-45c1-80c5-cc857386b6be",
        "externalCardId": "b233b117-9369-45c1-80c5-cc857386b6be",
        "name": "Swamp",
        "type": "Basic Land — Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Swamp"
        },
        "effect": "({T}: Add {B}.)",
        "accentColor": "#A855F7",
        "count": 3
      }
    ]
  },
  {
    "id": "precon-mtg-edh-krenko",
    "name": "[Commander 100] Krenko — Goblin Swarm",
    "gameId": "mtg",
    "description": "100-card singleton Mono-Red Commander deck led by Krenko, Mob Boss with goblin lords, haste enablers & Impact Tremors.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "mtg:824b2d73-2151-4e5e-9f05-8f63e2bdcaa9",
        "externalCardId": "824b2d73-2151-4e5e-9f05-8f63e2bdcaa9",
        "name": "Krenko, Mob Boss",
        "type": "Legendary Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/2/824b2d73-2151-4e5e-9f05-8f63e2bdcaa9.jpg?1783909065",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/2/824b2d73-2151-4e5e-9f05-8f63e2bdcaa9.jpg?1783909065",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{2}{R}{R}",
          "typeLine": "Legendary Creature — Goblin Warrior"
        },
        "effect": "{T}: Create X 1/1 red Goblin creature tokens, where X is the number of Goblins you control.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:0c7d8714-a0ef-4ae8-909b-60f3319c646c",
        "externalCardId": "0c7d8714-a0ef-4ae8-909b-60f3319c646c",
        "name": "Krenko, Tin Street Kingpin",
        "type": "Legendary Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/c/0c7d8714-a0ef-4ae8-909b-60f3319c646c.jpg?1783908678",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/c/0c7d8714-a0ef-4ae8-909b-60f3319c646c.jpg?1783908678",
        "stats": {
          "power": "1",
          "toughness": "2",
          "manaCost": "{2}{R}",
          "typeLine": "Legendary Creature — Goblin"
        },
        "effect": "Whenever Krenko attacks, put a +1/+1 counter on it, then create a number of 1/1 red Goblin creature tokens equal to Krenko's power.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:89fcc35b-76fa-4408-8620-a1e11b2caf1f",
        "externalCardId": "89fcc35b-76fa-4408-8620-a1e11b2caf1f",
        "name": "Goblin Chieftain",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/9/89fcc35b-76fa-4408-8620-a1e11b2caf1f.jpg?1783930390",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/9/89fcc35b-76fa-4408-8620-a1e11b2caf1f.jpg?1783930390",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{R}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Haste (This creature can attack and {T} as soon as it comes under your control.)\nOther Goblin creatures you control get +1/+1 and have haste.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:4b266935-25ea-49c5-a1da-57c22a4362fd",
        "externalCardId": "4b266935-25ea-49c5-a1da-57c22a4362fd",
        "name": "Goblin King",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/b/4b266935-25ea-49c5-a1da-57c22a4362fd.jpg?1783943019",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/b/4b266935-25ea-49c5-a1da-57c22a4362fd.jpg?1783943019",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{R}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Other Goblins get +1/+1 and have mountainwalk.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:5bac033c-dc4e-40a0-b103-4892e4b50249",
        "externalCardId": "5bac033c-dc4e-40a0-b103-4892e4b50249",
        "name": "Goblin Warchief",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/b/5bac033c-dc4e-40a0-b103-4892e4b50249.jpg?1783934992",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/b/5bac033c-dc4e-40a0-b103-4892e4b50249.jpg?1783934992",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{R}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Goblin spells you cast cost {1} less to cast.\nGoblins you control have haste.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:2bc69988-3c2d-4b76-a8c0-05926b9bbd08",
        "externalCardId": "2bc69988-3c2d-4b76-a8c0-05926b9bbd08",
        "name": "Goblin Trashmaster",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/b/2bc69988-3c2d-4b76-a8c0-05926b9bbd08.jpg?1783934551",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/b/2bc69988-3c2d-4b76-a8c0-05926b9bbd08.jpg?1783934551",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{2}{R}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Other Goblins you control get +1/+1.\nSacrifice a Goblin: Destroy target artifact.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:8ee0fdd4-1fb5-4160-b408-2c51ef4f85d0",
        "externalCardId": "8ee0fdd4-1fb5-4160-b408-2c51ef4f85d0",
        "name": "Goblin Matron",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/e/8ee0fdd4-1fb5-4160-b408-2c51ef4f85d0.jpg?1783903458",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/e/8ee0fdd4-1fb5-4160-b408-2c51ef4f85d0.jpg?1783903458",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{2}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "When this creature enters, you may search your library for a Goblin card, reveal that card, put it into your hand, then shuffle.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:61bd1548-2ffa-4705-ba88-913f37d4ce92",
        "externalCardId": "61bd1548-2ffa-4705-ba88-913f37d4ce92",
        "name": "Goblin Recruiter",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/1/61bd1548-2ffa-4705-ba88-913f37d4ce92.jpg?1783946171",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/1/61bd1548-2ffa-4705-ba88-913f37d4ce92.jpg?1783946171",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "When this creature enters, search your library for any number of Goblin cards, reveal them, then shuffle and put those cards on top in any order.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:6911af4e-4abd-4cf9-8a86-ae5d680c6f12",
        "externalCardId": "6911af4e-4abd-4cf9-8a86-ae5d680c6f12",
        "name": "Goblin Ringleader",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/9/6911af4e-4abd-4cf9-8a86-ae5d680c6f12.jpg?1783932976",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/9/6911af4e-4abd-4cf9-8a86-ae5d680c6f12.jpg?1783932976",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{3}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Haste (This creature can attack and {T} as soon as it comes under your control.)\nWhen this creature enters, reveal the top four cards of your library. Put all Goblin cards revealed this way into your hand and the rest on the bottom of your library in any order.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:30104836-1e9d-4533-98f8-d5c4e6484b52",
        "externalCardId": "30104836-1e9d-4533-98f8-d5c4e6484b52",
        "name": "Goblin Lackey",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/0/30104836-1e9d-4533-98f8-d5c4e6484b52.jpg?1783939274",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/0/30104836-1e9d-4533-98f8-d5c4e6484b52.jpg?1783939274",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Whenever this creature deals damage to a player, you may put a Goblin permanent card from your hand onto the battlefield.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:6da90318-4db4-4f03-ae2f-b1faeca46f57",
        "externalCardId": "6da90318-4db4-4f03-ae2f-b1faeca46f57",
        "name": "Goblin Chirurgeon",
        "type": "Creature — Goblin Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/d/6da90318-4db4-4f03-ae2f-b1faeca46f57.jpg?1783942945",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/d/6da90318-4db4-4f03-ae2f-b1faeca46f57.jpg?1783942945",
        "stats": {
          "power": "0",
          "toughness": "2",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin Shaman"
        },
        "effect": "Sacrifice a Goblin: Regenerate target creature.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:4b332e3d-dcf4-4f62-8130-124ec5d23b90",
        "externalCardId": "4b332e3d-dcf4-4f62-8130-124ec5d23b90",
        "name": "Goblin Piledriver",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/b/4b332e3d-dcf4-4f62-8130-124ec5d23b90.jpg?1783938329",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/b/4b332e3d-dcf4-4f62-8130-124ec5d23b90.jpg?1783938329",
        "stats": {
          "power": "1",
          "toughness": "2",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Protection from blue (This creature can't be blocked, targeted, dealt damage, or enchanted by anything blue.)\nWhenever this creature attacks, it gets +2/+0 until end of turn for each other attacking Goblin.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:9962cf82-a8ed-4984-adeb-b08b7c54751b",
        "externalCardId": "9962cf82-a8ed-4984-adeb-b08b7c54751b",
        "name": "Goblin Rabblemaster",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/9/9962cf82-a8ed-4984-adeb-b08b7c54751b.jpg?1783908690",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/9/9962cf82-a8ed-4984-adeb-b08b7c54751b.jpg?1783908690",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Other Goblin creatures you control attack each combat if able.\nAt the beginning of combat on your turn, create a 1/1 red Goblin creature token with haste.\nWhenever this creature attacks, it gets +1/+0 until end of turn for each other attacking Goblin.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:4f72e9e2-ed47-40ff-bc2e-8446ef545022",
        "externalCardId": "4f72e9e2-ed47-40ff-bc2e-8446ef545022",
        "name": "Goblin Sharpshooter",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/f/4f72e9e2-ed47-40ff-bc2e-8446ef545022.jpg?1783939668",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/f/4f72e9e2-ed47-40ff-bc2e-8446ef545022.jpg?1783939668",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{2}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "This creature doesn't untap during your untap step.\nWhenever a creature dies, untap this creature.\n{T}: This creature deals 1 damage to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:b36a1bc7-a080-4fb6-b975-c59bb33a090a",
        "externalCardId": "b36a1bc7-a080-4fb6-b975-c59bb33a090a",
        "name": "Goblin Instigator",
        "type": "Creature — Goblin Rogue",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/3/b36a1bc7-a080-4fb6-b975-c59bb33a090a.jpg?1783917147",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/3/b36a1bc7-a080-4fb6-b975-c59bb33a090a.jpg?1783917147",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Rogue"
        },
        "effect": "When this creature enters, create a 1/1 red Goblin creature token.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:3c0f5411-1940-410f-96ce-6f92513f753a",
        "externalCardId": "3c0f5411-1940-410f-96ce-6f92513f753a",
        "name": "Goblin Guide",
        "type": "Creature — Goblin Scout",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/c/3c0f5411-1940-410f-96ce-6f92513f753a.jpg?1783930165",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/c/3c0f5411-1940-410f-96ce-6f92513f753a.jpg?1783930165",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin Scout"
        },
        "effect": "Haste\nWhenever this creature attacks, defending player reveals the top card of their library. If it's a land card, that player puts it into their hand.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:e37ae38f-ef93-4861-9a3a-49378a4d50b4",
        "externalCardId": "e37ae38f-ef93-4861-9a3a-49378a4d50b4",
        "name": "Goblin Cratermaker",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/3/e37ae38f-ef93-4861-9a3a-49378a4d50b4.jpg?1785497545",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/3/e37ae38f-ef93-4861-9a3a-49378a4d50b4.jpg?1785497545",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "{1}, Sacrifice this creature: Choose one —\n• This creature deals 2 damage to target creature.\n• Destroy target colorless nonland permanent.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:7bc508b3-8b38-4cf0-89a7-a2cb247ed083",
        "externalCardId": "7bc508b3-8b38-4cf0-89a7-a2cb247ed083",
        "name": "Skirk Prospector",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/b/7bc508b3-8b38-4cf0-89a7-a2cb247ed083.jpg?1783918455",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/b/7bc508b3-8b38-4cf0-89a7-a2cb247ed083.jpg?1783918455",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Sacrifice a Goblin: Add {R}.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:5d878dab-5ed2-4ef3-b2c7-472290892854",
        "externalCardId": "5d878dab-5ed2-4ef3-b2c7-472290892854",
        "name": "Conspicuous Snoop",
        "type": "Creature — Goblin Rogue",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/d/5d878dab-5ed2-4ef3-b2c7-472290892854.jpg?1783930693",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/d/5d878dab-5ed2-4ef3-b2c7-472290892854.jpg?1783930693",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{R}{R}",
          "typeLine": "Creature — Goblin Rogue"
        },
        "effect": "Play with the top card of your library revealed.\nYou may cast Goblin spells from the top of your library.\nAs long as the top card of your library is a Goblin card, this creature has all activated abilities of that card.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:2c716d10-2130-43b7-a939-349d437e1091",
        "externalCardId": "2c716d10-2130-43b7-a939-349d437e1091",
        "name": "Muxus, Goblin Grandee",
        "type": "Legendary Creature — Goblin Noble",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/c/2c716d10-2130-43b7-a939-349d437e1091.jpg?1783930502",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/c/2c716d10-2130-43b7-a939-349d437e1091.jpg?1783930502",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{4}{R}{R}",
          "typeLine": "Legendary Creature — Goblin Noble"
        },
        "effect": "When Muxus enters, reveal the top six cards of your library. Put all Goblin creature cards with mana value 5 or less from among them onto the battlefield and the rest on the bottom of your library in a random order.\nWhenever Muxus attacks, it gets +1/+1 until end of turn for each other Goblin you control.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:ca20a650-65b0-4714-b7ce-0481af3db377",
        "externalCardId": "ca20a650-65b0-4714-b7ce-0481af3db377",
        "name": "Pashalik Mons",
        "type": "Legendary Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/a/ca20a650-65b0-4714-b7ce-0481af3db377.jpg?1783918458",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/a/ca20a650-65b0-4714-b7ce-0481af3db377.jpg?1783918458",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{R}",
          "typeLine": "Legendary Creature — Goblin Warrior"
        },
        "effect": "Whenever Pashalik Mons or another Goblin you control dies, Pashalik Mons deals 1 damage to any target.\n{3}{R}, Sacrifice a Goblin: Create two 1/1 red Goblin creature tokens.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:7d67e614-03d2-4034-b82f-25962fc378d4",
        "externalCardId": "7d67e614-03d2-4034-b82f-25962fc378d4",
        "name": "Siege-Gang Commander",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/d/7d67e614-03d2-4034-b82f-25962fc378d4.jpg?1783903455",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/d/7d67e614-03d2-4034-b82f-25962fc378d4.jpg?1783903455",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{3}{R}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "When this creature enters, create three 1/1 red Goblin creature tokens.\n{1}{R}, Sacrifice a Goblin: This creature deals 2 damage to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:6fb10750-4037-4630-82d3-bb068c335e48",
        "externalCardId": "6fb10750-4037-4630-82d3-bb068c335e48",
        "name": "Goblin Wardriver",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/f/6fb10750-4037-4630-82d3-bb068c335e48.jpg?1783935600",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/f/6fb10750-4037-4630-82d3-bb068c335e48.jpg?1783935600",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{R}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Battle cry (Whenever this creature attacks, each other attacking creature gets +1/+0 until end of turn.)",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:3d726dff-2904-4a82-adaa-29c57a5c2aed",
        "externalCardId": "3d726dff-2904-4a82-adaa-29c57a5c2aed",
        "name": "Legion Warboss",
        "type": "Creature — Goblin Soldier",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/d/3d726dff-2904-4a82-adaa-29c57a5c2aed.jpg?1783907068",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/d/3d726dff-2904-4a82-adaa-29c57a5c2aed.jpg?1783907068",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{R}",
          "typeLine": "Creature — Goblin Soldier"
        },
        "effect": "Mentor (Whenever this creature attacks, put a +1/+1 counter on target attacking creature with lesser power.)\nAt the beginning of combat on your turn, create a 1/1 red Goblin creature token. That token gains haste until end of turn and attacks this combat if able.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:09e9dc36-f2d8-4384-98cb-e44c00b02433",
        "externalCardId": "09e9dc36-f2d8-4384-98cb-e44c00b02433",
        "name": "Hobgoblin Bandit Lord",
        "type": "Creature — Goblin Rogue",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/9/09e9dc36-f2d8-4384-98cb-e44c00b02433.jpg?1783926478",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/9/09e9dc36-f2d8-4384-98cb-e44c00b02433.jpg?1783926478",
        "stats": {
          "power": "2",
          "toughness": "3",
          "manaCost": "{1}{R}{R}",
          "typeLine": "Creature — Goblin Rogue"
        },
        "effect": "Other Goblins you control get +1/+1.\n{R}, {T}: This creature deals damage equal to the number of Goblins that entered the battlefield under your control this turn to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:ba41ec1b-e631-4882-b897-df26e26ada04",
        "externalCardId": "ba41ec1b-e631-4882-b897-df26e26ada04",
        "name": "Battle Cry Goblin",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/a/ba41ec1b-e631-4882-b897-df26e26ada04.jpg?1783908830",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/a/ba41ec1b-e631-4882-b897-df26e26ada04.jpg?1783908830",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "{1}{R}: Goblins you control get +1/+0 and gain haste until end of turn.\nPack tactics — Whenever this creature attacks, if you attacked with creatures with total power 6 or greater this combat, create a 1/1 red Goblin creature token that's tapped and attacking.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:d4c9fc8c-e68f-4636-84b8-877f6ec04b09",
        "externalCardId": "d4c9fc8c-e68f-4636-84b8-877f6ec04b09",
        "name": "Torch Courier",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/4/d4c9fc8c-e68f-4636-84b8-877f6ec04b09.jpg?1783934156",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/4/d4c9fc8c-e68f-4636-84b8-877f6ec04b09.jpg?1783934156",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Haste\nSacrifice this creature: Another target creature gains haste until end of turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:4ebce261-3a53-48f2-a173-0d98c68aff2c",
        "externalCardId": "4ebce261-3a53-48f2-a173-0d98c68aff2c",
        "name": "Mogg War Marshal",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/e/4ebce261-3a53-48f2-a173-0d98c68aff2c.jpg?1783903460",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/e/4ebce261-3a53-48f2-a173-0d98c68aff2c.jpg?1783903460",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Echo {1}{R} (At the beginning of your upkeep, if this came under your control since the beginning of your last upkeep, sacrifice it unless you pay its echo cost.)\nWhen this creature enters or dies, create a 1/1 red Goblin creature token.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:d479ca28-bdc2-4b87-abf7-5aeb229a3f1e",
        "externalCardId": "d479ca28-bdc2-4b87-abf7-5aeb229a3f1e",
        "name": "Mogg Fanatic",
        "type": "Creature — Goblin",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/4/d479ca28-bdc2-4b87-abf7-5aeb229a3f1e.jpg?1783937579",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/4/d479ca28-bdc2-4b87-abf7-5aeb229a3f1e.jpg?1783937579",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin"
        },
        "effect": "Sacrifice this creature: It deals 1 damage to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:2d19a474-b008-4088-8a31-333c0b2d9d65",
        "externalCardId": "2d19a474-b008-4088-8a31-333c0b2d9d65",
        "name": "Beetleback Chief",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/d/2d19a474-b008-4088-8a31-333c0b2d9d65.jpg?1783907076",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/d/2d19a474-b008-4088-8a31-333c0b2d9d65.jpg?1783907076",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{R}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "When this creature enters, create two 1/1 red Goblin creature tokens.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:a2ff0ee3-9600-4c7d-acec-6ec90595384e",
        "externalCardId": "a2ff0ee3-9600-4c7d-acec-6ec90595384e",
        "name": "Kiki-Jiki, Mirror Breaker",
        "type": "Legendary Creature — Goblin Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/2/a2ff0ee3-9600-4c7d-acec-6ec90595384e.jpg?1783935527",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/2/a2ff0ee3-9600-4c7d-acec-6ec90595384e.jpg?1783935527",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{R}{R}{R}",
          "typeLine": "Legendary Creature — Goblin Shaman"
        },
        "effect": "Haste\n{T}: Create a token that's a copy of target nonlegendary creature you control, except it has haste. Sacrifice it at the beginning of the next end step.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:3cd907ed-9c68-4bd6-af92-6244909fdf8b",
        "externalCardId": "3cd907ed-9c68-4bd6-af92-6244909fdf8b",
        "name": "Squee, Dubious Monarch",
        "type": "Legendary Creature — Goblin Noble",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/c/3cd907ed-9c68-4bd6-af92-6244909fdf8b.jpg?1783921310",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/c/3cd907ed-9c68-4bd6-af92-6244909fdf8b.jpg?1783921310",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{2}{R}",
          "typeLine": "Legendary Creature — Goblin Noble"
        },
        "effect": "Haste\nWhenever Squee attacks, create a 1/1 red Goblin creature token that's tapped and attacking.\nYou may cast this card from your graveyard by paying {3}{R} and exiling four other cards from your graveyard rather than paying its mana cost.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:ffee9dbe-af90-4e19-844d-4df1180f24c4",
        "externalCardId": "ffee9dbe-af90-4e19-844d-4df1180f24c4",
        "name": "Rundvelt Hordemaster",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/f/ffee9dbe-af90-4e19-844d-4df1180f24c4.jpg?1783921311",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/f/ffee9dbe-af90-4e19-844d-4df1180f24c4.jpg?1783921311",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Other Goblins you control get +1/+1.\nWhenever this creature or another Goblin you control dies, exile the top card of your library. If it's a Goblin creature card, you may cast that card until the end of your next turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:a328c8d8-a404-43b5-8c79-2e79d639fb40",
        "externalCardId": "a328c8d8-a404-43b5-8c79-2e79d639fb40",
        "name": "Foundry Street Denizen",
        "type": "Creature — Goblin Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/3/a328c8d8-a404-43b5-8c79-2e79d639fb40.jpg?1783935604",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/3/a328c8d8-a404-43b5-8c79-2e79d639fb40.jpg?1783935604",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin Warrior"
        },
        "effect": "Whenever another red creature you control enters, this creature gets +1/+0 until end of turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:a47fe35f-859c-4663-a4dd-f7ca38e1099a",
        "externalCardId": "a47fe35f-859c-4663-a4dd-f7ca38e1099a",
        "name": "Warren Instigator",
        "type": "Creature — Goblin Berserker",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/4/a47fe35f-859c-4663-a4dd-f7ca38e1099a.jpg?1783935607",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/4/a47fe35f-859c-4663-a4dd-f7ca38e1099a.jpg?1783935607",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{R}{R}",
          "typeLine": "Creature — Goblin Berserker"
        },
        "effect": "Double strike\nWhenever this creature deals damage to an opponent, you may put a Goblin creature card from your hand onto the battlefield.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:71d13f19-482b-4a2e-9692-b7d7caf2f9f5",
        "externalCardId": "71d13f19-482b-4a2e-9692-b7d7caf2f9f5",
        "name": "Witty Roastmaster",
        "type": "Creature — Devil Citizen",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/1/71d13f19-482b-4a2e-9692-b7d7caf2f9f5.jpg?1783923109",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/1/71d13f19-482b-4a2e-9692-b7d7caf2f9f5.jpg?1783923109",
        "stats": {
          "power": "3",
          "toughness": "2",
          "manaCost": "{2}{R}",
          "typeLine": "Creature — Devil Citizen"
        },
        "effect": "Alliance — Whenever another creature you control enters, this creature deals 1 damage to each opponent.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:4736a2c4-c89c-48db-a104-6303e7e2eee8",
        "externalCardId": "4736a2c4-c89c-48db-a104-6303e7e2eee8",
        "name": "Purphoros, God of the Forge",
        "type": "Legendary Enchantment Creature — God",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/7/4736a2c4-c89c-48db-a104-6303e7e2eee8.jpg?1783915646",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/7/4736a2c4-c89c-48db-a104-6303e7e2eee8.jpg?1783915646",
        "stats": {
          "power": "6",
          "toughness": "5",
          "manaCost": "{3}{R}",
          "typeLine": "Legendary Enchantment Creature — God"
        },
        "effect": "Indestructible\nAs long as your devotion to red is less than five, Purphoros isn't a creature.\nWhenever another creature you control enters, Purphoros deals 2 damage to each opponent.\n{2}{R}: Creatures you control get +1/+0 until end of turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:49998b89-61ae-4b10-903b-9eb24ce50d4b",
        "externalCardId": "49998b89-61ae-4b10-903b-9eb24ce50d4b",
        "name": "Ogre Battledriver",
        "type": "Creature — Ogre Warrior",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/9/49998b89-61ae-4b10-903b-9eb24ce50d4b.jpg?1783907062",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/9/49998b89-61ae-4b10-903b-9eb24ce50d4b.jpg?1783907062",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{2}{R}{R}",
          "typeLine": "Creature — Ogre Warrior"
        },
        "effect": "Whenever another creature you control enters, that creature gets +2/+0 and gains haste until end of turn. (It can attack and {T} this turn.)",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:9e2e3efb-75cb-430f-b9f4-cb58f3aeb91b",
        "externalCardId": "9e2e3efb-75cb-430f-b9f4-cb58f3aeb91b",
        "name": "Dockside Extortionist",
        "type": "Creature — Goblin Pirate",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/e/9e2e3efb-75cb-430f-b9f4-cb58f3aeb91b.jpg?1783921889",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/e/9e2e3efb-75cb-430f-b9f4-cb58f3aeb91b.jpg?1783921889",
        "stats": {
          "power": "1",
          "toughness": "2",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Goblin Pirate"
        },
        "effect": "When this creature enters, create X Treasure tokens, where X is the number of artifacts and enchantments your opponents control. (Treasure tokens are artifacts with \"{T}, Sacrifice this token: Add one mana of any color.\")",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:8ee443cc-e17a-493b-9c93-1f9e141a30e4",
        "externalCardId": "8ee443cc-e17a-493b-9c93-1f9e141a30e4",
        "name": "Sol Ring",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/e/8ee443cc-e17a-493b-9c93-1f9e141a30e4.jpg?1789644446",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/e/8ee443cc-e17a-493b-9c93-1f9e141a30e4.jpg?1789644446",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add {C}{C}.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:c6b6117c-faab-4bbb-b851-07bd8061ef03",
        "externalCardId": "c6b6117c-faab-4bbb-b851-07bd8061ef03",
        "name": "Arcane Signet",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/6/c6b6117c-faab-4bbb-b851-07bd8061ef03.jpg?1789644435",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/6/c6b6117c-faab-4bbb-b851-07bd8061ef03.jpg?1789644435",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact"
        },
        "effect": "{T}: Add one mana of any color in your commander's color identity.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:630febf5-58ff-4dab-a5a8-575ebc5435a6",
        "externalCardId": "630febf5-58ff-4dab-a5a8-575ebc5435a6",
        "name": "Ruby Medallion",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/3/630febf5-58ff-4dab-a5a8-575ebc5435a6.jpg?1783911209",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/3/630febf5-58ff-4dab-a5a8-575ebc5435a6.jpg?1783911209",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact"
        },
        "effect": "Red spells you cast cost {1} less to cast.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:1d8b007b-3169-4ee3-80c7-781fc096fc7a",
        "externalCardId": "1d8b007b-3169-4ee3-80c7-781fc096fc7a",
        "name": "Skullclamp",
        "type": "Artifact — Equipment",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/d/1d8b007b-3169-4ee3-80c7-781fc096fc7a.jpg?1783903215",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/d/1d8b007b-3169-4ee3-80c7-781fc096fc7a.jpg?1783903215",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}",
          "typeLine": "Artifact — Equipment"
        },
        "effect": "Equipped creature gets +1/-1.\nWhenever equipped creature dies, draw two cards.\nEquip {1}",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:08005be9-fbf4-43e6-a742-b1fb8196c4a5",
        "externalCardId": "08005be9-fbf4-43e6-a742-b1fb8196c4a5",
        "name": "Lightning Greaves",
        "type": "Artifact — Equipment",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/8/08005be9-fbf4-43e6-a742-b1fb8196c4a5.jpg?1783903738",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/8/08005be9-fbf4-43e6-a742-b1fb8196c4a5.jpg?1783903738",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact — Equipment"
        },
        "effect": "Equipped creature has haste and shroud. (It can't be the target of spells or abilities.)\nEquip {0}",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:6675632d-d74a-4b1e-8539-ac678d5545a5",
        "externalCardId": "6675632d-d74a-4b1e-8539-ac678d5545a5",
        "name": "Swiftfoot Boots",
        "type": "Artifact — Equipment",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/6/6675632d-d74a-4b1e-8539-ac678d5545a5.jpg?1783903212",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/6/6675632d-d74a-4b1e-8539-ac678d5545a5.jpg?1783903212",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Artifact — Equipment"
        },
        "effect": "Equipped creature has hexproof and haste. (It can't be the target of spells or abilities your opponents control. It can attack and {T} no matter when it came under your control.)\nEquip {1} ({1}: Attach to target creature you control. Equip only as a sorcery.)",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:c1ab3225-64a9-411e-b22b-1869e958b8e5",
        "externalCardId": "c1ab3225-64a9-411e-b22b-1869e958b8e5",
        "name": "Thornbite Staff",
        "type": "Kindred Artifact — Shaman Equipment",
        "imageUrl": "https://cards.scryfall.io/normal/front/c/1/c1ab3225-64a9-411e-b22b-1869e958b8e5.jpg?1783942774",
        "thumbUrl": "https://cards.scryfall.io/small/front/c/1/c1ab3225-64a9-411e-b22b-1869e958b8e5.jpg?1783942774",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}",
          "typeLine": "Kindred Artifact — Shaman Equipment"
        },
        "effect": "Equipped creature has \"{2}, {T}: This creature deals 1 damage to any target\" and \"Whenever a creature dies, untap this creature.\"\nWhenever a Shaman creature enters, you may attach this Equipment to it.\nEquip {4}",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:95c2d832-5244-4236-81d5-2920aa2e281e",
        "externalCardId": "95c2d832-5244-4236-81d5-2920aa2e281e",
        "name": "Thousand-Year Elixir",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/5/95c2d832-5244-4236-81d5-2920aa2e281e.jpg?1783927502",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/5/95c2d832-5244-4236-81d5-2920aa2e281e.jpg?1783927502",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}",
          "typeLine": "Artifact"
        },
        "effect": "You may activate abilities of creatures you control as though those creatures had haste.\n{1}, {T}: Untap target creature.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:513d4c36-6ad4-4ee9-b161-3136eb59504f",
        "externalCardId": "513d4c36-6ad4-4ee9-b161-3136eb59504f",
        "name": "Coat of Arms",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/1/513d4c36-6ad4-4ee9-b161-3136eb59504f.jpg?1783936560",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/1/513d4c36-6ad4-4ee9-b161-3136eb59504f.jpg?1783936560",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{5}",
          "typeLine": "Artifact"
        },
        "effect": "Each creature gets +1/+1 for each other creature on the battlefield that shares at least one creature type with it. (For example, if two Goblin Warriors and a Goblin Shaman are on the battlefield, each gets +2/+2.)",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:4bfa71d4-4125-4404-9c24-979401bae592",
        "externalCardId": "4bfa71d4-4125-4404-9c24-979401bae592",
        "name": "Herald's Horn",
        "type": "Artifact",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/b/4bfa71d4-4125-4404-9c24-979401bae592.jpg?1783913840",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/b/4bfa71d4-4125-4404-9c24-979401bae592.jpg?1783913840",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}",
          "typeLine": "Artifact"
        },
        "effect": "As this artifact enters, choose a creature type.\nCreature spells you cast of the chosen type cost {1} less to cast.\nAt the beginning of your upkeep, look at the top card of your library. If it's a creature card of the chosen type, you may reveal it and put it into your hand.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:d0b7cecf-b51b-4d30-b7e9-cd7976271e07",
        "externalCardId": "d0b7cecf-b51b-4d30-b7e9-cd7976271e07",
        "name": "Impact Tremors",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/0/d0b7cecf-b51b-4d30-b7e9-cd7976271e07.jpg?1783908891",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/0/d0b7cecf-b51b-4d30-b7e9-cd7976271e07.jpg?1783908891",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever a creature you control enters, this enchantment deals 1 damage to each opponent.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:1bd77ae9-c5ba-44af-80e9-7c852722ef6c",
        "externalCardId": "1bd77ae9-c5ba-44af-80e9-7c852722ef6c",
        "name": "Shared Animosity",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/b/1bd77ae9-c5ba-44af-80e9-7c852722ef6c.jpg?1783913862",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/b/1bd77ae9-c5ba-44af-80e9-7c852722ef6c.jpg?1783913862",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever a creature you control attacks, it gets +1/+0 until end of turn for each other attacking creature that shares a creature type with it.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:e262f55e-9239-4a97-a19e-9b08fb34502e",
        "externalCardId": "e262f55e-9239-4a97-a19e-9b08fb34502e",
        "name": "Goblin Bombardment",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/2/e262f55e-9239-4a97-a19e-9b08fb34502e.jpg?1783926784",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/2/e262f55e-9239-4a97-a19e-9b08fb34502e.jpg?1783926784",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Sacrifice a creature: This enchantment deals 1 damage to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:a88515c2-4b4f-4d16-9f50-149ef012e961",
        "externalCardId": "a88515c2-4b4f-4d16-9f50-149ef012e961",
        "name": "Fervor",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/8/a88515c2-4b4f-4d16-9f50-149ef012e961.jpg?1783940484",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/8/a88515c2-4b4f-4d16-9f50-149ef012e961.jpg?1783940484",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Creatures you control have haste. (They can attack and {T} as soon as they come under your control.)",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:e23adb09-d216-47f5-a7d4-cb6a2ce48ada",
        "externalCardId": "e23adb09-d216-47f5-a7d4-cb6a2ce48ada",
        "name": "Quest for the Goblin Lord",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/2/e23adb09-d216-47f5-a7d4-cb6a2ce48ada.jpg?1783942049",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/2/e23adb09-d216-47f5-a7d4-cb6a2ce48ada.jpg?1783942049",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Whenever a Goblin you control enters, you may put a quest counter on this enchantment.\nAs long as this enchantment has five or more quest counters on it, creatures you control get +2/+0.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:6f455cc1-a822-44ef-ba7c-bfcff69bd45e",
        "externalCardId": "6f455cc1-a822-44ef-ba7c-bfcff69bd45e",
        "name": "City on Fire",
        "type": "Enchantment",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/f/6f455cc1-a822-44ef-ba7c-bfcff69bd45e.jpg?1783916996",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/f/6f455cc1-a822-44ef-ba7c-bfcff69bd45e.jpg?1783916996",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{5}{R}{R}{R}",
          "typeLine": "Enchantment"
        },
        "effect": "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nIf a source you control would deal damage to a permanent or player, it deals triple that damage instead.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:7673784e-db4b-43a1-8d55-1bb9fc1e284f",
        "externalCardId": "7673784e-db4b-43a1-8d55-1bb9fc1e284f",
        "name": "Lightning Bolt",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/6/7673784e-db4b-43a1-8d55-1bb9fc1e284f.jpg?1783903008",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/6/7673784e-db4b-43a1-8d55-1bb9fc1e284f.jpg?1783903008",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Instant"
        },
        "effect": "Lightning Bolt deals 3 damage to any target.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:fb8d8106-b9bd-405c-886e-72fc301c65e1",
        "externalCardId": "fb8d8106-b9bd-405c-886e-72fc301c65e1",
        "name": "Chaos Warp",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/b/fb8d8106-b9bd-405c-886e-72fc301c65e1.jpg?1787743253",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/b/fb8d8106-b9bd-405c-886e-72fc301c65e1.jpg?1787743253",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Instant"
        },
        "effect": "The owner of target permanent shuffles it into their library, then reveals the top card of their library. If it's a permanent card, they put it onto the battlefield.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:1add1757-c1f8-448a-b279-c6940fb7ad5f",
        "externalCardId": "1add1757-c1f8-448a-b279-c6940fb7ad5f",
        "name": "Abrade",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/a/1add1757-c1f8-448a-b279-c6940fb7ad5f.jpg?1783903778",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/a/1add1757-c1f8-448a-b279-c6940fb7ad5f.jpg?1783903778",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Instant"
        },
        "effect": "Choose one —\n• Abrade deals 3 damage to target creature.\n• Destroy target artifact.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:71067239-d46f-4201-a91c-6aa4c41fa8b1",
        "externalCardId": "71067239-d46f-4201-a91c-6aa4c41fa8b1",
        "name": "Vandalblast",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/1/71067239-d46f-4201-a91c-6aa4c41fa8b1.jpg?1783903232",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/1/71067239-d46f-4201-a91c-6aa4c41fa8b1.jpg?1783903232",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Destroy target artifact you don't control.\nOverload {4}{R} (You may cast this spell for its overload cost. If you do, change \"target\" in its text to \"each.\")",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:7d4b1d44-126e-4987-9a9f-f0f9627a09cb",
        "externalCardId": "7d4b1d44-126e-4987-9a9f-f0f9627a09cb",
        "name": "Blasphemous Act",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/d/7d4b1d44-126e-4987-9a9f-f0f9627a09cb.jpg?1783903234",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/d/7d4b1d44-126e-4987-9a9f-f0f9627a09cb.jpg?1783903234",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{8}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "This spell costs {1} less to cast for each creature on the battlefield.\nBlasphemous Act deals 13 damage to each creature.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:fc019ffa-4461-4f3d-ab8d-e4d20e77ca0c",
        "externalCardId": "fc019ffa-4461-4f3d-ab8d-e4d20e77ca0c",
        "name": "Faithless Looting",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/c/fc019ffa-4461-4f3d-ab8d-e4d20e77ca0c.jpg?1783903774",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/c/fc019ffa-4461-4f3d-ab8d-e4d20e77ca0c.jpg?1783903774",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:99e0c371-1024-4432-9fd9-3bc29c8d38e4",
        "externalCardId": "99e0c371-1024-4432-9fd9-3bc29c8d38e4",
        "name": "Jeska's Will",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/9/9/99e0c371-1024-4432-9fd9-3bc29c8d38e4.jpg?1797249574",
        "thumbUrl": "https://cards.scryfall.io/small/front/9/9/99e0c371-1024-4432-9fd9-3bc29c8d38e4.jpg?1797249574",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Add {R} for each card in target opponent's hand.\n• Exile the top three cards of your library. You may play them this turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:43b5d46e-7054-44f8-9a14-b412f2f0ab86",
        "externalCardId": "43b5d46e-7054-44f8-9a14-b412f2f0ab86",
        "name": "Battle Hymn",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/3/43b5d46e-7054-44f8-9a14-b412f2f0ab86.jpg?1783940689",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/3/43b5d46e-7054-44f8-9a14-b412f2f0ab86.jpg?1783940689",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Instant"
        },
        "effect": "Add {R} for each creature you control.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:5b08b0a6-c94e-4407-8a24-c8202497b5f2",
        "externalCardId": "5b08b0a6-c94e-4407-8a24-c8202497b5f2",
        "name": "Brightstone Ritual",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/b/5b08b0a6-c94e-4407-8a24-c8202497b5f2.jpg?1783945058",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/b/5b08b0a6-c94e-4407-8a24-c8202497b5f2.jpg?1783945058",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Instant"
        },
        "effect": "Add {R} for each Goblin on the battlefield.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:699295ea-edf4-46f4-972e-82359c80bb2e",
        "externalCardId": "699295ea-edf4-46f4-972e-82359c80bb2e",
        "name": "Krenko's Command",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/9/699295ea-edf4-46f4-972e-82359c80bb2e.jpg?1783908828",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/9/699295ea-edf4-46f4-972e-82359c80bb2e.jpg?1783908828",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Create two 1/1 red Goblin creature tokens.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:f9abe517-f601-4784-8d62-2350bd755146",
        "externalCardId": "f9abe517-f601-4784-8d62-2350bd755146",
        "name": "Dragon Fodder",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/9/f9abe517-f601-4784-8d62-2350bd755146.jpg?1783908954",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/9/f9abe517-f601-4784-8d62-2350bd755146.jpg?1783908954",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Create two 1/1 red Goblin creature tokens.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:e4138531-ef42-4c56-864e-d3525a4f2082",
        "externalCardId": "e4138531-ef42-4c56-864e-d3525a4f2082",
        "name": "Hordeling Outburst",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/4/e4138531-ef42-4c56-864e-d3525a4f2082.jpg?1783935146",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/4/e4138531-ef42-4c56-864e-d3525a4f2082.jpg?1783935146",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{R}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Create three 1/1 red Goblin creature tokens.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:337f2d97-b317-4c10-b151-7acccf38fca8",
        "externalCardId": "337f2d97-b317-4c10-b151-7acccf38fca8",
        "name": "Castle Embereth",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/3/337f2d97-b317-4c10-b151-7acccf38fca8.jpg?1783906997",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/3/337f2d97-b317-4c10-b151-7acccf38fca8.jpg?1783906997",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "This land enters tapped unless you control a Mountain.\n{T}: Add {R}.\n{1}{R}{R}, {T}: Creatures you control get +1/+0 until end of turn.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:834b27a0-dfd7-4f96-8cde-cacac4b24acc",
        "externalCardId": "834b27a0-dfd7-4f96-8cde-cacac4b24acc",
        "name": "Nykthos, Shrine to Nyx",
        "type": "Legendary Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/3/834b27a0-dfd7-4f96-8cde-cacac4b24acc.jpg?1783939713",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/3/834b27a0-dfd7-4f96-8cde-cacac4b24acc.jpg?1783939713",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Legendary Land"
        },
        "effect": "{T}: Add {C}.\n{2}, {T}: Choose a color. Add an amount of mana of that color equal to your devotion to that color. (Your devotion to a color is the number of mana symbols of that color in the mana costs of permanents you control.)",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:3aad15a2-8a1b-4460-9b06-e85863081878",
        "externalCardId": "3aad15a2-8a1b-4460-9b06-e85863081878",
        "name": "Cavern of Souls",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/a/3aad15a2-8a1b-4460-9b06-e85863081878.jpg?1783913719",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/a/3aad15a2-8a1b-4460-9b06-e85863081878.jpg?1783913719",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can't be countered.",
        "accentColor": "#A39D92",
        "count": 1
      },
      {
        "cardId": "mtg:37bce60d-2cb0-4772-9f5c-122a7ed426a0",
        "externalCardId": "37bce60d-2cb0-4772-9f5c-122a7ed426a0",
        "name": "Valakut, the Molten Pinnacle",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/7/37bce60d-2cb0-4772-9f5c-122a7ed426a0.jpg?1783942120",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/7/37bce60d-2cb0-4772-9f5c-122a7ed426a0.jpg?1783942120",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "This land enters tapped.\nWhenever a Mountain you control enters, if you control at least five other Mountains, you may have this land deal 3 damage to any target.\n{T}: Add {R}.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:f231caf8-56c0-4719-a90d-5e5efbee3148",
        "externalCardId": "f231caf8-56c0-4719-a90d-5e5efbee3148",
        "name": "Den of the Bugbear",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/2/f231caf8-56c0-4719-a90d-5e5efbee3148.jpg?1783926435",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/2/f231caf8-56c0-4719-a90d-5e5efbee3148.jpg?1783926435",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "If you control two or more other lands, this land enters tapped.\n{T}: Add {R}.\n{3}{R}: Until end of turn, this land becomes a 3/2 red Goblin creature with \"Whenever this creature attacks, create a 1/1 red Goblin creature token that's tapped and attacking.\" It's still a land.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:aa548dcd-c1dd-492d-a69f-c65dfeef0633",
        "externalCardId": "aa548dcd-c1dd-492d-a69f-c65dfeef0633",
        "name": "Sokenzan, Crucible of Defiance",
        "type": "Legendary Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/a/aa548dcd-c1dd-492d-a69f-c65dfeef0633.jpg?1783923814",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/a/aa548dcd-c1dd-492d-a69f-c65dfeef0633.jpg?1783923814",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Legendary Land"
        },
        "effect": "{T}: Add {R}.\nChannel — {3}{R}, Discard this card: Create two 1/1 colorless Spirit creature tokens. They gain haste until end of turn. This ability costs {1} less to activate for each legendary creature you control.",
        "accentColor": "#FF5422",
        "count": 1
      },
      {
        "cardId": "mtg:85177bd7-6c50-48da-b692-ae5fe7bd357c",
        "externalCardId": "85177bd7-6c50-48da-b692-ae5fe7bd357c",
        "name": "Mountain",
        "type": "Basic Land — Mountain",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Mountain"
        },
        "effect": "({T}: Add {R}.)",
        "accentColor": "#FF5422",
        "count": 27
      }
    ]
  },
  {
    "id": "precon-mtg-burn",
    "name": "[60] Mono-Red Burn & Prowess",
    "gameId": "mtg",
    "description": "60-card fast Red aggro deck built around Monastery Swiftspear, Goblin Guide, Lightning Bolt & Eidolon.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "mtg:d6bfa227-4309-40ed-952c-279595eab17e",
        "externalCardId": "d6bfa227-4309-40ed-952c-279595eab17e",
        "name": "Monastery Swiftspear",
        "type": "Creature — Human Monk",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/6/d6bfa227-4309-40ed-952c-279595eab17e.jpg?1783920066",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/6/d6bfa227-4309-40ed-952c-279595eab17e.jpg?1783920066",
        "stats": {
          "power": "1",
          "toughness": "2",
          "manaCost": "{R}",
          "typeLine": "Creature — Human Monk"
        },
        "effect": "Haste\nProwess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.)",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:3c0f5411-1940-410f-96ce-6f92513f753a",
        "externalCardId": "3c0f5411-1940-410f-96ce-6f92513f753a",
        "name": "Goblin Guide",
        "type": "Creature — Goblin Scout",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/c/3c0f5411-1940-410f-96ce-6f92513f753a.jpg?1783930165",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/c/3c0f5411-1940-410f-96ce-6f92513f753a.jpg?1783930165",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{R}",
          "typeLine": "Creature — Goblin Scout"
        },
        "effect": "Haste\nWhenever this creature attacks, defending player reveals the top card of their library. If it's a land card, that player puts it into their hand.",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:183ef738-0559-49ca-85b4-e6836521f203",
        "externalCardId": "183ef738-0559-49ca-85b4-e6836521f203",
        "name": "Eidolon of the Great Revel",
        "type": "Enchantment Creature — Spirit",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/8/183ef738-0559-49ca-85b4-e6836521f203.jpg?1783935151",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/8/183ef738-0559-49ca-85b4-e6836521f203.jpg?1783935151",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{R}{R}",
          "typeLine": "Enchantment Creature — Spirit"
        },
        "effect": "Whenever a player casts a spell with mana value 3 or less, this creature deals 2 damage to that player.",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:7054012b-4f9d-44a0-aaf9-7fd3bddc7b2d",
        "externalCardId": "7054012b-4f9d-44a0-aaf9-7fd3bddc7b2d",
        "name": "Slickshot Show-Off",
        "type": "Creature — Bird Wizard",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/0/7054012b-4f9d-44a0-aaf9-7fd3bddc7b2d.jpg?1783911814",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/0/7054012b-4f9d-44a0-aaf9-7fd3bddc7b2d.jpg?1783911814",
        "stats": {
          "power": "1",
          "toughness": "2",
          "manaCost": "{1}{R}",
          "typeLine": "Creature — Bird Wizard"
        },
        "effect": "Flying, haste\nWhenever you cast a noncreature spell, this creature gets +2/+0 until end of turn.\nPlot {1}{R} (You may pay {1}{R} and exile this card from your hand. Cast it as a sorcery on a later turn without paying its mana cost. Plot only as a sorcery.)",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:702c4781-670b-49ae-b511-90ed119841b0",
        "externalCardId": "702c4781-670b-49ae-b511-90ed119841b0",
        "name": "Shivan Dragon",
        "type": "Creature — Dragon",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/0/702c4781-670b-49ae-b511-90ed119841b0.jpg?1787562519",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/0/702c4781-670b-49ae-b511-90ed119841b0.jpg?1787562519",
        "stats": {
          "power": "5",
          "toughness": "5",
          "manaCost": "{4}{R}{R}",
          "typeLine": "Creature — Dragon"
        },
        "effect": "Flying\n{R}: This creature gets +1/+0 until end of turn.",
        "accentColor": "#FF5422",
        "count": 2
      },
      {
        "cardId": "mtg:7673784e-db4b-43a1-8d55-1bb9fc1e284f",
        "externalCardId": "7673784e-db4b-43a1-8d55-1bb9fc1e284f",
        "name": "Lightning Bolt",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/6/7673784e-db4b-43a1-8d55-1bb9fc1e284f.jpg?1783903008",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/6/7673784e-db4b-43a1-8d55-1bb9fc1e284f.jpg?1783903008",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Instant"
        },
        "effect": "Lightning Bolt deals 3 damage to any target.",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:79c21c1f-eaa4-454d-a1c7-b41466d0a428",
        "externalCardId": "79c21c1f-eaa4-454d-a1c7-b41466d0a428",
        "name": "Lava Spike",
        "type": "Sorcery — Arcane",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/9/79c21c1f-eaa4-454d-a1c7-b41466d0a428.jpg?1783933803",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/9/79c21c1f-eaa4-454d-a1c7-b41466d0a428.jpg?1783933803",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Sorcery — Arcane"
        },
        "effect": "Lava Spike deals 3 damage to target player or planeswalker.",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:4ccd0ada-92b2-48f3-b5ae-96346fc138b6",
        "externalCardId": "4ccd0ada-92b2-48f3-b5ae-96346fc138b6",
        "name": "Rift Bolt",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/c/4ccd0ada-92b2-48f3-b5ae-96346fc138b6.jpg?1783921883",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/c/4ccd0ada-92b2-48f3-b5ae-96346fc138b6.jpg?1783921883",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Rift Bolt deals 3 damage to any target.\nSuspend 1—{R} (Rather than cast this card from your hand, you may pay {R} and exile it with a time counter on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost.)",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:43ca8f80-e9ed-483f-a8a7-ad6149811df9",
        "externalCardId": "43ca8f80-e9ed-483f-a8a7-ad6149811df9",
        "name": "Skewer the Critics",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/3/43ca8f80-e9ed-483f-a8a7-ad6149811df9.jpg?1783913309",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/3/43ca8f80-e9ed-483f-a8a7-ad6149811df9.jpg?1783913309",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{2}{R}",
          "typeLine": "Sorcery"
        },
        "effect": "Spectacle {R} (You may cast this spell for its spectacle cost rather than its mana cost if an opponent lost life this turn.)\nSkewer the Critics deals 3 damage to any target.",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:f659d464-13dd-49e2-a842-098dcba49659",
        "externalCardId": "f659d464-13dd-49e2-a842-098dcba49659",
        "name": "Searing Blaze",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/6/f659d464-13dd-49e2-a842-098dcba49659.jpg?1783940758",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/6/f659d464-13dd-49e2-a842-098dcba49659.jpg?1783940758",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}{R}",
          "typeLine": "Instant"
        },
        "effect": "Searing Blaze deals 1 damage to target player or planeswalker and 1 damage to target creature that player or that planeswalker's controller controls.\nLandfall — If you had a land enter the battlefield under your control this turn, Searing Blaze deals 3 damage to that player or planeswalker and 3 damage to that creature instead.",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:a177351c-3a73-4b10-9c1f-a47c4bdf8b78",
        "externalCardId": "a177351c-3a73-4b10-9c1f-a47c4bdf8b78",
        "name": "Play with Fire",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/1/a177351c-3a73-4b10-9c1f-a47c4bdf8b78.jpg?1783908672",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/1/a177351c-3a73-4b10-9c1f-a47c4bdf8b78.jpg?1783908672",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{R}",
          "typeLine": "Instant"
        },
        "effect": "Play with Fire deals 2 damage to any target. If a player is dealt damage this way, scry 1. (Look at the top card of your library. You may put that card on the bottom.)",
        "accentColor": "#FF5422",
        "count": 4
      },
      {
        "cardId": "mtg:85177bd7-6c50-48da-b692-ae5fe7bd357c",
        "externalCardId": "85177bd7-6c50-48da-b692-ae5fe7bd357c",
        "name": "Mountain",
        "type": "Basic Land — Mountain",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/5/85177bd7-6c50-48da-b692-ae5fe7bd357c.jpg?1791578439",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Mountain"
        },
        "effect": "({T}: Add {R}.)",
        "accentColor": "#FF5422",
        "count": 18
      }
    ]
  },
  {
    "id": "precon-mtg-azorius",
    "name": "[60] Azorius Angels & Control",
    "gameId": "mtg",
    "description": "60-card White/Blue control & flying finishers with Serra Angel, Lyra Dawnbringer, Counterspell & Supreme Verdict.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "mtg:b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d",
        "externalCardId": "b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d",
        "name": "Serra Angel",
        "type": "Creature — Angel",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/8/b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d.jpg?1787563091",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/8/b8c5e74c-96e7-4a1f-93b7-14d776fe4b2d.jpg?1787563091",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{3}{W}{W}",
          "typeLine": "Creature — Angel"
        },
        "effect": "Flying\nVigilance (Attacking doesn't cause this creature to tap.)",
        "accentColor": "#F3EFE0",
        "count": 3
      },
      {
        "cardId": "mtg:f9fa30b6-3a33-46fd-8b32-ac1cfa41500d",
        "externalCardId": "f9fa30b6-3a33-46fd-8b32-ac1cfa41500d",
        "name": "Lyra Dawnbringer",
        "type": "Legendary Creature — Angel",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/9/f9fa30b6-3a33-46fd-8b32-ac1cfa41500d.jpg?1787563101",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/9/f9fa30b6-3a33-46fd-8b32-ac1cfa41500d.jpg?1787563101",
        "stats": {
          "power": "5",
          "toughness": "5",
          "manaCost": "{3}{W}{W}",
          "typeLine": "Legendary Creature — Angel"
        },
        "effect": "Flying\nFirst strike (This creature deals combat damage before creatures without first strike.)\nLifelink (Damage dealt by this creature also causes you to gain that much life.)\nOther Angels you control get +1/+1 and have lifelink.",
        "accentColor": "#F3EFE0",
        "count": 2
      },
      {
        "cardId": "mtg:8ae6fc26-cfad-4da8-98d9-49c27c24d293",
        "externalCardId": "8ae6fc26-cfad-4da8-98d9-49c27c24d293",
        "name": "Giada, Font of Hope",
        "type": "Legendary Creature — Angel",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/a/8ae6fc26-cfad-4da8-98d9-49c27c24d293.jpg?1783909085",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/a/8ae6fc26-cfad-4da8-98d9-49c27c24d293.jpg?1783909085",
        "stats": {
          "power": "2",
          "toughness": "2",
          "manaCost": "{1}{W}",
          "typeLine": "Legendary Creature — Angel"
        },
        "effect": "Flying, vigilance\nEach other Angel you control enters with an additional +1/+1 counter on it for each Angel you already control.\n{T}: Add {W}. Spend this mana only to cast an Angel spell.",
        "accentColor": "#F3EFE0",
        "count": 4
      },
      {
        "cardId": "mtg:59adbd35-9959-4a0f-babf-46ea3c15f018",
        "externalCardId": "59adbd35-9959-4a0f-babf-46ea3c15f018",
        "name": "Resplendent Angel",
        "type": "Creature — Angel",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/9/59adbd35-9959-4a0f-babf-46ea3c15f018.jpg?1783913805",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/9/59adbd35-9959-4a0f-babf-46ea3c15f018.jpg?1783913805",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{1}{W}{W}",
          "typeLine": "Creature — Angel"
        },
        "effect": "Flying\nAt the beginning of each end step, if you gained 5 or more life this turn, create a 4/4 white Angel creature token with flying and vigilance.\n{3}{W}{W}{W}: Until end of turn, this creature gets +2/+2 and gains lifelink.",
        "accentColor": "#F3EFE0",
        "count": 3
      },
      {
        "cardId": "mtg:22b36ad5-bf4d-436a-9c3c-fa4acd0052fe",
        "externalCardId": "22b36ad5-bf4d-436a-9c3c-fa4acd0052fe",
        "name": "Snapcaster Mage",
        "type": "Creature — Human Wizard",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/2/22b36ad5-bf4d-436a-9c3c-fa4acd0052fe.jpg?1783907976",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/2/22b36ad5-bf4d-436a-9c3c-fa4acd0052fe.jpg?1783907976",
        "stats": {
          "power": "2",
          "toughness": "1",
          "manaCost": "{1}{U}",
          "typeLine": "Creature — Human Wizard"
        },
        "effect": "Flash\nWhen this creature enters, target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost. (You may cast that card from your graveyard for its flashback cost. Then exile it.)",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "mtg:4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "externalCardId": "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "name": "Counterspell",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg?1783909630",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/f/4f616706-ec97-4923-bb1e-11a69fbaa1f8.jpg?1783909630",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{U}{U}",
          "typeLine": "Instant"
        },
        "effect": "Counter target spell.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "mtg:f7e12477-d59f-442b-a678-1be746d0b7be",
        "externalCardId": "f7e12477-d59f-442b-a678-1be746d0b7be",
        "name": "Swords to Plowshares",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810",
        "thumbUrl": "https://cards.scryfall.io/small/front/f/7/f7e12477-d59f-442b-a678-1be746d0b7be.jpg?1789599810",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{W}",
          "typeLine": "Instant"
        },
        "effect": "Exile target creature. Its controller gains life equal to its power.",
        "accentColor": "#F3EFE0",
        "count": 4
      },
      {
        "cardId": "mtg:bbc99a51-1501-4525-a3cc-f48249b64bed",
        "externalCardId": "bbc99a51-1501-4525-a3cc-f48249b64bed",
        "name": "Opt",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/b/bbc99a51-1501-4525-a3cc-f48249b64bed.jpg?1783907102",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/b/bbc99a51-1501-4525-a3cc-f48249b64bed.jpg?1783907102",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{U}",
          "typeLine": "Instant"
        },
        "effect": "Scry 1. (Look at the top card of your library. You may put that card on the bottom.)\nDraw a card.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "mtg:4f28e706-c488-4525-ad8a-977a5fa77f80",
        "externalCardId": "4f28e706-c488-4525-ad8a-977a5fa77f80",
        "name": "Consider",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/f/4f28e706-c488-4525-ad8a-977a5fa77f80.jpg?1783904806",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/f/4f28e706-c488-4525-ad8a-977a5fa77f80.jpg?1783904806",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{U}",
          "typeLine": "Instant"
        },
        "effect": "Surveil 1. (Look at the top card of your library. You may put it into your graveyard.)\nDraw a card.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "mtg:3892f1c5-937e-4ef4-b6f9-e0c0ded070d0",
        "externalCardId": "3892f1c5-937e-4ef4-b6f9-e0c0ded070d0",
        "name": "Supreme Verdict",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/8/3892f1c5-937e-4ef4-b6f9-e0c0ded070d0.jpg?1783912514",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/8/3892f1c5-937e-4ef4-b6f9-e0c0ded070d0.jpg?1783912514",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{W}{W}{U}",
          "typeLine": "Sorcery"
        },
        "effect": "This spell can't be countered.\nDestroy all creatures.",
        "accentColor": "#E5A93B",
        "count": 3
      },
      {
        "cardId": "mtg:5d10b752-d9cb-419d-a5c4-d4ee1acb655e",
        "externalCardId": "5d10b752-d9cb-419d-a5c4-d4ee1acb655e",
        "name": "Teferi, Hero of Dominaria",
        "type": "Legendary Planeswalker — Teferi",
        "imageUrl": "https://cards.scryfall.io/normal/front/5/d/5d10b752-d9cb-419d-a5c4-d4ee1acb655e.jpg?1783934963",
        "thumbUrl": "https://cards.scryfall.io/small/front/5/d/5d10b752-d9cb-419d-a5c4-d4ee1acb655e.jpg?1783934963",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{3}{W}{U}",
          "typeLine": "Legendary Planeswalker — Teferi"
        },
        "effect": "+1: Draw a card. At the beginning of the next end step, untap up to two lands.\n−3: Put target nonland permanent into its owner's library third from the top.\n−8: You get an emblem with \"Whenever you draw a card, exile target permanent an opponent controls.\"",
        "accentColor": "#E5A93B",
        "count": 2
      },
      {
        "cardId": "mtg:b7285986-7e08-4969-86ef-452dc5bfdd9f",
        "externalCardId": "b7285986-7e08-4969-86ef-452dc5bfdd9f",
        "name": "Hallowed Fountain",
        "type": "Land — Plains Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/7/b7285986-7e08-4969-86ef-452dc5bfdd9f.jpg?1784036830",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/7/b7285986-7e08-4969-86ef-452dc5bfdd9f.jpg?1784036830",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Plains Island"
        },
        "effect": "({T}: Add {W} or {U}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 4
      },
      {
        "cardId": "mtg:3c726a60-8de7-4d5e-8ad5-8405e6ac36b5",
        "externalCardId": "3c726a60-8de7-4d5e-8ad5-8405e6ac36b5",
        "name": "Glacial Fortress",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/c/3c726a60-8de7-4d5e-8ad5-8405e6ac36b5.jpg?1789599901",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/c/3c726a60-8de7-4d5e-8ad5-8405e6ac36b5.jpg?1789599901",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "This land enters tapped unless you control a Plains or an Island.\n{T}: Add {W} or {U}.",
        "accentColor": "#E5A93B",
        "count": 4
      },
      {
        "cardId": "mtg:1335d293-3dd2-4f13-bd2c-22181f4528ee",
        "externalCardId": "1335d293-3dd2-4f13-bd2c-22181f4528ee",
        "name": "Island",
        "type": "Basic Land — Island",
        "imageUrl": "https://cards.scryfall.io/normal/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424",
        "thumbUrl": "https://cards.scryfall.io/small/front/1/3/1335d293-3dd2-4f13-bd2c-22181f4528ee.jpg?1791578424",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Island"
        },
        "effect": "({T}: Add {U}.)",
        "accentColor": "#38BDF8",
        "count": 9
      },
      {
        "cardId": "mtg:09ac862f-0a51-44dd-b86f-9412b8218b13",
        "externalCardId": "09ac862f-0a51-44dd-b86f-9412b8218b13",
        "name": "Plains",
        "type": "Basic Land — Plains",
        "imageUrl": "https://cards.scryfall.io/normal/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423",
        "thumbUrl": "https://cards.scryfall.io/small/front/0/9/09ac862f-0a51-44dd-b86f-9412b8218b13.jpg?1791578423",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Plains"
        },
        "effect": "({T}: Add {W}.)",
        "accentColor": "#F3EFE0",
        "count": 8
      }
    ]
  },
  {
    "id": "precon-mtg-golgari",
    "name": "[60] Golgari Midrange & Graveyard",
    "gameId": "mtg",
    "description": "60-card Black/Green value deck pairing Sheoldred, Tarmogoyf, Thoughtseize & Assassin's Trophy.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "mtg:6a0b230b-d391-4998-a3f7-7b158a0ec2cd",
        "externalCardId": "6a0b230b-d391-4998-a3f7-7b158a0ec2cd",
        "name": "Llanowar Elves",
        "type": "Creature — Elf Druid",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/a/6a0b230b-d391-4998-a3f7-7b158a0ec2cd.jpg?1783909057",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/a/6a0b230b-d391-4998-a3f7-7b158a0ec2cd.jpg?1783909057",
        "stats": {
          "power": "1",
          "toughness": "1",
          "manaCost": "{G}",
          "typeLine": "Creature — Elf Druid"
        },
        "effect": "{T}: Add {G}.",
        "accentColor": "#2FC27B",
        "count": 4
      },
      {
        "cardId": "mtg:8be5ee47-8f8a-4e3c-b1a1-9ca0e1fdec7f",
        "externalCardId": "8be5ee47-8f8a-4e3c-b1a1-9ca0e1fdec7f",
        "name": "Tarmogoyf",
        "type": "Creature — Lhurgoyf",
        "imageUrl": "https://cards.scryfall.io/normal/front/8/b/8be5ee47-8f8a-4e3c-b1a1-9ca0e1fdec7f.jpg?1789127270",
        "thumbUrl": "https://cards.scryfall.io/small/front/8/b/8be5ee47-8f8a-4e3c-b1a1-9ca0e1fdec7f.jpg?1789127270",
        "stats": {
          "power": "*",
          "toughness": "1+*",
          "manaCost": "{1}{G}",
          "typeLine": "Creature — Lhurgoyf"
        },
        "effect": "Tarmogoyf's power is equal to the number of card types among cards in all graveyards and its toughness is equal to that number plus 1.",
        "accentColor": "#2FC27B",
        "count": 4
      },
      {
        "cardId": "mtg:daa2a273-488f-4285-a069-ad159ad2d393",
        "externalCardId": "daa2a273-488f-4285-a069-ad159ad2d393",
        "name": "Graveyard Trespasser // Graveyard Glutton",
        "type": "Creature — Human Werewolf // Creature — Werewolf",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/a/daa2a273-488f-4285-a069-ad159ad2d393.jpg?1783925622",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/a/daa2a273-488f-4285-a069-ad159ad2d393.jpg?1783925622",
        "stats": {
          "power": "3",
          "toughness": "3",
          "manaCost": "{2}{B}",
          "typeLine": "Creature — Human Werewolf // Creature — Werewolf"
        },
        "effect": "Graveyard Trespasser: Ward—Discard a card.\nWhenever this creature enters or attacks, exile up to one target card from a graveyard. If a creature card was exiled this way, each opponent loses 1 life and you gain 1 life.\nDaybound (If a player casts no spells during their own turn, it becomes night next turn.) // Graveyard Glutton: Ward—Discard a card.\nWhenever this creature enters or attacks, exile up to two target cards from graveyards. For each creature card exiled this way, each opponent loses 1 life and you gain 1 life.\nNightbound (If a player casts at least two spells during their own turn, it becomes day next turn.)",
        "accentColor": "#A855F7",
        "count": 4
      },
      {
        "cardId": "mtg:d67be074-cdd4-41d9-ac89-0a0456c4e4b2",
        "externalCardId": "d67be074-cdd4-41d9-ac89-0a0456c4e4b2",
        "name": "Sheoldred, the Apocalypse",
        "type": "Legendary Creature — Phyrexian Praetor",
        "imageUrl": "https://cards.scryfall.io/normal/front/d/6/d67be074-cdd4-41d9-ac89-0a0456c4e4b2.jpg?1783921327",
        "thumbUrl": "https://cards.scryfall.io/small/front/d/6/d67be074-cdd4-41d9-ac89-0a0456c4e4b2.jpg?1783921327",
        "stats": {
          "power": "4",
          "toughness": "5",
          "manaCost": "{2}{B}{B}",
          "typeLine": "Legendary Creature — Phyrexian Praetor"
        },
        "effect": "Deathtouch\nWhenever you draw a card, you gain 2 life.\nWhenever an opponent draws a card, they lose 2 life.",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "mtg:e41cf82d-3213-47ce-a015-6e51a8b07e4f",
        "externalCardId": "e41cf82d-3213-47ce-a015-6e51a8b07e4f",
        "name": "Questing Beast",
        "type": "Legendary Creature — Beast",
        "imageUrl": "https://cards.scryfall.io/normal/front/e/4/e41cf82d-3213-47ce-a015-6e51a8b07e4f.jpg?1783932604",
        "thumbUrl": "https://cards.scryfall.io/small/front/e/4/e41cf82d-3213-47ce-a015-6e51a8b07e4f.jpg?1783932604",
        "stats": {
          "power": "4",
          "toughness": "4",
          "manaCost": "{2}{G}{G}",
          "typeLine": "Legendary Creature — Beast"
        },
        "effect": "Vigilance, deathtouch, haste\nQuesting Beast can't be blocked by creatures with power 2 or less.\nCombat damage that would be dealt by creatures you control can't be prevented.\nWhenever Questing Beast deals combat damage to an opponent, it deals that much damage to target planeswalker that player controls.",
        "accentColor": "#2FC27B",
        "count": 3
      },
      {
        "cardId": "mtg:39704000-65d3-4d39-849e-a3b617376bbc",
        "externalCardId": "39704000-65d3-4d39-849e-a3b617376bbc",
        "name": "Eternal Witness",
        "type": "Creature — Human Shaman",
        "imageUrl": "https://cards.scryfall.io/normal/front/3/9/39704000-65d3-4d39-849e-a3b617376bbc.jpg?1783915632",
        "thumbUrl": "https://cards.scryfall.io/small/front/3/9/39704000-65d3-4d39-849e-a3b617376bbc.jpg?1783915632",
        "stats": {
          "power": "2",
          "toughness": "1",
          "manaCost": "{1}{G}{G}",
          "typeLine": "Creature — Human Shaman"
        },
        "effect": "When this creature enters, you may return target card from your graveyard to your hand.",
        "accentColor": "#2FC27B",
        "count": 3
      },
      {
        "cardId": "mtg:b281a308-ab6b-47b6-bec7-632c9aaecede",
        "externalCardId": "b281a308-ab6b-47b6-bec7-632c9aaecede",
        "name": "Thoughtseize",
        "type": "Sorcery",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg?1783930173",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg?1783930173",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{B}",
          "typeLine": "Sorcery"
        },
        "effect": "Target player reveals their hand. You choose a nonland card from it. That player discards that card. You lose 2 life.",
        "accentColor": "#A855F7",
        "count": 4
      },
      {
        "cardId": "mtg:6e9d8fe4-fd9b-4923-92bf-7dd6b8fa02e7",
        "externalCardId": "6e9d8fe4-fd9b-4923-92bf-7dd6b8fa02e7",
        "name": "Fatal Push",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/6/e/6e9d8fe4-fd9b-4923-92bf-7dd6b8fa02e7.jpg?1783930180",
        "thumbUrl": "https://cards.scryfall.io/small/front/6/e/6e9d8fe4-fd9b-4923-92bf-7dd6b8fa02e7.jpg?1783930180",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{B}",
          "typeLine": "Instant"
        },
        "effect": "Destroy target creature if it has mana value 2 or less.\nRevolt — Destroy that creature if it has mana value 4 or less instead if a permanent left the battlefield under your control this turn.",
        "accentColor": "#A855F7",
        "count": 4
      },
      {
        "cardId": "mtg:aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03",
        "externalCardId": "aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03",
        "name": "Assassin's Trophy",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/a/aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03.jpg?1783903757",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/a/aaf258fc-3ba4-4b83-bdbf-10a07e0b6c03.jpg?1783903757",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{B}{G}",
          "typeLine": "Instant"
        },
        "effect": "Destroy target permanent an opponent controls. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.",
        "accentColor": "#E5A93B",
        "count": 4
      },
      {
        "cardId": "mtg:7fdafc6a-a53e-421d-8494-2a34f945d178",
        "externalCardId": "7fdafc6a-a53e-421d-8494-2a34f945d178",
        "name": "Go for the Throat",
        "type": "Instant",
        "imageUrl": "https://cards.scryfall.io/normal/front/7/f/7fdafc6a-a53e-421d-8494-2a34f945d178.jpg?1783908726",
        "thumbUrl": "https://cards.scryfall.io/small/front/7/f/7fdafc6a-a53e-421d-8494-2a34f945d178.jpg?1783908726",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "{1}{B}",
          "typeLine": "Instant"
        },
        "effect": "Destroy target nonartifact creature.",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "mtg:ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd",
        "externalCardId": "ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd",
        "name": "Overgrown Tomb",
        "type": "Land — Swamp Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/a/d/ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd.jpg?1793894789",
        "thumbUrl": "https://cards.scryfall.io/small/front/a/d/ad7e18e2-c033-4b6c-86e8-d0e5cc824cfd.jpg?1793894789",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land — Swamp Forest"
        },
        "effect": "({T}: Add {B} or {G}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
        "accentColor": "#E5A93B",
        "count": 4
      },
      {
        "cardId": "mtg:4d6f6c96-f813-4864-b4e1-b2a0aa8be1e8",
        "externalCardId": "4d6f6c96-f813-4864-b4e1-b2a0aa8be1e8",
        "name": "Woodland Cemetery",
        "type": "Land",
        "imageUrl": "https://cards.scryfall.io/normal/front/4/d/4d6f6c96-f813-4864-b4e1-b2a0aa8be1e8.jpg?1783903713",
        "thumbUrl": "https://cards.scryfall.io/small/front/4/d/4d6f6c96-f813-4864-b4e1-b2a0aa8be1e8.jpg?1783903713",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Land"
        },
        "effect": "This land enters tapped unless you control a Swamp or a Forest.\n{T}: Add {B} or {G}.",
        "accentColor": "#E5A93B",
        "count": 4
      },
      {
        "cardId": "mtg:b233b117-9369-45c1-80c5-cc857386b6be",
        "externalCardId": "b233b117-9369-45c1-80c5-cc857386b6be",
        "name": "Swamp",
        "type": "Basic Land — Swamp",
        "imageUrl": "https://cards.scryfall.io/normal/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437",
        "thumbUrl": "https://cards.scryfall.io/small/front/b/2/b233b117-9369-45c1-80c5-cc857386b6be.jpg?1791578437",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Swamp"
        },
        "effect": "({T}: Add {B}.)",
        "accentColor": "#A855F7",
        "count": 8
      },
      {
        "cardId": "mtg:2e781bfd-f8cb-4d20-b977-4359f3a21311",
        "externalCardId": "2e781bfd-f8cb-4d20-b977-4359f3a21311",
        "name": "Forest",
        "type": "Basic Land — Forest",
        "imageUrl": "https://cards.scryfall.io/normal/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317",
        "thumbUrl": "https://cards.scryfall.io/small/front/2/e/2e781bfd-f8cb-4d20-b977-4359f3a21311.jpg?1791578317",
        "stats": {
          "power": "-",
          "toughness": "-",
          "manaCost": "",
          "typeLine": "Basic Land — Forest"
        },
        "effect": "({T}: Add {G}.)",
        "accentColor": "#2FC27B",
        "count": 8
      }
    ]
  },
  {
    "id": "precon-pkmn-charizard",
    "name": "[60] Charizard ex — Flame Accelerator",
    "gameId": "pokemon",
    "description": "60-card Standard deck featuring Charizard ex, Pidgeot ex search engine, Rare Candy & Boss's Orders.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "pokemon:det1-4",
        "externalCardId": "det1-4",
        "name": "Charmander",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/sm/det1/4/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sm/det1/4/low.webp",
        "stats": {
          "hp": 60,
          "types": "Fire",
          "stage": "Basic",
          "attack": "Reckless Charge (20)",
          "weakness": "Water ×2"
        },
        "effect": "Reckless Charge (20): This Pokémon does 10 damage to itself. | Weakness: Water ×2",
        "accentColor": "#F97316",
        "count": 4
      },
      {
        "cardId": "pokemon:sv03.5-005",
        "externalCardId": "sv03.5-005",
        "name": "Charmeleon",
        "type": "Pokémon · Stage1",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv03.5/005/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv03.5/005/low.webp",
        "stats": {
          "hp": 100,
          "types": "Fire",
          "stage": "Stage1",
          "attack": "Combustion (20)",
          "weakness": "Water ×2"
        },
        "effect": "Combustion (20) | Fire Blast (90): Discard an Energy from this Pokémon. | Weakness: Water ×2",
        "accentColor": "#F97316",
        "count": 2
      },
      {
        "cardId": "pokemon:sv03-125",
        "externalCardId": "sv03-125",
        "name": "Charizard ex",
        "type": "Pokémon · Stage2",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv03/125/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv03/125/low.webp",
        "stats": {
          "hp": 330,
          "types": "Darkness",
          "stage": "Stage2",
          "attack": "Burning Darkness (180+)",
          "weakness": "Grass ×2"
        },
        "effect": "[Ability] Infernal Reign: When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may search your deck for up to 3 Basic {R} Energy cards and attach them to your Pokémon in any way you like. Then, shuffle your deck. | Burning Darkness (180+): This attack does 30 more damage for each Prize card your opponent has taken. | Weakness: Grass ×2",
        "accentColor": "#8B5CF6",
        "count": 3
      },
      {
        "cardId": "pokemon:sv03-162",
        "externalCardId": "sv03-162",
        "name": "Pidgey",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv03/162/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv03/162/low.webp",
        "stats": {
          "hp": 60,
          "types": "Colorless",
          "stage": "Basic",
          "attack": "Gust (20)",
          "weakness": "Lightning ×2"
        },
        "effect": "Gust (20) | Weakness: Lightning ×2",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:sv03-164",
        "externalCardId": "sv03-164",
        "name": "Pidgeot ex",
        "type": "Pokémon · Stage2",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv03/164/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv03/164/low.webp",
        "stats": {
          "hp": 280,
          "types": "Colorless",
          "stage": "Stage2",
          "attack": "Blustery Wind (120)",
          "weakness": "Lightning ×2"
        },
        "effect": "[Ability] Quick Search: Once during your turn, you may search your deck for a card and put it into your hand. Then, shuffle your deck. You can't use more than 1 Quick Search Ability each turn. | Blustery Wind (120): You may discard a Stadium in play. | Weakness: Lightning ×2",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:swsh10.5-011",
        "externalCardId": "swsh10.5-011",
        "name": "Radiant Charizard",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh10.5/011/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh10.5/011/low.webp",
        "stats": {
          "hp": 160,
          "types": "Fire",
          "stage": "Basic",
          "attack": "Combustion Blast (250)",
          "weakness": "Water ×2"
        },
        "effect": "[Ability] Excited Heart: This Pokémon's attacks cost Colorless less for each Prize card your opponent has taken. | Combustion Blast (250): During your next turn, this Pokémon can't use Combustion Blast. | Weakness: Water ×2",
        "accentColor": "#F97316",
        "count": 1
      },
      {
        "cardId": "pokemon:swsh9-022",
        "externalCardId": "swsh9-022",
        "name": "Entei V",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh9/022/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh9/022/low.webp",
        "stats": {
          "hp": 230,
          "types": "Fire",
          "stage": "Basic",
          "attack": "Burning Rondo (20+)",
          "weakness": "Water ×2"
        },
        "effect": "[Ability] Fleet-Footed: Once during your turn, if this Pokémon is in the Active Spot, you may draw a card. | Burning Rondo (20+): This attack does 20 more damage for each Benched Pokémon (both yours and your opponent's). | Weakness: Water ×2",
        "accentColor": "#F97316",
        "count": 2
      },
      {
        "cardId": "pokemon:pop5-7",
        "externalCardId": "pop5-7",
        "name": "Rare Candy",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/pop/pop5/7/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/pop/pop5/7/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Choose 1 of your Basic Pokémon in play. If you have a Stage 1 or Stage 2 card that evolves from that Pokémon in your hand, put that card on the Basic Pokémon. (This counts as evolving that Pokémon.)",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:bw10-90",
        "externalCardId": "bw10-90",
        "name": "Ultra Ball",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/bw10/90/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/bw10/90/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard 2 cards from your hand. (If you can’t discard 2 cards, you can’t play this card.) Search your deck for a Pokémon, reveal it, and put it into your hand. Shuffle your deck afterward.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv04.5-084",
        "externalCardId": "sv04.5-084",
        "name": "Nest Ball",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/084/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/084/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Search your deck for a Basic Pokémon and put it onto your Bench. Then, shuffle your deck.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv01-166",
        "externalCardId": "sv01-166",
        "name": "Arven",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv01/166/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv01/166/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Search your deck for an Item card and a Pokémon Tool card, reveal them, and put them into your hand. Then, shuffle your deck.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv04.5-080",
        "externalCardId": "sv04.5-080",
        "name": "Iono",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/080/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/080/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Each player shuffles their hand and puts it on the bottom of their deck. If either player put any cards on the bottom of their deck in this way, each player draws a card for each of their remaining Prize cards.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:swsh10.5-078",
        "externalCardId": "swsh10.5-078",
        "name": "Professor's Research",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh10.5/078/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh10.5/078/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard your hand and draw 7 cards.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:me01-114",
        "externalCardId": "me01-114",
        "name": "Boss's Orders",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/me/me01/114/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/me/me01/114/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Switch in 1 of your opponent's Benched Pokémon to the Active Spot.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:dv1-20",
        "externalCardId": "dv1-20",
        "name": "Super Rod",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/dv1/20/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/dv1/20/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Shuffle 3 in any combination of Pokémon and basic Energy cards from your discard pile back into your deck. You may play as many Item cards as you like during your turn (before your attack).",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:xy0-38",
        "externalCardId": "xy0-38",
        "name": "Switch",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/xy/xy0/38/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/xy/xy0/38/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Switch your Active Pokémon with 1 of your Benched Pokémon.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-98",
        "externalCardId": "base1-98",
        "name": "Fire Energy",
        "type": "Basic Energy",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/98/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/98/low.webp",
        "stats": {
          "hp": "-",
          "types": "Energy",
          "stage": "Basic Energy",
          "attack": "-"
        },
        "effect": "Provides 1 Fire Energy.",
        "accentColor": "#38BDF8",
        "count": 14
      }
    ]
  },
  {
    "id": "precon-pkmn-gardevoir",
    "name": "[60] Gardevoir ex — Psychic Surge",
    "gameId": "pokemon",
    "description": "60-card Standard Psychic engine pairing Gardevoir ex, Mew ex, Drifloon & Scream Tail with Bravery Charm.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "pokemon:pop7-15",
        "externalCardId": "pop7-15",
        "name": "Ralts",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/pop/pop7/15/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/pop/pop7/15/low.webp",
        "stats": {
          "hp": 60,
          "types": "Psychic",
          "stage": "Basic",
          "attack": "Smack (10)",
          "weakness": "Psychic +10"
        },
        "effect": "Smack (10) | Confuse Ray: Flip a coin. If heads, the Defending Pokémon is now Confused. | Weakness: Psychic +10",
        "accentColor": "#A855F7",
        "count": 4
      },
      {
        "cardId": "pokemon:pop7-8",
        "externalCardId": "pop7-8",
        "name": "Kirlia",
        "type": "Pokémon · Stage1",
        "imageUrl": "https://assets.tcgdex.net/en/pop/pop7/8/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/pop/pop7/8/low.webp",
        "stats": {
          "hp": 80,
          "types": "Psychic",
          "stage": "Stage1",
          "attack": "Psychic Research",
          "weakness": "Psychic +20"
        },
        "effect": "Psychic Research: Search your discard pile for a Supporter card and use the effect of that card as the effect of this attack. (The Supporter card remains in your discard pile.) | Telekinesis: Choose 1 of your opponent's Pokémon. This attack does 40 damage to that Pokémon. This attack's damage isn't affected by Weakness or Resistance. | Weakness: Psychic +20",
        "accentColor": "#A855F7",
        "count": 4
      },
      {
        "cardId": "pokemon:sv04.5-029",
        "externalCardId": "sv04.5-029",
        "name": "Gardevoir ex",
        "type": "Pokémon · Stage2",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/029/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/029/low.webp",
        "stats": {
          "hp": 310,
          "types": "Psychic",
          "stage": "Stage2",
          "attack": "Miracle Force (190)",
          "weakness": "Darkness ×2"
        },
        "effect": "[Ability] Psychic Embrace: As often as you like during your turn, you may attach a Basic {P} Energy card from your discard pile to 1 of your {P} Pokémon. If you attached Energy to a Pokémon in this way, put 2 damage counters on that Pokémon. You can't use this Ability on a Pokémon that would be Knocked Out. | Miracle Force (190): This Pokémon recovers from all Special Conditions. | Weakness: Darkness ×2",
        "accentColor": "#A855F7",
        "count": 3
      },
      {
        "cardId": "pokemon:svp-053",
        "externalCardId": "svp-053",
        "name": "Mew ex",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/sv/svp/053/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/svp/053/low.webp",
        "stats": {
          "hp": 180,
          "types": "Psychic",
          "stage": "Basic",
          "attack": "Genome Hacking",
          "weakness": "Darkness ×2"
        },
        "effect": "[Ability] Restart: Once during your turn, you may draw cards until you have 3 cards in your hand. | Genome Hacking: Choose 1 of your opponent's Active Pokémon's attacks and use it as this attack. | Weakness: Darkness ×2",
        "accentColor": "#A855F7",
        "count": 2
      },
      {
        "cardId": "pokemon:pop6-6",
        "externalCardId": "pop6-6",
        "name": "Drifloon",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/pop/pop6/6/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/pop/pop6/6/low.webp",
        "stats": {
          "hp": 60,
          "types": "Psychic",
          "stage": "Basic",
          "attack": "Blowing Wind",
          "weakness": "Darkness +10"
        },
        "effect": "Blowing Wind: Flip a coin. If heads, put 1 of your Benched Pokémon and all cards attached to it on top of your deck. Shuffle your deck afterward. | Ominous Wind (10): Flip a coin. If heads, the Defending Pokémon is now Confused and can't retreat during your opponent's next turn. | Weakness: Darkness +10",
        "accentColor": "#A855F7",
        "count": 2
      },
      {
        "cardId": "pokemon:sv08.5-042",
        "externalCardId": "sv08.5-042",
        "name": "Scream Tail",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv08.5/042/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv08.5/042/low.webp",
        "stats": {
          "hp": 90,
          "types": "Psychic",
          "stage": "Basic",
          "attack": "Slap (30)",
          "weakness": "Darkness ×2"
        },
        "effect": "Slap (30) | Roaring Scream: This attack does 20 damage to 1 of your opponent's Pokémon for each damage counter on this Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.) | Weakness: Darkness ×2",
        "accentColor": "#A855F7",
        "count": 2
      },
      {
        "cardId": "pokemon:dp5-2",
        "externalCardId": "dp5-2",
        "name": "Cresselia",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/dp/dp5/2/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/dp/dp5/2/low.webp",
        "stats": {
          "hp": 70,
          "types": "Psychic",
          "stage": "Basic",
          "attack": "Future Sight",
          "weakness": "Psychic +20"
        },
        "effect": "Future Sight: Look at the top 5 cards of either player's deck and put them back on top of that player's deck in any order. | Healing Light (40): Remove 1 damage counter from each of your Pokémon. | Weakness: Psychic +20",
        "accentColor": "#A855F7",
        "count": 1
      },
      {
        "cardId": "pokemon:bw10-90",
        "externalCardId": "bw10-90",
        "name": "Ultra Ball",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/bw10/90/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/bw10/90/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard 2 cards from your hand. (If you can’t discard 2 cards, you can’t play this card.) Search your deck for a Pokémon, reveal it, and put it into your hand. Shuffle your deck afterward.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv04.5-084",
        "externalCardId": "sv04.5-084",
        "name": "Nest Ball",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/084/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/084/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Search your deck for a Basic Pokémon and put it onto your Bench. Then, shuffle your deck.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:pop5-7",
        "externalCardId": "pop5-7",
        "name": "Rare Candy",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/pop/pop5/7/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/pop/pop5/7/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Choose 1 of your Basic Pokémon in play. If you have a Stage 1 or Stage 2 card that evolves from that Pokémon in your hand, put that card on the Basic Pokémon. (This counts as evolving that Pokémon.)",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:sv04.5-080",
        "externalCardId": "sv04.5-080",
        "name": "Iono",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/080/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/080/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Each player shuffles their hand and puts it on the bottom of their deck. If either player put any cards on the bottom of their deck in this way, each player draws a card for each of their remaining Prize cards.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:swsh10.5-078",
        "externalCardId": "swsh10.5-078",
        "name": "Professor's Research",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh10.5/078/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh10.5/078/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard your hand and draw 7 cards.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:me01-114",
        "externalCardId": "me01-114",
        "name": "Boss's Orders",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/me/me01/114/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/me/me01/114/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Switch in 1 of your opponent's Benched Pokémon to the Active Spot.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:sm4-91",
        "externalCardId": "sm4-91",
        "name": "Counter Catcher",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sm/sm4/91/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sm/sm4/91/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "You can play this card only if you have more Prize cards remaining than your opponent.\n\nSwitch 1 of your opponent’s Benched Pokémon with their Active Pokémon.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:sv02-173",
        "externalCardId": "sv02-173",
        "name": "Bravery Charm",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv02/173/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv02/173/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "The Basic Pokémon this card is attached to gets +50 HP.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:dv1-20",
        "externalCardId": "dv1-20",
        "name": "Super Rod",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/dv1/20/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/dv1/20/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Shuffle 3 in any combination of Pokémon and basic Energy cards from your discard pile back into your deck. You may play as many Item cards as you like during your turn (before your attack).",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-101",
        "externalCardId": "base1-101",
        "name": "Psychic Energy",
        "type": "Basic Energy",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/101/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/101/low.webp",
        "stats": {
          "hp": "-",
          "types": "Energy",
          "stage": "Basic Energy",
          "attack": "-"
        },
        "effect": "Provides 1 Psychic Energy.",
        "accentColor": "#38BDF8",
        "count": 14
      }
    ]
  },
  {
    "id": "precon-pkmn-blastoise",
    "name": "[60] Chien-Pao & Baxcalibur — Hydro Frost",
    "gameId": "pokemon",
    "description": "60-card Standard Water burst deck using Baxcalibur Energy acceleration, Chien-Pao ex & Irida.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "pokemon:svp-030",
        "externalCardId": "svp-030",
        "name": "Chien-Pao ex",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/sv/svp/030/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/svp/030/low.webp",
        "stats": {
          "hp": 220,
          "types": "Water",
          "stage": "Basic",
          "attack": "Hail Blade (60×)",
          "weakness": "Metal ×2"
        },
        "effect": "[Ability] Shivery Chill: Once during your turn, if this Pokémon is in the Active Spot, you may search your deck for up to 2 Basic {W} Energy cards, reveal them, and put them into your hand. Then, shuffle your deck. | Hail Blade (60×): You may discard any amount of {W} Energy from your Pokémon. This attack does 60 damage for each card you discarded in this way. | Weakness: Metal ×2",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:sv04.5-017",
        "externalCardId": "sv04.5-017",
        "name": "Frigibax",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/017/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/017/low.webp",
        "stats": {
          "hp": 70,
          "types": "Water",
          "stage": "Basic",
          "attack": "Collect",
          "weakness": "Metal ×2"
        },
        "effect": "Collect: Draw a card. | Beat (20) | Weakness: Metal ×2",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv02-059",
        "externalCardId": "sv02-059",
        "name": "Arctibax",
        "type": "Pokémon · Stage1",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv02/059/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv02/059/low.webp",
        "stats": {
          "hp": 90,
          "types": "Water",
          "stage": "Stage1",
          "attack": "Sharp Fin (40)",
          "weakness": "Metal ×2"
        },
        "effect": "Sharp Fin (40) | Frost Smash (80) | Weakness: Metal ×2",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:svp-019",
        "externalCardId": "svp-019",
        "name": "Baxcalibur",
        "type": "Pokémon · Stage2",
        "imageUrl": "https://assets.tcgdex.net/en/sv/svp/019/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/svp/019/low.webp",
        "stats": {
          "hp": 160,
          "types": "Water",
          "stage": "Stage2",
          "attack": "Buster Tail (130)",
          "weakness": "Metal ×2"
        },
        "effect": "[Ability] Super Cold: As often as you like during your turn, you may attach a Basic {W} Energy card from your hand to 1 of your Pokémon. | Buster Tail (130) | Weakness: Metal ×2",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:swsh10-046",
        "externalCardId": "swsh10-046",
        "name": "Radiant Greninja",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh10/046/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh10/046/low.webp",
        "stats": {
          "hp": 130,
          "types": "Water",
          "stage": "Basic",
          "attack": "Moonlight Shuriken",
          "weakness": "Lightning ×2"
        },
        "effect": "[Ability] Concealed Cards: You must discard an Energy card from your hand in order to use this Ability. Once during your turn, you may draw 2 cards. | Moonlight Shuriken: Discard 2 Energy from this Pokémon. This attack does 90 damage to 2 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.) | Weakness: Lightning ×2",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "pokemon:swsh9-120",
        "externalCardId": "swsh9-120",
        "name": "Bidoof",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh9/120/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh9/120/low.webp",
        "stats": {
          "hp": 70,
          "types": "Colorless",
          "stage": "Basic",
          "attack": "Rollout (30)",
          "weakness": "Fighting ×2"
        },
        "effect": "Rollout (30) | Weakness: Fighting ×2",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:swsh9-121",
        "externalCardId": "swsh9-121",
        "name": "Bibarel",
        "type": "Pokémon · Stage1",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh9/121/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh9/121/low.webp",
        "stats": {
          "hp": 120,
          "types": "Colorless",
          "stage": "Stage1",
          "attack": "Tail Smash (100)",
          "weakness": "Fighting ×2"
        },
        "effect": "[Ability] Industrious Incisors: Once during your turn, you may draw cards until you have 5 cards in your hand. | Tail Smash (100): Flip a coin. If tails, this attack does nothing. | Weakness: Fighting ×2",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:swsh10-147",
        "externalCardId": "swsh10-147",
        "name": "Irida",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/swsh/swsh10/147/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/swsh/swsh10/147/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Search your deck for a Water Pokémon and an Item card, reveal them, and put them into your hand. Then, shuffle your deck.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:bw10-90",
        "externalCardId": "bw10-90",
        "name": "Ultra Ball",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/bw10/90/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/bw10/90/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard 2 cards from your hand. (If you can’t discard 2 cards, you can’t play this card.) Search your deck for a Pokémon, reveal it, and put it into your hand. Shuffle your deck afterward.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv04.5-084",
        "externalCardId": "sv04.5-084",
        "name": "Nest Ball",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/084/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/084/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Search your deck for a Basic Pokémon and put it onto your Bench. Then, shuffle your deck.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:pop5-7",
        "externalCardId": "pop5-7",
        "name": "Rare Candy",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/pop/pop5/7/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/pop/pop5/7/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Choose 1 of your Basic Pokémon in play. If you have a Stage 1 or Stage 2 card that evolves from that Pokémon in your hand, put that card on the Basic Pokémon. (This counts as evolving that Pokémon.)",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:bw9-103",
        "externalCardId": "bw9-103",
        "name": "Superior Energy Retrieval",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/bw9/103/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/bw9/103/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard 2 cards from your hand. (If you can’t discard 2 cards, you can’t play this card.) Put 4 basic Energy cards from your discard pile into your hand. (You can’t choose a card you discarded with the effect of this card.)",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:sv04.5-080",
        "externalCardId": "sv04.5-080",
        "name": "Iono",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/sv/sv04.5/080/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/sv/sv04.5/080/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Each player shuffles their hand and puts it on the bottom of their deck. If either player put any cards on the bottom of their deck in this way, each player draws a card for each of their remaining Prize cards.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:me01-114",
        "externalCardId": "me01-114",
        "name": "Boss's Orders",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/me/me01/114/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/me/me01/114/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Switch in 1 of your opponent's Benched Pokémon to the Active Spot.",
        "accentColor": "#38BDF8",
        "count": 3
      },
      {
        "cardId": "pokemon:dv1-20",
        "externalCardId": "dv1-20",
        "name": "Super Rod",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/bw/dv1/20/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/bw/dv1/20/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Shuffle 3 in any combination of Pokémon and basic Energy cards from your discard pile back into your deck. You may play as many Item cards as you like during your turn (before your attack).",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:xy0-38",
        "externalCardId": "xy0-38",
        "name": "Switch",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/xy/xy0/38/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/xy/xy0/38/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Switch your Active Pokémon with 1 of your Benched Pokémon.",
        "accentColor": "#38BDF8",
        "count": 1
      },
      {
        "cardId": "pokemon:base1-102",
        "externalCardId": "base1-102",
        "name": "Water Energy",
        "type": "Basic Energy",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/102/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/102/low.webp",
        "stats": {
          "hp": "-",
          "types": "Energy",
          "stage": "Basic Energy",
          "attack": "-"
        },
        "effect": "Provides 1 Water Energy.",
        "accentColor": "#38BDF8",
        "count": 14
      }
    ]
  },
  {
    "id": "precon-pkmn-classic-20",
    "name": "[20] Retro Base Set — Pikachu & Mewtwo",
    "gameId": "pokemon",
    "description": "20-card fast classic deck featuring Base Set Pikachu, Raichu, Mewtwo, Zapdos & Professor Oak.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "pokemon:base1-58",
        "externalCardId": "base1-58",
        "name": "Pikachu",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/58/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/58/low.webp",
        "stats": {
          "hp": 40,
          "types": "Lightning",
          "stage": "Basic",
          "attack": "Gnaw (10)",
          "weakness": "Fighting ×2"
        },
        "effect": "Gnaw (10) | Thunder Jolt (30): Flip a coin. If tails, Pikachu does 10 damage to itself. | Weakness: Fighting ×2",
        "accentColor": "#FACC15",
        "count": 3
      },
      {
        "cardId": "pokemon:base1-14",
        "externalCardId": "base1-14",
        "name": "Raichu",
        "type": "Pokémon · Stage1",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/14/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/14/low.webp",
        "stats": {
          "hp": 80,
          "types": "Lightning",
          "stage": "Stage1",
          "attack": "Agility (20)",
          "weakness": "Fighting ×2"
        },
        "effect": "Agility (20): Flip a coin. If heads, during your opponent's next turn, prevent all effects of attacks, including damage, done to Raichu. | Thunder (60): Flip a coin. If tails, Raichu does 30 damage to itself. | Weakness: Fighting ×2",
        "accentColor": "#FACC15",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-10",
        "externalCardId": "base1-10",
        "name": "Mewtwo",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/10/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/10/low.webp",
        "stats": {
          "hp": 60,
          "types": "Psychic",
          "stage": "Basic",
          "attack": "Psychic (10+)",
          "weakness": "Psychic ×2"
        },
        "effect": "Psychic (10+): Does 10 damage plus 10 more damage for each Energy card attached to the Defending Pokémon. | Barrier: Discard 1 Energy card attached to Mewtwo in order to use this attack. During your opponent's next turn, prevent all effects of attacks, including damage, done to Mewtwo. | Weakness: Psychic ×2",
        "accentColor": "#A855F7",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-16",
        "externalCardId": "base1-16",
        "name": "Zapdos",
        "type": "Pokémon · Basic",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/16/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/16/low.webp",
        "stats": {
          "hp": 90,
          "types": "Lightning",
          "stage": "Basic",
          "attack": "Thunder (60)"
        },
        "effect": "Thunder (60): Flip a coin. If tails, Zapdos does 30 damage to itself. | Thunderbolt (100): Discard all Energy cards attached to Zapdos in order to use this attack.",
        "accentColor": "#FACC15",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-88",
        "externalCardId": "base1-88",
        "name": "Professor Oak",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/88/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/88/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Discard your hand, then draw 7 cards.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-91",
        "externalCardId": "base1-91",
        "name": "Bill",
        "type": "Trainer",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/91/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/91/low.webp",
        "stats": {
          "hp": "-",
          "types": "Trainer",
          "stage": "Trainer",
          "attack": "-"
        },
        "effect": "Draw 2 cards.",
        "accentColor": "#38BDF8",
        "count": 2
      },
      {
        "cardId": "pokemon:base1-100",
        "externalCardId": "base1-100",
        "name": "Lightning Energy",
        "type": "Basic Energy",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/100/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/100/low.webp",
        "stats": {
          "hp": "-",
          "types": "Energy",
          "stage": "Basic Energy",
          "attack": "-"
        },
        "effect": "Provides 1 Lightning Energy.",
        "accentColor": "#38BDF8",
        "count": 4
      },
      {
        "cardId": "pokemon:base1-101",
        "externalCardId": "base1-101",
        "name": "Psychic Energy",
        "type": "Basic Energy",
        "imageUrl": "https://assets.tcgdex.net/en/base/base1/101/high.webp",
        "thumbUrl": "https://assets.tcgdex.net/en/base/base1/101/low.webp",
        "stats": {
          "hp": "-",
          "types": "Energy",
          "stage": "Basic Energy",
          "attack": "-"
        },
        "effect": "Provides 1 Psychic Energy.",
        "accentColor": "#38BDF8",
        "count": 3
      }
    ]
  },
  {
    "id": "precon-custom-homebrew",
    "name": "[20] Cyber-Arcane Vanguard",
    "gameId": "custom-template",
    "description": "20-card balanced Homebrew starter featuring Spark Cat, Cardboard Dragon, Neon Kitsune & Mirror Ward.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "custom-template:starter-spark-cat",
        "externalCardId": "starter-spark-cat",
        "name": "Spark Cat",
        "type": "Creature",
        "stats": {
          "power": 30,
          "shield": 15,
          "cost": 2
        },
        "effect": "When played, flash cyan LEDs and deal 10 bonus zap damage.",
        "accentColor": "#06b6d4",
        "count": 3
      },
      {
        "cardId": "custom-template:starter-neon-kitsune",
        "externalCardId": "starter-neon-kitsune",
        "name": "Neon Kitsune",
        "type": "Creature",
        "stats": {
          "power": 35,
          "shield": 20,
          "cost": 3
        },
        "effect": "Draw 1 card when summoned. Gains +10 Power if you control another Creature.",
        "accentColor": "#38bdf8",
        "count": 3
      },
      {
        "cardId": "custom-template:starter-aegis-golem",
        "externalCardId": "starter-aegis-golem",
        "name": "Aegis Golem",
        "type": "Defender",
        "stats": {
          "power": 25,
          "shield": 50,
          "cost": 4
        },
        "effect": "Absorbs the first 20 damage dealt to you each turn.",
        "accentColor": "#2fc27b",
        "count": 3
      },
      {
        "cardId": "custom-template:starter-cardboard-dragon",
        "externalCardId": "starter-cardboard-dragon",
        "name": "Cardboard Dragon",
        "type": "Boss",
        "stats": {
          "power": 55,
          "shield": 40,
          "cost": 5
        },
        "effect": "Breathes holographic fire across the glass toward your opponent.",
        "accentColor": "#f97316",
        "count": 2
      },
      {
        "cardId": "custom-template:starter-reverse-uno",
        "externalCardId": "starter-reverse-uno",
        "name": "Mirror Ward",
        "type": "Counter",
        "stats": {
          "power": 0,
          "shield": 35,
          "cost": 1
        },
        "effect": "Reflect the incoming attack back to the attacker.",
        "accentColor": "#a855f7",
        "count": 3
      },
      {
        "cardId": "custom-template:starter-overclock",
        "externalCardId": "starter-overclock",
        "name": "Overclock Surge",
        "type": "Spell",
        "stats": {
          "power": 20,
          "shield": 0,
          "cost": 2
        },
        "effect": "Target ally gains +25 Power until end of turn.",
        "accentColor": "#ff5422",
        "count": 3
      },
      {
        "cardId": "custom-template:starter-phase-shift",
        "externalCardId": "starter-phase-shift",
        "name": "Phase Shift",
        "type": "Spell",
        "stats": {
          "power": 0,
          "shield": 20,
          "cost": 1
        },
        "effect": "Protect a unit from destruction this turn and draw 1 card.",
        "accentColor": "#38bdf8",
        "count": 3
      }
    ]
  },
  {
    "id": "precon-custom-obsidian",
    "name": "[20] Obsidian Titan Siege",
    "gameId": "custom-template",
    "description": "20-card rival Homebrew deck built around Obsidian Colossus, Ember Drake & Void Siphon.",
    "createdAt": PRECON_TS,
    "updatedAt": PRECON_TS,
    "entries": [
      {
        "cardId": "custom-template:obs-pulse-striker",
        "externalCardId": "obs-pulse-striker",
        "name": "Pulse Striker",
        "type": "Creature",
        "stats": {
          "power": 35,
          "shield": 10,
          "cost": 2
        },
        "effect": "Strikes immediately on the turn it enters the arena.",
        "accentColor": "#ef4444",
        "count": 3
      },
      {
        "cardId": "custom-template:obs-ember-drake",
        "externalCardId": "obs-ember-drake",
        "name": "Ember Drake",
        "type": "Creature",
        "stats": {
          "power": 45,
          "shield": 25,
          "cost": 4
        },
        "effect": "Deals 15 splash damage when it attacks.",
        "accentColor": "#f97316",
        "count": 3
      },
      {
        "cardId": "custom-template:obs-iron-bastion",
        "externalCardId": "obs-iron-bastion",
        "name": "Iron Bastion",
        "type": "Defender",
        "stats": {
          "power": 20,
          "shield": 55,
          "cost": 4
        },
        "effect": "Opponents must attack Iron Bastion before targeting your other units.",
        "accentColor": "#e5a93b",
        "count": 3
      },
      {
        "cardId": "custom-template:obs-colossus",
        "externalCardId": "obs-colossus",
        "name": "Obsidian Colossus",
        "type": "Boss",
        "stats": {
          "power": 65,
          "shield": 50,
          "cost": 6
        },
        "effect": "Crushes through defense — excess attack power hits the opponent directly.",
        "accentColor": "#a855f7",
        "count": 2
      },
      {
        "cardId": "custom-template:obs-void-siphon",
        "externalCardId": "obs-void-siphon",
        "name": "Void Siphon",
        "type": "Spell",
        "stats": {
          "power": 25,
          "shield": 0,
          "cost": 2
        },
        "effect": "Drain 20 life from your opponent and restore 20 to yourself.",
        "accentColor": "#8b5cf6",
        "count": 3
      },
      {
        "cardId": "custom-template:obs-gravity-well",
        "externalCardId": "obs-gravity-well",
        "name": "Gravity Well",
        "type": "Counter",
        "stats": {
          "power": 0,
          "shield": 30,
          "cost": 2
        },
        "effect": "Cancel an incoming attack and reduce that unit's Power by 20.",
        "accentColor": "#ec4899",
        "count": 3
      },
      {
        "cardId": "custom-template:obs-core-overdrive",
        "externalCardId": "obs-core-overdrive",
        "name": "Core Overdrive",
        "type": "Spell",
        "stats": {
          "power": 30,
          "shield": 0,
          "cost": 3
        },
        "effect": "Deal 30 direct damage to any target.",
        "accentColor": "#ff5422",
        "count": 3
      }
    ]
  }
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
  const isExtra = (e: VirtualDeck['entries'][number]) =>
    e.section === 'extra' || (deck.gameId === 'yugioh' && Boolean(e.type && /\b(fusion|synchro|xyz|link)\b/i.test(e.type)));
  const mainTotal = deck.entries.reduce((s, e) => (isExtra(e) || e.section === 'side' ? s : s + Math.max(0, e.count)), 0);
  const extraTotal = deck.entries.reduce((s, e) => (isExtra(e) ? s + Math.max(0, e.count) : s), 0);
  const total = mainTotal;
  if (total === 0) {
    return {
      status: 'build',
      label: 'EMPTY DECK',
      detail: 'Add cards from All Cards or paste a decklist to play.',
      overLimitCards: [],
    };
  }

  const isMtgCommander = deck.gameId === 'mtg' && total === 100;
  const maxCopies = isMtgCommander
    ? 1
    : deck.gameId === 'yugioh'
      ? 3
      : deck.gameId === 'playing-cards'
        ? 1
        : 4;

  const overLimitCards = deck.entries
    .filter((e) => {
      const isBasic = Boolean(e.type && /basic\s+(land|energy)/i.test(e.type));
      return !isBasic && e.count > maxCopies;
    })
    .map((e) => `${e.name} (×${e.count})`);

  if (overLimitCards.length > 0) {
    if (isMtgCommander) {
      return {
        status: 'warn',
        label: 'COMMANDER SINGLETON',
        detail: `Commander allows only 1 copy of each nonbasic card: ${overLimitCards.join(', ')}`,
        overLimitCards,
      };
    }
    return {
      status: 'warn',
      label: `COPY LIMIT >${maxCopies}`,
      detail: `Over standard ${maxCopies}-copy limit: ${overLimitCards.join(', ')}`,
      overLimitCards,
    };
  }

  if (deck.gameId === 'yugioh') {
    const extraCap = total <= 30 ? 6 : 15;
    if (extraTotal > extraCap) {
      return {
        status: 'warn',
        label: `EXTRA DECK OVER ${extraCap} (${extraTotal})`,
        detail: `Yu-Gi-Oh! Extra Deck holds up to ${extraCap} Fusion/Synchro/Xyz/Link monsters.`,
        overLimitCards: [],
      };
    }
    const extraSuffix = extraTotal > 0 ? ` + ${extraTotal} EXTRA` : '';
    if (total >= 20 && total <= 30) {
      return {
        status: 'ready',
        label: `SPEED DUEL READY (${total}${extraSuffix})`,
        detail: 'Valid 20–30 card Speed Duel deck size (max 3 copies each).',
        overLimitCards: [],
      };
    }
    if (total >= 40 && total <= 60) {
      return {
        status: 'ready',
        label: `MASTER DUEL READY (${total}${extraSuffix})`,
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
    if (total === 100) {
      return {
        status: 'ready',
        label: 'COMMANDER READY (100)',
        detail: 'Valid 100-card singleton Commander deck (max 1 copy per nonbasic).',
        overLimitCards: [],
      };
    }
    if (total === 40 || total === 60) {
      const fmt = total === 40 ? 'LIMITED' : 'STANDARD';
      return {
        status: 'ready',
        label: `${fmt} READY (${total})`,
        detail: `Matches ${total}-card Magic: The Gathering deck size.`,
        overLimitCards: [],
      };
    }
    return {
      status: 'build',
      label: `${total}/60 STD · ${total}/100 CMDR`,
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
        detail: `Matches ${total}-card Pokémon deck size.`,
        overLimitCards: [],
      };
    }
    return {
      status: total > 60 ? 'warn' : 'build',
      label: total > 60 ? `OVER 60 (${total})` : `${total}/20 QUICK · ${total}/60 STD`,
      detail: 'Pokémon decks use 20 (quick), 40 (prerelease), or 60 cards (Standard).',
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
