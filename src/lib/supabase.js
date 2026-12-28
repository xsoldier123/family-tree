import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
// Support both the legacy anon key name and Supabase's newer publishable key name
const rawAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

const PLACEHOLDER_URLS = ['https://your-project.supabase.co', 'http://your-project.supabase.co'];
const PLACEHOLDER_KEYS = ['your-anon-key'];

function validateSupabaseConfig(url, key) {
  if (!url || !key) {
    return 'Supabase environment variables are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) in your .env file, then restart Vite.';
  }

  if (PLACEHOLDER_URLS.includes(url.replace(/\/+$/, '')) || PLACEHOLDER_KEYS.includes(key)) {
    return 'Supabase is still using placeholder credentials. Update .env with your real Supabase project URL and anon key.';
  }

  if (url.includes('/rest/v1')) {
    return 'VITE_SUPABASE_URL must end with .supabase.co — remove /rest/v1/ or any trailing path.';
  }

  try {
    const parsed = new URL(url);
    if (!parsed.protocol.startsWith('http')) {
      return 'VITE_SUPABASE_URL must start with https://.';
    }
    if (parsed.pathname && parsed.pathname !== '/') {
      return 'VITE_SUPABASE_URL must not contain a path (it should look like https://your-project-ref.supabase.co).';
    }
  } catch {
    return 'VITE_SUPABASE_URL is not a valid URL. Expected format: https://your-project-ref.supabase.co';
  }

  return null;
}

export const supabaseConfigError = validateSupabaseConfig(rawUrl, rawAnonKey);
export const isSupabaseConfigured = !supabaseConfigError;

// Strip trailing slashes so valid URLs never accidentally produce double slashes
const normalizedUrl = isSupabaseConfigured
  ? rawUrl.replace(/\/+$/, '')
  : 'https://placeholder.supabase.co';

const normalizedKey = isSupabaseConfigured ? rawAnonKey : 'placeholder-anon-key';

export const supabase = createClient(normalizedUrl, normalizedKey);

export const PHOTOS_BUCKET = 'photos';
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Upload a profile photo to the public "photos" Supabase Storage bucket.
 * Returns the public URL string.
 */
export async function uploadPersonPhoto(file) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  if (!file) {
    throw new Error('No file selected for upload.');
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const extension = (file.name.split('.').pop() || 'jpg')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'jpg';

  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const filePath = `avatars/${uniqueId}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Photo uploaded, but its public URL could not be retrieved.');
  }

  return data.publicUrl;
}

/**
 * Best-effort removal of a previously uploaded photo from the "photos" bucket.
 * Only attempts deletion for URLs belonging to this bucket.
 */
export async function removePersonPhotoByUrl(photoUrl) {
  if (!isSupabaseConfigured || !photoUrl) {
    return;
  }

  const marker = `/storage/v1/object/public/${PHOTOS_BUCKET}/`;
  const markerIndex = photoUrl.indexOf(marker);
  if (markerIndex === -1) {
    return;
  }

  const objectPath = decodeURIComponent(photoUrl.slice(markerIndex + marker.length));
  if (!objectPath) {
    return;
  }

  await supabase.storage.from(PHOTOS_BUCKET).remove([objectPath]);
}
