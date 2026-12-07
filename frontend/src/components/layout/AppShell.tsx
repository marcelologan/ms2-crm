import { useState, type ReactNode } from 'react';
import type { CurrentUser, NavigationSection } from '../../types/domain';
import { Badge, Button } from '../ui';

interface NavigationItem {
  id: NavigationSection;
  label: string;
  gestorOnly?: boolean;
}

const NAVIGATION_ITEMS: ReadonlyArray<NavigationItem> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'kanban', label: 'Funil Kanban' },
  { id: 'leads', label: 'Leads' },
  { id: 'team', label: 'Equipe', gestorOnly: true }
];

export interface AppShellProps {
  currentUser: CurrentUser;
  activeSection: NavigationSection;
  onSelectSection: (section: NavigationSection) => void;
  onLogout: () => void;
  title: string;
  subtitle?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  currentUser,
  activeSection,
  onSelectSection,
  onLogout,
  title,
  subtitle,
  headerActions,
  children
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleItems = NAVIGATION_ITEMS.filter(
    (item) => !item.gestorOnly || currentUser.role === 'GESTOR'
  );

  function handleNavigate(section: NavigationSection): void {
    onSelectSection(section);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] lg:pl-60">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-[var(--overlay-backdrop)] lg:hidden"
          role="presentation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        aria-label="Navegação principal"
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-transform duration-200',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        ].join(' ')}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-primary)_20%,transparent)] font-mono text-sm font-bold text-[var(--color-accent)] border border-[color-mix(in_srgb,var(--color-primary)_45%,transparent)]">
              MS²
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                MS² CRM
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Funil Comercial
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
          >
            ✕
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {visibleItems.map((item) => {
            const isActive = item.id === activeSection;

            return (
              <Button
                key={item.id}
                variant="ghost"
                fullWidth
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavigate(item.id)}
                className={[
                  '!justify-start !px-3.5 !py-2.5 text-sm font-medium',
                  isActive
                    ? '!bg-[color-mix(in_srgb,var(--color-primary)_16%,var(--bg-elevated))] !text-[var(--color-accent)] border !border-[color-mix(in_srgb,var(--color-accent)_40%,transparent)]'
                    : '!text-[var(--text-secondary)] hover:!text-[var(--text-primary)]'
                ].join(' ')}
              >
                {item.label}
              </Button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-4 space-y-2.5">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {currentUser.name}
              </p>
              <Badge role={currentUser.role} />
            </div>
            <p className="mt-1 truncate text-[11px] text-[var(--text-secondary)]">
              {currentUser.email}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            fullWidth
            onClick={onLogout}
          >
            Sair
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] px-4 py-3.5 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
            >
              Menu
            </Button>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-[var(--text-primary)]">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {headerActions && (
            <div className="flex flex-wrap items-center gap-3">
              {headerActions}
            </div>
          )}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
