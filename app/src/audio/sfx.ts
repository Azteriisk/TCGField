import { isStoredAssetUrl, resolveAssetUrl } from '../library/assetStore';
import type { ActionEffectOverride, SfxPresetId, VfxKind } from '../types';

/**
 * Procedural Web Audio synthesizer for tactile tabletop feedback & per-action VFX presets.
 * Zero external audio assets required; custom audio URLs override cleanly when provided.
 */

export const SFX_PRESETS: Array<{ id: SfxPresetId; label: string }> = [
  { id: 'synth-chime', label: 'Synth Chime' },
  { id: 'portal-whoosh', label: 'Portal Whoosh' },
  { id: 'laser-beam', label: 'Laser Beam' },
  { id: 'blade-slash', label: 'Blade Slash' },
  { id: 'thunder-crack', label: 'Thunder Crack' },
  { id: 'shield-bell', label: 'Shield Bell' },
  { id: 'arcane-activate', label: 'Arcane Activate' },
  { id: 'heavy-impact', label: 'Heavy Impact' },
  { id: 'shutter-click', label: 'Camera Shutter' },
];

export function defaultSfxForKind(kind: VfxKind): SfxPresetId {
  switch (kind) {
    case 'scan':
      return 'shutter-click';
    case 'summon':
      return 'portal-whoosh';
    case 'attack':
      return 'laser-beam';
    case 'defend':
      return 'shield-bell';
    case 'activate':
      return 'arcane-activate';
    case 'counter':
      return 'thunder-crack';
  }
}

let audioCtx: AudioContext | null = null;
let sfxEnabled = true;

try {
  sfxEnabled = localStorage.getItem('tcgfield.sfx') !== '0';
} catch {
  // Ignore storage restrictions
}

function getCtx(): AudioContext | null {
  if (!sfxEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
  try {
    localStorage.setItem('tcgfield.sfx', enabled ? '1' : '0');
  } catch {
    // Ignore storage restrictions
  }
  if (enabled) playKeyClick();
}

function noiseBurst(ctx: AudioContext, durationS: number, freqHz: number, q: number, gainPeak: number): void {
  const sampleRate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sampleRate * durationS));
  const buffer = ctx.createBuffer(1, len, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freqHz;
  filter.Q.value = q;

  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(gainPeak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationS);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

/** Crisp 12 ms MX-switch mechanical click */
export function playKeyClick(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  noiseBurst(ctx, 0.014, 2900, 1.4, 0.09);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(90, now + 0.018);

  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.022);
}

export function playLifeTick(positive: boolean): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(positive ? 640 : 320, now);
  osc.frequency.exponentialRampToValueAtTime(positive ? 780 : 230, now + 0.05);

  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}

export function playSfxPreset(preset: SfxPresetId): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  switch (preset) {
    case 'synth-chime': {
      for (const n of [
        { f: 523.25, t: 0, d: 0.24, g: 0.09 },
        { f: 783.99, t: 0.08, d: 0.34, g: 0.08 },
        { f: 1046.5, t: 0.16, d: 0.42, g: 0.05 },
      ]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.0001, now + n.t);
        gain.gain.linearRampToValueAtTime(n.g, now + n.t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      }
      return;
    }
    case 'portal-whoosh': {
      noiseBurst(ctx, 0.42, 420, 0.8, 0.12);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.28);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.46);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
      return;
    }
    case 'laser-beam': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.28);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.28);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }
    case 'blade-slash': {
      noiseBurst(ctx, 0.16, 2200, 1.3, 0.18);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
      return;
    }
    case 'thunder-crack': {
      noiseBurst(ctx, 0.48, 680, 0.5, 0.22);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.45);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
      return;
    }
    case 'shield-bell': {
      for (const [freq, peak] of [
        [880, 0.08],
        [1320, 0.06],
      ]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(peak, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.44);
      }
      return;
    }
    case 'arcane-activate': {
      for (const [i, freq] of [392, 587.33, 783.99, 1174.66].entries()) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.075, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      }
      return;
    }
    case 'heavy-impact': {
      noiseBurst(ctx, 0.22, 340, 0.6, 0.2);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.34);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
      return;
    }
    case 'shutter-click': {
      noiseBurst(ctx, 0.018, 3400, 1.8, 0.12);
      window.setTimeout(() => {
        const c = getCtx();
        if (c) noiseBurst(c, 0.016, 2600, 1.5, 0.1);
      }, 65);
    }
  }
}

