import type { ActiveCard, DuelState, FieldCard, ParsedAttackOption, PlayerId } from '../types.ts';
import type { TargetCandidate, TargetRequest } from './mtgMechanics.ts';

export type PokemonTrainerSubtype = 'supporter' | 'item' | 'tool' | 'stadium';

const KNOWN_SUPPORTERS = new Set([
  'professor oak',
  "professor's research",
  'iono',
  "boss's orders",
  'arven',
  'irida',
  'cynthia',
  'marnie',
  'lillie',
  'guzma',
  'judge',
  'n',
  'acerola',
  'penny',
  'jacq',
  'nemona',
  'professor sada',
  'professor turo',
]);

const KNOWN_TOOLS = new Set([
  'bravery charm',
  'choice belt',
  'forest seal stone',
  'defiance band',
  'vitality band',
  'hero\'s cape',
  'maximum belt',
  'rescue board',
  'exp. share',
  'float stone',
]);

/**
 * Canonical evolution chains (`evolvedLower -> [allowedPreEvoNames]`).
 * Supports normal 1-step evolution AND Rare Candy (Basic -> Stage 2).
 */
const POKEMON_EVOLVES_FROM: Record<string, { direct: string[]; rareCandyBasic?: string[] }> = {
  charmeleon: { direct: ['charmander'] },
  'charizard ex': { direct: ['charmeleon'], rareCandyBasic: ['charmander'] },
  charizard: { direct: ['charmeleon'], rareCandyBasic: ['charmander'] },
  pidgeotto: { direct: ['pidgey'] },
  'pidgeot ex': { direct: ['pidgeotto'], rareCandyBasic: ['pidgey'] },
  pidgeot: { direct: ['pidgeotto'], rareCandyBasic: ['pidgey'] },
  kirlia: { direct: ['ralts'] },
  'gardevoir ex': { direct: ['kirlia'], rareCandyBasic: ['ralts'] },
  gardevoir: { direct: ['kirlia'], rareCandyBasic: ['ralts'] },
  arctibax: { direct: ['frigibax'] },
  baxcalibur: { direct: ['arctibax'], rareCandyBasic: ['frigibax'] },
  bibarel: { direct: ['bidoof'] },
  raichu: { direct: ['pikachu'] },
  ivysaur: { direct: ['bulbasaur'] },
  venusaur: { direct: ['ivysaur'], rareCandyBasic: ['bulbasaur'] },
  'venusaur ex': { direct: ['ivysaur'], rareCandyBasic: ['bulbasaur'] },
  wartortle: { direct: ['squirtle'] },
  blastoise: { direct: ['wartortle'], rareCandyBasic: ['squirtle'] },
  'blastoise ex': { direct: ['wartortle'], rareCandyBasic: ['squirtle'] },
  dragonair: { direct: ['dratini'] },
  dragonite: { direct: ['dragonair'], rareCandyBasic: ['dratini'] },
  haunter: { direct: ['gastly'] },
  gengar: { direct: ['haunter'], rareCandyBasic: ['gastly'] },
  kadabra: { direct: ['abra'] },
  alakazam: { direct: ['kadabra'], rareCandyBasic: ['abra'] },
  machoke: { direct: ['machop'] },
  machamp: { direct: ['machoke'], rareCandyBasic: ['machop'] },
  metang: { direct: ['beldum'] },
  metagross: { direct: ['metang'], rareCandyBasic: ['beldum'] },
  gabite: { direct: ['gible'] },
  garchomp: { direct: ['gabite'], rareCandyBasic: ['gible'] },
  lucario: { direct: ['riolu'] },
  gyarados: { direct: ['magikarp'] },
  eeveelution: { direct: ['eevee'] },
  vaporeon: { direct: ['eevee'] },
  jolteon: { direct: ['eevee'] },
  flareon: { direct: ['eevee'] },
  espeon: { direct: ['eevee'] },
  umbreon: { direct: ['eevee'] },
  sylveon: { direct: ['eevee'] },
};

/**
 * Authentic Retreat Costs for starter Pokémon (default fallback: Stage 2 / ex / V = 2, Basic/Stage 1 = 1).
 */
