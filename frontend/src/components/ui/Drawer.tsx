import { useEffect, useId, type ReactNode } from 'react';
import { Button } from './Button';

export type DrawerSize = 'md' | 'lg';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  headerBadge?: ReactNode;
  size?: DrawerSize;
  closeOnBackdropClick?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

const SIZE_CLASSES: Record<DrawerSize, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl'
};

export function Drawer({
  isOpen,
  onClose,
  title,
  description,
  headerBadge,
  size = 'lg',
  closeOnBackdropClick = true,
  footer,
  children
}: DrawerProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-[var(--drawer-backdrop)] backdrop-blur-[2px]"
      role="presentation"
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onClick={(event) => event.stopPropagation()}
        className={[
          'flex h-full w-full flex-col overflow-hidden border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl',
          SIZE_CLASSES[size]
        ].join(' ')}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id={titleId}
                className="truncate text-base font-semibold text-[var(--text-primary)]"
              >
                {title}
              </h2>
              {headerBadge}
            </div>
            {description && (
              <p
                id={descriptionId}
                className="mt-1 text-xs text-[var(--text-secondary)]"
              >
                {description}
              </p>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Fechar painel"
          >
            ✕
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 text-sm text-[var(--text-primary)]">
          {children}
        </div>

        {footer && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[var(--border-subtle)] px-6 py-4">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}
