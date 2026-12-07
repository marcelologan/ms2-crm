import dotenv from 'dotenv';

dotenv.config();

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  db: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    connectionLimit: number;
  };
  jwt: {
    secret: string;
    expiresIn: string;
  };
  seed: {
    gestorName: string;
    gestorEmail: string;
    gestorPassword: string;
  };
}

function resolveJwtSecret(nodeEnv: string): string {
  const configuredSecret = process.env.JWT_SECRET?.trim();

  if (configuredSecret) {
    return configuredSecret;
  }

  if (nodeEnv === 'production') {
    throw new Error('JWT_SECRET é obrigatório em ambiente de produção.');
  }

  return 'ms2_crm_dev_jwt_secret';
}

const resolvedNodeEnv = process.env.NODE_ENV ?? 'development';

export const env: EnvConfig = {
  port: parseNumber(process.env.PORT, 3333),
  nodeEnv: resolvedNodeEnv,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseNumber(process.env.DB_PORT, 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'ms2_crm',
    connectionLimit: parseNumber(process.env.DB_CONNECTION_LIMIT, 10)
  },
  jwt: {
    secret: resolveJwtSecret(resolvedNodeEnv),
    expiresIn: process.env.JWT_EXPIRES_IN ?? '8h'
  },
  seed: {
    gestorName: process.env.SEED_GESTOR_NAME ?? 'Gestor MS²',
    gestorEmail: process.env.SEED_GESTOR_EMAIL ?? 'gestor@ms2crm.local',
    gestorPassword: process.env.SEED_GESTOR_PASSWORD ?? 'Admin@123'
  }
};
