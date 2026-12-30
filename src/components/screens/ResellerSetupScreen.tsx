import { useDantel } from '@/theme/useDantel';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { goalApi, goalErrorCode } from '@/features/goal-challenge/api/client';
import type { GoalTier } from '@/features/goal-challenge/types';
import { saveOnboardingPrefs } from '@/lib/onboardingPrefs';

const REASONS = [
  { key: 'rent', label: 'House rent', sub: 'Monthly rent & utilities', icon: 'home-variant-outline' },
  { key: 'groceries', label: 'Groceries', sub: 'Food & household essentials', icon: 'cart-outline' },
  { key: 'school', label: 'School fee', sub: 'Tuition, books & supplies', icon: 'school-outline' },
  { key: 'pocket', label: 'Pocket money', sub: 'Daily spending & personal needs', icon: 'wallet-outline' },
  { key: 'other', label: 'Something else', sub: 'Savings, bills, or custom target', icon: 'plus' },
];

const FALLBACK = [
  { id: 'starter', name: 'Starter', reward: 1200, target: 20, period: 'month', badge: null },
  { id: 'steady', name: 'Steady', reward: 4800, target: 60, period: 'month', badge: 'Popular' },
  { id: 'ambitious', name: 'Ambitious', reward: 10000, target: 120, period: 'month', badge: null },
] as unknown as GoalTier[];

