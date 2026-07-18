import { Response } from 'express';

export default class ApiResponse {
  static success(res: Response, data: unknown = null, message = 'OK', statusCode = 200): void {
    res.status(statusCode).json({ success: true, message, data });
  }

  static created(res: Response, data: unknown = null, message = 'Created'): void {
    ApiResponse.success(res, data, message, 201);
  }

  static error(res: Response, message = 'Internal Server Error', statusCode = 500, errors?: string[]): void {
    res.status(statusCode).json({ success: false, message, ...(errors && { errors }) });
  }

  static notFound(res: Response, message = 'Not found'): void {
    ApiResponse.error(res, message, 404);
  }

  static badRequest(res: Response, message = 'Bad request', errors?: string[]): void {
    ApiResponse.error(res, message, 400, errors);
  }

  static unauthorized(res: Response, message = 'Unauthorized'): void {
    ApiResponse.error(res, message, 401);
  }
}
