import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import type {
  DashboardStageMetric,
  DashboardSummaryMetrics,
  LeadStage
} from '../types/domain';

interface DashboardSummaryRow extends RowDataPacket {
  total_leads: string | number | null;
  active_leads: string | number | null;
  active_pipeline_value: string | number | null;
  won_leads: string | number | null;
  won_value: string | number | null;
  lost_leads: string | number | null;
  lost_value: string | number | null;
  closed_leads: string | number | null;
  conversion_rate: string | number | null;
}

interface DashboardStageRow extends RowDataPacket {
  stage: LeadStage;
  lead_count: string | number | null;
  total_value: string | number | null;
}

function toSafeNumber(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toRoundedCurrency(value: string | number | null | undefined): number {
  return Math.round(toSafeNumber(value) * 100) / 100;
}

export const dashboardRepository = {
  async getMetrics(ownerId?: number): Promise<{
    summary: DashboardSummaryMetrics;
    stageRows: DashboardStageMetric[];
  }> {
    const whereClause = ownerId !== undefined ? 'WHERE l.owner_id = ?' : '';
    const params: number[] = ownerId !== undefined ? [ownerId] : [];

    const [summaryRows] = await pool.query<DashboardSummaryRow[]>(
      `SELECT
        COUNT(*) AS total_leads,
        COALESCE(SUM(CASE WHEN l.stage IN ('NOVO', 'QUALIFICADO', 'PROPOSTA_ENVIADA', 'NEGOCIACAO') THEN 1 ELSE 0 END), 0) AS active_leads,
        COALESCE(SUM(CASE WHEN l.stage IN ('NOVO', 'QUALIFICADO', 'PROPOSTA_ENVIADA', 'NEGOCIACAO') THEN l.estimated_value ELSE 0 END), 0) AS active_pipeline_value,
        COALESCE(SUM(CASE WHEN l.stage = 'GANHO' THEN 1 ELSE 0 END), 0) AS won_leads,
        COALESCE(SUM(CASE WHEN l.stage = 'GANHO' THEN l.estimated_value ELSE 0 END), 0) AS won_value,
        COALESCE(SUM(CASE WHEN l.stage = 'PERDIDO' THEN 1 ELSE 0 END), 0) AS lost_leads,
        COALESCE(SUM(CASE WHEN l.stage = 'PERDIDO' THEN l.estimated_value ELSE 0 END), 0) AS lost_value,
        COALESCE(SUM(CASE WHEN l.stage IN ('GANHO', 'PERDIDO') THEN 1 ELSE 0 END), 0) AS closed_leads,
        COALESCE(
          ROUND(
            (SUM(CASE WHEN l.stage = 'GANHO' THEN 1 ELSE 0 END) * 100.0) /
            NULLIF(SUM(CASE WHEN l.stage IN ('GANHO', 'PERDIDO') THEN 1 ELSE 0 END), 0),
            2
          ),
          0
        ) AS conversion_rate
      FROM leads l
      ${whereClause}`,
      params
    );

    const [stageRows] = await pool.query<DashboardStageRow[]>(
      `SELECT
        l.stage,
        COUNT(*) AS lead_count,
        COALESCE(SUM(l.estimated_value), 0) AS total_value
      FROM leads l
      ${whereClause}
      GROUP BY l.stage`,
      params
    );

    const row = summaryRows[0];

    const summary: DashboardSummaryMetrics = {
      totalLeads: toSafeNumber(row?.total_leads),
      activeLeads: toSafeNumber(row?.active_leads),
      activePipelineValue: toRoundedCurrency(row?.active_pipeline_value),
      wonLeads: toSafeNumber(row?.won_leads),
      wonValue: toRoundedCurrency(row?.won_value),
      lostLeads: toSafeNumber(row?.lost_leads),
      lostValue: toRoundedCurrency(row?.lost_value),
      closedLeads: toSafeNumber(row?.closed_leads),
      conversionRate: toRoundedCurrency(row?.conversion_rate)
    };

    const mappedStages: DashboardStageMetric[] = stageRows.map((stageRow) => ({
      stage: stageRow.stage,
      count: toSafeNumber(stageRow.lead_count),
      totalValue: toRoundedCurrency(stageRow.total_value)
    }));

    return {
      summary,
      stageRows: mappedStages
    };
  }
};
