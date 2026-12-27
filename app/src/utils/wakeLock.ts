interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
}

export class ScreenWakeManager {
  private sentinel: WakeLockSentinelLike | null = null;
  private wanted = false;
  private onVisChange = () => {
    if (this.wanted && document.visibilityState === 'visible') {
      void this.acquire();
    }
  };

  async enable(): Promise<boolean> {
    this.wanted = true;
    document.addEventListener('visibilitychange', this.onVisChange);
    return this.acquire();
  }

  private async acquire(): Promise<boolean> {
    const nav = navigator as unknown as {
      wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return false;
    try {
      this.sentinel = await nav.wakeLock.request('screen');
      return true;
    } catch {
      return false;
    }
  }

  async disable(): Promise<void> {
    this.wanted = false;
    document.removeEventListener('visibilitychange', this.onVisChange);
    if (this.sentinel && !this.sentinel.released) {
      try {
        await this.sentinel.release();
      } catch {
        // Ignore release errors
      }
    }
    this.sentinel = null;
  }
}

export async function toggleFullscreen(): Promise<void> {
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen may be unavailable (e.g. iOS Safari)
    }
  } else {
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore
    }
  }
}
