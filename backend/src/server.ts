import { createApp } from './app';
import { pool } from './config/database';
import { env } from './config/env';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`[ms2-crm-backend] Servidor rodando na porta ${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[ms2-crm-backend] Sinal ${signal} recebido. Encerrando servidor...`);

  server.close(async () => {
    try {
      await pool.end();
      process.exit(0);
    } catch (error) {
      console.error('[ms2-crm-backend] Erro ao encerrar pool MySQL:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
