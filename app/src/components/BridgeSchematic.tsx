import { playKeyClick } from '../audio/sfx';
import type { PlayerId } from '../types';

interface BridgeSchematicProps {
  player: PlayerId;
  onSelectPlayer: (p: PlayerId) => void;
}

/**
 * Interactive Braun / Teenage-Engineering style side-elevation diagram of the
 * TCGField dual-glass /\ A-Frame bridge. Clicking either pane selects that seat.
 */
export function BridgeSchematic({ player, onSelectPlayer }: BridgeSchematicProps) {
  const pick = (p: PlayerId) => {
    playKeyClick();
    onSelectPlayer(p);
  };

  const p1Active = player === 'p1';
  const p2Active = player === 'p2';

  return (
    <div className="schematic-wrap">
      <svg
        viewBox="0 0 360 154"
        className="schematic-svg"
        role="img"
        aria-label="Dual-glass 45-degree A-frame bridge cross section showing both phones screen down"
      >
        {/* Technical registration marks */}
        <g stroke="#3A3833" strokeWidth="1" fill="none">
          <line x1="12" y1="128" x2="348" y2="128" strokeDasharray="3 3" />
          <line x1="180" y1="12" x2="180" y2="136" strokeOpacity="0.65" />
        </g>

        {/* Left / Right arch-sled legs */}
        <path
          d="M 80 128 L 80 96 L 104 96 L 104 106 L 90 120 L 90 128 Z"
          fill="#22211E"
          stroke="#4C4942"
          strokeWidth="1.25"
        />
        <path
          d="M 280 128 L 280 96 L 256 96 L 256 106 L 270 120 L 270 128 Z"
          fill="#22211E"
          stroke="#4C4942"
          strokeWidth="1.25"
        />

        {/* Lower base frame deck */}
        <rect
          x="76"
          y="90"
          width="208"
          height="7"
          fill="#161614"
          stroke="#4C4942"
          strokeWidth="1.25"
        />

        {/* Top phone deck + screen-down Phone 1 (-Y) */}
        <rect
          x="76"
          y="24"
          width="101"
          height="7"
          fill={p1Active ? '#F2EFE9' : '#161614'}
          stroke="#4C4942"
          strokeWidth="1.25"
        />
        <rect
          x="98"
          y="18"
          width="58"
          height="6"
          fill={p1Active ? '#FF5422' : '#4C4942'}
          stroke="#0C0C0B"
          strokeWidth="1"
        />

        {/* Top phone deck + screen-down Phone 2 (+Y) */}
        <rect
          x="183"
          y="24"
          width="101"
          height="7"
          fill={p2Active ? '#F2EFE9' : '#161614'}
          stroke="#4C4942"
          strokeWidth="1.25"
        />
        <rect
          x="204"
          y="18"
          width="58"
          height="6"
          fill={p2Active ? '#FF5422' : '#4C4942'}
          stroke="#0C0C0B"
          strokeWidth="1"
        />

        {/* Center blackout divider + grab lip */}
        <rect x="178.5" y="13" width="3" height="77" fill="#F2EFE9" />
        <rect x="181.5" y="13" width="6" height="4" fill="#F2EFE9" />

        {/* Pane 1 (/) 45° glass + active reflection ray */}
        <line
          x1="176"
          y1="31"
          x2="118"
          y2="89"
          stroke={p1Active ? '#FF5422' : '#A39D92'}
          strokeWidth={p1Active ? '3.5' : '2.25'}
          strokeLinecap="square"
        />
        {p1Active && (
          <g stroke="#FF5422" strokeWidth="1.6" fill="none" strokeDasharray="4 3">
            <line x1="127" y1="31" x2="147" y2="60" />
            <line x1="147" y1="60" x2="26" y2="60" />
            <circle cx="24" cy="60" r="3.5" fill="#FF5422" stroke="none" />
          </g>
        )}

        {/* Pane 2 (\) 45° glass + active reflection ray */}
        <line
          x1="184"
          y1="31"
          x2="242"
          y2="89"
          stroke={p2Active ? '#FF5422' : '#A39D92'}
          strokeWidth={p2Active ? '3.5' : '2.25'}
          strokeLinecap="square"
        />
        {p2Active && (
          <g stroke="#FF5422" strokeWidth="1.6" fill="none" strokeDasharray="4 3">
            <line x1="233" y1="31" x2="213" y2="60" />
            <line x1="213" y1="60" x2="334" y2="60" />
            <circle cx="336" cy="60" r="3.5" fill="#FF5422" stroke="none" />
          </g>
        )}

        {/* Angle callout */}
        <text x="180" y="146" textAnchor="middle" className="sch-label">
          SECTION A-A · DUAL 45° / \ · BOTH SCREENS DOWN
        </text>
        <text
          x="12"
          y="46"
          className="sch-tag"
          fill={p1Active ? '#FF5422' : '#A39D92'}
        >
          P1 EYE
        </text>
        <text
          x="348"
          y="46"
          textAnchor="end"
          className="sch-tag"
          fill={p2Active ? '#FF5422' : '#A39D92'}
        >
          P2 EYE
        </text>
      </svg>

      <div className="schematic-controls" role="radiogroup" aria-label="Select bridge seat">
        <button
          type="button"
          role="radio"
          aria-checked={p1Active}
          className={p1Active ? 'keycap keycap-signal' : 'keycap'}
          onClick={() => pick('p1')}
        >
          <span className="led-dot" data-on={p1Active} />
          <span>P1 · FRONT PANE</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={p2Active}
          className={p2Active ? 'keycap keycap-signal' : 'keycap'}
          onClick={() => pick('p2')}
        >
          <span className="led-dot" data-on={p2Active} />
          <span>P2 · BACK PANE</span>
        </button>
      </div>
    </div>
  );
}
