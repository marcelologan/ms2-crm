import type { LeadStage } from '../types/domain';

export interface LeadResponseDto {
  id: number;
  ownerId: number;
  ownerName: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string;
  source: string;
  estimatedValue: number;
  stage: LeadStage;
  lossReason: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeadRequestDto {
  name: string;
  company?: string | null;
  email?: string | null;
  phone: string;
  source: string;
  estimatedValue?: number;
  ownerId?: number;
}

export interface UpdateLeadRequestDto {
  name?: string;
  company?: string | null;
  email?: string | null;
  phone?: string;
  source?: string;
  estimatedValue?: number;
}

export interface UpdateLeadOwnerRequestDto {
  ownerId: number;
}

export interface UpdateLeadStageRequestDto {
  stage: string;
  lossReason?: string | null;
}

export interface ListLeadsFilterDto {
  ownerId?: number;
  stage?: string;
  search?: string;
}