const POKEMON_RETREAT_COSTS: Record<string, number> = {
  charmander: 1,
  charmeleon: 2,
  'charizard ex': 2,
  pidgey: 1,
  'pidgeot ex': 0, // Free retreat!
  'radiant charizard': 3,
  'entei v': 2,
  ralts: 1,
  kirlia: 1,
  'gardevoir ex': 2,
  'mew ex': 0, // Free retreat!
  drifloon: 1,
  'scream tail': 1,
  cresselia: 1,
  'chien-pao ex': 2,
  frigibax: 1,
  arctibax: 2,
  baxcalibur: 2,
  'radiant greninja': 1,
  bidoof: 1,
  bibarel: 2,
  pikachu: 1,
  raichu: 1,
  mewtwo: 3,
  zapdos: 3,
};

/**
 * Authentic Attack Energy Costs keyed by `${pokemonNameLower}::${attackNameLower}` or attack name.
 */
const POKEMON_ATTACK_ENERGY_COSTS: Record<string, number> = {
  'charmander::reckless charge': 1,
  'charmeleon::combustion': 1,
  'charmeleon::fire blast': 3,
  'charizard ex::burning darkness': 2,
  'pidgey::gust': 1,
  'pidgeot ex::blustery wind': 2,
  'radiant charizard::combustion blast': 5, // Reduced by Excited Heart!
  'entei v::burning rondo': 2,
  'ralts::smack': 1,
  'ralts::confuse ray': 1,
  'kirlia::psychic research': 1,
  'kirlia::telekinesis': 2,
  'gardevoir ex::miracle force': 3,
  'mew ex::genome hacking': 3,
  'drifloon::blowing wind': 1,
  'drifloon::ominous wind': 2,
  'scream tail::slap': 1,
  'scream tail::roaring scream': 2,
  'cresselia::future sight': 1,
  'cresselia::healing light': 2,
  'chien-pao ex::hail blade': 2,
  'frigibax::collect': 1,
  'frigibax::beat': 2,
  'arctibax::sharp fin': 2,
  'arctibax::frost smash': 3,
  'baxcalibur::buster tail': 3,
  'radiant greninja::moonlight shuriken': 3,
  'bidoof::rollout': 2,
  'bibarel::tail smash': 3,
  'pikachu::gnaw': 1,
  'pikachu::thunder jolt': 2,
  'raichu::agility': 2,
  'raichu::thunder': 3,
  'mewtwo::psychic': 2,
  'mewtwo::barrier': 2,
  'zapdos::thunder': 4,
  'zapdos::thunderbolt': 4,
};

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

export function getPokemonTrainerSubtype(card: ActiveCard): PokemonTrainerSubtype {
  const nm = card.name.trim().toLowerCase();
  const typeLow = `${card.type ?? ''} ${card.stats.stage ?? ''} ${card.stats.types ?? ''}`.toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();

  if (KNOWN_SUPPORTERS.has(nm) || /\bsupporter\b/.test(typeLow) || /only 1 supporter card during your turn/i.test(effLow)) {
    return 'supporter';
  }
  if (KNOWN_TOOLS.has(nm) || /\btool\b/.test(typeLow) || /attach a pokémon tool|this card is attached to/i.test(effLow)) {
    return 'tool';
  }
  if (/\bstadium\b/.test(typeLow)) {
    return 'stadium';
  }
  return 'item';
}

export function getPokemonStageRank(card: ActiveCard): 0 | 1 | 2 {
  const st = `${card.type ?? ''} ${card.stats.stage ?? ''}`.toLowerCase();
  if (/\bstage\s*2\b/.test(st)) return 2;
  if (/\bstage\s*1\b|\bvmax\b|\bvstar\b/.test(st)) return 1;
  return 0;
}

/**
 * Validates authentic Pokémon TCG evolution rules:
 * - Stage 1 evolves its matching Basic; Stage 2 evolves its matching Stage 1 (or Basic via Rare Candy).
 * - Cannot evolve on Turn 1 or on the same turn the target Pokémon entered play!
 */
