import bcrypt from 'bcrypt';
import { pool } from '../config/database';
import { env } from '../config/env';
import { leadRepository } from '../repositories/lead.repository';
import { leadInteractionRepository } from '../repositories/leadInteraction.repository';
import { leadStageHistoryRepository } from '../repositories/leadStageHistory.repository';
import { userRepository } from '../repositories/user.repository';

const BCRYPT_SALT_ROUNDS = 10;

async function runSeed(): Promise<void> {
  await userRepository.ensureUsersTable();
  await leadRepository.ensureLeadsTable();
  await leadStageHistoryRepository.ensureLeadStageHistoryTable();
  await leadInteractionRepository.ensureLeadInteractionsTable();

  const existingGestor = await userRepository.findFirstByRole('GESTOR');
  if (existingGestor) {
    console.log(
      `[seed] Usuário GESTOR já existente (id=${existingGestor.id}, email=${existingGestor.email}). Nenhuma alteração realizada.`
    );
    return;
  }

  const normalizedEmail = env.seed.gestorEmail.trim().toLowerCase();
  const existingByEmail = await userRepository.findByEmail(normalizedEmail);
  if (existingByEmail) {
    console.log(
      `[seed] Já existe um usuário com o e-mail ${normalizedEmail} (id=${existingByEmail.id}, role=${existingByEmail.role}). Nenhuma alteração realizada.`
    );
    return;
  }

  const passwordHash = await bcrypt.hash(
    env.seed.gestorPassword,
    BCRYPT_SALT_ROUNDS
  );

  const createdGestor = await userRepository.create({
    name: env.seed.gestorName.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'GESTOR'
  });

  console.log(
    `[seed] Usuário GESTOR inicial criado com sucesso (id=${createdGestor.id}, email=${createdGestor.email}).`
  );
}

runSeed()
  .catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : 'Erro desconhecido ao executar seed.';
    console.error(`[seed] Falha na execução do seed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
