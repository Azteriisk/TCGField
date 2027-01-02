import type { ActiveCard, DuelState, FieldCard, PlayerId } from '../types.ts';

export type MtgColor = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

export interface ParsedMtgManaCost {
  raw: string;
  generic: number;
  colored: Record<'W' | 'U' | 'B' | 'R' | 'G', number>;
  colorless: number;
  xCount: number;
  phyrexian: Array<{ color: 'W' | 'U' | 'B' | 'R' | 'G'; count: number }>;
  hybrid: Array<[MtgColor, MtgColor]>;
  cmc: number;
}

export interface MtgManaSource {
  instanceId: string;
  name: string;
  colors: MtgColor[]; // empty/any represented by ['W','U','B','R','G']
  amount: number;
  isLand: boolean;
  isTreasure: boolean;
  restrictedToType?: 'dragon' | 'angel';
  priority: number; // lower = tap first (basic single-color lands first, Treasures last)
  lifeGain?: number;
}

export interface MtgManaPaymentPlan {
  canPay: boolean;
  totalNeeded: number;
  totalAvailable: number;
  xValue: number;
  tapIds: string[];
  sacrificeIds: string[];
  floatingUsed: number;
  lifePayment: number;
  reason?: string;
}

export interface TargetCandidate {
  id: string;
  kind: 'field' | 'player' | 'gy' | 'mode';
  owner?: PlayerId;
  instanceId?: string;
  graveIndex?: number;
  modeId?: string;
  label: string;
  sublabel: string;
  tone?: 'danger' | 'buff' | 'neutral';
}

export interface TargetRequest {
  title: string;
  subtitle: string;
  candidates: TargetCandidate[];
}

const ALL_FIVE: MtgColor[] = ['W', 'U', 'B', 'R', 'G'];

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

export function isMtgLandCard(card: ActiveCard): boolean {
  const t = `${card.type ?? ''} ${card.stats.typeLine ?? ''}`;
  return /\bland\b/i.test(t) && !/\bcreature\b/i.test(t);
}

export function isMtgCreatureCard(card: ActiveCard): boolean {
  const t = `${card.type ?? ''} ${card.stats.typeLine ?? ''}`;
  return /\bcreature\b/i.test(t) || (toNum(card.stats.power) !== null && !/\b(instant|sorcery)\b/i.test(t));
}

export function isMtgPlaneswalkerCard(card: ActiveCard): boolean {
  return /\bplaneswalker\b/i.test(`${card.type ?? ''} ${card.stats.typeLine ?? ''}`);
}

export function isMtgArtifactCard(card: ActiveCard): boolean {
  return /\bartifact\b/i.test(`${card.type ?? ''} ${card.stats.typeLine ?? ''}`);
}

export function isMtgEnchantmentCard(card: ActiveCard): boolean {
  return /\benchantment\b/i.test(`${card.type ?? ''} ${card.stats.typeLine ?? ''}`);
}

export function isMtgInstantOrSorcery(card: ActiveCard): boolean {
  return /\b(instant|sorcery)\b/i.test(`${card.type ?? ''} ${card.stats.typeLine ?? ''}`);
}

export function getMtgCardColors(card: ActiveCard): MtgColor[] {
  const cost = String(card.stats.manaCost ?? '');
  const out = new Set<MtgColor>();
  for (const c of ALL_FIVE) {
    if (cost.includes(c)) out.add(c);
  }
  return Array.from(out);
}

export function hasMtgKeyword(fc: FieldCard, word: string, state?: DuelState, owner?: PlayerId): boolean {
  const rx = new RegExp(`\\b${word}\\b`, 'i');
  const turn = state?.turnNumber ?? 1;
  if (fc.keywordsGrantedUntilTurn) {
    for (const [kw, until] of Object.entries(fc.keywordsGrantedUntilTurn)) {
      if (until >= turn && kw.toLowerCase() === word.toLowerCase()) return true;
    }
  }
  if (rx.test(fc.card.effect ?? '') || rx.test(fc.card.type ?? '')) return true;

  if (state && owner) {
    const myBoard = state.field?.[owner] ?? [];
    const lowWord = word.toLowerCase();
    const tLow = `${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`.toLowerCase();
    if (lowWord === 'haste') {
      if (
        myBoard.some((p) => {
          const nm = p.card.name.toLowerCase();
          if (nm === 'fervor' || nm === 'temur ascendancy' || nm === 'rhythm of the wild') return true;
          if ((nm === 'goblin chieftain' || nm === 'goblin warchief') && /\bgoblin\b/.test(tLow)) return true;
          if (nm === 'dragon tempest' && /\bflying\b/i.test(fc.card.effect ?? '')) return true;
          return false;
        })
      ) {
        return true;
      }
    }
    if (lowWord === 'trample') {
      if (myBoard.some((p) => p.card.name.toLowerCase() === "garruk's uprising")) return true;
    }
    if (lowWord === 'lifelink' && /\bangel\b/.test(tLow)) {
      if (
        myBoard.some(
          (p) => p.instanceId !== fc.instanceId && p.card.name.toLowerCase() === 'lyra dawnbringer',
        )
      ) {
        return true;
      }
    }
    if (lowWord === 'hexproof') {
      if (
        myBoard.some(
          (p) => p.instanceId !== fc.instanceId && p.card.name.toLowerCase() === 'shalai, voice of plenty',
        )
      ) {
        return true;
      }
      if (fc.card.name.toLowerCase() === 'dragonlord ojutai' && !fc.tapped) return true;
    }
  }
  return false;
}

export function isMtgTargetableByOpponent(fc: FieldCard, state: DuelState, owner: PlayerId): boolean {
  if (hasMtgKeyword(fc, 'hexproof', state, owner)) return false;
  if (hasMtgKeyword(fc, 'shroud', state, owner)) return false;
  return true;
}

/**
 * Parses any MTG mana cost string such as `{4}{W}{U}{B}{R}{G}`, `{3}{U/P}`, `{X}{X}`, `{1}{R}`.
 */
export function parseMtgManaCost(manaCostRaw: unknown): ParsedMtgManaCost {
  const raw = typeof manaCostRaw === 'string' ? manaCostRaw.trim() : '';
  const colored: Record<'W' | 'U' | 'B' | 'R' | 'G', number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const phyrexian: Array<{ color: 'W' | 'U' | 'B' | 'R' | 'G'; count: number }> = [];
  const hybrid: Array<[MtgColor, MtgColor]> = [];
  let generic = 0;
  let colorless = 0;
  let xCount = 0;

  if (!raw || raw === '-') {
    return { raw: '', generic: 0, colored, colorless: 0, xCount: 0, phyrexian, hybrid, cmc: 0 };
  }

  const tokens = raw.match(/\{([^}]+)\}/g) ?? [];
  for (const tok of tokens) {
    const inner = tok.slice(1, -1).trim().toUpperCase();
    if (/^\d+$/.test(inner)) {
      generic += Number(inner);
    } else if (inner === 'X') {
      xCount += 1;
    } else if (inner === 'C') {
      colorless += 1;
    } else if (inner === 'W' || inner === 'U' || inner === 'B' || inner === 'R' || inner === 'G') {
      colored[inner] += 1;
    } else if (/^[WUBRG]\/P$/.test(inner)) {
      const c = inner[0] as 'W' | 'U' | 'B' | 'R' | 'G';
      const existing = phyrexian.find((p) => p.color === c);
      if (existing) existing.count += 1;
      else phyrexian.push({ color: c, count: 1 });
    } else if (/^[WUBRGC]\/[WUBRGC]$/.test(inner)) {
      hybrid.push([inner[0] as MtgColor, inner[2] as MtgColor]);
    } else {
      generic += 1;
    }
  }

  const coloredTotal = colored.W + colored.U + colored.B + colored.R + colored.G;
  const phyTotal = phyrexian.reduce((s, p) => s + p.count, 0);
  const cmc = generic + coloredTotal + colorless + phyTotal + hybrid.length;
  return { raw, generic, colored, colorless, xCount, phyrexian, hybrid, cmc };
}

