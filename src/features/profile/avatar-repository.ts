import { AppError, looksLikeNetworkFailure } from '@/lib/errors';
import { supabase } from '@/lib/supabase/client';

/**
 * Profile photos. They live in a private bucket, each person's in a folder named
 * after them. Who may add, see or delete one is decided by the storage policies in
 * the database, not here.
 */
const bucket = 'avatars';

/** How long an address to a photo works. The app asks for a new one before it ends. */
export const avatarUrlLifetimeSeconds = 60 * 60;

function toStorageAppError(error: { message: string }): AppError {
  return new AppError(looksLikeNetworkFailure(error.message) ? 'network' : 'unknown', error);
}

function bytesFromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** A name nobody else has: when it was made, plus some random letters. */
function newFileName(): string {
  const random = crypto.getRandomValues(new Uint8Array(8));
  const suffix = Array.from(random, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${Date.now().toString(36)}-${suffix}.jpg`;
}

/** Stores a photo in the person's own folder and returns its path inside the bucket. */
export async function uploadAvatar(userId: string, base64: string): Promise<string> {
  const path = `${userId}/${newFileName()}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, bytesFromBase64(base64), { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) {
    throw toStorageAppError(error);
  }
  return path;
}

export async function removeAvatar(path: string): Promise<void> {
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    throw toStorageAppError(error);
  }
}

/** A temporary address for a photo the signed-in person is allowed to see. */
export async function getAvatarUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, avatarUrlLifetimeSeconds);
  if (error) {
    throw toStorageAppError(error);
  }
  return data.signedUrl;
}
