import type {
  ActiveCard,
  DuelState,
  FieldCard,
  GameConfig,
  PlayerId,
} from '../types.ts';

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
  destination: 'hand' | 'battlefield-tapped' | 'graveyard';
  secondToHand?: boolean;
  filter: (card: ActiveCard) => boolean;
}

export interface CardEffectContext {
  hand?: ActiveCard[];
  sourceHandIndex?: number;
  gyTarget?: { owner: PlayerId; graveIndex: number };
  targetInstanceId?: string;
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
  searchDeck?: DeckSearchInstruction;
  sendSourceToGraveyard: boolean;
  keepOnField?: boolean;
  blocked?: boolean;
  blockReason?: string;
  needsGyTarget?: {
    title: string;
    candidates: GyCandidate[];
  };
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

/**
 * Classifies any Yu-Gi-Oh! card accurately (even if offline/custom metadata is sparse).
 * Ensures Magic/Spell cards like Monster Reborn are NEVER misclassified as Monsters.
 */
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
  const typeLow = (card.type ?? '').toLowerCase();
  return /\b(spell|counter|action|instant|sorcery)\b/.test(typeLow);
}

/**
 * Standard End-Phase Hand Size Limits per game (null = unlimited).
 * Yu-Gi-Oh! starts with 5 cards and typically enforces a 5-card hand limit unless
 * an irregular card effect removes the limit.
 */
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
      reason: 'RITUAL MONSTER — REQUIRES RITUAL SPELL TO SUMMON',
    };
  }

  return { canSpecialSummon: false, mustSpecialSummon: false };
}

