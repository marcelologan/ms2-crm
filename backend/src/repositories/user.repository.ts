import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import type { User, UserRole, UserWithPassword } from '../types/domain';

interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: number | boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface CreateUserParams {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at)
  };
}

function mapRowToUserWithPassword(row: UserRow): UserWithPassword {
  return {
    ...mapRowToUser(row),
    passwordHash: row.password_hash
  };
}

const USER_COLUMNS = `
  id,
  name,
  email,
  password_hash,
  role,
  is_active,
  created_at,
  updated_at
`;

export const userRepository = {
  async ensureUsersTable(): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('GESTOR', 'VENDEDOR') NOT NULL DEFAULT 'VENDEDOR',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  },

  async findByEmail(email: string): Promise<UserWithPassword | null> {
    const [rows] = await pool.query<UserRow[]>(
      `SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    const row = rows[0];
    return row ? mapRowToUserWithPassword(row) : null;
  },

  async findById(id: number): Promise<User | null> {
    const [rows] = await pool.query<UserRow[]>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`,
      [id]
    );

    const row = rows[0];
    return row ? mapRowToUser(row) : null;
  },

  async findFirstByRole(role: UserRole): Promise<User | null> {
    const [rows] = await pool.query<UserRow[]>(
      `SELECT ${USER_COLUMNS} FROM users WHERE role = ? ORDER BY id ASC LIMIT 1`,
      [role]
    );

    const row = rows[0];
    return row ? mapRowToUser(row) : null;
  },

  async findAll(role?: UserRole): Promise<User[]> {
    if (role) {
      const [rows] = await pool.query<UserRow[]>(
        `SELECT ${USER_COLUMNS}
         FROM users
         WHERE role = ?
         ORDER BY created_at DESC, id DESC`,
        [role]
      );
      return rows.map(mapRowToUser);
    }

    const [rows] = await pool.query<UserRow[]>(
      `SELECT ${USER_COLUMNS}
       FROM users
       ORDER BY FIELD(role, 'GESTOR', 'VENDEDOR'), created_at DESC, id DESC`
    );
    return rows.map(mapRowToUser);
  },

  async create(data: CreateUserParams): Promise<User> {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO users (name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [data.name, data.email, data.passwordHash, data.role]
    );

    const createdUser = await this.findById(result.insertId);
    if (!createdUser) {
      throw new Error('Falha ao recuperar usuário recém-criado.');
    }

    return createdUser;
  },

  async updateStatus(id: number, isActive: boolean): Promise<User | null> {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE users SET is_active = ? WHERE id = ?`,
      [isActive, id]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findById(id);
  }
};
