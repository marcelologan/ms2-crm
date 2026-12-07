import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent
} from 'react';
import {
  Badge,
  Button,
  Drawer,
  Select,
  Textarea,
  Toast,
  type SelectOption,
  type ToastVariant
} from '../ui';
import {
  ApiError,
  createLeadInteractionRequest,
  listLeadInteractionsRequest,
  listLeadStageHistoryRequest
} from '../../services/api';
import {
  INTERACTION_TYPES,
  INTERACTION_TYPE_LABELS,
  type InteractionType,
  type LeadInteraction,
  type LeadStageHistoryEntry,
  type LeadSummary
} from '../../types/domain';
import { formatCurrencyBRL, formatDateTimeBR } from '../../utils/formatters';

export interface LeadDetailDrawerProps {
  lead: LeadSummary | null;
  isOpen: boolean;
  onClose: () => void;
}

interface ToastState {
  variant: ToastVariant;
  message: string;
}

type TimelineItem =
  | {
      kind: 'INTERACTION';
      key: string;
      createdAt: string;
      sortId: number;
      data: LeadInteraction;
    }
  | {
      kind: 'STAGE_CHANGE';
      key: string;
      createdAt: string;
      sortId: number;
      data: LeadStageHistoryEntry;
    };

const MIN_DESCRIPTION_LENGTH = 2;
const MAX_DESCRIPTION_LENGTH = 2000;

const INTERACTION_TYPE_OPTIONS: ReadonlyArray<SelectOption> =
  INTERACTION_TYPES.map((type) => ({
    value: type,
    label: INTERACTION_TYPE_LABELS[type]
  }));

