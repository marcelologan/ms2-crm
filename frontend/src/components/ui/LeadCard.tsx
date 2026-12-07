import {
  LEAD_STAGE_LABELS,
  getNextStage,
  getPreviousStage,
  isClosedStage,
  type LeadStage,
  type LeadSummary,
  type UserRole
} from '../../types/domain';
import { formatCurrencyBRL } from '../../utils/formatters';
import { Badge } from './Badge';
import { Button } from './Button';

export interface LeadCardProps {
  lead: LeadSummary;
  currentUserRole: UserRole;
  isUpdating?: boolean;
  onMoveStage?: (lead: LeadSummary, targetStage: LeadStage) => void;
  onMarkWon?: (lead: LeadSummary) => void;
  onMarkLost?: (lead: LeadSummary) => void;
  onReopen?: (lead: LeadSummary) => void;
  onDelete?: (lead: LeadSummary) => void;
  onSelect?: (lead: LeadSummary) => void;
}

export function LeadCard({
  lead,
  currentUserRole,
  isUpdating = false,
  onMoveStage,
  onMarkWon,
  onMarkLost,
  onReopen,
  onDelete,
  onSelect
}: LeadCardProps) {
  const closed = isClosedStage(lead.stage);
  const previousStage = closed ? null : getPreviousStage(lead.stage);
  const nextStage = closed ? null : getNextStage(lead.stage);

  const canMarkWon =
    !closed && lead.stage === 'NEGOCIACAO' && Boolean(onMarkWon);
  const canMarkLost = !closed && Boolean(onMarkLost);
  const canReopen = closed && currentUserRole === 'GESTOR' && Boolean(onReopen);
  const canDelete =
    currentUserRole === 'GESTOR' &&
    lead.stage === 'NOVO' &&
    Boolean(onDelete);

  return (
    <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors duration-150 hover:border-[var(--border-strong)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {onSelect ? (
            <Button
              variant="ghost"
              size="sm"
              className="!h-auto !px-0 !py-0 text-left font-semibold text-[var(--text-primary)] hover:!bg-transparent hover:text-[var(--color-accent)]"
              onClick={() => onSelect(lead)}
              title="Abrir detalhes e histórico do lead"
            >
              {lead.name}
            </Button>
          ) : (
            <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {lead.name}
            </h3>
          )}
          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
            {lead.company ?? 'Sem empresa informada'}
          </p>
        </div>

        <Badge stage={lead.stage} />
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="font-mono text-sm font-semibold text-[var(--color-accent)]">
          {formatCurrencyBRL(lead.estimatedValue)}
        </span>
        <span className="text-xs text-[var(--text-secondary)]">{lead.source}</span>
      </div>

      {currentUserRole === 'GESTOR' && (
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Responsável:{' '}
          <span className="font-medium text-[var(--text-primary)]">
            {lead.ownerName}
          </span>
        </p>
      )}

      {lead.stage === 'PERDIDO' && lead.lossReason && (
        <p className="mt-2 rounded-lg border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
          Motivo:{' '}
          <span className="font-medium text-[var(--color-danger)]">
            {lead.lossReason}
          </span>
        </p>
      )}

      {(onSelect || onMoveStage || canMarkWon || canMarkLost || canReopen || canDelete) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
          {!closed && (onMoveStage || canMarkWon || canMarkLost) ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {previousStage && onMoveStage && (
                <Button
                  variant="ghost"
                  size="sm"
                  isLoading={isUpdating}
                  onClick={() => onMoveStage(lead, previousStage)}
                  title={`Retroceder para ${LEAD_STAGE_LABELS[previousStage]}`}
                >
                  ← Voltar
                </Button>
              )}
              {nextStage && onMoveStage && (
                <Button
                  variant="secondary"
                  size="sm"
                  isLoading={isUpdating}
                  onClick={() => onMoveStage(lead, nextStage)}
                  title={`Avançar para ${LEAD_STAGE_LABELS[nextStage]}`}
                >
                  Avançar →
                </Button>
              )}
              {canMarkWon && onMarkWon && (
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isUpdating}
                  onClick={() => onMarkWon(lead)}
                >
                  Ganho
                </Button>
              )}
              {canMarkLost && onMarkLost && (
                <Button
                  variant="danger"
                  size="sm"
                  isLoading={isUpdating}
                  onClick={() => onMarkLost(lead)}
                >
                  Perdido
                </Button>
              )}
            </div>
          ) : canReopen && onReopen ? (
            <Button
              variant="secondary"
              size="sm"
              isLoading={isUpdating}
              onClick={() => onReopen(lead)}
            >
              Reabrir para Negociação
            </Button>
          ) : (
            <span className="text-xs text-[var(--text-secondary)]">
              Encerrado
            </span>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {onSelect && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelect(lead)}
              >
                Histórico
              </Button>
            )}

            {canDelete && onDelete && (
              <Button
                variant="danger"
                size="sm"
                isLoading={isUpdating}
                onClick={() => onDelete(lead)}
              >
                Excluir
              </Button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
