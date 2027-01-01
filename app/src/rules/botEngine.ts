import {
  buildOwnedLookup,
  dealVirtualDeckOpening,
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
import { evaluateBlackjackHand, requiredYgoTributes } from './rulesEngine.ts';
import {
  getSpecialSummonEligibility,
  getYgoSpellTrapKind,
  isPkmnEnergyCard,
  isPkmnEvolutionCard,
  isPkmnTrainerCard,
  isYgoMonsterCard,
} from './cardEffects.ts';

export interface BotSessionState {
  difficulty: BotDifficulty;
  deck: VirtualDeck | null;
  hand: ActiveCard[];
  pile: ActiveCard[];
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
      label: string;
    }
  | { type: 'cast-commander'; label: string }
  | { type: 'attach-energy'; targetInstanceId: string; handIndex?: number; label: string }
  | { type: 'evolve'; targetInstanceId: string; handIndex: number; label: string }
  | { type: 'attack'; attackerInstanceId: string; targetInstanceId?: string; label: string }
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

function parseManaCostCmc(manaCost: unknown): number {
  if (typeof manaCost !== 'string' || !manaCost || manaCost === '-') return 0;
  let cmc = 0;
  const tokens = manaCost.match(/\{([^}]+)\}/g) ?? [];
  for (const tok of tokens) {
    const inner = tok.slice(1, -1).toUpperCase();
    if (/^\d+$/.test(inner)) cmc += Number(inner);
    else if (inner === 'X') cmc += 2;
    else cmc += 1;
  }
  return cmc;
}

function isMtgLand(card: ActiveCard): boolean {
  return /\bland\b/i.test(card.type ?? '') || /\bland\b/i.test(String(card.stats?.typeLine ?? ''));
}