/**
 * Resolves Yu-Gi-Oh! Spell/Trap activation effects (Monster Reborn, Raigeki,
 * Harpie's Feather Duster, Dark Hole, Trade-In, Pot of Greed, Return of the Dragon Lords,
 * The Melody of Awakening Dragon, Foolish Burial, Eternal Soul, True Light, Skill Drain,
 * Solemn Judgment, Infinite Impermanence, Dark Magical Circle, and generic spells).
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

  // ---- 3. Raigeki: Destroy all monsters your opponent controls ----
  if (nameLow === 'raigeki' || /destroy all monsters your opponent controls/i.test(effLow)) {
    const destroyed: string[] = [];
    field[opp] = field[opp].filter((fc) => {
      if (fc.zone === 'monster') {
        grave[opp].unshift(fc.card);
        destroyed.push(fc.card.name);
        return false;
      }
      return true;
    });
    grave[actor].unshift(card);
    const summary =
      destroyed.length > 0
        ? `${card.name} destroyed ${destroyed.join(', ')}!`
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

  // ---- 5. Harpie's Feather Duster: Destroy all opponent Spell/Traps ----
  if (
    nameLow === "harpie's feather duster" ||
    /destroy all spell and trap cards your opponent controls/i.test(effLow)
  ) {
    const destroyed: string[] = [];
    field[opp] = field[opp].filter((fc) => {
      if (fc.zone === 'spell-trap') {
        grave[opp].unshift(fc.card);
        destroyed.push(fc.card.name);
        return false;
      }
      return true;
    });
    grave[actor].unshift(card);
    const summary =
      destroyed.length > 0
        ? `${card.name} destroyed ${destroyed.length} enemy Spell/Trap card${destroyed.length > 1 ? 's' : ''}!`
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
    };
  }

  // ---- 7. The Melody of Awakening Dragon: Discard 1; search up to 2 big Dragons ----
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
    };
  }

  // ---- 8. Foolish Burial: Send 1 monster from Deck to GY ----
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
    };
  }

  // ---- 9. Bingo Machine, Go!!! / Red-Eyes Insight / Soul Servant / Branded Opening ----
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
    };
  }

  // ---- 10. Called by the Grave: Banish 1 monster from opponent's GY ----
  if (nameLow === 'called by the grave') {
    const oppMonIdx = grave[opp].findIndex((c) => isYgoMonsterCard(c));
    if (oppMonIdx < 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: "Called by the Grave: No monster in opponent's GY.",
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: "NO MONSTER IN OPPONENT'S GY",
      };
    }
    const [banished] = grave[opp].splice(oppMonIdx, 1);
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

  // ---- 11. Continuous Spells & Traps: Stay on field + trigger activation effect! ----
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
    };
  }

  // ---- 12. Generic Pattern-Matched Normal Spell / Trap Effects ----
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
  if (/destroy all.*attack position/i.test(effLow)) {
    const destroyed: string[] = [];
    field[opp] = field[opp].filter((fc) => {
      if (fc.zone === 'monster' && fc.position !== 'defense') {
        grave[opp].unshift(fc.card);
        destroyed.push(fc.card.name);
        return false;
      }
      return true;
    });
    if (destroyed.length > 0) notes.push(`destroyed ${destroyed.join(', ')}`);
  } else if (/destroy (?:1|target) (?:spell\/trap|spell or trap)/i.test(effLow)) {
    const idx = field[opp].findIndex((fc) => fc.zone === 'spell-trap');
    if (idx >= 0) {
      const [rem] = field[opp].splice(idx, 1);
      grave[opp].unshift(rem.card);
      notes.push(`destroyed ${rem.card.name}`);
    }
  } else if (/destroy (?:1|target) monster/i.test(effLow)) {
    const idx = field[opp].findIndex((fc) => fc.zone === 'monster');
    if (idx >= 0) {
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
  };
}

/**
 * Resolves MTG Instant / Sorcery spell effects (damage, exile, removal, board wipes,
 * ramp to battlefield, bounce, draw) cleanly to the Graveyard.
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

  const pickOppCreatureIdx = () => {
    if (ctx.targetInstanceId) {
      const i = field[opp].findIndex((fc) => fc.instanceId === ctx.targetInstanceId);
      if (i >= 0) return i;
    }
    return field[opp].findIndex((fc) => /\bcreature\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`));
  };

  // Ramp spells (Cultivate, Kodama's Reach, Rampant Growth, Farseek, Nature's Lore, Three Visits)
  if (/search your library for.*(?:basic land|forest|plains|island|swamp|mountain)/i.test(effLow)) {
    const twoLands = /up to two/i.test(effLow);
    const oneToHand = /other into your hand/i.test(effLow);
    searchDeck = {
      maxCount: twoLands ? 2 : 1,
      label: 'Basic Land',
      destination: 'battlefield-tapped',
      secondToHand: twoLands && oneToHand,
      filter: (c) => /\bland\b/i.test(`${c.type ?? ''} ${c.stats.typeLine ?? ''}`),
    };
    notes.push(twoLands ? 'ramped 2 Lands' : 'ramped 1 Land');
  }

  // Board wipes (Blasphemous Act, Crux of Fate, Wrath of God, Damnation)
  if (nameLow === 'blasphemous act' || /deals?\s+13\s+damage to each creature/i.test(effLow)) {
    let killed = 0;
    for (const side of ['p1', 'p2'] as const) {
      field[side] = field[side].filter((fc) => {
        const isCrea = /\bcreature\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`);
        const tgh = (toNum(fc.card.stats.toughness) ?? 1) + (fc.counters ?? 0);
        if (isCrea && 13 >= tgh) {
          grave[side].unshift(fc.card);
          killed++;
          return false;
        }
        return true;
      });
    }
    notes.push(`destroyed ${killed} creatures`);
  } else if (/destroy all.*creatures/i.test(effLow)) {
    let killed = 0;
    for (const side of ['p1', 'p2'] as const) {
      field[side] = field[side].filter((fc) => {
        const isCrea = /\bcreature\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`);
        if (isCrea) {
          grave[side].unshift(fc.card);
          killed++;
          return false;
        }
        return true;
      });
    }
    notes.push(`board wipe (${killed})`);
  } else if (nameLow === 'swords to plowshares' || /exile target creature/i.test(effLow)) {
    const idx = pickOppCreatureIdx();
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
  } else if (/destroy target (?:creature|permanent|nonland)/i.test(effLow) || /exile target nonland/i.test(effLow)) {
    const idx = pickOppCreatureIdx();
    if (idx >= 0) {
      const [removed] = field[opp].splice(idx, 1);
      if (!/exile/i.test(effLow)) grave[opp].unshift(removed.card);
      notes.push(`removed ${removed.card.name}`);
      if (/lose 3 life/i.test(effLow)) lifeChanges.push({ player: actor, delta: -3 });
    }
  } else if (/return target nonland permanent.*to its owner/i.test(effLow)) {
    const idx = pickOppCreatureIdx();
    if (idx >= 0) {
      const [bounced] = field[opp].splice(idx, 1);
      notes.push(`bounced ${bounced.card.name}`);
    }
  } else {
    const dmgMatch = effLow.match(/deals?\s+(\d+)\s+damage/);
    if (dmgMatch) {
      const amt = Number(dmgMatch[1]);
      if (amt > 0) {
        lifeChanges.push({ player: opp, delta: -amt });
        notes.push(`${opp.toUpperCase()} -${amt}`);
      }
    }
  }

  const healMatch = effLow.match(/(?:you gain|gain)\s+(\d+)\s+life/);
  if (healMatch) {
    const amt = Number(healMatch[1]);
    if (amt > 0) {
      lifeChanges.push({ player: actor, delta: amt });
      notes.push(`+${amt} life`);
    }
  }

  const drawMatch = effLow.match(/draw\s+(a|one|two|three|\d+)\s+card/);
  if (drawMatch) {
    const map: Record<string, number> = { a: 1, one: 1, two: 2, three: 3 };
    drawCards = map[drawMatch[1]] ?? Math.min(4, Number(drawMatch[1]) || 1);
    notes.push(`draw ${drawCards}`);
  }

  grave[actor].unshift(card);
  const summary = `${actor.toUpperCase()} cast ${card.name}${notes.length ? ` (${notes.join(', ')})` : ''} -> GY`;
  return {
    next: {
      ...state,
      field,
      graveyard: grave,
      phase: 'ACTIVATED',
      spotlight: { card, owner: actor, label: 'CAST', expiresAt: Date.now() + 2100 },
      lastEvent: summary,
    },
    lifeChanges,
    summary,
    callout: notes.length > 0 ? `${card.name.slice(0, 14).toUpperCase()} · ${notes[0].toUpperCase()}` : `CAST ${card.name.slice(0, 16).toUpperCase()} → GY`,
    calloutColor: '#38BDF8',
    drawCards: drawCards > 0 ? drawCards : undefined,
    searchDeck,
    sendSourceToGraveyard: true,
  };
}

/**
 * Resolves Pokémon Trainer Cards (Professor Oak, Bill, Switch, Boss's Orders,
 * Nest Ball, Ultra Ball, Iono, Super Rod, etc.) so they execute real effects and go
 * to the Discard Pile instead of sitting on the Bench as Pokémon!
 */
