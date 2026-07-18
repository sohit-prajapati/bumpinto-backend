import { Request, Response } from 'express';
import * as trustedContactService from '../services/trustedContactService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';

export const addContact = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const { name, phone, email, relationship } =
    req.body as { name?: string; phone?: string; email?: string; relationship?: string };
  const contact = await trustedContactService.addContact(userId, { name: name ?? '', phone, email, relationship });
  ApiResponse.created(res, { contact }, 'Trusted contact added');
};

export const listContacts = async (req: Request, res: Response): Promise<void> => {
  const userId   = (req as AuthRequest).userId;
  const contacts = await trustedContactService.listContacts(userId);
  ApiResponse.success(res, { contacts, count: contacts.length });
};

export const removeContact = async (req: Request, res: Response): Promise<void> => {
  const userId    = (req as AuthRequest).userId;
  const contactId = req.params.id as string;
  await trustedContactService.removeContact(userId, contactId);
  ApiResponse.success(res, null, 'Trusted contact removed');
};
