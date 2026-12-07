interface SheetProps {
  children: React.ReactNode;
}

export function Sheet({ children }: SheetProps) {
  return (
    <div className="sheet">
      <div className="sheet__handle" aria-hidden="true" />
      {children}
    </div>
  );
}

interface SheetOverlayProps {
  onClose: () => void;
}

export function SheetOverlay({ onClose }: SheetOverlayProps) {
  return <div className="sheet-overlay" onClick={onClose} aria-hidden="true" />;
}