export function resolvePokemonTrainerEffect(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
): CardEffectResolution {
  const opp = oppOf(actor);
  const nameLow = card.name.trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const notes: string[] = [];
  let drawCards = 0;
  let discardHandFirst = false;
  let searchDeck: DeckSearchInstruction | undefined;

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
    const nextBench = field[actor].find((fc) => fc.zone === 'bench');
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
  } else if (nameLow.includes("boss's orders") || /switch in 1 of your opponent's benched/i.test(effLow)) {
    const oppActive = field[opp].find((fc) => fc.zone === 'active');
    const oppBench = field[opp].find((fc) => fc.zone === 'bench');
    if (!oppBench) {
      return {
        next: state,
        lifeChanges: [],
        summary: "Boss's Orders: Opponent has no Benched Pokémon.",
        sendSourceToGraveyard: false,
        blocked: true,
        blockReason: 'OPPONENT HAS NO BENCHED POKÉMON',
      };
    }
    if (oppActive) oppActive.zone = 'bench';
    oppBench.zone = 'active';
    notes.push(`pulled ${oppBench.card.name} to Active`);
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
  } else if (nameLow === 'iono') {
    discardHandFirst = true;
    drawCards = Math.max(1, state.life[actor] ?? 4);
    notes.push(`refresh hand -> draw ${drawCards}`);
  } else {
    const drawMatch = effLow.match(/draw\s+(\d+)\s+card/);
    if (drawMatch) {
      drawCards = Math.min(7, Math.max(1, Number(drawMatch[1])));
      notes.push(`draw ${drawCards}`);
    }
  }

  grave[actor].unshift(card);
  const summary = `${actor.toUpperCase()} played Trainer ${card.name}${notes.length ? ` (${notes.join(', ')})` : ''} -> Discard`;
  return {
    next: {
      ...state,
      field,
      graveyard: grave,
      phase: 'ACTIVATED',
      spotlight: { card, owner: actor, label: 'TRAINER', expiresAt: Date.now() + 2000 },
      lastEvent: summary,
    },
    lifeChanges: [],
    summary,
    callout: notes.length > 0 ? `${card.name.slice(0, 14).toUpperCase()} · ${notes[0].toUpperCase()}` : `${card.name.slice(0, 16).toUpperCase()} → DISCARD`,
    calloutColor: '#38BDF8',
    drawCards: drawCards > 0 ? drawCards : undefined,
    discardHandFirst,
    searchDeck,
    sendSourceToGraveyard: true,
  };
}

/**
 * Resolves Homebrew / Custom Game Spell cards (Overclock Surge, Phase Shift,
 * Void Siphon, Core Overdrive, etc.) directly to Discard/GY.
 */
