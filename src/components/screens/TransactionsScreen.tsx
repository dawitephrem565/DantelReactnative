import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabaseClient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Transaction {
  id: string;
  order_number: string;
  shared_from: string | null;
  status: string;
  created_at: string;
  total_amount: string | number;
  product_commission: string | number;
  product_price: number;
  quantity: number;
  product_image: string;
  purchaser_name: string;
  purchaser_phone_number: string;
  affiliate_name: string;
  commission_amount: string | number;
  challenge_name: string;
  client_id: string;
}

const PRIMARY = '#155EEF';
const SECONDARY = '#006c4a';
const ORANGE = '#EA580C';
const BLUE = '#155EEF';
const SUCCESS_BG = '#82f5c1';

const EARNED_STATUS = 'delivered';
const PENDING_STATUSES = ['pending', 'confirmed', 'in_transit'];

const STATUS_DOT: Record<string, string> = {
  completed: '#059669', pending: '#EA580C', cancelled: '#dc2626',
  confirmed: '#EA580C', shipped: '#155EEF', delivered: '#059669',
  in_transit: '#EA580C',
};

interface StatusStyle {
  label: string;
  bg: string;
  border: string;
  fg: string;
}

const STATUS_STYLE: Record<string, StatusStyle> = {
  delivered: { label: 'Delivered', bg: 'rgba(130,245,193,0.18)', border: 'rgba(0,108,74,0.3)', fg: SECONDARY },
  completed: { label: 'Completed', bg: 'rgba(130,245,193,0.18)', border: 'rgba(0,108,74,0.3)', fg: SECONDARY },
  pending: { label: 'Pending', bg: 'rgba(217,119,6,0.12)', border: 'rgba(217,119,6,0.3)', fg: ORANGE },
  confirmed: { label: 'Confirmed', bg: 'rgba(217,119,6,0.12)', border: 'rgba(217,119,6,0.3)', fg: ORANGE },
  in_transit: { label: 'In Transit', bg: 'rgba(29,78,216,0.1)', border: 'rgba(29,78,216,0.25)', fg: BLUE },
  shipped: { label: 'Shipped', bg: 'rgba(29,78,216,0.1)', border: 'rgba(29,78,216,0.25)', fg: BLUE },
  cancelled: { label: 'Cancelled', bg: 'rgba(220,38,38,0.1)', border: 'rgba(220,38,38,0.25)', fg: '#dc2626' },
};

function groupByDate(items: Transaction[]) {
  const map = new Map<string, Transaction[]>();
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  for (const item of items) {
    const d = new Date(item.created_at);
    let key: string;
    if (d.toDateString() === today.toDateString()) key = 'Today';
    else if (d.toDateString() === yesterday.toDateString()) key = 'Yesterday';
    else key = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(item);
  }
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
}

