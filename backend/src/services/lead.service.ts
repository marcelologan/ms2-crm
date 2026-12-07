import { pool } from '../config/database';
import type {
  CreateLeadRequestDto,
  LeadResponseDto,
  ListLeadsFilterDto,
  UpdateLeadOwnerRequestDto,
  UpdateLeadRequestDto,
  UpdateLeadStageRequestDto
} from '../dtos/lead.dto';
import { AppError } from '../errors/AppError';
import { leadRepository, type UpdateLeadParams } from '../repositories/lead.repository';
import { leadStageHistoryRepository } from '../repositories/leadStageHistory.repository';
import { userRepository } from '../repositories/user.repository';
import type { AuthenticatedUser, Lead, LeadStage } from '../types/domain';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ESTIMATED_VALUE = 9999999999.99;

const VALID_STAGES: ReadonlySet<LeadStage> = new Set([
  'NOVO',
  'QUALIFICADO',
  'PROPOSTA_ENVIADA',
  'NEGOCIACAO',
  'GANHO',
  'PERDIDO'
]);

const ALLOWED_STAGE_TRANSITIONS: Record<LeadStage, ReadonlyArray<LeadStage>> = {
  NOVO: ['QUALIFICADO', 'PERDIDO'],
  QUALIFICADO: ['NOVO', 'PROPOSTA_ENVIADA', 'PERDIDO'],
  PROPOSTA_ENVIADA: ['QUALIFICADO', 'NEGOCIACAO', 'PERDIDO'],
  NEGOCIACAO: ['PROPOSTA_ENVIADA', 'GANHO', 'PERDIDO'],
  GANHO: ['NEGOCIACAO'],
  PERDIDO: ['NEGOCIACAO']
};

function toLeadResponseDto(lead: Lead): LeadResponseDto {
  return {
    id: lead.id,
    ownerId: lead.ownerId,
    ownerName: lead.ownerName,
    name: lead.name,
    company: lead.company,
    email: lead.email,
    phone: lead.phone,
    source: lead.source,
    estimatedValue: lead.estimatedValue,
    stage: lead.stage,
    lossReason: lead.lossReason,
    closedAt: lead.closedAt,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt
  };
}

function validatePositiveId(value: number, label: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError(`${label} inválido.`, 400);
  }
  return value;
}

function validateRequiredName(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    throw new AppError('Nome do lead deve ter entre 2 e 120 caracteres.', 400);
  }
  return trimmed;
}

function validateOptionalCompany(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length > 120) {
    throw new AppError('Nome da empresa deve ter no máximo 120 caracteres.', 400);
  }

  return trimmed;
}

function validateOptionalEmail(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }

  if (!EMAIL_REGEX.test(trimmed) || trimmed.length > 150) {
    throw new AppError('Informe um e-mail válido.', 400);
  }

  return trimmed;
}

function validateRequiredPhone(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 6 || trimmed.length > 30) {
    throw new AppError('Telefone deve ter entre 6 e 30 caracteres.', 400);
  }
  return trimmed;
}

function validateRequiredSource(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 60) {
    throw new AppError('Origem do lead deve ter entre 2 e 60 caracteres.', 400);
  }
  return trimmed;
}

function validateEstimatedValue(value: number | undefined): number {
  if (value === undefined) {
    return 0;
  }

  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_ESTIMATED_VALUE) {
    throw new AppError('Valor estimado inválido.', 400);
  }

  return Math.round(value * 100) / 100;
}

function parseStageFilter(stage?: string): LeadStage | undefined {
  if (!stage) {
    return undefined;
  }

  const normalized = stage.trim().toUpperCase() as LeadStage;
  if (!VALID_STAGES.has(normalized)) {
    throw new AppError('Etapa do funil inválida.', 400);
  }

  return normalized;
}

function parseRequiredStage(stage: string): LeadStage {
  const normalized = stage.trim().toUpperCase() as LeadStage;
  if (!VALID_STAGES.has(normalized)) {
    throw new AppError('Etapa do funil inválida.', 400);
  }

  return normalized;
}

function validateLossReason(value: string | null | undefined): string {
  if (typeof value !== 'string') {
    throw new AppError(
      'Motivo de perda é obrigatório ao mover um lead para Perdido.',
      400
    );
  }

  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    throw new AppError(
      'Motivo de perda deve ter entre 2 e 100 caracteres.',
      400
    );
  }

  return trimmed;
}

