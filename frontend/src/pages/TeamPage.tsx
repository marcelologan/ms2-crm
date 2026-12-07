import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  Select,
  Toast,
  type DataTableColumn,
  type ToastVariant
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  createUserRequest,
  listUsersRequest,
  updateUserStatusRequest
} from '../services/api';
import type { TeamMember } from '../types/domain';
import { formatDateBR } from '../utils/formatters';

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

interface ToastState {
  variant: ToastVariant;
  message: string;
}

interface NewSellerFormState {
  name: string;
  email: string;
  password: string;
}

interface NewSellerFormErrors {
  name?: string;
  email?: string;
  password?: string;
}

const INITIAL_FORM_STATE: NewSellerFormState = {
  name: '',
  email: '',
  password: ''
};

export function TeamPage() {
  const { user: currentUser } = useAuth();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [toast, setToast] = useState<ToastState | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formState, setFormState] = useState<NewSellerFormState>(INITIAL_FORM_STATE);
  const [formErrors, setFormErrors] = useState<NewSellerFormErrors>({});
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [statusTarget, setStatusTarget] = useState<TeamMember | null>(null);
  const [statusUpdateError, setStatusUpdateError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const fetchMembers = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await listUsersRequest();
      setMembers(data);
    } catch (error) {
      if (error instanceof ApiError) {
        setLoadError(error.message);
      } else {
        setLoadError('Não foi possível carregar os membros da equipe.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const summary = useMemo(() => {
    const total = members.length;
    const active = members.filter((member) => member.isActive).length;
    const inactive = total - active;

    return { total, active, inactive };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return members.filter((member) => {
      if (statusFilter === 'ACTIVE' && !member.isActive) {
        return false;
      }

      if (statusFilter === 'INACTIVE' && member.isActive) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query)
      );
    });
  }, [members, searchTerm, statusFilter]);

  function openCreateModal(): void {
    setFormState(INITIAL_FORM_STATE);
    setFormErrors({});
    setCreateError(null);
    setIsCreateModalOpen(true);
  }

  function closeCreateModal(): void {
    if (isCreating) {
      return;
    }
    setIsCreateModalOpen(false);
  }

  async function handleCreateSeller(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setCreateError(null);

    const trimmedName = formState.name.trim();
    const trimmedEmail = formState.email.trim().toLowerCase();
    const password = formState.password;
    const nextErrors: NewSellerFormErrors = {};

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      nextErrors.name = 'Nome deve ter entre 2 e 120 caracteres.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Informe um e-mail válido.';
    }

    if (password.length < 6) {
      nextErrors.password = 'A senha deve ter no mínimo 6 caracteres.';
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsCreating(true);
    try {
      const created = await createUserRequest({
        name: trimmedName,
        email: trimmedEmail,
        password
      });

      setMembers((prev) => [created, ...prev]);
      setIsCreateModalOpen(false);
      setToast({
        variant: 'success',
        message: `Vendedor "${created.name}" cadastrado com sucesso.`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setCreateError(error.message);
      } else {
        setCreateError('Não foi possível cadastrar o vendedor.');
      }
    } finally {
      setIsCreating(false);
    }
  }

  function openStatusModal(member: TeamMember): void {
    setStatusUpdateError(null);
    setStatusTarget(member);
  }

  function closeStatusModal(): void {
    if (isUpdatingStatus) {
      return;
    }
    setStatusTarget(null);
  }

  async function handleConfirmStatusChange(): Promise<void> {
    if (!statusTarget) {
      return;
    }

    const nextActiveState = !statusTarget.isActive;
    setIsUpdatingStatus(true);
    setStatusUpdateError(null);

    try {
      const updated = await updateUserStatusRequest(
        statusTarget.id,
        nextActiveState
      );

      setMembers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setStatusTarget(null);
      setToast({
        variant: 'success',
        message: `${updated.name} foi ${updated.isActive ? 'ativado(a)' : 'inativado(a)'} com sucesso.`
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setStatusUpdateError(error.message);
      } else {
        setStatusUpdateError('Não foi possível atualizar o status do vendedor.');
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  const columns: ReadonlyArray<DataTableColumn<TeamMember>> = [
    {
      key: 'member',
      header: 'Colaborador',
      render: (member) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">{member.name}</p>
          <p className="text-xs text-[var(--text-secondary)]">{member.email}</p>
        </div>
      )
    },
    {
      key: 'role',
      header: 'Perfil',
      render: (member) => <Badge role={member.role} />
    },
    {
      key: 'status',
      header: 'Status',
      render: (member) => (
        <Badge variant={member.isActive ? 'success' : 'danger'}>
          {member.isActive ? 'Ativo' : 'Inativo'}
        </Badge>
      )
    },
    {
      key: 'createdAt',
      header: 'Cadastro',
      mono: true,
      render: (member) => formatDateBR(member.createdAt)
    }
  ];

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
            Total na equipe
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)]">
            {summary.total}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Usuários ativos
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-success)]">
            {summary.active}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Usuários inativos
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--color-danger)]">
            {summary.inactive}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <Input
              label="Buscar colaborador"
              placeholder="Nome ou e-mail..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            <Select
              label="Filtrar por status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
              options={[
                { value: 'ALL', label: 'Todos' },
                { value: 'ACTIVE', label: 'Ativos' },
                { value: 'INACTIVE', label: 'Inativos' }
              ]}
            />
          </div>

          <Button variant="primary" onClick={openCreateModal}>
            Novo vendedor
          </Button>
        </div>
      </section>

      <DataTable
        columns={columns}
        data={filteredMembers}
        rowKey={(member) => member.id}
        isLoading={isLoading}
        error={loadError}
        onRetry={() => void fetchMembers()}
        emptyTitle="Nenhum usuário encontrado"
        emptyDescription={
          members.length === 0
            ? 'Cadastre o primeiro vendedor para começar a distribuir leads.'
            : 'Ajuste os filtros de busca para visualizar outros colaboradores.'
        }
        renderActions={(member) => {
          const isSelf = currentUser?.id === member.id;
          if (member.role !== 'VENDEDOR' || isSelf) {
            return <Badge variant="neutral">Protegido</Badge>;
          }

          return (
            <Button
              variant={member.isActive ? 'danger' : 'secondary'}
              size="sm"
              onClick={() => openStatusModal(member)}
            >
              {member.isActive ? 'Inativar' : 'Ativar'}
            </Button>
          );
        }}
      />

      <Modal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        title="Cadastrar novo vendedor"
        description="O vendedor terá acesso apenas aos leads atribuídos a si."
        closeOnBackdropClick={!isCreating}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeCreateModal}
              disabled={isCreating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="create-seller-form"
              variant="primary"
              isLoading={isCreating}
            >
              Cadastrar vendedor
            </Button>
          </>
        }
      >
        <form
          id="create-seller-form"
          onSubmit={(event) => void handleCreateSeller(event)}
          noValidate
          className="space-y-4"
        >
          {createError && (
            <Toast
              variant="danger"
              message={createError}
              onClose={() => setCreateError(null)}
            />
          )}

          <Input
            label="Nome completo"
            placeholder="Ex.: Ana Paula"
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
            label="E-mail corporativo"
            type="email"
            placeholder="ana@empresa.com.br"
            value={formState.email}
            onChange={(event) => {
              setFormState((prev) => ({ ...prev, email: event.target.value }));
              if (formErrors.email) {
                setFormErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            error={formErrors.email}
            required
          />

          <Input
            label="Senha inicial"
            type="password"
            placeholder="Mínimo 6 caracteres"
            value={formState.password}
            onChange={(event) => {
              setFormState((prev) => ({ ...prev, password: event.target.value }));
              if (formErrors.password) {
                setFormErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={formErrors.password}
            helperText="O vendedor usará esta senha no primeiro acesso."
            required
          />
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={closeStatusModal}
        size="sm"
        title={
          statusTarget?.isActive ? 'Inativar vendedor' : 'Reativar vendedor'
        }
        description={
          statusTarget
            ? statusTarget.isActive
              ? `Ao inativar ${statusTarget.name}, o usuário não poderá mais fazer login, mantendo todo o histórico preservado.`
              : `Ao ativar ${statusTarget.name}, o vendedor voltará a ter acesso ao sistema.`
            : undefined
        }
        closeOnBackdropClick={!isUpdatingStatus}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeStatusModal}
              disabled={isUpdatingStatus}
            >
              Cancelar
            </Button>
            <Button
              variant={statusTarget?.isActive ? 'danger' : 'primary'}
              isLoading={isUpdatingStatus}
              onClick={() => void handleConfirmStatusChange()}
            >
              {statusTarget?.isActive ? 'Confirmar inativação' : 'Confirmar ativação'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {statusUpdateError && (
            <Toast
              variant="danger"
              message={statusUpdateError}
              onClose={() => setStatusUpdateError(null)}
            />
          )}

          {statusTarget && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                {statusTarget.name}
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                {statusTarget.email}
              </p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
