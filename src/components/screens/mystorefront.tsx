import { useMemo } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { Typography, Shapes, Spacing } from '@/constants/theme';

// --- EMBEDDED DASHBOARD SCREEN MODULE ---
import StoreDashboardScreen from './StoreDashboardScreen';

export default function MyStorefrontScreen() {
    const router = useRouter();
    const theme = useTheme();
    const { storeId, ownerId } = useLocalSearchParams<{ storeId: string; ownerId: string }>();
    const storeIds = useMemo(() => storeId ? [storeId] : [], [storeId]);

    return (
        <SafeAreaView style={[styles.safeAreaFrame, { backgroundColor: theme.background }]}>
            {/* Top Sticky Action Bar Header */}
            <View style={[styles.backNavigationHeader, { backgroundColor: theme.surface, borderBottomColor: theme.outlineVariant }]}>
                <TouchableOpacity
                    style={styles.backButtonLayout}
                    onPress={() => router.back()}
                    activeOpacity={0.7}
                >
                    <View style={[styles.backIconCircle, { backgroundColor: theme.surfaceContainer }]}>
                        <Text style={[styles.backArrowText, { color: theme.onSurface }]}>←</Text>
                    </View>
                    <Text style={[styles.backButtonText, { color: theme.onSurface }]}>Back to Hub Dashboard</Text>
                </TouchableOpacity>
            </View>

            {/* Store Dashboard Full Screen Wrapper Content View */}
            <View style={styles.contentContainer}>
                <StoreDashboardScreen storeId={storeId || ''} storeIds={storeIds} ownerId={ownerId || ''} />
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeAreaFrame: { flex: 1 },
    backNavigationHeader: {
        height: 60,
        borderBottomWidth: 1,
        justifyContent: 'center',
        paddingHorizontal: Spacing.md,
        paddingTop: Spacing.sm,
    },
    backButtonLayout: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    backIconCircle: {
        width: 32,
        height: 32,
        borderRadius: Shapes.full,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backArrowText: { ...Typography.titleMd, marginTop: -2 },
    backButtonText: { ...Typography.labelLg },
    contentContainer: { flex: 1 },
});