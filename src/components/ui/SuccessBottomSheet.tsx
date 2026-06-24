import { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Props {
  onBack: () => void;
}

export default function SuccessBottomSheet({ onBack }: Props) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [scaleAnim, fadeAnim]);

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onBack}>
      <View style={styles.backdrop} />
      <View style={styles.sheetWrapper}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.handle} />

          <Animated.View style={[styles.iconCircle, { transform: [{ scale: scaleAnim }], opacity: fadeAnim }]}>
            <Text style={styles.iconEmoji}>✅</Text>
          </Animated.View>

          <Text style={styles.title}>Order Placed!</Text>
          <Text style={styles.subtitle}>
            Your order has been successfully placed.{'\n'}
            We'll reach out via Telegram to confirm delivery.
          </Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>📦</Text>
              <View style={styles.infoTextBlock}>
                <Text style={styles.infoTitle}>Processing</Text>
                <Text style={styles.infoSub}>Your order is being prepared</Text>
              </View>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>🚚</Text>
              <View style={styles.infoTextBlock}>
                <Text style={styles.infoTitle}>Delivery</Text>
                <Text style={styles.infoSub}>Expected within 3-5 business days</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity style={styles.doneBtn} onPress={onBack} activeOpacity={0.85}>
            <Text style={styles.doneBtnText}>Back to Home</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.4)'
  },
  sheetWrapper: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 40 : 24, alignItems: 'center' },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#E2E8F0', marginBottom: 24 },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#F0FAF0', justifyContent: 'center', alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#BBF7D0' },
  iconEmoji: { fontSize: 32 },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#718096', textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  infoCard: { width: '100%', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 16, marginBottom: 24 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  infoIcon: { fontSize: 20, marginRight: 12 },
  infoTextBlock: { flex: 1 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  infoSub: { fontSize: 12, color: '#718096', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 8 },
  doneBtn: { width: '100%', backgroundColor: '#0D3859', borderRadius: 24, height: 48, alignItems: 'center', justifyContent: 'center' },
  doneBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});