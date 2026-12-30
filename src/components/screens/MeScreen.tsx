import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useDantel } from '@/theme/useDantel';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getMode, setMode } from '@/lib/themeMode';
import { commerceApi, resellerBotStatus } from '@/lib/commerceApi';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const SUPPORT_PHONE = '+251903207244';

type Row = {
  key: string;
  title: string;
  subtitle?: string;
  subtitleColor?: 'green' | 'muted';
  icon: string;
  onPress?: () => void;
  right?: 'chevron' | 'switch';
};

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const theme = (useDantel() as any).c as any;
  const scheme = useColorScheme();
  const { user, signOut } = useAuth();
  const { language, changeLanguage } = useLanguage();

  const [profile, setProfile] = useState<{ name?: string; phone?: string } | null>(null);
  const [tg, setTg] = useState<{ linked: boolean; name?: string } | null>(null);

  useEffect(() => {
    commerceApi.post<{ name?: string; phone?: string }>('profile/me', {}).then(setProfile).catch(() => {});
    resellerBotStatus().then((s) => setTg({ linked: !!s.linked, name: s.channels?.[0]?.name })).catch(() => setTg({ linked: false }));
  }, []);

  const langLabel = language === 'eng' ? 'English' : language === 'amha' ? 'አማርኛ' : 'Afaan Oromoo';
  const toggleLang = () => changeLanguage(language === 'eng' ? 'amha' : 'eng');
  const isDark = scheme === 'dark';
  const toggleDark = (v: boolean) => setMode(v ? 'dark' : 'light');

  const name = profile?.name || user?.displayName || user?.name || 'Dantel user';
  const phone = profile?.phone || user?.phoneNumber || '';
  const avatar = (user as any)?.photoURL || (user as any)?.photoUrl || (user as any)?.avatar_url;

  const rows: Row[] = [
    {
      key: 'telegram',
      title: 'My Telegram channel',
      subtitle: tg?.linked ? `${tg.name ? '@' + tg.name.replace(/^@/, '') + ' · ' : ''}Connected` : 'Not connected',
      subtitleColor: tg?.linked ? 'green' : 'muted',
      icon: 'send-outline',
      onPress: () => router.push('/reseller-market' as any),
    },
    {
      key: 'goal',
      title: 'My weekly goal',
      subtitle: 'Set & track your target',
      subtitleColor: 'muted',
      icon: 'target',
      onPress: () => router.push('/goal-challenge' as any),
    },
    {
      key: 'addresses',
      title: 'My addresses',
      subtitle: 'Manage delivery addresses',
      subtitleColor: 'muted',
      icon: 'map-marker-outline',
      onPress: () => router.push('/phone' as any),
    },
    {
      key: 'sell',
      title: 'Sell my own products',
      subtitle: 'Manage shop, stock & orders',
      subtitleColor: 'muted',
      icon: 'storefront-outline',
      onPress: () => router.push('/seller-shop' as any),
    },
    {
      key: 'appearance',
      title: 'Dark mode',
      subtitle: 'Switch between light and dark',
      subtitleColor: 'muted',
      icon: isDark ? 'weather-night' : 'white-balance-sunny',
      right: 'switch',
    },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        <View style={[styles.profileCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: theme.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="person" size={26} color={theme.onSurfaceVariant} />
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: theme.onSurface }]}>{name}</Text>
            <Text style={[styles.profileMeta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {phone || 'Add your phone number'}
            </Text>
          </View>
        </View>

        {/* Rows card */}
        <View style={[styles.listCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          {rows.map((r, idx) => (
            <TouchableOpacity
              key={r.key}
              activeOpacity={r.right === 'switch' ? 1 : 0.7}
              onPress={r.right === 'switch' ? undefined : r.onPress}
              style={[styles.row, idx < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.outlineVariant }]}
            >
              <View style={[styles.rowIcon, { backgroundColor: theme.surfaceContainer }]}>
                <MaterialCommunityIcons name={r.icon as any} size={18} color={theme.primary} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.onSurface }]}>{r.title}</Text>
                {r.subtitle ? (
                  <Text style={[styles.rowSub, { color: r.subtitleColor === 'green' ? theme.secondary : theme.onSurfaceVariant }]}>
                    {r.subtitle}
                  </Text>
                ) : null}
              </View>
              {r.right === 'switch' ? (
                <Switch
                  value={isDark}
                  onValueChange={toggleDark}
                  trackColor={{ false: theme.outlineVariant, true: theme.primary }}
                  thumbColor="#ffffff"
                />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={theme.onSurfaceVariant} />
              )}
            </TouchableOpacity>
          ))}

          {/* Language row */}
          <TouchableOpacity onPress={toggleLang} activeOpacity={0.7} style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.outlineVariant }]}>
            <View style={[styles.rowIcon, { backgroundColor: theme.surfaceContainer }]}>
              <MaterialCommunityIcons name="translate" size={18} color={theme.primary} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: theme.onSurface }]}>Language</Text>
              <Text style={[styles.rowSub, { color: theme.onSurfaceVariant }]}>{langLabel}</Text>
            </View>
            <Text style={[styles.switchText, { color: theme.primary }]}>Switch</Text>
          </TouchableOpacity>

          {/* Support row */}
          <TouchableOpacity onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {})} activeOpacity={0.7} style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.outlineVariant }]}>
            <View style={[styles.rowIcon, { backgroundColor: theme.surfaceContainer }]}>
              <MaterialCommunityIcons name="headphones" size={18} color={theme.primary} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: theme.onSurface }]}>Chat with support</Text>
              <Text style={[styles.rowSub, { color: theme.onSurfaceVariant }]}>Replies in under 5 minutes</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.onSurfaceVariant} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => { try { signOut?.(); } catch {} router.replace('/(auth)/login' as never); }}
          activeOpacity={0.7}
          style={[styles.signOutCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}
        >
          <MaterialCommunityIcons name="logout-variant" size={18} color={theme.error} />
          <Text style={[styles.signOutText, { color: theme.error }]}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
      <View style={{ height: insets.bottom }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: 1, padding: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 16, fontWeight: '700' },
  profileMeta: { fontSize: 12, marginTop: 2 },
  listCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  switchText: { fontSize: 13, fontWeight: '700' },
  signOutCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: 12, borderWidth: 1, marginTop: 4 },
  signOutText: { fontSize: 14, fontWeight: '700' },
});