export function canPokemonEvolve(
  targetFc: FieldCard,
  evolvedCard: ActiveCard,
  state: DuelState,
  opts?: { viaRareCandy?: boolean; ignoreSummonTurn?: boolean },
): { ok: boolean; reason?: string } {
  const casual = Boolean(state.casualMode);
  const turn = state.turnNumber ?? 1;
  if (!casual && !opts?.ignoreSummonTurn) {
    if (turn <= 1) {
      return { ok: false, reason: 'CANNOT EVOLVE ON TURN 1' };
    }
    if ((targetFc.summonedOnTurn ?? 1) >= turn) {
      return { ok: false, reason: `${targetFc.card.name.toUpperCase()} JUST ENTERED PLAY` };
    }
  }

  const evoName = evolvedCard.name.trim().toLowerCase();
  const baseName = targetFc.card.name.trim().toLowerCase();
  const evoStage = getPokemonStageRank(evolvedCard);
  const baseStage = getPokemonStageRank(targetFc.card);

  if (evoStage === 0) {
    return { ok: false, reason: `${evolvedCard.name.toUpperCase()} IS A BASIC POKÉMON` };
  }

  // 1. Explicit `evolvesFrom` metadata if provided by TCGdex / custom card
  const explicitFrom = String(evolvedCard.stats.evolvesFrom ?? '').trim().toLowerCase();
  if (explicitFrom) {
    if (baseName === explicitFrom || baseName.startsWith(`${explicitFrom} `)) {
      return { ok: true };
    }
    if (!opts?.viaRareCandy) {
      return {
        ok: false,
        reason: `${evolvedCard.name.toUpperCase()} EVOLVES FROM ${explicitFrom.toUpperCase()}`,
      };
    }
  }

  // 2. Canonical evolution table lookup
  const rule = POKEMON_EVOLVES_FROM[evoName];
  if (rule) {
    if (opts?.viaRareCandy) {
      if (rule.rareCandyBasic?.includes(baseName) || rule.direct.includes(baseName)) {
        return { ok: true };
      }
      const need = (rule.rareCandyBasic ?? rule.direct)[0] ?? 'matching Basic';
      return {
        ok: false,
        reason: `RARE CANDY: ${evolvedCard.name.toUpperCase()} EVOLVES FROM ${need.toUpperCase()}`,
      };
    }
    if (rule.direct.includes(baseName)) {
      return { ok: true };
    }
    const need = rule.direct[0] ?? 'matching pre-evolution';
    return {
      ok: false,
      reason: `${evolvedCard.name.toUpperCase()} EVOLVES FROM ${need.toUpperCase()} (NOT ${targetFc.card.name.toUpperCase()})`,
    };
  }

  // 3. Fallback for arbitrary catalog Pokémon: enforce stage progression + matching type
  if (opts?.viaRareCandy) {
    if (baseStage === 0 && evoStage === 2) return { ok: true };
    return { ok: false, reason: 'RARE CANDY EVOLVES A BASIC INTO A STAGE 2' };
  }
  if (evoStage !== baseStage + 1) {
    return {
      ok: false,
      reason: `STAGE ${evoStage} MUST EVOLVE A ${evoStage === 2 ? 'STAGE 1' : 'BASIC'} POKÉMON`,
    };
  }
  return { ok: true };
}

/**
 * Returns the authentic Retreat Cost in Energy for a Pokémon card.
 */
export function getPokemonRetreatCost(card: ActiveCard): number {
  const nm = card.name.trim().toLowerCase();
  if (nm in POKEMON_RETREAT_COSTS) return POKEMON_RETREAT_COSTS[nm];
  const statRetreat = toNum(card.stats.retreat ?? card.stats.retreatCost);
  if (statRetreat !== null) return Math.max(0, statRetreat);
  const effMatch = (card.effect ?? '').match(/retreat(?:\s+cost)?:\s*(\d+)/i);
  if (effMatch) return Number(effMatch[1]);
  const hp = toNum(card.stats.hp) ?? 60;
  if (hp >= 180) return 2;
  return 1;
}

/**
 * Returns the Energy required for a Pokémon's attack, applying active cost-reduction abilities
 * like Radiant Charizard's Excited Heart (-1 Energy per Prize card opponent has taken!).
 */
export function getPokemonAttackEnergyCost(
  fc: FieldCard,
  move: ParsedAttackOption | undefined,
  state: DuelState,
  attacker: PlayerId,
  startingPrizes = 6,
): number {
  const nm = fc.card.name.trim().toLowerCase();
  const moveName = (move?.name ?? '').trim().toLowerCase();
  let cost: number;

  const key = `${nm}::${moveName}`;
  if (key in POKEMON_ATTACK_ENERGY_COSTS) {
    cost = POKEMON_ATTACK_ENERGY_COSTS[key];
  } else if (move?.cost) {
    const tokens = move.cost.match(/\{[^}]+\}|[A-Z]/g);
    cost = tokens ? Math.max(1, tokens.length) : 1;
  } else {
    const dmg = move?.damage ?? 0;
    if (dmg <= 20) cost = 1;
    else if (dmg <= 60) cost = 2;
    else if (dmg <= 140) cost = 3;
    else cost = 3;
  }

  // Radiant Charizard [Ability] Excited Heart: costs 1 less per Prize opponent has taken (min 1 Fire)!
  if (nm === 'radiant charizard') {
    const opp = oppOf(attacker);
    const oppTaken = Math.max(0, startingPrizes - (state.life[opp] ?? startingPrizes));
    cost = Math.max(1, cost - oppTaken);
  }

  return cost;
}

