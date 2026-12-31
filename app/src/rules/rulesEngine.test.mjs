import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  advanceTurnStep,
  evaluateBlackjackHand,
  findPhaseReminders,
  getEffectiveStats,
  previewCombatOutcome,
  resolveActivateEffect,
  resolveAttachEnergy,
  resolveAttackRule,
  resolveBlackjackHit,
  resolveBlackjackNewRound,
  resolveBlackjackStand,
  resolveCommanderDamage,
  resolveEvolveCard,
  resolveFlipCard,
  resolveModifyStats,
  resolvePopChainLink,
  resolvePushChainLink,
  resolveReactionResponse,
  resolveRetreatSwitch,
  resolveSeatDisplay,
  resolveSendToGraveyard,
  resolveSetStatus,
  resolveSummonRule,
  resolveSummonToken,
  resolveToggleTap,
  getAttackGuardReason,
  extractCardMechanics,
} from './rulesEngine.ts';
import { computeTurnGuidance } from './turnHints.ts';

const GAMES_DIR = path.resolve(import.meta.dirname, '..', '..', '..', 'games');
const loadGame = (id) => JSON.parse(fs.readFileSync(path.join(GAMES_DIR, id, 'game.json'), 'utf8'));

const ygo = loadGame('yugioh');
const mtg = loadGame('mtg');
const pkmn = loadGame('pokemon');
const cards = loadGame('playing-cards');

function makeState(game, variant = 'standard') {
  const life = game.lifeVariants?.[variant] ?? game.startingLife;
  return {
    gameId: game.id,
    variant,
    phase: 'IDLE',
    turn: 'p1',
    turnNumber: 2, // Turn 2+ so Battle tests run directly
    step: 'MAIN',
    startedAt: Date.now(),
    winner: null,
    life: { p1: life, p2: life },
    damageDealt: { p1: 0, p2: 0 },
    biggestHit: null,
    cardsPlayed: [],
    activeCard: { p1: null, p2: null },
    field: { p1: [], p2: [] },
    selectedSlot: { p1: null, p2: null },
    targetSlot: { p1: null, p2: null },
    normalSummonedThisTurn: { p1: false, p2: false },
    energyAttachedThisTurn: { p1: false, p2: false },
    manaPool: { p1: 0, p2: 0 },
    pendingReaction: null,
    spotlight: null,
    warPot: 0,
    blackjackStanding: { p1: false, p2: false },
    blackjackRevealed: false,
    casualMode: false,
    graveyard: { p1: [], p2: [] },
    actionLog: [],
    activePrompt: null,
    lastEvent: '',
  };
}

const DARK_MAGICIAN = {
  id: 'dm',
  name: 'Dark Magician',
  type: 'Spellcaster / Normal',
  stats: { atk: 2500, def: 2100, level: 7, attribute: 'DARK' },
  effect: 'The ultimate wizard.',
  source: 'api',
};
const CELTIC_GUARD = {
  id: 'cg',
  name: 'Celtic Guardian',
  type: 'Warrior / Normal',
  stats: { atk: 1400, def: 1200, level: 4, attribute: 'EARTH' },
  source: 'api',
};
const MIRROR_FORCE = {
  id: 'mf',
  name: 'Mirror Force',
  type: 'Trap Card',
  stats: { atk: 0, def: 0, level: 0, attribute: 'TRAP' },
  effect: "When an opponent's monster declares an attack: Destroy all your opponent's Attack Position monsters.",
  source: 'api',
};

