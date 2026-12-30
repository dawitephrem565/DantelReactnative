import {
    HeartIcon,
    PlusIcon
} from '@/components/ui/icons';
import { Typography } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { Product, useNavigation } from '@/context/NavigationContext';
import { useTheme } from '@/hooks/use-theme';
import {
    Ionicons
} from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    FlatList,
    Image,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PAGE_LIMIT = 10;

// Native pure CSS/Animated Shimmer Skeleton Element
function ShimmerCard() {
    const shimmerAnim = useRef(new Animated.Value(0.3)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(shimmerAnim, {
                    toValue: 1,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(shimmerAnim, {
                    toValue: 0.3,
                    duration: 800,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, [shimmerAnim]);

    return (
        <View style={styles.skeletonCard}>
            <Animated.View style={[styles.skeletonImage, { opacity: shimmerAnim }]} />
            <View style={styles.skeletonInfo}>
                <Animated.View style={[styles.skeletonLineShort, { opacity: shimmerAnim }]} />
                <Animated.View style={[styles.skeletonLineLong, { opacity: shimmerAnim }]} />
                <View style={styles.skeletonPriceRow}>
                    <Animated.View style={[styles.skeletonLineMedium, { opacity: shimmerAnim }]} />
                    <Animated.View style={[styles.skeletonCircle, { opacity: shimmerAnim }]} />
                </View>
            </View>
        </View>
    );
}

export default function SearchedResult() {
    const { searchKeyword, navigateTo, goBack } = useNavigation();
    const theme = useTheme();
    const { t } = useLanguage();

    const [products, setProducts] = useState<Product[]>([]);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [likedProducts, setLikedProducts] = useState<Set<string>>(new Set());

    const [error, setError] = useState(false);
    const [didYouMean, setDidYouMean] = useState<string | null>(null);
    const activeRequest = useRef<AbortController | null>(null);

    const fetchFrom = (origin: string, pageNum: number, signal: AbortSignal) => {
        const url = `${origin}/mobileapi/searchedkey?q=${encodeURIComponent((searchKeyword || '').trim())}&page=${pageNum}&limit=${PAGE_LIMIT}`;
        return fetch(url, { signal, headers: { Accept: 'application/json' } }).then((res) => {
            if (!res.ok) throw new Error('search_failed');
            return res.json();
        });
    };

    const fetchSearchResults = useCallback(async (pageNum: number, replace = false) => {
        if (!replace && activeRequest.current) return;
        activeRequest.current?.abort();
        const controller = new AbortController();
        activeRequest.current = controller;
        setLoading(true);
        setError(false);
        if (replace) {
            setProducts([]);
            setDidYouMean(null);
        }
        const keyword = (searchKeyword || '').trim();
        if (!keyword) {
            setLoading(false);
            setHasMore(false);
            activeRequest.current = null;
            return;
        }
        const timeout = setTimeout(() => controller.abort(), 25000);
        try {
            const origin = (process.env.EXPO_PUBLIC_COMMERCE_ORIGIN || 'https://dantel.org').replace(/\/+$/, '');
            let data: any;
            try {
                data = await fetchFrom(origin, pageNum, controller.signal);
            } catch (e: any) {
                if (origin === 'https://dantel.org' || e?.name === 'AbortError') throw e;
                data = await fetchFrom('https://dantel.org', pageNum, controller.signal);
            }
            if (activeRequest.current !== controller) return;
            const fetched: Product[] | null = Array.isArray(data?.search_results)
                ? data.search_results
                : Array.isArray(data?.results)
                    ? data.results
                    : null;
            if (!fetched) throw new Error('invalid_search_response');
            setProducts(prev => replace ? fetched : [...prev, ...fetched.filter(p => !prev.some(x => x.id === p.id))]);
            setPage(pageNum);
            setDidYouMean(typeof data.did_you_mean === 'string' ? data.did_you_mean : null);
            setHasMore(
                data.has_more === true ||
                (typeof data.total_count === 'number' && pageNum * PAGE_LIMIT < data.total_count)
            );
        } catch (e: any) {
            if (activeRequest.current === controller && e?.name !== 'AbortError') setError(true);
        } finally {
            clearTimeout(timeout);
            if (activeRequest.current === controller) {
                setLoading(false);
                setRefreshing(false);
                activeRequest.current = null;
            }
        }
    }, [searchKeyword]);

    useEffect(() => {
        setPage(1);
        fetchSearchResults(1, true);
        return () => {
            activeRequest.current?.abort();
            activeRequest.current = null;
        };
    }, [fetchSearchResults]);

    const handleLoadMore = () => {
        if (!loading && !error && hasMore && !activeRequest.current) fetchSearchResults(page + 1);
    };

    const handleRefresh = () => {
        setRefreshing(true);
        setPage(1);
        setHasMore(true);
        fetchSearchResults(1, true);
    };

    const toggleLike = (productId: string) => {
        setLikedProducts((prev) => {
            const next = new Set(prev);
            next.has(productId) ? next.delete(productId) : next.add(productId);
            return next;
        });
    };

    const renderProduct = ({ item }: { item: Product }) => (
        <TouchableOpacity
            style={[styles.productCard, { backgroundColor: theme.surface, borderColor: theme.surfaceVariant }]}
            activeOpacity={0.85}
            onPress={() => navigateTo('product', item)}
        >
            <View style={[styles.productImageWrapper, { backgroundColor: theme.surfaceVariant }]}>
                <Image source={{ uri: item.product_image }} style={styles.productImage} />
                <TouchableOpacity onPress={() => toggleLike(item.id)} style={[styles.heartButton, { backgroundColor: theme.surface }]}>
                    <HeartIcon filled={likedProducts.has(item.id)} color={likedProducts.has(item.id) ? theme.secondary : theme.onSurface} size={16} />
                </TouchableOpacity>
            </View>
            <View style={styles.productInfo}>
                <Text style={[styles.productCategory, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                    {item.product_category || 'Featured Find'}
                </Text>
                <Text style={[styles.productName, { color: theme.onSurface }]} numberOfLines={2}>
                    {item.product_name}
                </Text>
                <View style={styles.priceRow}>
                    <Text style={[styles.price, { color: theme.primary }]}>Br {item.product_price?.toLocaleString()}</Text>
                    <TouchableOpacity style={[styles.plusBtn, { backgroundColor: theme.onSurface }]} onPress={() => navigateTo('product', item)}>
                        <PlusIcon color={theme.surface} size={12} />
                    </TouchableOpacity>
                </View>
            </View>
        </TouchableOpacity>
    );

    const renderFooter = () => {
        if (!loading || products.length === 0) return <View style={{ height: 40 }} />;
        return (
            <View style={styles.footerLoader}>
                <ActivityIndicator color={theme.primary} size="small" />
                <Text style={[styles.loadingText, { color: theme.onSurfaceVariant }]}>{t('loading_more')}</Text>
            </View>
        );
    };

    const renderEmptyState = () => {
        if (loading) return null;
        if (error) {
            return (
                <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>
                        {t('search_failed_title')}
                    </Text>
                    <Text style={[styles.emptySubtitle, { color: theme.onSurfaceVariant }]}>
                        {t('search_failed_body')}
                    </Text>
                    <TouchableOpacity
                        style={[styles.retryButton, { backgroundColor: theme.primary }]}
                        onPress={() => fetchSearchResults(1, true)}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.retryText, { color: theme.onPrimary }]}>{t('gc_retry')}</Text>
                    </TouchableOpacity>
                </View>
            );
        }
        return (
            <View style={styles.emptyContainer}>
                <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>
                    {didYouMean ? t('no_exact_matches') : t('no_results')}
                </Text>
                {didYouMean ? (
                    <TouchableOpacity
                        onPress={() => navigateTo('search_results', { keyword: didYouMean })}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.suggestionLink, { color: theme.primary }]}>
                            {`Search for "${didYouMean}"`}
                        </Text>
                    </TouchableOpacity>
                ) : (
                    <Text style={[styles.emptySubtitle, { color: theme.onSurfaceVariant }]}>
                        {t('try_different')}
                    </Text>
                )}
            </View>
        );
    };

    return (
        <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: theme.background }]}>
            {/* CLEAN UPGRADED TOOLBAR */}
            <View style={[styles.header, { borderColor: theme.surfaceVariant }]}>
                <TouchableOpacity
                    style={[styles.iconCircle, { backgroundColor: theme.surfaceVariant }]}
                    onPress={() => goBack()}
                    activeOpacity={0.7}
                >
                    <Ionicons name="arrow-back" size={22} color="#0F172A" />
                </TouchableOpacity>
                <View style={styles.titleWrapper}>
                    <Text style={[styles.querySummaryText, { color: theme.onSurface }]} numberOfLines={1}>
                        {searchKeyword || 'Search Results'}
                    </Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

            {error && products.length > 0 && (
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => fetchSearchResults(page, false)}
                    style={{ padding: 16 }}
                >
                    <Text style={{ color: theme.onSurface }}>{t('search_failed_title')}</Text>
                </TouchableOpacity>
            )}
            {loading && products.length === 0 ? (
                /* SKELETON SHIMMER GRID CONTAINER */
                <FlatList
                    data={[1, 2, 3, 4, 5, 6]}
                    keyExtractor={(item) => String(item)}
                    renderItem={() => <ShimmerCard />}
                    numColumns={2}
                    columnWrapperStyle={styles.columnWrapper}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                />
            ) : (
                <FlatList
                    data={products}
                    keyExtractor={(item) => item.id}
                    renderItem={renderProduct}
                    numColumns={2}
                    ListFooterComponent={renderFooter}
                    ListEmptyComponent={renderEmptyState}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.25}
                    showsVerticalScrollIndicator={false}
                    columnWrapperStyle={styles.columnWrapper}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.primary} />
                    }
                />
            )}
        </SafeAreaView>
    );
}

