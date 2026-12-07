import { useNavigate } from 'react-router-dom';
import { Badge, Button } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import type { NavigationSection } from '../types/domain';

export interface SectionPlaceholderPageProps {
  section: Extract<NavigationSection, 'dashboard' | 'kanban'>;
}

const SECTION_COPY: Record<
  Extract<NavigationSection, 'dashboard' | 'kanban'>,
  {
    badge: string;
    heading: string;
    description: string;
  }
> = {
  dashboard: {
    badge: 'Em preparação',
    heading: 'Painel de Métricas do Funil',
    description:
      'Este módulo exibirá o total de leads por etapa, o valor total em negociação e a taxa de conversão conforme o seu perfil de acesso.'
  },
  kanban: {
    badge: 'Em preparação',
    heading: 'Funil Kanban de Vendas',
    description:
      'Este módulo apresentará as 6 etapas fixas do funil (Novo, Qualificado, Proposta Enviada, Negociação, Ganho e Perdido) com movimentação transacional.'
  }
};

export function SectionPlaceholderPage({ section }: SectionPlaceholderPageProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const copy = SECTION_COPY[section];

  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {copy.heading}
            </h2>
            <Badge variant="info">{copy.badge}</Badge>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            {copy.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/leads')}>
            Ir para Leads
          </Button>
          {user?.role === 'GESTOR' && (
            <Button variant="primary" onClick={() => navigate('/equipe')}>
              Gerenciar equipe
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
