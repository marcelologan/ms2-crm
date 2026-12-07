import type { LeadStage, UserRole } from '../types/domain';

export interface DashboardMetricsFilterDto {
  ownerId?: number;
}

export interface DashboardStageMetricDto {
  stage: LeadStage;
  count: number;
  totalValue: number;
}

export interface DashboardSummaryMetricsDto {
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

export interface DashboardMetricsResponseDto {
  scope: {
    role: UserRole;
    ownerId: number | null;
  };
  summary: DashboardSummaryMetricsDto;
  stages: DashboardStageMetricDto[];
}
