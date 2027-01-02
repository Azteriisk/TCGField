import {
  buildOwnedLookup,
  dealVirtualDeckOpening,
  getMainDeckCount,
  secureRandomFloat,
} from '../library/deckStore.ts';
import { getStarterDecksForGame } from '../library/starterDecks.ts';
import type {
  ActiveCard,
  BotDifficulty,
  DuelState,
  FieldCard,
  GameConfig,
  PlayerId,
  VirtualDeck,
} from '../types.ts';
import type { ReactionChoice } from './rulesEngine.ts';
import {
  canMtgCreatureBlock,
  evaluateBlackjackHand,
  extractCardMechanics,
  getAttackGuardReason,
  getEffectiveStats,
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
  isYgoMonsterCard,
} from './cardEffects.ts';
import {
  getMtgSpellTargetRequest,
  hasMtgKeyword,
  isMtgCreatureCard,
  isMtgLandCard,
  planMtgManaPayment,
} from './mtgMechanics.ts';
import {
  canPokemonEvolve,
  getPokemonAttackEnergyCost,
  getPokemonMaxHp,
  getPokemonTrainerSubtype,
  hasBaxcaliburSuperCold,
} from './pokemonMechanics.ts';
import { findYgoFusionOptions, getYgoFieldAbilityLabel } from './ygoMechanics.ts';
import { getHomebrewCardCost, getHomebrewTurnEnergy, hasHomebrewTaunt } from './homebrewMechanics.ts';

export interface BotSessionState {
  difficulty: BotDifficulty;
  deck: VirtualDeck | null;
  hand: ActiveCard[];
  pile: ActiveCard[];
  extraDeck: ActiveCard[];
  commander: ActiveCard | null;
  commanderCastCount: number;
  turnsTaken: number;
  drewThisTurn: boolean;
  landsPlayedThisTurn: number;
  playsThisTurn: number;
  energyAttachedThisTurn: boolean;
  attackedIds: string[];
  lastTurnNumber: number;
}

export type BotAction =
  | { type: 'draw'; label: string }
  | {
      type: 'summon';
      handIndex: number;
      faceDown?: boolean;
      tributeIds?: string[];
      isSpecialSummon?: boolean;
      gyTarget?: { owner: PlayerId; graveIndex: number };
      targetInstanceId?: string;
      targetPlayer?: PlayerId;
      modeId?: string;
      label: string;
    }
  | { type: 'cast-commander'; label: string }
  | { type: 'attach-energy'; targetInstanceId: string; handIndex?: number; label: string }
  | { type: 'evolve'; targetInstanceId: string; handIndex: number; label: string }
  | { type: 'activate-field'; instanceId: string; label: string }
  | {
      type: 'attack';
      attackerInstanceId: string;
      attackerIds?: string[];
      targetInstanceId?: string;
      attackIndex?: number;
      label: string;
    }
  | { type: 'playing-card'; action: 'draw' | 'hit' | 'stand'; label: string }
  | { type: 'end-turn'; label: string };

export const BOT_DIFFICULTY_META: Record<
  BotDifficulty,
  { label: string; title: string; subtitle: string; color: string; paceMs: number }
> = {
  easy: {
    label: 'EASY',
    title: 'EASY · ROOKIE BOT',
    subtitle: 'RELAXED PACE · LEARN THE FLOW',
    color: '#2FC27B',
    paceMs: 1250,
  },
  medium: {
    label: 'MEDIUM',
    title: 'MEDIUM · DUELIST BOT',
    subtitle: 'BALANCED PLAY · SMART BLOCKS',
    color: '#E5A93B',
    paceMs: 1050,
  },
  hard: {
    label: 'HARD',
    title: 'HARD · CHAMPION BOT',
    subtitle: 'FAST TEMPO · SHARP COMBAT',
    color: '#FF5422',
    paceMs: 880,
  },
};

function parseNum(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v !== 'string') return 0;
  const m = v.match(/\d+/);
  return m ? Number(m[0]) : 0;
}

function isMtgLand(card: ActiveCard): boolean {
  return isMtgLandCard(card);
}

function isMtgCreature(card: ActiveCard): boolean {
  return isMtgCreatureCard(card);
}

function isMtgSpell(card: ActiveCard): boolean {
  const t = `${card.type ?? ''} ${card.stats?.typeLine ?? ''}`;
  return /\b(instant|sorcery|artifact|enchantment|planeswalker)\b/i.test(t) && !isMtgLand(card);
}

function isYgoTrap(card: ActiveCard): boolean {
  const k = getYgoSpellTrapKind(card);
  return k === 'normal-trap' || k === 'continuous-trap';
}

function isYgoSpell(card: ActiveCard): boolean {
  const k = getYgoSpellTrapKind(card);
  return k === 'normal-spell' || k === 'continuous-spell';
}

function isYgoMonster(card: ActiveCard): boolean {
  return isYgoMonsterCard(card);
}

function isPkmnEnergy(card: ActiveCard): boolean {
  return isPkmnEnergyCard(card);
}

function isPkmnTrainer(card: ActiveCard): boolean {
  return isPkmnTrainerCard(card);
}

function isPkmnBasic(card: ActiveCard): boolean {
  if (isPkmnEnergy(card) || isPkmnTrainer(card)) return false;
  return !isPkmnEvolutionCard(card);
}

function isPkmnEvolution(card: ActiveCard): boolean {
  return isPkmnEvolutionCard(card);
}

