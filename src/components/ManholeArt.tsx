interface ManholeArtProps {
  size?: number;
  className?: string;
}

export function ManholeArt({ size = 78, className }: ManholeArtProps) {
  return (
    <svg
      className={`manhole-art ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="Manhole cover art"
      aria-hidden="true"
    >
      <circle cx="50" cy="50" r="40" fill="#2A2230" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="#E7DFE3" strokeWidth="2" />
      <circle cx="50" cy="50" r="28" fill="none" stroke="#E7DFE3" strokeWidth="1" />
      <circle cx="50" cy="50" r="14" fill="#C9306A" />
      <circle cx="50" cy="50" r="8" fill="#FDF8F8" />
    </svg>
  );
}

export default ManholeArt;
