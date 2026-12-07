import type { ReactNode } from 'react';
import { Button } from './Button';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  mono?: boolean;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  data: ReadonlyArray<T>;
  rowKey: (row: T) => string | number;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  renderActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
}

const ALIGN_CLASSES: Record<'left' | 'center' | 'right', string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
};

export function DataTable<T>({
  columns,
  data,
  rowKey,
  isLoading = false,
  error = null,
  onRetry,
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription = 'Não existem itens disponíveis para exibição no momento.',
  renderActions,
  onRowClick
}: DataTableProps<T>) {
  const totalColumns = columns.length + (renderActions ? 1 : 0);

  if (error) {
    return (
      <div className="rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[var(--bg-surface)] p-8 text-center">
        <p className="text-sm font-medium text-[var(--color-danger)]">
          Não foi possível carregar os dados
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{error}</p>
        {onRetry && (
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={[
                    'px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] whitespace-nowrap',
                    ALIGN_CLASSES[column.align ?? 'left']
                  ].join(' ')}
                >
                  {column.header}
                </th>
              ))}
              {renderActions && (
                <th
                  scope="col"
                  className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] whitespace-nowrap"
                >
                  Ações
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`} className="animate-pulse">
                  {Array.from({ length: totalColumns }).map((__, colIndex) => (
                    <td key={`skeleton-${rowIndex}-${colIndex}`} className="px-4 py-3.5">
                      <div className="h-4 w-full max-w-[160px] rounded bg-[var(--bg-elevated)]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={totalColumns} className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {emptyTitle}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {emptyDescription}
                  </p>
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={[
                    'transition-colors duration-150 hover:bg-[var(--bg-elevated)]',
                    onRowClick ? 'cursor-pointer' : ''
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={[
                        'px-4 py-3.5 text-sm text-[var(--text-primary)] whitespace-nowrap',
                        ALIGN_CLASSES[column.align ?? 'left'],
                        column.mono ? 'font-mono' : ''
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                  {renderActions && (
                    <td
                      className="px-4 py-3.5 text-right whitespace-nowrap"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-2">
                        {renderActions(row)}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
