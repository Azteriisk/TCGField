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
  getSpecialSummonEligibility,
  getYgoSpellTrapKind,
  isHomebrewSpellCard,
  isPkmnEnergyCard,
  isPkmnEvolutionCard,
  isPkmnTrainerCard,
  isYgoHandActivatableTrap,
  isYgoJinzoActive,
  resolveHomebrewSpellEffect,
  resolveMtgSpellEffect,
  resolveOnPlayBonus,
  resolvePokemonTrainerEffect,
  resolveYgoSpellOrTrapEffect,
  type CardEffectContext,
  type DeckSearchInstruction,
  type GyCandidate,
} from './cardEffects.ts';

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
    const oppHit = oppList.find((fc) => fc.instanceId === localInspectId);
    if (oppHit) {
      const isHidden = Boolean(oppHit.faceDown) || (game.id === 'playing-cards' && state.variant === 'blackjack' && !state.blackjackRevealed);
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
}

export interface SummonResolution {
  next: DuelState;
  summary: string;
  lifeChanges?: Array<{ player: PlayerId; delta: number }>;
  blocked?: boolean;
  blockReason?: string;
  needsTributes?: number;
  needsGyTarget?: { title: string; candidates: GyCandidate[] };
  drawCards?: number;
  discardHandFirst?: boolean;
  discardHandIndices?: number[];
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
  const field = ensureField(state);
  const nextGrave: Record<PlayerId, ActiveCard[]> = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };
  const mech = extractCardMechanics(game.id, card);
  const casual = Boolean(state.casualMode);

  // ---- 1. MTG Instant / Sorcery: resolves real spell effects -> GY ----
  if (game.id === 'mtg' && mech.cardClass === 'instant') {
    const opp = opponentOf(actor);
    const hasCounterReady = field[opp].some((fc) => {
      const m = extractCardMechanics(game.id, fc.card);
      return m.keywords.includes('Counter') || m.cardClass === 'instant';
    });
    if (!opts.zone && hasCounterReady && !casual) {
      const rx: PendingReaction = {
        id: reactionIdSeq++,
        kind: 'counter-spell',
        actor,
        responder: opp,
        sourceCard: card,
        detail: `${actor.toUpperCase()} cast ${card.name} — Respond?`,
      };
      const summary = `${actor.toUpperCase()} cast ${card.name} (waiting for response)`;
      return {
        next: syncActiveCards({
          ...state,
          field,
          graveyard: nextGrave,
          phase: 'ACTIVATED',
          playsThisTurn: bumpPlays(state, actor),
          pendingReaction: rx,
          spotlight: { card, owner: actor, label: 'STACK', expiresAt: Date.now() + 2600 },
          actionLog: pushLog(state, actor, summary),
          lastEvent: summary,
        }),
        summary,
        callout: `CAST ${card.name.slice(0, 14).toUpperCase()} (STACK)`,
        calloutColor: '#E5A93B',
      };
    }

    const effRes = resolveMtgSpellEffect(state, actor, card, opts);
    if (effRes.blocked) {
      return {
        next: { ...state, actionLog: pushLog(state, actor, effRes.summary), lastEvent: effRes.summary },
        summary: effRes.summary,
        blocked: true,
        blockReason: effRes.blockReason,
      };
    }
    const nextLife = { ...effRes.next.life };
    for (const ch of effRes.lifeChanges) nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
    const tel = applyDamageTelemetry(state, actor, card.name, effRes.lifeChanges);
    return {
      next: syncActiveCards({
        ...effRes.next,
        life: nextLife,
        winner: state.winner ?? detectWinner(game, nextLife),
        damageDealt: tel.damageDealt,
        biggestHit: tel.biggestHit,
        playsThisTurn: bumpPlays(state, actor),
        step: state.step === 'DRAW' ? 'MAIN' : state.step,
        cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
        actionLog: pushLog(state, actor, effRes.summary),
        lastEvent: effRes.summary,
      }),
      summary: effRes.summary,
      lifeChanges: effRes.lifeChanges,
      drawCards: effRes.drawCards,
      searchDeck: effRes.searchDeck,
      callout: effRes.callout,
      calloutColor: effRes.calloutColor,
    };
  }

  // ---- 2. MTG 1-Land-Per-Turn Guard ----
  const landsPlayed = {
    p1: state.landsPlayedThisTurn?.p1 ?? 0,
    p2: state.landsPlayedThisTurn?.p2 ?? 0,
  };
  if (game.id === 'mtg' && mech.cardClass === 'land') {
    if (!casual && !opts.isSpecialSummon && landsPlayed[actor] >= 1) {
      const summary = 'Already played 1 Land this turn.';
      return {
        next: { ...state, actionLog: pushLog(state, actor, summary), lastEvent: summary },
        summary,
        blocked: true,
        blockReason: '1 LAND PER TURN LIMIT',
      };
    }
    landsPlayed[actor] += 1;
  }

  // ---- 3. Pokémon Energy & Trainer Cards (NEVER dumped onto Bench as Pokémon!) ----
  if (game.id === 'pokemon' && isPkmnEnergyCard(card)) {
    const att = resolveAttachEnergy(state, actor);
    if (att.next === state || /already attached|no pokémon/i.test(att.summary)) {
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
        playsThisTurn: bumpPlays(state, actor),
        cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
      },
      summary: att.summary,
      callout: '+1 ENERGY ⚡ ATTACHED',
      calloutColor: '#FACC15',
    };
  }

  if (game.id === 'pokemon' && isPkmnTrainerCard(card)) {
    const tr = resolvePokemonTrainerEffect(state, actor, card);
    if (tr.blocked) {
      return {
        next: { ...state, actionLog: pushLog(state, actor, tr.summary), lastEvent: tr.summary },
        summary: tr.summary,
        blocked: true,
        blockReason: tr.blockReason,
      };
    }
    return {
      next: syncActiveCards({
        ...tr.next,
        playsThisTurn: bumpPlays(state, actor),
        step: state.step === 'DRAW' ? 'MAIN' : state.step,
        cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
        actionLog: pushLog(state, actor, tr.summary),
        lastEvent: tr.summary,
      }),
      summary: tr.summary,
      drawCards: tr.drawCards,
      discardHandFirst: tr.discardHandFirst,
      searchDeck: tr.searchDeck,
      callout: tr.callout,
      calloutColor: tr.calloutColor,
    };
  }

  if (game.id === 'pokemon' && isPkmnEvolutionCard(card) && !casual && !opts.isSpecialSummon) {
    const target =
      field[actor].find((fc) => fc.instanceId === state.selectedSlot?.[actor]) ??
      field[actor].find((fc) => fc.zone === 'active') ??
      field[actor][0];
    if (!target) {
      const summary = 'Play a Basic Pokémon onto your Active spot before evolving.';
      return {
        next: { ...state, actionLog: pushLog(state, actor, summary), lastEvent: summary },
        summary,
        blocked: true,
        blockReason: 'PLAY A BASIC POKÉMON FIRST',
      };
    }
    const evo = resolveEvolveCard(state, game, actor, target.instanceId, card);
    return {
      next: { ...evo.next, playsThisTurn: bumpPlays(state, actor) },
      summary: evo.summary,
      callout: `EVOLVED → ${card.name.slice(0, 14).toUpperCase()}`,
      calloutColor: '#A855F7',
    };
  }

  // ---- 4. Homebrew / Custom Spell Cards -> resolve effect & send to GY ----
  if (
    game.id !== 'yugioh' &&
    game.id !== 'mtg' &&
    game.id !== 'pokemon' &&
    game.id !== 'playing-cards' &&
    isHomebrewSpellCard(card)
  ) {
    const hb = resolveHomebrewSpellEffect(state, actor, card);
    const nextLife = { ...hb.next.life };
    for (const ch of hb.lifeChanges) nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
    const tel = applyDamageTelemetry(state, actor, card.name, hb.lifeChanges);
    return {
      next: syncActiveCards({
        ...hb.next,
        life: nextLife,
        winner: state.winner ?? detectWinner(game, nextLife),
        damageDealt: tel.damageDealt,
        biggestHit: tel.biggestHit,
        playsThisTurn: bumpPlays(state, actor),
        cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
        actionLog: pushLog(state, actor, hb.summary),
        lastEvent: hb.summary,
      }),
      summary: hb.summary,
      lifeChanges: hb.lifeChanges,
      drawCards: hb.drawCards,
      callout: hb.callout,
      calloutColor: hb.calloutColor,
    };
  }

  // ---- 5. Yu-Gi-Oh! Spell Cards (Normal Spells resolve -> GY; Continuous stay in Spell/Trap Zone) ----
  let effectiveFaceDown = Boolean(opts.faceDown);
  let spellExtraDraw: number | undefined;
  let spellExtraSearch: DeckSearchInstruction | undefined;
  let spellDiscardIndices: number[] | undefined;
  let customCallout: string | undefined;
  let customCalloutColor: string | undefined;
  const extraLifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  if (game.id === 'yugioh' && mech.cardClass === 'spell' && !effectiveFaceDown) {
    const effRes = resolveYgoSpellOrTrapEffect(state, actor, card, opts);
    if (effRes.blocked) {
      return {
        next: { ...state, actionLog: pushLog(state, actor, effRes.summary), lastEvent: effRes.summary },
        summary: effRes.summary,
        blocked: true,
        blockReason: effRes.blockReason,
        needsGyTarget: effRes.needsGyTarget,
      };
    }
    if (effRes.sendSourceToGraveyard) {
      const nextLife = { ...effRes.next.life };
      for (const ch of effRes.lifeChanges) nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
      const tel = applyDamageTelemetry(state, actor, card.name, effRes.lifeChanges);
      return {
        next: syncActiveCards({
          ...effRes.next,
          life: nextLife,
          winner: state.winner ?? detectWinner(game, nextLife),
          damageDealt: tel.damageDealt,
          biggestHit: tel.biggestHit,
          playsThisTurn: bumpPlays(state, actor),
          step: state.step === 'DRAW' ? 'MAIN' : state.step,
          cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
          actionLog: pushLog(state, actor, effRes.summary),
          lastEvent: effRes.summary,
        }),
        summary: effRes.summary,
        lifeChanges: effRes.lifeChanges,
        drawCards: effRes.drawCards,
        discardHandIndices: effRes.discardHandIndices,
        searchDeck: effRes.searchDeck,
        callout: effRes.callout,
        calloutColor: effRes.calloutColor,
      };
    }
    // Continuous / Field / Equip Spell stays face-up in Spell/Trap Zone + applies its activation effect
    spellExtraDraw = effRes.drawCards;
    spellExtraSearch = effRes.searchDeck;
    spellDiscardIndices = effRes.discardHandIndices;
    customCallout = effRes.callout;
    customCalloutColor = effRes.calloutColor;
    extraLifeChanges.push(...effRes.lifeChanges);
  }

  // ---- 6. Yu-Gi-Oh! Trap Cards: Must be Set Face-Down (unless hand-activatable like Infinite Impermanence) ----
  if (game.id === 'yugioh' && mech.cardClass === 'trap') {
    if (!effectiveFaceDown && isYgoHandActivatableTrap(card, field[actor])) {
      const effRes = resolveYgoSpellOrTrapEffect(state, actor, card, opts);
      if (effRes.blocked) {
        return {
          next: { ...state, actionLog: pushLog(state, actor, effRes.summary), lastEvent: effRes.summary },
          summary: effRes.summary,
          blocked: true,
          blockReason: effRes.blockReason,
        };
      }
      if (effRes.sendSourceToGraveyard) {
        return {
          next: syncActiveCards({
            ...effRes.next,
            playsThisTurn: bumpPlays(state, actor),
            cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
            actionLog: pushLog(state, actor, effRes.summary),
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

  // ---- 7. Yu-Gi-Oh! Monsters: STRICT Tribute Enforcement + Guaranteed Removal to GY ----
  let tributeNote = '';
  const normalSummoned = {
    p1: Boolean(state.normalSummonedThisTurn?.p1),
    p2: Boolean(state.normalSummonedThisTurn?.p2),
  };
  let isSpecial = Boolean(opts.isSpecialSummon);
  let monsterDiscardIndices: number[] | undefined;

  if (game.id === 'yugioh' && mech.cardClass === 'monster') {
    if (!casual && !isSpecial) {
      const spec = getSpecialSummonEligibility(
        card,
        actor,
        state,
        opts.hand ?? [],
        opts.sourceHandIndex,
      );
      if (spec.mustSpecialSummon) {
        if (!spec.canSpecialSummon) {
          const reason = spec.reason ?? `${card.name} must be Special Summoned.`;
          return {
            next: { ...state, actionLog: pushLog(state, actor, reason), lastEvent: reason },
            summary: reason,
            blocked: true,
            blockReason: reason,
          };
        }
        isSpecial = true;
        tributeNote = ' (Special Summoned)';
        customCallout = spec.label ?? 'SPECIAL SUMMON';
        customCalloutColor = '#38BDF8';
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
        next: { ...state, actionLog: pushLog(state, actor, summary), lastEvent: summary },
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
            next: { ...state, actionLog: pushLog(state, actor, summary), lastEvent: summary },
            summary,
            blocked: true,
            blockReason: `NEEDS ${req} TRIBUTE${req > 1 ? 'S' : ''} (${myMonsters.length}/${req} ON FIELD)`,
          };
        }
        const summary = `Select ${req} monster${req > 1 ? 's' : ''} to tribute for ${card.name}.`;
        return {
          next: state,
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
    }
  }

  // Enforce zone slot caps (checked AFTER removing tributed monsters!)
  if (game.id === 'playing-cards' && state.variant !== 'blackjack') {
    field[actor] = field[actor].filter((fc) => fc.zone !== 'hand');
  } else {
    const zoneLimit = zone === 'monster' || zone === 'spell-trap' || zone === 'bench' ? 5 : zone === 'active' ? 1 : 8;
    const inZone = field[actor].filter((fc) => fc.zone === zone);
    if (inZone.length >= zoneLimit) {
      const summary = `${zone.toUpperCase()} zone is full (${zoneLimit} max).`;
      return {
        next: syncActiveCards({
          ...state,
          field,
          actionLog: pushLog(state, actor, summary),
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
    summonedOnTurn: state.turnNumber ?? 1,
    hasAttackedThisTurn: false,
    damageTaken: 0,
    attachedEnergy: 0,
    counters: 0,
    statusCondition: null,
  };
  field[actor].push(placed);

  const summary = faceDown
    ? `${actor.toUpperCase()} set a card face-down (${zone})`
    : `${actor.toUpperCase()} played ${card.name}${tributeNote}`;

  const prompt =
    !faceDown && mech.triggers.length > 0
      ? {
          id: promptIdSeq++,
          title: `${card.name} — ${mech.triggers[0]}`,
          detail: card.effect ? card.effect.slice(0, 140) : 'Check card trigger conditions.',
          suggestedAction: mech.cardClass === 'trap' ? ('counter' as const) : ('activate' as const),
        }
      : null;

  const sel = {
    p1: state.selectedSlot?.p1 ?? null,
    p2: state.selectedSlot?.p2 ?? null,
    [actor]: instanceId,
  };

  let nextState: DuelState = syncActiveCards({
    ...state,
    field,
    selectedSlot: sel,
    graveyard: nextGrave,
    normalSummonedThisTurn: normalSummoned,
    landsPlayedThisTurn: landsPlayed,
    playsThisTurn: bumpPlays(state, actor),
    phase: 'SUMMONED',
    step: state.step === 'DRAW' ? 'MAIN' : state.step,
    cardsPlayed: [...(state.cardsPlayed ?? []), { player: actor, name: card.name, gameId: game.id }],
    actionLog: pushLog(state, actor, summary),
    activePrompt: prompt,
    lastEvent: summary,
  });

  // Apply On-Summon / ETB bonuses (e.g. Magician's Rod, Kalonian Hydra, Spark Cat)
  const etb = resolveOnPlayBonus(nextState, game, actor, placed);
  nextState = syncActiveCards(etb.next);
  extraLifeChanges.push(...etb.lifeChanges);

  if (extraLifeChanges.length > 0) {
    const nextLife = { ...nextState.life };
    for (const ch of extraLifeChanges) {
      nextLife[ch.player] = Math.max(0, nextLife[ch.player] + ch.delta);
    }
    const tel = applyDamageTelemetry(nextState, actor, card.name, extraLifeChanges);
    nextState = {
      ...nextState,
      life: nextLife,
      winner: nextState.winner ?? detectWinner(game, nextLife),
      damageDealt: tel.damageDealt,
      biggestHit: tel.biggestHit,
    };
  }

  return {
    next: nextState,
    summary: etb.note ? `${summary} · ${etb.note}` : summary,
    lifeChanges: extraLifeChanges.length > 0 ? extraLifeChanges : undefined,
    drawCards: spellExtraDraw ?? etb.drawCards,
    discardHandIndices: monsterDiscardIndices ?? spellDiscardIndices,
    searchDeck: spellExtraSearch ?? etb.searchDeck,
    callout: customCallout ?? (etb.note ? etb.note.slice(0, 26).toUpperCase() : undefined),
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
  if (!state.casualMode && attached[actor]) {
    const summary = 'Already attached 1 Energy this turn (toggle CASUAL to override).';
    return { next: { ...state, actionLog: pushLog(state, actor, summary), lastEvent: summary }, summary };
  }
  fc.attachedEnergy = (fc.attachedEnergy ?? 0) + 1;
  attached[actor] = true;
  const summary = `Attached Energy to ${fc.card.name} (total: ${fc.attachedEnergy})`;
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
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const curActive = field[actor].find((x) => x.zone === 'active');
  const nextActive = field[actor].find((x) => x.instanceId === benchInstanceId && x.zone === 'bench');
  if (!nextActive) return { next: state, summary: 'Select a Bench Pokémon to promote.' };
  if (curActive) {
    curActive.zone = 'bench';
    curActive.statusCondition = null;
  }
  nextActive.zone = 'active';
  const summary = `${actor.toUpperCase()} switched ${nextActive.card.name} to Active!`;
  return {
    next: syncActiveCards({
      ...state,
      field,
      selectedSlot: { ...state.selectedSlot, p1: state.selectedSlot?.p1 ?? null, p2: state.selectedSlot?.p2 ?? null, [actor]: nextActive.instanceId },
      pendingReaction:
        state.pendingReaction?.kind === 'promote-bench' && state.pendingReaction.responder === actor
          ? null
          : state.pendingReaction,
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
): { next: DuelState; summary: string } {
  const field = ensureField(state);
  const fc = field[actor].find((x) => x.instanceId === targetInstanceId);
  if (!fc) return { next: state, summary: 'No target Pokémon to evolve.' };
  const prevName = fc.card.name;
  fc.card = { ...evolvedCard, damageTaken: fc.damageTaken ?? 0 };
  fc.statusCondition = null;
  fc.summonedOnTurn = state.turnNumber ?? 1;
  const summary = `${prevName} evolved into ${evolvedCard.name}!`;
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
    position: 'attack',
    summonedOnTurn: state.turnNumber ?? 1,
  });
  const score = evaluateBlackjackHand(field[actor].map((x) => x.card));
  let revealed = Boolean(state.blackjackRevealed);
  let winner = state.winner ?? null;
  let summary = `${actor.toUpperCase()} HIT -> ${card.name} (${score.soft ? 'Soft ' : ''}${score.total})`;
  if (score.isBust) {
    standing[actor] = true;
    revealed = true;
    winner = opponentOf(actor);
    summary = `${actor.toUpperCase()} BUSTS with ${score.total}! ${winner.toUpperCase()} wins round!`;
  } else if (score.isBlackjack) {
    standing[actor] = true;
    summary = `${actor.toUpperCase()} BLACKJACK (21)!`;
  }
  return {
    next: syncActiveCards({
      ...state,
      field,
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
}

export interface AttackOptions {
  attackerId?: string;
  targetId?: string;
  blockerId?: string | null;
  bypassReaction?: boolean;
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
): string | null {
  const field = ensureField(state);
  const atkFc =
    (attackerId ? field[attacker].find((x) => x.instanceId === attackerId) : undefined) ??
    getSelectedFieldCard(field, state.selectedSlot, attacker);
  if (!atkFc) return 'PLAY A CARD FIRST';
  const atkMech = extractCardMechanics(game.id, atkFc.card);
  const casual = Boolean(state.casualMode);

  if (game.id === 'yugioh') {
    if (atkFc.zone === 'spell-trap' || atkMech.cardClass === 'spell' || atkMech.cardClass === 'trap') {
      return 'ONLY MONSTERS CAN ATTACK';
    }
    if (!casual && (state.turnNumber ?? 1) === 1) {
      return 'TURN 1: NO BATTLE PHASE';
    }
    if (atkFc.faceDown || atkFc.position === 'defense') {
      return 'PULL ↓ TO SWITCH TO ATK';
    }
    if (!casual && atkFc.hasAttackedThisTurn) {
      return 'ALREADY ATTACKED THIS TURN';
    }
    return null;
  }

  if (game.id === 'mtg') {
    if (atkMech.cardClass !== 'creature' || toNumber(atkFc.card.stats.power) === null) {
      return atkMech.cardClass === 'land'
        ? 'LANDS TAP FOR MANA · PULL ↓'
        : 'ONLY CREATURES CAN ATTACK';
    }
    const hasHaste = atkMech.keywords.includes('Haste');
    if (!casual && atkFc.summonedOnTurn >= (state.turnNumber ?? 1) && !hasHaste) {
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
    if (!casual && (state.turnNumber ?? 1) === 1) {
      return 'TURN 1: NO ATTACK · PULL ↓ ⚡';
    }
    if (!casual && atkFc.hasAttackedThisTurn) {
      return 'ALREADY ATTACKED THIS TURN';
    }
    return null;
  }

  if (game.id === 'playing-cards') {
    return null;
  }

  // Homebrew / Custom games
  if (atkFc.position === 'defense') {
    return 'IN SHIELD STANCE · PULL ↓';
  }
  if (!casual && atkFc.hasAttackedThisTurn) {
    return 'ALREADY ATTACKED THIS TURN';
  }
  if ((atkMech.attacks[0]?.damage ?? 0) <= 0) {
    return 'NO ATTACK POWER';
  }
  return null;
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

  // Unified strict rule guard check before combat or reaction windows
  if (!opts.bypassReaction) {
    const guardReason = getAttackGuardReason(state, game, attacker, atkFc.instanceId);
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

  // Yu-Gi-Oh! Trap reaction window (blocked if Jinzo is face-up!)
  if (game.id === 'yugioh' && !opts.bypassReaction && !isYgoJinzoActive(state)) {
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

  // MTG Declare Blockers window (only untapped CREATURES can legally block!)
  if (game.id === 'mtg' && !opts.bypassReaction) {
    const isFlying = atkMech.keywords.includes('Flying');
    const legalBlockers = field[defender].filter((fc) => {
      if (fc.zone !== 'battlefield' || fc.tapped || fc.faceDown) return false;
      const bm = extractCardMechanics(game.id, fc.card);
      if (bm.cardClass !== 'creature') return false;
      if (!isFlying) return true;
      return bm.keywords.includes('Flying') || bm.keywords.includes('Reach');
    });
    if (legalBlockers.length > 0 && opts.blockerId === undefined) {
      const rx: PendingReaction = {
        id: reactionIdSeq++,
        kind: 'declare-blocker',
        actor: attacker,
        responder: defender,
        sourceInstanceId: atkFc.instanceId,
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

  if (game.id === 'yugioh') {
    const { atk } = getEffectiveStats(atkFc, state);
    const defMonsters = field[defender].filter((fc) => fc.zone === 'monster');
    const defFc =
      (opts.targetId ? defMonsters.find((x) => x.instanceId === opts.targetId) : undefined) ??
      (state.targetSlot?.[attacker] ? defMonsters.find((x) => x.instanceId === state.targetSlot?.[attacker]) : undefined) ??
      defMonsters[0];
    atkFc.hasAttackedThisTurn = true;

    if (!defFc) {
      lifeChanges.push({ player: defender, delta: -atk });
      summary = `${atkFc.card.name} attacks directly! ${defender.toUpperCase()} -${atk} LP.`;
    } else {
      defFc.faceDown = false; // Attacking a face-down monster flips it face-up!
      const { atk: defAtk, def: defDef } = getEffectiveStats(defFc, state);
      if (defFc.position === 'attack') {
        if (atk > defAtk) {
          const diff = atk - defAtk;
          lifeChanges.push({ player: defender, delta: -diff });
          field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
          nextGrave[defender].unshift(defFc.card);
          summary = `${atkFc.card.name} (${atk}) destroys ${defFc.card.name} (${defAtk})! ${defender.toUpperCase()} -${diff} LP.`;
        } else if (atk < defAtk) {
          const diff = defAtk - atk;
          lifeChanges.push({ player: attacker, delta: -diff });
          field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
          nextGrave[attacker].unshift(atkFc.card);
          summary = `${defFc.card.name} (${defAtk}) wins! ${atkFc.card.name} destroyed, ${attacker.toUpperCase()} -${diff} LP.`;
        } else {
          field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
          field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
          nextGrave[attacker].unshift(atkFc.card);
          nextGrave[defender].unshift(defFc.card);
          summary = `Double KO! ${atkFc.card.name} and ${defFc.card.name} both destroyed.`;
        }
      } else {
        if (atk > defDef) {
          field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
          nextGrave[defender].unshift(defFc.card);
          if (atkMech.keywords.includes('Piercing')) {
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
    const { atk: pwr, def: tghBase } = getEffectiveStats(atkFc);
    const tgh = Math.max(1, tghBase);
    const hasVigilance = atkMech.keywords.includes('Vigilance');
    const hasLifelink = atkMech.keywords.includes('Lifelink');
    const hasTrample = atkMech.keywords.includes('Trample');
    const hasDeathtouch = atkMech.keywords.includes('Deathtouch');
    const hasFirstStrike = atkMech.keywords.includes('First Strike');
    if (!hasVigilance) atkFc.tapped = true;

    const blocker = opts.blockerId
      ? field[defender].find((fc) => fc.instanceId === opts.blockerId)
      : undefined;

    if (!blocker) {
      if (pwr > 0) {
        lifeChanges.push({ player: defender, delta: -pwr });
        if (hasLifelink) lifeChanges.push({ player: attacker, delta: pwr });
        summary = `${atkFc.card.name} hits unblocked for ${pwr}${hasLifelink ? ' (Lifelink)' : ''}!`;
      }
    } else {
      const bm = extractCardMechanics(game.id, blocker.card);
      const { atk: blkPwr, def: blkTghBase } = getEffectiveStats(blocker);
      const blkTgh = Math.max(1, blkTghBase);
      const defLethal = hasDeathtouch ? pwr > 0 : pwr >= blkTgh;
      const atkLethal =
        hasFirstStrike && !bm.keywords.includes('First Strike') && defLethal
          ? false
          : bm.keywords.includes('Deathtouch')
            ? blkPwr > 0
            : blkPwr >= tgh;
      if (defLethal) {
        field[defender] = field[defender].filter((x) => x.instanceId !== blocker.instanceId);
        nextGrave[defender].unshift(blocker.card);
      } else {
        blocker.damageTaken = (blocker.damageTaken ?? 0) + pwr;
      }
      if (atkLethal) {
        field[attacker] = field[attacker].filter((x) => x.instanceId !== atkFc.instanceId);
        nextGrave[attacker].unshift(atkFc.card);
      } else if (!(hasFirstStrike && !bm.keywords.includes('First Strike') && defLethal)) {
        atkFc.damageTaken = (atkFc.damageTaken ?? 0) + blkPwr;
      }
      const trampleDmg = hasTrample && pwr > blkTgh ? pwr - blkTgh : 0;
      if (trampleDmg > 0) lifeChanges.push({ player: defender, delta: -trampleDmg });
      if (hasLifelink && pwr > 0) lifeChanges.push({ player: attacker, delta: pwr });
      summary = `${atkFc.card.name} (${pwr}/${tgh}) blocked by ${blocker.card.name} (${blkPwr}/${blkTgh})${trampleDmg ? ` — Trample ${trampleDmg}!` : ''}`;
    }
  } else if (game.id === 'pokemon') {
    const move = atkMech.attacks[attackIndex] ?? atkMech.attacks[0];
    const rawDmg = move?.damage ?? 0;
    const defActive = field[defender].find((fc) => fc.zone === 'active') ?? field[defender][0];
    atkFc.hasAttackedThisTurn = true;
    if (!defActive) {
      summary = `${atkFc.card.name} uses ${move?.name ?? 'Attack'} (${rawDmg} dmg) — no defending Pokémon.`;
    } else if (rawDmg <= 0) {
      summary = `${atkFc.card.name} uses ${move?.name ?? 'Attack'} (effect · 0 dmg)`;
    } else {
      const mod = computePokemonTypeModifier(
        String(atkFc.card.stats.types ?? ''),
        String(defActive.card.stats.types ?? ''),
        defActive.card.stats.weakness !== undefined ? String(defActive.card.stats.weakness) : undefined,
        defActive.card.stats.resistance !== undefined ? String(defActive.card.stats.resistance) : undefined,
      );
      const dmg = Math.max(0, rawDmg * mod.mult - mod.resist);
      const modSuffix = mod.note ? ` ${mod.note}` : '';
      const hp = toNumber(defActive.card.stats.hp) ?? 60;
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
        }
        summary = `KO! ${atkFc.card.name} uses ${move?.name ?? 'Attack'} (${dmg}${modSuffix}) — ${defActive.card.name} knocked out (-${prizes} Prize${prizes > 1 ? 's' : ''})!`;
      } else {
        defActive.damageTaken = taken;
        summary = `${move?.name ?? 'Attack'}: -${dmg} DMG${modSuffix} (${taken}/${hp} HP)`;
      }
    }
  } else if (game.id === 'playing-cards') {
    const defFc = field[defender].find((fc) => fc.zone === 'hand');
    const aVal = toNumber(atkFc.card.stats.value) ?? 0;
    const dVal = defFc ? toNumber(defFc.card.stats.value) ?? 0 : 0;
    if (!defFc) {
      summary = `${attacker.toUpperCase()} reveals ${atkFc.card.name} (${aVal}).`;
    } else if (aVal > dVal) {
      const stake = Math.max(1, Math.floor((warPot + 2) / 2));
      lifeChanges.push({ player: attacker, delta: stake });
      lifeChanges.push({ player: defender, delta: -stake });
      summary = `${atkFc.card.name} beats ${defFc.card.name} — ${attacker.toUpperCase()} +${stake} PT${stake > 1 ? 'S' : ''}!`;
      warPot = 0;
      spotlight = { card: atkFc.card, owner: attacker, label: `+${stake} PTS`, expiresAt: Date.now() + 1800 };
    } else if (dVal > aVal) {
      const stake = Math.max(1, Math.floor((warPot + 2) / 2));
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
    // Homebrew / custom card combat: Power vs Shield (defense stance absorbs full shield)
    const pwr = atkMech.attacks[attackIndex]?.damage ?? toNumber(atkFc.card.stats.power ?? atkFc.card.stats.atk) ?? 0;
    atkFc.hasAttackedThisTurn = true;
    const defFc =
      (opts.targetId ? field[defender].find((x) => x.instanceId === opts.targetId) : undefined) ??
      field[defender][0];
    if (!defFc) {
      if (pwr > 0) lifeChanges.push({ player: defender, delta: -pwr });
      summary = `${atkFc.card.name} strikes directly for -${pwr} HP!`;
    } else {
      const defShield = toNumber(defFc.card.stats.shield ?? defFc.card.stats.def) ?? 0;
      if (defFc.position === 'defense') {
        const overflow = Math.max(0, pwr - defShield);
        if (pwr > defShield) {
          field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
          nextGrave[defender].unshift(defFc.card);
          if (overflow > 0) lifeChanges.push({ player: defender, delta: -overflow });
          summary = `${atkFc.card.name} (${pwr}) shatters ${defFc.card.name} (SHD ${defShield}) · -${overflow} HP!`;
        } else {
          summary = `${defFc.card.name} (SHD ${defShield}) blocks ${atkFc.card.name} (${pwr})!`;
        }
      } else {
        const netDmg = Math.max(5, pwr - Math.floor(defShield * 0.5));
        lifeChanges.push({ player: defender, delta: -netDmg });
        if (pwr >= defShield && defShield > 0) {
          field[defender] = field[defender].filter((x) => x.instanceId !== defFc.instanceId);
          nextGrave[defender].unshift(defFc.card);
          summary = `${atkFc.card.name} KOs ${defFc.card.name} · -${netDmg} HP!`;
        } else {
          summary = `${atkFc.card.name} strikes past ${defFc.card.name} · -${netDmg} HP!`;
        }
      }
    }
  }

  const tel = applyDamageTelemetry(state, attacker, atkFc.card.name, lifeChanges);

  return {
    next: syncActiveCards({
      ...state,
      field,
      graveyard: nextGrave,
      phase: 'ATTACKING',
      step: 'BATTLE',
      warPot,
      pendingReaction,
      spotlight,
      damageDealt: tel.damageDealt,
      biggestHit: tel.biggestHit,
      actionLog: pushLog(state, attacker, summary),
      activePrompt: null,
      lastEvent: summary,
    }),
    lifeChanges,
    summary,
  };
}

// ---------------------------------------------------------------------------
// Unified Reaction Window Resolver (Trap / Counter / Blocker / Promote)
// ---------------------------------------------------------------------------
export interface ReactionChoice {
  action: 'pass' | 'activate-trap' | 'counter-spell' | 'block' | 'promote';
  instanceId?: string;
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
    const r = resolveRetreatSwitch(cleared, responder, choice.instanceId);
    return { next: r.next, lifeChanges: [], summary: r.summary };
  }

  if (rx.kind === 'trap-response') {
    if (choice.action === 'activate-trap') {
      const field = ensureField(cleared);
      const trapFc =
        (choice.instanceId ? field[responder].find((fc) => fc.instanceId === choice.instanceId) : undefined) ??
        field[responder].find((fc) => fc.zone === 'spell-trap' && fc.faceDown);
      if (trapFc) {
        trapFc.faceDown = false;
        const act = resolveActivateEffect({ ...cleared, field }, game, responder, trapFc.instanceId);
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
    return resolveAttackRule(cleared, game, rx.actor, rx.attackIndex ?? 0, {
      attackerId: rx.sourceInstanceId,
      blockerId: choice.action === 'block' ? (choice.instanceId ?? null) : null,
      bypassReaction: true,
    });
  }

  if (rx.kind === 'counter-spell') {
    const field = ensureField(cleared);
    const nextGrave = {
      p1: [...(cleared.graveyard?.p1 ?? [])],
      p2: [...(cleared.graveyard?.p2 ?? [])],
    };
    if (choice.action === 'counter-spell') {
      nextGrave[rx.actor].unshift(rx.sourceCard);
      const summary = `${responder.toUpperCase()} COUNTERED ${rx.sourceCard.name}!`;
      return {
        next: syncActiveCards({
          ...cleared,
          field,
          graveyard: nextGrave,
          phase: 'ACTIVATED',
          actionLog: pushLog(cleared, responder, summary),
          lastEvent: summary,
        }),
        lifeChanges: [],
        summary,
      };
    }
    // Pass: resolve the original spell via full MTG spell resolver!
    const effRes = resolveMtgSpellEffect(cleared, rx.actor, rx.sourceCard);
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
      summary: effRes.summary,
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

  // Delegate Yu-Gi-Oh! Spell/Trap activations on the field to the real card effects resolver!
  if (game.id === 'yugioh' && fc.zone === 'spell-trap') {
    const effRes = resolveYgoSpellOrTrapEffect(state, actor, fc.card, ctx);
    if (effRes.blocked) {
      return {
        next: { ...state, actionLog: pushLog(state, actor, effRes.summary), lastEvent: effRes.summary },
        lifeChanges: [],
        summary: effRes.summary,
        blocked: true,
        blockReason: effRes.blockReason,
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
      if (x.zone === 'monster' && x.position !== 'defense') {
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
  const prevTurn = state.turn;
  const nextTurn = opponentOf(state.turn);
  const nextNum = (state.turnNumber ?? 1) + 1;
  const notes: string[] = [];

  // Pokémon Checkup: Poison (+10) & Burn (+20) tick on outgoing Active Pokémon; clear Paralysis
  for (const fc of field[prevTurn]) {
    if (fc.zone === 'active') {
      if (fc.statusCondition === 'poisoned') {
        fc.damageTaken = (fc.damageTaken ?? 0) + 10;
        notes.push(`${fc.card.name} +10 PSN`);
      } else if (fc.statusCondition === 'burned') {
        fc.damageTaken = (fc.damageTaken ?? 0) + 20;
        notes.push(`${fc.card.name} +20 BRN`);
      } else if (fc.statusCondition === 'paralyzed') {
        fc.statusCondition = null;
        notes.push(`${fc.card.name} PAR cured`);
      }
    }
  }

  // MTG Untap Step + Yu-Gi-Oh! Attack reset + Damage clear on incoming player's permanents
  for (const fc of field[nextTurn]) {
    fc.tapped = false;
    fc.hasAttackedThisTurn = false;
    if (state.gameId === 'mtg') fc.damageTaken = 0;
  }

  const summary = `TURN ${nextNum} -> ${nextTurn.toUpperCase()}${notes.length ? ` (${notes.join(', ')})` : ''}`;
  return syncActiveCards({
    ...state,
    field,
    turn: nextTurn,
    turnNumber: nextNum,
    step: 'DRAW',
    phase: 'IDLE',
    normalSummonedThisTurn: { p1: false, p2: false },
    energyAttachedThisTurn: { p1: false, p2: false },
    landsPlayedThisTurn: { p1: 0, p2: 0 },
    drawsThisTurn: { p1: 0, p2: 0 },
    playsThisTurn: { p1: 0, p2: 0 },
    pendingReaction: null,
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
  const baseAtk = toNumber(fc.card.stats.atk ?? fc.card.stats.power) ?? 0;
  const baseDef = toNumber(fc.card.stats.def ?? fc.card.stats.toughness) ?? 0;
  let passiveAtk = 0;
  if (state && /dark magician girl/i.test(fc.card.name)) {
    const allGy = [...(state.graveyard?.p1 ?? []), ...(state.graveyard?.p2 ?? [])];
    const dmCount = allGy.filter((c) =>
      /^(dark magician|magician of black chaos)$/i.test(c.name.trim()),
    ).length;
    passiveAtk += dmCount * 300;
  }
  const atkMod = (fc.atkMod ?? 0) + passiveAtk;
  const defMod = fc.defMod ?? 0;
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
): { mult: number; resist: number; note: string } {
  const atkTypes = attackerTypesRaw
    .toLowerCase()
    .split(/[/,\s]+/)
    .filter(Boolean);
  const defTypes = defenderTypesRaw
    .toLowerCase()
    .split(/[/,\s]+/)
    .filter(Boolean);

  let mult = 1;
  let resist = 0;
  const notes: string[] = [];

  if (atkTypes.length > 0) {
    if (defenderWeaknessRaw && defenderWeaknessRaw.trim()) {
      const wLow = defenderWeaknessRaw.toLowerCase();
      if (atkTypes.some((t) => wLow.includes(t))) {
        mult = 2;
        notes.push('[WEAKNESS ×2!]');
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

  return { mult, resist, note: notes.join(' ') };
}