/**
 * Applies battlefield & Command Zone cost reductions (Ur-Dragon Eminence, Dragonspeaker,
 * Goblin Warchief, Ruby Medallion, Herald's Horn, Urza's Incubator, Blasphemous Act,
 * The Great Henge, Skewer the Critics Spectacle) + Commander Tax (+2 per prior cast).
 */
export function getMtgEffectiveManaCost(
  card: ActiveCard,
  state: DuelState,
  actor: PlayerId,
  opts?: { isCommanderCast?: boolean; commanderInZone?: ActiveCard | null },
): ParsedMtgManaCost {
  const base = parseMtgManaCost(card.stats.manaCost);
  const nameLow = card.name.trim().toLowerCase();
  const typeLow = `${card.type ?? ''} ${card.stats.typeLine ?? ''}`.toLowerCase();
  const myBoard = state.field?.[actor] ?? [];
  const oppBoard = state.field?.[oppOf(actor)] ?? [];

  let generic = base.generic;
  const colored = { ...base.colored };

  // Commander tax (+2 generic per previous cast)
  if (opts?.isCommanderCast) {
    const prior = state.commanderCastCount?.[actor] ?? 0;
    generic += prior * 2;
  }

  // Spectacle: Skewer the Critics costs {R} if opponent lost life this turn
  if (nameLow === 'skewer the critics' && state.opponentLostLifeThisTurn?.[actor]) {
    generic = 0;
  }

  // Blasphemous Act: {1} less for each creature on the battlefield
  if (nameLow === 'blasphemous act') {
    const creatureCount = [...myBoard, ...oppBoard].filter((fc) => isMtgCreatureCard(fc.card)).length;
    generic = Math.max(0, generic - creatureCount);
  }

  // The Great Henge: {X} less where X is greatest power among creatures you control
  if (nameLow === 'the great henge') {
    const maxPow = myBoard
      .filter((fc) => isMtgCreatureCard(fc.card))
      .reduce((m, fc) => Math.max(m, (toNum(fc.card.stats.power) ?? 0) + (fc.counters ?? 0) + (fc.atkMod ?? 0)), 0);
    generic = Math.max(0, generic - maxPow);
  }

  let genericReduction = 0;

  // The Ur-Dragon Eminence: works from Command Zone OR Battlefield for other Dragons!
  if (/\bdragon\b/.test(typeLow) && nameLow !== 'the ur-dragon') {
    const urOnBoard = myBoard.some((fc) => fc.card.name.toLowerCase() === 'the ur-dragon');
    const urInCmd = opts?.commanderInZone?.name.toLowerCase() === 'the ur-dragon';
    if (urOnBoard || urInCmd) genericReduction += 1;
  }

  for (const fc of myBoard) {
    const nm = fc.card.name.toLowerCase();
    if (/\bdragon\b/.test(typeLow)) {
      if (nm === 'dragonspeaker shaman') genericReduction += 2;
      if (nm === "dragonlord's servant") genericReduction += 1;
    }
    if (/\bgoblin\b/.test(typeLow) && nm === 'goblin warchief') {
      genericReduction += 1;
    }
    if (nm === 'ruby medallion' && colored.R > 0) {
      genericReduction += 1;
    }
    if (nm === "herald's horn" && isMtgCreatureCard(card)) {
      genericReduction += 1;
    }
    if (nm === "urza's incubator" && isMtgCreatureCard(card)) {
      genericReduction += 2;
    }
  }

  generic = Math.max(0, generic - genericReduction);
  const coloredTotal = colored.W + colored.U + colored.B + colored.R + colored.G;
  const phyTotal = base.phyrexian.reduce((s, p) => s + p.count, 0);
  return {
    ...base,
    generic,
    colored,
    cmc: generic + coloredTotal + base.colorless + phyTotal + base.hybrid.length,
  };
}

/**
 * Inspects a player's untapped permanents and extracts every legal mana producer
 * (Basic/Shock/Check/Triome/Any-color Lands, Sol Ring, Signets, Mana Dorks respecting
 * summoning sickness, and Treasure tokens).
 */
