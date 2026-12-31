import type { ActionEffectOverride, ActiveCard, VfxKind } from '../types';

interface SignatureRule {
  match: string[];
  effects: Partial<Record<VfxKind, ActionEffectOverride>>;
}

const SIGNATURE_RULES: SignatureRule[] = [
  {
    match: ['dark magician'],
    effects: {
      attack: { vfx: 'beam-lance', color: '#A855F7', sfx: 'laser-beam' },
      summon: { vfx: 'portal-vortex', color: '#A855F7', sfx: 'portal-whoosh' },
    },
  },
  {
    match: ['blue-eyes'],
    effects: {
      attack: { vfx: 'lightning-strike', color: '#38BDF8', sfx: 'thunder-crack' },
      summon: { vfx: 'ring-burst', color: '#38BDF8', sfx: 'synth-chime' },
    },
  },
  {
    match: ['red-eyes'],
    effects: {
      attack: { vfx: 'flame-nova', color: '#FF5422', sfx: 'heavy-impact' },
      summon: { vfx: 'portal-vortex', color: '#FF5422', sfx: 'portal-whoosh' },
    },
  },
  {
    match: ['mirror force'],
    effects: {
      counter: { vfx: 'shield-hex', color: '#E5A93B', sfx: 'shield-bell' },
      activate: { vfx: 'shield-hex', color: '#E5A93B', sfx: 'shield-bell' },
    },
  },
  {
    match: ['exodia', 'obelisk', 'slifer', 'winged dragon of ra'],
    effects: {
      attack: { vfx: 'lightning-strike', color: '#F5C542', sfx: 'thunder-crack' },
      summon: { vfx: 'flame-nova', color: '#F5C542', sfx: 'heavy-impact' },
    },
  },
  {
    match: ['lightning bolt', 'pikachu'],
    effects: {
      attack: { vfx: 'lightning-strike', color: '#FACC15', sfx: 'thunder-crack' },
      activate: { vfx: 'lightning-strike', color: '#FACC15', sfx: 'thunder-crack' },
    },
  },
  {
    match: ['fireball', 'charizard'],
    effects: {
      attack: { vfx: 'flame-nova', color: '#FF5422', sfx: 'heavy-impact' },
      activate: { vfx: 'flame-nova', color: '#FF5422', sfx: 'heavy-impact' },
    },
  },
  {
    match: ['counterspell'],
    effects: {
      counter: { vfx: 'shield-hex', color: '#38BDF8', sfx: 'shield-bell' },
      activate: { vfx: 'shield-hex', color: '#38BDF8', sfx: 'shield-bell' },
    },
  },
  {
    match: ['blastoise'],
    effects: {
      attack: { vfx: 'arcane-pulse', color: '#38BDF8', sfx: 'laser-beam' },
    },
  },
  {
    match: ['dark hole', 'raigeki'],
    effects: {
      activate: { vfx: 'lightning-strike', color: '#A855F7', sfx: 'thunder-crack' },
    },
  },
];

/**
 * Returns curated iconic 3D VFX / color / SFX overrides for well-known cards.
 * User-defined `card.effects?.[kind]` always takes higher priority.
 */
export function getSignatureEffect(
  card: ActiveCard | null | undefined,
  kind: VfxKind,
): ActionEffectOverride | null {
  if (!card?.name) return null;
  const lower = card.name.toLowerCase();
  for (const rule of SIGNATURE_RULES) {
    if (rule.match.some((kw) => lower.includes(kw))) {
      return rule.effects[kind] ?? null;
    }
  }
  return null;
}
