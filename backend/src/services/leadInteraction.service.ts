import type {
  CreateLeadInteractionRequestDto,
  LeadInteractionResponseDto,
  LeadStageHistoryResponseDto
} from '../dtos/leadInteraction.dto';
import { AppError } from '../errors/AppError';
import { leadRepository } from '../repositories/lead.repository';
import { leadInteractionRepository } from '../repositories/leadInteraction.repository';
import { leadStageHistoryRepository } from '../repositories/leadStageHistory.repository';
import type {
  AuthenticatedUser,
  InteractionType,
  Lead,
  LeadInteraction,
  LeadStageHistoryEntry
} from '../types/domain';

const VALID_INTERACTION_TYPES: ReadonlySet<InteractionType> = new Set([
  'LIGACAO',
  'WHATSAPP',
  'EMAIL',
  'REUNIAO',
  'NOTA'
]);

const MIN_DESCRIPTION_LENGTH = 2;
const MAX_DESCRIPTION_LENGTH = 2000;

function toInteractionResponseDto(
  interaction: LeadInteraction
): LeadInteractionResponseDto {
  return {
    id: interaction.id,
    leadId: interaction.leadId,
    userId: interaction.userId,
    userName: interaction.userName,
    type: interaction.type,
    description: interaction.description,
    createdAt: interaction.createdAt
  };
}

function toStageHistoryResponseDto(
  entry: LeadStageHistoryEntry
): LeadStageHistoryResponseDto {
  return {
    id: entry.id,
    leadId: entry.leadId,
    changedBy: entry.changedBy,
    changedByName: entry.changedByName,
    fromStage: entry.fromStage,
    toStage: entry.toStage,
    createdAt: entry.createdAt
  };
}

function validatePositiveLeadId(rawLeadId: number): number {
  if (!Number.isInteger(rawLeadId) || rawLeadId <= 0) {
    throw new AppError('ID do lead inválido.', 400);
  }
  return rawLeadId;
}

function parseInteractionType(rawType: string): InteractionType {
  const normalized = rawType.trim().toUpperCase() as InteractionType;
  if (!VALID_INTERACTION_TYPES.has(normalized)) {
    throw new AppError(
      'Tipo de interação inválido. Valores permitidos: LIGACAO, WHATSAPP, EMAIL, REUNIAO, NOTA.',
      400
    );
  }
  return normalized;
}

function validateDescription(rawDescription: string): string {
  const trimmed = rawDescription.trim();
  if (
    trimmed.length < MIN_DESCRIPTION_LENGTH ||
    trimmed.length > MAX_DESCRIPTION_LENGTH
  ) {
    throw new AppError(
      `Descrição da interação deve ter entre ${MIN_DESCRIPTION_LENGTH} e ${MAX_DESCRIPTION_LENGTH} caracteres.`,
      400
    );
  }
  return trimmed;
}

async function ensureLeadAccess(
  actor: AuthenticatedUser,
  rawLeadId: number,
  forbiddenMessage: string
): Promise<Lead> {
  const leadId = validatePositiveLeadId(rawLeadId);
  const lead = await leadRepository.findById(leadId);

  if (!lead) {
    throw new AppError('Lead não encontrado.', 404);
  }

  if (actor.role === 'VENDEDOR' && lead.ownerId !== actor.id) {
    throw new AppError(forbiddenMessage, 403);
  }

  return lead;
}

export const leadInteractionService = {
  async listInteractions(
    actor: AuthenticatedUser,
    rawLeadId: number
  ): Promise<LeadInteractionResponseDto[]> {
    const lead = await ensureLeadAccess(
      actor,
      rawLeadId,
      'Você não tem permissão para visualizar as interações deste lead.'
    );

    const interactions = await leadInteractionRepository.findByLeadId(lead.id);
    return interactions.map(toInteractionResponseDto);
  },

  async createInteraction(
    actor: AuthenticatedUser,
    rawLeadId: number,
    input: CreateLeadInteractionRequestDto
  ): Promise<LeadInteractionResponseDto> {
    const lead = await ensureLeadAccess(
      actor,
      rawLeadId,
      'Você não tem permissão para registrar interações neste lead.'
    );

    const type = parseInteractionType(input.type);
    const description = validateDescription(input.description);

    const created = await leadInteractionRepository.create({
      leadId: lead.id,
      userId: actor.id,
      type,
      description
    });

    return toInteractionResponseDto(created);
  },

  async listStageHistory(
    actor: AuthenticatedUser,
    rawLeadId: number
  ): Promise<LeadStageHistoryResponseDto[]> {
    const lead = await ensureLeadAccess(
      actor,
      rawLeadId,
      'Você não tem permissão para visualizar o histórico deste lead.'
    );

    const history = await leadStageHistoryRepository.findByLeadId(lead.id);
    return history.map(toStageHistoryResponseDto);
  }
};
