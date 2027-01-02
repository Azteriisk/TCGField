import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type WheelIconId =
  | 'sword'
  | 'swords'
  | 'shield'
  | 'spark'
  | 'bolt'
  | 'hand'
  | 'cards'
  | 'crown'
  | 'retreat'
  | 'tap'
  | 'plus'
  | 'minus'
  | 'trash'
  | 'flip'
  | 'eye'
  | 'shuffle'
  | 'search'
  | 'turn'
  | 'heart'
  | 'menu'
  | 'dice'
  | 'undo'
  | 'exit'
  | 'help'
  | 'bot'
  | 'qr'
  | 'layers'
  | 'close';

export type WheelTone = 'default' | 'primary' | 'active' | 'danger' | 'purple' | 'amber' | 'sky';

export interface RadialWheelItem {
  id: string;
  label: string;
  detail?: string;
  badge?: string;
  icon: WheelIconId;
  tone?: WheelTone;
  disabled?: boolean;
  onSelect: () => void;
}

interface RadialWheelProps {
  title: string;
  subtitle?: string;
  items: RadialWheelItem[];
  onClose: () => void;
  mirrorClass?: string;
  ariaLabel?: string;
  /** Optional footer slot (e.g. deck selector) rendered subtly beneath the wheel without text walls */
  footer?: React.ReactNode;
}

const TONE_ACCENT: Record<WheelTone, { stroke: string; fill: string; glow: string; text: string }> = {
  default: {
    stroke: 'rgba(245, 242, 234, 0.42)',
    fill: 'rgba(10, 12, 16, 0.94)',
    glow: 'rgba(245, 242, 234, 0.35)',
    text: '#F8FAFC',
  },
  primary: {
    stroke: '#FF5422',
    fill: 'rgba(56, 16, 8, 0.95)',
    glow: 'rgba(255, 84, 34, 0.65)',
    text: '#FFF4EE',
  },
  active: {
    stroke: '#2FC27B',
    fill: 'rgba(10, 42, 28, 0.95)',
    glow: 'rgba(47, 194, 123, 0.62)',
    text: '#D1FAE5',
  },
  danger: {
    stroke: '#EF4444',
    fill: 'rgba(50, 12, 14, 0.95)',
    glow: 'rgba(239, 68, 68, 0.6)',
    text: '#FEE2E2',
  },
  purple: {
    stroke: '#A855F7',
    fill: 'rgba(32, 14, 52, 0.95)',
    glow: 'rgba(168, 85, 247, 0.65)',
    text: '#F3E8FF',
  },
  amber: {
    stroke: '#E5A93B',
    fill: 'rgba(48, 32, 8, 0.95)',
    glow: 'rgba(229, 169, 59, 0.62)',
    text: '#FEF3C7',
  },
  sky: {
    stroke: '#38BDF8',
    fill: 'rgba(10, 32, 48, 0.95)',
    glow: 'rgba(56, 189, 248, 0.6)',
    text: '#E0F2FE',
  },
};

