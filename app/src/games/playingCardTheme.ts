export interface PlayingCardTheme {
  id: string;
  name: string;
  stockHex: string;
  wellHex: string;
  blackSuitHex: string;
  redSuitHex: string;
  accentHex: string;
  backHex: string;
  fourColorSuits: boolean;
}

export const PLAYING_CARD_THEMES: PlayingCardTheme[] = [
  {
    id: 'field-instrument',
    name: 'Field Instrument',
    stockHex: '#121211',
    wellHex: '#181816',
    blackSuitHex: '#F5F2EA',
    redSuitHex: '#FF5422',
    accentHex: '#E5A93B',
    backHex: '#161614',
    fourColorSuits: false,
  },
  {
    id: 'casino-royal',
    name: 'Casino Royal',
    stockHex: '#F6F1E4',
    wellHex: '#EFE8D6',
    blackSuitHex: '#171716',
    redSuitHex: '#DC2626',
    accentHex: '#C59638',
    backHex: '#5C121E',
    fourColorSuits: false,
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    stockHex: '#070A12',
    wellHex: '#0D1322',
    blackSuitHex: '#22D3EE',
    redSuitHex: '#F43F5E',
    accentHex: '#FACC15',
    backHex: '#0F1733',
    fourColorSuits: true,
  },
  {
    id: 'emerald-felt',
    name: 'Emerald Felt',
    stockHex: '#0D1F18',
    wellHex: '#122B21',
    blackSuitHex: '#ECFDF5',
    redSuitHex: '#FB7185',
    accentHex: '#34D399',
    backHex: '#0A3624',
    fourColorSuits: false,
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    stockHex: '#0D0B0E',
    wellHex: '#171419',
    blackSuitHex: '#F6D27A',
    redSuitHex: '#E11D48',
    accentHex: '#D97706',
    backHex: '#1D170B',
    fourColorSuits: false,
  },
  {
    id: 'ice-crystal',
    name: 'Ice Crystal',
    stockHex: '#0A1628',
    wellHex: '#11223D',
    blackSuitHex: '#F8FAFC',
    redSuitHex: '#38BDF8',
    accentHex: '#94A3B8',
    backHex: '#0F294A',
    fourColorSuits: true,
  },
];

export const DEFAULT_PLAYING_CARD_THEME: PlayingCardTheme = PLAYING_CARD_THEMES[0];
const STORAGE_KEY = 'tcgfield.playingCardTheme.v1';

export function loadPlayingCardTheme(): PlayingCardTheme {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PLAYING_CARD_THEME;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PLAYING_CARD_THEME;
    const parsed = JSON.parse(raw) as Partial<PlayingCardTheme>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PLAYING_CARD_THEME;
    return {
      ...DEFAULT_PLAYING_CARD_THEME,
      ...parsed,
      fourColorSuits: Boolean(parsed.fourColorSuits),
    };
  } catch {
    return DEFAULT_PLAYING_CARD_THEME;
  }
}

export function savePlayingCardTheme(theme: PlayingCardTheme): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    }
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Resolves suit ink color for a playing card theme.
 * Supports classic 2-color decks and poker 4-color decks (♦ blue, ♣ green).
 */
export function resolvePlayingCardSuitInk(
  theme: PlayingCardTheme,
  suit: string,
  isJoker = false,
): string {
  if (isJoker) return theme.accentHex;
  const s = suit.trim().slice(0, 1);
  if (theme.fourColorSuits) {
    if (s === '♦' || s.toLowerCase() === 'd') return '#38BDF8';
    if (s === '♣' || s.toLowerCase() === 'c') return '#2FC27B';
  }
  const isRed = s === '♥' || s === '♦' || suit.toLowerCase().includes('heart') || suit.toLowerCase().includes('diamond');
  return isRed ? theme.redSuitHex : theme.blackSuitHex;
}

/**
 * Returns true when a hex color is bright (relative luminance > 0.52), so
 * light card stocks (like Casino Royal) can switch subtle lines/labels dark.
 */
export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if ([r, g, b].some((v) => Number.isNaN(v))) return false;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.52;
}
