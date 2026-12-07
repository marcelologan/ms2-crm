import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  DataTable,
  Select,
  Toast,
  type BadgeVariant,
  type DataTableColumn,
  type SelectOption
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  getDashboardMetricsRequest,
  listUsersRequest
} from '../services/api';
import type {
  DashboardMetrics,
  DashboardStageMetric,
  LeadStage,
  TeamMember
} from '../types/domain';
import { formatCurrencyBRL, formatPercentBR } from '../utils/formatters';

const STAGE_BAR_COLOR_MAP: Record<LeadStage, string> = {
  NOVO: 'bg-[var(--text-secondary)]',
  QUALIFICADO: 'bg-[var(--color-accent)]',
  PROPOSTA_ENVIADA: 'bg-[var(--color-primary)]',
  NEGOCIACAO: 'bg-[var(--color-warning)]',
  GANHO: 'bg-[var(--color-success)]',
  PERDIDO: 'bg-[var(--color-danger)]'
};

function getStageStatusMeta(stage: LeadStage): {
  label: string;
  variant: BadgeVariant;
} {
  if (stage === 'GANHO') {
    return { label: 'Encerrado · Ganho', variant: 'success' };
  }
  if (stage === 'PERDIDO') {
    return { label: 'Encerrado · Perdido', variant: 'danger' };
  }
  return { label: 'Ativo no funil', variant: 'info' };
}