function cardCombatPower(card: ActiveCard, gameId: string): number {
  if (gameId === 'yugioh') return parseNum(card.stats?.atk);
  if (gameId === 'mtg') return parseNum(card.stats?.power);
  if (gameId === 'pokemon') return parseNum(card.stats?.attack) || Math.round(parseNum(card.stats?.hp) * 0.4);
  return parseNum(card.stats?.power) || parseNum(card.stats?.atk) || 20;
}

function cardCombatToughness(card: ActiveCard, gameId: string): number {
  if (gameId === 'yugioh') return parseNum(card.stats?.def);
  if (gameId === 'mtg') return parseNum(card.stats?.toughness);
  if (gameId === 'pokemon') return parseNum(card.stats?.hp);
  return parseNum(card.stats?.shield) || parseNum(card.stats?.def) || 20;
}

/**
 * Picks a thematic rival starter deck matching the player's game and Main Deck format.
 */
export function pickBotRivalDeck(
  gameId: string,
  playerDeckId: string | null,
  variant: string,
  difficulty: BotDifficulty,
): VirtualDeck | null {
  const starters = getStarterDecksForGame(gameId);
  if (starters.length === 0) return null;

  const wantSize =
    gameId === 'mtg'
      ? variant === 'commander'
        ? 100
        : 60
      : gameId === 'yugioh'
        ? variant === 'speed-duel'
          ? 20
          : 40
        : gameId === 'pokemon'
          ? 60
          : null;

  const formatMatches = wantSize
    ? starters.filter((d) => getMainDeckCount(d) === wantSize)
    : starters;

  const pool = formatMatches.length > 0 ? formatMatches : starters;
  const rivals = pool.filter((d) => d.id !== playerDeckId);
  const candidates = rivals.length > 0 ? rivals : pool;

  const idx =
    difficulty === 'hard'
      ? candidates.length - 1
      : difficulty === 'medium'
        ? Math.min(1, candidates.length - 1)
        : 0;
  return candidates[idx] ?? candidates[0];
}

export function createBotSession(
  gameId: string,
  playerDeckId: string | null,
  variant: string,
  difficulty: BotDifficulty,
  rng: () => number = secureRandomFloat,
): BotSessionState {
  const deck = pickBotRivalDeck(gameId, playerDeckId, variant, difficulty);
  if (!deck) {
    return {
      difficulty,
      deck: null,
      hand: [],
      pile: [],
      extraDeck: [],
      commander: null,
      commanderCastCount: 0,
      turnsTaken: 0,
      drewThisTurn: false,
      landsPlayedThisTurn: 0,
      playsThisTurn: 0,
      energyAttachedThisTurn: false,
      attackedIds: [],
      lastTurnNumber: 0,
    };
  }
  const dealt = dealVirtualDeckOpening(deck, buildOwnedLookup([]), rng);
  return {
    difficulty,
    deck,
    hand: dealt.hand,
    pile: dealt.pile,
    extraDeck: dealt.extraDeck,
    commander: dealt.commander,
    commanderCastCount: 0,
    turnsTaken: 0,
    drewThisTurn: false,
    landsPlayedThisTurn: 0,
    playsThisTurn: 0,
    energyAttachedThisTurn: false,
    attackedIds: [],
    lastTurnNumber: 0,
  };
}

export function resetBotTurnCounters(bot: BotSessionState, turnNumber: number): BotSessionState {
  if (bot.lastTurnNumber === turnNumber) return bot;
  return {
    ...bot,
    turnsTaken: bot.turnsTaken + 1,
    drewThisTurn: false,
    landsPlayedThisTurn: 0,
    playsThisTurn: 0,
    energyAttachedThisTurn: false,
    attackedIds: [],
    lastTurnNumber: turnNumber,
  };
}

/**
 * Decides how the bot responds when a PendingReaction targets it
 * (Yu-Gi-Oh! Trap / Hand Trap, MTG Blocker / Multi-Blocker / Counterspell, Pokémon Promote, Homebrew Counter).
 */
