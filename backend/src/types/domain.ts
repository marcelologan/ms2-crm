export type UserRole = 'GESTOR' | 'VENDEDOR';

export type LeadStage =
  | 'NOVO'
  | 'QUALIFICADO'
  | 'PROPOSTA_ENVIADA'
  | 'NEGOCIACAO'
  | 'GANHO'
  | 'PERDIDO';

export type InteractionType =
  | 'LIGACAO'
  | 'WHATSAPP'
  | 'EMAIL'
  | 'REUNIAO'
  | 'NOTA';

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}