export function getPokemonMaxHp(fc: FieldCard): number {
  const base = toNum(fc.card.stats.hp) ?? 60;
  return base + (fc.hpMod ?? 0);
}

/**
 * Checks whether a Pokémon in play has Baxcalibur's Super Cold (unlimited Water Energy attachment).
 */
export function hasBaxcaliburSuperCold(state: DuelState, actor: PlayerId): boolean {
  return (state.field?.[actor] ?? []).some((fc) => fc.card.name.trim().toLowerCase() === 'baxcalibur');
}

export interface PokemonAbilityResult {
  next: DuelState;
  summary: string;
  callout: string;
  drawCards?: number;
  drawUntilHandSize?: number;
  discardHandIndex?: number;
  searchDeck?: {
    maxCount: number;
    label: string;
    destination: 'hand' | 'attach-active';
    filter: (c: ActiveCard) => boolean;
  };
  openDeckTutor?: boolean;
  blocked?: boolean;
  blockReason?: string;
}

/**
 * Returns whether a Pokémon card has an activatable Ability on the field.
 */
export function getPokemonAbilityLabel(fc: FieldCard): string | null {
  const nm = fc.card.name.trim().toLowerCase();
  if (nm === 'pidgeot ex') return 'QUICK SEARCH';
  if (nm === 'entei v') return 'FLEET-FOOTED (+1)';
  if (nm === 'mew ex') return 'RESTART (TO 3)';
  if (nm === 'bibarel') return 'INCISORS (TO 5)';
  if (nm === 'chien-pao ex') return 'SHIVERY CHILL (+2 ⚡)';
  if (nm === 'gardevoir ex') return 'PSYCHIC EMBRACE';
  if (nm === 'radiant greninja') return 'CONCEALED CARDS';
  return null;
}

/**
 * Resolves a Pokémon's activated Ability on the field (enforcing once-per-turn & Active requirements).
 */
