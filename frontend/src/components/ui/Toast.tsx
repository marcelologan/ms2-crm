import { Button } from './Button';

export type ToastVariant = 'success' | 'danger' | 'info';

export interface ToastProps {
  variant?: ToastVariant;
  message: string;
  onClose?: () => void;
}

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  success:
    'border-[color-mix(in_srgb,var(--color-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_14%,var(--bg-surface))] text-[var(--color-success)]',
  danger:
    'border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_14%,var(--bg-surface))] text-[var(--color-danger)]',
  info:
    'border-[color-mix(in_srgb,var(--color-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_14%,var(--bg-surface))] text-[var(--color-accent)]'
};

export function Toast({
  variant = 'info',
  message,
  onClose
}: ToastProps) {
  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      className={[
        'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
        VARIANT_CLASSES[variant]
      ].join(' ')}
    >
      <p className="font-medium">{message}</p>
      {onClose && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label="Fechar notificação"
        >
          ✕
        </Button>
      )}
    </div>
  );
}