export default function ResellerSetupScreen() {
  const insets = useSafeAreaInsets();
  const { c: theme, font } = useDantel();
  const [step, setStep] = useState<'reason' | 'target'>('reason');
  const [reasonKey, setReasonKey] = useState('rent');
  const [tiers, setTiers] = useState<GoalTier[]>([]);
  const [tierId, setTierId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'target') return;
    let cancelled = false;
    setLoading(true);
    goalApi.listTiers()
      .then((p) => { if (!cancelled) setTiers((p.tiers && p.tiers.length) ? p.tiers : FALLBACK); })
      .catch((e) => { if (!cancelled) { setTiers(FALLBACK); setError(goalErrorCode(e)); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [step]);

  const reasonLabel = REASONS.find((r) => r.key === reasonKey)?.label || 'House rent';

  const list = tiers.map((t) => {
    const reward = Math.round(t.reward || 0);
    const target = t.target || 0;
    const isWeek = t.period === 'week';
    return {
      id: t.id, name: t.name, badge: t.badge || null,
      monthly: isWeek ? reward * 4 : reward,
      weekly: isWeek ? reward : Math.round(reward / 4),
      salesPerWeek: isWeek ? target : Math.round(target / 4),
    };
  });
  const sel = list.find((x) => x.id === tierId) || list[0];

  // Persist the selection (reason + tier) to pro_goal_profiles as soon as both are known.
  useEffect(() => {
    if (step !== 'target' || !sel) return;
    saveOnboardingPrefs({ reasonKey, reasonLabel, tierId: sel.id, tierName: sel.name, monthlyTarget: sel.monthly }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, tierId, tiers.length, reasonKey]);

  const done = () => {
    if (!sel) return;
    saveOnboardingPrefs({ reasonKey, reasonLabel, tierId: sel.id, tierName: sel.name, monthlyTarget: sel.monthly });
    router.back();
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { backgroundColor: theme.surfaceContainerLowest, borderBottomColor: theme.outlineVariant }]}>
        <TouchableOpacity onPress={() => (step === 'target' ? setStep('reason') : router.back())} style={[styles.backBtn, { borderColor: theme.outlineVariant }]}>
          <Ionicons name="chevron-back" size={20} color={theme.onSurface} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.onSurface }]}>Earning goal</Text>
        {step === 'target' && <View style={[styles.headBadge, { backgroundColor: theme.secondaryContainer }]}><Text style={{ color: theme.secondary, fontSize: 11, fontWeight: '700', fontFamily: font.label }}>{reasonLabel}</Text></View>}
      </View>

      {step === 'reason' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.h1, { color: theme.onSurface }]}>What do you want to cover{'\n'}through this earning?</Text>
          <Text style={[styles.sub, { color: theme.onSurfaceVariant }]}>Pick your main goal so we can track your progress on the home screen.</Text>
          {REASONS.map((r) => {
            const active = reasonKey === r.key;
            return (
              <TouchableOpacity key={r.key} onPress={() => setReasonKey(r.key)} style={[styles.optRow, { borderColor: active ? theme.secondary : theme.outlineVariant, backgroundColor: active ? theme.secondaryContainer : theme.surfaceContainerLowest }]}>
                <View style={[styles.optIcon, { backgroundColor: active ? theme.secondary : theme.surfaceContainer }]}>
                  <MaterialCommunityIcons name={r.icon as any} size={18} color={active ? theme.onSecondary : theme.onSurfaceVariant} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optTitle, { color: theme.onSurface }]}>{r.label}</Text>
                  <Text style={[styles.optSub, { color: theme.onSurfaceVariant }]}>{r.sub}</Text>
                </View>
                {active && <Ionicons name="checkmark-circle" size={22} color={theme.secondary} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.h1, { color: theme.onSurface }]}>Your {reasonLabel.toLowerCase()} target{'\n'}each month</Text>
          <Text style={[styles.sub, { color: theme.onSurfaceVariant }]}>Tap an amount to see your weekly duty.</Text>
          {loading ? (
            <View style={{ padding: 30, alignItems: 'center' }}><ActivityIndicator color={theme.primary} /></View>
          ) : (
            list.map((t) => {
              const active = sel?.id === t.id;
              return (
                <TouchableOpacity key={t.id} onPress={() => setTierId(t.id)} style={[styles.targetCard, { borderColor: active ? theme.secondary : theme.outlineVariant, backgroundColor: active ? theme.secondary : theme.surfaceContainerLowest }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.targetMonthly, { color: active ? theme.onSecondary : theme.onSurface }]}>{t.monthly ? `Br ${t.monthly.toLocaleString()}` : '—'}</Text>
                    <Text style={[styles.targetMonthlySub, { color: active ? theme.onSecondary : theme.onSurfaceVariant }]}>per month</Text>
                  </View>
                  <View style={{ flex: 1.4 }}>
                    <View style={styles.tierRow}>
                      <Text style={[styles.tierName, { color: active ? theme.onSecondary : theme.onSurface }]}>{t.name}</Text>
                      {t.badge && <View style={[styles.popularBadge, { backgroundColor: active ? theme.onSecondary : theme.primaryContainer }]}><Text style={{ color: active ? theme.secondary : theme.primary, fontSize: 10, fontWeight: '800', fontFamily: font.label }}>{t.badge}</Text></View>}
                    </View>
                    <Text style={[styles.targetSales, { color: active ? theme.onSecondary : theme.onSurfaceVariant }]}>~{t.salesPerWeek} sales / week</Text>
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={22} color={theme.onSecondary} />}
                </TouchableOpacity>
              );
            })
          )}
          {sel && (
            <View style={[styles.dutyCard, { backgroundColor: theme.surfaceContainerLow, borderColor: theme.outlineVariant }]}>
              <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>Your weekly duty</Text>
              <Text style={[styles.dutyAmount, { color: theme.secondary }]}>Br {sel.weekly.toLocaleString()} a week</Text>
              <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>Sell about {sel.salesPerWeek} products a week</Text>
            </View>
          )}
          {error && <Text style={{ color: theme.error, fontSize: 12, fontFamily: font.body }}>Using sample goals ({error}).</Text>}
        </ScrollView>
      )}

      <View style={[styles.footer, { borderTopColor: theme.outlineVariant, backgroundColor: theme.background }]}>
        <TouchableOpacity
          style={[styles.cta, { backgroundColor: theme.action }]}
          onPress={() => (step === 'reason' ? setStep('target') : done())}
        >
          <Text style={[styles.ctaText, { color: theme.onAction }]}>{step === 'reason' ? 'Continue' : 'Done'}</Text>
        </TouchableOpacity>
      </View>
      <View style={{ height: insets.bottom }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  backBtn: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '700', flex: 1, textAlign: 'center', marginRight: 36 },
  headBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  content: { padding: 20, gap: 6 },
  h1: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  sub: { fontSize: 13, marginTop: 4, marginBottom: 12 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 10 },
  optIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  optTitle: { fontSize: 14.5, fontWeight: '700' },
  optSub: { fontSize: 12, marginTop: 1 },
  targetCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 12 },
  targetMonthly: { fontSize: 16, fontWeight: '800' },
  targetMonthlySub: { fontSize: 11 },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tierName: { fontSize: 14, fontWeight: '700' },
  popularBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  targetSales: { fontSize: 11, marginTop: 2 },
  dutyCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 16, gap: 2 },
  dutyAmount: { fontSize: 22, fontWeight: '800', marginVertical: 2 },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1 },
  cta: { height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 15, fontWeight: '700' },
});
