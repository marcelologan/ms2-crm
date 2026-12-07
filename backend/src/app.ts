import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { routes } from './routes';

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin
    })
  );
  app.use(express.json());

  app.use('/api', routes);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ message: 'Rota não encontrada.' });
  });

  app.use(errorHandler);

  return app;
}