export function chooseBotReaction(
  state: DuelState,
  game: GameConfig,
  botPlayer: PlayerId,
  difficulty: BotDifficulty,
  rng: () => number = secureRandomFloat,
  botHand?: ActiveCard[],
): ReactionChoice {
  const rx = state.pendingReaction;
  if (!rx || rx.responder !== botPlayer) return { action: 'pass' };

  const enemy: PlayerId = botPlayer === 'p1' ? 'p2' : 'p1';
  const botField = state.field?.[botPlayer] ?? [];
  const enemyField = state.field?.[enemy] ?? [];
  const attacker = rx.sourceInstanceId
    ? enemyField.find((fc) => fc.instanceId === rx.sourceInstanceId) ?? enemyField[0]
    : enemyField[0];

  if (rx.kind === 'hand-trap') {
    const htLow = (rx.handTrapCardName ?? '').toLowerCase();
    if (htLow === 'kuriboh') {
      const atkVal = attacker ? getEffectiveStats(attacker, state).atk : 1500;
      const shouldUse =
        atkVal >= state.life[botPlayer] ||
        (difficulty === 'hard' && atkVal >= 1500) ||
        (difficulty === 'medium' && atkVal >= 1800) ||
        (difficulty === 'easy' && rng() < 0.45);
      return shouldUse
        ? { action: 'hand-trap', responderHand: botHand }
        : { action: 'pass', responderHand: botHand };
    }
    if (htLow === 'apprentice illusion magician') {
      return difficulty === 'easy' && rng() < 0.35
        ? { action: 'pass', responderHand: botHand }
        : { action: 'hand-trap', responderHand: botHand };
    }
    // Ash Blossom / Effect Veiler / Imperm
    const fireProb = difficulty === 'hard' ? 0.9 : difficulty === 'medium' ? 0.7 : 0.4;
    return rng() < fireProb
      ? { action: 'hand-trap', responderHand: botHand }
      : { action: 'pass', responderHand: botHand };
  }

  if (rx.kind === 'trap-response') {
    const atkVal = attacker ? getEffectiveStats(attacker, state).atk : 1500;
    const botMonsters = botField.filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);
    const strongestBotAtk = botMonsters.reduce(
      (max, fc) => Math.max(max, getEffectiveStats(fc, state).atk),
      0,
    );
    if (difficulty === 'easy') {
      return rng() < 0.45 ? { action: 'activate-trap' } : { action: 'pass' };
    }
    if (difficulty === 'medium') {
      return atkVal >= (game.id === 'yugioh' ? 1500 : 25) || botMonsters.length === 0
        ? { action: 'activate-trap' }
        : { action: 'pass' };
    }
    const isThreat =
      atkVal >= state.life[botPlayer] ||
      (botMonsters.length > 0 && atkVal >= strongestBotAtk) ||
      (botMonsters.length === 0 && atkVal >= (game.id === 'yugioh' ? 1200 : 20));
    return isThreat ? { action: 'activate-trap' } : { action: 'pass' };
  }

  if (rx.kind === 'counter-spell') {
    const prob = difficulty === 'easy' ? 0.35 : difficulty === 'medium' ? 0.65 : 0.85;
    return rng() < prob
      ? { action: 'counter-spell', responderHand: botHand }
      : { action: 'pass', responderHand: botHand };
  }

  if (rx.kind === 'declare-blocker') {
    const atkIds = rx.attackerIds && rx.attackerIds.length > 0
      ? rx.attackerIds
      : rx.sourceInstanceId
        ? [rx.sourceInstanceId]
        : [];
    const attackers = atkIds
      .map((id) => enemyField.find((fc) => fc.instanceId === id))
      .filter((fc): fc is FieldCard => Boolean(fc));
    if (attackers.length === 0) return { action: 'pass' };

    const assignments: Record<string, string | null> = {};
    const usedBlockers = new Set<string>();
    let remainingLife = state.life[botPlayer];

    // Sort incoming attackers highest power first so bot prioritizes stopping biggest threats!
    const sortedAttackers = [...attackers].sort(
      (a, b) => getEffectiveStats(b, state).atk - getEffectiveStats(a, state).atk,
    );

    for (const atk of sortedAttackers) {
      const atkPower = getEffectiveStats(atk, state).atk;
      const atkTough = Math.max(1, getEffectiveStats(atk, state).def);
      const legalBlockers = botField.filter(
        (fc) => !usedBlockers.has(fc.instanceId) && canMtgCreatureBlock(atk, fc, state, enemy, botPlayer),
      );
      if (legalBlockers.length === 0) {
        assignments[atk.instanceId] = null;
        remainingLife -= atkPower;
        continue;
      }

      if (difficulty === 'easy') {
        if (rng() < 0.45) {
          assignments[atk.instanceId] = null;
          remainingLife -= atkPower;
          continue;
        }
        const pick = legalBlockers[Math.floor(rng() * legalBlockers.length)];
        assignments[atk.instanceId] = pick.instanceId;
        usedBlockers.add(pick.instanceId);
        continue;
      }

      const lethalIncoming = atkPower >= remainingLife;
      let bestBlocker: FieldCard | null = null;
      let bestScore = -999;

      for (const blk of legalBlockers) {
        const bPow = getEffectiveStats(blk, state).atk;
        const bTough = Math.max(1, getEffectiveStats(blk, state).def);
        const killsAttacker = bPow >= atkTough || hasMtgKeyword(blk, 'deathtouch', state, botPlayer);
        const blockerSurvives = bTough > atkPower || hasMtgKeyword(blk, 'indestructible', state, botPlayer);

        let score = 0;
        if (killsAttacker && blockerSurvives) {
          score = 100 + atkPower * 5 - bPow;
        } else if (killsAttacker) {
          score = 45 + (atkPower - bPow) * 8;
        } else if (blockerSurvives) {
          score = 35 + atkPower * 4;
        } else if (lethalIncoming || remainingLife <= atkPower + 4) {
          score = 20 - bPow;
        } else {
          score = -25 - bPow;
        }

        if (score > bestScore) {
          bestScore = score;
          bestBlocker = blk;
        }
      }

      const threshold = difficulty === 'hard' ? 10 : 0;
      if (bestBlocker && bestScore >= threshold) {
        assignments[atk.instanceId] = bestBlocker.instanceId;
        usedBlockers.add(bestBlocker.instanceId);
      } else {
        assignments[atk.instanceId] = null;
        remainingLife -= atkPower;
      }
    }

    if (attackers.length > 1) {
      return { action: 'block', blockerAssignments: assignments };
    }
    const singleBlk = assignments[attackers[0].instanceId];
    return singleBlk ? { action: 'block', instanceId: singleBlk } : { action: 'pass' };
  }

  if (rx.kind === 'promote-bench') {
    const bench = botField.filter((fc) => fc.zone === 'bench');
    if (bench.length === 0) return { action: 'pass' };
    if (difficulty === 'easy') {
      return { action: 'promote', instanceId: bench[0].instanceId };
    }
    const sorted = [...bench].sort((a, b) => {
      const scoreA = (a.attachedEnergy ?? 0) * 60 + getPokemonMaxHp(a) - (a.damageTaken ?? 0) + cardCombatPower(a.card, 'pokemon');
      const scoreB = (b.attachedEnergy ?? 0) * 60 + getPokemonMaxHp(b) - (b.damageTaken ?? 0) + cardCombatPower(b.card, 'pokemon');
      return scoreB - scoreA;
    });
    return { action: 'promote', instanceId: sorted[0].instanceId };
  }

  return { action: 'pass' };
}

