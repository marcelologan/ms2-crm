import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import type { LoginRequestDto, LoginResponseDto } from '../dtos/auth.dto';
import { AppError } from '../errors/AppError';
import { userRepository } from '../repositories/user.repository';

export const authService = {
  async login(input: LoginRequestDto): Promise<LoginResponseDto> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const password = input.password;

    if (!normalizedEmail || !password) {
      throw new AppError('E-mail e senha são obrigatórios.', 400);
    }

    const user = await userRepository.findByEmail(normalizedEmail);

    if (!user) {
      throw new AppError('E-mail ou senha inválidos.', 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      throw new AppError('E-mail ou senha inválidos.', 401);
    }

    if (!user.isActive) {
      throw new AppError('Usuário inativo. Entre em contato com o gestor.', 403);
    }

    const signOptions: SignOptions = {
      expiresIn: env.jwt.expiresIn as SignOptions['expiresIn'],
      subject: String(user.id)
    };

    const token = jwt.sign(
      { id: user.id, role: user.role },
      env.jwt.secret,
      signOptions
    );

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive
      }
    };
  }
};
