/**
 * Original sculptural WINCH folded-ribbon "W" vector mark inspired by the project's
 * winged origami shield motif, with Violet, Sakura Blossom, and Neon presets.
 */

export interface WinchLogoProps {
  /** Pixel width & height of the square crest. */
  readonly size?: number;
  /** Visual surface treatment matching landing or Sakura console contexts. */
  readonly variant?: "violet" | "sakura" | "neon";
  /** Optional extra Tailwind classes applied to the outer SVG element. */
  readonly className?: string;
}

/**
 * Render the crisp WINCH folded-ribbon W emblem as inline SVG for resolution-independent clarity.
 */
export default function WinchLogo({
  size = 36,
  variant = "violet",
  className = "",
}: WinchLogoProps) {
  const gradStops =
    variant === "sakura"
      ? ["#E04F7B", "#5B28EE"]
      : variant === "neon"
      ? ["#7C3AED", "#EC4899"]
      : ["#6B3CFF", "#4B1CD6"];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-label="WINCH Shield Crest"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id={`winch-bg-${variant}`}
          x1="4"
          y1="4"
          x2="116"
          y2="116"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={gradStops[0]} />
          <stop offset="100%" stopColor={gradStops[1]} />
        </linearGradient>
        <linearGradient
          id={`winch-wing-${variant}`}
          x1="20"
          y1="36"
          x2="96"
          y2="86"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F3EEFF" />
        </linearGradient>
        <linearGradient
          id={`winch-fold-${variant}`}
          x1="56"
          y1="54"
          x2="78"
          y2="86"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#D6CDFF" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="120" height="120" rx="30" fill={`url(#winch-bg-${variant})`} />
      <path
        d="M19.5 48.5C15.8 40.2 22.8 33.4 31.8 36.2C41.4 39.2 48.2 48.4 55.2 55.6C58.2 58.6 61.8 58.6 64.8 55.6C71.8 48.4 78.6 39.2 88.2 36.2C97.2 33.4 104.2 40.2 100.5 48.5C94.8 61.5 85.4 73.6 78.6 81.4C73.9 86.8 67.1 84.8 63.4 79.4C61.2 76.2 58.8 76.2 56.6 79.4C52.9 84.8 46.1 86.8 41.4 81.4C34.6 73.6 25.2 61.5 19.5 48.5Z"
        fill={`url(#winch-wing-${variant})`}
      />
      <path
        d="M55.4 55.8C58.4 58.8 62.0 58.8 65.0 55.8L78.4 81.4C73.7 86.6 67.1 84.6 63.4 79.4C61.2 76.2 58.8 76.2 56.6 79.4L55.4 55.8Z"
        fill={`url(#winch-fold-${variant})`}
      />
    </svg>
  );
}
