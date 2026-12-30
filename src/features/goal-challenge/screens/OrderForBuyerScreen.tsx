import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ADDIS_SUBCITIES, ETHIOPIAN_CITIES } from '@/constants/locations';
import { useLanguage } from '@/context/LanguageContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { ErrorState } from '../components/ErrorState';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useGoalProgress } from '../hooks/use-goal-data';
import { useOrderForBuyer } from '../hooks/use-goal-mutations';
import { useCuratedProducts } from '../hooks/use-orders';
import type { ChallengeProduct } from '../types';
import { formatETB, formatSignedETB } from '../utils/format';
import { normalizeBuyerPhone } from '../utils/phone';
import { fill } from '../utils/text';
import { gcLayout, gcMint, gcRadius, gcType, softTint, space } from '../theme';

type PickerKind = 'city' | 'subcity';

interface PickerOption {
  label: string;
  value: string;
}

export default function OrderForBuyerScreen() {
  const params = useLocalSearchParams<{
    productId?: string;
    priceRequestId?: string;
    buyerName?: string;
    buyerPhone?: string;
    quotedPrice?: string;
  }>();
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
  const router = useRouter();
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useLanguage();
  const curated = useCuratedProducts();
  const progress = useGoalProgress();
  const mutation = useOrderForBuyer();

  const products = curated.products;
  const [productId, setProductId] = useState<string | null>(params.productId ?? null);
  const [buyerName, setBuyerName] = useState(first(params.buyerName));
  const [buyerPhone, setBuyerPhone] = useState(first(params.buyerPhone));
  const [city, setCity] = useState<PickerOption | null>(null);
  const [subcity, setSubcity] = useState<PickerOption | null>(null);
  const [landmark, setLandmark] = useState('');
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [showProductList, setShowProductList] = useState(false);
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (productId) return;
    if (products.length > 0) setProductId(products[0].id);
  }, [productId, products]);

  const normalizedPhone = useMemo(() => normalizeBuyerPhone(buyerPhone), [buyerPhone]);
  const nameValid = buyerName.trim().length > 1;
  const canSubmit = !!productId && nameValid && !!normalizedPhone && !mutation.isPending;

  const selectedProduct = products.find((item) => item.id === productId) ?? null;
  const priceRequestId = first(params.priceRequestId);
  const quotedPrice = Number(first(params.quotedPrice));
  const displayPrice = priceRequestId && Number.isFinite(quotedPrice) && quotedPrice > 0
    ? quotedPrice
    : selectedProduct?.price ?? null;
  const tier = progress.data?.tier ?? null;
  const counted = progress.data?.counted ?? 0;
  const target = tier?.target ?? 0;
  const ratio = target > 0 ? Math.min(1, counted / target) : 0;
  const canChangeProduct = !params.productId && products.length > 1;

  const pickerOptions: PickerOption[] =
    picker === 'city' ? ETHIOPIAN_CITIES : picker === 'subcity' ? ADDIS_SUBCITIES : [];

  const selectOption = (option: PickerOption) => {
    if (picker === 'city') {
      setCity(option);
      setSubcity(null);
    } else {
      setSubcity(option);
    }
    setPicker(null);
  };

  if (submitted) {
    return (
      <ScreenErrorBoundary>
        <View style={styles.success}>
          <MaterialCommunityIcons name="check-circle-outline" size={56} color={theme.secondary} />
          <Text style={[styles.successTitle, { color: theme.onSurface }]}>{t('gc_submitted_title')}</Text>
          <Text style={[styles.successBody, { color: theme.onSurfaceVariant }]}>{t('gc_submitted_body')}</Text>
          <View style={styles.successButton}>
            <PrimaryButton label={t('gc_done')} onPress={() => router.back()} />
          </View>
        </View>
      </ScreenErrorBoundary>
    );
  }

  const renderProduct = ({ item }: { item: ChallengeProduct }) => {
    const active = item.id === productId;
    return (
      <TouchableOpacity
        onPress={() => {
          setProductId(item.id);
          setShowProductList(false);
        }}
        activeOpacity={0.85}
        style={[
          styles.productOption,
          {
            borderColor: active ? theme.primary : theme.outlineVariant,
            backgroundColor: active ? theme.primaryContainer : theme.surface,
          },
        ]}
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
        accessibilityLabel={`${item.name}, ${formatETB(item.price)}`}
      >
        <Text
          style={[styles.productOptionName, { color: active ? theme.onPrimaryContainer : theme.onSurface }]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        <Text
          style={[styles.productOptionPrice, { color: active ? theme.onPrimaryContainer : theme.onSurfaceVariant }]}
          numberOfLines={1}
        >
          {formatETB(item.price)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenErrorBoundary>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {tier ? (
            <View style={[styles.goalCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
              <View style={styles.goalTop}>
                <View style={[styles.goalTile, { backgroundColor: theme.primaryContainer }]}>
                  <MaterialCommunityIcons name="trophy-outline" size={20} color={theme.onPrimaryContainer} />
                </View>
                <Text style={[styles.goalText, { color: theme.onSurface }]} numberOfLines={1}>
                  {`${tier.name} · ${fill(t('gc_order_position'), { counted, target })}`}
                </Text>
                <View style={[styles.bonusPill, { backgroundColor: theme.primaryContainer }]}>
                  <MaterialCommunityIcons name="star-circle-outline" size={14} color={theme.onPrimaryContainer} />
                  <Text style={[styles.bonusText, { color: theme.onPrimaryContainer }]} numberOfLines={1}>
                    {`${formatSignedETB(tier.reward)} ${t('gc_bonus')}`}
                  </Text>
                </View>
              </View>
              <View style={[styles.goalTrack, { backgroundColor: theme.surfaceContainerHigh }]}>
                <View style={[styles.goalFill, { width: `${ratio * 100}%`, backgroundColor: theme.primary }]} />
              </View>
            </View>
          ) : null}

          {curated.isPending ? (
            <SkeletonBlock height={112} radius={gcRadius.lg} />
          ) : curated.isError ? (
            <ErrorState onRetry={curated.refetch} />
          ) : selectedProduct ? (
            <View style={[styles.productCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
              <View style={styles.productRow}>
                {selectedProduct.image_url ? (
                  <Image
                    source={{ uri: selectedProduct.image_url }}
                    placeholder={selectedProduct.blurhash ? { blurhash: selectedProduct.blurhash } : undefined}
                    contentFit="cover"
                    transition={150}
                    cachePolicy="memory-disk"
                    style={[styles.productImage, { backgroundColor: theme.surfaceContainerHigh }]}
                    accessibilityIgnoresInvertColors
                  />
                ) : (
                  <View
                    style={[
                      styles.productImage,
                      styles.imagePlaceholder,
                      { backgroundColor: theme.surfaceContainerHigh },
                    ]}
                  >
                    <MaterialCommunityIcons name="package-variant-closed" size={28} color={theme.outline} />
                  </View>
                )}

                <View style={styles.productBody}>
                  <Text style={[styles.productName, { color: theme.onSurface }]} numberOfLines={2}>
                    {selectedProduct.name}
                  </Text>
                  <Text style={[styles.productPrice, { color: theme.onSurface }]} numberOfLines={1}>
                    {formatETB(displayPrice)}
                  </Text>
                  {!priceRequestId && selectedProduct.commission !== null ? (
                    <View style={[styles.commissionPill, { backgroundColor: softTint(gcMint, scheme).background }]}>
                      <Text
                        style={[styles.commissionText, { color: softTint(gcMint, scheme).text }]}
                        numberOfLines={1}
                      >
                        {`${formatSignedETB(selectedProduct.commission)} ${t('gc_profit_label')}`}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {canChangeProduct ? (
                  <TouchableOpacity
                    onPress={() => setShowProductList((value) => !value)}
                    style={styles.changeButton}
                    accessibilityRole="button"
                    accessibilityLabel={t('gc_change_product')}
                  >
                    <Text style={[styles.changeText, { color: theme.primary }]}>{t('gc_change_product')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {showProductList ? (
                <FlatList
                  data={products}
                  renderItem={renderProduct}
                  keyExtractor={(item) => item.id}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.productList}
                />
              ) : null}
            </View>
          ) : (
            <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>{t('gc_missing_product')}</Text>
          )}

          <View style={[styles.sectionCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionTile, { backgroundColor: theme.primaryContainer }]}>
                <MaterialCommunityIcons name="truck-outline" size={20} color={theme.onPrimaryContainer} />
              </View>
              <View style={styles.sectionHeading}>
                <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>
                  {t('gc_buyer_delivery_info')}
                </Text>
                <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                  {t('gc_dispatch_note')}
                </Text>
              </View>
              <View style={[styles.codPill, { backgroundColor: theme.primaryContainer }]}>
                <Text style={[styles.codPillText, { color: theme.onPrimaryContainer }]} numberOfLines={1}>
                  {t('gc_cod_order')}
                </Text>
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>
              {t('gc_buyer_name')} <Text style={{ color: theme.error }}>*</Text>
            </Text>
            <View style={[styles.inputWrap, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}>
              <MaterialCommunityIcons name="account-outline" size={18} color={theme.onSurfaceVariant} />
              <TextInput
                value={buyerName}
                onChangeText={setBuyerName}
                onBlur={() => setTouched(true)}
                placeholder={t('gc_buyer_name_placeholder')}
                placeholderTextColor={theme.outline}
                style={[styles.input, { color: theme.onSurface }]}
                autoCapitalize="words"
                maxLength={80}
                accessibilityLabel={t('gc_buyer_name')}
              />
            </View>

            <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>
              {t('gc_buyer_phone')} <Text style={{ color: theme.error }}>*</Text>
            </Text>
            <View style={styles.phoneRow}>
              <View style={[styles.prefix, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}>
                <Text style={styles.prefixFlag}>🇪🇹</Text>
                <Text style={[styles.prefixText, { color: theme.onSurface }]}>+251</Text>
              </View>
              <View
                style={[
                  styles.inputWrap,
                  styles.phoneInput,
                  { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow },
                ]}
              >
                <MaterialCommunityIcons name="phone-outline" size={18} color={theme.onSurfaceVariant} />
                <TextInput
                  value={buyerPhone}
                  onChangeText={setBuyerPhone}
                  onBlur={() => setTouched(true)}
                  placeholder={t('gc_buyer_phone_placeholder')}
                  placeholderTextColor={theme.outline}
                  style={[styles.input, { color: theme.onSurface }]}
                  keyboardType="phone-pad"
                  maxLength={16}
                  accessibilityLabel={t('gc_buyer_phone')}
                  accessibilityHint={t('gc_buyer_phone_hint')}
                />
              </View>
            </View>
            {touched && buyerPhone.length > 0 && !normalizedPhone ? (
              <Text style={[styles.error, { color: theme.error }]}>{t('gc_phone_invalid')}</Text>
            ) : null}

            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>{t('gc_city_hub')}</Text>
                <TouchableOpacity
                  onPress={() => setPicker('city')}
                  style={[styles.select, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}
                  accessibilityRole="button"
                  accessibilityLabel={t('gc_city_hub')}
                  accessibilityValue={{ text: city?.label ?? t('gc_select_city_hub') }}
                >
                  <Text
                    style={[styles.selectText, { color: city ? theme.onSurface : theme.onSurfaceVariant }]}
                    numberOfLines={1}
                  >
                    {city?.label ?? t('gc_select_city_hub')}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={18} color={theme.onSurfaceVariant} />
                </TouchableOpacity>
              </View>

              <View style={styles.fieldColumn}>
                <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>{t('gc_subcity')}</Text>
                <TouchableOpacity
                  onPress={() => city && setPicker('subcity')}
                  disabled={!city}
                  style={[
                    styles.select,
                    {
                      borderColor: theme.outlineVariant,
                      backgroundColor: theme.surfaceContainerLow,
                      opacity: city ? 1 : 0.55,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('gc_subcity')}
                  accessibilityState={{ disabled: !city }}
                  accessibilityValue={{ text: subcity?.label ?? t('gc_select_subcity') }}
                >
                  <Text
                    style={[styles.selectText, { color: subcity ? theme.onSurface : theme.onSurfaceVariant }]}
                    numberOfLines={1}
                  >
                    {subcity?.label ?? t('gc_select_subcity')}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={18} color={theme.onSurfaceVariant} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>{t('gc_landmark')}</Text>
            <View style={[styles.inputWrap, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}>
              <MaterialCommunityIcons name="map-marker-outline" size={18} color={theme.onSurfaceVariant} />
              <TextInput
                value={landmark}
                onChangeText={setLandmark}
                placeholder={t('gc_landmark_placeholder')}
                placeholderTextColor={theme.outline}
                style={[styles.input, { color: theme.onSurface }]}
                maxLength={120}
                accessibilityLabel={t('gc_landmark')}
              />
            </View>
          </View>

          <View style={[styles.codCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
            <View style={[styles.sectionTile, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="cash-multiple" size={20} color={theme.onPrimaryContainer} />
            </View>
            <View style={styles.codBody}>
              <Text style={[styles.codTitle, { color: theme.onSurface }]}>{t('gc_cod_title')}</Text>
              <Text style={[styles.codText, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
                {t('gc_cod_body')}
              </Text>
            </View>
            <View style={[styles.verifiedPill, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="shield-check-outline" size={14} color={theme.onPrimaryContainer} />
              <Text style={[styles.verifiedText, { color: theme.onPrimaryContainer }]}>{t('gc_verified')}</Text>
            </View>
          </View>

          {mutation.isError ? (
            <Text style={[styles.error, { color: theme.error }]}>
              {(() => {
                const code = String((mutation.error as { message?: string } | null)?.message || '');
                if (code === 'insufficient_stock') return t('gc_error_out_of_stock');
                if (code === 'join_a_tier_first') return t('gc_error_join_first');
                return t('gc_error_body');
              })()}
            </Text>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
          <View style={styles.totalBlock}>
            <Text style={[styles.totalValue, { color: theme.onSurface }]} numberOfLines={1}>
              {formatETB(displayPrice)}
            </Text>
            {!priceRequestId && selectedProduct?.commission != null ? (
              <Text style={[styles.totalHint, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                {`${formatSignedETB(selectedProduct.commission)} ${t('gc_profit_label')}`}
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={() => {
              if (!productId || !normalizedPhone) return;
              mutation.mutate(
                {
                  productId,
                  buyerName: buyerName.trim(),
                  buyerPhone: normalizedPhone,
                  cityHub: city?.value ?? null,
                  subcity: subcity?.value ?? null,
                  landmark: landmark.trim() || null,
                  priceRequestId: priceRequestId || null,
                },
                {
                  onSuccess: (result) => {
                    track('order_for_buyer_submitted', { product_id: productId });
                    setSubmitted(true);
                  },
                }
              );
            }}
            disabled={!canSubmit}
            activeOpacity={0.85}
            style={[
              styles.submitButton,
              { backgroundColor: canSubmit ? theme.primary : theme.surfaceContainerHigh },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit, busy: mutation.isPending }}
            accessibilityLabel={t('gc_place_buyer_order')}
          >
            {mutation.isPending ? (
              <MaterialCommunityIcons name="timer-sand" size={20} color={theme.onPrimary} />
            ) : (
              <>
                <Text
                  style={[styles.submitText, { color: canSubmit ? theme.onPrimary : theme.onSurfaceVariant }]}
                  numberOfLines={1}
                >
                  {t('gc_place_buyer_order')}
                </Text>
                <MaterialCommunityIcons
                  name="arrow-right"
                  size={20}
                  color={canSubmit ? theme.onPrimary : theme.onSurfaceVariant}
                />
              </>
            )}
          </TouchableOpacity>
        </View>

        <Modal visible={picker !== null} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
          <Pressable style={styles.modalOverlay} onPress={() => setPicker(null)}>
            <Pressable style={[styles.modalCard, { backgroundColor: theme.surface }]} onPress={() => undefined}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.outlineVariant }]}>
                <Text style={[styles.modalTitle, { color: theme.onSurface }]}>
                  {picker === 'city' ? t('gc_city_hub') : t('gc_subcity')}
                </Text>
                <TouchableOpacity
                  onPress={() => setPicker(null)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t('gc_close')}
                >
                  <MaterialCommunityIcons name="close" size={22} color={theme.onSurface} />
                </TouchableOpacity>
              </View>
              <FlatList
                data={pickerOptions}
                keyExtractor={(item) => item.value}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => selectOption(item)}
                    style={[styles.modalItem, { borderBottomColor: theme.outlineVariant }]}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                  >
                    <Text style={[styles.modalItemText, { color: theme.onSurface }]}>{item.label}</Text>
                    {(picker === 'city' ? city?.value : subcity?.value) === item.value ? (
                      <MaterialCommunityIcons name="check" size={18} color={theme.primary} />
                    ) : null}
                  </TouchableOpacity>
                )}
                style={styles.modalList}
                showsVerticalScrollIndicator
              />
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(3),
  },
  body: {
    ...gcType.body,
  },
  goalCard: {
    borderRadius: gcRadius.lg,
    borderWidth: 1,
    padding: space(3),
    gap: space(2),
  },
  goalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
  },
  goalTile: {
    width: 32,
    height: 32,
    borderRadius: gcRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalText: {
    ...gcType.label,
    fontSize: 13,
    flexShrink: 1,
  },
  bonusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    marginLeft: 'auto',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
  },
  bonusText: {
    ...gcType.label,
    fontSize: 11,
  },
  goalTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 3,
  },
  productCard: {
    borderRadius: gcRadius.lg,
    borderWidth: 1,
    padding: space(3),
    gap: space(2),
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
  },
  productImage: {
    width: 68,
    height: 68,
    borderRadius: gcRadius.md,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productBody: {
    flex: 1,
    gap: space(1),
  },
  productName: {
    ...gcType.title,
    fontSize: 15,
  },
  productPrice: {
    fontFamily: 'Inter_700Bold',
    fontSize: 18,
  },
  commissionPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: space(2),
    paddingVertical: space(0.5),
    borderRadius: gcRadius.sm,
  },
  commissionText: {
    ...gcType.label,
    fontSize: 11,
  },
  changeButton: {
    minHeight: gcLayout.minTouch,
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  changeText: {
    ...gcType.label,
    fontSize: 13,
  },
  productList: {
    gap: space(2),
    paddingTop: space(1),
  },
  productOption: {
    minHeight: gcLayout.minTouch,
    minWidth: 150,
    maxWidth: 210,
    borderRadius: gcRadius.md,
    borderWidth: 1,
    paddingHorizontal: space(3),
    paddingVertical: space(2),
    justifyContent: 'center',
  },
  productOptionName: {
    ...gcType.label,
    fontSize: 13,
  },
  productOptionPrice: {
    ...gcType.label,
    fontSize: 12,
  },
  sectionCard: {
    borderRadius: gcRadius.lg,
    borderWidth: 1,
    padding: space(4),
    gap: space(2),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    marginBottom: space(1),
  },
  sectionTile: {
    width: 36,
    height: 36,
    borderRadius: gcRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeading: {
    flex: 1,
    gap: space(0.5),
  },
  sectionTitle: {
    ...gcType.title,
    fontSize: 15,
  },
  sectionSub: {
    ...gcType.label,
    fontSize: 11,
  },
  codPill: {
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
  },
  codPillText: {
    ...gcType.label,
    fontSize: 10,
  },
  fieldLabel: {
    ...gcType.label,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: space(1),
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    borderWidth: 1,
    paddingHorizontal: space(3),
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: space(2),
  },
  phoneRow: {
    flexDirection: 'row',
    gap: space(2),
  },
  phoneInput: {
    flex: 1,
  },
  prefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    borderWidth: 1,
    paddingHorizontal: space(3),
  },
  prefixFlag: {
    fontSize: 16,
  },
  prefixText: {
    ...gcType.label,
    fontSize: 14,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: space(2),
  },
  fieldColumn: {
    flex: 1,
    gap: space(1),
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    borderWidth: 1,
    paddingHorizontal: space(3),
  },
  selectText: {
    flex: 1,
    fontSize: 14,
  },
  codCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    borderRadius: gcRadius.lg,
    borderWidth: 1,
    padding: space(3),
  },
  codBody: {
    flex: 1,
    gap: space(0.5),
  },
  codTitle: {
    ...gcType.title,
    fontSize: 14,
  },
  codText: {
    ...gcType.label,
    fontSize: 11,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
  },
  verifiedText: {
    ...gcType.label,
    fontSize: 10,
  },
  error: {
    ...gcType.label,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    paddingHorizontal: gcLayout.gutter,
    paddingTop: space(3),
    paddingBottom: space(4),
    borderTopWidth: 1,
  },
  totalBlock: {
    gap: space(0.5),
  },
  totalValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 22,
  },
  totalHint: {
    ...gcType.label,
    fontSize: 11,
  },
  submitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    paddingHorizontal: space(4),
  },
  submitText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
  },
  success: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space(8),
    gap: space(3),
  },
  successTitle: {
    ...gcType.hero,
    fontSize: 22,
    textAlign: 'center',
  },
  successBody: {
    ...gcType.body,
    textAlign: 'center',
  },
  successButton: {
    alignSelf: 'stretch',
    marginTop: space(4),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    paddingHorizontal: space(6),
  },
  modalCard: {
    borderRadius: gcRadius.lg,
    maxHeight: '70%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    borderBottomWidth: 1,
  },
  modalTitle: {
    ...gcType.title,
    fontSize: 16,
  },
  modalList: {
    maxHeight: 340,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: gcLayout.minTouch,
    paddingHorizontal: space(4),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalItemText: {
    fontSize: 15,
  },
});
