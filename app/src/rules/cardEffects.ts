import type {
  ActiveCard,
  DuelState,
  FieldCard,
  GameConfig,
  PlayerId,
} from '../types.ts';
import {
  applyMtgProliferate,
  computeMtgCounterAmount,
  getMtgSpellTargetRequest,
  isMtgArtifactCard,
  isMtgCreatureCard,
  isMtgLandCard,
  isMtgPlaneswalkerCard,
  isMtgTargetableByOpponent,
  makeMtgTokenFieldCard,
  parseMtgManaCost,
  hasMtgKeyword,
  type TargetCandidate,
  type TargetRequest,
} from './mtgMechanics.ts';
import {
  canPokemonEvolve,
  getPokemonMaxHp,
  getPokemonStageRank,
  getPokemonTrainerSubtype,
  getPokemonTrainerTargetRequest,
} from './pokemonMechanics.ts';
import {
  findYgoFusionOptions,
  getYgoSpellTargetRequest,
  isYgoCardNegated,
  isYgoMonsterProtectedFromDestroy,
  isYgoMonsterUntargetable,
  type FusionOption,
} from './ygoMechanics.ts';
import {
  getHomebrewSpellTargetRequest,
  isHomebrewCounterCard,
  isHomebrewPureSpellCard,
} from './homebrewMechanics.ts';

export type { TargetCandidate, TargetRequest };

export type YgoSpellTrapKind =
  | 'monster'
  | 'normal-spell'
  | 'continuous-spell'
  | 'normal-trap'
  | 'continuous-trap';

export interface GyCandidate {
  owner: PlayerId;
  graveIndex: number;
  card: ActiveCard;
}

export interface DeckSearchInstruction {
  maxCount: number;
  label: string;
  destination: 'hand' | 'battlefield-tapped' | 'bench' | 'graveyard' | 'attach-active';
  secondToHand?: boolean;
  filter: (card: ActiveCard) => boolean;
}

export interface CardEffectContext {
  hand?: ActiveCard[];
  deckPile?: ActiveCard[];
  opponentHand?: ActiveCard[];
  sourceHandIndex?: number;
  gyTarget?: { owner: PlayerId; graveIndex: number };
  targetInstanceId?: string;
  targetPlayer?: PlayerId;
  modeId?: string;
  commanderInZone?: ActiveCard | null;
  isCommanderCast?: boolean;
  xValue?: number;
  attackingInstanceId?: string;
}

export interface CardEffectResolution {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  summary: string;
  callout?: string;
  calloutColor?: string;
  drawCards?: number;
  discardHandFirst?: boolean;
  discardHandIndices?: number[];
  removeDeckIndices?: number[];
  returnToDeckCards?: ActiveCard[];
  returnToHandCards?: ActiveCard[];
  returnToOppHand?: ActiveCard[];
  discardOppHandIndices?: number[];
  searchDeck?: DeckSearchInstruction;
  sendSourceToGraveyard: boolean;
  keepOnField?: boolean;
  blocked?: boolean;
  blockReason?: string;
  needsGyTarget?: {
    title: string;
    candidates: GyCandidate[];
  };
  needsTarget?: TargetRequest;
  triggersSearchDraw?: boolean;
  unrespondable?: boolean;
  supporterUsed?: boolean;
  cancelIncomingAttack?: boolean;
}

const KNOWN_YGO_NORMAL_SPELLS = new Set([
  'monster reborn',
  'raigeki',
  'dark hole',
  "harpie's feather duster",
  'heavy storm',
  'mystical space typhoon',
  'pot of greed',
  'upstart goblin',
  'graceful charity',
  'trade-in',
  'the melody of awakening dragon',
  'return of the dragon lords',
  'bingo machine, go!!!',
  'foolish burial',
  'called by the grave',
  'branded fusion',
  'branded opening',
  'branded in red',
  'super polymerization',
  'polymerization',
  'secrets of dark magic',
  'soul servant',
  'red-eyes insight',
  'lightning storm',
  'change of heart',
  'book of moon',
  'dark magic attack',
  'thousand knives',
]);

const KNOWN_YGO_CONTINUOUS_SPELLS = new Set([
  'dark magical circle',
  'piercing the darkness',
  'branded lost',
  'swords of revealing light',
  'toon world',
  'field barrier',
]);

const KNOWN_YGO_CONTINUOUS_TRAPS = new Set([
  'eternal soul',
  'true light',
  'skill drain',
  'call of the haunted',
  'royal decree',
  'imperial order',
]);

const KNOWN_YGO_NORMAL_TRAPS = new Set([
  'mirror force',
  'solemn judgment',
  'infinite impermanence',
  'kunai with chain',
  'branded retribution',
  'trap hole',
  'bottomless trap hole',
  'torrential tribute',
  'compulsory evacuation device',
  'magic cylinder',
]);

function toNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const m = val.match(/-?\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

function oppOf(p: PlayerId): PlayerId {
  return p === 'p1' ? 'p2' : 'p1';
}

function cloneField(state: DuelState): Record<PlayerId, FieldCard[]> {
  return {
    p1: (state.field?.p1 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
    p2: (state.field?.p2 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
  };
}

function cloneGrave(state: DuelState): Record<PlayerId, ActiveCard[]> {
  return {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };
}

function pushGyRecord(state: DuelState, owner: PlayerId, cardName: string): Record<PlayerId, string[]> {
  return {
    p1: owner === 'p1' ? [...(state.sentToGyThisTurn?.p1 ?? []), cardName] : [...(state.sentToGyThisTurn?.p1 ?? [])],
    p2: owner === 'p2' ? [...(state.sentToGyThisTurn?.p2 ?? []), cardName] : [...(state.sentToGyThisTurn?.p2 ?? [])],
  };
}

export function getYgoSpellTrapKind(card: ActiveCard): YgoSpellTrapKind {
  const nameLow = card.name.trim().toLowerCase();
  const typeLow = `${card.type ?? ''} ${card.stats.typeLine ?? ''}`.toLowerCase();
  const attrLow = String(card.stats.attribute ?? '').trim().toLowerCase();
  const raceLow = String(card.stats.race ?? '').trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();

  if (KNOWN_YGO_CONTINUOUS_TRAPS.has(nameLow)) return 'continuous-trap';
  if (KNOWN_YGO_NORMAL_TRAPS.has(nameLow)) return 'normal-trap';
  if (KNOWN_YGO_CONTINUOUS_SPELLS.has(nameLow)) return 'continuous-spell';
  if (KNOWN_YGO_NORMAL_SPELLS.has(nameLow)) return 'normal-spell';

  const isTrap = /\btrap\b/.test(typeLow) || attrLow === 'trap';
  if (isTrap) {
    if (
      /\bcontinuous\b/.test(typeLow) ||
      raceLow === 'continuous' ||
      /while this (?:face-up )?card is (?:face-up )?on the field|if this face-up card leaves the field/i.test(effLow)
    ) {
      return 'continuous-trap';
    }
    return 'normal-trap';
  }

  const isSpell = /\bspell\b|\bmagic\b/.test(typeLow) || attrLow === 'spell' || attrLow === 'magic';
  if (isSpell) {
    if (
      /\b(?:continuous|field|equip)\b/.test(typeLow) ||
      raceLow === 'continuous' ||
      raceLow === 'field' ||
      raceLow === 'equip' ||
      /equip only to|while this card is face-up/i.test(effLow)
    ) {
      return 'continuous-spell';
    }
    return 'normal-spell';
  }

  return 'monster';
}

export function isYgoMonsterCard(card: ActiveCard): boolean {
  return getYgoSpellTrapKind(card) === 'monster';
}

export function isYgoHandActivatableTrap(card: ActiveCard, myField: FieldCard[]): boolean {
  const kind = getYgoSpellTrapKind(card);
  if (kind !== 'normal-trap' && kind !== 'continuous-trap') return false;
  const eff = (card.effect ?? '').toLowerCase();
  if (eff.includes('if you control no cards, you can activate this card from your hand')) {
    return myField.length === 0;
  }
  return false;
}

export function isYgoJinzoActive(state: DuelState): boolean {
  const all = [...(state.field?.p1 ?? []), ...(state.field?.p2 ?? [])];
  return all.some(
    (fc) =>
      !fc.faceDown &&
      fc.zone === 'monster' &&
      !isYgoCardNegated(fc, state) &&
      (/jinzo/i.test(fc.card.name) || /trap cards.*cannot be activated/i.test(fc.card.effect ?? '')),
  );
}

export function isPkmnEnergyCard(card: ActiveCard): boolean {
  const typeLow = `${card.type ?? ''} ${card.stats.types ?? ''} ${card.stats.stage ?? ''}`.toLowerCase();
  return /\benergy\b/.test(typeLow) || /\benergy\b/i.test(card.name);
}

export function isPkmnTrainerCard(card: ActiveCard): boolean {
  const typeLow = `${card.type ?? ''} ${card.stats.types ?? ''} ${card.stats.stage ?? ''}`.toLowerCase();
  return (
    !isPkmnEnergyCard(card) &&
    /\b(trainer|supporter|item|stadium|tool)\b/.test(typeLow)
  );
}

export function isPkmnEvolutionCard(card: ActiveCard): boolean {
  if (isPkmnEnergyCard(card) || isPkmnTrainerCard(card)) return false;
  const st = `${card.type ?? ''} ${card.stats.stage ?? ''}`.toLowerCase();
  return /\bstage\s*[12]\b|\bvmax\b|\bvstar\b|\bmega\b/.test(st);
}

export function isHomebrewSpellCard(card: ActiveCard): boolean {
  return isHomebrewPureSpellCard(card);
}

export function getStandardHandLimit(gameId: string): number | null {
  if (gameId === 'yugioh') return 5;
  if (gameId === 'mtg') return 7;
  if (gameId === 'pokemon' || gameId === 'playing-cards') return null;
  return 7;
}

export function getSpecialSummonEligibility(
  card: ActiveCard,
  actor: PlayerId,
  state: DuelState,
  hand: ActiveCard[],
  sourceHandIndex?: number,
): {
  canSpecialSummon: boolean;
  mustSpecialSummon: boolean;
  label?: string;
  discardIndex?: number;
  tributeMonsterId?: string;
  reason?: string;
} {
  const nameLow = card.name.trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();
  const typeLow = (card.type ?? '').toLowerCase();
  const otherHandIndices = hand
    .map((c, idx) => ({ c, idx }))
    .filter(({ idx }) => idx !== sourceHandIndex);

  if (nameLow === 'blue-eyes alternative white dragon') {
    const hasBewd = otherHandIndices.some(({ c }) => /blue-eyes white dragon/i.test(c.name));
    return {
      canSpecialSummon: hasBewd,
      mustSpecialSummon: true,
      label: 'SPECIAL SUMMON (REVEAL BLUE-EYES)',
      reason: hasBewd
        ? undefined
        : 'NEEDS "BLUE-EYES WHITE DRAGON" IN HAND TO SPECIAL SUMMON',
    };
  }

  if (nameLow === 'the bystial lubellion') {
    const tribTarget = (state.field?.[actor] ?? []).find(
      (fc) =>
        fc.zone === 'monster' &&
        !fc.faceDown &&
        (toNum(fc.card.stats.level) ?? 0) >= 6 &&
        String(fc.card.stats.attribute ?? '').toUpperCase() === 'DARK',
    );
    return {
      canSpecialSummon: Boolean(tribTarget),
      mustSpecialSummon: true,
      tributeMonsterId: tribTarget?.instanceId,
      label: 'SPECIAL SUMMON (TRIBUTE LV6+ DARK DRAGON)',
      reason: tribTarget
        ? undefined
        : 'TRIBUTE 1 LV6+ DARK MONSTER (OR HOLD → ACTIVATE IN HAND TO SEARCH BYSTIAL)',
    };
  }

  if (nameLow === 'apprentice illusion magician') {
    if (otherHandIndices.length > 0) {
      return {
        canSpecialSummon: true,
        mustSpecialSummon: false,
        label: 'SPECIAL SUMMON (DISCARD 1)',
        discardIndex: otherHandIndices[otherHandIndices.length - 1].idx,
      };
    }
    return { canSpecialSummon: false, mustSpecialSummon: false };
  }

  if (nameLow === 'incredible ecclesia, the virtuous') {
    const myMon = (state.field?.[actor] ?? []).filter((f) => f.zone === 'monster').length;
    const oppMon = (state.field?.[oppOf(actor)] ?? []).filter((f) => f.zone === 'monster').length;
    return {
      canSpecialSummon: oppMon > myMon,
      mustSpecialSummon: false,
      label: 'SPECIAL SUMMON (OPP HAS MORE MONSTERS)',
    };
  }

  if (nameLow === 'blazing cartesia, the virtuous') {
    const hasAlbaz =
      (state.field?.[actor] ?? []).some((f) => /fallen of albaz/i.test(f.card.name)) ||
      (state.graveyard?.[actor] ?? []).some((c) => /fallen of albaz/i.test(c.name));
    return {
      canSpecialSummon: hasAlbaz,
      mustSpecialSummon: false,
      label: 'SPECIAL SUMMON (ALBAZ PRESENT)',
    };
  }

  if (nameLow === 'bystial magnamhut') {
    const allGy = [...(state.graveyard?.p1 ?? []), ...(state.graveyard?.p2 ?? [])];
    const hasLightOrDark = allGy.some((c) =>
      /^(light|dark)$/i.test(String(c.stats.attribute ?? '')),
    );
    return {
      canSpecialSummon: hasLightOrDark,
      mustSpecialSummon: false,
      label: 'SPECIAL SUMMON (BANISH LIGHT/DARK FROM GY)',
    };
  }

  if (/\bcannot be normal summoned/i.test(effLow)) {
    return {
      canSpecialSummon: false,
      mustSpecialSummon: true,
      reason: 'CANNOT BE NORMAL SUMMONED — CHECK SPECIAL SUMMON TEXT',
    };
  }

  if (/\britual\b/.test(typeLow)) {
    return {
      canSpecialSummon: false,
      mustSpecialSummon: true,
      reason: 'RITUAL MONSTER — SUMMON WITH SECRETS OF DARK MAGIC (OR HOLD TO SEARCH)',
    };
  }

  return { canSpecialSummon: false, mustSpecialSummon: false };
}

/**
 * Executes a chosen Yu-Gi-Oh! Fusion Summon from the Extra Deck, sending all materials
 * (from hand, field, opponent's field, or Main Deck) to their owner's GY!
 */
export function executeYgoFusionOption(
  state: DuelState,
  actor: PlayerId,
  spellCard: ActiveCard | null,
  option: FusionOption,
  extraDiscardIndices: number[] = [],
  hand: ActiveCard[] = [],
): CardEffectResolution {
  const opp = oppOf(actor);
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const extraDeck = {
    p1: [...(state.extraDeck?.p1 ?? [])],
    p2: [...(state.extraDeck?.p2 ?? [])],
  };

  // Verify Monster Zone space AFTER consuming our own field materials
  const myFieldMats = option.materials.filter((m) => m.zone === 'field').length;
  const myCurrentMons = field[actor].filter((fc) => fc.zone === 'monster').length;
  if (myCurrentMons - myFieldMats >= 5) {
    return {
      next: state,
      lifeChanges: [],
      summary: 'Monster Zone is full (5 max) — cannot Fusion Summon.',
      sendSourceToGraveyard: false,
      blocked: true,
      blockReason: 'MONSTER ZONE FULL (5/5)',
    };
  }

  const discardHandIndices = [...extraDiscardIndices];
  const removeDeckIndices: number[] = [];
  let handMatsUsed = 0;
  let fieldMatsUsed = 0;
  let sentToGy = state.sentToGyThisTurn;

  // Discard extra spell cost (e.g. Super Polymerization's 1 discard)
  for (const idx of extraDiscardIndices) {
    if (hand[idx]) {
      grave[actor].unshift(hand[idx]);
      sentToGy = pushGyRecord({ ...state, sentToGyThisTurn: sentToGy }, actor, hand[idx].name);
    }
  }

  for (const mat of option.materials) {
    if (mat.zone === 'hand' && mat.index !== undefined) {
      discardHandIndices.push(mat.index);
      grave[actor].unshift(mat.card);
      sentToGy = pushGyRecord({ ...state, sentToGyThisTurn: sentToGy }, actor, mat.card.name);
      handMatsUsed += 1;
    } else if (mat.zone === 'deck' && mat.index !== undefined) {
      removeDeckIndices.push(mat.index);
      grave[actor].unshift(mat.card);
      sentToGy = pushGyRecord({ ...state, sentToGyThisTurn: sentToGy }, actor, mat.card.name);
    } else if (mat.zone === 'field' && mat.instanceId) {
      field[actor] = field[actor].filter((fc) => fc.instanceId !== mat.instanceId);
      grave[actor].unshift(mat.card);
      sentToGy = pushGyRecord({ ...state, sentToGyThisTurn: sentToGy }, actor, mat.card.name);
      fieldMatsUsed += 1;
    } else if (mat.zone === 'opp-field' && mat.instanceId) {
      field[opp] = field[opp].filter((fc) => fc.instanceId !== mat.instanceId);
      grave[opp].unshift(mat.card);
      sentToGy = pushGyRecord({ ...state, sentToGyThisTurn: sentToGy }, opp, mat.card.name);
      fieldMatsUsed += 1;
    }
  }

  // Pull Fusion Monster out of Extra Deck
  const [fusionMonster] = extraDeck[actor].splice(option.extraIndex, 1);
  if (!fusionMonster) {
    return {
      next: state,
      lifeChanges: [],
      summary: 'Fusion Monster no longer in Extra Deck.',
      sendSourceToGraveyard: false,
      blocked: true,
      blockReason: 'EXTRA DECK MONSTER MISSING',
    };
  }

  const instanceId = `fc-${actor}-fusion-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  let fusionAtkBonus = 0;
  let drawCards = 0;
  let searchDeck: DeckSearchInstruction | undefined;
  const bonusNotes: string[] = [];

  const fname = fusionMonster.name.trim().toLowerCase();
  // Starving Venom Fusion Dragon: gains ATK of 1 opponent Special Summoned monster until EOT
  if (fname === 'starving venom fusion dragon') {
    const oppTop = field[opp].filter((fc) => fc.zone === 'monster' && !fc.faceDown).sort((a, b) => (toNum(b.card.stats.atk) ?? 0) - (toNum(a.card.stats.atk) ?? 0))[0];
    if (oppTop) {
      fusionAtkBonus = toNum(oppTop.card.stats.atk) ?? 0;
      if (fusionAtkBonus > 0) bonusNotes.push(`+${fusionAtkBonus} ATK`);
    }
  }
  // Amulet Dragon: +100 ATK per Spell in GYs
  if (fname === 'amulet dragon') {
    const spellCnt = [...grave.p1, ...grave.p2].filter((c) => getYgoSpellTrapKind(c).includes('spell')).length;
    if (spellCnt > 0) {
      fusionAtkBonus = spellCnt * 100;
      bonusNotes.push(`+${fusionAtkBonus} ATK (${spellCnt} Spells)`);
    }
  }
  // Guardian Chimera: draw = hand mats, destroy opp cards = field mats!
  if (fname === 'guardian chimera') {
    if (handMatsUsed > 0) {
      drawCards += handMatsUsed;
      bonusNotes.push(`draw ${handMatsUsed}`);
    }
    let popped = 0;
    while (popped < fieldMatsUsed && field[opp].length > 0) {
      const victim = field[opp].shift()!;
      grave[opp].unshift(victim.card);
      popped += 1;
    }
    if (popped > 0) bonusNotes.push(`popped ${popped}`);
  }
  // Master of Chaos: revive 1 LIGHT/DARK monster from your GY!
  if (fname === 'master of chaos') {
    const revIdx = grave[actor].findIndex((c) => isYgoMonsterCard(c) && /^(light|dark)$/i.test(String(c.stats.attribute ?? '')));
    if (revIdx >= 0 && field[actor].filter((x) => x.zone === 'monster').length < 4) {
      const [rev] = grave[actor].splice(revIdx, 1);
      field[actor].push({
        instanceId: `fc-${actor}-moc-${Date.now()}`,
        zone: 'monster',
        card: { ...rev, position: 'attack', tapped: false, damageTaken: 0 },
        faceDown: false,
        position: 'attack',
        tapped: false,
        summonedOnTurn: state.turnNumber ?? 1,
        hasAttackedThisTurn: false,
        damageTaken: 0,
        attachedEnergy: 0,
        counters: 0,
        statusCondition: null,
      });
      bonusNotes.push(`revived ${rev.name}`);
    }
  }
  // Branded Lost face-up trigger: search Fallen of Albaz!
  if (field[actor].some((fc) => !fc.faceDown && fc.card.name.trim().toLowerCase() === 'branded lost')) {
    searchDeck = {
      maxCount: 1,
      label: 'Fallen of Albaz',
      destination: 'hand',
      filter: (c) => /fallen of albaz/i.test(`${c.name} ${c.effect ?? ''}`) && isYgoMonsterCard(c),
    };
    bonusNotes.push('Branded Lost searched');
  }
  // Despian Tragedy sent to GY as Fusion material -> search Despia!
  if (
    !searchDeck &&
    option.materials.some((m) => m.card.name.trim().toLowerCase() === 'despian tragedy')
  ) {
    searchDeck = {
      maxCount: 1,
      label: 'Despia monster',
      destination: 'hand',
      filter: (c) =>
        isYgoMonsterCard(c) &&
        c.name.trim().toLowerCase() !== 'despian tragedy' &&
        /despia|aluber|quem/i.test(`${c.name} ${c.effect ?? ''}`),
    };
    bonusNotes.push('Tragedy searched Despia');
  }

  field[actor].push({
    instanceId,
    zone: 'monster',
    card: { ...fusionMonster, position: 'attack', tapped: false, damageTaken: 0 },
    faceDown: false,
    position: 'attack',
    tapped: false,
    summonedOnTurn: state.turnNumber ?? 1,
    hasAttackedThisTurn: false,
    damageTaken: 0,
    attachedEnergy: 0,
    counters: 0,
    atkMod: fname === 'amulet dragon' ? fusionAtkBonus : 0,
    tempAtkMod: fname === 'starving venom fusion dragon' ? fusionAtkBonus : 0,
    statusCondition: null,
  });

  if (spellCard) {
    grave[actor].unshift(spellCard);
  }

  const summary = `FUSION SUMMON: ${fusionMonster.name} (${fusionMonster.stats.atk ?? '?'}/${fusionMonster.stats.def ?? '?'})${bonusNotes.length ? ` · ${bonusNotes.join(', ')}` : ''}!`;
  return {
    next: {
      ...state,
      field,
      graveyard: grave,
      extraDeck,
      sentToGyThisTurn: sentToGy,
      selectedSlot: {
        p1: state.selectedSlot?.p1 ?? null,
        p2: state.selectedSlot?.p2 ?? null,
        [actor]: instanceId,
      },
      spotlight: { card: fusionMonster, owner: actor, label: 'FUSION SUMMON!', expiresAt: Date.now() + 2400 },
      phase: 'SUMMONED',
      lastEvent: summary,
    },
    lifeChanges: [],
    summary,
    callout: `FUSION: ${fusionMonster.name.slice(0, 18).toUpperCase()}!`,
    calloutColor: '#A855F7',
    drawCards: drawCards > 0 ? drawCards : undefined,
    discardHandIndices: discardHandIndices.length > 0 ? discardHandIndices : undefined,
    removeDeckIndices: removeDeckIndices.length > 0 ? removeDeckIndices : undefined,
    searchDeck,
    sendSourceToGraveyard: Boolean(spellCard),
    unrespondable: spellCard?.name.trim().toLowerCase() === 'super polymerization',
  };
}

/**
 * Resolves Yu-Gi-Oh! Spell/Trap activation effects including Extra Deck Fusions,
 * interactive single-target effects, GY revivals, wipes, draws, and Continuous Traps.
 */
export function resolveYgoSpellOrTrapEffect(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
  ctx: CardEffectContext = {},
): CardEffectResolution {
  const opp = oppOf(actor);
  const kind = getYgoSpellTrapKind(card);
  const isContinuous = kind === 'continuous-spell' || kind === 'continuous-trap';
  const nameLow = card.name.trim().toLowerCase();
  const eff = card.effect ?? '';
  const effLow = eff.toLowerCase();
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  if ((kind === 'normal-trap' || kind === 'continuous-trap') && isYgoJinzoActive(state)) {
    return {
      next: state,
      lifeChanges: [],
      summary: `Jinzo negates Trap activation (${card.name})!`,
      sendSourceToGraveyard: false,
      blocked: true,
      blockReason: 'JINZO ON FIELD — TRAPS CANNOT BE ACTIVATED',
    };
  }

  // ---- 0. Extra Deck Fusion Spells (Branded Fusion, Super Polymerization, Secrets of Dark Magic, Branded in Red, Polymerization) ----
  if (
    nameLow === 'branded fusion' ||
    nameLow === 'super polymerization' ||
    nameLow === 'secrets of dark magic' ||
    nameLow === 'branded in red' ||
    nameLow === 'polymerization'
  ) {
    const hand = ctx.hand ?? [];
    const deckPile = ctx.deckPile ?? [];
    let extraDiscard: number[] = [];

    if (nameLow === 'super polymerization') {
      const discIdx = hand.findIndex((_, i) => i !== ctx.sourceHandIndex);
      if (discIdx < 0) {
        return {
          next: state,
          lifeChanges: [],
          summary: 'Super Polymerization requires discarding 1 other card from hand.',
          sendSourceToGraveyard: false,
          blocked: true,
          blockReason: 'NEEDS 1 OTHER CARD TO DISCARD',
        };
      }
      extraDiscard = [discIdx];
    }

    // Branded in Red: first recover 1 Despia / Fallen of Albaz from GY to hand!
    let recoveredCard: ActiveCard | null = null;
    if (nameLow === 'branded in red') {
      const gyIdx = grave[actor].findIndex(
        (c) => isYgoMonsterCard(c) && /fallen of albaz|despia|aluber|quem|tragedy/i.test(`${c.name} ${c.effect ?? ''}`),
      );
      if (gyIdx < 0) {
        return {
          next: state,
          lifeChanges: [],
          summary: 'Branded in Red needs Fallen of Albaz or a Despia monster in your GY.',
          sendSourceToGraveyard: false,
          blocked: true,
          blockReason: 'NEEDS ALBAZ OR DESPIA IN GY',
        };
      }
      [recoveredCard] = grave[actor].splice(gyIdx, 1);
    }

    const fusionMode =
      nameLow === 'branded fusion'
        ? 'branded-fusion'
        : nameLow === 'super polymerization'
          ? 'super-poly'
          : nameLow === 'secrets of dark magic'
            ? 'secrets-of-dark-magic'
            : nameLow === 'branded in red'
              ? 'branded-in-red'
              : 'poly';

    const effectiveHand = recoveredCard ? [...hand, recoveredCard] : hand;
    const options = findYgoFusionOptions({
      mode: fusionMode,
      state,
      actor,
      hand: effectiveHand,
      deckPile,
      sourceHandIndex: ctx.sourceHandIndex,
    });

    // Secrets of Dark Magic can ALSO Ritual Summon Illusion of Chaos from hand!
    let ritualCandidate: { ritualIdx: number; ritualCard: ActiveCard; tributeMat: { zone: 'hand' | 'field'; index?: number; instanceId?: string; card: ActiveCard } } | null = null;
    if (nameLow === 'secrets of dark magic') {
      const rIdx = hand.findIndex((c, i) => i !== ctx.sourceHandIndex && /\britual\b/i.test(c.type ?? ''));
      if (rIdx >= 0) {
        const ritualLv = toNum(hand[rIdx].stats.level) ?? 7;
        const fieldTrib = field[actor].find((fc) => fc.zone === 'monster' && (toNum(fc.card.stats.level) ?? 0) >= ritualLv);
        const handTribIdx = hand.findIndex(
          (c, i) => i !== ctx.sourceHandIndex && i !== rIdx && isYgoMonsterCard(c) && (toNum(c.stats.level) ?? 0) >= ritualLv,
        );
        if (fieldTrib) {
          ritualCandidate = { ritualIdx: rIdx, ritualCard: hand[rIdx], tributeMat: { zone: 'field', instanceId: fieldTrib.instanceId, card: fieldTrib.card } };
        } else if (handTribIdx >= 0) {
          ritualCandidate = { ritualIdx: rIdx, ritualCard: hand[rIdx], tributeMat: { zone: 'hand', index: handTribIdx, card: hand[handTribIdx] } };
        }
      }
    }

    if (options.length === 0 && !ritualCandidate) {
      if (recoveredCard) {
        // Branded in Red still succeeds by returning the GY card to hand even if no Fusion follows!
        grave[actor].unshift(card);
        const summary = `Branded in Red returned ${recoveredCard.name} from GY to hand -> GY.`;
        return {
          next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: summary },
          lifeChanges: [],
          summary,
          callout: `RETURNED ${recoveredCard.name.slice(0, 14).toUpperCase()}`,
          calloutColor: '#A855F7',
          returnToHandCards: [recoveredCard],
          sendSourceToGraveyard: true,
        };
      }
      return {
        next: state,
        lifeChanges: [],
        summary: `${card.name}: No legal Fusion Materials available for your Extra Deck.`,
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NO LEGAL FUSION MATERIALS FOR EXTRA DECK',
      };
    }

    // Build picker if multiple Fusion / Ritual options exist and no mode chosen yet!
    const totalChoices = options.length + (ritualCandidate ? 1 : 0);
    if (!ctx.modeId && totalChoices >= 2) {
      const candidates: TargetCandidate[] = options.map((opt, i) => ({
        id: `mode:fusion:${i}`,
        kind: 'mode',
        modeId: `fusion:${i}`,
        label: opt.label,
        sublabel: opt.sublabel,
        tone: 'buff',
      }));
      if (ritualCandidate) {
        candidates.push({
          id: 'mode:ritual',
          kind: 'mode',
          modeId: 'ritual',
          label: `RITUAL: ${ritualCandidate.ritualCard.name} (${ritualCandidate.ritualCard.stats.atk}/${ritualCandidate.ritualCard.stats.def})`,
          sublabel: `Tribute ${ritualCandidate.tributeMat.card.name}`,
          tone: 'buff',
        });
      }
      return {
        next: state,
        lifeChanges: [],
        summary: `Choose a monster to Fusion Summon with ${card.name}.`,
        sendSourceToGraveyard: false,
        blocked: true,
        needsTarget: {
          title: `${card.name.toUpperCase()} · EXTRA DECK FUSION`,
          subtitle: 'Pick which Extra Deck Fusion Monster to Summon:',
          candidates,
        },
      };
    }

    // Handle Ritual mode for Secrets of Dark Magic
    if (ctx.modeId === 'ritual' || (options.length === 0 && ritualCandidate)) {
      const rc = ritualCandidate!;
      const discIndices = [rc.ritualIdx];
      if (rc.tributeMat.zone === 'field' && rc.tributeMat.instanceId) {
        field[actor] = field[actor].filter((fc) => fc.instanceId !== rc.tributeMat.instanceId);
        grave[actor].unshift(rc.tributeMat.card);
      } else if (rc.tributeMat.index !== undefined) {
        discIndices.push(rc.tributeMat.index);
        grave[actor].unshift(rc.tributeMat.card);
      }
      const instanceId = `fc-${actor}-ritual-${Date.now()}`;
      field[actor].push({
        instanceId,
        zone: 'monster',
        card: { ...rc.ritualCard, position: 'attack', tapped: false, damageTaken: 0 },
        faceDown: false,
        position: 'attack',
        tapped: false,
        summonedOnTurn: state.turnNumber ?? 1,
        hasAttackedThisTurn: false,
        damageTaken: 0,
        attachedEnergy: 0,
        counters: 0,
        statusCondition: null,
      });
      grave[actor].unshift(card);
      const summary = `RITUAL SUMMON: ${rc.ritualCard.name} (tributed ${rc.tributeMat.card.name})!`;
      return {
        next: {
          ...state,
          field,
          graveyard: grave,
          selectedSlot: { p1: state.selectedSlot?.p1 ?? null, p2: state.selectedSlot?.p2 ?? null, [actor]: instanceId },
          spotlight: { card: rc.ritualCard, owner: actor, label: 'RITUAL SUMMON!', expiresAt: Date.now() + 2300 },
          phase: 'SUMMONED',
          lastEvent: summary,
        },
        lifeChanges: [],
        summary,
        callout: `RITUAL: ${rc.ritualCard.name.toUpperCase()}!`,
        calloutColor: '#38BDF8',
        discardHandIndices: discIndices,
        sendSourceToGraveyard: true,
      };
    }

    const pickedIdx = ctx.modeId?.startsWith('fusion:') ? Number(ctx.modeId.slice(7)) : 0;
    const chosenOpt = options[pickedIdx] ?? options[0];
    // For Branded in Red, pass state with recovered card already removed from GY
    const preState = recoveredCard ? { ...state, graveyard: grave } : state;
    const filteredOpt: FusionOption = recoveredCard
      ? {
          ...chosenOpt,
          materials: chosenOpt.materials.map((m) =>
            m.zone === 'hand' && m.index === hand.length ? { ...m, index: undefined } : m,
          ),
        }
      : chosenOpt;
    return executeYgoFusionOption(preState, actor, card, filteredOpt, extraDiscard, hand);
  }

  // ---- 1. Monster Reborn: Target 1 monster in EITHER GY; Special Summon it! ----
  if (
    nameLow === 'monster reborn' ||
    /target 1 monster in either gy.*special summon/i.test(effLow)
  ) {
    const myMonsters = field[actor].filter((fc) => fc.zone === 'monster');
    if (myMonsters.length >= 5) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Monster Zone is full (5 max) — cannot Special Summon.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'MONSTER ZONE FULL (5/5)',
      };
    }

    const candidates: GyCandidate[] = [];
    for (const owner of [actor, opp] as const) {
      grave[owner].forEach((c, graveIndex) => {
        if (isYgoMonsterCard(c)) {
          candidates.push({ owner, graveIndex, card: c });
        }
      });
    }

    if (candidates.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Monster Reborn: No monsters in either Graveyard to Special Summon.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NO MONSTERS IN EITHER GY TO REVIVE',
      };
    }

    if (!ctx.gyTarget) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Select a monster from either Graveyard to Special Summon.',
        sendSourceToGraveyard: false,
        blocked: true,
        needsGyTarget: {
          title: `${card.name.toUpperCase()} · PICK MONSTER TO REVIVE`,
          candidates,
        },
      };
    }

    const pickedList = grave[ctx.gyTarget.owner];
    const pickedCard = pickedList?.[ctx.gyTarget.graveIndex];
    if (!pickedCard || !isYgoMonsterCard(pickedCard)) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Selected Graveyard target is no longer valid.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'INVALID GY TARGET',
      };
    }

    pickedList.splice(ctx.gyTarget.graveIndex, 1);
    const instanceId = `fc-${actor}-reborn-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    field[actor].push({
      instanceId,
      zone: 'monster',
      card: { ...pickedCard, position: 'attack', tapped: false, damageTaken: 0 },
      faceDown: false,
      position: 'attack',
      tapped: false,
      summonedOnTurn: state.turnNumber ?? 1,
      hasAttackedThisTurn: false,
      damageTaken: 0,
      attachedEnergy: 0,
      counters: 0,
      statusCondition: null,
    });
    grave[actor].unshift(card);

    const summary = `${actor.toUpperCase()} activated ${card.name} -> Special Summoned ${pickedCard.name} from ${ctx.gyTarget.owner === actor ? 'their' : "opponent's"} GY!`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        selectedSlot: {
          p1: state.selectedSlot?.p1 ?? null,
          p2: state.selectedSlot?.p2 ?? null,
          [actor]: instanceId,
        },
        spotlight: { card: pickedCard, owner: actor, label: 'REBORN!', expiresAt: Date.now() + 2200 },
        phase: 'SUMMONED',
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: `REBORN: ${pickedCard.name.slice(0, 16).toUpperCase()}!`,
      calloutColor: '#2FC27B',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 2. Return of the Dragon Lords: Revive Lv 7–8 Dragon from YOUR GY ----
  if (nameLow === 'return of the dragon lords') {
    const myMonsters = field[actor].filter((fc) => fc.zone === 'monster');
    if (myMonsters.length >= 5) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Monster Zone is full (5 max).',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'MONSTER ZONE FULL (5/5)',
      };
    }
    const candidates: GyCandidate[] = [];
    grave[actor].forEach((c, graveIndex) => {
      const lv = toNum(c.stats.level) ?? 0;
      if (isYgoMonsterCard(c) && (lv === 7 || lv === 8)) {
        candidates.push({ owner: actor, graveIndex, card: c });
      }
    });
    if (candidates.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Return of the Dragon Lords: No Level 7 or 8 monster in your GY.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS A LV 7–8 DRAGON IN YOUR GY',
      };
    }
    if (!ctx.gyTarget) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Select a Level 7–8 Dragon from your GY to Special Summon.',
        sendSourceToGraveyard: false,
        blocked: true,
        needsGyTarget: {
          title: 'RETURN OF THE DRAGON LORDS · PICK GY DRAGON',
          candidates,
        },
      };
    }
    const [revived] = grave[actor].splice(ctx.gyTarget.graveIndex, 1);
    const instanceId = `fc-${actor}-rotl-${Date.now()}`;
    field[actor].push({
      instanceId,
      zone: 'monster',
      card: { ...revived, position: 'attack', tapped: false, damageTaken: 0 },
      faceDown: false,
      position: 'attack',
      tapped: false,
      summonedOnTurn: state.turnNumber ?? 1,
      hasAttackedThisTurn: false,
      damageTaken: 0,
      attachedEnergy: 0,
      counters: 0,
      statusCondition: null,
    });
    grave[actor].unshift(card);
    const summary = `${card.name} Special Summoned ${revived.name} from GY!`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        selectedSlot: {
          p1: state.selectedSlot?.p1 ?? null,
          p2: state.selectedSlot?.p2 ?? null,
          [actor]: instanceId,
        },
        phase: 'SUMMONED',
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: `REVIVED ${revived.name.slice(0, 15).toUpperCase()}`,
      calloutColor: '#2FC27B',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 2b. Infinite Impermanence: target 1 face-up enemy monster -> negate effects until EOT! ----
  if (nameLow === 'infinite impermanence') {
    const req = !ctx.targetInstanceId ? getYgoSpellTargetRequest(card, state, actor) : null;
    const faceUpOpp = field[opp].filter(
      (fc) => fc.zone === 'monster' && !fc.faceDown && !isYgoMonsterUntargetable(fc, opp, state),
    );
    if (faceUpOpp.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Infinite Impermanence: No face-up targetable opponent monster.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NO FACE-UP OPPONENT MONSTER',
      };
    }
    if (req && faceUpOpp.length >= 2) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Pick a face-up opponent monster to negate.',
        sendSourceToGraveyard: false,
        blocked: true,
        needsTarget: req,
      };
    }
    const target = faceUpOpp.find((fc) => fc.instanceId === ctx.targetInstanceId) ?? faceUpOpp[0];
    target.effectsNegatedUntilTurn = state.turnNumber ?? 1;
    grave[actor].unshift(card);
    const summary = `Infinite Impermanence negated ${target.card.name}'s effects until end of turn!`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'NEGATED!', expiresAt: Date.now() + 2000 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: `IMPERM → ${target.card.name.slice(0, 14).toUpperCase()} NEGATED`,
      calloutColor: '#EC4899',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 2c. Kunai with Chain: switch attacking monster to DEF & give ally +500 ATK! ----
  if (nameLow === 'kunai with chain') {
    const notes: string[] = [];
    if (ctx.attackingInstanceId) {
      const atkSlot = field[opp].find((fc) => fc.instanceId === ctx.attackingInstanceId);
      if (atkSlot && atkSlot.zone === 'monster') {
        atkSlot.position = 'defense';
        notes.push(`${atkSlot.card.name} → DEF`);
      }
    }
    const myMon = field[actor].find((fc) => fc.zone === 'monster' && !fc.faceDown);
    if (myMon) {
      myMon.atkMod = (myMon.atkMod ?? 0) + 500;
      notes.push(`${myMon.card.name} +500 ATK`);
    }
    grave[actor].unshift(card);
    const summary = `Kunai with Chain activated (${notes.join(', ') || 'countered attack'}) -> GY.`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'KUNAI WITH CHAIN', expiresAt: Date.now() + 2100 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: notes[0] ? `KUNAI · ${notes[0].toUpperCase()}` : 'KUNAI WITH CHAIN!',
      calloutColor: '#E5A93B',
      sendSourceToGraveyard: true,
      cancelIncomingAttack: Boolean(ctx.attackingInstanceId),
    };
  }

  // ---- 3. Raigeki: Destroy all monsters your opponent controls (respecting protection!) ----
  if (nameLow === 'raigeki' || /destroy all monsters your opponent controls/i.test(effLow)) {
    const destroyed: string[] = [];
    const protectedNames: string[] = [];
    field[opp] = field[opp].filter((fc) => {
      if (fc.zone === 'monster') {
        if (isYgoMonsterProtectedFromDestroy(fc, opp, state, true)) {
          protectedNames.push(fc.card.name);
          return true;
        }
        grave[opp].unshift(fc.card);
        destroyed.push(fc.card.name);
        return false;
      }
      return true;
    });
    grave[actor].unshift(card);
    const summary =
      destroyed.length > 0
        ? `${card.name} destroyed ${destroyed.join(', ')}${protectedNames.length ? ` (${protectedNames.join(', ')} protected)` : ''}!`
        : protectedNames.length > 0
          ? `${card.name} blocked by protection (${protectedNames.join(', ')}) -> GY.`
          : `${card.name} activated (no enemy monsters on field) -> GY.`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'RAIGEKI!', expiresAt: Date.now() + 2100 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: destroyed.length > 0 ? `RAIGEKI · WIPED ${destroyed.length} MONSTER${destroyed.length > 1 ? 'S' : ''}` : 'RAIGEKI → GY',
      calloutColor: '#38BDF8',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 4. Dark Hole: Destroy all monsters on the field ----
  if (nameLow === 'dark hole' || /destroy all monsters on the field/i.test(effLow)) {
    let count = 0;
    for (const side of ['p1', 'p2'] as const) {
      field[side] = field[side].filter((fc) => {
        if (fc.zone === 'monster') {
          if (side !== actor && isYgoMonsterProtectedFromDestroy(fc, side, state, true)) return true;
          grave[side].unshift(fc.card);
          count++;
          return false;
        }
        return true;
      });
    }
    grave[actor].unshift(card);
    const summary = `${card.name} wiped ${count} monster${count === 1 ? '' : 's'} from both fields!`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'DARK HOLE', expiresAt: Date.now() + 2100 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: `DARK HOLE · WIPED ${count} MONSTERS`,
      calloutColor: '#A855F7',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 5. Harpie's Feather Duster: Destroy all opponent Spell/Traps (triggers Eternal Soul / True Light blowup!) ----
  if (
    nameLow === "harpie's feather duster" ||
    /destroy all spell and trap cards your opponent controls/i.test(effLow)
  ) {
    const destroyed: string[] = [];
    let blowUpOppMonsters = false;
    field[opp] = field[opp].filter((fc) => {
      if (fc.zone === 'spell-trap') {
        if (!fc.faceDown && /^(eternal soul|true light)$/i.test(fc.card.name)) {
          blowUpOppMonsters = true;
        }
        grave[opp].unshift(fc.card);
        destroyed.push(fc.card.name);
        return false;
      }
      return true;
    });
    if (blowUpOppMonsters) {
      field[opp] = field[opp].filter((fc) => {
        if (fc.zone === 'monster') {
          grave[opp].unshift(fc.card);
          return false;
        }
        return true;
      });
    }
    grave[actor].unshift(card);
    const summary =
      destroyed.length > 0
        ? `${card.name} destroyed ${destroyed.length} enemy Spell/Trap card${destroyed.length > 1 ? 's' : ''}${blowUpOppMonsters ? ' (triggered Eternal Soul / True Light wipe!)' : ''}!`
        : `${card.name} activated (no enemy Spell/Traps) -> GY.`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'BACKROW WIPE', expiresAt: Date.now() + 2100 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: destroyed.length > 0 ? `WIPED ${destroyed.length} BACKROW` : 'FEATHER DUSTER → GY',
      calloutColor: '#2FC27B',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 6. Trade-In: Discard 1 Level 8 monster; draw 2 cards ----
  if (nameLow === 'trade-in') {
    const hand = ctx.hand ?? [];
    const lv8Idx = hand.findIndex(
      (c, i) => i !== ctx.sourceHandIndex && isYgoMonsterCard(c) && (toNum(c.stats.level) ?? 0) === 8,
    );
    if (lv8Idx < 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Trade-In requires a Level 8 monster in your hand to discard.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS A LEVEL 8 MONSTER IN HAND',
      };
    }
    const discarded = hand[lv8Idx];
    grave[actor].unshift(discarded);
    grave[actor].unshift(card);
    const summary = `Trade-In discarded ${discarded.name} -> Draw 2 cards!`;
    return {
      next: {
        ...state,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'DRAW 2', expiresAt: Date.now() + 1900 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: `TRADE-IN · DISCARDED LV8 · DRAW 2`,
      calloutColor: '#E5A93B',
      drawCards: 2,
      discardHandIndices: [lv8Idx],
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  // ---- 7. The Melody of Awakening Dragon ----
  if (nameLow === 'the melody of awakening dragon') {
    const hand = ctx.hand ?? [];
    const discIdx = hand.findIndex((_, i) => i !== ctx.sourceHandIndex);
    if (discIdx < 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Melody requires discarding 1 other card from hand.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS 1 OTHER CARD IN HAND TO DISCARD',
      };
    }
    const discarded = hand[discIdx];
    grave[actor].unshift(discarded);
    grave[actor].unshift(card);
    const summary = `${card.name}: discarded ${discarded.name}, searching for up to 2 3000+ ATK Dragons!`;
    return {
      next: {
        ...state,
        graveyard: grave,
        sentToGyThisTurn: pushGyRecord(state, actor, discarded.name),
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'SEARCH DRAGONS', expiresAt: Date.now() + 2000 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: 'MELODY · SEARCH 2 DRAGONS',
      calloutColor: '#38BDF8',
      discardHandIndices: [discIdx],
      searchDeck: {
        maxCount: 2,
        label: '3000+ ATK Dragons',
        destination: 'hand',
        filter: (c) =>
          isYgoMonsterCard(c) &&
          (toNum(c.stats.atk) ?? 0) >= 3000 &&
          (toNum(c.stats.def) ?? 9999) <= 2500,
      },
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  // ---- 8. Foolish Burial ----
  if (nameLow === 'foolish burial') {
    grave[actor].unshift(card);
    const summary = 'Foolish Burial: Sent a monster from Deck to GY!';
    return {
      next: {
        ...state,
        graveyard: grave,
        phase: 'ACTIVATED',
        spotlight: { card, owner: actor, label: 'MILL 1', expiresAt: Date.now() + 1800 },
        lastEvent: summary,
      },
      lifeChanges,
      summary,
      callout: 'FOOLISH BURIAL · MONSTER → GY',
      calloutColor: '#A855F7',
      searchDeck: {
        maxCount: 1,
        label: 'Monster -> GY',
        destination: 'graveyard',
        filter: (c) => isYgoMonsterCard(c),
      },
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  // ---- 9. Deck Search Spells (Bingo Machine, Red-Eyes Insight, Branded Opening, Soul Servant) ----
  if (nameLow === 'bingo machine, go!!!') {
    grave[actor].unshift(card);
    return {
      next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: 'Bingo Machine searched a Blue-Eyes card!' },
      lifeChanges,
      summary: 'Bingo Machine, Go!!! added a Blue-Eyes card to hand -> GY.',
      callout: 'BINGO MACHINE · +1 BLUE-EYES',
      calloutColor: '#38BDF8',
      searchDeck: {
        maxCount: 1,
        label: 'Blue-Eyes card',
        destination: 'hand',
        filter: (c) => /blue-eyes/i.test(c.name) || /blue-eyes/i.test(c.effect ?? ''),
      },
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  if (nameLow === 'red-eyes insight') {
    grave[actor].unshift(card);
    return {
      next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: 'Red-Eyes Insight searched a Red-Eyes Spell/Trap!' },
      lifeChanges,
      summary: 'Red-Eyes Insight searched a Red-Eyes card -> GY.',
      callout: 'RED-EYES INSIGHT · SEARCHED',
      calloutColor: '#FF5422',
      searchDeck: {
        maxCount: 1,
        label: 'Red-Eyes card',
        destination: 'hand',
        filter: (c) => /red-eyes/i.test(c.name) && !/red-eyes insight/i.test(c.name),
      },
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  if (nameLow === 'branded opening') {
    const hand = ctx.hand ?? [];
    const discIdx = hand.findIndex((_, i) => i !== ctx.sourceHandIndex);
    if (discIdx >= 0) grave[actor].unshift(hand[discIdx]);
    grave[actor].unshift(card);
    return {
      next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: 'Branded Opening searched a Despia monster!' },
      lifeChanges,
      summary: 'Branded Opening added a Despia monster from Deck -> GY.',
      callout: 'BRANDED OPENING · +1 DESPIA',
      calloutColor: '#A855F7',
      discardHandIndices: discIdx >= 0 ? [discIdx] : undefined,
      searchDeck: {
        maxCount: 1,
        label: 'Despia monster',
        destination: 'hand',
        filter: (c) => isYgoMonsterCard(c) && /despia|aluber|quem/i.test(`${c.name} ${c.effect ?? ''}`),
      },
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  if (nameLow === 'soul servant') {
    grave[actor].unshift(card);
    return {
      next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: 'Soul Servant drew a Dark Magician card!' },
      lifeChanges,
      summary: 'Soul Servant searched a Dark Magician card -> GY.',
      callout: 'SOUL SERVANT · +1 DM CARD',
      calloutColor: '#A855F7',
      searchDeck: {
        maxCount: 1,
        label: 'Dark Magician card',
        destination: 'hand',
        filter: (c) => /dark magician/i.test(`${c.name} ${c.effect ?? ''}`) && !/soul servant/i.test(c.name),
      },
      sendSourceToGraveyard: true,
      triggersSearchDraw: true,
    };
  }

  // ---- 10. Called by the Grave: Interactive pick of monster in opponent's GY -> banish ----
  if (nameLow === 'called by the grave') {
    const oppGyMonsters = grave[opp].filter((c) => isYgoMonsterCard(c));
    if (oppGyMonsters.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: "Called by the Grave: No monster in opponent's GY.",
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: "NO MONSTER IN OPPONENT'S GY",
      };
    }
    if (!ctx.gyTarget && oppGyMonsters.length >= 2) {
      const req = getYgoSpellTargetRequest(card, state, actor);
      if (req) {
        return {
          next: state,
          lifeChanges: [],
          summary: "Pick a monster in opponent's GY to banish.",
          sendSourceToGraveyard: false,
          blocked: true,
          needsTarget: req,
        };
      }
    }
    const targetIdx =
      ctx.gyTarget?.owner === opp
        ? ctx.gyTarget.graveIndex
        : grave[opp].findIndex((c) => isYgoMonsterCard(c));
    const [banished] = grave[opp].splice(Math.max(0, targetIdx), 1);
    grave[actor].unshift(card);
    const summary = `Called by the Grave banished ${banished.name} from opponent's GY!`;
    return {
      next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: summary },
      lifeChanges,
      summary,
      callout: `BANISHED ${banished.name.slice(0, 14).toUpperCase()}`,
      calloutColor: '#A855F7',
      sendSourceToGraveyard: true,
    };
  }

  // ---- 11. Continuous Spells & Traps ----
  if (nameLow === 'dark magical circle') {
    return {
      next: { ...state, phase: 'ACTIVATED', lastEvent: 'Dark Magical Circle activated! Searching for Dark Magician support.' },
      lifeChanges,
      summary: 'Dark Magical Circle placed face-up & searched for Dark Magician support!',
      callout: 'DARK MAGICAL CIRCLE ACTIVE',
      calloutColor: '#A855F7',
      searchDeck: {
        maxCount: 1,
        label: 'Dark Magician support',
        destination: 'hand',
        filter: (c) => /dark magician/i.test(`${c.name} ${c.effect ?? ''}`),
      },
      sendSourceToGraveyard: false,
      keepOnField: true,
      triggersSearchDraw: true,
    };
  }

  if (nameLow === 'eternal soul' || nameLow === 'true light') {
    const targetName = nameLow === 'eternal soul' ? 'dark magician' : 'blue-eyes white dragon';
    const gyIdx = grave[actor].findIndex((c) => c.name.trim().toLowerCase() === targetName);
    const myMonsters = field[actor].filter((fc) => fc.zone === 'monster');
    if (gyIdx >= 0 && myMonsters.length < 5) {
      const [revived] = grave[actor].splice(gyIdx, 1);
      const instanceId = `fc-${actor}-ctrap-${Date.now()}`;
      field[actor].push({
        instanceId,
        zone: 'monster',
        card: { ...revived, position: 'attack', tapped: false, damageTaken: 0 },
        faceDown: false,
        position: 'attack',
        tapped: false,
        summonedOnTurn: state.turnNumber ?? 1,
        hasAttackedThisTurn: false,
        damageTaken: 0,
        attachedEnergy: 0,
        counters: 0,
        statusCondition: null,
      });
      const summary = `${card.name} Special Summoned ${revived.name} from your GY!`;
      return {
        next: { ...state, field, graveyard: grave, phase: 'SUMMONED', lastEvent: summary },
        lifeChanges,
        summary,
        callout: `${card.name.toUpperCase()} → ${revived.name.slice(0, 14).toUpperCase()}`,
        calloutColor: '#A855F7',
        sendSourceToGraveyard: false,
        keepOnField: true,
      };
    }
    return {
      next: { ...state, phase: 'ACTIVATED', lastEvent: `${card.name} is active in your Spell/Trap Zone.` },
      lifeChanges,
      summary: `${card.name} activated (stays face-up in Spell/Trap Zone).`,
      callout: `${card.name.toUpperCase()} ACTIVE`,
      calloutColor: '#A855F7',
      sendSourceToGraveyard: false,
      keepOnField: true,
    };
  }

  if (nameLow === 'skill drain') {
    if (state.life[actor] <= 1000) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Skill Drain requires paying 1000 LP.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NOT ENOUGH LP FOR SKILL DRAIN (1000)',
      };
    }
    lifeChanges.push({ player: actor, delta: -1000 });
    return {
      next: { ...state, phase: 'ACTIVATED', lastEvent: 'Skill Drain active (-1000 LP) — face-up monster effects negated!' },
      lifeChanges,
      summary: 'Skill Drain activated (-1000 LP) — stays on field.',
      callout: 'SKILL DRAIN (-1000 LP)',
      calloutColor: '#EF4444',
      sendSourceToGraveyard: false,
      keepOnField: true,
    };
  }

  if (nameLow === 'solemn judgment') {
    const cost = Math.floor(state.life[actor] / 2);
    if (cost > 0) lifeChanges.push({ player: actor, delta: -cost });
    grave[actor].unshift(card);
    return {
      next: { ...state, graveyard: grave, phase: 'ACTIVATED', lastEvent: `Solemn Judgment paid ${cost} LP!` },
      lifeChanges,
      summary: `Solemn Judgment negated! Paid ${cost} LP -> GY.`,
      callout: `SOLEMN JUDGMENT (-${cost} LP)`,
      calloutColor: '#E5A93B',
      sendSourceToGraveyard: true,
      cancelIncomingAttack: true,
    };
  }

  // ---- 12. Generic Pattern-Matched Spells/Traps with Interactive Single-Target Support ----
  if (!ctx.targetInstanceId) {
    const targetReq = getYgoSpellTargetRequest(card, state, actor);
    if (targetReq) {
      return {
        next: state,
        lifeChanges: [],
        summary: `Choose a target for ${card.name}.`,
        sendSourceToGraveyard: false,
        blocked: true,
        needsTarget: targetReq,
      };
    }
  }

  const notes: string[] = [];
  let drawCards = 0;

  const drawMatch = effLow.match(/draw\s+(\d+)\s+card/);
  if (drawMatch) {
    drawCards = Math.min(4, Math.max(1, Number(drawMatch[1])));
    notes.push(`draw ${drawCards}`);
  }
  const dmgMatch = effLow.match(/inflict\s+(\d+)\s+damage|deals?\s+(\d+)\s+damage/);
  if (dmgMatch) {
    const amt = Number(dmgMatch[1] ?? dmgMatch[2]);
    if (amt > 0) {
      lifeChanges.push({ player: opp, delta: -amt });
      notes.push(`${opp.toUpperCase()} -${amt} LP`);
    }
  }
  const healMatch = effLow.match(/(?:gain|increase your lp by|recover)\s+(\d+)/);
  if (healMatch) {
    const amt = Number(healMatch[1]);
    if (amt > 0) {
      lifeChanges.push({ player: actor, delta: amt });
      notes.push(`${actor.toUpperCase()} +${amt} LP`);
    }
  }
  if (/opponent gains 1000 lp/i.test(effLow)) {
    lifeChanges.push({ player: opp, delta: 1000 });
    notes.push(`${opp.toUpperCase()} +1000 LP`);
  }
  if (nameLow === 'book of moon') {
    const idx = ctx.targetInstanceId
      ? field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId)
      : field[opp].findIndex((fc) => fc.zone === 'monster' && !fc.faceDown);
    if (idx >= 0) {
      field[opp][idx].faceDown = true;
      field[opp][idx].position = 'defense';
      notes.push(`flipped ${field[opp][idx].card.name} face-down`);
    }
  } else if (/destroy all.*attack position/i.test(effLow)) {
    const destroyed: string[] = [];
    field[opp] = field[opp].filter((fc) => {
      if (fc.zone === 'monster' && fc.position !== 'defense' && !isYgoMonsterProtectedFromDestroy(fc, opp, state, true)) {
        grave[opp].unshift(fc.card);
        destroyed.push(fc.card.name);
        return false;
      }
      return true;
    });
    if (destroyed.length > 0) notes.push(`destroyed ${destroyed.join(', ')}`);
  } else if (/destroy (?:1|target) (?:spell\/trap|spell or trap)/i.test(effLow)) {
    const idx = ctx.targetInstanceId
      ? field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId)
      : field[opp].findIndex((fc) => fc.zone === 'spell-trap');
    if (idx >= 0) {
      const [rem] = field[opp].splice(idx, 1);
      grave[opp].unshift(rem.card);
      notes.push(`destroyed ${rem.card.name}`);
    }
  } else if (/destroy (?:1|target) monster/i.test(effLow) || nameLow === 'thousand knives') {
    const idx = ctx.targetInstanceId
      ? field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId)
      : field[opp].findIndex((fc) => fc.zone === 'monster' && !isYgoMonsterUntargetable(fc, opp, state));
    if (idx >= 0 && !isYgoMonsterProtectedFromDestroy(field[opp][idx], opp, state, true)) {
      const [rem] = field[opp].splice(idx, 1);
      grave[opp].unshift(rem.card);
      notes.push(`destroyed ${rem.card.name}`);
    }
  }
  const buffMatch = effLow.match(/gains?\s+(\d+)\s+atk/);
  if (buffMatch) {
    const boost = Number(buffMatch[1]);
    const myMon = field[actor].find((fc) => fc.zone === 'monster');
    if (myMon && boost > 0) {
      myMon.atkMod = (myMon.atkMod ?? 0) + boost;
      notes.push(`${myMon.card.name} +${boost} ATK`);
    }
  }

  if (!isContinuous) {
    grave[actor].unshift(card);
  }
  const summary =
    notes.length > 0
      ? `${card.name} activated (${notes.join(', ')})${isContinuous ? '' : ' -> GY'}`
      : `${card.name} activated${isContinuous ? ' (stays on field)' : ' -> GY'}`;

  return {
    next: {
      ...state,
      field,
      graveyard: grave,
      phase: 'ACTIVATED',
      spotlight: { card, owner: actor, label: kind.includes('trap') ? 'TRAP!' : 'SPELL!', expiresAt: Date.now() + 2000 },
      lastEvent: summary,
    },
    lifeChanges,
    summary,
    callout: notes.length > 0 ? `${card.name.slice(0, 14).toUpperCase()} · ${notes[0].toUpperCase()}` : `${card.name.slice(0, 18).toUpperCase()} → ${isContinuous ? 'ACTIVE' : 'GY'}`,
    calloutColor: kind.includes('trap') ? '#EC4899' : '#2FC27B',
    drawCards: drawCards > 0 ? drawCards : undefined,
    sendSourceToGraveyard: !isContinuous,
    keepOnField: isContinuous,
    triggersSearchDraw: drawCards > 0,
  };
}

/**
 * Resolves MTG Instant / Sorcery spell effects with interactive targeting, modal choices,
 * protection checks (Hexproof/Indestructible), tokens, Proliferate, rituals, and ramp.
 */
export function resolveMtgSpellEffect(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
  ctx: CardEffectContext = {},
): CardEffectResolution {
  const opp = oppOf(actor);
  const nameLow = card.name.trim().toLowerCase();
  const eff = card.effect ?? '';
  const effLow = eff.toLowerCase();
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const notes: string[] = [];
  let drawCards = 0;
  let searchDeck: DeckSearchInstruction | undefined;
  let returnToOppHand: ActiveCard[] | undefined;
  let discardHandIndices: number[] | undefined;
  let discardOppHandIndices: number[] | undefined;
  let manaBonus = 0;
  let permanentLeft = Boolean(state.permanentLeftThisTurn?.[actor]);
  const turn = state.turnNumber ?? 1;

  // Interactive target / modal picker when multiple valid targets exist and none chosen yet!
  if (!ctx.targetInstanceId && !ctx.targetPlayer && !ctx.modeId) {
    const req = getMtgSpellTargetRequest(card, state, actor);
    if (req) {
      return {
        next: state,
        lifeChanges: [],
        summary: `Select a target for ${card.name}.`,
        sendSourceToGraveyard: false,
        blocked: true,
        needsTarget: req,
      };
    }
  }

  const pickOppTargetIdx = (pred: (fc: FieldCard) => boolean) => {
    if (ctx.targetInstanceId) {
      const i = field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId);
      if (i >= 0) return i;
    }
    return field[opp].findIndex((fc) => pred(fc) && isMtgTargetableByOpponent(fc, state, opp));
  };

  const applyDamageToCreature = (side: PlayerId, idx: number, dmg: number) => {
    const target = field[side][idx];
    if (!target) return;
    const tgh = (toNum(target.card.stats.toughness) ?? 1) + (target.counters ?? 0) + (target.defMod ?? 0) + (target.tempDefMod ?? 0);
    target.damageTaken = (target.damageTaken ?? 0) + dmg;
    if (target.damageTaken >= tgh && !hasMtgKeyword(target, 'indestructible', state, side)) {
      field[side].splice(idx, 1);
      if (!target.isToken) grave[side].unshift(target.card);
      if (side === actor) permanentLeft = true;
      notes.push(`destroyed ${target.card.name} (${dmg} dmg)`);
    } else {
      notes.push(`${target.card.name} took ${dmg} dmg${hasMtgKeyword(target, 'indestructible', state, side) ? ' (Indestructible)' : ''}`);
    }
  };

  // ---- Specific iconic MTG spells ----
  if (nameLow === 'heroic intervention') {
    for (const fc of field[actor]) {
      fc.keywordsGrantedUntilTurn = {
        ...(fc.keywordsGrantedUntilTurn ?? {}),
        hexproof: turn,
        indestructible: turn,
      };
    }
    notes.push('Board has Hexproof + Indestructible');
  } else if (nameLow === "teferi's protection") {
    notes.push('Life & board protected until next turn');
  } else if (nameLow === 'thoughtseize') {
    lifeChanges.push({ player: actor, delta: -2 });
    const oppHand = ctx.opponentHand ?? [];
    const pickIdx = oppHand.findIndex((c) => !isMtgLandCard(c));
    if (pickIdx >= 0) {
      discardOppHandIndices = [pickIdx];
      grave[opp].unshift(oppHand[pickIdx]);
      notes.push(`opponent discarded ${oppHand[pickIdx].name} (-2 life)`);
    } else {
      notes.push('-2 life');
    }
  } else if (nameLow === 'faithless looting') {
    drawCards = 2;
    const hand = ctx.hand ?? [];
    const others = hand.map((_, i) => i).filter((i) => i !== ctx.sourceHandIndex);
    discardHandIndices = others.slice(0, 2);
    for (const idx of discardHandIndices) grave[actor].unshift(hand[idx]);
    notes.push('draw 2, discard 2');
  } else if (nameLow === 'battle hymn') {
    const cnt = field[actor].filter((fc) => isMtgCreatureCard(fc.card)).length;
    manaBonus = cnt;
    notes.push(`+${cnt} Red Mana`);
  } else if (nameLow === 'brightstone ritual') {
    const cnt = [...field.p1, ...field.p2].filter((fc) => /\bgoblin\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`)).length;
    manaBonus = cnt;
    notes.push(`+${cnt} Red Mana`);
  } else if (nameLow === "jeska's will") {
    manaBonus = Math.max(3, (ctx.opponentHand ?? []).length || 3);
    drawCards = 1;
    notes.push(`+${manaBonus} Mana, draw 1`);
  } else if (nameLow === "krenko's command" || nameLow === 'dragon fodder' || nameLow === 'hordeling outburst') {
    const baseCnt = nameLow === 'hordeling outburst' ? 3 : 2;
    const mult = field[actor].some((fc) => fc.card.name.toLowerCase() === 'doubling season') ? 2 : 1;
    const totalTok = Math.min(6, baseCnt * mult);
    for (let i = 0; i < totalTok; i++) {
      field[actor].push(makeMtgTokenFieldCard(actor, { name: 'Goblin Token', type: 'Creature — Goblin', power: 1, toughness: 1, color: '#EF4444', turn }));
    }
    notes.push(`created ${totalTok} 1/1 Goblins`);
  } else if (nameLow === "patriarch's bidding") {
    let revived = 0;
    const kept: ActiveCard[] = [];
    for (const c of grave[actor]) {
      if (isMtgCreatureCard(c) && field[actor].length < 8) {
        field[actor].push({
          instanceId: `fc-${actor}-bid-${Date.now()}-${revived}`,
          zone: 'battlefield',
          card: c,
          position: 'attack',
          tapped: false,
          summonedOnTurn: turn,
          damageTaken: 0,
          counters: 0,
        });
        revived += 1;
      } else {
        kept.push(c);
      }
    }
    grave[actor] = kept;
    notes.push(`revived ${revived} creature${revived === 1 ? '' : 's'}`);
  } else if (nameLow === 'crux of fate') {
    const killDragons = ctx.modeId === 'dragons';
    let killed = 0;
    for (const side of ['p1', 'p2'] as const) {
      field[side] = field[side].filter((fc) => {
        if (!isMtgCreatureCard(fc.card) || hasMtgKeyword(fc, 'indestructible', state, side)) return true;
        const isDrag = /\bdragon\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`);
        if ((killDragons && isDrag) || (!killDragons && !isDrag)) {
          if (!fc.isToken) grave[side].unshift(fc.card);
          killed += 1;
          return false;
        }
        return true;
      });
    }
    notes.push(killDragons ? `destroyed ${killed} Dragons` : `destroyed ${killed} non-Dragons`);
  } else if (nameLow === 'cyclonic rift') {
    if (ctx.modeId === 'overload') {
      const bounced: ActiveCard[] = [];
      field[opp] = field[opp].filter((fc) => {
        if (!isMtgLandCard(fc.card)) {
          if (!fc.isToken) bounced.push(fc.card);
          return false;
        }
        return true;
      });
      returnToOppHand = bounced;
      notes.push(`Overload! Bounced ${bounced.length} permanents`);
    } else {
      const idx = pickOppTargetIdx((fc) => !isMtgLandCard(fc.card));
      if (idx >= 0) {
        const [bounced] = field[opp].splice(idx, 1);
        if (!bounced.isToken) returnToOppHand = [bounced.card];
        notes.push(`bounced ${bounced.card.name}`);
      }
    }
  } else if (nameLow === 'searing blaze') {
    const landfall = (state.landsPlayedThisTurn?.[actor] ?? 0) > 0;
    const amt = landfall ? 3 : 1;
    lifeChanges.push({ player: opp, delta: -amt });
    notes.push(`opp -${amt}`);
    const idx = pickOppTargetIdx((fc) => isMtgCreatureCard(fc.card));
    if (idx >= 0) applyDamageToCreature(opp, idx, amt);
  } else if (nameLow === 'abrade') {
    const idx = pickOppTargetIdx((fc) => isMtgCreatureCard(fc.card) || isMtgArtifactCard(fc.card));
    if (idx >= 0) {
      const t = field[opp][idx];
      if (isMtgArtifactCard(t.card) && !isMtgCreatureCard(t.card)) {
        if (!hasMtgKeyword(t, 'indestructible', state, opp)) {
          field[opp].splice(idx, 1);
          if (!t.isToken) grave[opp].unshift(t.card);
          notes.push(`destroyed ${t.card.name}`);
        }
      } else {
        applyDamageToCreature(opp, idx, 3);
      }
    }
  } else if (nameLow === 'blasphemous act' || /deals?\s+13\s+damage to each creature/i.test(effLow)) {
    let killed = 0;
    for (const side of ['p1', 'p2'] as const) {
      field[side] = field[side].filter((fc) => {
        if (!isMtgCreatureCard(fc.card) || hasMtgKeyword(fc, 'indestructible', state, side)) return true;
        const tgh = (toNum(fc.card.stats.toughness) ?? 1) + (fc.counters ?? 0);
        if (13 >= tgh) {
          if (!fc.isToken) grave[side].unshift(fc.card);
          killed++;
          return false;
        }
        return true;
      });
    }
    notes.push(`13 dmg wiped ${killed} creatures`);
  } else if (/destroy all.*creatures/i.test(effLow)) {
    let killed = 0;
    for (const side of ['p1', 'p2'] as const) {
      field[side] = field[side].filter((fc) => {
        if (isMtgCreatureCard(fc.card) && !hasMtgKeyword(fc, 'indestructible', state, side)) {
          if (!fc.isToken) grave[side].unshift(fc.card);
          killed++;
          return false;
        }
        return true;
      });
    }
    notes.push(`board wipe (${killed})`);
  } else if (nameLow === 'swords to plowshares' || nameLow === 'path to exile' || /exile target creature/i.test(effLow)) {
    const idx = pickOppTargetIdx((fc) => isMtgCreatureCard(fc.card));
    if (idx >= 0) {
      const [exiled] = field[opp].splice(idx, 1);
      const pwr = Math.max(0, (toNum(exiled.card.stats.power) ?? 0) + (exiled.counters ?? 0));
      if (nameLow === 'swords to plowshares' && pwr > 0) {
        lifeChanges.push({ player: opp, delta: pwr });
        notes.push(`exiled ${exiled.card.name} (+${pwr} life to opp)`);
      } else {
        notes.push(`exiled ${exiled.card.name}`);
      }
    }
  } else if (nameLow === 'beast within') {
    const idx = pickOppTargetIdx(() => true);
    if (idx >= 0) {
      const target = field[opp][idx];
      if (!hasMtgKeyword(target, 'indestructible', state, opp)) {
        field[opp].splice(idx, 1);
        if (!target.isToken) grave[opp].unshift(target.card);
        field[opp].push(makeMtgTokenFieldCard(opp, { name: 'Beast Token', type: 'Creature — Beast', power: 3, toughness: 3, color: '#22C55E', turn }));
        notes.push(`destroyed ${target.card.name} -> opp got 3/3 Beast`);
      }
    }
  } else if (nameLow === 'fatal push') {
    const maxMv = state.permanentLeftThisTurn?.[actor] ? 4 : 2;
    const idx = pickOppTargetIdx((fc) => isMtgCreatureCard(fc.card) && parseMtgManaCost(fc.card.stats.manaCost).cmc <= maxMv);
    if (idx >= 0 && !hasMtgKeyword(field[opp][idx], 'indestructible', state, opp)) {
      const [rem] = field[opp].splice(idx, 1);
      if (!rem.isToken) grave[opp].unshift(rem.card);
      notes.push(`destroyed ${rem.card.name}`);
    } else {
      return {
        next: state,
        lifeChanges: [],
        summary: `Fatal Push: No enemy creature with mana value ${maxMv} or less.`,
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: `NO TARGET WITH MANA VALUE ≤ ${maxMv}`,
      };
    }
  } else if (nameLow === 'go for the throat') {
    const idx = pickOppTargetIdx((fc) => isMtgCreatureCard(fc.card) && !isMtgArtifactCard(fc.card));
    if (idx >= 0 && !hasMtgKeyword(field[opp][idx], 'indestructible', state, opp)) {
      const [rem] = field[opp].splice(idx, 1);
      if (!rem.isToken) grave[opp].unshift(rem.card);
      notes.push(`destroyed ${rem.card.name}`);
    }
  } else if (nameLow === 'vandalblast') {
    const idx = pickOppTargetIdx((fc) => isMtgArtifactCard(fc.card));
    if (idx >= 0 && !hasMtgKeyword(field[opp][idx], 'indestructible', state, opp)) {
      const [rem] = field[opp].splice(idx, 1);
      if (!rem.isToken) grave[opp].unshift(rem.card);
      notes.push(`destroyed ${rem.card.name}`);
    }
  } else if (/destroy target (?:creature|permanent|nonland)/i.test(effLow) || /exile target nonland/i.test(effLow)) {
    const idx = pickOppTargetIdx((fc) => (effLow.includes('nonland') ? !isMtgLandCard(fc.card) : true));
    if (idx >= 0) {
      const target = field[opp][idx];
      const isExile = /exile/i.test(effLow);
      if (isExile || !hasMtgKeyword(target, 'indestructible', state, opp)) {
        field[opp].splice(idx, 1);
        if (!isExile && !target.isToken) grave[opp].unshift(target.card);
        notes.push(`${isExile ? 'exiled' : 'destroyed'} ${target.card.name}`);
      }
      if (/lose 3 life/i.test(effLow)) lifeChanges.push({ player: actor, delta: -3 });
    }
  } else if (nameLow === 'chaos warp') {
    const idx = pickOppTargetIdx(() => true);
    if (idx >= 0) {
      const [rem] = field[opp].splice(idx, 1);
      notes.push(`shuffled ${rem.card.name} away`);
    }
  } else {
    const dmgMatch = effLow.match(/deals?\s+(\d+)\s+damage/);
    if (dmgMatch) {
      const amt = Number(dmgMatch[1]);
      if (amt > 0) {
        if (ctx.targetInstanceId) {
          const idx = field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId);
          if (idx >= 0) {
            applyDamageToCreature(opp, idx, amt);
          } else {
            lifeChanges.push({ player: opp, delta: -amt });
            notes.push(`${opp.toUpperCase()} -${amt}`);
          }
        } else {
          lifeChanges.push({ player: opp, delta: -amt });
          notes.push(`${opp.toUpperCase()} -${amt}`);
        }
      }
    }
  }

  // Ramp spells (Cultivate, Kodama's Reach, Rampant Growth, Farseek, Nature's Lore, Three Visits, Skyshroud Claim)
  if (/search your library for.*(?:basic land|forest|plains|island|swamp|mountain)/i.test(effLow)) {
    const twoLands = /up to two/i.test(effLow);
    const oneToHand = /other into your hand/i.test(effLow);
    searchDeck = {
      maxCount: twoLands ? 2 : 1,
      label: 'Land',
      destination: 'battlefield-tapped',
      secondToHand: twoLands && oneToHand,
      filter: (c) => isMtgLandCard(c),
    };
    notes.push(twoLands ? 'ramped 2 Lands' : 'ramped 1 Land');
  }

  const healMatch = effLow.match(/(?:you gain|gain)\s+(\d+)\s+life/);
  if (healMatch) {
    const amt = Number(healMatch[1]);
    if (amt > 0) {
      lifeChanges.push({ player: actor, delta: amt });
      notes.push(`+${amt} life`);
    }
  }

  if (drawCards === 0) {
    const drawMatch = effLow.match(/draw\s+(a|one|two|three|\d+)\s+card/);
    if (drawMatch) {
      const map: Record<string, number> = { a: 1, one: 1, two: 2, three: 3 };
      drawCards = map[drawMatch[1]] ?? Math.min(4, Number(drawMatch[1]) || 1);
      notes.push(`draw ${drawCards}`);
    }
  }

  // Experimental Augury: look at top 3, put 1 in hand, Proliferate
  if (nameLow === 'experimental augury' && drawCards === 0) {
    drawCards = 1;
    notes.push('draw 1');
  }

  grave[actor].unshift(card);

  let nextState: DuelState = {
    ...state,
    field,
    graveyard: grave,
    manaPool:
      manaBonus > 0
        ? {
            p1: (state.manaPool?.p1 ?? 0) + (actor === 'p1' ? manaBonus : 0),
            p2: (state.manaPool?.p2 ?? 0) + (actor === 'p2' ? manaBonus : 0),
          }
        : state.manaPool,
    permanentLeftThisTurn: permanentLeft
      ? {
          p1: Boolean(state.permanentLeftThisTurn?.p1) || actor === 'p1',
          p2: Boolean(state.permanentLeftThisTurn?.p2) || actor === 'p2',
        }
      : state.permanentLeftThisTurn,
    playerProtectedUntilTurn:
      nameLow === "teferi's protection"
        ? {
            p1: state.playerProtectedUntilTurn?.p1 ?? 0,
            p2: state.playerProtectedUntilTurn?.p2 ?? 0,
            [actor]: turn + 1,
          }
        : state.playerProtectedUntilTurn,
    phase: 'ACTIVATED',
    spotlight: { card, owner: actor, label: 'CAST', expiresAt: Date.now() + 2100 },
    lastEvent: '',
  };

  if (/\bproliferate\b/i.test(effLow)) {
    const prol = applyMtgProliferate(nextState, actor, 1);
    nextState = prol.next;
    notes.push(`Proliferated (${prol.bumped})`);
  }

  const summary = `${actor.toUpperCase()} cast ${card.name}${notes.length ? ` (${notes.join(', ')})` : ''} -> GY`;
  nextState.lastEvent = summary;
  return {
    next: nextState,
    lifeChanges,
    summary,
    callout: notes.length > 0 ? `${card.name.slice(0, 14).toUpperCase()} · ${notes[0].toUpperCase()}` : `CAST ${card.name.slice(0, 16).toUpperCase()} → GY`,
    calloutColor: '#38BDF8',
    drawCards: drawCards > 0 ? drawCards : undefined,
    discardHandIndices,
    returnToOppHand,
    discardOppHandIndices,
    searchDeck,
    sendSourceToGraveyard: true,
    unrespondable: nameLow === 'supreme verdict',
  };
}