export function getUntappedMtgManaSources(
  state: DuelState,
  actor: PlayerId,
  castingCard?: ActiveCard,
): MtgManaSource[] {
  const board = state.field?.[actor] ?? [];
  const turn = state.turnNumber ?? 1;
  const hasChromaticLantern = board.some((fc) => fc.card.name.toLowerCase() === 'chromatic lantern');
  const landCount = board.filter((fc) => isMtgLandCard(fc.card)).length;
  const hasWorldTree6 = landCount >= 6 && board.some((fc) => fc.card.name.toLowerCase() === 'the world tree');
  const hasGoldspan = board.some((fc) => fc.card.name.toLowerCase() === 'goldspan dragon');
  const distinctBoardColors = new Set<MtgColor>();
  for (const fc of board) {
    for (const c of getMtgCardColors(fc.card)) distinctBoardColors.add(c);
  }

  const castTypeLow = castingCard ? `${castingCard.type ?? ''} ${castingCard.stats.typeLine ?? ''}`.toLowerCase() : '';
  const sources: MtgManaSource[] = [];

  for (const fc of board) {
    if (fc.zone !== 'battlefield' || fc.tapped || fc.faceDown) continue;
    const nm = fc.card.name.toLowerCase();
    const tLow = `${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`.toLowerCase();
    const effLow = (fc.card.effect ?? '').toLowerCase();
    const isLand = isMtgLandCard(fc.card);
    const isCreature = isMtgCreatureCard(fc.card);

    // Non-Haste creatures with summoning sickness cannot tap for mana
    if (isCreature && (fc.summonedOnTurn ?? 0) >= turn && !hasMtgKeyword(fc, 'haste', state, actor)) {
      continue;
    }

    // Treasure token
    if (nm.includes('treasure')) {
      sources.push({
        instanceId: fc.instanceId,
        name: fc.card.name,
        colors: [...ALL_FIVE],
        amount: hasGoldspan ? 2 : 1,
        isLand: false,
        isTreasure: true,
        priority: 90,
      });
      continue;
    }

    // Lands
    if (isLand) {
      if (hasChromaticLantern || hasWorldTree6) {
        sources.push({
          instanceId: fc.instanceId,
          name: fc.card.name,
          colors: [...ALL_FIVE],
          amount: 1,
          isLand: true,
          isTreasure: false,
          priority: 15,
        });
        continue;
      }

      const colors = new Set<MtgColor>();
      if (/\bplains\b/.test(tLow) || /add\s+\{w\}/i.test(effLow)) colors.add('W');
      if (/\bisland\b/.test(tLow) || /add\s+\{u\}/i.test(effLow)) colors.add('U');
      if (/\bswamp\b/.test(tLow) || /add\s+\{b\}/i.test(effLow)) colors.add('B');
      if (/\bmountain\b/.test(tLow) || /add\s+\{r\}/i.test(effLow)) colors.add('R');
      if (/\bforest\b/.test(tLow) || /add\s+\{g\}/i.test(effLow)) colors.add('G');
      if (/add one mana of any color|any combination of colors/i.test(effLow)) {
        for (const c of ALL_FIVE) colors.add(c);
      }
      if (/add\s+\{c\}/i.test(effLow) && colors.size === 0) {
        colors.add('C');
      }
      if (colors.size === 0) {
        // Fetchlands or unparsed utility lands provide 1 generic mana if tapped manually,
        // except pure fetchlands that sacrifice to fetch (treat as 1 colorless fallback if not cracked)
        colors.add('C');
      }

      const list = Array.from(colors);
      sources.push({
        instanceId: fc.instanceId,
        name: fc.card.name,
        colors: list,
        amount: 1,
        isLand: true,
        isTreasure: false,
        priority: list.length === 1 ? (list[0] === 'C' ? 5 : 10) : list.length >= 5 ? 30 : 20,
      });
      continue;
    }

    // Specific Mana Rocks & Dorks
    if (nm === 'sol ring') {
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: ['C'], amount: 2, isLand: false, isTreasure: false, priority: 35 });
      continue;
    }
    if (nm === 'the great henge') {
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: ['G'], amount: 2, isLand: false, isTreasure: false, priority: 40, lifeGain: 2 });
      continue;
    }
    if (nm === 'arcane signet' || nm === 'chromatic lantern' || nm === 'fellwar stone' || nm === 'birds of paradise') {
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: [...ALL_FIVE], amount: 1, isLand: false, isTreasure: false, priority: 45 });
      continue;
    }
    if (nm === 'llanowar elves') {
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: ['G'], amount: 1, isLand: false, isTreasure: false, priority: 42 });
      continue;
    }
    if (nm === 'noble hierarch') {
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: ['G', 'W', 'U'], amount: 1, isLand: false, isTreasure: false, priority: 43 });
      continue;
    }
    if (nm === 'giada, font of hope') {
      if (!castingCard || /\bangel\b/.test(castTypeLow)) {
        sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: ['W'], amount: 1, isLand: false, isTreasure: false, restrictedToType: 'angel', priority: 44 });
      }
      continue;
    }
    if (nm === 'rivaz of the claw') {
      if (!castingCard || /\bdragon\b/.test(castTypeLow)) {
        sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: [...ALL_FIVE], amount: 2, isLand: false, isTreasure: false, restrictedToType: 'dragon', priority: 46 });
      }
      continue;
    }
    if (nm === 'bloom tender' || nm === 'faeburrow elder') {
      const cnt = Math.max(1, distinctBoardColors.size);
      sources.push({
        instanceId: fc.instanceId,
        name: fc.card.name,
        colors: distinctBoardColors.size > 0 ? Array.from(distinctBoardColors) : ['G'],
        amount: cnt,
        isLand: false,
        isTreasure: false,
        priority: 50,
      });
      continue;
    }
    if (nm === 'gyre sage') {
      const cnt = fc.counters ?? 0;
      if (cnt > 0) {
        sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: ['G'], amount: cnt, isLand: false, isTreasure: false, priority: 48 });
      }
      continue;
    }
    if (nm === 'incubation druid') {
      const amt = (fc.counters ?? 0) > 0 ? 3 : 1;
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: [...ALL_FIVE], amount: amt, isLand: false, isTreasure: false, priority: 48 });
      continue;
    }
    if (nm === 'kami of whispered hopes') {
      const amt = Math.max(1, (toNum(fc.card.stats.power) ?? 1) + (fc.counters ?? 0) + (fc.atkMod ?? 0));
      sources.push({ instanceId: fc.instanceId, name: fc.card.name, colors: [...ALL_FIVE], amount: amt, isLand: false, isTreasure: false, priority: 49 });
      continue;
    }
    if (nm === 'astral cornucopia' || nm === 'everflowing chalice') {
      const cnt = fc.counters ?? 0;
      if (cnt > 0) {
        sources.push({
          instanceId: fc.instanceId,
          name: fc.card.name,
          colors: nm === 'astral cornucopia' ? [...ALL_FIVE] : ['C'],
          amount: cnt,
          isLand: false,
          isTreasure: false,
          priority: 47,
        });
      }
      continue;
    }

    // Generic catalog mana rocks/dorks matching "{T}: Add ..."
    if (/\{t\}:.*add\s+/i.test(effLow)) {
      const colors = new Set<MtgColor>();
      if (/\{w\}/i.test(effLow)) colors.add('W');
      if (/\{u\}/i.test(effLow)) colors.add('U');
      if (/\{b\}/i.test(effLow)) colors.add('B');
      if (/\{r\}/i.test(effLow)) colors.add('R');
      if (/\{g\}/i.test(effLow)) colors.add('G');
      if (/any color/i.test(effLow)) for (const c of ALL_FIVE) colors.add(c);
      if (colors.size === 0) colors.add('C');
      const amt = /\{c\}\{c\}|two mana/i.test(effLow) ? 2 : /three mana/i.test(effLow) ? 3 : 1;
      sources.push({
        instanceId: fc.instanceId,
        name: fc.card.name,
        colors: Array.from(colors),
        amount: amt,
        isLand: false,
        isTreasure: false,
        priority: 52,
      });
    }
  }

  // Rishkar grants "{T}: Add {G}" to creatures with counters
  if (board.some((fc) => fc.card.name.toLowerCase() === 'rishkar, peema renegade')) {
    for (const fc of board) {
      if (
        fc.zone === 'battlefield' &&
        !fc.tapped &&
        isMtgCreatureCard(fc.card) &&
        (fc.counters ?? 0) > 0 &&
        ((fc.summonedOnTurn ?? 0) < turn || hasMtgKeyword(fc, 'haste', state, actor)) &&
        !sources.some((s) => s.instanceId === fc.instanceId)
      ) {
        sources.push({
          instanceId: fc.instanceId,
          name: fc.card.name,
          colors: ['G'],
          amount: 1,
          isLand: false,
          isTreasure: false,
          priority: 55,
        });
      }
    }
  }

  sources.sort((a, b) => a.priority - b.priority || a.colors.length - b.colors.length);
  return sources;
}

export function getTotalAvailableMtgMana(
  state: DuelState,
  actor: PlayerId,
  castingCard?: ActiveCard,
): number {
  const floating = state.manaPool?.[actor] ?? 0;
  const fromBoard = getUntappedMtgManaSources(state, actor, castingCard).reduce((s, m) => s + m.amount, 0);
  return floating + fromBoard;
}

/**
 * Solves exact mana payment using floating mana + untapped Lands/Mana Rocks/Dorks/Treasures.
 * Automatically picks the least-flexible sources first (monocolor Lands before 5-color Lands,
 * Lands before Creatures/Treasures) and supports Phyrexian mana + {X} spells!
 */
