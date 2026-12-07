import type { UserRole } from '../types/domain';

export interface UserResponseDto {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserRequestDto {
  name: string;
  email: string;
  password: string;
}

export interface UpdateUserStatusRequestDto {
  isActive: boolean;
}
