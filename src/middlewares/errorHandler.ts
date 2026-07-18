import { Request, Response, NextFunction } from 'express';
import { reportError } from '../config/logger';
import { NODE_ENV } from '../config/env';

interface HttpError extends Error {
  statusCode?: number;
}

const errorHandler = (err: HttpError, req: Request, res: Response, _next: NextFunction): void => {
  const statusCode = err.statusCode ?? 500;
  const message = err.message || 'Internal Server Error';

  reportError(message, err, { path: req.path, statusCode });

  res.status(statusCode).json({
    success: false,
    message,
    ...(NODE_ENV !== 'production' && { stack: err.stack }),
  });
};

export default errorHandler;
