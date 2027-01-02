import type { ActiveCard, DuelState, FieldCard, PlayerId } from '../types.ts';
import type { TargetCandidate, TargetRequest } from './mtgMechanics.ts';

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

export function getHomebrewCardCost(card: ActiveCard): number {
  const c = toNum(card.stats.cost ?? card.stats.energy);
  return c !== null ? Math.max(0, c) : 0;
}

export function getHomebrewTurnEnergy(turnNumber: number): number {
  return Math.min(10, Math.max(2, turnNumber + 1));
}

export function isHomebrewCounterCard(card: ActiveCard): boolean {
  const t = (card.type ?? '').toLowerCase();
  if (/\b(creature|unit|monster)\b/.test(t)) return false;
  const nm = card.name.trim().toLowerCase();
  return t.includes('counter') || nm === 'mirror ward' || nm === 'gravity well';
}

export function isHomebrewPureSpellCard(card: ActiveCard): boolean {
  const t = (card.type ?? '').toLowerCase();
  if (isHomebrewCounterCard(card)) return false;
  return /\b(spell|action|instant|sorcery)\b/.test(t);
}

export function hasHomebrewRush(card: ActiveCard): boolean {
  const nm = card.name.trim().toLowerCase();
  return nm === 'pulse striker' || /strikes immediately|haste|rush/i.test(card.effect ?? '');
}

export function hasHomebrewTaunt(fc: FieldCard): boolean {
  if (fc.faceDown || fc.zone === 'spell-trap') return false;
  const nm = fc.card.name.trim().toLowerCase();
  return nm === 'iron bastion' || /must attack .* before targeting|taunt/i.test(fc.card.effect ?? '');
}

export function getHomebrewDynamicPowerBonus(fc: FieldCard, state?: DuelState): number {
  if (!state) return 0;
  const nm = fc.card.name.trim().toLowerCase();
  if (nm === 'neon kitsune') {
    const owner: PlayerId | null =
      (state.field?.p1 ?? []).some((x) => x.instanceId === fc.instanceId)
        ? 'p1'
        : (state.field?.p2 ?? []).some((x) => x.instanceId === fc.instanceId)
          ? 'p2'
          : null;
    if (!owner) return 0;
    const otherUnit = (state.field?.[owner] ?? []).some(
      (x) => x.instanceId !== fc.instanceId && x.zone !== 'spell-trap' && !x.faceDown,
    );
    return otherUnit ? 10 : 0;
  }
  return 0;
}

/**
 * Checks whether a Homebrew Spell requires an interactive target pick
 * (Overclock Surge, Phase Shift, Core Overdrive).
 */
export function getHomebrewSpellTargetRequest(
  card: ActiveCard,
  state: DuelState,
  actor: PlayerId,
): TargetRequest | null {
  const opp = oppOf(actor);
  const nm = card.name.trim().toLowerCase();
  const myUnits = (state.field?.[actor] ?? []).filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);
  const oppUnits = (state.field?.[opp] ?? []).filter((fc) => fc.zone !== 'spell-trap' && !fc.faceDown);

  if (nm === 'overclock surge') {
    if (myUnits.length >= 2) {
      return {
        title: 'OVERCLOCK SURGE (+25 PWR) · PICK ALLY',
        subtitle: 'Boost one of your units by +25 Power until end of turn:',
        candidates: myUnits.map((fc): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: actor,
          instanceId: fc.instanceId,
          label: fc.card.name,
          sublabel: `PWR ${(toNum(fc.card.stats.power) ?? 0) + (fc.atkMod ?? 0) + (fc.tempAtkMod ?? 0)} → +25`,
          tone: 'buff',
        })),
      };
    }
  }

  if (nm === 'phase shift') {
    if (myUnits.length >= 2) {
      return {
        title: 'PHASE SHIFT · PROTECT ALLY + DRAW 1',
        subtitle: 'Choose a unit to protect from destruction this turn:',
        candidates: myUnits.map((fc): TargetCandidate => ({
          id: `field:${fc.instanceId}`,
          kind: 'field',
          owner: actor,
          instanceId: fc.instanceId,
          label: fc.card.name,
          sublabel: `PWR ${fc.card.stats.power ?? 0} / SHD ${fc.card.stats.shield ?? 0} · Shielded`,
          tone: 'buff',
        })),
      };
    }
  }

  if (nm === 'core overdrive') {
    if (oppUnits.length > 0) {
      return {
        title: 'CORE OVERDRIVE (30 DMG) · PICK TARGET',
        subtitle: 'Deal 30 direct damage to Opponent HP or shatter an enemy unit:',
        candidates: [
          {
            id: `player:${opp}`,
            kind: 'player',
            owner: opp,
            label: `OPPONENT (${state.life[opp]} HP)`,
            sublabel: `Deal 30 direct damage → ${Math.max(0, state.life[opp] - 30)} HP`,
            tone: 'danger',
          },
          ...oppUnits.map((fc): TargetCandidate => {
            const shd = toNum(fc.card.stats.shield) ?? 20;
            return {
              id: `field:${fc.instanceId}`,
              kind: 'field',
              owner: opp,
              instanceId: fc.instanceId,
              label: fc.card.name,
              sublabel: `PWR ${fc.card.stats.power ?? 0} / SHD ${shd} · ${30 >= shd ? 'DESTROYS UNIT' : '30 DMG'}`,
              tone: 'danger',
            };
          }),
        ],
      };
    }
  }

  return null;
}

/**
 * Applies Aegis Golem damage absorption (absorbs first 20 damage dealt to its controller each turn!).
 */
export function applyHomebrewDamageAbsorption(
  state: DuelState,
  targetPlayer: PlayerId,
  rawDamage: number,
): { finalDamage: number; absorbed: number; nextAbsorbedTotal: number } {
  if (rawDamage <= 0) return { finalDamage: 0, absorbed: 0, nextAbsorbedTotal: state.damageAbsorbedThisTurn?.[targetPlayer] ?? 0 };
  const hasAegis = (state.field?.[targetPlayer] ?? []).some(
    (fc) => !fc.faceDown && fc.zone !== 'spell-trap' && fc.card.name.trim().toLowerCase() === 'aegis golem',
  );
  if (!hasAegis) {
    return { finalDamage: rawDamage, absorbed: 0, nextAbsorbedTotal: state.damageAbsorbedThisTurn?.[targetPlayer] ?? 0 };
  }
  const already = state.damageAbsorbedThisTurn?.[targetPlayer] ?? 0;
  const remainingShield = Math.max(0, 20 - already);
  const absorbed = Math.min(rawDamage, remainingShield);
  return {
    finalDamage: rawDamage - absorbed,
    absorbed,
    nextAbsorbedTotal: already + absorbed,
  };
}
