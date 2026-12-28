import { ChevronRight } from 'lucide-react';

interface TimelineItemProps {
  name: string;
  prefecture?: string;
  status?: 'collected' | 'in_progress' | 'not_started';
  thumbSrc?: string;
  accentColor?: string;
  dots?: string[];           // ink colors shown as dots (multi-color stamps)
  countText?: string;        // "n / 5" for multi-color stamps
  rightVariant?: 'chevron' | 'check' | 'ring'; // override right side
  onClick?: () => void;
}

export function TimelineItem({
  name,
  prefecture,
  status = 'not_started',
  thumbSrc,
  accentColor,
  dots,
  countText,
  rightVariant,
  onClick,
}: TimelineItemProps) {
  const dotStyle = accentColor ? { style: { '--dot': accentColor } as React.CSSProperties } : undefined;
  const isCollected = status === 'collected';
  const isNotStarted = status === 'not_started';

  // Right side: chevron (in progress), check badge (complete), or grey ring (single, not collected)
  const showRight = rightVariant ?? (isCollected ? 'check' : isNotStarted ? 'ring' : 'chevron');

  return (
    <button
      className={`timeline-item${isNotStarted ? ' timeline-item--grey' : ''}`}
      {...dotStyle}
      onClick={onClick}
      aria-pressed={isCollected}
    >
      {thumbSrc ? (
        <div className="timeline-item__thumb">
          <img src={thumbSrc} alt="" className={`photo-thumb${isNotStarted ? ' photo-thumb--grey' : ''}`} />
        </div>
      ) : (
        <div className={`timeline-item__thumb silhouette${isNotStarted ? ' silhouette--grey' : ''}`} aria-hidden="true">
          —
        </div>
      )}
      <div className="timeline-item__body">
        <div className="timeline-item__name">{name}</div>
        {prefecture ? <span className="muted">{prefecture}</span> : null}
        {dots && dots.length > 0 ? (
          <div className="timeline-item__dots">
            {dots.map((c) => (
              <span key={c} className="dot" style={{ '--c': c } as React.CSSProperties} />
            ))}
            {countText && <span className="timeline-item__count">{countText}</span>}
          </div>
        ) : accentColor ? (
          <div className="timeline-item__dot-single" style={{ '--c': accentColor } as React.CSSProperties} />
        ) : null}
      </div>
      {showRight === 'check' ? (
        <span className="check-badge" aria-hidden="true" />
      ) : showRight === 'ring' ? (
        <span className="ring-badge" aria-hidden="true" />
      ) : (
        <ChevronRight size={16} strokeWidth={2} className="timeline-item__chevron" aria-hidden="true" />
      )}
    </button>
  );
}

export default TimelineItem;
