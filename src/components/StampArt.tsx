interface StampArtProps {
  kind: 'single' | 'multi';
  size?: number;
  className?: string;
}

export function StampArt({ kind, size = 78, className }: StampArtProps) {
  return (
    <svg
      className={`stamp-art ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={kind === 'multi' ? 'Multi-color stamp art' : 'Single-color stamp art'}
      aria-hidden="true"
    >
      <g>
        <rect
          x="10"
          y="10"
          width="80"
          height="80"
          rx="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="2 2"
        />
        {kind === 'multi' ? (
          <>
            <defs>
              <linearGradient id="rainbow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#E0607E" />
                <stop offset="25%" stopColor="#F2C14E" />
                <stop offset="50%" stopColor="#4FAE8A" />
                <stop offset="75%" stopColor="#5B9BD5" />
                <stop offset="100%" stopColor="#9B7FD8" />
              </linearGradient>
            </defs>
            <rect
              x="14"
              y="14"
              width="72"
              height="72"
              rx="4"
              fill="none"
              stroke="url(#rainbow)"
              strokeWidth="2"
            />
          </>
        ) : (
          <circle cx="50" cy="50" r="32" fill="none" stroke="currentColor" strokeWidth="3" />
        )}
        <text
          x="50"
          y="55"
          fontSize="16"
          fontFamily="system-ui, -apple-system, sans-serif"
          fill="currentColor"
          textAnchor="middle"
          opacity={0.8}
        >
          スタンプ
        </text>
      </g>
    </svg>
  );
}

export default StampArt;
