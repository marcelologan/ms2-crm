import bcrypt from 'bcrypt';
import type {
  CreateUserRequestDto,
  UpdateUserStatusRequestDto,
  UserResponseDto
} from '../dtos/user.dto';
import { AppError } from '../errors/AppError';
import { userRepository } from '../repositories/user.repository';
import type { User, UserRole } from '../types/domain';

const BCRYPT_SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toUserResponseDto(user: User): UserResponseDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}

function parseRoleFilter(roleFilter?: string): UserRole | undefined {
  if (!roleFilter) {
    return undefined;
  }

  const normalized = roleFilter.trim().toUpperCase();
  if (normalized === 'GESTOR' || normalized === 'VENDEDOR') {
    return normalized;
  }

  throw new AppError('Filtro de perfil inválido.', 400);
}

export const userService = {
  async listUsers(roleFilter?: string): Promise<UserResponseDto[]> {
    const role = parseRoleFilter(roleFilter);
    const users = await userRepository.findAll(role);
    return users.map(toUserResponseDto);
  },

  async createSeller(input: CreateUserRequestDto): Promise<UserResponseDto> {
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    if (name.length < 2 || name.length > 120) {
      throw new AppError('Nome deve ter entre 2 e 120 caracteres.', 400);
    }

    if (!EMAIL_REGEX.test(email) || email.length > 150) {
      throw new AppError('Informe um e-mail válido.', 400);
    }

    if (password.length < 6 || password.length > 100) {
      throw new AppError('Senha deve ter entre 6 e 100 caracteres.', 400);
    }

    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      throw new AppError('Já existe um usuário cadastrado com este e-mail.', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const createdUser = await userRepository.create({
      name,
      email,
      passwordHash,
      role: 'VENDEDOR'
    });

    return toUserResponseDto(createdUser);
  },

  async updateUserStatus(
    id: number,
    input: UpdateUserStatusRequestDto,
    actorId: number
  ): Promise<UserResponseDto> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('ID de usuário inválido.', 400);
    }

    if (typeof input.isActive !== 'boolean') {
      throw new AppError('O campo isActive deve ser booleano.', 400);
    }

    const targetUser = await userRepository.findById(id);
    if (!targetUser) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    if (targetUser.id === actorId) {
      throw new AppError('Você não pode alterar o próprio status.', 400);
    }

    if (targetUser.role !== 'VENDEDOR') {
      throw new AppError('Apenas usuários vendedores podem ser ativados ou inativados.', 403);
    }

    const updatedUser = await userRepository.updateStatus(id, input.isActive);
    if (!updatedUser) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    return toUserResponseDto(updatedUser);
  }
};
