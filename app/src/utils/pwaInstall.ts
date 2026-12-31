export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export type InstallPlatform = 'ios' | 'android' | 'in-app' | 'desktop';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
}

export function isStandaloneInstalled(): boolean {
  if (installedFlag) return true;
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: fullscreen)').matches === true ||
    nav.standalone === true
  );
}

export function detectInstallPlatform(): InstallPlatform {
  if (typeof window === 'undefined') return 'desktop';
  const ua = window.navigator.userAgent || '';
  if (/FBAN|FBAV|Instagram|TikTok|Snapchat|Line\/|Discord|MicroMessenger|wv\)/i.test(ua)) {
    return 'in-app';
  }
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints ?? 0) > 1);
  if (isIos) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function initPwaInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  installedFlag = isStandaloneInstalled();

  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferredPrompt = ev as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedFlag = true;
    notify();
  });
}

export function subscribePwaInstall(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function canTriggerNativeInstallPrompt(): boolean {
  return deferredPrompt !== null && !isStandaloneInstalled();
}

export async function promptNativeInstall(): Promise<'accepted' | 'dismissed' | 'manual'> {
  if (!deferredPrompt) return 'manual';
  const ev = deferredPrompt;
  deferredPrompt = null;
  notify();
  try {
    await ev.prompt();
    const res = await ev.userChoice;
    if (res.outcome === 'accepted') {
      installedFlag = true;
      notify();
    }
    return res.outcome;
  } catch {
    return 'manual';
  }
}

export function getInstallInstructions(platform: InstallPlatform): {
  headline: string;
  steps: string[];
} {
  if (platform === 'ios') {
    return {
      headline: 'INSTALL ON IPHONE / IPAD',
      steps: [
        'Tap the Share button (box with ↑ arrow) in Safari.',
        'Scroll down and tap "Add to Home Screen".',
        'Tap Add — launch TCGField from your Home Screen for full-screen play.',
      ],
    };
  }
  if (platform === 'in-app') {
    return {
      headline: 'OPEN IN BROWSER TO INSTALL',
      steps: [
        'In-app browsers (Discord, Reddit, Instagram, etc.) block app installs.',
        'Tap the ⋮ or Share menu and choose "Open in Chrome" or "Open in Safari".',
        'Once opened there, tap INSTALL APP to add TCGField to your Home Screen.',
      ],
    };
  }
  if (platform === 'android') {
    return {
      headline: 'INSTALL ON ANDROID',
      steps: [
        'Open TCGField in Chrome, Edge, or Samsung Internet.',
        'Tap the ⋮ menu in the top-right corner.',
        'Tap "Install app" (or "Add to Home screen" → "Install").',
      ],
    };
  }
  return {
    headline: 'INSTALL TCGFIELD',
    steps: [
      'Click the Install icon in your browser’s address bar (right side of the URL).',
      'Or open the browser menu (⋮) → "Install TCGField" / "Save and share → Install".',
      'On Android or iOS, open this link in Chrome or Safari to add it to your Home Screen.',
    ],
  };
}
