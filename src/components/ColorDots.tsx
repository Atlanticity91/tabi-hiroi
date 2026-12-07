import Dot from './Dot';

interface ColorDotsProps {
  colors: ('red' | 'yellow' | 'green' | 'blue' | 'purple' | 'off')[];
  size?: number;
}

export function ColorDots({ colors, size = 9 }: ColorDotsProps) {
  return (
    <div className="color-dots" role="none">
      {colors.map((c, i) => (
        <Dot key={i} color={c} size={size} />
      ))}
    </div>
  );
}

export default ColorDots;
