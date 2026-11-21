/**
 * Official WINCH logo rendered directly from the provided brand assets.
 * Never distorts or redraws the official W mark.
 */

type Props = {
  /** 'dark' renders on dark navy/violet backgrounds; 'light' renders on white/#F7F5FF backgrounds. */
  theme?: 'dark' | 'light';
  /** 'full' shows mark + wordmark; 'mark' shows only the official W symbol. */
  variant?: 'full' | 'mark';
  className?: string;
};

export function Logo({ theme = 'dark', variant = 'full', className = '' }: Props) {
  const markSrc = theme === 'dark' ? '/brand/winch-mark.png' : '/brand/winch-mark.png';
  const wordSrc = theme === 'dark' ? '/brand/winch-wordmark-white.png' : '/brand/winch-wordmark-dark.png';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src={markSrc}
        alt="WINCH"
        className="h-7 w-auto object-contain"
        decoding="async"
      />
      {variant === 'full' && (
        <img
          src={wordSrc}
          alt=""
          aria-hidden="true"
          className="h-[19px] w-auto object-contain translate-y-[0.5px]"
          decoding="async"
        />
      )}
    </span>
  );
}
