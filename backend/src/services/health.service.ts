import type { HealthResponseDto } from '../dtos/health.dto';
import { healthRepository } from '../repositories/health.repository';

export interface HealthEvaluationResult {
  healthy: boolean;
  payload: HealthResponseDto;
}

export const healthService = {
  async check(): Promise<HealthEvaluationResult> {
    const startedAt = Date.now();
    const timestamp = new Date().toISOString();

    try {
      const result = await healthRepository.checkConnection();
      const latencyMs = Date.now() - startedAt;

      if (!result.isAlive) {
        return {
          healthy: false,
          payload: {
            status: 'degraded',
            database: 'disconnected',
            timestamp,
            latencyMs,
            error: 'A consulta de verificação no MySQL não retornou o resultado esperado.'
          }
        };
      }

      return {
        healthy: true,
        payload: {
          status: 'ok',
          database: 'connected',
          timestamp,
          latencyMs
        }
      };
    } catch {
      return {
        healthy: false,
        payload: {
          status: 'degraded',
          database: 'disconnected',
          timestamp,
          error: 'Não foi possível conectar ao banco de dados MySQL.'
        }
      };
    }
  }
};