test('Yu-Gi-Oh: multi-card board, hidden Set card privacy, and Trap reaction wipe', () => {
  let st = makeState(ygo, 'standard');
  st = resolveSummonRule(st, ygo, 'p1', CELTIC_GUARD).next;
  st = resolveSummonRule(st, ygo, 'p2', MIRROR_FORCE, { faceDown: true }).next;
  // Set card must NOT overwrite an existing monster and MUST stay hidden from P1
  const p2TrapSlot = st.field.p2[0];
  assert.equal(p2TrapSlot.zone, 'spell-trap');
  assert.equal(p2TrapSlot.faceDown, true);

  const p1PeekingP2 = resolveSeatDisplay(st, ygo, 'p1', p2TrapSlot.instanceId);
  assert.equal(p1PeekingP2.faceDown, true);
  assert.equal(p1PeekingP2.card?.name, 'Set Card'.replace('Set', 'Hidden'));

  const p2OwnView = resolveSeatDisplay(st, ygo, 'p2', p2TrapSlot.instanceId);
  assert.equal(p2OwnView.faceDown, true);
  assert.equal(p2OwnView.card?.name, 'Mirror Force');

  // P1 attacks -> pauses in Trap Reaction Window for P2!
  const atkRes = resolveAttackRule(st, ygo, 'p1');
  assert.equal(atkRes.next.pendingReaction?.kind, 'trap-response');
  assert.equal(atkRes.next.pendingReaction?.responder, 'p2');

  // P2 activates Mirror Force -> destroys P1's Attack Position monster & sends Trap to GY
  const rxRes = resolveReactionResponse(atkRes.next, ygo, 'p2', { action: 'activate-trap' });
  assert.equal(rxRes.next.pendingReaction, null);
  assert.equal(rxRes.next.field.p1.length, 0);
  assert.equal(rxRes.next.graveyard.p1[0].name, 'Celtic Guardian');
  assert.equal(rxRes.next.graveyard.p2[0].name, 'Mirror Force');
});

test('Yu-Gi-Oh: Flip Summon reveals face-down monster and tribute moves monsters to GY', () => {
  let st = makeState(ygo, 'standard');
  st = resolveSummonRule(st, ygo, 'p1', CELTIC_GUARD, { faceDown: true }).next;
  assert.equal(st.field.p1[0].faceDown, true);
  st = resolveFlipCard(st, ygo, 'p1', st.field.p1[0].instanceId).next;
  assert.equal(st.field.p1[0].faceDown, false);
  assert.equal(st.field.p1[0].position, 'attack');

  st.normalSummonedThisTurn = { p1: false, p2: false };
  const tribId = st.field.p1[0].instanceId;
  st = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN, { tributeIds: [tribId] }).next;
  assert.equal(st.field.p1[0].card.name, 'Dark Magician');
  assert.equal(st.graveyard.p1[0].name, 'Celtic Guardian');
});

test('MTG: multi-creature board, Instant -> GY without overwrite, Flying blocker, Trample & Lifelink', () => {
  let st = makeState(mtg, 'standard');
  const flyer = {
    id: 'angel',
    name: 'Serra Angel',
    type: 'Creature — Angel',
    stats: { power: '4', toughness: '4' },
    effect: 'Flying, Vigilance, Lifelink.',
    source: 'api',
  };
  const ground = {
    id: 'bear',
    name: 'Grizzly Bears',
    type: 'Creature — Bear',
    stats: { power: '2', toughness: '2' },
    effect: '',
    source: 'api',
  };
  const bolt = {
    id: 'bolt',
    name: 'Lightning Bolt',
    type: 'Instant',
    stats: { power: '3' },
    effect: 'Lightning Bolt deals 3 damage to any target.',
    source: 'api',
  };

  st.turnNumber = 1;
  st = resolveSummonRule(st, mtg, 'p1', flyer).next;
  st = resolveSummonRule(st, mtg, 'p2', ground).next;
  // Cast Instant: resolves straight to GY without erasing Serra Angel!
  st = resolveSummonRule(st, mtg, 'p1', bolt).next;
  assert.equal(st.field.p1.length, 1);
  assert.equal(st.field.p1[0].card.name, 'Serra Angel');
  assert.equal(st.graveyard.p1[0].name, 'Lightning Bolt');
  assert.equal(st.life.p2, 17);

  // Summoning sickness blocks Turn-1 attack without Haste
  const sick = resolveAttackRule(st, mtg, 'p1');
  assert.match(sick.summary, /summoning sickness/i);

  // Advance to Turn 2: Flying cannot be blocked by non-Flying ground bear, so no blocker window!
  st.turnNumber = 2;
  const atk = resolveAttackRule(st, mtg, 'p1');
  assert.equal(atk.next.pendingReaction, null);
  assert.deepEqual(atk.lifeChanges, [
    { player: 'p2', delta: -4 },
    { player: 'p1', delta: 4 },
  ]);
  // Vigilance keeps Serra Angel untapped!
  assert.equal(atk.next.field.p1[0].tapped, false);

  // Toggle tap & advance turn untaps automatically
  st = resolveToggleTap(atk.next, 'p1').next;
  assert.equal(st.field.p1[0].tapped, true);
  st = advanceTurnStep(st, true); // P2
  st = advanceTurnStep(st, true); // back to P1 -> untap step!
  assert.equal(st.field.p1[0].tapped, false);
});

