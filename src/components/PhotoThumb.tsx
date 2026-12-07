import Logo from './Logo';

interface PhotoThumbProps {
  src: string;
  alt?: string;
  className?: string;
}

const PhotoThumb = ({ src, alt = '', className }: PhotoThumbProps) => (
  <img
    src={src}
    alt={alt}
    className={`photo-thumb ${className ?? ''}`}
    loading="lazy"
    decoding="async"
  />
);

function PhotoPlaceholder({ className }: { className?: string }) {
  return (
    <div className={`silhouette ${className ?? ''}`} aria-hidden="true">
      <Logo size={32} />
    </div>
  );
}

export { PhotoThumb, PhotoPlaceholder };
