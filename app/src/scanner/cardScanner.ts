export interface ScanFrameAnalysis {
  previewDataUrl: string;
  visualHash: string;
  artScore: number;         // 0..100 heuristic score (artwork vs uniform back/empty)
  isLikelyCardArt: boolean;
}

const OUT_W = 252; // 63:88 trading card aspect ratio
const OUT_H = 352;
const SQRT2 = Math.SQRT2;

export function computeVisualHash(source: HTMLCanvasElement): string {
  const hashCanvas = document.createElement('canvas');
  hashCanvas.width = 8;
  hashCanvas.height = 8;
  const ctx = hashCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, 8, 8);
  const { data } = ctx.getImageData(0, 0, 8, 8);
  const lumas: number[] = [];
  let sum = 0;
  for (let i = 0; i < 64; i++) {
    const o = i * 4;
    const l = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    lumas.push(l);
    sum += l;
  }
  const mean = sum / 64;
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    let nibble = 0;
    for (let b = 0; b < 4; b++) {
      if (lumas[i + b] >= mean) nibble |= 1 << (3 - b);
    }
    hex += nibble.toString(16);
  }
  return hex;
}

function computeArtScore(canvas: HTMLCanvasElement): number {
  const w = 64;
  const h = 88;
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;
  ctx.drawImage(canvas, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const luma = new Float32Array(w * h);
  let satSum = 0;
  let topLuma = 0;
  let botLuma = 0;
  const halfPixels = (w * h) / 2;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      satSum += maxC > 0 ? (maxC - minC) / maxC : 0;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[idx] = l;
      if (y < h / 2) topLuma += l;
      else botLuma += l;
    }
  }

  let edgeEnergy = 0;
  let edgeCount = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -luma[i - w - 1] + luma[i - w + 1] +
        -2 * luma[i - 1] + 2 * luma[i + 1] +
        -luma[i + w - 1] + luma[i + w + 1];
      const gy =
        -luma[i - w - 1] - 2 * luma[i - w] - luma[i - w + 1] +
        luma[i + w - 1] + 2 * luma[i + w] + luma[i + w + 1];
      edgeEnergy += Math.hypot(gx, gy);
      edgeCount++;
    }
  }

  const avgEdge = edgeCount > 0 ? edgeEnergy / edgeCount : 0;
  const avgSat = satSum / (w * h);
  const asym = Math.abs(topLuma / halfPixels - botLuma / halfPixels);

  // Weighted heuristic: card art has stronger edge detail + asymmetric top/bottom luma vs uniform backs
  const edgePts = Math.min(55, (avgEdge / 90) * 55);
  const satPts = Math.min(25, avgSat * 45);
  const asymPts = Math.min(20, (asym / 32) * 20);
  return Math.round(Math.max(0, Math.min(100, edgePts + satPts + asymPts)));
}

/**
 * Auto-levels contrast (3rd..97th luma percentile) and runs a crisp 3x3 unsharp mask
 * so physical cards captured through 45° glass read sharply on the 3D card slab.
 */
function enhanceCanvasForProjection(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  // Build luminance histogram for robust percentile stretch
  const hist = new Uint32Array(256);
  const total = w * h;
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const l = Math.min(255, Math.round(0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2]));
    hist[l]++;
  }
  const lowCut = Math.floor(total * 0.03);
  const highCut = Math.floor(total * 0.97);
  let acc = 0;
  let minL = 0;
  let maxL = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= lowCut) {
      minL = v;
      break;
    }
  }
  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= highCut) {
      maxL = v;
      break;
    }
  }
  const span = Math.max(24, maxL - minL);
  const stretched = new Uint8ClampedArray(src.length);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    for (let c = 0; c < 3; c++) {
      const v = ((src[o + c] - minL) / span) * 240 + 8;
      stretched[o + c] = Math.max(0, Math.min(255, v));
    }
    stretched[o + 3] = 255;
  }

  // Crisp 3x3 unsharp mask (amount = 0.55)
  const amount = 0.55;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const blur =
          (stretched[o - w * 4 + c] +
            stretched[o + w * 4 + c] +
            stretched[o - 4 + c] +
            stretched[o + 4 + c] +
            stretched[o + c] * 4) /
          8;
        const val = stretched[o + c] + (stretched[o + c] - blur) * amount;
        dst[o + c] = Math.max(0, Math.min(255, val));
      }
      dst[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function unwarpAndAnalyzeFrame(
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  apply45DegUnwarp: boolean,
): ScanFrameAnalysis {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  const out = document.createElement('canvas');
  out.width = OUT_W;
  out.height = OUT_H;
  const ctx = out.getContext('2d');
  if (!ctx || sw === 0 || sh === 0) {
    return {
      previewDataUrl: '',
      visualHash: '',
      artScore: 0,
      isLikelyCardArt: false,
    };
  }

  // On 45° glass, vertical card projection compresses by cos(45°) ≈ 0.707, so we crop shorter height
  // and stretch back to full 63:88 trading card aspect ratio (1 / cos(45°) ≈ 1.414× unwarp).
  const targetAspect = apply45DegUnwarp ? (OUT_W / OUT_H) * SQRT2 : OUT_W / OUT_H;
  let cropW = sw * 0.78;
  let cropH = cropW / targetAspect;
  if (cropH > sh * 0.88) {
    cropH = sh * 0.88;
    cropW = cropH * targetAspect;
  }
  const sx = Math.max(0, (sw - cropW) / 2);
  const sy = Math.max(0, (sh - cropH) / 2);

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, OUT_W, OUT_H);

  // Enhance clarity & contrast after perspective unwarp for sharp 3D card projection
  enhanceCanvasForProjection(out);

  const visualHash = computeVisualHash(out);
  const artScore = computeArtScore(out);
  const previewDataUrl = out.toDataURL('image/jpeg', 0.84);

  return {
    previewDataUrl,
    visualHash,
    artScore,
    isLikelyCardArt: artScore >= 28,
  };
}

export async function captureBurstScan(opts: {
  apply45DegUnwarp: boolean;
  durationMs?: number;
  onFlash?: () => void;
}): Promise<ScanFrameAnalysis> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API unavailable in this browser. Try uploading a photo instead.');
  }

  let stream: MediaStream | null = null;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();

    // Brief white illumination pulse bounces 90° off 45° glass away from lens
    opts.onFlash?.();

    const duration = opts.durationMs ?? 700;
    const samples = 4;
    const stepMs = Math.max(110, Math.floor(duration / samples));
    let best: ScanFrameAnalysis | null = null;

    // Wait briefly for camera AE to settle after stream start + illumination pulse
    await new Promise((r) => window.setTimeout(r, 120));

    for (let i = 0; i < samples; i++) {
      const frame = unwarpAndAnalyzeFrame(video, opts.apply45DegUnwarp);
      if (!best || frame.artScore > best.artScore) {
        best = frame;
      }
      if (i < samples - 1) {
        await new Promise((r) => window.setTimeout(r, stepMs));
      }
    }

    if (!best || !best.previewDataUrl) {
      throw new Error('Could not capture a valid frame from camera.');
    }
    return best;
  } finally {
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
    }
    video.srcObject = null;
  }
}

export async function analyzeImageFile(
  file: File,
  apply45DegUnwarp: boolean,
): Promise<ScanFrameAnalysis> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load selected image.'));
      img.src = url;
    });
    return unwarpAndAnalyzeFrame(img, apply45DegUnwarp);
  } finally {
    URL.revokeObjectURL(url);
  }
}
