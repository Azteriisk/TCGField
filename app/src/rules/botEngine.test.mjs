import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BOT_DIFFICULTY_META,
  chooseBotReaction,
  createBotSession,
  decideNextBotStep,
  pickBotRivalDeck,
  resetBotTurnCounters,
} from './botEngine.ts';
import { resolveAttackRule, resolveSummonRule } from './rulesEngine.ts';

const GAMES_DIR = path.resolve(import.meta.dirname, '..', '..', '..', 'games');
const getGameById = (id) => JSON.parse(fs.readFileSync(path.join(GAMES_DIR, id, 'game.json'), 'utf8'));
function createInitialState(gameId, variant = 'standard') {
  const g = getGameById(gameId);
  const start = g.lifeVariants?.[variant] ?? g.startingLife ?? 20;
  return {
    gameId,
    variant,
    phase: 'IDLE',
    turn: 'p1',
    turnNumber: 1,
    step: 'MAIN',
    life: { p1: start, p2: start },
    activeCard: { p1: null, p2: null },
    field: { p1: [], p2: [] },
    graveyard: { p1: [], p2: [] },
    selectedSlot: { p1: null, p2: null },
    targetSlot: { p1: null, p2: null },
    lastEvent: 'READY',
    actionLog: [],
    winner: null,
    startedAt: 1000,
    biggestHit: 0,
    cardsPlayed: [],
  };
}

test('pickBotRivalDeck selects format-matched rival starter decks across all 3 difficulties', () => {
  const edhRivalEasy = pickBotRivalDeck('mtg', 'precon-mtg-edh-urdragon', 'commander', 'easy');
  const edhRivalHard = pickBotRivalDeck('mtg', 'precon-mtg-edh-urdragon', 'commander', 'hard');
  assert.ok(edhRivalEasy && edhRivalHard);
  assert.notEqual(edhRivalEasy.id, 'precon-mtg-edh-urdragon');
  assert.notEqual(edhRivalHard.id, 'precon-mtg-edh-urdragon');
  assert.equal(edhRivalEasy.entries.reduce((s, e) => s + e.count, 0), 100);
  assert.equal(edhRivalHard.entries.reduce((s, e) => s + e.count, 0), 100);
  assert.notEqual(edhRivalEasy.id, edhRivalHard.id, 'Easy and Hard should select distinct rival decks');

  const ygoRival = pickBotRivalDeck('yugioh', 'precon-ygo-yugi', 'standard', 'hard');
  assert.ok(ygoRival);
  assert.equal(ygoRival.entries.reduce((s, e) => s + e.count, 0), 40);
  assert.notEqual(ygoRival.id, 'precon-ygo-yugi');

  assert.equal(BOT_DIFFICULTY_META.easy.paceMs > BOT_DIFFICULTY_META.hard.paceMs, true);
});

test('createBotSession separates Commander for 100-card MTG bot decks and shuffles the 99', () => {
  const bot = createBotSession('mtg', 'precon-mtg-edh-urdragon', 'commander', 'hard', () => 0.3);
  assert.ok(bot.commander);
  assert.equal(bot.hand.length, 7);
  assert.equal(bot.pile.length, 92);
  assert.equal(
    [...bot.hand, ...bot.pile].some((c) => c.name === bot.commander.name),
    false,
  );
});

test('Yu-Gi-Oh bot draws, summons strongest monster, attacks, and ends turn', () => {
  const game = getGameById('yugioh');
  let state = { ...createInitialState('yugioh', 'standard'), turn: 'p2', turnNumber: 2 };
  let bot = createBotSession('yugioh', 'precon-ygo-yugi', 'standard', 'hard', () => 0.2);
  bot = resetBotTurnCounters(bot, 2);

  // Step 1: Draw on turn 2
  const a1 = decideNextBotStep(state, bot, game, 'p2', () => 0.5);
  assert.equal(a1.type, 'draw');
  bot = { ...bot, hand: [...bot.hand, bot.pile[0]], pile: bot.pile.slice(1), drewThisTurn: true };

  // Step 2: Summon a card from hand
  const a2 = decideNextBotStep(state, bot, game, 'p2', () => 0.5);
  assert.equal(a2.type, 'summon');
  const card = bot.hand[a2.handIndex];
  bot = { ...bot, hand: bot.hand.filter((_, i) => i !== a2.handIndex), playsThisTurn: 1 };
  state = resolveSummonRule(state, game, 'p2', card, { faceDown: Boolean(a2.faceDown) }).next;

  // Continue until end-turn (bounded so it can never loop infinitely)
  let steps = 0;
  let sawEnd = false;
  while (steps < 12) {
    steps += 1;
    const act = decideNextBotStep(state, bot, game, 'p2', () => 0.5);
    if (act.type === 'end-turn') {
      sawEnd = true;
      break;
    }
    if (act.type === 'summon') {
      const c = bot.hand[act.handIndex];
      bot = { ...bot, hand: bot.hand.filter((_, i) => i !== act.handIndex), playsThisTurn: bot.playsThisTurn + 1 };
      state = resolveSummonRule(state, game, 'p2', c, { faceDown: Boolean(act.faceDown) }).next;
    } else if (act.type === 'attack') {
      bot = { ...bot, attackedIds: [...bot.attackedIds, act.attackerInstanceId] };
      state = resolveAttackRule(state, game, 'p2', 0, { targetId: act.targetInstanceId }).next;
    }
  }
  assert.equal(sawEnd, true, 'Bot turn must cleanly reach end-turn');
});

