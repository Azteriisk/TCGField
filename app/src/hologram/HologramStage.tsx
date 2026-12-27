import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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

interface HologramStageProps {
  game: GameConfig;
  player: PlayerId;
  phase: DuelPhase;
  activeCard: ActiveCard | null;
  cardPosition?: CardPosition;
  vfxEvent: VfxEvent | null;
  mirrorMode: MirrorMode;
  headOffset?: { x: number; y: number } | null;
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

/** Custom Dark Field Instrument standard 52-card + Joker deck (63:88 ratio) */
function makePlayingCardTexture(card: ActiveCard): THREE.CanvasTexture {
  const w = 630;
  const h = 880;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rankRaw = String(card.stats.rank ?? 'A').toUpperCase();
  const isJoker = rankRaw.includes('JOKER') || card.name.toLowerCase().includes('joker');
  const suitStr = String(card.stats.suit ?? '♠');
  const suit = suitStr.slice(0, 1);
  const isRed =
    !isJoker &&
    (String(card.stats.color ?? '').toLowerCase() === 'red' || suit === '♥' || suit === '♦');

  const ink = isJoker ? '#E5A93B' : isRed ? '#FF5422' : '#F5F2EA';
  const accent = isJoker ? '#FF5422' : isRed ? '#E5A93B' : '#E5A93B';
  const pipStroke = isRed || isJoker ? undefined : 'rgba(229, 169, 59, 0.55)';

  // Matte carbon stock + subtle drafting grain lines
  ctx.fillStyle = '#121211';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(242, 239, 233, 0.035)';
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
  ctx.strokeStyle = '#2E2C28';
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
  ctx.fillStyle = '#A39D92';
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
  ctx.fillStyle = '#181816';
  ctx.fillRect(wellX, wellY, wellW, wellH);
  ctx.strokeStyle = 'rgba(242, 239, 233, 0.22)';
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

export function HologramStage({
  game,
  player,
  phase,
  activeCard,
  cardPosition = 'attack',
  vfxEvent,
  mirrorMode,
  headOffset = null,
  onVisualTierChange,
}: HologramStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ game, player, phase, activeCard, cardPosition, headOffset, onVisualTierChange });
  stateRef.current = { game, player, phase, activeCard, cardPosition, headOffset, onVisualTierChange };