export function resolveHomebrewSpellEffect(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
): CardEffectResolution {
  const opp = oppOf(actor);
  const effLow = (card.effect ?? '').toLowerCase();
  const field = cloneField(state);
  const grave = cloneGrave(state);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const notes: string[] = [];
  let drawCards = 0;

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
    const myUnit = field[actor][0];
    if (myUnit) {
      myUnit.atkMod = (myUnit.atkMod ?? 0) + boost;
      notes.push(`${myUnit.card.name} +${boost} PWR`);
    }
  }

  const drawMatch = effLow.match(/draw\s+(\d+)\s+card/);
  if (drawMatch) {
    drawCards = Math.min(3, Number(drawMatch[1]) || 1);
    notes.push(`draw ${drawCards}`);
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
 * Checks whether a card in hand triggers an automatic On-Summon / ETB bonus
 * (e.g., Magician's Rod, Aluber, Sage with Eyes of Blue, Kalonian Hydra counters,
 * Reyhan counters, Spark Cat +10 zap, Neon Kitsune draw 1).
 */
export function resolveOnPlayBonus(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  placed: FieldCard,
): {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  drawCards?: number;
  searchDeck?: DeckSearchInstruction;
  note?: string;
} {
  const opp = oppOf(actor);
  const nameLow = placed.card.name.trim().toLowerCase();
  const effLow = (placed.card.effect ?? '').toLowerCase();
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  if (game.id === 'yugioh' && !placed.faceDown) {
    if (nameLow === "magician's rod") {
      return {
        next: state,
        lifeChanges,
        searchDeck: {
          maxCount: 1,
          label: 'Dark Magician Spell/Trap',
          destination: 'hand',
          filter: (c) => !isYgoMonsterCard(c) && /dark magician/i.test(`${c.name} ${c.effect ?? ''}`),
        },
        note: "Magician's Rod searched Dark Magician Spell/Trap",
      };
    }
    if (nameLow === 'apprentice illusion magician') {
      return {
        next: state,
        lifeChanges,
        searchDeck: {
          maxCount: 1,
          label: 'Dark Magician',
          destination: 'hand',
          filter: (c) => c.name.trim().toLowerCase() === 'dark magician',
        },
        note: 'Apprentice Illusion searched Dark Magician',
      };
    }
    if (nameLow === 'aluber the jester of despia') {
      return {
        next: state,
        lifeChanges,
        searchDeck: {
          maxCount: 1,
          label: 'Branded Spell/Trap',
          destination: 'hand',
          filter: (c) => !isYgoMonsterCard(c) && /branded/i.test(c.name),
        },
        note: 'Aluber searched Branded Spell/Trap',
      };
    }
    if (nameLow === 'sage with eyes of blue') {
      return {
        next: state,
        lifeChanges,
        searchDeck: {
          maxCount: 1,
          label: 'Lv1 LIGHT Tuner',
          destination: 'hand',
          filter: (c) =>
            isYgoMonsterCard(c) &&
            (toNum(c.stats.level) ?? 0) === 1 &&
            c.name.toLowerCase() !== 'sage with eyes of blue',
        },
        note: 'Sage searched Level 1 Tuner',
      };
    }
    if (nameLow === 'dragon spirit of white') {
      const field = cloneField(state);
      const grave = cloneGrave(state);
      const stIdx = field[opp].findIndex((fc) => fc.zone === 'spell-trap');
      if (stIdx >= 0) {
        const [removed] = field[opp].splice(stIdx, 1);
        return {
          next: { ...state, field, graveyard: grave },
          lifeChanges,
          note: `Dragon Spirit banished ${removed.card.name}`,
        };
      }
    }
  }

  if (game.id === 'mtg') {
    const enterCounters = effLow.match(/enters with (one|two|three|four|five|\d+) \+1\/\+1 counter/);
    if (enterCounters) {
      const wordMap: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
      const count = wordMap[enterCounters[1]] ?? (Number(enterCounters[1]) || 0);
      if (count > 0) {
        const field = cloneField(state);
        const slot = field[actor].find((fc) => fc.instanceId === placed.instanceId);
        if (slot) slot.counters = (slot.counters ?? 0) + count;
        return {
          next: { ...state, field },
          lifeChanges,
          note: `${placed.card.name} entered with +${count}/+${count}`,
        };
      }
    }
    if (/enters tapped/i.test(effLow) && !/pay 2 life/i.test(effLow)) {
      const field = cloneField(state);
      const slot = field[actor].find((fc) => fc.instanceId === placed.instanceId);
      if (slot) slot.tapped = true;
      return { next: { ...state, field }, lifeChanges };
    }
  }

  if (game.id !== 'yugioh' && game.id !== 'mtg' && game.id !== 'pokemon' && game.id !== 'playing-cards') {
    // Homebrew ETB triggers (Spark Cat +10 zap, Neon Kitsune draw 1)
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
