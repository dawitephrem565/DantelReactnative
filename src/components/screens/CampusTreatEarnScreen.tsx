import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const NAVY = '#0B2C50';
const BG = '#F5F6FA';
const INK = '#0F172A';
const MUTED = '#6B7280';
const SURFACE = '#FFFFFF';

const ACTIONS = [
  {
    emoji: '🍔',
    bg: '#ECFDF3',
    accent: '#006838',
    chip: null,
    chipBg: '#ECFDF3',
    chipBorder: '#A7F3C7',
    title: 'Free food',
    desc: 'Treat yourself or friends & hit collective campus treats.',
    link: 'Explore Dantel snacks',
  },
  {
    emoji: '☕',
    bg: '#FFFBEB',
    accent: '#D97706',
    chip: 'Campus Perk',
    chipBg: '#FFFBEB',
    chipBorder: '#FDE68A',
    title: 'Get Free Coffee',
    desc: 'Unlock hot cafeteria macchiato or spiced tea.',
    link: 'Check coffee voucher status',
  },
  {
    emoji: '💰',
    bg: '#EFF6FF',
    accent: '#1D4ED8',
    chip: 'Earn Cash',
    chipBg: '#EFF6FF',
    chipBorder: '#BFDBFE',
    title: 'Make Money',
    desc: 'Referral commissions & 10% instant treat cashback.',
    link: 'View student earnings',
  },
];

export default function CampusTreatEarnScreen() {
  const openTreat = (goal: 'food' | 'coffee') => router.push(`/treat-shop?goal=${goal}`);
  const openMakeMoney = () => router.push('/make-money');

  const onPressAction = (title: string) => {
    if (title === 'Make Money') {
      openMakeMoney();
    } else if (title === 'Get Free Coffee') {
      openTreat('coffee');
    } else {
      openTreat('food');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Image
              source={require('@/assets/images/dantel-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.brandName}>Dantel</Text>
          <View style={styles.campusChip}>
            <Text style={styles.campusChipText}>Campus</Text>
          </View>
        </View>
        <View style={styles.pinChip}>
          <Ionicons name="location" size={11} color="#006838" />
          <Text style={styles.pinChipText}>Sci Lib #T-04</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.scanBadge}>
          <Ionicons name="checkmark-circle" size={15} color="#006838" />
          <Text style={styles.scanBadgeText}>Dantel Code Scanned Successfully</Text>
        </View>

        <Text style={styles.title}>What do you want to do?</Text>
        <Text style={styles.sub}>
          Select an option below to start treating, unlocking perks, or earning on campus.
        </Text>

        {ACTIONS.map((a) => (
          <TouchableOpacity
            key={a.title}
            style={styles.card}
            activeOpacity={0.85}
            onPress={() => onPressAction(a.title)}
          >
            <View style={[styles.cornerBlob, { backgroundColor: a.bg }]} />
            <View style={styles.cardRow}>
              <View style={[styles.iconBox, { backgroundColor: a.bg }]}>
                <Text style={{ fontSize: 30 }}>{a.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.cardTopRow}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {a.title}
                  </Text>
                  {a.chip && (
                    <View style={[styles.chip, { backgroundColor: a.chipBg, borderColor: a.chipBorder }]}>
                      <Text style={[styles.chipText, { color: a.accent }]}>{a.chip}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {a.desc}
                </Text>
                <View style={styles.linkRow}>
                  <Text style={[styles.linkText, { color: a.accent }]}>{a.link}</Text>
                  <Ionicons name="arrow-forward" size={12} color={a.accent} />
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ))}

        <View style={styles.footerPill}>
          <Ionicons name="shield-checkmark" size={15} color="#006838" />
          <Text style={styles.footerPillText}>Subsidized student pricing by Telebirr &amp; CBE Birr</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  logo: { width: 24, height: 24 },
  brandName: { fontSize: 18, fontWeight: '900', color: INK, letterSpacing: -0.4 },
  campusChip: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  campusChipText: { fontSize: 10, fontWeight: '800', color: '#1D4ED8' },
  pinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pinChipText: { fontSize: 11, fontWeight: '700', color: '#334155' },

  scroll: { padding: 16, paddingBottom: 32 },

  scanBadge: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#A7F3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 14,
  },
  scanBadgeText: { fontSize: 11.5, fontWeight: '800', color: '#006838' },

  title: { fontSize: 24, fontWeight: '900', color: NAVY, textAlign: 'center', letterSpacing: -0.5 },
  sub: {
    fontSize: 13,
    color: MUTED,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 19,
    fontWeight: '500',
    paddingHorizontal: 16,
  },

  card: {
    backgroundColor: SURFACE,
    borderRadius: 18,
    padding: 15,
    marginBottom: 13,
    borderWidth: 2,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cornerBlob: { position: 'absolute', right: -20, top: -20, width: 96, height: 96, borderRadius: 48, opacity: 0.7 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: INK, flexShrink: 1 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontSize: 10, fontWeight: '800' },
  cardDesc: { fontSize: 12.5, color: MUTED, marginTop: 3, lineHeight: 17 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 7 },
  linkText: { fontSize: 11.5, fontWeight: '800' },

  footerPill: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 7,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 14,
  },
  footerPillText: { fontSize: 11, fontWeight: '600', color: '#475569' },
});
