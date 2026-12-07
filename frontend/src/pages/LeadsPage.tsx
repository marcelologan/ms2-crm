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
  DataTable,
  Input,
  Modal,
  Select,
  Toast,
  type DataTableColumn,
  type SelectOption,
  type ToastVariant
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  createLeadRequest,
  deleteLeadRequest,
  listLeadsRequest,
  listUsersRequest,
  updateLeadOwnerRequest,
  updateLeadRequest
} from '../services/api';
import {
  isClosedStage,
  LEAD_STAGE_LABELS,
  type LeadStage,
  type LeadSummary,
  type TeamMember
} from '../types/domain';
import { formatCurrencyBRL, formatDateBR } from '../utils/formatters';

type StageFilter = 'ALL' | LeadStage;

interface ToastState {
  variant: ToastVariant;
  message: string;
}

interface LeadFormState {
  name: string;
  company: string;
  email: string;
  phone: string;
  source: string;
  estimatedValue: string;
  ownerId: string;
}

interface LeadFormErrors {
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  source?: string;
  estimatedValue?: string;
  ownerId?: string;
}

const DEFAULT_SOURCE_OPTIONS: ReadonlyArray<string> = [
  'Inbound',
  'Indicação',
  'Outbound',
  'Site',
  'Evento',
  'Parceiro',
  'Outro'
];

const INITIAL_LEAD_FORM: LeadFormState = {
  name: '',
  company: '',
  email: '',
  phone: '',
  source: 'Inbound',
  estimatedValue: '0',
  ownerId: ''
};