export function planMtgManaPayment(
  card: ActiveCard,
  state: DuelState,
  actor: PlayerId,
  opts?: { isCommanderCast?: boolean; commanderInZone?: ActiveCard | null; forcedCost?: ParsedMtgManaCost },
): MtgManaPaymentPlan {
  const cost = opts?.forcedCost ?? getMtgEffectiveManaCost(card, state, actor, opts);
  const floating = state.manaPool?.[actor] ?? 0;
  const sources = getUntappedMtgManaSources(state, actor, card);
  const totalAvailable = floating + sources.reduce((s, m) => s + m.amount, 0);

  // Free spells ({0} or cards with no manaCost like Lands or unit-test stubs)
  if (!cost.raw || (cost.cmc === 0 && cost.xCount === 0)) {
    return {
      canPay: true,
      totalNeeded: 0,
      totalAvailable,
      xValue: 0,
      tapIds: [],
      sacrificeIds: [],
      floatingUsed: 0,
      lifePayment: 0,
    };
  }

  const minXTotal = cost.xCount > 0 ? cost.xCount : 0; // Require at least X = 1 for {X}{X} / {X}{X}{X}
  const phyTotal = cost.phyrexian.reduce((s, p) => s + p.count, 0);
  const nonPhyTotal = cost.cmc - phyTotal;

  // Quick lower bound (allowing Phyrexian pips to be paid with 2 life if short on mana)
  if (totalAvailable < nonPhyTotal + minXTotal) {
    return {
      canPay: false,
      totalNeeded: nonPhyTotal + minXTotal,
      totalAvailable,
      xValue: 0,
      tapIds: [],
      sacrificeIds: [],
      floatingUsed: 0,
      lifePayment: 0,
      reason: `NEEDS ${cost.raw} (${totalAvailable}/${nonPhyTotal + minXTotal} MANA)`,
    };
  }

  // Greedy constrained matcher: satisfy exact colored pips first using tightest matching sources
  const remaining = sources.map((s) => ({ ...s, used: false, leftover: s.amount }));
  const tapIds: string[] = [];
  const sacrificeIds: string[] = [];
  let floatingLeft = floating;
  let extraManaGenerated = 0;
  let lifePayment = 0;

  const consumeColorPip = (color: 'W' | 'U' | 'B' | 'R' | 'G'): boolean => {
    // 1. Check already-tapped multi-mana sources that still have leftover mana of this color
    const reuse = remaining.find((s) => s.used && s.leftover > 0 && s.colors.includes(color));
    if (reuse) {
      reuse.leftover -= 1;
      extraManaGenerated = Math.max(0, extraManaGenerated - 1);
      return true;
    }
    // 2. Find unused source producing `color`, preferring fewest total colors & lowest priority
    const candidates = remaining
      .filter((s) => !s.used && s.colors.includes(color))
      .sort((a, b) => a.colors.length - b.colors.length || a.priority - b.priority);
    if (candidates.length > 0) {
      const pick = candidates[0];
      pick.used = true;
      pick.leftover = pick.amount - 1;
      extraManaGenerated += pick.leftover;
      if (pick.isTreasure) sacrificeIds.push(pick.instanceId);
      else tapIds.push(pick.instanceId);
      return true;
    }
    // 3. Fallback: floating mana (player manually tapped lands earlier this turn)
    if (floatingLeft > 0) {
      floatingLeft -= 1;
      return true;
    }
    return false;
  };

  // Colored pips sorted rarest-color-first
  const colorOrder: Array<'W' | 'U' | 'B' | 'R' | 'G'> = ['W', 'U', 'B', 'R', 'G'].sort((a, b) => {
    const ca = remaining.filter((s) => s.colors.includes(a as MtgColor)).length;
    const cb = remaining.filter((s) => s.colors.includes(b as MtgColor)).length;
    return ca - cb;
  }) as Array<'W' | 'U' | 'B' | 'R' | 'G'>;

  for (const col of colorOrder) {
    for (let i = 0; i < cost.colored[col]; i++) {
      if (!consumeColorPip(col)) {
        return {
          canPay: false,
          totalNeeded: cost.cmc,
          totalAvailable,
          xValue: 0,
          tapIds: [],
          sacrificeIds: [],
          floatingUsed: 0,
          lifePayment: 0,
          reason: `NEEDS {${col}} MANA (${cost.raw})`,
        };
      }
    }
  }

  // Hybrid pips
  for (const [c1, c2] of cost.hybrid) {
    const ok =
      (c1 !== 'C' && consumeColorPip(c1)) ||
      (c2 !== 'C' && consumeColorPip(c2));
    if (!ok) {
      return {
        canPay: false,
        totalNeeded: cost.cmc,
        totalAvailable,
        xValue: 0,
        tapIds: [],
        sacrificeIds: [],
        floatingUsed: 0,
        lifePayment: 0,
        reason: `NEEDS {${c1}/${c2}} MANA`,
      };
    }
  }

  // Phyrexian pips (pay mana if available, otherwise pay 2 life if > 2 life)
  for (const p of cost.phyrexian) {
    for (let i = 0; i < p.count; i++) {
      if (!consumeColorPip(p.color)) {
        if (state.life[actor] > lifePayment + 2) {
          lifePayment += 2;
        } else {
          return {
            canPay: false,
            totalNeeded: cost.cmc,
            totalAvailable,
            xValue: 0,
            tapIds: [],
            sacrificeIds: [],
            floatingUsed: 0,
            lifePayment: 0,
            reason: `NEEDS {${p.color}} OR 2 LIFE`,
          };
        }
      }
    }
  }

  // Compute remaining generic + colorless + X budget
  let genericNeed = cost.generic + cost.colorless;
  let xValue = 0;
  if (cost.xCount > 0) {
    const availForX =
      floatingLeft +
      extraManaGenerated +
      remaining.filter((s) => !s.used).reduce((sum, s) => sum + s.amount, 0) -
      genericNeed;
    xValue = Math.floor(availForX / cost.xCount);
    if (xValue < 1) {
      return {
        canPay: false,
        totalNeeded: genericNeed + cost.xCount,
        totalAvailable,
        xValue: 0,
        tapIds: [],
        sacrificeIds: [],
        floatingUsed: 0,
        lifePayment: 0,
        reason: `NEEDS AT LEAST ${genericNeed + cost.xCount} MANA FOR X=1`,
      };
    }
    genericNeed += xValue * cost.xCount;
  }

  // Spend leftover from multi-mana taps first, then floating mana, then untapped sources
  const useExtra = Math.min(extraManaGenerated, genericNeed);
  genericNeed -= useExtra;

  const useFloat = Math.min(floatingLeft, genericNeed);
  floatingLeft -= useFloat;
  genericNeed -= useFloat;

  if (genericNeed > 0) {
    const unused = remaining
      .filter((s) => !s.used)
      .sort((a, b) => a.priority - b.priority || a.amount - b.amount);
    for (const src of unused) {
      if (genericNeed <= 0) break;
      src.used = true;
      if (src.isTreasure) sacrificeIds.push(src.instanceId);
      else tapIds.push(src.instanceId);
      genericNeed -= src.amount;
    }
  }

  if (genericNeed > 0) {
    return {
      canPay: false,
      totalNeeded: cost.cmc,
      totalAvailable,
      xValue: 0,
      tapIds: [],
      sacrificeIds: [],
      floatingUsed: 0,
      lifePayment: 0,
      reason: `NEEDS ${cost.raw} (${totalAvailable}/${cost.cmc} MANA)`,
    };
  }

  return {
    canPay: true,
    totalNeeded: cost.cmc + xValue * cost.xCount - Math.floor(lifePayment / 2),
    totalAvailable,
    xValue,
    tapIds,
    sacrificeIds,
    floatingUsed: floating - floatingLeft,
    lifePayment,
  };
}

/**
 * Applies a previously computed mana payment plan to `state` (taps Lands/Rocks,
 * sacrifices Treasures, deducts floating mana, applies Phyrexian life cost & Great Henge lifegain).
 */
