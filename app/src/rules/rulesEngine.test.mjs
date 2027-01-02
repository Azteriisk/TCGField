import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  advanceTurnStep,
  canMtgCreatureBlock,
  evaluateBlackjackHand,
  findPhaseReminders,
  getEffectiveStats,
  previewCombatOutcome,
  resolveActivateEffect,
  resolveAttachEnergy,
  resolveAttackRule,
  resolveBlackjackDoubleDown,
  resolveBlackjackHit,
  resolveBlackjackNewRound,
  resolveBlackjackStand,
  resolveCommanderDamage,
  resolveEvolveCard,
  resolveFlipCard,
  resolveModifyStats,
  resolveMultiAttackRule,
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
  resolveYgoContactFusion,
  getAttackGuardReason,
  extractCardMechanics,
} from './rulesEngine.ts';
import { computeTurnGuidance, getPullActionLabel, shouldRemindPlayBeforeEndTurn } from './turnHints.ts';
import { getStandardHandLimit } from './cardEffects.ts';
import { getPokemonAttackEnergyCost, getPokemonMaxHp, getPokemonRetreatCost } from './pokemonMechanics.ts';
import { getTotalAvailableMtgMana } from './mtgMechanics.ts';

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
    manaPool: game.id === 'custom-template' ? { p1: 3, p2: 3 } : { p1: 0, p2: 0 },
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

test('Yu-Gi-Oh: Flip Summon reveals face-down monster and strict tribute count moves sacrifices to GY', () => {
  let st = makeState(ygo, 'standard');
  st = resolveSummonRule(st, ygo, 'p1', CELTIC_GUARD, { faceDown: true }).next;
  assert.equal(st.field.p1[0].faceDown, true);
  st = resolveFlipCard(st, ygo, 'p1', st.field.p1[0].instanceId).next;
  assert.equal(st.field.p1[0].faceDown, false);
  assert.equal(st.field.p1[0].position, 'attack');

  // Level 7 Dark Magician requires 2 tributes: 1 monster on field MUST be blocked and stay in play!
  st.normalSummonedThisTurn = { p1: false, p2: false };
  const trib1 = st.field.p1[0].instanceId;
  const blocked1 = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN, { tributeIds: [trib1] });
  assert.equal(blocked1.blocked, true);
  assert.match(blocked1.blockReason ?? '', /NEEDS 2 TRIBUTES/i);
  assert.equal(blocked1.next.field.p1.length, 1);

  // Summon a 2nd Level 4 monster next turn -> now 2 monsters on field!
  st.normalSummonedThisTurn = { p1: false, p2: false };
  st = resolveSummonRule(st, ygo, 'p1', { ...CELTIC_GUARD, id: 'cg2', name: 'Vorse Raider' }).next;
  assert.equal(st.field.p1.length, 2);

  // Without tributeIds, requests tribute picker (needsTributes: 2)
  st.normalSummonedThisTurn = { p1: false, p2: false };
  const askPicker = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN);
  assert.equal(askPicker.blocked, true);
  assert.equal(askPicker.needsTributes, 2);

  // With both tributeIds, BOTH sacrificed monsters leave play -> Graveyard, only Dark Magician remains!
  const [m1, m2] = st.field.p1.map((f) => f.instanceId);
  const ok2 = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN, { tributeIds: [m1, m2] });
  assert.equal(ok2.blocked, undefined);
  assert.equal(ok2.next.field.p1.length, 1);
  assert.equal(ok2.next.field.p1[0].card.name, 'Dark Magician');
  assert.equal(ok2.next.graveyard.p1.length, 2);
  assert.ok(ok2.next.graveyard.p1.some((c) => c.name === 'Celtic Guardian'));
  assert.ok(ok2.next.graveyard.p1.some((c) => c.name === 'Vorse Raider'));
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
  // Lightning Bolt ("any target") with a creature on board prompts interactive target picker first!
  const boltPrompt = resolveSummonRule(st, mtg, 'p1', bolt);
  assert.equal(boltPrompt.blocked, true);
  assert.ok(boltPrompt.needsTarget && boltPrompt.needsTarget.candidates.length >= 2);
  // Confirm opponent player target: resolves straight to GY without erasing Serra Angel!
  st = resolveSummonRule(st, mtg, 'p1', bolt, { targetPlayer: 'p2' }).next;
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

  // Raichu (Bolt 100 -> 3 Energy cost) is blocked with only 1 Energy!
  st.turn = 'p1';
  const lowEnergyAtk = resolveAttackRule(st, pkmn, 'p1', 0);
  assert.equal(lowEnergyAtk.blocked, true);
  assert.match(lowEnergyAtk.blockReason ?? '', /NEEDS 3 ENERGY/i);

  // Attach 2 more Energy across turns (total 3) -> Raichu KOs Squirtle, triggers Promote Bench & takes 1 Prize!
  st = { ...st, energyAttachedThisTurn: { p1: false, p2: false } };
  st = resolveAttachEnergy(st, 'p1').next;
  st = { ...st, energyAttachedThisTurn: { p1: false, p2: false } };
  st = resolveAttachEnergy(st, 'p1').next;
  const ko = resolveAttackRule(st, pkmn, 'p1', 0);
  assert.deepEqual(ko.lifeChanges, [{ player: 'p1', delta: -1 }]);
  assert.equal(ko.next.pendingReaction?.kind, 'promote-bench');
  const benchId = ko.next.field.p2[0].instanceId;
  const promoted = resolveReactionResponse(ko.next, pkmn, 'p2', { action: 'promote', instanceId: benchId });
  assert.equal(promoted.next.field.p2[0].zone, 'active');
  assert.equal(promoted.next.pendingReaction, null);

  // Voluntary Retreat enforces Retreat Cost (Squirtle needs 1 Energy): 0 Energy blocked, 1 Energy succeeds & discards 1!
  const retBlocked = resolveRetreatSwitch(st, 'p2', st.field.p2[1].instanceId);
  assert.equal(retBlocked.blocked, true);
  assert.match(retBlocked.blockReason ?? '', /RETREAT NEEDS/i);
  const stWithP2Energy = resolveAttachEnergy(st, 'p2', st.field.p2[0].instanceId).next;
  const ret = resolveRetreatSwitch(stWithP2Energy, 'p2', stWithP2Energy.field.p2[1].instanceId);
  assert.equal(ret.blocked, undefined);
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
  // Authentic Blackjack: Dealer's FIRST card (upcard) is face-up, SECOND card (hole card) stays masked before Showdown!
  const upcard = resolveSeatDisplay(bj, cards, 'p1', bj.field.p2[0].instanceId);
  const holeCard = resolveSeatDisplay(bj, cards, 'p1', bj.field.p2[1].instanceId);
  assert.equal(upcard.faceDown, false);
  assert.equal(holeCard.faceDown, true);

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
  st = resolveSummonRule(st, ygo, 'p1', DARK_MAGICIAN, { isSpecialSummon: true }).next;
  st = resolveSummonRule(st, ygo, 'p2', BLUE_EYES, { isSpecialSummon: true }).next;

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
  p = resolveSummonRule(p, pkmn, 'p1', blastoise, { isSpecialSummon: true }).next;
  p = resolveSummonRule(p, pkmn, 'p2', charizard, { isSpecialSummon: true }).next;
  // 0 Energy is blocked by authentic Attack Energy cost!
  assert.equal(resolveAttackRule(p, pkmn, 'p1', 0).blocked, true);
  // Attach 2 Energy across turns -> Hydro Pump (60 × 2 Weakness = 120) KOs Charizard!
  p = resolveAttachEnergy(p, 'p1').next;
  p = { ...p, energyAttachedThisTurn: { p1: false, p2: false } };
  p = resolveAttachEnergy(p, 'p1').next;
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

  const p2Mtn = { id: 'mtn2', name: 'Mountain', type: 'Basic Land — Mountain', stats: { typeLine: 'Basic Land — Mountain' }, source: 'api' };
  const p2WithMana = resolveSummonRule(
    resolveSummonRule(tappedLand.next, mtg, 'p2', p2Mtn, { isSpecialSummon: true }).next,
    mtg,
    'p2',
    p2Mtn,
    { isSpecialSummon: true },
  ).next;
  const castRes = resolveSummonRule(p2WithMana, mtg, 'p2', abrade);
  assert.equal(castRes.next.field.p2.length, 2); // 2 tapped Mountains, Abrade went to GY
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
  hb = resolveSummonRule(hb, custom, 'p2', gravityWell, { isSpecialSummon: true }).next;
  hb = { ...hb, turnNumber: (hb.turnNumber ?? 2) + 1 }; // non-Rush unit waits 1 turn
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
  assert.match(hint.text, /PLAY (?:A|1) LAND/i);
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

