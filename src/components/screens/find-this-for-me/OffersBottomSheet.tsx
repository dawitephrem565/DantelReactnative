import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { setPendingRedirect } from '@/lib/authGate';
import { fetchPitchesForRequest, type PitchRecord } from '@/lib/findThisForMe';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// Bottom sheet listing the offers (pitches) on a request: who offered, price,
// attached images in a row, location, and an Accept button — same accept routing
// as the existing PitchReviewFeed.
export default function OffersBottomSheet({ requestId, onClose }: { requestId: string; onClose: () => void }) {
  const theme = (useDantel() as any).c as any;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [pitches, setPitches] = useState<PitchRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPitchesForRequest(requestId)
      .then((p) => { if (!cancelled) setPitches(p); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [requestId]);

  const handleAccept = (pitch: PitchRecord) => {
    if (!user?.uid) {
      setPendingRedirect(`/find-this-for-me/pay/${requestId}?pitchId=${encodeURIComponent(pitch.id)}`);
      router.push('/(auth)/login');
      return;
    }
    onClose();
    router.push({ pathname: '/find-this-for-me/pay/[id]' as any, params: { id: requestId, pitchId: pitch.id } });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <SafeAreaView style={[styles.sheet, { backgroundColor: theme.surfaceContainerLowest, paddingBottom: Math.max(insets.bottom, 12) }]} edges={['top']}>
          <View style={[styles.handle, { backgroundColor: theme.outlineVariant }]} />
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: theme.onSurface }]}>Offers</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12} style={[styles.closeBtn, { backgroundColor: theme.surfaceContainerLow }]}>
              <MaterialCommunityIcons name="close" size={18} color={theme.onSurface} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.center}><ActivityIndicator color={theme.primary} /></View>
          ) : pitches.length === 0 ? (
            <View style={styles.center}>
              <MaterialCommunityIcons name="send-outline" size={34} color={theme.onSurfaceVariant} />
              <Text style={[styles.emptyText, { color: theme.onSurfaceVariant }]}>No offers yet</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {pitches.map((p) => {
                const isOwn = !!user?.uid && p.supplier_id === user.uid;
                const photos = p.photos && p.photos.length ? p.photos : [];
                return (
                  <View key={p.id} style={[styles.card, { backgroundColor: theme.surfaceContainerLow, borderColor: theme.outlineVariant }]}>
                    <View style={styles.supplierRow}>
                      <View style={[styles.avatar, { backgroundColor: theme.surfaceContainerHigh }]}>
                        <MaterialCommunityIcons name="account" size={16} color={theme.primary} />
                      </View>
                      <Text style={[styles.supplierName, { color: theme.onSurface }]} numberOfLines={1}>
                        {p.supplier_name || 'Supplier'}
                      </Text>
                    </View>

                    {photos.length > 0 && (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photosRow}>
                        {photos.map((uri, idx) => (
                          <Image key={`${p.id}-${idx}`} source={{ uri }} style={styles.photo} />
                        ))}
                      </ScrollView>
                    )}

                    <View style={styles.priceRow}>
                      <Text style={[styles.price, { color: theme.onSurface }]}>{Number(p.offered_price_etb).toLocaleString()} <Text style={{ fontSize: 13 }}>ETB</Text></Text>
                    </View>

                    <View style={styles.locRow}>
                      <MaterialCommunityIcons name="map-marker-outline" size={14} color={theme.onSurfaceVariant} />
                      <Text style={[styles.locText, { color: theme.onSurfaceVariant }]}>{p.stock_location}</Text>
                    </View>

                    {p.note_to_buyer ? (
                      <Text style={[styles.note, { color: theme.onSurface }]}>{p.note_to_buyer}</Text>
                    ) : null}

                    {isOwn ? (
                      <View style={[styles.yourTag, { backgroundColor: theme.primaryContainer }]}>
                        <Text style={[styles.yourTagText, { color: theme.primary }]}>Your offer</Text>
                      </View>
                    ) : (
                      <TouchableOpacity style={[styles.acceptBtn, { backgroundColor: theme.primary }]} onPress={() => handleAccept(p)} activeOpacity={0.9}>
                        <Text style={[styles.acceptText, { color: theme.onPrimary }]}>Accept</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,13,20,0.45)' },
  sheet: { height: '78%', borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  closeBtn: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontSize: 13 },
  list: { padding: 16, gap: 12 },
  card: { borderRadius: 8, borderWidth: 1, padding: 12, gap: 8 },
  supplierRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  supplierName: { fontSize: 13.5, fontWeight: '600', flex: 1 },
  photosRow: { gap: 8, paddingVertical: 2 },
  photo: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#E1E3E5' },
  priceRow: { flexDirection: 'row', alignItems: 'center' },
  price: { fontSize: 20, fontWeight: '800' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 12 },
  note: { fontSize: 12, lineHeight: 18 },
  acceptBtn: { height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  acceptText: { fontSize: 14, fontWeight: '700' },
  yourTag: { height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  yourTagText: { fontSize: 14, fontWeight: '700' },
});
