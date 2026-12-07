import type { NextFunction, Request, Response } from 'express';

export interface HttpError extends Error {
  statusCode?: number;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode =
    typeof err === 'object' &&
    err !== null &&
    'statusCode' in err &&
    typeof (err as HttpError).statusCode === 'number'
      ? (err as HttpError).statusCode!
      : 500;

  const message =
    err instanceof Error && statusCode < 500
      ? err.message
      : 'Erro interno no servidor.';

  res.status(statusCode).json({ message });
}
