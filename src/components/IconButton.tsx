import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  icon: React.ElementType;
  label: string;
  ghost?: boolean;
  size?: number;
  color?: string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon: Icon, label, ghost = false, size = 22, color, className, ...props }, ref) => (
    <button
      ref={ref}
      className={`icon-btn${ghost ? ' icon-btn--ghost' : ''} ${className ?? ''}`}
      aria-label={label}
      {...props}
    >
      <Icon strokeWidth={2} size={size} aria-hidden="true" {...(color ? { style: { color } } : {})} />
    </button>
  ),
);

IconButton.displayName = 'IconButton';
