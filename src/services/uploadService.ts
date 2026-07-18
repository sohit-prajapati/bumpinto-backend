import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../types';
import { ALLOWED_IMAGE_TYPES, ALLOWED_AUDIO_TYPES } from '../config/constants';
import { supabaseAdmin, ensureMediaBucket, MEDIA_BUCKET } from '../config/supabaseStorage';

export type UploadKind = 'photo' | 'voice';

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/wav': 'wav',
  'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm',
  'audio/aac': 'aac', 'audio/x-m4a': 'm4a', 'audio/3gpp': '3gp',
};

export interface SignedUpload {
  path: string;
  token: string;
  publicUrl: string;
}

// Issues a Supabase Storage signed upload target so the client can PUT the file bytes
// straight to Supabase — the backend never sees the file itself.
export const createSignedUpload = async (kind: unknown, contentType: unknown): Promise<SignedUpload> => {
  if (kind !== 'photo' && kind !== 'voice') throw new AppError('"type" must be "photo" or "voice"', 400);
  if (typeof contentType !== 'string') throw new AppError('"contentType" is required', 400);

  const isPhoto = kind === 'photo';
  const allowed = isPhoto ? ALLOWED_IMAGE_TYPES : ALLOWED_AUDIO_TYPES;
  if (!allowed.test(contentType))
    throw new AppError(`Unsupported content type "${contentType}" for "${kind}"`, 400);

  await ensureMediaBucket();

  const ext = EXT_BY_MIME[contentType] ?? (isPhoto ? 'jpg' : 'm4a');
  const path = `${isPhoto ? 'photos' : 'voice'}/${uuidv4()}.${ext}`;

  const { data, error } = await supabaseAdmin.storage.from(MEDIA_BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw new AppError(`Could not create upload URL: ${error?.message ?? 'unknown error'}`, 502);

  const { data: pub } = supabaseAdmin.storage.from(MEDIA_BUCKET).getPublicUrl(data.path);

  return { path: data.path, token: data.token, publicUrl: pub.publicUrl };
};