const { width } = Dimensions.get('window');
const HORIZONTAL_PADDING = 24;
const GAP = 12;
const cardWidth = (width - HORIZONTAL_PADDING * 2 - GAP) / 2;

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 8,
        paddingBottom: 16,
        borderBottomWidth: 1,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    titleWrapper: { flex: 1, alignItems: 'center', paddingHorizontal: 12 },
    querySummaryText: { ...Typography.title, fontSize: 18, fontWeight: '700' },
    listContent: { paddingVertical: 16, paddingBottom: 40 },
    columnWrapper: {
        paddingHorizontal: HORIZONTAL_PADDING,
        gap: GAP,
        marginBottom: GAP,
    },
    productCard: {
        width: cardWidth,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
    },
    productImageWrapper: { width: '100%', aspectRatio: 0.95, position: 'relative' },
    productImage: { width: '100%', height: '100%', resizeMode: 'cover' },
    heartButton: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 30,
        height: 30,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
    },
    productInfo: { padding: 10, gap: 3 },
    productCategory: { ...Typography.label, fontSize: 10 },
    productName: { ...Typography.body, fontWeight: '700' },
    priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
    price: { ...Typography.title, fontSize: 14 },
    plusBtn: {
        width: 24,
        height: 24,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    footerLoader: { alignItems: 'center', paddingVertical: 20, gap: 8 },
    loadingText: { ...Typography.body, fontSize: 12 },
    emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, marginTop: 80 },
    emptyTitle: { ...Typography.title },
    emptySubtitle: { ...Typography.body, textAlign: 'center', lineHeight: 18 },
    retryButton: {
        marginTop: 16,
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 24,
    },
    retryText: { ...Typography.title, fontSize: 14 },
    suggestionLink: {
        ...Typography.title,
        fontSize: 15,
        marginTop: 12,
        textDecorationLine: 'underline',
    },

    // Shimmer UI Elements
    skeletonCard: {
        width: cardWidth,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        backgroundColor: '#ffffff',
    },
    skeletonImage: {
        width: '100%',
        aspectRatio: 0.95,
        backgroundColor: '#edf2f7',
    },
    skeletonInfo: {
        padding: 10,
        gap: 6,
    },
    skeletonLineShort: {
        width: '40%',
        height: 10,
        borderRadius: 4,
        backgroundColor: '#edf2f7',
    },
    skeletonLineLong: {
        width: '85%',
        height: 14,
        borderRadius: 4,
        backgroundColor: '#edf2f7',
    },
    skeletonPriceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 4,
    },
    skeletonLineMedium: {
        width: '50%',
        height: 14,
        borderRadius: 4,
        backgroundColor: '#edf2f7',
    },
    skeletonCircle: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#edf2f7',
    },
});