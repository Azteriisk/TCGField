import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { playLpRollTick } from '../audio/sfx';
import {
  DEFAULT_PLAYING_CARD_THEME,
  isLightHex,
  resolvePlayingCardSuitInk,
  type PlayingCardTheme,
} from '../games/playingCardTheme';
import { resolveAssetUrl } from '../library/assetStore';
import type {
  ActiveCard,
  CardPosition,
  CardVisualTier,
  DuelPhase,
  GameConfig,
  MirrorMode,
  Model3DConfig,
  PlayerId,
  UtilityRollEvent,
  VfxEvent,
  VfxKind,
  VfxPresetId,
} from '../types';
import {
  ENERGY_LANCE_FRAG,
  HOLO_CARD_VERT,
  PLASMA_WAVE_FRAG,
  PORTAL_VORTEX_FRAG,
  defaultVfxPresetForKind,
} from './vfxShaders';

export type HudParallaxMode = 'track' | 'fixed' | 'flat';

export interface ClashVisualSpec {
  oppCard: ActiveCard;
  oppFaceDown?: boolean;
  oppPosition?: CardPosition;
  outcomeLabel: string;
  outcomeTone: 'win' | 'loss' | 'even';
}

export interface HoloMenuVisual {
  eyebrow: string;
  title: string;
  subtitle?: string;
  icon: 'local' | 'online' | 'library' | 'settings' | 'game' | 'ready' | 'victory' | 'nfc' | 'scan' | 'vfx';
  accentHex: string;
  index: number;
  total: number;
  badges?: Array<{ label: string; color?: string }>;
  footerHint: string;
}

export interface HoloHudData {
  youLife: number;
  youDelta?: number | null;
  youTag?: string;
  youTagColor?: string;
  youTurn: boolean;
  oppLife: number;
  oppDelta?: number | null;
  oppTag?: string;
  oppTagColor?: string;
  oppTurn: boolean;
  lifeLabel?: string;
  maxLife?: number;
  lowerIsBetter?: boolean;
  bannerText?: string;
  bannerColor?: string;
  accentHex: string;
}

export interface HeroDragFeedback {
  dy: number;
  mode: 'none' | 'attack' | 'blocked' | 'utility';
}

export interface FieldPipSpec {
  active: boolean;
  faceDown?: boolean;
  backrow?: boolean;
  tapped?: boolean;
}

export interface HoloFieldCardSpec {
  instanceId: string;
  card: ActiveCard;
  position: CardPosition;
  faceDown?: boolean;
  tapped?: boolean;
  backrow?: boolean;
  badgeLabel?: string;
  badgeColor?: string;
  ownedNfc?: boolean;
}

export interface HoloGalleryItem {
  id: string;
  card: ActiveCard;
  ownedNfc?: boolean;
  ownedCount?: number;
  deckCount?: number;
}

export interface HoloGallerySpec {
  items: HoloGalleryItem[];
  activeIndex: number;
  loading?: boolean;
}

export interface HoloGalleryMotion {
  pos: number;
  vel: number;
  dragging: boolean;
  targetIndex: number | null;
  lastReportedIndex: number;
}

function resolveWebglCardImageUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (
      (host === 'images.ygoprodeck.com' || host === 'images.pokemontcg.io') &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
    ) {
      return `/api/card-img?url=${encodeURIComponent(url)}`;
    }
  } catch {
    // ignore malformed url
  }
  return url;
}

function makeDeckCountPillTexture(
  count: number,
  kind: 'deck' | 'owned' = 'deck',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 120, 56);
    ctx.fillStyle = kind === 'owned' ? 'rgba(10, 26, 20, 0.95)' : 'rgba(17, 17, 16, 0.95)';
    ctx.strokeStyle = kind === 'owned' ? '#10b981' : '#a855f7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, 112, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kind === 'owned' ? '#d1fae5' : '#f3e8ff';
    ctx.font = '700 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${count}`, 60, 29);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFieldBadgePillTexture(
  label: string,
  accentHex = '#a855f7',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 168;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 168, 56);
    ctx.fillStyle = 'rgba(14, 14, 16, 0.94)';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, 160, 48, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5f2ea';
    let fontSize = 24;
    const text = label.slice(0, 10).toUpperCase();
    ctx.font = `700 ${fontSize}px monospace`;
    while (fontSize > 16 && ctx.measureText(text).width > 140) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px monospace`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 84, 29);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type StageHitResult =
  | { kind: 'gallery-center' }
  | { kind: 'gallery-left' }
  | { kind: 'gallery-right' }
  | { kind: 'hero-card' }
  | { kind: 'field-card'; instanceId: string }
  | { kind: 'void' };

interface HologramStageProps {
  game: GameConfig;
  player: PlayerId;
  phase: DuelPhase;
  activeCard: ActiveCard | null;
  cardPosition?: CardPosition;
  faceDown?: boolean;
  tapped?: boolean;
  fieldPips?: FieldPipSpec[];
  fieldBoard?: HoloFieldCardSpec[] | null;
  fieldHitTestRef?: MutableRefObject<((clientX: number, clientY: number) => string | null) | null>;
  stageHitTestRef?: MutableRefObject<((clientX: number, clientY: number) => StageHitResult) | null>;
  projectionMirrorMode?: MirrorMode;
  vfxEvent: VfxEvent | null;
  mirrorMode: MirrorMode;
  headOffset?: { x: number; y: number } | null;
  hudData?: HoloHudData;
  hudParallaxMode?: HudParallaxMode;
  cardFlipped?: boolean;
  inspectScroll?: number;
  clashPreview?: ClashVisualSpec | null;
  utilityRoll?: UtilityRollEvent | null;
  scopeTintHex?: string;
  statMods?: { atkMod?: number; defMod?: number } | null;
  menuVisual?: HoloMenuVisual | null;
  gallery?: HoloGallerySpec | null;
  galleryMotionRef?: MutableRefObject<HoloGalleryMotion>;
  onGalleryIndexChange?: (index: number) => void;
  showScoreHud?: boolean;
  heroDragFeedback?: HeroDragFeedback | null;
  playingCardTheme?: PlayingCardTheme;
  onVisualTierChange?: (tier: CardVisualTier, corsFallbackImageUrl?: string) => void;
}

const SLAB_FACE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uTint;
  uniform float uTime;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    // Subtle optical scanlines that keep card artwork & text razor sharp
    float scan = 0.96 + 0.04 * sin(vUv.y * 240.0 + uTime * 2.5);
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float edge = smoothstep(0.025, 0.0, min(edgeX, edgeY));
    vec3 col = tex.rgb * scan * (1.0 + uPulse * 0.45) + uTint * edge * (0.45 + uPulse * 0.7);
    gl_FragColor = vec4(col, tex.a);
  }
`;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 1))}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawSuitPip(
  ctx: CanvasRenderingContext2D,
  suit: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke?: string,
  invert = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (invert) ctx.rotate(Math.PI);
  ctx.font = `700 ${size}px "Space Grotesk", "Segoe UI Symbol", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(suit, 0, 0);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.2, size * 0.025);
    ctx.strokeText(suit, 0, 0);
  }
  ctx.restore();
}

/** Authentic pip coordinate grid normalized in [-1..1] inside the inner card well */
const PIP_LAYOUTS: Record<string, Array<[number, number, boolean]>> = {
  '2': [[0, -0.74, false], [0, 0.74, true]],
  '3': [[0, -0.76, false], [0, 0, false], [0, 0.76, true]],
  '4': [[-0.58, -0.74, false], [0.58, -0.74, false], [-0.58, 0.74, true], [0.58, 0.74, true]],
  '5': [
    [-0.58, -0.74, false], [0.58, -0.74, false],
    [0, 0, false],
    [-0.58, 0.74, true], [0.58, 0.74, true],
  ],
  '6': [
    [-0.58, -0.74, false], [0.58, -0.74, false],
    [-0.58, 0, false], [0.58, 0, false],
    [-0.58, 0.74, true], [0.58, 0.74, true],
  ],
  '7': [
    [-0.58, -0.74, false], [0.58, -0.74, false],
    [0, -0.37, false],
    [-0.58, 0, false], [0.58, 0, false],
    [-0.58, 0.74, true], [0.58, 0.74, true],
  ],
  '8': [
    [-0.58, -0.74, false], [0.58, -0.74, false],
    [0, -0.37, false],
    [-0.58, 0, false], [0.58, 0, false],
    [0, 0.37, true],
    [-0.58, 0.74, true], [0.58, 0.74, true],
  ],
  '9': [
    [-0.58, -0.78, false], [0.58, -0.78, false],
    [-0.58, -0.26, false], [0.58, -0.26, false],
    [0, 0, false],
    [-0.58, 0.26, true], [0.58, 0.26, true],
    [-0.58, 0.78, true], [0.58, 0.78, true],
  ],
  '10': [
    [-0.58, -0.78, false], [0.58, -0.78, false],
    [0, -0.52, false],
    [-0.58, -0.26, false], [0.58, -0.26, false],
    [-0.58, 0.26, true], [0.58, 0.26, true],
    [0, 0.52, true],
    [-0.58, 0.78, true], [0.58, 0.78, true],
  ],
};

/** Custom themed standard 52-card + Joker deck (63:88 ratio) */
function makePlayingCardTexture(
  card: ActiveCard,
  theme?: PlayingCardTheme,
): THREE.CanvasTexture {
  const w = 630;
  const h = 880;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const t = theme ?? DEFAULT_PLAYING_CARD_THEME;
  const lightStock = isLightHex(t.stockHex);
  const rankRaw = String(card.stats.rank ?? 'A').toUpperCase();
  const isJoker = rankRaw.includes('JOKER') || card.name.toLowerCase().includes('joker');
  const suitStr = String(card.stats.suit ?? '♠');
  const suit = suitStr.slice(0, 1);

  const ink = resolvePlayingCardSuitInk(t, suit, isJoker);
  const accent = t.accentHex;
  const isBlackSuit = !isJoker && suit !== '♥' && suit !== '♦';
  const pipStroke = isBlackSuit && !t.fourColorSuits ? `${t.accentHex}88` : undefined;

  // Card stock + subtle drafting grain lines
  ctx.fillStyle = t.stockHex;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = lightStock ? 'rgba(20, 20, 19, 0.06)' : 'rgba(242, 239, 233, 0.035)';
  ctx.lineWidth = 1;
  for (let gx = 42; gx < w; gx += 42) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 42; gy < h; gy += 42) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Outer hairline frame + machined corner brackets
  ctx.strokeStyle = lightStock ? 'rgba(20, 20, 19, 0.25)' : '#2E2C28';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  const bLen = 42;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  // TL
  ctx.moveTo(16, 16 + bLen); ctx.lineTo(16, 16); ctx.lineTo(16 + bLen, 16);
  // TR
  ctx.moveTo(w - 16 - bLen, 16); ctx.lineTo(w - 16, 16); ctx.lineTo(w - 16, 16 + bLen);
  // BL
  ctx.moveTo(16, h - 16 - bLen); ctx.lineTo(16, h - 16); ctx.lineTo(16 + bLen, h - 16);
  // BR
  ctx.moveTo(w - 16 - bLen, h - 16); ctx.lineTo(w - 16, h - 16); ctx.lineTo(w - 16, h - 16 - bLen);
  ctx.stroke();

  // Micro spec stamps
  ctx.fillStyle = lightStock ? 'rgba(20, 20, 19, 0.55)' : '#A39D92';
  ctx.font = '600 18px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(isJoker ? 'STD-52 // JKR' : `STD-52 // ${rankRaw}${suit}`, w - 44, 42);

  ctx.save();
  ctx.translate(w, h);
  ctx.rotate(Math.PI);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(isJoker ? 'STD-52 // WILD' : `STD-52 // ${rankRaw}${suit}`, w - 44, 42);
  ctx.restore();

  // Corner rank + suit indices
  const indexRank = isJoker ? 'J' : rankRaw;
  const rankFontSize = indexRank.length > 1 ? 66 : 82;
  ctx.fillStyle = ink;
  ctx.font = `700 ${rankFontSize}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(indexRank, 72, 42);
  drawSuitPip(ctx, isJoker ? '✦' : suit, 72, indexRank.length > 1 ? 142 : 154, 54, ink, pipStroke);

  ctx.save();
  ctx.translate(w, h);
  ctx.rotate(Math.PI);
  ctx.fillStyle = ink;
  ctx.font = `700 ${rankFontSize}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(indexRank, 72, 42);
  drawSuitPip(ctx, isJoker ? '✦' : suit, 72, indexRank.length > 1 ? 142 : 154, 54, ink, pipStroke);
  ctx.restore();

  // Inner well frame
  const wellX = 128;
  const wellY = 148;
  const wellW = w - wellX * 2;
  const wellH = h - wellY * 2;
  ctx.fillStyle = t.wellHex;
  ctx.fillRect(wellX, wellY, wellW, wellH);
  ctx.strokeStyle = lightStock ? 'rgba(20, 20, 19, 0.22)' : 'rgba(242, 239, 233, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(wellX, wellY, wellW, wellH);

  const cx = w / 2;
  const cy = h / 2;

  if (isJoker) {
    // 8-point starburst crest + WILD stamp
    ctx.save();
    ctx.translate(cx, cy - 16);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 112 : 42;
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#F5F2EA';
    ctx.font = '700 42px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WILD', cx, cy + 168);
  } else if (rankRaw === 'A') {
    // Ace precision degree-tick reticle surrounding giant suit mark
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 146, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(242, 239, 233, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const major = i % 3 === 0;
      const r0 = major ? 124 : 134;
      ctx.strokeStyle = major ? ink : 'rgba(242, 239, 233, 0.35)';
      ctx.lineWidth = major ? 3.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * 145, cy + Math.sin(a) * 145);
      ctx.stroke();
    }
    // Crosshair ticks
    ctx.strokeStyle = 'rgba(229, 169, 59, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 170, cy); ctx.lineTo(cx - 148, cy);
    ctx.moveTo(cx + 148, cy); ctx.lineTo(cx + 170, cy);
    ctx.moveTo(cx, cy - 170); ctx.lineTo(cx, cy - 148);
    ctx.moveTo(cx, cy + 148); ctx.lineTo(cx, cy + 170);
    ctx.stroke();

    drawSuitPip(ctx, suit, cx, cy + 6, 200, ink, pipStroke);
  } else if (rankRaw === 'J' || rankRaw === 'Q' || rankRaw === 'K') {
    // Geometric court frame + diagonal hatching + crown/chevron + center monogram
    ctx.save();
    ctx.beginPath();
    ctx.rect(wellX + 14, wellY + 14, wellW - 28, wellH - 28);
    ctx.clip();
    ctx.strokeStyle = 'rgba(242, 239, 233, 0.06)';
    ctx.lineWidth = 2;
    for (let d = -wellH; d < wellW + wellH; d += 22) {
      ctx.beginPath();
      ctx.moveTo(wellX + d, wellY);
      ctx.lineTo(wellX + d - wellH * 0.6, wellY + wellH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(wellX + 14, wellY + 14, wellW - 28, wellH - 28);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(wellX + 26, wellY + 26, wellW - 52, wellH - 52);

    // Symmetry divider bar
    ctx.strokeStyle = 'rgba(229, 169, 59, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wellX + 26, cy);
    ctx.lineTo(wellX + wellW - 26, cy);
    ctx.stroke();

    // Top & inverted bottom geometric crown / chevron emblem
    const drawEmblem = (invert: boolean) => {
      ctx.save();
      ctx.translate(cx, cy);
      if (invert) ctx.rotate(Math.PI);
      ctx.fillStyle = accent;
      if (rankRaw === 'K') {
        ctx.beginPath();
        ctx.moveTo(-70, -108); ctx.lineTo(-50, -158); ctx.lineTo(-20, -124);
        ctx.lineTo(0, -172); ctx.lineTo(20, -124); ctx.lineTo(50, -158);
        ctx.lineTo(70, -108); ctx.closePath(); ctx.fill();
      } else if (rankRaw === 'Q') {
        ctx.beginPath();
        ctx.moveTo(-62, -110); ctx.lineTo(-28, -154); ctx.lineTo(0, -124);
        ctx.lineTo(28, -154); ctx.lineTo(62, -110); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -162, 10, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -168); ctx.lineTo(64, -116); ctx.lineTo(0, -134); ctx.lineTo(-64, -116);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    };
    drawEmblem(false);
    drawEmblem(true);

    // Center diamond medallion with rank monogram
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#121211';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -92); ctx.lineTo(92, 0); ctx.lineTo(0, 92); ctx.lineTo(-92, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '700 96px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankRaw, 0, 4);
    ctx.restore();

    drawSuitPip(ctx, suit, wellX + 68, wellY + 72, 58, ink, pipStroke);
    drawSuitPip(ctx, suit, wellX + wellW - 68, wellY + wellH - 72, 58, ink, pipStroke, true);
  } else {
    // 2–10 symmetrical pip layouts
    const coords = PIP_LAYOUTS[rankRaw] ?? PIP_LAYOUTS['2'];
    const padX = 112;
    const padY = 230;
    const pipSize = coords.length >= 9 ? 94 : coords.length >= 6 ? 104 : 118;
    for (const [nx, ny, inv] of coords) {
      drawSuitPip(ctx, suit, cx + nx * padX, cy + ny * padY, pipSize, ink, pipStroke, inv);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** High-DPI reconstructed trading card with full description & stats (Tier 5 fallback) */
function makeReconstructedCardTexture(
  card: ActiveCard | null,
  game: GameConfig,
  tintHex: string,
): THREE.CanvasTexture {
  const w = 630;
  const h = 880;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141413';
  ctx.fillRect(0, 0, w, h);

  // Outer precision border
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  // Header nameplate
  ctx.fillStyle = '#22211E';
  ctx.fillRect(38, 38, w - 76, 86);
  ctx.strokeStyle = 'rgba(245, 242, 234, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, w - 76, 86);

  ctx.fillStyle = '#F5F2EA';
  ctx.font = '700 40px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const title = card ? card.name : 'TCGFIELD';
  ctx.fillText(title.slice(0, 24), 58, 81);

  // Art / reticle window
  ctx.fillStyle = '#0C0C0B';
  ctx.fillRect(46, 144, w - 92, 336);
  const grad = ctx.createLinearGradient(46, 144, w - 46, 480);
  grad.addColorStop(0, `${tintHex}33`);
  grad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(46, 144, w - 92, 336);
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 144, w - 92, 336);

  // Center crosshair emblem
  ctx.strokeStyle = `${tintHex}BB`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, 312, 74, 0, Math.PI * 2);
  ctx.moveTo(w / 2 - 110, 312);
  ctx.lineTo(w / 2 - 42, 312);
  ctx.moveTo(w / 2 + 42, 312);
  ctx.lineTo(w / 2 + 110, 312);
  ctx.moveTo(w / 2, 312 - 110);
  ctx.lineTo(w / 2, 312 - 42);
  ctx.moveTo(w / 2, 312 + 42);
  ctx.lineTo(w / 2, 312 + 110);
  ctx.stroke();

  ctx.fillStyle = '#F5F2EA';
  ctx.font = '600 22px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(card ? (card.type ?? game.name).toUpperCase().slice(0, 30) : `${game.name.toUpperCase()} // 45°`, w / 2, 312);

  // Effect / Description box
  ctx.fillStyle = '#1E1D1A';
  ctx.fillRect(38, 502, w - 76, 250);
  ctx.strokeStyle = 'rgba(245, 242, 234, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 502, w - 76, 250);

  ctx.fillStyle = tintHex;
  ctx.font = '600 20px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card?.type ? `[ ${card.type.toUpperCase().slice(0, 28)} ]` : '[ CARD DESCRIPTION ]', 58, 520);

  ctx.fillStyle = '#F0ECE2';
  ctx.font = '500 26px "Space Grotesk", sans-serif';
  const body =
    card?.effect?.trim() ||
    (card
      ? 'No description linked yet. Open Card Library to add effect text, attacks, and triggers.'
      : 'Summon or scan a card to project its full graphic, 3D model, and rules text.');
  wrapText(ctx, body, 58, 560, w - 116, 33, 5);

  // Bottom stat strip
  ctx.fillStyle = '#111110';
  ctx.fillRect(38, 768, w - 76, 74);
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(38, 768, w - 76, 74);

  if (card) {
    const entries = Object.entries(card.stats)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .slice(0, 4);
    ctx.fillStyle = '#F5F2EA';
    ctx.font = '600 24px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = entries.map(([k, v]) => `${k.toUpperCase()} ${v}`).join('  |  ');
    ctx.fillText(text.slice(0, 34), w / 2, 805);
  } else {
    ctx.fillStyle = '#A6A095';
    ctx.font = '600 22px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPTICAL SLOT // READY', w / 2, 805);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeEmitterRingTexture(tintHex: string): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const mid = s / 2;
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(mid, mid, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `${tintHex}88`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mid, mid, 198, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = major ? 202 : 216;
    ctx.strokeStyle = major ? tintHex : `${tintHex}77`;
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(mid + Math.cos(a) * r0, mid + Math.sin(a) * r0);
    ctx.lineTo(mid + Math.cos(a) * 230, mid + Math.sin(a) * 230);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeParticleSpriteTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const mid = s / 2;
  const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  grad.addColorStop(0.0, 'rgba(255, 250, 240, 1.0)');
  grad.addColorStop(0.28, 'rgba(245, 242, 234, 0.75)');
  grad.addColorStop(0.65, 'rgba(245, 242, 234, 0.18)');
  grad.addColorStop(1.0, 'rgba(245, 242, 234, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNfcOwnedCornerTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  const cx = s / 2;
  // Soft emerald halo
  ctx.shadowColor = 'rgba(47, 194, 123, 0.9)';
  ctx.shadowBlur = 18;

  // Shield path
  const grad = ctx.createLinearGradient(0, 16, s, s - 16);
  grad.addColorStop(0, '#34D399');
  grad.addColorStop(1, '#126B44');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#E5A93B';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, 18);
  ctx.lineTo(s - 34, 58);
  ctx.lineTo(s - 34, 146);
  ctx.quadraticCurveTo(s - 34, 202, cx, 236);
  ctx.quadraticCurveTo(34, 202, 34, 146);
  ctx.lineTo(34, 58);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // NFC arcs
  ctx.strokeStyle = 'rgba(4, 27, 17, 0.72)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, 122, 52, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  ctx.strokeStyle = '#F5F2EA';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, 122, 34, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();

  // Checkmark
  ctx.strokeStyle = '#041B11';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(cx - 42, 134);
  ctx.lineTo(cx - 10, 166);
  ctx.lineTo(cx + 46, 108);
  ctx.stroke();
  ctx.strokeStyle = '#F5F2EA';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(cx - 42, 134);
  ctx.lineTo(cx - 10, 166);
  ctx.lineTo(cx + 46, 108);
  ctx.stroke();

  // Label
  ctx.fillStyle = '#041B11';
  ctx.font = '700 32px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OWNED', cx, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) m.dispose();
    }
  });
}

