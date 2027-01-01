import type { ActiveCard, DuelState, FieldCard, GameConfig, PlayerId } from '../types.ts';
import {
  evaluateBlackjackHand,
  extractCardMechanics,
  getAttackGuardReason,
  requiredYgoTributes,
} from './rulesEngine.ts';
import {
  getSpecialSummonEligibility,
  getYgoSpellTrapKind,
  isPkmnEnergyCard,
  isPkmnEvolutionCard,
  isPkmnTrainerCard,
} from './cardEffects.ts';

export type TurnEmphasis = 'hand' | 'push-attack' | 'pull-utility' | 'end-turn' | 'neutral';

export interface TurnGuidance {
  text: string;
  emphasis: TurnEmphasis;
  heroReadyToAttack: boolean;
  heroAttackLabel: string;
  pullActionLabel: string | null;
  highlightLandsInHand: boolean;
}

export interface HandCardHintBadge {
  label: string;
  tone: 'land' | 'tribute' | 'set' | 'evolve' | 'energy' | 'neutral';
}

export interface GuideSection {
  title: string;
  controls: Array<{ key: string; desc: string }>;
  rules: string[];
}

function isMtgLand(card: ActiveCard): boolean {
  return extractCardMechanics('mtg', card).cardClass === 'land';
}

function isPkmnEnergy(card: ActiveCard): boolean {
  return isPkmnEnergyCard(card);
}

function isPkmnTrainer(card: ActiveCard): boolean {
  return isPkmnTrainerCard(card);
}

function isPkmnEvolution(card: ActiveCard): boolean {
  return isPkmnEvolutionCard(card);
}

function isPkmnBasic(card: ActiveCard): boolean {
  if (isPkmnEnergy(card) || isPkmnTrainer(card)) return false;
  return !isPkmnEvolution(card);
}

export function getPullActionLabel(
  game: GameConfig,
  variant: string | undefined,
  focused: FieldCard | null,
): string | null {
  if (game.id === 'playing-cards') {
    return variant === 'blackjack' ? 'STAND' : null;
  }
  if (!focused) return null;
  if (game.id === 'yugioh') {
    if (focused.zone === 'spell-trap') {
      return focused.faceDown ? 'FLIP / ACTIVATE' : 'ACTIVATE EFFECT';
    }
    if (focused.faceDown) return 'FLIP FACE-UP';
    return focused.position === 'defense' ? 'SWITCH TO ATK' : 'DEFENSE 90°';
  }
  if (game.id === 'mtg') {
    const mech = extractCardMechanics('mtg', focused.card);
    if (mech.cardClass === 'land') {
      return focused.tapped ? 'UNTAP LAND' : 'TAP FOR +1 MANA';
    }
    return focused.tapped ? 'UNTAP' : 'TAP 90°';
  }
  if (game.id === 'pokemon') {
    return '+1 ENERGY ⚡';
  }
  return focused.position === 'defense' ? 'ATTACK STANCE' : 'SHIELD STANCE 90°';
}

/**
 * Surfaces obvious legal turn opportunities (like Master Duel / MTG Arena) without
 * dictating strategy or playing the game for the player.
 */
