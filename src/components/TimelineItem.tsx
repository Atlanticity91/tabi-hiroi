interface TimelineItemProps {
  name: string;
  prefecture?: string;
  status?: 'collected' | 'in_progress' | 'not_started';
  thumbSrc?: string;
  accentColor?: string;
  onClick?: () => void;
}

export function TimelineItem({
  name,
  prefecture,
  status = 'not_started',
  thumbSrc,
  accentColor,
  onClick,
}: TimelineItemProps) {
  const dotStyle = accentColor ? { style: { '--dot': accentColor } as React.CSSProperties } : undefined;
  return (
    <button
      className="timeline-item"
      {...dotStyle}
      onClick={onClick}
      aria-pressed={status === 'collected'}
    >
      {thumbSrc ? (
        <div className="timeline-item__thumb">
          <img src={thumbSrc} alt="" className="photo-thumb" />
        </div>
      ) : (
        <div className="timeline-item__thumb silhouette" aria-hidden="true">
          —
        </div>
      )}
      <div className="timeline-item__body">
        <div className="timeline-item__name">{name}</div>
        {prefecture ? <span className="muted">{prefecture}</span> : null}
      </div>
      {status === 'collected' ? (
        <span className="check-badge" aria-hidden="true" />
      ) : (
        <span className="ring-badge" aria-hidden="true" />
      )}
    </button>
  );
}

export default TimelineItem;