export function resolvePokemonAbility(
  state: DuelState,
  actor: PlayerId,
  fc: FieldCard,
  hand: ActiveCard[],
): PokemonAbilityResult {
  const nm = fc.card.name.trim().toLowerCase();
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
    return { next: state, summary: 'Pokémon not found.', callout: 'NO POKÉMON', blocked: true, blockReason: 'NO POKÉMON' };
  }

  // Gardevoir ex — Psychic Embrace (unlimited per turn! Attaches Psychic Energy from Discard -> +20 self dmg)
  if (nm === 'gardevoir ex') {
    const gyEnergyIdx = grave[actor].findIndex(
      (c) => /energy/i.test(`${c.name} ${c.type ?? ''}`) && /psychic/i.test(`${c.name} ${c.effect ?? ''}`),
    );
    if (gyEnergyIdx < 0) {
      return {
        next: state,
        summary: 'Psychic Embrace: No Psychic Energy in your Discard Pile.',
        callout: 'NO PSYCHIC ENERGY IN DISCARD',
        blocked: true,
        blockReason: 'NO PSYCHIC ENERGY IN DISCARD',
      };
    }
    const target =
      field[actor].find(
        (x) =>
          /psychic/i.test(String(x.card.stats.types ?? '')) &&
          (x.damageTaken ?? 0) + 20 < getPokemonMaxHp(x),
      ) ?? null;
    if (!target) {
      return {
        next: state,
        summary: 'Psychic Embrace cannot be used on a Pokémon that would be Knocked Out.',
        callout: 'WOULD KO TARGET POKÉMON',
        blocked: true,
        blockReason: 'WOULD KO TARGET POKÉMON',
      };
    }
    grave[actor].splice(gyEnergyIdx, 1);
    target.attachedEnergy = (target.attachedEnergy ?? 0) + 1;
    target.damageTaken = (target.damageTaken ?? 0) + 20;
    const summary = `Psychic Embrace attached 1 Energy from Discard to ${target.card.name} (+20 DMG).`;
    return {
      next: { ...state, field, graveyard: grave, lastEvent: summary },
      summary,
      callout: `EMBRACE → ${target.card.name.slice(0, 12).toUpperCase()} ⚡ (+20)`,
    };
  }

  if (slot.usedAbilityThisTurn) {
    return {
      next: state,
      summary: `${slot.card.name} already used its Ability this turn.`,
      callout: 'ABILITY USED THIS TURN',
      blocked: true,
      blockReason: 'ONCE PER TURN ABILITY USED',
    };
  }

  // Pidgeot ex — Quick Search (search deck for ANY card!)
  if (nm === 'pidgeot ex') {
    slot.usedAbilityThisTurn = true;
    return {
      next: { ...state, field, lastEvent: 'Pidgeot ex: Quick Search — pick any card from your Deck!' },
      summary: 'Pidgeot ex activated Quick Search!',
      callout: 'QUICK SEARCH · PICK ANY CARD',
      openDeckTutor: true,
    };
  }

  // Entei V — Fleet-Footed (Active only: draw 1)
  if (nm === 'entei v') {
    if (slot.zone !== 'active') {
      return {
        next: state,
        summary: 'Fleet-Footed only works while Entei V is in the Active Spot.',
        callout: 'MUST BE ACTIVE POKÉMON',
        blocked: true,
        blockReason: 'MUST BE IN ACTIVE SPOT',
      };
    }
    slot.usedAbilityThisTurn = true;
    return {
      next: { ...state, field, lastEvent: 'Entei V Fleet-Footed: Draw 1 card!' },
      summary: 'Entei V Fleet-Footed drew 1 card!',
      callout: 'FLEET-FOOTED · DRAW +1',
      drawCards: 1,
    };
  }

  // Mew ex — Restart (draw until 3 in hand)
  if (nm === 'mew ex') {
    if (hand.length >= 3) {
      return {
        next: state,
        summary: 'Restart: You already have 3 or more cards in hand.',
        callout: 'HAND ALREADY 3+',
        blocked: true,
        blockReason: 'HAND ALREADY HAS 3+ CARDS',
      };
    }
    slot.usedAbilityThisTurn = true;
    return {
      next: { ...state, field, lastEvent: 'Mew ex Restart: Drawing up to 3 cards!' },
      summary: 'Mew ex Restart drew up to 3 cards!',
      callout: 'RESTART · DRAW TO 3',
      drawUntilHandSize: 3,
    };
  }

  // Bibarel — Industrious Incisors (draw until 5 in hand)
  if (nm === 'bibarel') {
    if (hand.length >= 5) {
      return {
        next: state,
        summary: 'Industrious Incisors: You already have 5 or more cards in hand.',
        callout: 'HAND ALREADY 5+',
        blocked: true,
        blockReason: 'HAND ALREADY HAS 5+ CARDS',
      };
    }
    slot.usedAbilityThisTurn = true;
    return {
      next: { ...state, field, lastEvent: 'Bibarel Industrious Incisors: Drawing up to 5 cards!' },
      summary: 'Bibarel Industrious Incisors drew up to 5 cards!',
      callout: 'INCISORS · DRAW TO 5',
      drawUntilHandSize: 5,
    };
  }

  // Chien-Pao ex — Shivery Chill (Active only: search up to 2 Water Energy to hand)
  if (nm === 'chien-pao ex') {
    if (slot.zone !== 'active') {
      return {
        next: state,
        summary: 'Shivery Chill only works while Chien-Pao ex is in the Active Spot.',
        callout: 'MUST BE ACTIVE POKÉMON',
        blocked: true,
        blockReason: 'MUST BE IN ACTIVE SPOT',
      };
    }
    slot.usedAbilityThisTurn = true;
    return {
      next: { ...state, field, lastEvent: 'Chien-Pao ex Shivery Chill: Searched up to 2 Water Energy!' },
      summary: 'Chien-Pao ex Shivery Chill added up to 2 Water Energy to hand!',
      callout: 'SHIVERY CHILL · +2 WATER ⚡',
      searchDeck: {
        maxCount: 2,
        label: 'Water Energy',
        destination: 'hand',
        filter: (c) => /water energy/i.test(c.name) || /basic energy/i.test(c.type ?? ''),
      },
    };
  }

  // Radiant Greninja — Concealed Cards (discard 1 Energy from hand -> draw 2)
  if (nm === 'radiant greninja') {
    const energyIdx = hand.findIndex((c) => /energy/i.test(`${c.name} ${c.type ?? ''}`));
    if (energyIdx < 0) {
      return {
        next: state,
        summary: 'Concealed Cards requires discarding 1 Energy card from your hand.',
        callout: 'NEEDS 1 ENERGY IN HAND',
        blocked: true,
        blockReason: 'NEEDS 1 ENERGY IN HAND TO DISCARD',
      };
    }
    slot.usedAbilityThisTurn = true;
    grave[actor].unshift(hand[energyIdx]);
    return {
      next: { ...state, field, graveyard: grave, lastEvent: 'Radiant Greninja Concealed Cards: Discarded Energy -> Draw 2!' },
      summary: 'Radiant Greninja discarded 1 Energy and drew 2 cards!',
      callout: 'CONCEALED CARDS · DRAW +2',
      discardHandIndex: energyIdx,
      drawCards: 2,
    };
  }

  return {
    next: state,
    summary: `${slot.card.name} has no active field Ability.`,
    callout: 'NO ACTIVE ABILITY',
    blocked: true,
    blockReason: 'NO ACTIVE ABILITY',
  };
}

