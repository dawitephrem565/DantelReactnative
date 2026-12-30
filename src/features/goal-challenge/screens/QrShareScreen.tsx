import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import { commerceApi } from '@/lib/commerceApi';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import QRCodeSVG from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { gcLayout, gcRadius, gcType, space } from '../theme';

const SHOP_BASE = 'https://dantel.org/u/';

export default function QrShareScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const uid: string | undefined = user?.uid || user?.id;
  const [name, setName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const shopUrl = uid ? `${SHOP_BASE}${encodeURIComponent(uid)}?catalog=goal` : '';

  useEffect(() => {
    let cancelled = false;
    commerceApi
      .post<{ name?: string | null }>('profile/me', {})
      .then((me) => {
        if (!cancelled) setName(me?.name ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const copy = async () => {
    if (!shopUrl) return;
    await Clipboard.setStringAsync(shopUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (!shopUrl) return;
    await Share.share({
      message: `${name ? `${name} on Dantel` : 'My Dantel shop'}\nOrder from my product list: ${shopUrl}`,
      url: shopUrl,
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: theme.onSurface }]}>Your shop QR code</Text>
        <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
          Buyers scan this code with their phone camera. They will see your name and your products,
          then order with cash on delivery.
        </Text>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
          {uid ? (
            <View style={styles.qrFrame}>
              <QRCodeSVG
                value={shopUrl}
                size={220}
                color="#0B1220"
                backgroundColor="#FFFFFF"
                ecl="H"
                quietZone={10}
                logo={require('@/assets/images/dantel-logo.png')}
                logoSize={44}
                logoBackgroundColor="#FFFFFF"
                logoBorderRadius={10}
              />
            </View>
          ) : (
            <View style={styles.qrPlaceholder}>
              <MaterialCommunityIcons name="qrcode-remove" size={48} color={theme.outline} />
            </View>
          )}
          {name ? <Text style={[styles.name, { color: theme.onSurface }]}>{name}</Text> : null}
          <Text style={[styles.url, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            {shopUrl || 'Sign in to get your code'}
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.action, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}
            onPress={copy}
            disabled={!uid}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons
              name={copied ? 'check' : 'content-copy'}
              size={18}
              color={theme.primary}
            />
            <Text style={[styles.actionText, { color: theme.primary }]}>
              {copied ? 'Link copied' : 'Copy link'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.action, { backgroundColor: theme.primary }]}
            onPress={share}
            disabled={!uid}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="share-variant-outline" size={18} color={theme.onPrimary} />
            <Text style={[styles.actionText, { color: theme.onPrimary }]}>Share</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.steps, { borderColor: theme.outlineVariant }]}>
          <Step index={1} text="The buyer scans the code with any phone camera." />
          <Step index={2} text="Your shop page opens in their browser with your products." />
          <Step index={3} text="They pick a product, enter their name and phone, and order." />
          <Step index={4} text="The order appears in your order list. When it is delivered, it counts toward your goal." />
        </View>

        <TouchableOpacity
          style={styles.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/goal-challenge'))}
          accessibilityRole="button"
        >
          <Text style={[styles.backText, { color: theme.primary }]}>Back to challenge</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Step({ index, text }: { index: number; text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepDot, { backgroundColor: theme.primaryContainer }]}>
        <Text style={[styles.stepIndex, { color: theme.onPrimaryContainer }]}>{index}</Text>
      </View>
      <Text style={[styles.stepText, { color: theme.onSurfaceVariant }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: gcLayout.gutter,
    paddingTop: space(4),
    gap: space(3),
    alignItems: 'stretch',
  },
  title: { ...gcType.hero, fontSize: 24 },
  subtitle: { ...gcType.body, marginTop: -space(2) },
  card: {
    alignItems: 'center',
    gap: space(2),
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    paddingVertical: space(4),
    paddingHorizontal: space(3),
  },
  qrPlaceholder: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrFrame: {
    padding: space(2),
    borderRadius: gcRadius.md,
    backgroundColor: '#FFFFFF',
  },
  name: { ...gcType.title, fontSize: 16 },
  url: { ...gcType.label, fontSize: 12 },
  actions: { flexDirection: 'row', gap: space(2) },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1.5),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    borderWidth: 1,
  },
  actionText: { ...gcType.label, fontSize: 13 },
  steps: {
    borderWidth: 1,
    borderRadius: gcRadius.md,
    padding: space(3),
    gap: space(3),
  },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space(2) },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndex: { ...gcType.label, fontSize: 12 },
  stepText: { ...gcType.body, flex: 1 },
  back: { alignItems: 'center', minHeight: gcLayout.minTouch, justifyContent: 'center' },
  backText: { ...gcType.label, fontSize: 14 },
});
