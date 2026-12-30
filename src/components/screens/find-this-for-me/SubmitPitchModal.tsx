import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { submitPitch, type RequestRecord } from '@/lib/findThisForMe';
import { calculateDeliveryFee, getDeliveryEstimate, SUPPORT_CONTACT, type DeliveryEstimate } from '@/lib/deliveryCalculator';
import { useBulkImageUpload } from '@/lib/imageUpload';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ADDIS_SUBCITIES = [
  'Bole', 'Kirkos', 'Yeka', 'Nifas Silk-Lafto', 'Arada', 'Lideta',
  'Addis Ketema', 'Gullele', 'Kolfe Keraniyo', 'Akaki Kality', 'Lemi Kura',
];

const DISCOUNT_OPTIONS = [5, 10, 15];
const MIN_PHOTOS = 1;

interface SubmitPitchModalProps {
  request: RequestRecord;
  onClose: () => void;
  onSubmitted: (pitchId: string) => void;
}

export default function SubmitPitchModal({ request, onClose, onSubmitted }: SubmitPitchModalProps) {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();

  const [offeredPrice, setOfferedPrice] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryEstimate | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [subCity, setSubCity] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [subCityPickerOpen, setSubCityPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { isUploading, uploadedCount, totalCount, percent, upload, reset: resetUpload } = useBulkImageUpload();

  const buyerLocation = request.location || '';

  useEffect(() => {
    const loadDelivery = async () => {
      if (buyerLocation) {
        try {
          const weight = weightKg ? parseFloat(weightKg) : null;
          const info = await getDeliveryEstimate(buyerLocation, weight);
          setDeliveryInfo(info);
        } catch {}
      }
    };
    loadDelivery();
    return () => resetUpload();
  }, [buyerLocation, weightKg]);

  const budget = request.max_budget_etb ? Number(request.max_budget_etb) : null;

  const applyDiscount = (percent: number) => {
    if (!budget) return;
    const discounted = Math.round(budget * (1 - percent / 100));
    setOfferedPrice(String(discounted));
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera Required', 'Enable camera access to attach item photos to your offer.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsMultipleSelection: true,
      selectionLimit: 5 - photos.length,
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, 5));
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'] as any,
      allowsMultipleSelection: true,
      selectionLimit: 5 - photos.length,
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, 5));
    }
  };

  const removePhoto = (uri: string) => {
    setPhotos((prev) => prev.filter((p) => p !== uri));
  };

  const handleSubmit = async () => {
    if (!user?.uid) {
      Alert.alert('Sign in required', 'Please sign in to submit an offer.');
      return;
    }
    const price = Number(offeredPrice);
    if (!price || price <= 0) {
      Alert.alert('Missing price', 'Enter your offered price in ETB.');
      return;
    }
    if (photos.length < MIN_PHOTOS) {
      Alert.alert('Add photos', `Attach at least ${MIN_PHOTOS} photos of the item.`);
      return;
    }
    if (!subCity) {
      Alert.alert('Sub-city required', 'Select the sub-city in Addis Ababa where the item is in stock.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await upload(photos, { bucket: 'product-images', ownerId: user.uid });
      if (result.urls.length === 0) {
        const msg = 'Could not upload your photos. Please try again.';
        setSubmitError(msg);
        Alert.alert('Upload failed', msg);
        return;
      }
      const stockLocation = `Addis Ababa, ${subCity}`;
      const weight = weightKg ? parseFloat(weightKg) : null;
      const delivery = calculateDeliveryFee(buyerLocation, weight);
      const pitch = await submitPitch({
        request_id: request.id,
        supplier_id: user.uid,
        offered_price_etb: price,
        delivery_fee_etb: delivery,
        photos: result.urls,
        stock_location: stockLocation,
        note_to_buyer: note.trim() || undefined,
      });
      onSubmitted(pitch.id);
      onClose();
    } catch (err: any) {
      console.error('Offer submit failed:', err);
      const msg = err?.message || 'Could not submit your offer. Please try again.';
      setSubmitError(msg);
      Alert.alert('Submit failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#ffffff';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const outline = theme?.outline || '#717880';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

  const isOutsideAddis = deliveryInfo && !deliveryInfo.isAddisAbaba;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.backdrop}
          onPress={onClose}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
          style={styles.sheetWrap}
        >
          <SafeAreaView edges={['top']} style={{ flex: 1, justifyContent: 'flex-end' }}>
            <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: surface }]}>
              <View style={[styles.handle, { backgroundColor: outlineVariant }]} />
              <View style={styles.header}>
                <Text style={[styles.headerTitle, { color: onSurface }]}>Submit Your Offer</Text>
                <TouchableOpacity onPress={onClose} hitSlop={12}>
                  <MaterialCommunityIcons name="close" size={24} color={onSurface} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                {/* Request context card */}
                <View style={[styles.contextCard, { backgroundColor: surfaceContainerHigh }]}>
                  <View style={styles.contextThumbWrap}>
                    {request.photos?.[0] ? (
                      <Image source={{ uri: request.photos[0] }} style={styles.contextThumb} />
                    ) : request.product_image ? (
                      <Image source={{ uri: request.product_image }} style={styles.contextThumb} />
                    ) : (
                      <MaterialCommunityIcons name="image-outline" size={28} color={outline} />
                    )}
                  </View>
                  <View style={styles.contextInfo}>
                    <Text style={[styles.contextTitle, { color: onSurface }]} numberOfLines={2}>
                      {request.product_name}
                    </Text>
                    <Text style={[styles.contextBudget, { color: primary }]}>
                      {budget ? `Target Budget: ${budget.toLocaleString()} ETB` : 'Target Budget: Best Offer'}
                    </Text>
                  </View>
                </View>

                {/* Offered price */}
                <Text style={[styles.label, { color: onSurface }]}>Your Offered Price (ETB)</Text>
                <View style={[styles.inputRow, { borderColor: outlineVariant, backgroundColor: surface }]}>
                  <Text style={[styles.etbPrefix, { color: outline }]}>ETB</Text>
                  <TextInput
                    style={[styles.priceInput, { color: onSurface }]}
                    keyboardType="numeric"
                    value={offeredPrice}
                    onChangeText={(v) => setOfferedPrice(v.replace(/[^0-9]/g, ''))}
                    placeholder="0"
                    placeholderTextColor={outline}
                  />
                </View>
                <View style={styles.chipsRow}>
                  {DISCOUNT_OPTIONS.map((pct) => (
                    <TouchableOpacity
                      key={pct}
                      style={[styles.chip, { borderColor: outlineVariant, opacity: budget ? 1 : 0.4 }]}
                      disabled={!budget}
                      onPress={() => applyDiscount(pct)}
                    >
                      <Text style={[styles.chipText, { color: primary }]}>-{pct}%</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Note to buyer */}
                <Text style={[styles.label, { color: onSurface }]}>Description / Note to Buyer (Optional)</Text>
                <TextInput
                  style={[styles.textarea, { borderColor: outlineVariant, color: onSurface, backgroundColor: surface }]}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  placeholder="Describe the condition, box and accessories..."
                  placeholderTextColor={outline}
                  value={note}
                  onChangeText={setNote}
                />

                {/* Item weight (optional, for outside Addis Ababa) */}
                {isOutsideAddis && (
                  <>
                    <Text style={[styles.label, { color: onSurface }]}>
                      Item Weight (KG) <Text style={[styles.requiredHint, { color: outline }]}>(optional)</Text>
                    </Text>
                    <View style={[styles.inputRow, { borderColor: outlineVariant, backgroundColor: surface }]}>
                      <TextInput
                        style={[styles.priceInput, { color: onSurface }]}
                        keyboardType="numeric"
                        value={weightKg}
                        onChangeText={(v) => setWeightKg(v.replace(/[^0-9.]/g, ''))}
                        placeholder="Default: 1 KG = 750 ETB"
                        placeholderTextColor={outline}
                      />
                      <Text style={[styles.etbPrefix, { color: outline }]}>KG</Text>
                    </View>
                  </>
                )}

                {/* Delivery info */}
                <View style={styles.deliverySection}>
                  <Text style={[styles.label, { color: onSurface, marginBottom: 4 }]}>Delivery (included in price)</Text>
                  {deliveryInfo ? (
                    <View style={[styles.deliveryAutoCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                      <View style={styles.deliveryAutoRow}>
                        <MaterialCommunityIcons name="truck-delivery-outline" size={18} color="#16A34A" />
                        <Text style={[styles.deliveryAutoLabel, { color: '#166534' }]}>
                          {deliveryInfo.isAddisAbaba ? 'Within Addis Ababa' : 'Outside Addis Ababa'}
                        </Text>
                      </View>
                      <Text style={[styles.deliveryAutoEstimate, { color: '#15803D' }]}>
                        {deliveryInfo.estimatedLabel}
                      </Text>
                      <Text style={[styles.deliveryAutoFee, { color: '#166534' }]}>
                        Delivery: {Number(deliveryInfo.deliveryFee) > 0 ? `${Number(deliveryInfo.deliveryFee).toLocaleString()} ETB (included)` : 'Free'}
                      </Text>
                      {!deliveryInfo.isAddisAbaba && (
                        <Text style={[styles.deliveryAutoFee, { color: '#166534', fontSize: 11, marginTop: 4, fontWeight: '400' }]}>
                          750 ETB per KG. For help: {SUPPORT_CONTACT}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <Text style={[styles.requiredHint, { color: outline }]}>
                      Delivery info unavailable for this location.
                    </Text>
                  )}
                </View>

                {/* Photos */}
                <Text style={[styles.label, { color: onSurface }]}>
                  Item Photos <Text style={[styles.requiredHint, { color: outline }]}>(at least {MIN_PHOTOS})</Text>
                </Text>
                <View style={styles.photoRow}>
                  {photos.map((uri) => (
                    <View key={uri} style={[styles.photoTile, { borderColor: outlineVariant }]}>
                      <Image source={{ uri }} style={styles.photoImage} />
                      <TouchableOpacity style={styles.photoRemove} onPress={() => removePhoto(uri)}>
                        <MaterialCommunityIcons name="close-circle" size={18} color="#ffffff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                  {photos.length < 5 && (
                    <>
                      <TouchableOpacity
                        style={[styles.photoAdd, { borderColor: outlineVariant, backgroundColor: surfaceContainerHigh }]}
                        onPress={takePhoto}
                      >
                        <MaterialCommunityIcons name="camera" size={22} color={primary} />
                        <Text style={[styles.photoAddText, { color: primary }]}>Camera</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.photoAdd, { borderColor: outlineVariant, backgroundColor: surfaceContainerHigh }]}
                        onPress={pickFromGallery}
                      >
                        <MaterialCommunityIcons name="image-multiple-outline" size={22} color={primary} />
                        <Text style={[styles.photoAddText, { color: primary }]}>Gallery</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>

                {/* Stock location — always Addis Ababa */}
                <Text style={[styles.label, { color: onSurface }]}>Stock Location</Text>
                <View style={[styles.select, { borderColor: outlineVariant, backgroundColor: surfaceContainerHigh }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialCommunityIcons name="map-marker" size={16} color={primary} />
                    <Text style={[styles.selectText, { color: onSurface, fontWeight: '600' }]}>Addis Ababa</Text>
                  </View>
                  <MaterialCommunityIcons name="check-circle" size={18} color="#16A34A" />
                </View>
                <TouchableOpacity
                  style={[styles.select, { borderColor: outlineVariant, backgroundColor: surface }]}
                  onPress={() => setSubCityPickerOpen(true)}
                >
                  <Text style={[styles.selectText, { color: subCity ? onSurface : outline }]}>
                    {subCity || 'Select sub-city'}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={20} color={outline} />
                </TouchableOpacity>

                {/* Support contact */}
                <View style={[styles.supportRow, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                  <MaterialCommunityIcons name="phone-outline" size={14} color="#1E40AF" />
                  <Text style={[styles.supportText, { color: '#1E40AF' }]}>
                    Need help? Contact support: {SUPPORT_CONTACT}
                  </Text>
                </View>

                {/* Warning banner */}
                <View style={styles.warningBanner}>
                  <MaterialCommunityIcons name="information-outline" size={16} color="#C2410C" />
                  <Text style={styles.warningText}>
                    Only offer if the item is in stock and ready for 24-48h delivery.
                  </Text>
                </View>
              </ScrollView>

              {submitError ? (
                <View style={styles.errorBanner}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={16} color="#DC2626" />
                  <Text style={styles.errorText}>{submitError}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.submitBtn, { backgroundColor: submitting ? outline : primary }]}
                activeOpacity={0.85}
                disabled={submitting}
                onPress={handleSubmit}
              >
                {submitting && isUploading ? (
                  <Text style={styles.submitBtnText}>
                    Uploading {uploadedCount} of {totalCount} ({percent}%)...
                  </Text>
                ) : submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit Offer (Free)</Text>
                )}
              </TouchableOpacity>
            </SafeAreaView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>

      {/* Sub-city picker */}
      <PickerSheet
        visible={subCityPickerOpen}
        title="Select Sub-City"
        options={ADDIS_SUBCITIES.map((s) => ({ label: s, value: s }))}
        selected={subCity}
        onSelect={(value) => {
          setSubCity(value);
          setSubCityPickerOpen(false);
        }}
        onClose={() => setSubCityPickerOpen(false)}
      />
    </Modal>
  );
}

function PickerSheet({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { label: string; value: string }[];
  selected: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const theme = (useDantel() as any).c as any;
  const surface = theme?.surface || '#ffffff';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const primary = theme?.primary || '#155EEF';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity activeOpacity={1} style={styles.backdrop} onPress={onClose} />
        <View style={[styles.pickerCard, { zIndex: 1, backgroundColor: surface }]}>
          <Text style={[styles.pickerTitle, { color: onSurface }]}>{title}</Text>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value}
            style={{ maxHeight: 320 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.pickerItem, { borderBottomColor: outlineVariant }]}
                onPress={() => onSelect(item.value)}
              >
                <Text style={[styles.pickerItemText, { color: selected === item.value ? primary : onSurface }]}>
                  {item.label}
                </Text>
                {selected === item.value && (
                  <MaterialCommunityIcons name="check" size={18} color={primary} />
                )}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,13,20,0.5)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', zIndex: 1 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    maxHeight: '95%',
  },
  handle: { width: 40, height: 5, borderRadius: 2.5, alignSelf: 'center', marginBottom: 12 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  scrollContent: { padding: 20, paddingBottom: 12 },
  contextCard: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
  },
  contextThumbWrap: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  contextThumb: { width: '100%', height: '100%', resizeMode: 'cover' },
  contextInfo: { flex: 1, marginLeft: 12, justifyContent: 'center' },
  contextTitle: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  contextBudget: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  requiredHint: { fontSize: 12, fontWeight: '400', fontFamily: 'Inter_400Regular' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  etbPrefix: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginRight: 8 },
  priceInput: { flex: 1, fontSize: 15, fontFamily: 'Inter_500Medium', paddingVertical: 0 },
  chipsRow: { flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 18 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  deliverySection: { marginBottom: 18 },
  deliveryAutoCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  deliveryAutoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  deliveryAutoLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  deliveryAutoEstimate: { fontSize: 12, fontFamily: 'Inter_500Medium', marginBottom: 2 },
  deliveryAutoFee: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  photoTile: {
    width: 84,
    height: 84,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  photoRemove: { position: 'absolute', top: 2, right: 2 },
  photoAdd: {
    width: 84,
    height: 84,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddText: { fontSize: 11, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginTop: 4 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 12,
  },
  selectText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  textarea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    minHeight: 84,
    marginBottom: 16,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
  },
  supportText: { flex: 1, fontSize: 12, fontFamily: 'Inter_500Medium', lineHeight: 18 },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFEDD5',
    borderRadius: 10,
    padding: 12,
  },
  warningText: { flex: 1, fontSize: 12, color: '#7C2D12', fontFamily: 'Inter_400Regular', lineHeight: 18 },
  errorBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, marginHorizontal: 20, marginBottom: 10 },
  errorText: { flex: 1, fontSize: 12, color: '#B91C1C', fontFamily: 'Inter_400Regular', lineHeight: 18 },
  submitBtn: {
    marginHorizontal: 20,
    marginBottom: 12,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  pickerCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  pickerTitle: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', marginBottom: 8 },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  pickerItemText: { fontSize: 15, fontFamily: 'Inter_400Regular' },
});