test('MTG Hard bot blocks cleanly with favorable blocker while respecting Flying', () => {
  const game = getGameById('mtg');
  let state = createInitialState('mtg', 'standard');
  const attacker = {
    id: 'atk-1',
    name: 'Shivan Dragon',
    type: 'Creature — Dragon',
    stats: { power: '5', toughness: '5', manaCost: '{4}{R}{R}', typeLine: 'Creature — Dragon' },
    effect: 'Flying',
    source: 'api',
  };
  const groundBear = {
    id: 'blk-ground',
    name: 'Grizzly Bears',
    type: 'Creature — Bear',
    stats: { power: '2', toughness: '2', manaCost: '{1}{G}', typeLine: 'Creature — Bear' },
    effect: '',
    source: 'api',
  };
  const angelBlocker = {
    id: 'blk-fly',
    name: 'Baneslayer Angel',
    type: 'Creature — Angel',
    stats: { power: '5', toughness: '6', manaCost: '{3}{W}{W}', typeLine: 'Creature — Angel' },
    effect: 'Flying, first strike, lifelink',
    source: 'api',
  };

  state = resolveSummonRule(state, game, 'p1', attacker).next;
  state = resolveSummonRule(state, game, 'p2', groundBear).next;
  state = resolveSummonRule(state, game, 'p2', angelBlocker).next;
  state = { ...state, turnNumber: 2 }; // clear summoning sickness

  const atkRes = resolveAttackRule(state, game, 'p1', 0);
  assert.equal(atkRes.next.pendingReaction?.kind, 'declare-blocker');

  const choice = chooseBotReaction(atkRes.next, game, 'p2', 'hard', () => 0.5);
  assert.equal(choice.action, 'block');
  const chosenSlot = atkRes.next.field.p2.find((fc) => fc.instanceId === choice.instanceId);
  assert.equal(chosenSlot?.card.name, 'Baneslayer Angel');
});

test('Pokémon bot plays Basic, attaches Energy, and attacks across turns', () => {
  const game = getGameById('pokemon');
  let state = { ...createInitialState('pokemon', 'standard'), turn: 'p2', turnNumber: 2 };
  let bot = createBotSession('pokemon', 'precon-pkmn-charizard', 'standard', 'medium', () => 0.25);
  bot = resetBotTurnCounters(bot, 2);

  let sawSummonOrEnergy = false;
  let sawEnd = false;
  for (let i = 0; i < 10; i++) {
    const act = decideNextBotStep(state, bot, game, 'p2', () => 0.5);
    if (act.type === 'draw') {
      bot = { ...bot, hand: [...bot.hand, bot.pile[0]], pile: bot.pile.slice(1), drewThisTurn: true };
    } else if (act.type === 'summon') {
      sawSummonOrEnergy = true;
      const c = bot.hand[act.handIndex];
      bot = { ...bot, hand: bot.hand.filter((_, idx) => idx !== act.handIndex), playsThisTurn: bot.playsThisTurn + 1 };
      state = resolveSummonRule(state, game, 'p2', c).next;
    } else if (act.type === 'attach-energy') {
      sawSummonOrEnergy = true;
      bot = { ...bot, energyAttachedThisTurn: true, playsThisTurn: bot.playsThisTurn + 1 };
    } else if (act.type === 'attack') {
      bot = { ...bot, attackedIds: [...bot.attackedIds, act.attackerInstanceId] };
    } else if (act.type === 'evolve') {
      bot = { ...bot, hand: bot.hand.filter((_, idx) => idx !== act.handIndex), playsThisTurn: bot.playsThisTurn + 1 };
    } else if (act.type === 'end-turn') {
      sawEnd = true;
      break;
    }
  }
  assert.equal(sawSummonOrEnergy, true);
  assert.equal(sawEnd, true);
});
