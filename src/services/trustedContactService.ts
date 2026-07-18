import TrustedContactStore from '../models/TrustedContact';
import { MAX_TRUSTED_CONTACTS } from '../config/constants';
import { AppError, TrustedContact } from '../types';

export const addContact = async (userId: string, params: {
  name: string; phone?: string; email?: string; relationship?: string;
}): Promise<TrustedContact> => {
  const { name, phone, email, relationship } = params;

  if (!name?.trim())      throw new AppError('"name" is required', 400);
  if (!phone && !email)   throw new AppError('"phone" or "email" is required', 400);

  const count = await TrustedContactStore.countForUser(userId);
  if (count >= MAX_TRUSTED_CONTACTS)
    throw new AppError(`You can have at most ${MAX_TRUSTED_CONTACTS} trusted contacts`, 400);

  return TrustedContactStore.create({ userId, name: name.trim(), phone, email, relationship });
};

export const listContacts = (userId: string): Promise<TrustedContact[]> =>
  TrustedContactStore.listForUser(userId);

export const removeContact = async (userId: string, contactId: string): Promise<void> => {
  const deleted = await TrustedContactStore.delete(contactId, userId);
  if (!deleted) throw new AppError('Trusted contact not found', 404);
};
