import type { ActiveCard, DuelState, FieldCard, PlayerId } from '../types.ts';
import type { TargetCandidate, TargetRequest } from './mtgMechanics.ts';

export interface FusionMaterialRef {
  zone: 'hand' | 'field' | 'opp-field' | 'deck' | 'gy';
  index?: number;
  instanceId?: string;
  card: ActiveCard;
}

export interface FusionOption {
  extraIndex: number;
  fusionCard: ActiveCard;
  materials: FusionMaterialRef[];
  label: string;
  sublabel: string;
}

export interface HandTrapPromptSpec {
  handIndex: number;
  card: ActiveCard;
  cardName: string;
  reason: 'attack' | 'search-draw' | 'summon-effect';
  detail: string;
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const m = v.match(/-?\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

function oppOf(p: PlayerId): PlayerId {
  return p === 'p1' ? 'p2' : 'p1';
}

function isMonster(c: ActiveCard): boolean {
  const t = `${c.type ?? ''} ${c.stats.attribute ?? ''}`.toLowerCase();
  if (/\b(spell|trap|magic)\b/.test(t)) return false;
  return true;
}

function isExtraMonster(c: ActiveCard): boolean {
  return /\b(fusion|synchro|xyz|link)\b/i.test(c.type ?? '');
}

function attrOf(c: ActiveCard): string {
  return String(c.stats.attribute ?? '').trim().toUpperCase();
}

function raceOf(c: ActiveCard): string {
  return String(c.stats.race ?? c.type ?? '').trim().toLowerCase();
}

function isSpellcaster(c: ActiveCard): boolean {
  const r = raceOf(c);
  return r.includes('spellcaster') || /magician|aluber|quem|cartesia|ecclesia|veiler/i.test(c.name);
}

function isDragon(c: ActiveCard): boolean {
  const r = raceOf(c);
  return r.includes('dragon') || /dragon|lubellion|magnamhut|albion/i.test(c.name);
}

function isDarkMagicianName(c: ActiveCard): boolean {
  return c.name.trim().toLowerCase() === 'dark magician';
}

function isBlueEyesName(c: ActiveCard): boolean {
  const nm = c.name.trim().toLowerCase();
  return nm === 'blue-eyes white dragon' || nm === 'blue-eyes alternative white dragon';
}

export function isYgoCardNegated(fc: FieldCard, state: DuelState): boolean {
  const turn = state.turnNumber ?? 1;
  if ((fc.effectsNegatedUntilTurn ?? 0) >= turn) return true;
  // Skill Drain negates all face-up monsters while face-up on field!
  const all = [...(state.field?.p1 ?? []), ...(state.field?.p2 ?? [])];
  if (
    !fc.faceDown &&
    fc.zone === 'monster' &&
    all.some((x) => !x.faceDown && x.zone === 'spell-trap' && x.card.name.trim().toLowerCase() === 'skill drain')
  ) {
    return true;
  }
  return false;
}

export function isYgoMonsterProtectedFromDestroy(
  fc: FieldCard,
  owner: PlayerId,
  state: DuelState,
  byOpponentEffect: boolean,
): boolean {
  const myField = state.field?.[owner] ?? [];
  const nm = fc.card.name.trim().toLowerCase();
  // Red-Eyes Dark Dragoon cannot be destroyed by card effects
  if (byOpponentEffect && nm === 'red-eyes dark dragoon') return true;
  // Eternal Soul makes Dark Magician unaffected by opponent card effects
  if (
    byOpponentEffect &&
    nm === 'dark magician' &&
    myField.some((x) => !x.faceDown && x.card.name.trim().toLowerCase() === 'eternal soul')
  ) {
    return true;
  }
  // Blue-Eyes Jet Dragon protects OTHER cards you control from opponent card effects
  if (
    byOpponentEffect &&
    myField.some(
      (x) =>
        x.instanceId !== fc.instanceId &&
        !x.faceDown &&
        !isYgoCardNegated(x, state) &&
        x.card.name.trim().toLowerCase() === 'blue-eyes jet dragon',
    )
  ) {
    return true;
  }
  return false;
}

export function isYgoMonsterUntargetable(fc: FieldCard, owner: PlayerId, state: DuelState): boolean {
  const myField = state.field?.[owner] ?? [];
  const nm = fc.card.name.trim().toLowerCase();
  if (nm === 'red-eyes dark dragoon') return true;
  if (nm === 'mudragon of the swamp') return true;
  if (
    nm === 'blue-eyes white dragon' &&
    myField.some((x) => !x.faceDown && x.card.name.trim().toLowerCase() === 'true light')
  ) {
    return true;
  }
  return false;
}

/**
 * Checks whether a Fusion Monster from the Extra Deck can be summoned from the given
 * candidate material pool and returns the exact materials to consume.
 */
function matchFusionRecipe(
  fusion: ActiveCard,
  pool: FusionMaterialRef[],
  opts?: { requireAlbaz?: boolean; requireDarkMagicianOrGirl?: boolean; minLevel?: number; mustIncludeRef?: FusionMaterialRef },
): FusionMaterialRef[] | null {
  const fname = fusion.name.trim().toLowerCase();
  const lv = toNum(fusion.stats.level) ?? 8;
  if (opts?.minLevel && lv < opts.minLevel) return null;

  const mentionsAlbaz = /fallen of albaz/i.test(fusion.effect ?? '');
  if (opts?.requireAlbaz && !mentionsAlbaz) return null;

  const findPair = (
    predA: (m: FusionMaterialRef) => boolean,
    predB: (m: FusionMaterialRef, a: FusionMaterialRef) => boolean,
  ): FusionMaterialRef[] | null => {
    const firstList = opts?.mustIncludeRef ? [opts.mustIncludeRef] : pool;
    for (const a of firstList) {
      if (predA(a)) {
        const b = pool.find((x) => x !== a && predB(x, a));
        if (b) return [a, b];
      }
      if (opts?.mustIncludeRef) {
        // Also allow mustIncludeRef to be material B
        const other = pool.find((x) => x !== a && predA(x) && predB(a, x));
        if (other) return [other, a];
      }
    }
    return null;
  };

  if (fname === 'mirrorjade the iceblade dragon') {
    return findPair(
      (m) => m.card.name.trim().toLowerCase() === 'fallen of albaz',
      (m) => isExtraMonster(m.card),
    );
  }
  if (fname === 'lubellion the searing dragon') {
    return findPair(
      (m) => m.card.name.trim().toLowerCase() === 'fallen of albaz',
      (m) => attrOf(m.card) === 'DARK',
    );
  }
  if (fname === 'albion the branded dragon') {
    return findPair(
      (m) => m.card.name.trim().toLowerCase() === 'fallen of albaz',
      (m) => attrOf(m.card) === 'LIGHT',
    );
  }
  if (fname === 'granguignol the dusk dragon') {
    return findPair(
      (m) => m.card.name.trim().toLowerCase() === 'blazing cartesia, the virtuous',
      (m) => attrOf(m.card) === 'LIGHT' || attrOf(m.card) === 'DARK',
    );
  }
  if (fname === 'guardian chimera') {
    const distinct: FusionMaterialRef[] = [];
    const seen = new Set<string>();
    for (const m of pool) {
      const k = m.card.name.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        distinct.push(m);
      }
      if (distinct.length === 3) return distinct;
    }
    return null;
  }
  if (fname === 'starving venom fusion dragon') {
    const onFieldOnly = pool.filter((m) => m.zone === 'field' || m.zone === 'opp-field');
    const darks = onFieldOnly.filter((m) => attrOf(m.card) === 'DARK');
    if (darks.length >= 2) return [darks[0], darks[1]];
    return null;
  }
  if (fname === 'mudragon of the Swamp'.toLowerCase()) {
    return findPair(
      (m) => attrOf(m.card) !== '' && attrOf(m.card) !== '-',
      (m, a) => attrOf(m.card) === attrOf(a.card) && m.card.name !== a.card.name,
    );
  }
  if (fname === 'the dark magicians') {
    return findPair(
      (m) => isDarkMagicianName(m.card) || m.card.name.trim().toLowerCase() === 'dark magician girl',
      (m) => isSpellcaster(m.card),
    );
  }
  if (fname === 'red-eyes dark dragoon') {
    return findPair(
      (m) => isDarkMagicianName(m.card),
      (m) => m.card.name.trim().toLowerCase() === 'red-eyes black dragon' || isDragon(m.card),
    );
  }
  if (fname === 'amulet dragon') {
    return findPair(
      (m) => isDarkMagicianName(m.card),
      (m) => isDragon(m.card),
    );
  }
  if (fname === 'master of chaos') {
    return findPair(
      (m) => isDarkMagicianName(m.card),
      (m) => /chaos|ritual/i.test(`${m.card.name} ${m.card.type ?? ''}`),
    );
  }
  if (fname === 'blue-eyes twin burst dragon') {
    const bewds = pool.filter((m) => isBlueEyesName(m.card));
    return bewds.length >= 2 ? [bewds[0], bewds[1]] : null;
  }
  if (fname === 'blue-eyes ultimate dragon' || fname === 'neo blue-eyes ultimate dragon') {
    const bewds = pool.filter((m) => isBlueEyesName(m.card));
    return bewds.length >= 3 ? [bewds[0], bewds[1], bewds[2]] : null;
  }
  if (fname === 'black skull dragon' || fname === 'b. skull dragon') {
    return findPair(
      (m) => m.card.name.trim().toLowerCase() === 'summoned skull',
      (m) => m.card.name.trim().toLowerCase() === 'red-eyes black dragon',
    );
  }
  if (fname === 'red-eyes slash dragon') {
    return findPair(
      (m) => m.card.name.trim().toLowerCase() === 'red-eyes black dragon',
      (m) => /warrior/i.test(`${m.card.type ?? ''} ${m.card.stats.race ?? ''}`),
    );
  }

  // Generic Fusion fallback for custom/catalog Fusion monsters
  if (opts?.requireDarkMagicianOrGirl) {
    return findPair(
      (m) => isDarkMagicianName(m.card) || m.card.name.trim().toLowerCase() === 'dark magician girl',
      () => true,
    );
  }
  if (pool.length >= 2) return [pool[0], pool[1]];
  return null;
}

/**
 * Finds all legal Extra Deck Fusion Summons for a Fusion Spell / Effect
 * (Branded Fusion, Super Polymerization, Secrets of Dark Magic, Branded in Red,
 * Polymerization, Blazing Cartesia, Fallen of Albaz, or Contact Fusion).
 */
export function findYgoFusionOptions(params: {
  mode: 'branded-fusion' | 'super-poly' | 'secrets-of-dark-magic' | 'branded-in-red' | 'poly' | 'albaz-effect' | 'contact';
  state: DuelState;
  actor: PlayerId;
  hand: ActiveCard[];
  deckPile?: ActiveCard[];
  sourceHandIndex?: number;
  albazFieldCard?: FieldCard;
}): FusionOption[] {
  const { mode, state, actor, hand, deckPile = [], sourceHandIndex, albazFieldCard } = params;
  const opp = oppOf(actor);
  const extraDeck = state.extraDeck?.[actor] ?? [];
  if (extraDeck.length === 0) return [];

  const pool: FusionMaterialRef[] = [];
  const addMyField = () => {
    for (const fc of state.field?.[actor] ?? []) {
      if (fc.zone === 'monster') pool.push({ zone: 'field', instanceId: fc.instanceId, card: fc.card });
    }
  };
  const addOppField = () => {
    for (const fc of state.field?.[opp] ?? []) {
      if (fc.zone === 'monster' && !fc.faceDown) {
        pool.push({ zone: 'opp-field', instanceId: fc.instanceId, card: fc.card });
      }
    }
  };
  const addHand = () => {
    hand.forEach((c, idx) => {
      if (idx !== sourceHandIndex && isMonster(c)) {
        pool.push({ zone: 'hand', index: idx, card: c });
      }
    });
  };
  const addDeck = () => {
    deckPile.forEach((c, idx) => {
      if (isMonster(c)) pool.push({ zone: 'deck', index: idx, card: c });
    });
  };

  let mustIncludeRef: FusionMaterialRef | undefined;
  if (mode === 'branded-fusion') {
    addMyField();
    addHand();
    addDeck();
  } else if (mode === 'super-poly') {
    addOppField();
    addMyField();
  } else if (mode === 'albaz-effect' && albazFieldCard) {
    mustIncludeRef = { zone: 'field', instanceId: albazFieldCard.instanceId, card: albazFieldCard.card };
    pool.push(mustIncludeRef);
    addOppField();
  } else if (mode === 'contact') {
    addMyField();
  } else {
    // secrets-of-dark-magic, branded-in-red, poly
    addMyField();
    addHand();
  }

  const options: FusionOption[] = [];
  const seenNames = new Set<string>();

  extraDeck.forEach((fusionCard, extraIndex) => {
    if (seenNames.has(fusionCard.name)) return;
    if (mode === 'contact' && fusionCard.name.trim().toLowerCase() !== 'blue-eyes twin burst dragon') {
      return;
    }
    const mats = matchFusionRecipe(fusionCard, pool, {
      requireAlbaz: mode === 'branded-fusion' || mode === 'albaz-effect',
      requireDarkMagicianOrGirl: mode === 'secrets-of-dark-magic',
      minLevel: mode === 'branded-in-red' ? 8 : undefined,
      mustIncludeRef,
    });
    if (!mats) return;
    seenNames.add(fusionCard.name);
    const matNames = mats.map((m) => `${m.card.name}${m.zone === 'opp-field' ? ' (OPP!)' : m.zone === 'deck' ? ' (Deck)' : ''}`);
    options.push({
      extraIndex,
      fusionCard,
      materials: mats,
      label: `${fusionCard.name} (${fusionCard.stats.atk ?? '?'}/${fusionCard.stats.def ?? '?'})`,
      sublabel: `Materials: ${matNames.join(' + ')}`,
    });
  });

  return options;
}

/**
 * Checks if a Yu-Gi-Oh! Spell or Trap requires an interactive target pick before resolving.
 */
export function getYgoSpellTargetRequest(
  card: ActiveCard,
  state: DuelState,
  actor: PlayerId,
): TargetRequest | null {
  const opp = oppOf(actor);
  const nm = card.name.trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();
  const oppField = state.field?.[opp] ?? [];
  const oppMonsters = oppField.filter(
    (fc) => fc.zone === 'monster' && !isYgoMonsterUntargetable(fc, opp, state),
  );
  const oppFaceUpMonsters = oppMonsters.filter((fc) => !fc.faceDown);
  const oppBackrow = oppField.filter((fc) => fc.zone === 'spell-trap');

  // Infinite Impermanence: target 1 face-up enemy monster -> negate effects until end of turn
  if (nm === 'infinite impermanence') {
    if (oppFaceUpMonsters.length === 0) return null;
    return {
      title: 'INFINITE IMPERMANENCE · PICK MONSTER',
      subtitle: 'Target 1 face-up opponent monster to negate its effects this turn:',
      candidates: oppFaceUpMonsters.map((fc): TargetCandidate => ({
        id: `field:${fc.instanceId}`,
        kind: 'field',
        owner: opp,
        instanceId: fc.instanceId,
        label: fc.card.name,
        sublabel: `ATK ${fc.card.stats.atk ?? 0} / DEF ${fc.card.stats.def ?? 0} · Negate effects`,
        tone: 'danger',
      })),
    };
  }

  // Called by the Grave: target 1 monster in opponent's GY -> banish it
  if (nm === 'called by the grave') {
    const oppGyMonsters: TargetCandidate[] = [];
    (state.graveyard?.[opp] ?? []).forEach((c, idx) => {
      if (isMonster(c)) {
        oppGyMonsters.push({
          id: `gy:${opp}:${idx}`,
          kind: 'gy',
          owner: opp,
          graveIndex: idx,
          label: c.name,
          sublabel: `Opp GY · ATK ${c.stats.atk ?? 0} · Banish & negate`,
          tone: 'danger',
        });
      }
    });
    if (oppGyMonsters.length >= 2) {
      return {
        title: 'CALLED BY THE GRAVE · BANISH FROM OPP GY',
        subtitle: "Pick 1 monster in your opponent's Graveyard to banish:",
        candidates: oppGyMonsters,
      };
    }
    return null;
  }

  // Mystical Space Typhoon / single backrow destroy
  if (
    nm === 'mystical space typhoon' ||
    /destroy (?:1|target) (?:spell\/trap|spell or trap)/i.test(effLow)
  ) {
    if (oppBackrow.length >= 2) {
      return {
        title: `${card.name.toUpperCase()} · PICK SPELL/TRAP`,
        subtitle: 'Choose an opponent Spell/Trap to destroy:',
        candidates: oppBackrow.map((fc, idx): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: opp,
          instanceId: fc.instanceId,
          label: fc.faceDown ? `Set Spell/Trap #${idx + 1}` : fc.card.name,
          sublabel: fc.faceDown ? 'Face-Down Backrow · Destroy' : 'Face-Up Backrow · Destroy',
          tone: 'danger',
        })),
      };
    }
    return null;
  }

  // Single monster destruction / bounce / flip-down (Book of Moon, Compulsory, Thousand Knives)
  if (
    nm === 'book of moon' ||
    nm === 'thousand knives' ||
    nm === 'compulsory evacuation device' ||
    /destroy (?:1|target) monster/i.test(effLow)
  ) {
    if (oppMonsters.length >= 2) {
      return {
        title: `${card.name.toUpperCase()} · PICK MONSTER`,
        subtitle: 'Choose an opponent monster to target:',
        candidates: oppMonsters.map((fc): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: opp,
          instanceId: fc.instanceId,
          label: fc.faceDown ? 'Set Monster' : fc.card.name,
          sublabel: fc.faceDown
            ? 'Face-Down Defense'
            : `ATK ${fc.card.stats.atk ?? 0} / DEF ${fc.card.stats.def ?? 0}`,
          tone: 'danger',
        })),
      };
    }
  }

  return null;
}

