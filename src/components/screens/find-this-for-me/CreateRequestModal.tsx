import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { addWeeksFromNow, createRequest, type RequestRecord } from '@/lib/findThisForMe';
import { SUPPORT_CONTACT } from '@/lib/deliveryCalculator';
import { useBulkImageUpload } from '@/lib/imageUpload';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

const CATEGORIES = [
  { label: 'Fashion', value: 'fashion', icon: 'hanger' },
  { label: 'Electronics', value: 'electronics', icon: 'cellphone' },
  { label: 'Shoes', value: 'shoes', icon: 'shoe-sneaker' },
  { label: 'Home & Garden', value: 'home', icon: 'sofa-outline' },
  { label: 'Beauty', value: 'beauty', icon: 'spray-bottle' },
  { label: 'Sports', value: 'sports', icon: 'basketball' },
  { label: 'Baby & Kids', value: 'baby', icon: 'baby-carriage' },
  { label: 'Books', value: 'books', icon: 'book-open-variant' },
  { label: 'Automotive', value: 'automotive', icon: 'car' },
  { label: 'Other', value: 'other', icon: 'package-variant' },
] as const;

const WEEKS_OPTIONS = [1, 2, 3, 4];
const MAX_PHOTOS = 5;

interface CreateRequestModalProps {
  onClose: () => void;
  onCreated: (request: RequestRecord) => void;
}

