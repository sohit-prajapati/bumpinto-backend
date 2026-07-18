import { Request, Response } from 'express';
import * as uploadService from '../services/uploadService';
import ApiResponse from '../utils/ApiResponse';

export const signUpload = async (req: Request, res: Response): Promise<void> => {
  const { type, contentType } = req.body as { type?: unknown; contentType?: unknown };
  const result = await uploadService.createSignedUpload(type, contentType);
  ApiResponse.success(res, result, 'Signed upload URL created');
};