function isMtgCreature(card: ActiveCard): boolean {
  return /\bcreature\b/i.test(card.type ?? '') || /\bcreature\b/i.test(String(card.stats?.typeLine ?? ''));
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

function hasKeyword(card: ActiveCard, word: string): boolean {
  return new RegExp(`\\b${word}\\b`, 'i').test(card.effect ?? '');
}

/**
 * Picks a thematic rival starter deck matching the player's game and format
 * (e.g. 100-card Commander vs 100-card Commander, 40-card YGO vs 40-card YGO).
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
    ? starters.filter((d) => d.entries.reduce((s, e) => s + e.count, 0) === wantSize)
    : starters;

  const pool = formatMatches.length > 0 ? formatMatches : starters;
  const rivals = pool.filter((d) => d.id !== playerDeckId);
  const candidates = rivals.length > 0 ? rivals : pool;

  // Give each difficulty a deterministic yet varied rival deck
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
 * (Yu-Gi-Oh! Trap activation, MTG Blocker declaration / Counter, Pokémon Bench promotion).
 */
export function chooseBotReaction(
  state: DuelState,
  game: GameConfig,
  botPlayer: PlayerId,
  difficulty: BotDifficulty,
  rng: () => number = secureRandomFloat,
): ReactionChoice {
  const rx = state.pendingReaction;
  if (!rx || rx.responder !== botPlayer) return { action: 'pass' };

  const enemy: PlayerId = botPlayer === 'p1' ? 'p2' : 'p1';
  const botField = state.field?.[botPlayer] ?? [];
  const enemyField = state.field?.[enemy] ?? [];
  const attacker = rx.sourceInstanceId
    ? enemyField.find((fc) => fc.instanceId === rx.sourceInstanceId) ?? enemyField[0]
    : enemyField[0];

  if (rx.kind === 'trap-response') {
    const atkVal = attacker ? cardCombatPower(attacker.card, game.id) : 1500;
    const botMonsters = botField.filter((fc) => fc.zone === 'monster' && !fc.faceDown);
    const strongestBotAtk = botMonsters.reduce(
      (max, fc) => Math.max(max, cardCombatPower(fc.card, game.id)),
      0,
    );
    if (difficulty === 'easy') {
      return rng() < 0.4 ? { action: 'activate-trap' } : { action: 'pass' };
    }
    if (difficulty === 'medium') {
      return atkVal >= 1500 || botMonsters.length === 0
        ? { action: 'activate-trap' }
        : { action: 'pass' };
    }
    // Hard: trigger whenever attack threatens lethal, kills strongest monster, or hits directly for >= 1200
    const isThreat =
      atkVal >= state.life[botPlayer] ||
      (botMonsters.length > 0 && atkVal >= strongestBotAtk) ||
      (botMonsters.length === 0 && atkVal >= 1200);
    return isThreat ? { action: 'activate-trap' } : { action: 'pass' };
  }

  if (rx.kind === 'counter-spell') {
    if (difficulty === 'easy') return rng() < 0.3 ? { action: 'counter-spell' } : { action: 'pass' };
    if (difficulty === 'medium') return rng() < 0.65 ? { action: 'counter-spell' } : { action: 'pass' };
    return rng() < 0.85 ? { action: 'counter-spell' } : { action: 'pass' };
  }

  if (rx.kind === 'declare-blocker') {
    const atkPower = attacker ? cardCombatPower(attacker.card, 'mtg') : 2;
    const atkTough = attacker ? cardCombatToughness(attacker.card, 'mtg') : 2;
    const atkFlying = attacker ? hasKeyword(attacker.card, 'flying') : false;

    const legalBlockers = botField.filter((fc) => {
      if (fc.zone !== 'battlefield' || fc.tapped || fc.faceDown) return false;
      if (!isMtgCreature(fc.card)) return false;
      if (atkFlying && !hasKeyword(fc.card, 'flying') && !hasKeyword(fc.card, 'reach')) {
        return false;
      }
      return true;
    });

    if (legalBlockers.length === 0) return { action: 'pass' };

    if (difficulty === 'easy') {
      if (rng() < 0.45) return { action: 'pass' };
      const pick = legalBlockers[Math.floor(rng() * legalBlockers.length)];
      return { action: 'block', instanceId: pick.instanceId };
    }

    // Score each legal blocker: prefer clean kill (survives + kills attacker) > favorable trade > lethal chump block
    const lethalIncoming = atkPower >= state.life[botPlayer];
    let bestBlocker: FieldCard | null = null;
    let bestScore = -999;

    for (const blk of legalBlockers) {
      const bPow = cardCombatPower(blk.card, 'mtg');
      const bTough = cardCombatToughness(blk.card, 'mtg');
      const killsAttacker = bPow >= atkTough || hasKeyword(blk.card, 'deathtouch');
      const blockerSurvives = bTough > atkPower;

      let score = 0;
      if (killsAttacker && blockerSurvives) {
        score = 100 + atkPower * 5 - bPow; // clean eat!
      } else if (killsAttacker) {
        score = 45 + (atkPower - bPow) * 8; // trade (better if trading up)
      } else if (blockerSurvives) {
        score = 35 + atkPower * 4; // wall absorbs damage cleanly
      } else if (lethalIncoming || state.life[botPlayer] <= atkPower + 4) {
        score = 20 - bPow; // chump block with smallest body to stay alive
      } else {
        score = -25 - bPow; // avoid throwing away a creature for nothing
      }

      if (score > bestScore) {
        bestScore = score;
        bestBlocker = blk;
      }
    }

    const threshold = difficulty === 'hard' ? 10 : 0;
    if (bestBlocker && bestScore >= threshold) {
      return { action: 'block', instanceId: bestBlocker.instanceId };
    }
    return { action: 'pass' };
  }

  if (rx.kind === 'promote-bench') {
    const bench = botField.filter((fc) => fc.zone === 'bench');
    if (bench.length === 0) return { action: 'pass' };
    if (difficulty === 'easy') {
      return { action: 'promote', instanceId: bench[0].instanceId };
    }
    const sorted = [...bench].sort((a, b) => {
      const scoreA = (a.attachedEnergy ?? 0) * 60 + cardCombatToughness(a.card, 'pokemon') - (a.damageTaken ?? 0) + cardCombatPower(a.card, 'pokemon');
      const scoreB = (b.attachedEnergy ?? 0) * 60 + cardCombatToughness(b.card, 'pokemon') - (b.damageTaken ?? 0) + cardCombatPower(b.card, 'pokemon');
      return scoreB - scoreA;
    });
    return { action: 'promote', instanceId: sorted[0].instanceId };
  }

  return { action: 'pass' };
}

/**
 * Picks the next single paced action for the bot during its own turn.
 * Called repeatedly (~900–1250ms apart) until it returns `{ type: 'end-turn' }`.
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
    // War: draw one card if bot has no active card or fewer cards played this turn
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
      // 2a. Check legal Special Summons first (e.g. Blue-Eyes Alternative White Dragon)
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

      // 2b. Legal Normal Summon / Tribute Summon (STRICTly enforces 0 / 1 / 2 tributes!)
      if (!alreadyNormalSummoned) {
        const sortedBoardWeakest = [...botMonsters].sort(
          (a, b) => cardCombatPower(a.card, 'yugioh') - cardCombatPower(b.card, 'yugioh'),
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
              (m, fc) => Math.max(m, cardCombatPower(fc.card, 'yugioh')),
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

      // 2c. Activate legal Spells (with real preconditions & GY targets!) or Set Traps
      for (let idx = 0; idx < bot.hand.length; idx++) {
        const c = bot.hand[idx];
        if (!isYgoSpell(c)) continue;
        const nm = c.name.trim().toLowerCase();
        const kind = getYgoSpellTrapKind(c);
        if (kind === 'continuous-spell' && botBackrow.length >= 5) continue;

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
        if (
          nm === 'trade-in' &&
          !bot.hand.some((hc, hi) => hi !== idx && isYgoMonster(hc) && parseNum(hc.stats?.level) === 8)
        ) {
          continue;
        }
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

    // Combat phase (skip attacking on very first turn of match)
    if ((state.turnNumber ?? 1) > 1) {
      const readyAttackers = botMonsters.filter(
        (fc) =>
          !fc.faceDown &&
          fc.position !== 'defense' &&
          !bot.attackedIds.includes(fc.instanceId),
      );

      for (const atk of readyAttackers) {
        const myAtk = cardCombatPower(atk.card, 'yugioh');
        if (enemyMonsters.length === 0) {
          return {
            type: 'attack',
            attackerInstanceId: atk.instanceId,
            label: `BOT DIRECT ATTACK (${atk.card.name.toUpperCase()})`,
          };
        }
        // Pick best target we can beat
        const beatable = enemyMonsters
          .map((t) => ({
            t,
            stat: t.position === 'defense' ? cardCombatToughness(t.card, 'yugioh') : cardCombatPower(t.card, 'yugioh'),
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

  // ---- 3. MAGIC: THE GATHERING (Standard & Commander) ----
  if (game.id === 'mtg') {
    const botBoard = botField.filter((fc) => fc.zone === 'battlefield');
    const availableMana = Math.max(
      1,
      Math.min(10, (bot.turnsTaken || 1) + botBoard.filter((fc) => isMtgLand(fc.card)).length),
    );
    const maxPlays = diff === 'easy' ? 2 : diff === 'medium' ? 3 : 4;

    if (bot.playsThisTurn < maxPlays) {
      // 3a. Play 1 Land per turn
      if (bot.landsPlayedThisTurn < 1) {
        const landIdx = bot.hand.findIndex((c) => isMtgLand(c));
        if (landIdx >= 0) {
          return {
            type: 'summon',
            handIndex: landIdx,
            label: `BOT PLAYS ${bot.hand[landIdx].name.toUpperCase()}`,
          };
        }
      }

      // 3b. Cast Commander from Command Zone if affordable & not already on board
      if (bot.commander) {
        const cmdOnBoard = botBoard.some((fc) => fc.card.name === bot.commander!.name);
        const cmdCost = Math.min(
          8,
          Math.max(3, parseManaCostCmc(bot.commander.stats?.manaCost)) + bot.commanderCastCount * 2,
        );
        const turnGate = diff === 'hard' ? 3 : diff === 'medium' ? 4 : 5;
        if (!cmdOnBoard && bot.turnsTaken >= turnGate && availableMana >= cmdCost - 1) {
          return {
            type: 'cast-commander',
            label: `BOT CASTS COMMANDER: ${bot.commander.name.toUpperCase()}`,
          };
        }
      }

      // 3c. Cast highest-value playable Creature or Spell within turn budget
      const manaBudget = Math.max(2, bot.turnsTaken + (diff === 'hard' ? 2 : 1));
      const playable = bot.hand
        .map((c, idx) => ({
          c,
          idx,
          cmc: parseManaCostCmc(c.stats?.manaCost),
          isCreature: isMtgCreature(c),
          isSpell: isMtgSpell(c),
          pow: cardCombatPower(c, 'mtg'),
        }))
        .filter(({ isCreature, isSpell, cmc }) => (isCreature || isSpell) && cmc <= manaBudget);

      if (playable.length > 0 && botBoard.length < 7) {
        playable.sort((a, b) => {
          // Prioritize creatures slightly unless hard bot sees removal against big enemy creature
          const scoreA = (a.isCreature ? 12 + a.pow * 3 : 8 + a.cmc * 2);
          const scoreB = (b.isCreature ? 12 + b.pow * 3 : 8 + b.cmc * 2);
          return scoreB - scoreA;
        });
        const pick =
          diff === 'easy' && playable.length > 1 && rng() < 0.5
            ? playable[playable.length - 1]
            : playable[0];
        return {
          type: 'summon',
          handIndex: pick.idx,
          label: `BOT CASTS ${pick.c.name.toUpperCase()}`,
        };
      }
    }

    // 3d. Attack with untapped creatures (respecting summoning sickness unless Haste)
    if ((state.turnNumber ?? 1) > 1) {
      const curTurn = state.turnNumber ?? 1;
      const attackers = botBoard.filter(
        (fc) =>
          isMtgCreature(fc.card) &&
          !fc.tapped &&
          ((fc.summonedOnTurn ?? 0) < curTurn || hasKeyword(fc.card, 'haste')) &&
          !bot.attackedIds.includes(fc.instanceId) &&
          cardCombatPower(fc.card, 'mtg') > 0,
      );
      const enemyUntappedBlockers = enemyField.filter(
        (fc) => fc.zone === 'battlefield' && !fc.tapped && isMtgCreature(fc.card),
      );
      const maxEnemyBlockerPow = enemyUntappedBlockers.reduce(
        (m, fc) => Math.max(m, cardCombatPower(fc.card, 'mtg')),
        0,
      );

      for (const atk of attackers) {
        const myPow = cardCombatPower(atk.card, 'mtg');
        const myTough = cardCombatToughness(atk.card, 'mtg');
        const evasive = hasKeyword(atk.card, 'flying') && !enemyUntappedBlockers.some((b) => hasKeyword(b.card, 'flying') || hasKeyword(b.card, 'reach'));
        const safeAttack =
          enemyUntappedBlockers.length === 0 ||
          evasive ||
          myTough > maxEnemyBlockerPow ||
          myPow >= state.life[enemy] ||
          attackers.length >= enemyUntappedBlockers.length + 1;

        if (safeAttack || (diff === 'easy' && rng() < 0.55) || (diff === 'medium' && myPow >= 3)) {
          return {
            type: 'attack',
            attackerInstanceId: atk.instanceId,
            label: `BOT SWINGS WITH ${atk.card.name.toUpperCase()}`,
          };
        }
      }
    }

    return { type: 'end-turn', label: 'BOT ENDS TURN' };
  }

  // ---- 4. POKÉMON ----
  if (game.id === 'pokemon') {
    const botActive = botField.find((fc) => fc.zone === 'active');
    const botBench = botField.filter((fc) => fc.zone === 'bench');
    const maxPlays = diff === 'easy' ? 2 : diff === 'medium' ? 3 : 4;

    if (bot.playsThisTurn < maxPlays) {
      // 4a. Put a Basic Pokémon into Active (or Bench up to 3-4)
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

      // 4b. Evolve Active or Bench Pokémon (after turn 1)
      if ((state.turnNumber ?? 1) > 1 && botActive) {
        const evoIdx = bot.hand.findIndex((c) => isPkmnEvolution(c));
        if (evoIdx >= 0 && (diff !== 'easy' || rng() < 0.5)) {
          const target = botActive;
          return {
            type: 'evolve',
            targetInstanceId: target.instanceId,
            handIndex: evoIdx,
            label: `BOT EVOLVES INTO ${bot.hand[evoIdx].name.toUpperCase()}`,
          };
        }
      }

      // 4c. Attach 1 Energy per turn to Active Pokémon
      if (!bot.energyAttachedThisTurn && botActive) {
        const energyIdx = bot.hand.findIndex((c) => isPkmnEnergy(c));
        if (energyIdx >= 0 || (diff !== 'easy' && (botActive.attachedEnergy ?? 0) < 2)) {
          return {
            type: 'attach-energy',
            targetInstanceId: botActive.instanceId,
            handIndex: energyIdx >= 0 ? energyIdx : undefined,
            label: `BOT ATTACHES ENERGY TO ${botActive.card.name.toUpperCase()}`,
          };
        }
      }
    }

    // 4d. Attack with Active Pokémon (after turn 1, if energy attached or medium/hard)
    if (
      (state.turnNumber ?? 1) > 1 &&
      botActive &&
      !bot.attackedIds.includes(botActive.instanceId) &&
      ((botActive.attachedEnergy ?? 0) >= 1 || diff === 'hard')
    ) {
      return {
        type: 'attack',
        attackerInstanceId: botActive.instanceId,
        label: `BOT ATTACKS WITH ${botActive.card.name.toUpperCase()}`,
      };
    }

    return { type: 'end-turn', label: 'BOT ENDS TURN' };
  }

  // ---- 5. HOMEBREW / CUSTOM ----
  const maxPlays = diff === 'easy' ? 1 : 2;
  if (bot.playsThisTurn < maxPlays && bot.hand.length > 0 && botField.length < 4) {
    const scored = bot.hand.map((c, idx) => ({ c, idx, p: cardCombatPower(c, game.id) }));
    scored.sort((a, b) => b.p - a.p);
    const pick = diff === 'easy' ? scored[scored.length - 1] : scored[0];
    return {
      type: 'summon',
      handIndex: pick.idx,
      label: `BOT PLAYS ${pick.c.name.toUpperCase()}`,
    };
  }
  if ((state.turnNumber ?? 1) > 1) {
    const attacker = botField.find((fc) => !bot.attackedIds.includes(fc.instanceId) && cardCombatPower(fc.card, game.id) > 0);
    if (attacker) {
      return {
        type: 'attack',
        attackerInstanceId: attacker.instanceId,
        label: `BOT ATTACKS WITH ${attacker.card.name.toUpperCase()}`,
      };
    }
  }

  return { type: 'end-turn', label: 'BOT ENDS TURN' };
}