export function computeTurnGuidance(params: {
  duel: DuelState;
  game: GameConfig;
  player: PlayerId;
  myField: FieldCard[];
  focusedFieldCard: FieldCard | null;
  hand: ActiveCard[];
  cardFlipped: boolean;
  viewingOpponent: boolean;
  isGlassConsole: boolean;
}): TurnGuidance {
  const {
    duel,
    game,
    player,
    myField,
    focusedFieldCard,
    hand,
    cardFlipped,
    viewingOpponent,
    isGlassConsole,
  } = params;

  const isMyTurn = duel.turn === player;
  const turnNum = duel.turnNumber ?? 1;
  const pullActionLabel = getPullActionLabel(game, duel.variant, focusedFieldCard);

  if (cardFlipped) {
    return {
      text: isGlassConsole
        ? 'DIAL SCROLL · PRESS DIAL TO FLIP BACK'
        : 'DRAG ↑↓ TO SCROLL · TAP CARD TO FLIP BACK',
      emphasis: 'neutral',
      heroReadyToAttack: false,
      heroAttackLabel: 'ATTACK',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }

  if (!isMyTurn) {
    return {
      text: isGlassConsole
        ? 'OPPONENT TURN · DIAL TO INSPECT FACE-UP CARDS'
        : 'OPPONENT TURN · TAP ANY CARD TO READ · SWIPE ↔ TO BROWSE',
      emphasis: 'neutral',
      heroReadyToAttack: false,
      heroAttackLabel: 'ATTACK',
      pullActionLabel: null,
      highlightLandsInHand: false,
    };
  }

  if (viewingOpponent) {
    if (game.id === 'playing-cards' && duel.variant !== 'blackjack') {
      return {
        text: isGlassConsole
          ? 'PRESS ACTION FOR NEXT WAR CLASH'
          : 'PUSH ↑ OR TAP ▲ FLIP FOR NEXT WAR CLASH',
        emphasis: 'push-attack',
        heroReadyToAttack: true,
        heroAttackLabel: 'FLIP & CLASH',
        pullActionLabel: null,
        highlightLandsInHand: false,
      };
    }
    return {
      text: isGlassConsole
        ? 'OPPONENT FIELD · ACTION TO TARGET · DIAL TO RETURN'
        : 'OPPONENT FIELD · PUSH ↑ TO TARGET ATTACK · SWIPE ↔ FOR YOUR FIELD',
      emphasis: 'neutral',
      heroReadyToAttack: false,
      heroAttackLabel: 'TARGET ATTACK',
      pullActionLabel: null,
      highlightLandsInHand: false,
    };
  }

  // ---- Standard Playing Cards (Blackjack & War) ----
  if (game.id === 'playing-cards') {
    if (duel.variant === 'blackjack') {
      const myCards = myField.filter((fc) => fc.zone === 'hand').map((fc) => fc.card);
      const score = evaluateBlackjackHand(myCards);
      if (duel.blackjackStanding?.[player]) {
        return {
          text: 'STANDING · WAITING FOR DEALER SHOWDOWN',
          emphasis: 'neutral',
          heroReadyToAttack: false,
          heroAttackLabel: 'HIT',
          pullActionLabel: null,
          highlightLandsInHand: false,
        };
      }
      const totalTag = myCards.length > 0 ? `HAND ${score.soft ? 'SOFT ' : ''}${score.total}` : 'DEAL';
      return {
        text: isGlassConsole
          ? `${totalTag} · ACTION HIT · PHASE STAND`
          : `${totalTag} · PUSH ↑ TO HIT · PULL ↓ TO STAND`,
        emphasis: score.total >= 21 ? 'pull-utility' : 'push-attack',
        heroReadyToAttack: myCards.length > 0 && !score.isBust,
        heroAttackLabel: 'HIT (+1 CARD)',
        pullActionLabel: 'STAND',
        highlightLandsInHand: false,
      };
    }

    // War
    return {
      text: isGlassConsole
        ? 'YOUR TURN · PRESS ACTION TO FLIP & CLASH'
        : 'PUSH ↑ OR TAP CENTER TO FLIP & CLASH',
      emphasis: 'push-attack',
      heroReadyToAttack: true,
      heroAttackLabel: 'FLIP & CLASH',
      pullActionLabel: null,
      highlightLandsInHand: false,
    };
  }

  // Check whether focused card or ANY card on your field can legally attack right now
  const focusedGuard = focusedFieldCard
    ? getAttackGuardReason(duel, game, player, focusedFieldCard.instanceId)
    : 'PLAY A CARD FIRST';
  const heroReadyToAttack = Boolean(focusedFieldCard && focusedGuard === null);
  const anyOtherReadyAttacker = myField.some(
    (fc) =>
      fc.instanceId !== focusedFieldCard?.instanceId &&
      getAttackGuardReason(duel, game, player, fc.instanceId) === null,
  );

  // ---- Yu-Gi-Oh! ----
  if (game.id === 'yugioh') {
    const canNormalSummon = !duel.normalSummonedThisTurn?.[player];
    const playsDone = duel.playsThisTurn?.[player] ?? 0;
    const myMonsters = myField.filter((fc) => fc.zone === 'monster');
    const hasPlayableMonster = hand.some((c, idx) => {
      if (extractCardMechanics('yugioh', c).cardClass !== 'monster') return false;
      const spec = getSpecialSummonEligibility(c, player, duel, hand, idx);
      if (spec.mustSpecialSummon) return spec.canSpecialSummon;
      return requiredYgoTributes(c) <= myMonsters.length;
    });
    const hasSpellTrapInHand = hand.some((c) => {
      const cls = extractCardMechanics('yugioh', c).cardClass;
      return cls === 'spell' || cls === 'trap';
    });

    if (myField.length === 0) {
      return {
        text: isGlassConsole
          ? 'PRESS ACTION TO OPEN HAND & PLAY A CARD'
          : 'TAP ▲ HAND TO SUMMON A MONSTER, ACTIVATE A SPELL, OR SET A TRAP',
        emphasis: 'hand',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (playsDone === 0 && (canNormalSummon && hasPlayableMonster || hasSpellTrapInHand)) {
      return {
        text: heroReadyToAttack
          ? isGlassConsole
            ? 'PLAY FROM HAND OR PRESS ACTION TO ATTACK'
            : 'YOU HAVEN’T PLAYED A CARD YET · TAP ▲ HAND OR PUSH ↑ TO ATTACK'
          : isGlassConsole
            ? 'YOU HAVEN’T PLAYED A CARD YET · PRESS ACTION FOR HAND'
            : 'YOU HAVEN’T PLAYED A CARD THIS TURN · TAP ▲ HAND BEFORE ENDING',
        emphasis: 'hand',
        heroReadyToAttack,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (heroReadyToAttack) {
      return {
        text: isGlassConsole
          ? 'MONSTER CAN ATTACK · PRESS ACTION · PHASE TO END'
          : 'MONSTER CAN ATTACK · PUSH ↑ TO ATTACK · PULL ↓ FOR DEF',
        emphasis: 'push-attack',
        heroReadyToAttack: true,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (anyOtherReadyAttacker) {
      return {
        text: isGlassConsole
          ? 'ANOTHER MONSTER CAN ATTACK · TURN DIAL TO SELECT'
          : 'ANOTHER MONSTER CAN ATTACK · TAP SIDE CARD & PUSH ↑',
        emphasis: 'push-attack',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (canNormalSummon && hasPlayableMonster) {
      return {
        text: isGlassConsole
          ? 'YOU CAN STILL NORMAL SUMMON · ACTION FOR HAND'
          : 'YOU CAN STILL SUMMON A MONSTER · TAP ▲ HAND',
        emphasis: 'hand',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (turnNum === 1) {
      return {
        text: hasSpellTrapInHand
          ? 'TURN 1: NO BATTLE · PLAY/SET FROM ▲ HAND OR END TURN ▸'
          : 'TURN 1: NO BATTLE PHASE · PULL ↓ FOR DEF OR END TURN ▸',
        emphasis: 'end-turn',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    return {
      text: isGlassConsole
        ? 'NO ATTACKS LEFT · PRESS PHASE TO END TURN'
        : 'ALL SET · PLAY FROM ▲ HAND OR TAP END TURN ▸',
      emphasis: 'end-turn',
      heroReadyToAttack: false,
      heroAttackLabel: 'ATTACK',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }

  // ---- Magic: The Gathering ----
  if (game.id === 'mtg') {
    const playedLandThisTurn = myField.some(
      (fc) => fc.summonedOnTurn === turnNum && isMtgLand(fc.card),
    );
    const hasLandInHand = hand.some((c) => isMtgLand(c));
    const highlightLandsInHand = !playedLandThisTurn && hasLandInHand;

    if (highlightLandsInHand) {
      return {
        text: isGlassConsole
          ? 'YOU CAN PLAY A LAND THIS TURN · ACTION FOR HAND'
          : 'YOU CAN PLAY A LAND THIS TURN · TAP ▲ HAND',
        emphasis: 'hand',
        heroReadyToAttack,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: true,
      };
    }
    if (heroReadyToAttack) {
      return {
        text: isGlassConsole
          ? 'CREATURE CAN ATTACK · PRESS ACTION · PHASE TO END'
          : 'CREATURE CAN ATTACK · PUSH ↑ TO ATTACK · PULL ↓ TO TAP',
        emphasis: 'push-attack',
        heroReadyToAttack: true,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (anyOtherReadyAttacker) {
      return {
        text: isGlassConsole
          ? 'UNTAPPED CREATURE CAN ATTACK · TURN DIAL TO SELECT'
          : 'CREATURE CAN ATTACK · TAP SIDE CARD & PUSH ↑',
        emphasis: 'push-attack',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (myField.length === 0) {
      return {
        text: isGlassConsole
          ? 'PRESS ACTION TO OPEN HAND & PLAY A CARD'
          : 'TAP ▲ HAND TO PLAY A LAND OR CAST A SPELL',
        emphasis: 'hand',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (focusedFieldCard && isMtgLand(focusedFieldCard.card) && !focusedFieldCard.tapped) {
      return {
        text: 'PULL LAND ↓ TO TAP FOR MANA · OR TAP ▲ HAND / END TURN ▸',
        emphasis: 'pull-utility',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (focusedGuard && /summoning sickness/i.test(focusedGuard)) {
      return {
        text: 'SUMMONING SICKNESS (ATTACKS NEXT TURN) · ▲ HAND OR END TURN ▸',
        emphasis: 'end-turn',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    return {
      text: isGlassConsole
        ? 'NO ATTACKS READY · PRESS PHASE TO END TURN'
        : 'CAST FROM ▲ HAND OR TAP END TURN ▸',
      emphasis: 'end-turn',
      heroReadyToAttack: false,
      heroAttackLabel: 'ATTACK',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }

  // ---- Pokémon ----
  if (game.id === 'pokemon') {
    const activePkmn = myField.find((fc) => fc.zone === 'active') ?? null;
    const attachedEnergyThisTurn = Boolean(duel.energyAttachedThisTurn?.[player]);
    if (!activePkmn) {
      return {
        text: isGlassConsole
          ? 'PLAY A BASIC POKÉMON · PRESS ACTION FOR HAND'
          : 'PLAY A BASIC POKÉMON · TAP ▲ HAND & DRAG UP',
        emphasis: 'hand',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (!attachedEnergyThisTurn) {
      return {
        text:
          turnNum > 1 && heroReadyToAttack
            ? 'CAN ATTACH 1 ENERGY (PULL ↓) · OR PUSH ↑ TO ATTACK'
            : 'YOU CAN ATTACH 1 ENERGY THIS TURN · PULL CARD ↓',
        emphasis: 'pull-utility',
        heroReadyToAttack,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (heroReadyToAttack) {
      return {
        text: isGlassConsole
          ? 'ACTIVE POKÉMON CAN ATTACK · PRESS ACTION'
          : 'ACTIVE POKÉMON CAN ATTACK · PUSH ↑ TO ATTACK',
        emphasis: 'push-attack',
        heroReadyToAttack: true,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (turnNum === 1) {
      return {
        text: 'TURN 1: NO ATTACKS · ADD BENCH IN ▲ HAND OR END TURN ▸',
        emphasis: 'end-turn',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    return {
      text: 'ATTACK DONE · TAP END TURN ▸',
      emphasis: 'end-turn',
      heroReadyToAttack: false,
      heroAttackLabel: 'ATTACK',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }

  // ---- Homebrew / Custom ----
  if (myField.length === 0) {
    return {
      text: isGlassConsole
        ? 'PRESS ACTION TO OPEN HAND & PLAY A CARD'
        : 'TAP ▲ HAND & DRAG A CARD UP TO PLAY',
      emphasis: 'hand',
      heroReadyToAttack: false,
      heroAttackLabel: 'STRIKE',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }
  if (heroReadyToAttack) {
    return {
      text: isGlassConsole
        ? 'READY TO STRIKE · PRESS ACTION · PHASE TO END'
        : 'CARD CAN ATTACK · PUSH ↑ TO STRIKE · PULL ↓ FOR SHIELD',
      emphasis: 'push-attack',
      heroReadyToAttack: true,
      heroAttackLabel: 'STRIKE',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }
  return {
    text: 'PLAY FROM ▲ HAND OR TAP END TURN ▸',
    emphasis: 'end-turn',
    heroReadyToAttack: false,
    heroAttackLabel: 'STRIKE',
    pullActionLabel,
    highlightLandsInHand: false,
  };
}

/**
 * Lightweight, non-prescriptive role badge shown on Virtual Hand cards when Hints are ON.
 */
export function getHandCardHintBadge(
  gameId: string,
  card: ActiveCard,
  highlightLands: boolean,
): HandCardHintBadge | null {
  if (gameId === 'mtg') {
    const cls = extractCardMechanics('mtg', card).cardClass;
    if (cls === 'land') return { label: highlightLands ? 'PLAY LAND' : 'LAND', tone: 'land' };
    if (cls === 'instant') return { label: 'SPELL', tone: 'neutral' };
    return null;
  }
  if (gameId === 'yugioh') {
    const kind = getYgoSpellTrapKind(card);
    if (kind === 'normal-trap' || kind === 'continuous-trap') return { label: 'TRAP · SET', tone: 'set' };
    if (kind === 'normal-spell') return { label: 'SPELL', tone: 'neutral' };
    if (kind === 'continuous-spell') return { label: 'CONT. SPELL', tone: 'neutral' };
    const tribs = requiredYgoTributes(card);
    if (tribs > 0) return { label: `${tribs} TRIBUTE${tribs > 1 ? 'S' : ''}`, tone: 'tribute' };
    return null;
  }
  if (gameId === 'pokemon') {
    if (isPkmnEnergy(card)) return { label: 'ENERGY', tone: 'energy' };
    if (isPkmnEvolution(card)) return { label: 'EVOLVE', tone: 'evolve' };
    if (isPkmnBasic(card)) return { label: 'BASIC', tone: 'land' };
    if (isPkmnTrainer(card)) return { label: 'TRAINER', tone: 'neutral' };
    return null;
  }
  return null;
}

/**
 * Returns true if the player is trying to end their turn without having played any card
 * yet while holding at least one playable card in hand — used to show a gentle, non-blocking
 * reminder before passing the turn.
 */
export function shouldRemindPlayBeforeEndTurn(params: {
  duel: DuelState;
  game: GameConfig;
  player: PlayerId;
  myField: FieldCard[];
  hand: ActiveCard[];
}): boolean {
  const { duel, game, player, myField, hand } = params;
  if (duel.turn !== player || duel.winner) return false;
  if (game.id === 'playing-cards') return false;
  if ((duel.playsThisTurn?.[player] ?? 0) > 0) return false;
  if (hand.length === 0) return false;

  if (game.id === 'yugioh') {
    const myMonsters = myField.filter((fc) => fc.zone === 'monster').length;
    const myBackrow = myField.filter((fc) => fc.zone === 'spell-trap').length;
    const allGyMonsters =
      (duel.graveyard?.p1 ?? []).some((c) => getYgoSpellTrapKind(c) === 'monster') ||
      (duel.graveyard?.p2 ?? []).some((c) => getYgoSpellTrapKind(c) === 'monster');
    return hand.some((c, idx) => {
      const kind = getYgoSpellTrapKind(c);
      if (kind === 'normal-trap' || kind === 'continuous-trap') return myBackrow < 5;
      if (kind === 'continuous-spell') return myBackrow < 5;
      if (kind === 'normal-spell') {
        if (/monster reborn/i.test(c.name)) return allGyMonsters && myMonsters < 5;
        return true;
      }
      const spec = getSpecialSummonEligibility(c, player, duel, hand, idx);
      if (spec.mustSpecialSummon) return spec.canSpecialSummon && myMonsters < 5;
      return requiredYgoTributes(c) <= myMonsters && (myMonsters < 5 || requiredYgoTributes(c) > 0);
    });
  }

  if (game.id === 'pokemon') {
    return hand.some((c) => {
      if (isPkmnEnergy(c)) return myField.length > 0 && !duel.energyAttachedThisTurn?.[player];
      if (isPkmnEvolution(c)) return myField.length > 0;
      return true;
    });
  }

  return true;
}

export function getHowToPlayGuide(
  game: GameConfig,
  variant: string | undefined,
  isGlassConsole: boolean,
): GuideSection {
  const touchControls: Array<{ key: string; desc: string }> =
    game.id === 'playing-cards'
      ? variant === 'blackjack'
        ? [
            { key: 'PUSH ↑', desc: 'Hit — draw another card toward 21' },
            { key: 'PULL ↓', desc: 'Stand — lock your hand for Dealer showdown' },
            { key: 'TAP CARD', desc: 'Flip card to view value breakdown' },
            { key: '••• MENU', desc: 'New Round, Bot Difficulty, Card Theme & Exit' },
          ]
        : [
            { key: 'PUSH ↑ / TAP', desc: 'Flip your next card into the War clash' },
            { key: 'SWIPE ↔', desc: 'Compare your card and opponent’s card' },
            { key: '••• MENU', desc: 'Card Theme, Bot Difficulty, Life Pad & Exit' },
          ]
      : [
          {
            key: 'PUSH CARD ↑',
            desc: 'Push your centered card forward to Attack (shows rule note if blocked)',
          },
          {
            key: 'PULL CARD ↓',
            desc:
              game.id === 'yugioh'
                ? 'Rotate between Attack / Defense 90° (or Flip Set card face-up)'
                : game.id === 'mtg'
                  ? 'Tap / Untap 90° (tapping a Land adds +1 Mana)'
                  : game.id === 'pokemon'
                    ? 'Attach +1 Energy ⚡ to your Active Pokémon'
                    : 'Toggle between Attack stance and Shield stance 90°',
          },
          {
            key: '▲ HAND / DRAG ↑',
            desc:
              game.id === 'yugioh'
                ? 'Open hand, then drag a card ↑ to Summon or ↗ to Set Face-Down'
                : 'Open hand, then drag any card ↑ to play it onto the field',
          },
          {
            key: 'TAP / END TURN',
            desc: 'Tap center card to flip & read · Tap side cards to focus · Tap END TURN ▸ to pass',
          },
        ];

  const consoleControls: Array<{ key: string; desc: string }> = [
    { key: 'DIAL ↻', desc: 'Scroll through your cards, opponent cards, or fanned hand' },
    { key: 'PRESS DIAL', desc: 'Flip focused card 180° to read full stats & rules text' },
    { key: 'ACTION BTN', desc: 'Attack / Play selected card (opens Hand if field is empty)' },
    { key: 'PHASE BTN', desc: 'Advance step, pass reactions, or hold to End Turn' },
  ];

  let rules: string[] = [];
  if (game.id === 'yugioh') {
    rules = [
      'Start with 5 cards (standard hand limit 5) and draw 1 card per turn (going first skips Turn 1 draw).',
      '1 Normal Summon per turn. Level 5–6 monsters require 1 Tribute; Level 7+ require 2 (sacrificed monsters go to GY).',
      'Normal Spells (like Monster Reborn & Raigeki) resolve their effect and go to the Graveyard; Traps are Set face-down first.',
      'No Battle Phase on Turn 1 — summon or set your defenses, then End Turn.',
    ];
  } else if (game.id === 'mtg') {
    rules = [
      'Play up to 1 Land per turn and pull Lands ↓ to tap them for Mana.',
      'New Creatures have Summoning Sickness — they can attack starting your next turn (unless Haste).',
      'Untapped Creatures can block incoming attacks (Flying can only be blocked by Flying or Reach).',
    ];
  } else if (game.id === 'pokemon') {
    rules = [
      'Put a Basic Pokémon in Active first; extra Basics go to your Bench.',
      'Attach 1 Energy per turn (pull Active card ↓). No attacks on Turn 1.',
      'Knock out defending Pokémon to take Prizes — Prizes count DOWN (6 → 0 wins!).',
    ];
  } else if (game.id === 'playing-cards' && variant === 'blackjack') {
    rules = [
      'Get closer to 21 than the Dealer without going over (Bust).',
      'Face cards count as 10; Aces count as 11 or 1 automatically.',
      'Push ↑ to Hit for another card, or Pull ↓ to Stand and reveal the Dealer hand.',
    ];
  } else if (game.id === 'playing-cards') {
    rules = [
      'Both players flip their top card — higher rank wins the round (Ace is highest).',
      'Equal ranks trigger WAR: the pot grows and the next winner takes the whole pot.',
      'First player to reach 52 PTS (or reduce opponent to 0) wins.',
    ];
  } else {
    rules = [
      'Play cards from your Hand to build your front line.',
      'Push a card ↑ to strike using its Power (PWR); pull ↓ to brace with Shield (SHD).',
      'Shield stance blocks incoming Power up to the card’s SHD value. Drop opponent HP to 0 to win.',
    ];
  }

  return {
    title: `${game.name.toUpperCase()} · ${isGlassConsole ? 'CONSOLE' : 'HOW TO PLAY'}`,
    controls: isGlassConsole ? consoleControls : touchControls,
    rules,
  };
}
