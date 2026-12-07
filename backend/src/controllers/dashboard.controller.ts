import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { dashboardService } from '../services/dashboard.service';

export const dashboardController = {
  async getMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      let ownerId: number | undefined;
      if (typeof req.query.ownerId === 'string' && req.query.ownerId.trim()) {
        const parsedOwnerId = Number(req.query.ownerId);
        if (!Number.isInteger(parsedOwnerId) || parsedOwnerId <= 0) {
          throw new AppError('Filtro ownerId inválido.', 400);
        }
        ownerId = parsedOwnerId;
      }

      const metrics = await dashboardService.getMetrics(req.user, { ownerId });
      res.status(200).json(metrics);
    } catch (error) {
      next(error);
    }
  }
};
