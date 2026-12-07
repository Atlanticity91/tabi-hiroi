import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'text' | 'on-dark';
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<string, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  text: 'btn-text',
  'on-dark': 'btn-on-dark',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', className, children, fullWidth, ...props }, ref) => {
    const variantClass = variantClasses[variant ?? 'primary'] as string;
    const cls = [
      variantClass,
      fullWidth ? 'w-full' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
    return (
      <button ref={ref} className={cls} {...props}>
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
