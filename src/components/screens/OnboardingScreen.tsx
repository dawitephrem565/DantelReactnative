import { useDantel } from '@/theme/useDantel';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { setPendingRedirect } from '@/lib/authGate';
import { setLens } from '@/lib/lens';
import { setOnboarded } from '@/lib/onboarding';
import { saveOnboardingPrefs } from '@/lib/onboardingPrefs';
import { commerceApi, commerceOrigin } from '@/lib/commerceApi';
import { goalApi, goalErrorCode } from '@/features/goal-challenge/api/client';
import type { GoalTier } from '@/features/goal-challenge/types';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SignInScreen from './SignInScreen';

const LOGO = require('../../../assets/images/dantel-logo.png');

type Step = 'splash' | 'login' | 'path' | 'reason' | 'target' | 'product' | 'post' | 'waiting';
type Path = 'reseller' | 'shop' | 'sell';

const REASONS = [
  { key: 'rent', label: 'House rent', icon: 'home-variant-outline' },
  { key: 'groceries', label: 'Groceries', icon: 'cart-outline' },
  { key: 'school', label: 'School fee', icon: 'school-outline' },
  { key: 'pocket', label: 'Pocket money', icon: 'wallet-outline' },
  { key: 'other', label: 'Something else', icon: 'plus' },
];

const TARGETS = [
  { key: '3000', amount: 3000, tier: 'Starter', sales: '~5 sales / week' },
  { key: '5000', amount: 5000, tier: 'Steady', sales: '~9 sales / week', popular: true },
  { key: '10000', amount: 10000, tier: 'Ambitious', sales: '~17 sales / week' },
];

type Prod = { id: string; name: string; earn: number; image: string | null };

// Persists the furthest step across the /(auth)/login navigation so the user
// resumes right after login (module-level = survives remount within the session).
let savedStep: Step = 'splash';

