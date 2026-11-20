/**
 * Precision semicircular SVG gauge rendering the issuing-bank contextual risk index (0-100),
 * graduated tick marks, and tier/recommendation badge.
 */

import { getRiskBadgeClasses, getRiskHexColor } from "../utils/formatters";

/**
 * Props accepted by {@link RiskGauge}.
 */
export interface RiskGaugeProps {
  /** Composite contextual risk index between 0 and 100. */
  readonly score: number;
  /** Categorized issuing-bank risk tier. */
  readonly riskLevel: "LOW" | "MEDIUM" | "HIGH";
  /** Synchronous authorization policy recommendation. */
  readonly recommendation: "ALLOW" | "WARN" | "INTERVENE";
}

interface GaugePoint {
  readonly x: number;
  readonly y: number;
}

interface GaugeTick {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly isMajor: boolean;
  readonly active: boolean;
}

const GAUGE_CX = 90;
const GAUGE_CY = 84;
const GAUGE_RADIUS = 64;
const GAUGE_START_ANGLE = -210;
const GAUGE_SWEEP_TOTAL = 240;
const GAUGE_TICK_COUNT = 21;

/**
 * Convert polar arc coordinates (angle in degrees) into SVG Cartesian `(x, y)` coordinates.
 */
function polarToCartesian(cx: number, cy: number, radius: number, deg: number): GaugePoint {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/**
 * Build an SVG elliptical arc path string between two degree angles.
 */
function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Generate major and minor calibration ticks along the gauge sweep corresponding to the risk score.
 */
function buildGaugeTicks(clampedScore: number): GaugeTick[] {
  return Array.from({ length: GAUGE_TICK_COUNT }, (_, idx) => {
    const deg = GAUGE_START_ANGLE + (idx / (GAUGE_TICK_COUNT - 1)) * GAUGE_SWEEP_TOTAL;
    const rad = (deg * Math.PI) / 180;
    const isMajor = idx % 5 === 0;
    const innerR = GAUGE_RADIUS - (isMajor ? 11 : 8);
    const outerR = GAUGE_RADIUS - 4;
    return {
      x1: GAUGE_CX + innerR * Math.cos(rad),
      y1: GAUGE_CY + innerR * Math.sin(rad),
      x2: GAUGE_CX + outerR * Math.cos(rad),
      y2: GAUGE_CY + outerR * Math.sin(rad),
      isMajor,
      active: idx * 5 <= clampedScore,
    };
  });
}

/**
 * Render an arc gauge showing score progress, active threshold ticks, and risk tier badge.
 */
export default function RiskGauge({ score, riskLevel, recommendation }: RiskGaugeProps) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const activeEnd = GAUGE_START_ANGLE + (clampedScore / 100) * GAUGE_SWEEP_TOTAL;
  const trackPath = describeArc(
    GAUGE_CX,
    GAUGE_CY,
    GAUGE_RADIUS,
    GAUGE_START_ANGLE,
    GAUGE_START_ANGLE + GAUGE_SWEEP_TOTAL
  );
  const activePath =
    clampedScore > 0
      ? describeArc(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS, GAUGE_START_ANGLE, Math.max(GAUGE_START_ANGLE + 2, activeEnd))
      : "";

  const strokeColor = getRiskHexColor(riskLevel);
  const badgeClasses = getRiskBadgeClasses(riskLevel);
  const ticks = buildGaugeTicks(clampedScore);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-[184px] h-[146px] flex items-center justify-center">
        <svg viewBox="0 0 180 142" className="w-full h-full overflow-visible">
          <path
            d={trackPath}
            fill="none"
            stroke="rgba(130, 88, 120, 0.16)"
            strokeWidth="8"
            strokeLinecap="round"
          />

          {ticks.map((tick, idx) => (
            <line
              key={idx}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              stroke={tick.active ? strokeColor : "rgba(130, 88, 120, 0.28)"}
              strokeWidth={tick.isMajor ? "1.8" : "1"}
              strokeLinecap="round"
            />
          ))}

          {activePath && (
            <path
              d={activePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="8"
              strokeLinecap="round"
              className="transition-all duration-500 ease-out"
            />
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
          <span className="text-[10px] uppercase tracking-[0.2em] sakura-muted">
            Risk Index
          </span>
          <span
            className="font-mono tabular-nums text-4xl font-semibold tracking-tight"
            style={{ color: strokeColor }}
          >
            {clampedScore}
          </span>
          <span
            className={`mt-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-semibold tracking-wider ${badgeClasses}`}
          >
            {riskLevel} • {recommendation}
          </span>
        </div>
      </div>
    </div>
  );
}