/**
 * Resolves Pokémon Trainer Cards (Supporters w/ 1/turn limit, Items, Tools) cleanly!
 */
export function resolvePokemonTrainerEffect(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
  ctx: CardEffectContext = {},
): CardEffectResolution {
  const opp = oppOf(actor);
  const nameLow = card.name.trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();
  const subtype = getPokemonTrainerSubtype(card);
  const hand = ctx.hand ?? [];
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const notes: string[] = [];
  let drawCards = 0;
  let discardHandFirst = false;
  let discardHandIndices: number[] | undefined;
  let returnToDeckCards: ActiveCard[] | undefined;
  let returnToHandCards: ActiveCard[] | undefined;
  let searchDeck: DeckSearchInstruction | undefined;

  // Enforce 1 Supporter per turn!
  if (subtype === 'supporter' && !state.casualMode && state.supporterPlayedThisTurn?.[actor]) {
    return {
      next: state,
      lifeChanges: [],
      summary: `Already played a Supporter card this turn (${card.name} blocked).`,
      sendSourceToGraveyard: false,
      blocked: true,
      blockReason: '1 SUPPORTER PER TURN LIMIT',
    };
  }

  // Interactive Target Picker when Trainer has 2+ valid targets
  if (!ctx.targetInstanceId && !ctx.modeId) {
    const req = getPokemonTrainerTargetRequest(card, state, actor, hand);
    if (req) {
      return {
        next: state,
        lifeChanges: [],
        summary: `Select a target for ${card.name}.`,
        sendSourceToGraveyard: false,
        blocked: true,
        needsTarget: req,
      };
    }
  }

  if (
    nameLow.includes('professor oak') ||
    nameLow.includes("professor's research") ||
    /discard your hand.*draw 7/i.test(effLow)
  ) {
    discardHandFirst = true;
    drawCards = 7;
    notes.push('discard hand, draw 7');
  } else if (nameLow === 'switch' || /switch your active pokémon with 1 of your benched/i.test(effLow)) {
    const curActive = field[actor].find((fc) => fc.zone === 'active');
    const nextBench =
      (ctx.targetInstanceId
        ? field[actor].find((fc) => fc.instanceId === ctx.targetInstanceId && fc.zone === 'bench')
        : undefined) ?? field[actor].find((fc) => fc.zone === 'bench');
    if (!nextBench) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Switch requires at least 1 Benched Pokémon.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NO BENCHED POKÉMON TO SWITCH IN',
      };
    }
    if (curActive) {
      curActive.zone = 'bench';
      curActive.statusCondition = null;
    }
    nextBench.zone = 'active';
    notes.push(`switched in ${nextBench.card.name}`);
  } else if (nameLow === 'counter catcher' || nameLow.includes("boss's orders") || /switch (?:in )?1 of your opponent's benched/i.test(effLow)) {
    if (nameLow === 'counter catcher' && (state.life[actor] ?? 6) <= (state.life[opp] ?? 6)) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Counter Catcher only works when you have MORE Prize cards remaining than your opponent.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'ONLY USABLE WHEN BEHIND IN PRIZES',
      };
    }
    const oppActive = field[opp].find((fc) => fc.zone === 'active');
    const oppBench =
      (ctx.targetInstanceId
        ? field[opp].find((fc) => fc.instanceId === ctx.targetInstanceId && fc.zone === 'bench')
        : undefined) ?? field[opp].find((fc) => fc.zone === 'bench');
    if (!oppBench) {
      return {
        next: state,
        lifeChanges: [],
        summary: `${card.name}: Opponent has no Benched Pokémon.`,
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'OPPONENT HAS NO BENCHED POKÉMON',
      };
    }
    if (oppActive) oppActive.zone = 'bench';
    oppBench.zone = 'active';
    notes.push(`pulled ${oppBench.card.name} to Active`);
  } else if (nameLow === 'rare candy') {
    let targetFc: FieldCard | undefined;
    let evoIdx = -1;
    if (ctx.modeId && ctx.modeId.includes('::')) {
      const [instId, idxStr] = ctx.modeId.split('::');
      targetFc = field[actor].find((fc) => fc.instanceId === instId);
      evoIdx = Number(idxStr);
    } else {
      for (const fc of field[actor]) {
        if (getPokemonStageRank(fc.card) !== 0) continue;
        const idx = hand.findIndex(
          (hc, i) =>
            i !== ctx.sourceHandIndex &&
            getPokemonStageRank(hc) === 2 &&
            canPokemonEvolve(fc, hc, state, { viaRareCandy: true }).ok,
        );
        if (idx >= 0) {
          targetFc = fc;
          evoIdx = idx;
          break;
        }
      }
    }
    if (!targetFc || evoIdx < 0 || !hand[evoIdx]) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Rare Candy needs a Basic Pokémon (in play 1+ turn) and its matching Stage 2 in hand.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS READY BASIC + MATCHING STAGE 2 IN HAND',
      };
    }
    const stage2 = hand[evoIdx];
    const prevName = targetFc.card.name;
    targetFc.card = { ...stage2, damageTaken: targetFc.damageTaken ?? 0 };
    targetFc.statusCondition = null;
    targetFc.summonedOnTurn = state.turnNumber ?? 1;
    discardHandIndices = [evoIdx];
    notes.push(`${prevName} → ${stage2.name}!`);
    // Charizard ex Infernal Reign on evolve!
    if (stage2.name.trim().toLowerCase() === 'charizard ex') {
      searchDeck = {
        maxCount: 3,
        label: 'Fire Energy (Infernal Reign)',
        destination: 'attach-active',
        filter: (c) => isPkmnEnergyCard(c) && /fire/i.test(`${c.name} ${c.effect ?? ''}`),
      };
      notes.push('Infernal Reign (+3 Fire ⚡)');
    }
  } else if (nameLow === 'ultra ball') {
    const others = hand.map((_, i) => i).filter((i) => i !== ctx.sourceHandIndex);
    if (others.length < 2) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Ultra Ball requires discarding 2 other cards from hand.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS 2 OTHER CARDS TO DISCARD',
      };
    }
    discardHandIndices = others.slice(0, 2);
    for (const i of discardHandIndices) grave[actor].unshift(hand[i]);
    searchDeck = {
      maxCount: 1,
      label: 'Pokémon',
      destination: 'hand',
      filter: (c) => !isPkmnEnergyCard(c) && !isPkmnTrainerCard(c),
    };
    notes.push('discarded 2, searched Pokémon');
  } else if (nameLow === 'nest ball') {
    const benchCount = field[actor].filter((fc) => fc.zone === 'bench').length;
    if (benchCount >= 5) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Bench is full (5/5) — cannot play Nest Ball.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'BENCH FULL (5/5)',
      };
    }
    searchDeck = {
      maxCount: 1,
      label: 'Basic Pokémon → Bench',
      destination: 'bench',
      filter: (c) => !isPkmnEnergyCard(c) && !isPkmnTrainerCard(c) && !isPkmnEvolutionCard(c),
    };
    notes.push('Basic Pokémon → Bench');
  } else if (nameLow === 'bravery charm') {
    const basics = field[actor].filter((fc) => getPokemonStageRank(fc.card) === 0);
    if (basics.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Bravery Charm must be attached to a Basic Pokémon.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS A BASIC POKÉMON IN PLAY',
      };
    }
    const target = basics.find((fc) => fc.instanceId === ctx.targetInstanceId) ?? basics[0];
    target.hpMod = (target.hpMod ?? 0) + 50;
    notes.push(`${target.card.name} +50 HP (${getPokemonMaxHp(target)} max)`);
  } else if (nameLow === 'super rod') {
    const recovered: ActiveCard[] = [];
    const kept: ActiveCard[] = [];
    for (const c of grave[actor]) {
      if (recovered.length < 3 && (!isPkmnTrainerCard(c))) {
        recovered.push(c);
      } else {
        kept.push(c);
      }
    }
    if (recovered.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Super Rod: No Pokémon or Energy in your Discard Pile.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NO POKÉMON OR ENERGY IN DISCARD',
      };
    }
    grave[actor] = kept;
    returnToDeckCards = recovered;
    notes.push(`shuffled ${recovered.length} cards to Deck`);
  } else if (nameLow === 'superior energy retrieval') {
    const others = hand.map((_, i) => i).filter((i) => i !== ctx.sourceHandIndex);
    if (others.length < 2) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Superior Energy Retrieval requires discarding 2 other cards.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NEEDS 2 OTHER CARDS TO DISCARD',
      };
    }
    const energies: ActiveCard[] = [];
    const kept: ActiveCard[] = [];
    for (const c of grave[actor]) {
      if (energies.length < 4 && isPkmnEnergyCard(c)) energies.push(c);
      else kept.push(c);
    }
    if (energies.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'No Basic Energy in your Discard Pile.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'NO ENERGY IN DISCARD PILE',
      };
    }
    discardHandIndices = others.slice(0, 2);
    for (const i of discardHandIndices) kept.unshift(hand[i]);
    grave[actor] = kept;
    returnToHandCards = energies;
    notes.push(`recovered ${energies.length} Energy`);
  } else if (nameLow === 'arven') {
    searchDeck = {
      maxCount: 2,
      label: 'Item + Tool',
      destination: 'hand',
      filter: (c) => isPkmnTrainerCard(c) && getPokemonTrainerSubtype(c) !== 'supporter',
    };
    notes.push('searched Item & Tool');
  } else if (nameLow === 'irida') {
    searchDeck = {
      maxCount: 2,
      label: 'Water Pokémon + Item',
      destination: 'hand',
      filter: (c) =>
        (/water/i.test(String(c.stats.types ?? '')) && !isPkmnEnergyCard(c) && !isPkmnTrainerCard(c)) ||
        (isPkmnTrainerCard(c) && getPokemonTrainerSubtype(c) === 'item'),
    };
    notes.push('searched Water Pokémon & Item');
  } else if (nameLow === 'iono') {
    discardHandFirst = true;
    drawCards = Math.max(1, state.life[actor] ?? 4);
    notes.push(`refresh hand -> draw ${drawCards}`);
  } else if (/search your deck for.*basic pokémon/i.test(effLow)) {
    searchDeck = {
      maxCount: /up to 2/i.test(effLow) ? 2 : 1,
      label: 'Basic Pokémon',
      destination: 'hand',
      filter: (c) => !isPkmnEnergyCard(c) && !isPkmnTrainerCard(c) && !isPkmnEvolutionCard(c),
    };
    notes.push('searched Basic Pokémon');
  } else if (/search your deck for.*pokémon/i.test(effLow)) {
    searchDeck = {
      maxCount: 1,
      label: 'Pokémon',
      destination: 'hand',
      filter: (c) => !isPkmnEnergyCard(c) && !isPkmnTrainerCard(c),
    };
    notes.push('searched Pokémon');
  } else {
    const drawMatch = effLow.match(/draw\s+(\d+)\s+card/);
    if (drawMatch) {
      drawCards = Math.min(7, Math.max(1, Number(drawMatch[1])));
      notes.push(`draw ${drawCards}`);
    }
  }

  if (subtype !== 'tool') {
    grave[actor].unshift(card);
  }
  const supporterUsed = subtype === 'supporter';
  const nextSupporter = supporterUsed
    ? {
        p1: Boolean(state.supporterPlayedThisTurn?.p1) || actor === 'p1',
        p2: Boolean(state.supporterPlayedThisTurn?.p2) || actor === 'p2',
      }
    : state.supporterPlayedThisTurn;

  const summary = `${actor.toUpperCase()} played ${supporterUsed ? 'Supporter' : subtype === 'tool' ? 'Tool' : 'Item'} ${card.name}${notes.length ? ` (${notes.join(', ')})` : ''}`;
  return {
    next: {
      ...state,
      field,
      graveyard: grave,
      supporterPlayedThisTurn: nextSupporter,
      phase: 'ACTIVATED',
      spotlight: { card, owner: actor, label: supporterUsed ? 'SUPPORTER' : 'TRAINER', expiresAt: Date.now() + 2000 },
      lastEvent: summary,
    },
    lifeChanges: [],
    summary,
    callout: notes.length > 0 ? `${card.name.slice(0, 14).toUpperCase()} · ${notes[0].toUpperCase()}` : `${card.name.slice(0, 16).toUpperCase()} → DISCARD`,
    calloutColor: supporterUsed ? '#FACC15' : '#38BDF8',
    drawCards: drawCards > 0 ? drawCards : undefined,
    discardHandFirst,
    discardHandIndices,
    returnToDeckCards,
    returnToHandCards,
    searchDeck,
    sendSourceToGraveyard: subtype !== 'tool',
    supporterUsed,
  };
}

