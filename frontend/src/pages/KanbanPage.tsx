import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent
} from 'react';
import { LeadDetailDrawer } from '../components/leads/LeadDetailDrawer';
import {
  Badge,
  Button,
  Input,
  LeadCard,
  Modal,
  Select,
  Toast,
  type SelectOption,
  type ToastVariant
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  deleteLeadRequest,
  listLeadsRequest,
  listUsersRequest,
  updateLeadStageRequest
} from '../services/api';
import {
  isClosedStage,
  LEAD_STAGE_LABELS,
  type LeadStage,
  type LeadSummary,
  type TeamMember
} from '../types/domain';
import { formatCurrencyBRL } from '../utils/formatters';

interface ToastState {
  variant: ToastVariant;
  message: string;
}

const KANBAN_STAGES: ReadonlyArray<LeadStage> = [
  'NOVO',
  'QUALIFICADO',
  'PROPOSTA_ENVIADA',
  'NEGOCIACAO',
  'GANHO',
  'PERDIDO'
];

const LOSS_REASON_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: 'Preço', label: 'Preço' },
  { value: 'Concorrência', label: 'Concorrência' },
  { value: 'Sem orçamento', label: 'Sem orçamento' },
  { value: 'Sem retorno', label: 'Sem retorno' },
  { value: 'OUTRO', label: 'Outro motivo...' }
];

