import type { ErrorRequestHandler, Request, Response } from 'express';
import { ZodError } from 'zod';
import { captureException } from './monitoring';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function sendError(res: Response, error: HttpError) {
  return res.status(error.status).json({
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    },
  });
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data yang dikirim tidak valid.',
        details: error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
      },
    });
    return;
  }

  if (error instanceof HttpError) {
    sendError(res, error);
    return;
  }

  captureException(error);
  console.error('Unhandled API error:', error);
  if (!res.headersSent) {
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan server. Silakan coba lagi.' },
    });
  }
};

export function getRequiredParam(req: Request, name: string) {
  const value = req.params[name];
  if (!value) throw new HttpError(400, 'VALIDATION_ERROR', `Parameter ${name} wajib diisi.`);
  return value;
}
