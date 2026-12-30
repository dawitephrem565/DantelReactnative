import { useTheme } from '@/hooks/use-theme';
import { consumePendingRedirect, phonePromptSeenKey } from '@/lib/authGate';
import { useAuth } from '@/context/AuthContext';
import { CommerceApiError, commerceApi } from '@/lib/commerceApi';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PhoneNumberScreen() {
  const router = useRouter();
  const theme = useTheme() as any;
  const { isSignedIn, loading, user } = useAuth();
  const [phone, setPhone] = useState('');
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !isSignedIn) router.replace('/(auth)/login');
  }, [isSignedIn, loading, router]);

  useEffect(() => {
    let cancelled = false;
    commerceApi
      .post<{ phone?: string | null }>('profile/me', {})
      .then((me) => {
        if (!cancelled && me?.phone) setPhone(me.phone.replace(/^\+251/, '0'));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const normalize = (value: string) => {
    const digits = value.replace(/[^\d+]/g, '');
    const local = digits.replace(/^\+?251/, '').replace(/^0/, '');
    return `+251${local}`;
  };

  const save = async () => {
    if (saving) return;
    const value = normalize(phone);
    if (!/^\+251[79]\d{8}$/.test(value)) {
      setError('Enter a valid Ethiopian phone number, e.g. 0912345678.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await commerceApi.post('profile/set_phone', { phone: value });
      if (router.canGoBack()) router.back();
      else router.replace((consumePendingRedirect() ?? '/') as never);
    } catch (e) {
      const code = e instanceof CommerceApiError ? e.code : '';
      setError(
        code === 'phone_in_use'
          ? 'This phone number is already linked to another account.'
          : code === 'invalid_phone'
            ? 'Enter a valid Ethiopian phone number, e.g. 0912345678.'
            : code === 'sign_in_required'
              ? 'Your session expired. Please sign out and sign in again.'
              : 'Could not save your phone number right now. Check your connection and try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const skip = async () => {
    const uid = user?.uid || user?.id;
    if (uid) {
      try { await AsyncStorage.setItem(phonePromptSeenKey(uid), 'true'); } catch {}
    }
    if (router.canGoBack()) router.back();
    else router.replace((consumePendingRedirect() ?? '/') as never);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.body}>
          <View style={[styles.iconWrap, { backgroundColor: theme.primaryContainer }]}>
            <Ionicons name="call-outline" size={28} color={theme.primary} />
          </View>
          <Text style={[styles.title, { color: theme.onSurface }]}>Add your phone number</Text>
          <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
            We use it to contact you about cash-on-delivery orders and payouts.
          </Text>

          <Text style={[styles.label, { color: theme.onSurfaceVariant }]}>Phone number</Text>
          <View
            style={[
              styles.inputWrap,
              { borderColor: error ? theme.error : theme.outlineVariant, backgroundColor: theme.surface },
            ]}
          >
            <Text style={[styles.prefix, { color: theme.onSurfaceVariant }]}>+251</Text>
            <TextInput
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                if (error) setError(null);
              }}
              placeholder="0912345678"
              placeholderTextColor={theme.outline}
              keyboardType="phone-pad"
              autoFocus
              editable={!loadingProfile && !saving}
              style={[styles.input, { color: theme.onSurface }]}
            />
          </View>
          {error ? <Text style={[styles.error, { color: theme.error }]}>{error}</Text> : null}

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={save}
            disabled={saving || loadingProfile}
            style={[styles.button, { backgroundColor: theme.primary, opacity: saving ? 0.7 : 1 }]}
          >
            {saving || loadingProfile ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <Text style={[styles.buttonText, { color: theme.onPrimary }]}>Save and continue</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={skip} activeOpacity={0.7} style={styles.skipButton}>
            <Text style={[styles.skipText, { color: theme.onSurfaceVariant }]}>Not now</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 32 },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 28 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  prefix: { fontSize: 16, marginRight: 8 },
  input: { flex: 1, fontSize: 16, height: '100%' },
  error: { fontSize: 13, marginTop: 8 },
  button: {
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  buttonText: { fontSize: 16, fontWeight: '600' },
  skipButton: { alignSelf: 'center', paddingVertical: 14 },
  skipText: { fontSize: 14 },
});