export function KanbanPage() {
  const { user: currentUser } = useAuth();
  const isGestor = currentUser?.role === 'GESTOR';

  const [leads, setLeads] = useState<LeadSummary[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');

  const [updatingLeadId, setUpdatingLeadId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [lossTarget, setLossTarget] = useState<LeadSummary | null>(null);
  const [selectedLossReason, setSelectedLossReason] = useState('Preço');
  const [customLossReason, setCustomLossReason] = useState('');
  const [lossFieldError, setLossFieldError] = useState<string | undefined>();
  const [lossModalError, setLossModalError] = useState<string | null>(null);
  const [isSubmittingLoss, setIsSubmittingLoss] = useState(false);

  const [wonTarget, setWonTarget] = useState<LeadSummary | null>(null);
  const [wonError, setWonError] = useState<string | null>(null);
  const [isSubmittingWon, setIsSubmittingWon] = useState(false);

  const [reopenTarget, setReopenTarget] = useState<LeadSummary | null>(null);
  const [reopenError, setReopenError] = useState<string | null>(null);
  const [isSubmittingReopen, setIsSubmittingReopen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LeadSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);

  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);

  const selectedLead = useMemo(
    () => leads.find((item) => item.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const fetchBoardData = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const [leadsData, usersData] = await Promise.all([
        listLeadsRequest(),
        isGestor ? listUsersRequest() : Promise.resolve<TeamMember[]>([])
      ]);
      setLeads(leadsData);
      setTeamMembers(usersData);
    } catch (error) {
      if (error instanceof ApiError) {
        setLoadError(error.message);
      } else {
        setLoadError('Não foi possível carregar o funil Kanban.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [isGestor]);

  useEffect(() => {
    void fetchBoardData();
  }, [fetchBoardData]);

  const ownerFilterOptions = useMemo<SelectOption[]>(() => {
    const base: SelectOption[] = [{ value: 'ALL', label: 'Todos os responsáveis' }];
    const memberOptions = teamMembers.map((member) => ({
      value: String(member.id),
      label: member.isActive ? member.name : `${member.name} (Inativo)`
    }));
    return [...base, ...memberOptions];
  }, [teamMembers]);

  const filteredLeads = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return leads.filter((lead) => {
      if (isGestor && ownerFilter !== 'ALL' && String(lead.ownerId) !== ownerFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        lead.name.toLowerCase().includes(query) ||
        (lead.company ?? '').toLowerCase().includes(query) ||
        lead.phone.toLowerCase().includes(query) ||
        lead.source.toLowerCase().includes(query)
      );
    });
  }, [leads, searchTerm, ownerFilter, isGestor]);

  const leadsByStage = useMemo(() => {
    const grouped: Record<LeadStage, LeadSummary[]> = {
      NOVO: [],
      QUALIFICADO: [],
      PROPOSTA_ENVIADA: [],
      NEGOCIACAO: [],
      GANHO: [],
      PERDIDO: []
    };

    for (const lead of filteredLeads) {
      grouped[lead.stage].push(lead);
    }

    return grouped;
  }, [filteredLeads]);

  const summary = useMemo(() => {
    const totalCount = filteredLeads.length;
    const activeLeads = filteredLeads.filter((lead) => !isClosedStage(lead.stage));
    const activeValue = activeLeads.reduce(
      (acc, lead) => acc + lead.estimatedValue,
      0
    );
    const wonLeads = leadsByStage.GANHO;
    const wonValue = wonLeads.reduce((acc, lead) => acc + lead.estimatedValue, 0);

    return {
      totalCount,
      activeCount: activeLeads.length,
      activeValue,
      wonCount: wonLeads.length,
      wonValue
    };
  }, [filteredLeads, leadsByStage.GANHO]);

  async function handleMoveActiveStage(
    lead: LeadSummary,
    targetStage: LeadStage
  ): Promise<void> {
    if (updatingLeadId !== null) {
      return;
    }

    setUpdatingLeadId(lead.id);
    try {
      const updated = await updateLeadStageRequest(lead.id, {
        stage: targetStage
      });

      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setToast({
        variant: 'success',
        message: `Lead "${updated.name}" movido para ${LEAD_STAGE_LABELS[updated.stage]}.`
      });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível movimentar o lead no funil.';
      setToast({ variant: 'danger', message });
    } finally {
      setUpdatingLeadId(null);
    }
  }

  function openLossModal(lead: LeadSummary): void {
    setLossTarget(lead);
    setSelectedLossReason('Preço');
    setCustomLossReason('');
    setLossFieldError(undefined);
    setLossModalError(null);
  }

  function closeLossModal(): void {
    if (isSubmittingLoss) {
      return;
    }
    setLossTarget(null);
  }

  async function handleSubmitLoss(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!lossTarget) {
      return;
    }

    setLossModalError(null);
    const resolvedReason =
      selectedLossReason === 'OUTRO'
        ? customLossReason.trim()
        : selectedLossReason;

    if (resolvedReason.length < 2 || resolvedReason.length > 100) {
      setLossFieldError('Informe um motivo de perda entre 2 e 100 caracteres.');
      return;
    }

    setLossFieldError(undefined);
    setIsSubmittingLoss(true);

    try {
      const updated = await updateLeadStageRequest(lossTarget.id, {
        stage: 'PERDIDO',
        lossReason: resolvedReason
      });

      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setLossTarget(null);
      setToast({
        variant: 'info',
        message: `Lead "${updated.name}" marcado como Perdido.`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setLossModalError(error.message);
      } else {
        setLossModalError('Não foi possível encerrar o lead como perdido.');
      }
    } finally {
      setIsSubmittingLoss(false);
    }
  }

  function openWonModal(lead: LeadSummary): void {
    setWonTarget(lead);
    setWonError(null);
  }

  function closeWonModal(): void {
    if (isSubmittingWon) {
      return;
    }
    setWonTarget(null);
  }

  async function handleConfirmWon(): Promise<void> {
    if (!wonTarget) {
      return;
    }

    setIsSubmittingWon(true);
    setWonError(null);

    try {
      const updated = await updateLeadStageRequest(wonTarget.id, {
        stage: 'GANHO'
      });

      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setWonTarget(null);
      setToast({
        variant: 'success',
        message: `Negócio "${updated.name}" encerrado como Ganho!`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setWonError(error.message);
      } else {
        setWonError('Não foi possível encerrar o lead como ganho.');
      }
    } finally {
      setIsSubmittingWon(false);
    }
  }

  function openReopenModal(lead: LeadSummary): void {
    if (!isGestor) {
      return;
    }
    setReopenTarget(lead);
    setReopenError(null);
  }

  function closeReopenModal(): void {
    if (isSubmittingReopen) {
      return;
    }
    setReopenTarget(null);
  }

  async function handleConfirmReopen(): Promise<void> {
    if (!reopenTarget) {
      return;
    }

    setIsSubmittingReopen(true);
    setReopenError(null);

    try {
      const updated = await updateLeadStageRequest(reopenTarget.id, {
        stage: 'NEGOCIACAO'
      });

      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setReopenTarget(null);
      setToast({
        variant: 'success',
        message: `Lead "${updated.name}" reaberto para Negociação.`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setReopenError(error.message);
      } else {
        setReopenError('Não foi possível reabrir o lead.');
      }
    } finally {
      setIsSubmittingReopen(false);
    }
  }

  function openDeleteModal(lead: LeadSummary): void {
    if (!isGestor || lead.stage !== 'NOVO') {
      return;
    }
    setDeleteTarget(lead);
    setDeleteError(null);
  }

  function closeDeleteModal(): void {
    if (isSubmittingDelete) {
      return;
    }
    setDeleteTarget(null);
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deleteTarget) {
      return;
    }

    setIsSubmittingDelete(true);
    setDeleteError(null);

    try {
      await deleteLeadRequest(deleteTarget.id);
      setLeads((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      setToast({
        variant: 'success',
        message: `Lead "${deletedName}" excluído permanentemente.`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setDeleteError(error.message);
      } else {
        setDeleteError('Não foi possível excluir o lead.');
      }
    } finally {
      setIsSubmittingDelete(false);
    }
  }

  const userRole = currentUser?.role ?? 'VENDEDOR';

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          variant={toast.variant}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Leads no funil
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)]">
            {summary.totalCount}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Pipeline ativo ({summary.activeCount})
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-accent)]">
            {formatCurrencyBRL(summary.activeValue)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Ganhos fechados ({summary.wonCount})
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-success)]">
            {formatCurrencyBRL(summary.wonValue)}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div
            className={[
              'grid flex-1 gap-4',
              isGestor ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
            ].join(' ')}
          >
            <Input
              label="Buscar no funil"
              placeholder="Nome, empresa, telefone ou origem..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            {isGestor && (
              <Select
                label="Filtrar por responsável"
                value={ownerFilter}
                onChange={(event) => setOwnerFilter(event.target.value)}
                options={ownerFilterOptions}
              />
            )}
          </div>

          <Button
            variant="secondary"
            isLoading={isLoading}
            onClick={() => void fetchBoardData()}
          >
            Atualizar funil
          </Button>
        </div>
      </section>

      {loadError ? (
        <section className="rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-danger)]">
            Não foi possível carregar o funil Kanban
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{loadError}</p>
          <div className="mt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchBoardData()}
            >
              Tentar novamente
            </Button>
          </div>
        </section>
      ) : isLoading ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {KANBAN_STAGES.map((stage) => (
            <div
              key={stage}
              className="animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
            >
              <div className="h-6 w-32 rounded bg-[var(--bg-elevated)]" />
              <div className="h-28 rounded-lg bg-[var(--bg-elevated)]" />
              <div className="h-28 rounded-lg bg-[var(--bg-elevated)]" />
            </div>
          ))}
        </section>
      ) : (
        <section className="overflow-x-auto pb-2">
          <div className="grid min-w-[1120px] grid-cols-6 gap-4 items-start">
            {KANBAN_STAGES.map((stage) => {
              const stageLeads = leadsByStage[stage];
              const stageTotal = stageLeads.reduce(
                (acc, lead) => acc + lead.estimatedValue,
                0
              );

              return (
                <div
                  key={stage}
                  className="flex min-h-[420px] flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-3 rounded-t-xl">
                    <div className="flex items-center justify-between gap-2">
                      <Badge stage={stage} />
                      <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
                        {stageLeads.length}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-xs font-medium text-[var(--text-primary)]">
                      {formatCurrencyBRL(stageTotal)}
                    </p>
                  </header>

                  <div className="flex-1 space-y-3 p-3">
                    {stageLeads.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-3 py-8 text-center">
                        <p className="text-xs text-[var(--text-secondary)]">
                          Nenhum lead nesta etapa
                        </p>
                      </div>
                    ) : (
                      stageLeads.map((lead) => (
                        <LeadCard
                          key={lead.id}
                          lead={lead}
                          currentUserRole={userRole}
                          isUpdating={updatingLeadId === lead.id}
                          onSelect={(item) => setSelectedLeadId(item.id)}
                          onMoveStage={(item, targetStage) =>
                            void handleMoveActiveStage(item, targetStage)
                          }
                          onMarkWon={openWonModal}
                          onMarkLost={openLossModal}
                          onReopen={isGestor ? openReopenModal : undefined}
                          onDelete={
                            isGestor && lead.stage === 'NOVO'
                              ? openDeleteModal
                              : undefined
                          }
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <Modal
        isOpen={Boolean(lossTarget)}
        onClose={closeLossModal}
        size="sm"
        title="Registrar perda do lead"
        description={
          lossTarget
            ? `Informe o motivo obrigatório para mover "${lossTarget.name}" para Perdido.`
            : undefined
        }
        closeOnBackdropClick={!isSubmittingLoss}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeLossModal}
              disabled={isSubmittingLoss}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="loss-reason-form"
              variant="danger"
              isLoading={isSubmittingLoss}
            >
              Confirmar perda
            </Button>
          </>
        }
      >
        <form
          id="loss-reason-form"
          onSubmit={(event) => void handleSubmitLoss(event)}
          noValidate
          className="space-y-4"
        >
          {lossModalError && (
            <Toast
              variant="danger"
              message={lossModalError}
              onClose={() => setLossModalError(null)}
            />
          )}

          <Select
            label="Motivo da perda"
            value={selectedLossReason}
            onChange={(event) => {
              setSelectedLossReason(event.target.value);
              setLossFieldError(undefined);
            }}
            options={LOSS_REASON_OPTIONS}
            error={selectedLossReason !== 'OUTRO' ? lossFieldError : undefined}
            required
          />

          {selectedLossReason === 'OUTRO' && (
            <Input
              label="Descreva o motivo"
              placeholder="Ex.: Projeto adiado para o próximo semestre"
              value={customLossReason}
              onChange={(event) => {
                setCustomLossReason(event.target.value);
                setLossFieldError(undefined);
              }}
              error={lossFieldError}
              required
            />
          )}
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(wonTarget)}
        onClose={closeWonModal}
        size="sm"
        title="Confirmar fechamento como Ganho"
        description={
          wonTarget
            ? `Ao marcar "${wonTarget.name}" como Ganho, os dados comerciais ficarão protegidos contra edição.`
            : undefined
        }
        closeOnBackdropClick={!isSubmittingWon}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeWonModal}
              disabled={isSubmittingWon}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              isLoading={isSubmittingWon}
              onClick={() => void handleConfirmWon()}
            >
              Confirmar ganho
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {wonError && (
            <Toast
              variant="danger"
              message={wonError}
              onClose={() => setWonError(null)}
            />
          )}

          {wonTarget && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                {wonTarget.name}
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                {wonTarget.company ?? 'Sem empresa informada'} ·{' '}
                {formatCurrencyBRL(wonTarget.estimatedValue)}
              </p>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(reopenTarget)}
        onClose={closeReopenModal}
        size="sm"
        title="Reabrir lead para Negociação"
        description={
          reopenTarget
            ? `O lead "${reopenTarget.name}" retornará para a etapa Negociação e voltará a aceitar edições.`
            : undefined
        }
        closeOnBackdropClick={!isSubmittingReopen}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeReopenModal}
              disabled={isSubmittingReopen}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              isLoading={isSubmittingReopen}
              onClick={() => void handleConfirmReopen()}
            >
              Confirmar reabertura
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {reopenError && (
            <Toast
              variant="danger"
              message={reopenError}
              onClose={() => setReopenError(null)}
            />
          )}

          {reopenTarget && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                {reopenTarget.name}
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Etapa atual: {LEAD_STAGE_LABELS[reopenTarget.stage]}
              </p>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={closeDeleteModal}
        size="sm"
        title="Excluir lead"
        description={
          deleteTarget
            ? `Esta ação removerá permanentemente "${deleteTarget.name}" e seu histórico inicial.`
            : undefined
        }
        closeOnBackdropClick={!isSubmittingDelete}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeDeleteModal}
              disabled={isSubmittingDelete}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              isLoading={isSubmittingDelete}
              onClick={() => void handleConfirmDelete()}
            >
              Excluir permanentemente
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {deleteError && (
            <Toast
              variant="danger"
              message={deleteError}
              onClose={() => setDeleteError(null)}
            />
          )}

          {deleteTarget && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                {deleteTarget.name}
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                {deleteTarget.company ?? 'Sem empresa informada'} ·{' '}
                {formatCurrencyBRL(deleteTarget.estimatedValue)}
              </p>
            </div>
          )}
        </div>
      </Modal>

      <LeadDetailDrawer
        lead={selectedLead}
        isOpen={Boolean(selectedLead)}
        onClose={() => setSelectedLeadId(null)}
      />
    </div>
  );
}
