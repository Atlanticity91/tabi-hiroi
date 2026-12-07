import { forwardRef } from 'react';
import type { InputHTMLAttributes } from 'react';

export interface SearchFieldProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onSearch?: (value: string) => void;
  className?: string;
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange' | 'value'>;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(
  ({ label, placeholder, value, onChange, onSearch, className, inputProps, ...props }, ref) => {
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && onSearch) {
        onSearch(value);
      }
    };
    return (
      <div className={`search-row ${className ?? ''}`}>
        {label ? <span className="muted">{label}</span> : null}
        <div className="search">
          <input
            ref={ref}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            {...inputProps}
            {...props}
          />
        </div>
      </div>
    );
  },
);

SearchField.displayName = 'SearchField';
