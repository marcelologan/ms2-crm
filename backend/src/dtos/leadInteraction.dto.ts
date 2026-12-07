import type { InteractionType, LeadStage } from '../types/domain';

export interface LeadInteractionResponseDto {
  id: number;
  leadId: number;
  userId: number;
  userName: string;
  type: InteractionType;
  description: string;
  createdAt: string;
}

export interface CreateLeadInteractionRequestDto {
  type: string;
  description: string;
}

export interface LeadStageHistoryResponseDto {
  id: number;
  leadId: number;
  changedBy: number;
  changedByName: string;
  fromStage: LeadStage | null;
  toStage: LeadStage;
  createdAt: string;
}