export function DashboardPage() {
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const isGestor = currentUser?.role === 'GESTOR';

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [teamWarning, setTeamWarning] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const selectedOwnerId = useMemo<number | undefined>(() => {
    if (!isGestor || ownerFilter === 'ALL') {
      return undefined;
    }

    const parsed = Number(ownerFilter);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  }, [isGestor, ownerFilter]);

  const fetchTeamMembers = useCallback(async (): Promise<void> => {
    if (!isGestor) {
      setTeamMembers([]);
      return;
    }

    try {
      const users = await listUsersRequest();
      setTeamMembers(users);
      setTeamWarning(null);
    } catch (error) {
      if (error instanceof ApiError) {
        setTeamWarning(error.message);
      } else {
        setTeamWarning('Não foi possível carregar a lista de vendedores para o filtro.');
      }
    }
  }, [isGestor]);

  const fetchMetrics = useCallback(async (): Promise<void> => {
    const requestSeq = ++requestSeqRef.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await getDashboardMetricsRequest(selectedOwnerId);
      if (requestSeq !== requestSeqRef.current) {
        return;
      }
      setMetrics(data);
    } catch (error) {
      if (requestSeq !== requestSeqRef.current) {
        return;
      }
      if (error instanceof ApiError) {
        setLoadError(error.message);
      } else {
        setLoadError('Não foi possível carregar as métricas do funil.');
      }
    } finally {
      if (requestSeq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [selectedOwnerId]);

  useEffect(() => {
    void fetchTeamMembers();
  }, [fetchTeamMembers]);

  useEffect(() => {
    void fetchMetrics();
  }, [fetchMetrics]);

  const ownerFilterOptions = useMemo<SelectOption[]>(() => {
    const base: SelectOption[] = [{ value: 'ALL', label: 'Todos os responsáveis' }];
    const memberOptions = teamMembers.map((member) => ({
      value: String(member.id),
      label: member.isActive ? member.name : `${member.name} (Inativo)`
    }));
    return [...base, ...memberOptions];
  }, [teamMembers]);

  const selectedOwnerLabel = useMemo(() => {
    if (!isGestor || selectedOwnerId === undefined) {
      return null;
    }

    const matched = teamMembers.find((member) => member.id === selectedOwnerId);
    return matched ? matched.name : `Responsável #${selectedOwnerId}`;
  }, [isGestor, selectedOwnerId, teamMembers]);

  const scopeBadge = useMemo<{ label: string; variant: BadgeVariant }>(() => {
    if (!isGestor) {
      return { label: 'Minha carteira', variant: 'info' };
    }
    if (selectedOwnerId !== undefined) {
      return { label: 'Carteira filtrada', variant: 'secondary' };
    }
    return { label: 'Visão consolidada', variant: 'secondary' };
  }, [isGestor, selectedOwnerId]);

  const maxStageCount = useMemo(() => {
    if (!metrics) {
      return 0;
    }
    return metrics.stages.reduce(
      (max, item) => (item.count > max ? item.count : max),
      0
    );
  }, [metrics]);

  const stageColumns = useMemo<ReadonlyArray<DataTableColumn<DashboardStageMetric>>>(() => {
    const totalLeads = metrics?.summary.totalLeads ?? 0;

    return [
      {
        key: 'stage',
        header: 'Etapa',
        render: (row) => <Badge stage={row.stage} />
      },
      {
        key: 'status',
        header: 'Situação',
        render: (row) => {
          const meta = getStageStatusMeta(row.stage);
          return <Badge variant={meta.variant}>{meta.label}</Badge>;
        }
      },
      {
        key: 'count',
        header: 'Leads',
        align: 'right',
        mono: true,
        render: (row) => row.count
      },
      {
        key: 'share',
        header: '% do Funil',
        align: 'right',
        mono: true,
        render: (row) =>
          totalLeads > 0 ? formatPercentBR((row.count / totalLeads) * 100) : '0,0%'
      },
      {
        key: 'totalValue',
        header: 'Valor Estimado',
        align: 'right',
        mono: true,
        render: (row) => formatCurrencyBRL(row.totalValue)
      }
    ];
  }, [metrics]);

  const summary = metrics?.summary;

  return (
    <div className="space-y-6">
      {teamWarning && (
        <Toast
          variant="info"
          message={teamWarning}
          onClose={() => setTeamWarning(null)}
        />
      )}

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Painel de Métricas do Funil
              </h2>
              <Badge variant={scopeBadge.variant}>{scopeBadge.label}</Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {isGestor
                ? selectedOwnerLabel
                  ? `Exibindo métricas filtradas da carteira de ${selectedOwnerLabel}.`
                  : 'Consolidado de toda a operação comercial com filtro opcional por vendedor.'
                : 'Indicadores exclusivos da sua carteira de leads atribuídos.'}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {isGestor && (
              <div className="w-full sm:w-64">
                <Select
                  label="Filtrar por responsável"
                  value={ownerFilter}
                  onChange={(event) => setOwnerFilter(event.target.value)}
                  options={ownerFilterOptions}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                isLoading={isLoading}
                onClick={() => void fetchMetrics()}
              >
                Atualizar métricas
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate('/kanban')}
              >
                Abrir Funil Kanban
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate('/leads')}
              >
                Ver Leads
              </Button>
            </div>
          </div>
        </div>
      </section>

      {loadError ? (
        <section className="rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-danger)]">
            Não foi possível carregar o painel de métricas
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{loadError}</p>
          <div className="mt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchMetrics()}
            >
              Tentar novamente
            </Button>
          </div>
        </section>
      ) : isLoading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Carregando métricas">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`kpi-skeleton-${index}`}
                className="animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
              >
                <div className="h-3.5 w-28 rounded bg-[var(--bg-elevated)]" />
                <div className="h-8 w-36 rounded bg-[var(--bg-elevated)]" />
                <div className="h-3 w-40 rounded bg-[var(--bg-elevated)]" />
              </div>
            ))}
          </section>

          <section className="animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="h-5 w-48 rounded bg-[var(--bg-elevated)]" />
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={`bar-skeleton-${index}`} className="space-y-2">
                <div className="h-4 w-full rounded bg-[var(--bg-elevated)]" />
                <div className="h-2.5 w-full rounded-full bg-[var(--bg-elevated)]" />
              </div>
            ))}
          </section>

          <DataTable<DashboardStageMetric>
            columns={stageColumns}
            data={[]}
            rowKey={(row) => row.stage}
            isLoading
          />
        </div>
      ) : !summary || summary.totalLeads === 0 ? (
        <section className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {selectedOwnerLabel
              ? `Nenhum lead encontrado para ${selectedOwnerLabel}`
              : 'Nenhum lead registrado neste escopo ainda'}
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs text-[var(--text-secondary)]">
            {selectedOwnerLabel
              ? 'Este responsável ainda não possui oportunidades cadastradas. Limpe o filtro para visualizar o consolidado da operação ou cadastre um novo lead.'
              : 'Cadastre os primeiros leads na carteira para acompanhar o valor em negociação, a distribuição por etapa e a taxa de conversão do funil.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {selectedOwnerId !== undefined && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setOwnerFilter('ALL')}
              >
                Limpar filtro
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/kanban')}
            >
              Abrir Funil Kanban
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/leads')}
            >
              Ir para Leads
            </Button>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Valor em negociação
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-accent)]">
                {formatCurrencyBRL(summary.activePipelineValue)}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {summary.activeLeads}
                </span>{' '}
                lead(s) em etapas ativas
              </p>
            </article>

            <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Taxa de conversão
              </p>
              <p
                className={[
                  'mt-2 font-mono text-2xl font-semibold',
                  summary.conversionRate > 0
                    ? 'text-[var(--color-success)]'
                    : 'text-[var(--text-primary)]'
                ].join(' ')}
              >
                {formatPercentBR(summary.conversionRate)}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Ganhos / Encerrados (
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {summary.wonLeads}/{summary.closedLeads}
                </span>
                )
              </p>
            </article>

            <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Total encerrado
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)]">
                {summary.closedLeads}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                <span className="font-mono font-medium text-[var(--color-success)]">
                  {summary.wonLeads}
                </span>{' '}
                ganho(s) ·{' '}
                <span className="font-mono font-medium text-[var(--color-danger)]">
                  {summary.lostLeads}
                </span>{' '}
                perdido(s)
              </p>
            </article>

            <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Total de leads
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)]">
                {summary.totalLeads}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {summary.activeLeads}
                </span>{' '}
                ativo(s) ·{' '}
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {summary.closedLeads}
                </span>{' '}
                encerrado(s)
              </p>
            </article>
          </section>

          <section className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Distribuição por Etapa do Funil
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Quantidade de leads e volume financeiro estimado em cada etapa
                  </p>
                </div>
                <span className="font-mono text-xs text-[var(--text-secondary)]">
                  Total:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {summary.totalLeads}
                  </strong>
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {metrics.stages.map((item) => {
                  const barWidthPercent =
                    maxStageCount > 0
                      ? Math.round((item.count / maxStageCount) * 100)
                      : 0;
                  const sharePercent =
                    summary.totalLeads > 0
                      ? (item.count / summary.totalLeads) * 100
                      : 0;

                  return (
                    <div key={item.stage} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge stage={item.stage} />
                        <div className="flex items-center gap-3 font-mono text-xs">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {item.count} {item.count === 1 ? 'lead' : 'leads'}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            ({formatPercentBR(sharePercent)})
                          </span>
                          <span className="min-w-[110px] text-right font-medium text-[var(--text-primary)]">
                            {formatCurrencyBRL(item.totalValue)}
                          </span>
                        </div>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className={[
                            'h-full rounded-full transition-all duration-300',
                            STAGE_BAR_COLOR_MAP[item.stage]
                          ].join(' ')}
                          style={{
                            width: item.count > 0 ? `${Math.max(barWidthPercent, 4)}%` : '0%'
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <article className="flex-1 rounded-xl border border-[color-mix(in_srgb,var(--color-success)_35%,transparent)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge stage="GANHO" />
                  <span className="font-mono text-xs font-semibold text-[var(--color-success)]">
                    {summary.wonLeads} {summary.wonLeads === 1 ? 'lead' : 'leads'}
                  </span>
                </div>
                <p className="mt-4 text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  Receita fechada (Ganho)
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--color-success)]">
                  {formatCurrencyBRL(summary.wonValue)}
                </p>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Representa{' '}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    {formatPercentBR(summary.conversionRate)}
                  </span>{' '}
                  dos leads encerrados.
                </p>
              </article>

              <article className="flex-1 rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge stage="PERDIDO" />
                  <span className="font-mono text-xs font-semibold text-[var(--color-danger)]">
                    {summary.lostLeads} {summary.lostLeads === 1 ? 'lead' : 'leads'}
                  </span>
                </div>
                <p className="mt-4 text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  Valor perdido (Perdido)
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--color-danger)]">
                  {formatCurrencyBRL(summary.lostValue)}
                </p>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Encerrados sem fechamento:{' '}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    {summary.closedLeads > 0
                      ? formatPercentBR((summary.lostLeads / summary.closedLeads) * 100)
                      : '0,0%'}
                  </span>
                </p>
              </article>
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Detalhamento por Etapa
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Visão tabular completa das 6 etapas fixas do funil comercial
              </p>
            </div>

            <DataTable<DashboardStageMetric>
              columns={stageColumns}
              data={metrics.stages}
              rowKey={(row) => row.stage}
            />
          </section>
        </>
      )}
    </div>
  );
}