test('Gameplay mechanics: Monster Reborn spell, Raigeki, Trade-In, hand limit 5, play-before-pass reminder, MTG/Pkmn effects', () => {
  // 1. Monster Reborn is strictly a Spell (never a Monster), requires a GY monster, revives it, and goes to GY!
  const monsterReborn = {
    id: '83764719',
    name: 'Monster Reborn',
    type: 'Spell Card',
    stats: { atk: '-', def: '-', level: '-', attribute: 'SPELL' },
    effect: 'Target 1 monster in either GY; Special Summon it.',
    source: 'api',
  };
  assert.equal(extractCardMechanics('yugioh', monsterReborn).cardClass, 'spell');

  let st = makeState(ygo, 'standard');
  const emptyReborn = resolveSummonRule(st, ygo, 'p1', monsterReborn);
  assert.equal(emptyReborn.blocked, true);
  assert.match(emptyReborn.blockReason ?? '', /NO MONSTERS IN EITHER GY/i);
  assert.equal(emptyReborn.next.field.p1.length, 0);

  // Put Dark Magician in Opponent's GY -> Monster Reborn asks for GY target picker!
  st.graveyard.p2 = [DARK_MAGICIAN];
  const pickReborn = resolveSummonRule(st, ygo, 'p1', monsterReborn);
  assert.equal(pickReborn.blocked, true);
  assert.equal(pickReborn.needsGyTarget?.candidates.length, 1);
  assert.equal(pickReborn.needsGyTarget?.candidates[0].owner, 'p2');

  // Confirm GY target -> Special Summons Dark Magician to P1's field (0 tributes, keeps Normal Summon!) & sends Monster Reborn to P1 GY
  const okReborn = resolveSummonRule(st, ygo, 'p1', monsterReborn, {
    gyTarget: { owner: 'p2', graveIndex: 0 },
  });
  assert.equal(okReborn.blocked, undefined);
  assert.equal(okReborn.next.field.p1.length, 1);
  assert.equal(okReborn.next.field.p1[0].card.name, 'Dark Magician');
  assert.equal(okReborn.next.graveyard.p1[0].name, 'Monster Reborn');
  assert.equal(okReborn.next.graveyard.p2.length, 0);
  assert.equal(okReborn.next.normalSummonedThisTurn?.p1, false);

  // 2. Raigeki destroys all opponent monsters and goes to GY
  const raigeki = {
    id: '12580477',
    name: 'Raigeki',
    type: 'Spell Card',
    stats: { attribute: 'SPELL' },
    effect: 'Destroy all monsters your opponent controls.',
    source: 'api',
  };
  let st2 = resolveSummonRule(okReborn.next, ygo, 'p2', CELTIC_GUARD).next;
  assert.equal(st2.field.p2.length, 1);
  const raiRes = resolveSummonRule(st2, ygo, 'p1', raigeki);
  assert.equal(raiRes.blocked, undefined);
  assert.equal(raiRes.next.field.p2.length, 0);
  assert.equal(raiRes.next.graveyard.p2[0].name, 'Celtic Guardian');
  assert.equal(raiRes.next.graveyard.p1[0].name, 'Raigeki');

  // 3. Trade-In requires Level 8 monster in hand; discards it and returns drawCards: 2
  const tradeIn = {
    id: '38120068',
    name: 'Trade-In',
    type: 'Spell Card',
    stats: { attribute: 'SPELL' },
    effect: 'Discard 1 Level 8 monster; draw 2 cards.',
    source: 'api',
  };
  const bewd = {
    id: '89631142',
    name: 'Blue-Eyes White Dragon',
    type: 'Normal Monster',
    stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT' },
    source: 'api',
  };
  const noLv8 = resolveSummonRule(st2, ygo, 'p1', tradeIn, { hand: [tradeIn, CELTIC_GUARD], sourceHandIndex: 0 });
  assert.equal(noLv8.blocked, true);
  const okTrade = resolveSummonRule(st2, ygo, 'p1', tradeIn, { hand: [tradeIn, bewd], sourceHandIndex: 0 });
  assert.equal(okTrade.blocked, undefined);
  assert.equal(okTrade.drawCards, 2);
  assert.deepEqual(okTrade.discardHandIndices, [1]);

  // 4. Yu-Gi-Oh! hand limit = 5 & play-before-ending-turn reminder
  assert.equal(getStandardHandLimit('yugioh'), 5);
  const freshYgo = makeState(ygo, 'standard');
  assert.equal(
    shouldRemindPlayBeforeEndTurn({ duel: freshYgo, game: ygo, player: 'p1', myField: [], hand: [CELTIC_GUARD] }),
    true,
  );
  const afterPlay = resolveSummonRule(freshYgo, ygo, 'p1', CELTIC_GUARD).next;
  assert.equal(
    shouldRemindPlayBeforeEndTurn({ duel: afterPlay, game: ygo, player: 'p1', myField: afterPlay.field.p1, hand: [CELTIC_GUARD] }),
    false,
  );

  // Pull label on a Spell/Trap must NEVER say DEFENSE 90°
  const trapPlaced = resolveSummonRule(freshYgo, ygo, 'p1', MIRROR_FORCE).next;
  assert.equal(trapPlaced.field.p1[0].faceDown, true);
  assert.equal(getPullActionLabel(ygo, 'standard', trapPlaced.field.p1[0]), 'FLIP / ACTIVATE');

  // 5. MTG 1-Land-Per-Turn enforcement + Swords to Plowshares exile & life gain + Sol Ring +2 Mana
  let m = makeState(mtg, 'standard');
  const mountain = { id: 'mtn', name: 'Mountain', type: 'Basic Land — Mountain', stats: { typeLine: 'Basic Land — Mountain' }, source: 'api' };
  const solRing = { id: 'sr', name: 'Sol Ring', type: 'Artifact', stats: { typeLine: 'Artifact', manaCost: '{1}' }, effect: '{T}: Add {C}{C}.', source: 'api' };
  const swords = { id: 'stp', name: 'Swords to Plowshares', type: 'Instant', stats: { typeLine: 'Instant', manaCost: '{W}' }, effect: 'Exile target creature. Its controller gains life equal to its power.', source: 'api' };
  const bear = { id: 'bear', name: 'Grizzly Bears', type: 'Creature — Bear', stats: { power: '2', toughness: '2', typeLine: 'Creature — Bear' }, source: 'api' };
  m = resolveSummonRule(m, mtg, 'p1', mountain).next;
  const secondLand = resolveSummonRule(m, mtg, 'p1', mountain);
  assert.equal(secondLand.blocked, true);
  assert.match(secondLand.blockReason ?? '', /1 LAND PER TURN/i);
  m = resolveSummonRule(m, mtg, 'p1', solRing).next;
  m = resolveToggleTap(m, 'p1').next;
  assert.equal(m.manaPool.p1, 2);
  m = resolveSummonRule(m, mtg, 'p2', bear).next;
  // Swords to Plowshares ({W}) requires White mana — blocked with only Mountain + Sol Ring!
  const stpNoWhite = resolveSummonRule(m, mtg, 'p1', swords);
  assert.equal(stpNoWhite.blocked, true);
  // Add a Plains -> prompts target picker for Grizzly Bears, then auto-taps Plains to pay {W} and exiles it (+2 life to P2)!
  const plains = { id: 'pl', name: 'Plains', type: 'Basic Land — Plains', stats: { typeLine: 'Basic Land — Plains' }, source: 'api' };
  m = resolveSummonRule(m, mtg, 'p1', plains, { isSpecialSummon: true }).next;
  const stpPrompt = resolveSummonRule(m, mtg, 'p1', swords);
  assert.equal(stpPrompt.blocked, true);
  assert.ok(stpPrompt.needsTarget && stpPrompt.needsTarget.candidates.length === 1);
  const stpRes = resolveSummonRule(m, mtg, 'p1', swords, { targetInstanceId: m.field.p2[0].instanceId });
  assert.equal(stpRes.blocked, undefined);
  assert.equal(stpRes.next.field.p2.length, 0);
  assert.equal(stpRes.next.life.p2, 22);

  // 6. Pokémon Energy attaches instead of benching; Trainer Bill resolves to Discard with drawCards: 2
  let pk = makeState(pkmn, 'standard');
  const pika = { id: 'pika', name: 'Pikachu', type: 'Pokémon · Basic', stats: { hp: 60, attack: 'Gnaw (10)' }, source: 'api' };
  const energy = { id: 'le', name: 'Lightning Energy', type: 'Basic Energy', stats: { types: 'Energy', stage: 'Basic Energy' }, source: 'api' };
  const bill = { id: 'bill', name: 'Bill', type: 'Trainer', stats: { types: 'Trainer', stage: 'Trainer' }, effect: 'Draw 2 cards.', source: 'api' };
  pk = resolveSummonRule(pk, pkmn, 'p1', pika).next;
  const enRes = resolveSummonRule(pk, pkmn, 'p1', energy);
  assert.equal(enRes.blocked, undefined);
  assert.equal(enRes.next.field.p1.length, 1);
  assert.equal(enRes.next.field.p1[0].attachedEnergy, 1);
  const billRes = resolveSummonRule(enRes.next, pkmn, 'p1', bill);
  assert.equal(billRes.blocked, undefined);
  assert.equal(billRes.drawCards, 2);
  assert.equal(billRes.next.field.p1.length, 1);
  assert.equal(billRes.next.graveyard.p1[0].name, 'Bill');
});