test('Pokémon: Active + Bench, Attach Energy, Evolve preserves damage, Checkup ticks, KO -> Promote Bench', () => {
  let st = makeState(pkmn, 'standard');
  const pika = {
    id: 'pika',
    name: 'Pikachu',
    type: 'Pokémon · Basic',
    stats: { hp: 60, attack: 'Thunder (30)' },
    source: 'api',
  };
  const raichu = {
    id: 'raichu',
    name: 'Raichu',
    type: 'Pokémon · Stage 1',
    stats: { hp: 110, attack: 'Bolt (100)' },
    source: 'api',
  };
  const squirtle = {
    id: 'sq',
    name: 'Squirtle',
    type: 'Pokémon · Basic',
    stats: { hp: 60, attack: 'Tackle (20)' },
    source: 'api',
  };

  st = resolveSummonRule(st, pkmn, 'p1', pika).next;
  st = resolveSummonRule(st, pkmn, 'p2', squirtle).next;
  st = resolveSummonRule(st, pkmn, 'p2', pika).next; // goes to Bench!
  assert.equal(st.field.p2[0].zone, 'active');
  assert.equal(st.field.p2[1].zone, 'bench');

  st = resolveAttachEnergy(st, 'p1').next;
  assert.equal(st.field.p1[0].attachedEnergy, 1);

  st = resolveSetStatus(st, 'p1', 'poisoned').next;
  st = advanceTurnStep(st, true); // Checkup adds +10 PSN damage!
  assert.equal(st.field.p1[0].damageTaken, 10);

  st = resolveEvolveCard(st, pkmn, 'p1', st.field.p1[0].instanceId, raichu).next;
  assert.equal(st.field.p1[0].card.name, 'Raichu');
  assert.equal(st.field.p1[0].damageTaken, 10);
  assert.equal(st.field.p1[0].attachedEnergy, 1);

  // Raichu KOs Squirtle -> triggers Promote Bench reaction for P2 & takes 1 Prize!
  st.turn = 'p1';
  const ko = resolveAttackRule(st, pkmn, 'p1', 0);
  assert.deepEqual(ko.lifeChanges, [{ player: 'p1', delta: -1 }]);
  assert.equal(ko.next.pendingReaction?.kind, 'promote-bench');
  const benchId = ko.next.field.p2[0].instanceId;
  const promoted = resolveReactionResponse(ko.next, pkmn, 'p2', { action: 'promote', instanceId: benchId });
  assert.equal(promoted.next.field.p2[0].zone, 'active');
  assert.equal(promoted.next.pendingReaction, null);

  // Retreat switch test (just ensures function runs cleanly when bench exists)
  const ret = resolveRetreatSwitch(st, 'p2', st.field.p2[1].instanceId);
  assert.equal(ret.next.field.p2.find((x) => x.zone === 'active')?.card.name, 'Pikachu');
});

test('Playing Cards: War tie builds pot & Blackjack handles Soft/Hard Aces + hidden hole cards', () => {
  let st = makeState(cards, 'war');
  const sevenH = { id: '7h', name: '7 ♥', stats: { rank: '7', suit: '♥', value: 7 }, source: 'offline-fallback' };
  const sevenS = { id: '7s', name: '7 ♠', stats: { rank: '7', suit: '♠', value: 7 }, source: 'offline-fallback' };
  const aceS = { id: 'as', name: 'A ♠', stats: { rank: 'A', suit: '♠', value: 14 }, source: 'offline-fallback' };

  st = resolveSummonRule(st, cards, 'p1', sevenH).next;
  st = resolveSummonRule(st, cards, 'p2', sevenS).next;
  st = resolveAttackRule(st, cards, 'p1').next;
  assert.equal(st.warPot, 4);

  st = resolveSummonRule(st, cards, 'p1', aceS).next;
  const win = resolveAttackRule(st, cards, 'p1');
  assert.equal(win.next.warPot, 0);
  assert.deepEqual(win.lifeChanges, [
    { player: 'p1', delta: 3 },
    { player: 'p2', delta: -3 },
  ]);

  // Blackjack soft/hard ace math
  const bjScore = evaluateBlackjackHand([
    { id: 'a', name: 'A', stats: { rank: 'A', value: 14 }, source: 'offline-fallback' },
    { id: '6', name: '6', stats: { rank: '6', value: 6 }, source: 'offline-fallback' },
  ]);
  assert.equal(bjScore.total, 17);
  assert.equal(bjScore.soft, true);

  let bj = makeState(cards, 'blackjack');
  bj = resolveBlackjackHit(bj, 'p1', aceS).next;
  bj = resolveBlackjackHit(bj, 'p1', { id: '9d', name: '9 ♦', stats: { rank: '9', value: 9 }, source: 'offline-fallback' }).next;
  bj = resolveBlackjackHit(bj, 'p2', sevenH).next;
  bj = resolveBlackjackHit(bj, 'p2', { id: 'kd', name: 'K ♦', stats: { rank: 'K', value: 13 }, source: 'offline-fallback' }).next;
  // Opponent's hole card stays masked before Showdown!
  const masked = resolveSeatDisplay(bj, cards, 'p1', bj.field.p2[0].instanceId);
  assert.equal(masked.faceDown, true);

  bj = resolveBlackjackStand(bj, 'p1').next;
  bj = resolveBlackjackStand(bj, 'p2').next;
  assert.equal(bj.blackjackRevealed, true);
  assert.equal(bj.winner, 'p1');

  const reset = resolveBlackjackNewRound(bj);
  assert.equal(reset.field.p1.length, 0);
  assert.equal(reset.blackjackRevealed, false);
});

