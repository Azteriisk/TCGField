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
  isHomebrewCounterCard,
  isHomebrewSpellCard,
  isPkmnEnergyCard,
  isPkmnEvolutionCard,
  isPkmnTrainerCard,
} from './cardEffects.ts';
import { getTotalAvailableMtgMana, isMtgLandCard, planMtgManaPayment } from './mtgMechanics.ts';
import {
  canPokemonEvolve,
  getPokemonAbilityLabel,
  getPokemonRetreatCost,
  getPokemonTrainerSubtype,
} from './pokemonMechanics.ts';
import { findYgoFusionOptions, getYgoFieldAbilityLabel } from './ygoMechanics.ts';
import { getHomebrewCardCost, getHomebrewTurnEnergy } from './homebrewMechanics.ts';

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
  return isMtgLandCard(card);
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

  const focusedGuard = focusedFieldCard
    ? getAttackGuardReason(duel, game, player, focusedFieldCard.instanceId)
    : 'PLAY A CARD FIRST';
  const heroReadyToAttack = Boolean(focusedFieldCard && focusedGuard === null);
  const readyAttackers = myField.filter(
    (fc) => getAttackGuardReason(duel, game, player, fc.instanceId) === null,
  );
  const anyOtherReadyAttacker = readyAttackers.some((fc) => fc.instanceId !== focusedFieldCard?.instanceId);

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
    const focusedAbility = focusedFieldCard && !focusedFieldCard.usedAbilityThisTurn
      ? getYgoFieldAbilityLabel(focusedFieldCard, duel)
      : null;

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
    if (playsDone === 0 && ((canNormalSummon && hasPlayableMonster) || hasSpellTrapInHand)) {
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
        text: focusedAbility
          ? `MONSTER CAN ATTACK (PUSH ↑) · HOLD CARD FOR ${focusedAbility}`
          : isGlassConsole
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
    const playedLandThisTurn = (duel.landsPlayedThisTurn?.[player] ?? 0) > 0;
    const hasLandInHand = hand.some((c) => isMtgLand(c));
    const highlightLandsInHand = !playedLandThisTurn && hasLandInHand;
    const availMana = getTotalAvailableMtgMana(duel, player);
    const hasAffordableSpell = hand.some(
      (c) => !isMtgLand(c) && planMtgManaPayment(c, duel, player).canPay,
    );

    if (highlightLandsInHand) {
      return {
        text: isGlassConsole
          ? `YOU CAN PLAY A LAND (${availMana} MANA OPEN) · ACTION FOR HAND`
          : `PLAY 1 LAND THIS TURN (${availMana} MANA OPEN) · TAP ▲ HAND`,
        emphasis: 'hand',
        heroReadyToAttack,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: true,
      };
    }
    if (readyAttackers.length >= 2) {
      return {
        text: isGlassConsole
          ? `${readyAttackers.length} CREATURES CAN ATTACK · ACTION TO ATTACK`
          : `${readyAttackers.length} CREATURES READY · PUSH ↑ OR TAP ⚔ ATTACK ALL`,
        emphasis: 'push-attack',
        heroReadyToAttack,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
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
    if (hasAffordableSpell) {
      return {
        text: `${availMana} MANA READY (AUTO-TAPS LANDS) · CAST FROM ▲ HAND`,
        emphasis: 'hand',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (myField.length === 0) {
      return {
        text: isGlassConsole
          ? 'PRESS ACTION TO OPEN HAND & PLAY A LAND'
          : 'TAP ▲ HAND TO PLAY A LAND',
        emphasis: 'hand',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (focusedGuard && /summoning sickness/i.test(focusedGuard)) {
      return {
        text: 'SUMMONING SICKNESS (ATTACKS NEXT TURN) · END TURN ▸',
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
        : `ALL SET (${availMana} MANA) · TAP END TURN ▸`,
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
    const hasEnergyInHand = hand.some((c) => isPkmnEnergy(c));
    const focusedAb = focusedFieldCard && !focusedFieldCard.usedAbilityThisTurn
      ? getPokemonAbilityLabel(focusedFieldCard)
      : null;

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
    if (!attachedEnergyThisTurn && hasEnergyInHand) {
      return {
        text:
          turnNum > 1 && heroReadyToAttack
            ? 'ATTACH 1 ENERGY (PULL ↓ OR ▲ HAND) · OR PUSH ↑ TO ATTACK'
            : 'YOU CAN ATTACH 1 ENERGY THIS TURN · PULL CARD ↓ OR PLAY FROM ▲ HAND',
        emphasis: 'pull-utility',
        heroReadyToAttack,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (heroReadyToAttack) {
      return {
        text: focusedAb
          ? `ACTIVE CAN ATTACK (PUSH ↑) · HOLD CARD FOR ${focusedAb}`
          : isGlassConsole
            ? 'ACTIVE POKÉMON CAN ATTACK · PRESS ACTION'
            : 'ACTIVE POKÉMON CAN ATTACK · PUSH ↑ TO ATTACK',
        emphasis: 'push-attack',
        heroReadyToAttack: true,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (focusedGuard && /NEEDS \d+ ENERGY/i.test(focusedGuard)) {
      return {
        text: `${focusedGuard} · ATTACH ENERGY OR END TURN ▸`,
        emphasis: attachedEnergyThisTurn ? 'end-turn' : 'pull-utility',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    if (turnNum === 1) {
      return {
        text: 'TURN 1: NO ATTACKS · ADD BENCH / TRAINERS IN ▲ HAND OR END TURN ▸',
        emphasis: 'end-turn',
        heroReadyToAttack: false,
        heroAttackLabel: 'ATTACK',
        pullActionLabel,
        highlightLandsInHand: false,
      };
    }
    return {
      text: focusedAb
        ? `HOLD CARD FOR ${focusedAb} · OR TAP END TURN ▸`
        : 'ALL SET · PLAY FROM ▲ HAND OR TAP END TURN ▸',
      emphasis: 'end-turn',
      heroReadyToAttack: false,
      heroAttackLabel: 'ATTACK',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }

  // ---- Homebrew / Custom ----
  const haveEnergy =
    duel.manaPool?.[player] !== undefined
      ? duel.manaPool[player]
      : getHomebrewTurnEnergy(turnNum);
  const canPlayAny = hand.some((c) => getHomebrewCardCost(c) <= haveEnergy);

  if (myField.length === 0) {
    return {
      text: isGlassConsole
        ? `ENERGY ${haveEnergy} · PRESS ACTION TO OPEN HAND`
        : `ENERGY ${haveEnergy} · TAP ▲ HAND & DRAG A CARD UP TO PLAY`,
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
        ? `ENERGY ${haveEnergy} · PRESS ACTION TO STRIKE`
        : `ENERGY ${haveEnergy} · PUSH ↑ TO STRIKE · PULL ↓ FOR SHIELD`,
      emphasis: 'push-attack',
      heroReadyToAttack: true,
      heroAttackLabel: 'STRIKE',
      pullActionLabel,
      highlightLandsInHand: false,
    };
  }
  return {
    text: canPlayAny
      ? `ENERGY ${haveEnergy} · PLAY FROM ▲ HAND OR END TURN ▸`
      : `ENERGY ${haveEnergy} · TAP END TURN ▸`,
    emphasis: canPlayAny ? 'hand' : 'end-turn',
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
    const cost = String(card.stats.manaCost ?? '').trim();
    if (cls === 'instant') return { label: cost ? `SPELL ${cost}` : 'SPELL', tone: 'neutral' };
    if (cost) return { label: cost, tone: 'neutral' };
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
    if (isPkmnTrainer(card)) {
      const sub = getPokemonTrainerSubtype(card);
      return { label: sub === 'supporter' ? 'SUPPORTER' : sub === 'tool' ? 'TOOL' : 'ITEM', tone: 'neutral' };
    }
    return null;
  }
  if (gameId !== 'playing-cards') {
    const cost = getHomebrewCardCost(card);
    if (isHomebrewCounterCard(card)) return { label: `COUNTER · ${cost}⚡`, tone: 'set' };
    if (isHomebrewSpellCard(card)) return { label: `SPELL · ${cost}⚡`, tone: 'neutral' };
    if (cost > 0) return { label: `${cost}⚡`, tone: 'energy' };
  }
  return null;
}

/**
 * Returns true ONLY if the player holds at least one LEGALLY PLAYABLE / AFFORDABLE card
 * in hand and hasn't played any card yet this turn.
 */
export function shouldRemindPlayBeforeEndTurn(params: {
  duel: DuelState;
  game: GameConfig;
  player: PlayerId;
  myField: FieldCard[];
  hand: ActiveCard[];
  deckPile?: ActiveCard[];
}): boolean {
  const { duel, game, player, myField, hand, deckPile } = params;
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
        const nm = c.name.trim().toLowerCase();
        if (nm === 'monster reborn') return allGyMonsters && myMonsters < 5;
        if (nm === 'branded fusion') {
          return findYgoFusionOptions({ mode: 'branded-fusion', state: duel, actor: player, hand, deckPile, sourceHandIndex: idx }).length > 0;
        }
        return true;
      }
      const spec = getSpecialSummonEligibility(c, player, duel, hand, idx);
      if (spec.mustSpecialSummon) return spec.canSpecialSummon && myMonsters < 5;
      return requiredYgoTributes(c) <= myMonsters && (myMonsters < 5 || requiredYgoTributes(c) > 0);
    });
  }

  if (game.id === 'mtg') {
    const playedLand = (duel.landsPlayedThisTurn?.[player] ?? 0) > 0;
    return hand.some((c) => {
      if (isMtgLand(c)) return !playedLand;
      return planMtgManaPayment(c, duel, player).canPay;
    });
  }

  if (game.id === 'pokemon') {
    return hand.some((c) => {
      if (isPkmnEnergy(c)) return myField.length > 0 && !duel.energyAttachedThisTurn?.[player];
      if (isPkmnEvolution(c)) return myField.some((fc) => canPokemonEvolve(fc, c, duel).ok);
      if (isPkmnTrainer(c)) {
        if (getPokemonTrainerSubtype(c) === 'supporter' && duel.supporterPlayedThisTurn?.[player]) return false;
        return true;
      }
      return true;
    });
  }

  const haveEnergy =
    duel.manaPool?.[player] !== undefined
      ? duel.manaPool[player]
      : getHomebrewTurnEnergy(duel.turnNumber ?? 1);
  return hand.some((c) => getHomebrewCardCost(c) <= haveEnergy);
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
            { key: '••• MENU', desc: 'Double Down, New Round, Card Theme & Exit' },
          ]
        : [
            { key: 'PUSH ↑ / TAP', desc: 'Flip your next card into the War clash' },
            { key: 'SWIPE ↔', desc: 'Compare your card and opponent’s card' },
            { key: '••• MENU', desc: 'Card Theme, Bot Difficulty, Life Pad & Exit' },
          ]
      : [
          {
            key: 'PUSH CARD ↑',
            desc: 'Push your centered card forward to Attack (shows exact rule note if blocked)',
          },
          {
            key: 'PULL CARD ↓',
            desc:
              game.id === 'yugioh'
                ? 'Rotate between Attack / Defense 90° (or Flip Set card face-up)'
                : game.id === 'mtg'
                  ? 'Tap / Untap 90° (Lands & Mana Rocks auto-tap when casting spells!)'
                  : game.id === 'pokemon'
                    ? 'Attach +1 Energy ⚡ to your Active Pokémon'
                    : 'Toggle between Attack stance and Shield stance 90°',
          },
          {
            key: '▲ HAND / DRAG ↑',
            desc:
              game.id === 'yugioh'
                ? 'Open hand (or EXTRA deck), drag ↑ to Play/Summon or ↗ to Set Face-Down'
                : 'Open hand, then drag any card ↑ to play it onto the field',
          },
          {
            key: 'HOLD CARD',
            desc: 'Open Ability, Retreat, Target, or Flip options anytime',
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
      'Start with 5 cards (standard hand limit 5) and draw 1 per turn; 1 Normal Summon per turn (Lv5–6 = 1 Tribute, Lv7+ = 2 Tributes).',
      'Extra Deck Fusion Spells (Branded Fusion, Super Poly, Secrets of Dark Magic) fuse directly from your Extra Deck!',
      'Hand Traps (Kuriboh, Ash Blossom, Effect Veiler) prompt automatically when your opponent attacks, searches, or summons.',
      'Hold monsters with field abilities (Mirrorjade, Dragoon, Blue-Eyes Alternative) to trigger their effects.',
    ];
  } else if (game.id === 'mtg') {
    rules = [
      'Play 1 Land per turn; casting spells automatically taps your Lands, Mana Rocks & Dorks to pay exact mana costs.',
      'New Creatures have Summoning Sickness until your next turn (unless Haste). Use ⚔ ATTACK ALL to swing with multiple creatures!',
      'Removal & burn spells open a Target Picker; untapped Creatures block (Flying requires Flying/Reach); Counterspells trigger from hand.',
    ];
  } else if (game.id === 'pokemon') {
    rules = [
      'Play a Basic Pokémon to Active first (extras go to Bench); attach 1 Energy per turn & play at most 1 Supporter per turn.',
      'Attacks enforce real Energy costs, Weakness/Resistance, Special Conditions, and Abilities (hold card to activate Abilities!).',
      'Evolutions require matching pre-evolutions in play for 1+ turn (or Rare Candy for Stage 2); Retreating pays Retreat Cost Energy.',
    ];
  } else if (game.id === 'playing-cards' && variant === 'blackjack') {
    rules = [
      'Get closer to 21 than the Dealer without busting. Dealer shows 1 Upcard and 1 hidden Hole Card until Showdown.',
      'Face cards count as 10; Aces count as 11 or 1 automatically; Natural 21 stands immediately.',
      'Push ↑ to Hit, Pull ↓ to Stand, or open Match Menu to Double Down on a 2-card hand.',
    ];
  } else if (game.id === 'playing-cards') {
    rules = [
      'Both players flip their top card — higher rank wins the round (Ace is highest).',
      'Equal ranks trigger WAR: the pot grows and the next winner takes the whole pot (52 total cards conserved).',
      'First player to reach 52 PTS (or reduce opponent to 0) wins.',
    ];
  } else {
    rules = [
      'Arena Energy refills and grows each turn (up to 10 ⚡); cards cost Energy to play.',
      'Units wait 1 turn to attack unless they have Rush (Pulse Striker); Iron Bastion forces opponents to attack it first (Taunt).',
      'Counters (Mirror Ward, Gravity Well) auto-set face-down and trigger when your opponent attacks!',
    ];
  }

  return {
    title: `${game.name.toUpperCase()} · ${isGlassConsole ? 'CONSOLE' : 'HOW TO PLAY'}`,
    controls: isGlassConsole ? consoleControls : touchControls,
    rules,
  };
}
export { getPokemonRetreatCost };