test('MTG Perfect Mechanics: Mana auto-tapper, Eminence, Commander Tax, Multi-Attack/Block, Counterspells & Abilities', () => {
  const mtn = { id: 'm', name: 'Mountain', type: 'Basic Land — Mountain', stats: { typeLine: 'Basic Land — Mountain' }, source: 'api' };
  const isl = { id: 'u', name: 'Island', type: 'Basic Land — Island', stats: { typeLine: 'Basic Land — Island' }, source: 'api' };
  const swp = { id: 'b', name: 'Swamp', type: 'Basic Land — Swamp', stats: { typeLine: 'Basic Land — Swamp' }, source: 'api' };
  const cmdTower = { id: 'ct', name: 'Command Tower', type: 'Land', stats: { typeLine: 'Land' }, effect: '{T}: Add one mana of any color.', source: 'api' };
  const urDragon = { id: 'ur', name: 'The Ur-Dragon', type: 'Legendary Creature — Dragon Avatar', stats: { power: '10', toughness: '10', manaCost: '{4}{W}{U}{B}{R}{G}', typeLine: 'Legendary Creature — Dragon Avatar' }, effect: 'Eminence — Other Dragon spells you cast cost {1} less to cast. Flying.', source: 'api' };
  const dragon = { id: 'drg', name: 'Goldspan Dragon', type: 'Creature — Dragon', stats: { power: '4', toughness: '4', manaCost: '{3}{R}{R}', typeLine: 'Creature — Dragon' }, effect: 'Flying, Haste', source: 'api' };
  const counterspell = { id: 'cs', name: 'Counterspell', type: 'Instant', stats: { manaCost: '{U}{U}', typeLine: 'Instant' }, effect: 'Counter target spell.', source: 'api' };
  const fatalPush = { id: 'fp', name: 'Fatal Push', type: 'Instant', stats: { manaCost: '{B}', typeLine: 'Instant' }, effect: 'Destroy target creature if it has mana value 2 or less. Revolt — 4 or less.', source: 'api' };
  const bear2 = { id: 'b2', name: 'Goblin Piker', type: 'Creature — Goblin', stats: { power: '2', toughness: '1', manaCost: '{1}{R}', typeLine: 'Creature — Goblin' }, source: 'api' };
  const bear4 = { id: 'b4', name: 'Hill Giant', type: 'Creature — Giant', stats: { power: '3', toughness: '3', manaCost: '{3}{R}', typeLine: 'Creature — Giant' }, source: 'api' };
  const doubleStriker = { id: 'ds', name: 'Fencing Ace', type: 'Creature — Human Soldier', stats: { power: '2', toughness: '2', manaCost: '{1}{W}', typeLine: 'Creature — Human Soldier' }, effect: 'Double strike', source: 'api' };
  const krenko = { id: 'kr', name: 'Krenko, Mob Boss', type: 'Legendary Creature — Goblin Warrior', stats: { power: '3', toughness: '3', manaCost: '{2}{R}{R}', typeLine: 'Legendary Creature — Goblin Warrior' }, effect: '{T}: Create X 1/1 red Goblin creature tokens.', source: 'api' };
  const swiftspear = { id: 'sw', name: 'Monastery Swiftspear', type: 'Creature — Human Monk', stats: { power: '1', toughness: '2', manaCost: '{R}', typeLine: 'Creature — Human Monk' }, effect: 'Haste, Prowess', source: 'api' };

  // 1. Mana auto-tapper blocks 5-mana Dragon on 1 Mountain, but Ur-Dragon Eminence discounts {3}{R}{R} -> {2}{R}{R} (4 mana)!
  let st = makeState(mtg, 'commander');
  st = resolveSummonRule(st, mtg, 'p1', mtn, { isSpecialSummon: true }).next;
  assert.equal(getTotalAvailableMtgMana(st, 'p1'), 1);
  assert.equal(resolveSummonRule(st, mtg, 'p1', dragon).blocked, true);

  // Add 3 more Mountains (total 4 red): without Eminence blocked (needs 5), WITH Ur-Dragon in Command Zone succeeds!
  for (let i = 0; i < 3; i++) st = resolveSummonRule(st, mtg, 'p1', mtn, { isSpecialSummon: true }).next;
  assert.equal(resolveSummonRule(st, mtg, 'p1', dragon).blocked, true);
  const withEminence = resolveSummonRule(st, mtg, 'p1', dragon, { commanderInZone: urDragon });
  assert.equal(withEminence.blocked, undefined);
  assert.equal(withEminence.next.field.p1.filter((f) => f.tapped).length, 4);

  // 2. Counterspell from Opponent's Hand reacts cleanly when opponent has {U}{U} untapped!
  let csState = makeState(mtg, 'standard');
  csState = resolveSummonRule(csState, mtg, 'p1', mtn, { isSpecialSummon: true }).next;
  csState = resolveSummonRule(csState, mtg, 'p2', isl, { isSpecialSummon: true }).next;
  csState = resolveSummonRule(csState, mtg, 'p2', isl, { isSpecialSummon: true }).next;
  const castIntoCounter = resolveSummonRule(csState, mtg, 'p1', swiftspear, { opponentHand: [counterspell] });
  assert.equal(castIntoCounter.next.pendingReaction?.kind, 'counter-spell');
  const countered = resolveReactionResponse(castIntoCounter.next, mtg, 'p2', { action: 'counter-spell', responderHand: [counterspell] });
  assert.equal(countered.consumeResponderHandIndex, 0);
  assert.equal(countered.next.field.p1.some((f) => f.card.name === 'Monastery Swiftspear'), false);
  assert.equal(countered.next.graveyard.p1[0].name, 'Monastery Swiftspear');
  assert.equal(countered.next.graveyard.p2[0].name, 'Counterspell');

  // 3. Fatal Push MV<=2 without Revolt vs MV<=4 WITH Revolt + Prowess cast trigger!
  let fpState = makeState(mtg, 'standard');
  fpState = resolveSummonRule(fpState, mtg, 'p1', swp, { isSpecialSummon: true }).next;
  fpState = resolveSummonRule(fpState, mtg, 'p1', swiftspear, { isSpecialSummon: true }).next;
  fpState = resolveSummonRule(fpState, mtg, 'p2', bear2, { isSpecialSummon: true }).next;
  fpState = resolveSummonRule(fpState, mtg, 'p2', bear4, { isSpecialSummon: true }).next;
  const fpPromptNoRevolt = resolveSummonRule(fpState, mtg, 'p1', fatalPush);
  assert.equal(fpPromptNoRevolt.needsTarget?.candidates.length, 1, 'Only MV<=2 targetable without Revolt');
  // Enable Revolt -> both MV2 and MV4 become legal targets!
  const fpRevolt = { ...fpState, permanentLeftThisTurn: { p1: true, p2: false } };
  const fpPromptRevolt = resolveSummonRule(fpRevolt, mtg, 'p1', fatalPush);
  assert.equal(fpPromptRevolt.needsTarget?.candidates.length, 2, 'Revolt unlocks MV<=4 targets');
  const fpResolved = resolveSummonRule(fpRevolt, mtg, 'p1', fatalPush, { targetInstanceId: fpRevolt.field.p2[1].instanceId });
  assert.equal(fpResolved.next.field.p2.length, 1);
  // Prowess triggered on Monastery Swiftspear (+1/+1 until EOT -> 2/3)!
  const swiftSlot = fpResolved.next.field.p1.find((f) => f.card.name === 'Monastery Swiftspear');
  assert.equal(getEffectiveStats(swiftSlot, fpResolved.next).atk, 2);

  // 4. Multi-Creature Attack + Multi-Blocker + Double Strike + Commander Damage!
  let ma = makeState(mtg, 'commander');
  ma = resolveSummonRule(ma, mtg, 'p1', doubleStriker, { isSpecialSummon: true }).next;
  ma = resolveSummonRule(ma, mtg, 'p1', urDragon, { isSpecialSummon: true, isCommanderCast: true }).next;
  ma = resolveSummonRule(ma, mtg, 'p2', bear4, { isSpecialSummon: true }).next;
  ma = { ...ma, turnNumber: 4 };
  const atkIds = ma.field.p1.map((f) => f.instanceId);
  // Bear cannot block Flying Ur-Dragon, CAN block Double Strike Fencing Ace
  assert.equal(canMtgCreatureBlock(ma.field.p1[1], ma.field.p2[0], ma, 'p1', 'p2'), false);
  assert.equal(canMtgCreatureBlock(ma.field.p1[0], ma.field.p2[0], ma, 'p1', 'p2'), true);
  const multiDecl = resolveMultiAttackRule(ma, mtg, 'p1', atkIds);
  assert.equal(multiDecl.next.pendingReaction?.kind, 'declare-blocker');
  // P2 blocks Fencing Ace with Hill Giant (3/3), leaves 10/10 Flying Commander Ur-Dragon unblocked!
  const multiRes = resolveReactionResponse(multiDecl.next, mtg, 'p2', {
    action: 'block',
    blockerAssignments: { [atkIds[0]]: ma.field.p2[0].instanceId, [atkIds[1]]: null },
  });
  // Double Strike 2/2 deals 2 first-strike + 2 regular = 4 dmg (kills 3/3 Hill Giant!); Ur-Dragon deals 10 Commander Damage!
  assert.equal(multiRes.next.field.p2.length, 0);
  assert.equal(multiRes.next.commanderDamage?.p2, 10);
  assert.deepEqual(multiRes.lifeChanges, [{ player: 'p2', delta: -10 }]);

  // 5. Krenko, Mob Boss activated ability creates Goblin tokens & Commander Tax increases cost!
  let krState = makeState(mtg, 'commander');
  krState = resolveSummonRule(krState, mtg, 'p1', krenko, { isSpecialSummon: true }).next;
  krState = { ...krState, turnNumber: 4 };
  const krAct = resolveActivateEffect(krState, mtg, 'p1', krState.field.p1[0].instanceId);
  assert.equal(krAct.blocked, undefined);
  assert.equal(krAct.next.field.p1.filter((f) => f.card.name === 'Goblin Token').length, 1);
  // Command Tower taps for any color
  krState = resolveSummonRule(krAct.next, mtg, 'p1', cmdTower, { isSpecialSummon: true }).next;
  assert.ok(getTotalAvailableMtgMana(krState, 'p1') >= 1);
});