export default function OnboardingScreen() {
  const { c: theme, font } = useDantel();
  const { language, changeLanguage } = useLanguage();
  const { isSignedIn } = useAuth();

  const [step, setStep] = useState<Step>('splash');
  const [path, setPath] = useState<Path | null>(null);
  const [reason, setReason] = useState<string>('rent');
  const [target, setTarget] = useState<string>('5000');
  const [tiers, setTiers] = useState<GoalTier[]>([]);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [tiersError, setTiersError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [products, setProducts] = useState<Prod[]>([]);
  const [picked, setPicked] = useState<Prod | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selTier, setSelTier] = useState<{ id: string; name: string; monthly: number } | null>(null);

  // Splash stays up ~3s, then advances automatically (tap to skip).
  useEffect(() => {
    if (step !== 'splash') return;
    const t = setTimeout(() => setStep('path'), 3000);
    return () => clearTimeout(t);
  }, [step]);

  // Remember progress so returning from /(auth)/login resumes at the right step.
  useEffect(() => { savedStep = step; }, [step]);
  useEffect(() => {
    // On mount, if we were sent to login and came back, resume from savedStep.
    if (savedStep !== 'splash') setStep(savedStep);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Login is required before the "post is ready" page.
  useEffect(() => {
    if (step === 'login' && isSignedIn) setStep('post');
  }, [step, isSignedIn]);

  // Load the real goal-challenge tiers for the target step.
  useEffect(() => {
    if (step !== 'target') return;
    let cancelled = false;
    setTiersLoading(true);
    setTiersError(null);
    goalApi
      .listTiers()
      .then((p) => {
        if (cancelled) return;
        const list = p.tiers || [];
        setTiers(list);
        if (list.length === 0) setTiersError('No active goals are published yet. Create/activate them in /pro-admin/goals.');
      })
      .catch((e) => { if (!cancelled) setTiersError(`Could not load goals (${goalErrorCode(e)}).`); })
      .finally(() => { if (!cancelled) setTiersLoading(false); });
    return () => { cancelled = true; };
  }, [step]);

  useEffect(() => {
    if (step !== 'product') return;
    let cancelled = false;
    setLoadingProducts(true);
    // Public catalog (no auth) — works during pre-login onboarding.
    fetch(`${commerceOrigin}/mobileapi/newproductapi?page=0&limit=60&select=*&order=created_at.desc`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const all: Prod[] = (data?.selection_search_product || []).map((x: any) => ({
          id: String(x.id),
          name: x.product_name || 'Product',
          earn: Math.max(Number(x.affiliate?.affiliate_earns ?? 0), 100),
          image: x.product_image || null,
        })).filter((p: Prod) => p.id && p.id !== 'undefined');
        // pick 5 at random
        const shuffled = all.sort(() => Math.random() - 0.5).slice(0, 5);
        setProducts(shuffled);
        if (shuffled[0]) setPicked(shuffled[0]);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingProducts(false); });
    return () => { cancelled = true; };
  }, [step]);

  const finish = (p: Path) => {
    savedStep = 'splash';
    if (p === 'reseller') {
      const reasonLabel = REASONS.find((r) => r.key === reason)?.label || 'House rent';
      const tier = selTier ?? (() => {
        const t = tiers.find((x) => x.id === target) || tiers[0];
        if (!t) return null;
        const isWeek = t.period === 'week';
        return { id: t.id, name: t.name, monthly: isWeek ? Math.round((t.reward || 0) * 4) : Math.round(t.reward || 0) };
      })();
      saveOnboardingPrefs({
        reasonKey: reason,
        reasonLabel,
        tierId: tier?.id ?? null,
        tierName: tier?.name ?? null,
        monthlyTarget: tier?.monthly ?? 0,
      });
    }
    setOnboarded();
    setLens(p === 'reseller' ? 'earn' : p === 'sell' ? 'sell' : 'shop');
    if (p === 'reseller') router.replace('/reseller-market' as never);
    else if (p === 'sell') router.replace('/seller-shop' as never);
    else router.replace('/' as never);
  };

  const share = (channel: 'wa' | 'tg' | 'fb' | 'copy') => {
    const text = picked ? `${picked.name}. Pay when it arrives. Order here 👉 dantel.org` : 'Check this out on Dantel';
    const url = 'https://dantel.org';
    const map: Record<string, string> = {
      wa: `https://wa.me/?text=${encodeURIComponent(text)}`,
      tg: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
      fb: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    };
    if (channel === 'copy') {
      Clipboard.setStringAsync(text).catch(() => {});
      setStep('waiting');
      return;
    }
    Linking.openURL(map[channel]).catch(() => {});
    setStep('waiting');
  };

  const targetObj = TARGETS.find((t) => t.key === target) || TARGETS[1];
  const weekly = Math.round(Number(target) / 4);

  // ---- shared footer button ----
  const Footer = ({ label, onPress, disabled, variant = 'primary', sub }: { label: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'action'; sub?: ReactNode }) => (
    <View style={[styles.footer, { borderTopColor: theme.outlineVariant, backgroundColor: theme.background }]}>
      <TouchableOpacity
        style={[styles.continueBtn, { backgroundColor: variant === 'action' ? theme.action : theme.primary, opacity: disabled ? 0.5 : 1 }]}
        disabled={disabled}
        onPress={onPress}
      >
        <Text style={[styles.continueText, { color: theme.onPrimary, fontFamily: font.label }]}>{label}</Text>
      </TouchableOpacity>
      {sub}
    </View>
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      {/* ===== Splash ===== */}
      {step === 'splash' && (
        <Pressable style={styles.fullCenter} onPress={() => setStep('path')}>
          <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
          <Text style={[styles.splashWord, { color: theme.onSurface, fontFamily: font.headline }]}>Dantel</Text>
          <Text style={[styles.splashTag, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>Share. Sell. Get paid.</Text>
          <Text style={[styles.splashHint, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>Tap anywhere to begin</Text>
        </Pressable>
      )}

      {/* ===== Login ===== */}
      {/* ===== Login (required, reuses the shared SignInScreen) ===== */}
      {step === 'login' && <SignInScreen />}

      {/* ===== Choose a Path ===== */}
      {step === 'path' && (
        <>
          <View style={[styles.pathHeadBar, { backgroundColor: theme.background }]}>
            <View style={[styles.logoSmall, { backgroundColor: theme.primary }]}>
              <MaterialCommunityIcons name="account-group" size={16} color={theme.onPrimary} />
            </View>
            <Text style={[styles.brand, { color: theme.onSurface, fontFamily: font.headline }]}>Dantel</Text>
            <TouchableOpacity onPress={() => changeLanguage(language === 'eng' ? 'amha' : 'eng')} style={[styles.langPill, { backgroundColor: theme.surfaceContainer }]}>
              <Text style={{ color: theme.onSurface, fontSize: 12, fontWeight: '600', fontFamily: font.label }}>English | አማርኛ</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.pathCenter} keyboardShouldPersistTaps="handled">
            <Text style={[styles.h1Big, { color: theme.onSurface, fontFamily: font.headline }]}>What brings you here?</Text>
            <Text style={[styles.sub, { color: theme.onSurfaceVariant, fontFamily: font.body, marginBottom: 6 }]}>Pick one to start — you can switch anytime.</Text>

            {([
              { key: 'reseller', title: 'Be a reseller', desc: 'Earn commission by selling on Telegram.', note: 'No stock. No capital.', icon: 'send' },
              { key: 'shop', title: 'Be a shopper', desc: 'Order across Addis & pay on arrival', icon: 'shopping-outline' },
              { key: 'sell', title: 'Be a seller', desc: 'Let resellers sell your products for you', icon: 'storefront-outline' },
            ] as { key: Path; title: string; desc: string; note?: string; icon: string }[]).map((r) => {
              const active = path === r.key;
              return (
                <TouchableOpacity
                  key={r.key}
                  onPress={() => setPath(r.key)}
                  style={[styles.pathCard, { borderColor: active ? theme.secondary : theme.outlineVariant, backgroundColor: active ? theme.secondaryContainer : theme.surfaceContainerLowest }]}
                >
                  <View style={[styles.pathIcon, { backgroundColor: active ? theme.secondary : theme.surfaceContainer }]}>
                    <MaterialCommunityIcons name={r.icon as any} size={18} color={active ? theme.onSecondary : theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pathTitle, { color: theme.onSurface, fontFamily: font.title }]}>{r.title}</Text>
                    <Text style={[styles.pathDesc, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>{r.desc}{r.note ? ` ${r.note}` : ''}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <Footer
            label="Continue"
            disabled={!path}
            onPress={() => { if (!path) return; if (path === 'shop' || path === 'sell') finish(path); else setStep('reason'); }}
          />
        </>
      )}

      {/* ===== Reason (Step 1/3) ===== */}
      {step === 'reason' && (
        <>
          <ScrollView contentContainerStyle={styles.pad}>
            <StepHeader theme={theme} font={font} step={1} onBack={() => setStep('path')} />
            <View style={{ height: 40 }} />
            <Text style={[styles.h1Big, { color: theme.onSurface, fontFamily: font.headline }]}>What do you want{'\n'}the app to cover?</Text>
            <View style={{ height: 8 }} />
            {REASONS.map((r) => {
              const active = reason === r.key;
              return (
                <TouchableOpacity key={r.key} onPress={() => setReason(r.key)} style={[styles.optRow, { borderColor: active ? theme.secondary : theme.outlineVariant, backgroundColor: active ? theme.secondaryContainer : theme.surfaceContainerLowest }]}>
                  <View style={[styles.optIcon, { backgroundColor: active ? theme.secondary : theme.surfaceContainer }]}>
                    <MaterialCommunityIcons name={r.icon as any} size={18} color={active ? theme.onSecondary : theme.onSurfaceVariant} />
                  </View>
                  <Text style={[styles.optText, { color: theme.onSurface, fontFamily: font.title }]}>{r.label}</Text>
                  {active && <Ionicons name="checkmark-circle" size={22} color={theme.secondary} style={{ marginLeft: 'auto' }} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <Footer
            label="Continue"
            onPress={() => setStep('target')}
            sub={
              <TouchableOpacity onPress={() => finish('reseller')} style={{ alignSelf: 'center', marginTop: 10 }}>
                <Text style={{ color: theme.onSurfaceVariant, fontSize: 13, fontFamily: font.body }}>Skip for now</Text>
              </TouchableOpacity>
            }
          />
        </>
      )}

      {/* ===== Target (Step 2/3) ===== */}
      {step === 'target' && (
        <>
          <ScrollView contentContainerStyle={styles.pad}>
            <StepHeader theme={theme} font={font} step={2} onBack={() => setStep('reason')} />
            <Text style={[styles.h1Big, { color: theme.onSurface, fontFamily: font.headline, marginTop: 16 }]}>Choose your goal</Text>
            <Text style={[styles.sub, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>Monthly earning — built from your weekly sales commitment.</Text>
            {(() => {
              if (tiersLoading) return <View style={{ padding: 30, alignItems: 'center' }}><ActivityIndicator color={theme.primary} /></View>;
              if (!tiers.length) return <Text style={{ color: theme.onSurfaceVariant, marginTop: 16, fontFamily: font.body }}>{tiersError || 'No active goals yet.'}</Text>;
              const list = tiers.map((t) => {
                // reward_etb and target_sales are PER the tier's period.
                const reward = Math.round(t.reward || 0);
                const target = t.target || 0;
                const isWeek = t.period === 'week';
                const monthlyReward = isWeek ? reward * 4 : reward;
                const weeklyReward = isWeek ? reward : Math.round(reward / 4);
                const weeklySales = isWeek ? target : Math.round(target / 4);
                const perOrder = target > 0 ? Math.round(reward / target) : 0;
                return {
                  key: t.id, name: t.name, badge: t.badge || null,
                  reward: monthlyReward, weekly: weeklyReward,
                  ordersPerWeek: weeklySales > 0 ? weeklySales : 0, perOrder,
                };
              });
              const sel = list.find((x) => x.key === target) || list[0];
              return (
                <>
                  {list.map((t) => {
                    const active = sel?.key === t.key;
                    return (
                      <TouchableOpacity key={t.key} onPress={() => { setTarget(t.key); setSelTier({ id: t.key, name: t.name, monthly: t.reward }); }} style={[styles.targetCard, { borderColor: active ? theme.secondary : theme.outlineVariant, backgroundColor: active ? theme.secondary : theme.surfaceContainerLowest }]}>
                        <View style={{ flex: 1 }}>
                          <View style={styles.tierRow}>
                            <Text style={[styles.tierName, { color: active ? theme.onSecondary : theme.onSurface, fontFamily: font.title }]} numberOfLines={1}>{t.name}</Text>
                            {t.badge && <View style={[styles.popularBadge, { backgroundColor: active ? theme.onSecondary : theme.primaryContainer }]}><Text style={{ color: active ? theme.secondary : theme.primary, fontSize: 10, fontWeight: '800', fontFamily: font.label }}>{t.badge}</Text></View>}
                          </View>
                          <Text style={[styles.targetAmount, { color: active ? theme.onSecondary : theme.onSurface, fontFamily: font.headline }]}>Br {t.reward.toLocaleString()}<Text style={{ fontSize: 11, fontWeight: '400', fontFamily: font.body }}> /month</Text></Text>
                          <View style={styles.tierStats}>
                            <Text style={[styles.tierStat, { color: active ? theme.onSecondary : theme.onSurfaceVariant, fontFamily: font.body }]}>{t.ordersPerWeek} sales / week</Text>
                            <Text style={[styles.tierStat, { color: active ? theme.onSecondary : theme.secondary, fontFamily: font.body }]}>Br {t.weekly.toLocaleString()} / week</Text>
                          </View>
                        </View>
                        {active && <Ionicons name="checkmark-circle" size={22} color={theme.onSecondary} />}
                      </TouchableOpacity>
                    );
                  })}
                  {sel && (
                    <View style={[styles.planCard, { backgroundColor: theme.surfaceContainerLow, borderColor: theme.outlineVariant }]}>
                      <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>{sel.name} · your plan</Text>
                      <Text style={[styles.planBig, { color: theme.secondary, fontFamily: font.headline }]}>Br {sel.reward.toLocaleString()}<Text style={{ fontSize: 13, color: theme.onSurfaceVariant, fontFamily: font.body }}> /month</Text></Text>
                      <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>= Br {sel.weekly.toLocaleString()} × 4 weeks</Text>
                      <View style={styles.planGrid}>
                        <View style={styles.planCell}><Text style={[styles.planCellVal, { color: theme.onSurface, fontFamily: font.title }]}>{sel.ordersPerWeek > 0 ? `${sel.ordersPerWeek}` : '—'}</Text><Text style={[styles.planCellLabel, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>sales to commit / week</Text></View>
                        <View style={styles.planCell}><Text style={[styles.planCellVal, { color: theme.secondary, fontFamily: font.title }]}>Br {sel.weekly.toLocaleString()}</Text><Text style={[styles.planCellLabel, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>you earn / week</Text></View>
                      </View>
                      <View style={[styles.planNote, { backgroundColor: theme.tertiaryContainer }]}>
                        <MaterialCommunityIcons name="lightbulb-outline" size={15} color={theme.tertiary} />
                        <Text style={[styles.planNoteText, { color: theme.tertiary }]}>Hit {sel.ordersPerWeek} sales every week to earn Br {sel.weekly.toLocaleString()}/week — that's Br {sel.reward.toLocaleString()} a month.</Text>
                      </View>
                    </View>
                  )}
                </>
              );
            })()}
          </ScrollView>
          <Footer label="Start" onPress={() => setStep('product')} />
        </>
      )}

      {/* ===== First Product (Step 3/3) ===== */}
      {step === 'product' && (
        <>
          <ScrollView contentContainerStyle={styles.pad}>
            <StepHeader theme={theme} font={font} step={3} onBack={() => setStep('target')} />
            <Text style={[styles.h1Big, { color: theme.onSurface, fontFamily: font.headline, marginTop: 16 }]}>Let's earn your{'\n'}first commission</Text>
            <Text style={[styles.sub, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>Which of these would your friends buy?</Text>
            {loadingProducts ? (
              <View style={{ padding: 30, alignItems: 'center' }}><ActivityIndicator color={theme.primary} /></View>
            ) : products.length === 0 ? (
              <Text style={{ color: theme.onSurfaceVariant, marginTop: 20, fontFamily: font.body }}>No products available right now.</Text>
            ) : (
              products.map((p) => {
                const active = picked?.id === p.id;
                return (
                  <TouchableOpacity key={p.id} onPress={() => setPicked(p)} style={[styles.prodRow, { borderColor: active ? theme.secondary : theme.outlineVariant, backgroundColor: active ? theme.secondaryContainer : theme.surfaceContainerLowest }]}>
                    {p.image ? <Image source={{ uri: p.image }} style={styles.prodThumb} /> : <View style={[styles.prodThumb, { backgroundColor: theme.surfaceContainerHigh }]} />}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.prodName, { color: theme.onSurface, fontFamily: font.title }]} numberOfLines={1}>{p.name}</Text>
                      <Text style={{ color: theme.secondary, fontSize: 12, fontWeight: '600', fontFamily: font.body }}>You earn Br {p.earn.toLocaleString()}</Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={22} color={theme.secondary} />}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
          <Footer label="Choose this one" disabled={!picked} onPress={() => setStep('login')} />
        </>
      )}

      {/* ===== First Post ===== */}
      {step === 'post' && (
        <>
          <ScrollView contentContainerStyle={styles.pad}>
            <View style={styles.postHead}>
              <TouchableOpacity onPress={() => setStep('product')} style={[styles.backCircle, { borderColor: theme.outlineVariant }]}>
                <Ionicons name="chevron-back" size={18} color={theme.onSurface} />
              </TouchableOpacity>
              <View style={[styles.earnTopBadge, { backgroundColor: theme.secondaryContainer }]}>
                <Text style={{ color: theme.secondary, fontSize: 12, fontWeight: '700', fontFamily: font.label }}>Earn Br {picked?.earn.toLocaleString() || 0}</Text>
              </View>
            </View>
            <Text style={[styles.h1Big, { color: theme.onSurface, fontFamily: font.headline, marginTop: 12 }]}>Your post is ready</Text>
            <View style={[styles.previewCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]}>
              {picked?.image ? <Image source={{ uri: picked.image }} style={styles.previewImg} /> : <View style={[styles.previewImg, { backgroundColor: theme.surfaceContainerLow }]} />}
              <View style={{ padding: 12, gap: 6 }}>
                <Text style={{ color: theme.onSurfaceVariant, fontSize: 11, fontFamily: font.body }}>Caption ready to share</Text>
                <Text style={{ color: theme.onSurface, fontSize: 13, fontFamily: font.body }}>{picked?.name}. Pay when it arrives. Order here 👈</Text>
                <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>You earn <Text style={{ color: theme.secondary, fontWeight: '700' }}>Br {picked?.earn.toLocaleString()}</Text> when it is delivered.</Text>
              </View>
            </View>
            <Text style={[styles.shareLabel, { color: theme.onSurface, fontFamily: font.title }]}>Where will you sell this?</Text>
            <View style={styles.shareGrid}>
              {([
                { key: 'wa', label: 'WhatsApp', icon: 'whatsapp', color: '#25D366' },
                { key: 'tg', label: 'Telegram', icon: 'send', color: theme.primary },
                { key: 'fb', label: 'Facebook', icon: 'facebook', color: '#1877F2' },
                { key: 'copy', label: 'Copy link', icon: 'content-copy', color: theme.primary },
              ] as { key: 'wa' | 'tg' | 'fb' | 'copy'; label: string; icon: string; color: string }[]).map((s) => (
                <TouchableOpacity key={s.key} onPress={() => share(s.key)} style={[styles.shareBtn, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]}>
                  <MaterialCommunityIcons name={s.icon as any} size={18} color={s.color} />
                  <Text style={{ color: theme.onSurface, fontSize: 12.5, fontWeight: '600', fontFamily: font.label }}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ color: theme.onSurfaceVariant, fontSize: 11, marginTop: 10, fontFamily: font.body }}>No Telegram setup needed. You can connect a channel later in Me.</Text>
          </ScrollView>
          <Footer label="Go to Home" onPress={() => finish('reseller')} />
        </>
      )}

      {/* ===== Order Waiting (6b) ===== */}
      {step === 'waiting' && (
        <>
          <ScrollView contentContainerStyle={styles.pad}>
            <View style={styles.waitingTop}>
              <View style={[styles.waitBadge, { backgroundColor: theme.tertiaryContainer }]}>
                <Text style={{ color: theme.tertiary, fontSize: 11, fontWeight: '700', fontFamily: font.label }}>Order waiting</Text>
              </View>
            </View>
            <View style={[styles.bigCheck, { backgroundColor: theme.secondaryContainer }]}>
              <Ionicons name="checkmark" size={30} color={theme.secondary} />
            </View>
            <Text style={[styles.h1Center, { color: theme.onSurface, fontFamily: font.headline }]}>Congratulations!{`\n`}You're here to start</Text>
            <Text style={[styles.subCenter, { color: theme.onSurfaceVariant, fontFamily: font.body }]}>Your post is shared and your order is waiting. When an order comes in, you'll see it on your Orders page—check there anytime.</Text>

            <View style={[styles.waitSummary, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]}>
              {picked?.image ? <Image source={{ uri: picked.image }} style={styles.prodThumb} /> : <View style={[styles.prodThumb, { backgroundColor: theme.surfaceContainerHigh }]} />}
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.onSurface, fontWeight: '700', fontSize: 13.5, fontFamily: font.title }}>{picked?.name}</Text>
                <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>Br {(picked ? picked.earn + 1575 : 1725).toLocaleString()} · Pay on arrival</Text>
                <Text style={{ color: theme.secondary, fontSize: 12, fontWeight: '700', fontFamily: font.body }}>Earn Br {picked?.earn.toLocaleString()} on delivery</Text>
              </View>
              <View style={[styles.pendingTag, { backgroundColor: theme.tertiaryContainer }]}><Text style={{ color: theme.tertiary, fontSize: 11, fontWeight: '700', fontFamily: font.label }}>Waiting</Text></View>
            </View>

            <View style={[styles.stepsCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]}>
              <View style={styles.stepItem}><View style={[styles.stepNum, { backgroundColor: theme.primaryContainer }]}><Text style={{ color: theme.primary, fontWeight: '800', fontFamily: font.label }}>1</Text></View><Text style={{ color: theme.onSurface, fontSize: 12.5, flex: 1, fontFamily: font.body }}>Your friend taps your link and places an order</Text></View>
              <View style={styles.stepItem}><View style={[styles.stepNum, { backgroundColor: theme.primaryContainer }]}><Text style={{ color: theme.primary, fontWeight: '800', fontFamily: font.label }}>2</Text></View><Text style={{ color: theme.onSurface, fontSize: 12.5, flex: 1, fontFamily: font.body }}>Check the Orders page to track delivery & bank payout</Text></View>
            </View>
          </ScrollView>
          <Footer
            label="Check Orders page"
            onPress={() => { setOnboarded(); setLens('earn'); router.replace('/my-money' as never); }}
            sub={
              <TouchableOpacity onPress={() => finish('reseller')} style={{ alignSelf: 'center', marginTop: 10 }}>
                <Text style={{ color: theme.onSurfaceVariant, fontSize: 13, fontFamily: font.body }}>Go to Home</Text>
              </TouchableOpacity>
            }
          />
        </>
      )}
    </SafeAreaView>
  );
}

function StepHeader({ theme, font, step, onBack }: { theme: any; font: any; step: number; onBack: () => void }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TouchableOpacity onPress={onBack} style={[styles.backCircle, { borderColor: theme.outlineVariant }]}>
          <Ionicons name="chevron-back" size={18} color={theme.onSurface} />
        </TouchableOpacity>
        <Text style={{ color: theme.onSurfaceVariant, fontSize: 12, fontFamily: font.body }}>Step {step} of 3</Text>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: theme.surfaceContainerHigh }]}>
        <View style={[styles.progressFill, { backgroundColor: theme.secondary, width: `${(step / 3) * 100}%` as any }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fullCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  fullCenterPad: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  pad: { padding: 20, paddingBottom: 24 },
  logoImg: { width: 84, height: 84 },
  loginWrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, paddingVertical: 40 },
  loginCard: { width: '100%', borderRadius: 14, borderWidth: 1, padding: 16, marginTop: 20 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 11, letterSpacing: 0.5 },
  emailLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  emailInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: 'DMSans_400Regular', marginBottom: 12 },
  legal: { fontSize: 12, textAlign: 'center', marginTop: 16, lineHeight: 18, maxWidth: 320 },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1 },
  logoMark: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  logoSmall: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  splashWord: { fontSize: 26, fontWeight: '800', marginTop: 16 },
  splashTag: { fontSize: 14, marginTop: 4 },
  splashHint: { fontSize: 12, marginTop: 40, opacity: 0.7 },
  brand: { fontSize: 15, fontWeight: '800', marginLeft: 8 },
  langPill: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  h1: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  h1Big: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  h1Center: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 12 },
  sub: { fontSize: 13, marginTop: 4 },
  subCenter: { fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  pathHead: { flexDirection: 'row', alignItems: 'center' },
  pathHeadBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  pathCenter: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 6 },
  pathCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 12 },
  pathIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pathTitle: { fontSize: 15, fontWeight: '700' },
  pathDesc: { fontSize: 12, marginTop: 2 },
  socialBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 10, borderWidth: 1, width: '100%', marginTop: 8 },
  socialText: { fontSize: 14, fontWeight: '600' },
  continueBtn: { height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  continueText: { fontSize: 15, fontWeight: '700' },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 12 },
  optIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  optText: { fontSize: 15, fontWeight: '600' },
  targetCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 12 },
  targetAmount: { fontSize: 16, fontWeight: '800' },
  targetPer: { fontSize: 11 },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tierName: { fontSize: 14, fontWeight: '700' },
  popularBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  targetSales: { fontSize: 11, marginTop: 2 },
  tierStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tierStat: { fontSize: 11, fontWeight: '600', overflow: 'hidden', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  planCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 16, gap: 2 },
  planAmount: { fontSize: 22, fontWeight: '800', marginVertical: 2 },
  planBig: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  planGrid: { flexDirection: 'row', gap: 10, marginTop: 10 },
  planCell: { flex: 1, gap: 2 },
  planCellVal: { fontSize: 15, fontWeight: '800' },
  planCellLabel: { fontSize: 11 },
  planNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 8, padding: 10, marginTop: 12 },
  planNoteText: { flex: 1, fontSize: 11.5, lineHeight: 16, fontFamily: 'DMSans_500Medium' },
  prodRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12 },
  prodThumb: { width: 48, height: 48, borderRadius: 8 },
  prodName: { fontSize: 14, fontWeight: '700' },
  postHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backCircle: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  earnTopBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  previewCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginTop: 12 },
  previewImg: { width: '100%', aspectRatio: 4 / 3 },
  shareLabel: { fontSize: 14, fontWeight: '700', marginTop: 16 },
  shareGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  shareBtn: { width: '47%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 10, borderWidth: 1 },
  progressTrack: { height: 6, borderRadius: 3, marginTop: 14, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  waitingTop: { alignItems: 'flex-end' },
  waitBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  bigCheck: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 16 },
  waitSummary: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 18 },
  pendingTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  stepsCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 14, gap: 12 },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
