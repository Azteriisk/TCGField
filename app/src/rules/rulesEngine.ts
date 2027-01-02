import type {
  ActiveCard,
  CardMechanics,
  CardPosition,
  DuelState,
  FieldCard,
  FieldZoneId,
  GameConfig,
  MatchLogEntry,
  ParsedAttackOption,
  PendingReaction,
  PlayerId,
  StatusCondition,
  TurnStep,
} from '../types.ts';
import {
  executeYgoFusionOption,
  getSpecialSummonEligibility,
  getYgoSpellTrapKind,
  isHomebrewCounterCard,
  isHomebrewSpellCard,
  isPkmnEnergyCard,
  isPkmnEvolutionCard,
  isPkmnTrainerCard,
  isYgoHandActivatableTrap,
  isYgoJinzoActive,
  resolveHomebrewCounterEffect,
  resolveHomebrewSpellEffect,
  resolveMtgSpellEffect,
  resolveOnPlayBonus,
  resolvePokemonTrainerEffect,
  resolveYgoSpellOrTrapEffect,
  type CardEffectContext,
  type DeckSearchInstruction,
  type GyCandidate,
  type TargetRequest,
} from './cardEffects.ts';
import {
  applyMtgCastTriggers,
  applyMtgManaPayment,
  applyMtgProliferate,
  findPlayableMtgCounterspell,
  getMtgDynamicStatBonus,
  hasMtgKeyword,
  isMtgCreatureCard,
  makeMtgTokenFieldCard,
  planMtgManaPayment,
  resolveMtgPermanentAbility,
} from './mtgMechanics.ts';
import {
  canPokemonEvolve,
  getPokemonAttackEnergyCost,
  getPokemonMaxHp,
  getPokemonRetreatCost,
  hasBaxcaliburSuperCold,
  resolvePokemonAbility,
  resolvePokemonAttackExtras,
} from './pokemonMechanics.ts';
import {
  detectYgoHandTrap,
  findYgoFusionOptions,
  isYgoCardNegated,
  isYgoMonsterProtectedFromDestroy,
  resolveYgoFieldAbility,
} from './ygoMechanics.ts';
import {
  applyHomebrewDamageAbsorption,
  getHomebrewCardCost,
  getHomebrewDynamicPowerBonus,
  getHomebrewTurnEnergy,
  hasHomebrewRush,
  hasHomebrewTaunt,
} from './homebrewMechanics.ts';

let logIdSeq = 1;
let promptIdSeq = 1;
let slotIdSeq = 1;
let reactionIdSeq = 1;

const TURN_STEPS: TurnStep[] = ['DRAW', 'MAIN', 'BATTLE', 'END'];

const SHOE_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SHOE_SUITS = ['S', 'H', 'D', 'C'];