/**
 * Resolves Homebrew / Custom Game Spell cards (Overclock Surge, Phase Shift,
 * Void Siphon, Core Overdrive) with interactive targeting!
 */
export function resolveHomebrewSpellEffect(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
  ctx: CardEffectContext = {},
): CardEffectResolution {
  const opp = oppOf(actor);
  const nameLow = card.name.trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const notes: string[] = [];
  let drawCards = 0;

  if (!ctx.targetInstanceId && !ctx.targetPlayer) {
    const req = getHomebrewSpellTargetRequest(card, state, actor);
    if (req) {
      return {
        next: state,
        lifeChanges: [],
        summary: `Select a target for ${card.name}.`,
        sendSourceToGraveyard: false,
        blocked: true,
        needsTarget: req,
      };
    }
  }

  if (nameLow === 'overclock surge') {
    const myUnits = field[actor].filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);
    const target = myUnits.find((fc) => fc.instanceId === ctx.targetInstanceId) ?? myUnits[0];
    if (!target) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Overclock Surge requires a unit on your field.',
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'PLAY A UNIT FIRST',
      };
    }
    target.tempAtkMod = (target.tempAtkMod ?? 0) + 25;
    notes.push(`${target.card.name} +25 PWR this turn`);
  } else if (nameLow === 'phase shift') {
    const myUnits = field[actor].filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);
    const target = myUnits.find((fc) => fc.instanceId === ctx.targetInstanceId) ?? myUnits[0];
    if (target) {
      target.protectedUntilTurn = state.turnNumber ?? 1;
      notes.push(`${target.card.name} protected`);
    }
    drawCards = 1;
    notes.push('draw 1');
  } else if (nameLow === 'core overdrive') {
    if (ctx.targetInstanceId) {
      const idx = field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId);
      if (idx >= 0) {
        const victim = field[opp][idx];
        const shd = toNum(victim.card.stats.shield) ?? 20;
        if (30 >= shd && (victim.protectedUntilTurn ?? 0) < (state.turnNumber ?? 1)) {
          field[opp].splice(idx, 1);
          grave[opp].unshift(victim.card);
          notes.push(`destroyed ${victim.card.name}`);
        } else {
          victim.damageTaken = (victim.damageTaken ?? 0) + 30;
          notes.push(`${victim.card.name} -30`);
        }
      } else {
        lifeChanges.push({ player: opp, delta: -30 });
        notes.push(`${opp.toUpperCase()} -30 HP`);
      }
    } else {
      lifeChanges.push({ player: opp, delta: -30 });
      notes.push(`${opp.toUpperCase()} -30 HP`);
    }
  } else {
    const drainMatch = effLow.match(/drain\s+(\d+)\s+life/);
    if (drainMatch) {
      const amt = Number(drainMatch[1]);
      lifeChanges.push({ player: opp, delta: -amt });
      lifeChanges.push({ player: actor, delta: amt });
      notes.push(`drain ${amt} HP`);
    } else {
      const dmgMatch = effLow.match(/deal\s+(\d+).*damage/);
      if (dmgMatch) {
        const amt = Number(dmgMatch[1]);
        lifeChanges.push({ player: opp, delta: -amt });
        notes.push(`-${amt} HP`);
      }
    }

    const buffMatch = effLow.match(/gains?\s+\+?(\d+)\s+power/);
    if (buffMatch) {
      const boost = Number(buffMatch[1]);
      const myUnit = field[actor].find((fc) => fc.zone !== 'spell-trap');
      if (myUnit) {
        myUnit.tempAtkMod = (myUnit.tempAtkMod ?? 0) + boost;
        notes.push(`${myUnit.card.name} +${boost} PWR`);
      }
    }

    const drawMatch = effLow.match(/draw\s+(\d+)\s+card/);
    if (drawMatch) {
      drawCards = Math.min(3, Number(drawMatch[1]) || 1);
      notes.push(`draw ${drawCards}`);
    }
  }

  grave[actor].unshift(card);
  const summary = `${card.name} cast${notes.length ? ` (${notes.join(', ')})` : ''} -> GY`;
  return {
    next: {
      ...state,
      field,
      graveyard: grave,
      phase: 'ACTIVATED',
      spotlight: { card, owner: actor, label: 'SPELL', expiresAt: Date.now() + 2000 },
      lastEvent: summary,
    },
    lifeChanges,
    summary,
    callout: notes.length > 0 ? `${card.name.slice(0, 14).toUpperCase()} · ${notes[0].toUpperCase()}` : `${card.name.toUpperCase()} → GY`,
    calloutColor: '#A855F7',
    drawCards: drawCards > 0 ? drawCards : undefined,
    sendSourceToGraveyard: true,
  };
}

