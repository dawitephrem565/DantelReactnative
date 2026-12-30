import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { getNativeUid } from '@/lib/authHelper.native';
import { getLens } from '@/lib/lens';
import { supabase } from '@/lib/supabaseClient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
interface OrderTrackingItem {
    order_id: string;
    client_id: string;
    order_number: string;
    order_channel: string | null;
    product_id: string;
    product_name: string;
    product_image: string | null;
    quantity: number;
    total_amount: number;
    created_at: string;
    buyer_milestone: string;
    product_stock_milestone: string;
    logistics_milestone: string;
    raw_order_status: string;
}

export default function OrderHistoryScreen({ hideHeader }: { hideHeader?: boolean } = {}) {
    const theme = useTheme() as any;
    const { t } = useLanguage();
    const [orders, setOrders] = useState<OrderTrackingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const userUid = getNativeUid();

    const fetchOrderHistory = async () => {
        if (!userUid) {
            setLoading(false);
            return;
        }

        try {
            // Shop role: show only direct in-app orders. The view isn't defined in the
            // repo and we can't reach the live DB from here, so this is runtime-resilient:
            // try shared_from='in_app_order'; if that column doesn't exist, fall back to
            // the unfiltered query so the Orders screen never regresses.
            const buildQuery = (withFilter: boolean) => {
                let q = supabase
                    .from('user_universal_order_tracking')
                    .select('*')
                    .eq('client_id', userUid);
                if (withFilter) q = q.eq('shared_from', 'in_app_order');
                return q.order('created_at', { ascending: false });
            };

            if (getLens() === 'shop') {
                let { data, error } = await buildQuery(true);
                if (error) {
                    const fallback = await buildQuery(false);
                    data = fallback.data;
                    error = fallback.error;
                }
                if (error) throw error;
                if (data) setOrders(data as OrderTrackingItem[]);
            } else {
                const { data, error } = await buildQuery(false);
                if (error) throw error;
                if (data) setOrders(data as OrderTrackingItem[]);
            }
        } catch (err) {
            console.error('Error fetching order tracking metrics:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchOrderHistory();
    }, [userUid]);

    const handleRefresh = () => {
        setRefreshing(true);
        fetchOrderHistory();
    };

    // Maps the logistics and pipeline status fields down to matching style presets
    const getStatusStyleTreatment = (status: string) => {
        const standardized = status?.toLowerCase() || '';
        if (standardized.includes('delivered') || standardized.includes('confirmed') || standardized.includes('verified')) {
            return { container: styles.badgeSuccess, text: styles.textSuccess };
        }
        if (standardized.includes('cancelled') || standardized.includes('out of stock')) {
            return { container: styles.badgeDanger, text: styles.textDanger };
        }
        // Default treatment covers pending tracking operations smoothly
        return { container: styles.badgeWarning, text: styles.textWarning };
    };

    const renderOrderItem = ({ item }: { item: OrderTrackingItem }) => {
        const statusTreatment = getStatusStyleTreatment(item.logistics_milestone);

        return (

            <View style={[styles.orderCard, { borderColor: theme?.outlineVariant || '#E2E8F0' }]}>
                <View style={styles.cardHeader}>
                    <View style={styles.productImageWrapper}>
                        {item.product_image ? (
                            <Image
                                source={{ uri: item.product_image }}
                                style={styles.productImage}
                                resizeMode="cover"
                            />
                        ) : (
                            <View style={[styles.imagePlaceholder, { backgroundColor: theme?.surfaceVariant || '#F1F5F9' }]}>
                                <Feather name="box" size={24} color={theme?.onSurfaceVariant || '#94A3B8'} />
                            </View>
                        )}
                    </View>

                    <View style={styles.orderDetailsContainer}>
                        <View style={styles.titlePriceRow}>
                            <Text style={[styles.productName, { color: theme?.onSurface || '#0F172A' }]} numberOfLines={1}>
                                {item.product_name}
                            </Text>
                            <Text style={[styles.totalAmount, { color: theme?.onSurface || '#0F172A' }]}>
                                ${item.total_amount.toFixed(2)}
                            </Text>
                        </View>

                        <Text style={[styles.orderNumberText, { color: theme?.onSurfaceVariant || '#64748B' }]}>
                            #{item.order_number}
                        </Text>

                        <View style={styles.badgeRow}>
                            <View style={[styles.statusBadge, statusTreatment.container]}>
                                <Text style={[styles.badgeText, statusTreatment.text]}>
                                    {item.logistics_milestone}
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>

                {/* Detailed Milestone Footers derived directly from your Custom View Columns */}
                {(item.raw_order_status !== 'delivered' && item.raw_order_status !== 'cancelled') && (
                    <View style={[styles.milestoneSection, { borderTopColor: theme?.outlineVariant || '#F1F5F9' }]}>
                        <View style={styles.milestoneRow}>
                            <Ionicons name="call-outline" size={14} color="#64748B" />
                            <Text style={styles.milestoneText} numberOfLines={1}>
                                {item.buyer_milestone}
                            </Text>
                        </View>
                        <View style={styles.milestoneRow}>
                            <Ionicons name="cube-outline" size={14} color="#64748B" />
                            <Text style={styles.milestoneText} numberOfLines={1}>
                                {item.product_stock_milestone}
                            </Text>
                        </View>
                    </View>
                )}
            </View>
        );
    };

    if (loading) {
        return (
            <View style={[styles.centerLayout, { backgroundColor: '#F8F9FB' }]}>
                <ActivityIndicator size="large" color={theme?.primary || '#155EEF'} />
            </View>
        );
    }

    return (
        <SafeAreaView edges={hideHeader ? [] : ['top']} style={styles.mainContainer}>
            {/* Top Header Match Action Matrix */}
            {!hideHeader && (
            <View style={styles.appBarFrame}>
                <TouchableOpacity style={styles.iconTapArea}>
                    <Feather name="menu" size={24} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.appBarTitle}>{t('order_history_title')}</Text>
                <TouchableOpacity style={styles.iconTapArea}>
                    <Feather name="search" size={22} color="#0F172A" />
                </TouchableOpacity>
            </View>
            )}
            <FlatList
                data={orders}
                keyExtractor={(item) => item.order_id}
                renderItem={renderOrderItem}
                contentContainerStyle={styles.listScrollPadding}
                showsVerticalScrollIndicator={false}
                refreshing={refreshing}
                onRefresh={handleRefresh}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Feather name="shopping-bag" size={48} color="#94A3B8" />
                        <Text style={styles.emptyText}>{t('no_orders')}</Text>
                    </View>
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    mainContainer: { flex: 1 },
    centerLayout: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    appBarFrame: {
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9'
    },
    iconTapArea: { padding: 4, justifyContent: 'center', alignItems: 'center' },
    appBarTitle: { fontSize: 20, fontWeight: '700', color: '#0B1220' },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginTop: 20,
        marginBottom: 12
    },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
    seeAllText: { fontSize: 14, fontWeight: '600', color: '#155EEF' },
    listScrollPadding: { paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
    orderCard: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderRadius: 16,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.02,
        shadowRadius: 6,
        elevation: 2
    },
    cardHeader: { flexDirection: 'row', gap: 14 },
    productImageWrapper: { width: 80, height: 80, borderRadius: 12, overflow: 'hidden' },
    productImage: { width: '100%', height: '100%' },
    imagePlaceholder: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
    orderDetailsContainer: { flex: 1, justifyContent: 'center' },
    titlePriceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
    productName: { fontSize: 15, fontWeight: '700', flex: 1 },
    totalAmount: { fontSize: 16, fontWeight: '700' },
    orderNumberText: { fontSize: 13, marginTop: 2, marginBottom: 8 },
    badgeRow: { flexDirection: 'row' },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    badgeText: { fontSize: 12, fontWeight: '600' },
    milestoneSection: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 6 },
    milestoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    milestoneText: { fontSize: 12, color: '#475569', fontWeight: '500', flex: 1 },
    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
    emptyText: { fontSize: 14, color: '#64748B', fontWeight: '500' },

    // Status Color Schemes
    badgeSuccess: { backgroundColor: '#E2FBEA' },
    textSuccess: { color: '#0E622F' },
    badgeWarning: { backgroundColor: '#FFF3E0' },
    textWarning: { color: '#E65100' },
    badgeDanger: { backgroundColor: '#FEE2E2' },
    textDanger: { color: '#991B1B' }
});