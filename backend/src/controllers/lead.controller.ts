import type { NextFunction, Request, Response } from 'express';
import type { CreateLeadRequestDto, UpdateLeadRequestDto } from '../dtos/lead.dto';
import { AppError } from '../errors/AppError';
import { leadService } from '../services/lead.service';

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

export const leadController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const stage =
        typeof req.query.stage === 'string' ? req.query.stage : undefined;
      const search =
        typeof req.query.search === 'string' ? req.query.search : undefined;

      let ownerId: number | undefined;
      if (typeof req.query.ownerId === 'string' && req.query.ownerId.trim()) {
        const parsedOwnerId = Number(req.query.ownerId);
        if (!Number.isInteger(parsedOwnerId) || parsedOwnerId <= 0) {
          throw new AppError('Filtro ownerId inválido.', 400);
        }
        ownerId = parsedOwnerId;
      }

      const leads = await leadService.listLeads(req.user, {
        ownerId,
        stage,
        search
      });
      res.status(200).json(leads);
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const body = getRequestBody(req);
      const name = typeof body.name === 'string' ? body.name : '';
      const phone = typeof body.phone === 'string' ? body.phone : '';
      const source = typeof body.source === 'string' ? body.source : '';

      if (!name.trim() || !phone.trim() || !source.trim()) {
        throw new AppError(
          'Nome, telefone e origem do lead são obrigatórios.',
          400
        );
      }

      const payload: CreateLeadRequestDto = {
        name,
        phone,
        source
      };

      if (body.company !== undefined) {
        if (body.company !== null && typeof body.company !== 'string') {
          throw new AppError('Empresa deve ser um texto.', 400);
        }
        payload.company = body.company;
      }

      if (body.email !== undefined) {
        if (body.email !== null && typeof body.email !== 'string') {
          throw new AppError('E-mail deve ser um texto.', 400);
        }
        payload.email = body.email;
      }

      if (body.estimatedValue !== undefined) {
        if (typeof body.estimatedValue !== 'number') {
          throw new AppError('Valor estimado deve ser numérico.', 400);
        }
        payload.estimatedValue = body.estimatedValue;
      }

      if (body.ownerId !== undefined) {
        if (typeof body.ownerId !== 'number') {
          throw new AppError('ID do responsável deve ser numérico.', 400);
        }
        payload.ownerId = body.ownerId;
      }

      const createdLead = await leadService.createLead(req.user, payload);
      res.status(201).json(createdLead);
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const leadId = parsePositiveParamId(req.params.id);
      const body = getRequestBody(req);
      const payload: UpdateLeadRequestDto = {};

      if (body.name !== undefined) {
        if (typeof body.name !== 'string') {
          throw new AppError('Nome do lead deve ser um texto.', 400);
        }
        payload.name = body.name;
      }

      if (body.company !== undefined) {
        if (body.company !== null && typeof body.company !== 'string') {
          throw new AppError('Empresa deve ser um texto.', 400);
        }
        payload.company = body.company;
      }

      if (body.email !== undefined) {
        if (body.email !== null && typeof body.email !== 'string') {
          throw new AppError('E-mail deve ser um texto.', 400);
        }
        payload.email = body.email;
      }

      if (body.phone !== undefined) {
        if (typeof body.phone !== 'string') {
          throw new AppError('Telefone deve ser um texto.', 400);
        }
        payload.phone = body.phone;
      }

      if (body.source !== undefined) {
        if (typeof body.source !== 'string') {
          throw new AppError('Origem do lead deve ser um texto.', 400);
        }
        payload.source = body.source;
      }

      if (body.estimatedValue !== undefined) {
        if (typeof body.estimatedValue !== 'number') {
          throw new AppError('Valor estimado deve ser numérico.', 400);
        }
        payload.estimatedValue = body.estimatedValue;
      }

      const updatedLead = await leadService.updateLead(req.user, leadId, payload);
      res.status(200).json(updatedLead);
    } catch (error) {
      next(error);
    }
  },

  async updateOwner(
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

      if (typeof body.ownerId !== 'number') {
        throw new AppError('O campo ownerId deve ser numérico.', 400);
      }

      const updatedLead = await leadService.updateLeadOwner(req.user, leadId, {
        ownerId: body.ownerId
      });
      res.status(200).json(updatedLead);
    } catch (error) {
      next(error);
    }
  },

  async updateStage(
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

      if (typeof body.stage !== 'string' || !body.stage.trim()) {
        throw new AppError('O campo stage é obrigatório.', 400);
      }

      let lossReason: string | null | undefined;
      if (body.lossReason !== undefined) {
        if (body.lossReason !== null && typeof body.lossReason !== 'string') {
          throw new AppError('Motivo de perda deve ser um texto.', 400);
        }
        lossReason = body.lossReason;
      }

      const updatedLead = await leadService.updateLeadStage(req.user, leadId, {
        stage: body.stage,
        lossReason
      });
      res.status(200).json(updatedLead);
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const leadId = parsePositiveParamId(req.params.id);
      await leadService.deleteLead(req.user, leadId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
};
