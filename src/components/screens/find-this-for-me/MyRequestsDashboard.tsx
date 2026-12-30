import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { fetchMyRequests, type RequestRecord } from '@/lib/findThisForMe';
import { supabase } from '@/lib/supabaseClient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

const STATUS_META: Record<string, { label: string; color: string; icon: string }> = {
  active: { label: 'Active', color: '#155EEF', icon: 'clock-outline' },
  accepted: { label: 'Accepted', color: '#16A34A', icon: 'check-circle-outline' },
  expired: { label: 'Expired', color: '#717880', icon: 'timer-off-outline' },
  declined: { label: 'Declined', color: '#DC2626', icon: 'close-circle-outline' },
};

export default function MyRequestsDashboard() {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const router = useRouter();

  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (showSpinner = false) => {
    if (!user?.uid) return;
    try {
      if (showSpinner) setLoading(true);
      const data = await fetchMyRequests(user.uid);
      setRequests(data);
    } catch (err: any) {
      console.error('Fetch my requests failed:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    load(true);
  }, [load]);

  const repost = async (request: RequestRecord) => {
    try {
      await supabase
        .from('product_requests')
        .update({ status: 'active' })
        .eq('id', request.id);
      setRequests((prev) => prev.map((r) => (r.id === request.id ? { ...r, status: 'active' } : r)));
    } catch (err: any) {
      console.error('Repost failed:', err?.message);
      Alert.alert('Repost failed', 'Could not repost your request.');
    }
  };

  const renderItem = ({ item }: { item: RequestRecord }) => {
    const meta = STATUS_META[item.status] || STATUS_META.active;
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
            ) : item.product_image ? (
              <Image source={{ uri: item.product_image }} style={styles.cardImage} />
            ) : (
              <MaterialCommunityIcons name="image-outline" size={24} color={outline} />
            )}
          </View>
          <View style={styles.cardHeaderInfo}>
            <Text style={[styles.cardTitle, { color: onSurface }]} numberOfLines={2}>{item.product_name}</Text>
            <Text style={[styles.cardBudget, { color: primary }]}>
              Max: {Number(item.max_budget_etb).toLocaleString()} ETB
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={[styles.statusPill, { backgroundColor: meta.color + '1A' }]}>
            <MaterialCommunityIcons name={(meta.icon || 'circle-outline') as any} size={13} color={meta.color} />
            <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
          </View>
          <Text style={[styles.pitchCount, { color: outline }]}>
            {item.pitches_count} offer{item.pitches_count !== 1 ? 's' : ''} · {item.location}
          </Text>
        </View>

        <View style={styles.footerRow}>
          {item.status === 'accepted' && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: primary }]}
              onPress={() => router.push({ pathname: '/find-this-for-me/order/[id]', params: { id: item.id } })}
            >
              <Text style={styles.footerBtnText}>Track Order</Text>
            </TouchableOpacity>
          )}
          {item.status === 'expired' && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: surfaceContainerHigh }]}
              onPress={() => repost(item)}
            >
              <Text style={[styles.footerBtnText, { color: onSurface }]}>Repost Request</Text>
            </TouchableOpacity>
          )}
          {(item.status === 'active' || item.status === 'declined') && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: surfaceContainerHigh }]}
              onPress={() => router.push({ pathname: '/find-this-for-me/request/[id]', params: { id: item.id } })}
            >
              <Text style={[styles.footerBtnText, { color: onSurface }]}>
                {item.status === 'active' ? 'View Offers' : 'View Details'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#f9f9fc';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
        <SkeletonCardList count={4} surface={surface} skeletonColor={surfaceContainerHigh} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(false); }} tintColor={primary} />
        }
        ListEmptyComponent={
          <View style={[styles.empty, { backgroundColor: surface }]}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={40} color={theme?.outline || '#717880'} />
            <Text style={[styles.emptyTitle, { color: theme?.onSurface || '#1a1c1e' }]}>No requests yet</Text>
            <Text style={[styles.emptySub, { color: theme?.outline || '#717880' }]}>
              Post a request from the Feed tab and suppliers will offer you.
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
  cardTitle: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  cardBudget: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  pitchCount: { fontSize: 12, fontFamily: 'Inter_400Regular', marginLeft: 8, flexShrink: 1 },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  footerBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, flexShrink: 1 },
  footerBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, fontFamily: 'Inter_400Regular', lineHeight: 20 },
});
