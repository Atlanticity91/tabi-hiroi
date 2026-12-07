interface DotProps {
  color: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | 'off';
  size?: number;
}

export function Dot({ color, size = 9 }: DotProps) {
  const className = `dot dot--${color === 'off' ? 'off' : color}`;
  return (
    <span
      className={className}
      style={{
        width: size,
        height: size,
      }}
      role="none"
      aria-hidden="true"
    />
  );
}

export default Dot;