  const triggerVfxRef = useRef<((ev: VfxEvent) => void) | null>(null);
  const updateCardVisualRef = useRef<((card: ActiveCard | null, game: GameConfig) => void) | null>(
    null,
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 1);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100,
    );

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.5);
    keyLight.position.set(3.5, 5.0, 4.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xff7744, 0.9);
    rimLight.position.set(-4.0, 2.5, -4.0);
    scene.add(rimLight);

    const applyCameraSide = (p: PlayerId, offset: { x: number; y: number } | null) => {
      const dirSign = p === 'p1' ? 1 : -1;
      const baseZ = 5.4;
      if (!offset) {
        camera.position.set(0, 0.45, dirSign * baseZ);
        camera.lookAt(0, 0.1, 0);
        camera.updateProjectionMatrix();
        return;
      }
      const eyeX = offset.x * 1.35 * dirSign;
      const eyeY = 0.45 + offset.y * 0.85;
      const eyeZ = dirSign * baseZ;
      const dist = baseZ;
      const near = 0.1;
      const far = 100;
      const halfH = Math.tan(THREE.MathUtils.degToRad(42) / 2) * dist;
      const halfW = halfH * camera.aspect;
      const relX = -eyeX * dirSign;
      const relY = 0.1 - eyeY;
      camera.position.set(eyeX, eyeY, eyeZ);
      camera.lookAt(eyeX, eyeY - 0.35, 0);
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
    emitterRing.position.y = -1.28;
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
    innerRing.position.y = -1.25;
    scene.add(innerRing);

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

    // True 3D Card Slab (63:88 trading card proportion with metallic glowing edge rim)
    const cardGroup = new THREE.Group();
    const slabGeo = new THREE.BoxGeometry(1.9, 2.66, 0.055);
    let currentCardTex: THREE.Texture = makeReconstructedCardTexture(
      null,
      stateRef.current.game,
      defaultTint,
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
    // Box faces: +X, -X, +Y, -Y, +Z (front), -Z (front too so both P1/P2 cameras see card art)
    const cardSlab = new THREE.Mesh(slabGeo, [
      slabEdgeMat,
      slabEdgeMat,
      slabEdgeMat,
      slabEdgeMat,
      slabFaceMat,
      slabFaceMat,
    ]);
    cardGroup.add(cardSlab);

    const modelGroup = new THREE.Group();
    cardGroup.add(modelGroup);
    cardGroup.position.y = 0.25;
    scene.add(cardGroup);

    // Particles
    const particleCount = 120;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    const pAngles = new Float32Array(particleCount);
    const pBaseRadii = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.85 + Math.random() * 1.15;
      pAngles[i] = ang;
      pBaseRadii[i] = rad;
      pPositions[i * 3] = Math.cos(ang) * rad;
      pPositions[i * 3 + 1] = -1.25 + Math.random() * 2.8;
      pPositions[i * 3 + 2] = Math.sin(ang) * rad;
      pSpeeds[i] = 0.004 + Math.random() * 0.009;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: new THREE.Color('#F5F2EA'),
      size: 0.05,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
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

    const applyCardFallbackCascade = (card: ActiveCard | null, g: GameConfig, tintHex: string, token: number) => {
      // Tier 3 (special): Vector playing card
      if (card && g.cardSource.type === 'playing-cards' && !card.imageUrl) {
        setSlabTexture(makePlayingCardTexture(card));
        cardSlab.visible = true;
        stateRef.current.onVisualTierChange?.('api-card-3d', undefined);
        return;
      }

      // Tier 3: Real API card graphic on 3D slab (CORS-safe HTML 3D layer for hosts without ACAO)
      if (card?.imageUrl) {
        let skipWebglCors = false;
        try {
          const host = new URL(card.imageUrl).hostname.toLowerCase();
          skipWebglCors = host === 'images.ygoprodeck.com';
        } catch {
          skipWebglCors = false;
        }
        if (skipWebglCors) {
          cardSlab.visible = false;
          stateRef.current.onVisualTierChange?.('api-card-3d', card.imageUrl);
          return;
        }

        textureLoader.load(
          card.imageUrl,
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

    updateCardVisualRef.current = (card: ActiveCard | null, g: GameConfig) => {
      visualToken++;
      const token = visualToken;
      const tintHex = card?.accentColor ?? '#FF5422';
      slabFaceMat.uniforms.uTint.value.set(tintHex);
      slabEdgeMat.color.set(tintHex);
      coneMat.color.set(tintHex);
      rimLight.color.set(tintHex);

      emitterTex.dispose();
      emitterTex = makeEmitterRingTexture(tintHex);
      emitterMat.map = emitterTex;
      emitterMat.needsUpdate = true;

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

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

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
    let rafId = 0;
    let prev = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = now * 0.001;

      applyCameraSide(stateRef.current.player, stateRef.current.headOffset);
      if (mixer) mixer.update(dt);

      slabFaceMat.uniforms.uTime.value = t;
      vortexMat.uniforms.uTime.value = t;
      waveMat.uniforms.uTime.value = t;
      lanceMat.uniforms.uTime.value = t;

      emitterRing.rotation.z = t * 0.28;
      innerRing.rotation.z = -t * 0.55;
      const baseRotY = stateRef.current.player === 'p2' ? Math.PI : 0;

      // Smooth 90° rotation when card is switched to Defense / Blocking position
      const targetRotZ = stateRef.current.cardPosition === 'defense' ? Math.PI / 2 : 0;
      currentRotZ += (targetRotZ - currentRotZ) * Math.min(1, dt * 10);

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
          innerRing.position.y = -1.25;
          innerRing.scale.setScalar(1.0);
          coneMat.opacity = 0.08;
        }
      } else {
        coneMat.opacity = 0.07 + Math.sin(t * 1.6) * 0.02;
      }

      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = attr.getY(i) + pSpeeds[i] * (stateRef.current.phase === 'SCANNING' ? 3.5 : 1);
        if (y > 1.75) y = -1.25;
        const rad = pBaseRadii[i] + burstSpread;
        const ang = pAngles[i] + t * 0.25;
        attr.setXYZ(i, Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      }
      attr.needsUpdate = true;

      slabFaceMat.uniforms.uPulse.value = pulse;
      cardGroup.scale.setScalar(cardScale);
      cardGroup.position.set(0, 0.28 + Math.sin(t * 2.0) * 0.09, lungeZ);
      cardGroup.rotation.set(0, baseRotY + Math.sin(t * 0.85) * 0.1, currentRotZ);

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
      clearLoadedModel();
      currentCardTex.dispose();
      emitterTex.dispose();
      emitterGeo.dispose();
      innerGeo.dispose();
      coneGeo.dispose();
      vortexGeo.dispose();
      vortexMat.dispose();
      waveGeo.dispose();
      waveMat.dispose();
      slabGeo.dispose();
      slabEdgeMat.dispose();
      slabFaceMat.dispose();
      pGeo.dispose();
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
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally mounted once per arena session; reactive updates go via refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    updateCardVisualRef.current?.(activeCard, game);
  }, [activeCard, game]);

  useEffect(() => {
    if (vfxEvent) triggerVfxRef.current?.(vfxEvent);
  }, [vfxEvent]);

  const mirrorClass =
    mirrorMode === 'flip-y' ? 'stage-mirror-y' : mirrorMode === 'flip-x' ? 'stage-mirror-x' : '';

  return <div ref={containerRef} className={`hologram-stage ${mirrorClass}`} />;
}
