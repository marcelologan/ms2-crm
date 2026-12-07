import { forwardRef, useId, type SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: ReadonlyArray<SelectOption>;
  placeholder?: string;
  error?: string;
  helperText?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    options,
    placeholder,
    error,
    helperText,
    id,
    className = '',
    required,
    ...rest
  },
  ref
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const messageId = `${selectId}-message`;
  const hasError = Boolean(error);

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={selectId}
        className="text-xs font-medium tracking-wide text-[var(--text-secondary)]"
      >
        {label}
        {required && (
          <span className="ml-1 text-[var(--color-danger)]" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <select
        ref={ref}
        id={selectId}
        required={required}
        aria-invalid={hasError}
        aria-describedby={error || helperText ? messageId : undefined}
        className={[
          'h-10 w-full rounded-lg border bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]',
          'transition-colors duration-150 cursor-pointer',
          'focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--color-accent)_25%,transparent)]',
          'disabled:cursor-not-allowed disabled:opacity-60',
          hasError
            ? 'border-[var(--color-danger)] focus:border-[var(--color-danger)] focus:ring-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]'
            : 'border-[var(--border-subtle)]',
          className
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            {option.label}
          </option>
        ))}
      </select>

      {error ? (
        <p
          id={messageId}
          role="alert"
          className="text-xs text-[var(--color-danger)]"
        >
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className="text-xs text-[var(--text-secondary)]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