/**
 * Checks if a Pokémon Trainer requires a target pick (e.g. Switch with 2+ Bench, Boss's Orders
 * with 2+ enemy Bench, Bravery Charm with 2+ Basic Pokémon, Rare Candy with valid Basic+Stage2).
 */
export function getPokemonTrainerTargetRequest(
  card: ActiveCard,
  state: DuelState,
  actor: PlayerId,
  hand: ActiveCard[],
): TargetRequest | null {
  const opp = oppOf(actor);
  const nm = card.name.trim().toLowerCase();
  const myField = state.field?.[actor] ?? [];
  const oppField = state.field?.[opp] ?? [];

  if (nm === 'switch') {
    const bench = myField.filter((fc) => fc.zone === 'bench');
    if (bench.length >= 2) {
      return {
        title: 'SWITCH · PICK BENCH POKÉMON',
        subtitle: 'Choose which Benched Pokémon moves to your Active Spot:',
        candidates: bench.map((fc): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: actor,
          instanceId: fc.instanceId,
          label: fc.card.name,
          sublabel: `HP ${getPokemonMaxHp(fc) - (fc.damageTaken ?? 0)}/${getPokemonMaxHp(fc)} · ⚡${fc.attachedEnergy ?? 0}`,
          tone: 'buff',
        })),
      };
    }
  }

  if (nm.includes("boss's orders") || nm === 'counter catcher') {
    const oppBench = oppField.filter((fc) => fc.zone === 'bench');
    if (oppBench.length >= 2) {
      return {
        title: `${card.name.toUpperCase()} · PICK OPP BENCH`,
        subtitle: 'Choose which opponent Benched Pokémon to drag to Active:',
        candidates: oppBench.map((fc): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: opp,
          instanceId: fc.instanceId,
          label: fc.card.name,
          sublabel: `HP ${getPokemonMaxHp(fc) - (fc.damageTaken ?? 0)}/${getPokemonMaxHp(fc)} · ⚡${fc.attachedEnergy ?? 0}`,
          tone: 'danger',
        })),
      };
    }
  }

  if (nm === 'bravery charm') {
    const basics = myField.filter((fc) => getPokemonStageRank(fc.card) === 0);
    if (basics.length >= 2) {
      return {
        title: 'BRAVERY CHARM (+50 HP) · PICK BASIC',
        subtitle: 'Attach to one of your Basic Pokémon:',
        candidates: basics.map((fc): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: actor,
          instanceId: fc.instanceId,
          label: fc.card.name,
          sublabel: `${fc.zone.toUpperCase()} · HP ${getPokemonMaxHp(fc)} → ${getPokemonMaxHp(fc) + 50}`,
          tone: 'buff',
        })),
      };
    }
  }

  if (nm === 'rare candy') {
    const pairs: TargetCandidate[] = [];
    for (const fc of myField) {
      if (getPokemonStageRank(fc.card) !== 0) continue;
      hand.forEach((hc, hIdx) => {
        if (getPokemonStageRank(hc) === 2 && canPokemonEvolve(fc, hc, state, { viaRareCandy: true }).ok) {
          pairs.push({
            id: `mode:${fc.instanceId}::${hIdx}`,
            kind: 'mode',
            instanceId: fc.instanceId,
            modeId: `${fc.instanceId}::${hIdx}`,
            label: `${fc.card.name} → ${hc.name}`,
            sublabel: `Skip Stage 1 · Evolve into Stage 2 (HP ${hc.stats.hp ?? '?'})`,
            tone: 'buff',
          });
        }
      });
    }
    if (pairs.length >= 2) {
      return {
        title: 'RARE CANDY · CHOOSE EVOLUTION',
        subtitle: 'Select which Basic Pokémon to evolve straight into Stage 2:',
        candidates: pairs,
      };
    }
  }

  return null;
}

