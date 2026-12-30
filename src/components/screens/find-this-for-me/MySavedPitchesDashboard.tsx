import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { fetchSavedPitches, toggleSavedPitch, type PitchRecord } from '@/lib/findThisForMe';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCardList } from '@/components/find-this-for-me/SkeletonLoader';

export default function MySavedPitchesDashboard() {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const router = useRouter();

  const [pitches, setPitches] = useState<PitchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (showSpinner = false) => {
    if (!user?.uid) return;
    try {
      if (showSpinner) setLoading(true);
      const data = await fetchSavedPitches(user.uid);
      setPitches(data);
    } catch (err: any) {
      console.error('Fetch saved pitches failed:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    load(true);
  }, [load]);

  const unsave = async (pitch: PitchRecord) => {
    if (!user?.uid) return;
    setPitches((prev) => prev.filter((p) => p.id !== pitch.id));
    try {
      await toggleSavedPitch(user.uid, pitch.id, false);
    } catch (err: any) {
      console.error('Unsave failed:', err?.message);
      load(false);
    }
  };

  const renderItem = ({ item }: { item: PitchRecord }) => {
    const surface = theme?.surface || '#ffffff';
    const onSurface = theme?.onSurface || '#1a1c1e';
    const outline = theme?.outline || '#717880';
    const primary = theme?.primary || '#155EEF';
    const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

    return (
      <View style={[styles.card, { backgroundColor: surface }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardImageWrap}>
            {item.photos?.[0] ? (
              <Image source={{ uri: item.photos[0] }} style={styles.cardImage} />
            ) : (
              <MaterialCommunityIcons name="image-outline" size={24} color={outline} />
            )}
          </View>
          <View style={styles.cardHeaderInfo}>
            <View style={[styles.savedPill, { backgroundColor: '#E0EAFF' }]}>
              <MaterialCommunityIcons name="bookmark" size={13} color={primary} />
              <Text style={[styles.savedText, { color: primary }]}>Saved Offer</Text>
            </View>
            <Text style={[styles.cardPrice, { color: onSurface }]}>
              {Number(item.offered_price_etb).toLocaleString()} ETB
            </Text>
            <Text style={[styles.cardMeta, { color: outline }]}>{item.stock_location}</Text>
          </View>
        </View>

        <View style={styles.footerRow}>
          <TouchableOpacity
            style={[styles.footerBtn, { backgroundColor: surfaceContainerHigh }]}
            onPress={() => router.push({ pathname: '/find-this-for-me/request/[id]', params: { id: item.request_id } })}
          >
            <Text style={[styles.footerBtnText, { color: onSurface }]}>View Request</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.footerBtn, { backgroundColor: '#FFEDD5' }]}
            onPress={() => unsave(item)}
          >
            <MaterialCommunityIcons name="bookmark-remove-outline" size={16} color="#C2410C" />
            <Text style={[styles.footerBtnText, { color: '#C2410C' }]}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#f9f9fc';

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
        <SkeletonCardList count={4} surface={surface} skeletonColor={theme?.surfaceContainerHigh || '#e8e8ea'} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
      <FlatList
        data={pitches}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(false); }} tintColor={primary} />
        }
        ListEmptyComponent={
          <View style={[styles.empty, { backgroundColor: surface }]}>
            <MaterialCommunityIcons name="bookmark-outline" size={40} color={theme?.outline || '#717880'} />
            <Text style={[styles.emptyTitle, { color: theme?.onSurface || '#1a1c1e' }]}>No saved offers</Text>
            <Text style={[styles.emptySub, { color: theme?.outline || '#717880' }]}>
              Tap the bookmark icon on an offer to save it here.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 32 },
  card: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardImageWrap: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  cardHeaderInfo: { flex: 1, marginLeft: 12 },
  savedPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  savedText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  cardPrice: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 6 },
  cardMeta: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  footerRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  footerBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 20 },
  footerBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, fontFamily: 'Inter_400Regular', lineHeight: 20 },
});