export function applyMtgManaPayment(
  state: DuelState,
  actor: PlayerId,
  plan: MtgManaPaymentPlan,
): { next: DuelState; lifeChanges: Array<{ player: PlayerId; delta: number }>; tappedCount: number } {
  const tapSet = new Set(plan.tapIds);
  const sacSet = new Set(plan.sacrificeIds);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  if (plan.lifePayment > 0) {
    lifeChanges.push({ player: actor, delta: -plan.lifePayment });
  }

  const nextField = {
    p1: (state.field?.p1 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
    p2: (state.field?.p2 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
  };

  nextField[actor] = nextField[actor].filter((fc) => !sacSet.has(fc.instanceId));
  for (const fc of nextField[actor]) {
    if (tapSet.has(fc.instanceId)) {
      fc.tapped = true;
      if (fc.card.name.toLowerCase() === 'the great henge') {
        lifeChanges.push({ player: actor, delta: 2 });
      }
    }
  }

  const manaPool = {
    p1: state.manaPool?.p1 ?? 0,
    p2: state.manaPool?.p2 ?? 0,
  };
  manaPool[actor] = Math.max(0, manaPool[actor] - plan.floatingUsed);

  return {
    next: {
      ...state,
      field: nextField,
      manaPool,
    },
    lifeChanges,
    tappedCount: plan.tapIds.length + plan.sacrificeIds.length,
  };
}

/**
 * Dynamic MTG power/toughness & lord modifiers (Tarmogoyf, Faeburrow Elder,
 * Lyra Dawnbringer, Goblin Lords, Coat of Arms, temp Prowess/Battle Cry boosts).
 */
export function getMtgDynamicStatBonus(
  fc: FieldCard,
  state?: DuelState,
): { basePowOverride?: number; baseTghOverride?: number; bonusPow: number; bonusTgh: number } {
  if (!state) return { bonusPow: 0, bonusTgh: 0 };
  const owner: PlayerId | null =
    (state.field?.p1 ?? []).some((x) => x.instanceId === fc.instanceId)
      ? 'p1'
      : (state.field?.p2 ?? []).some((x) => x.instanceId === fc.instanceId)
        ? 'p2'
        : null;
  if (!owner) return { bonusPow: 0, bonusTgh: 0 };

  const nm = fc.card.name.toLowerCase();
  const tLow = `${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`.toLowerCase();
  const myBoard = state.field?.[owner] ?? [];
  const allBoard = [...(state.field?.p1 ?? []), ...(state.field?.p2 ?? [])];

  let basePowOverride: number | undefined;
  let baseTghOverride: number | undefined;
  let bonusPow = 0;
  let bonusTgh = 0;

  // Tarmogoyf: */1+* based on card types in all graveyards
  if (nm === 'tarmogoyf') {
    const types = new Set<string>();
    for (const c of [...(state.graveyard?.p1 ?? []), ...(state.graveyard?.p2 ?? [])]) {
      const ct = `${c.type ?? ''} ${c.stats.typeLine ?? ''}`.toLowerCase();
      for (const k of ['creature', 'instant', 'sorcery', 'land', 'artifact', 'enchantment', 'planeswalker']) {
        if (ct.includes(k)) types.add(k);
      }
    }
    basePowOverride = types.size;
    baseTghOverride = types.size + 1;
  }

  // Faeburrow Elder: +1/+1 for each color among permanents you control
  if (nm === 'faeburrow elder') {
    const cols = new Set<MtgColor>();
    for (const p of myBoard) {
      for (const c of getMtgCardColors(p.card)) cols.add(c);
    }
    bonusPow += cols.size;
    bonusTgh += cols.size;
  }

  if (isMtgCreatureCard(fc.card)) {
    const isGoblin = /\bgoblin\b/.test(tLow);
    const isAngel = /\bangel\b/.test(tLow);

    for (const other of myBoard) {
      if (other.instanceId === fc.instanceId) continue;
      const onm = other.card.name.toLowerCase();
      if (
        isGoblin &&
        (onm === 'goblin chieftain' ||
          onm === 'goblin king' ||
          onm === 'goblin trashmaster' ||
          onm === 'hobgoblin bandit lord' ||
          onm === 'rundvelt hordemaster')
      ) {
        bonusPow += 1;
        bonusTgh += 1;
      }
      if (isAngel && onm === 'lyra dawnbringer') {
        bonusPow += 1;
        bonusTgh += 1;
      }
      if (onm === 'quest for the goblin lord' && (other.counters ?? 0) >= 5) {
        bonusPow += 2;
      }
    }

    // Coat of Arms: +1/+1 for each other creature sharing a major creature type
    if (allBoard.some((p) => p.card.name.toLowerCase() === 'coat of arms')) {
      const majorTypes = ['goblin', 'dragon', 'angel', 'elf', 'human', 'wizard', 'vampire', 'zombie', 'spirit', 'warrior'];
      const myTypes = majorTypes.filter((t) => tLow.includes(t));
      if (myTypes.length > 0) {
        let shared = 0;
        for (const other of allBoard) {
          if (other.instanceId === fc.instanceId || !isMtgCreatureCard(other.card)) continue;
          const ot = `${other.card.type ?? ''} ${other.card.stats.typeLine ?? ''}`.toLowerCase();
          if (myTypes.some((t) => ot.includes(t))) shared += 1;
        }
        bonusPow += shared;
        bonusTgh += shared;
      }
    }
  }

  return { basePowOverride, baseTghOverride, bonusPow, bonusTgh };
}

/**
 * Checks if an MTG spell requires an interactive target or modal choice before resolving.
 * Returns null if the spell is untargeted or has a single obvious player target (e.g. Lava Spike).
 */
export function getMtgSpellTargetRequest(
  card: ActiveCard,
  state: DuelState,
  actor: PlayerId,
): TargetRequest | null {
  const opp = oppOf(actor);
  const nameLow = card.name.trim().toLowerCase();
  const effLow = (card.effect ?? '').toLowerCase();
  const oppBoard = state.field?.[opp] ?? [];
  const targetableOpp = oppBoard.filter((fc) => isMtgTargetableByOpponent(fc, state, opp));
  const oppCreatures = targetableOpp.filter((fc) => isMtgCreatureCard(fc.card));

  // Modal: Crux of Fate
  if (nameLow === 'crux of fate') {
    const dragonCnt = [...(state.field?.p1 ?? []), ...(state.field?.p2 ?? [])].filter(
      (fc) => isMtgCreatureCard(fc.card) && /\bdragon\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`),
    ).length;
    const nonDragonCnt = [...(state.field?.p1 ?? []), ...(state.field?.p2 ?? [])].filter(
      (fc) => isMtgCreatureCard(fc.card) && !/\bdragon\b/i.test(`${fc.card.type ?? ''} ${fc.card.stats.typeLine ?? ''}`),
    ).length;
    return {
      title: 'CRUX OF FATE · CHOOSE MODE',
      subtitle: 'Pick which group of creatures to destroy:',
      candidates: [
        {
          id: 'mode:dragons',
          kind: 'mode',
          modeId: 'dragons',
          label: 'DESTROY ALL DRAGONS',
          sublabel: `${dragonCnt} Dragon${dragonCnt === 1 ? '' : 's'} on battlefield`,
          tone: 'danger',
        },
        {
          id: 'mode:non-dragons',
          kind: 'mode',
          modeId: 'non-dragons',
          label: 'DESTROY ALL NON-DRAGONS',
          sublabel: `${nonDragonCnt} non-Dragon creature${nonDragonCnt === 1 ? '' : 's'} on battlefield`,
          tone: 'danger',
        },
      ],
    };
  }

  // Modal: Cyclonic Rift (Normal vs Overload {6}{U})
  if (nameLow === 'cyclonic rift') {
    const nonlands = targetableOpp.filter((fc) => !isMtgLandCard(fc.card));
    const candidates: TargetCandidate[] = [];
    const avail = getTotalAvailableMtgMana(state, actor, card);
    if (avail >= 7 && oppBoard.some((fc) => !isMtgLandCard(fc.card))) {
      candidates.push({
        id: 'mode:overload',
        kind: 'mode',
        modeId: 'overload',
        label: 'OVERLOAD ({6}{U}) · BOUNCE ALL',
        sublabel: 'Return every nonland permanent opponent controls',
        tone: 'danger',
      });
    }
    for (const fc of nonlands) {
      candidates.push({
        id: `field:${fc.instanceId}`,
        kind: 'field',
        owner: opp,
        instanceId: fc.instanceId,
        label: fc.card.name,
        sublabel: isMtgCreatureCard(fc.card)
          ? `${fc.card.stats.power ?? 0}/${fc.card.stats.toughness ?? 0} · Return to hand`
          : 'Return permanent to hand',
        tone: 'neutral',
      });
    }
    if (candidates.length === 0) return null;
    return {
      title: 'CYCLONIC RIFT · PICK TARGET',
      subtitle: 'Choose an enemy nonland permanent to bounce (or Overload for 7 mana):',
      candidates,
    };
  }

  // Any-target burn spells (Lightning Bolt, Play with Fire, Rift Bolt, Skewer the Critics)
  if (
    /deals?\s+(\d+)\s+damage to any target/i.test(effLow) &&
    !nameLow.includes('searing blaze')
  ) {
    const amt = Number(effLow.match(/deals?\s+(\d+)\s+damage/)?.[1] ?? 3);
    const candidates: TargetCandidate[] = [
      {
        id: `player:${opp}`,
        kind: 'player',
        owner: opp,
        label: `OPPONENT (${state.life[opp]} LIFE)`,
        sublabel: `Deal ${amt} damage directly → ${Math.max(0, state.life[opp] - amt)} LIFE`,
        tone: 'danger',
      },
      ...oppCreatures.map((fc): TargetCandidate => {
        const tgh = (toNum(fc.card.stats.toughness) ?? 1) + (fc.counters ?? 0) + (fc.defMod ?? 0);
        const rem = Math.max(0, tgh - (fc.damageTaken ?? 0));
        return {
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: opp,
          instanceId: fc.instanceId,
          label: fc.card.name,
          sublabel: `${fc.card.stats.power ?? 0}/${tgh} · ${amt >= rem ? 'LETHAL KO!' : `${amt} dmg (${rem - amt} left)`}`,
          tone: amt >= rem ? 'danger' : 'neutral',
        };
      }),
    ];
    if (candidates.length <= 1) return null;
    return {
      title: `${card.name.toUpperCase()} · PICK TARGET (${amt} DMG)`,
      subtitle: 'Deal damage to your opponent or any enemy creature:',
      candidates,
    };
  }

  // Searing Blaze: needs enemy creature target (plus hits opponent!)
  if (nameLow === 'searing blaze') {
    const landfall = (state.landsPlayedThisTurn?.[actor] ?? 0) > 0;
    const amt = landfall ? 3 : 1;
    if (oppCreatures.length === 0) return null;
    return {
      title: `SEARING BLAZE (${amt} DMG${landfall ? ' · LANDFALL!' : ''})`,
      subtitle: `Hits Opponent for ${amt} AND chosen enemy creature for ${amt}:`,
      candidates: oppCreatures.map((fc) => ({
        id: `field:${fc.instanceId}`,
        kind: 'field',
        owner: opp,
        instanceId: fc.instanceId,
        label: fc.card.name,
        sublabel: `${fc.card.stats.power ?? 0}/${fc.card.stats.toughness ?? 0} · +${amt} to Opponent`,
        tone: 'danger',
      })),
    };
  }

  // Abrade: 3 damage to creature OR destroy artifact
  if (nameLow === 'abrade') {
    const targets = targetableOpp.filter((fc) => isMtgCreatureCard(fc.card) || isMtgArtifactCard(fc.card));
    if (targets.length === 0) return null;
    return {
      title: 'ABRADE · PICK TARGET',
      subtitle: 'Deal 3 damage to a creature or destroy an artifact:',
      candidates: targets.map((fc) => ({
        id: `field:${fc.instanceId}`,
        kind: 'field',
        owner: opp,
        instanceId: fc.instanceId,
        label: fc.card.name,
        sublabel: isMtgArtifactCard(fc.card)
          ? 'Artifact · DESTROY'
          : `Creature ${fc.card.stats.power ?? 0}/${fc.card.stats.toughness ?? 0} · 3 DMG`,
        tone: 'danger',
      })),
    };
  }

  // Creature removal: Swords to Plowshares, Path to Exile, Fatal Push, Go for the Throat
  if (
    nameLow === 'swords to plowshares' ||
    nameLow === 'path to exile' ||
    nameLow === 'fatal push' ||
    nameLow === 'go for the throat' ||
    /exile target creature|destroy target (?:nonartifact )?creature/i.test(effLow)
  ) {
    const maxMv = nameLow === 'fatal push' ? (state.permanentLeftThisTurn?.[actor] ? 4 : 2) : 99;
    const valid = oppCreatures.filter((fc) => {
      if (nameLow === 'go for the throat' && isMtgArtifactCard(fc.card)) return false;
      if (nameLow === 'fatal push' && parseMtgManaCost(fc.card.stats.manaCost).cmc > maxMv) return false;
      return true;
    });
    if (valid.length === 0) return null;
    return {
      title: `${card.name.toUpperCase()} · PICK CREATURE`,
      subtitle:
        nameLow === 'fatal push'
          ? `Destroy target creature with mana value ${maxMv} or less:`
          : 'Choose an enemy creature to remove:',
      candidates: valid.map((fc) => ({
        id: `field:${fc.instanceId}`,
        kind: 'field',
        owner: opp,
        instanceId: fc.instanceId,
        label: fc.card.name,
        sublabel: `${fc.card.stats.power ?? 0}/${fc.card.stats.toughness ?? 0}${nameLow === 'swords to plowshares' ? ` · Opp gains ${fc.card.stats.power ?? 0} life` : ''}`,
        tone: 'danger',
      })),
    };
  }

  // Permanent / Nonland / Artifact removal: Assassin's Trophy, Anguished Unmaking, Beast Within, Chaos Warp, Vandalblast
  if (
    nameLow === "assassin's trophy" ||
    nameLow === 'anguished unmaking' ||
    nameLow === 'beast within' ||
    nameLow === 'chaos warp' ||
    nameLow === 'vandalblast'
  ) {
    const valid = targetableOpp.filter((fc) => {
      if (nameLow === 'vandalblast') return isMtgArtifactCard(fc.card);
      if (nameLow === 'anguished unmaking') return !isMtgLandCard(fc.card);
      return true;
    });
    if (valid.length === 0) return null;
    return {
      title: `${card.name.toUpperCase()} · PICK TARGET`,
      subtitle: 'Choose an opponent permanent:',
      candidates: valid.map((fc) => ({
        id: `field:${fc.instanceId}`,
        kind: 'field',
        owner: opp,
        instanceId: fc.instanceId,
        label: fc.card.name,
        sublabel: `${fc.card.type ?? 'Permanent'}${nameLow === 'beast within' ? ' · Creates 3/3 Beast' : ''}`,
        tone: 'danger',
      })),
    };
  }

  return null;
}

/**
 * Checks whether the defending player has an Instant Counterspell in hand AND open mana to cast it!
 */
export function findPlayableMtgCounterspell(
  state: DuelState,
  responder: PlayerId,
  responderHand: ActiveCard[],
  spellBeingCast: ActiveCard,
): { handIndex: number; card: ActiveCard; plan: MtgManaPaymentPlan } | null {
  if (/can't be countered/i.test(spellBeingCast.effect ?? '')) return null;
  // Rhythm of the Wild makes creature spells uncounterable!
  const caster = oppOf(responder);
  if (
    isMtgCreatureCard(spellBeingCast) &&
    (state.field?.[caster] ?? []).some((fc) => fc.card.name.toLowerCase() === 'rhythm of the wild')
  ) {
    return null;
  }
  // Dragonlord Dromoka prevents opponents from casting spells during your turn!
  if ((state.field?.[caster] ?? []).some((fc) => fc.card.name.toLowerCase() === 'dragonlord dromoka')) {
    return null;
  }

  for (let i = 0; i < responderHand.length; i++) {
    const c = responderHand[i];
    const nm = c.name.trim().toLowerCase();
    const isCounter =
      nm === 'counterspell' ||
      nm === 'arcane denial' ||
      nm === 'swan song' ||
      (/\binstant\b/i.test(c.type ?? '') && /\bcounter target\b/i.test(c.effect ?? ''));
    if (!isCounter) continue;
    if (nm === 'swan song') {
      const targetOk =
        isMtgInstantOrSorcery(spellBeingCast) || isMtgEnchantmentCard(spellBeingCast);
      if (!targetOk) continue;
    }
    const plan = planMtgManaPayment(c, state, responder);
    if (plan.canPay) {
      return { handIndex: i, card: c, plan };
    }
  }
  return null;
}

/**
 * Applies +1/+1 counter multipliers (Doubling Season, Branching Evolution, Corpsejack Menace,
 * Vorinclex, Hardened Scales, Winding Constrictor, Kami of Whispered Hopes) and updates
 * Simic Ascendancy growth counters!
 */
export function computeMtgCounterAmount(
  state: DuelState,
  owner: PlayerId,
  baseCount: number,
  isCreature = true,
): number {
  if (baseCount <= 0) return 0;
  const myBoard = state.field?.[owner] ?? [];
  const oppBoard = state.field?.[oppOf(owner)] ?? [];
  let amount = baseCount;

  // Additive replacements first (Hardened Scales, Winding Constrictor, Kami of Whispered Hopes)
  for (const fc of myBoard) {
    const nm = fc.card.name.toLowerCase();
    if (nm === 'hardened scales' && isCreature) amount += 1;
    if (nm === 'winding constrictor') amount += 1;
    if (nm === 'kami of whispered hopes') amount += 1;
  }
  // Multiplicative replacements (Doubling Season, Branching Evolution, Corpsejack Menace, Vorinclex)
  for (const fc of myBoard) {
    const nm = fc.card.name.toLowerCase();
    if (nm === 'doubling season' || nm === 'vorinclex, monstrous raider') amount *= 2;
    else if (isCreature && (nm === 'branching evolution' || nm === 'corpsejack menace')) amount *= 2;
  }
  // Opponent Vorinclex halves counters rounded down
  if (oppBoard.some((fc) => fc.card.name.toLowerCase() === 'vorinclex, monstrous raider')) {
    amount = Math.floor(amount / 2);
  }
  return amount;
}

/**
 * Proliferates all counters on a player's permanents (doubled if Tekuthal is on board!).
 */
export function applyMtgProliferate(
  state: DuelState,
  actor: PlayerId,
  times = 1,
): { next: DuelState; bumped: number } {
  const myBoard = (state.field?.[actor] ?? []).map((fc) => ({ ...fc, card: { ...fc.card } }));
  const hasTekuthal = myBoard.some((fc) => fc.card.name.toLowerCase() === 'tekuthal, inquiry dominus');
  const totalLoops = times * (hasTekuthal ? 2 : 1);
  let bumped = 0;

  for (let loop = 0; loop < totalLoops; loop++) {
    for (const fc of myBoard) {
      if ((fc.counters ?? 0) > 0) {
        fc.counters = (fc.counters ?? 0) + computeMtgCounterAmount(state, actor, 1, isMtgCreatureCard(fc.card));
        bumped += 1;
      }
      if (typeof fc.loyalty === 'number' && fc.loyalty > 0) {
        fc.loyalty += 1;
        bumped += 1;
      }
    }
  }

  return {
    next: {
      ...state,
      field: {
        p1: actor === 'p1' ? myBoard : (state.field?.p1 ?? []),
        p2: actor === 'p2' ? myBoard : (state.field?.p2 ?? []),
      },
    },
    bumped,
  };
}

/**
 * Creates a clean MTG Token FieldCard (Goblin 1/1, Dragon 5/5 or 6/6, Treasure, Beast 3/3, Bird 2/2, Angel 4/4).
 */
export function makeMtgTokenFieldCard(
  actor: PlayerId,
  spec: {
    name: string;
    type: string;
    power?: number;
    toughness?: number;
    effect?: string;
    color?: string;
    turn: number;
    haste?: boolean;
  },
): FieldCard {
  const isCreature = /\bcreature\b/i.test(spec.type);
  const id = `tok-${actor}-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
  const card: ActiveCard = {
    id,
    name: spec.name,
    type: spec.type,
    stats: isCreature
      ? {
          power: String(spec.power ?? 1),
          toughness: String(spec.toughness ?? 1),
          manaCost: '',
          typeLine: spec.type,
        }
      : { power: '-', toughness: '-', manaCost: '', typeLine: spec.type },
    effect: spec.effect ?? (spec.haste ? 'Haste' : 'Token'),
    accentColor: spec.color ?? '#34D399',
    source: 'custom',
  };
  return {
    instanceId: id,
    zone: 'battlefield',
    card,
    faceDown: false,
    position: 'attack',
    tapped: false,
    summonedOnTurn: spec.turn,
    hasAttackedThisTurn: false,
    damageTaken: 0,
    attachedEnergy: 0,
    counters: 0,
    isToken: true,
    statusCondition: null,
  };
}

/**
 * Evaluates all triggered effects when an MTG noncreature spell is cast
 * (Prowess, Slickshot Show-Off, Eidolon of the Great Revel, Flux Channeler, Inexorable Tide, Rhystic Study).
 */
export function applyMtgCastTriggers(
  state: DuelState,
  caster: PlayerId,
  spell: ActiveCard,
  isNonCreature: boolean,
): {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  notes: string[];
  oppDraw?: number;
} {
  let cur = state;
  const opp = oppOf(caster);
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const notes: string[] = [];
  let oppDraw = 0;

  const field = {
    p1: (cur.field?.p1 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
    p2: (cur.field?.p2 ?? []).map((fc) => ({ ...fc, card: { ...fc.card } })),
  };

  if (isNonCreature) {
    for (const fc of field[caster]) {
      const nm = fc.card.name.toLowerCase();
      if (nm === 'monastery swiftspear' || /\bprowess\b/i.test(fc.card.effect ?? '')) {
        fc.tempAtkMod = (fc.tempAtkMod ?? 0) + 1;
        fc.tempDefMod = (fc.tempDefMod ?? 0) + 1;
        notes.push(`${fc.card.name} +1/+1 (Prowess)`);
      }
      if (nm === 'slickshot show-off') {
        fc.tempAtkMod = (fc.tempAtkMod ?? 0) + 2;
        notes.push('Slickshot +2/+0');
      }
    }
  }

  // Eidolon of the Great Revel (on EITHER side): 2 damage to caster if MV <= 3
  const mv = parseMtgManaCost(spell.stats.manaCost).cmc;
  if (mv <= 3) {
    const eidolonCount = [...field.p1, ...field.p2].filter(
      (fc) => fc.card.name.toLowerCase() === 'eidolon of the great revel',
    ).length;
    if (eidolonCount > 0) {
      lifeChanges.push({ player: caster, delta: -2 * eidolonCount });
      notes.push(`Eidolon -${2 * eidolonCount} to ${caster.toUpperCase()}`);
    }
  }

  cur = { ...cur, field };

  // Flux Channeler (noncreature) / Inexorable Tide (any spell) -> Proliferate!
  const proliferators = field[caster].filter((fc) => {
    const nm = fc.card.name.toLowerCase();
    return nm === 'inexorable tide' || (isNonCreature && nm === 'flux channeler');
  }).length;
  if (proliferators > 0) {
    const prol = applyMtgProliferate(cur, caster, proliferators);
    cur = prol.next;
    if (prol.bumped > 0) notes.push(`Proliferated (${prol.bumped})`);
  }

  // Opponent Rhystic Study / Esper Sentinel draw reminder
  if (field[opp].some((fc) => fc.card.name.toLowerCase() === 'rhystic study')) {
    oppDraw += 1;
    notes.push('Rhystic Study triggers');
  }

  return { next: cur, lifeChanges, notes, oppDraw: oppDraw > 0 ? oppDraw : undefined };
}

/**
 * Evaluates MTG Planeswalker loyalty abilities & activated permanents (Krenko Mob Boss,
 * Contagion Engine, Karn's Bastion, Gavony Township, Shalai, Walking Ballista, etc.)
 * when the player clicks ACTIVATE on a permanent.
 */
export function getMtgAbilityLabel(fc: FieldCard, state: DuelState, actor: PlayerId): string | null {
  const nm = fc.card.name.trim().toLowerCase();
  const turn = state.turnNumber ?? 1;
  if (nm === 'krenko, mob boss') {
    if (fc.tapped) return null;
    if ((fc.summonedOnTurn ?? 0) >= turn && !hasMtgKeyword(fc, 'haste', state, actor)) return null;
    return 'MAKE GOBLINS';
  }
  if (nm === 'walking ballista') {
    return (fc.counters ?? 0) > 0 ? `PING 1 (${fc.counters})` : null;
  }
  if (isMtgPlaneswalkerCard(fc.card)) {
    if (fc.usedAbilityThisTurn) return null;
    const loy = fc.loyalty ?? 4;
    if (nm.includes('teferi')) return `LOYALTY +1 (${loy})`;
    if (nm.includes('oko')) return `FOOD +2 (${loy})`;
    if (nm.includes('ajani')) return `COUNTERS +1 (${loy})`;
    if (nm.includes('vraska')) return `PROLIFERATE 0 (${loy})`;
    return `LOYALTY +1 (${loy})`;
  }
  return null;
}

export function resolveMtgPermanentAbility(
  state: DuelState,
  actor: PlayerId,
  fc: FieldCard,
): {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  drawCards?: number;
  summary: string;
  blocked?: boolean;
  blockReason?: string;
} {
  const opp = oppOf(actor);
  const nm = fc.card.name.trim().toLowerCase();
  const turn = state.turnNumber ?? 1;
  const field = {
    p1: (state.field?.p1 ?? []).map((x) => ({ ...x, card: { ...x.card } })),
    p2: (state.field?.p2 ?? []).map((x) => ({ ...x, card: { ...x.card } })),
  };
  const slot = field[actor].find((x) => x.instanceId === fc.instanceId);
  if (!slot) {
    return { next: state, lifeChanges: [], summary: 'Permanent not found.' };
  }
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];

  // Krenko, Mob Boss: {T}: Create X 1/1 red Goblin tokens where X = Goblins you control
  if (nm === 'krenko, mob boss') {
    if (slot.tapped) {
      return { next: state, lifeChanges: [], summary: 'Krenko is already tapped.', blocked: true, blockReason: 'ALREADY TAPPED' };
    }
    if ((slot.summonedOnTurn ?? 0) >= turn && !hasMtgKeyword(slot, 'haste', state, actor)) {
      return { next: state, lifeChanges: [], summary: 'Krenko has summoning sickness.', blocked: true, blockReason: 'SUMMONING SICKNESS' };
    }
    slot.tapped = true;
    const goblinCount = Math.max(
      1,
      field[actor].filter((x) => /\bgoblin\b/i.test(`${x.card.type ?? ''} ${x.card.stats.typeLine ?? ''}`)).length,
    );
    const mult = field[actor].some((x) => x.card.name.toLowerCase() === 'doubling season') ? 2 : 1;
    const toMake = Math.min(6, goblinCount * mult); // keep board snappy
    for (let i = 0; i < toMake; i++) {
      field[actor].push(
        makeMtgTokenFieldCard(actor, {
          name: 'Goblin Token',
          type: 'Creature — Goblin',
          power: 1,
          toughness: 1,
          color: '#EF4444',
          turn,
        }),
      );
    }
    const summary = `Krenko created ${toMake} Goblin token${toMake > 1 ? 's' : ''}!`;
    return { next: { ...state, field }, lifeChanges, summary };
  }

  // Walking Ballista: remove +1/+1 counter -> deal 1 damage to opponent
  if (nm === 'walking ballista') {
    if ((slot.counters ?? 0) <= 0) {
      return { next: state, lifeChanges: [], summary: 'Walking Ballista has 0 counters.', blocked: true, blockReason: 'NO +1/+1 COUNTERS' };
    }
    slot.counters = (slot.counters ?? 1) - 1;
    lifeChanges.push({ player: opp, delta: -1 });
    const summary = `Walking Ballista pinged ${opp.toUpperCase()} for 1 (${slot.counters} counters left)!`;
    return { next: { ...state, field }, lifeChanges, summary };
  }

  // Planeswalker Loyalty Ability (once per turn!)
  if (isMtgPlaneswalkerCard(slot.card)) {
    if (slot.usedAbilityThisTurn) {
      return {
        next: state,
        lifeChanges: [],
        summary: `${slot.card.name} already activated a loyalty ability this turn.`,
        blocked: true,
        blockReason: '1 LOYALTY ABILITY / TURN',
      };
    }
    slot.usedAbilityThisTurn = true;
    const curLoy = slot.loyalty ?? 4;

    if (nm.includes('teferi')) {
      slot.loyalty = curLoy + 1;
      // Untap up to 2 lands
      let untapped = 0;
      for (const p of field[actor]) {
        if (isMtgLandCard(p.card) && p.tapped && untapped < 2) {
          p.tapped = false;
          untapped += 1;
        }
      }
      return {
        next: { ...state, field },
        lifeChanges,
        drawCards: 1,
        summary: `Teferi +1 (${slot.loyalty}): Draw 1 & untap ${untapped} land${untapped === 1 ? '' : 's'}!`,
      };
    }
    if (nm.includes('oko')) {
      slot.loyalty = curLoy + 2;
      lifeChanges.push({ player: actor, delta: 3 });
      return {
        next: { ...state, field },
        lifeChanges,
        summary: `Oko +2 (${slot.loyalty}): Created Food (+3 Life)!`,
      };
    }
    if (nm.includes('ajani')) {
      slot.loyalty = curLoy + 1;
      const crea = field[actor].find((x) => isMtgCreatureCard(x.card));
      if (crea) crea.counters = (crea.counters ?? 0) + computeMtgCounterAmount(state, actor, 3, true);
      return {
        next: { ...state, field },
        lifeChanges,
        summary: `Ajani +1 (${slot.loyalty}): Distributed +3/+3 counters!`,
      };
    }
    if (nm.includes('vraska')) {
      slot.loyalty = curLoy;
      lifeChanges.push({ player: actor, delta: -1 });
      const prol = applyMtgProliferate({ ...state, field }, actor, 1);
      return {
        next: prol.next,
        lifeChanges,
        drawCards: 1,
        summary: `Vraska 0 (${slot.loyalty}): Draw 1, lose 1 life & Proliferate!`,
      };
    }
    // Generic Planeswalker +1 draw
    slot.loyalty = curLoy + 1;
    return {
      next: { ...state, field },
      lifeChanges,
      drawCards: 1,
      summary: `${slot.card.name} +1 (${slot.loyalty}): Activated loyalty ability (+1 card)!`,
    };
  }

  // Generic Mana Rock / Land tap fallback
  if (!slot.tapped && (isMtgLandCard(slot.card) || /\{t\}:.*add\s+/i.test(slot.card.effect ?? ''))) {
    slot.tapped = true;
    const gain = nm === 'sol ring' || nm === 'the great henge' ? 2 : 1;
    if (nm === 'the great henge') lifeChanges.push({ player: actor, delta: 2 });
    const manaPool = {
      p1: state.manaPool?.p1 ?? 0,
      p2: state.manaPool?.p2 ?? 0,
    };
    manaPool[actor] += gain;
    return {
      next: { ...state, field, manaPool },
      lifeChanges,
      summary: `${slot.card.name} tapped (+${gain} Mana)`,
    };
  }

  return {
    next: state,
    lifeChanges: [],
    summary: `${slot.card.name} activated.`,
  };
}
