import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import type { UserRole } from '../types/domain';

function isValidRole(value: unknown): value is UserRole {
  return value === 'GESTOR' || value === 'VENDEDOR';
}

export function ensureAuthenticated(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authorization = req.headers.authorization;

  if (!authorization) {
    next(new AppError('Token de autenticação não informado.', 401));
    return;
  }

  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    next(new AppError('Token de autenticação malformado.', 401));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret);

    if (typeof decoded !== 'object' || decoded === null) {
      next(new AppError('Token de autenticação inválido.', 401));
      return;
    }

    const payload = decoded as Record<string, unknown>;
    const id = payload.id;
    const role = payload.role;

    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || !isValidRole(role)) {
      next(new AppError('Token de autenticação com payload inválido.', 401));
      return;
    }

    req.user = { id, role };
    next();
  } catch {
    next(new AppError('Token de autenticação inválido ou expirado.', 401));
  }
}
