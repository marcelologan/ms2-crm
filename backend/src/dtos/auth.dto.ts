import type { UserRole } from '../types/domain';

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface AuthUserDto {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

export interface LoginResponseDto {
  token: string;
  user: AuthUserDto;
}
