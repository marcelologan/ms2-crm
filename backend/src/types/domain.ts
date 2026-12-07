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

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface Lead {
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

export interface LeadStageHistoryEntry {
  id: number;
  leadId: number;
  changedBy: number;
  changedByName: string;
  fromStage: LeadStage | null;
  toStage: LeadStage;
  createdAt: string;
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
