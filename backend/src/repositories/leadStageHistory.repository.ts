import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import type { LeadStage, LeadStageHistoryEntry } from '../types/domain';

export type DbExecutor = Pool | PoolConnection;

interface LeadStageHistoryRow extends RowDataPacket {
  id: number;
  lead_id: number;
  changed_by: number;
  changed_by_name: string;
  from_stage: LeadStage | null;
  to_stage: LeadStage;
  created_at: Date | string;
}

export interface CreateLeadStageHistoryParams {
  leadId: number;
  changedBy: number;
  fromStage: LeadStage | null;
  toStage: LeadStage;
}

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function mapRowToEntry(row: LeadStageHistoryRow): LeadStageHistoryEntry {
  return {
    id: row.id,
    leadId: row.lead_id,
    changedBy: row.changed_by,
    changedByName: row.changed_by_name,
    fromStage: row.from_stage,
    toStage: row.to_stage,
    createdAt: toIsoTimestamp(row.created_at)
  };
}

export const leadStageHistoryRepository = {
  async ensureLeadStageHistoryTable(): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lead_stage_history (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        lead_id INT UNSIGNED NOT NULL,
        changed_by INT UNSIGNED NOT NULL,
        from_stage VARCHAR(30) NULL,
        to_stage VARCHAR(30) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_history_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        CONSTRAINT fk_history_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT,
        INDEX idx_history_lead_created (lead_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  },

  async create(
    data: CreateLeadStageHistoryParams,
    executor: DbExecutor = pool
  ): Promise<LeadStageHistoryEntry> {
    const [result] = await executor.query<ResultSetHeader>(
      `INSERT INTO lead_stage_history (lead_id, changed_by, from_stage, to_stage)
       VALUES (?, ?, ?, ?)`,
      [data.leadId, data.changedBy, data.fromStage, data.toStage]
    );

    const [rows] = await executor.query<LeadStageHistoryRow[]>(
      `SELECT
         h.id,
         h.lead_id,
         h.changed_by,
         u.name AS changed_by_name,
         h.from_stage,
         h.to_stage,
         h.created_at
       FROM lead_stage_history h
       INNER JOIN users u ON u.id = h.changed_by
       WHERE h.id = ?
       LIMIT 1`,
      [result.insertId]
    );

    const row = rows[0];
    if (!row) {
      throw new Error('Falha ao recuperar histórico de etapa recém-criado.');
    }

    return mapRowToEntry(row);
  },

  async findByLeadId(leadId: number): Promise<LeadStageHistoryEntry[]> {
    const [rows] = await pool.query<LeadStageHistoryRow[]>(
      `SELECT
         h.id,
         h.lead_id,
         h.changed_by,
         u.name AS changed_by_name,
         h.from_stage,
         h.to_stage,
         h.created_at
       FROM lead_stage_history h
       INNER JOIN users u ON u.id = h.changed_by
       WHERE h.lead_id = ?
       ORDER BY h.created_at DESC, h.id DESC`,
      [leadId]
    );

    return rows.map(mapRowToEntry);
  }
};