export default function CreateRequestModal({ onClose, onCreated }: CreateRequestModalProps) {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('fashion');
  const [budget, setBudget] = useState('');
  const [location, setLocation] = useState<string>('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [weeks, setWeeks] = useState<number>(2);
  const [submitting, setSubmitting] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const { isUploading, uploadedCount, totalCount, percent, upload, reset: resetUpload } = useBulkImageUpload();

  useEffect(() => {
    return () => resetUpload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const primary = theme?.primary || '#155EEF';
  const onPrimary = theme?.onPrimary || '#ffffff';
  const primaryContainer = theme?.primaryContainer || '#E0EAFF';
  const surface = theme?.surface || '#ffffff';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const outline = theme?.outline || '#717880';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

  const attachPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'] as any,
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
    }
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera Required', 'Enable camera access to take reference photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
    }
  };

  const removePhoto = (uri: string) => {
    setPhotos((prev) => prev.filter((p) => p !== uri));
  };

  const handleCreate = async () => {
    if (!user?.uid) {
      Alert.alert('Sign in required', 'Please sign in to post a request.');
      return;
    }
    if (title.trim().length < 4) {
      Alert.alert('Product name required', 'Describe the product you are looking for.');
      return;
    }
    if (!location) {
      Alert.alert('Location required', 'Select whether you need delivery within or outside Addis Ababa.');
      return;
    }

    const locationLabel = location === 'addis_ababa' ? 'Addis Ababa' : 'Outside Addis Ababa';
    const budgetNum = budget ? Number(budget) : undefined;
    if (budget && (!budgetNum || budgetNum <= 0)) {
      Alert.alert('Invalid budget', 'Enter a valid maximum budget in ETB, or leave it empty.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await upload(photos, { bucket: 'product-images', ownerId: user.uid });
      if (result.urls.length === 0 && photos.length > 0) {
        Alert.alert('Upload failed', 'Could not upload your photos. Please try again.');
        return;
      }
      const request = await createRequest({
        buyer_id: user.uid,
        product_name: title.trim(),
        category,
        photos: result.urls,
        max_budget_etb: budgetNum,
        location: locationLabel,
        expires_at: addWeeksFromNow(weeks),
      });
      onCreated(request);
      onClose();
    } catch (err: any) {
      console.error('Create request failed:', err?.message);
      Alert.alert('Upload failed', err?.message || 'Could not post your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity activeOpacity={1} style={styles.backdrop} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetWrap}
        >
          <SafeAreaView edges={['top']} style={{ flex: 1, justifyContent: 'flex-end' }}>
            <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: surface }]}>
              <View style={[styles.handle, { backgroundColor: outlineVariant }]} />
              <View style={styles.header}>
                <Text style={[styles.headerTitle, { color: onSurface }]}>Post a Request</Text>
                <TouchableOpacity onPress={onClose} hitSlop={12}>
                  <MaterialCommunityIcons name="close" size={24} color={onSurface} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={[styles.label, { color: onSurface }]}>What are you looking for?</Text>
                <TextInput
                  style={[styles.input, { borderColor: outlineVariant, color: onSurface, backgroundColor: surface }]}
                  placeholder="e.g. iPhone 15 Pro Max 256GB, Natural Titanium"
                  placeholderTextColor={outline}
                  value={title}
                  onChangeText={setTitle}
                />

                <Text style={[styles.label, { color: onSurface }]}>Category</Text>
                <View style={styles.categoryRow}>
                  {CATEGORIES.map((cat) => {
                    const selected = category === cat.value;
                    return (
                      <TouchableOpacity
                        key={cat.value}
                        style={[
                          styles.categoryChip,
                          { borderColor: selected ? primary : outlineVariant, backgroundColor: selected ? primaryContainer : surfaceContainerHigh },
                        ]}
                        onPress={() => setCategory(cat.value)}
                      >
                        <MaterialCommunityIcons name={cat.icon as any} size={18} color={selected ? primary : outline} />
                        <Text style={[styles.categoryText, { color: selected ? primary : onSurface }]}>{cat.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: onSurface }]}>
                  Maximum Budget (ETB) <Text style={[styles.optionalTag, { color: outline }]}>(optional)</Text>
                </Text>
                <View style={[styles.inputRow, { borderColor: outlineVariant }]}>
                  <Text style={[styles.etbPrefix, { color: outline }]}>ETB</Text>
                  <TextInput
                    style={[styles.priceInput, { color: onSurface }]}
                    keyboardType="numeric"
                    value={budget}
                    onChangeText={(v) => setBudget(v.replace(/[^0-9]/g, ''))}
                    placeholder="Leave empty for best offer"
                    placeholderTextColor={outline}
                  />
                </View>

                <Text style={[styles.label, { color: onSurface }]}>Delivery Location</Text>
                <TouchableOpacity
                  style={[styles.input, { borderColor: outlineVariant, backgroundColor: surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
                  onPress={() => setLocationPickerOpen(true)}
                >
                  <Text style={{ fontSize: 14, fontFamily: 'DMSans_400Regular', color: location ? onSurface : outline }}>
                    {location === 'addis_ababa' ? 'Addis Ababa' : location === 'outside_addis' ? 'Outside Addis Ababa' : 'Select delivery location'}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={20} color={outline} />
                </TouchableOpacity>

                <Modal visible={locationPickerOpen} transparent animationType="fade" onRequestClose={() => setLocationPickerOpen(false)}>
                  <View style={styles.overlay}>
                    <TouchableOpacity activeOpacity={1} style={styles.backdrop} onPress={() => setLocationPickerOpen(false)} />
                    <View style={[styles.pickerCard, { zIndex: 1, backgroundColor: surface }]}>
                      <Text style={[styles.pickerTitle, { color: onSurface }]}>Where do you need delivery?</Text>
                      {[
                        { label: 'Addis Ababa', value: 'addis_ababa', fee: '200 ETB delivery' },
                        { label: 'Outside Addis Ababa', value: 'outside_addis', fee: '750 ETB per KG' },
                      ].map((opt) => (
                        <TouchableOpacity
                          key={opt.value}
                          style={[styles.pickerItem, { borderBottomColor: outlineVariant }]}
                          onPress={() => { setLocation(opt.value); setLocationPickerOpen(false); }}
                        >
                          <View>
                            <Text style={[styles.pickerItemText, { color: location === opt.value ? primary : onSurface }]}>{opt.label}</Text>
                            <Text style={{ fontSize: 12, color: outline, fontFamily: 'DMSans_400Regular', marginTop: 2 }}>{opt.fee}</Text>
                          </View>
                          {location === opt.value && <MaterialCommunityIcons name="check" size={18} color={primary} />}
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </Modal>

                <Text style={[styles.label, { color: onSurface }]}>Post stays active for</Text>
                <View style={styles.weeksRow}>
                  {WEEKS_OPTIONS.map((w) => {
                    const selected = weeks === w;
                    return (
                      <TouchableOpacity
                        key={w}
                        style={[
                          styles.weekChip,
                          { borderColor: selected ? primary : outlineVariant, backgroundColor: selected ? primaryContainer : surfaceContainerHigh },
                        ]}
                        onPress={() => setWeeks(w)}
                      >
                        <Text style={[styles.weekChipText, { color: selected ? primary : onSurface }]}>{w} week{w > 1 ? 's' : ''}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: onSurface }]}>
                  Reference Photos <Text style={[styles.optionalTag, { color: outline }]}>(optional · up to {MAX_PHOTOS})</Text>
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
                  {photos.length < MAX_PHOTOS && (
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
                        onPress={attachPhotos}
                      >
                        <MaterialCommunityIcons name="image-multiple" size={22} color={primary} />
                        <Text style={[styles.photoAddText, { color: primary }]}>Gallery</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>

                <View style={styles.hintRow}>
                  <MaterialCommunityIcons name="information-outline" size={16} color={outline} />
                  <Text style={[styles.hintText, { color: outline }]}>
                    Suppliers will offer their best price. Funds stay in escrow until delivery.
                  </Text>
                </View>

                <View style={[styles.supportRow, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                  <MaterialCommunityIcons name="phone-outline" size={14} color="#1E40AF" />
                  <Text style={[styles.supportText, { color: '#1E40AF' }]}>
                    Need help? Contact support: {SUPPORT_CONTACT}
                  </Text>
                </View>
              </ScrollView>

              <TouchableOpacity
                style={[styles.submitBtn, { backgroundColor: submitting ? outline : primary }]}
                activeOpacity={0.85}
                disabled={submitting}
                onPress={handleCreate}
              >
                {submitting && isUploading ? (
                  <Text style={[styles.submitBtnText, { color: onPrimary }]}>
                    Uploading {uploadedCount} of {totalCount} ({percent}%)...
                  </Text>
                ) : submitting ? (
                  <ActivityIndicator color={onPrimary} />
                ) : (
                  <Text style={[styles.submitBtnText, { color: onPrimary }]}>Post Request (Free)</Text>
                )}
              </TouchableOpacity>
            </SafeAreaView>
          </SafeAreaView>
        </KeyboardAvoidingView>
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
    maxHeight: '94%',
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
  headerTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  scrollContent: { padding: 20, paddingBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', fontFamily: 'DMSans_600SemiBold', marginBottom: 8 },
  optionalTag: { fontSize: 12, fontWeight: '400', fontFamily: 'DMSans_400Regular' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    fontFamily: 'DMSans_400Regular',
    marginBottom: 18,
  },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryText: { fontSize: 13, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 18,
  },
  etbPrefix: { fontSize: 14, fontWeight: '600', fontFamily: 'DMSans_600SemiBold', marginRight: 8 },
  priceInput: { flex: 1, fontSize: 15, fontFamily: 'DMSans_500Medium', paddingVertical: 0 },
  weeksRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  weekChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
  },
  weekChipText: { fontSize: 13, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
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
  photoAddText: { fontSize: 11, fontWeight: '600', fontFamily: 'DMSans_600SemiBold', marginTop: 4 },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  hintText: { flex: 1, fontSize: 12, fontFamily: 'DMSans_400Regular', lineHeight: 18 },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
  },
  supportText: { flex: 1, fontSize: 12, fontFamily: 'DMSans_500Medium', lineHeight: 18 },
  pickerCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  pickerTitle: { fontSize: 17, fontWeight: '700', fontFamily: 'DMSans_700Bold', marginBottom: 12 },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  pickerItemText: { fontSize: 15, fontFamily: 'DMSans_400Regular' },
  submitBtn: {
    marginHorizontal: 20,
    marginBottom: 12,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
});