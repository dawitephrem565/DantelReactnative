import { supabase } from '@/lib/supabaseClient';
import { Platform } from 'react-native';

let crashlytics: any = null;
if (Platform.OS !== 'web') {
  try {
    crashlytics = require('@react-native-firebase/crashlytics').default;
  } catch {}
}

/**
 * Lightweight event tracker.
 * - Always logs to Crashlytics (visible in the Firebase console, no new native dependency).
 * - Best-effort insert into the Supabase `app_events` table; failures are silently ignored.
 */
export function track(event: string, props?: Record<string, string | number | boolean | null>) {
  try {
    if (crashlytics) {
      crashlytics().log(`campus:${event}`);
      if (props) {
        const attrs: Record<string, string> = {};
        for (const [k, v] of Object.entries(props)) {
          attrs[k] = v === null || v === undefined ? '' : String(v);
        }
        crashlytics().setAttributes(attrs);
      }
    }
  } catch {}

  try {
    supabase
      .from('app_events')
      .insert([
        {
          event,
          props: props ?? {},
          platform: Platform.OS,
          created_at: new Date().toISOString(),
        },
      ])
      .then(() => {}, () => {});
  } catch {}
}
