import { ShippingInfo, useShipping } from '@/context/ShippingContext';
import { useState } from 'react';
import {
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

interface Props {
  onClose: () => void;
}

export default function ShippingBottomSheet({ onClose }: Props) {
  const { shippingInfo, saveShippingInfo } = useShipping();

  const [fullName, setFullName] = useState(shippingInfo?.fullName ?? '');
  const [phone, setPhone] = useState(shippingInfo?.phone ?? '');
  const [city, setCity] = useState(shippingInfo?.city ?? '');
  const [areaName, setAreaName] = useState(shippingInfo?.areaName ?? '');
  const [errors, setErrors] = useState<Partial<ShippingInfo>>({});

  const validate = () => {
    const e: Partial<ShippingInfo> = {};
    if (!fullName.trim()) e.fullName = 'Full name is required';
    if (!phone.trim() || phone.trim().length < 9) e.phone = 'Enter a valid phone number';
    if (!city.trim()) e.city = 'City is required';
    return e;
  };

  const handleSave = () => {
    const e = validate();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    saveShippingInfo({ fullName: fullName.trim(), phone: phone.trim(), city: city.trim(), areaName: areaName.trim() });
    onClose();
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'padding'} style={styles.sheetWrapper}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>Shipping Address</Text>
          <Text style={styles.subtitle}>Enter your delivery details below</Text>

          <ScrollView 
            showsVerticalScrollIndicator={false} 
            style={{ marginTop: 8 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={[styles.input, errors.fullName ? styles.inputError : null]}
              placeholder="e.g. Abebe Girma"
              placeholderTextColor="#A0AEC0"
              value={fullName}
              onChangeText={(t) => { setFullName(t); setErrors((e) => ({ ...e, fullName: undefined })); }}
            />
            {errors.fullName && <Text style={styles.errorText}>{errors.fullName}</Text>}

            <Text style={styles.label}>Phone Number</Text>
            <View style={[styles.phoneRow, errors.phone ? styles.inputError : null]}>
              <View style={styles.countryCode}>
                <Text style={styles.countryCodeText}>🇪🇹 +251</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                placeholder="9XX XXX XXXX"
                placeholderTextColor="#A0AEC0"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={(t) => { setPhone(t); setErrors((e) => ({ ...e, phone: undefined })); }}
              />
            </View>
            {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}

            <Text style={styles.label}>City</Text>
            <TextInput
              style={[styles.input, errors.city ? styles.inputError : null]}
              placeholder="e.g. Addis Ababa"
              placeholderTextColor="#A0AEC0"
              value={city}
              onChangeText={(t) => { setCity(t); setErrors((e) => ({ ...e, city: undefined })); }}
            />
            {errors.city && <Text style={styles.errorText}>{errors.city}</Text>}

            <Text style={styles.label}>Area / Sub-city</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Bole, Kirkos"
              placeholderTextColor="#A0AEC0"
              value={areaName}
              onChangeText={setAreaName}
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
              <Text style={styles.saveBtnText}>Save Address</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)' },
  sheetWrapper: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 40 : 24, maxHeight: '85%' },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#E2E8F0', alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#718096', marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 16 },
  input: { backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 14, height: 48, fontSize: 14, color: '#0F172A' },
  inputError: { borderWidth: 1, borderColor: '#E11D48' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', borderRadius: 8, overflow: 'hidden' },
  countryCode: { paddingHorizontal: 12, justifyContent: 'center', height: 48, borderRightWidth: 1, borderColor: '#E2E8F0' },
  countryCodeText: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  phoneInput: { flex: 1, paddingHorizontal: 12, height: 48, fontSize: 14, color: '#0F172A' },
  errorText: { fontSize: 12, color: '#E11D48', marginTop: 4, marginLeft: 2 },
  saveBtn: { backgroundColor: '#0D3859', borderRadius: 24, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 28 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' }
});