/**
 * Checks whether the responding player holds an applicable Yu-Gi-Oh! Hand Trap
 * (Kuriboh, Apprentice Illusion Magician, Ash Blossom & Joyous Spring, Effect Veiler,
 * or Infinite Impermanence from an empty field).
 */
export function detectYgoHandTrap(params: {
  trigger: 'attack' | 'search-draw' | 'summon-effect';
  state: DuelState;
  responder: PlayerId;
  responderHand: ActiveCard[];
  sourceCard: ActiveCard;
  targetMonster?: FieldCard | null;
}): HandTrapPromptSpec | null {
  const { trigger, state, responder, responderHand, sourceCard, targetMonster } = params;
  const actor = oppOf(responder);

  // Branded Lost protects Fusion Summon effects from negation
  if (
    trigger === 'search-draw' &&
    /fusion/i.test(sourceCard.name) &&
    (state.field?.[actor] ?? []).some(
      (fc) => !fc.faceDown && fc.card.name.trim().toLowerCase() === 'branded lost',
    )
  ) {
    return null;
  }

  if (trigger === 'attack') {
    // 1. Apprentice Illusion Magician: if responder's DARK Spellcaster is battling an opponent's monster
    if (
      targetMonster &&
      !targetMonster.faceDown &&
      attrOf(targetMonster.card) === 'DARK' &&
      isSpellcaster(targetMonster.card)
    ) {
      const idx = responderHand.findIndex(
        (c) => c.name.trim().toLowerCase() === 'apprentice illusion magician',
      );
      if (idx >= 0) {
        return {
          handIndex: idx,
          card: responderHand[idx],
          cardName: responderHand[idx].name,
          reason: 'attack',
          detail: `${sourceCard.name} attacks ${targetMonster.card.name}! Discard Apprentice Illusion Magician for +2000 ATK?`,
        };
      }
    }

    // 2. Kuriboh: prevent all battle damage from this attack!
    const kuriIdx = responderHand.findIndex((c) => c.name.trim().toLowerCase() === 'kuriboh');
    if (kuriIdx >= 0) {
      return {
        handIndex: kuriIdx,
        card: responderHand[kuriIdx],
        cardName: responderHand[kuriIdx].name,
        reason: 'attack',
        detail: `${sourceCard.name} attacks! Discard Kuriboh to take 0 battle damage?`,
      };
    }
    return null;
  }

  if (trigger === 'search-draw') {
    const ashIdx = responderHand.findIndex((c) =>
      c.name.trim().toLowerCase().includes('ash blossom'),
    );
    if (ashIdx >= 0) {
      return {
        handIndex: ashIdx,
        card: responderHand[ashIdx],
        cardName: responderHand[ashIdx].name,
        reason: 'search-draw',
        detail: `${actor.toUpperCase()} activated ${sourceCard.name} — Discard Ash Blossom to NEGATE?`,
      };
    }
    return null;
  }

  if (trigger === 'summon-effect') {
    const veilerIdx = responderHand.findIndex(
      (c) => c.name.trim().toLowerCase() === 'effect veiler',
    );
    if (veilerIdx >= 0) {
      return {
        handIndex: veilerIdx,
        card: responderHand[veilerIdx],
        cardName: responderHand[veilerIdx].name,
        reason: 'summon-effect',
        detail: `${actor.toUpperCase()} summoned ${sourceCard.name} — Discard Effect Veiler to negate its effects?`,
      };
    }
    if ((state.field?.[responder] ?? []).length === 0) {
      const impIdx = responderHand.findIndex(
        (c) => c.name.trim().toLowerCase() === 'infinite impermanence',
      );
      if (impIdx >= 0) {
        return {
          handIndex: impIdx,
          card: responderHand[impIdx],
          cardName: responderHand[impIdx].name,
          reason: 'summon-effect',
          detail: `${actor.toUpperCase()} summoned ${sourceCard.name} — Activate Infinite Impermanence from hand?`,
        };
      }
    }
  }

  return null;
}

