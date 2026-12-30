import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabaseClient';

// Persists a reseller's Goal Challenge selection (reason + tier + monthly target).
// Primary store: pro_goal_profiles (authenticated Supabase). Fallback: AsyncStorage.
// IMPORTANT: if the table doesn't exist yet (migration 026 not applied), we detect it
// ONCE and skip all DB calls afterward so the app never red-screens.

export type OnboardingPrefs = {
  reasonKey: string;
  reasonLabel: string;
  tierId: string | null;
  tierName: string | null;
  monthlyTarget: number;
};

const KEY = '@dantel_onboarding_prefs';
let cache: OnboardingPrefs | null = null;
let tableUnavailable = false; // set true once we see "does not exist"

function isMissingTable(err: unknown): boolean {
  const msg = String((err as any)?.message || (err as any)?.code || err || '');
  return /does not exist|relation .* pro_goal_profiles|42P01|PGRST205/i.test(msg);
}

async function currentUid(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getUser();
    return data?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function saveOnboardingPrefs(p: OnboardingPrefs): Promise<void> {
  cache = p;
  try { await AsyncStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
  if (tableUnavailable) return;
  try {
    const uid = await currentUid();
    if (!uid) return;
    const { error } = await supabase.from('pro_goal_profiles').upsert(
      {
        user_id: uid,
        reason_key: p.reasonKey,
        reason_label: p.reasonLabel,
        tier_id: p.tierId,
        tier_name: p.tierName,
        monthly_target: p.monthlyTarget,
        source: 'onboarding',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) {
      if (isMissingTable(error)) tableUnavailable = true;
      console.warn('[onboardingPrefs] upsert skipped:', error.message);
    }
  } catch (e) {
    if (isMissingTable(e)) tableUnavailable = true;
    console.warn('[onboardingPrefs] upsert threw (ignored)', e);
  }
}

export async function loadOnboardingPrefs(): Promise<OnboardingPrefs | null> {
  if (!tableUnavailable) {
    try {
      const uid = await currentUid();
      if (uid) {
        const { data, error } = await supabase
          .from('pro_goal_profiles')
          .select('reason_key, reason_label, tier_id, tier_name, monthly_target')
          .eq('user_id', uid)
          .maybeSingle();
        if (error && isMissingTable(error)) tableUnavailable = true;
        if (!error && data) {
          const p: OnboardingPrefs = {
            reasonKey: data.reason_key ?? '',
            reasonLabel: data.reason_label ?? 'House rent',
            tierId: data.tier_id ?? null,
            tierName: data.tier_name ?? null,
            monthlyTarget: Number(data.monthly_target || 0),
          };
          cache = p;
          AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {});
          return p;
        }
      }
    } catch (e) {
      if (isMissingTable(e)) tableUnavailable = true;
      console.warn('[onboardingPrefs] load skipped', e);
    }
  }
  // Fallback to local cache.
  if (cache) return cache;
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v) { cache = JSON.parse(v) as OnboardingPrefs; return cache; }
  } catch { /* ignore */ }
  return null;
}
