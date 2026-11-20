/**
 * Subtle hardware-accelerated drifting cherry blossom petals framing Sakura Login and Console screens.
 */

export interface SakuraPetalsProps {
  /** Number of drifting SVG petals rendered in the decorative background layer. */
  readonly count?: number;
}

interface PetalSeed {
  readonly left: string;
  readonly delay: string;
  readonly duration: string;
  readonly scale: number;
}

const PETAL_SEEDS: readonly PetalSeed[] = [
  { left: "6%", delay: "0s", duration: "13s", scale: 0.85 },
  { left: "15%", delay: "3.2s", duration: "16s", scale: 0.7 },
  { left: "26%", delay: "1.4s", duration: "14s", scale: 1.0 },
  { left: "38%", delay: "5.5s", duration: "17s", scale: 0.75 },
  { left: "52%", delay: "2.1s", duration: "15s", scale: 0.9 },
  { left: "64%", delay: "6.4s", duration: "18s", scale: 0.8 },
  { left: "73%", delay: "0.8s", duration: "13.5s", scale: 1.05 },
  { left: "82%", delay: "4.3s", duration: "16.5s", scale: 0.72 },
  { left: "90%", delay: "2.7s", duration: "14.5s", scale: 0.92 },
  { left: "95%", delay: "7.1s", duration: "19s", scale: 0.68 },
];

/**
 * Render non-intrusive floating sakura petals (`pointer-events-none`, automatically hidden under reduced motion).
 */
export default function SakuraPetals({ count = 10 }: SakuraPetalsProps) {
  const visiblePetals = PETAL_SEEDS.slice(0, Math.min(count, PETAL_SEEDS.length));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-[1]"
    >
      {visiblePetals.map((petal, idx) => (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          className="sakura-petal absolute -top-8 w-5 h-5"
          style={{
            left: petal.left,
            animationDelay: petal.delay,
            animationDuration: petal.duration,
            transform: `scale(${petal.scale})`,
          }}
        >
          <path
            d="M12 2C15.8 5.2 19.2 10.1 17.5 15.6C16.3 19.4 13.7 21 12 22C10.3 21 7.7 19.4 6.5 15.6C4.8 10.1 8.2 5.2 12 2Z"
            fill="rgba(244, 114, 182, 0.42)"
          />
        </svg>
      ))}
    </div>
  );
}
