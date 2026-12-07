export type HealthStatus = 'ok' | 'degraded';

export type DatabaseHealthStatus = 'connected' | 'disconnected';

export interface HealthResponseDto {
  status: HealthStatus;
  database: DatabaseHealthStatus;
  timestamp: string;
  latencyMs?: number;
  error?: string;
}