/**
 * Picks the next single paced action for the bot during its own turn,
 * strictly obeying EVERY game's rules (MTG mana, Pokémon Energy/Evolutions/Supporters,
 * Yu-Gi-Oh! Tributes/Extra Deck Fusions, Homebrew Energy/Rush/Taunt).
 */
export function decideNextBotStep(
  state: DuelState,
  bot: BotSessionState,
  game: GameConfig,
  botPlayer: PlayerId,
  rng: () => number = secureRandomFloat,
): BotAction {
  const enemy: PlayerId = botPlayer === 'p1' ? 'p2' : 'p1';
  const botField = state.field?.[botPlayer] ?? [];
  const enemyField = state.field?.[enemy] ?? [];
  const diff = bot.difficulty;

  // ---- Standard Playing Cards (War / Blackjack) ----
  if (game.id === 'playing-cards') {
    if (state.variant === 'blackjack') {
      if (state.blackjackStanding?.[botPlayer]) {
        return { type: 'end-turn', label: 'BOT WAITS' };
      }
      const botCards = botField.map((fc) => fc.card);
      if (botCards.length < 2) {
        return { type: 'playing-card', action: 'hit', label: 'BOT DRAWS CARD' };
      }
      const score = evaluateBlackjackHand(botCards);
      const standTarget = diff === 'easy' ? 16 : 17;
      if (!score.isBust && score.total < standTarget) {
        return { type: 'playing-card', action: 'hit', label: 'BOT HITS' };
      }
      return { type: 'playing-card', action: 'stand', label: 'BOT STANDS' };
    }
    if (bot.playsThisTurn === 0) {
      return { type: 'playing-card', action: 'draw', label: 'BOT DRAWS WAR CARD' };
    }
    return { type: 'end-turn', label: 'BOT ENDS TURN' };
  }

  // ---- 1. Draw 1 card at start of turn (after turn 1) ----
  if (!bot.drewThisTurn && bot.pile.length > 0 && (state.turnNumber ?? 1) > 1) {
    return { type: 'draw', label: 'BOT DRAWS' };
  }

  // ---- 2. YU-GI-OH! ----
  if (game.id === 'yugioh') {
    const botMonsters = botField.filter((fc) => fc.zone === 'monster');
    const botBackrow = botField.filter((fc) => fc.zone === 'spell-trap');
    const enemyMonsters = enemyField.filter((fc) => fc.zone === 'monster');
    const enemyBackrow = enemyField.filter((fc) => fc.zone === 'spell-trap');
    const maxPlays = diff === 'easy' ? 1 : diff === 'medium' ? 2 : 3;
    const alreadyNormalSummoned = Boolean(state.normalSummonedThisTurn?.[botPlayer]);

    if (bot.playsThisTurn < maxPlays) {
      // 2a. Check legal Special Summons first
      if (botMonsters.length < 5) {
        for (let idx = 0; idx < bot.hand.length; idx++) {
          const c = bot.hand[idx];
          if (!isYgoMonster(c)) continue;
          const spec = getSpecialSummonEligibility(c, botPlayer, state, bot.hand, idx);
          if (spec.canSpecialSummon && spec.mustSpecialSummon) {
            return {
              type: 'summon',
              handIndex: idx,
              isSpecialSummon: true,
              faceDown: false,
              label: `BOT SPECIAL SUMMONS ${c.name.toUpperCase()}`,
            };
          }
        }
      }

      // 2b. Legal Normal Summon / Tribute Summon
      if (!alreadyNormalSummoned) {
        const sortedBoardWeakest = [...botMonsters].sort(
          (a, b) => getEffectiveStats(a, state).atk - getEffectiveStats(b, state).atk,
        );
        const legalMonsters: Array<{
          c: ActiveCard;
          idx: number;
          atk: number;
          tributeIds?: string[];
        }> = [];

        for (let idx = 0; idx < bot.hand.length; idx++) {
          const c = bot.hand[idx];
          if (!isYgoMonster(c)) continue;
          const spec = getSpecialSummonEligibility(c, botPlayer, state, bot.hand, idx);
          if (spec.mustSpecialSummon) continue;
          const req = requiredYgoTributes(c);
          const atk = cardCombatPower(c, 'yugioh');
          if (req === 0) {
            if (botMonsters.length < 5) legalMonsters.push({ c, idx, atk });
          } else if (botMonsters.length >= req) {
            const toSac = sortedBoardWeakest.slice(0, req);
            const maxSacAtk = toSac.reduce(
              (m, fc) => Math.max(m, getEffectiveStats(fc, state).atk),
              0,
            );
            if (atk > maxSacAtk) {
              legalMonsters.push({
                c,
                idx,
                atk,
                tributeIds: toSac.map((fc) => fc.instanceId),
              });
            }
          }
        }

        if (legalMonsters.length > 0) {
          legalMonsters.sort((a, b) => b.atk - a.atk);
          const chosen =
            diff === 'easy' && legalMonsters.length > 1 && rng() < 0.45
              ? legalMonsters[legalMonsters.length - 1]
              : legalMonsters[0];
          const isTrib = Boolean(chosen.tributeIds && chosen.tributeIds.length > 0);
          return {
            type: 'summon',
            handIndex: chosen.idx,
            faceDown: false,
            tributeIds: chosen.tributeIds,
            label: isTrib
              ? `BOT TRIBUTES FOR ${chosen.c.name.toUpperCase()}`
              : `BOT SUMMONS ${chosen.c.name.toUpperCase()}`,
          };
        }
      }

      // 2c. Activate legal Spells (including Extra Deck Fusion Spells!)
      for (let idx = 0; idx < bot.hand.length; idx++) {
        const c = bot.hand[idx];
        if (!isYgoSpell(c)) continue;
        const nm = c.name.trim().toLowerCase();
        const kind = getYgoSpellTrapKind(c);
        if (kind === 'continuous-spell' && botBackrow.length >= 5) continue;

        if (nm === 'branded fusion' || nm === 'super polymerization' || nm === 'secrets of dark magic' || nm === 'branded in red' || nm === 'polymerization') {
          if (nm === 'super polymerization' && bot.hand.length < 2) continue;
          if (nm === 'branded in red' && !(state.graveyard?.[botPlayer] ?? []).some((gc) => /albaz|despia|aluber|quem|tragedy/i.test(gc.name))) continue;
          const mode =
            nm === 'branded fusion'
              ? 'branded-fusion'
              : nm === 'super polymerization'
                ? 'super-poly'
                : nm === 'secrets of dark magic'
                  ? 'secrets-of-dark-magic'
                  : nm === 'branded in red'
                    ? 'branded-in-red'
                    : 'poly';
          const fOpts = findYgoFusionOptions({
            mode,
            state: {
              ...state,
              extraDeck: {
                p1: state.extraDeck?.p1 ?? [],
                p2: state.extraDeck?.p2 ?? bot.extraDeck,
                [botPlayer]: state.extraDeck?.[botPlayer] ?? bot.extraDeck,
              },
            },
            actor: botPlayer,
            hand: bot.hand,
            deckPile: bot.pile,
            sourceHandIndex: idx,
          });
          if (fOpts.length === 0) continue;
          return {
            type: 'summon',
            handIndex: idx,
            faceDown: false,
            modeId: 'fusion:0',
            label: `BOT FUSION SUMMONS (${c.name.toUpperCase()})`,
          };
        }

        if (nm === 'monster reborn') {
          if (botMonsters.length >= 5) continue;
          const gyCandidates: Array<{ owner: PlayerId; graveIndex: number; atk: number }> = [];
          for (const owner of [botPlayer, enemy] as const) {
            (state.graveyard?.[owner] ?? []).forEach((gc, graveIndex) => {
              if (isYgoMonster(gc)) {
                gyCandidates.push({ owner, graveIndex, atk: cardCombatPower(gc, 'yugioh') });
              }
            });
          }
          if (gyCandidates.length === 0) continue;
          gyCandidates.sort((a, b) => b.atk - a.atk);
          return {
            type: 'summon',
            handIndex: idx,
            faceDown: false,
            gyTarget: { owner: gyCandidates[0].owner, graveIndex: gyCandidates[0].graveIndex },
            label: `BOT ACTIVATES ${c.name.toUpperCase()}`,
          };
        }
        if (nm === 'return of the dragon lords') {
          if (botMonsters.length >= 5) continue;
          const dragonIdx = (state.graveyard?.[botPlayer] ?? []).findIndex(
            (gc) => isYgoMonster(gc) && (parseNum(gc.stats?.level) === 7 || parseNum(gc.stats?.level) === 8),
          );
          if (dragonIdx < 0) continue;
          return {
            type: 'summon',
            handIndex: idx,
            faceDown: false,
            gyTarget: { owner: botPlayer, graveIndex: dragonIdx },
            label: `BOT ACTIVATES ${c.name.toUpperCase()}`,
          };
        }
        if (nm === 'raigeki' && enemyMonsters.length === 0) continue;
        if (nm === "harpie's feather duster" && enemyBackrow.length === 0) continue;
        if (nm === 'called by the grave' && !(state.graveyard?.[enemy] ?? []).some((gc) => isYgoMonster(gc))) continue;
        if (nm === 'trade-in' && !bot.hand.some((hc, hi) => hi !== idx && isYgoMonster(hc) && parseNum(hc.stats?.level) === 8)) continue;
        if (nm === 'the melody of awakening dragon' && bot.hand.length < 2) continue;

        if (diff !== 'easy' || rng() < 0.6) {
          return {
            type: 'summon',
            handIndex: idx,
            faceDown: false,
            label: `BOT ACTIVATES ${c.name.toUpperCase()}`,
          };
        }
      }

      // 2d. Field ignition effects (Mirrorjade / Dark Dragoon / Blue-Eyes Alternative!)
      if (diff !== 'easy' && enemyMonsters.length > 0) {
        const igniter = botMonsters.find(
          (fc) => !fc.usedAbilityThisTurn && Boolean(getYgoFieldAbilityLabel(fc, state)) &&
            /mirrorjade|dragoon|alternative/i.test(fc.card.name),
        );
        if (igniter) {
          return {
            type: 'activate-field',
            instanceId: igniter.instanceId,
            label: `BOT ACTIVATES ${igniter.card.name.toUpperCase()}`,
          };
        }
      }

      // 2e. Set Traps
      if (botBackrow.length < 4) {
        const trapIdx = bot.hand.findIndex((c) => isYgoTrap(c));
        if (trapIdx >= 0 && (diff !== 'easy' || rng() < 0.5)) {
          return {
            type: 'summon',
            handIndex: trapIdx,
            faceDown: true,
            label: 'BOT SETS A CARD',
          };
        }
      }
    }

    // Combat phase (skip attacking on Turn 1)
    if ((state.turnNumber ?? 1) > 1) {
      const readyAttackers = botMonsters.filter(
        (fc) =>
          !bot.attackedIds.includes(fc.instanceId) &&
          getAttackGuardReason(state, game, botPlayer, fc.instanceId) === null,
      );

      for (const atk of readyAttackers) {
        const myAtk = getEffectiveStats(atk, state).atk;
        if (enemyMonsters.length === 0) {
          return {
            type: 'attack',
            attackerInstanceId: atk.instanceId,
            label: `BOT DIRECT ATTACK (${atk.card.name.toUpperCase()})`,
          };
        }
        const beatable = enemyMonsters
          .map((t) => ({
            t,
            stat: t.position === 'defense' ? getEffectiveStats(t, state).def : getEffectiveStats(t, state).atk,
          }))
          .filter(({ stat, t }) => t.faceDown || myAtk > stat || (diff === 'easy' && rng() < 0.25));

        if (beatable.length > 0) {
          beatable.sort((a, b) => b.stat - a.stat);
          const pick = diff === 'easy' ? beatable[beatable.length - 1].t : beatable[0].t;
          return {
            type: 'attack',
            attackerInstanceId: atk.instanceId,
            targetInstanceId: pick.instanceId,
            label: `BOT ATTACKS WITH ${atk.card.name.toUpperCase()}`,
          };
        }
      }
    }

    return { type: 'end-turn', label: 'BOT ENDS TURN' };
  }

  // ---- 3. MAGIC: THE GATHERING (Real Mana Enforcement + Smart Targets + Multi-Creature Combat!) ----
  if (game.id === 'mtg') {
    const botBoard = botField.filter((fc) => fc.zone === 'battlefield');
    const maxPlays = diff === 'easy' ? 2 : diff === 'medium' ? 3 : 4;

    if (bot.playsThisTurn < maxPlays) {
      // 3a. Play 1 Land per turn
      if ((state.landsPlayedThisTurn?.[botPlayer] ?? bot.landsPlayedThisTurn ?? 0) < 1) {
        const landIdx = bot.hand.findIndex((c) => isMtgLand(c));
        if (landIdx >= 0) {
          return {
            type: 'summon',
            handIndex: landIdx,
            label: `BOT PLAYS ${bot.hand[landIdx].name.toUpperCase()}`,
          };
        }
      }

      // 3b. Cast Commander from Command Zone ONLY when genuinely affordable (including Commander Tax!)
      if (bot.commander) {
        const cmdOnBoard = botBoard.some((fc) => fc.card.name === bot.commander!.name);
        if (!cmdOnBoard) {
          const cmdPlan = planMtgManaPayment(bot.commander, state, botPlayer, {
            isCommanderCast: true,
            commanderInZone: bot.commander,
          });
          if (cmdPlan.canPay) {
            return {
              type: 'cast-commander',
              label: `BOT CASTS COMMANDER: ${bot.commander.name.toUpperCase()}`,
            };
          }
        }
      }

      // 3c. Cast highest-value AFFORDABLE Creature or Spell (strictly verified via planMtgManaPayment!)
      const enemyCreatures = enemyField.filter((fc) => fc.zone === 'battlefield' && isMtgCreature(fc.card));
      const playable: Array<{
        c: ActiveCard;
        idx: number;
        score: number;
        targetInstanceId?: string;
        targetPlayer?: PlayerId;
        modeId?: string;
      }> = [];

      for (let idx = 0; idx < bot.hand.length; idx++) {
        const c = bot.hand[idx];
        if (isMtgLand(c)) continue;
        // Hold pure Counterspells in hand to counter human spells on human's turn!
        const nm = c.name.trim().toLowerCase();
        if (nm === 'counterspell' || nm === 'arcane denial' || nm === 'swan song' || nm === 'heroic intervention' || nm === "teferi's protection") {
          continue;
        }
        const plan = planMtgManaPayment(c, state, botPlayer, { commanderInZone: bot.commander });
        if (!plan.canPay) continue;

        let targetInstanceId: string | undefined;
        let targetPlayer: PlayerId | undefined;
        let modeId: string | undefined;
        const targetReq = getMtgSpellTargetRequest(c, state, botPlayer);

        // Skip removal spells if there are no legal targets!
        if (/swords to plowshares|path to exile|fatal push|go for the throat|assassin's trophy|anguished unmaking|beast within|abrade|vandalblast|searing blaze/i.test(nm)) {
          if (!targetReq || targetReq.candidates.length === 0) continue;
          const bestT = targetReq.candidates.find((cand) => cand.kind === 'field') ?? targetReq.candidates[0];
          targetInstanceId = bestT.instanceId;
        } else if (targetReq && targetReq.candidates.length > 0) {
          if (nm === 'crux of fate') {
            const myDragons = botBoard.filter((fc) => /\bdragon\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`)).length;
            modeId = myDragons > 0 ? 'non-dragons' : 'dragons';
          } else {
            // Burn spell: pick lethal creature removal or go straight to opponent player!
            const lethalCand = targetReq.candidates.find((cand) => cand.kind === 'field' && /LETHAL/i.test(cand.sublabel));
            const playerCand = targetReq.candidates.find((cand) => cand.kind === 'player');
            if (lethalCand && state.life[enemy] > 3) {
              targetInstanceId = lethalCand.instanceId;
            } else if (playerCand) {
              targetPlayer = enemy;
            } else {
              targetInstanceId = targetReq.candidates[0].instanceId;
              modeId = targetReq.candidates[0].modeId;
            }
          }
        }

        const isCrea = isMtgCreature(c);
        const score = isCrea
          ? 14 + cardCombatPower(c, 'mtg') * 3 + plan.totalNeeded
          : 10 + plan.totalNeeded * 2 + (enemyCreatures.length > 0 ? 4 : 0);

        if (isCrea || isMtgSpell(c)) {
          playable.push({ c, idx, score, targetInstanceId, targetPlayer, modeId });
        }
      }

      if (playable.length > 0 && botBoard.length < 10) {
        playable.sort((a, b) => b.score - a.score);
        const pick =
          diff === 'easy' && playable.length > 1 && rng() < 0.45
            ? playable[playable.length - 1]
            : playable[0];
        return {
          type: 'summon',
          handIndex: pick.idx,
          targetInstanceId: pick.targetInstanceId,
          targetPlayer: pick.targetPlayer,
          modeId: pick.modeId,
          label: `BOT CASTS ${pick.c.name.toUpperCase()}`,
        };
      }
    }

    // 3d. Declare single OR multi-creature attack with untapped non-sick creatures!
    if ((state.turnNumber ?? 1) > 1) {
      const readyAttackers = botBoard.filter(
        (fc) =>
          !bot.attackedIds.includes(fc.instanceId) &&
          getAttackGuardReason(state, game, botPlayer, fc.instanceId) === null &&
          getEffectiveStats(fc, state).atk > 0,
      );
      const enemyUntappedBlockers = enemyField.filter(
        (fc) => fc.zone === 'battlefield' && !fc.tapped && isMtgCreature(fc.card),
      );
      const maxEnemyBlockerPow = enemyUntappedBlockers.reduce(
        (m, fc) => Math.max(m, getEffectiveStats(fc, state).atk),
        0,
      );

      const chosenAttackers = readyAttackers.filter((atk) => {
        const myPow = getEffectiveStats(atk, state).atk;
        const myTough = getEffectiveStats(atk, state).def;
        const evasive = !enemyUntappedBlockers.some((b) => canMtgCreatureBlock(atk, b, state, botPlayer, enemy));
        return (
          enemyUntappedBlockers.length === 0 ||
          evasive ||
          myTough > maxEnemyBlockerPow ||
          myPow >= state.life[enemy] ||
          readyAttackers.length >= enemyUntappedBlockers.length + 1 ||
          (diff === 'easy' && rng() < 0.55) ||
          (diff === 'medium' && myPow >= 3)
        );
      });

      if (chosenAttackers.length > 0) {
        return {
          type: 'attack',
          attackerInstanceId: chosenAttackers[0].instanceId,
          attackerIds: chosenAttackers.map((a) => a.instanceId),
          label:
            chosenAttackers.length > 1
              ? `BOT ATTACKS WITH ${chosenAttackers.length} CREATURES`
              : `BOT SWINGS WITH ${chosenAttackers[0].card.name.toUpperCase()}`,
        };
      }
    }

    return { type: 'end-turn', label: 'BOT ENDS TURN' };
  }

  // ---- 4. POKÉMON (Strict Evolution Lines, Attack Energy Costs, 1 Supporter / Turn!) ----
  if (game.id === 'pokemon') {
    const botActive = botField.find((fc) => fc.zone === 'active');
    const botBench = botField.filter((fc) => fc.zone === 'bench');
    const maxPlays = diff === 'easy' ? 2 : diff === 'medium' ? 3 : 4;

    if (bot.playsThisTurn < maxPlays) {
      // 4a. Put a Basic Pokémon into Active (or Bench up to 3–4)
      const basicIndices = bot.hand
        .map((c, idx) => ({ c, idx, hp: cardCombatToughness(c, 'pokemon') }))
        .filter(({ c }) => isPkmnBasic(c));

      if (basicIndices.length > 0 && (!botActive || botBench.length < (diff === 'easy' ? 2 : 4))) {
        basicIndices.sort((a, b) => b.hp - a.hp);
        const pick = diff === 'easy' ? basicIndices[basicIndices.length - 1] : basicIndices[0];
        return {
          type: 'summon',
          handIndex: pick.idx,
          label: `BOT PLAYS ${pick.c.name.toUpperCase()}`,
        };
      }

      // 4b. Strictly valid Evolution (matching pre-evolution & ready turn!)
      if ((state.turnNumber ?? 1) > 1) {
        for (let idx = 0; idx < bot.hand.length; idx++) {
          const evoCard = bot.hand[idx];
          if (!isPkmnEvolution(evoCard)) continue;
          const validTarget = botField.find((fc) => canPokemonEvolve(fc, evoCard, state).ok);
          if (validTarget && (diff !== 'easy' || rng() < 0.6)) {
            return {
              type: 'evolve',
              targetInstanceId: validTarget.instanceId,
              handIndex: idx,
              label: `BOT EVOLVES ${validTarget.card.name.toUpperCase()} → ${evoCard.name.toUpperCase()}`,
            };
          }
        }
      }

      // 4c. Attach Energy from hand (1/turn unless Baxcalibur Super Cold is on field!)
      const canAttachMore = !state.energyAttachedThisTurn?.[botPlayer] && !bot.energyAttachedThisTurn || hasBaxcaliburSuperCold(state, botPlayer);
      if (canAttachMore && botActive) {
        const energyIdx = bot.hand.findIndex((c) => isPkmnEnergy(c));
        if (energyIdx >= 0) {
          return {
            type: 'attach-energy',
            targetInstanceId: botActive.instanceId,
            handIndex: energyIdx,
            label: `BOT ATTACHES ENERGY TO ${botActive.card.name.toUpperCase()}`,
          };
        }
      }

      // 4d. Play legal Trainer cards (respecting 1 Supporter / turn & preconditions!)
      for (let idx = 0; idx < bot.hand.length; idx++) {
        const c = bot.hand[idx];
        if (!isPkmnTrainer(c)) continue;
        const subtype = getPokemonTrainerSubtype(c);
        if (subtype === 'supporter' && state.supporterPlayedThisTurn?.[botPlayer]) continue;
        const nm = c.name.trim().toLowerCase();
        if (nm === 'switch' && botBench.length === 0) continue;
        if ((nm.includes("boss's orders") || nm === 'counter catcher') && !enemyField.some((x) => x.zone === 'bench')) continue;
        if (nm === 'counter catcher' && (state.life[botPlayer] ?? 6) <= (state.life[enemy] ?? 6)) continue;
        if ((nm === 'ultra ball' || nm === 'superior energy retrieval') && bot.hand.length < 3) continue;
        if (nm === 'nest ball' && botBench.length >= 5) continue;
        if (nm === 'bravery charm' && !botField.some((x) => isPkmnBasic(x.card))) continue;
        if (nm === 'super rod' && (state.graveyard?.[botPlayer]?.length ?? 0) === 0) continue;
        if (nm === 'rare candy') {
          const hasPair = botField.some((fc) =>
            bot.hand.some((hc, hi) => hi !== idx && isPkmnEvolution(hc) && canPokemonEvolve(fc, hc, state, { viaRareCandy: true }).ok),
          );
          if (!hasPair) continue;
        }
        if ((nm.includes('professor') || nm === 'iono') && bot.hand.length >= 6) continue;

        return {
          type: 'summon',
          handIndex: idx,
          label: `BOT PLAYS ${c.name.toUpperCase()}`,
        };
      }
    }

    // 4e. Attack with Active Pokémon ONLY when it legally has enough Energy!
    if (botActive && !bot.attackedIds.includes(botActive.instanceId)) {
      const mech = extractCardMechanics('pokemon', botActive.card);
      const startPrizes = game.lifeVariants?.[state.variant] ?? game.startingLife ?? 6;
      const affordable = mech.attacks
        .map((mv, i) => ({
          i,
          dmg: mv.damage,
          cost: getPokemonAttackEnergyCost(botActive, mv, state, botPlayer, startPrizes),
        }))
        .filter(({ i }) => getAttackGuardReason(state, game, botPlayer, botActive.instanceId, i) === null);

      if (affordable.length > 0) {
        affordable.sort((a, b) => b.dmg - a.dmg);
        const pick = diff === 'easy' ? affordable[affordable.length - 1] : affordable[0];
        return {
          type: 'attack',
          attackerInstanceId: botActive.instanceId,
          attackIndex: pick.i,
          label: `BOT ATTACKS WITH ${botActive.card.name.toUpperCase()}`,
        };
      }
    }

    return { type: 'end-turn', label: 'BOT ENDS TURN' };
  }

  // ---- 5. HOMEBREW / CUSTOM (Obeys Energy Pool, Rush, Taunt & Counters!) ----
  const haveEnergy =
    state.manaPool?.[botPlayer] !== undefined
      ? state.manaPool[botPlayer]
      : getHomebrewTurnEnergy(state.turnNumber ?? 1);
  const maxPlays = diff === 'easy' ? 1 : 2;
  const botUnits = botField.filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);
  const botCounters = botField.filter((fc) => fc.zone === 'spell-trap');

  if (bot.playsThisTurn < maxPlays && bot.hand.length > 0) {
    const affordable = bot.hand
      .map((c, idx) => ({
        c,
        idx,
        cost: getHomebrewCardCost(c),
        isCounter: isHomebrewCounterCard(c),
        isSpell: isHomebrewSpellCard(c),
        p: cardCombatPower(c, game.id),
      }))
      .filter(({ c, cost, isCounter, isSpell }) => {
        if (cost > haveEnergy) return false;
        if (isCounter) return botCounters.length < 3;
        if (isSpell && /overclock surge|phase shift/i.test(c.name) && botUnits.length === 0) return false;
        return isSpell || botUnits.length < 4;
      });

    if (affordable.length > 0) {
      affordable.sort((a, b) => (b.cost * 15 + b.p) - (a.cost * 15 + a.p));
      const pick = diff === 'easy' ? affordable[affordable.length - 1] : affordable[0];
      return {
        type: 'summon',
        handIndex: pick.idx,
        faceDown: pick.isCounter,
        targetPlayer: pick.isSpell && /core overdrive/i.test(pick.c.name) ? enemy : undefined,
        label: pick.isCounter ? 'BOT SETS A COUNTER' : `BOT PLAYS ${pick.c.name.toUpperCase()}`,
      };
    }
  }

  const readyUnits = botUnits.filter(
    (fc) =>
      !bot.attackedIds.includes(fc.instanceId) &&
      getAttackGuardReason(state, game, botPlayer, fc.instanceId) === null,
  );
  if (readyUnits.length > 0) {
    const attacker = readyUnits[0];
    const enemyTaunt = enemyField.find((fc) => hasHomebrewTaunt(fc));
    return {
      type: 'attack',
      attackerInstanceId: attacker.instanceId,
      targetInstanceId: enemyTaunt?.instanceId,
      label: `BOT ATTACKS WITH ${attacker.card.name.toUpperCase()}`,
    };
  }

  return { type: 'end-turn', label: 'BOT ENDS TURN' };
}
