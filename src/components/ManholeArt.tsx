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
      {/* External dashed circle (stamp style) */}
      <circle cx="50" cy="50" r="40" fill="none" stroke="#2A2230" strokeWidth="3" strokeDasharray="8 4" />
      {/* Inner circle */}
      <circle cx="50" cy="50" r="32" fill="#E7DFE3" />
      {/* Center text */}
      <text
        x="50"
        y="55"
        fontSize="9"
        fontWeight="700"
        fill="#2A2230"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        マンホール
      </text>
    </svg>
  );
}

export default ManholeArt;
