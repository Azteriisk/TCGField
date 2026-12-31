import { useId } from 'react';

interface NfcOwnedBadgeProps {
  count?: number;
  size?: 'sm' | 'md';
  title?: string;
}

/**
 * Top-right corner SVG emblem rendered directly over card artwork
 * when at least one physical NFC sleeve UID is registered to that card.
 */
export function NfcOwnedBadge({ count = 1, size = 'md', title }: NfcOwnedBadgeProps) {
  const gradId = useId();
  const label =
    title ?? `NFC Verified Owned (${count} tag${count === 1 ? '' : 's'} registered)`;
  const cls = size === 'sm' ? 'nfc-owned-corner nfc-owned-sm' : 'nfc-owned-corner';

  return (
    <span className={cls} role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 40 44" width={size === 'sm' ? 24 : 30} height={size === 'sm' ? 26 : 33} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#148050" />
          </linearGradient>
        </defs>
        <path
          d="M20 2 L37 10 L37 25 C37 33 29 39 20 42 C11 39 3 33 3 25 L3 10 Z"
          fill={`url(#${gradId})`}
          stroke="#E5A93B"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M11 19 C13 15 16.2 13 20 13 C23.8 13 27 15 29 19"
          fill="none"
          stroke="#041B11"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M14.5 22.5 C15.8 19.8 17.7 18.5 20 18.5 C22.3 18.5 24.2 19.8 25.5 22.5"
          fill="none"
          stroke="#F5F2EA"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M14 28.5 L18.5 33 L27.5 23.5"
          fill="none"
          stroke="#041B11"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 28.5 L18.5 33 L27.5 23.5"
          fill="none"
          stroke="#F5F2EA"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {count > 1 && <span className="nfc-owned-count">×{count}</span>}
    </span>
  );
}

/** Compact inline badge for dense deck-list rows. */
export function NfcOwnedPill({ count = 1 }: { count?: number }) {
  return (
    <span
      className="nfc-owned-pill"
      title={`NFC Verified Owned (${count} tag${count === 1 ? '' : 's'})`}
    >
      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
        <path
          d="M8 1 L14 3.8 L14 8.6 C14 11.8 11.2 13.9 8 15 C4.8 13.9 2 11.8 2 8.6 L2 3.8 Z"
          fill="#2FC27B"
          stroke="#E5A93B"
          strokeWidth="1.2"
        />
        <path
          d="M5.2 8.3 L7.2 10.3 L11 6.1"
          fill="none"
          stroke="#041B11"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>OWNED{count > 1 ? ` ×${count}` : ''}</span>
    </span>
  );
}