test('Yu-Gi-Oh utilities: Duel Clash preview math, stat mods, tokens, LIFO chain & reminders', () => {
  const BLUE_EYES = {
    id: 'bewd',
    name: 'Blue-Eyes White Dragon',
    type: 'Dragon / Normal',
    stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT' },
    effect: 'During the End Phase: check trigger.',
    source: 'api',
  };
  let st = makeState(ygo, 'standard');
  st = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN).next;
  st = resolveSummonRule(st, ygo, 'p2', BLUE_EYES).next;

  // Dark Magician (2500) vs Blue-Eyes (3000) -> YOU -500 LP · KO (never +500!)
  const lossPrev = previewCombatOutcome(st, ygo, 'p1');
  assert.equal(lossPrev?.outcomeTone, 'loss');
  assert.equal(lossPrev?.youDelta, -500);
  assert.equal(lossPrev?.oppDelta, 0);
  assert.equal(lossPrev?.outcomeLabel, 'YOU -500 LP · KO');

  // Blue-Eyes (3000) vs Dark Magician (2500) -> OPP -500 LP · KO (zero LP gain!)
  const winPrev = previewCombatOutcome(st, ygo, 'p2');
  assert.equal(winPrev?.outcomeTone, 'win');
  assert.equal(winPrev?.oppDelta, -500);
  assert.equal(winPrev?.youDelta, 0);
  assert.equal(winPrev?.outcomeLabel, 'OPP -500 LP · KO');

  // Live ATK buff (+700 -> 3200) feeds battle math while preserving printed stats.atk (2500)
  st = resolveModifyStats(st, 'p1', 700, 0).next;
  assert.equal(st.field.p1[0].card.stats.atk, 2500);
  assert.equal(getEffectiveStats(st.field.p1[0]).atk, 3200);
  const buffedPrev = previewCombatOutcome(st, ygo, 'p1');
  assert.equal(buffedPrev?.outcomeLabel, 'OPP -200 LP · KO');

  // DEF recoil check (DM 3200 -> 1000 vs Blue-Eyes switched to DEF 2500)
  st = resolveModifyStats(st, 'p1', -2200, 0).next;
  st.field.p2[0].position = 'defense';
  const recoilPrev = previewCombatOutcome(st, ygo, 'p1');
  assert.equal(recoilPrev?.outcomeTone, 'loss');
  assert.equal(recoilPrev?.youDelta, -1500);
  assert.equal(recoilPrev?.outcomeLabel, 'YOU -1500 LP · RECOIL');

  // Face-down Set monster privacy
  st.field.p2[0].faceDown = true;
  const hiddenPrev = previewCombatOutcome(st, ygo, 'p1');
  assert.equal(hiddenPrev?.defenderFaceDown, true);
  assert.equal(hiddenPrev?.outcomeLabel, 'ATTACK SET CARD · ???');

  // Token summon must NOT consume Normal Summon
  st.normalSummonedThisTurn = { p1: false, p2: false };
  st = resolveSummonToken(st, ygo, 'p1', 2000, 2000, 'Scapegoat Token').next;
  assert.equal(st.normalSummonedThisTurn.p1, false);
  assert.equal(st.field.p1.length, 2);

  // LIFO Chain Stack
  st = resolvePushChainLink(st, 'p1', DARK_MAGICIAN).next;
  st = resolvePushChainLink(st, 'p2', BLUE_EYES).next;
  assert.equal(st.chainStack?.length, 2);
  const pop1 = resolvePopChainLink(st);
  assert.equal(pop1.resolved?.linkNumber, 2);
  assert.equal(pop1.resolved?.card.name, 'Blue-Eyes White Dragon');
  const pop2 = resolvePopChainLink(pop1.next);
  assert.equal(pop2.resolved?.linkNumber, 1);
  assert.equal(pop2.resolved?.card.name, 'Dark Magician');

  // Phase reminder detection (ignores face-down cards; fires when face-up!)
  assert.equal(findPhaseReminders(st, 'p2', 'END'), null);
  st.field.p2[0].faceDown = false;
  const rem = findPhaseReminders(st, 'p2', 'END');
  assert.match(rem ?? '', /END: Blue-Eyes/i);
});

