import { Shapes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { commerceOrigin } from '@/lib/commerceApi';
import { supabase } from '@/lib/supabaseClient';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { AntDesign, FontAwesome, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

const TG_RETURN_URL = 'dantel://auth/telegram';

const TG_ERRORS: Record<string, string> = {
  telegram_not_configured: 'Telegram login is not set up yet. Please use another sign in method.',
  invalid_signature: 'Telegram could not verify this login. Please try again.',
  auth_expired: 'This Telegram login expired. Please try again.',
  session_unavailable: 'Could not start a session. Please try again.',
  telegram_unavailable: 'Telegram is not responding right now. Please try again.',
  access_denied: 'You cancelled the Telegram sign in.',
  invalid_state: 'The Telegram login window expired. Please try again.',
  rate_limited: 'Too many attempts. Please wait a minute and try again.',
  network: 'Could not reach Dantel. Check your connection and try again.',
};

export default function SignInScreen() {
  const authContext = useAuth();
  const signIn = authContext?.signIn;
  const signInWithGoogle = authContext?.signInWithGoogle;
  const signInWithApple = authContext?.signInWithApple;
  const signInWithTelegramSession = authContext?.signInWithTelegramSession;
  const loading = !!authContext?.loading;

  const theme = useTheme();
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [tgBusy, setTgBusy] = useState(false);
  const [tgError, setTgError] = useState<string | null>(null);
  const tgWebContainerRef = useRef<HTMLDivElement | null>(null);
  const tgScriptLoaded = useRef(false);

  // Phone-first (image design) + email/telegram fallback.
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [showEmail, setShowEmail] = useState(false);

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    return digits.startsWith('251') ? `+${digits}` : `+251${digits.replace(/^0/, '')}`;
  };

  const exchangeTelegramCode = useCallback(
    async (payload: Record<string, unknown>) => {
      setTgBusy(true);
      setTgError(null);
      try {
        const res = await fetch(`${commerceOrigin}/api/auth/telegram/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok || result.error) {
          throw new Error(TG_ERRORS[result.error] || `Verification failed (${res.status})`);
        }
        if (typeof signInWithTelegramSession === 'function') {
          await signInWithTelegramSession(result.access_token, result.refresh_token, result.user);
        }
      } catch (err: any) {
        setTgError(err?.message || TG_ERRORS.telegram_unavailable);
      } finally {
        setTgBusy(false);
      }
    },
    [signInWithTelegramSession],
  );

  const handleTelegramPress = useCallback(async () => {
    if (Platform.OS === 'web') return;
    setTgError(null);
    setTgBusy(true);
    try {
      const res = await fetch(`${commerceOrigin}/api/auth/telegram/start`);
      const start = await res.json().catch(() => ({}));
      if (!res.ok || !start?.url) {
        throw new Error(TG_ERRORS[start?.error] || TG_ERRORS.network);
      }
      const step = await WebBrowser.openAuthSessionAsync(start.url, TG_RETURN_URL);
      if (step.type !== 'success' || !step.url) {
        setTgBusy(false);
        return;
      }
      const queryStart = step.url.indexOf('?');
      const query = queryStart >= 0 ? step.url.slice(queryStart + 1) : '';
      const readParam = (name: string) => {
        for (const pair of query.split('&')) {
          const [key, value = ''] = pair.split('=');
          if (decodeURIComponent(key) === name) return decodeURIComponent(value.replace(/\+/g, ' '));
        }
        return null;
      };
      const code = readParam('code');
      const error = readParam('error');
      if (error) throw new Error(TG_ERRORS[error] || TG_ERRORS.telegram_unavailable);
      if (!code) throw new Error('Telegram did not return a login code. Please try again.');
      await exchangeTelegramCode({ code });
    } catch (err: any) {
      setTgError(err?.message || TG_ERRORS.network);
      setTgBusy(false);
    }
  }, [exchangeTelegramCode]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    (window as any).__dantelTelegramAuth = (user: any) => { exchangeTelegramCode(user); };
    return () => { delete (window as any).__dantelTelegramAuth; };
  }, [exchangeTelegramCode]);

  useEffect(() => {
    if (Platform.OS !== 'web' || tgScriptLoaded.current) return;
    const container = tgWebContainerRef.current;
    if (!container) return;
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', 'dantelauthbot');
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '12');
    script.setAttribute('data-onauth', '__dantelTelegramAuth(user)');
    script.setAttribute('data-request-access', 'write');
    script.async = true;
    container.appendChild(script);
    tgScriptLoaded.current = true;
  }, []);

  const handleSignIn = async () => {
    if (!email || !password) { alert('Please fill in all fields'); return; }
    try { if (typeof signIn === 'function') await signIn(email, password); }
    catch (error: any) { alert(error.message || 'Failed to sign in'); }
  };

  const sendOtp = async () => {
    const full = normalizePhone(phone);
    if (!/^\+251[79]\d{8}$/.test(full)) { setAuthErr('Enter a valid Ethiopian number (09… or 07…).'); return; }
    setAuthErr(null); setPhoneBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: full });
      if (error) throw error;
      setOtpSent(true);
    } catch (e: any) {
      setAuthErr(e?.message || 'Phone sign-in isn’t available here. Use Google, Apple, or email.');
    } finally { setPhoneBusy(false); }
  };

  const verifyOtp = async () => {
    if (!otp) { setAuthErr('Enter the code we sent.'); return; }
    setAuthErr(null); setPhoneBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: normalizePhone(phone), token: otp, type: 'sms' });
      if (error) throw error;
    } catch (e: any) {
      setAuthErr(e?.message || 'Invalid or expired code.');
    } finally { setPhoneBusy(false); }
  };

  const busy = loading || tgBusy;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.root, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.hero}>
            <View style={styles.mark}>
              <Image source={require('@/assets/images/android_adaptive_foreground_production/screen.png')} style={styles.markImage} resizeMode="contain" />
            </View>
          </View>

          <Text style={[styles.title, { color: theme.onBackground }]}>Sign in to Dantel</Text>
          <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>Earn, shop, or sell across Addis Ababa.</Text>

          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
            {!otpSent ? (
              <>
                <Text style={[styles.fieldLabel, { color: theme.onSurface }]}>Phone number</Text>
                <View style={[styles.phoneRow, { backgroundColor: theme.surfaceVariant, borderColor: theme.outlineVariant }]}>
                  <Text style={[styles.phonePrefix, { color: theme.onSurface }]}>+251</Text>
                  <View style={[styles.phoneDivider, { backgroundColor: theme.outlineVariant }]} />
                  <TextInput
                    style={[styles.input, { color: theme.onSurface }]}
                    placeholder="912 441 820"
                    placeholderTextColor={theme.onSurfaceVariant}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    editable={!busy && !phoneBusy}
                  />
                </View>
                <TouchableOpacity onPress={sendOtp} activeOpacity={0.85} disabled={busy || phoneBusy} style={[styles.primaryButton, { backgroundColor: theme.accent }]}>
                  {phoneBusy ? <ActivityIndicator color="#431407" /> : <Text style={[styles.primaryButtonText, { color: '#431407' }]}>Continue</Text>}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.fieldLabel, { color: theme.onSurface }]}>Enter the code sent to {normalizePhone(phone)}</Text>
                <View style={[styles.inputRow, { backgroundColor: theme.surfaceVariant, borderColor: theme.outlineVariant }]}>
                  <MaterialCommunityIcons name="shield-lock-outline" size={19} color={theme.onSurfaceVariant} />
                  <TextInput style={[styles.input, { color: theme.onSurface }]} placeholder="123456" placeholderTextColor={theme.onSurfaceVariant} value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={6} editable={!phoneBusy} />
                </View>
                <TouchableOpacity onPress={verifyOtp} activeOpacity={0.85} disabled={busy || phoneBusy} style={[styles.primaryButton, { backgroundColor: theme.accent }]}>
                  {phoneBusy ? <ActivityIndicator color="#431407" /> : <Text style={[styles.primaryButtonText, { color: '#431407' }]}>Verify & continue</Text>}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setOtpSent(false); setOtp(''); setAuthErr(null); }} style={{ alignSelf: 'center', marginTop: 6 }}>
                  <Text style={{ color: theme.primary, fontSize: 13 }}>Change number</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: theme.outlineVariant }]} />
            <Text style={[styles.dividerText, { color: theme.onSurfaceVariant }]}>OR</Text>
            <View style={[styles.dividerLine, { backgroundColor: theme.outlineVariant }]} />
          </View>

          <TouchableOpacity activeOpacity={0.85} style={[styles.socialBtn, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]} onPress={signInWithGoogle} disabled={busy}>
            <AntDesign name="google" size={18} color="#EA4335" />
            <Text style={[styles.socialText, { color: theme.onSurface }]}>Continue with Google</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.85} style={[styles.socialBtn, { backgroundColor: '#0B1220', borderWidth: 0 }]} onPress={signInWithApple} disabled={busy}>
            <AntDesign name="apple" size={19} color="#fff" />
            <Text style={[styles.socialText, { color: '#fff' }]}>Continue with Apple</Text>
          </TouchableOpacity>

          <Text style={[styles.legal, { color: theme.onSurfaceVariant }]}>New to Dantel? Your account is ready in seconds. By continuing, you agree to our Terms and Privacy Policy.</Text>

          <TouchableOpacity onPress={() => setShowEmail((v) => !v)} style={{ alignSelf: 'center', marginTop: 4 }}>
            <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '700' }}>{showEmail ? 'Hide email / Telegram' : 'Use email or Telegram'}</Text>
          </TouchableOpacity>

          {showEmail && (
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant, marginTop: 12 }]}>
              <View style={[styles.inputRow, { backgroundColor: theme.surfaceVariant, borderColor: emailFocused ? theme.primary : 'transparent' }]}>
                <MaterialCommunityIcons name="email-outline" size={19} color={theme.onSurfaceVariant} />
                <TextInput style={[styles.input, { color: theme.onSurface }]} placeholder={t('email_or_phone')} placeholderTextColor={theme.onSurfaceVariant} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!busy} onFocus={() => setEmailFocused(true)} onBlur={() => setEmailFocused(false)} />
              </View>
              <View style={[styles.inputRow, { backgroundColor: theme.surfaceVariant, borderColor: passwordFocused ? theme.primary : 'transparent' }]}>
                <MaterialCommunityIcons name="lock-outline" size={19} color={theme.onSurfaceVariant} />
                <TextInput style={[styles.input, { color: theme.onSurface }]} placeholder={t('enter_password')} placeholderTextColor={theme.onSurfaceVariant} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" editable={!busy} onFocus={() => setPasswordFocused(true)} onBlur={() => setPasswordFocused(false)} />
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={10} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} color={theme.onSurfaceVariant} size={20} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={handleSignIn} activeOpacity={0.85} disabled={busy} style={[styles.primaryButton, { backgroundColor: theme.primary }]}>
                {loading ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={[styles.primaryButtonText, { color: theme.onPrimary }]}>{t('next')}</Text>}
              </TouchableOpacity>
              <View style={{ marginTop: 8 }}>
                {Platform.OS === 'web' ? (
                  <View style={styles.tgWebWrap}>
                    <div ref={tgWebContainerRef as any} style={{ width: '100%', minHeight: 54 } as any} />
                  </View>
                ) : (
                  <TouchableOpacity activeOpacity={0.85} style={[styles.telegramButton, busy && styles.disabled]} onPress={handleTelegramPress} disabled={busy}>
                    {tgBusy ? <ActivityIndicator color="#FFFFFF" /> : (
                      <>
                        <View style={styles.telegramIcon}><FontAwesome name="telegram" size={20} color="#FFFFFF" /></View>
                        <Text style={styles.telegramText}>{t('sign_in_telegram')}</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {(authErr || tgError) && (
            <View style={styles.errorBanner}>
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#B91C1C" />
              <Text style={styles.errorText}>{authErr || tgError}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {Platform.OS !== 'web' && (
        <Modal visible={tgBusy} transparent animationType="fade" onRequestClose={() => {}}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
              <View style={styles.modalMark}><FontAwesome name="telegram" size={26} color="#FFFFFF" /></View>
              <Text style={[styles.modalTitle, { color: theme.onSurface }]}>{t('tg_connect_title')}</Text>
              <Text style={[styles.modalBody, { color: theme.onSurfaceVariant }]}>{t('tg_connect_body')}</Text>
              <ActivityIndicator color="#54A9EB" size="small" style={styles.modalSpinner} />
              <Text style={[styles.modalWaiting, { color: theme.onSurfaceVariant }]}>{t('tg_waiting')}</Text>
            </View>
          </View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: Spacing.xl, paddingHorizontal: Spacing.lg },
  content: { width: '100%', maxWidth: 400 },
  hero: { alignItems: 'center', marginBottom: Spacing.md },
  mark: { width: 84, height: 84, borderRadius: 26, backgroundColor: '#155EEF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  markImage: { width: '100%', height: '100%' },
  title: { ...Typography.headlineLg, letterSpacing: -0.5, textAlign: 'center' },
  subtitle: { ...Typography.bodyMd, textAlign: 'center', marginTop: Spacing.xs, marginBottom: Spacing.lg, paddingHorizontal: Spacing.md },
  card: { width: '100%', borderWidth: 1, borderRadius: Shapes.xl, padding: Spacing.sm, gap: 12 },
  fieldLabel: { ...Typography.labelLg, fontSize: 13.5 },
  inputRow: { height: 52, borderRadius: Shapes.md, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, gap: Spacing.sm },
  phoneRow: { height: 52, borderRadius: Shapes.md, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', paddingRight: Spacing.md },
  phonePrefix: { ...Typography.bodyMd, paddingHorizontal: Spacing.md, fontSize: 15, fontWeight: '600' },
  phoneDivider: { width: StyleSheet.hairlineWidth * 2, height: 24 },
  input: { flex: 1, height: '100%', ...Typography.bodyMd, padding: 0, paddingLeft: Spacing.sm },
  eyeBtn: { padding: 4 },
  primaryButton: { height: 52, borderRadius: Shapes.md, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.xs },
  primaryButtonText: { ...Typography.labelLg, fontSize: 16 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.md, gap: Spacing.sm, alignSelf: 'stretch' },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { ...Typography.bodyMd, fontSize: 12.5, paddingHorizontal: 4 },
  socialBtn: { height: 52, borderRadius: Shapes.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10 },
  socialText: { ...Typography.labelLg, fontSize: 15 },
  legal: { ...Typography.bodySm, fontSize: 12.5, textAlign: 'center', marginTop: Spacing.md, lineHeight: 18 },
  telegramButton: { height: 54, borderRadius: Shapes.md, backgroundColor: '#2AABEE', flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, gap: Spacing.sm },
  telegramIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  telegramText: { flex: 1, textAlign: 'center', color: '#FFFFFF', ...Typography.labelLg, fontSize: 15.5 },
  disabled: { opacity: 0.6 },
  tgWebWrap: { alignItems: 'center', justifyContent: 'center', minHeight: 54 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', borderRadius: 12, padding: 12, marginTop: Spacing.md, alignSelf: 'stretch' },
  errorText: { flex: 1, fontSize: 13, color: '#B91C1C' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11,18,32,0.55)', alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  modalCard: { width: '100%', maxWidth: 340, borderRadius: 24, padding: Spacing.lg, alignItems: 'center' },
  modalMark: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#2AABEE', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  modalTitle: { ...Typography.titleMd, marginBottom: 6, textAlign: 'center' },
  modalBody: { ...Typography.bodyMd, fontSize: 13.5, textAlign: 'center' },
  modalSpinner: { marginTop: Spacing.lg },
  modalWaiting: { ...Typography.bodySm, fontSize: 12.5, marginTop: Spacing.sm },
});