/**
 * Returns whether a Yu-Gi-Oh! card on the field has an activatable ignition/continuous effect.
 */
export function getYgoFieldAbilityLabel(fc: FieldCard, state: DuelState): string | null {
  if (fc.faceDown) return null;
  if (fc.zone === 'monster' && isYgoCardNegated(fc, state)) return null;
  const nm = fc.card.name.trim().toLowerCase();
  if (nm === 'blue-eyes alternative white dragon') return 'POP 1 MONSTER';
  if (nm === 'mirrorjade the iceblade dragon') return 'BANISH 1 MONSTER';
  if (nm === 'red-eyes dark dragoon') return 'DESTROY + BURN';
  if (nm === 'blazing cartesia, the virtuous') return 'FUSION SUMMON';
  if (nm === 'magicians\' souls') return 'SEND S/T → DRAW';
  if (nm === 'dictator of d.') return 'REVIVE BLUE-EYES';
  if (nm === 'eternal soul') return 'REVIVE DARK MAGICIAN';
  if (nm === 'true light') return 'REVIVE BLUE-EYES';
  return null;
}

/**
 * Resolves Yu-Gi-Oh! monster / continuous-trap ignition abilities on the field.
 */
export function resolveYgoFieldAbility(
  state: DuelState,
  actor: PlayerId,
  fc: FieldCard,
  opts?: { targetInstanceId?: string; hand?: ActiveCard[] },
): {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  drawCards?: number;
  discardHandIndices?: number[];
  summary: string;
  callout: string;
  blocked?: boolean;
  blockReason?: string;
  needsTarget?: TargetRequest;
} {
  const opp = oppOf(actor);
  const nm = fc.card.name.trim().toLowerCase();
  const turn = state.turnNumber ?? 1;
  const field = {
    p1: (state.field?.p1 ?? []).map((x) => ({ ...x, card: { ...x.card } })),
    p2: (state.field?.p2 ?? []).map((x) => ({ ...x, card: { ...x.card } })),
  };
  const grave = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };
  const slot = field[actor].find((x) => x.instanceId === fc.instanceId);
  if (!slot) {
    return { next: state, lifeChanges: [], summary: 'Card not found.', callout: 'NO CARD', blocked: true };
  }
  if (slot.zone === 'monster' && isYgoCardNegated(slot, state)) {
    return {
      next: state,
      lifeChanges: [],
      summary: `${slot.card.name}'s effects are negated!`,
      callout: 'EFFECTS NEGATED',
      blocked: true,
      blockReason: 'MONSTER EFFECTS ARE NEGATED',
    };
  }
  if (slot.usedAbilityThisTurn) {
    return {
      next: state,
      lifeChanges: [],
      summary: `${slot.card.name} already used its once-per-turn effect.`,
      callout: 'ONCE PER TURN USED',
      blocked: true,
      blockReason: 'ALREADY USED THIS TURN',
    };
  }

  // Blue-Eyes Alternative White Dragon: destroy 1 opponent monster; cannot attack this turn
  if (nm === 'blue-eyes alternative white dragon') {
    const targets = field[opp].filter(
      (x) => x.zone === 'monster' && !isYgoMonsterUntargetable(x, opp, state),
    );
    if (targets.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'No targetable opponent monster to destroy.',
        callout: 'NO TARGET MONSTER',
        blocked: true,
        blockReason: 'NO TARGETABLE OPP MONSTER',
      };
    }
    if (!opts?.targetInstanceId && targets.length >= 2) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Select an opponent monster to destroy.',
        callout: 'PICK TARGET',
        blocked: true,
        needsTarget: {
          title: 'ALTERNATIVE DRAGON · DESTROY MONSTER',
          subtitle: 'Destroy 1 opponent monster (Alternative cannot attack this turn):',
          candidates: targets.map((t) => ({
            id: `field:${t.instanceId}`,
            kind: 'field',
            owner: opp,
            instanceId: t.instanceId,
            label: t.faceDown ? 'Set Monster' : t.card.name,
            sublabel: t.faceDown ? 'Face-Down' : `ATK ${t.card.stats.atk ?? 0}`,
            tone: 'danger',
          })),
        },
      };
    }
    const victim = targets.find((t) => t.instanceId === opts?.targetInstanceId) ?? targets[0];
    slot.usedAbilityThisTurn = true;
    slot.cannotAttackUntilTurn = turn;
    if (isYgoMonsterProtectedFromDestroy(victim, opp, state, true)) {
      const summary = `${victim.card.name} is protected from effect destruction!`;
      return { next: { ...state, field, lastEvent: summary }, lifeChanges: [], summary, callout: 'PROTECTED!' };
    }
    field[opp] = field[opp].filter((x) => x.instanceId !== victim.instanceId);
    grave[opp].unshift(victim.card);
    const summary = `Blue-Eyes Alternative destroyed ${victim.card.name} (cannot attack this turn)!`;
    return {
      next: { ...state, field, graveyard: grave, lastEvent: summary },
      lifeChanges: [],
      summary,
      callout: `DESTROYED ${victim.card.name.slice(0, 14).toUpperCase()}`,
    };
  }

  // Mirrorjade the Iceblade Dragon: send 1 Albaz Fusion from Extra Deck -> banish 1 enemy monster (non-targeting!)
  if (nm === 'mirrorjade the iceblade dragon') {
    const extra = [...(state.extraDeck?.[actor] ?? [])];
    const extraCostIdx = extra.findIndex((c) => /fallen of albaz/i.test(c.effect ?? ''));
    if (extraCostIdx < 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Mirrorjade needs an Albaz Fusion in Extra Deck to send to GY.',
        callout: 'NO EXTRA DECK COST',
        blocked: true,
        blockReason: 'NO ALBAZ FUSION IN EXTRA DECK',
      };
    }
    const targets = field[opp].filter((x) => x.zone === 'monster');
    if (targets.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'No opponent monster to banish.',
        callout: 'NO MONSTER TO BANISH',
        blocked: true,
        blockReason: 'NO OPPONENT MONSTER ON FIELD',
      };
    }
    if (!opts?.targetInstanceId && targets.length >= 2) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Pick a monster to banish with Mirrorjade.',
        callout: 'PICK TARGET',
        blocked: true,
        needsTarget: {
          title: 'MIRRORJADE · BANISH 1 MONSTER',
          subtitle: 'Send 1 Albaz Fusion from Extra Deck to GY and banish:',
          candidates: targets.map((t) => ({
            id: `field:${t.instanceId}`,
            kind: 'field',
            owner: opp,
            instanceId: t.instanceId,
            label: t.faceDown ? 'Set Monster' : t.card.name,
            sublabel: t.faceDown ? 'Face-Down' : `ATK ${t.card.stats.atk ?? 0} · Banish`,
            tone: 'danger',
          })),
        },
      };
    }
    const victim = targets.find((t) => t.instanceId === opts?.targetInstanceId) ?? targets[0];
    const [sentExtra] = extra.splice(extraCostIdx, 1);
    grave[actor].unshift(sentExtra);
    field[opp] = field[opp].filter((x) => x.instanceId !== victim.instanceId);
    slot.usedAbilityThisTurn = true;
    const summary = `Mirrorjade sent ${sentExtra.name} to GY & banished ${victim.card.name}!`;
    return {
      next: {
        ...state,
        field,
        graveyard: grave,
        extraDeck: {
          p1: actor === 'p1' ? extra : (state.extraDeck?.p1 ?? []),
          p2: actor === 'p2' ? extra : (state.extraDeck?.p2 ?? []),
        },
        lastEvent: summary,
      },
      lifeChanges: [],
      summary,
      callout: `BANISHED ${victim.card.name.slice(0, 14).toUpperCase()}`,
    };
  }

  // Red-Eyes Dark Dragoon: destroy 1 opponent monster & burn for its ATK!
  if (nm === 'red-eyes dark dragoon') {
    const targets = field[opp].filter((x) => x.zone === 'monster');
    if (targets.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'No opponent monster for Dragoon to destroy.',
        callout: 'NO OPP MONSTER',
        blocked: true,
        blockReason: 'NO OPPONENT MONSTER ON FIELD',
      };
    }
    if (!opts?.targetInstanceId && targets.length >= 2) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Pick a monster for Dark Dragoon to destroy & burn.',
        callout: 'PICK TARGET',
        blocked: true,
        needsTarget: {
          title: 'DARK DRAGOON · DESTROY & BURN',
          subtitle: 'Destroy 1 opponent monster and deal its ATK as burn damage:',
          candidates: targets.map((t) => ({
            id: `field:${t.instanceId}`,
            kind: 'field',
            owner: opp,
            instanceId: t.instanceId,
            label: t.faceDown ? 'Set Monster' : t.card.name,
            sublabel: `Destroy + Burn ${toNum(t.card.stats.atk) ?? 0} LP`,
            tone: 'danger',
          })),
        },
      };
    }
    const victim = targets.find((t) => t.instanceId === opts?.targetInstanceId) ?? targets[0];
    const burn = Math.max(0, toNum(victim.card.stats.atk) ?? 0);
    slot.usedAbilityThisTurn = true;
    field[opp] = field[opp].filter((x) => x.instanceId !== victim.instanceId);
    grave[opp].unshift(victim.card);
    const lifeChanges = burn > 0 ? [{ player: opp, delta: -burn }] : [];
    const summary = `Red-Eyes Dark Dragoon destroyed ${victim.card.name} & burned ${opp.toUpperCase()} for -${burn} LP!`;
    return {
      next: { ...state, field, graveyard: grave, lastEvent: summary },
      lifeChanges,
      summary,
      callout: `DRAGOON BURN -${burn} LP`,
    };
  }

  // Eternal Soul / True Light once-per-turn revive while face-up on field
  if (nm === 'eternal soul' || nm === 'true light') {
    const targetName = nm === 'eternal soul' ? 'dark magician' : 'blue-eyes white dragon';
    const myMonCount = field[actor].filter((x) => x.zone === 'monster').length;
    if (myMonCount >= 5) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Monster Zone is full (5/5).',
        callout: 'MONSTER ZONE FULL',
        blocked: true,
        blockReason: 'MONSTER ZONE FULL (5/5)',
      };
    }
    const gyIdx = grave[actor].findIndex((c) => c.name.trim().toLowerCase() === targetName);
    if (gyIdx >= 0) {
      const [rev] = grave[actor].splice(gyIdx, 1);
      field[actor].push({
        instanceId: `fc-${actor}-soul-${Date.now()}`,
        zone: 'monster',
        card: { ...rev, position: 'attack', tapped: false, damageTaken: 0 },
        faceDown: false,
        position: 'attack',
        tapped: false,
        summonedOnTurn: turn,
        hasAttackedThisTurn: false,
        damageTaken: 0,
        attachedEnergy: 0,
        counters: 0,
        statusCondition: null,
      });
      slot.usedAbilityThisTurn = true;
      const summary = `${slot.card.name} Special Summoned ${rev.name} from GY!`;
      return {
        next: { ...state, field, graveyard: grave, lastEvent: summary },
        lifeChanges: [],
        summary,
        callout: `REVIVED ${rev.name.slice(0, 14).toUpperCase()}`,
      };
    }
    return {
      next: state,
      lifeChanges: [],
      summary: `No ${targetName === 'dark magician' ? 'Dark Magician' : 'Blue-Eyes White Dragon'} in your GY.`,
      callout: 'NONE IN GY',
      blocked: true,
      blockReason: `NO ${targetName.toUpperCase()} IN GY`,
    };
  }

  // Magicians' Souls on field: send up to 2 Spells/Traps from hand to GY -> draw that many!
  if (nm === "magicians' souls") {
    const hand = opts?.hand ?? [];
    const stIndices: number[] = [];
    hand.forEach((c, idx) => {
      if (stIndices.length < 2 && !isMonster(c)) stIndices.push(idx);
    });
    if (stIndices.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: "Magicians' Souls needs at least 1 Spell/Trap in hand to send to GY.",
        callout: 'NO SPELL/TRAP IN HAND',
        blocked: true,
        blockReason: 'NEEDS SPELL/TRAP IN HAND',
      };
    }
    for (const i of stIndices) grave[actor].unshift(hand[i]);
    slot.usedAbilityThisTurn = true;
    const summary = `Magicians' Souls sent ${stIndices.length} Spell/Trap${stIndices.length > 1 ? 's' : ''} -> Draw ${stIndices.length}!`;
    return {
      next: { ...state, field, graveyard: grave, lastEvent: summary },
      lifeChanges: [],
      drawCards: stIndices.length,
      discardHandIndices: stIndices,
      summary,
      callout: `MAGICIANS' SOULS · DRAW +${stIndices.length}`,
    };
  }

  // Dictator of D.: discard 1 card -> Special Summon a Blue-Eyes from GY
  if (nm === 'dictator of d.') {
    const hand = opts?.hand ?? [];
    const gyIdx = grave[actor].findIndex((c) => /blue-eyes/i.test(c.name) && isMonster(c));
    if (gyIdx < 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'No Blue-Eyes monster in your GY to revive.',
        callout: 'NO BLUE-EYES IN GY',
        blocked: true,
        blockReason: 'NO BLUE-EYES IN GY',
      };
    }
    if (hand.length === 0) {
      return {
        next: state,
        lifeChanges: [],
        summary: 'Dictator of D. needs 1 card in hand to discard.',
        callout: 'NEEDS 1 CARD TO DISCARD',
        blocked: true,
        blockReason: 'NEEDS 1 CARD IN HAND TO DISCARD',
      };
    }
    const discIdx = Math.max(0, hand.findIndex((c) => /blue-eyes/i.test(c.name)));
    grave[actor].unshift(hand[discIdx]);
    const [rev] = grave[actor].splice(gyIdx + 1, 1);
    field[actor].push({
      instanceId: `fc-${actor}-dict-${Date.now()}`,
      zone: 'monster',
      card: { ...rev, position: 'attack', tapped: false, damageTaken: 0 },
      faceDown: false,
      position: 'attack',
      tapped: false,
      summonedOnTurn: turn,
      hasAttackedThisTurn: false,
      damageTaken: 0,
      attachedEnergy: 0,
      counters: 0,
      statusCondition: null,
    });
    slot.usedAbilityThisTurn = true;
    const summary = `Dictator of D. discarded ${hand[discIdx].name} -> Special Summoned ${rev.name}!`;
    return {
      next: { ...state, field, graveyard: grave, lastEvent: summary },
      lifeChanges: [],
      discardHandIndices: [discIdx],
      summary,
      callout: `DICTATOR → ${rev.name.slice(0, 14).toUpperCase()}`,
    };
  }

  return {
    next: state,
    lifeChanges: [],
    summary: `${slot.card.name} has no activatable field effect.`,
    callout: 'NO ACTIVE EFFECT',
    blocked: true,
  };
}