export function LeadsPage() {
  const { user: currentUser } = useAuth();
  const isGestor = currentUser?.role === 'GESTOR';

  const [leads, setLeads] = useState<LeadSummary[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');

  const [toast, setToast] = useState<ToastState | null>(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadSummary | null>(null);
  const [formState, setFormState] = useState<LeadFormState>(INITIAL_LEAD_FORM);
  const [formErrors, setFormErrors] = useState<LeadFormErrors>({});
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  const [transferTarget, setTransferTarget] = useState<LeadSummary | null>(null);
  const [transferOwnerId, setTransferOwnerId] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LeadSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);

  const selectedLead = useMemo(
    () => leads.find((item) => item.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const fetchData = useCallback(async (): Promise<void> => {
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
        setLoadError('Não foi possível carregar a carteira de leads.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [isGestor]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const activeMembers = useMemo(
    () => teamMembers.filter((member) => member.isActive),
    [teamMembers]
  );

  const ownerFilterOptions = useMemo<SelectOption[]>(() => {
    const base: SelectOption[] = [{ value: 'ALL', label: 'Todos os responsáveis' }];
    const memberOptions = teamMembers.map((member) => ({
      value: String(member.id),
      label: member.isActive ? member.name : `${member.name} (Inativo)`
    }));
    return [...base, ...memberOptions];
  }, [teamMembers]);

  const activeOwnerOptions = useMemo<SelectOption[]>(
    () =>
      activeMembers.map((member) => ({
        value: String(member.id),
        label: member.name
      })),
    [activeMembers]
  );

  const sourceSelectOptions = useMemo<SelectOption[]>(() => {
    const currentSource = formState.source.trim();
    const values = DEFAULT_SOURCE_OPTIONS.includes(currentSource) || !currentSource
      ? DEFAULT_SOURCE_OPTIONS
      : [currentSource, ...DEFAULT_SOURCE_OPTIONS];

    return values.map((source) => ({
      value: source,
      label: source
    }));
  }, [formState.source]);

  const stageFilterOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'ALL', label: 'Todas as etapas' },
      ...(Object.keys(LEAD_STAGE_LABELS) as LeadStage[]).map((stage) => ({
        value: stage,
        label: LEAD_STAGE_LABELS[stage]
      }))
    ],
    []
  );

  const filteredLeads = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return leads.filter((lead) => {
      if (stageFilter !== 'ALL' && lead.stage !== stageFilter) {
        return false;
      }

      if (isGestor && ownerFilter !== 'ALL' && String(lead.ownerId) !== ownerFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        lead.name.toLowerCase().includes(query) ||
        (lead.company ?? '').toLowerCase().includes(query) ||
        (lead.email ?? '').toLowerCase().includes(query) ||
        lead.phone.toLowerCase().includes(query) ||
        lead.source.toLowerCase().includes(query)
      );
    });
  }, [leads, searchTerm, stageFilter, ownerFilter, isGestor]);

  const summary = useMemo(() => {
    const total = filteredLeads.length;
    const active = filteredLeads.filter((lead) => !isClosedStage(lead.stage)).length;
    const totalValue = filteredLeads.reduce(
      (acc, lead) => acc + lead.estimatedValue,
      0
    );

    return { total, active, totalValue };
  }, [filteredLeads]);

  function openCreateModal(): void {
    const defaultOwnerId =
      isGestor && currentUser
        ? String(
            activeMembers.find((member) => member.id === currentUser.id)?.id ??
              activeMembers[0]?.id ??
              currentUser.id
          )
        : '';

    setEditingLead(null);
    setFormState({
      ...INITIAL_LEAD_FORM,
      ownerId: defaultOwnerId
    });
    setFormErrors({});
    setFormApiError(null);
    setIsFormModalOpen(true);
  }

  function openEditModal(lead: LeadSummary): void {
    if (isClosedStage(lead.stage)) {
      return;
    }

    setEditingLead(lead);
    setFormState({
      name: lead.name,
      company: lead.company ?? '',
      email: lead.email ?? '',
      phone: lead.phone,
      source: lead.source,
      estimatedValue: String(lead.estimatedValue),
      ownerId: String(lead.ownerId)
    });
    setFormErrors({});
    setFormApiError(null);
    setIsFormModalOpen(true);
  }

  function closeFormModal(): void {
    if (isSubmittingForm) {
      return;
    }
    setIsFormModalOpen(false);
  }

  async function handleSubmitForm(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormApiError(null);

    const trimmedName = formState.name.trim();
    const trimmedCompany = formState.company.trim();
    const trimmedEmail = formState.email.trim().toLowerCase();
    const trimmedPhone = formState.phone.trim();
    const trimmedSource = formState.source.trim();
    const parsedValue = Number(formState.estimatedValue || '0');

    const nextErrors: LeadFormErrors = {};

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      nextErrors.name = 'Nome deve ter entre 2 e 120 caracteres.';
    }

    if (trimmedCompany.length > 120) {
      nextErrors.company = 'Empresa deve ter no máximo 120 caracteres.';
    }

    if (
      trimmedEmail &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ||
        trimmedEmail.length > 150)
    ) {
      nextErrors.email = 'Informe um e-mail válido.';
    }

    if (trimmedPhone.length < 6 || trimmedPhone.length > 30) {
      nextErrors.phone = 'Telefone deve ter entre 6 e 30 caracteres.';
    }

    if (trimmedSource.length < 2 || trimmedSource.length > 60) {
      nextErrors.source = 'Selecione uma origem válida.';
    }

    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
      nextErrors.estimatedValue = 'Informe um valor estimado válido (maior ou igual a zero).';
    }

    if (!editingLead && isGestor && !formState.ownerId) {
      nextErrors.ownerId = 'Selecione o responsável pelo lead.';
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmittingForm(true);
    try {
      if (editingLead) {
        const updated = await updateLeadRequest(editingLead.id, {
          name: trimmedName,
          company: trimmedCompany || null,
          email: trimmedEmail || null,
          phone: trimmedPhone,
          source: trimmedSource,
          estimatedValue: parsedValue
        });

        setLeads((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setIsFormModalOpen(false);
        setToast({
          variant: 'success',
          message: `Lead "${updated.name}" atualizado com sucesso.`
        });
      } else {
        const created = await createLeadRequest({
          name: trimmedName,
          company: trimmedCompany || null,
          email: trimmedEmail || null,
          phone: trimmedPhone,
          source: trimmedSource,
          estimatedValue: parsedValue,
          ownerId:
            isGestor && formState.ownerId
              ? Number(formState.ownerId)
              : undefined
        });

        setLeads((prev) => [created, ...prev]);
        setIsFormModalOpen(false);
        setToast({
          variant: 'success',
          message: `Lead "${created.name}" cadastrado na etapa Novo.`
        });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setFormApiError(error.message);
      } else {
        setFormApiError('Não foi possível salvar os dados do lead.');
      }
    } finally {
      setIsSubmittingForm(false);
    }
  }

  function openTransferModal(lead: LeadSummary): void {
    const fallbackOwner =
      activeMembers.find((member) => member.id !== lead.ownerId)?.id ??
      lead.ownerId;
    setTransferTarget(lead);
    setTransferOwnerId(String(fallbackOwner));
    setTransferError(null);
  }

  function closeTransferModal(): void {
    if (isTransferring) {
      return;
    }
    setTransferTarget(null);
  }

  async function handleConfirmTransfer(): Promise<void> {
    if (!transferTarget) {
      return;
    }

    const nextOwnerId = Number(transferOwnerId);
    if (!Number.isInteger(nextOwnerId) || nextOwnerId <= 0) {
      setTransferError('Selecione um responsável válido.');
      return;
    }

    setIsTransferring(true);
    setTransferError(null);

    try {
      const updated = await updateLeadOwnerRequest(transferTarget.id, nextOwnerId);
      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setTransferTarget(null);
      setToast({
        variant: 'success',
        message: `Lead "${updated.name}" transferido para ${updated.ownerName}.`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setTransferError(error.message);
      } else {
        setTransferError('Não foi possível transferir o responsável do lead.');
      }
    } finally {
      setIsTransferring(false);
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
    if (isDeleting) {
      return;
    }
    setDeleteTarget(null);
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deleteTarget) {
      return;
    }

    setIsDeleting(true);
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
      setIsDeleting(false);
    }
  }

  const columns = useMemo<ReadonlyArray<DataTableColumn<LeadSummary>>>(() => {
    const baseColumns: DataTableColumn<LeadSummary>[] = [
      {
        key: 'name',
        header: 'Lead',
        render: (lead) => (
          <div>
            <p className="font-medium text-[var(--text-primary)]">{lead.name}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {lead.company ?? 'Sem empresa informada'}
            </p>
          </div>
        )
      },
      {
        key: 'contact',
        header: 'Contato',
        render: (lead) => (
          <div>
            <p className="font-mono text-xs text-[var(--text-primary)]">
              {lead.phone}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {lead.email ?? '—'}
            </p>
          </div>
        )
      },
      {
        key: 'source',
        header: 'Origem',
        render: (lead) => (
          <span className="text-xs text-[var(--text-secondary)]">
            {lead.source}
          </span>
        )
      },
      {
        key: 'stage',
        header: 'Etapa',
        render: (lead) => <Badge stage={lead.stage} />
      },
      {
        key: 'estimatedValue',
        header: 'Valor Estimado',
        align: 'right',
        mono: true,
        render: (lead) => formatCurrencyBRL(lead.estimatedValue)
      }
    ];

    if (isGestor) {
      baseColumns.push({
        key: 'ownerName',
        header: 'Responsável',
        render: (lead) => (
          <span className="text-xs font-medium text-[var(--text-primary)]">
            {lead.ownerName}
          </span>
        )
      });
    }

    baseColumns.push({
      key: 'createdAt',
      header: 'Cadastro',
      mono: true,
      render: (lead) => formatDateBR(lead.createdAt)
    });

    return baseColumns;
  }, [isGestor]);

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
            Leads exibidos
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)]">
            {summary.total}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Em andamento
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-accent)]">
            {summary.active}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Valor estimado total
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-success)]">
            {formatCurrencyBRL(summary.totalValue)}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div
            className={[
              'grid flex-1 gap-4',
              isGestor ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            ].join(' ')}
          >
            <Input
              label="Buscar lead"
              placeholder="Nome, empresa, e-mail, telefone ou origem..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            <Select
              label="Filtrar por etapa"
              value={stageFilter}
              onChange={(event) =>
                setStageFilter(event.target.value as StageFilter)
              }
              options={stageFilterOptions}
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

          <Button variant="primary" onClick={openCreateModal}>
            Novo lead
          </Button>
        </div>
      </section>

      <DataTable
        columns={columns}
        data={filteredLeads}
        rowKey={(lead) => lead.id}
        isLoading={isLoading}
        error={loadError}
        onRetry={() => void fetchData()}
        emptyTitle="Nenhum lead encontrado"
        emptyDescription={
          leads.length === 0
            ? 'Cadastre o primeiro lead para iniciar a carteira comercial.'
            : 'Ajuste os filtros de busca para localizar outros leads.'
        }
        onRowClick={(lead) => setSelectedLeadId(lead.id)}
        renderActions={(lead) => {
          const closed = isClosedStage(lead.stage);
          const canDelete = isGestor && lead.stage === 'NOVO';

          return (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedLeadId(lead.id)}
              >
                Histórico
              </Button>

              {!closed ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditModal(lead)}
                >
                  Editar
                </Button>
              ) : (
                !isGestor && <Badge variant="neutral">Encerrado</Badge>
              )}

              {isGestor && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openTransferModal(lead)}
                >
                  Transferir
                </Button>
              )}

              {canDelete && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => openDeleteModal(lead)}
                >
                  Excluir
                </Button>
              )}
            </>
          );
        }}
      />

      <Modal
        isOpen={isFormModalOpen}
        onClose={closeFormModal}
        size="lg"
        title={editingLead ? `Editar lead — ${editingLead.name}` : 'Novo lead'}
        description={
          editingLead
            ? 'Atualize os dados comerciais do lead em andamento.'
            : 'O lead será criado na etapa Novo com registro inicial de auditoria.'
        }
        closeOnBackdropClick={!isSubmittingForm}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeFormModal}
              disabled={isSubmittingForm}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="lead-form"
              variant="primary"
              isLoading={isSubmittingForm}
            >
              {editingLead ? 'Salvar alterações' : 'Cadastrar lead'}
            </Button>
          </>
        }
      >
        <form
          id="lead-form"
          onSubmit={(event) => void handleSubmitForm(event)}
          noValidate
          className="space-y-4"
        >
          {formApiError && (
            <Toast
              variant="danger"
              message={formApiError}
              onClose={() => setFormApiError(null)}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Nome do contato"
              placeholder="Ex.: Carlos Eduardo"
              value={formState.name}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, name: event.target.value }));
                if (formErrors.name) {
                  setFormErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              error={formErrors.name}
              required
            />

            <Input
              label="Empresa"
              placeholder="Opcional"
              value={formState.company}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, company: event.target.value }));
                if (formErrors.company) {
                  setFormErrors((prev) => ({ ...prev, company: undefined }));
                }
              }}
              error={formErrors.company}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Telefone"
              placeholder="(11) 99999-9999"
              mono
              value={formState.phone}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, phone: event.target.value }));
                if (formErrors.phone) {
                  setFormErrors((prev) => ({ ...prev, phone: undefined }));
                }
              }}
              error={formErrors.phone}
              required
            />

            <Input
              label="E-mail"
              type="email"
              placeholder="contato@empresa.com.br (opcional)"
              value={formState.email}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, email: event.target.value }));
                if (formErrors.email) {
                  setFormErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              error={formErrors.email}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Origem do lead"
              value={formState.source}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, source: event.target.value }));
                if (formErrors.source) {
                  setFormErrors((prev) => ({ ...prev, source: undefined }));
                }
              }}
              options={sourceSelectOptions}
              error={formErrors.source}
              required
            />

            <Input
              label="Valor estimado (R$)"
              type="number"
              min="0"
              step="0.01"
              mono
              value={formState.estimatedValue}
              onChange={(event) => {
                setFormState((prev) => ({
                  ...prev,
                  estimatedValue: event.target.value
                }));
                if (formErrors.estimatedValue) {
                  setFormErrors((prev) => ({
                    ...prev,
                    estimatedValue: undefined
                  }));
                }
              }}
              error={formErrors.estimatedValue}
            />
          </div>

          {!editingLead && isGestor && (
            <Select
              label="Responsável inicial"
              value={formState.ownerId}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, ownerId: event.target.value }));
                if (formErrors.ownerId) {
                  setFormErrors((prev) => ({ ...prev, ownerId: undefined }));
                }
              }}
              options={activeOwnerOptions}
              error={formErrors.ownerId}
              required
            />
          )}
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(transferTarget)}
        onClose={closeTransferModal}
        size="sm"
        title="Transferir responsável"
        description={
          transferTarget
            ? `Selecione o novo responsável pelo lead "${transferTarget.name}".`
            : undefined
        }
        closeOnBackdropClick={!isTransferring}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeTransferModal}
              disabled={isTransferring}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              isLoading={isTransferring}
              onClick={() => void handleConfirmTransfer()}
            >
              Confirmar transferência
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {transferError && (
            <Toast
              variant="danger"
              message={transferError}
              onClose={() => setTransferError(null)}
            />
          )}

          <Select
            label="Novo responsável ativo"
            value={transferOwnerId}
            onChange={(event) => setTransferOwnerId(event.target.value)}
            options={activeOwnerOptions}
            required
          />
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={closeDeleteModal}
        size="sm"
        title="Excluir lead"
        description={
          deleteTarget
            ? `Esta ação removerá permanentemente "${deleteTarget.name}" e seu histórico inicial. Permitida apenas para cadastros indevidos na etapa Novo.`
            : undefined
        }
        closeOnBackdropClick={!isDeleting}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeDeleteModal}
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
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
