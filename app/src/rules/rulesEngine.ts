import type {
  ActiveCard,
  CardMechanics,
  DuelState,
  GameConfig,
  MatchLogEntry,
  ParsedAttackOption,
  PlayerId,
  TurnStep,
} from '../types';

let logIdSeq = 1;
let promptIdSeq = 1;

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
        dealer === actor
          ? cardName
          : (state.activeCard[dealer]?.name ?? cardName);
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

function toNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const m = val.match(/-?\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

function opponentOf(p: PlayerId): PlayerId {
  return p === 'p1' ? 'p2' : 'p1';
}

const KEYWORD_PATTERNS: Array<[string, RegExp]> = [
  ['Flying', /\bflying\b/i],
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
  const typeText = (card.type ?? '').toLowerCase();
  const effectText = card.effect ?? '';
  const lowerEff = effectText.toLowerCase();

  let cardClass: CardMechanics['cardClass'] = 'custom';
  if (gameId === 'yugioh') {
    if (typeText.includes('trap')) cardClass = 'trap';
    else if (typeText.includes('spell')) cardClass = 'spell';
    else cardClass = 'monster';
  } else if (gameId === 'mtg') {
    if (typeText.includes('instant') || typeText.includes('sorcery')) cardClass = 'instant';
    else cardClass = 'creature';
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
    const atkStat = String(card.stats.attack ?? '');
    const m = atkStat.match(/^(.+?)\s*\((\d+)\+?\)/);
    if (m) attacks.push({ name: m[1].trim(), damage: Number(m[2]) });
    const re = /([A-Z][A-Za-z0-9 '\-]{2,28})\s*\((\d+)\+?\)(?::\s*([^|]+))?/g;
    let found: RegExpExecArray | null;
    while ((found = re.exec(effectText)) !== null) {
      const nm = found[1].trim();
      if (!attacks.some((a) => a.name.toLowerCase() === nm.toLowerCase())) {
        attacks.push({ name: nm, damage: Number(found[2]), text: found[3]?.trim() });
      }
    }
  } else if (gameId === 'yugioh') {
    const atk = toNumber(card.stats.atk);
    if (atk !== null && cardClass === 'monster') attacks.push({ name: 'Attack', damage: atk });
  } else if (gameId === 'mtg') {
    const pwr = toNumber(card.stats.power);
    if (pwr !== null) attacks.push({ name: 'Combat Strike', damage: pwr });
    const dmgMatch = effectText.match(/deals?\s+(\d+)\s+damage/i);
    if (dmgMatch && !attacks.some((a) => a.damage === Number(dmgMatch[1]))) {
      attacks.push({ name: card.name, damage: Number(dmgMatch[1]), text: effectText });
    }
  } else if (gameId === 'custom') {
    const first = toNumber(card.stats.power ?? card.stats.atk ?? Object.values(card.stats)[0]);
    if (first !== null) attacks.push({ name: 'Strike', damage: first });
  }

  return { cardClass, keywords, triggers, attacks };
}

export function resolveSummonRule(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
  card: ActiveCard,
): { next: DuelState; summary: string } {
  const placed: ActiveCard = {
    ...card,
    position: card.position ?? 'attack',
    tapped: false,
    damageTaken: 0,
    usedEffectThisTurn: false,
  };
  const mech = extractCardMechanics(game.id, placed);
  const summary =
    mech.cardClass === 'trap'
      ? `${actor.toUpperCase()} set ${placed.name} (reaction ready)`
      : `${actor.toUpperCase()} played ${placed.name}`;

  const prompt =
    mech.triggers.length > 0
      ? {
          id: promptIdSeq++,
          title: `${placed.name} — ${mech.triggers[0]}`,
          detail: placed.effect ? placed.effect.slice(0, 140) : 'Check card trigger conditions.',
          suggestedAction: mech.cardClass === 'trap' ? ('counter' as const) : ('activate' as const),
        }
      : null;

  const next: DuelState = {
    ...state,
    phase: 'SUMMONED',
    step: state.step === 'DRAW' ? 'MAIN' : state.step,
    cardsPlayed: [
      ...(state.cardsPlayed ?? []),
      { player: actor, name: placed.name, gameId: game.id },
    ],
    activeCard: { ...state.activeCard, [actor]: placed },
    actionLog: pushLog(state, actor, summary),
    activePrompt: prompt,
    lastEvent: summary,
  };
  return { next, summary };
}

export interface RuleResolution {
  next: DuelState;
  lifeChanges: Array<{ player: PlayerId; delta: number }>;
  summary: string;
}

export function resolveAttackRule(
  state: DuelState,
  game: GameConfig,
  attacker: PlayerId,
  attackIndex = 0,
): RuleResolution {
  const defender = opponentOf(attacker);
  const atkCard = state.activeCard[attacker];
  const defCard = state.activeCard[defender];
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const nextActive: Record<PlayerId, ActiveCard | null> = { ...state.activeCard };
  const nextGrave: Record<PlayerId, ActiveCard[]> = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };

  if (!atkCard) {
    const summary = `${attacker.toUpperCase()} declared an attack (no active card)`;
    return {
      next: { ...state, phase: 'ATTACKING', step: 'BATTLE', actionLog: pushLog(state, attacker, summary), lastEvent: summary },
      lifeChanges,
      summary,
    };
  }

  const atkMech = extractCardMechanics(game.id, atkCard);
  const defMech = defCard ? extractCardMechanics(game.id, defCard) : null;
  let summary = `${attacker.toUpperCase()} attacks with ${atkCard.name}`;
  let prompt = state.activePrompt;

  // Trap reaction reminder (e.g., Mirror Force)
  if (defCard && defMech?.cardClass === 'trap') {
    prompt = {
      id: promptIdSeq++,
      title: `TRIGGER READY: ${defCard.name}`,
      detail: defCard.effect ?? 'Opponent trap card can respond to this attack.',
      suggestedAction: 'counter',
    };
  }

  if (game.id === 'yugioh') {
    if (atkCard.position === 'defense') {
      summary = `${atkCard.name} is in DEF position — switch to ATK first.`;
      return {
        next: { ...state, actionLog: pushLog(state, attacker, summary), lastEvent: summary },
        lifeChanges,
        summary,
      };
    }
    const atk = toNumber(atkCard.stats.atk) ?? 0;
    if (!defCard || defMech?.cardClass === 'trap' || defMech?.cardClass === 'spell') {
      lifeChanges.push({ player: defender, delta: -atk });
      summary = `${atkCard.name} attacks directly! ${defender.toUpperCase()} -${atk} LP.`;
    } else if ((defCard.position ?? 'attack') === 'attack') {
      const defAtk = toNumber(defCard.stats.atk) ?? 0;
      if (atk > defAtk) {
        const diff = atk - defAtk;
        lifeChanges.push({ player: defender, delta: -diff });
        nextGrave[defender].unshift(defCard);
        nextActive[defender] = null;
        summary = `${atkCard.name} (${atk}) destroys ${defCard.name} (${defAtk})! ${defender.toUpperCase()} -${diff} LP.`;
      } else if (atk < defAtk) {
        const diff = defAtk - atk;
        lifeChanges.push({ player: attacker, delta: -diff });
        nextGrave[attacker].unshift(atkCard);
        nextActive[attacker] = null;
        summary = `${defCard.name} (${defAtk}) wins! ${atkCard.name} destroyed, ${attacker.toUpperCase()} -${diff} LP.`;
      } else {
        nextGrave[attacker].unshift(atkCard);
        nextGrave[defender].unshift(defCard);
        nextActive[attacker] = null;
        nextActive[defender] = null;
        summary = `Double KO! ${atkCard.name} and ${defCard.name} (${atk} ATK) both destroyed.`;
      }
    } else {
      const defDef = toNumber(defCard.stats.def) ?? 0;
      if (atk > defDef) {
        nextGrave[defender].unshift(defCard);
        nextActive[defender] = null;
        if (atkMech.keywords.includes('Piercing')) {
          const diff = atk - defDef;
          lifeChanges.push({ player: defender, delta: -diff });
          summary = `Piercing! ${atkCard.name} shatters ${defCard.name} (DEF ${defDef}) — ${defender.toUpperCase()} -${diff} LP.`;
        } else {
          summary = `${atkCard.name} destroys ${defCard.name} in Defense (DEF ${defDef}).`;
        }
      } else if (atk < defDef) {
        const diff = defDef - atk;
        lifeChanges.push({ player: attacker, delta: -diff });
        summary = `Blocked by ${defCard.name} (DEF ${defDef})! ${attacker.toUpperCase()} takes -${diff} LP recoil.`;
      } else {
        summary = `Stalemate: ${atkCard.name} (${atk}) vs ${defCard.name} (DEF ${defDef}).`;
      }
    }
  } else if (game.id === 'mtg') {
    const pwr = toNumber(atkCard.stats.power) ?? 0;
    const tgh = toNumber(atkCard.stats.toughness) ?? 1;
    nextActive[attacker] = { ...atkCard, tapped: true };
    const hasLifelink = atkMech.keywords.includes('Lifelink');
    const hasTrample = atkMech.keywords.includes('Trample');
    const hasDeathtouch = atkMech.keywords.includes('Deathtouch');

    if (!defCard || defCard.position !== 'defense') {
      if (pwr > 0) {
        lifeChanges.push({ player: defender, delta: -pwr });
        if (hasLifelink) lifeChanges.push({ player: attacker, delta: pwr });
        summary = `${atkCard.name} hits unblocked for ${pwr}${hasLifelink ? ' (Lifelink)' : ''}!`;
      }
    } else {
      const blkPwr = toNumber(defCard.stats.power) ?? 0;
      const blkTgh = toNumber(defCard.stats.toughness) ?? 1;
      const defLethal = hasDeathtouch ? pwr > 0 : pwr >= blkTgh;
      const atkLethal = defMech?.keywords.includes('Deathtouch') ? blkPwr > 0 : blkPwr >= tgh;
      if (defLethal) {
        nextGrave[defender].unshift(defCard);
        nextActive[defender] = null;
      }
      if (atkLethal) {
        nextGrave[attacker].unshift(atkCard);
        nextActive[attacker] = null;
      }
      const trampleDmg = hasTrample && pwr > blkTgh ? pwr - blkTgh : 0;
      if (trampleDmg > 0) lifeChanges.push({ player: defender, delta: -trampleDmg });
      if (hasLifelink && pwr > 0) lifeChanges.push({ player: attacker, delta: pwr });
      summary = `${atkCard.name} (${pwr}/${tgh}) blocked by ${defCard.name} (${blkPwr}/${blkTgh})${trampleDmg ? ` — Trample ${trampleDmg}!` : ''}`;
    }
  } else if (game.id === 'pokemon') {
    const move = atkMech.attacks[attackIndex] ?? atkMech.attacks[0];
    const dmg = move?.damage ?? 0;
    if (!defCard) {
      summary = `${atkCard.name} uses ${move?.name ?? 'Attack'} (${dmg} dmg) — no defending Pokémon.`;
    } else {
      const hp = toNumber(defCard.stats.hp) ?? 60;
      const taken = (defCard.damageTaken ?? 0) + dmg;
      if (taken >= hp) {
        nextGrave[defender].unshift(defCard);
        nextActive[defender] = null;
        lifeChanges.push({ player: attacker, delta: -1 });
        summary = `KO! ${atkCard.name} uses ${move?.name ?? 'Attack'} (${dmg}) — ${defCard.name} knocked out (-1 Prize)!`;
      } else {
        nextActive[defender] = { ...defCard, damageTaken: taken };
        summary = `${atkCard.name} uses ${move?.name ?? 'Attack'} (${dmg} dmg) — ${defCard.name} at ${taken}/${hp} dmg.`;
      }
    }
  } else if (game.id === 'playing-cards') {
    const aVal = toNumber(atkCard.stats.value) ?? 0;
    const dVal = defCard ? toNumber(defCard.stats.value) ?? 0 : 0;
    if (!defCard) {
      summary = `${attacker.toUpperCase()} reveals ${atkCard.name} (${aVal}).`;
    } else if (aVal > dVal) {
      lifeChanges.push({ player: attacker, delta: 1 });
      summary = `${atkCard.name} (${aVal}) beats ${defCard.name} (${dVal}) — ${attacker.toUpperCase()} +1!`;
    } else if (dVal > aVal) {
      lifeChanges.push({ player: defender, delta: 1 });
      summary = `${defCard.name} (${dVal}) beats ${atkCard.name} (${aVal}) — ${defender.toUpperCase()} +1!`;
    } else {
      summary = `TIE / WAR! ${atkCard.name} vs ${defCard.name} (${aVal}).`;
    }
  } else {
    const dmg = atkMech.attacks[attackIndex]?.damage ?? 0;
    if (dmg > 0) lifeChanges.push({ player: defender, delta: -dmg });
    summary = `${atkCard.name} attacks for ${dmg} damage!`;
  }

  const telemetry = applyDamageTelemetry(state, attacker, atkCard.name, lifeChanges);

  return {
    next: {
      ...state,
      phase: 'ATTACKING',
      step: 'BATTLE',
      damageDealt: telemetry.damageDealt,
      biggestHit: telemetry.biggestHit,
      activeCard: nextActive,
      graveyard: nextGrave,
      actionLog: pushLog(state, attacker, summary),
      activePrompt: prompt,
      lastEvent: summary,
    },
    lifeChanges,
    summary,
  };
}

export function resolveDefendToggle(
  state: DuelState,
  game: GameConfig,
  actor: PlayerId,
): { next: DuelState; summary: string } {
  const card = state.activeCard[actor];
  if (!card) {
    const summary = `${actor.toUpperCase()} braces for defense.`;
    return {
      next: { ...state, phase: 'ACTIVATED', actionLog: pushLog(state, actor, summary), lastEvent: summary },
      summary,
    };
  }
  const nextPos = (card.position ?? 'attack') === 'attack' ? 'defense' : 'attack';
  const label = game.id === 'mtg' ? (nextPos === 'defense' ? 'BLOCKING' : 'READY') : nextPos.toUpperCase();
  const summary = `${card.name} -> ${label} position`;
  return {
    next: {
      ...state,
      phase: 'ACTIVATED',
      activeCard: {
        ...state.activeCard,
        [actor]: { ...card, position: nextPos },
      },
      actionLog: pushLog(state, actor, summary),
      lastEvent: summary,
    },
    summary,
  };
}

export function resolveActivateEffect(
  state: DuelState,
  _game: GameConfig,
  actor: PlayerId,
): RuleResolution {
  const defender = opponentOf(actor);
  const card = state.activeCard[actor];
  const lifeChanges: Array<{ player: PlayerId; delta: number }> = [];
  const nextActive: Record<PlayerId, ActiveCard | null> = { ...state.activeCard };
  const nextGrave: Record<PlayerId, ActiveCard[]> = {
    p1: [...(state.graveyard?.p1 ?? [])],
    p2: [...(state.graveyard?.p2 ?? [])],
  };

  if (!card) {
    const summary = `${actor.toUpperCase()} triggered an effect.`;
    return {
      next: { ...state, phase: 'ACTIVATED', actionLog: pushLog(state, actor, summary), lastEvent: summary },
      lifeChanges,
      summary,
    };
  }

  const eff = card.effect ?? '';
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
  if (/destroy all.*attack position/i.test(eff) && state.activeCard[defender]?.position !== 'defense') {
    const target = state.activeCard[defender];
    if (target) {
      nextGrave[defender].unshift(target);
      nextActive[defender] = null;
      notes.push(`destroyed ${target.name}`);
    }
  }

  nextActive[actor] = { ...card, usedEffectThisTurn: true };
  const summary =
    notes.length > 0
      ? `${card.name} activated (${notes.join(', ')})`
      : `${card.name} activated!`;

  const telemetry = applyDamageTelemetry(state, actor, card.name, lifeChanges);

  return {
    next: {
      ...state,
      phase: 'ACTIVATED',
      damageDealt: telemetry.damageDealt,
      biggestHit: telemetry.biggestHit,
      activeCard: nextActive,
      graveyard: nextGrave,
      actionLog: pushLog(state, actor, summary),
      activePrompt: null,
      lastEvent: summary,
    },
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

  const nextTurn = opponentOf(state.turn);
  const nextNum = (state.turnNumber ?? 1) + 1;
  const resetCard = (c: ActiveCard | null): ActiveCard | null =>
    c ? { ...c, tapped: false, usedEffectThisTurn: false } : null;
  const summary = `TURN ${nextNum} -> ${nextTurn.toUpperCase()}`;
  return {
    ...state,
    turn: nextTurn,
    turnNumber: nextNum,
    step: 'DRAW',
    phase: 'IDLE',
    activeCard: {
      ...state.activeCard,
      [nextTurn]: resetCard(state.activeCard[nextTurn]),
    },
    actionLog: pushLog(state, nextTurn, summary),
    activePrompt: null,
    lastEvent: summary,
  };
}