/**
 * Resolves Homebrew Counter Traps (Mirror Ward reflects attack back; Gravity Well cancels & -20 PWR).
 */
export function resolveHomebrewCounterEffect(
  state: DuelState,
  responder: PlayerId,
  counterFc: FieldCard,
  attackingInstanceId?: string,
): CardEffectResolution {
  const attacker = oppOf(responder);
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const nm = counterFc.card.name.trim().toLowerCase();
  const atkSlot = attackingInstanceId
    ? field[attacker].find((fc) => fc.instanceId === attackingInstanceId)
    : field[attacker][0];
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  field[responder] = field[responder].filter((fc) => fc.instanceId !== counterFc.instanceId);
  grave[responder].unshift(counterFc.card);

  if (nm === 'mirror ward' && atkSlot) {
    const pwr = (toNum(atkSlot.card.stats.power) ?? 20) + (atkSlot.atkMod ?? 0) + (atkSlot.tempAtkMod ?? 0);
    lifeChanges.push({ player: attacker, delta: -pwr });
    atkSlot.hasAttackedThisTurn = true;
    const summary = `MIRROR WARD reflected ${atkSlot.card.name}'s ${pwr} PWR straight back at ${attacker.toUpperCase()}!`;
    return {
      next: { ...state, field, graveyard: grave, phase: 'ACTIVATED', lastEvent: summary },
      lifeChanges,
      summary,
      callout: `MIRROR WARD · REFLECTED -${pwr} HP!`,
      calloutColor: '#A855F7',
      sendSourceToGraveyard: true,
      cancelIncomingAttack: true,
    };
  }

  if (nm === 'gravity well' && atkSlot) {
    atkSlot.atkMod = (atkSlot.atkMod ?? 0) - 20;
    atkSlot.hasAttackedThisTurn = true;
    const summary = `GRAVITY WELL canceled ${atkSlot.card.name}'s attack & reduced its Power by 20!`;
    return {
      next: { ...state, field, graveyard: grave, phase: 'ACTIVATED', lastEvent: summary },
      lifeChanges: [],
      summary,
      callout: `GRAVITY WELL · -20 PWR!`,
      calloutColor: '#38BDF8',
      sendSourceToGraveyard: true,
      cancelIncomingAttack: true,
    };
  }

  const summary = `${counterFc.card.name} countered the incoming attack!`;
  return {
    next: { ...state, field, graveyard: grave, phase: 'ACTIVATED', lastEvent: summary },
    lifeChanges: [],
    summary,
    callout: `${counterFc.card.name.toUpperCase()} COUNTERED!`,
    calloutColor: '#A855F7',
    sendSourceToGraveyard: true,
    cancelIncomingAttack: true,
  };
}

