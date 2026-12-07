import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import type { Lead, LeadStage } from '../types/domain';

export type DbExecutor = Pool | PoolConnection;

interface LeadRow extends RowDataPacket {
  id: number;
  owner_id: number;
  owner_name: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string;
  source: string;
  estimated_value: string | number;
  stage: LeadStage;
  loss_reason: string | null;
  closed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface FindLeadsFilters {
  ownerId?: number;
  stage?: LeadStage;
  search?: string;
}

export interface CreateLeadParams {
  ownerId: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string;
  source: string;
  estimatedValue: number;
}

export interface UpdateLeadParams {
  name?: string;
  company?: string | null;
  email?: string | null;
  phone?: string;
  source?: string;
  estimatedValue?: number;
}

export interface UpdateLeadStageParams {
  stage: LeadStage;
  lossReason: string | null;
  closedAt: Date | null;
}

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function mapRowToLead(row: LeadRow): Lead {
  const numericValue = Number(row.estimated_value);

  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    name: row.name,
    company: row.company,
    email: row.email,
    phone: row.phone,
    source: row.source,
    estimatedValue: Number.isFinite(numericValue) ? numericValue : 0,
    stage: row.stage,
    lossReason: row.loss_reason,
    closedAt: row.closed_at ? toIsoTimestamp(row.closed_at) : null,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at)
  };
}

const LEAD_SELECT_SQL = `
  SELECT
    l.id,
    l.owner_id,
    u.name AS owner_name,
    l.name,
    l.company,
    l.email,
    l.phone,
    l.source,
    l.estimated_value,
    l.stage,
    l.loss_reason,
    l.closed_at,
    l.created_at,
    l.updated_at
  FROM leads l
  INNER JOIN users u ON u.id = l.owner_id
`;

export const leadRepository = {
  async ensureLeadsTable(): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS leads (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        owner_id INT UNSIGNED NOT NULL,
        name VARCHAR(120) NOT NULL,
        company VARCHAR(120) NULL,
        email VARCHAR(150) NULL,
        phone VARCHAR(30) NOT NULL,
        source VARCHAR(60) NOT NULL,
        estimated_value DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
        stage ENUM(
          'NOVO',
          'QUALIFICADO',
          'PROPOSTA_ENVIADA',
          'NEGOCIACAO',
          'GANHO',
          'PERDIDO'
        ) NOT NULL DEFAULT 'NOVO',
        loss_reason VARCHAR(100) NULL,
        closed_at TIMESTAMP NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_leads_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT,
        INDEX idx_leads_owner_stage (owner_id, stage),
        INDEX idx_leads_stage (stage)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  },

  async findAll(filters: FindLeadsFilters): Promise<Lead[]> {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters.ownerId !== undefined) {
      conditions.push('l.owner_id = ?');
      params.push(filters.ownerId);
    }

    if (filters.stage !== undefined) {
      conditions.push('l.stage = ?');
      params.push(filters.stage);
    }

    if (filters.search) {
      const likeTerm = `%${filters.search}%`;
      conditions.push(
        '(l.name LIKE ? OR l.company LIKE ? OR l.email LIKE ? OR l.phone LIKE ? OR l.source LIKE ?)'
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query<LeadRow[]>(
      `${LEAD_SELECT_SQL}
       ${whereClause}
       ORDER BY l.created_at DESC, l.id DESC`,
      params
    );

    return rows.map(mapRowToLead);
  },

  async findById(id: number, executor: DbExecutor = pool): Promise<Lead | null> {
    const [rows] = await executor.query<LeadRow[]>(
      `${LEAD_SELECT_SQL}
       WHERE l.id = ?
       LIMIT 1`,
      [id]
    );

    const row = rows[0];
    return row ? mapRowToLead(row) : null;
  },

  async create(
    data: CreateLeadParams,
    executor: DbExecutor = pool
  ): Promise<number> {
    const [result] = await executor.query<ResultSetHeader>(
      `INSERT INTO leads (
         owner_id,
         name,
         company,
         email,
         phone,
         source,
         estimated_value,
         stage
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'NOVO')`,
      [
        data.ownerId,
        data.name,
        data.company,
        data.email,
        data.phone,
        data.source,
        data.estimatedValue
      ]
    );

    return result.insertId;
  },

  async update(id: number, data: UpdateLeadParams): Promise<Lead | null> {
    const assignments: string[] = [];
    const params: Array<string | number | null> = [];

    if (data.name !== undefined) {
      assignments.push('name = ?');
      params.push(data.name);
    }

    if (data.company !== undefined) {
      assignments.push('company = ?');
      params.push(data.company);
    }

    if (data.email !== undefined) {
      assignments.push('email = ?');
      params.push(data.email);
    }

    if (data.phone !== undefined) {
      assignments.push('phone = ?');
      params.push(data.phone);
    }

    if (data.source !== undefined) {
      assignments.push('source = ?');
      params.push(data.source);
    }

    if (data.estimatedValue !== undefined) {
      assignments.push('estimated_value = ?');
      params.push(data.estimatedValue);
    }

    if (assignments.length === 0) {
      return this.findById(id);
    }

    params.push(id);

    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE leads SET ${assignments.join(', ')} WHERE id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findById(id);
  },

  async updateOwner(id: number, ownerId: number): Promise<Lead | null> {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE leads SET owner_id = ? WHERE id = ?`,
      [ownerId, id]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findById(id);
  },

  async updateStage(
    id: number,
    data: UpdateLeadStageParams,
    executor: DbExecutor = pool
  ): Promise<boolean> {
    const [result] = await executor.query<ResultSetHeader>(
      `UPDATE leads
       SET stage = ?, loss_reason = ?, closed_at = ?
       WHERE id = ?`,
      [data.stage, data.lossReason, data.closedAt, id]
    );

    return result.affectedRows > 0;
  },

  async deleteById(id: number): Promise<boolean> {
    const [result] = await pool.query<ResultSetHeader>(
      `DELETE FROM leads WHERE id = ?`,
      [id]
    );

    return result.affectedRows > 0;
  }
};