function isClosedLeadStage(stage: LeadStage): boolean {
  return stage === 'GANHO' || stage === 'PERDIDO';
}

export const leadService = {
  async listLeads(
    actor: AuthenticatedUser,
    filters: ListLeadsFilterDto
  ): Promise<LeadResponseDto[]> {
    const stage = parseStageFilter(filters.stage);
    const search = filters.search?.trim() || undefined;

    let ownerId: number | undefined;
    if (actor.role === 'VENDEDOR') {
      ownerId = actor.id;
    } else if (filters.ownerId !== undefined) {
      ownerId = validatePositiveId(filters.ownerId, 'ID do responsável');
    }

    const leads = await leadRepository.findAll({
      ownerId,
      stage,
      search
    });

    return leads.map(toLeadResponseDto);
  },

  async createLead(
    actor: AuthenticatedUser,
    input: CreateLeadRequestDto
  ): Promise<LeadResponseDto> {
    const name = validateRequiredName(input.name);
    const company = validateOptionalCompany(input.company);
    const email = validateOptionalEmail(input.email);
    const phone = validateRequiredPhone(input.phone);
    const source = validateRequiredSource(input.source);
    const estimatedValue = validateEstimatedValue(input.estimatedValue);

    let resolvedOwnerId: number;

    if (actor.role === 'VENDEDOR') {
      if (input.ownerId !== undefined && input.ownerId !== actor.id) {
        throw new AppError(
          'Vendedores só podem criar leads atribuídos a si mesmos.',
          403
        );
      }
      resolvedOwnerId = actor.id;
    } else {
      resolvedOwnerId =
        input.ownerId !== undefined
          ? validatePositiveId(input.ownerId, 'ID do responsável')
          : actor.id;
    }

    const owner = await userRepository.findById(resolvedOwnerId);
    if (!owner) {
      throw new AppError('Responsável informado não foi encontrado.', 404);
    }

    if (!owner.isActive) {
      throw new AppError(
        'Não é possível atribuir um lead a um usuário inativo.',
        400
      );
    }

    const connection = await pool.getConnection();
    let createdLeadId: number;

    try {
      await connection.beginTransaction();

      createdLeadId = await leadRepository.create(
        {
          ownerId: resolvedOwnerId,
          name,
          company,
          email,
          phone,
          source,
          estimatedValue
        },
        connection
      );

      await leadStageHistoryRepository.create(
        {
          leadId: createdLeadId,
          changedBy: actor.id,
          fromStage: null,
          toStage: 'NOVO'
        },
        connection
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const createdLead = await leadRepository.findById(createdLeadId);
    if (!createdLead) {
      throw new Error('Falha ao recuperar lead recém-criado.');
    }

    return toLeadResponseDto(createdLead);
  },

  async updateLead(
    actor: AuthenticatedUser,
    id: number,
    input: UpdateLeadRequestDto
  ): Promise<LeadResponseDto> {
    const leadId = validatePositiveId(id, 'ID do lead');
    const existingLead = await leadRepository.findById(leadId);

    if (!existingLead) {
      throw new AppError('Lead não encontrado.', 404);
    }

    if (actor.role === 'VENDEDOR' && existingLead.ownerId !== actor.id) {
      throw new AppError('Você não tem permissão para editar este lead.', 403);
    }

    if (isClosedLeadStage(existingLead.stage)) {
      throw new AppError(
        'Leads encerrados (Ganho ou Perdido) não podem ter dados comerciais editados.',
        400
      );
    }

    const updatePayload: UpdateLeadParams = {};

    if (input.name !== undefined) {
      updatePayload.name = validateRequiredName(input.name);
    }

    if (input.company !== undefined) {
      updatePayload.company = validateOptionalCompany(input.company);
    }

    if (input.email !== undefined) {
      updatePayload.email = validateOptionalEmail(input.email);
    }

    if (input.phone !== undefined) {
      updatePayload.phone = validateRequiredPhone(input.phone);
    }

    if (input.source !== undefined) {
      updatePayload.source = validateRequiredSource(input.source);
    }

    if (input.estimatedValue !== undefined) {
      updatePayload.estimatedValue = validateEstimatedValue(input.estimatedValue);
    }

    if (Object.keys(updatePayload).length === 0) {
      throw new AppError('Informe ao menos um campo para atualizar o lead.', 400);
    }

    const updatedLead = await leadRepository.update(leadId, updatePayload);
    if (!updatedLead) {
      throw new AppError('Lead não encontrado.', 404);
    }

    return toLeadResponseDto(updatedLead);
  },

  async updateLeadOwner(
    actor: AuthenticatedUser,
    id: number,
    input: UpdateLeadOwnerRequestDto
  ): Promise<LeadResponseDto> {
    if (actor.role !== 'GESTOR') {
      throw new AppError(
        'Apenas gestores podem transferir a carteira de leads.',
        403
      );
    }

    const leadId = validatePositiveId(id, 'ID do lead');
    const nextOwnerId = validatePositiveId(input.ownerId, 'ID do responsável');

    const existingLead = await leadRepository.findById(leadId);
    if (!existingLead) {
      throw new AppError('Lead não encontrado.', 404);
    }

    const nextOwner = await userRepository.findById(nextOwnerId);
    if (!nextOwner) {
      throw new AppError('Responsável informado não foi encontrado.', 404);
    }

    if (!nextOwner.isActive) {
      throw new AppError(
        'Não é possível transferir um lead para um usuário inativo.',
        400
      );
    }

    const updatedLead = await leadRepository.updateOwner(leadId, nextOwnerId);
    if (!updatedLead) {
      throw new AppError('Lead não encontrado.', 404);
    }

    return toLeadResponseDto(updatedLead);
  },

  async updateLeadStage(
    actor: AuthenticatedUser,
    id: number,
    input: UpdateLeadStageRequestDto
  ): Promise<LeadResponseDto> {
    const leadId = validatePositiveId(id, 'ID do lead');
    const targetStage = parseRequiredStage(input.stage);

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const existingLead = await leadRepository.findById(leadId, connection);
      if (!existingLead) {
        throw new AppError('Lead não encontrado.', 404);
      }

      if (actor.role === 'VENDEDOR' && existingLead.ownerId !== actor.id) {
        throw new AppError(
          'Você não tem permissão para movimentar este lead.',
          403
        );
      }

      if (existingLead.stage === targetStage) {
        throw new AppError('O lead já está na etapa informada.', 400);
      }

      if (isClosedLeadStage(existingLead.stage)) {
        if (actor.role !== 'GESTOR') {
          throw new AppError(
            'Apenas gestores podem reabrir leads encerrados.',
            403
          );
        }

        if (targetStage !== 'NEGOCIACAO') {
          throw new AppError(
            'Leads encerrados só podem ser reabertos retornando para Negociação.',
            400
          );
        }
      }

      const allowedTargets = ALLOWED_STAGE_TRANSITIONS[existingLead.stage];
      if (!allowedTargets.includes(targetStage)) {
        throw new AppError('Transição de etapa não permitida pelo funil.', 400);
      }

      let lossReason: string | null = null;
      let closedAt: Date | null = null;

      if (targetStage === 'PERDIDO') {
        lossReason = validateLossReason(input.lossReason);
        closedAt = new Date();
      } else if (targetStage === 'GANHO') {
        lossReason = null;
        closedAt = new Date();
      }

      const updated = await leadRepository.updateStage(
        leadId,
        {
          stage: targetStage,
          lossReason,
          closedAt
        },
        connection
      );

      if (!updated) {
        throw new AppError('Lead não encontrado.', 404);
      }

      await leadStageHistoryRepository.create(
        {
          leadId,
          changedBy: actor.id,
          fromStage: existingLead.stage,
          toStage: targetStage
        },
        connection
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const updatedLead = await leadRepository.findById(leadId);
    if (!updatedLead) {
      throw new AppError('Lead não encontrado.', 404);
    }

    return toLeadResponseDto(updatedLead);
  },

  async deleteLead(actor: AuthenticatedUser, id: number): Promise<void> {
    if (actor.role !== 'GESTOR') {
      throw new AppError('Apenas gestores podem excluir leads.', 403);
    }

    const leadId = validatePositiveId(id, 'ID do lead');
    const existingLead = await leadRepository.findById(leadId);

    if (!existingLead) {
      throw new AppError('Lead não encontrado.', 404);
    }

    if (existingLead.stage !== 'NOVO') {
      throw new AppError(
        'Apenas leads na etapa Novo podem ser excluídos.',
        400
      );
    }

    const deleted = await leadRepository.deleteById(leadId);
    if (!deleted) {
      throw new AppError('Lead não encontrado.', 404);
    }
  }
};