export function createShuffledDeckShoe(): string[] {
  const deck: string[] = [];
  for (const s of SHOE_SUITS) {
    for (const r of SHOE_RANKS) deck.push(`${r}${s}`);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function drawFromDeckShoe(state: DuelState): { cardCode: string; nextShoe: string[] } {
  const source =
    state.deckShoe && state.deckShoe.length > 0
      ? [...state.deckShoe]
      : createShuffledDeckShoe();
  const cardCode = source.shift()!;
  return { cardCode, nextShoe: source };
}

export function detectWinner(
  game: GameConfig,
  life: Record<PlayerId, number>,
): PlayerId | 'draw' | null {
  if (game.id === 'pokemon') {
    // Prizes count down to 0: the player who takes all their own prizes wins
    if (life.p1 <= 0 && life.p2 <= 0) return 'draw';
    if (life.p1 <= 0) return 'p1';
    if (life.p2 <= 0) return 'p2';
    return null;
  }
  if (game.id === 'playing-cards') {
    if (life.p1 <= 0 && life.p2 <= 0) return 'draw';
    if (life.p1 <= 0) return 'p2';
    if (life.p2 <= 0) return 'p1';
    if (life.p1 >= 52 && life.p2 >= 52) return 'draw';
    if (life.p1 >= 52) return 'p1';
    if (life.p2 >= 52) return 'p2';
    return null;
  }
  if (life.p1 <= 0 && life.p2 <= 0) return 'draw';
  if (life.p1 <= 0) return 'p2';
  if (life.p2 <= 0) return 'p1';
  return null;
}

function opponentOf(p: PlayerId): PlayerId {
  return p === 'p1' ? 'p2' : 'p1';
}

function toNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const m = val.match(/-?\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

function ensureField(state: DuelState): Record<PlayerId, FieldCard[]> {
  if (state.field) {
    return {
      p1: (state.field.p1 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
      p2: (state.field.p2 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
    };
  }
  const out: Record<PlayerId, FieldCard[]> = { p1: [], p2: [] };
  for (const p of ['p1', 'p2'] as const) {
    const c = state.activeCard[p];
    if (c) {
      out[p].push({
        instanceId: `legacy-${p}-${slotIdSeq++}`,
        zone: 'monster',
        card: c,
        position: c.position ?? 'attack',
        tapped: Boolean(c.tapped),
        summonedOnTurn: state.turnNumber ?? 1,
        damageTaken: c.damageTaken ?? 0,
        attachedEnergy: 0,
        counters: 0,
        statusCondition: null,
      });
    }
  }
  return out;
}

function getSelectedFieldCard(
  field: Record<PlayerId, FieldCard[]>,
  selectedSlot: Record<PlayerId, string | null> | undefined,
  p: PlayerId,
): FieldCard | null {
  const list = field[p];
  if (!list || list.length === 0) return null;
  const selId = selectedSlot?.[p];
  if (selId) {
    const hit = list.find((fc) => fc.instanceId === selId);
    if (hit) return hit;
  }
  const front = list.find((fc) => fc.zone === 'active' || fc.zone === 'monster' || fc.zone === 'battlefield' || fc.zone === 'hand');
  return front ?? list[0];
}

export function syncActiveCards(state: DuelState): DuelState {
  const field = ensureField(state);
  const sel: Record<PlayerId, string | null> = {
    p1: state.selectedSlot?.p1 ?? null,
    p2: state.selectedSlot?.p2 ?? null,
  };
  const nextActive: Record<PlayerId, ActiveCard | null> = { p1: null, p2: null };
  for (const p of ['p1', 'p2'] as const) {
    const fc = getSelectedFieldCard(field, sel, p);
    sel[p] = fc?.instanceId ?? null;
    nextActive[p] = fc
      ? {
          ...fc.card,
          position: fc.position,
          tapped: fc.tapped,
          damageTaken: fc.damageTaken,
        }
      : null;
  }
  return {
    ...state,
    field,
    selectedSlot: sel,
    activeCard: nextActive,
  };
}

function applyDamageTelemetry(
  state: DuelState,
  actor: PlayerId,
  cardName: string,
  lifeChanges: Array<{ player: PlayerId; delta: number }>,
): Pick<DuelState, 'damageDealt' | 'biggestHit'> {
  const damageDealt: Record<PlayerId, number> = {
    p1: state.damageDealt?.p1 ?? 0,
    p2: state.damageDealt?.p2 ?? 0,
  };
  let biggestHit = state.biggestHit ?? null;

  for (const ch of lifeChanges) {
    if (ch.delta < 0) {
      const dmg = Math.abs(ch.delta);
      const dealer = opponentOf(ch.player);
      const dealerCard =
        dealer === actor ? cardName : (state.activeCard[dealer]?.name ?? cardName);
      damageDealt[dealer] += dmg;
      if (!biggestHit || dmg > biggestHit.amount) {
        biggestHit = { player: dealer, amount: dmg, cardName: dealerCard };
      }
    }
  }
  return { damageDealt, biggestHit };
}

function pushLog(state: DuelState, actor: PlayerId, summary: string): MatchLogEntry[] {
  const entry: MatchLogEntry = {
    id: logIdSeq++,
    turn: state.turnNumber,
    actor,
    summary,
    ts: Date.now(),
  };
  return [entry, ...(state.actionLog ?? [])].slice(0, 24);
}

const KEYWORD_PATTERNS: Array<[string, RegExp]> = [
  ['Flying', /\bflying\b/i],
  ['Reach', /\breach\b/i],
  ['Trample', /\btrample\b/i],
  ['Lifelink', /\blifelink\b/i],
  ['Deathtouch', /\bdeathtouch\b/i],
  ['First Strike', /\bfirst strike\b/i],
  ['Haste', /\bhaste\b/i],
  ['Vigilance', /\bvigilance\b/i],
  ['Piercing', /\bpiercing\b/i],
  ['Direct Attack', /\battack directly\b/i],
  ['Counter', /\bcounter target\b|\bnegate\b/i],
  ['Quick-Play', /\bquick-play\b|\binstant\b/i],
  ['Flip', /\bflip:\b|\bflip a coin\b/i],
];

export function extractCardMechanics(gameId: string, card: ActiveCard): CardMechanics {
  const typeText = `${card.type ?? ''} ${card.stats.typeLine ?? ''} ${card.stats.attribute ?? ''}`.toLowerCase();
  const effectText = card.effect ?? '';
  const lowerEff = effectText.toLowerCase();

  let cardClass: CardMechanics['cardClass'] = 'custom';
  if (gameId === 'yugioh') {
    const ygoKind = getYgoSpellTrapKind(card);
    if (ygoKind === 'normal-trap' || ygoKind === 'continuous-trap') cardClass = 'trap';
    else if (ygoKind === 'normal-spell' || ygoKind === 'continuous-spell') cardClass = 'spell';
    else cardClass = 'monster';
  } else if (gameId === 'mtg') {
    if (/\binstant\b|\bsorcery\b/.test(typeText)) cardClass = 'instant';
    else if (/\bland\b/.test(typeText) && !/\bcreature\b/.test(typeText)) cardClass = 'land';
    else if (/\bcreature\b/.test(typeText) || toNumber(card.stats.power) !== null) cardClass = 'creature';
    else cardClass = 'permanent';
  } else if (gameId === 'pokemon') {
    cardClass = 'pokemon';
  } else if (gameId === 'playing-cards') {
    cardClass = 'playing-card';
  }

  const keywords: string[] = [];
  for (const [label, rx] of KEYWORD_PATTERNS) {
    if (rx.test(effectText) || rx.test(typeText)) keywords.push(label);
  }

  const triggers: string[] = [];
  if (cardClass === 'trap') triggers.push('On Opponent Attack / Reaction');
  if (/\bwhen (?:this|.*? is) summoned\b|\benters the battlefield\b/i.test(lowerEff)) {
    triggers.push('On Summon / ETB');
  }
  if (/\bonce per turn\b/i.test(lowerEff)) triggers.push('Once Per Turn');
  if (/\bwhen an opponent'?s monster declares an attack\b/i.test(lowerEff)) {
    triggers.push('Triggers on Attack');
  }
  if (/\bdeals?\s+\d+\s+damage\b/i.test(lowerEff)) triggers.push('Deal Damage Effect');
  if (/\b(?:gain|heal|recover)\s+\d+/i.test(lowerEff)) triggers.push('Heal / Gain Effect');
  if (/\bdestroy all\b|\bdestroy target\b/i.test(lowerEff)) triggers.push('Destruction Effect');

  const attacks: ParsedAttackOption[] = [];
  if (gameId === 'pokemon') {
    const atkStat = String(card.stats.attack ?? '').trim();
    const statMatch = atkStat.match(/^(.+?)\s*\((\d+)[+×x\-]?\)/);
    if (statMatch) {
      attacks.push({ name: statMatch[1].trim(), damage: Number(statMatch[2]) });
    }
    const re = /([A-Z][A-Za-z0-9 '\-]{2,28})\s*\((\d+)[+×x\-]?\)(?::\s*([^|]+))?/g;
    let found: RegExpExecArray | null;
    while ((found = re.exec(effectText)) !== null) {
      const nm = found[1].trim();
      if (!attacks.some((a) => a.name.toLowerCase() === nm.toLowerCase())) {
        attacks.push({ name: nm, damage: Number(found[2]), text: found[3]?.trim() });
      }
    }
    // Also capture 0-damage / effect-only Pokémon attacks (e.g. "Confuse Ray: Your opponent's Active...")
    if (attacks.length === 0 && atkStat && atkStat !== '-') {
      const cleanName = atkStat.replace(/\s*\([^)]*\)\s*$/, '').trim() || atkStat;
      attacks.push({ name: cleanName, damage: toNumber(atkStat) ?? 0 });
    }
    if (attacks.length === 0 && effectText) {
      const namedRe = /([A-Z][A-Za-z0-9 '\-]{2,26}):\s*([^|]+)/g;
      let nmFound: RegExpExecArray | null;
      while ((nmFound = namedRe.exec(effectText)) !== null) {
        const nm = nmFound[1].trim();
        if (/^(weakness|resistance|retreat|ability|poké-body|poké-power)/i.test(nm)) continue;
        const body = nmFound[2].trim();
        const dmgHit = body.match(/(\d+)\s+damage/i);
        attacks.push({ name: nm, damage: dmgHit ? Number(dmgHit[1]) : 0, text: body });
      }
    }
  } else if (gameId === 'yugioh') {
    const atk = toNumber(card.stats.atk);
    if (atk !== null && cardClass === 'monster') attacks.push({ name: 'Attack', damage: atk });
  } else if (gameId === 'mtg') {
    const pwr = toNumber(card.stats.power);
    if (pwr !== null && cardClass === 'creature') attacks.push({ name: 'Combat Strike', damage: pwr });
    const dmgMatch = effectText.match(/deals?\s+(\d+)\s+damage/i);
    if (dmgMatch && !attacks.some((a) => a.damage === Number(dmgMatch[1]))) {
      attacks.push({ name: card.name, damage: Number(dmgMatch[1]), text: effectText });
    }
  } else if (gameId !== 'playing-cards') {
    const first = toNumber(card.stats.power ?? card.stats.atk ?? Object.values(card.stats)[0]);
    if (first !== null && first > 0) attacks.push({ name: 'Strike', damage: first });
  }

  return { cardClass, keywords, triggers, attacks };
}

export function requiredYgoTributes(card: ActiveCard): number {
  const lvl = toNumber(card.stats.level) ?? 0;
  if (lvl >= 7) return 2;
  if (lvl >= 5) return 1;
  return 0;
}

export function pokemonPrizeValue(card: ActiveCard): number {
  const txt = `${card.name} ${card.type ?? ''}`.toLowerCase();
  if (/\bvmax\b|\btag team\b/.test(txt)) return 3;
  if (/\bex\b|\bgx\b|\bvstar\b|\b v\b/.test(txt)) return 2;
  return 1;
}

// ---------------------------------------------------------------------------
// Blackjack Hand Evaluation (Exact Soft / Hard Ace Math)
// ---------------------------------------------------------------------------
export interface BlackjackScore {
  total: number;
  soft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
}

export function evaluateBlackjackHand(cards: ActiveCard[]): BlackjackScore {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    const r = String(c.stats.rank ?? '').toUpperCase();
    if (r === 'A') {
      aces++;
      total += 11;
    } else if (r === 'K' || r === 'Q' || r === 'J' || r === '10') {
      total += 10;
    } else {
      const n = toNumber(r) ?? toNumber(c.stats.value) ?? 0;
      total += Math.min(10, Math.max(0, n));
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return {
    total,
    soft: aces > 0,
    isBlackjack: cards.length === 2 && total === 21,
    isBust: total > 21,
  };
}

// ---------------------------------------------------------------------------
// Strict Logical Per-Seat Display Visibility Resolver
// ---------------------------------------------------------------------------
export interface FieldPipInfo {
  instanceId: string;
  active: boolean;
  faceDown?: boolean;
  backrow?: boolean;
  tapped?: boolean;
}

export interface SeatDisplayResult {
  card: ActiveCard | null;
  fieldCard: FieldCard | null;
  faceDown: boolean;
  position: CardPosition;
  tapped: boolean;
  viewingOpponent: boolean;
  badgeText?: string;
  fieldPips: FieldPipInfo[];
}

export function resolveSeatDisplay(
  state: DuelState,
  game: GameConfig,
  seat: PlayerId,
  localInspectId?: string | null,
): SeatDisplayResult {
  const field = ensureField(state);
  const myList = field[seat];
  const oppSeat = opponentOf(seat);
  const oppList = field[oppSeat];
  const selId = state.selectedSlot?.[seat] ?? null;

  const fieldPips: FieldPipInfo[] = myList.slice(0, 10).map((fc) => ({
    instanceId: fc.instanceId,
    active: fc.instanceId === selId || fc.zone === 'active',
    faceDown: Boolean(fc.faceDown),
    backrow: fc.zone === 'spell-trap' || fc.zone === 'bench',
    tapped: Boolean(fc.tapped),
  }));

  // 1. Active spotlight (e.g. spell/trap activation or combat reveal) — strictly masks opponent's face-down!
  if (state.spotlight && state.spotlight.expiresAt > Date.now()) {
    const isHidden = state.spotlight.owner !== seat && Boolean(state.spotlight.faceDown);
    return {
      card: isHidden ? { id: 'hidden-card', name: 'Set Card', stats: {}, source: 'custom' } : state.spotlight.card,
      fieldCard: null,
      faceDown: isHidden,
      position: 'attack',
      tapped: false,
      viewingOpponent: state.spotlight.owner !== seat,
      badgeText: state.spotlight.label,
      fieldPips,
    };
  }

  // 2. Manual inspect of a specific opponent card — strictly masks face-down opponent cards!
  if (localInspectId) {
    const oppHitIdx = oppList.findIndex((fc) => fc.instanceId === localInspectId);
    const oppHit = oppHitIdx >= 0 ? oppList[oppHitIdx] : undefined;
    if (oppHit) {
      // In Blackjack, dealer's 1st card (upcard) is visible unless explicitly faceDown; 2nd+ hole card stays hidden until Showdown!
      const isBjHoleHidden =
        game.id === 'playing-cards' &&
        state.variant === 'blackjack' &&
        !state.blackjackRevealed &&
        (Boolean(oppHit.faceDown) || oppHitIdx > 0 || oppList.length === 1);
      const isHidden = Boolean(oppHit.faceDown) || isBjHoleHidden;
      return {
        card: isHidden ? { id: 'hidden-opp', name: 'Hidden Card', stats: {}, source: 'custom' } : oppHit.card,
        fieldCard: isHidden ? null : oppHit,
        faceDown: isHidden,
        position: oppHit.position,
        tapped: Boolean(oppHit.tapped),
        viewingOpponent: true,
        badgeText: isHidden ? 'HIDDEN' : 'OPP',
        fieldPips,
      };
    }
    const myHit = myList.find((fc) => fc.instanceId === localInspectId);
    if (myHit) {
      return {
        card: myHit.card,
        fieldCard: myHit,
        faceDown: Boolean(myHit.faceDown),
        position: myHit.position,
        tapped: Boolean(myHit.tapped),
        viewingOpponent: false,
        badgeText: myHit.faceDown ? 'SET' : undefined,
        fieldPips,
      };
    }
  }

  // 3. Blackjack: show your latest card + live hand total badge
  if (game.id === 'playing-cards' && state.variant === 'blackjack') {
    const myHand = myList.filter((fc) => fc.zone === 'hand').map((fc) => fc.card);
    const score = evaluateBlackjackHand(myHand);
    const top = myList[myList.length - 1] ?? null;
    const badge =
      myHand.length === 0
        ? undefined
        : score.isBlackjack
          ? 'BLACKJACK'
          : score.isBust
            ? `BUST ${score.total}`
            : score.soft
              ? `SOFT ${score.total}`
              : `${score.total}`;
    return {
      card: top?.card ?? null,
      fieldCard: top,
      faceDown: false,
      position: 'attack',
      tapped: false,
      viewingOpponent: false,
      badgeText: badge,
      fieldPips,
    };
  }

  // 4. Default: your own focused card ONLY (never hijacks opponent's glass when browsing!)
  const focused = getSelectedFieldCard(field, state.selectedSlot, seat);
  if (!focused) {
    return {
      card: null,
      fieldCard: null,
      faceDown: false,
      position: 'attack',
      tapped: false,
      viewingOpponent: false,
      fieldPips,
    };
  }

  let badge: string | undefined;
  if (focused.faceDown) badge = 'SET';
  else if (focused.statusCondition) badge = focused.statusCondition.slice(0, 3).toUpperCase();
  else if ((focused.counters ?? 0) > 0) badge = `+${focused.counters}/+${focused.counters}`;
  else if (game.id === 'pokemon' && (focused.attachedEnergy ?? 0) > 0) {
    badge = `⚡${focused.attachedEnergy}`;
  } else if (game.id === 'playing-cards' && state.variant === 'war' && (state.warPot ?? 0) > 0) {
    badge = `WAR ${state.warPot}`;
  }

  return {
    card: focused.card,
    fieldCard: focused,
    faceDown: Boolean(focused.faceDown),
    position: focused.position,
    tapped: Boolean(focused.tapped),
    viewingOpponent: false,
    badgeText: badge,
    fieldPips,
  };
}

// ---------------------------------------------------------------------------
// Summon / Set / Cast Multi-Card Placement & Real Card Effect Resolution
// ---------------------------------------------------------------------------
export interface SummonOptions extends CardEffectContext {
  faceDown?: boolean;
  zone?: FieldZoneId;
  tributeIds?: string[];
  isSpecialSummon?: boolean;
  bypassReaction?: boolean;
  bypassMana?: boolean;
}

export interface SummonResolution {
  next: DuelState;
  summary: string;
  lifeChanges?: Array<{ player: PlayerId; delta: number }>;
  blocked?: boolean;
  blockReason?: string;
  needsTributes?: number;
  needsGyTarget?: { title: string; candidates: GyCandidate[] };
  needsTarget?: TargetRequest;
  drawCards?: number;
  discardHandFirst?: boolean;
  discardHandIndices?: number[];
  removeDeckIndices?: number[];
  returnToDeckCards?: ActiveCard[];
  returnToHandCards?: ActiveCard[];
  returnToOppHand?: ActiveCard[];
  discardOppHandIndices?: number[];
  searchDeck?: DeckSearchInstruction;
  callout?: string;
  calloutColor?: string;
}

function bumpPlays(state: DuelState, actor: PlayerId): Record<PlayerId, number> {
  return {
    p1: (state.playsThisTurn?.p1 ?? 0) + (actor === 'p1' ? 1 : 0),
    p2: (state.playsThisTurn?.p2 ?? 0) + (actor === 'p2' ? 1 : 0),
  };
}

export function resolveSummonRule(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  card: ActiveCard,
  opts: SummonOptions = {},
): SummonResolution {
  let workingState = state;
  const mech = extractCardMechanics(game.id, card);
  const casual = Boolean(state.casualMode);
  const opp = opponentOf(actor);
  const extraLifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  let mtgPaidXValue = 0;
  let mtgAutoTapNote = '';
  let mtgCastNotes: string[] = [];

  // ---- 0a. MTG Real Mana Cost Enforcement & Automatic Land / Mana-Rock Auto-Tapper ----
  if (
    game.id === 'mtg' &&
    mech.cardClass !== 'land' &&
    !casual &&
    !opts.isSpecialSummon &&
    !opts.bypassMana &&
    String(card.stats.manaCost ?? '').trim() !== ''
  ) {
    // Check if overloaded Cyclonic Rift ({6}{U}) was selected!
    const isOverload = card.name.trim().toLowerCase() === 'cyclonic rift' && opts.modeId === 'overload';
    const plan = planMtgManaPayment(card, workingState, actor, {
      isCommanderCast: opts.isCommanderCast,
      commanderInZone: opts.commanderInZone,
      forcedCost: isOverload
        ? {
            raw: '{6}{U}',
            generic: 6,
            colored: { W: 0, U: 1, B: 0, R: 0, G: 0 },
            colorless: 0,
            xCount: 0,
            phyrexian: [],
            hybrid: [],
            cmc: 7,
          }
        : undefined,
    });
    if (!plan.canPay) {
      const reason = plan.reason ?? `NOT ENOUGH MANA FOR ${card.name.toUpperCase()}`;
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, reason), lastEvent: reason },
        summary: reason,
        blocked: true,
        blockReason: reason,
      };
    }

    // For Instants/Sorceries that need an interactive Target Picker, ask for target BEFORE tapping lands!
    if (mech.cardClass === 'instant' && !opts.targetInstanceId && !opts.targetPlayer && !opts.modeId) {
      const probe = resolveMtgSpellEffect(workingState, actor, card, opts);
      if (probe.needsTarget) {
        return {
          next: workingState,
          summary: probe.summary,
          blocked: true,
          needsTarget: probe.needsTarget,
        };
      }
    }

    const paid = applyMtgManaPayment(workingState, actor, plan);
    workingState = paid.next;
    extraLifeChanges.push(...paid.lifeChanges);
    mtgPaidXValue = plan.xValue;
    if (paid.tappedCount > 0) {
      mtgAutoTapNote = ` (tapped ${paid.tappedCount})`;
    }
    if (opts.isCommanderCast) {
      workingState = {
        ...workingState,
        commanderCastCount: {
          p1: (workingState.commanderCastCount?.p1 ?? 0) + (actor === 'p1' ? 1 : 0),
          p2: (workingState.commanderCastCount?.p2 ?? 0) + (actor === 'p2' ? 1 : 0),
        },
      };
    }
  }

  // ---- 0b. Homebrew Energy Pool Cost Enforcement ----
  if (
    game.id !== 'yugioh' &&
    game.id !== 'mtg' &&
    game.id !== 'pokemon' &&
    game.id !== 'playing-cards' &&
    !casual &&
    !opts.isSpecialSummon &&
    !opts.bypassMana
  ) {
    const cost = getHomebrewCardCost(card);
    const haveEnergy =
      workingState.manaPool?.[actor] !== undefined
        ? workingState.manaPool[actor]
        : getHomebrewTurnEnergy(workingState.turnNumber ?? 1);
    if (cost > 0) {
      if (haveEnergy < cost) {
        const reason = `NEEDS ${cost} ENERGY (HAVE ${haveEnergy})`;
        return {
          next: { ...workingState, actionLog: pushLog(workingState, actor, reason), lastEvent: reason },
          summary: reason,
          blocked: true,
          blockReason: reason,
        };
      }
      // If Homebrew spell needs a target picker, prompt before deducting energy!
      if (isHomebrewSpellCard(card) && !opts.targetInstanceId && !opts.targetPlayer) {
        const probe = resolveHomebrewSpellEffect(workingState, actor, card, opts);
        if (probe.needsTarget) {
          return {
            next: workingState,
            summary: probe.summary,
            blocked: true,
            needsTarget: probe.needsTarget,
          };
        }
      }
      workingState = {
        ...workingState,
        manaPool: {
          p1: actor === 'p1' ? haveEnergy - cost : (workingState.manaPool?.p1 ?? getHomebrewTurnEnergy(workingState.turnNumber ?? 1)),
          p2: actor === 'p2' ? haveEnergy - cost : (workingState.manaPool?.p2 ?? getHomebrewTurnEnergy(workingState.turnNumber ?? 1)),
        },
      };
    }
  }

  const field = ensureField(workingState);
  const nextGrave: Record<PlayerId, ActiveCard[]> = {
    p1: [...(workingState.graveyard?.p1 ?? [])],
    p2: [...(workingState.graveyard?.p2 ?? [])],
  };

  // ---- 1. MTG Instant / Sorcery & Counterspell Reaction Window ----
  if (game.id === 'mtg' && mech.cardClass !== 'land' && !opts.bypassReaction && !casual) {
    const handCounter =
      opts.opponentHand && opts.opponentHand.length > 0
        ? findPlayableMtgCounterspell(workingState, opp, opts.opponentHand, card)
        : null;
    const boardCounter =
      mech.cardClass === 'instant' &&
      !opts.zone &&
      field[opp].some((fc) => {
        const m = extractCardMechanics(game.id, fc.card);
        return m.keywords.includes('Counter') || m.cardClass === 'instant';
      });
    const uncounterable = /can't be countered/i.test(card.effect ?? '');

    if (!uncounterable && (handCounter || boardCounter)) {
      const rx: PendingReaction = {
        id: reactionIdSeq++,
        kind: 'counter-spell',
        actor,
        responder: opp,
        sourceCard: card,
        handTrapCardName: handCounter?.card.name,
        handTrapIndex: handCounter?.handIndex,
        handTrapReason: 'cast-spell',
        pendingSpellTargetId: opts.targetInstanceId,
        pendingSpellPlayerTarget: opts.targetPlayer,
        detail: handCounter
          ? `${actor.toUpperCase()} cast ${card.name} — Cast ${handCounter.card.name} from hand?`
          : `${actor.toUpperCase()} cast ${card.name} — Respond?`,
      };
      const summary = `${actor.toUpperCase()} cast ${card.name} (waiting for response)`;
      return {
        next: syncActiveCards({
          ...workingState,
          field,
          graveyard: nextGrave,
          phase: 'ACTIVATED',
          playsThisTurn: bumpPlays(workingState, actor),
          pendingReaction: rx,
          spotlight: { card, owner: actor, label: 'STACK', expiresAt: Date.now() + 2600 },
          actionLog: pushLog(workingState, actor, summary),
          lastEvent: summary,
        }),
        summary,
        lifeChanges: extraLifeChanges.length > 0 ? extraLifeChanges : undefined,
        callout: `CAST ${card.name.slice(0, 14).toUpperCase()} (STACK)`,
        calloutColor: '#E5A93B',
      };
    }
  }

  if (game.id === 'mtg' && mech.cardClass === 'instant') {
    const effRes = resolveMtgSpellEffect(workingState, actor, card, opts);
    if (effRes.blocked) {
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, effRes.summary), lastEvent: effRes.summary },
        summary: effRes.summary,
        blocked: true,
        blockReason: effRes.blockReason,
        needsTarget: effRes.needsTarget,
      };
    }
    // Apply MTG noncreature cast triggers (Prowess, Slickshot, Eidolon, Flux Channeler, Inexorable Tide)!
    const castTrig = applyMtgCastTriggers(effRes.next, actor, card, true);
    const allLifeChanges = [...extraLifeChanges, ...effRes.lifeChanges, ...castTrig.lifeChanges];
    const nextLife = { ...castTrig.next.life };
    let oppLostLife = Boolean(castTrig.next.opponentLostLifeThisTurn?.[actor]);
    let actorGained = castTrig.next.lifeGainedThisTurn?.[actor] ?? 0;
    for (const ch of allLifeChanges) {
      if (ch.delta < 0 && (castTrig.next.playerProtectedUntilTurn?.[ch.player] ?? 0) >= (castTrig.next.turnNumber ?? 1)) {
        continue;
      }
      nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
      if (ch.player === opp && ch.delta < 0) oppLostLife = true;
      if (ch.player === actor && ch.delta > 0) actorGained += ch.delta;
    }
    const tel = applyDamageTelemetry(workingState, actor, card.name, allLifeChanges);
    const trigNote = castTrig.notes.length > 0 ? ` · ${castTrig.notes.join(', ')}` : '';
    const finalSummary = `${effRes.summary}${mtgAutoTapNote}${trigNote}`;
    return {
      next: syncActiveCards({
        ...castTrig.next,
        life: nextLife,
        winner: workingState.winner ?? detectWinner(game, nextLife),
        damageDealt: tel.damageDealt,
        biggestHit: tel.biggestHit,
        opponentLostLifeThisTurn: {
          p1: Boolean(castTrig.next.opponentLostLifeThisTurn?.p1) || (actor === 'p1' && oppLostLife),
          p2: Boolean(castTrig.next.opponentLostLifeThisTurn?.p2) || (actor === 'p2' && oppLostLife),
        },
        lifeGainedThisTurn: {
          p1: actor === 'p1' ? actorGained : (castTrig.next.lifeGainedThisTurn?.p1 ?? 0),
          p2: actor === 'p2' ? actorGained : (castTrig.next.lifeGainedThisTurn?.p2 ?? 0),
        },
        playsThisTurn: bumpPlays(workingState, actor),
        step: workingState.step === 'DRAW' ? 'MAIN' : workingState.step,
        cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
        actionLog: pushLog(workingState, actor, finalSummary),
        lastEvent: finalSummary,
      }),
      summary: finalSummary,
      lifeChanges: allLifeChanges,
      drawCards: effRes.drawCards,
      discardHandIndices: effRes.discardHandIndices,
      returnToOppHand: effRes.returnToOppHand,
      discardOppHandIndices: effRes.discardOppHandIndices,
      searchDeck: effRes.searchDeck,
      callout: effRes.callout,
      calloutColor: effRes.calloutColor,
    };
  }

  // Trigger MTG cast triggers for non-land permanents (Artifacts, Enchantments, Planeswalkers, Creatures)
  if (game.id === 'mtg' && mech.cardClass !== 'land' && !opts.isSpecialSummon) {
    const castTrig = applyMtgCastTriggers(workingState, actor, card, !isMtgCreatureCard(card));
    workingState = castTrig.next;
    extraLifeChanges.push(...castTrig.lifeChanges);
    mtgCastNotes = castTrig.notes;
  }

  // ---- 2. MTG 1-Land-Per-Turn Guard ----
  const landsPlayed = {
    p1: workingState.landsPlayedThisTurn?.p1 ?? 0,
    p2: workingState.landsPlayedThisTurn?.p2 ?? 0,
  };
  if (game.id === 'mtg' && mech.cardClass === 'land') {
    if (!casual && !opts.isSpecialSummon && landsPlayed[actor] >= 1) {
      const summary = 'Already played 1 Land this turn.';
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, summary), lastEvent: summary },
        summary,
        blocked: true,
        blockReason: '1 LAND PER TURN LIMIT',
      };
    }
    landsPlayed[actor] += 1;
  }

  // ---- 3. Pokémon Energy, Trainer & Strict Evolution Handling ----
  if (game.id === 'pokemon' && isPkmnEnergyCard(card)) {
    const att = resolveAttachEnergy(workingState, actor);
    if (att.next === workingState || /already attached|no pokémon/i.test(att.summary)) {
      return {
        next: att.next,
        summary: att.summary,
        blocked: true,
        blockReason: /no pokémon/i.test(att.summary)
          ? 'PLAY A BASIC POKÉMON FIRST'
          : '1 ENERGY PER TURN LIMIT',
      };
    }
    return {
      next: {
        ...att.next,
        playsThisTurn: bumpPlays(workingState, actor),
        cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
      },
      summary: att.summary,
      callout: '+1 ENERGY ⚡ ATTACHED',
      calloutColor: '#FACC15',
    };
  }

  if (game.id === 'pokemon' && isPkmnTrainerCard(card)) {
    const tr = resolvePokemonTrainerEffect(workingState, actor, card, opts);
    if (tr.blocked) {
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, tr.summary), lastEvent: tr.summary },
        summary: tr.summary,
        blocked: true,
        blockReason: tr.blockReason,
        needsTarget: tr.needsTarget,
      };
    }
    return {
      next: syncActiveCards({
        ...tr.next,
        playsThisTurn: bumpPlays(workingState, actor),
        step: workingState.step === 'DRAW' ? 'MAIN' : workingState.step,
        cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
        actionLog: pushLog(workingState, actor, tr.summary),
        lastEvent: tr.summary,
      }),
      summary: tr.summary,
      drawCards: tr.drawCards,
      discardHandFirst: tr.discardHandFirst,
      discardHandIndices: tr.discardHandIndices,
      returnToDeckCards: tr.returnToDeckCards,
      returnToHandCards: tr.returnToHandCards,
      searchDeck: tr.searchDeck,
      callout: tr.callout,
      calloutColor: tr.calloutColor,
    };
  }

  if (game.id === 'pokemon' && isPkmnEvolutionCard(card) && !casual && !opts.isSpecialSummon) {
    const eligible = field[actor].filter((fc) => canPokemonEvolve(fc, card, workingState).ok);
    if (eligible.length === 0) {
      const sampleTarget = field[actor].find((fc) => fc.instanceId === workingState.selectedSlot?.[actor]) ?? field[actor][0];
      const reason = sampleTarget
        ? (canPokemonEvolve(sampleTarget, card, workingState).reason ?? 'NO MATCHING PRE-EVOLUTION READY')
        : 'PLAY A BASIC POKÉMON FIRST';
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, reason), lastEvent: reason },
        summary: reason,
        blocked: true,
        blockReason: reason,
      };
    }
    if (!opts.targetInstanceId && eligible.length >= 2) {
      return {
        next: workingState,
        summary: `Choose which Pokémon to evolve into ${card.name}.`,
        blocked: true,
        needsTarget: {
          title: `EVOLVE → ${card.name.toUpperCase()}`,
          subtitle: 'Pick which Pokémon on your field to evolve:',
          candidates: eligible.map((fc) => ({
            id: `field:${fc.instanceId}`,
            kind: 'field',
            owner: actor,
            instanceId: fc.instanceId,
            label: `${fc.card.name} (${fc.zone.toUpperCase()})`,
            sublabel: `HP ${getPokemonMaxHp(fc) - (fc.damageTaken ?? 0)}/${getPokemonMaxHp(fc)} · ⚡${fc.attachedEnergy ?? 0}`,
            tone: 'buff',
          })),
        },
      };
    }
    const target = eligible.find((fc) => fc.instanceId === opts.targetInstanceId) ?? eligible[0];
    const evo = resolveEvolveCard(workingState, game, actor, target.instanceId, card);
    if (evo.blocked) {
      return {
        next: evo.next,
        summary: evo.summary,
        blocked: true,
        blockReason: evo.blockReason,
      };
    }
    return {
      next: { ...evo.next, playsThisTurn: bumpPlays(workingState, actor) },
      summary: evo.summary,
      searchDeck: evo.searchDeck,
      callout: evo.callout ?? `EVOLVED → ${card.name.slice(0, 14).toUpperCase()}`,
      calloutColor: '#A855F7',
    };
  }

  // ---- 4. Homebrew / Custom Spell & Counter Cards ----
  if (
    game.id !== 'yugioh' &&
    game.id !== 'mtg' &&
    game.id !== 'pokemon' &&
    game.id !== 'playing-cards'
  ) {
    if (isHomebrewSpellCard(card)) {
      const hb = resolveHomebrewSpellEffect(workingState, actor, card, opts);
      if (hb.blocked) {
        return {
          next: { ...workingState, actionLog: pushLog(workingState, actor, hb.summary), lastEvent: hb.summary },
          summary: hb.summary,
          blocked: true,
          blockReason: hb.blockReason,
          needsTarget: hb.needsTarget,
        };
      }
      const nextLife = { ...hb.next.life };
      const absorbedMap = {
        p1: hb.next.damageAbsorbedThisTurn?.p1 ?? 0,
        p2: hb.next.damageAbsorbedThisTurn?.p2 ?? 0,
      };
      const adjChanges = hb.lifeChanges.map((ch) => {
        if (ch.delta < 0) {
          const ab = applyHomebrewDamageAbsorption(hb.next, ch.player, Math.abs(ch.delta));
          absorbedMap[ch.player] = ab.nextAbsorbedTotal;
          return { player: ch.player, delta: -ab.finalDamage };
        }
        return ch;
      });
      for (const ch of adjChanges) nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
      const tel = applyDamageTelemetry(workingState, actor, card.name, adjChanges);
      return {
        next: syncActiveCards({
          ...hb.next,
          life: nextLife,
          damageAbsorbedThisTurn: absorbedMap,
          winner: workingState.winner ?? detectWinner(game, nextLife),
          damageDealt: tel.damageDealt,
          biggestHit: tel.biggestHit,
          playsThisTurn: bumpPlays(workingState, actor),
          cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
          actionLog: pushLog(workingState, actor, hb.summary),
          lastEvent: hb.summary,
        }),
        summary: hb.summary,
        lifeChanges: adjChanges,
        drawCards: hb.drawCards,
        callout: hb.callout,
        calloutColor: hb.calloutColor,
      };
    }
  }

  // ---- 5. Yu-Gi-Oh! Spell Cards (Extra Deck Fusions, Targeted Spells, Ash Blossom Hand Trap) ----
  let effectiveFaceDown = Boolean(opts.faceDown);
  let spellExtraDraw: number | undefined;
  let spellExtraSearch: DeckSearchInstruction | undefined;
  let spellDiscardIndices: number[] | undefined;
  let customCallout: string | undefined;
  let customCalloutColor: string | undefined;

  if (game.id === 'yugioh' && mech.cardClass === 'spell' && !effectiveFaceDown) {
    const effRes = resolveYgoSpellOrTrapEffect(workingState, actor, card, opts);
    if (effRes.blocked) {
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, effRes.summary), lastEvent: effRes.summary },
        summary: effRes.summary,
        blocked: true,
        blockReason: effRes.blockReason,
        needsGyTarget: effRes.needsGyTarget,
        needsTarget: effRes.needsTarget,
      };
    }

    // Reactive Ash Blossom Hand Trap window on Deck Search / Draw / Mill Spells!
    if (
      !opts.bypassReaction &&
      !effRes.unrespondable &&
      !casual &&
      (effRes.triggersSearchDraw || effRes.searchDeck || (effRes.removeDeckIndices && effRes.removeDeckIndices.length > 0)) &&
      opts.opponentHand &&
      opts.opponentHand.length > 0
    ) {
      const ash = detectYgoHandTrap({
        trigger: 'search-draw',
        state: workingState,
        responder: opp,
        responderHand: opts.opponentHand,
        sourceCard: card,
      });
      if (ash) {
        const rx: PendingReaction = {
          id: reactionIdSeq++,
          kind: 'hand-trap',
          actor,
          responder: opp,
          sourceCard: card,
          handTrapCardName: ash.cardName,
          handTrapIndex: ash.handIndex,
          handTrapReason: 'search-draw',
          pendingSpellTargetId: opts.targetInstanceId,
          detail: ash.detail,
        };
        const summary = `${actor.toUpperCase()} activated ${card.name} — waiting for ${opp.toUpperCase()} Hand Trap response`;
        return {
          next: syncActiveCards({
            ...workingState,
            pendingReaction: rx,
            playsThisTurn: bumpPlays(workingState, actor),
            spotlight: { card, owner: actor, label: 'CHAIN?', expiresAt: Date.now() + 2600 },
            actionLog: pushLog(workingState, actor, summary),
            lastEvent: summary,
          }),
          summary,
          callout: `${card.name.slice(0, 14).toUpperCase()} · RESPONSE?`,
          calloutColor: '#E5A93B',
        };
      }
    }

    if (effRes.sendSourceToGraveyard) {
      const nextLife = { ...effRes.next.life };
      for (const ch of effRes.lifeChanges) nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
      const tel = applyDamageTelemetry(workingState, actor, card.name, effRes.lifeChanges);
      return {
        next: syncActiveCards({
          ...effRes.next,
          life: nextLife,
          winner: workingState.winner ?? detectWinner(game, nextLife),
          damageDealt: tel.damageDealt,
          biggestHit: tel.biggestHit,
          playsThisTurn: bumpPlays(workingState, actor),
          step: workingState.step === 'DRAW' ? 'MAIN' : workingState.step,
          cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
          actionLog: pushLog(workingState, actor, effRes.summary),
          lastEvent: effRes.summary,
        }),
        summary: effRes.summary,
        lifeChanges: effRes.lifeChanges,
        drawCards: effRes.drawCards,
        discardHandIndices: effRes.discardHandIndices,
        removeDeckIndices: effRes.removeDeckIndices,
        returnToHandCards: effRes.returnToHandCards,
        searchDeck: effRes.searchDeck,
        callout: effRes.callout,
        calloutColor: effRes.calloutColor,
      };
    }
    spellExtraDraw = effRes.drawCards;
    spellExtraSearch = effRes.searchDeck;
    spellDiscardIndices = effRes.discardHandIndices;
    customCallout = effRes.callout;
    customCalloutColor = effRes.calloutColor;
    extraLifeChanges.push(...effRes.lifeChanges);
  }

  // ---- 6. Yu-Gi-Oh! Trap Cards & Homebrew Counters (Auto-Set Face-Down) ----
  if (
    game.id !== 'yugioh' &&
    game.id !== 'mtg' &&
    game.id !== 'pokemon' &&
    game.id !== 'playing-cards' &&
    isHomebrewCounterCard(card)
  ) {
    effectiveFaceDown = true;
    customCallout = 'COUNTER SET FACE-DOWN';
    customCalloutColor = '#A855F7';
  }

  if (game.id === 'yugioh' && mech.cardClass === 'trap') {
    if (!effectiveFaceDown && isYgoHandActivatableTrap(card, field[actor])) {
      const effRes = resolveYgoSpellOrTrapEffect(workingState, actor, card, opts);
      if (effRes.blocked) {
        return {
          next: { ...workingState, actionLog: pushLog(workingState, actor, effRes.summary), lastEvent: effRes.summary },
          summary: effRes.summary,
          blocked: true,
          blockReason: effRes.blockReason,
          needsTarget: effRes.needsTarget,
        };
      }
      if (effRes.sendSourceToGraveyard) {
        return {
          next: syncActiveCards({
            ...effRes.next,
            playsThisTurn: bumpPlays(workingState, actor),
            cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
            actionLog: pushLog(workingState, actor, effRes.summary),
            lastEvent: effRes.summary,
          }),
          summary: effRes.summary,
          callout: effRes.callout,
          calloutColor: effRes.calloutColor,
        };
      }
    } else if (!effectiveFaceDown) {
      effectiveFaceDown = true;
      customCallout = 'TRAP SET FACE-DOWN';
      customCalloutColor = '#E5A93B';
    }
  }

  // ---- 7. Yu-Gi-Oh! Monsters: STRICT Tribute Enforcement + Special Summons ----
  let tributeNote = '';
  const normalSummoned = {
    p1: Boolean(workingState.normalSummonedThisTurn?.p1),
    p2: Boolean(workingState.normalSummonedThisTurn?.p2),
  };
  let isSpecial = Boolean(opts.isSpecialSummon);
  let monsterDiscardIndices: number[] | undefined;

  if (game.id === 'yugioh' && mech.cardClass === 'monster') {
    if (!casual && !isSpecial) {
      const spec = getSpecialSummonEligibility(
        card,
        actor,
        workingState,
        opts.hand ?? [],
        opts.sourceHandIndex,
      );
      if (spec.mustSpecialSummon) {
        if (!spec.canSpecialSummon) {
          const reason = spec.reason ?? `${card.name} must be Special Summoned.`;
          return {
            next: { ...workingState, actionLog: pushLog(workingState, actor, reason), lastEvent: reason },
            summary: reason,
            blocked: true,
            blockReason: reason,
          };
        }
        isSpecial = true;
        tributeNote = ' (Special Summoned)';
        customCallout = spec.label ?? 'SPECIAL SUMMON';
        customCalloutColor = '#38BDF8';
        if (spec.tributeMonsterId) {
          const sacIdx = field[actor].findIndex((fc) => fc.instanceId === spec.tributeMonsterId);
          if (sacIdx >= 0) {
            const [sac] = field[actor].splice(sacIdx, 1);
            nextGrave[actor].unshift(sac.card);
            tributeNote = ` (tributed ${sac.card.name})`;
          }
        }
        if (spec.discardIndex !== undefined) {
          const discarded = (opts.hand ?? [])[spec.discardIndex];
          if (discarded) nextGrave[actor].unshift(discarded);
          monsterDiscardIndices = [spec.discardIndex];
        }
      }
    }

    if (!casual && !isSpecial && normalSummoned[actor]) {
      const summary = 'Already Normal Summoned this turn (1 Normal Summon / turn).';
      return {
        next: { ...workingState, actionLog: pushLog(workingState, actor, summary), lastEvent: summary },
        summary,
        blocked: true,
        blockReason: '1 NORMAL SUMMON PER TURN',
      };
    }

    const req = requiredYgoTributes(card);
    if (!casual && !isSpecial && req > 0) {
      const myMonsters = field[actor].filter((fc) => fc.zone === 'monster');
      const validIds = Array.from(
        new Set(
          (opts.tributeIds ?? []).filter((id) => myMonsters.some((m) => m.instanceId === id)),
        ),
      );
      if (validIds.length < req) {
        if (myMonsters.length < req) {
          const summary = `${card.name} (Lv${toNumber(card.stats.level) ?? 0}) requires ${req} tribute${req > 1 ? 's' : ''} (you have ${myMonsters.length} monster${myMonsters.length === 1 ? '' : 's'}).`;
          return {
            next: { ...workingState, actionLog: pushLog(workingState, actor, summary), lastEvent: summary },
            summary,
            blocked: true,
            blockReason: `NEEDS ${req} TRIBUTE${req > 1 ? 'S' : ''} (${myMonsters.length}/${req} ON FIELD)`,
          };
        }
        const summary = `Select ${req} monster${req > 1 ? 's' : ''} to tribute for ${card.name}.`;
        return {
          next: workingState,
          summary,
          blocked: true,
          needsTributes: req,
          blockReason: `SELECT ${req} MONSTER${req > 1 ? 'S' : ''} TO TRIBUTE`,
        };
      }
      const sacrificeSet = new Set(validIds.slice(0, req));
      const removed: string[] = [];
      field[actor] = field[actor].filter((fc) => {
        if (sacrificeSet.has(fc.instanceId)) {
          nextGrave[actor].unshift(fc.card);
          removed.push(fc.card.name);
          return false;
        }
        return true;
      });
      tributeNote = ` (tributed ${removed.join(', ')})`;
      customCallout = `TRIBUTED ${removed.length} → ${card.name.slice(0, 14).toUpperCase()}`;
      customCalloutColor = '#E5A93B';
    } else if (opts.tributeIds && opts.tributeIds.length > 0) {
      const sacrificeSet = new Set(opts.tributeIds);
      const removed: string[] = [];
      field[actor] = field[actor].filter((fc) => {
        if (sacrificeSet.has(fc.instanceId)) {
          nextGrave[actor].unshift(fc.card);
          removed.push(fc.card.name);
          return false;
        }
        return true;
      });
      if (removed.length > 0) tributeNote = ` (tributed ${removed.join(', ')})`;
    }

    if (!isSpecial) normalSummoned[actor] = true;
  }

  // Determine target zone per game
  let zone: FieldZoneId = opts.zone ?? 'monster';
  if (!opts.zone) {
    if (game.id === 'yugioh') {
      zone = mech.cardClass === 'spell' || mech.cardClass === 'trap' ? 'spell-trap' : 'monster';
    } else if (game.id === 'mtg') {
      zone = 'battlefield';
    } else if (game.id === 'pokemon') {
      const hasActive = field[actor].some((fc) => fc.zone === 'active');
      zone = hasActive ? 'bench' : 'active';
    } else if (game.id === 'playing-cards') {
      zone = 'hand';
    } else if (isHomebrewCounterCard(card)) {
      zone = 'spell-trap';
    }
  }

  // Enforce zone slot caps (checked AFTER removing tributed monsters!)
  if (game.id === 'playing-cards' && workingState.variant !== 'blackjack') {
    field[actor] = field[actor].filter((fc) => fc.zone !== 'hand');
  } else {
    const zoneLimit = zone === 'monster' || zone === 'spell-trap' || zone === 'bench' ? 5 : zone === 'active' ? 1 : 12;
    const inZone = field[actor].filter((fc) => fc.zone === zone);
    if (inZone.length >= zoneLimit) {
      const summary = `${zone.toUpperCase()} zone is full (${zoneLimit} max).`;
      return {
        next: syncActiveCards({
          ...workingState,
          field,
          actionLog: pushLog(workingState, actor, summary),
          lastEvent: summary,
        }),
        summary,
        blocked: true,
        blockReason: `${zone.toUpperCase()} ZONE FULL (${zoneLimit}/${zoneLimit})`,
      };
    }
  }

  const faceDown = effectiveFaceDown;
  const pos: CardPosition = faceDown ? 'defense' : card.position ?? 'attack';
  const instanceId = `fc-${actor}-${slotIdSeq++}`;
  const placed: FieldCard = {
    instanceId,
    zone,
    card: { ...card, position: pos, tapped: false, damageTaken: 0, usedEffectThisTurn: false },
    faceDown,
    position: pos,
    tapped: false,
    summonedOnTurn: workingState.turnNumber ?? 1,
    hasAttackedThisTurn: false,
    damageTaken: 0,
    attachedEnergy: 0,
    counters: 0,
    isCommander: Boolean(opts.isCommanderCast),
    statusCondition: null,
  };
  field[actor].push(placed);

  const summary = faceDown
    ? `${actor.toUpperCase()} set a card face-down (${zone})`
    : `${actor.toUpperCase()} played ${card.name}${tributeNote}${mtgAutoTapNote}`;

  const prompt =
    !faceDown && mech.triggers.length > 0 && game.id === 'yugioh' && mech.cardClass === 'trap'
      ? {
          id: promptIdSeq++,
          title: `${card.name} — ${mech.triggers[0]}`,
          detail: card.effect ? card.effect.slice(0, 140) : 'Check card trigger conditions.',
          suggestedAction: 'counter' as const,
        }
      : null;

  const sel = {
    p1: workingState.selectedSlot?.p1 ?? null,
    p2: workingState.selectedSlot?.p2 ?? null,
    [actor]: instanceId,
  };

  let nextState: DuelState = syncActiveCards({
    ...workingState,
    field,
    selectedSlot: sel,
    graveyard: nextGrave,
    normalSummonedThisTurn: normalSummoned,
    landsPlayedThisTurn: landsPlayed,
    playsThisTurn: bumpPlays(workingState, actor),
    phase: 'SUMMONED',
    step: workingState.step === 'DRAW' ? 'MAIN' : workingState.step,
    cardsPlayed: [...(workingState.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
    actionLog: pushLog(workingState, actor, summary),
    activePrompt: prompt,
    lastEvent: summary,
  });

  // Apply On-Summon / ETB bonuses
  const etb = resolveOnPlayBonus(nextState, game, actor, placed, { xValue: mtgPaidXValue });
  nextState = syncActiveCards(etb.next);
  extraLifeChanges.push(...etb.lifeChanges);

  // Check Yu-Gi-Oh! Effect Veiler / Imperm Hand Trap response on Effect Monster summon
  if (
    game.id === 'yugioh' &&
    !faceDown &&
    mech.cardClass === 'monster' &&
    /effect|tuner/i.test(card.type ?? '') &&
    !opts.bypassReaction &&
    !casual &&
    opts.opponentHand &&
    opts.opponentHand.length > 0
  ) {
    const ht = detectYgoHandTrap({
      trigger: 'summon-effect',
      state: nextState,
      responder: opp,
      responderHand: opts.opponentHand,
      sourceCard: card,
    });
    if (ht) {
      nextState = {
        ...nextState,
        pendingReaction: {
          id: reactionIdSeq++,
          kind: 'hand-trap',
          actor,
          responder: opp,
          sourceInstanceId: instanceId,
          sourceCard: card,
          handTrapCardName: ht.cardName,
          handTrapIndex: ht.handIndex,
          handTrapReason: 'summon-effect',
          detail: ht.detail,
        },
      };
    }
  }

  if (extraLifeChanges.length > 0) {
    const nextLife = { ...nextState.life };
    let oppLostLife = Boolean(nextState.opponentLostLifeThisTurn?.[actor]);
    let actorGained = nextState.lifeGainedThisTurn?.[actor] ?? 0;
    for (const ch of extraLifeChanges) {
      if (ch.delta < 0 && (nextState.playerProtectedUntilTurn?.[ch.player] ?? 0) >= (nextState.turnNumber ?? 1)) {
        continue;
      }
      nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
      if (ch.player === opp && ch.delta < 0) oppLostLife = true;
      if (ch.player === actor && ch.delta > 0) actorGained += ch.delta;
    }
    const tel = applyDamageTelemetry(nextState, actor, card.name, extraLifeChanges);
    nextState = {
      ...nextState,
      life: nextLife,
      winner: nextState.winner ?? detectWinner(game, nextLife),
      opponentLostLifeThisTurn: {
        p1: Boolean(nextState.opponentLostLifeThisTurn?.p1) || (actor === 'p1' && oppLostLife),
        p2: Boolean(nextState.opponentLostLifeThisTurn?.p2) || (actor === 'p2' && oppLostLife),
      },
      lifeGainedThisTurn: {
        p1: actor === 'p1' ? actorGained : (nextState.lifeGainedThisTurn?.p1 ?? 0),
        p2: actor === 'p2' ? actorGained : (nextState.lifeGainedThisTurn?.p2 ?? 0),
      },
      damageDealt: tel.damageDealt,
      biggestHit: tel.biggestHit,
    };
  }

  const extraNote = [etb.note, ...mtgCastNotes].filter(Boolean).join(' · ');
  return {
    next: nextState,
    summary: extraNote ? `${summary} · ${extraNote}` : summary,
    lifeChanges: extraLifeChanges.length > 0 ? extraLifeChanges : undefined,
    drawCards: spellExtraDraw ?? etb.drawCards,
    discardHandIndices: monsterDiscardIndices ?? spellDiscardIndices,
    returnToHandCards: etb.returnToHandCards,
    searchDeck: spellExtraSearch ?? etb.searchDeck,
    callout: customCallout ?? (extraNote ? extraNote.slice(0, 28).toUpperCase() : undefined),
    calloutColor: customCalloutColor,
  };
}

export function resolveFlipCard(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const targetId = instanceId ?? state.selectedSlot?.[actor];
  const fc = field[actor].find((x) => x.instanceId === targetId);
  if (!fc || !fc.faceDown) {
    const summary = 'No face-down card selected to flip.';
    return { next: state, summary };
  }
  fc.faceDown = false;
  fc.position = 'attack';
  const mech = extractCardMechanics(game.id, fc.card);
  const label = mech.cardClass === 'trap' || mech.cardClass === 'spell' ? 'ACTIVATED' : 'FLIP SUMMON';
  const summary = `${actor.toUpperCase()} flipped ${fc.card.name} face-up!`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      phase: 'ACTIVATED',
      spotlight: { card: fc.card, owner: actor, faceDown: false, label, expiresAt: Date.now() + 2400 },
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveReviveFromGraveyard(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  graveIndex = 0,
): { next: DuelState; summary: string } {
  const gy = [...(state.graveyard?.[actor] ?? [])];
  if (gy.length === 0 || graveIndex < 0 || graveIndex >= gy.length) {
    const summary = 'Graveyard is empty.';
    return { next: state, summary };
  }
  const [card] = gy.splice(graveIndex, 1);
  const res = resolveSummonRule(
    { ...state, casualMode: true, graveyard: { ...state.graveyard, [actor]: gy } },
    game,
    actor,
    card,
    { isSpecialSummon: true },
  );
  return {
    next: { ...res.next, casualMode: state.casualMode },
    summary: `Revived ${card.name} from graveyard!`,
  };
}

export function resolveSendToGraveyard(
  state: DuelState,
  actor: PlayerId,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const targetId = instanceId ?? state.selectedSlot?.[actor];
  const idx = field[actor].findIndex((x) => x.instanceId === targetId);
  if (idx < 0) {
    const summary = 'No active card on field to send to graveyard.';
    return { next: state, summary };
  }
  const [removed] = field[actor].splice(idx, 1);
  const gy = [removed.card, ...(state.graveyard?.[actor] ?? [])];
  const summary = `${actor.toUpperCase()} sent ${removed.card.name} to graveyard.`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      graveyard: {
        p1: actor === 'p1' ? gy : [...(state.graveyard?.p1 ?? [])],
        p2: actor === 'p2' ? gy : [...(state.graveyard?.p2 ?? [])],
      },
      selectedSlot: {
        p1: actor === 'p1' ? (field.p1[0]?.instanceId ?? null) : (state.selectedSlot?.p1 ?? null),
        p2: actor === 'p2' ? (field.p2[0]?.instanceId ?? null) : (state.selectedSlot?.p2 ?? null),
      },
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

// ---------------------------------------------------------------------------
// MTG & Pokémon Field Mechanics
// ---------------------------------------------------------------------------
export function resolveToggleTap(
  state: DuelState,
  actor: PlayerId,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === (instanceId ?? state.selectedSlot?.[actor]));
  if (!fc) return { next: state, summary: 'No card selected.' };
  fc.tapped = !fc.tapped;
  const mech = state.gameId === 'mtg' ? extractCardMechanics('mtg', fc.card) : null;
  const isLand = mech?.cardClass === 'land';
  const effLow = (fc.card.effect ?? '').toLowerCase();
  const isManaRock =
    state.gameId === 'mtg' &&
    !isLand &&
    /\{t\}:.*add\s+(?:\{[wubrgc]\}|one mana|two mana|three mana)/i.test(effLow);
  const manaGain = isLand
    ? 1
    : isManaRock
      ? /\{c\}\{c\}|two mana/i.test(effLow)
        ? 2
        : /three mana/i.test(effLow)
          ? 3
          : 1
      : 0;
  const manaPool = {
    p1: state.manaPool?.p1 ?? 0,
    p2: state.manaPool?.p2 ?? 0,
  };
  if (manaGain > 0 && fc.tapped) {
    manaPool[actor] += manaGain;
  }
  const summary =
    manaGain > 0 && fc.tapped
      ? `${fc.card.name} tapped (+${manaGain} Mana)`
      : `${fc.card.name} ${fc.tapped ? 'tapped' : 'untapped'}`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      manaPool,
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveAdjustCounter(
  state: DuelState,
  actor: PlayerId,
  delta: number,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === (instanceId ?? state.selectedSlot?.[actor]));
  if (!fc) return { next: state, summary: 'No card selected.' };
  fc.counters = Math.max(0, (fc.counters ?? 0) + delta);
  const summary = `${fc.card.name} counters: +${fc.counters}/+${fc.counters}`;
  return {
    next: syncActiveCards({ ...state, field, actionLog: pushLog(state, actor, summary), lastEvent: summary }),
    summary,
  };
}

export function resolveAdjustMana(state: DuelState, actor: PlayerId, delta: number): DuelState {
  const manaPool = {
    p1: state.manaPool?.p1 ?? 0,
    p2: state.manaPool?.p2 ?? 0,
  };
  manaPool[actor] = Math.max(0, manaPool[actor] + delta);
  return { ...state, manaPool };
}

export function resolveAttachEnergy(
  state: DuelState,
  actor: PlayerId,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc =
    field[actor].find((x) => x.instanceId === (instanceId ?? state.selectedSlot?.[actor])) ??
    field[actor].find((x) => x.zone === 'active');
  if (!fc) return { next: state, summary: 'No Pokémon in play.' };
  const attached = {
    p1: Boolean(state.energyAttachedThisTurn?.p1),
    p2: Boolean(state.energyAttachedThisTurn?.p2),
  };
  const unlimitedByBax = hasBaxcaliburSuperCold(state, actor);
  if (!state.casualMode && attached[actor] && !unlimitedByBax) {
    const summary = 'Already attached 1 Energy this turn (toggle CASUAL to override).';
    return { next: { ...state, actionLog: pushLog(state, actor, summary), lastEvent: summary }, summary };
  }
  fc.attachedEnergy = (fc.attachedEnergy ?? 0) + 1;
  if (!unlimitedByBax) attached[actor] = true;
  const summary = `Attached Energy to ${fc.card.name} (total: ${fc.attachedEnergy})${unlimitedByBax ? ' [Super Cold]' : ''}`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      energyAttachedThisTurn: attached,
      playsThisTurn: bumpPlays(state, actor),
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveRetreatSwitch(
  state: DuelState,
  actor: PlayerId,
  benchInstanceId: string,
  opts?: { freeSwitch?: boolean },
): { next: DuelState; summary: string; blocked?: boolean; blockReason?: string } {
  const field = ensureField(state);
  const curActive = field[actor].find((x) => x.zone === 'active');
  const nextActive = field[actor].find((x) => x.instanceId === benchInstanceId && x.zone === 'bench');
  if (!nextActive) {
    return { next: state, summary: 'Select a Bench Pokémon to promote.', blocked: true, blockReason: 'NO BENCH POKÉMON' };
  }

  const isPromoteReaction =
    state.pendingReaction?.kind === 'promote-bench' && state.pendingReaction.responder === actor;
  const isFree = Boolean(opts?.freeSwitch || isPromoteReaction || !curActive || state.casualMode);

  let costPaid = 0;
  if (!isFree && curActive) {
    if (state.retreatedThisTurn?.[actor]) {
      const reason = '1 RETREAT PER TURN LIMIT';
      return {
        next: { ...state, actionLog: pushLog(state, actor, reason), lastEvent: reason },
        summary: 'Already retreated this turn.',
        blocked: true,
        blockReason: reason,
      };
    }
    if (curActive.statusCondition === 'asleep' || curActive.statusCondition === 'paralyzed') {
      const reason = `${curActive.statusCondition.toUpperCase()} — CANNOT RETREAT`;
      return {
        next: { ...state, actionLog: pushLog(state, actor, reason), lastEvent: reason },
        summary: `${curActive.card.name} is ${curActive.statusCondition} and cannot retreat!`,
        blocked: true,
        blockReason: reason,
      };
    }
    const retreatCost = getPokemonRetreatCost(curActive.card);
    const haveEnergy = curActive.attachedEnergy ?? 0;
    if (haveEnergy < retreatCost) {
      const reason = `RETREAT NEEDS ${retreatCost} ⚡ (HAS ${haveEnergy})`;
      return {
        next: { ...state, actionLog: pushLog(state, actor, reason), lastEvent: reason },
        summary: `${curActive.card.name} needs ${retreatCost} Energy to retreat (has ${haveEnergy}).`,
        blocked: true,
        blockReason: reason,
      };
    }
    curActive.attachedEnergy = haveEnergy - retreatCost;
    costPaid = retreatCost;
  }

  if (curActive) {
    curActive.zone = 'bench';
    curActive.statusCondition = null;
  }
  nextActive.zone = 'active';
  const retreatedThisTurn =
    !isFree
      ? {
          p1: Boolean(state.retreatedThisTurn?.p1) || actor === 'p1',
          p2: Boolean(state.retreatedThisTurn?.p2) || actor === 'p2',
        }
      : state.retreatedThisTurn;

  const summary = !isFree
    ? `${actor.toUpperCase()} retreated (${costPaid} ⚡) → ${nextActive.card.name} is now Active!`
    : `${actor.toUpperCase()} switched ${nextActive.card.name} to Active!`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      retreatedThisTurn,
      selectedSlot: { ...state.selectedSlot, p1: state.selectedSlot?.p1 ?? null, p2: state.selectedSlot?.p2 ?? null, [actor]: nextActive.instanceId },
      pendingReaction: isPromoteReaction ? null : state.pendingReaction,
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveEvolveCard(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  targetInstanceId: string,
  evolvedCard: ActiveCard,
  opts?: { viaRareCandy?: boolean; bypassValidation?: boolean },
): {
  next: DuelState;
  summary: string;
  blocked?: boolean;
  blockReason?: string;
  searchDeck?: DeckSearchInstruction;
  callout?: string;
} {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === targetInstanceId);
  if (!fc) {
    return { next: state, summary: 'No target Pokémon to evolve.', blocked: true, blockReason: 'NO TARGET POKÉMON' };
  }

  if (!opts?.bypassValidation) {
    const check = canPokemonEvolve(fc, evolvedCard, state, { viaRareCandy: opts?.viaRareCandy });
    if (!check.ok) {
      const reason = check.reason ?? 'INVALID EVOLUTION';
      return {
        next: { ...state, actionLog: pushLog(state, actor, reason), lastEvent: reason },
        summary: reason,
        blocked: true,
        blockReason: reason,
      };
    }
  }

  const prevName = fc.card.name;
  fc.card = { ...evolvedCard, damageTaken: fc.damageTaken ?? 0 };
  fc.statusCondition = null;
  fc.summonedOnTurn = state.turnNumber ?? 1;

  // Charizard ex [Ability] Infernal Reign: search & attach up to 3 Basic Fire Energy on Evolve!
  let searchDeck: DeckSearchInstruction | undefined;
  let callout: string | undefined;
  let extraNote = '';
  if (evolvedCard.name.trim().toLowerCase() === 'charizard ex') {
    searchDeck = {
      maxCount: 3,
      label: 'Fire Energy (Infernal Reign)',
      destination: 'attach-active',
      filter: (c) => isPkmnEnergyCard(c) && /fire/i.test(`${c.name} ${c.effect ?? ''}`),
    };
    extraNote = ' · Infernal Reign (+3 Fire ⚡)!';
    callout = 'CHARIZARD EX · INFERNAL REIGN!';
  }

  const summary = `${prevName} evolved into ${evolvedCard.name}!${extraNote}`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      playsThisTurn: bumpPlays(state, actor),
      phase: 'SUMMONED',
      cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: evolvedCard.name, gameId: game.id }],
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
    searchDeck,
    callout,
  };
}

