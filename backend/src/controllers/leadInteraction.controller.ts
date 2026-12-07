import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { leadInteractionService } from '../services/leadInteraction.service';

function getRequestBody(req: Request): Record<string, unknown> {
  return typeof req.body === 'object' && req.body !== null
    ? (req.body as Record<string, unknown>)
    : {};
}

function parsePositiveParamId(rawId: string | string[] | undefined): number {
  const idValue = Array.isArray(rawId) ? rawId[0] : rawId;
  const parsed = Number(idValue);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError('ID do lead inválido.', 400);
  }

  return parsed;
}

export const leadInteractionController = {
  async listInteractions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const leadId = parsePositiveParamId(req.params.id);
      const interactions = await leadInteractionService.listInteractions(
        req.user,
        leadId
      );
      res.status(200).json(interactions);
    } catch (error) {
      next(error);
    }
  },

  async createInteraction(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const leadId = parsePositiveParamId(req.params.id);
      const body = getRequestBody(req);

      if (typeof body.type !== 'string' || !body.type.trim()) {
        throw new AppError('O tipo da interação é obrigatório.', 400);
      }

      if (typeof body.description !== 'string' || !body.description.trim()) {
        throw new AppError('A descrição da interação é obrigatória.', 400);
      }

      const created = await leadInteractionService.createInteraction(
        req.user,
        leadId,
        {
          type: body.type,
          description: body.description
        }
      );
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  },

  async listStageHistory(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const leadId = parsePositiveParamId(req.params.id);
      const history = await leadInteractionService.listStageHistory(
        req.user,
        leadId
      );
      res.status(200).json(history);
    } catch (error) {
      next(error);
    }
  }
};