export function LeadDetailDrawer({
  lead,
  isOpen,
  onClose
}: LeadDetailDrawerProps) {
  const [interactions, setInteractions] = useState<LeadInteraction[]>([]);
  const [stageHistory, setStageHistory] = useState<LeadStageHistoryEntry[]>([]);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  const [interactionType, setInteractionType] =
    useState<InteractionType>('LIGACAO');
  const [description, setDescription] = useState('');
  const [descriptionError, setDescriptionError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadTimeline = useCallback(async (leadId: number): Promise<void> => {
    setIsLoadingTimeline(true);
    setTimelineError(null);

    try {
      const [interactionsData, stageHistoryData] = await Promise.all([
        listLeadInteractionsRequest(leadId),
        listLeadStageHistoryRequest(leadId)
      ]);
      setInteractions(interactionsData);
      setStageHistory(stageHistoryData);
    } catch (error) {
      if (error instanceof ApiError) {
        setTimelineError(error.message);
      } else {
        setTimelineError(
          'Não foi possível carregar o histórico de interações e movimentações.'
        );
      }
    } finally {
      setIsLoadingTimeline(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !lead) {
      return;
    }

    let cancelled = false;
    setInteractionType('LIGACAO');
    setDescription('');
    setDescriptionError(undefined);
    setToast(null);
    setIsLoadingTimeline(true);
    setTimelineError(null);

    void Promise.all([
      listLeadInteractionsRequest(lead.id),
      listLeadStageHistoryRequest(lead.id)
    ])
      .then(([interactionsData, stageHistoryData]) => {
        if (cancelled) {
          return;
        }
        setInteractions(interactionsData);
        setStageHistory(stageHistoryData);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        if (error instanceof ApiError) {
          setTimelineError(error.message);
        } else {
          setTimelineError(
            'Não foi possível carregar o histórico de interações e movimentações.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingTimeline(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, lead]);

  const timelineItems = useMemo<TimelineItem[]>(() => {
    const merged: TimelineItem[] = [
      ...interactions.map((item) => ({
        kind: 'INTERACTION' as const,
        key: `interaction-${item.id}`,
        createdAt: item.createdAt,
        sortId: item.id,
        data: item
      })),
      ...stageHistory.map((item) => ({
        kind: 'STAGE_CHANGE' as const,
        key: `stage-${item.id}`,
        createdAt: item.createdAt,
        sortId: item.id,
        data: item
      }))
    ];

    merged.sort((a, b) => {
      const timeA = Date.parse(a.createdAt);
      const timeB = Date.parse(b.createdAt);
      const validTimeA = Number.isNaN(timeA) ? 0 : timeA;
      const validTimeB = Number.isNaN(timeB) ? 0 : timeB;

      if (validTimeB !== validTimeA) {
        return validTimeB - validTimeA;
      }

      if (a.kind !== b.kind) {
        return a.kind === 'INTERACTION' ? -1 : 1;
      }

      return b.sortId - a.sortId;
    });

    return merged;
  }, [interactions, stageHistory]);

  async function handleSubmitInteraction(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    if (!lead || isSubmitting) {
      return;
    }

    const trimmedDescription = description.trim();
    if (
      trimmedDescription.length < MIN_DESCRIPTION_LENGTH ||
      trimmedDescription.length > MAX_DESCRIPTION_LENGTH
    ) {
      setDescriptionError(
        `Informe uma descrição entre ${MIN_DESCRIPTION_LENGTH} e ${MAX_DESCRIPTION_LENGTH} caracteres.`
      );
      return;
    }

    setDescriptionError(undefined);
    setToast(null);
    setIsSubmitting(true);

    try {
      const created = await createLeadInteractionRequest(lead.id, {
        type: interactionType,
        description: trimmedDescription
      });

      setInteractions((prev) => [created, ...prev]);
      setDescription('');
      setToast({
        variant: 'success',
        message: 'Interação registrada no histórico imutável do lead.'
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setToast({
          variant: 'danger',
          message: error.message
        });
      } else {
        setToast({
          variant: 'danger',
          message: 'Não foi possível registrar a interação.'
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Drawer
      isOpen={isOpen && Boolean(lead)}
      onClose={onClose}
      size="lg"
      title={lead ? lead.name : 'Detalhes do lead'}
      description={lead?.company ?? 'Sem empresa informada'}
      headerBadge={lead ? <Badge stage={lead.stage} /> : undefined}
    >
      {lead && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Valor estimado
                </p>
                <p className="mt-1 font-mono text-base font-semibold text-[var(--color-accent)]">
                  {formatCurrencyBRL(lead.estimatedValue)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Responsável
                </p>
                <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                  {lead.ownerName}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Telefone
                </p>
                <p className="mt-1 font-mono text-sm text-[var(--text-primary)]">
                  {lead.phone}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  E-mail
                </p>
                <p className="mt-1 break-all text-sm text-[var(--text-primary)]">
                  {lead.email ?? '—'}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Origem
                </p>
                <p className="mt-1 text-sm text-[var(--text-primary)]">
                  {lead.source}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Cadastro
                </p>
                <p className="mt-1 font-mono text-xs text-[var(--text-primary)]">
                  {formatDateTimeBR(lead.createdAt)}
                </p>
              </div>

              {lead.closedAt && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                    Encerramento
                  </p>
                  <p className="mt-1 font-mono text-xs text-[var(--text-primary)]">
                    {formatDateTimeBR(lead.closedAt)}
                  </p>
                </div>
              )}
            </div>

            {lead.stage === 'PERDIDO' && lead.lossReason && (
              <div className="mt-4 rounded-lg border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                Motivo da perda:{' '}
                <span className="font-medium text-[var(--color-danger)]">
                  {lead.lossReason}
                </span>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Nova interação
              </h3>
              <span className="text-xs text-[var(--text-secondary)]">
                Registro permanente (imutável)
              </span>
            </div>

            {toast && (
              <div className="mb-4">
                <Toast
                  variant={toast.variant}
                  message={toast.message}
                  onClose={() => setToast(null)}
                />
              </div>
            )}

            <form
              onSubmit={(event) => void handleSubmitInteraction(event)}
              noValidate
              className="space-y-4"
            >
              <Select
                label="Tipo de interação"
                value={interactionType}
                onChange={(event) =>
                  setInteractionType(event.target.value as InteractionType)
                }
                options={INTERACTION_TYPE_OPTIONS}
                disabled={isSubmitting}
                required
              />

              <Textarea
                label="Descrição"
                placeholder="Descreva o contato realizado, próximos passos ou observações relevantes..."
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  if (descriptionError) {
                    setDescriptionError(undefined);
                  }
                }}
                error={descriptionError}
                helperText="Após salvo, o registro não poderá ser editado ou excluído."
                rows={3}
                maxLength={MAX_DESCRIPTION_LENGTH}
                disabled={isSubmitting}
                required
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isSubmitting}
                >
                  Registrar interação
                </Button>
              </div>
            </form>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Timeline unificada
              </h3>
              <span className="font-mono text-xs text-[var(--text-secondary)]">
                {interactions.length} interações · {stageHistory.length}{' '}
                movimentações
              </span>
            </div>

            {timelineError ? (
              <div className="rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[var(--bg-elevated)] p-6 text-center">
                <p className="text-sm font-medium text-[var(--color-danger)]">
                  Não foi possível carregar o histórico
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {timelineError}
                </p>
                <div className="mt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void loadTimeline(lead.id)}
                  >
                    Tentar novamente
                  </Button>
                </div>
              </div>
            ) : isLoadingTimeline ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={`timeline-skeleton-${index}`}
                    className="animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-5 w-24 rounded-full bg-[var(--bg-surface)]" />
                      <div className="h-3.5 w-28 rounded bg-[var(--bg-surface)]" />
                    </div>
                    <div className="h-4 w-3/4 rounded bg-[var(--bg-surface)]" />
                  </div>
                ))}
              </div>
            ) : timelineItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-8 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Nenhum evento registrado ainda
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Registre uma interação acima para iniciar a trilha de
                  atendimento deste lead.
                </p>
              </div>
            ) : (
              <ol className="space-y-3">
                {timelineItems.map((item) => {
                  if (item.kind === 'INTERACTION') {
                    return (
                      <li
                        key={item.key}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge interactionType={item.data.type} />
                            <span className="text-xs font-medium text-[var(--text-primary)]">
                              {item.data.userName}
                            </span>
                          </div>
                          <time
                            dateTime={item.data.createdAt}
                            className="font-mono text-xs text-[var(--text-secondary)]"
                          >
                            {formatDateTimeBR(item.data.createdAt)}
                          </time>
                        </div>

                        <p className="mt-2.5 whitespace-pre-wrap break-words text-sm text-[var(--text-primary)]">
                          {item.data.description}
                        </p>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={item.key}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="info">Movimentação</Badge>
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {item.data.changedByName}
                          </span>
                        </div>
                        <time
                          dateTime={item.data.createdAt}
                          className="font-mono text-xs text-[var(--text-secondary)]"
                        >
                          {formatDateTimeBR(item.data.createdAt)}
                        </time>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                        {item.data.fromStage === null ? (
                          <>
                            <span>Lead cadastrado na etapa</span>
                            <Badge stage={item.data.toStage} />
                          </>
                        ) : (
                          <>
                            <span>Etapa alterada de</span>
                            <Badge stage={item.data.fromStage} />
                            <span aria-hidden="true">→</span>
                            <Badge stage={item.data.toStage} />
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