function randomizeBoltGeometry(geo: THREE.BufferGeometry): void {
  const segs = 12;
  const pts = new Float32Array((segs + 1) * 3);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts[i * 3] = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 0.85;
    pts[i * 3 + 1] = 2.4 - t * 3.7;
    pts[i * 3 + 2] = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 0.4;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split(/\n+/);
  const out: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (ctx.measureText(test).width > maxWidth) {
        out.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

function makeCardBackSealedTexture(
  game: GameConfig,
  tintHex: string,
  playingCardTheme?: PlayingCardTheme,
): THREE.CanvasTexture {
  const w = 630;
  const h = 880;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palette =
    game.cardSource.type === 'playing-cards' && playingCardTheme
      ? { bg: playingCardTheme.backHex, ring: playingCardTheme.accentHex, core: playingCardTheme.stockHex }
      : game.id === 'yugioh'
        ? { bg: '#2C180D', ring: '#B07B3A', core: '#160B05' }
        : game.id === 'mtg'
          ? { bg: '#1B1410', ring: '#E5A93B', core: '#12100E' }
          : game.id === 'pokemon'
            ? { bg: '#0F1B33', ring: '#38BDF8', core: '#F5F2EA' }
            : { bg: '#141413', ring: tintHex, core: '#1E1D1B' };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = palette.ring;
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, w - 44, h - 44);
  ctx.strokeStyle = `${palette.ring}66`;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  const cx = w / 2;
  const cy = h / 2;
  // Center geometric seal (zero leaking of hidden card identity!)
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 220);
  grad.addColorStop(0, palette.core);
  grad.addColorStop(0.55, `${palette.ring}55`);
  grad.addColorStop(1, palette.bg);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 185, 270, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.ring;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 175, 258, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = palette.core;
  ctx.strokeStyle = '#F5F2EA';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 78, 118, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCardBackInspectTexture(
  card: ActiveCard | null,
  game: GameConfig,
  tintHex: string,
  scrollNorm: number,
  sealedHidden = false,
  statMods?: { atkMod?: number; defMod?: number } | null,
): THREE.CanvasTexture {
  const w = 630;
  const h = 880;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0E0E0D';
  ctx.fillRect(0, 0, w, h);

  if (sealedHidden) {
    ctx.strokeStyle = 'rgba(245, 242, 234, 0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.fillStyle = '#E5A93B';
    ctx.font = '700 44px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SET CARD', w / 2, h / 2 - 28);
    ctx.fillStyle = '#A8A296';
    ctx.font = '600 28px "Space Grotesk", sans-serif';
    ctx.fillText('HIDDEN UNTIL REVEAL', w / 2, h / 2 + 30);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Outer frame + bright corner brackets
  ctx.strokeStyle = 'rgba(245, 242, 234, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  const bLen = 40;
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(16, 16 + bLen); ctx.lineTo(16, 16); ctx.lineTo(16 + bLen, 16);
  ctx.moveTo(w - 16 - bLen, 16); ctx.lineTo(w - 16, 16); ctx.lineTo(w - 16, 16 + bLen);
  ctx.moveTo(16, h - 16 - bLen); ctx.lineTo(16, h - 16); ctx.lineTo(16 + bLen, h - 16);
  ctx.moveTo(w - 16 - bLen, h - 16); ctx.lineTo(w - 16, h - 16); ctx.lineTo(w - 16, h - 16 - bLen);
  ctx.stroke();

  // Top card title (44px bold, up to 2 lines)
  ctx.fillStyle = '#F5F2EA';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const title = card?.name ?? game.name.toUpperCase();
  wrapText(ctx, title, 46, 48, w - 92, 50, 2);

  // Large stat badge grid (up to 4 fields)
  const statFields = game.statFields.slice(0, 4);
  const gridY = 162;
  const cellGap = 16;
  const cols = statFields.length <= 2 ? Math.max(1, statFields.length) : 2;
  const rows = Math.max(1, Math.ceil(statFields.length / cols));
  const cellW = (w - 92 - (cols - 1) * cellGap) / cols;
  const cellH = rows === 1 ? 82 : 76;

  statFields.forEach((sf, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 46 + col * (cellW + cellGap);
    const y = gridY + row * (cellH + 12);
    ctx.fillStyle = '#191917';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.strokeStyle = 'rgba(229, 169, 59, 0.48)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);

    ctx.fillStyle = '#E5A93B';
    ctx.font = '600 19px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(sf.label.toUpperCase().slice(0, 12), x + 14, y + 10);

    const rawVal = card ? card.stats[sf.key] : '—';
    const keyLower = sf.key.toLowerCase();
    const modDelta =
      keyLower === 'atk' || keyLower === 'power'
        ? (statMods?.atkMod ?? 0)
        : keyLower === 'def' || keyLower === 'toughness'
          ? (statMods?.defMod ?? 0)
          : 0;
    const numBase = typeof rawVal === 'number' ? rawVal : Number(String(rawVal ?? '').match(/-?\d+/)?.[0]);
    const hasMod = modDelta !== 0 && Number.isFinite(numBase);
    const rawStr = String(rawVal ?? '—').trim();
    const cleanedStr =
      !hasMod && /\([^)]*\)\s*$/.test(rawStr)
        ? rawStr.replace(/\s*\([^)]*\)\s*$/, '').trim() || rawStr
        : rawStr;
    const displayVal = hasMod
      ? `${Math.max(0, numBase + modDelta)} (${modDelta > 0 ? '+' : ''}${modDelta})`
      : cleanedStr;
    ctx.fillStyle = hasMod ? (modDelta > 0 ? '#2FC27B' : '#FF5422') : '#F5F2EA';
    let valFontSize = hasMod ? 26 : 34;
    const maxValW = cellW - 24;
    ctx.font = `700 ${valFontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    while (valFontSize > 17 && ctx.measureText(displayVal).width > maxValW) {
      valFontSize -= 2;
      ctx.font = `700 ${valFontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 10, y + 30, cellW - 20, cellH - 34);
    ctx.clip();
    ctx.fillText(displayVal, x + 14, y + (valFontSize <= 24 ? 42 : 34));
    ctx.restore();
  });

  // Scrollable rules / description viewport
  const vpX = 46;
  const vpY = 355;
  const vpW = w - 114;
  const vpH = 430;

  ctx.fillStyle = '#141413';
  ctx.fillRect(vpX, vpY, vpW + 22, vpH);
  ctx.strokeStyle = 'rgba(245, 242, 234, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(vpX, vpY, vpW + 22, vpH);

  let bodyText = card?.effect?.trim() ?? '';
  if (!bodyText && card) {
    if (game.cardSource.type === 'playing-cards') {
      const rank = String(card.stats.rank ?? '—');
      const suit = String(card.stats.suit ?? '');
      const val = String(card.stats.value ?? '—');
      const color = String(card.stats.color ?? '');
      bodyText =
        `RANK ${rank}  ${suit}\n` +
        `VALUE ${val}${color ? ` (${color})` : ''}\n\n` +
        `High-card & battle rules compare numeric rank value directly. Aces score highest in War (14).\n\n` +
        `In Blackjack, number cards score face value, court cards score 10, and Aces score 1 or 11.`;
    } else {
      bodyText =
        `${card.type ? `${card.type.toUpperCase()}\n\n` : ''}` +
        `No card description recorded yet.`;
    }
  } else if (!bodyText) {
    bodyText =
      'No active card summoned.\n\nSummon or draw a card to view its stats and full text here.';
  }

  ctx.font = '500 32px "Space Grotesk", sans-serif';
  const lines = wrapLines(ctx, bodyText, vpW - 36);
  const lineH = 42;
  const contentH = lines.length * lineH + 28;
  const maxScroll = Math.max(0, contentH - vpH);
  const clampedScroll = Math.max(0, Math.min(1, scrollNorm));
  const offsetY = clampedScroll * maxScroll;

  ctx.save();
  ctx.beginPath();
  ctx.rect(vpX + 4, vpY + 4, vpW + 10, vpH - 8);
  ctx.clip();

  ctx.fillStyle = '#F0ECE2';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((ln, idx) => {
    const yy = vpY + 18 + idx * lineH - offsetY;
    if (yy > vpY - lineH && yy < vpY + vpH + lineH) {
      ctx.fillText(ln, vpX + 18, yy);
    }
  });
  ctx.restore();

  // Right-hand scrollbar track + glowing thumb
  const sbX = vpX + vpW + 6;
  const sbY = vpY + 12;
  const sbH = vpH - 24;
  ctx.fillStyle = 'rgba(245, 242, 234, 0.14)';
  ctx.fillRect(sbX, sbY, 8, sbH);
  const thumbRatio = maxScroll > 0 ? Math.max(0.22, Math.min(1, vpH / contentH)) : 1;
  const thumbH = sbH * thumbRatio;
  const thumbY = sbY + clampedScroll * (sbH - thumbH);
  ctx.fillStyle = tintHex;
  ctx.fillRect(sbX - 1, thumbY, 10, thumbH);

  // Footer control legend (bright, legible at projection distance)
  ctx.fillStyle = 'rgba(245, 242, 234, 0.84)';
  ctx.font = '600 22px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCROLL · TAP OR PRESS TO FLIP', w / 2, 826);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHudScoreTexture(
  life: number,
  maxLife: number,
  lifeLabel: string,
  delta: number | null | undefined,
  tag: string | undefined,
  isActiveTurn: boolean,
  activeColor: string,
  align: 'right' | 'left',
  primary: boolean,
  tagColorOverride?: string,
  lowerIsBetter = false,
): THREE.CanvasTexture {
  const w = 640;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const padX = 34;
  const x = align === 'right' ? w - padX : padX;

  // Clear unit eyebrow ("LP" / "LIFE" / "PRIZES") + active turn badge
  const unitLabel = (lifeLabel || 'LP').toUpperCase();
  const turnBadgeColor = primary ? '#22D3EE' : '#FF5422';
  const turnLabel = primary ? '▶ YOUR TURN' : 'OPP TURN ◀';
  const eyebrowText = isActiveTurn
    ? `${turnLabel} · ${unitLabel}`
    : `${primary ? 'YOU' : 'OPP'} · ${unitLabel}`;

  let eyebrowFont = 30;
  ctx.font = `700 ${eyebrowFont}px "IBM Plex Mono", ui-monospace, monospace`;
  while (eyebrowFont > 20 && ctx.measureText(eyebrowText).width > w - padX * 2) {
    eyebrowFont -= 2;
    ctx.font = `700 ${eyebrowFont}px "IBM Plex Mono", ui-monospace, monospace`;
  }
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = isActiveTurn ? turnBadgeColor : '#8A857B';
  ctx.fillText(eyebrowText, x, 62);

  // Giant bold numeral (bright & glowing on active turn, subtly dimmed while waiting)
  const lifeStr = String(life);
  ctx.font = '700 176px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.shadowColor = isActiveTurn ? turnBadgeColor : 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = isActiveTurn ? 30 : 8;
  ctx.fillStyle = isActiveTurn ? '#FFFFFF' : '#9B968B';
  ctx.fillText(lifeStr, x, 168);

  // Proportional fighting-game Health / LP Bar (fills outward from inner side)
  const barW = 410;
  const barH = isActiveTurn ? 26 : 18;
  const barX = align === 'right' ? w - padX - barW : padX;
  const barY = 266;
  const pct = Math.max(0, Math.min(1, life / Math.max(1, maxLife)));

  // Dark framed track
  ctx.shadowBlur = 0;
  ctx.fillStyle = isActiveTurn ? 'rgba(242, 239, 233, 0.18)' : 'rgba(242, 239, 233, 0.08)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeStyle = isActiveTurn ? turnBadgeColor : 'rgba(245, 242, 234, 0.22)';
  ctx.lineWidth = isActiveTurn ? 3 : 2;
  ctx.strokeRect(barX, barY, barW, barH);

  // Color-coded health fill (for Pokémon Prizes, counting down toward 0 means winning!)
  const fillCol = lowerIsBetter
    ? pct <= 0.34
      ? '#2FC27B'
      : isActiveTurn
        ? turnBadgeColor
        : '#E5A93B'
    : pct <= 0.25
      ? '#EF4444'
      : pct <= 0.55
        ? '#F59E0B'
        : isActiveTurn
          ? turnBadgeColor
          : 'rgba(52, 211, 153, 0.55)';
  const fillW = Math.round(barW * pct);
  if (fillW > 0) {
    const fillX = align === 'right' ? barX + (barW - fillW) : barX;
    ctx.shadowColor = fillCol;
    ctx.shadowBlur = 16;
    ctx.fillStyle = fillCol;
    ctx.fillRect(fillX, barY + 2, fillW, barH - 4);
  }

  // Subtle 25 / 50 / 75% tick notches
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  for (const frac of [0.25, 0.5, 0.75]) {
    ctx.fillRect(Math.round(barX + barW * frac) - 1, barY + 1, 2, barH - 2);
  }

  // Inline delta badge tucked cleanly below the opposite end of the bar (never overlaps numerals or eyebrow)
  if (typeof delta === 'number' && delta !== 0) {
    const dStr = `${delta >= 0 ? '+' : ''}${delta}`;
    const positiveColor = lowerIsBetter ? (delta < 0 ? '#34D399' : '#FF5422') : (delta >= 0 ? '#34D399' : '#FF5422');
    ctx.shadowBlur = 14;
    ctx.shadowColor = positiveColor;
    ctx.fillStyle = positiveColor;
    ctx.font = '700 36px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = align === 'right' ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(dStr, align === 'right' ? barX : barX + barW, 352);
  }

  // Thin active-turn glow rail right above the card stat tag
  if (isActiveTurn) {
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = 14;
    ctx.fillStyle = activeColor;
    const railW = 148;
    const railX = align === 'right' ? w - padX - railW : padX;
    ctx.fillRect(railX, barY + barH + 10, railW, 5);
  }

  // Single bold tabletop-readable headline card stat (only when card is active!)
  if (tag && tag.trim().length > 0) {
    ctx.shadowBlur = 14;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.fillStyle = tagColorOverride || (primary ? '#E5A93B' : '#F5F2EA');
    ctx.font = '700 40px "Space Grotesk", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(tag.trim().slice(0, 14), x, 352);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDmgPopupTexture(delta: number): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const isHeal = delta > 0;
  const color = isHeal ? '#2FC27B' : '#FF5422';
  const label = `${isHeal ? '+' : ''}${delta}`;

  ctx.font = '700 118px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 28;
  ctx.fillStyle = color;
  ctx.fillText(label, w / 2, h / 2);

  // Bright core stroke for razor-sharp readability in 45° glass
  ctx.shadowBlur = 8;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#F5F2EA';
  ctx.strokeText(label, w / 2, h / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHudBannerTexture(text: string, accentHex: string): THREE.CanvasTexture {
  const w = 1024;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const clean = text.trim().toUpperCase().slice(0, 48);
  if (clean) {
    const label = `▸  ${clean}  ◂`;
    let fontSize = 52;
    ctx.font = `700 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    const maxW = w - 64;
    while (fontSize > 26 && ctx.measureText(label).width > maxW) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 24;
    ctx.fillStyle = accentHex;
    ctx.fillText(label, w / 2, h / 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawHoloMenuCrest(
  ctx: CanvasRenderingContext2D,
  icon: HoloMenuVisual['icon'],
  cx: number,
  cy: number,
  accent: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (icon === 'local') {
    // Dual 45° Pepper's Ghost /\ bridge silhouette + opposing P1/P2 arrows
    ctx.beginPath();
    ctx.moveTo(-64, 34);
    ctx.lineTo(0, -34);
    ctx.lineTo(64, 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 34);
    ctx.stroke();
    ctx.strokeStyle = '#F5F2EA';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-88, 10); ctx.lineTo(-42, 10);
    ctx.moveTo(88, 10); ctx.lineTo(42, 10);
    ctx.stroke();
  } else if (icon === 'online') {
    // Orbital globe + signal arcs
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-38, 0); ctx.lineTo(38, 0);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#F5F2EA';
    ctx.beginPath();
    ctx.arc(0, 0, 56, -0.55, 0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 56, Math.PI - 0.55, Math.PI + 0.55);
    ctx.stroke();
  } else if (icon === 'library') {
    // Three fanned holographic cards
    for (const [ang, ox, oy] of [[-0.3, -24, 4], [0, 0, -4], [0.3, 24, 4]] as const) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      ctx.fillStyle = '#0D0E0E';
      ctx.fillRect(-20, -30, 40, 60);
      ctx.strokeRect(-20, -30, 40, 60);
      ctx.restore();
    }
  } else if (icon === 'settings') {
    // Optical crosshair + precision dial ring
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.stroke();
    }
  } else if (icon === 'ready') {
    // Dual interlocking sync rings
    ctx.beginPath();
    ctx.arc(-20, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#2FC27B';
    ctx.shadowColor = '#2FC27B';
    ctx.beginPath();
    ctx.arc(20, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
  } else if (icon === 'victory') {
    // Radiant crown crest
    ctx.beginPath();
    ctx.moveTo(-48, 26);
    ctx.lineTo(-56, -24);
    ctx.lineTo(-22, 2);
    ctx.lineTo(0, -34);
    ctx.lineTo(22, 2);
    ctx.lineTo(56, -24);
    ctx.lineTo(48, 26);
    ctx.closePath();
    ctx.stroke();
  } else if (icon === 'nfc') {
    // Concentric NFC wave rings
    for (const r of [14, 28, 42]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(-10, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'scan') {
    // 4 corner scan brackets
    const w = 36, h = 44, l = 14;
    ctx.beginPath();
    ctx.moveTo(-w, -h + l); ctx.lineTo(-w, -h); ctx.lineTo(-w + l, -h);
    ctx.moveTo(w - l, -h); ctx.lineTo(w, -h); ctx.lineTo(w, -h + l);
    ctx.moveTo(-w, h - l); ctx.lineTo(-w, h); ctx.lineTo(-w + l, h);
    ctx.moveTo(w - l, h); ctx.lineTo(w, h); ctx.lineTo(w, h - l);
    ctx.stroke();
    ctx.strokeStyle = '#2FC27B';
    ctx.beginPath();
    ctx.moveTo(-w + 4, 0); ctx.lineTo(w - 4, 0);
    ctx.stroke();
  } else {
    // Hexagonal cartridge / VFX emblem
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const x = Math.cos(a) * 40;
      const y = Math.sin(a) * 40;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function makeHoloMenuTexture(spec: HoloMenuVisual): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const accent = spec.accentHex || '#38BDF8';

  // Subtle dark holographic backdrop plate so typography stays razor-sharp over beams/particles
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.fillRect(88, 36, w - 176, h - 72);

  // Corner precision brackets
  const bLen = 40;
  ctx.strokeStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(88, 36 + bLen); ctx.lineTo(88, 36); ctx.lineTo(88 + bLen, 36);
  ctx.moveTo(w - 88 - bLen, 36); ctx.lineTo(w - 88, 36); ctx.lineTo(w - 88, 36 + bLen);
  ctx.moveTo(88, h - 36 - bLen); ctx.lineTo(88, h - 36); ctx.lineTo(88 + bLen, h - 36);
  ctx.moveTo(w - 88 - bLen, h - 36); ctx.lineTo(w - 88, h - 36); ctx.lineTo(w - 88, h - 36 - bLen);
  ctx.stroke();

  // Top eyebrow
  ctx.font = '700 28px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.shadowBlur = 14;
  ctx.fillText(spec.eyebrow.toUpperCase(), w / 2, 92);

  // Vector hologram crest
  drawHoloMenuCrest(ctx, spec.icon, w / 2, 198, accent);

  // Giant bold title (auto-scaled so long names never clip)
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#F5F2EA';
  const titleText = spec.title.toUpperCase();
  let titleSize = 66;
  ctx.font = `700 ${titleSize}px "Space Grotesk", sans-serif`;
  while (titleSize > 38 && ctx.measureText(titleText).width > w - 220) {
    titleSize -= 3;
    ctx.font = `700 ${titleSize}px "Space Grotesk", sans-serif`;
  }
  ctx.fillText(titleText, w / 2, 316);

  // Subtitle (auto-scaled so descriptions never clip)
  if (spec.subtitle) {
    ctx.shadowBlur = 6;
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.fillStyle = '#C9C3B8';
    const subText = spec.subtitle.toUpperCase();
    let subSize = 26;
    ctx.font = `600 ${subSize}px "IBM Plex Mono", ui-monospace, monospace`;
    while (subSize > 17 && ctx.measureText(subText).width > w - 216) {
      subSize -= 1;
      ctx.font = `600 ${subSize}px "IBM Plex Mono", ui-monospace, monospace`;
    }
    ctx.fillText(subText, w / 2, 378);
  }

  // Optional status badges (1..3 bold pills)
  if (spec.badges && spec.badges.length > 0) {
    ctx.font = '700 24px "IBM Plex Mono", ui-monospace, monospace';
    const gap = 18;
    const widths = spec.badges.map((b) => Math.max(130, ctx.measureText(b.label.toUpperCase()).width + 36));
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
    let x = (w - totalW) / 2;
    spec.badges.forEach((b, i) => {
      const col = b.color || accent;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.fillRect(x, 422, widths[i], 46);
      ctx.strokeRect(x, 422, widths[i], 46);
      ctx.fillStyle = col;
      ctx.shadowBlur = 0;
      ctx.fillText(b.label.toUpperCase(), x + widths[i] / 2, 445);
      x += widths[i] + gap;
    });
  }

  // Carousel left/right chevrons when total > 1
  if (spec.total > 1) {
    ctx.font = '700 62px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillText('‹', 46, 316);
    ctx.fillText('›', w - 46, 316);

    // Carousel progress dots
    const dotGap = 24;
    const startX = w / 2 - ((spec.total - 1) * dotGap) / 2;
    for (let i = 0; i < spec.total; i++) {
      const active = i === spec.index;
      ctx.beginPath();
      ctx.arc(startX + i * dotGap, 504, active ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = active ? accent : 'rgba(245, 242, 234, 0.30)';
      ctx.shadowBlur = active ? 14 : 0;
      ctx.fill();
    }
  }

  // Bottom physical control legend
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#A8A296';
  ctx.font = '700 24px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillText(spec.footerHint.toUpperCase(), w / 2, 560);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function HologramStage({
  game,
  player,
  phase,
  activeCard,
  cardPosition = 'attack',
  faceDown = false,
  tapped = false,
  fieldPips,
  fieldBoard = null,
  fieldHitTestRef,
  stageHitTestRef,
  projectionMirrorMode = 'none',
  vfxEvent,
  mirrorMode,
  headOffset = null,
  hudData,
  hudParallaxMode = 'track',
  cardFlipped = false,
  inspectScroll = 0,
  clashPreview = null,
  utilityRoll = null,
  scopeTintHex,
  statMods = null,
  menuVisual = null,
  gallery = null,
  galleryMotionRef,
  onGalleryIndexChange,
  showScoreHud = true,
  heroDragFeedback = null,
  playingCardTheme,
  onVisualTierChange,
}: HologramStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    game,
    player,
    phase,
    activeCard,
    cardPosition,
    faceDown,
    tapped,
    fieldPips,
    fieldBoard,
    fieldHitTestRef,
    stageHitTestRef,
    projectionMirrorMode,
    headOffset,
    hudData,
    hudParallaxMode,
    cardFlipped,
    inspectScroll,
    clashPreview,
    utilityRoll,
    scopeTintHex,
    statMods,
    menuVisual,
    gallery,
    galleryMotionRef,
    onGalleryIndexChange,
    showScoreHud,
    heroDragFeedback,
    playingCardTheme,
    onVisualTierChange,
  });
  stateRef.current = {
    game,
    player,
    phase,
    activeCard,
    cardPosition,
    faceDown,
    tapped,
    fieldPips,
    fieldBoard,
    fieldHitTestRef,
    stageHitTestRef,
    projectionMirrorMode,
    headOffset,
    hudData,
    hudParallaxMode,
    cardFlipped,
    inspectScroll,
    clashPreview,
    utilityRoll,
    scopeTintHex,
    statMods,
    menuVisual,
    gallery,
    galleryMotionRef,
    onGalleryIndexChange,
    showScoreHud,
    heroDragFeedback,
    playingCardTheme,
    onVisualTierChange,
  };

  const triggerVfxRef = useRef<((ev: VfxEvent) => void) | null>(null);
  const updateCardVisualRef = useRef<
    ((card: ActiveCard | null, game: GameConfig, hiddenFaceDown?: boolean, tintOverride?: string) => void) | null
  >(null);
  const updateCardBackRef = useRef<
    ((card: ActiveCard | null, game: GameConfig, scrollNorm: number, hiddenFaceDown?: boolean, mods?: { atkMod?: number; defMod?: number } | null) => void) | null
  >(null);
  const updateHudVisualRef = useRef<((data?: HoloHudData) => void) | null>(null);
  const updateClashOppRef = useRef<((spec: ClashVisualSpec | null, game: GameConfig) => void) | null>(null);
  const triggerRollRef = useRef<((roll: UtilityRollEvent) => void) | null>(null);
  const updateMenuVisualRef = useRef<((spec: HoloMenuVisual | null) => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 1);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.5);
    keyLight.position.set(3.5, 5.0, 4.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xff7744, 0.9);
    rimLight.position.set(-4.0, 2.5, -4.0);
    scene.add(rimLight);

    const applyCameraSide = (p: PlayerId, offset: { x: number; y: number } | null) => {
      const dirSign = p === 'p1' ? 1 : -1;
      // Dynamically ensure both ±2.56 foreground 3D LP bars stay inside the horizontal
      // frustum on narrower 16:9 / 16:10 screens while keeping ultrawide phones at ~5.35.
      // Pull back slightly more during Side-by-Side Duel Clash so neither card touches LP bars.
      const clashExtra = stateRef.current.clashPreview ? 0.95 : 0;
      const minScoreHalfW = stateRef.current.clashPreview ? 4.35 : 3.85;
      const halfTan = Math.tan(THREE.MathUtils.degToRad(42) / 2);
      const baseZ = Math.max(
        5.35 + clashExtra,
        minScoreHalfW / (halfTan * Math.max(0.6, camera.aspect)) + 0.78,
      );
      if (!offset) {
        camera.position.set(0, 0.62, dirSign * baseZ);
        camera.lookAt(0, -0.02, 0);
        camera.updateProjectionMatrix();
        return;
      }
      // True parallel-plane Kooima off-axis frustum: zero pitch/yaw tilt so the
      // Z=0 window plane stays locked to the 45° glass while foreground/background
      // planes shift authentically with the viewer's head position (calmed vertical gain).
      const eyeX = offset.x * 2.05 * dirSign;
      const eyeY = 0.34 + offset.y * 0.68;
      const eyeZ = dirSign * baseZ;
      const dist = baseZ;
      const near = 0.1;
      const far = 100;
      const halfH = halfTan * dist;
      const halfW = halfH * camera.aspect;
      const relX = -eyeX * dirSign;
      const relY = -eyeY;
      camera.position.set(eyeX, eyeY, eyeZ);
      camera.lookAt(eyeX, eyeY, 0);
      camera.projectionMatrix.makePerspective(
        ((relX - halfW) * near) / dist,
        ((relX + halfW) * near) / dist,
        ((relY + halfH) * near) / dist,
        ((relY - halfH) * near) / dist,
        near,
        far,
      );
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    };
    applyCameraSide(stateRef.current.player, stateRef.current.headOffset);

    const defaultTint = '#FF5422';

    // Precision astrolabe emitter ring
    const emitterGeo = new THREE.PlaneGeometry(3.4, 3.4);
    let emitterTex = makeEmitterRingTexture(defaultTint);
    const emitterMat = new THREE.MeshBasicMaterial({
      map: emitterTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emitterRing = new THREE.Mesh(emitterGeo, emitterMat);
    emitterRing.rotation.x = -Math.PI / 2;
    emitterRing.position.y = -1.32;
    scene.add(emitterRing);

    const innerGeo = new THREE.RingGeometry(0.95, 1.03, 6);
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F5F2EA'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerRing = new THREE.Mesh(innerGeo, innerMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = -1.29;
    scene.add(innerRing);

    // Subtle recessed back-depth reticle ring + mid-plane ring for unmistakable 3D Kooima parallax
    const depthBackGeo = new THREE.RingGeometry(1.72, 1.77, 64);
    const depthBackMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(defaultTint),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const depthBackRing = new THREE.Mesh(depthBackGeo, depthBackMat);
    depthBackRing.position.set(0, 0.12, -1.05);
    scene.add(depthBackRing);

    const depthInnerGeo = new THREE.RingGeometry(1.18, 1.21, 6);
    const depthInnerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F5F2EA'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const depthInnerRing = new THREE.Mesh(depthInnerGeo, depthInnerMat);
    depthInnerRing.position.set(0, 0.12, -1.65);
    scene.add(depthInnerRing);

    const coneGeo = new THREE.CylinderGeometry(1.18, 0.36, 2.35, 32, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(defaultTint),
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.y = -0.1;
    scene.add(coneMesh);

    const vortexGeo = new THREE.PlaneGeometry(3.1, 3.1);
    const vortexMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: PORTAL_VORTEX_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    vortexMesh.rotation.x = -Math.PI / 2;
    vortexMesh.position.y = -1.19;
    scene.add(vortexMesh);

    const waveGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const waveMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: PLASMA_WAVE_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.rotation.x = -Math.PI / 2;
    waveMesh.position.y = -1.16;
    scene.add(waveMesh);

    // True 3D Card Slab (63:88 trading card proportion with glowing rim & inspectable back face)
    const cardGroup = new THREE.Group();
    cardGroup.rotation.order = 'YXZ';
    const slabGeo = new THREE.BoxGeometry(1.9, 2.66, 0.055);
    let currentCardTex: THREE.Texture = makeReconstructedCardTexture(
      null,
      stateRef.current.game,
      defaultTint,
    );
    let currentBackTex: THREE.Texture = makeCardBackInspectTexture(
      stateRef.current.activeCard,
      stateRef.current.game,
      stateRef.current.activeCard?.accentColor ?? defaultTint,
      stateRef.current.inspectScroll ?? 0,
    );
    const slabEdgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(defaultTint) });
    const slabFaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: currentCardTex },
        uTint: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uPulse: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: SLAB_FACE_FRAG,
      transparent: false,
      blending: THREE.NormalBlending,
    });
    const slabBackMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: currentBackTex },
        uTint: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uPulse: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: SLAB_FACE_FRAG,
      transparent: false,
      blending: THREE.NormalBlending,
    });
    // Box faces: +X, -X, +Y, -Y, +Z (front art), -Z (back inspect dossier)
    const cardSlab = new THREE.Mesh(slabGeo, [
      slabEdgeMat,
      slabEdgeMat,
      slabEdgeMat,
      slabEdgeMat,
      slabFaceMat,
      slabBackMat,
    ]);
    cardGroup.add(cardSlab);

    // 3D NFC-Verified Owned corner seal (shown top-right on front face of NFC-linked cards)
    const nfcBadgeTex = makeNfcOwnedCornerTexture();
    const nfcBadgeGeo = new THREE.PlaneGeometry(0.42, 0.42);
    const nfcBadgeMat = new THREE.MeshBasicMaterial({
      map: nfcBadgeTex,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const nfcBadgeMesh = new THREE.Mesh(nfcBadgeGeo, nfcBadgeMat);
    nfcBadgeMesh.position.set(0.7, 1.08, 0.036);
    nfcBadgeMesh.renderOrder = 2;
    nfcBadgeMesh.visible = false;
    cardSlab.add(nfcBadgeMesh);

    const modelGroup = new THREE.Group();
    cardGroup.add(modelGroup);
    cardGroup.position.y = 0.2;
    scene.add(cardGroup);

    // 7-Slot 3D Floating Bobbing Card Gallery Ribbon (in-game card library & deck browser)
    const GALLERY_SLOTS = 7;
    const GALLERY_CENTER = 3;
    const galleryGroup = new THREE.Group();
    galleryGroup.visible = false;
    scene.add(galleryGroup);

    const gallerySlotGeo = new THREE.BoxGeometry(1.72, 2.4, 0.05);
    const galleryDeckPillGeo = new THREE.PlaneGeometry(0.6, 0.28);
    const deckPillTexCache = new Map<string, THREE.CanvasTexture>();
    const getDeckPillTex = (count: number, kind: 'deck' | 'owned' = 'deck') => {
      const k = `${kind}:${count}`;
      let tex = deckPillTexCache.get(k);
      if (!tex) {
        tex = makeDeckCountPillTexture(count, kind);
        deckPillTexCache.set(k, tex);
      }
      return tex;
    };

    const getFieldPillTex = (label: string, colorHex: string): THREE.CanvasTexture => {
      const k = `field:${label}|${colorHex}`;
      let tex = deckPillTexCache.get(k);
      if (!tex) {
        tex = makeFieldBadgePillTexture(label, colorHex);
        deckPillTexCache.set(k, tex);
      }
      return tex;
    };

    const galleryTexCache = new Map<
      string,
      { tex: THREE.Texture; loadedArt: boolean; loading: boolean }
    >();
    const GALLERY_CACHE_MAX = 24;
    const GALLERY_PREFETCH_AHEAD = 10;
    const GALLERY_KEEP_BEHIND = 5;
    let galleryScrollDir: 1 | -1 = 1;
    let lastGalleryAnchor = -1;
    let lastWindowKey = '';

    const makeGalleryTexKey = (item: HoloGalleryItem, g: GameConfig): string => {
      const themeId = stateRef.current.playingCardTheme?.id ?? '';
      return `${item.card.id}|${item.card.imageUrl ?? ''}|${g.id}|${themeId}`;
    };

    const getOrCreateGalleryTex = (
      item: HoloGalleryItem,
      g: GameConfig,
      tintHex: string,
    ): { key: string; tex: THREE.Texture } => {
      const key = makeGalleryTexKey(item, g);
      const existing = galleryTexCache.get(key);
      if (existing) {
        // Touch for LRU ordering
        galleryTexCache.delete(key);
        galleryTexCache.set(key, existing);
        return { key, tex: existing.tex };
      }

      if (galleryTexCache.size >= GALLERY_CACHE_MAX) {
        const activeBound = new Set(gallerySlots.map((sl) => sl.boundKey).filter(Boolean));
        for (const candidateKey of galleryTexCache.keys()) {
          if (activeBound.has(candidateKey)) continue;
          const oldEntry = galleryTexCache.get(candidateKey);
          oldEntry?.tex.dispose();
          galleryTexCache.delete(candidateKey);
          break;
        }
      }

      const initialTex =
        g.cardSource.type === 'playing-cards' && !item.card.imageUrl
          ? makePlayingCardTexture(item.card, stateRef.current.playingCardTheme)
          : makeReconstructedCardTexture(item.card, g, tintHex);

      const entry = { tex: initialTex, loadedArt: false, loading: false };
      galleryTexCache.set(key, entry);

      if (item.card.imageUrl && !entry.loading) {
        entry.loading = true;
        const url = resolveWebglCardImageUrl(item.card.imageUrl);
        textureLoader.load(
          url,
          (loaded) => {
            if (!galleryTexCache.has(key)) {
              loaded.dispose();
              return;
            }
            loaded.colorSpace = THREE.SRGBColorSpace;
            const prevEntry = galleryTexCache.get(key)!;
            const old = prevEntry.tex;
            prevEntry.tex = loaded;
            prevEntry.loadedArt = true;
            prevEntry.loading = false;
            old.dispose();
            for (const sl of gallerySlots) {
              if (sl.boundKey === key) {
                sl.frontMat.uniforms.uMap.value = loaded;
                sl.frontMat.needsUpdate = true;
              }
            }
          },
          undefined,
          () => {
            const cur = galleryTexCache.get(key);
            if (cur) cur.loading = false;
          },
        );
      }

      return { key, tex: initialTex };
    };

    const syncGallerySlidingWindow = (
      items: HoloGalleryItem[],
      anchorIdx: number,
      dir: 1 | -1,
      g: GameConfig,
      fallbackTint: string,
    ): void => {
      if (items.length === 0) return;
      const minKeep = Math.max(0, anchorIdx - (dir === 1 ? GALLERY_KEEP_BEHIND : GALLERY_PREFETCH_AHEAD));
      const maxKeep = Math.min(
        items.length - 1,
        anchorIdx + (dir === 1 ? GALLERY_PREFETCH_AHEAD : GALLERY_KEEP_BEHIND),
      );

      // 1. Build exact active-window key set (+ currently bound visible slots so nothing on screen is ever disposed)
      const keepKeys = new Set<string>();
      for (let i = minKeep; i <= maxKeep; i++) {
        keepKeys.add(makeGalleryTexKey(items[i], g));
      }
      for (const sl of gallerySlots) {
        if (sl.boundKey) keepKeys.add(sl.boundKey);
      }

      // 2. Evict & dispose textures outside the sliding window (freeing cards scrolled past in the opposite direction)
      for (const [k, entry] of galleryTexCache.entries()) {
        if (!keepKeys.has(k)) {
          entry.tex.dispose();
          galleryTexCache.delete(k);
        }
      }

      // 3. Proactively prefetch textures in the active scroll direction (nearest first so +4/+5 arrive before +10)
      for (let d = GALLERY_CENTER + 1; d <= GALLERY_PREFETCH_AHEAD; d++) {
        const idx = anchorIdx + dir * d;
        if (idx < 0 || idx >= items.length) break;
        const item = items[idx];
        getOrCreateGalleryTex(item, g, item.card.accentColor ?? fallbackTint);
      }
      // Also keep immediate opposite-side cushion warm (slots 4..5 behind) for seamless quick reverse flicks
      for (let d = GALLERY_CENTER + 1; d <= GALLERY_KEEP_BEHIND; d++) {
        const idx = anchorIdx - dir * d;
        if (idx < 0 || idx >= items.length) break;
        const item = items[idx];
        getOrCreateGalleryTex(item, g, item.card.accentColor ?? fallbackTint);
      }
    };

    const releaseAllGalleryTextures = (): void => {
      if (galleryTexCache.size === 0) return;
      for (const sl of gallerySlots) {
        sl.boundKey = '';
        sl.frontMat.uniforms.uMap.value = galleryFallbackTex;
        sl.frontMat.needsUpdate = true;
      }
      for (const entry of galleryTexCache.values()) {
        entry.tex.dispose();
      }
      galleryTexCache.clear();
      lastWindowKey = '';
      lastGalleryAnchor = -1;
    };

    const galleryFallbackTex = makeReconstructedCardTexture(null, stateRef.current.game, defaultTint);
    let galleryFallbackBackTex: THREE.Texture = makeCardBackSealedTexture(
      stateRef.current.game,
      '#a855f7',
      stateRef.current.playingCardTheme,
    );
    let galleryFallbackBackKey = `${stateRef.current.game.id}|${stateRef.current.playingCardTheme?.id ?? ''}`;
    let galleryCenterBackTex: THREE.Texture = makeCardBackInspectTexture(
      null,
      stateRef.current.game,
      '#a855f7',
      0,
    );
    let galleryCenterBackKey = '';
    let galleryModeActive: 'none' | 'library' | 'board' = 'none';

    interface GallerySlotRef {
      group: THREE.Group;
      mesh: THREE.Mesh;
      frontMat: THREE.ShaderMaterial;
      backMat: THREE.ShaderMaterial;
      edgeMat: THREE.MeshBasicMaterial;
      nfcMesh: THREE.Mesh;
      deckPillMesh: THREE.Mesh;
      deckPillMat: THREE.MeshBasicMaterial;
      boundKey: string;
      fieldInstanceId: string;
    }

    const gallerySlots: GallerySlotRef[] = Array.from({ length: GALLERY_SLOTS }, () => {
      const group = new THREE.Group();
      group.rotation.order = 'YXZ';
      group.visible = false;
      const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#a855f7') });
      const frontMat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: galleryFallbackTex },
          uTint: { value: new THREE.Color('#a855f7') },
          uTime: { value: 0 },
          uPulse: { value: 0 },
        },
        vertexShader: HOLO_CARD_VERT,
        fragmentShader: SLAB_FACE_FRAG,
        transparent: false,
        blending: THREE.NormalBlending,
      });
      const backMat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: galleryFallbackBackTex },
          uTint: { value: new THREE.Color('#a855f7') },
          uTime: { value: 0 },
          uPulse: { value: 0 },
        },
        vertexShader: HOLO_CARD_VERT,
        fragmentShader: SLAB_FACE_FRAG,
        transparent: false,
        blending: THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(gallerySlotGeo, [
        edgeMat,
        edgeMat,
        edgeMat,
        edgeMat,
        frontMat,
        backMat,
      ]);
      group.add(mesh);

      const nfcMesh = new THREE.Mesh(nfcBadgeGeo, nfcBadgeMat);
      nfcMesh.position.set(0.6, 0.94, 0.034);
      nfcMesh.scale.setScalar(1.0);
      nfcMesh.renderOrder = 2;
      nfcMesh.visible = false;
      mesh.add(nfcMesh);

      const deckPillMat = new THREE.MeshBasicMaterial({
        map: getDeckPillTex(1, 'deck'),
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      const deckPillMesh = new THREE.Mesh(galleryDeckPillGeo, deckPillMat);
      deckPillMesh.position.set(-0.52, -0.96, 0.036);
      deckPillMesh.renderOrder = 2;
      deckPillMesh.visible = false;
      mesh.add(deckPillMesh);

      galleryGroup.add(group);
      return {
        group,
        mesh,
        frontMat,
        backMat,
        edgeMat,
        nfcMesh,
        deckPillMesh,
        deckPillMat,
        boundKey: '',
        fieldInstanceId: '',
      };
    });
    let galleryScrollPos = 0;

    // Pixel-accurate 3D Raycaster for BOTH Library cards & Duel hero/board cards (zero void stolen!)
    const boardRaycaster = new THREE.Raycaster();
    const boardPointerNdc = new THREE.Vector2();
    const toNdc = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      let nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      let ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
      const pm = stateRef.current.projectionMirrorMode;
      if (pm === 'flip-y') ny = -ny;
      else if (pm === 'flip-x') nx = -nx;
      boardPointerNdc.set(nx, ny);
      camera.updateMatrixWorld(true);
      boardRaycaster.setFromCamera(boardPointerNdc, camera);
      return true;
    };

    const runFieldHitTest = (clientX: number, clientY: number): string | null => {
      if (galleryModeActive !== 'board' || !galleryGroup.visible) return null;
      if (!toNdc(clientX, clientY)) return null;
      galleryGroup.updateMatrixWorld(true);
      const targets = gallerySlots
        .filter((sl) => sl.group.visible && sl.fieldInstanceId)
        .map((sl) => sl.mesh);
      if (targets.length === 0) return null;
      const hits = boardRaycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      const hitMesh = hits[0].object;
      const slot = gallerySlots.find((sl) => sl.mesh === hitMesh);
      return slot?.fieldInstanceId || null;
    };

    const runStageHitTest = (clientX: number, clientY: number): StageHitResult => {
      if (!toNdc(clientX, clientY)) return { kind: 'void' };

      // 1. In-game 3D Card Gallery: intersect ONLY actual visible card slabs
      if (galleryModeActive === 'library' && galleryGroup.visible) {
        galleryGroup.updateMatrixWorld(true);
        const visibleSlots = gallerySlots
          .map((sl, slotIdx) => ({ sl, slotIdx }))
          .filter(({ sl }) => sl.group.visible);
        if (visibleSlots.length === 0) return { kind: 'void' };
        const hits = boardRaycaster.intersectObjects(
          visibleSlots.map((v) => v.sl.mesh),
          false,
        );
        if (hits.length === 0) return { kind: 'void' };
        const hitMesh = hits[0].object;
        const match = visibleSlots.find((v) => v.sl.mesh === hitMesh);
        if (!match) return { kind: 'void' };
        if (match.slotIdx === GALLERY_CENTER) return { kind: 'gallery-center' };
        return match.slotIdx < GALLERY_CENTER
          ? { kind: 'gallery-left' }
          : { kind: 'gallery-right' };
      }

      // 2. Duel Battlefield: test hero card first, then flanking/backrow board cards
      if (cardGroup.visible && (cardSlab.visible || modelGroup.children.length > 0)) {
        cardGroup.updateMatrixWorld(true);
        const heroTargets: THREE.Object3D[] = [];
        if (cardSlab.visible) heroTargets.push(cardSlab);
        if (modelGroup.children.length > 0) heroTargets.push(modelGroup);
        if (heroTargets.length > 0 && boardRaycaster.intersectObjects(heroTargets, true).length > 0) {
          return { kind: 'hero-card' };
        }
      }
      const boardHitId = runFieldHitTest(clientX, clientY);
      if (boardHitId) return { kind: 'field-card', instanceId: boardHitId };
      return { kind: 'void' };
    };

    if (stateRef.current.fieldHitTestRef) {
      stateRef.current.fieldHitTestRef.current = runFieldHitTest;
    }
    if (stateRef.current.stageHitTestRef) {
      stateRef.current.stageHitTestRef.current = runStageHitTest;
    }

    // Second 3D Card Slab for Side-by-Side "Duel Clash" Combat Preview
    const clashOppGroup = new THREE.Group();
    clashOppGroup.rotation.order = 'YXZ';
    clashOppGroup.visible = false;
    let clashOppTex: THREE.Texture = makeCardBackSealedTexture(stateRef.current.game, '#E5A93B');
    const clashOppEdgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF5422') });
    const clashOppFaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: clashOppTex },
        uTint: { value: new THREE.Color('#FF5422') },
        uTime: { value: 0 },
        uPulse: { value: 0.2 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: SLAB_FACE_FRAG,
      transparent: false,
      blending: THREE.NormalBlending,
    });
    const clashOppSlab = new THREE.Mesh(slabGeo, [
      clashOppEdgeMat,
      clashOppEdgeMat,
      clashOppEdgeMat,
      clashOppEdgeMat,
      clashOppFaceMat,
      clashOppFaceMat,
    ]);
    clashOppGroup.add(clashOppSlab);
    scene.add(clashOppGroup);

    // Synced 3D Holographic Coin & Die (Coin Flip / d6 / d20)
    const rollGroup = new THREE.Group();
    rollGroup.visible = false;
    const coinGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.08, 36);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E5A93B'),
      metalness: 0.82,
      roughness: 0.25,
      emissive: new THREE.Color('#E5A93B'),
      emissiveIntensity: 0.35,
    });
    const coinMesh = new THREE.Mesh(coinGeo, coinMat);
    const dieGeo = new THREE.IcosahedronGeometry(0.52, 0);
    const dieMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1B222C'),
      metalness: 0.55,
      roughness: 0.28,
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: 0.45,
    });
    const dieMesh = new THREE.Mesh(dieGeo, dieMat);
    const dieWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(dieGeo),
      new THREE.LineBasicMaterial({ color: new THREE.Color('#F5F2EA'), transparent: true, opacity: 0.9 }),
    );
    dieMesh.add(dieWire);
    rollGroup.add(coinMesh);
    rollGroup.add(dieMesh);
    scene.add(rollGroup);

    // Minimalist Floating 3D Score Numerals & Status Banner (zero small text clutter!)
    const initHud: HoloHudData = stateRef.current.hudData ?? {
      youLife: 0,
      youTurn: false,
      oppLife: 0,
      oppTurn: false,
      accentHex: defaultTint,
    };
    let hudScoreYouTex = makeHudScoreTexture(
      initHud.youLife,
      initHud.maxLife ?? Math.max(1, initHud.youLife),
      initHud.lifeLabel ?? 'LP',
      initHud.youDelta,
      initHud.youTag,
      initHud.youTurn,
      initHud.accentHex,
      'right',
      true,
    );
    let hudScoreOppTex = makeHudScoreTexture(
      initHud.oppLife,
      initHud.maxLife ?? Math.max(1, initHud.oppLife),
      initHud.lifeLabel ?? 'LP',
      initHud.oppDelta,
      initHud.oppTag,
      initHud.oppTurn,
      '#E5A93B',
      'left',
      false,
    );
    let hudBannerTex = makeHudBannerTexture(
      initHud.bannerText ?? '',
      initHud.bannerColor ?? initHud.accentHex,
    );

    const hudScoreGeo = new THREE.PlaneGeometry(1.98, 1.36);
    const hudBannerGeo = new THREE.PlaneGeometry(3.25, 0.52);

    const hudScoreYouMat = new THREE.MeshBasicMaterial({
      map: hudScoreYouTex,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const hudScoreOppMat = new THREE.MeshBasicMaterial({
      map: hudScoreOppTex,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const hudBannerMat = new THREE.MeshBasicMaterial({
      map: hudBannerTex,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const hudScoreYou = new THREE.Mesh(hudScoreGeo, hudScoreYouMat);
    hudScoreYou.rotation.order = 'YXZ';
    scene.add(hudScoreYou);

    const hudScoreOpp = new THREE.Mesh(hudScoreGeo, hudScoreOppMat);
    hudScoreOpp.rotation.order = 'YXZ';
    scene.add(hudScoreOpp);

    const hudBanner = new THREE.Mesh(hudBannerGeo, hudBannerMat);
    hudBanner.rotation.order = 'YXZ';
    hudBanner.visible = Boolean(initHud.bannerText);
    scene.add(hudBanner);

    // Floating 3D Damage / Heal Popup sprite rising cleanly above the affected LP wing
    let dmgPopupTex: THREE.Texture = makeDmgPopupTexture(-500);
    const dmgPopupGeo = new THREE.PlaneGeometry(2.1, 0.66);
    const dmgPopupMat = new THREE.MeshBasicMaterial({
      map: dmgPopupTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const dmgPopupMesh = new THREE.Mesh(dmgPopupGeo, dmgPopupMat);
    dmgPopupMesh.rotation.order = 'YXZ';
    dmgPopupMesh.visible = false;
    scene.add(dmgPopupMesh);

    // 3D Hologram Console Menu Panel (Start Menu / Game Select / Ready Check / Post-Match / Settings)
    let menuPanelTex: THREE.Texture = makeHoloMenuTexture({
      eyebrow: 'TCGFIELD',
      title: 'INITIALIZING',
      icon: 'local',
      accentHex: defaultTint,
      index: 0,
      total: 1,
      footerHint: '',
    });
    const menuPanelGeo = new THREE.PlaneGeometry(4.65, 2.91);
    const menuPanelMat = new THREE.MeshBasicMaterial({
      map: menuPanelTex,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const menuPanelMesh = new THREE.Mesh(menuPanelGeo, menuPanelMat);
    menuPanelMesh.rotation.order = 'YXZ';
    menuPanelMesh.visible = Boolean(stateRef.current.menuVisual);
    scene.add(menuPanelMesh);

    // Subtle 3D field slot pips along a low arc behind the emitter ring (zero small text clutter!)
    const pipGroup = new THREE.Group();
    const pipGeo = new THREE.OctahedronGeometry(0.085, 0);
    const pipMats: THREE.MeshBasicMaterial[] = [];
    const pipMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const pm = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F5F2EA'),
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pipGeo, pm);
      mesh.visible = false;
      pipMats.push(pm);
      pipMeshes.push(mesh);
      pipGroup.add(mesh);
    }
    scene.add(pipGroup);

    // Organic soft radial-glow particles orbiting tightly inside the emitter column
    const particleCount = 120;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    const pAngles = new Float32Array(particleCount);
    const pBaseRadii = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.65 + Math.random() * 0.90;
      pAngles[i] = ang;
      pBaseRadii[i] = rad;
      pPositions[i * 3] = Math.cos(ang) * rad;
      pPositions[i * 3 + 1] = -1.28 + Math.random() * 2.73;
      pPositions[i * 3 + 2] = Math.sin(ang) * rad * 1.15;
      pSpeeds[i] = 0.004 + Math.random() * 0.009;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const particleSpriteTex = makeParticleSpriteTexture();
    const pMat = new THREE.PointsMaterial({
      color: new THREE.Color('#F5F2EA'),
      map: particleSpriteTex,
      size: 0.11,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    const lanceGeo = new THREE.CylinderGeometry(0.08, 0.24, 2.1, 18, 1, true);
    lanceGeo.rotateX(Math.PI / 2);
    const lanceMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#FF5422') },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: ENERGY_LANCE_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lanceMesh = new THREE.Mesh(lanceGeo, lanceMat);
    scene.add(lanceMesh);

    const slashGeo = new THREE.TorusGeometry(1.55, 0.09, 10, 40, Math.PI * 0.88);
    const slashMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF5422'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    scene.add(slashMesh);

    const boltGeo = new THREE.BufferGeometry();
    randomizeBoltGeometry(boltGeo);
    const boltMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#F5F2EA'), transparent: true, opacity: 0 });
    const boltLine = new THREE.Line(boltGeo, boltMat);
    scene.add(boltLine);

    const hexDomeGeo = new THREE.IcosahedronGeometry(1.55, 1);
    const hexDomeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F0B43C'),
      wireframe: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hexDomeMesh = new THREE.Mesh(hexDomeGeo, hexDomeMat);
    scene.add(hexDomeMesh);

    const ringPulseGeo = new THREE.TorusGeometry(1.48, 0.045, 12, 6);
    const ringPulseMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#34D399'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringPulseMesh = new THREE.Mesh(ringPulseGeo, ringPulseMat);
    scene.add(ringPulseMesh);

    // 3D Model (.glb / .gltf) + AnimationMixer
    const gltfLoader = new GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');
    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');

    let loadedModelUrl = '';
    let mixer: THREE.AnimationMixer | null = null;
    let clips: THREE.AnimationClip[] = [];
    let currentAction: THREE.AnimationAction | null = null;
    let activeModelCfg: Model3DConfig | undefined;
    let visualToken = 0;

    const findClip = (key: 'idle' | VfxKind): THREE.AnimationClip | null => {
      if (clips.length === 0) return null;
      const mapped = activeModelCfg?.animations?.[key];
      if (mapped) {
        const exact = clips.find((c) => c.name.toLowerCase() === mapped.toLowerCase());
        if (exact) return exact;
      }
      const fuzzy = clips.find((c) => c.name.toLowerCase().includes(key));
      if (fuzzy) return fuzzy;
      return key === 'idle' ? clips[0] : null;
    };

    const playModelClip = (key: 'idle' | VfxKind, loopOnce: boolean) => {
      if (!mixer) return;
      const clip = findClip(key);
      if (!clip) return;
      const next = mixer.clipAction(clip);
      next.reset();
      if (loopOnce) {
        next.setLoop(THREE.LoopOnce, 1);
        next.clampWhenFinished = false;
      } else {
        next.setLoop(THREE.LoopRepeat, Infinity);
      }
      if (currentAction && currentAction !== next) {
        currentAction.crossFadeTo(next, 0.18, false);
      }
      next.play();
      currentAction = next;
    };

    const clearLoadedModel = () => {
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
      clips = [];
      currentAction = null;
      loadedModelUrl = '';
      while (modelGroup.children.length > 0) {
        const ch = modelGroup.children[0];
        modelGroup.remove(ch);
        disposeObject3D(ch);
      }
    };

    const setSlabTexture = (tex: THREE.Texture) => {
      currentCardTex.dispose();
      currentCardTex = tex;
      slabFaceMat.uniforms.uMap.value = tex;
      slabFaceMat.needsUpdate = true;
    };

    const applyCardFallbackCascade = (
      card: ActiveCard | null,
      g: GameConfig,
      tintHex: string,
      token: number,
      hiddenFaceDown = false,
    ) => {
      // Empty standby field: pure glowing emitter + depth rings + particles + giant 3D LP numerals (zero rectangle!)
      if (!card) {
        cardSlab.visible = false;
        nfcBadgeMesh.visible = false;
        stateRef.current.onVisualTierChange?.('procedural-card-3d', undefined);
        return;
      }

      // Face-down Set / Hidden opponent card: show authentic sealed card back only!
      if (hiddenFaceDown) {
        setSlabTexture(makeCardBackSealedTexture(g, tintHex, stateRef.current.playingCardTheme));
        cardSlab.visible = true;
        nfcBadgeMesh.visible = false;
        stateRef.current.onVisualTierChange?.('procedural-card-3d', undefined);
        return;
      }

      nfcBadgeMesh.visible = Boolean(card.nfcUid);

      // Tier 3 (special): Vector playing card
      if (g.cardSource.type === 'playing-cards' && !card.imageUrl) {
        setSlabTexture(makePlayingCardTexture(card, stateRef.current.playingCardTheme));
        cardSlab.visible = true;
        stateRef.current.onVisualTierChange?.('api-card-3d', undefined);
        return;
      }

      // Tier 3: Real API card graphic on 3D slab (proxy CORS-blocked hosts via /api/card-img for WebGL)
      if (card?.imageUrl) {
        const webglImageUrl = resolveWebglCardImageUrl(card.imageUrl);

        textureLoader.load(
          webglImageUrl,
          (loaded) => {
            if (token !== visualToken) {
              loaded.dispose();
              return;
            }
            loaded.colorSpace = THREE.SRGBColorSpace;
            setSlabTexture(loaded);
            cardSlab.visible = true;
            stateRef.current.onVisualTierChange?.('api-card-3d', undefined);
          },
          undefined,
          () => {
            if (token !== visualToken) return;
            // CDN blocked WebGL CORS (e.g. images.ygoprodeck.com) -> show real full card via 3D CSS layer!
            cardSlab.visible = false;
            stateRef.current.onVisualTierChange?.('api-card-3d', card.imageUrl);
          },
        );
        return;
      }

      // Tier 4: Clarity-enhanced unwarped camera scan on 3D slab
      if (card?.scanThumbUrl) {
        textureLoader.load(
          card.scanThumbUrl,
          (loaded) => {
            if (token !== visualToken) {
              loaded.dispose();
              return;
            }
            loaded.colorSpace = THREE.SRGBColorSpace;
            setSlabTexture(loaded);
            cardSlab.visible = true;
            stateRef.current.onVisualTierChange?.('scan-enhanced-3d', undefined);
          },
          undefined,
          () => {
            if (token !== visualToken) return;
            setSlabTexture(makeReconstructedCardTexture(card, g, tintHex));
            cardSlab.visible = true;
            stateRef.current.onVisualTierChange?.('procedural-card-3d', undefined);
          },
        );
        return;
      }

      // Tier 5: High-DPI reconstructed card with full description & stats on 3D slab
      setSlabTexture(makeReconstructedCardTexture(card, g, tintHex));
      cardSlab.visible = true;
      stateRef.current.onVisualTierChange?.('procedural-card-3d', undefined);
    };

    updateCardBackRef.current = (
      card: ActiveCard | null,
      g: GameConfig,
      scrollNorm: number,
      hiddenFaceDown = false,
      mods?: { atkMod?: number; defMod?: number } | null,
    ) => {
      const tintHex = card?.accentColor ?? '#FF5422';
      slabBackMat.uniforms.uTint.value.set(tintHex);
      const nextBack = makeCardBackInspectTexture(card, g, tintHex, scrollNorm, hiddenFaceDown, mods);
      currentBackTex.dispose();
      currentBackTex = nextBack;
      slabBackMat.uniforms.uMap.value = nextBack;
      slabBackMat.needsUpdate = true;
    };

    let clashToken = 0;
    const setClashOppTexture = (tex: THREE.Texture) => {
      clashOppTex.dispose();
      clashOppTex = tex;
      clashOppFaceMat.uniforms.uMap.value = tex;
      clashOppFaceMat.needsUpdate = true;
    };

    updateClashOppRef.current = (spec: ClashVisualSpec | null, g: GameConfig) => {
      clashToken++;
      const token = clashToken;
      if (!spec) {
        clashOppGroup.visible = false;
        return;
      }
      const oppTint =
        spec.outcomeTone === 'win'
          ? '#2FC27B'
          : spec.outcomeTone === 'loss'
            ? '#FF5422'
            : '#E5A93B';
      clashOppEdgeMat.color.set(oppTint);
      clashOppFaceMat.uniforms.uTint.value.set(oppTint);
      clashOppGroup.visible = true;

      if (spec.oppFaceDown) {
        setClashOppTexture(makeCardBackSealedTexture(g, '#E5A93B', stateRef.current.playingCardTheme));
        return;
      }
      if (g.cardSource.type === 'playing-cards' && !spec.oppCard.imageUrl) {
        setClashOppTexture(makePlayingCardTexture(spec.oppCard, stateRef.current.playingCardTheme));
        return;
      }
      if (spec.oppCard.imageUrl) {
        let url = spec.oppCard.imageUrl;
        try {
          const host = new URL(url).hostname.toLowerCase();
          if (
            host === 'images.ygoprodeck.com' &&
            (window.location.protocol === 'http:' || window.location.protocol === 'https:')
          ) {
            url = `/api/card-img?url=${encodeURIComponent(url)}`;
          }
        } catch {
          // leave original URL
        }
        textureLoader.load(
          url,
          (loaded) => {
            if (token !== clashToken) {
              loaded.dispose();
              return;
            }
            loaded.colorSpace = THREE.SRGBColorSpace;
            setClashOppTexture(loaded);
          },
          undefined,
          () => {
            if (token !== clashToken) return;
            setClashOppTexture(makeReconstructedCardTexture(spec.oppCard, g, oppTint));
          },
        );
        return;
      }
      setClashOppTexture(makeReconstructedCardTexture(spec.oppCard, g, oppTint));
    };

    let activeRollAnim: { kind: UtilityRollEvent['kind']; elapsed: number; duration: number; hold: number } | null = null;
    triggerRollRef.current = (roll: UtilityRollEvent) => {
      activeRollAnim = { kind: roll.kind, elapsed: 0, duration: 1.35, hold: 3.2 };
      coinMesh.visible = roll.kind === 'coin';
      dieMesh.visible = roll.kind !== 'coin';
      dieMat.emissive.set(roll.kind === 'd20' ? '#A855F7' : '#38BDF8');
      rollGroup.visible = true;
    };

    let lastMenuKey = '';
    let menuSwoosh: { elapsed: number; duration: number; dir: number } | null = null;

    updateMenuVisualRef.current = (spec: HoloMenuVisual | null) => {
      if (!spec) {
        menuPanelMesh.visible = false;
        lastMenuKey = '';
        menuSwoosh = null;
        return;
      }
      const nextKey = `${spec.eyebrow}|${spec.index}|${spec.title}`;
      if (lastMenuKey && lastMenuKey !== nextKey) {
        const prevIdxMatch = lastMenuKey.split('|')[1];
        const prevIdx = Number(prevIdxMatch);
        let dir = 1;
        if (Number.isFinite(prevIdx) && spec.total > 1 && prevIdx !== spec.index) {
          const diff = spec.index - prevIdx;
          if (Math.abs(diff) === spec.total - 1) dir = diff > 0 ? -1 : 1;
          else dir = diff > 0 ? 1 : -1;
        }
        menuSwoosh = { elapsed: 0, duration: 0.24, dir };
      }
      lastMenuKey = nextKey;

      const nextTex = makeHoloMenuTexture(spec);
      menuPanelTex.dispose();
      menuPanelTex = nextTex;
      menuPanelMat.map = nextTex;
      menuPanelMat.needsUpdate = true;
      menuPanelMesh.visible = true;
      coneMat.color.set(spec.accentHex);
      depthBackMat.color.set(spec.accentHex);
      rimLight.color.set(spec.accentHex);
      emitterTex.dispose();
      emitterTex = makeEmitterRingTexture(spec.accentHex);
      emitterMat.map = emitterTex;
      emitterMat.needsUpdate = true;
    };
    if (stateRef.current.menuVisual) {
      updateMenuVisualRef.current(stateRef.current.menuVisual);
    }

    let lastYouDeltaVal: number | null = null;
    let lastOppDeltaVal: number | null = null;
    let dmgPopupAnim: { side: 'you' | 'opp'; elapsed: number; duration: number } | null = null;

    // Anime-style rolling 3D LP counter state
    let latestHud: HoloHudData = initHud;
    let hasInitHud = false;
    let dispYouLife = initHud.youLife;
    let dispOppLife = initHud.oppLife;
    let targetYouLife = initHud.youLife;
    let targetOppLife = initHud.oppLife;
    let lastHudRedrawMs = 0;
    let lastRollTickMs = 0;
    let rollStartMs = 0;
    let rollFromYou = initHud.youLife;
    let rollFromOpp = initHud.oppLife;

    const redrawScoreTextures = (youVal: number, oppVal: number) => {
      const h = latestHud;
      const maxLifeVal = h.maxLife ?? Math.max(1, h.youLife, h.oppLife);
      const labelVal = h.lifeLabel ?? 'LP';
      const nextYou = makeHudScoreTexture(
        youVal,
        maxLifeVal,
        labelVal,
        h.youDelta,
        h.youTag,
        h.youTurn,
        h.accentHex,
        'right',
        true,
        h.youTagColor,
        Boolean(h.lowerIsBetter),
      );
      hudScoreYouTex.dispose();
      hudScoreYouTex = nextYou;
      hudScoreYouMat.map = nextYou;
      hudScoreYouMat.needsUpdate = true;

      const nextOpp = makeHudScoreTexture(
        oppVal,
        maxLifeVal,
        labelVal,
        h.oppDelta,
        h.oppTag,
        h.oppTurn,
        '#E5A93B',
        'left',
        false,
        h.oppTagColor,
        Boolean(h.lowerIsBetter),
      );
      hudScoreOppTex.dispose();
      hudScoreOppTex = nextOpp;
      hudScoreOppMat.map = nextOpp;
      hudScoreOppMat.needsUpdate = true;
    };

    updateHudVisualRef.current = (data?: HoloHudData) => {
      const h: HoloHudData = data ?? {
        youLife: 0,
        youTurn: false,
        oppLife: 0,
        oppTurn: false,
        accentHex: defaultTint,
      };
      latestHud = h;

      const curYouD = typeof h.youDelta === 'number' && h.youDelta !== 0 ? h.youDelta : null;
      const curOppD = typeof h.oppDelta === 'number' && h.oppDelta !== 0 ? h.oppDelta : null;
      if (curYouD !== null && curYouD !== lastYouDeltaVal) {
        const tex = makeDmgPopupTexture(curYouD);
        dmgPopupTex.dispose();
        dmgPopupTex = tex;
        dmgPopupMat.map = tex;
        dmgPopupMat.needsUpdate = true;
        dmgPopupAnim = { side: 'you', elapsed: 0, duration: 1.15 };
        dmgPopupMesh.visible = true;
      } else if (curOppD !== null && curOppD !== lastOppDeltaVal) {
        const tex = makeDmgPopupTexture(curOppD);
        dmgPopupTex.dispose();
        dmgPopupTex = tex;
        dmgPopupMat.map = tex;
        dmgPopupMat.needsUpdate = true;
        dmgPopupAnim = { side: 'opp', elapsed: 0, duration: 1.15 };
        dmgPopupMesh.visible = true;
      }
      lastYouDeltaVal = curYouD;
      lastOppDeltaVal = curOppD;

      if (!hasInitHud || (h.youLife === dispYouLife && h.oppLife === dispOppLife)) {
        hasInitHud = true;
        dispYouLife = h.youLife;
        dispOppLife = h.oppLife;
        targetYouLife = h.youLife;
        targetOppLife = h.oppLife;
        rollFromYou = h.youLife;
        rollFromOpp = h.oppLife;
        redrawScoreTextures(Math.round(dispYouLife), Math.round(dispOppLife));
      } else {
        if (h.youLife !== targetYouLife || h.oppLife !== targetOppLife) {
          rollFromYou = dispYouLife;
          rollFromOpp = dispOppLife;
          targetYouLife = h.youLife;
          targetOppLife = h.oppLife;
          rollStartMs = performance.now();
        }
        // Immediately reflect tag/turn/delta changes even while digits are rolling
        redrawScoreTextures(Math.round(dispYouLife), Math.round(dispOppLife));
        lastHudRedrawMs = performance.now();
      }

      const nextBanner = makeHudBannerTexture(h.bannerText ?? '', h.bannerColor ?? h.accentHex);
      hudBannerTex.dispose();
      hudBannerTex = nextBanner;
      hudBannerMat.map = nextBanner;
      hudBannerMat.needsUpdate = true;
      hudBanner.visible = Boolean(h.bannerText && h.bannerText.trim().length > 0);
    };

    updateCardVisualRef.current = (
      card: ActiveCard | null,
      g: GameConfig,
      hiddenFaceDown = false,
      tintOverride?: string,
    ) => {
      visualToken++;
      const token = visualToken;
      const tintHex =
        tintOverride ??
        card?.accentColor ??
        (stateRef.current.player === 'p2' ? '#38bdf8' : (g.vfxTheme.primary ?? '#FF5422'));
      slabFaceMat.uniforms.uTint.value.set(tintHex);
      slabBackMat.uniforms.uTint.value.set(tintHex);
      slabEdgeMat.color.set(tintHex);
      coneMat.color.set(tintHex);
      depthBackMat.color.set(tintHex);
      rimLight.color.set(tintHex);

      emitterTex.dispose();
      emitterTex = makeEmitterRingTexture(tintHex);
      emitterMat.map = emitterTex;
      emitterMat.needsUpdate = true;

      if (hiddenFaceDown) {
        clearLoadedModel();
        applyCardFallbackCascade(card, g, tintHex, token, true);
        return;
      }

      const modelUrl = card?.model3d?.url?.trim() ?? '';
      if (modelUrl) {
        if (modelUrl === loadedModelUrl && modelGroup.children.length > 0) {
          activeModelCfg = card?.model3d;
          cardSlab.visible = false;
          stateRef.current.onVisualTierChange?.(
            clips.length > 0 ? 'model3d-animated' : 'model3d-static',
            undefined,
          );
          return;
        }
        clearLoadedModel();
        activeModelCfg = card?.model3d;
        loadedModelUrl = modelUrl;
        // Temporarily show card cascade while .glb loads (supports persisted idb-asset:// URIs)
        applyCardFallbackCascade(card, g, tintHex, token);

        void resolveAssetUrl(modelUrl).then((resolvedUrl) => {
          if (token !== visualToken || !resolvedUrl) return;
          gltfLoader.load(
          resolvedUrl,
          (gltf) => {
            if (token !== visualToken) {
              disposeObject3D(gltf.scene);
              return;
            }
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            box.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            root.scale.setScalar((2.15 / maxDim) * (card?.model3d?.scale ?? 1.0));
            const sBox = new THREE.Box3().setFromObject(root);
            const center = new THREE.Vector3();
            sBox.getCenter(center);
            root.position.set(
              -center.x,
              -sBox.min.y - 1.35 + (card?.model3d?.yOffset ?? 0),
              -center.z,
            );
            if (card?.model3d?.rotationYDeg) {
              root.rotation.y = THREE.MathUtils.degToRad(card.model3d.rotationYDeg);
            }
            if (card?.model3d?.hologramTint) {
              const tintCol = new THREE.Color(tintHex);
              root.traverse((obj) => {
                if (obj instanceof THREE.Mesh) {
                  obj.material = new THREE.MeshBasicMaterial({
                    color: tintCol,
                    transparent: true,
                    opacity: 0.78,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                  });
                }
              });
            }
            modelGroup.add(root);
            cardSlab.visible = false;

            if (gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(root);
              clips = gltf.animations;
              mixer.addEventListener('finished', () => playModelClip('idle', false));
              playModelClip('idle', false);
              stateRef.current.onVisualTierChange?.('model3d-animated', undefined);
            } else {
              stateRef.current.onVisualTierChange?.('model3d-static', undefined);
            }
          },
          undefined,
          () => {
            if (token !== visualToken) return;
            clearLoadedModel();
            applyCardFallbackCascade(card, g, tintHex, token);
          },
          );
        });
        return;
      }

      clearLoadedModel();
      applyCardFallbackCascade(card, g, tintHex, token);
    };
    updateCardVisualRef.current(stateRef.current.activeCard, stateRef.current.game);

    let activeVfx: {
      kind: VfxKind;
      preset: VfxPresetId;
      from: PlayerId;
      elapsed: number;
      duration: number;
    } | null = null;

    triggerVfxRef.current = (ev: VfxEvent) => {
      const preset = ev.preset ?? defaultVfxPresetForKind(ev.kind);
      activeVfx = {
        kind: ev.kind,
        preset,
        from: ev.from,
        elapsed: 0,
        duration:
          preset === 'lightning-strike'
            ? 0.72
            : preset === 'slash-arc'
              ? 0.62
              : ev.kind === 'scan'
                ? 0.9
                : 1.05,
      };
      const c = new THREE.Color(ev.color || defaultTint);
      vortexMat.uniforms.uColor.value.copy(c);
      waveMat.uniforms.uColor.value.copy(c);
      lanceMat.uniforms.uColor.value.copy(c);
      slashMat.color.copy(c);
      boltMat.color.copy(c);
      hexDomeMat.color.copy(c);
      ringPulseMat.color.copy(c);
      coneMat.color.copy(c);
      if (preset === 'lightning-strike') randomizeBoltGeometry(boltGeo);
      if (ev.kind !== 'scan') playModelClip(ev.kind, true);
    };

    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    const syncViewportSize = (force = false) => {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || container.clientWidth));
      const h = Math.max(1, Math.round(rect.height || container.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!force && w === lastW && h === lastH && dpr === lastDpr) return;
      lastW = w;
      lastH = h;
      lastDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      applyCameraSide(
        stateRef.current.player,
        stateRef.current.headOffset ? { x: smoothHeadX, y: smoothHeadY } : null,
      );
    };
    syncViewportSize(true);

    const orientTimers: number[] = [];
    const onResize = () => syncViewportSize(true);
    const onOrientationChange = () => {
      syncViewportSize(true);
      orientTimers.push(window.setTimeout(() => syncViewportSize(true), 120));
      orientTimers.push(window.setTimeout(() => syncViewportSize(true), 350));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onOrientationChange);
    window.visualViewport?.addEventListener('resize', onResize);
    screen.orientation?.addEventListener?.('change', onOrientationChange);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncViewportSize(false))
        : null;
    resizeObserver?.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      syncViewportSize(true);
      updateCardVisualRef.current?.(
        stateRef.current.activeCard,
        stateRef.current.game,
        stateRef.current.faceDown,
        stateRef.current.scopeTintHex,
      );
      if (stateRef.current.menuVisual) {
        updateMenuVisualRef.current?.(stateRef.current.menuVisual);
      }
      updateHudVisualRef.current?.(stateRef.current.hudData);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resetTransientVfx = () => {
      vortexMat.uniforms.uOpacity.value = 0;
      waveMat.uniforms.uOpacity.value = 0;
      lanceMat.uniforms.uOpacity.value = 0;
      slashMat.opacity = 0;
      boltMat.opacity = 0;
      hexDomeMat.opacity = 0;
      ringPulseMat.opacity = 0;
    };

    let currentRotZ = 0;
    let currentOppRotZ = 0;
    let currentFlipY = 0;
    let currentInspectZ = 0;
    let currentClashMix = 0;
    let smoothHeadX = 0;
    let smoothHeadY = 0;
    let rafId = 0;
    let prev = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      syncViewportSize(false);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = now * 0.001;

      const targetHead = stateRef.current.headOffset ?? { x: 0, y: 0 };
      smoothHeadX += (targetHead.x - smoothHeadX) * Math.min(1, dt * 12);
      smoothHeadY += (targetHead.y - smoothHeadY) * Math.min(1, dt * 12);

      const flipped = Boolean(stateRef.current.cardFlipped);
      currentFlipY += ((flipped ? Math.PI : 0) - currentFlipY) * Math.min(1, dt * 9);
      currentInspectZ += ((flipped ? 0.34 : 0) - currentInspectZ) * Math.min(1, dt * 9);

      applyCameraSide(
        stateRef.current.player,
        stateRef.current.headOffset ? { x: smoothHeadX, y: smoothHeadY } : null,
      );
      if (mixer) mixer.update(dt);

      slabFaceMat.uniforms.uTime.value = t;
      slabBackMat.uniforms.uTime.value = t;
      vortexMat.uniforms.uTime.value = t;
      waveMat.uniforms.uTime.value = t;
      lanceMat.uniforms.uTime.value = t;

      emitterRing.rotation.z = t * 0.28;
      innerRing.rotation.z = -t * 0.55;
      const dirSign = stateRef.current.player === 'p1' ? 1 : -1;
      const depthDir = -dirSign;
      depthBackRing.position.z = depthDir * 1.05;
      depthBackRing.rotation.z = t * 0.14;
      depthInnerRing.position.z = depthDir * 1.65;
      depthInnerRing.rotation.z = -t * 0.22;
      const baseRotY = stateRef.current.player === 'p2' ? Math.PI : 0;

      // Smooth 90° rotation when card is switched to Defense / Blocking / Tapped position
      const targetRotZ =
        stateRef.current.cardPosition === 'defense' || stateRef.current.tapped ? Math.PI / 2 : 0;
      currentRotZ += (targetRotZ - currentRotZ) * Math.min(1, dt * 10);

      // Update minimal 3D field slot pips (hidden when full 3D flanking cards are displayed)
      const activeBoardCards =
        !stateRef.current.gallery &&
        !stateRef.current.menuVisual &&
        !stateRef.current.clashPreview &&
        stateRef.current.fieldBoard &&
        stateRef.current.fieldBoard.length > 0
          ? stateRef.current.fieldBoard
          : null;
      const pips = activeBoardCards ? [] : (stateRef.current.fieldPips ?? []);
      for (let i = 0; i < pipMeshes.length; i++) {
        const pm = pipMeshes[i];
        const info = pips[i];
        if (!info || pips.length <= 1) {
          pm.visible = false;
          continue;
        }
        pm.visible = true;
        const spread = Math.min(2.6, (pips.length - 1) * 0.42);
        const fx = -spread / 2 + (pips.length > 1 ? (i / (pips.length - 1)) * spread : 0);
        pm.position.set(fx * dirSign, -1.42 + (info.backrow ? 0.14 : 0), depthDir * (info.backrow ? 0.55 : 0.25));
        pm.rotation.set(0, t * 0.8 + i * 0.4, info.tapped ? Math.PI / 4 : 0);
        pm.scale.setScalar(info.active ? 1.35 : 0.85);
        pipMats[i].color.set(
          info.active ? '#FF5422' : info.faceDown ? '#A8A296' : info.backrow ? '#E5A93B' : '#38BDF8',
        );
        pipMats[i].opacity = info.active ? 0.95 : 0.55;
      }

      let cardScale = 1.0;
      let lungeZ = 0.0;
      let pulse = 0.0;
      let burstSpread = 0.0;

      resetTransientVfx();

      if (activeVfx) {
        activeVfx.elapsed += dt;
        const k = Math.min(1, activeVfx.elapsed / activeVfx.duration);
        const dir = activeVfx.from === 'p1' ? -1 : 1;

        switch (activeVfx.preset) {
          case 'portal-vortex': {
            const easeOut = 1 - Math.pow(1 - k, 3);
            cardScale = 0.58 + 0.42 * easeOut + Math.sin(k * Math.PI) * 0.09;
            vortexMat.uniforms.uProgress.value = k;
            vortexMat.uniforms.uOpacity.value = Math.sin(k * Math.PI) * 1.1;
            coneMat.opacity = 0.1 + Math.sin(k * Math.PI) * 0.28;
            pulse = (1 - k) * 0.85;
            break;
          }
          case 'ring-burst': {
            const easeOut = 1 - Math.pow(1 - k, 3);
            cardScale = activeVfx.kind === 'summon' ? 0.65 + 0.35 * easeOut : 1.0;
            ringPulseMesh.position.set(0, -1.2 + easeOut * 2.6, 0);
            ringPulseMesh.rotation.set(Math.PI / 2, 0, t * 0.9);
            ringPulseMesh.scale.setScalar(0.75 + easeOut * 0.85);
            ringPulseMat.opacity = (1 - k) * 0.95;
            coneMat.opacity = 0.1 + (1 - k) * 0.22;
            pulse = (1 - k) * 0.55;
            break;
          }
          case 'beam-lance': {
            lungeZ = Math.sin(k * Math.PI) * dir * 0.72;
            lanceMesh.position.set(0, 0.25, -dir * 2.0 + dir * 5.2 * k);
            lanceMesh.scale.set(1, 1, 0.8 + Math.sin(k * Math.PI) * 1.35);
            lanceMat.uniforms.uOpacity.value = Math.sin(k * Math.PI) * 1.05;
            coneMat.opacity = 0.1 + Math.sin(k * Math.PI) * 0.18;
            pulse = Math.sin(k * Math.PI) * 0.65;
            break;
          }
          case 'slash-arc': {
            lungeZ = Math.sin(k * Math.PI) * dir * 0.52;
            slashMesh.position.set(0, 0.25, 0);
            slashMesh.rotation.set(0.35, baseRotY, -1.8 + k * 3.6);
            slashMesh.scale.setScalar(0.85 + Math.sin(k * Math.PI) * 0.45);
            slashMat.opacity = Math.sin(k * Math.PI) * 0.98;
            pulse = Math.sin(k * Math.PI) * 0.7;
            break;
          }
          case 'lightning-strike': {
            const flicker = Math.sin(k * Math.PI * 6) > -0.2 ? 1 : 0.2;
            if (Math.random() < 0.28) randomizeBoltGeometry(boltGeo);
            boltMat.opacity = (1 - k) * flicker;
            waveMat.uniforms.uProgress.value = k;
            waveMat.uniforms.uOpacity.value = (1 - k) * 0.85;
            burstSpread = k * 0.9;
            pulse = (1 - k) * 0.85;
            break;
          }
          case 'shield-hex': {
            hexDomeMesh.position.set(0, 0.15, 0);
            hexDomeMesh.rotation.set(t * 0.4, baseRotY + t * 0.6, 0);
            hexDomeMesh.scale.setScalar(0.75 + Math.sin(k * Math.PI) * 0.45);
            hexDomeMat.opacity = Math.sin(k * Math.PI) * 0.72;
            pulse = Math.sin(k * Math.PI) * 0.4;
            break;
          }
          case 'arcane-pulse': {
            ringPulseMesh.position.set(0, 0.25, 0);
            ringPulseMesh.rotation.set(Math.PI / 2, 0, t * 2.2);
            ringPulseMesh.scale.setScalar(0.7 + k * 1.35);
            ringPulseMat.opacity = (1 - k) * 0.95;
            waveMat.uniforms.uProgress.value = k;
            waveMat.uniforms.uOpacity.value = (1 - k) * 0.95;
            innerRing.position.y = -1.25 + k * 2.6;
            innerRing.scale.setScalar(1.0 + Math.sin(k * Math.PI) * 0.55);
            pulse = Math.sin(k * Math.PI) * 0.75;
            break;
          }
          case 'flame-nova': {
            waveMat.uniforms.uProgress.value = k;
            waveMat.uniforms.uOpacity.value = (1 - k) * 1.15;
            burstSpread = k * 1.5;
            coneMat.opacity = 0.1 + (1 - k) * 0.3;
            pulse = (1 - k) * 0.85;
            break;
          }
        }

        if (k >= 1) {
          activeVfx = null;
          innerRing.position.y = -1.29;
          innerRing.scale.setScalar(1.0);
          coneMat.opacity = 0.08;
          coneMat.color.copy(slabEdgeMat.color);
        }
      } else {
        coneMat.opacity = 0.07 + Math.sin(t * 1.6) * 0.02;
      }

      const isVictoryMenu = stateRef.current.menuVisual?.icon === 'victory';
      const particleSpeedMult = stateRef.current.phase === 'SCANNING' ? 3.5 : isVictoryMenu ? 2.2 : 1;
      pMat.color.set(isVictoryMenu ? '#F5C542' : '#F5F2EA');
      pMat.opacity = isVictoryMenu ? 0.92 : 0.72;
      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = attr.getY(i) + pSpeeds[i] * particleSpeedMult;
        if (y > 1.45) y = -1.28;
        const rad = pBaseRadii[i] + burstSpread;
        const ang = pAngles[i] + t * 0.25;
        attr.setXYZ(i, Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      }
      attr.needsUpdate = true;

      // Low-LP Danger Heartbeat (<= 25% HP calm double-pulse crimson glow on depth ring; skipped for Pokémon Prizes)
      const hd = stateRef.current.hudData;
      const showScoresForPulse = stateRef.current.showScoreHud !== false;
      const maxLp = Math.max(1, hd?.maxLife ?? 1);
      const isLowLp =
        showScoresForPulse &&
        hd &&
        !hd.lowerIsBetter &&
        hd.youLife > 0 &&
        hd.youLife / maxLp <= 0.25;
      if (isLowLp) {
        const beatPhase = (t * 0.92) % 1;
        const pulse1 = Math.exp(-Math.pow((beatPhase - 0.14) / 0.06, 2));
        const pulse2 = 0.75 * Math.exp(-Math.pow((beatPhase - 0.31) / 0.07, 2));
        const hb = Math.min(1, pulse1 + pulse2);
        depthBackMat.color.set('#EF4444');
        depthBackMat.opacity = 0.24 + hb * 0.42;
        emitterMat.opacity = 0.78 + hb * 0.22;
      } else {
        depthBackMat.opacity = 0.28;
        emitterMat.opacity = 0.92;
      }

      const dragFb = stateRef.current.heroDragFeedback;
      const dragNorm = dragFb ? Math.max(-1, Math.min(1, -dragFb.dy / 96)) : 0;
      const dragLiftY = dragNorm * 0.34;
      const dragLungeZ = dragNorm > 0 ? -dirSign * dragNorm * 0.46 : dirSign * Math.abs(dragNorm) * 0.14;
      const dragTiltX = -dragNorm * 0.24;
      const dragPulse = dragFb && dragFb.mode !== 'none' ? Math.abs(dragNorm) * 0.55 : 0;

      slabFaceMat.uniforms.uPulse.value = Math.max(pulse, dragPulse);
      slabBackMat.uniforms.uPulse.value = pulse * 0.35;
      clashOppFaceMat.uniforms.uTime.value = t;
      const clash = stateRef.current.clashPreview;
      currentClashMix += ((clash ? 1 : 0) - currentClashMix) * Math.min(1, dt * 9);
      const clashScale = 1 - currentClashMix * 0.16;
      cardGroup.scale.setScalar(cardScale * clashScale * (1 + Math.max(0, dragNorm) * 0.06));
      cardGroup.position.set(
        -dirSign * 1.18 * currentClashMix,
        0.08 + dragLiftY + Math.sin(t * 2.0) * (flipped ? 0.025 : 0.055),
        lungeZ + dragLungeZ + dirSign * currentInspectZ,
      );
      const cardTrackY = stateRef.current.headOffset
        ? smoothHeadX * 0.22
        : Math.sin(t * 0.85) * 0.08;
      const cardTrackX = stateRef.current.headOffset ? -smoothHeadY * 0.14 : 0;
      cardGroup.rotation.set(
        cardTrackX + dragTiltX,
        baseRotY + currentFlipY + cardTrackY + 0.18 * currentClashMix * dirSign,
        flipped ? 0 : currentRotZ,
      );

      if (clashOppGroup.visible) {
        const oppTargetZ = clash?.oppPosition === 'defense' ? Math.PI / 2 : 0;
        currentOppRotZ += (oppTargetZ - currentOppRotZ) * Math.min(1, dt * 10);
        clashOppGroup.scale.setScalar(0.84 * currentClashMix);
        clashOppGroup.position.set(
          dirSign * 1.18 * currentClashMix,
          0.08 + Math.sin(t * 2.0 + 1.2) * 0.05,
          0,
        );
        clashOppGroup.rotation.set(
          cardTrackX,
          baseRotY + cardTrackY - 0.18 * currentClashMix * dirSign,
          currentOppRotZ,
        );
      }

      if (activeRollAnim) {
        activeRollAnim.elapsed += dt;
        const spinT = Math.min(1, activeRollAnim.elapsed / activeRollAnim.duration);
        const ease = 1 - Math.pow(1 - spinT, 3);
        const spinRem = 1 - ease;
        rollGroup.position.set(0, 0.34 + Math.sin(spinT * Math.PI) * 0.55, dirSign * 0.95);
        rollGroup.rotation.set(
          spinRem * Math.PI * 6,
          baseRotY + spinRem * Math.PI * 8 + (activeRollAnim.kind === 'coin' ? 0 : t * 0.5),
          spinRem * Math.PI * 2,
        );
        if (activeRollAnim.elapsed >= activeRollAnim.hold) {
          activeRollAnim = null;
          rollGroup.visible = false;
        }
      }

      // True 3D foreground score numerals responding to viewer parallax position & orientation
      const hMode: HudParallaxMode = stateRef.current.hudParallaxMode ?? 'track';
      const orientGain = hMode === 'track' ? 1.0 : 0.0;
      const posGain = hMode === 'track' ? 1.0 : 0.0;
      const cant = hMode === 'flat' ? 0.0 : 0.28;
      const floatYou = Math.sin(t * 1.45) * 0.048;
      const floatOpp = Math.sin(t * 1.45 + 1.4) * 0.048;
      const hasFieldBoard = Boolean(activeBoardCards && activeBoardCards.length > 0);
      const scoreX = 2.56 + 0.58 * currentClashMix + (hasFieldBoard ? 0.36 : 0);
      const scoreY = hasFieldBoard ? 0.92 : 0.08;
      const scoreZ = dirSign * (0.74 + (1 - Math.abs(smoothHeadX)) * 0.07 * posGain);

      hudScoreYou.position.set(
        -dirSign * scoreX + smoothHeadX * dirSign * 0.24 * posGain,
        scoreY + floatYou + smoothHeadY * 0.09 * posGain,
        scoreZ,
      );
      hudScoreYou.rotation.set(
        -smoothHeadY * 0.14 * orientGain,
        baseRotY + cant + smoothHeadX * 0.26 * orientGain,
        0,
      );

      hudScoreOpp.position.set(
        dirSign * scoreX + smoothHeadX * dirSign * 0.24 * posGain,
        scoreY + floatOpp + smoothHeadY * 0.09 * posGain,
        scoreZ,
      );
      hudScoreOpp.rotation.set(
        -smoothHeadY * 0.14 * orientGain,
        baseRotY - cant + smoothHeadX * 0.26 * orientGain,
        0,
      );

      const activeGallery = stateRef.current.gallery;
      const showMenu = Boolean(stateRef.current.menuVisual) && !activeGallery;
      const showScores = stateRef.current.showScoreHud !== false && !activeGallery;
      hudScoreYou.visible = showScores;
      hudScoreOpp.visible = showScores;
      if (stateRef.current.fieldHitTestRef) {
        stateRef.current.fieldHitTestRef.current = runFieldHitTest;
      }
      if (stateRef.current.stageHitTestRef) {
        stateRef.current.stageHitTestRef.current = runStageHitTest;
      }
      const backKeyNow = `${stateRef.current.game.id}|${stateRef.current.playingCardTheme?.id ?? ''}`;
      if (backKeyNow !== galleryFallbackBackKey) {
        galleryFallbackBackKey = backKeyNow;
        const nextBack = makeCardBackSealedTexture(
          stateRef.current.game,
          stateRef.current.game.vfxTheme.primary || '#a855f7',
          stateRef.current.playingCardTheme,
        );
        galleryFallbackBackTex.dispose();
        galleryFallbackBackTex = nextBack;
      }

      if (activeGallery) {
        if (galleryModeActive === 'board') {
          for (const sl of gallerySlots) {
            sl.fieldInstanceId = '';
            sl.deckPillMesh.scale.set(1, 1, 1);
            sl.deckPillMesh.position.set(-0.52, -0.96, 0.036);
          }
        }
        galleryModeActive = 'library';
        cardGroup.visible = false;
        clashOppGroup.visible = false;
        menuPanelMesh.visible = false;
        galleryGroup.visible = true;

        const items = activeGallery.items;
        const maxIdx = Math.max(0, items.length - 1);
        const motion = stateRef.current.galleryMotionRef?.current;
        if (motion) {
          if (motion.dragging) {
            galleryScrollPos = motion.pos;
          } else if (motion.targetIndex !== null) {
            const tgt = Math.max(0, Math.min(maxIdx, motion.targetIndex));
            if (Math.abs(tgt - motion.pos) > 8) {
              motion.pos = tgt;
              motion.targetIndex = null;
            } else {
              motion.pos += (tgt - motion.pos) * Math.min(1, dt * 11);
              if (Math.abs(tgt - motion.pos) < 0.008) {
                motion.pos = tgt;
                motion.targetIndex = null;
              }
            }
            galleryScrollPos = motion.pos;
          } else {
            motion.pos += motion.vel * dt;
            motion.vel *= Math.exp(-3.6 * dt);
            if (motion.pos < 0) {
              motion.pos *= Math.exp(-14 * dt);
              motion.vel *= 0.45;
            } else if (motion.pos > maxIdx) {
              motion.pos = maxIdx + (motion.pos - maxIdx) * Math.exp(-14 * dt);
              motion.vel *= 0.45;
            }
            if (Math.abs(motion.vel) < 0.35 && motion.pos >= -0.05 && motion.pos <= maxIdx + 0.05) {
              motion.vel = 0;
              const snap = Math.max(0, Math.min(maxIdx, Math.round(motion.pos)));
              motion.pos += (snap - motion.pos) * Math.min(1, dt * 12);
              if (Math.abs(snap - motion.pos) < 0.004) motion.pos = snap;
            }
            galleryScrollPos = motion.pos;
          }
          const snapped = Math.max(0, Math.min(maxIdx, Math.round(galleryScrollPos)));
          if (snapped !== motion.lastReportedIndex) {
            motion.lastReportedIndex = snapped;
            stateRef.current.onGalleryIndexChange?.(snapped);
          }
        } else {
          const targetIdx = Math.max(0, Math.min(maxIdx, activeGallery.activeIndex));
          if (Math.abs(targetIdx - galleryScrollPos) > 8) {
            galleryScrollPos = targetIdx;
          } else {
            galleryScrollPos += (targetIdx - galleryScrollPos) * Math.min(1, dt * 10);
          }
        }
        const anchorIdx = Math.round(galleryScrollPos);
        if (motion && Math.abs(motion.vel) > 0.15) {
          galleryScrollDir = motion.vel > 0 ? 1 : -1;
        } else if (lastGalleryAnchor >= 0 && anchorIdx !== lastGalleryAnchor) {
          galleryScrollDir = anchorIdx > lastGalleryAnchor ? 1 : -1;
        }
        lastGalleryAnchor = anchorIdx;
        const g = stateRef.current.game;
        const fallbackTint = g.vfxTheme.primary || '#a855f7';

        for (let s = 0; s < GALLERY_SLOTS; s++) {
          const offset = s - GALLERY_CENTER;
          const itemIdx = anchorIdx + offset;
          const sl = gallerySlots[s];
          if (itemIdx < 0 || itemIdx >= items.length) {
            sl.group.visible = false;
            sl.boundKey = '';
            continue;
          }
          const item = items[itemIdx];
          const rel = itemIdx - galleryScrollPos;
          const absRel = Math.abs(rel);
          const isCenter = offset === 0;
          const cardTint = item.card.accentColor ?? fallbackTint;

          const { key, tex } = getOrCreateGalleryTex(item, g, cardTint);
          if (sl.boundKey !== key || sl.frontMat.uniforms.uMap.value !== tex) {
            sl.boundKey = key;
            sl.frontMat.uniforms.uMap.value = tex;
            sl.frontMat.needsUpdate = true;
          }
          sl.frontMat.uniforms.uTint.value.set(isCenter ? cardTint : '#a855f7');
          sl.frontMat.uniforms.uTime.value = t;
          sl.frontMat.uniforms.uPulse.value = isCenter ? 0.35 : 0.05;
          sl.edgeMat.color.set(isCenter ? cardTint : '#6d28d9');
          sl.nfcMesh.visible = Boolean(item.ownedNfc || item.card.nfcUid);

          if ((item.deckCount ?? 0) > 0) {
            const pTex = getDeckPillTex(item.deckCount!, 'deck');
            if (sl.deckPillMat.map !== pTex) {
              sl.deckPillMat.map = pTex;
              sl.deckPillMat.needsUpdate = true;
            }
            sl.deckPillMesh.visible = true;
          } else if ((item.ownedCount ?? 0) > 0) {
            const pTex = getDeckPillTex(item.ownedCount!, 'owned');
            if (sl.deckPillMat.map !== pTex) {
              sl.deckPillMat.map = pTex;
              sl.deckPillMat.needsUpdate = true;
            }
            sl.deckPillMesh.visible = true;
          } else {
            sl.deckPillMesh.visible = false;
          }

          if (isCenter) {
            const scrollNorm = stateRef.current.inspectScroll ?? 0;
            const statsSig = `${item.card.stats?.hp ?? ''}|${item.card.effect?.length ?? 0}`;
            const backKey = `${item.card.id}|${statsSig}|${Math.round(scrollNorm * 40)}|${g.id}`;
            if (backKey !== galleryCenterBackKey) {
              galleryCenterBackKey = backKey;
              const nextBack = makeCardBackInspectTexture(item.card, g, cardTint, scrollNorm);
              galleryCenterBackTex.dispose();
              galleryCenterBackTex = nextBack;
              sl.backMat.uniforms.uMap.value = nextBack;
              sl.backMat.needsUpdate = true;
            }
            sl.backMat.uniforms.uTint.value.set(cardTint);
            sl.backMat.uniforms.uTime.value = t;
            sl.backMat.uniforms.uPulse.value = 0.2;
          } else if (sl.backMat.uniforms.uMap.value !== galleryFallbackBackTex) {
            sl.backMat.uniforms.uMap.value = galleryFallbackBackTex;
            sl.backMat.needsUpdate = true;
          }

          const focus = Math.max(0, 1 - absRel);
          const smoothFocus = focus * focus * (3 - 2 * focus);
          const bobAmp = isCenter ? 0.052 : 0.045;
          const x = (rel * 2.02 + Math.sign(rel) * Math.min(1, absRel) * 0.56) * dirSign;
          const y =
            -0.04 * smoothFocus +
            Math.sin(t * 1.9 + itemIdx * 0.95) * bobAmp -
            absRel * 0.03;
          const z =
            smoothFocus * 0.52 * dirSign -
            absRel * 0.58 * dirSign +
            (isCenter ? dirSign * currentInspectZ : 0);
          const flankScale = Math.max(0.6, 0.78 - Math.max(0, absRel - 1) * 0.12);
          const sc = flankScale + smoothFocus * 0.54;

          sl.group.position.set(x, y, z);
          sl.group.scale.setScalar(sc);
          sl.group.rotation.set(
            cardTrackX,
            baseRotY - rel * 0.24 * dirSign + cardTrackY + (isCenter ? currentFlipY : 0),
            0,
          );
          sl.group.visible = true;
        }

        const winKey = `${anchorIdx}|${galleryScrollDir}|${items.length}|${g.id}|${stateRef.current.playingCardTheme?.id ?? ''}`;
        if (winKey !== lastWindowKey) {
          lastWindowKey = winKey;
          syncGallerySlidingWindow(items, anchorIdx, galleryScrollDir, g, fallbackTint);
        }
      } else if (showMenu) {
        if (galleryModeActive !== 'none') {
          releaseAllGalleryTextures();
          for (const sl of gallerySlots) {
            sl.fieldInstanceId = '';
            sl.deckPillMesh.scale.set(1, 1, 1);
            sl.deckPillMesh.position.set(-0.52, -0.96, 0.036);
          }
          galleryModeActive = 'none';
        }
        galleryGroup.visible = false;
        cardGroup.visible = false;
        clashOppGroup.visible = false;
        menuPanelMesh.visible = true;
        let swooshX = 0;
        let swooshYaw = 0;
        if (menuSwoosh) {
          menuSwoosh.elapsed += dt;
          const k = Math.min(1, menuSwoosh.elapsed / menuSwoosh.duration);
          const rem = 1 - k;
          const damped = rem * rem;
          swooshX = menuSwoosh.dir * 0.42 * damped * dirSign;
          swooshYaw = -menuSwoosh.dir * 0.28 * damped;
          if (k >= 1) menuSwoosh = null;
        }
        menuPanelMesh.position.set(
          smoothHeadX * dirSign * 0.14 * posGain + swooshX,
          0.26 + Math.sin(t * 1.55) * 0.04 + smoothHeadY * 0.07 * posGain,
          dirSign * 0.34,
        );
        menuPanelMesh.rotation.set(
          -smoothHeadY * 0.10 * orientGain,
          baseRotY + smoothHeadX * 0.18 * orientGain + swooshYaw,
          0,
        );
      } else {
        menuPanelMesh.visible = false;
        cardGroup.visible = true;

        if (activeBoardCards && activeBoardCards.length > 0) {
          if (galleryModeActive === 'library') {
            releaseAllGalleryTextures();
          }
          const enteringBoard = galleryModeActive !== 'board';
          galleryModeActive = 'board';
          galleryGroup.visible = true;

          const g = stateRef.current.game;
          const fallbackTint = g.vfxTheme.primary || '#38BDF8';
          const frontList = activeBoardCards.filter((c) => !c.backrow).slice(0, 4);
          const backList = activeBoardCards
            .filter((c) => c.backrow)
            .slice(0, Math.max(0, GALLERY_SLOTS - frontList.length));
          const ordered: Array<{
            spec: HoloFieldCardSpec;
            row: 'front' | 'back';
            idxInRow: number;
          }> = [
            ...frontList.map((spec, idxInRow) => ({ spec, row: 'front' as const, idxInRow })),
            ...backList.map((spec, idxInRow) => ({ spec, row: 'back' as const, idxInRow })),
          ];

          const frontXSlots = [-1.88, 1.88, -2.92, 2.92];
          const frontYSlots = [-0.34, -0.34, -0.52, -0.52];
          const frontZSlots = [-0.56, -0.56, -1.04, -1.04];
          const frontScales = [0.54, 0.54, 0.45, 0.45];

          const hasFront = frontList.length > 0;
          const backXSlots = hasFront ? [-1.66, 1.66, -2.58, 2.58, 0] : [-1.88, 1.88, -2.84, 2.84, 0];
          const backY = hasFront ? -1.12 : -0.54;
          const backZ = hasFront ? -0.92 : -0.76;
          const backScale = hasFront ? 0.42 : 0.49;

          const lerpK = enteringBoard ? 1 : Math.min(1, dt * 10);

          for (let s = 0; s < GALLERY_SLOTS; s++) {
            const sl = gallerySlots[s];
            const entry = ordered[s];
            if (!entry) {
              sl.group.visible = false;
              sl.fieldInstanceId = '';
              continue;
            }
            const { spec, row, idxInRow } = entry;
            const wasNew = !sl.group.visible || sl.fieldInstanceId !== spec.instanceId;
            sl.fieldInstanceId = spec.instanceId;

            const cardTint = spec.faceDown
              ? '#E5A93B'
              : (spec.badgeColor ?? spec.card.accentColor ?? fallbackTint);

            if (spec.faceDown) {
              const sealedKey = `sealed|${galleryFallbackBackKey}`;
              if (sl.boundKey !== sealedKey || sl.frontMat.uniforms.uMap.value !== galleryFallbackBackTex) {
                sl.boundKey = sealedKey;
                sl.frontMat.uniforms.uMap.value = galleryFallbackBackTex;
                sl.frontMat.needsUpdate = true;
              }
            } else {
              const { key, tex } = getOrCreateGalleryTex(
                { id: spec.instanceId, card: spec.card, ownedNfc: spec.ownedNfc },
                g,
                cardTint,
              );
              if (sl.boundKey !== key || sl.frontMat.uniforms.uMap.value !== tex) {
                sl.boundKey = key;
                sl.frontMat.uniforms.uMap.value = tex;
                sl.frontMat.needsUpdate = true;
              }
            }

            if (sl.backMat.uniforms.uMap.value !== galleryFallbackBackTex) {
              sl.backMat.uniforms.uMap.value = galleryFallbackBackTex;
              sl.backMat.needsUpdate = true;
            }

            sl.frontMat.uniforms.uTint.value.set(cardTint);
            sl.frontMat.uniforms.uTime.value = t;
            sl.frontMat.uniforms.uPulse.value = spec.faceDown ? 0.12 : 0.08;
            sl.edgeMat.color.set(cardTint);
            sl.nfcMesh.visible = Boolean(spec.ownedNfc && !spec.faceDown);

            if (spec.badgeLabel) {
              const pTex = getFieldPillTex(spec.badgeLabel, spec.badgeColor ?? cardTint);
              if (sl.deckPillMat.map !== pTex) {
                sl.deckPillMat.map = pTex;
                sl.deckPillMat.needsUpdate = true;
              }
              sl.deckPillMesh.scale.set(1.22, 1.0, 1);
              sl.deckPillMesh.position.set(0, -0.96, 0.036);
              sl.deckPillMesh.visible = true;
            } else {
              sl.deckPillMesh.visible = false;
            }

            const baseX = row === 'front' ? frontXSlots[idxInRow] : backXSlots[idxInRow % backXSlots.length];
            const baseY = row === 'front' ? frontYSlots[idxInRow] : backY;
            const baseZ = row === 'front' ? frontZSlots[idxInRow] : backZ;
            const targetScale = row === 'front' ? frontScales[idxInRow] : backScale;
            const bob = Math.sin(t * 1.7 + s * 1.15) * 0.032;

            const tx = baseX * dirSign + smoothHeadX * dirSign * 0.10 * posGain;
            const ty = baseY + bob + smoothHeadY * 0.05 * posGain;
            const tz = baseZ * dirSign;

            const yawTowardCenter = -Math.sign(baseX) * (row === 'front' ? 0.22 : 0.14) * dirSign;
            const targetRotX = (row === 'back' ? -0.12 : 0) + cardTrackX * 0.5;
            const targetRotY = baseRotY + yawTowardCenter + cardTrackY * 0.5;
            const targetRotZ = spec.position === 'defense' || spec.tapped ? Math.PI / 2 : 0;

            const k = wasNew ? 1 : lerpK;
            sl.group.position.x += (tx - sl.group.position.x) * k;
            sl.group.position.y += (ty - sl.group.position.y) * k;
            sl.group.position.z += (tz - sl.group.position.z) * k;
            const curSc = sl.group.scale.x || targetScale;
            sl.group.scale.setScalar(curSc + (targetScale - curSc) * k);
            sl.group.rotation.x += (targetRotX - sl.group.rotation.x) * k;
            sl.group.rotation.y += (targetRotY - sl.group.rotation.y) * k;
            sl.group.rotation.z += (targetRotZ - sl.group.rotation.z) * k;
            sl.group.visible = true;
          }
        } else {
          if (galleryModeActive === 'library') {
            releaseAllGalleryTextures();
          }
          if (galleryModeActive !== 'none') {
            for (const sl of gallerySlots) {
              sl.group.visible = false;
              sl.fieldInstanceId = '';
              sl.deckPillMesh.scale.set(1, 1, 1);
              sl.deckPillMesh.position.set(-0.52, -0.96, 0.036);
            }
            galleryModeActive = 'none';
          }
          galleryGroup.visible = false;
        }
      }

      // Anime-style rolling 3D LP counter (0.55 s eased roll + throttled ~22fps redraw + 65ms Duel-Disk tick)
      const isRolling = dispYouLife !== targetYouLife || dispOppLife !== targetOppLife;
      if (isRolling) {
        const rollDurationMs = 550;
        const rk = Math.min(1, (now - rollStartMs) / rollDurationMs);
        const eased = 1 - Math.pow(1 - rk, 3);
        const prevYou = dispYouLife;
        const prevOpp = dispOppLife;
        dispYouLife = rollFromYou + (targetYouLife - rollFromYou) * eased;
        dispOppLife = rollFromOpp + (targetOppLife - rollFromOpp) * eased;

        const arrived = rk >= 1 || (Math.abs(targetYouLife - dispYouLife) < 1 && Math.abs(targetOppLife - dispOppLife) < 1);
        if (arrived) {
          dispYouLife = targetYouLife;
          dispOppLife = targetOppLife;
          redrawScoreTextures(Math.round(dispYouLife), Math.round(dispOppLife));
          lastHudRedrawMs = now;
        } else if (now - lastHudRedrawMs >= 45) {
          redrawScoreTextures(Math.round(dispYouLife), Math.round(dispOppLife));
          lastHudRedrawMs = now;
        }

        if (now - lastRollTickMs >= 65) {
          const youMoving = Math.abs(targetYouLife - prevYou) >= 1;
          const pos = youMoving ? targetYouLife > prevYou : targetOppLife > prevOpp;
          playLpRollTick(pos);
          lastRollTickMs = now;
        }
      }

      if (dmgPopupAnim) {
        dmgPopupAnim.elapsed += dt;
        const k = Math.min(1, dmgPopupAnim.elapsed / dmgPopupAnim.duration);
        const easeOut = 1 - Math.pow(1 - k, 3);
        const popScale =
          k < 0.18 ? 0.68 + (k / 0.18) * 0.36 : k < 0.38 ? 1.04 - ((k - 0.18) / 0.20) * 0.14 : 0.90;
        const fadeOut = k > 0.65 ? Math.max(0, 1 - (k - 0.65) / 0.35) : 1.0;
        const sideSign = dmgPopupAnim.side === 'you' ? -1 : 1;
        dmgPopupMesh.visible = !showMenu;
        dmgPopupMesh.scale.setScalar(popScale);
        dmgPopupMesh.position.set(
          dirSign * sideSign * 2.35 + smoothHeadX * dirSign * 0.18 * posGain,
          0.12 + easeOut * 0.62 + smoothHeadY * 0.06 * posGain,
          dirSign * 0.92,
        );
        dmgPopupMesh.rotation.set(
          -smoothHeadY * 0.12 * orientGain,
          baseRotY + smoothHeadX * 0.20 * orientGain,
          0,
        );
        dmgPopupMat.opacity = fadeOut;
        if (k >= 1) {
          dmgPopupAnim = null;
          dmgPopupMesh.visible = false;
          dmgPopupMat.opacity = 0;
        }
      }

      hudBanner.visible = Boolean(stateRef.current.hudData?.bannerText?.trim()) && !showMenu;
      hudBanner.scale.setScalar(activeGallery ? 1.14 : 1.0);
      hudBanner.position.set(
        smoothHeadX * dirSign * 0.08 * posGain,
        (activeGallery ? 1.78 : 1.62) + smoothHeadY * 0.05 * posGain,
        dirSign * 0.44,
      );
      hudBanner.rotation.set(
        (hMode === 'flat' ? 0.0 : 0.08) - smoothHeadY * 0.10 * orientGain,
        baseRotY + smoothHeadX * 0.14 * orientGain,
        0,
      );

      renderer.render(scene, camera);
    };

    const onVisibility = () => {
      if (!document.hidden) prev = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.visualViewport?.removeEventListener('resize', onResize);
      screen.orientation?.removeEventListener?.('change', onOrientationChange);
      resizeObserver?.disconnect();
      for (const id of orientTimers) window.clearTimeout(id);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      clearLoadedModel();
      currentCardTex.dispose();
      currentBackTex.dispose();
      hudScoreYouTex.dispose();
      hudScoreOppTex.dispose();
      hudBannerTex.dispose();
      hudScoreGeo.dispose();
      hudBannerGeo.dispose();
      pipGeo.dispose();
      pipMats.forEach((m) => m.dispose());
      hudScoreYouMat.dispose();
      hudScoreOppMat.dispose();
      hudBannerMat.dispose();
      dmgPopupTex.dispose();
      dmgPopupGeo.dispose();
      dmgPopupMat.dispose();
      menuPanelTex.dispose();
      menuPanelGeo.dispose();
      menuPanelMat.dispose();
      emitterTex.dispose();
      emitterGeo.dispose();
      innerGeo.dispose();
      depthBackGeo.dispose();
      depthBackMat.dispose();
      depthInnerGeo.dispose();
      depthInnerMat.dispose();
      coneGeo.dispose();
      vortexGeo.dispose();
      vortexMat.dispose();
      waveGeo.dispose();
      waveMat.dispose();
      slabGeo.dispose();
      slabEdgeMat.dispose();
      slabFaceMat.dispose();
      slabBackMat.dispose();
      nfcBadgeTex.dispose();
      nfcBadgeGeo.dispose();
      nfcBadgeMat.dispose();
      gallerySlotGeo.dispose();
      galleryDeckPillGeo.dispose();
      galleryFallbackTex.dispose();
      galleryFallbackBackTex.dispose();
      galleryCenterBackTex.dispose();
      gallerySlots.forEach((sl) => {
        sl.frontMat.dispose();
        sl.backMat.dispose();
        sl.edgeMat.dispose();
        sl.deckPillMat.dispose();
      });
      galleryTexCache.forEach((entry) => entry.tex.dispose());
      galleryTexCache.clear();
      deckPillTexCache.forEach((tex) => tex.dispose());
      deckPillTexCache.clear();
      pGeo.dispose();
      particleSpriteTex.dispose();
      pMat.dispose();
      lanceGeo.dispose();
      lanceMat.dispose();
      slashGeo.dispose();
      slashMat.dispose();
      boltGeo.dispose();
      boltMat.dispose();
      hexDomeGeo.dispose();
      hexDomeMat.dispose();
      ringPulseGeo.dispose();
      ringPulseMat.dispose();
      clashOppTex.dispose();
      clashOppEdgeMat.dispose();
      clashOppFaceMat.dispose();
      coinGeo.dispose();
      coinMat.dispose();
      dieGeo.dispose();
      dieMat.dispose();
      dieWire.geometry.dispose();
      (dieWire.material as THREE.Material).dispose();
      renderer.dispose();
      if (stateRef.current.fieldHitTestRef) {
        stateRef.current.fieldHitTestRef.current = null;
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally mounted once per arena session; reactive updates go via refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    updateCardVisualRef.current?.(activeCard, game, faceDown, scopeTintHex);
  }, [activeCard, game, faceDown, scopeTintHex, playingCardTheme]);

  useEffect(() => {
    updateCardBackRef.current?.(activeCard, game, inspectScroll, faceDown, statMods);
  }, [activeCard, game, inspectScroll, faceDown, statMods]);

  useEffect(() => {
    updateClashOppRef.current?.(clashPreview ?? null, game);
  }, [clashPreview, game]);

  useEffect(() => {
    if (utilityRoll) triggerRollRef.current?.(utilityRoll);
  }, [utilityRoll]);

  useEffect(() => {
    updateMenuVisualRef.current?.(menuVisual ?? null);
  }, [menuVisual]);

  useEffect(() => {
    updateHudVisualRef.current?.(hudData);
  }, [hudData]);

  useEffect(() => {
    if (vfxEvent) triggerVfxRef.current?.(vfxEvent);
  }, [vfxEvent]);

  const mirrorClass =
    mirrorMode === 'flip-y' ? 'stage-mirror-y' : mirrorMode === 'flip-x' ? 'stage-mirror-x' : '';

  return <div ref={containerRef} className={`hologram-stage ${mirrorClass}`} />;
}
