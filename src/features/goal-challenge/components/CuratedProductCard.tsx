import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import type { ChallengeProduct } from '../types';
import { isHiddenCategory } from '../utils/category';
import { formatETB, formatSignedETB } from '../utils/format';
import { fill } from '../utils/text';
import { gcLayout, gcMint, gcRadius, gcType, softTint, space } from '../theme';

interface CuratedProductCardProps {
  product: ChallengeProduct;
  onOrder: (productId: string) => void;
  onShare: (product: ChallengeProduct) => void;
}

function CuratedProductCardComponent({ product, onOrder, onShare }: CuratedProductCardProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useLanguage();
  const commissionTint = softTint(gcMint, scheme);
  const tag = product.tags[0];

  return (
    <View style={[styles.card, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
      <View style={styles.topRow}>
        <View style={styles.imageWrap}>
          {product.image_url ? (
            <Image
              source={{ uri: product.image_url }}
              placeholder={product.blurhash ? { blurhash: product.blurhash } : undefined}
              contentFit="cover"
              transition={150}
              cachePolicy="memory-disk"
              style={[styles.image, { backgroundColor: theme.surfaceContainerHigh }]}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View style={[styles.image, styles.imagePlaceholder, { backgroundColor: theme.surfaceContainerHigh }]}>
              <MaterialCommunityIcons name="package-variant-closed" size={28} color={theme.outline} />
            </View>
          )}
          {tag ? (
            <View style={styles.tagBadge}>
              <Text style={styles.tagText} numberOfLines={1}>
                {tag}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {product.category && !isHiddenCategory(product.category) ? (
            <Text style={[styles.category, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {product.category.toUpperCase()}
            </Text>
          ) : null}
          <Text style={[styles.name, { color: theme.onSurface }]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.price, { color: theme.onSurface }]} numberOfLines={1}>
            {formatETB(product.price)}
          </Text>
          {product.commission !== null ? (
            <View style={[styles.commissionPill, { backgroundColor: commissionTint.background }]}>
              <MaterialCommunityIcons name="cash-multiple" size={14} color={commissionTint.text} />
              <Text style={[styles.commissionText, { color: commissionTint.text }]} numberOfLines={1}>
                {fill(t('gc_commission'), { amount: formatSignedETB(product.commission) })}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.secondaryButton, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}
          onPress={() => onShare(product)}
          accessibilityRole="button"
          accessibilityLabel={`${t('gc_share_telegram')}, ${product.name}`}
        >
          <MaterialCommunityIcons name="send-outline" size={18} color={theme.onSurface} />
          <Text style={[styles.secondaryLabel, { color: theme.onSurface }]} numberOfLines={1}>
            {t('gc_share_telegram')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: theme.primary }]}
          onPress={() => onOrder(product.id)}
          accessibilityRole="button"
          accessibilityLabel={`${t('gc_order_now')}, ${product.name}`}
        >
          <MaterialCommunityIcons name="cart-outline" size={18} color={theme.onPrimary} />
          <Text style={[styles.primaryLabel, { color: theme.onPrimary }]} numberOfLines={1}>
            {t('gc_order_now')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export const CuratedProductCard = memo(CuratedProductCardComponent);

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: space(3),
    gap: space(3),
  },
  topRow: {
    flexDirection: 'row',
    gap: space(3),
  },
  imageWrap: {
    width: 92,
    height: 92,
    borderRadius: gcRadius.md,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagBadge: {
    position: 'absolute',
    left: space(1.5),
    bottom: space(1.5),
    maxWidth: '90%',
    paddingHorizontal: space(2),
    paddingVertical: 2,
    borderRadius: gcRadius.sm,
    backgroundColor: 'rgba(9,18,38,0.72)',
  },
  tagText: {
    ...gcType.label,
    fontSize: 10,
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
    gap: space(1),
  },
  category: {
    ...gcType.label,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  name: {
    ...gcType.title,
    fontSize: 15,
    lineHeight: 20,
  },
  price: {
    fontFamily: 'Inter_700Bold',
    fontSize: 19,
    lineHeight: 24,
  },
  commissionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space(1),
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: gcRadius.sm,
  },
  commissionText: {
    ...gcType.label,
    fontSize: 11,
  },
  actions: {
    flexDirection: 'row',
    gap: space(2),
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1.5),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    borderWidth: 1,
    paddingHorizontal: space(2),
  },
  secondaryLabel: {
    ...gcType.label,
    fontSize: 12,
    flexShrink: 1,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1.5),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    paddingHorizontal: space(2),
  },
  primaryLabel: {
    ...gcType.label,
    fontSize: 12,
    flexShrink: 1,
  },
});