export function playActionSfx(kind: VfxKind, override?: ActionEffectOverride): void {
  if (!sfxEnabled) return;
  const rawUrl = override?.customAudioUrl?.trim();
  if (rawUrl) {
    const playResolved = (resolved: string | null) => {
      if (!resolved) {
        playSfxPreset(override?.sfx ?? defaultSfxForKind(kind));
        return;
      }
      try {
        const audio = new Audio(resolved);
        audio.volume = 0.85;
        void audio.play().catch(() => {
          playSfxPreset(override?.sfx ?? defaultSfxForKind(kind));
        });
      } catch {
        playSfxPreset(override?.sfx ?? defaultSfxForKind(kind));
      }
    };

    if (isStoredAssetUrl(rawUrl)) {
      void resolveAssetUrl(rawUrl).then(playResolved);
      return;
    }
    playResolved(rawUrl);
    return;
  }
  playSfxPreset(override?.sfx ?? defaultSfxForKind(kind));
}

// Convenience aliases for existing call sites
export const playSummon = () => playSfxPreset('synth-chime');
export const playAttack = () => playSfxPreset('heavy-impact');
export const playCounter = () => playSfxPreset('shield-bell');
export const playScanShutter = () => playSfxPreset('shutter-click');

/** Ultra-crisp 8 ms mechanical EC11 rotary encoder detent click */
export function playDialTick(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  noiseBurst(ctx, 0.008, 3600, 2.2, 0.065);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(2400, now);
  osc.frequency.exponentialRampToValueAtTime(1100, now + 0.009);
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.014);
}

/** Soft airy swoosh for 180° 3D card flips */
export function playCardFlip(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const durationS = 0.13;
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationS));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.4;
  const now = ctx.currentTime;
  filter.frequency.setValueAtTime(520, now);
  filter.frequency.exponentialRampToValueAtTime(1650, now + 0.055);
  filter.frequency.exponentialRampToValueAtTime(700, now + durationS);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationS);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

/** Bright metallic clink + shimmer overtone for coin flips & dice rolls */
export function playCoinSpin(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  for (const [freq, peak, dur] of [
    [1850, 0.085, 0.24],
    [2780, 0.055, 0.34],
    [4120, 0.028, 0.22],
  ] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}

/** Dramatic low-mid dual-tone lock-on when opening Side-by-Side 3D Duel Clash Preview */
export function playClashLock(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  for (const [start, freq, type] of [
    [0, 220, 'sawtooth'],
    [0.06, 330, 'triangle'],
  ] as const) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, now + start);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.linearRampToValueAtTime(0.085, now + start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.14);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + 0.16);
  }
}

/** Clean rising triad fanfare when entering Post-Match Victory screen */
export function playVictoryFanfare(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  for (const n of [
    { f: 523.25, t: 0.0, d: 0.24, g: 0.085 },
    { f: 659.25, t: 0.09, d: 0.28, g: 0.085 },
    { f: 783.99, t: 0.18, d: 0.36, g: 0.09 },
    { f: 1046.5, t: 0.28, d: 0.62, g: 0.095 },
  ]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.f, now + n.t);
    gain.gain.setValueAtTime(0.0001, now + n.t);
    gain.gain.linearRampToValueAtTime(n.g, now + n.t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.t);
    osc.stop(now + n.t + n.d + 0.03);
  }
}

/** Subtle low-time warning blip (< 15 s remaining on active timer) */
export function playTimerTick(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(980, now);
  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.042);
}

/** Crisp 12 ms Duel-Disk digit tick while 3D LP rolls up/down */
export function playLpRollTick(positive: boolean): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(positive ? 1180 : 760, now);
  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.015);
}
