import type {
  DashboardMetricsFilterDto,
  DashboardMetricsResponseDto,
  DashboardStageMetricDto
} from '../dtos/dashboard.dto';
import { AppError } from '../errors/AppError';
import { dashboardRepository } from '../repositories/dashboard.repository';
import type { AuthenticatedUser, LeadStage } from '../types/domain';

const CANONICAL_FUNNEL_STAGES: ReadonlyArray<LeadStage> = [
  'NOVO',
  'QUALIFICADO',
  'PROPOSTA_ENVIADA',
  'NEGOCIACAO',
  'GANHO',
  'PERDIDO'
];

function validatePositiveId(value: number, label: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError(`${label} inválido.`, 400);
  }
  return value;
}

export const dashboardService = {
  async getMetrics(
    actor: AuthenticatedUser,
    filters: DashboardMetricsFilterDto
  ): Promise<DashboardMetricsResponseDto> {
    let resolvedOwnerId: number | undefined;

    if (actor.role === 'VENDEDOR') {
      resolvedOwnerId = actor.id;
    } else if (filters.ownerId !== undefined) {
      resolvedOwnerId = validatePositiveId(filters.ownerId, 'ID do responsável');
    }

    const { summary, stageRows } = await dashboardRepository.getMetrics(resolvedOwnerId);

    const stageMap = new Map<LeadStage, DashboardStageMetricDto>();
    for (const row of stageRows) {
      stageMap.set(row.stage, row);
    }

    const stages: DashboardStageMetricDto[] = CANONICAL_FUNNEL_STAGES.map((stage) => {
      const existing = stageMap.get(stage);
      return existing ?? { stage, count: 0, totalValue: 0 };
    });

    return {
      scope: {
        role: actor.role,
        ownerId: resolvedOwnerId ?? null
      },
      summary,
      stages
    };
  }
};