test('Pokémon Perfect Mechanics: 1 Supporter/turn, Strict Evolutions + Rare Candy, Retreat Cost, Abilities, Bravery Charm & 0-Bench Win', () => {
  const charmander = { id: 'chm', name: 'Charmander', type: 'Pokémon · Basic', stats: { hp: 70, types: 'Fire', attack: 'Ember (30)' }, source: 'api' };
  const squirtle = { id: 'sq', name: 'Squirtle', type: 'Pokémon · Basic', stats: { hp: 60, types: 'Water', attack: 'Water Gun (20)' }, source: 'api' };
  const charizardEx = { id: 'zard', name: 'Charizard ex', type: 'Pokémon · Stage 2', stats: { hp: 330, types: 'Darkness', attack: 'Burning Darkness (180+)' }, effect: 'Ability: Infernal Reign. Burning Darkness deals 30 more damage for each Prize card your opponent has taken.', source: 'api' };
  const radCharizard = { id: 'rz', name: 'Radiant Charizard', type: 'Pokémon · Basic', stats: { hp: 160, types: 'Fire', attack: 'Combustion Blast (250)' }, effect: 'Ability: Excited Heart — attacks cost 1 less Colorless Energy for each Prize your opponent has taken.', source: 'api' };
  const mewEx = { id: 'mew', name: 'Mew ex', type: 'Pokémon · Basic', stats: { hp: 180, types: 'Psychic', attack: 'Genome Hacking (0)' }, effect: 'Ability: Restart — once during your turn, draw until you have 3 cards in hand.', source: 'api' };
  const pidgeotEx = { id: 'pid', name: 'Pidgeot ex', type: 'Pokémon · Stage 2', stats: { hp: 280, types: 'Colorless', attack: 'Blustery Wind (120)' }, effect: 'Ability: Quick Search — search your deck for any 1 card.', source: 'api' };
  const baxcalibur = { id: 'bax', name: 'Baxcalibur', type: 'Pokémon · Stage 2', stats: { hp: 160, types: 'Water', attack: 'Buster Tail (130)' }, effect: 'Ability: Super Cold — attach as many Basic Water Energy as you like.', source: 'api' };
  const rareCandy = { id: 'rc', name: 'Rare Candy', type: 'Trainer · Item', stats: { types: 'Trainer', stage: 'Item' }, effect: 'Choose 1 Basic Pokémon and evolve it directly into a matching Stage 2 Pokémon from your hand.', source: 'api' };
  const profResearch = { id: 'pr', name: "Professor's Research", type: 'Trainer · Supporter', stats: { types: 'Trainer', stage: 'Supporter' }, effect: 'Discard your hand and draw 7 cards.', source: 'api' };
  const iono = { id: 'io', name: 'Iono', type: 'Trainer · Supporter', stats: { types: 'Trainer', stage: 'Supporter' }, effect: 'Each player shuffles hand and draws cards equal to remaining Prizes.', source: 'api' };
  const braveryCharm = { id: 'bc', name: 'Bravery Charm', type: 'Trainer · Tool', stats: { types: 'Trainer', stage: 'Tool' }, effect: 'The Basic Pokémon this card is attached to gets +50 HP.', source: 'api' };
  const waterEnergy = { id: 'we', name: 'Basic Water Energy', type: 'Basic Energy', stats: { types: 'Energy', stage: 'Basic Energy' }, source: 'api' };

  // 1. Strict Evolution: blocks wrong line (Charizard ex on Squirtle) and blocks Turn-1 / same-turn evolve!
  let st = makeState(pkmn, 'standard');
  st.turnNumber = 1;
  st = resolveSummonRule(st, pkmn, 'p1', charmander).next;
  st = resolveSummonRule(st, pkmn, 'p1', squirtle).next;
  assert.equal(resolveEvolveCard(st, pkmn, 'p1', st.field.p1[0].instanceId, charizardEx).blocked, true, 'Turn-1 evolve blocked');
  st = { ...st, turnNumber: 3 };
  assert.equal(resolveEvolveCard(st, pkmn, 'p1', st.field.p1[1].instanceId, charizardEx).blocked, true, 'Wrong evolution line blocked');
  // Stage 2 directly onto Basic blocked without Rare Candy!
  assert.equal(resolveEvolveCard(st, pkmn, 'p1', st.field.p1[0].instanceId, charizardEx).blocked, true, 'Stage 2 skip requires Rare Candy');
  // Rare Candy in hand skips Stage 1 AND triggers Charizard ex Infernal Reign Energy acceleration!
  const rcRes = resolveSummonRule(st, pkmn, 'p1', rareCandy, { hand: [rareCandy, charizardEx], sourceHandIndex: 0 });
  assert.equal(rcRes.blocked, undefined);
  assert.equal(rcRes.next.field.p1[0].card.name, 'Charizard ex');
  assert.ok(rcRes.searchDeck && rcRes.searchDeck.destination === 'attach-active', 'Infernal Reign accelerates Fire Energy');

  // 2. 1 Supporter per turn strictly enforced!
  const sup1 = resolveSummonRule(rcRes.next, pkmn, 'p1', profResearch);
  assert.equal(sup1.blocked, undefined);
  assert.equal(sup1.drawCards, 7);
  const sup2 = resolveSummonRule(sup1.next, pkmn, 'p1', iono);
  assert.equal(sup2.blocked, true);
  assert.match(sup2.blockReason ?? '', /1 SUPPORTER/i);

  // 3. Bravery Charm (+50 HP to Basic), Free Retreat on Mew ex (0 cost), Field Abilities (Restart & Quick Search), Baxcalibur unlimited Water Energy!
  let ab = makeState(pkmn, 'standard');
  ab = resolveSummonRule(ab, pkmn, 'p1', mewEx).next;
  ab = resolveSummonRule(ab, pkmn, 'p1', pidgeotEx, { isSpecialSummon: true }).next;
  ab = resolveSummonRule(ab, pkmn, 'p1', baxcalibur, { isSpecialSummon: true }).next;
  assert.equal(getPokemonRetreatCost(mewEx), 0);
  // Bravery Charm adds +50 HP to Basic Mew ex (180 -> 230)
  const charmRes = resolveSummonRule(ab, pkmn, 'p1', braveryCharm);
  assert.equal(getPokemonMaxHp(charmRes.next.field.p1[0]), 230);
  // Mew ex Free Retreat works at 0 Energy!
  const freeRet = resolveRetreatSwitch(charmRes.next, 'p1', charmRes.next.field.p1[1].instanceId);
  assert.equal(freeRet.blocked, undefined);
  assert.equal(freeRet.next.field.p1.find((f) => f.zone === 'active')?.card.name, 'Pidgeot ex');
  // Pidgeot ex Quick Search ability opens Deck Tutor once per turn (2nd use blocked!)
  const qs1 = resolveActivateEffect(freeRet.next, pkmn, 'p1', freeRet.next.field.p1.find((f) => f.card.name === 'Pidgeot ex').instanceId);
  assert.equal(qs1.openDeckTutor, true);
  const qs2 = resolveActivateEffect(qs1.next, pkmn, 'p1', qs1.next.field.p1.find((f) => f.card.name === 'Pidgeot ex').instanceId);
  assert.equal(qs2.blocked, true);
  // Baxcalibur Super Cold allows attaching 2 Water Energy on the SAME turn!
  const we1 = resolveSummonRule(qs1.next, pkmn, 'p1', waterEnergy);
  const we2 = resolveSummonRule(we1.next, pkmn, 'p1', waterEnergy);
  assert.equal(we2.blocked, undefined);
  assert.equal(we2.next.field.p1.find((f) => f.zone === 'active')?.attachedEnergy, 2);

  // 4. Radiant Charizard Excited Heart reduces Combustion Blast (5 Energy -> 1 Energy when opp took 4 Prizes) & 0-Bench KO wins immediately!
  let koSt = makeState(pkmn, 'standard');
  koSt.life.p2 = 2; // opponent already took 4 of 6 Prizes!
  koSt = resolveSummonRule(koSt, pkmn, 'p1', radCharizard).next;
  koSt = resolveSummonRule(koSt, pkmn, 'p2', squirtle).next; // P2 has 0 Bench Pokémon!
  const rzSlot = koSt.field.p1[0];
  const rzMove = extractCardMechanics('pokemon', radCharizard).attacks[0];
  assert.equal(getPokemonAttackEnergyCost(rzSlot, rzMove, koSt, 'p1', 6), 1, 'Excited Heart discounts 5 -> 1 Energy');
  koSt = resolveAttachEnergy(koSt, 'p1').next;
  const winKo = resolveAttackRule(koSt, pkmn, 'p1', 0);
  assert.equal(winKo.blocked, undefined);
  assert.equal(winKo.next.winner, 'p1', 'KOing opponent last Pokémon with 0 Bench wins immediately!');
});

