/**
 * 1D One-Euro adaptive low-pass filter for smooth, low-latency head tracking.
 * High smoothing when stationary (eliminates jitter), fast response during quick leans.
 */
export class OneEuroFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private prevX: number | null = null;
  private prevDx = 0;
  private prevT: number | null = null;

  constructor(minCutoff = 1.2, beta = 0.04, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(x: number, timestampMs: number): number {
    if (this.prevX === null || this.prevT === null) {
      this.prevX = x;
      this.prevT = timestampMs;
      this.prevDx = 0;
      return x;
    }

    const dt = Math.max(0.001, (timestampMs - this.prevT) / 1000);
    this.prevT = timestampMs;

    const dx = (x - this.prevX) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const edx = aD * dx + (1 - aD) * this.prevDx;
    this.prevDx = edx;

    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const a = this.alpha(cutoff, dt);
    const ex = a * x + (1 - a) * this.prevX;
    this.prevX = ex;
    return ex;
  }

  reset(): void {
    this.prevX = null;
    this.prevDx = 0;
    this.prevT = null;
  }
}