export function resolveSetStatus(
  state: DuelState,
  actor: PlayerId,
  status: StatusCondition | null,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === (instanceId ?? state.selectedSlot?.[actor]));
  if (!fc) return { next: state, summary: 'No Pokémon selected.' };
  fc.statusCondition = status;
  const summary = status ? `${fc.card.name} is now ${status.toUpperCase()}` : `${fc.card.name} status cleared`;
  return {
    next: syncActiveCards({ ...state, field, actionLog: pushLog(state, actor, summary), lastEvent: summary }),
    summary,
  };
}

// ---------------------------------------------------------------------------
// Playing Cards: Blackjack Actions
// ---------------------------------------------------------------------------
export function resolveBlackjackHit(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
  opts?: { faceDown?: boolean; isOpeningDeal?: boolean },
): { next: DuelState; summary: string; score: BlackjackScore } {
  const field = ensureField(state);
  const standing = {
    p1: Boolean(state.blackjackStanding?.p1),
    p2: Boolean(state.blackjackStanding?.p2),
  };
  const instanceId = `fc-${actor}-${slotIdSeq++}`;
  field[actor].push({
    instanceId,
    zone: 'hand',
    card,
    faceDown: Boolean(opts?.faceDown),
    position: 'attack',
    summonedOnTurn: state.turnNumber ?? 1,
  });
  const score = evaluateBlackjackHand(field[actor].map((x) => x.card));
  let revealed = Boolean(state.blackjackRevealed);
  let winner = state.winner ?? null;
  let nextTurn = state.turn;
  let summary = `${actor.toUpperCase()} HIT -> ${card.name} (${score.soft ? 'Soft ' : ''}${score.total})`;
  if (score.isBust) {
    standing[actor] = true;
    revealed = true;
    winner = opponentOf(actor);
    summary = `${actor.toUpperCase()} BUSTS with ${score.total}! ${winner.toUpperCase()} wins round!`;
  } else if (score.isBlackjack) {
    standing[actor] = true;
    summary = `${actor.toUpperCase()} BLACKJACK (21)!`;
    if (!opts?.isOpeningDeal && !standing[opponentOf(actor)]) {
      nextTurn = opponentOf(actor);
    }
  } else if (score.total === 21 && !opts?.isOpeningDeal) {
    // Auto-stand on 21 so player doesn't accidentally hit and bust!
    standing[actor] = true;
    summary = `${actor.toUpperCase()} HIT 21! Auto-standing.`;
    if (!standing[opponentOf(actor)]) {
      nextTurn = opponentOf(actor);
    }
  }

  // If BOTH players are standing (e.g., double Natural Blackjack on opening deal!), resolve Showdown immediately
  if (standing.p1 && standing.p2 && !winner) {
    revealed = true;
    const s1 = evaluateBlackjackHand(field.p1.map((x) => x.card));
    const s2 = evaluateBlackjackHand(field.p2.map((x) => x.card));
    if (s1.total > s2.total) {
      winner = 'p1';
      summary = `SHOWDOWN: P1 wins (${s1.total} vs ${s2.total})!`;
    } else if (s2.total > s1.total) {
      winner = 'p2';
      summary = `SHOWDOWN: P2 wins (${s2.total} vs ${s1.total})!`;
    } else {
      winner = 'draw';
      summary = `SHOWDOWN: Push (${s1.total} vs ${s2.total})!`;
    }
  }

  return {
    next: syncActiveCards({
      ...state,
      field,
      turn: nextTurn,
      selectedSlot: { p1: state.selectedSlot?.p1 ?? null, p2: state.selectedSlot?.p2 ?? null, [actor]: instanceId },
      blackjackStanding: standing,
      blackjackRevealed: revealed,
      winner,
      phase: 'SUMMONED',
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
    score,
  };
}

export function resolveBlackjackDoubleDown(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
): { next: DuelState; summary: string; score: BlackjackScore } {
  const hit = resolveBlackjackHit(state, actor, card);
  if (hit.score.isBust || hit.next.winner || hit.next.blackjackStanding?.[actor]) {
    return {
      ...hit,
      summary: `DOUBLE DOWN · ${hit.summary}`,
    };
  }
  const stood = resolveBlackjackStand(hit.next, actor);
  return {
    next: stood.next,
    summary: `DOUBLE DOWN (${hit.score.total}) · ${stood.summary}`,
    score: hit.score,
  };
}

export function resolveBlackjackStand(
  state: DuelState,
  actor: PlayerId,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const standing = {
    p1: Boolean(state.blackjackStanding?.p1),
    p2: Boolean(state.blackjackStanding?.p2),
    [actor]: true,
  };
  let revealed = Boolean(state.blackjackRevealed);
  let winner = state.winner ?? null;
  let summary = `${actor.toUpperCase()} stands.`;

  let nextTurn = state.turn;
  if (standing.p1 && standing.p2) {
    revealed = true;
    const s1 = evaluateBlackjackHand(field.p1.map((x) => x.card));
    const s2 = evaluateBlackjackHand(field.p2.map((x) => x.card));
    if (s1.isBust && s2.isBust) {
      winner = 'draw';
      summary = `SHOWDOWN: Double Bust (${s1.total} vs ${s2.total}) — Push!`;
    } else if (s1.isBust || (!s2.isBust && s2.total > s1.total)) {
      winner = 'p2';
      summary = `SHOWDOWN: P2 wins (${s2.total} vs ${s1.total})!`;
    } else if (s2.isBust || s1.total > s2.total) {
      winner = 'p1';
      summary = `SHOWDOWN: P1 wins (${s1.total} vs ${s2.total})!`;
    } else {
      winner = 'draw';
      summary = `SHOWDOWN: Push (${s1.total} vs ${s2.total})!`;
    }
  } else {
    nextTurn = opponentOf(actor);
  }
  return {
    next: syncActiveCards({
      ...state,
      field,
      turn: nextTurn,
      blackjackStanding: standing,
      blackjackRevealed: revealed,
      winner,
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveBlackjackNewRound(state: DuelState): DuelState {
  return syncActiveCards({
    ...state,
    field: { p1: [], p2: [] },
    selectedSlot: { p1: null, p2: null },
    targetSlot: { p1: null, p2: null },
    blackjackStanding: { p1: false, p2: false },
    blackjackRevealed: false,
    winner: null,
    phase: 'IDLE',
    actionLog: pushLog(state, state.turn, 'NEW BLACKJACK ROUND'),
    lastEvent: 'NEW ROUND — HIT TO DEAL',
  });
}

// ---------------------------------------------------------------------------
// Combat & Attack Resolution (with Real Reaction Windows!)
// ---------------------------------------------------------------------------
export interface RuleResolution {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  summary: string;
  blocked?: boolean;
  blockReason?: string;
  drawCards?: number;
  drawUntilHandSize?: number;
  discardHandIndices?: number[];
  consumeResponderHandIndex?: number;
  openDeckTutor?: boolean;
  searchDeck?: DeckSearchInstruction;
  needsTarget?: TargetRequest;
  returnToOppHand?: ActiveCard[];
}

export interface AttackOptions {
  attackerId?: string;
  attackerIds?: string[];
  targetId?: string;
  blockerId?: string | null;
  blockerAssignments?: Record<string, string | null>;
  bypassReaction?: boolean;
  opponentHand?: ActiveCard[];
  preventBattleDamage?: boolean;
}

/**
 * Checks whether `blocker` can legally block `attackerFc` in Magic: The Gathering
 * (Flying/Reach, Questing Beast power <= 2 evasion, Goblin Piledriver Protection from Blue).
 */
export function canMtgCreatureBlock(
  attackerFc: FieldCard,
  blockerFc: FieldCard,
  state: DuelState,
  attackerOwner: PlayerId,
  defenderOwner: PlayerId,
): boolean {
  if (blockerFc.zone !== 'battlefield' || blockerFc.tapped || blockerFc.faceDown) return false;
  if (!isMtgCreatureCard(blockerFc.card)) return false;
  const atkFlying = hasMtgKeyword(attackerFc, 'flying', state, attackerOwner);
  if (atkFlying && !hasMtgKeyword(blockerFc, 'flying', state, defenderOwner) && !hasMtgKeyword(blockerFc, 'reach', state, defenderOwner)) {
    return false;
  }
  const atkName = attackerFc.card.name.trim().toLowerCase();
  if (atkName === 'questing beast') {
    const blkPow = getEffectiveStats(blockerFc, state).atk;
    if (blkPow <= 2) return false;
  }
  if (atkName === 'goblin piledriver') {
    if (String(blockerFc.card.stats.manaCost ?? '').includes('{U}')) return false;
  }
  return true;
}

/**
 * Returns a short, player-friendly reason if the selected card cannot legally attack right now,
 * or null if an attack is allowed. Used for live push-to-attack feedback and strict guards.
 */
export function getAttackGuardReason(
  state: DuelState,
  game: GameConfig,
  attacker: PlayerId,
  attackerId?: string,
  attackIndex?: number,
): string | null {
  const field = ensureField(state);
  const atkFc =
    (attackerId ? field[attacker].find((x) => x.instanceId === attackerId) : undefined) ??
    getSelectedFieldCard(field, state.selectedSlot, attacker);
  if (!atkFc) return 'PLAY A CARD FIRST';
  const atkMech = extractCardMechanics(game.id, atkFc.card);
  const casual = Boolean(state.casualMode);
  const turn = state.turnNumber ?? 1;

  if (game.id === 'yugioh') {
    if (atkFc.zone === 'spell-trap' || atkMech.cardClass === 'spell' || atkMech.cardClass === 'trap') {
      return 'ONLY MONSTERS CAN ATTACK';
    }
    if (!casual && turn === 1) {
      return 'TURN 1: NO BATTLE PHASE';
    }
    if (atkFc.faceDown || atkFc.position === 'defense') {
      return 'PULL ↓ TO SWITCH TO ATK';
    }
    if (!casual && (atkFc.cannotAttackUntilTurn ?? 0) >= turn) {
      return 'CANNOT ATTACK THIS TURN (EFFECT)';
    }
    if (!casual && atkFc.hasAttackedThisTurn) {
      return 'ALREADY ATTACKED THIS TURN';
    }
    return null;
  }

  if (game.id === 'mtg') {
    if (atkMech.cardClass !== 'creature' && !isMtgCreatureCard(atkFc.card)) {
      return atkMech.cardClass === 'land'
        ? 'LANDS TAP FOR MANA · PULL ↓'
        : 'ONLY CREATURES CAN ATTACK';
    }
    const effStats = getEffectiveStats(atkFc, state);
    if (toNumber(atkFc.card.stats.power) === null && effStats.atk <= 0 && !/tarmogoyf/i.test(atkFc.card.name)) {
      return 'ONLY CREATURES CAN ATTACK';
    }
    const hasHaste = hasMtgKeyword(atkFc, 'haste', state, attacker);
    if (!casual && atkFc.summonedOnTurn >= turn && !hasHaste) {
      return 'SUMMONING SICKNESS · NEXT TURN';
    }
    if (atkFc.tapped) {
      return 'TAPPED · UNTAPS NEXT TURN';
    }
    return null;
  }

  if (game.id === 'pokemon') {
    const typeLow = `${atkFc.card.type ?? ''} ${atkFc.card.stats?.types ?? ''}`.toLowerCase();
    if (/\b(trainer|energy)\b/.test(typeLow)) {
      return 'ONLY POKÉMON CAN ATTACK';
    }
    if (atkFc.zone === 'bench') {
      return 'ONLY ACTIVE POKÉMON ATTACKS';
    }
    if (!casual && turn === 1) {
      return 'TURN 1: NO ATTACK · PULL ↓ ⚡';
    }
    if (!casual && atkFc.statusCondition === 'asleep') {
      return 'ASLEEP — CANNOT ATTACK';
    }
    if (!casual && atkFc.statusCondition === 'paralyzed') {
      return 'PARALYZED — CANNOT ATTACK';
    }
    if (!casual && (atkFc.cannotAttackUntilTurn ?? 0) >= turn) {
      return 'ATTACK ON COOLDOWN THIS TURN';
    }
    if (!casual && atkFc.hasAttackedThisTurn) {
      return 'ALREADY ATTACKED THIS TURN';
    }
    if (!casual) {
      const startPrizes = game.lifeVariants?.[state.variant] ?? game.startingLife ?? 6;
      const haveEnergy = atkFc.attachedEnergy ?? 0;
      if (attackIndex !== undefined) {
        const move = atkMech.attacks[attackIndex] ?? atkMech.attacks[0];
        const req = getPokemonAttackEnergyCost(atkFc, move, state, attacker, startPrizes);
        if (haveEnergy < req) {
          return `NEEDS ${req} ENERGY ⚡ (HAS ${haveEnergy})`;
        }
      } else if (atkMech.attacks.length > 0) {
        const minReq = atkMech.attacks.reduce(
          (m, mv) => Math.min(m, getPokemonAttackEnergyCost(atkFc, mv, state, attacker, startPrizes)),
          99,
        );
        if (haveEnergy < minReq) {
          return `NEEDS ${minReq} ENERGY ⚡ (HAS ${haveEnergy})`;
        }
      }
    }
    return null;
  }

  if (game.id === 'playing-cards') {
    return null;
  }

  // Homebrew / Custom games
  if (atkFc.zone === 'spell-trap' || atkFc.faceDown) {
    return 'COUNTER TRAP — TRIGGERS ON OPP ATK';
  }
  if (atkFc.position === 'defense') {
    return 'IN SHIELD STANCE · PULL ↓';
  }
  if (!casual && atkFc.summonedOnTurn >= turn && !hasHomebrewRush(atkFc.card)) {
    return 'READY NEXT TURN (NO RUSH)';
  }
  if (!casual && atkFc.hasAttackedThisTurn) {
    return 'ALREADY ATTACKED THIS TURN';
  }
  const hbPwr = getEffectiveStats(atkFc, state).atk;
  if (hbPwr <= 0) {
    return 'NO ATTACK POWER';
  }
  return null;
}

/**
 * Declares 1 or MULTIPLE MTG creatures as attackers simultaneously!
 * Opens a multi-blocker assignment window if defender has legal untapped blockers.
 */
export function resolveMultiAttackRule(
  state: DuelState,
  game: GameConfig,
  attacker: PlayerId,
  attackerIds: string[],
  opts: AttackOptions = {},
): RuleResolution {
  if (game.id !== 'mtg' || attackerIds.length <= 1) {
    return resolveAttackRule(state, game, attacker, 0, {
      ...opts,
      attackerId: attackerIds[0] ?? opts.attackerId,
    });
  }

  const defender = opponentOf(attacker);
  const field = ensureField(state);
  const uniqueIds = Array.from(new Set(attackerIds));
  const atkCards = uniqueIds
    .map((id) => field[attacker].find((fc) => fc.instanceId === id))
    .filter((fc): fc is FieldCard => Boolean(fc));

  if (atkCards.length === 0) {
    return {
      next: state,
      lifeChanges: [],
      summary: 'Select at least 1 ready creature to attack.',
      blocked: true,
      blockReason: 'NO READY ATTACKERS',
    };
  }

  if (!opts.bypassReaction) {
    for (const fc of atkCards) {
      const reason = getAttackGuardReason(state, game, attacker, fc.instanceId);
      if (reason) {
        return {
          next: state,
          lifeChanges: [],
          summary: `${fc.card.name}: ${reason}`,
          blocked: true,
          blockReason: `${fc.card.name.slice(0, 12).toUpperCase()}: ${reason}`,
        };
      }
    }

    const legalBlockers = field[defender].filter((blk) =>
      atkCards.some((atk) => canMtgCreatureBlock(atk, blk, state, attacker, defender)),
    );
    if (legalBlockers.length > 0 && opts.blockerAssignments === undefined) {
      const names = atkCards.map((c) => c.card.name).slice(0, 3).join(', ');
      const rx: PendingReaction = {
        id: reactionIdSeq++,
        kind: 'declare-blocker',
        actor: attacker,
        responder: defender,
        sourceInstanceId: atkCards[0].instanceId,
        attackerIds: atkCards.map((c) => c.instanceId),
        blockerAssignments: {},
        sourceCard: atkCards[0].card,
        detail: `${atkCards.length} creatures attack (${names}${atkCards.length > 3 ? '…' : ''})! Assign blockers or let them through.`,
      };
      const summary = `${attacker.toUpperCase()} attacks with ${atkCards.length} creatures (waiting for ${defender.toUpperCase()} blockers)`;
      return {
        next: syncActiveCards({
          ...state,
          field,
          phase: 'ATTACKING',
          step: 'BATTLE',
          pendingReaction: rx,
          actionLog: pushLog(state, attacker, summary),
          lastEvent: summary,
        }),
        lifeChanges: [],
        summary,
      };
    }
  }

  // Resolve all attackers simultaneously!
  const assignments = opts.blockerAssignments ?? {};
  let cur = state;
  const totalLifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const parts: string[] = [];
  let totalDraw = 0;

  for (const id of uniqueIds) {
    const blkId = assignments[id] ?? null;
    const single = resolveAttackRule(cur, game, attacker, 0, {
      attackerId: id,
      blockerId: blkId,
      bypassReaction: true,
    });
    cur = single.next;
    totalLifeChanges.push(...single.lifeChanges);
    if (single.drawCards) totalDraw += single.drawCards;
    parts.push(single.summary);
  }

  const summary = `COMBAT (${uniqueIds.length} ATTACKERS): ${parts.join(' | ')}`;
  return {
    next: syncActiveCards({
      ...cur,
      lastEvent: summary,
      actionLog: pushLog(cur, attacker, summary),
    }),
    lifeChanges: totalLifeChanges,
    drawCards: totalDraw > 0 ? totalDraw : undefined,
    summary,
  };
}

export function resolveAttackRule(
  state: DuelState,
  game: GameConfig,
  attacker: PlayerId,
  attackIndex = 0,
  opts: AttackOptions = {},
): RuleResolution {
  const defender = opponentOf(attacker);
  const field = ensureField(state);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const nextGrave: Record<PlayerId, ActiveCard[]> = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };

  const atkFc =
    (opts.attackerId ? field[attacker].find((x) => x.instanceId === opts.attackerId) : undefined) ??
    getSelectedFieldCard(field, state.selectedSlot, attacker);

  if (!atkFc) {
    const summary = 'Play a card onto the field before attacking.';
    return {
      next: { ...state, actionLog: pushLog(state, attacker, summary), lastEvent: summary },
      lifeChanges,
      summary,
      blocked: true,
      blockReason: 'PLAY A CARD FIRST',
    };
  }

  const atkMech = extractCardMechanics(game.id, atkFc.card);
  const turn = state.turnNumber ?? 1;

  // Unified strict rule guard check before combat or reaction windows
  if (!opts.bypassReaction) {
    const guardReason = getAttackGuardReason(
      state,
      game,
      attacker,
      atkFc.instanceId,
      game.id === 'pokemon' ? attackIndex : undefined,
    );
    if (guardReason) {
      const summary = `${atkFc.card.name}: ${guardReason}`;
      return {
        next: { ...state, actionLog: pushLog(state, attacker, summary), lastEvent: summary },
        lifeChanges,
        summary,
        blocked: true,
        blockReason: guardReason,
      };
    }
  }

  // Yu-Gi-Oh! Set Trap reaction window (blocked if Jinzo is face-up!) + Hand Trap window (Kuriboh / Apprentice Illusion!)
  if (game.id === 'yugioh' && !opts.bypassReaction) {
    if (!isYgoJinzoActive(state)) {
      const defTrap = field[defender].find((fc) => fc.zone === 'spell-trap' && fc.faceDown);
      if (defTrap) {
        const rx: PendingReaction = {
          id: reactionIdSeq++,
          kind: 'trap-response',
          actor: attacker,
          responder: defender,
          sourceInstanceId: atkFc.instanceId,
          targetInstanceId: opts.targetId ?? state.targetSlot?.[attacker] ?? undefined,
          attackIndex,
          sourceCard: atkFc.card,
          detail: `${attacker.toUpperCase()} attacks with ${atkFc.card.name} — Activate Set card?`,
        };
        const summary = `${atkFc.card.name} declares attack (waiting for ${defender.toUpperCase()} response)`;
        return {
          next: syncActiveCards({
            ...state,
            field,
            phase: 'ATTACKING',
            step: 'BATTLE',
            pendingReaction: rx,
            actionLog: pushLog(state, attacker, summary),
            lastEvent: summary,
          }),
          lifeChanges,
          summary,
        };
      }
    }

    // Reactive Hand Trap on attack (Kuriboh / Apprentice Illusion Magician)!
    if (opts.opponentHand && opts.opponentHand.length > 0 && !state.casualMode) {
      const defMonsters = field[defender].filter((fc) => fc.zone === 'monster');
      const targetMon =
        (opts.targetId ? defMonsters.find((x) => x.instanceId === opts.targetId) : undefined) ??
        defMonsters[0] ??
        null;
      const ht = detectYgoHandTrap({
        trigger: 'attack',
        state,
        responder: defender,
        responderHand: opts.opponentHand,
        sourceCard: atkFc.card,
        targetMonster: targetMon,
      });
      if (ht) {
        const rx: PendingReaction = {
          id: reactionIdSeq++,
          kind: 'hand-trap',
          actor: attacker,
          responder: defender,
          sourceInstanceId: atkFc.instanceId,
          targetInstanceId: opts.targetId ?? targetMon?.instanceId,
          attackIndex,
          sourceCard: atkFc.card,
          handTrapCardName: ht.cardName,
          handTrapIndex: ht.handIndex,
          handTrapReason: 'attack',
          detail: ht.detail,
        };
        const summary = `${atkFc.card.name} attacks — waiting for ${defender.toUpperCase()} Hand Trap (${ht.cardName})!`;
        return {
          next: syncActiveCards({
            ...state,
            field,
            phase: 'ATTACKING',
            step: 'BATTLE',
            pendingReaction: rx,
            actionLog: pushLog(state, attacker, summary),
            lastEvent: summary,
          }),
          lifeChanges,
          summary,
        };
      }
    }
  }

  // Homebrew Counter Trap reaction window (Mirror Ward / Gravity Well)!
  if (
    game.id !== 'yugioh' &&
    game.id !== 'mtg' &&
    game.id !== 'pokemon' &&
    game.id !== 'playing-cards' &&
    !opts.bypassReaction
  ) {
    const defCounter = field[defender].find((fc) => fc.zone === 'spell-trap' && fc.faceDown);
    if (defCounter) {
      const rx: PendingReaction = {
        id: reactionIdSeq++,
        kind: 'trap-response',
        actor: attacker,
        responder: defender,
        sourceInstanceId: atkFc.instanceId,
        targetInstanceId: opts.targetId ?? state.targetSlot?.[attacker] ?? undefined,
        attackIndex,
        sourceCard: atkFc.card,
        detail: `${atkFc.card.name} attacks! Activate your set Counter (${defCounter.card.name})?`,
      };
      const summary = `${atkFc.card.name} attacks (waiting for ${defender.toUpperCase()} Counter)`;
      return {
        next: syncActiveCards({
          ...state,
          field,
          phase: 'ATTACKING',
          step: 'BATTLE',
          pendingReaction: rx,
          actionLog: pushLog(state, attacker, summary),
          lastEvent: summary,
        }),
        lifeChanges,
        summary,
      };
    }
  }

  // MTG Declare Blockers window (only untapped legal CREATURES can block!)
  if (game.id === 'mtg' && !opts.bypassReaction) {
    const legalBlockers = field[defender].filter((fc) =>
      canMtgCreatureBlock(atkFc, fc, state, attacker, defender),
    );
    if (legalBlockers.length > 0 && opts.blockerId === undefined) {
      const rx: PendingReaction = {
        id: reactionIdSeq++,
        kind: 'declare-blocker',
        actor: attacker,
        responder: defender,
        sourceInstanceId: atkFc.instanceId,
        attackerIds: [atkFc.instanceId],
        attackIndex,
        sourceCard: atkFc.card,
        detail: `${atkFc.card.name} attacks! Declare a blocker or take damage.`,
      };
      const summary = `${atkFc.card.name} attacks (waiting for ${defender.toUpperCase()} blockers)`;
      return {
        next: syncActiveCards({
          ...state,
          field,
          phase: 'ATTACKING',
          step: 'BATTLE',
          pendingReaction: rx,
          actionLog: pushLog(state, attacker, summary),
          lastEvent: summary,
        }),
        lifeChanges,
        summary,
      };
    }
  }

  let summary = `${attacker.toUpperCase()} attacks with ${atkFc.card.name}`;
  let warPot = state.warPot ?? 0;
  let pendingReaction: PendingReaction | null = null;
  let spotlight = state.spotlight ?? null;
  let extraDrawCards = 0;
  let winner = state.winner ?? null;
  let commanderDamage = state.commanderDamage;
  let manaPool = state.manaPool;
  let returnToOppHand: ActiveCard[] | undefined;
  let permanentLeft = {
    p1: Boolean(state.permanentLeftThisTurn?.p1),
    p2: Boolean(state.permanentLeftThisTurn?.p2),
  };
  let damageAbsorbed = {
    p1: state.damageAbsorbedThisTurn?.p1 ?? 0,
    p2: state.damageAbsorbedThisTurn?.p2 ?? 0,
  };

  if (game.id === 'yugioh') {
    const defMonsters = field[defender].filter((fc) => fc.zone === 'monster');
    const defFc =
      (opts.targetId ? defMonsters.find((x) => x.instanceId === opts.targetId) : undefined) ??
      (state.targetSlot?.[attacker] ? defMonsters.find((x) => x.instanceId === state.targetSlot?.[attacker]) : undefined) ??
      defMonsters[0];
    atkFc.hasAttackedThisTurn = true;

    // Piercing the Darkness: if Lv5+ Normal Monster battles an opponent monster, gains ATK = opp ATK!
    if (
      defFc &&
      !defFc.faceDown &&
      /\bnormal\b/i.test(atkFc.card.type ?? '') &&
      (toNumber(atkFc.card.stats.level) ?? 0) >= 5 &&
      field[attacker].some((fc) => !fc.faceDown && fc.card.name.trim().toLowerCase() === 'piercing the darkness')
    ) {
      const oppAtkBoost = getEffectiveStats(defFc, state).atk;
      atkFc.tempAtkMod = (atkFc.tempAtkMod ?? 0) + oppAtkBoost;
    }

    // Blue-Eyes Jet Dragon: at start of battle, returns 1 opponent card to hand!
    if (
      atkFc.card.name.trim().toLowerCase() === 'blue-eyes jet dragon' &&
      !isYgoCardNegated(atkFc, state) &&
      field[defender].length > 1
    ) {
      const bounceIdx = field[defender].findIndex((fc) => fc.instanceId !== defFc?.instanceId);
      if (bounceIdx >= 0) {
        const [bounced] = field[defender].splice(bounceIdx, 1);
        returnToOppHand = [bounced.card];
      }
    }

    const { atk } = getEffectiveStats(atkFc, state);
    const twinBurstImmune = atkFc.card.name.trim().toLowerCase() === 'blue-eyes twin burst dragon';

    if (!defFc) {
      if (opts.preventBattleDamage) {
        summary = `Kuriboh prevented ${atkFc.card.name}'s direct attack damage (0 LP)!`;
      } else {
        lifeChanges.push({ player: defender, delta: -atk });
        summary = `${atkFc.card.name} attacks directly! ${defender.toUpperCase()} -${atk} LP.`;
      }
    } else {
      defFc.faceDown = false;
      const { atk: defAtk, def: defDef } = getEffectiveStats(defFc, state);
      const defTwinBurstImmune = defFc.card.name.trim().toLowerCase() === 'blue-eyes twin burst dragon';
      if (defFc.position === 'attack') {
        if (atk > defAtk) {
          const diff = opts.preventBattleDamage ? 0 : atk - defAtk;
          if (diff > 0) lifeChanges.push({ player: defender, delta: -diff });
          if (!defTwinBurstImmune) {
            field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
            nextGrave[defender].unshift(defFc.card);
          }
          summary = opts.preventBattleDamage
            ? `${atkFc.card.name} (${atk}) destroys ${defFc.card.name} (${defAtk}) — Kuriboh prevented battle damage!`
            : `${atkFc.card.name} (${atk}) ${defTwinBurstImmune ? 'hits' : 'destroys'} ${defFc.card.name} (${defAtk})! ${defender.toUpperCase()} -${diff} LP.`;
        } else if (atk < defAtk) {
          const diff = defAtk - atk;
          lifeChanges.push({ player: attacker, delta: -diff });
          if (!twinBurstImmune) {
            field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
            nextGrave[attacker].unshift(atkFc.card);
          }
          summary = `${defFc.card.name} (${defAtk}) wins! ${twinBurstImmune ? `${atkFc.card.name} survives battle` : `${atkFc.card.name} destroyed`}, ${attacker.toUpperCase()} -${diff} LP.`;
        } else {
          if (!twinBurstImmune) {
            field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
            nextGrave[attacker].unshift(atkFc.card);
          }
          if (!defTwinBurstImmune) {
            field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
            nextGrave[defender].unshift(defFc.card);
          }
          summary = `Double KO! ${atkFc.card.name} and ${defFc.card.name} clashed (${atk} vs ${defAtk}).`;
        }
      } else {
        if (atk > defDef) {
          if (!defTwinBurstImmune) {
            field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
            nextGrave[defender].unshift(defFc.card);
          }
          if (atkMech.keywords.includes('Piercing') && !opts.preventBattleDamage) {
            const diff = atk - defDef;
            lifeChanges.push({ player: defender, delta: -diff });
            summary = `Piercing! ${atkFc.card.name} shatters ${defFc.card.name} (DEF ${defDef}) — ${defender.toUpperCase()} -${diff} LP.`;
          } else {
            summary = `${atkFc.card.name} destroys ${defFc.card.name} in Defense (DEF ${defDef}).`;
          }
        } else if (atk < defDef) {
          const diff = defDef - atk;
          lifeChanges.push({ player: attacker, delta: -diff });
          summary = `Blocked by ${defFc.card.name} (DEF ${defDef})! ${attacker.toUpperCase()} takes -${diff} LP recoil.`;
        } else {
          summary = `Stalemate: ${atkFc.card.name} (${atk}) vs ${defFc.card.name} (DEF ${defDef}).`;
        }
      }
    }
  } else if (game.id === 'mtg') {
    const atkNameLow = atkFc.card.name.trim().toLowerCase();
    const atkTypeLow = `${atkFc.card.type ?? ''} ${atkFc.card.stats.typeLine ?? ''}`.toLowerCase();
    const isDragon = /\bdragon\b/.test(atkTypeLow);
    const isGoblin = /\bgoblin\b/.test(atkTypeLow);
    const extraNotes: string[] = [];

    // On-Attack Triggers!
    if (atkNameLow === 'kalonian hydra') {
      for (const ally of field[attacker]) {
        if (isMtgCreatureCard(ally.card) && (ally.counters ?? 0) > 0) ally.counters = (ally.counters ?? 0) * 2;
      }
      extraNotes.push('Hydra doubled +1/+1 counters!');
    }
    if (isDragon && field[attacker].some((fc) => fc.card.name.toLowerCase() === 'the ur-dragon')) {
      extraDrawCards += 1;
      extraNotes.push('Ur-Dragon drew 1');
    }
    if (isDragon && field[attacker].some((fc) => fc.card.name.toLowerCase() === 'utvara hellkite')) {
      field[attacker].push(makeMtgTokenFieldCard(attacker, { name: 'Dragon Token', type: 'Creature — Dragon', power: 6, toughness: 6, effect: 'Flying', color: '#EF4444', turn }));
      extraNotes.push('Utvara 6/6 Dragon');
    }
    if (atkNameLow === 'goldspan dragon') {
      field[attacker].push(makeMtgTokenFieldCard(attacker, { name: 'Treasure Token', type: 'Artifact — Treasure', effect: '{T}, Sacrifice: Add 1 mana of any color.', color: '#EAB308', turn }));
      extraNotes.push('+1 Treasure');
    }
    if (atkNameLow === 'savage ventmaw') {
      manaPool = { p1: state.manaPool?.p1 ?? 0, p2: state.manaPool?.p2 ?? 0 };
      manaPool[attacker] += 6;
      extraNotes.push('+6 Mana');
    }
    if (atkNameLow === 'klauth, unrivaled ancient') {
      const pwrGain = getEffectiveStats(atkFc, state).atk;
      manaPool = { p1: state.manaPool?.p1 ?? 0, p2: state.manaPool?.p2 ?? 0 };
      manaPool[attacker] += Math.max(1, pwrGain);
      extraNotes.push(`+${pwrGain} Mana`);
    }
    if (atkNameLow === 'krenko, tin street kingpin') {
      atkFc.counters = (atkFc.counters ?? 0) + 1;
      const tokCnt = Math.min(4, getEffectiveStats(atkFc, state).atk);
      for (let i = 0; i < tokCnt; i++) {
        field[attacker].push(makeMtgTokenFieldCard(attacker, { name: 'Goblin Token', type: 'Creature — Goblin', power: 1, toughness: 1, color: '#EF4444', turn }));
      }
      extraNotes.push(`+${tokCnt} Goblins`);
    }
    if (atkNameLow === 'squee, dubious monarch') {
      field[attacker].push(makeMtgTokenFieldCard(attacker, { name: 'Goblin Token', type: 'Creature — Goblin', power: 1, toughness: 1, color: '#EF4444', turn, haste: true }));
    }
    if (isGoblin && atkNameLow === 'goblin piledriver') {
      const otherGobs = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId && /\bgoblin\b/i.test(`${x.card.type ?? ''} ${x.card.stats.typeLine ?? ''}`)).length;
      if (otherGobs > 0) atkFc.tempAtkMod = (atkFc.tempAtkMod ?? 0) + otherGobs * 2;
    }

    const { atk: pwr, def: tghBase } = getEffectiveStats(atkFc, { ...state, field });
    const tgh = Math.max(1, tghBase);
    const hasVigilance = hasMtgKeyword(atkFc, 'vigilance', state, attacker);
    const hasLifelink = hasMtgKeyword(atkFc, 'lifelink', state, attacker);
    const hasTrample = hasMtgKeyword(atkFc, 'trample', state, attacker);
    const hasDeathtouch = hasMtgKeyword(atkFc, 'deathtouch', state, attacker);
    const hasDoubleStrike =
      hasMtgKeyword(atkFc, 'double strike', state, attacker) ||
      (isDragon && field[attacker].some((fc) => fc.card.name.toLowerCase() === 'atarka, world render'));
    const hasFirstStrike = hasDoubleStrike || hasMtgKeyword(atkFc, 'first strike', state, attacker);
    const atkIndestructible = hasMtgKeyword(atkFc, 'indestructible', state, attacker);
    if (!hasVigilance) atkFc.tapped = true;

    const blocker = opts.blockerId
      ? field[defender].find((fc) => fc.instanceId === opts.blockerId)
      : undefined;

    const defProtected = (state.playerProtectedUntilTurn?.[defender] ?? 0) >= turn;
    let playerDmgDealt = 0;

    if (!blocker) {
      const totalHits = hasDoubleStrike ? pwr * 2 : pwr;
      if (totalHits > 0 && !defProtected) {
        playerDmgDealt = totalHits;
        lifeChanges.push({ player: defender, delta: -totalHits });
        if (hasLifelink) lifeChanges.push({ player: attacker, delta: totalHits });
        summary = `${atkFc.card.name} hits unblocked for ${totalHits}${hasDoubleStrike ? ' (Double Strike)' : ''}${hasLifelink ? ' (Lifelink)' : ''}!`;
      } else if (defProtected) {
        summary = `${atkFc.card.name} hits — prevented by Teferi's Protection!`;
      }
    } else {
      const blkIndestructible = hasMtgKeyword(blocker, 'indestructible', state, defender);
      const blkFirstStrike =
        hasMtgKeyword(blocker, 'first strike', state, defender) ||
        hasMtgKeyword(blocker, 'double strike', state, defender);
      const blkDeathtouch = hasMtgKeyword(blocker, 'deathtouch', state, defender);
      const { atk: blkPwr, def: blkTghBase } = getEffectiveStats(blocker, { ...state, field });
      const blkTgh = Math.max(1, blkTghBase);

      const firstHitDmg = pwr;
      const totalAtkDmg = hasDoubleStrike ? pwr * 2 : pwr;
      const defDiesFirstStrike = !blkIndestructible && (hasDeathtouch ? firstHitDmg > 0 : firstHitDmg >= blkTgh);
      const defLethal = !blkIndestructible && (hasDeathtouch ? totalAtkDmg > 0 : totalAtkDmg >= blkTgh);
      const atkTakesReturn = !(hasFirstStrike && !blkFirstStrike && defDiesFirstStrike);
      const atkLethal =
        !atkIndestructible &&
        atkTakesReturn &&
        (blkDeathtouch ? blkPwr > 0 : blkPwr >= tgh);

      if (defLethal) {
        field[defender] = field[defender].filter((x) => x.instanceId !== blocker.instanceId);
        if (!blocker.isToken) nextGrave[defender].unshift(blocker.card);
        permanentLeft[defender] = true;
      } else {
        blocker.damageTaken = (blocker.damageTaken ?? 0) + totalAtkDmg;
      }
      if (atkLethal) {
        field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
        if (!atkFc.isToken) nextGrave[attacker].unshift(atkFc.card);
        permanentLeft[attacker] = true;
      } else if (atkTakesReturn) {
        atkFc.damageTaken = (atkFc.damageTaken ?? 0) + blkPwr;
      }

      const trampleDmg =
        hasTrample && totalAtkDmg > blkTgh && !defProtected
          ? totalAtkDmg - (hasDeathtouch ? 1 : blkTgh)
          : 0;
      if (trampleDmg > 0) {
        playerDmgDealt = trampleDmg;
        lifeChanges.push({ player: defender, delta: -trampleDmg });
      }
      if (hasLifelink && totalAtkDmg > 0) lifeChanges.push({ player: attacker, delta: totalAtkDmg });
      summary = `${atkFc.card.name} (${pwr}/${tgh}) blocked by ${blocker.card.name} (${blkPwr}/${blkTgh})${trampleDmg ? ` — Trample ${trampleDmg}!` : ''}`;
    }

    // Combat Damage to Player Triggers + Automatic Commander Damage (21 lethal!)
    if (playerDmgDealt > 0) {
      if (atkFc.isCommander) {
        const nextCmd = (state.commanderDamage?.[defender] ?? 0) + playerDmgDealt;
        commanderDamage = {
          p1: state.commanderDamage?.p1 ?? 0,
          p2: state.commanderDamage?.p2 ?? 0,
          [defender]: nextCmd,
        };
        extraNotes.push(`CMDR ${nextCmd}/21`);
        if (nextCmd >= 21) {
          winner = attacker;
          extraNotes.push('LETHAL COMMANDER DMG!');
        }
      }
      if (atkNameLow === 'balefire dragon') {
        let burned = 0;
        field[defender] = field[defender].filter((fc) => {
          if (!isMtgCreatureCard(fc.card) || hasMtgKeyword(fc, 'indestructible', state, defender)) return true;
          const bt = getEffectiveStats(fc, state).def;
          if (playerDmgDealt >= bt) {
            if (!fc.isToken) nextGrave[defender].unshift(fc.card);
            burned += 1;
            return false;
          }
          fc.damageTaken = (fc.damageTaken ?? 0) + playerDmgDealt;
          return true;
        });
        if (burned > 0) extraNotes.push(`Balefire roasted ${burned} creatures`);
      }
      if (atkNameLow === 'dragonlord ojutai') {
        extraDrawCards += 1;
        extraNotes.push('Ojutai drew 1');
      }
      if (atkNameLow === 'thrummingbird') {
        const prol = applyMtgProliferate({ ...state, field }, attacker, 1);
        field[attacker] = prol.next.field?.[attacker] ?? field[attacker];
        if (prol.bumped > 0) extraNotes.push('Thrummingbird Proliferated!');
      }
      if (
        atkNameLow === 'ancient copper dragon' ||
        field[attacker].some((fc) => fc.card.name.toLowerCase() === 'old gnawbone')
      ) {
        const make = Math.min(3, Math.max(1, playerDmgDealt));
        for (let i = 0; i < make; i++) {
          field[attacker].push(makeMtgTokenFieldCard(attacker, { name: 'Treasure Token', type: 'Artifact — Treasure', effect: '{T}, Sacrifice: Add 1 mana of any color.', color: '#EAB308', turn }));
        }
        extraNotes.push(`+${make} Treasure${make > 1 ? 's' : ''}`);
      }
    }

    if (extraNotes.length > 0) summary += ` · ${extraNotes.join(', ')}`;
  } else if (game.id === 'pokemon') {
    const move = atkMech.attacks[attackIndex] ?? atkMech.attacks[0];
    const startPrizes = game.lifeVariants?.[state.variant] ?? game.startingLife ?? 6;
    const defActive = field[defender].find((fc) => fc.zone === 'active') ?? field[defender][0] ?? null;
    atkFc.hasAttackedThisTurn = true;

    // Special Condition: Confused coin flip! (Tails = 30 self-damage and attack fails)
    let confusedFail = false;
    if (atkFc.statusCondition === 'confused') {
      if (Math.random() < 0.5) {
        confusedFail = true;
        atkFc.damageTaken = (atkFc.damageTaken ?? 0) + 30;
        summary = `${atkFc.card.name} is CONFUSED — Tails! Hurt itself for 30 DMG!`;
      }
    }

    if (!confusedFail) {
      const extras = resolvePokemonAttackExtras({
        state,
        attacker,
        atkFc,
        defActive,
        move,
        startingPrizes: startPrizes,
        field,
      });

      if (extras.energyCostDiscard > 0) {
        atkFc.attachedEnergy = Math.max(0, (atkFc.attachedEnergy ?? 0) - extras.energyCostDiscard);
      }
      if (extras.selfDamage > 0) {
        atkFc.damageTaken = (atkFc.damageTaken ?? 0) + extras.selfDamage;
      }
      if (extras.grantProtection) {
        atkFc.protectedUntilTurn = turn + 1;
      }
      if (extras.cureAllStatus) {
        atkFc.statusCondition = null;
      }
      if (extras.setCooldown) {
        atkFc.cannotAttackUntilTurn = turn + 2;
      }
      if (extras.drawCards) {
        extraDrawCards += extras.drawCards;
      }

      const rawDmg = extras.effectiveDamage;
      const extraTag = extras.extraNotes.length > 0 ? ` (${extras.extraNotes.join(', ')})` : '';

      if (!defActive) {
        summary = `${atkFc.card.name} uses ${move?.name ?? 'Attack'} (${rawDmg} dmg)${extraTag} — no defending Pokémon.`;
      } else if ((defActive.protectedUntilTurn ?? 0) >= turn) {
        summary = `${defActive.card.name} prevented ${move?.name ?? 'Attack'} with its shield!`;
      } else if (rawDmg <= 0) {
        if (extras.inflictStatus) defActive.statusCondition = extras.inflictStatus;
        summary = `${atkFc.card.name} uses ${move?.name ?? 'Attack'}${extraTag || ' (effect · 0 dmg)'}`;
      } else {
        if (extras.inflictStatus) defActive.statusCondition = extras.inflictStatus;
        const mod = computePokemonTypeModifier(
          String(atkFc.card.stats.types ?? ''),
          String(defActive.card.stats.types ?? ''),
          defActive.card.stats.weakness !== undefined ? String(defActive.card.stats.weakness) : undefined,
          defActive.card.stats.resistance !== undefined ? String(defActive.card.stats.resistance) : undefined,
        );
        const dmg = Math.max(0, rawDmg * mod.mult + mod.add - mod.resist);
        const modSuffix = mod.note ? ` ${mod.note}` : '';
        const hp = getPokemonMaxHp(defActive);
        const taken = (defActive.damageTaken ?? 0) + dmg;
        if (taken >= hp) {
          const prizes = pokemonPrizeValue(defActive.card);
          field[defender] = field[defender].filter((x) => x.instanceId !== defActive.instanceId);
          nextGrave[defender].unshift(defActive.card);
          lifeChanges.push({ player: attacker, delta: -prizes });
          const bench = field[defender].filter((fc) => fc.zone === 'bench');
          if (bench.length > 0) {
            pendingReaction = {
              id: reactionIdSeq++,
              kind: 'promote-bench',
              actor: attacker,
              responder: defender,
              sourceCard: atkFc.card,
              detail: `${defActive.card.name} KO'd! Promote a Bench Pokémon.`,
            };
          } else {
            // Authentic Pokémon rule: no Benched Pokémon left = immediate Victory!
            winner = attacker;
          }
          summary = `KO! ${atkFc.card.name} uses ${move?.name ?? 'Attack'} (${dmg}${modSuffix})${extraTag} — ${defActive.card.name} knocked out (-${prizes} Prize${prizes > 1 ? 's' : ''})${bench.length === 0 ? ' · NO BENCH LEFT — VICTORY!' : ''}!`;
        } else {
          defActive.damageTaken = taken;
          summary = `${move?.name ?? 'Attack'}: -${dmg} DMG${modSuffix}${extraTag} (${taken}/${hp} HP)`;
        }
      }

      // Apply Bench Snipe damage (e.g. Radiant Greninja Moonlight Shuriken!)
      for (const snipe of extras.benchDamageTargets) {
        const bTarget = field[defender].find((x) => x.instanceId === snipe.instanceId);
        if (!bTarget) continue;
        const bhp = getPokemonMaxHp(bTarget);
        const bTaken = (bTarget.damageTaken ?? 0) + snipe.damage;
        if (bTaken >= bhp) {
          const bp = pokemonPrizeValue(bTarget.card);
          field[defender] = field[defender].filter((x) => x.instanceId !== bTarget.instanceId);
          nextGrave[defender].unshift(bTarget.card);
          lifeChanges.push({ player: attacker, delta: -bp });
          summary += ` · BENCH KO: ${bTarget.card.name} (-${bp} Prize)!`;
        } else {
          bTarget.damageTaken = bTaken;
        }
      }

      // Check self-KO from recoil!
      if ((atkFc.damageTaken ?? 0) >= getPokemonMaxHp(atkFc)) {
        const selfPrizes = pokemonPrizeValue(atkFc.card);
        field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
        nextGrave[attacker].unshift(atkFc.card);
        lifeChanges.push({ player: defender, delta: -selfPrizes });
        summary += ` · ${atkFc.card.name} KO'd itself!`;
      }
    }
  } else if (game.id === 'playing-cards') {
    const defFc = field[defender].find((fc) => fc.zone === 'hand');
    const aVal = toNumber(atkFc.card.stats.value) ?? 0;
    const dVal = defFc ? toNumber(defFc.card.stats.value) ?? 0 : 0;
    if (!defFc) {
      summary = `${attacker.toUpperCase()} reveals ${atkFc.card.name} (${aVal}).`;
    } else if (aVal > dVal) {
      const rawStake = Math.max(1, Math.floor((warPot + 2) / 2));
      const stake = Math.min(rawStake, Math.max(1, state.life[defender]));
      lifeChanges.push({ player: attacker, delta: stake });
      lifeChanges.push({ player: defender, delta: -stake });
      summary = `${atkFc.card.name} beats ${defFc.card.name} — ${attacker.toUpperCase()} +${stake} PT${stake > 1 ? 'S' : ''}!`;
      warPot = 0;
      spotlight = { card: atkFc.card, owner: attacker, label: `+${stake} PTS`, expiresAt: Date.now() + 1800 };
    } else if (dVal > aVal) {
      const rawStake = Math.max(1, Math.floor((warPot + 2) / 2));
      const stake = Math.min(rawStake, Math.max(1, state.life[attacker]));
      lifeChanges.push({ player: defender, delta: stake });
      lifeChanges.push({ player: attacker, delta: -stake });
      summary = `${defFc.card.name} beats ${atkFc.card.name} — ${defender.toUpperCase()} +${stake} PT${stake > 1 ? 'S' : ''}!`;
      warPot = 0;
      spotlight = { card: defFc.card, owner: defender, label: `+${stake} PTS`, expiresAt: Date.now() + 1800 };
    } else {
      warPot += 4;
      summary = `TIE / WAR! ${atkFc.card.name} vs ${defFc.card.name} — War Pot: ${warPot}!`;
      spotlight = { card: atkFc.card, owner: attacker, label: `WAR ${warPot}`, expiresAt: Date.now() + 2200 };
    }
  } else {
    // Homebrew / custom card combat: Power vs Shield, Taunt (Iron Bastion), Splash (Ember Drake),
    // Overwhelm (Obsidian Colossus), Aegis Golem absorption, Phase Shift protection!
    const pwr = getEffectiveStats(atkFc, state).atk;
    const defUnits = field[defender].filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);
    const tauntUnit = defUnits.find((fc) => hasHomebrewTaunt(fc));
    if (tauntUnit && opts.targetId && opts.targetId !== tauntUnit.instanceId && !state.casualMode) {
      const reason = `TAUNT: MUST ATTACK ${tauntUnit.card.name.toUpperCase()} FIRST`;
      return {
        next: { ...state, actionLog: pushLog(state, attacker, reason), lastEvent: reason },
        lifeChanges: [],
        summary: reason,
        blocked: true,
        blockReason: reason,
      };
    }
    atkFc.hasAttackedThisTurn = true;
    const defFc =
      tauntUnit ??
      (opts.targetId ? defUnits.find((x) => x.instanceId === opts.targetId) : undefined) ??
      defUnits[0];

    const isEmberDrake = atkFc.card.name.trim().toLowerCase() === 'ember drake';
    const isColossus = atkFc.card.name.trim().toLowerCase() === 'obsidian colossus';
    let rawPlayerDmg = 0;
    const extraTags: string[] = [];

    if (isEmberDrake) {
      rawPlayerDmg += 15;
      extraTags.push('+15 splash');
    }

    if (!defFc) {
      rawPlayerDmg += pwr;
      summary = `${atkFc.card.name} strikes directly for -${pwr} HP!`;
    } else {
      const defShield = toNumber(defFc.card.stats.shield ?? defFc.card.stats.def) ?? 0;
      const isProtected = (defFc.protectedUntilTurn ?? 0) >= turn;
      if (defFc.position === 'defense' || isColossus) {
        const overflow = Math.max(0, pwr - defShield);
        if (pwr > defShield) {
          if (!isProtected) {
            field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
            nextGrave[defender].unshift(defFc.card);
          }
          rawPlayerDmg += overflow;
          summary = `${atkFc.card.name} (${pwr}) ${isProtected ? 'hits shielded' : 'shatters'} ${defFc.card.name} (SHD ${defShield}) · -${overflow} HP!`;
        } else {
          summary = `${defFc.card.name} (SHD ${defShield}) blocks ${atkFc.card.name} (${pwr})!`;
        }
      } else {
        const netDmg = Math.max(5, pwr - Math.floor(defShield * 0.5));
        rawPlayerDmg += netDmg;
        if (pwr >= defShield && defShield > 0 && !isProtected) {
          field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
          nextGrave[defender].unshift(defFc.card);
          summary = `${atkFc.card.name} KOs ${defFc.card.name} · -${netDmg} HP!`;
        } else {
          summary = `${atkFc.card.name} strikes past ${defFc.card.name}${isProtected ? ' (Protected)' : ''} · -${netDmg} HP!`;
        }
      }
      if (tauntUnit && opts.targetId && opts.targetId !== tauntUnit.instanceId) {
        extraTags.push('Taunt: Iron Bastion');
      }
    }

    if (rawPlayerDmg > 0) {
      const ab = applyHomebrewDamageAbsorption({ ...state, damageAbsorbedThisTurn: damageAbsorbed }, defender, rawPlayerDmg);
      damageAbsorbed[defender] = ab.nextAbsorbedTotal;
      if (ab.absorbed > 0) extraTags.push(`Aegis absorbed ${ab.absorbed}`);
      if (ab.finalDamage > 0) lifeChanges.push({ player: defender, delta: -ab.finalDamage });
    }
    if (extraTags.length > 0) summary += ` (${extraTags.join(', ')})`;
  }

  const tel = applyDamageTelemetry(state, attacker, atkFc.card.name, lifeChanges);
  const oppTookDmg = lifeChanges.some((ch) => ch.player === defender && ch.delta < 0);
  const actorGainedLife = lifeChanges.filter((ch) => ch.player === attacker && ch.delta > 0).reduce((s, ch) => s + ch.delta, 0);

  return {
    next: syncActiveCards({
      ...state,
      field,
      graveyard: nextGrave,
      phase: 'ATTACKING',
      step: 'BATTLE',
      warPot,
      winner,
      commanderDamage,
      manaPool,
      permanentLeftThisTurn: permanentLeft,
      damageAbsorbedThisTurn: damageAbsorbed,
      opponentLostLifeThisTurn: oppTookDmg
        ? {
            p1: Boolean(state.opponentLostLifeThisTurn?.p1) || attacker === 'p1',
            p2: Boolean(state.opponentLostLifeThisTurn?.p2) || attacker === 'p2',
          }
        : state.opponentLostLifeThisTurn,
      lifeGainedThisTurn:
        actorGainedLife > 0
          ? {
              p1: (state.lifeGainedThisTurn?.p1 ?? 0) + (attacker === 'p1' ? actorGainedLife : 0),
              p2: (state.lifeGainedThisTurn?.p2 ?? 0) + (attacker === 'p2' ? actorGainedLife : 0),
            }
          : state.lifeGainedThisTurn,
      pendingReaction,
      spotlight,
      damageDealt: tel.damageDealt,
      biggestHit: tel.biggestHit,
      actionLog: pushLog(state, attacker, summary),
      activePrompt: null,
      lastEvent: summary,
    }),
    lifeChanges,
    drawCards: extraDrawCards > 0 ? extraDrawCards : undefined,
    returnToOppHand,
    summary,
  };
}

// ---------------------------------------------------------------------------
// Unified Reaction Window Resolver (Trap / Counter / Blocker / Promote / Hand Trap)
// ---------------------------------------------------------------------------
export interface ReactionChoice {
  action: 'pass' | 'activate-trap' | 'counter-spell' | 'block' | 'promote' | 'hand-trap';
  instanceId?: string;
  blockerAssignments?: Record<string, string | null>;
  responderHand?: ActiveCard[];
}

export function resolveReactionResponse(
  state: DuelState,
  game: GameConfig,
  responder: PlayerId,
  choice: ReactionChoice,
): RuleResolution {
  const rx = state.pendingReaction;
  if (!rx || rx.responder !== responder) {
    return { next: state, lifeChanges: [], summary: 'No pending reaction.' };
  }
  const cleared: DuelState = { ...state, pendingReaction: null };

  if (rx.kind === 'promote-bench' && choice.instanceId) {
    const r = resolveRetreatSwitch(cleared, responder, choice.instanceId, { freeSwitch: true });
    return { next: r.next, lifeChanges: [], summary: r.summary };
  }

  if (rx.kind === 'hand-trap') {
    const field = ensureField(cleared);
    const nextGrave = {
      p1: [...(cleared.graveyard?.p1 ?? [])],
      p2: [...(cleared.graveyard?.p2 ?? [])],
    };
    const htNameLow = (rx.handTrapCardName ?? '').toLowerCase();
    const htCard =
      rx.handTrapIndex !== undefined && choice.responderHand?.[rx.handTrapIndex]
        ? choice.responderHand[rx.handTrapIndex]
        : ({
            id: `ht-${Date.now()}`,
            name: rx.handTrapCardName ?? 'Hand Trap',
            type: 'Effect Monster',
            stats: {},
            source: 'custom',
          } as ActiveCard);

    if (choice.action === 'hand-trap' || choice.action === 'activate-trap' || choice.action === 'counter-spell') {
      nextGrave[responder].unshift(htCard);

      // 1. Kuriboh -> complete attack with 0 battle damage!
      if (htNameLow === 'kuriboh' && rx.handTrapReason === 'attack') {
        const res = resolveAttackRule({ ...cleared, graveyard: nextGrave }, game, rx.actor, rx.attackIndex ?? 0, {
          attackerId: rx.sourceInstanceId,
          targetId: rx.targetInstanceId,
          bypassReaction: true,
          preventBattleDamage: true,
        });
        return {
          ...res,
          consumeResponderHandIndex: rx.handTrapIndex,
        };
      }

      // 2. Apprentice Illusion Magician -> boost defending DARK Spellcaster +2000 ATK, then resolve battle!
      if (htNameLow === 'apprentice illusion magician' && rx.handTrapReason === 'attack') {
        const defTarget = field[responder].find((fc) => fc.instanceId === rx.targetInstanceId);
        if (defTarget) {
          defTarget.tempAtkMod = (defTarget.tempAtkMod ?? 0) + 2000;
        }
        const res = resolveAttackRule(
          { ...cleared, field, graveyard: nextGrave },
          game,
          rx.actor,
          rx.attackIndex ?? 0,
          {
            attackerId: rx.sourceInstanceId,
            targetId: rx.targetInstanceId,
            bypassReaction: true,
          },
        );
        return {
          ...res,
          summary: `APPRENTICE ILLUSION (+2000 ATK)! ${res.summary}`,
          consumeResponderHandIndex: rx.handTrapIndex,
        };
      }

      // 3. Ash Blossom -> negate opponent's Search / Draw / Mill Spell and send it to GY!
      if (rx.handTrapReason === 'search-draw') {
        nextGrave[rx.actor].unshift(rx.sourceCard);
        const summary = `${responder.toUpperCase()} discarded ${htCard.name} — NEGATED ${rx.sourceCard.name}!`;
        return {
          next: syncActiveCards({
            ...cleared,
            field,
            graveyard: nextGrave,
            phase: 'ACTIVATED',
            spotlight: { card: htCard, owner: responder, label: 'ASH NEGATED!', expiresAt: Date.now() + 2300 },
            actionLog: pushLog(cleared, responder, summary),
            lastEvent: summary,
          }),
          lifeChanges: [],
          consumeResponderHandIndex: rx.handTrapIndex,
          summary,
        };
      }

      // 4. Effect Veiler / Infinite Impermanence from hand -> negate summoned monster's effects until end of turn!
      if (rx.handTrapReason === 'summon-effect') {
        const targetMon = field[rx.actor].find((fc) => fc.instanceId === rx.sourceInstanceId);
        if (targetMon) {
          targetMon.effectsNegatedUntilTurn = cleared.turnNumber ?? 1;
        }
        const summary = `${responder.toUpperCase()} activated ${htCard.name} — negated ${rx.sourceCard.name}'s effects until end of turn!`;
        return {
          next: syncActiveCards({
            ...cleared,
            field,
            graveyard: nextGrave,
            phase: 'ACTIVATED',
            spotlight: { card: htCard, owner: responder, label: 'EFFECTS NEGATED!', expiresAt: Date.now() + 2200 },
            actionLog: pushLog(cleared, responder, summary),
            lastEvent: summary,
          }),
          lifeChanges: [],
          consumeResponderHandIndex: rx.handTrapIndex,
          summary,
        };
      }
    }

    // PASS on Hand Trap
    if (rx.handTrapReason === 'attack') {
      return resolveAttackRule(cleared, game, rx.actor, rx.attackIndex ?? 0, {
        attackerId: rx.sourceInstanceId,
        targetId: rx.targetInstanceId,
        bypassReaction: true,
      });
    }
    if (rx.handTrapReason === 'search-draw') {
      const res = resolveSummonRule(cleared, game, rx.actor, rx.sourceCard, {
        bypassReaction: true,
        targetInstanceId: rx.pendingSpellTargetId,
      });
      return {
        next: res.next,
        lifeChanges: res.lifeChanges ?? [],
        drawCards: res.drawCards,
        searchDeck: res.searchDeck,
        summary: res.summary,
      };
    }
    return { next: cleared, lifeChanges: [], summary: 'Hand trap passed.' };
  }

  if (rx.kind === 'trap-response') {
    if (choice.action === 'activate-trap') {
      const field = ensureField(cleared);
      const trapFc =
        (choice.instanceId ? field[responder].find((fc) => fc.instanceId === choice.instanceId) : undefined) ??
        field[responder].find((fc) => fc.zone === 'spell-trap' && fc.faceDown);
      if (trapFc) {
        trapFc.faceDown = false;
        // Homebrew Counters (Mirror Ward / Gravity Well)!
        if (
          game.id !== 'yugioh' &&
          game.id !== 'mtg' &&
          game.id !== 'pokemon' &&
          game.id !== 'playing-cards'
        ) {
          const hb = resolveHomebrewCounterEffect(cleared, responder, trapFc, rx.sourceInstanceId);
          const tel = applyDamageTelemetry(cleared, responder, trapFc.card.name, hb.lifeChanges);
          return {
            next: syncActiveCards({
              ...hb.next,
              damageDealt: tel.damageDealt,
              biggestHit: tel.biggestHit,
              spotlight: { card: trapFc.card, owner: responder, faceDown: false, label: 'COUNTER!', expiresAt: Date.now() + 2500 },
              actionLog: pushLog(cleared, responder, hb.summary),
              lastEvent: hb.summary,
            }),
            lifeChanges: hb.lifeChanges,
            summary: hb.summary,
          };
        }

        const act = resolveActivateEffect({ ...cleared, field }, game, responder, trapFc.instanceId, {
          attackingInstanceId: rx.sourceInstanceId,
        });
        return {
          ...act,
          next: syncActiveCards({
            ...act.next,
            spotlight: { card: trapFc.card, owner: responder, faceDown: false, label: 'TRAP!', expiresAt: Date.now() + 2500 },
          }),
        };
      }
    }
    return resolveAttackRule(cleared, game, rx.actor, rx.attackIndex ?? 0, {
      attackerId: rx.sourceInstanceId,
      targetId: rx.targetInstanceId,
      bypassReaction: true,
    });
  }

  if (rx.kind === 'declare-blocker') {
    if (rx.attackerIds && rx.attackerIds.length > 1) {
      const assignments: Record<string, string | null> =
        choice.blockerAssignments ??
        (choice.action === 'block' && choice.instanceId
          ? { [rx.attackerIds[0]]: choice.instanceId }
          : {});
      return resolveMultiAttackRule(cleared, game, rx.actor, rx.attackerIds, {
        blockerAssignments: assignments,
        bypassReaction: true,
      });
    }
    return resolveAttackRule(cleared, game, rx.actor, rx.attackIndex ?? 0, {
      attackerId: rx.sourceInstanceId,
      blockerId: choice.action === 'block' ? (choice.instanceId ?? null) : null,
      bypassReaction: true,
    });
  }

  if (rx.kind === 'counter-spell') {
    let cur = cleared;
    const nextGrave = {
      p1: [...(cur.graveyard?.p1 ?? [])],
      p2: [...(cur.graveyard?.p2 ?? [])],
    };
    if (choice.action === 'counter-spell') {
      let counterName = rx.handTrapCardName ?? 'Counterspell';
      let extraNote = '';
      if (rx.handTrapIndex !== undefined && choice.responderHand?.[rx.handTrapIndex]) {
        const counterCard = choice.responderHand[rx.handTrapIndex];
        counterName = counterCard.name;
        const plan = planMtgManaPayment(counterCard, cur, responder);
        if (plan.canPay) {
          cur = applyMtgManaPayment(cur, responder, plan).next;
        }
        nextGrave[responder].unshift(counterCard);
        if (counterCard.name.trim().toLowerCase() === 'swan song') {
          const postField = ensureField(cur);
          postField[rx.actor].push(
            makeMtgTokenFieldCard(rx.actor, {
              name: 'Bird Token',
              type: 'Creature — Bird',
              power: 2,
              toughness: 2,
              effect: 'Flying',
              color: '#38BDF8',
              turn: cur.turnNumber ?? 1,
            }),
          );
          cur = { ...cur, field: postField };
          extraNote = ' (caster got 2/2 Bird token)';
        }
      }
      nextGrave[rx.actor].unshift(rx.sourceCard);
      const summary = `${responder.toUpperCase()} cast ${counterName} — COUNTERED ${rx.sourceCard.name}${extraNote}!`;
      return {
        next: syncActiveCards({
          ...cur,
          graveyard: nextGrave,
          phase: 'ACTIVATED',
          spotlight: { card: rx.sourceCard, owner: responder, label: 'COUNTERED!', expiresAt: Date.now() + 2200 },
          actionLog: pushLog(cur, responder, summary),
          lastEvent: summary,
        }),
        lifeChanges: [],
        consumeResponderHandIndex: rx.handTrapIndex,
        summary,
      };
    }

    // Pass: resolve the original spell (Instant/Sorcery OR Permanent)!
    const origMech = extractCardMechanics(game.id, rx.sourceCard);
    if (origMech.cardClass === 'instant') {
      const effRes = resolveMtgSpellEffect(cleared, rx.actor, rx.sourceCard, {
        targetInstanceId: rx.pendingSpellTargetId,
        targetPlayer: rx.pendingSpellPlayerTarget,
      });
      const tel = applyDamageTelemetry(cleared, rx.actor, rx.sourceCard.name, effRes.lifeChanges);
      return {
        next: syncActiveCards({
          ...effRes.next,
          damageDealt: tel.damageDealt,
          biggestHit: tel.biggestHit,
          actionLog: pushLog(cleared, rx.actor, effRes.summary),
          lastEvent: effRes.summary,
        }),
        lifeChanges: effRes.lifeChanges,
        drawCards: effRes.drawCards,
        searchDeck: effRes.searchDeck,
        returnToOppHand: effRes.returnToOppHand,
        summary: effRes.summary,
      };
    }
    const permRes = resolveSummonRule(cleared, game, rx.actor, rx.sourceCard, {
      bypassReaction: true,
      bypassMana: true,
    });
    return {
      next: permRes.next,
      lifeChanges: permRes.lifeChanges ?? [],
      drawCards: permRes.drawCards,
      searchDeck: permRes.searchDeck,
      summary: permRes.summary,
    };
  }

  return { next: cleared, lifeChanges: [], summary: 'Reaction passed.' };
}

export function resolveDefendToggle(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = getSelectedFieldCard(field, state.selectedSlot, actor);
  if (!fc) {
    const summary = `${actor.toUpperCase()} braces for defense.`;
    return {
      next: { ...state, phase: 'ACTIVATED', actionLog: pushLog(state, actor, summary), lastEvent: summary },
      summary,
    };
  }
  const nextPos: CardPosition = fc.position === 'attack' ? 'defense' : 'attack';
  fc.position = nextPos;
  const label = game.id === 'mtg' ? (nextPos === 'defense' ? 'BLOCKING' : 'READY') : nextPos.toUpperCase();
  const summary = `${fc.card.name} -> ${label} position`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      phase: 'ACTIVATED',
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveActivateEffect(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  instanceId?: string,
  ctx: CardEffectContext = {},
): RuleResolution {
  const defender = opponentOf(actor);
  const field = ensureField(state);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const nextGrave: Record<PlayerId, ActiveCard[]> = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };

  const fc =
    (instanceId ? field[actor].find((x) => x.instanceId === instanceId) : undefined) ??
    getSelectedFieldCard(field, state.selectedSlot, actor);
  if (!fc) {
    const summary = `${actor.toUpperCase()} triggered an effect.`;
    return {
      next: { ...state, phase: 'ACTIVATED', actionLog: pushLog(state, actor, summary), lastEvent: summary },
      lifeChanges,
      summary,
    };
  }

  // 1. Yu-Gi-Oh! Spell/Trap activations on the field
  if (game.id === 'yugioh' && fc.zone === 'spell-trap') {
    // Face-up Continuous Traps with once-per-turn field abilities (Eternal Soul / True Light)
    if (!fc.faceDown && /^(eternal soul|true light)$/i.test(fc.card.name)) {
      const ab = resolveYgoFieldAbility(state, actor, fc, { targetInstanceId: ctx.targetInstanceId, hand: ctx.hand });
      return {
        next: syncActiveCards({
          ...ab.next,
          playsThisTurn: bumpPlays(state, actor),
          actionLog: pushLog(state, actor, ab.summary),
          lastEvent: ab.summary,
        }),
        lifeChanges: ab.lifeChanges,
        blocked: ab.blocked,
        blockReason: ab.blockReason,
        needsTarget: ab.needsTarget,
        summary: ab.summary,
      };
    }

    const effRes = resolveYgoSpellOrTrapEffect(state, actor, fc.card, ctx);
    if (effRes.blocked) {
      return {
        next: { ...state, actionLog: pushLog(state, actor, effRes.summary), lastEvent: effRes.summary },
        lifeChanges: [],
        summary: effRes.summary,
        blocked: true,
        blockReason: effRes.blockReason,
        needsTarget: effRes.needsTarget,
      };
    }
    const postField = ensureField(effRes.next);
    if (effRes.sendSourceToGraveyard) {
      postField[actor] = postField[actor].filter((x) => x.instanceId !== fc.instanceId);
    } else {
      const slot = postField[actor].find((x) => x.instanceId === fc.instanceId);
      if (slot) slot.faceDown = false;
    }
    const tel = applyDamageTelemetry(state, actor, fc.card.name, effRes.lifeChanges);
    return {
      next: syncActiveCards({
        ...effRes.next,
        field: postField,
        playsThisTurn: bumpPlays(state, actor),
        damageDealt: tel.damageDealt,
        biggestHit: tel.biggestHit,
        actionLog: pushLog(state, actor, effRes.summary),
        activePrompt: null,
        lastEvent: effRes.summary,
      }),
      lifeChanges: effRes.lifeChanges,
      summary: effRes.summary,
    };
  }

  // 2. Yu-Gi-Oh! Field Monster Ignition Abilities (Blue-Eyes Alternative, Mirrorjade, Dragoon, Magicians' Souls, Dictator of D.)
  if (game.id === 'yugioh' && fc.zone === 'monster' && !fc.faceDown) {
    const ab = resolveYgoFieldAbility(state, actor, fc, { targetInstanceId: ctx.targetInstanceId, hand: ctx.hand });
    if (!ab.blocked || ab.blockReason || ab.needsTarget) {
      const tel = applyDamageTelemetry(state, actor, fc.card.name, ab.lifeChanges);
      return {
        next: syncActiveCards({
          ...ab.next,
          playsThisTurn: ab.blocked ? state.playsThisTurn : bumpPlays(state, actor),
          damageDealt: tel.damageDealt,
          biggestHit: tel.biggestHit,
          actionLog: pushLog(state, actor, ab.summary),
          lastEvent: ab.summary,
        }),
        lifeChanges: ab.lifeChanges,
        drawCards: ab.drawCards,
        discardHandIndices: ab.discardHandIndices,
        blocked: ab.blocked,
        blockReason: ab.blockReason,
        needsTarget: ab.needsTarget,
        summary: ab.summary,
      };
    }
  }

  // 3. MTG Planeswalker & Permanent Activated Abilities (Krenko Mob Boss, Walking Ballista, Teferi, Oko, Ajani, Vraska)
  if (game.id === 'mtg') {
    const mtgAb = resolveMtgPermanentAbility(state, actor, fc);
    const tel = applyDamageTelemetry(state, actor, fc.card.name, mtgAb.lifeChanges);
    return {
      next: syncActiveCards({
        ...mtgAb.next,
        playsThisTurn: mtgAb.blocked ? state.playsThisTurn : bumpPlays(state, actor),
        damageDealt: tel.damageDealt,
        biggestHit: tel.biggestHit,
        actionLog: pushLog(state, actor, mtgAb.summary),
        lastEvent: mtgAb.summary,
      }),
      lifeChanges: mtgAb.lifeChanges,
      drawCards: mtgAb.drawCards,
      blocked: mtgAb.blocked,
      blockReason: mtgAb.blockReason,
      summary: mtgAb.summary,
    };
  }

  // 4. Pokémon Field Abilities (Pidgeot ex, Entei V, Mew ex, Bibarel, Chien-Pao ex, Gardevoir ex, Radiant Greninja)
  if (game.id === 'pokemon') {
    const pkAb = resolvePokemonAbility(state, actor, fc, ctx.hand ?? []);
    return {
      next: syncActiveCards({
        ...pkAb.next,
        playsThisTurn: pkAb.blocked ? state.playsThisTurn : bumpPlays(state, actor),
        actionLog: pushLog(state, actor, pkAb.summary),
        lastEvent: pkAb.summary,
      }),
      lifeChanges: [],
      drawCards: pkAb.drawCards,
      drawUntilHandSize: pkAb.drawUntilHandSize,
      discardHandIndices: pkAb.discardHandIndex !== undefined ? [pkAb.discardHandIndex] : undefined,
      openDeckTutor: pkAb.openDeckTutor,
      searchDeck: pkAb.searchDeck,
      blocked: pkAb.blocked,
      blockReason: pkAb.blockReason,
      summary: pkAb.summary,
    };
  }

  fc.faceDown = false;
  const eff = fc.card.effect ?? '';
  const notes: string[] = [];

  const dmgMatch = eff.match(/deals?\s+(\d+)\s+damage/i);
  if (dmgMatch) {
    const amt = Number(dmgMatch[1]);
    lifeChanges.push({ player: defender, delta: -amt });
    notes.push(`${defender.toUpperCase()} -${amt}`);
  }
  const healMatch = eff.match(/(?:gain|heal|recover)\s+(\d+)/i);
  if (healMatch) {
    const amt = Number(healMatch[1]);
    lifeChanges.push({ player: actor, delta: amt });
    notes.push(`${actor.toUpperCase()} +${amt}`);
  }
  if (/destroy all.*attack position/i.test(eff)) {
    const destroyed: string[] = [];
    field[defender] = field[defender].filter((x) => {
      if (x.zone === 'monster' && x.position !== 'defense' && !isYgoMonsterProtectedFromDestroy(x, defender, state, true)) {
        nextGrave[defender].unshift(x.card);
        destroyed.push(x.card.name);
        return false;
      }
      return true;
    });
    if (destroyed.length > 0) notes.push(`destroyed ${destroyed.join(', ')}`);
  }

  const summary =
    notes.length > 0
      ? `${fc.card.name} activated (${notes.join(', ')})`
      : `${fc.card.name} activated!`;

  const tel = applyDamageTelemetry(state, actor, fc.card.name, lifeChanges);

  return {
    next: syncActiveCards({
      ...state,
      field,
      graveyard: nextGrave,
      playsThisTurn: bumpPlays(state, actor),
      phase: 'ACTIVATED',
      spotlight: { card: fc.card, owner: actor, faceDown: false, label: 'EFFECT', expiresAt: Date.now() + 2200 },
      damageDealt: tel.damageDealt,
      biggestHit: tel.biggestHit,
      actionLog: pushLog(state, actor, summary),
      activePrompt: null,
      lastEvent: summary,
    }),
    lifeChanges,
    summary,
  };
}

export function advanceTurnStep(state: DuelState, endTurn = false): DuelState {
  if (!endTurn) {
    const idx = TURN_STEPS.indexOf(state.step ?? 'MAIN');
    if (idx >= 0 && idx < TURN_STEPS.length - 1) {
      const nextStep = TURN_STEPS[idx + 1];
      const summary = `T${state.turnNumber} · ${nextStep}`;
      return {
        ...state,
        step: nextStep,
        actionLog: pushLog(state, state.turn, summary),
        lastEvent: summary,
      };
    }
  }

  const field = ensureField(state);
  const grave = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };
  const life = { ...state.life };
  const prevTurn = state.turn;
  const nextTurn = opponentOf(state.turn);
  const nextNum = (state.turnNumber ?? 1) + 1;
  const notes: string[] = [];
  let winner = state.winner ?? null;
  let pendingReaction: PendingReaction | null = null;

  // Clear end-of-turn temporary stat modifiers on ALL cards!
  for (const side of ['p1', 'p2'] as const) {
    for (const fc of field[side]) {
      fc.tempAtkMod = 0;
      fc.tempDefMod = 0;
      fc.usedAbilityThisTurn = false;
    }
  }

  // ---- Pokémon Checkup (Poison +10, Burn +20 + coin cure, Asleep coin wake, Paralyzed cure, Checkup KO!) ----
  if (state.gameId === 'pokemon') {
    for (const side of [prevTurn, nextTurn] as const) {
      const actIdx = field[side].findIndex((fc) => fc.zone === 'active');
      if (actIdx < 0) continue;
      const fc = field[side][actIdx];
      if (fc.statusCondition === 'poisoned') {
        fc.damageTaken = (fc.damageTaken ?? 0) + 10;
        notes.push(`${fc.card.name} +10 PSN`);
      } else if (fc.statusCondition === 'burned') {
        fc.damageTaken = (fc.damageTaken ?? 0) + 20;
        notes.push(`${fc.card.name} +20 BRN`);
        if (Math.random() >= 0.5) {
          fc.statusCondition = null;
          notes.push('Burn cured');
        }
      } else if (fc.statusCondition === 'asleep') {
        if (Math.random() >= 0.5) {
          fc.statusCondition = null;
          notes.push(`${fc.card.name} woke up`);
        }
      } else if (side === prevTurn && fc.statusCondition === 'paralyzed') {
        fc.statusCondition = null;
        notes.push(`${fc.card.name} PAR cured`);
      }

      if ((fc.damageTaken ?? 0) >= getPokemonMaxHp(fc)) {
        const opp = opponentOf(side);
        const prizes = pokemonPrizeValue(fc.card);
        field[side].splice(actIdx, 1);
        grave[side].unshift(fc.card);
        life[opp] = Math.max(0, life[opp] - prizes);
        notes.push(`${fc.card.name} Checkup KO (-${prizes} Prize)`);
        const bench = field[side].filter((b) => b.zone === 'bench');
        if (life[opp] <= 0 || bench.length === 0) {
          winner = opp;
        } else {
          pendingReaction = {
            id: reactionIdSeq++,
            kind: 'promote-bench',
            actor: opp,
            responder: side,
            sourceCard: fc.card,
            detail: `${fc.card.name} KO'd by Special Condition! Promote a Bench Pokémon.`,
          };
        }
      }
    }
  }

  // ---- MTG End Step (Atraxa Proliferate, Resplendent Angel) & Upkeep (Dragonmaster Outcast, Simic Ascendancy) ----
  if (state.gameId === 'mtg') {
    if (field[prevTurn].some((fc) => fc.card.name.toLowerCase() === "atraxa, praetors' voice")) {
      const prol = applyMtgProliferate({ ...state, field }, prevTurn, 1);
      field[prevTurn] = prol.next.field?.[prevTurn] ?? field[prevTurn];
      if (prol.bumped > 0) notes.push(`Atraxa Proliferated (${prol.bumped})`);
    }
    if (
      (state.lifeGainedThisTurn?.[prevTurn] ?? 0) >= 5 &&
      field[prevTurn].some((fc) => fc.card.name.toLowerCase() === 'resplendent angel')
    ) {
      field[prevTurn].push(
        makeMtgTokenFieldCard(prevTurn, {
          name: 'Angel Token',
          type: 'Creature — Angel',
          power: 4,
          toughness: 4,
          effect: 'Flying, Vigilance',
          color: '#F8FAFC',
          turn: nextNum,
        }),
      );
      notes.push('Resplendent 4/4 Angel!');
    }
    const nextLandCnt = field[nextTurn].filter((fc) => /\bland\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`)).length;
    if (nextLandCnt >= 6 && field[nextTurn].some((fc) => fc.card.name.toLowerCase() === 'dragonmaster outcast')) {
      field[nextTurn].push(
        makeMtgTokenFieldCard(nextTurn, {
          name: 'Dragon Token',
          type: 'Creature — Dragon',
          power: 5,
          toughness: 5,
          effect: 'Flying',
          color: '#EF4444',
          turn: nextNum,
        }),
      );
      notes.push('Dragonmaster 5/5 Dragon!');
    }
    if (field[nextTurn].some((fc) => fc.card.name.toLowerCase() === 'simic ascendancy' && (fc.counters ?? 0) >= 20)) {
      winner = nextTurn;
      notes.push('Simic Ascendancy (20+) VICTORY!');
    }
  }

  // MTG Untap Step + Yu-Gi-Oh! / Pokémon / Homebrew Attack Reset + Damage Clear
  for (const fc of field[nextTurn]) {
    fc.tapped = false;
    fc.hasAttackedThisTurn = false;
    if (state.gameId === 'mtg') fc.damageTaken = 0;
  }

  // Refill Mana / Energy pool cleanly for next turn!
  const isHomebrew =
    state.gameId !== 'yugioh' &&
    state.gameId !== 'mtg' &&
    state.gameId !== 'pokemon' &&
    state.gameId !== 'playing-cards';
  const nextManaPool: Record<PlayerId, number> = isHomebrew
    ? {
        p1: nextTurn === 'p1' ? getHomebrewTurnEnergy(nextNum) : (state.manaPool?.p1 ?? 0),
        p2: nextTurn === 'p2' ? getHomebrewTurnEnergy(nextNum) : (state.manaPool?.p2 ?? 0),
      }
    : { p1: 0, p2: 0 };

  const summary = `TURN ${nextNum} -> ${nextTurn.toUpperCase()}${notes.length ? ` (${notes.join(', ')})` : ''}`;
  return syncActiveCards({
    ...state,
    field,
    graveyard: grave,
    life,
    winner,
    turn: nextTurn,
    turnNumber: nextNum,
    step: 'DRAW',
    phase: 'IDLE',
    manaPool: nextManaPool,
    normalSummonedThisTurn: { p1: false, p2: false },
    energyAttachedThisTurn: { p1: false, p2: false },
    supporterPlayedThisTurn: { p1: false, p2: false },
    retreatedThisTurn: { p1: false, p2: false },
    landsPlayedThisTurn: { p1: 0, p2: 0 },
    drawsThisTurn: { p1: 0, p2: 0 },
    playsThisTurn: { p1: 0, p2: 0 },
    opponentLostLifeThisTurn: { p1: false, p2: false },
    permanentLeftThisTurn: { p1: false, p2: false },
    damageAbsorbedThisTurn: { p1: 0, p2: 0 },
    lifeGainedThisTurn: { p1: 0, p2: 0 },
    sentToGyThisTurn: { p1: [], p2: [] },
    pendingReaction,
    actionLog: pushLog(state, nextTurn, summary),
    activePrompt: null,
    lastEvent: summary,
  });
}

// ---------------------------------------------------------------------------
// Tactical Tabletop Utilities: Effective Stats, Duel Clash Preview,
// Buffs/Debuffs, Tokens, LIFO Chain Stack & Phase Reminders
// ---------------------------------------------------------------------------
export function getEffectiveStats(fc: FieldCard, state?: DuelState): {
  atk: number;
  def: number;
  atkMod: number;
  defMod: number;
} {
  let baseAtk = toNumber(fc.card.stats.atk ?? fc.card.stats.power) ?? 0;
  let baseDef = toNumber(fc.card.stats.def ?? fc.card.stats.toughness) ?? 0;
  let passiveAtk = 0;
  let passiveDef = 0;

  if (state && /dark magician girl/i.test(fc.card.name)) {
    const allGy = [...(state.graveyard?.p1 ?? []), ...(state.graveyard?.p2 ?? [])];
    const dmCount = allGy.filter((c) =>
      /^(dark magician|magician of black chaos)$/i.test(c.name.trim()),
    ).length;
    passiveAtk += dmCount * 300;
  }

  if (state?.gameId === 'mtg') {
    const dyn = getMtgDynamicStatBonus(fc, state);
    if (dyn.basePowOverride !== undefined) baseAtk = dyn.basePowOverride;
    if (dyn.baseTghOverride !== undefined) baseDef = dyn.baseTghOverride;
    passiveAtk += dyn.bonusPow;
    passiveDef += dyn.bonusTgh;
  }

  if (
    state &&
    state.gameId !== 'yugioh' &&
    state.gameId !== 'mtg' &&
    state.gameId !== 'pokemon' &&
    state.gameId !== 'playing-cards'
  ) {
    passiveAtk += getHomebrewDynamicPowerBonus(fc, state);
  }

  const atkMod = (fc.atkMod ?? 0) + (fc.tempAtkMod ?? 0) + passiveAtk;
  const defMod = (fc.defMod ?? 0) + (fc.tempDefMod ?? 0) + passiveDef;
  const counters = fc.counters ?? 0;
  return {
    atk: Math.max(0, baseAtk + atkMod + counters),
    def: Math.max(0, baseDef + defMod + counters),
    atkMod,
    defMod,
  };
}

export interface CombatPreview {
  attacker: FieldCard;
  defender: FieldCard | null;
  defenderFaceDown: boolean;
  attackerStat: number;
  defenderStat: number;
  defenderStatLabel: string;
  oppDelta: number;
  youDelta: number;
  outcomeLabel: string;
  outcomeTone: 'win' | 'loss' | 'even';
}

export function previewCombatOutcome(
  state: DuelState,
  game: GameConfig,
  attacker: PlayerId,
  attackerId?: string | null,
  targetId?: string | null,
): CombatPreview | null {
  const field = ensureField(state);
  const defender = opponentOf(attacker);
  const atkFc =
    (attackerId ? field[attacker].find((x) => x.instanceId === attackerId) : undefined) ??
    getSelectedFieldCard(field, state.selectedSlot, attacker);
  if (!atkFc) return null;

  const atkMech = extractCardMechanics(game.id, atkFc.card);
  const { atk } = getEffectiveStats(atkFc);

  if (game.id === 'yugioh') {
    const defMonsters = field[defender].filter((fc) => fc.zone === 'monster');
    const defFc =
      (targetId ? defMonsters.find((x) => x.instanceId === targetId) : undefined) ??
      (state.targetSlot?.[attacker]
        ? defMonsters.find((x) => x.instanceId === state.targetSlot?.[attacker])
        : undefined) ??
      defMonsters[0] ??
      null;

    if (!defFc) {
      return {
        attacker: atkFc,
        defender: null,
        defenderFaceDown: false,
        attackerStat: atk,
        defenderStat: 0,
        defenderStatLabel: 'DIRECT',
        oppDelta: -atk,
        youDelta: 0,
        outcomeLabel: `DIRECT -${atk} LP`,
        outcomeTone: 'win',
      };
    }

    if (defFc.faceDown) {
      return {
        attacker: atkFc,
        defender: defFc,
        defenderFaceDown: true,
        attackerStat: atk,
        defenderStat: 0,
        defenderStatLabel: 'SET',
        oppDelta: 0,
        youDelta: 0,
        outcomeLabel: 'ATTACK SET CARD · ???',
        outcomeTone: 'even',
      };
    }

    const { atk: defAtk, def: defDef } = getEffectiveStats(defFc);
    if (defFc.position === 'attack') {
      if (atk > defAtk) {
        const diff = atk - defAtk;
        return {
          attacker: atkFc,
          defender: defFc,
          defenderFaceDown: false,
          attackerStat: atk,
          defenderStat: defAtk,
          defenderStatLabel: 'ATK',
          oppDelta: -diff,
          youDelta: 0,
          outcomeLabel: `OPP -${diff} LP · KO`,
          outcomeTone: 'win',
        };
      }
      if (atk < defAtk) {
        const diff = defAtk - atk;
        return {
          attacker: atkFc,
          defender: defFc,
          defenderFaceDown: false,
          attackerStat: atk,
          defenderStat: defAtk,
          defenderStatLabel: 'ATK',
          oppDelta: 0,
          youDelta: -diff,
          outcomeLabel: `YOU -${diff} LP · KO`,
          outcomeTone: 'loss',
        };
      }
      return {
        attacker: atkFc,
        defender: defFc,
        defenderFaceDown: false,
        attackerStat: atk,
        defenderStat: defAtk,
        defenderStatLabel: 'ATK',
        oppDelta: 0,
        youDelta: 0,
        outcomeLabel: 'DOUBLE KO · 0 LP',
        outcomeTone: 'even',
      };
    }

    // Face-up Defense Position
    if (atk > defDef) {
      const piercing = atkMech.keywords.includes('Piercing');
      const diff = atk - defDef;
      return {
        attacker: atkFc,
        defender: defFc,
        defenderFaceDown: false,
        attackerStat: atk,
        defenderStat: defDef,
        defenderStatLabel: 'DEF',
        oppDelta: piercing ? -diff : 0,
        youDelta: 0,
        outcomeLabel: piercing ? `OPP -${diff} LP · PIERCE` : 'DESTROY · 0 LP',
        outcomeTone: 'win',
      };
    }
    if (atk < defDef) {
      const diff = defDef - atk;
      return {
        attacker: atkFc,
        defender: defFc,
        defenderFaceDown: false,
        attackerStat: atk,
        defenderStat: defDef,
        defenderStatLabel: 'DEF',
        oppDelta: 0,
        youDelta: -diff,
        outcomeLabel: `YOU -${diff} LP · RECOIL`,
        outcomeTone: 'loss',
      };
    }
    return {
      attacker: atkFc,
      defender: defFc,
      defenderFaceDown: false,
      attackerStat: atk,
      defenderStat: defDef,
      defenderStatLabel: 'DEF',
      oppDelta: 0,
      youDelta: 0,
      outcomeLabel: 'STALEMATE · 0 LP',
      outcomeTone: 'even',
    };
  }

  if (game.id === 'mtg') {
    const hasLifelink = atkMech.keywords.includes('Lifelink');
    const defFc =
      (targetId ? field[defender].find((x) => x.instanceId === targetId) : undefined) ?? null;
    if (!defFc) {
      return {
        attacker: atkFc,
        defender: null,
        defenderFaceDown: false,
        attackerStat: atk,
        defenderStat: 0,
        defenderStatLabel: 'UNBLOCKED',
        oppDelta: -atk,
        youDelta: hasLifelink ? atk : 0,
        outcomeLabel: hasLifelink ? `OPP -${atk} · YOU +${atk}` : `OPP -${atk} LIFE`,
        outcomeTone: 'win',
      };
    }
    const { atk: bAtk, def: bDef } = getEffectiveStats(defFc);
    return {
      attacker: atkFc,
      defender: defFc,
      defenderFaceDown: false,
      attackerStat: atk,
      defenderStat: bDef,
      defenderStatLabel: `${bAtk}/${bDef}`,
      oppDelta: 0,
      youDelta: hasLifelink ? atk : 0,
      outcomeLabel: atk >= bDef ? 'LETHAL BLOCK' : 'BLOCKED',
      outcomeTone: atk >= bDef ? 'win' : 'even',
    };
  }

  if (game.id === 'pokemon') {
    const move = atkMech.attacks[0];
    const dmg = move?.damage ?? 0;
    const defFc = field[defender].find((fc) => fc.zone === 'active') ?? field[defender][0] ?? null;
    if (!defFc) return null;
    const hp = toNumber(defFc.card.stats.hp) ?? 60;
    const nextDmg = (defFc.damageTaken ?? 0) + dmg;
    const isKo = nextDmg >= hp;
    return {
      attacker: atkFc,
      defender: defFc,
      defenderFaceDown: false,
      attackerStat: dmg,
      defenderStat: Math.max(0, hp - (defFc.damageTaken ?? 0)),
      defenderStatLabel: 'HP',
      oppDelta: 0,
      youDelta: isKo ? -pokemonPrizeValue(defFc.card) : 0,
      outcomeLabel: isKo ? `KO! TAKE ${pokemonPrizeValue(defFc.card)} PRIZE` : `${dmg} DMG (${nextDmg}/${hp})`,
      outcomeTone: isKo ? 'win' : 'even',
    };
  }

  return null;
}

export function resolveModifyStats(
  state: DuelState,
  actor: PlayerId,
  atkDelta: number,
  defDelta = 0,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === (instanceId ?? state.selectedSlot?.[actor]));
  if (!fc) return { next: state, summary: 'No card selected.' };
  fc.atkMod = (fc.atkMod ?? 0) + atkDelta;
  fc.defMod = (fc.defMod ?? 0) + defDelta;
  const eff = getEffectiveStats(fc);
  const summary = `${fc.card.name} ATK ${eff.atk} (${atkDelta >= 0 ? '+' : ''}${atkDelta})`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveSetStatValue(
  state: DuelState,
  actor: PlayerId,
  stat: 'atk' | 'def',
  targetValue: number,
  instanceId?: string,
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === (instanceId ?? state.selectedSlot?.[actor]));
  if (!fc) return { next: state, summary: 'No card selected.' };
  const clamped = Math.max(0, Math.round(targetValue));
  if (stat === 'atk') {
    const base = toNumber(fc.card.stats.atk ?? fc.card.stats.power) ?? 0;
    fc.atkMod = clamped - base - (fc.counters ?? 0);
  } else {
    const base = toNumber(fc.card.stats.def ?? fc.card.stats.toughness) ?? 0;
    fc.defMod = clamped - base - (fc.counters ?? 0);
  }
  const summary = `${fc.card.name} ${stat.toUpperCase()} set to ${clamped}`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    }),
    summary,
  };
}

export function resolveSummonToken(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  atk = 0,
  def = 0,
  name = 'Token',
): { next: DuelState; summary: string } {
  const tokenCard: ActiveCard = {
    id: `token-${Date.now()}-${slotIdSeq++}`,
    name: name.trim() || 'Token',
    type: game.id === 'mtg' ? 'Creature Token' : 'Monster / Token',
    stats:
      game.id === 'mtg'
        ? { power: atk, toughness: Math.max(1, def) }
        : { atk, def, level: 1, attribute: 'TOKEN' },
    effect: 'Special Summoned Token. Cannot be added to the hand or Deck.',
    accentColor: '#34D399',
    position: 'attack',
    source: 'custom',
  };
  const prevNorm = state.normalSummonedThisTurn;
  const res = resolveSummonRule({ ...state, casualMode: true }, game, actor, tokenCard, {
    zone: game.id === 'mtg' ? 'battlefield' : 'monster',
  });
  return {
    next: {
      ...res.next,
      casualMode: state.casualMode,
      normalSummonedThisTurn: prevNorm,
    },
    summary: `${actor.toUpperCase()} summoned ${tokenCard.name} (${atk}/${def})`,
  };
}

export function resolvePushChainLink(
  state: DuelState,
  actor: PlayerId,
  card: ActiveCard,
  note?: string,
): { next: DuelState; linkNumber: number; summary: string } {
  const stack = [...(state.chainStack ?? [])];
  const linkNumber = stack.length + 1;
  stack.push({
    id: reactionIdSeq++,
    linkNumber,
    owner: actor,
    card,
    note,
  });
  const summary = `CHAIN LINK ${linkNumber}: ${card.name}`;
  return {
    next: {
      ...state,
      chainStack: stack,
      spotlight: {
        card,
        owner: actor,
        label: `CHAIN ${linkNumber}`,
        expiresAt: Date.now() + 2600,
      },
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    },
    linkNumber,
    summary,
  };
}

export function resolvePopChainLink(state: DuelState): {
  next: DuelState;
  resolved: { linkNumber: number; card: ActiveCard; owner: PlayerId } | null;
  summary: string;
} {
  const stack = [...(state.chainStack ?? [])];
  const top = stack.pop();
  if (!top) return { next: state, resolved: null, summary: 'Chain stack is empty.' };
  const summary = `RESOLVE CL${top.linkNumber}: ${top.card.name}`;
  return {
    next: {
      ...state,
      chainStack: stack,
      spotlight: {
        card: top.card,
        owner: top.owner,
        label: `RESOLVE CL${top.linkNumber}`,
        expiresAt: Date.now() + 2200,
      },
      actionLog: pushLog(state, top.owner, summary),
      lastEvent: summary,
    },
    resolved: { linkNumber: top.linkNumber, card: top.card, owner: top.owner },
    summary,
  };
}

export function resolveClearChain(state: DuelState): DuelState {
  return { ...state, chainStack: [] };
}

export function findPhaseReminders(
  state: DuelState,
  actor: PlayerId,
  step: TurnStep,
): string | null {
  const field = ensureField(state);
  const gy = state.graveyard?.[actor] ?? [];
  const allCards: ActiveCard[] = [
    ...field[actor].filter((fc) => !fc.faceDown).map((fc) => fc.card),
    ...gy,
  ];
  const needle =
    step === 'DRAW'
      ? /\bstandby phase\b|\bdraw phase\b/i
      : step === 'END'
        ? /\bend phase\b/i
        : null;
  if (!needle) return null;
  const hit = allCards.find((c) => needle.test(c.effect ?? ''));
  if (!hit) return null;
  return `${step === 'END' ? 'END' : 'STANDBY'}: ${hit.name.slice(0, 14)}`;
}

// ---------------------------------------------------------------------------
// MTG Commander Damage (21 lethal) & Pokémon Weakness (2x) / Resistance (-20)
// ---------------------------------------------------------------------------
export function resolveCommanderDamage(
  state: DuelState,
  targetPlayer: PlayerId,
  delta: number,
): RuleResolution {
  const prev = state.commanderDamage?.[targetPlayer] ?? 0;
  const nextVal = Math.max(0, prev + delta);
  const commanderDamage: Record<PlayerId, number> = {
    p1: state.commanderDamage?.p1 ?? 0,
    p2: state.commanderDamage?.p2 ?? 0,
    [targetPlayer]: nextVal,
  };
  const lifeChanges = delta !== 0 ? [{ player: targetPlayer, delta: -delta }] : [];
  const isLethal = nextVal >= 21;
  const winner = isLethal ? opponentOf(targetPlayer) : state.winner;
  const summary = isLethal
    ? `LETHAL COMMANDER DAMAGE (${nextVal}/21)! ${opponentOf(targetPlayer).toUpperCase()} wins!`
    : `${targetPlayer.toUpperCase()} Commander DMG: ${nextVal}/21`;

  return {
    next: {
      ...state,
      commanderDamage,
      winner,
      actionLog: pushLog(state, opponentOf(targetPlayer), summary),
      lastEvent: summary,
    },
    lifeChanges,
    summary,
  };
}

const CLASSIC_WEAKNESS_MAP: Record<string, string> = {
  fire: 'water',
  grass: 'fire',
  water: 'lightning',
  lightning: 'fighting',
  fighting: 'psychic',
  psychic: 'darkness',
};

export function computePokemonTypeModifier(
  attackerTypesRaw: string,
  defenderTypesRaw: string,
  defenderWeaknessRaw?: string,
  defenderResistanceRaw?: string,
): { mult: number; add: number; resist: number; note: string } {
  const atkTypes = attackerTypesRaw
    .toLowerCase()
    .split(/[/,\s]+/)
    .filter(Boolean);
  const defTypes = defenderTypesRaw
    .toLowerCase()
    .split(/[/,\s]+/)
    .filter(Boolean);

  let mult = 1;
  let add = 0;
  let resist = 0;
  const notes: string[] = [];

  if (atkTypes.length > 0) {
    if (defenderWeaknessRaw && defenderWeaknessRaw.trim()) {
      const wLow = defenderWeaknessRaw.toLowerCase();
      if (atkTypes.some((t) => wLow.includes(t))) {
        const addMatch = wLow.match(/\+\s*(\d+)/);
        if (addMatch) {
          add = Number(addMatch[1]);
          notes.push(`[WEAKNESS +${add}!]`);
        } else {
          mult = 2;
          notes.push('[WEAKNESS ×2!]');
        }
      }
    } else if (defTypes.some((dt) => atkTypes.includes(CLASSIC_WEAKNESS_MAP[dt] ?? ''))) {
      mult = 2;
      notes.push('[WEAKNESS ×2!]');
    }

    if (defenderResistanceRaw && defenderResistanceRaw.trim()) {
      const rLow = defenderResistanceRaw.toLowerCase();
      if (atkTypes.some((t) => rLow.includes(t))) {
        const amtMatch = rLow.match(/(\d+)/);
        resist = amtMatch ? Number(amtMatch[1]) : 20;
        notes.push(`[RESIST -${resist}]`);
      }
    }
  }

  return { mult, add, resist, note: notes.join(' ') };
}

/**
 * Executes a Yu-Gi-Oh! Contact Fusion from the Extra Deck (e.g. Blue-Eyes Twin Burst Dragon
 * by sending 2 Blue-Eyes White Dragons from your field to the GY without Polymerization).
 */
export function resolveYgoContactFusion(
  state: DuelState,
  actor: PlayerId,
  extraIndex?: number,
): RuleResolution {
  const options = findYgoFusionOptions({
    mode: 'contact',
    state,
    actor,
    hand: [],
  });
  const chosen =
    extraIndex !== undefined
      ? options.find((o) => o.extraIndex === extraIndex) ?? options[0]
      : options[0];
  if (!chosen) {
    return {
      next: state,
      summary: 'No Contact Fusion available — need 2 Blue-Eyes White Dragons on your field.',
      lifeChanges: [],
      blocked: true,
      blockReason: 'NEEDS 2 BLUE-EYES ON FIELD',
    };
  }
  const eff = executeYgoFusionOption(state, actor, null, chosen, [], []);
  if (eff.blocked) {
    return {
      next: state,
      summary: eff.summary,
      lifeChanges: [],
      blocked: true,
      blockReason: eff.blockReason,
    };
  }
  return {
    next: syncActiveCards({
      ...eff.next,
      playsThisTurn: bumpPlays(state, actor),
      step: state.step === 'DRAW' ? 'MAIN' : state.step,
      actionLog: pushLog(state, actor, eff.summary),
      lastEvent: eff.summary,
    }),
    summary: eff.summary,
    lifeChanges: eff.lifeChanges,
    drawCards: eff.drawCards,
    searchDeck: eff.searchDeck,
  };
}