test('Yu-Gi-Oh! Perfect Mechanics: Extra Deck Branded Fusion, Contact Fusion, Hand Traps, Ignition Abilities & Protections', () => {
  const albaz = { id: 'albaz', name: 'Fallen of Albaz', type: 'Effect Monster', stats: { atk: 1800, def: 0, level: 4, attribute: 'DARK', race: 'Dragon' }, source: 'api' };
  const ecclesia = { id: 'ecc', name: 'Incredible Ecclesia, the Virtuous', type: 'Tuner Monster', stats: { atk: 1500, def: 1500, level: 4, attribute: 'LIGHT', race: 'Spellcaster' }, source: 'api' };
  const albion = { id: 'albion', name: 'Albion the Branded Dragon', type: 'Fusion Monster', stats: { atk: 2500, def: 2000, level: 8, attribute: 'DARK', race: 'Dragon' }, effect: '"Fallen of Albaz" + 1 LIGHT monster', source: 'api' };
  const brandedFusion = { id: 'bf', name: 'Branded Fusion', type: 'Spell Card', stats: { attribute: 'SPELL' }, effect: 'Fusion Summon 1 Fusion Monster that mentions "Fallen of Albaz" as material from your Extra Deck, using 2 monsters from your hand, Deck, or field as material.', source: 'api' };
  const ashBlossom = { id: 'ash', name: 'Ash Blossom & Joyous Spring', type: 'Tuner Monster', stats: { atk: 0, def: 1800, level: 3, attribute: 'FIRE', race: 'Zombie' }, effect: 'When a card or effect is activated that includes adding a card from Deck to hand or sending from Deck to GY: discard this card; negate that effect.', source: 'api' };
  const kuriboh = { id: 'kur', name: 'Kuriboh', type: 'Effect Monster', stats: { atk: 300, def: 200, level: 1, attribute: 'DARK', race: 'Fiend' }, effect: 'During damage calculation, if your opponent attacks: discard this card; you take no battle damage.', source: 'api' };
  const bewd = { id: 'bewd', name: 'Blue-Eyes White Dragon', type: 'Normal Monster', stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT', race: 'Dragon' }, source: 'api' };
  const altBewd = { id: 'alt', name: 'Blue-Eyes Alternative White Dragon', type: 'Effect Monster', stats: { atk: 3000, def: 2500, level: 8, attribute: 'LIGHT', race: 'Dragon' }, effect: 'Once per turn: target 1 monster your opponent controls; destroy it. Cannot attack the turn this effect is activated.', source: 'api' };
  const twinBurst = { id: 'tb', name: 'Blue-Eyes Twin Burst Dragon', type: 'Fusion Monster', stats: { atk: 3000, def: 2500, level: 10, attribute: 'LIGHT', race: 'Dragon' }, effect: '"Blue-Eyes White Dragon" + "Blue-Eyes White Dragon". Must be either Fusion Summoned, or Special Summoned by sending the above cards you control to the GY. Cannot be destroyed by battle.', source: 'api' };
  const dragoon = { id: 'drg', name: 'Red-Eyes Dark Dragoon', type: 'Fusion Monster', stats: { atk: 3000, def: 2500, level: 8, attribute: 'DARK', race: 'Spellcaster' }, effect: 'Cannot be destroyed by card effects. Neither player can target this card with card effects.', source: 'api' };
  const raigeki = { id: 'rai', name: 'Raigeki', type: 'Spell Card', stats: { attribute: 'SPELL' }, effect: 'Destroy all monsters your opponent controls.', source: 'api' };

  // 1. Branded Fusion pulls Albaz + LIGHT Ecclesia straight from Main Deck to Fusion Summon Albion from Extra Deck!
  let st = makeState(ygo, 'standard');
  st.extraDeck = { p1: [albion], p2: [] };
  const bfRes = resolveSummonRule(st, ygo, 'p1', brandedFusion, {
    hand: [brandedFusion],
    deckPile: [albaz, ecclesia],
    sourceHandIndex: 0,
  });
  assert.equal(bfRes.blocked, undefined);
  assert.equal(bfRes.next.field.p1[0].card.name, 'Albion the Branded Dragon');
  assert.equal(bfRes.next.extraDeck.p1.length, 0);
  assert.deepEqual(bfRes.removeDeckIndices?.sort(), [0, 1]);

  // 2. Ash Blossom Hand Trap negates Branded Fusion when opponent holds Ash Blossom!
  const bfVsAsh = resolveSummonRule(st, ygo, 'p1', brandedFusion, {
    hand: [brandedFusion],
    deckPile: [albaz, ecclesia],
    opponentHand: [ashBlossom],
    sourceHandIndex: 0,
  });
  assert.equal(bfVsAsh.next.pendingReaction?.kind, 'hand-trap');
  assert.equal(bfVsAsh.next.pendingReaction?.handTrapCardName, 'Ash Blossom & Joyous Spring');
  const ashNeg = resolveReactionResponse(bfVsAsh.next, ygo, 'p2', { action: 'hand-trap', responderHand: [ashBlossom] });
  assert.equal(ashNeg.consumeResponderHandIndex, 0);
  assert.equal(ashNeg.next.field.p1.length, 0, 'Ash Blossom prevented Albion from being summoned');
  assert.equal(ashNeg.next.graveyard.p2[0].name, 'Ash Blossom & Joyous Spring');

  // 3. Contact Fusion sends 2 Blue-Eyes White Dragons from field to GY to summon Twin Burst from Extra Deck!
  let cf = makeState(ygo, 'standard');
  cf.extraDeck = { p1: [twinBurst], p2: [] };
  cf = resolveSummonRule(cf, ygo, 'p1', bewd, { isSpecialSummon: true }).next;
  cf = resolveSummonRule(cf, ygo, 'p1', bewd, { isSpecialSummon: true }).next;
  const cfRes = resolveYgoContactFusion(cf, 'p1', 0);
  assert.equal(cfRes.blocked, undefined);
  assert.equal(cfRes.next.field.p1.length, 1);
  assert.equal(cfRes.next.field.p1[0].card.name, 'Blue-Eyes Twin Burst Dragon');
  assert.equal(cfRes.next.graveyard.p1.length, 2);

  // 4. Kuriboh Hand Trap cancels direct battle damage to 0!
  const kurAtk = resolveAttackRule(cfRes.next, ygo, 'p1', 0, { opponentHand: [kuriboh] });
  assert.equal(kurAtk.next.pendingReaction?.kind, 'hand-trap');
  const kurRes = resolveReactionResponse(kurAtk.next, ygo, 'p2', { action: 'hand-trap', responderHand: [kuriboh] });
  assert.equal(kurRes.next.life.p2, 8000, 'Kuriboh reduced battle damage to 0');

  // 5. Blue-Eyes Alternative ignition pops enemy monster and locks its own attack this turn; Dark Dragoon survives Raigeki!
  let ig = makeState(ygo, 'standard');
  ig = resolveSummonRule(ig, ygo, 'p1', altBewd, { isSpecialSummon: true }).next;
  ig = resolveSummonRule(ig, ygo, 'p2', albaz, { isSpecialSummon: true }).next;
  const pop = resolveActivateEffect(ig, ygo, 'p1', ig.field.p1[0].instanceId, { targetInstanceId: ig.field.p2[0].instanceId });
  assert.equal(pop.next.field.p2.length, 0);
  assert.equal(resolveAttackRule(pop.next, ygo, 'p1', 0).blocked, true, 'Alternative cannot attack the turn it pops');

  let drgState = makeState(ygo, 'standard');
  drgState = resolveSummonRule(drgState, ygo, 'p2', dragoon, { isSpecialSummon: true }).next;
  const raiVsDragoon = resolveSummonRule(drgState, ygo, 'p1', raigeki);
  assert.equal(raiVsDragoon.next.field.p2.length, 1, 'Red-Eyes Dark Dragoon cannot be destroyed by card effects');
});

test('Homebrew Arena & Playing Cards Perfect Mechanics: Energy, Rush, Taunt, Counters, Double Down & 52-Card War Conservation', () => {
  const custom = loadGame('custom-template');
  const striker = { id: 'ps', name: 'Pulse Striker', type: 'Unit', stats: { power: 25, shield: 15, cost: 2 }, effect: 'Rush: Strikes immediately.', source: 'custom' };
  const bastion = { id: 'ib', name: 'Iron Bastion', type: 'Unit', stats: { power: 20, shield: 45, cost: 3 }, effect: 'Taunt: Enemies must attack Iron Bastion before targeting other units or your Core.', source: 'custom' };
  const kitsune = { id: 'nk', name: 'Neon Kitsune', type: 'Unit', stats: { power: 20, shield: 20, cost: 2 }, effect: '+10 Power while you control another unit.', source: 'custom' };
  const colossus = { id: 'oc', name: 'Obsidian Colossus', type: 'Unit', stats: { power: 55, shield: 40, cost: 6 }, effect: 'Overwhelm', source: 'custom' };
  const mirrorWard = { id: 'mw', name: 'Mirror Ward', type: 'Counter', stats: { cost: 2 }, effect: 'Counter: Reflect enemy attack damage back at their Core.', source: 'custom' };
  const overclock = { id: 'os', name: 'Overclock Surge', type: 'Spell', stats: { cost: 2 }, effect: 'Target ally gains +25 Power until end of turn.', source: 'custom' };

  // 1. Energy blocks 6-cost Colossus on 3 Energy, allows Pulse Striker (2 Energy) & deducts Energy cleanly
  let hb = makeState(custom, 'standard');
  hb.manaPool = { p1: 3, p2: 3 };
  assert.equal(resolveSummonRule(hb, custom, 'p1', colossus).blocked, true);
  const psRes = resolveSummonRule(hb, custom, 'p1', striker);
  assert.equal(psRes.blocked, undefined);
  assert.equal(psRes.next.manaPool.p1, 1);

  // 2. Rush attacks same turn; Iron Bastion Taunt blocks attacking Neon Kitsune directly!
  let hb2 = resolveSummonRule(psRes.next, custom, 'p2', kitsune, { isSpecialSummon: true }).next;
  hb2 = resolveSummonRule(hb2, custom, 'p2', bastion, { isSpecialSummon: true }).next;
  // Neon Kitsune gets +10 Power while alongside Iron Bastion (20 -> 30)!
  assert.equal(getEffectiveStats(hb2.field.p2[0], hb2).atk, 30);
  // Attempting to bypass Taunt (target Neon Kitsune) is blocked!
  const tauntBlock = resolveAttackRule(hb2, custom, 'p1', 0, { targetId: hb2.field.p2[0].instanceId });
  assert.equal(tauntBlock.blocked, true);
  assert.match(tauntBlock.blockReason ?? '', /TAUNT/i);
  // Attacking Iron Bastion succeeds!
  const hitBastion = resolveAttackRule(hb2, custom, 'p1', 0, { targetId: hb2.field.p2[1].instanceId });
  assert.equal(hitBastion.blocked, undefined);

  // 3. Overclock Surge (+25 PWR) & Mirror Ward Counter auto-sets face-down!
  let hb3 = { ...hb2, manaPool: { p1: 4, p2: 4 } };
  const ocRes = resolveSummonRule(hb3, custom, 'p1', overclock, { targetInstanceId: hb3.field.p1[0].instanceId });
  assert.equal(getEffectiveStats(ocRes.next.field.p1[0], ocRes.next).atk, 50);
  const mwRes = resolveSummonRule(ocRes.next, custom, 'p2', mirrorWard);
  assert.equal(mwRes.next.field.p2.some((f) => f.card.name === 'Mirror Ward' && f.faceDown), true);

  // 4. Blackjack Double Down draws 1 card & immediately stands; War preserves 52-card total!
  let bj = makeState(cards, 'blackjack');
  bj = resolveBlackjackHit(bj, 'p1', { id: '5h', name: '5 ♥', stats: { rank: '5', value: 5 }, source: 'offline-fallback' }).next;
  bj = resolveBlackjackHit(bj, 'p1', { id: '6d', name: '6 ♦', stats: { rank: '6', value: 6 }, source: 'offline-fallback' }).next;
  const dd = resolveBlackjackDoubleDown(bj, 'p1', { id: 'ks', name: 'K ♠', stats: { rank: 'K', value: 13 }, source: 'offline-fallback' });
  assert.equal(dd.score.total, 21);
  assert.equal(dd.next.blackjackStanding?.p1, true);

  let war = makeState(cards, 'war');
  const kS = { id: 'ks', name: 'K ♠', stats: { rank: 'K', suit: '♠', value: 13 }, source: 'offline-fallback' };
  const qH = { id: 'qh', name: 'Q ♥', stats: { rank: 'Q', suit: '♥', value: 12 }, source: 'offline-fallback' };
  war = resolveSummonRule(war, cards, 'p1', kS).next;
  war = resolveSummonRule(war, cards, 'p2', qH).next;
  const wRes = resolveAttackRule(war, cards, 'p1');
  const p1Cards = war.life.p1 + (wRes.lifeChanges.find((c) => c.player === 'p1')?.delta ?? 0);
  const p2Cards = war.life.p2 + (wRes.lifeChanges.find((c) => c.player === 'p2')?.delta ?? 0);
  assert.equal(p1Cards + p2Cards, 52, 'War must conserve all 52 cards');
});