function getDateKey(d: Date) {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function timeString(iso: string) {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function StatusBadge({ status }: { status: string }) {
  const st = STATUS_STYLE[status?.toLowerCase()] || {
    label: status || 'Unknown',
    bg: 'rgba(0,0,0,0.05)',
    border: 'rgba(0,0,0,0.1)',
    fg: '#6b7280',
  };
  return (
    <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
      <View style={[styles.statusBadgeDot, { backgroundColor: st.fg }]} />
      <Text style={[styles.statusBadgeText, { color: st.fg }]}>{st.label}</Text>
    </View>
  );
}

export default function TransactionsScreen({ hideHeader }: { hideHeader?: boolean } = {}) {
  const router = useRouter();
  const { user } = useAuth();
  const theme = useTheme() as any;
  const [data, setData] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [showDates, setShowDates] = useState(false);

  const fetchData = useCallback(async (p = false) => {
    if (!user?.uid) return;
    try {
      if (!p) setLoading(true);
      const r = await supabase.from('orders').select('*').eq('client_id', user.uid).order('created_at', { ascending: false });
      if (r.data) setData(r.data as Transaction[]);
    } catch (_) {} finally { setLoading(false); setRefreshing(false); }
  }, [user?.uid]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toN = (v: any) => Number(v || 0);

  const earnedTx = useMemo(() => data.filter((t) => t.status?.toLowerCase() === EARNED_STATUS), [data]);
  const pendingTx = useMemo(() => data.filter((t) => PENDING_STATUSES.includes(t.status?.toLowerCase())), [data]);

  const earnedComm = earnedTx.reduce((a, b) => a + toN(b.product_commission || b.commission_amount), 0);
  const pendingComm = pendingTx.reduce((a, b) => a + toN(b.product_commission || b.commission_amount), 0);
  const totalVol = data.reduce((a, b) => a + toN(b.total_amount), 0);
  const avgComm = data.length ? (earnedComm + pendingComm) / data.length : 0;
  const txCount = data.length;

  const filtered = useMemo(() => {
    if (filter === 'all') return data;
    if (filter === 'earned') return earnedTx;
    if (filter === 'pending') return pendingTx;
    return data.filter((t) => t.status?.toLowerCase() === filter);
  }, [data, filter, earnedTx, pendingTx]);

  const sections = useMemo(() => groupByDate(filtered), [filtered]);

  const dateList = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of data) {
      const k = getDateKey(new Date(t.created_at));
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());
  }, [data]);

  const FILTER_CHIPS = [
    { key: 'all', label: 'All' },
    { key: 'earned', label: 'Earned', dot: '#059669' },
    { key: 'pending', label: 'Pending', dot: '#EA580C' },
  ];

  const renderHeader = () => (
    <View style={styles.headerWrap}>
      {/* Summary Premium Card */}
      <View style={styles.premiumCard}>
        <View style={styles.premiumGlow} />
        <View style={styles.premiumContent}>
          <Text style={styles.premiumLabel}>Commission Earned</Text>
          <Text style={styles.premiumAmount}>Br {earnedComm.toLocaleString()}</Text>
          <View style={styles.pendingPill}>
            <MaterialCommunityIcons name="clock-outline" size={15} color="rgba(255,255,255,0.9)" />
            <Text style={styles.pendingPillText}>Br {pendingComm.toLocaleString()} Pending</Text>
          </View>
        </View>
        <View style={styles.premiumIconWrap}>
          <MaterialCommunityIcons name="cash-multiple" size={72} color="rgba(255,255,255,0.25)" />
        </View>
      </View>

      {/* Quick Insights */}
      <View style={styles.insightsRow}>
        <View style={[styles.insightCard, { backgroundColor: theme?.surfaceContainerLow || '#F1F5F9', borderColor: 'rgba(199,196,216,0.3)' }]}>
          <MaterialCommunityIcons name="trending-up" size={20} color={PRIMARY} />
          <Text style={[styles.insightLabel, { color: theme?.outline || '#777587' }]}>VOLUME</Text>
          <Text style={[styles.insightVal, { color: theme?.onSurface || '#151c27' }]}>Br {totalVol.toLocaleString()}</Text>
        </View>
        <View style={[styles.insightCard, { backgroundColor: theme?.surfaceContainerLow || '#F1F5F9', borderColor: 'rgba(199,196,216,0.3)' }]}>
          <MaterialCommunityIcons name="timer-sand" size={20} color={SECONDARY} />
          <Text style={[styles.insightLabel, { color: theme?.outline || '#777587' }]}>PENDING</Text>
          <Text style={[styles.insightVal, { color: theme?.onSurface || '#151c27' }]}>Br {pendingComm.toLocaleString()}</Text>
        </View>
        <View style={[styles.insightCard, { backgroundColor: theme?.surfaceContainerLow || '#F1F5F9', borderColor: 'rgba(199,196,216,0.3)' }]}>
          <MaterialCommunityIcons name="cart-outline" size={20} color="#7c3aed" />
          <Text style={[styles.insightLabel, { color: theme?.outline || '#777587' }]}>ORDERS</Text>
          <Text style={[styles.insightVal, { color: theme?.onSurface || '#151c27' }]}>{txCount}</Text>
        </View>
      </View>
    </View>
  );

  const renderFilterChips = () => (
    <View style={styles.chipsWrap}>
      {FILTER_CHIPS.map((chip) => {
        const active = filter === chip.key;
        return (
          <TouchableOpacity
            key={chip.key}
            style={[
              styles.chip,
              active
                ? { backgroundColor: PRIMARY }
                : { backgroundColor: theme?.surfaceContainerLowest || '#ffffff', borderColor: 'rgba(199,196,216,0.3)' },
            ]}
            onPress={() => setFilter(chip.key)}
          >
            {chip.dot && <View style={[styles.chipDot, { backgroundColor: chip.dot }]} />}
            <Text style={[styles.chipText, { color: active ? '#ffffff' : theme?.onSurface || '#151c27' }]}>
              {chip.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderSectionHeader = ({ section }: any) => (
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionLabel, { color: theme?.outline || '#777587' }]}>{section.title}</Text>
      <Text style={[styles.sectionCount, { color: theme?.outline || '#777587' }]}>{section.data.length}</Text>
    </View>
  );

  const renderItem = ({ item }: { item: Transaction }) => {
    const s = item.status?.toLowerCase();
    const isEarned = s === EARNED_STATUS;
    const isPending = PENDING_STATUSES.includes(s || '');
    const isCh = item.shared_from === 'challenge' || item.shared_from === 'challenge_friend';
    const comm = toN(item.product_commission || item.commission_amount);
    const total = toN(item.total_amount);
    const commColor = isEarned ? SECONDARY : isPending ? ORANGE : theme?.outline || '#777587';

    const avatarBg = isCh ? '#E0EAFF' : '#AFC6FF';
    const avatarIcon = isCh ? 'account-group' : 'account';
    const avatarColor = isCh ? '#3130c0' : PRIMARY;

    return (
      <TouchableOpacity
        style={[styles.row, { backgroundColor: theme?.surfaceContainerLowest || '#ffffff', borderColor: 'rgba(199,196,216,0.3)' }]}
        activeOpacity={0.7}
        onPress={() => setSelectedTx(item)}
      >
        <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
          <MaterialCommunityIcons name={avatarIcon as any} size={22} color={avatarColor} />
        </View>
        <View style={styles.mid}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: theme?.onSurface || '#151c27' }]} numberOfLines={1}>
              {item.purchaser_name || item.order_number}
            </Text>
            <Text style={[styles.totalAmt, { color: theme?.outline || '#777587' }]}>
              Br {total.toLocaleString()}
            </Text>
          </View>
          <View style={styles.subRow}>
            <Text style={[styles.orderNum, { color: theme?.outline || '#777587' }]} numberOfLines={1}>
              {item.order_number}
              {item.challenge_name ? ' \u2022 ' + item.challenge_name : ''}
            </Text>
            <StatusBadge status={item.status} />
          </View>
        </View>
        <View style={[styles.rightCol, { borderLeftColor: 'rgba(199,196,216,0.2)' }]}>
          <Text style={[styles.comm, { color: commColor }]}>+Br {comm.toLocaleString()}</Text>
          <Text style={[styles.time, { color: theme?.outline || '#777587' }]}>{timeString(item.created_at)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={[styles.wrap, { backgroundColor: theme?.surface || '#f9f9fc', justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme?.primary || '#155EEF'} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={hideHeader ? ['left', 'right', 'bottom'] : undefined} style={[styles.wrap, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
      {!hideHeader && (
      <View style={[styles.toolbar, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={theme?.onSurface || '#1a1c1e'} />
        </TouchableOpacity>
        <Text style={[styles.toolbarTitle, { color: PRIMARY }]}>Transactions</Text>
        <View style={styles.toolbarRight}>
          <TouchableOpacity
            style={[styles.toolBtn, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}
            onPress={() => setShowDates(true)}
          >
            <MaterialCommunityIcons name="calendar-outline" size={18} color={theme?.onSurfaceVariant || '#41474f'} />
          </TouchableOpacity>
        </View>
      </View>
      )}
      {data.length === 0 ? (
        <View style={styles.emptyBody}>
          <View style={styles.premiumCard}>
            <View style={styles.premiumGlow} />
            <View style={styles.premiumContent}>
              <Text style={styles.premiumLabel}>Commission Earned</Text>
              <Text style={styles.premiumAmount}>Br 0</Text>
              <View style={styles.pendingPill}>
                <MaterialCommunityIcons name="clock-outline" size={15} color="rgba(255,255,255,0.9)" />
                <Text style={styles.pendingPillText}>Br 0 Pending</Text>
              </View>
            </View>
            <View style={styles.premiumIconWrap}>
              <MaterialCommunityIcons name="cash-multiple" size={72} color="rgba(255,255,255,0.25)" />
            </View>
          </View>
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="receipt" size={48} color={theme?.outline || '#717880'} />
            <Text style={[styles.emptyTitle, { color: theme?.onSurface || '#1a1c1e' }]}>No record found</Text>
            <Text style={[styles.emptySub, { color: theme?.outline || '#717880' }]}>You haven't made any transactions yet</Text>
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.persistentFilter, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
            {renderFilterChips()}
          </View>
          <SectionList
            sections={sections}
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            ListHeaderComponent={renderHeader}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(true); }} />}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
      <Modal visible={!!selectedTx} transparent animationType="slide" onRequestClose={() => setSelectedTx(null)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setSelectedTx(null)}>
          <TouchableOpacity activeOpacity={1} style={[styles.sheet, { backgroundColor: theme?.surface || '#fff' }]}>
            <View style={styles.sheetHandle} />
            {selectedTx && (
              <>
                <View style={styles.sheetHead}>
                  <Text style={[styles.sheetTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Order Details</Text>
                  <View style={[styles.sheetStatusBadge, { backgroundColor: (STATUS_DOT[selectedTx.status?.toLowerCase()] || '#6b7280') + '20' }]}>
                    <View style={[styles.sheetStatusDot, { backgroundColor: STATUS_DOT[selectedTx.status?.toLowerCase()] || '#6b7280' }]} />
                    <Text style={[styles.sheetStatusText, { color: STATUS_DOT[selectedTx.status?.toLowerCase()] || '#6b7280' }]}>{selectedTx.status}</Text>
                  </View>
                </View>
                <View style={styles.sheetAmountRow}>
                  <View style={styles.sheetAmountBox}>
                    <Text style={[styles.sheetAmountLabel, { color: theme?.outline || '#717880' }]}>Total</Text>
                    <Text style={[styles.sheetAmountVal, { color: theme?.onSurface || '#1a1c1e' }]}>Br {toN(selectedTx.total_amount).toLocaleString()}</Text>
                  </View>
                  <View style={styles.sheetAmountBox}>
                    <Text style={[styles.sheetAmountLabel, { color: theme?.outline || '#717880' }]}>Commission</Text>
                    <Text style={[styles.sheetAmountVal, { color: '#059669' }]}>+Br {toN(selectedTx.product_commission || selectedTx.commission_amount).toLocaleString()}</Text>
                  </View>
                </View>
                <View style={styles.sheetDivider} />
                <View style={styles.sheetFields}>
                  {renderField('Order', selectedTx.order_number, theme)}
                  {renderField('Buyer', selectedTx.purchaser_name || '-', theme)}
                  {renderField('Phone', selectedTx.purchaser_phone_number || '-', theme)}
                  {renderField('Date', new Date(selectedTx.created_at).toLocaleString(), theme)}
                  {renderField('Affiliate', selectedTx.affiliate_name || '-', theme)}
                  {selectedTx.challenge_name && renderField('Challenge', selectedTx.challenge_name, theme)}
                  {selectedTx.shared_from && renderField('Source', selectedTx.shared_from, theme)}
                </View>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      <Modal visible={showDates} transparent animationType="slide" onRequestClose={() => setShowDates(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setShowDates(false)}>
          <TouchableOpacity activeOpacity={1} style={[styles.sheet, styles.dateSheet, { backgroundColor: theme?.surface || '#fff' }]}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: theme?.onSurface || '#1a1c1e', marginBottom: 12 }]}>Filter by Date</Text>
            <FlatList
              data={dateList}
              keyExtractor={([d]) => d}
              renderItem={({ item: [date, count] }) => (
                <TouchableOpacity
                  style={[styles.dateItem, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}
                  onPress={() => setShowDates(false)}
                >
                  <View style={styles.dateItemLeft}>
                    <MaterialCommunityIcons name="calendar-month" size={18} color={theme?.onSurfaceVariant || '#41474f'} />
                    <Text style={[styles.dateItemText, { color: theme?.onSurface || '#1a1c1e' }]}>{date}</Text>
                  </View>
                  <View style={styles.dateItemBadge}><Text style={styles.dateItemCount}>{count}</Text></View>
                </TouchableOpacity>
              )}
              showsVerticalScrollIndicator={false}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

function renderField(label: string, value: string, theme: any) {
  return (
    <View style={styles.fieldRow}>
      <Text style={[styles.fieldLabel, { color: theme?.outline || '#717880' }]}>{label}</Text>
      <Text style={[styles.fieldVal, { color: theme?.onSurface || '#1a1c1e' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  headerWrap: { marginBottom: 4 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  backBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  toolbarTitle: { flex: 1, fontSize: 22, fontWeight: '700' },
  toolbarRight: { flexDirection: 'row', gap: 8 },
  toolBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  /* Premium summary card */
  premiumCard: {
    borderRadius: 24,
    overflow: 'hidden',
    padding: 24,
    backgroundColor: PRIMARY,
    position: 'relative',
    marginBottom: 16,
    shadowColor: '#155EEF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 8,
  },
  premiumGlow: {
    position: 'absolute',
    top: -40,
    right: -48,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  premiumContent: { position: 'relative', zIndex: 1 },
  premiumLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
  },
  premiumAmount: { fontSize: 36, fontWeight: '800', color: '#ffffff', marginBottom: 14 },
  pendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  pendingPillText: { fontSize: 12, fontWeight: '500', color: '#ffffff' },
  premiumIconWrap: { position: 'absolute', right: 16, bottom: 14 },

  /* Quick insights */
  insightsRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  insightCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
  },
  insightLabel: { fontSize: 10, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 6, marginBottom: 2 },
  insightVal: { fontSize: 16, fontWeight: '700' },

  /* Filter chips */
  persistentFilter: { paddingHorizontal: 16, paddingBottom: 10 },
  chipsWrap: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 14, fontWeight: '500' },

  /* Sections */
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  sectionLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1.2 },
  sectionCount: { fontSize: 12, fontWeight: '600' },

  /* Transaction rows */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  mid: { flex: 1, marginRight: 12, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  name: { fontSize: 16, fontWeight: '600', flex: 1 },
  totalAmt: { fontSize: 13, fontWeight: '500', marginLeft: 8 },
  subRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orderNum: { fontSize: 12, flex: 1, marginRight: 8 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeDot: { width: 7, height: 7, borderRadius: 3.5 },
  statusBadgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  rightCol: {
    alignItems: 'flex-end',
    borderLeftWidth: 1,
    paddingLeft: 14,
  },
  comm: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  time: { fontSize: 11, fontWeight: '500' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24,
    paddingTop: 12, paddingBottom: 40, maxHeight: '80%',
  },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#d1d5db', alignSelf: 'center', marginBottom: 16 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  sheetStatusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  sheetStatusDot: { width: 6, height: 6, borderRadius: 3 },
  sheetStatusText: { fontSize: 12, fontWeight: '600' },
  sheetAmountRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  sheetAmountBox: { flex: 1, borderRadius: 12, padding: 12, backgroundColor: 'rgba(0,0,0,0.03)' },
  sheetAmountLabel: { fontSize: 11, fontWeight: '500', marginBottom: 2 },
  sheetAmountVal: { fontSize: 16, fontWeight: '700' },
  sheetDivider: { height: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginBottom: 12 },
  sheetFields: { gap: 8 },
  fieldRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '500' },
  fieldVal: { fontSize: 13, fontWeight: '600', maxWidth: '60%', textAlign: 'right' },
  dateSheet: { paddingBottom: 24 },
  dateItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, marginBottom: 6,
  },
  dateItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateItemText: { fontSize: 14, fontWeight: '600' },
  dateItemBadge: {
    minWidth: 24, height: 24, borderRadius: 12,
    backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
  },
  dateItemCount: { fontSize: 12, fontWeight: '700', color: '#fff' },
  emptyBody: { flex: 1, paddingHorizontal: 16 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: 12 },
  emptySub: { fontSize: 13, fontWeight: '500', marginTop: 4 },
});
