import { supabase } from '@/lib/supabaseClient';
import { IS_PREVIEW } from '../config';

/**
 * One broadcast channel per user, opened by the focused screen and closed on
 * blur/background. The server publishes on the cycle; we only invalidate.
 */
export function subscribeToProgress(userId: string | null | undefined, onChange: () => void): () => void {
  if (IS_PREVIEW || !userId) return () => undefined;

  const channel = supabase
    .channel(`goal-challenge:${userId}`, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'progress' }, onChange)
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
