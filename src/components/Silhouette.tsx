interface SilhouetteProps {
  kind?: 'manhole' | 'stamp';
  className?: string;
}

export function Silhouette({ kind, className }: SilhouetteProps) {
  return (
    <div className={`silhouette ${className ?? ''}`} aria-hidden="true">
      {kind === 'stamp' ? '●' : '⬤'}
    </div>
  );
}

export default Silhouette;
