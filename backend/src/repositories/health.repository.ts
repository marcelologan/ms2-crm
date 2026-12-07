import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';

interface HealthCheckRow extends RowDataPacket {
  is_alive: number;
}

export interface HealthCheckResult {
  isAlive: boolean;
}

export const healthRepository = {
  async checkConnection(): Promise<HealthCheckResult> {
    const [rows] = await pool.query<HealthCheckRow[]>('SELECT 1 AS is_alive');

    return {
      isAlive: rows[0]?.is_alive === 1
    };
  }
};
