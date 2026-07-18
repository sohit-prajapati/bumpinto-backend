import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from './env';

export const MEDIA_BUCKET = 'profile-media';

export const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

let bucketReady: Promise<void> | null = null;

// Lazily create the public bucket used for onboarding photo/voice uploads, so there's
// no manual dashboard step. Cached for the life of the process once it resolves.
export const ensureMediaBucket = (): Promise<void> => {
  if (!bucketReady) {
    bucketReady = (async () => {
      const { data } = await supabaseAdmin.storage.getBucket(MEDIA_BUCKET);
      if (!data) {
        const { error } = await supabaseAdmin.storage.createBucket(MEDIA_BUCKET, {
          public: true,
          fileSizeLimit: '10MB',
        });
        if (error) throw error;
      }
    })().catch((err) => {
      bucketReady = null; // allow retry on next call instead of caching a permanent failure
      throw err;
    });
  }
  return bucketReady;
};
