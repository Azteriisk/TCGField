import { OneEuroFilter } from './oneEuroFilter';

export type ParallaxSource = 'tilt' | 'camera';

export interface HeadPose {
  x: number; // Normalized [-1, 1] horizontal eye/tilt offset
  y: number; // Normalized [-1, 1] vertical eye/tilt offset
  detected: boolean;
  mode: 'gyro' | 'pointer' | 'facedetector' | 'lowlight-centroid';
}

interface DetectedFaceLike {
  boundingBox: DOMRectReadOnly;
}

interface FaceDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedFaceLike[]>;
}

type FaceDetectorCtor = new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorLike;

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function getFaceDetector(): FaceDetectorLike | null {
  const ctor = (window as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
  if (!ctor) return null;
  try {
    return new ctor({ fastMode: true, maxDetectedFaces: 1 });
  } catch {
    return null;
  }
}

function clamp1(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

/**
 * Multi-source 3D Window Parallax tracker:
 * - 'tilt': Mobile DeviceOrientation gyroscope (with iOS 13+ permission request and
 *   screen-orientation compensation), automatically falling back to smooth desktop
 *   pointer-move tilt if no gyro readings arrive within 550 ms.
 * - 'camera': Selfie-camera head tracker using native FaceDetector when available,
 *   or an adaptive low-light YCbCr + OLED-lit foreground centroid fallback so it
 *   works in dim rooms on iOS Safari (off-screen DOM-mounted <video>) and Chrome.
 */
export class ParallaxTracker {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private detector: FaceDetectorLike | null;
  private fx = new OneEuroFilter(1.2, 0.06, 1.0);
  private fy = new OneEuroFilter(1.2, 0.06, 1.0);
  private rafId = 0;
  private running = false;
  private paused = false;
  private busy = false;
  private source: ParallaxSource = 'tilt';

  // Gyro / Pointer tilt state
  private gotGyroEvent = false;
  private baseBeta: number | null = null;
  private baseGamma: number | null = null;
  private gyroFallbackTimer: number | null = null;
  private orientListenerBound: ((ev: DeviceOrientationEvent) => void) | null = null;
  private orientChangeBound: (() => void) | null = null;
  private pointerListenerBound: ((ev: PointerEvent) => void) | null = null;

  // Camera smooth loss decay
  private lastValidX = 0;
  private lastValidY = 0;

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

  get activeSource(): ParallaxSource {
    return this.source;
  }

  recenter(): void {
    this.baseBeta = null;
    this.baseGamma = null;
    this.lastValidX = 0;
    this.lastValidY = 0;
    this.fx.reset();
    this.fy.reset();
  }

  async start(source: ParallaxSource = 'tilt'): Promise<boolean> {
    if (this.running && this.source === source && !this.paused) return true;
    this.stop();
    this.source = source;
    this.fx.reset();
    this.fy.reset();

    if (source === 'tilt') {
      return this.startTilt();
    }
    return this.startCamera();
  }

  private async startTilt(): Promise<boolean> {
    this.gotGyroEvent = false;
    this.baseBeta = null;
    this.baseGamma = null;

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      if (typeof ev.beta !== 'number' || typeof ev.gamma !== 'number') return;
      if (ev.beta === 0 && ev.gamma === 0 && !this.gotGyroEvent) return;

      if (!this.gotGyroEvent) {
        this.gotGyroEvent = true;
        if (this.gyroFallbackTimer !== null) {
          window.clearTimeout(this.gyroFallbackTimer);
          this.gyroFallbackTimer = null;
        }
        if (this.pointerListenerBound) {
          window.removeEventListener('pointermove', this.pointerListenerBound);
          this.pointerListenerBound = null;
        }
      }

      if (this.baseBeta === null || this.baseGamma === null) {
        this.baseBeta = ev.beta;
        this.baseGamma = ev.gamma;
      }

      const dBeta = ev.beta - this.baseBeta;
      const dGamma = ev.gamma - this.baseGamma;
      const angle = ((screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) % 360 + 360) % 360;

      let rawX = dGamma / 25;
      let rawY = -dBeta / 25;
      if (angle === 90) {
        rawX = dBeta / 25;
        rawY = dGamma / 25;
      } else if (angle === 270) {
        rawX = -dBeta / 25;
        rawY = -dGamma / 25;
      } else if (angle === 180) {
        rawX = -dGamma / 25;
        rawY = dBeta / 25;
      }

      const now = performance.now();
      const sx = this.fx.filter(clamp1(rawX), now);
      const sy = this.fy.filter(clamp1(rawY), now);
      this.onPose({ x: sx, y: sy, detected: true, mode: 'gyro' });
    };

    const handleOrientationChange = () => {
      this.baseBeta = null;
      this.baseGamma = null;
    };

    const attachPointerFallback = () => {
      if (this.gotGyroEvent || this.pointerListenerBound || !this.running) return;
      const onPointerMove = (ev: PointerEvent) => {
        if (!this.running || this.paused) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const nx = clamp1((ev.clientX / w) * 2 - 1);
        const ny = clamp1(-((ev.clientY / h) * 2 - 1));
        const now = performance.now();
        const sx = this.fx.filter(nx, now);
        const sy = this.fy.filter(ny, now);
        this.onPose({ x: sx, y: sy, detected: true, mode: 'pointer' });
      };
      this.pointerListenerBound = onPointerMove;
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      this.onPose({ x: 0, y: 0, detected: true, mode: 'pointer' });
    };

    if (typeof DeviceOrientationEvent !== 'undefined') {
      const ctor = DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
      if (typeof ctor.requestPermission === 'function') {
        try {
          const perm = await ctor.requestPermission();
          if (perm !== 'granted') {
            this.running = true;
            this.paused = false;
            attachPointerFallback();
            return true;
          }
        } catch {
          // Fall through cleanly to pointer fallback if denied or non-gesture
        }
      }
      this.orientListenerBound = handleOrientation;
      this.orientChangeBound = handleOrientationChange;
      window.addEventListener('deviceorientation', handleOrientation);
      window.addEventListener('orientationchange', handleOrientationChange);
    }

    this.running = true;
    this.paused = false;

    this.gyroFallbackTimer = window.setTimeout(() => {
      this.gyroFallbackTimer = null;
      attachPointerFallback();
    }, 550);

    return true;
  }

  private async startCamera(): Promise<boolean> {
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
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('muted', 'true');
      video.setAttribute('aria-hidden', 'true');
      // Mount invisibly on document.body so iOS Safari reliably decodes live frames
      video.style.cssText =
        'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(video);
      video.srcObject = stream;
      await video.play();

      this.stream = stream;
      this.video = video;
      this.running = true;
      this.paused = false;
      this.lastValidX = 0;
      this.lastValidY = 0;
      this.fx.reset();
      this.fy.reset();
      this.loop();
      return true;
    } catch {
      this.onError?.('Camera permission denied for Parallax Window.');
      return false;
    }
  }

  private teardownCamera(): void {
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video.remove();
      this.video = null;
    }
    this.busy = false;
  }

  /** Releases camera temporarily so 1-second card scan bursts have exclusive hardware access. */
  pause(): void {
    if (!this.running || this.paused) return;
    if (this.source !== 'camera') return;
    this.paused = true;
    this.teardownCamera();
  }

  async resume(): Promise<void> {
    if (!this.paused || this.source !== 'camera') return;
    this.running = false;
    this.paused = false;
    await this.startCamera();
  }

  stop(): void {
    this.running = false;
    this.paused = false;
    if (this.gyroFallbackTimer !== null) {
      window.clearTimeout(this.gyroFallbackTimer);
      this.gyroFallbackTimer = null;
    }
    if (this.orientListenerBound) {
      window.removeEventListener('deviceorientation', this.orientListenerBound);
      this.orientListenerBound = null;
    }
    if (this.orientChangeBound) {
      window.removeEventListener('orientationchange', this.orientChangeBound);
      this.orientChangeBound = null;
    }
    if (this.pointerListenerBound) {
      window.removeEventListener('pointermove', this.pointerListenerBound);
      this.pointerListenerBound = null;
    }
    this.teardownCamera();
    this.baseBeta = null;
    this.baseGamma = null;
    this.lastValidX = 0;
    this.lastValidY = 0;
    this.fx.reset();
    this.fy.reset();
  }

  /**
   * Adaptive low-light head centroid: combines widened YCbCr skin chroma (weight 3.0)
   * with OLED-lit foreground brightness above scene mean in the upper 75% (weight 1.0).
   */
  private detectAdaptiveHeadCentroid(video: HTMLVideoElement): { x: number; y: number; detected: boolean } {
    if (!this.ctx) return { x: 0, y: 0, detected: false };
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.drawImage(video, 0, 0, w, h);
    const { data } = this.ctx.getImageData(0, 0, w, h);

    let lumSum = 0;
    const totalPixels = w * h;
    for (let i = 0; i < totalPixels; i++) {
      const o = i * 4;
      lumSum += 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    }
    const meanL = lumSum / Math.max(1, totalPixels);
    const brightThresh = Math.max(22, meanL * 1.18);
    const upperLimit = Math.floor(h * 0.75);

    let sumX = 0;
    let sumY = 0;
    let totalW = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const yL = 0.299 * r + 0.587 * g + 0.114 * b;
        if (yL < 18 || yL > 248) continue;

        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        const isSkin = yL <= 245 && cb >= 72 && cb <= 132 && cr >= 128 && cr <= 178;
        const isOledFace = y < upperLimit && yL > brightThresh;

        let wt = 0;
        if (isSkin) wt += 3.0;
        if (isOledFace) wt += 1.0;
        if (wt > 0) {
          sumX += x * wt;
          sumY += y * wt;
          totalW += wt;
        }
      }
    }

    if (totalW < totalPixels * 0.035) {
      return { x: 0, y: 0, detected: false };
    }
    // Mirror X because selfie camera is horizontally flipped relative to viewer
    const nx = -((sumX / totalW) / w * 2 - 1);
    const ny = -((sumY / totalW) / h * 2 - 1);
    return { x: clamp1(nx), y: clamp1(ny), detected: true };
  }

  private loop = (): void => {
    if (!this.running || this.paused || this.source !== 'camera') return;
    this.rafId = requestAnimationFrame(this.loop);
    const video = this.video;
    if (!video || video.readyState < 2 || this.busy) return;

    this.busy = true;
    const now = performance.now();

    const finish = (rawX: number, rawY: number, detected: boolean, mode: HeadPose['mode']) => {
      if (detected) {
        this.lastValidX = rawX;
        this.lastValidY = rawY;
      } else {
        this.lastValidX *= 0.94;
        this.lastValidY *= 0.94;
      }
      const targetX = detected ? rawX : this.lastValidX;
      const targetY = detected ? rawY : this.lastValidY;
      const sx = this.fx.filter(targetX, now);
      const sy = this.fy.filter(targetY, now);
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
            finish(clamp1(nx), clamp1(ny), true, 'facedetector');
          } else {
            const fallback = this.detectAdaptiveHeadCentroid(video);
            finish(fallback.x, fallback.y, fallback.detected, 'lowlight-centroid');
          }
        })
        .catch(() => {
          const fallback = this.detectAdaptiveHeadCentroid(video);
          finish(fallback.x, fallback.y, fallback.detected, 'lowlight-centroid');
        });
    } else {
      const res = this.detectAdaptiveHeadCentroid(video);
      finish(res.x, res.y, res.detected, 'lowlight-centroid');
    }
  };
}
