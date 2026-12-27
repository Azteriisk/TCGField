import { OneEuroFilter } from './oneEuroFilter';

export interface HeadPose {
  x: number;        // Normalized [-1, 1] horizontal eye offset
  y: number;        // Normalized [-1, 1] vertical eye offset
  detected: boolean;
  mode: 'facedetector' | 'skin-centroid';
}

interface DetectedFaceLike {
  boundingBox: DOMRectReadOnly;
}

interface FaceDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedFaceLike[]>;
}

type FaceDetectorCtor = new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorLike;

function getFaceDetector(): FaceDetectorLike | null {
  const ctor = (window as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
  if (!ctor) return null;
  try {
    return new ctor({ fastMode: true, maxDetectedFaces: 1 });
  } catch {
    return null;
  }
}

/**
 * Opt-in selfie-camera head tracker for "Parallax Window (Beta)".
 * Uses native FaceDetector when supported, with a zero-dependency YCbCr skin-chroma
 * centroid fallback so it works offline in every browser with zero external models.
 */
export class ParallaxTracker {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private detector: FaceDetectorLike | null = null;
  private fx = new OneEuroFilter(1.2, 0.05, 1.0);
  private fy = new OneEuroFilter(1.2, 0.05, 1.0);
  private rafId = 0;
  private running = false;
  private paused = false;
  private busy = false;
  private onPose: (pose: HeadPose) => void;
  private onError?: (message: string) => void;

  constructor(onPose: (pose: HeadPose) => void, onError?: (message: string) => void) {
    this.onPose = onPose;
    this.onError = onError;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 96;
    this.canvas.height = 72;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.detector = getFaceDetector();
  }

  get isRunning(): boolean {
    return this.running;
  }

  async start(): Promise<boolean> {
    if (this.running) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError?.('Front camera unavailable in this browser.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 320 },
          height: { ideal: 240 },
        },
        audio: false,
      });
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();

      this.stream = stream;
      this.video = video;
      this.running = true;
      this.paused = false;
      this.fx.reset();
      this.fy.reset();
      this.loop();
      return true;
    } catch {
      this.onError?.('Camera permission denied for Parallax Window.');
      return false;
    }
  }

  /** Releases camera temporarily so 1-second card scan bursts have exclusive hardware access. */
  pause(): void {
    if (!this.running || this.paused) return;
    this.paused = true;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
  }

  async resume(): Promise<void> {
    if (!this.paused) return;
    this.running = false;
    this.paused = false;
    await this.start();
  }

  stop(): void {
    this.running = false;
    this.paused = false;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    this.fx.reset();
    this.fy.reset();
  }

  private detectSkinCentroid(video: HTMLVideoElement): { x: number; y: number; detected: boolean } {
    if (!this.ctx) return { x: 0, y: 0, detected: false };
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.drawImage(video, 0, 0, w, h);
    const { data } = this.ctx.getImageData(0, 0, w, h);

    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const yL = 0.299 * r + 0.587 * g + 0.114 * b;
        if (yL < 45 || yL > 235) continue;
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
          sumX += x;
          sumY += y;
          count++;
        }
      }
    }

    if (count < w * h * 0.03) return { x: 0, y: 0, detected: false };
    // Mirror X because selfie camera is horizontally flipped relative to viewer
    const nx = -((sumX / count) / w * 2 - 1);
    const ny = -((sumY / count) / h * 2 - 1);
    return { x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)), detected: true };
  }

  private loop = (): void => {
    if (!this.running || this.paused) return;
    this.rafId = requestAnimationFrame(this.loop);
    const video = this.video;
    if (!video || video.readyState < 2 || this.busy) return;

    this.busy = true;
    const now = performance.now();

    const finish = (rawX: number, rawY: number, detected: boolean, mode: HeadPose['mode']) => {
      const sx = this.fx.filter(rawX, now);
      const sy = this.fy.filter(rawY, now);
      this.onPose({ x: sx, y: sy, detected, mode });
      this.busy = false;
    };

    if (this.detector) {
      this.detector
        .detect(video)
        .then((faces) => {
          if (faces.length > 0 && video.videoWidth > 0 && video.videoHeight > 0) {
            const box = faces[0].boundingBox;
            const cx = box.x + box.width / 2;
            const cy = box.y + box.height / 2;
            const nx = -((cx / video.videoWidth) * 2 - 1);
            const ny = -((cy / video.videoHeight) * 2 - 1);
            finish(Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny)), true, 'facedetector');
          } else {
            finish(0, 0, false, 'facedetector');
          }
        })
        .catch(() => {
          const fallback = this.detectSkinCentroid(video);
          finish(fallback.x, fallback.y, fallback.detected, 'skin-centroid');
        });
    } else {
      const res = this.detectSkinCentroid(video);
      finish(res.x, res.y, res.detected, 'skin-centroid');
    }
  };
}
