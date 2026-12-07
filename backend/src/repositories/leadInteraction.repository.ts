import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import type { InteractionType, LeadInteraction } from '../types/domain';

interface LeadInteractionRow extends RowDataPacket {
  id: number;
  lead_id: number;
  user_id: number;
  user_name: string;
  type: InteractionType;
  description: string;
  created_at: Date | string;
}

export interface CreateLeadInteractionParams {
  leadId: number;
  userId: number;
  type: InteractionType;
  description: string;
}

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function mapRowToInteraction(row: LeadInteractionRow): LeadInteraction {
  return {
    id: row.id,
    leadId: row.lead_id,
    userId: row.user_id,
    userName: row.user_name,
    type: row.type,
    description: row.description,
    createdAt: toIsoTimestamp(row.created_at)
  };
}

export const leadInteractionRepository = {
  async ensureLeadInteractionsTable(): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lead_interactions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        lead_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        type ENUM('LIGACAO', 'WHATSAPP', 'EMAIL', 'REUNIAO', 'NOTA') NOT NULL,
        description TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_interactions_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        CONSTRAINT fk_interactions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
        INDEX idx_interactions_lead_created (lead_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  },

  async findByLeadId(leadId: number): Promise<LeadInteraction[]> {
    const [rows] = await pool.query<LeadInteractionRow[]>(
      `SELECT
         li.id,
         li.lead_id,
         li.user_id,
         u.name AS user_name,
         li.type,
         li.description,
         li.created_at
       FROM lead_interactions li
       INNER JOIN users u ON u.id = li.user_id
       WHERE li.lead_id = ?
       ORDER BY li.created_at DESC, li.id DESC`,
      [leadId]
    );

    return rows.map(mapRowToInteraction);
  },

  async create(data: CreateLeadInteractionParams): Promise<LeadInteraction> {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO lead_interactions (lead_id, user_id, type, description)
       VALUES (?, ?, ?, ?)`,
      [data.leadId, data.userId, data.type, data.description]
    );

    const [rows] = await pool.query<LeadInteractionRow[]>(
      `SELECT
         li.id,
         li.lead_id,
         li.user_id,
         u.name AS user_name,
         li.type,
         li.description,
         li.created_at
       FROM lead_interactions li
       INNER JOIN users u ON u.id = li.user_id
       WHERE li.id = ?
       LIMIT 1`,
      [result.insertId]
    );

    const row = rows[0];
    if (!row) {
      throw new Error('Falha ao recuperar interação recém-criada.');
    }

    return mapRowToInteraction(row);
  }
};