function renderWheelIcon(icon: WheelIconId): React.ReactNode {
  const strokeProps = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.1,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (icon) {
    case 'sword':
      return (
        <g {...strokeProps}>
          <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
          <path d="m13 19 6-6" />
          <path d="m16 16 4 4" />
          <path d="m19 21 2-2" />
        </g>
      );
    case 'swords':
      return (
        <g {...strokeProps}>
          <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
          <path d="M9.5 17.5 21 6V3h-3L6.5 14.5" />
          <path d="m15 19 4 2" />
          <path d="m9 19-4 2" />
        </g>
      );
    case 'shield':
      return (
        <g {...strokeProps}>
          <path d="M12 3 4 6v6c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6l-8-3Z" />
        </g>
      );
    case 'spark':
      return (
        <g {...strokeProps}>
          <path d="M12 2 14.6 9.4 22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z" />
        </g>
      );
    case 'bolt':
      return (
        <g {...strokeProps}>
          <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
        </g>
      );
    case 'hand':
      return (
        <g {...strokeProps}>
          <rect x="4" y="6" width="9" height="13" rx="1.5" transform="rotate(-12 8.5 12.5)" />
          <rect x="11" y="5" width="9" height="13" rx="1.5" transform="rotate(10 15.5 11.5)" />
        </g>
      );
    case 'cards':
      return (
        <g {...strokeProps}>
          <rect x="6" y="4" width="12" height="16" rx="2" />
          <path d="M3 8v10a2 2 0 0 0 2 2h9" />
        </g>
      );
    case 'crown':
      return (
        <g {...strokeProps}>
          <path d="m3 18 2-10 5 4 2-7 2 7 5-4 2 10H3Z" />
        </g>
      );
    case 'retreat':
      return (
        <g {...strokeProps}>
          <path d="M7 16 3 12l4-4" />
          <path d="M3 12h11a5 5 0 0 1 0 10h-2" />
          <path d="m17 8 4-4-4-4" />
        </g>
      );
    case 'tap':
      return (
        <g {...strokeProps}>
          <path d="M21 12a9 9 0 1 1-3-6.7" />
          <path d="M21 3v6h-6" />
        </g>
      );
    case 'plus':
      return (
        <g {...strokeProps}>
          <path d="M12 5v14M5 12h14" />
        </g>
      );
    case 'minus':
      return (
        <g {...strokeProps}>
          <path d="M5 12h14" />
        </g>
      );
    case 'trash':
      return (
        <g {...strokeProps}>
          <path d="M4 7h16" />
          <path d="M9 7V4h6v3" />
          <path d="M6 7l1 13h10l1-13" />
        </g>
      );
    case 'flip':
      return (
        <g {...strokeProps}>
          <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
          <path d="M21 3v5h-5" />
          <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
          <path d="M3 21v-5h5" />
        </g>
      );
    case 'eye':
      return (
        <g {...strokeProps}>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </g>
      );
    case 'shuffle':
      return (
        <g {...strokeProps}>
          <path d="M16 3h5v5" />
          <path d="M4 20 21 3" />
          <path d="M21 16v5h-5" />
          <path d="M15 15 21 21" />
          <path d="M4 4l5 5" />
        </g>
      );
    case 'search':
      return (
        <g {...strokeProps}>
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </g>
      );
    case 'turn':
      return (
        <g {...strokeProps}>
          <path d="M5 12h14" />
          <path d="m13 5 7 7-7 7" />
        </g>
      );
    case 'heart':
      return (
        <g {...strokeProps}>
          <path d="M12 21s-7-4.7-9.2-8.7C1.1 9.2 2.9 5 6.8 5c2.2 0 3.8 1.2 5.2 3 1.4-1.8 3-3 5.2-3 3.9 0 5.7 4.2 4 7.3C19 16.3 12 21 12 21Z" />
        </g>
      );
    case 'dice':
      return (
        <g {...strokeProps}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <circle cx="9" cy="9" r="1.1" fill="currentColor" />
          <circle cx="15" cy="15" r="1.1" fill="currentColor" />
          <circle cx="12" cy="12" r="1.1" fill="currentColor" />
        </g>
      );
    case 'undo':
      return (
        <g {...strokeProps}>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </g>
      );
    case 'exit':
      return (
        <g {...strokeProps}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </g>
      );
    case 'help':
      return (
        <g {...strokeProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.8-2.5 2.2-2.5 4" />
          <circle cx="12" cy="17" r="0.8" fill="currentColor" />
        </g>
      );
    case 'bot':
      return (
        <g {...strokeProps}>
          <rect x="4" y="7" width="16" height="12" rx="3" />
          <path d="M12 3v4" />
          <circle cx="9" cy="13" r="1.3" fill="currentColor" />
          <circle cx="15" cy="13" r="1.3" fill="currentColor" />
        </g>
      );
    case 'qr':
      return (
        <g {...strokeProps}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3h-3zM18 18h3v3" />
        </g>
      );
    case 'layers':
      return (
        <g {...strokeProps}>
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 12 9 5 9-5" />
          <path d="m3 16 9 5 9-5" />
        </g>
      );
    case 'close':
      return (
        <g {...strokeProps}>
          <path d="M6 6 18 18M18 6 6 18" />
        </g>
      );
    case 'menu':
    default:
      return (
        <g {...strokeProps}>
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="12" cy="5" r="1.6" />
          <circle cx="12" cy="19" r="1.6" />
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </g>
      );
  }
}

function polarToXY(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function describeAnnularWedge(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const [x1, y1] = polarToXY(cx, cy, rOuter, startDeg);
  const [x2, y2] = polarToXY(cx, cy, rOuter, endDeg);
  const [x3, y3] = polarToXY(cx, cy, rInner, endDeg);
  const [x4, y4] = polarToXY(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const RadialWheel: React.FC<RadialWheelProps> = ({
  title,
  subtitle,
  items,
  onClose,
  mirrorClass = '',
  ariaLabel,
  footer,
}) => {
  const safeItems = useMemo(() => items.slice(0, 8), [items]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const firedOnPointerUpRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const count = Math.max(1, safeItems.length);
  const stepDeg = 360 / count;
  // Center wedge 0 cleanly at 12 o'clock (-90 deg)
  const baseOffsetDeg = -90 - stepDeg / 2;
  const gapDeg = count >= 6 ? 3.2 : count >= 4 ? 3.8 : 4.5;

  const indexFromClientPoint = useCallback(
    (clientX: number, clientY: number): number | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      if (mirrorClass.includes('stage-mirror-x')) dx = -dx;
      if (mirrorClass.includes('stage-mirror-y')) dy = -dy;
      const dist = Math.hypot(dx, dy);
      const minR = rect.width * 0.16;
      if (dist < minR) return null;
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      let rel = (deg - baseOffsetDeg) % 360;
      if (rel < 0) rel += 360;
      const idx = Math.floor(rel / stepDeg) % count;
      return idx;
    },
    [baseOffsetDeg, count, mirrorClass, stepDeg],
  );

  // Keyboard & rotary dial navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (prev === null ? 0 : (prev + 1) % count));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) => (prev === null ? count - 1 : (prev - 1 + count) % count));
      } else if ((e.key === 'Enter' || e.key === ' ') && activeIdx !== null) {
        const chosen = safeItems[activeIdx];
        if (chosen && !chosen.disabled) {
          e.preventDefault();
          chosen.onSelect();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIdx, count, onClose, safeItems]);

  const focusedItem = activeIdx !== null ? safeItems[activeIdx] : null;
  const focusedAccent = focusedItem ? TONE_ACCENT[focusedItem.tone ?? 'default'] : null;

  const cx = 220;
  const cy = 220;
  const rInner = 84;
  const rOuter = 206;
  const rMid = 138;

  return (
    <div
      className="game-scrim-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={onClose}
    >
      <div
        className={`radial-wheel-stage ${mirrorClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <svg
          ref={svgRef}
          className="radial-wheel-svg"
          viewBox="0 0 440 440"
          role="menu"
          aria-label={ariaLabel ?? title}
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            const idx = indexFromClientPoint(e.clientX, e.clientY);
            if (idx !== null) {
              setActiveIdx(idx);
              setDragging(true);
            }
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse' && !dragging) {
              const idx = indexFromClientPoint(e.clientX, e.clientY);
              setActiveIdx(idx);
              return;
            }
            if (dragging) {
              const idx = indexFromClientPoint(e.clientX, e.clientY);
              setActiveIdx(idx);
            }
          }}
          onPointerUp={(e) => {
            if (!dragging) return;
            setDragging(false);
            const idx = indexFromClientPoint(e.clientX, e.clientY);
            if (idx !== null) {
              const item = safeItems[idx];
              if (item && !item.disabled) {
                firedOnPointerUpRef.current = true;
                window.setTimeout(() => {
                  firedOnPointerUpRef.current = false;
                }, 80);
                item.onSelect();
              }
            }
          }}
          onPointerLeave={() => {
            if (!dragging) setActiveIdx(null);
          }}
        >
          {/* Subtle outer halo ring */}
          <circle
            cx={cx}
            cy={cy}
            r={rOuter + 7}
            fill="none"
            stroke="rgba(245, 242, 234, 0.14)"
            strokeWidth="1.5"
          />

          {safeItems.map((item, idx) => {
            const start = baseOffsetDeg + idx * stepDeg + gapDeg / 2;
            const end = baseOffsetDeg + (idx + 1) * stepDeg - gapDeg / 2;
            const midDeg = (start + end) / 2;
            const isHovered = activeIdx === idx;
            const tone = TONE_ACCENT[item.tone ?? 'default'];
            const pathD = describeAnnularWedge(cx, cy, rInner, rOuter, start, end);
            const [lx, ly] = polarToXY(cx, cy, item.badge ? rMid - 4 : rMid + 4, midDeg);
            const [bx, by] = polarToXY(cx, cy, rOuter - 16, midDeg);
            const words = item.label.length > 9 && item.label.includes(' ')
              ? (() => {
                  const sp = item.label.lastIndexOf(' ', 10);
                  const splitAt = sp > 0 ? sp : item.label.indexOf(' ');
                  return splitAt > 0
                    ? [item.label.slice(0, splitAt), item.label.slice(splitAt + 1, splitAt + 12)]
                    : [item.label.slice(0, 12)];
                })()
              : [item.label.slice(0, 12)];

            return (
              <g
                key={item.id}
                role="menuitem"
                tabIndex={item.disabled ? -1 : 0}
                aria-disabled={item.disabled || undefined}
                aria-label={`${item.label}${item.detail ? ` — ${item.detail}` : ''}`}
                className={[
                  'radial-wedge',
                  isHovered ? 'hovered' : '',
                  item.disabled ? 'disabled' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  color: tone.text,
                  filter: isHovered && !item.disabled ? `drop-shadow(0 0 14px ${tone.glow})` : undefined,
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!item.disabled && !dragging && !firedOnPointerUpRef.current) {
                    item.onSelect();
                  }
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !item.disabled) {
                    e.preventDefault();
                    item.onSelect();
                  }
                }}
              >
                <path
                  d={pathD}
                  fill={isHovered && !item.disabled ? tone.fill : 'rgba(6, 7, 10, 0.94)'}
                  stroke={isHovered && !item.disabled ? tone.stroke : item.tone && item.tone !== 'default' ? tone.stroke : 'rgba(245, 242, 234, 0.34)'}
                  strokeWidth={isHovered ? 3 : 1.9}
                />

                {/* Icon centered above label */}
                <g transform={`translate(${(lx - 13).toFixed(1)}, ${(ly - (words.length > 1 ? 26 : 21)).toFixed(1)}) scale(1.08)`}>
                  {renderWheelIcon(item.icon)}
                </g>

                {/* Concise bold uppercase label */}
                <text
                  x={lx}
                  y={ly + (words.length > 1 ? 11 : 17)}
                  textAnchor="middle"
                  className="radial-wedge-label"
                  fill={tone.text}
                >
                  {words.length === 1 ? (
                    words[0]
                  ) : (
                    <>
                      <tspan x={lx} dy="0">{words[0]}</tspan>
                      <tspan x={lx} dy="14">{words[1]}</tspan>
                    </>
                  )}
                </text>

                {/* Optional crisp stat/count badge */}
                {item.badge && (
                  <g transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)})`}>
                    <rect
                      x={-Math.max(15, item.badge.length * 4.5 + 8)}
                      y={-10}
                      width={Math.max(30, item.badge.length * 9 + 16)}
                      height={19}
                      rx={9.5}
                      fill="#040507"
                      stroke={tone.stroke}
                      strokeWidth="1.6"
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      className="radial-wedge-badge"
                      fill={tone.text}
                    >
                      {item.badge}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Center Glowing Hub (live readout + tap to close) */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Close wheel"
            className="radial-hub"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClose();
              }
            }}
          >
            <circle
              cx={cx}
              cy={cy}
              r={75}
              fill="rgba(4, 5, 8, 0.97)"
              stroke={focusedAccent ? focusedAccent.stroke : 'rgba(245, 242, 234, 0.42)'}
              strokeWidth={focusedAccent ? 2.6 : 1.8}
              style={focusedAccent ? { filter: `drop-shadow(0 0 12px ${focusedAccent.glow})` } : undefined}
            />
            <text x={cx} y={cy - 12} textAnchor="middle" className="radial-hub-title">
              {(focusedItem ? focusedItem.label : title).slice(0, 13).toUpperCase()}
            </text>
            <text x={cx} y={cy + 10} textAnchor="middle" className="radial-hub-sub">
              {(focusedItem?.detail ?? subtitle ?? 'SELECT ACTION').slice(0, 18).toUpperCase()}
            </text>
            <text x={cx} y={cy + 36} textAnchor="middle" className="radial-hub-close">
              × CLOSE
            </text>
          </g>
        </svg>

        {footer && <div className="radial-wheel-footer">{footer}</div>}
      </div>
    </div>
  );
};
