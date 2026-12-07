export type UserRole = 'GESTOR' | 'VENDEDOR';

export type LeadStage =
  | 'NOVO'
  | 'QUALIFICADO'
  | 'PROPOSTA_ENVIADA'
  | 'NEGOCIACAO'
  | 'GANHO'
  | 'PERDIDO';

export type InteractionType =
  | 'LIGACAO'
  | 'WHATSAPP'
  | 'EMAIL'
  | 'REUNIAO'
  | 'NOTA';

export type NavigationSection = 'dashboard' | 'kanban' | 'leads' | 'team';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
}

export interface TeamMember {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  token: string;
  user: CurrentUser;
}

export interface CreateSellerPayload {
  name: string;
  email: string;
  password: string;
}

export interface LeadSummary {
  id: number;
  ownerId: number;
  ownerName: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string;
  source: string;
  estimatedValue: number;
  stage: LeadStage;
  lossReason: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeadPayload {
  name: string;
  company?: string | null;
  email?: string | null;
  phone: string;
  source: string;
  estimatedValue?: number;
  ownerId?: number;
}

export interface UpdateLeadPayload {
  name?: string;
  company?: string | null;
  email?: string | null;
  phone?: string;
  source?: string;
  estimatedValue?: number;
}

export interface LeadInteraction {
  id: number;
  leadId: number;
  userId: number;
  userName: string;
  type: InteractionType;
  description: string;
  createdAt: string;
}

export interface CreateLeadInteractionPayload {
  type: InteractionType;
  description: string;
}

export interface LeadStageHistoryEntry {
  id: number;
  leadId: number;
  changedBy: number;
  changedByName: string;
  fromStage: LeadStage | null;
  toStage: LeadStage;
  createdAt: string;
}

export interface DashboardStageMetric {
  stage: LeadStage;
  count: number;
  totalValue: number;
}

export interface DashboardSummaryMetrics {
  totalLeads: number;
  activeLeads: number;
  activePipelineValue: number;
  wonLeads: number;
  wonValue: number;
  lostLeads: number;
  lostValue: number;
  closedLeads: number;
  conversionRate: number;
}

export interface DashboardMetrics {
  scope: {
    role: UserRole;
    ownerId: number | null;
  };
  summary: DashboardSummaryMetrics;
  stages: DashboardStageMetric[];
}

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  NOVO: 'Novo',
  QUALIFICADO: 'Qualificado',
  PROPOSTA_ENVIADA: 'Proposta Enviada',
  NEGOCIACAO: 'Negociação',
  GANHO: 'Ganho',
  PERDIDO: 'Perdido'
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  GESTOR: 'Gestor',
  VENDEDOR: 'Vendedor'
};

export const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  LIGACAO: 'Ligação',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
  REUNIAO: 'Reunião',
  NOTA: 'Nota'
};

export const INTERACTION_TYPES: readonly InteractionType[] = [
  'LIGACAO',
  'WHATSAPP',
  'EMAIL',
  'REUNIAO',
  'NOTA'
];

export const ACTIVE_FUNNEL_STAGES: readonly LeadStage[] = [
  'NOVO',
  'QUALIFICADO',
  'PROPOSTA_ENVIADA',
  'NEGOCIACAO'
];

export function isClosedStage(stage: LeadStage): boolean {
  return stage === 'GANHO' || stage === 'PERDIDO';
}

export function getNextStage(stage: LeadStage): LeadStage | null {
  const index = ACTIVE_FUNNEL_STAGES.indexOf(stage);

  if (index === -1 || index >= ACTIVE_FUNNEL_STAGES.length - 1) {
    return null;
  }

  return ACTIVE_FUNNEL_STAGES[index + 1] ?? null;
}

export function getPreviousStage(stage: LeadStage): LeadStage | null {
  const index = ACTIVE_FUNNEL_STAGES.indexOf(stage);

  if (index <= 0) {
    return null;
  }

  return ACTIVE_FUNNEL_STAGES[index - 1] ?? null;
}