test('MTG Commander Damage (21 lethal) & Pokémon Weakness 2x KO math', () => {
  // MTG Commander Damage: lethal at 21 even when life is still 19 (> 0)
  let m = makeState(mtg, 'commander');
  assert.equal(m.life.p2, 40);
  const c1 = resolveCommanderDamage(m, 'p2', 20);
  assert.equal(c1.next.commanderDamage?.p2, 20);
  assert.equal(c1.next.winner, null);
  assert.deepEqual(c1.lifeChanges, [{ player: 'p2', delta: -20 }]);
  const c2 = resolveCommanderDamage(c1.next, 'p2', 1);
  assert.equal(c2.next.commanderDamage?.p2, 21);
  assert.equal(c2.next.winner, 'p1');
  assert.match(c2.summary, /LETHAL COMMANDER DAMAGE/i);

  // Pokémon Weakness 2x: Water Blastoise (60 DMG) hits Fire Charizard (120 HP) for 120 KO!
  let p = makeState(pkmn, 'standard');
  const blastoise = {
    id: 'blastoise',
    name: 'Blastoise',
    type: 'Pokémon · Stage 2',
    stats: { hp: 100, types: 'Water', attack: 'Hydro Pump (60)' },
    source: 'api',
  };
  const charizard = {
    id: 'charizard',
    name: 'Charizard',
    type: 'Pokémon · Stage 2',
    stats: { hp: 120, types: 'Fire', weakness: 'Water ×2', attack: 'Fire Spin (100)' },
    source: 'api',
  };
  p = resolveSummonRule(p, pkmn, 'p1', blastoise).next;
  p = resolveSummonRule(p, pkmn, 'p2', charizard).next;
  const hit = resolveAttackRule(p, pkmn, 'p1', 0);
  assert.match(hit.summary, /WEAKNESS ×2!/i);
  assert.match(hit.summary, /KO!/i);
  assert.deepEqual(hit.lifeChanges, [{ player: 'p1', delta: -1 }]);
});

test('resolveSendToGraveyard moves selected card to graveyard and updates activeCard', () => {
  let st = makeState(ygo, 'standard');
  st.casualMode = true;
  st = resolveSummonRule(st, ygo, 'p1', CELTIC_GUARD).next;
  st = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN).next;
  assert.equal(st.field.p1.length, 2);
  assert.equal(st.activeCard.p1?.name, 'Dark Magician');

  const dmId = st.selectedSlot.p1;
  const r1 = resolveSendToGraveyard(st, 'p1', dmId);
  assert.equal(r1.next.field.p1.length, 1);
  assert.equal(r1.next.graveyard.p1[0].name, 'Dark Magician');
  assert.equal(r1.next.activeCard.p1?.name, 'Celtic Guardian');
  assert.match(r1.summary, /sent Dark Magician to graveyard/i);
  assert.match(r1.next.actionLog[0].summary, /Dark Magician/i);

  const r2 = resolveSendToGraveyard(r1.next, 'p1');
  assert.equal(r2.next.field.p1.length, 0);
  assert.equal(r2.next.activeCard.p1, null);
  assert.equal(r2.next.graveyard.p1[0].name, 'Celtic Guardian');
  assert.equal(r2.next.graveyard.p1[1].name, 'Dark Magician');

  const empty = resolveSendToGraveyard(r2.next, 'p1');
  assert.match(empty.summary, /No active card/i);
});

