interface ProgressBarProps {
  value: number; // 0..1
  variant?: 'rainbow' | 'pink' | 'lavender';
  thick?: boolean;
  label?: string;
}

export function ProgressBar({
  value,
  variant = 'rainbow',
  thick = false,
  label,
}: ProgressBarProps) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div className="progress-container">
      {label ? <span className="muted">{label}</span> : null}
      <div
        className={`progress ${variant !== 'rainbow' ? `progress--${variant}` : ''} ${
          thick ? 'progress--thick' : ''
        }`}
      >
        <div
          className="progress__fill"
          style={{ width: `${pct}%` }}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          role="progressbar"
        />
      </div>
      <span className="muted">{pct}%</span>
    </div>
  );
}

export function RainbowBar({ value, thick, label }: ProgressBarProps) {
  return <ProgressBar value={value} variant="rainbow" thick={thick} label={label} />;
}

export default ProgressBar;
