import {
    ArrowLeftIcon,
    HeartIcon,
    PlusIcon
} from '@/components/ui/icons';
import { Product, useNavigation } from '@/context/NavigationContext';
import { useTheme } from '@/hooks/use-theme';
import { Typography } from '@/constants/theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Dimensions,
    FlatList,
    Image,
    Platform,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PAGE_LIMIT = 10;

export default function SearchedResult() {
    const { searchKeyword, navigateTo, goBack } = useNavigation();
    const theme = useTheme();

    const [products, setProducts] = useState<Product[]>([]);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [likedProducts, setLikedProducts] = useState<Set<string>>(new Set());

    const isFetching = useRef(false);

    const fetchSearchResults = useCallback(async (pageNum: number, replace = false) => {
        if (isFetching.current) return;
        isFetching.current = true;
        if (!replace) setLoading(true);

        try {
    const encodedQuery = encodeURIComponent(searchKeyword || '');
    const baseApiUrl = `https://dantel3.vercel.app/api/search?q=${encodedQuery}&page=${pageNum}&limit=${PAGE_LIMIT}`;

    // Use allorigins proxy which doesn't require clicking an activation button
    const url = Platform.OS === 'web'
        ? `https://corsproxy.io/?url=${encodeURIComponent(baseApiUrl)}`
        : baseApiUrl;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    let fetched: Product[] = [];
    try {
        const wrapperData = await res.json();
        if (Platform.OS === 'web') {
            // For corsproxy.io, it returns the raw json object directly.
            // Some proxies wrap it in `contents` (like allorigins), so we handle both.
            if (wrapperData && typeof wrapperData.contents === 'string' && wrapperData.contents !== "undefined") {
                const jsonData = JSON.parse(wrapperData.contents);
                fetched = jsonData.selection_search_product || jsonData.data || jsonData.products || jsonData || [];
            } else {
                fetched = wrapperData.selection_search_product || wrapperData.data || wrapperData.products || wrapperData || [];
            }
        } else {
            // Native direct payload
            fetched = wrapperData.selection_search_product || wrapperData.data || wrapperData.products || wrapperData || [];
        }
    } catch (e) {
        console.error("Failed to parse JSON", e);
    }

    // Ensure fetched is strictly an array before modifying state
    if (!Array.isArray(fetched)) {
        fetched = [];
    }

    if (replace) {
        setProducts(fetched);
    } else {
        setProducts((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const newItems = fetched.filter((p) => !existingIds.has(p.id));
            return [...prev, ...newItems];
        });
    }

    setHasMore(fetched.length === PAGE_LIMIT);
}  catch (e) {
            console.error('Search extraction interface encountered an exception:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
            isFetching.current = false;
        }
    }, [searchKeyword]);

    useEffect(() => {
        setPage(1);
        fetchSearchResults(1, true);
    }, [searchKeyword, fetchSearchResults]);

    const handleLoadMore = () => {
        if (!loading && hasMore && !isFetching.current) {
            const nextPage = page + 1;
            setPage(nextPage);
            fetchSearchResults(nextPage, false);
        }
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
        if (!loading) return <View style={{ height: 40 }} />;
        return (
            <View style={styles.footerLoader}>
                <ActivityIndicator color={theme.primary} size="small" />
                <Text style={[styles.loadingText, { color: theme.onSurfaceVariant }]}>Searching matching items...</Text>
            </View>
        );
    };

    const renderEmptyState = () => {
        if (loading) return null;
        return (
            <View style={styles.emptyContainer}>
                <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>No Results Found</Text>
                <Text style={[styles.emptySubtitle, { color: theme.onSurfaceVariant }]}>
                    We couldn't find matches for "{searchKeyword || 'your search'}". Try checking your spelling or using different keywords.
                </Text>
            </View>
        );
    };

    return (
        <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: theme.background }]}>
            <View style={[styles.header, { borderColor: theme.surfaceVariant }]}>
                <TouchableOpacity 
                    style={[styles.iconCircle, { backgroundColor: theme.surfaceVariant }]} 
                    onPress={() => goBack()}
                    activeOpacity={0.7}
                >
                    <ArrowLeftIcon color={theme.onSurface} size={20} />
                </TouchableOpacity>
                <View style={styles.titleWrapper}>
                    <Text style={[styles.headerLabel, { color: theme.onSurfaceVariant }]}>Search Results</Text>
                    <Text style={[styles.querySummaryText, { color: theme.onSurface }]} numberOfLines={1}>
                        "{searchKeyword || 'All Products'}"
                    </Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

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
    headerLabel: { ...Typography.label, textTransform: 'uppercase' },
    querySummaryText: { ...Typography.title, marginTop: 1 },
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
});