/**
 * Checks whether a card entering the field triggers an automatic On-Summon / ETB / Landfall bonus
 * across Yu-Gi-Oh!, Magic: The Gathering, Pokémon, and Homebrew!
 */
export function resolveOnPlayBonus(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  placed: FieldCard,
  opts?: { xValue?: number },
): {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  drawCards?: number;
  searchDeck?: DeckSearchInstruction;
  returnToHandCards?: ActiveCard[];
  note?: string;
} {
  const opp = oppOf(actor);
  const nameLow = placed.card.name.trim().toLowerCase();
  const effLow = (placed.card.effect ?? '').toLowerCase();
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  if (game.id === 'yugioh' && !placed.faceDown) {
    const field = cloneField(state);
    const grave = cloneGrave(state);
    const extraNotes: string[] = [];
    let drawCards = 0;
    let searchDeck: DeckSearchInstruction | undefined;

    // Continuous Spell triggers already on board!
    if (
      nameLow === 'dark magician' &&
      field[actor].some((fc) => !fc.faceDown && fc.card.name.trim().toLowerCase() === 'dark magical circle')
    ) {
      const targetIdx = field[opp].findIndex((fc) => !isYgoMonsterUntargetable(fc, opp, state));
      if (targetIdx >= 0) {
        const [ban] = field[opp].splice(targetIdx, 1);
        extraNotes.push(`Circle banished ${ban.card.name}`);
      }
    }
    if (
      /\bnormal\b/i.test(placed.card.type ?? '') &&
      field[actor].some((fc) => !fc.faceDown && fc.card.name.trim().toLowerCase() === 'piercing the darkness')
    ) {
      drawCards += 1;
      extraNotes.push('Piercing drew 1');
    }

    if (nameLow === "magician's rod") {
      searchDeck = {
        maxCount: 1,
        label: 'Dark Magician Spell/Trap',
        destination: 'hand',
        filter: (c) => !isYgoMonsterCard(c) && /dark magician/i.test(`${c.name} ${c.effect ?? ''}`),
      };
      extraNotes.push("Magician's Rod searched");
    } else if (nameLow === 'apprentice illusion magician') {
      searchDeck = {
        maxCount: 1,
        label: 'Dark Magician',
        destination: 'hand',
        filter: (c) => c.name.trim().toLowerCase() === 'dark magician',
      };
      extraNotes.push('searched Dark Magician');
    } else if (nameLow === 'aluber the jester of despia') {
      searchDeck = {
        maxCount: 1,
        label: 'Branded Spell/Trap',
        destination: 'hand',
        filter: (c) => !isYgoMonsterCard(c) && /branded/i.test(c.name),
      };
      extraNotes.push('Aluber searched Branded S/T');
    } else if (nameLow === 'guiding quem, the virtuous') {
      searchDeck = {
        maxCount: 1,
        label: 'Albaz card -> GY',
        destination: 'graveyard',
        filter: (c) => /fallen of albaz/i.test(`${c.name} ${c.effect ?? ''}`),
      };
      extraNotes.push('Quem milled Albaz card');
    } else if (nameLow === 'sage with eyes of blue') {
      searchDeck = {
        maxCount: 1,
        label: 'Lv1 LIGHT Tuner',
        destination: 'hand',
        filter: (c) =>
          isYgoMonsterCard(c) &&
          (toNum(c.stats.level) ?? 0) === 1 &&
          c.name.toLowerCase() !== 'sage with eyes of blue',
      };
      extraNotes.push('Sage searched Lv1 Tuner');
    } else if (nameLow === 'dragon spirit of white') {
      const stIdx = field[opp].findIndex((fc) => fc.zone === 'spell-trap');
      if (stIdx >= 0) {
        const [removed] = field[opp].splice(stIdx, 1);
        extraNotes.push(`Dragon Spirit banished ${removed.card.name}`);
      }
    } else if (nameLow === 'bystial magnamhut') {
      // Banish 1 LIGHT/DARK from either GY if present!
      for (const side of [opp, actor] as const) {
        const idx = grave[side].findIndex((c) => /^(light|dark)$/i.test(String(c.stats.attribute ?? '')));
        if (idx >= 0) {
          const [b] = grave[side].splice(idx, 1);
          extraNotes.push(`banished ${b.name}`);
          break;
        }
      }
    }

    return {
      next: { ...state, field, graveyard: grave },
      lifeChanges,
      drawCards: drawCards > 0 ? drawCards : undefined,
      searchDeck,
      note: extraNotes.length > 0 ? extraNotes.join(' · ') : undefined,
    };
  }

  if (game.id === 'mtg') {
    let cur = state;
    const field = cloneField(state);
    const grave = cloneGrave(state);
    const slot = field[actor].find((fc) => fc.instanceId === placed.instanceId);
    const notes: string[] = [];
    let drawCards = 0;
    let searchDeck: DeckSearchInstruction | undefined;
    let returnToHandCards: ActiveCard[] | undefined;
    const turn = state.turnNumber ?? 1;

    // Reliquary Tower: removes maximum hand size!
    if (nameLow === 'reliquary tower') {
      cur = {
        ...cur,
        handLimitDisabled: {
          p1: Boolean(cur.handLimitDisabled?.p1) || actor === 'p1',
          p2: Boolean(cur.handLimitDisabled?.p2) || actor === 'p2',
        },
      };
      notes.push('No max hand size');
    }

    // Planeswalker starting loyalty counters
    if (slot && isMtgPlaneswalkerCard(placed.card)) {
      slot.loyalty = nameLow.includes('vraska') ? 6 : 4;
      notes.push(`Loyalty ${slot.loyalty}`);
    }

    // X-counter permanents (Walking Ballista, Hangarback Walker, Astral Cornucopia)
    if (slot && opts?.xValue && opts.xValue > 0 && /enters with x .* counter/i.test(effLow)) {
      const cnt = computeMtgCounterAmount(cur, actor, opts.xValue, isMtgCreatureCard(placed.card));
      slot.counters = (slot.counters ?? 0) + cnt;
      notes.push(`+${cnt} counters (X=${opts.xValue})`);
    }

    // Fixed entering +1/+1 counters (Kalonian Hydra = 4, Reyhan = 3)
    const enterCounters = effLow.match(/enters with (one|two|three|four|five|\d+) \+1\/\+1 counter/);
    if (slot && enterCounters) {
      const wordMap: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
      const rawCount = wordMap[enterCounters[1]] ?? (Number(enterCounters[1]) || 0);
      if (rawCount > 0) {
        const cnt = computeMtgCounterAmount(cur, actor, rawCount, true);
        slot.counters = (slot.counters ?? 0) + cnt;
        notes.push(`+${cnt}/+${cnt}`);
      }
    }

    // Taplands (Path of Ancestry, The World Tree, Triomes) — excluding Shock Lands & Checklands when met
    if (slot && /this land enters tapped/i.test(effLow)) {
      const isCheckland = /unless you control a/i.test(effLow);
      let untappedOk = false;
      if (isCheckland) {
        const myLands = field[actor].filter((fc) => fc.instanceId !== slot.instanceId && isMtgLandCard(fc.card));
        untappedOk = myLands.some((l) => /plains|island|swamp|mountain|forest/i.test(`${l.card.type ?? ''} ${l.card.name}`));
      }
      if (!untappedOk) slot.tapped = true;
    }

    // Landfall triggers (Evolution Sage -> Proliferate!)
    if (isMtgLandCard(placed.card)) {
      const sageCount = field[actor].filter((fc) => fc.card.name.toLowerCase() === 'evolution sage').length;
      if (sageCount > 0) {
        const prol = applyMtgProliferate({ ...cur, field }, actor, sageCount);
        cur = prol.next;
        if (prol.bumped > 0) notes.push(`Landfall Proliferate (${prol.bumped})`);
      }
      return { next: { ...cur, field: cur.field ?? field, graveyard: grave }, lifeChanges, note: notes.join(' · ') || undefined };
    }

    // Creature ETB triggers & Board Enchantment/Lord triggers!
    if (slot && isMtgCreatureCard(placed.card)) {
      const tLow = `${placed.card.type ?? ''} ${placed.card.stats.typeLine ?? ''}`.toLowerCase();
      const isDragon = /\bdragon\b/.test(tLow);
      const isAngel = /\bangel\b/.test(tLow);
      const isGoblin = /\bgoblin\b/.test(tLow);

      // Giada: other Angels enter with +1/+1 counters = Angel count
      if (isAngel) {
        const giada = field[actor].some((fc) => fc.instanceId !== slot.instanceId && fc.card.name.toLowerCase() === 'giada, font of hope');
        if (giada) {
          const otherAngels = field[actor].filter((fc) => fc.instanceId !== slot.instanceId && /\bangel\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`)).length;
          if (otherAngels > 0) {
            slot.counters = (slot.counters ?? 0) + computeMtgCounterAmount(cur, actor, otherAngels, true);
            notes.push(`Giada +${otherAngels}/+${otherAngels}`);
          }
        }
      }

      // Master Biomancer: other creatures enter with counters = Biomancer's power
      const biomancer = field[actor].find((fc) => fc.instanceId !== slot.instanceId && fc.card.name.toLowerCase() === 'master biomancer');
      if (biomancer) {
        const bioPow = (toNum(biomancer.card.stats.power) ?? 2) + (biomancer.counters ?? 0);
        if (bioPow > 0) {
          slot.counters = (slot.counters ?? 0) + computeMtgCounterAmount(cur, actor, bioPow, true);
          notes.push(`Biomancer +${bioPow}/+${bioPow}`);
        }
      }

      // Rhythm of the Wild: nontoken creature gets +1/+1 counter (Riot)
      if (!slot.isToken && field[actor].some((fc) => fc.card.name.toLowerCase() === 'rhythm of the wild')) {
        slot.counters = (slot.counters ?? 0) + computeMtgCounterAmount(cur, actor, 1, true);
        notes.push('Riot +1/+1');
      }

      // The Great Henge: +1/+1 counter + draw 1 on nontoken creature ETB!
      if (!slot.isToken && field[actor].some((fc) => fc.card.name.toLowerCase() === 'the great henge')) {
        slot.counters = (slot.counters ?? 0) + computeMtgCounterAmount(cur, actor, 1, true);
        drawCards += 1;
        notes.push('Great Henge +1/+1 & draw');
      }

      // Cathars' Crusade: +1/+1 counter on EVERY creature you control!
      if (field[actor].some((fc) => fc.card.name.toLowerCase() === "cathars' crusade")) {
        const add = computeMtgCounterAmount(cur, actor, 1, true);
        for (const fc of field[actor]) {
          if (isMtgCreatureCard(fc.card)) fc.counters = (fc.counters ?? 0) + add;
        }
        notes.push("Cathars' Crusade +1/+1 all");
      }

      const myPow = (toNum(placed.card.stats.power) ?? 0) + (slot.counters ?? 0);

      // Draw triggers (Garruk's Uprising, Temur Ascendancy, Elemental Bond, Kindred Discovery)
      if (myPow >= 4 && field[actor].some((fc) => fc.card.name.toLowerCase() === "garruk's uprising" || fc.card.name.toLowerCase() === 'temur ascendancy')) {
        drawCards += 1;
        notes.push('ETB draw 1');
      } else if (myPow >= 3 && field[actor].some((fc) => fc.card.name.toLowerCase() === 'elemental bond')) {
        drawCards += 1;
        notes.push('Elemental Bond draw 1');
      }

      // Evolve (Fathom Mage / Gyre Sage)
      for (const ally of field[actor]) {
        if (ally.instanceId === slot.instanceId) continue;
        const anm = ally.card.name.toLowerCase();
        if (anm === 'fathom mage' || anm === 'gyre sage') {
          const aPow = (toNum(ally.card.stats.power) ?? 1) + (ally.counters ?? 0);
          const aTgh = (toNum(ally.card.stats.toughness) ?? 1) + (ally.counters ?? 0);
          const myTgh = (toNum(placed.card.stats.toughness) ?? 0) + (slot.counters ?? 0);
          if (myPow > aPow || myTgh > aTgh) {
            ally.counters = (ally.counters ?? 0) + computeMtgCounterAmount(cur, actor, 1, true);
            if (anm === 'fathom mage') drawCards += 1;
            notes.push(`${ally.card.name} Evolved`);
          }
        }
      }

      // Direct ETB ping triggers (Impact Tremors, Witty Roastmaster, Purphoros, Terror of the Peaks, Dragon Tempest, Scourge of Valkas)
      let etbPing = 0;
      for (const ally of field[actor]) {
        const anm = ally.card.name.toLowerCase();
        if (anm === 'impact tremors') etbPing += 1;
        if (anm === 'witty roastmaster' && ally.instanceId !== slot.instanceId) etbPing += 1;
        if (anm === 'purphoros, god of the forge' && ally.instanceId !== slot.instanceId) etbPing += 2;
        if (anm === 'terror of the peaks' && ally.instanceId !== slot.instanceId) etbPing += Math.max(0, myPow);
        if ((anm === 'dragon tempest' || anm === 'scourge of valkas') && isDragon) {
          const dragCnt = field[actor].filter((x) => /\bdragon\b/i.test(`${x.card.type ?? ''} ${x.card.stats.typeLine ?? ''}`)).length;
          etbPing += dragCnt;
        }
      }
      if (etbPing > 0) {
        lifeChanges.push({ player: opp, delta: -etbPing });
        notes.push(`ETB burn -${etbPing}`);
      }

      // Quest for the Goblin Lord counter
      if (isGoblin) {
        for (const q of field[actor]) {
          if (q.card.name.toLowerCase() === 'quest for the goblin lord') {
            q.counters = (q.counters ?? 0) + 1;
          }
        }
      }

      // Dragon token makers (Lathliss, Miirym)
      if (isDragon && !slot.isToken) {
        if (field[actor].some((fc) => fc.instanceId !== slot.instanceId && fc.card.name.toLowerCase() === 'lathliss, dragon queen')) {
          field[actor].push(makeMtgTokenFieldCard(actor, { name: 'Dragon Token', type: 'Creature — Dragon', power: 5, toughness: 5, effect: 'Flying', color: '#EF4444', turn }));
          notes.push('Lathliss 5/5 Dragon');
        }
        if (field[actor].some((fc) => fc.instanceId !== slot.instanceId && fc.card.name.toLowerCase() === 'miirym, sentinel wyrm')) {
          field[actor].push(makeMtgTokenFieldCard(actor, { name: `${placed.card.name} Copy`, type: placed.card.type ?? 'Creature — Dragon', power: toNum(placed.card.stats.power) ?? 4, toughness: toNum(placed.card.stats.toughness) ?? 4, effect: placed.card.effect, color: '#38BDF8', turn }));
          notes.push('Miirym copied Dragon!');
        }
      }

      // Specific Creature ETBs
      if (nameLow === 'tiamat') {
        searchDeck = {
          maxCount: 3,
          label: 'Dragons',
          destination: 'hand',
          filter: (c) => /\bdragon\b/i.test(`${c.type ?? ''} ${c.stats.typeLine ?? ''}`) && c.name.toLowerCase() !== 'tiamat',
        };
        notes.push('Tiamat searched Dragons');
      } else if (nameLow === 'goblin matron' || nameLow === 'goblin ringleader' || nameLow === 'muxus, goblin grandee') {
        searchDeck = {
          maxCount: nameLow === 'goblin matron' ? 1 : 2,
          label: 'Goblins',
          destination: 'hand',
          filter: (c) => /\bgoblin\b/i.test(`${c.type ?? ''} ${c.stats.typeLine ?? ''}`),
        };
        notes.push(`${placed.card.name} searched Goblins`);
      } else if (nameLow === 'goblin instigator' || nameLow === 'mogg war marshal' || nameLow === 'beetleback chief' || nameLow === 'siege-gang commander') {
        const cnt = nameLow === 'siege-gang commander' ? 3 : nameLow === 'beetleback chief' ? 2 : 1;
        for (let i = 0; i < cnt; i++) {
          field[actor].push(makeMtgTokenFieldCard(actor, { name: 'Goblin Token', type: 'Creature — Goblin', power: 1, toughness: 1, color: '#EF4444', turn }));
        }
        notes.push(`+${cnt} Goblin token${cnt > 1 ? 's' : ''}`);
      } else if (nameLow === 'deepglow skate') {
        for (const fc of field[actor]) {
          if ((fc.counters ?? 0) > 0) fc.counters = (fc.counters ?? 0) * 2;
        }
        notes.push('Doubled all +1/+1 counters!');
      } else if (nameLow === 'rishkar, peema renegade') {
        const add = computeMtgCounterAmount(cur, actor, 1, true);
        let bumped = 0;
        for (const fc of field[actor]) {
          if (isMtgCreatureCard(fc.card) && bumped < 2) {
            fc.counters = (fc.counters ?? 0) + add;
            bumped += 1;
          }
        }
        notes.push('Rishkar +1/+1 on 2');
      } else if (nameLow === 'eternal witness' && grave[actor].length > 0) {
        const [ret] = grave[actor].splice(0, 1);
        returnToHandCards = [ret];
        notes.push(`returned ${ret.name}`);
      } else if (nameLow === 'bladewing the risen') {
        const dIdx = grave[actor].findIndex((c) => /\bdragon\b/i.test(`${c.type ?? ''} ${c.stats.typeLine ?? ''}`));
        if (dIdx >= 0) {
          const [drag] = grave[actor].splice(dIdx, 1);
          field[actor].push({
            instanceId: `fc-${actor}-blade-${Date.now()}`,
            zone: 'battlefield',
            card: drag,
            position: 'attack',
            tapped: false,
            summonedOnTurn: turn,
            damageTaken: 0,
            counters: 0,
          });
          notes.push(`revived ${drag.name}`);
        }
      } else if (nameLow.startsWith('graveyard trespasser')) {
        const gyIdx = grave[opp].findIndex((c) => isMtgCreatureCard(c));
        if (gyIdx >= 0) {
          const [ex] = grave[opp].splice(gyIdx, 1);
          lifeChanges.push({ player: opp, delta: -1 });
          lifeChanges.push({ player: actor, delta: 1 });
          notes.push(`exiled ${ex.name} (drain 1)`);
        }
      }
    } else if (nameLow === "garruk's uprising") {
      if (field[actor].some((fc) => isMtgCreatureCard(fc.card) && (toNum(fc.card.stats.power) ?? 0) + (fc.counters ?? 0) >= 4)) {
        drawCards += 1;
        notes.push("Garruk's Uprising drew 1");
      }
    } else if (nameLow === 'contagion engine') {
      for (const fc of field[opp]) {
        if (isMtgCreatureCard(fc.card)) fc.defMod = (fc.defMod ?? 0) - 1;
      }
      notes.push('Opp creatures -1/-1');
    }

    return {
      next: { ...cur, field, graveyard: grave },
      lifeChanges,
      drawCards: drawCards > 0 ? drawCards : undefined,
      searchDeck,
      returnToHandCards,
      note: notes.length > 0 ? notes.join(' · ') : undefined,
    };
  }

  if (game.id !== 'yugioh' && game.id !== 'mtg' && game.id !== 'pokemon' && game.id !== 'playing-cards') {
    const zapMatch = effLow.match(/deal\s+(\d+)\s+bonus/);
    if (zapMatch) {
      const dmg = Number(zapMatch[1]);
      if (dmg > 0) lifeChanges.push({ player: opp, delta: -dmg });
    }
    const drawMatch = effLow.match(/draw\s+(\d+)\s+card/);
    const drawCards = drawMatch ? Math.min(2, Number(drawMatch[1]) || 0) : undefined;
    return {
      next: state,
      lifeChanges,
      drawCards: drawCards && drawCards > 0 ? drawCards : undefined,
      note: zapMatch ? `${placed.card.name} zapped -${zapMatch[1]} HP` : drawCards ? `drew ${drawCards}` : undefined,
    };
  }

  return { next: state, lifeChanges };
}

export { isHomebrewCounterCard };
