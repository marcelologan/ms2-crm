import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      label,
      error,
      helperText,
      id,
      className = '',
      required,
      rows = 4,
      ...rest
    },
    ref
  ) {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const messageId = `${textareaId}-message`;
    const hasError = Boolean(error);

    return (
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={textareaId}
          className="text-xs font-medium tracking-wide text-[var(--text-secondary)]"
        >
          {label}
          {required && (
            <span className="ml-1 text-[var(--color-danger)]" aria-hidden="true">
              *
            </span>
          )}
        </label>

        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          required={required}
          aria-invalid={hasError}
          aria-describedby={error || helperText ? messageId : undefined}
          className={[
            'w-full resize-y rounded-lg border bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]',
            'placeholder:text-[var(--text-secondary)] transition-colors duration-150',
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
        />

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
  }
);
