import { Request, Response, NextFunction } from 'express';
import ApiResponse from '../utils/ApiResponse';

type ValidatorFn = (body: Record<string, unknown>) => string[];

const validate = (fn: ValidatorFn) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const errors = fn(req.body as Record<string, unknown>);
    if (errors.length) {
      ApiResponse.badRequest(res, 'Validation failed', errors);
      return;
    }
    next();
  };

export default validate;