/**
 * Computes Pokémon attack damage + authentic secondary attack effects
 * (Charizard ex Burning Darkness, Entei V Burning Rondo, Chien-Pao ex Hail Blade,
 * Mewtwo Psychic, Scream Tail Roaring Scream, Mew ex Genome Hacking, Radiant Greninja
 * Moonlight Shuriken, Cresselia Healing Light, Gardevoir ex Miracle Force, recoil/status/protection).
 */
export function resolvePokemonAttackExtras(params: {
  state: DuelState;
  attacker: PlayerId;
  atkFc: FieldCard;
  defActive: FieldCard | null;
  move: ParsedAttackOption | undefined;
  startingPrizes: number;
  field: Record<PlayerId, FieldCard[]>;
  rng?: () => number;
}): {
  effectiveDamage: number;
  benchDamageTargets: Array<{ instanceId: string; damage: number }>;
  energyCostDiscard: number;
  selfDamage: number;
  grantProtection?: boolean;
  cureAllStatus?: boolean;
  inflictStatus?: 'confused' | 'poisoned' | 'burned' | 'paralyzed' | 'asleep';
  drawCards?: number;
  setCooldown?: boolean;
  extraNotes: string[];
} {
  const { state, attacker, atkFc, defActive, move, startingPrizes, field } = params;
  const rng = params.rng ?? Math.random;
  const opp = oppOf(attacker);
  const nm = atkFc.card.name.trim().toLowerCase();
  const moveName = (move?.name ?? '').trim().toLowerCase();
  let effectiveDamage = move?.damage ?? 0;
  const benchDamageTargets: Array<{ instanceId: string; damage: number }> = [];
  let energyCostDiscard = 0;
  let selfDamage = 0;
  let grantProtection = false;
  let cureAllStatus = false;
  let inflictStatus: 'confused' | 'poisoned' | 'burned' | 'paralyzed' | 'asleep' | undefined;
  let drawCards = 0;
  let setCooldown = false;
  const extraNotes: string[] = [];

  // Charizard ex — Burning Darkness: 180 + 30 per Prize opponent has taken!
  if (nm === 'charizard ex' && moveName.includes('burning darkness')) {
    const oppTaken = Math.max(0, startingPrizes - (state.life[opp] ?? startingPrizes));
    effectiveDamage = 180 + oppTaken * 30;
    if (oppTaken > 0) extraNotes.push(`+${oppTaken * 30} (${oppTaken} opp prize${oppTaken > 1 ? 's' : ''})`);
  }

  // Entei V — Burning Rondo: 20 + 20 per Benched Pokémon (both sides!)
  if (nm === 'entei v' && moveName.includes('burning rondo')) {
    const benchCnt =
      field.p1.filter((x) => x.zone === 'bench').length +
      field.p2.filter((x) => x.zone === 'bench').length;
    effectiveDamage = 20 + benchCnt * 20;
    extraNotes.push(`${benchCnt} benched`);
  }

  // Chien-Pao ex — Hail Blade: discard Water Energy from your Pokémon -> 60× each!
  if (nm === 'chien-pao ex' && moveName.includes('hail blade')) {
    const totalEnergy = field[attacker].reduce((s, x) => s + (x.attachedEnergy ?? 0), 0);
    const defHpLeft = defActive ? Math.max(60, getPokemonMaxHp(defActive) - (defActive.damageTaken ?? 0)) : 180;
    const needed = Math.min(totalEnergy, Math.max(1, Math.ceil(defHpLeft / 60)));
    effectiveDamage = needed * 60;
    // Discard `needed` energy across attacker's Pokémon (starting from bench, then active)
    let left = needed;
    const order = [...field[attacker]].sort((a, b) => (a.zone === 'bench' ? -1 : 1) - (b.zone === 'bench' ? -1 : 1));
    for (const p of order) {
      if (left <= 0) break;
      const take = Math.min(left, p.attachedEnergy ?? 0);
      p.attachedEnergy = (p.attachedEnergy ?? 0) - take;
      left -= take;
    }
    extraNotes.push(`discarded ${needed} ⚡`);
  }

  // Mewtwo — Psychic: 10 + 10 per Energy on Defending Pokémon
  if (nm === 'mewtwo' && moveName.includes('psychic')) {
    const defE = defActive?.attachedEnergy ?? 0;
    effectiveDamage = 10 + defE * 10;
    if (defE > 0) extraNotes.push(`+${defE * 10} vs ⚡${defE}`);
  }

  // Mewtwo — Barrier: discard 1 Energy, prevent damage next turn
  if (nm === 'mewtwo' && moveName.includes('barrier')) {
    energyCostDiscard = 1;
    grantProtection = true;
    extraNotes.push('Barrier shield active');
  }

  // Scream Tail — Roaring Scream: 20 per damage counter on Scream Tail
  if (nm === 'scream tail' && moveName.includes('roaring scream')) {
    const counters = Math.floor((atkFc.damageTaken ?? 0) / 10);
    effectiveDamage = counters * 20;
    extraNotes.push(`${counters} dmg counters × 20`);
  }

  // Mew ex — Genome Hacking: copy opponent Active's strongest attack!
  if (nm === 'mew ex' && moveName.includes('genome hacking') && defActive) {
    const re = /([A-Z][A-Za-z0-9 '\-]{2,26})\s*\((\d+)/g;
    let best = toNum(defActive.card.stats.attack) ?? 60;
    let m: RegExpExecArray | null;
    while ((m = re.exec(defActive.card.effect ?? '')) !== null) {
      best = Math.max(best, Number(m[2]));
    }
    effectiveDamage = best;
    extraNotes.push(`copied ${defActive.card.name} (${best})`);
  }

  // Radiant Greninja — Moonlight Shuriken: discard 2 Energy, 90 dmg to Active + 1 Benched!
  if (nm === 'radiant greninja' && moveName.includes('moonlight shuriken')) {
    energyCostDiscard = 2;
    effectiveDamage = 90;
    const oppBench = field[opp].find((x) => x.zone === 'bench');
    if (oppBench) {
      benchDamageTargets.push({ instanceId: oppBench.instanceId, damage: 90 });
      extraNotes.push(`+90 snipe on ${oppBench.card.name}`);
    }
  }

  // Gardevoir ex — Miracle Force: recover from all Special Conditions
  if (nm === 'gardevoir ex' && moveName.includes('miracle force')) {
    cureAllStatus = true;
  }

  // Cresselia — Healing Light: heal 10 from all your Pokémon
  if (nm === 'cresselia' && moveName.includes('healing light')) {
    for (const p of field[attacker]) {
      p.damageTaken = Math.max(0, (p.damageTaken ?? 0) - 10);
    }
    extraNotes.push('healed allies -10');
  }

  // Frigibax — Collect: draw 1
  if (nm === 'frigibax' && moveName.includes('collect')) {
    drawCards = 1;
    extraNotes.push('draw 1');
  }

  // Charmeleon — Fire Blast: discard 1 Energy
  if (nm === 'charmeleon' && moveName.includes('fire blast')) {
    energyCostDiscard = 1;
  }

  // Zapdos — Thunderbolt: discard all Energy
  if (nm === 'zapdos' && moveName.includes('thunderbolt')) {
    energyCostDiscard = atkFc.attachedEnergy ?? 0;
  }

  // Radiant Charizard — Combustion Blast: cooldown next turn
  if (nm === 'radiant charizard' && moveName.includes('combustion blast')) {
    setCooldown = true;
  }

  // Charmander — Reckless Charge: 10 self recoil
  if (nm === 'charmander' && moveName.includes('reckless charge')) {
    selfDamage = 10;
    extraNotes.push('10 recoil');
  }

  // Coin-flip attacks
  if (nm === 'pikachu' && moveName.includes('thunder jolt')) {
    if (rng() < 0.5) {
      selfDamage = 10;
      extraNotes.push('Tails: 10 recoil');
    }
  }
  if ((nm === 'raichu' || nm === 'zapdos') && moveName === 'thunder') {
    if (rng() < 0.5) {
      selfDamage = 30;
      extraNotes.push('Tails: 30 recoil');
    }
  }
  if (nm === 'raichu' && moveName.includes('agility')) {
    if (rng() >= 0.5) {
      grantProtection = true;
      extraNotes.push('Heads: Agility shield!');
    }
  }
  if (nm === 'bibarel' && moveName.includes('tail smash')) {
    if (rng() < 0.5) {
      effectiveDamage = 0;
      extraNotes.push('Tails: missed!');
    }
  }
  if ((nm === 'ralts' && moveName.includes('confuse ray')) || (nm === 'drifloon' && moveName.includes('ominous wind'))) {
    if (rng() >= 0.5) {
      inflictStatus = 'confused';
      extraNotes.push('Heads: Confused!');
    }
  }

  return {
    effectiveDamage,
    benchDamageTargets,
    energyCostDiscard,
    selfDamage,
    grantProtection,
    cureAllStatus,
    inflictStatus,
    drawCards: drawCards > 0 ? drawCards : undefined,
    setCooldown,
    extraNotes,
  };
}