test('5-game regression fixes: MTG Lands/Instants, Homebrew Power vs Shield, Blackjack Stand turn handoff, Turn Hints', () => {
  // 1. MTG Land cannot attack, taps for +1 Mana, and is excluded from blockers; Instant by typeLine resolves to GY
  let st = makeState(mtg, 'standard');
  const land = {
    id: 'wg',
    name: 'Watery Grave',
    type: 'Land — Island Swamp',
    stats: { typeLine: 'Land — Island Swamp' },
    source: 'api',
  };
  const abrade = {
    id: 'abrade',
    name: 'Abrade',
    type: '',
    stats: { typeLine: 'Instant', manaCost: '{1}{R}' },
    effect: 'Abrade deals 3 damage to target creature.',
    source: 'api',
  };
  st = resolveSummonRule(st, mtg, 'p1', land).next;
  const landAtk = resolveAttackRule(st, mtg, 'p1');
  assert.equal(landAtk.blocked, true);
  assert.match(landAtk.blockReason ?? '', /LANDS TAP FOR MANA/i);
  const tappedLand = resolveToggleTap(st, 'p1');
  assert.equal(tappedLand.next.manaPool.p1, 1);

  const castRes = resolveSummonRule(tappedLand.next, mtg, 'p2', abrade);
  assert.equal(castRes.next.field.p2.length, 0);
  assert.equal(castRes.next.graveyard.p2[0]?.name, 'Abrade');

  // 2. Homebrew custom-template combat deals real Power vs Shield damage
  const custom = loadGame('custom-template');
  let hb = makeState(custom, 'standard');
  assert.equal(hb.life.p1, 100);
  const sparkCat = {
    id: 'sc',
    name: 'Spark Cat',
    type: 'Creature',
    stats: { power: 30, shield: 15, cost: 2 },
    source: 'custom',
  };
  const gravityWell = {
    id: 'gw',
    name: 'Gravity Well',
    type: 'Creature',
    stats: { power: 10, shield: 30, cost: 3 },
    source: 'custom',
  };
  hb = resolveSummonRule(hb, custom, 'p1', sparkCat).next;
  hb = resolveSummonRule(hb, custom, 'p2', gravityWell).next;
  const hbHit = resolveAttackRule(hb, custom, 'p1');
  assert.equal(hbHit.blocked, undefined);
  assert.ok(hbHit.lifeChanges.some((c) => c.player === 'p2' && c.delta < 0));

  // 3. Blackjack Stand hands turn to opponent when only P1 has stood
  let bj = makeState(cards, 'blackjack');
  bj = resolveBlackjackStand(bj, 'p1').next;
  assert.equal(bj.turn, 'p2');
  assert.equal(bj.winner, null);

  // 4. Turn guidance reminds new players of obvious legal Land play without prescribing strategy
  const mtgFresh = makeState(mtg, 'standard');
  mtgFresh.turnNumber = 1;
  const hint = computeTurnGuidance({
    duel: mtgFresh,
    game: mtg,
    player: 'p1',
    myField: [],
    focusedFieldCard: null,
    hand: [land],
    cardFlipped: false,
    viewingOpponent: false,
    isGlassConsole: false,
  });
  assert.match(hint.text, /PLAY A LAND/i);
  assert.equal(hint.emphasis, 'hand');
  assert.equal(hint.highlightLandsInHand, true);

  // 5. Attack guard helper catches Turn-1 YGO cleanly
  let y1 = makeState(ygo, 'standard');
  y1.turnNumber = 1;
  y1 = resolveSummonRule(y1, ygo, 'p1', CELTIC_GUARD).next;
  assert.equal(getAttackGuardReason(y1, ygo, 'p1'), 'TURN 1: NO BATTLE PHASE');

  // 6. Pokémon effect-only attack parses cleanly
  const vulpixMech = extractCardMechanics('pokemon', {
    id: 'vulpix',
    name: 'Vulpix',
    type: 'Pokémon · Basic',
    stats: { hp: 60, attack: 'Confuse Ray' },
    effect: 'Confuse Ray: Your opponent active Pokémon is now Confused.',
    source: 'api',
  });
  assert.equal(vulpixMech.attacks[0]?.name, 'Confuse Ray');
});
