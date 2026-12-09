import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

/** Signed URLs (1 hour) for photos of posts the caller is already allowed to see. */
export async function signedPhotos(paths: Array<string | null | undefined>) {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  if (!list.length) return new Map<string, string>();
  const { data } = await createAdminClient().storage.from('lost-found').createSignedUrls(list, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]));
}
