import type { VfxKind, VfxPresetId } from '../types';

export const VFX_PRESETS: Array<{ id: VfxPresetId; label: string }> = [
  { id: 'portal-vortex', label: 'Portal Vortex' },
  { id: 'ring-burst', label: 'Ring Burst' },
  { id: 'beam-lance', label: 'Plasma Beam Lance' },
  { id: 'slash-arc', label: '3D Blade Slash' },
  { id: 'lightning-strike', label: 'Lightning Strike' },
  { id: 'shield-hex', label: 'Hex Barrier Shield' },
  { id: 'arcane-pulse', label: 'Arcane Sigil Pulse' },
  { id: 'flame-nova', label: 'Plasma Shock Nova' },
];

export function defaultVfxPresetForKind(kind: VfxKind): VfxPresetId {
  switch (kind) {
    case 'scan':
      return 'ring-burst';
    case 'summon':
      return 'portal-vortex';
    case 'attack':
      return 'beam-lance';
    case 'defend':
      return 'shield-hex';
    case 'activate':
      return 'arcane-pulse';
    case 'counter':
      return 'lightning-strike';
  }
}

export const HOLO_CARD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const HOLO_CARD_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uTint;
  uniform float uTime;
  uniform float uPulse;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);

    float scan = 0.88 + 0.12 * sin(vUv.y * 190.0 + uTime * 3.0);
    float sweep = smoothstep(0.06, 0.0, abs(fract(uTime * 0.22) - vUv.y));

    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float edge = smoothstep(0.032, 0.0, min(edgeX, edgeY));

    vec3 baseCol = tex.rgb * scan;
    vec3 rimCol = uTint * (edge * (0.95 + uPulse * 0.9) + sweep * 0.22);
    vec3 finalCol = baseCol * (1.0 + uPulse * 0.65) + rimCol;

    float alpha = clamp(max(tex.a * uOpacity, edge * 0.9), 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

/** Animated spiral portal vortex disc (used for Summon / Portal Vortex) */
export const PORTAL_VORTEX_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float swirl = sin(angle * 6.0 + r * 14.0 - uTime * 9.0) * 0.5 + 0.5;
    float rings = sin(r * 22.0 - uTime * 11.0) * 0.5 + 0.5;
    float rim = smoothstep(0.95, 0.52, r) * smoothstep(0.08, 0.32, r);
    float core = smoothstep(0.32, 0.0, r) * (1.0 - uProgress * 0.45);

    float intensity = rim * (0.35 + swirl * 0.45 + rings * 0.25) + core * 0.9;
    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), core * 0.65);
    gl_FragColor = vec4(col * intensity, clamp(intensity * uOpacity, 0.0, 1.0));
  }
`;

/** Radial shockwave / arcane ripple shader (used for Flame Nova & Arcane Pulse) */
export const PLASMA_WAVE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float front = uProgress * 0.96;
    float wave = exp(-pow((r - front) * 9.5, 2.0));
    float ripple = sin((r - front) * 32.0 - uTime * 12.0) * 0.5 + 0.5;
    float angle = atan(p.y, p.x);
    float flares = 0.72 + 0.28 * sin(angle * 10.0 + uTime * 6.0);

    float intensity = wave * flares * (0.65 + ripple * 0.45);
    vec3 col = mix(uColor, vec3(1.0, 0.96, 0.85), wave * 0.5);
    gl_FragColor = vec4(col * intensity * 1.4, clamp(intensity * uOpacity, 0.0, 1.0));
  }
`;

/** Core-bright plasma lance shader for streaking attack beams */
export const ENERGY_LANCE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float core = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
    float streak = 0.65 + 0.35 * sin(vUv.y * 28.0 - uTime * 22.0);
    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), core * 0.7);
    gl_FragColor = vec4(col * (0.8 + core * 0.8) * streak, clamp(uOpacity * (0.3 + core * 0.9), 0.0, 1.0));
  }
`;
