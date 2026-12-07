import type { NextFunction, Request, Response } from 'express';
import { healthService } from '../services/health.service';

export const healthController = {
  async check(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await healthService.check();
      const statusCode = result.healthy ? 200 : 503;

      res.status(statusCode).json(result.payload);
    } catch (error) {
      next(error);
    }
  }
};
