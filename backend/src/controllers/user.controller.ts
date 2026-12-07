import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { userService } from '../services/user.service';

export const userController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const roleQuery =
        typeof req.query.role === 'string' ? req.query.role : undefined;
      const users = await userService.listUsers(roleQuery);
      res.status(200).json(users);
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body =
        typeof req.body === 'object' && req.body !== null
          ? (req.body as Record<string, unknown>)
          : {};

      const name = typeof body.name === 'string' ? body.name : '';
      const email = typeof body.email === 'string' ? body.email : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!name.trim() || !email.trim() || !password) {
        throw new AppError('Nome, e-mail e senha são obrigatórios.', 400);
      }

      const createdUser = await userService.createSeller({
        name,
        email,
        password
      });
      res.status(201).json(createdUser);
    } catch (error) {
      next(error);
    }
  },

  async updateStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawId = req.params.id;
      const userId = Number(rawId);

      if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('ID de usuário inválido.', 400);
      }

      const body =
        typeof req.body === 'object' && req.body !== null
          ? (req.body as Record<string, unknown>)
          : {};

      if (typeof body.isActive !== 'boolean') {
        throw new AppError('O campo isActive deve ser booleano.', 400);
      }

      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const updatedUser = await userService.updateUserStatus(
        userId,
        { isActive: body.isActive },
        req.user.id
      );
      res.status(200).json(updatedUser);
    } catch (error) {
      next(error);
    }
  }
};
