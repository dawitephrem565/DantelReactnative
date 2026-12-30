import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Card } from '@/components/ui/ds';
import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { typography, radius, spacing } from '@/theme/dantel';
import { supabase } from '@/lib/supabaseClient';

const CATEGORIES = ['Bags & Accessories', 'Shoes', 'Electronics', 'Home & Coffee'];

export default function SellerAddProduct() {
  const { c, font } = useDantel();
  const { user } = useAuth();
  const uid = (user as any)?.uid || (user as any)?.id;

  const [step, setStep] = useState<1 | 2>(1);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('1');
  const [reward, setReward] = useState('');
  const [desc, setDesc] = useState('');
  const [cod, setCod] = useState(true);
  const [allowResellers, setAllowResellers] = useState(true);

  useEffect(() => {
    if (!uid) return;
    supabase.from('stores').select('id').or(`owner_id.eq.${uid},user_id.eq.${uid}`).limit(1)
      .then(({ data }) => setStoreId((data && data[0]?.id) || null));
  }, [uid]);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true, selectionLimit: 4 });
    if (res.canceled || !res.assets?.length) return;
    setUploading(true); setMsg(null);
    try {
      for (const a of res.assets) {
        const blob = await fetch(a.uri).then((r) => r.blob());
        const path = `seller/${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
        const { error } = await supabase.storage.from('products').upload(path, blob, { contentType: 'image/jpeg' });
        if (!error) {
          const { data } = supabase.storage.from('products').getPublicUrl(path);
          setImages((prev) => [...prev, data.publicUrl]);
        }
      }
    } finally { setUploading(false); }
  };

  const publish = async () => {
    if (!storeId) { setMsg('Set up your store first'); return; }
    if (!name.trim() || !price) { setMsg('Add a name and price'); return; }
    setBusy(true); setMsg(null);
    try {
      const payload = {
        store_id: storeId,
        product_name: name.trim(),
        product_price: Number(price) || 0,
        product_category: category,
        product_descr: desc.trim() || null,
        stock_quantity: Number(stock) || 0,
        product_image: images[0] || null,
        images,
        approval_status: 'pending',
        is_active: true,
      };
      const { error } = await supabase.from('products').insert([payload]);
      if (error) setMsg(`Could not publish: ${error.message}`);
      else { setMsg('Published ✓ pending review'); setTimeout(() => router.back(), 700); }
    } finally { setBusy(false); }
  };

  const input = [styles.input, { backgroundColor: c.surfaceContainerLowest, borderColor: c.outlineVariant, color: c.onSurface }];
  const Label = ({ children }: { children: ReactNode }) => (
    <Text style={{ color: c.onSurface, fontFamily: font.label, fontSize: typography.labelMd.fontSize, fontWeight: '600', marginBottom: 4 }}>{children}</Text>
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (step === 2 ? setStep(1) : router.back())} style={[styles.backBtn, { borderColor: c.outlineVariant }]}>
          <Text style={{ color: c.onSurface, fontFamily: font.label }}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: c.onSurface, fontFamily: font.headline }]}>Add product</Text>
        <Text style={{ color: c.onSurfaceVariant, fontFamily: font.label, fontSize: typography.labelSm.fontSize }}>Step {step} of 2</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {step === 1 ? (
            <Card>
              <Label>Show your product</Label>
              <Text style={{ color: c.onSurfaceVariant, fontFamily: font.body, fontSize: typography.bodyMd.fontSize, marginBottom: 10 }}>Take or upload a photo</Text>
              <View style={styles.photos}>
                {images.map((u) => (
                  <View key={u} style={styles.thumbWrap}>
                    <Image source={{ uri: u }} style={styles.thumb} />
                    <TouchableOpacity onPress={() => setImages((p) => p.filter((x) => x !== u))} style={styles.thumbX}><Text style={{ color: '#fff', fontFamily: font.label }}>×</Text></TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity onPress={pick} style={[styles.addTile, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer }]}>
                  {uploading ? <ActivityIndicator color={c.primary} /> : <Text style={{ color: c.onSurfaceVariant, fontFamily: font.label }}>+ Add</Text>}
                </TouchableOpacity>
              </View>
              <TouchableOpacity disabled={!images.length} onPress={() => setStep(2)} style={[styles.primary, { backgroundColor: images.length ? c.action : c.surfaceContainerHigh }]}>
                <Text style={{ color: images.length ? c.onAction : c.onSurfaceVariant, fontFamily: font.label, fontWeight: '700' }}>Next: Name your price</Text>
              </TouchableOpacity>
            </Card>
          ) : (
            <>
              <Card style={{ gap: 12 }}>
                <View><Label>Product name</Label><TextInput style={input} value={name} onChangeText={setName} placeholder="e.g. Leather crossbody bag" placeholderTextColor={c.onSurfaceVariant} /></View>
                <View>
                  <Label>Category</Label>
                  <View style={styles.chips}>
                    {CATEGORIES.map((k) => (
                      <TouchableOpacity key={k} onPress={() => setCategory(k)} style={[styles.chip, { backgroundColor: category === k ? c.primary : c.surfaceContainer, borderColor: category === k ? c.primary : c.outlineVariant }]}>
                        <Text style={{ color: category === k ? c.onPrimary : c.onSurfaceVariant, fontFamily: font.label, fontSize: typography.labelMd.fontSize }}>{k}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.two}>
                  <View style={{ flex: 1 }}><Label>Price (Br)</Label><TextInput style={input} value={price} onChangeText={setPrice} keyboardType="number-pad" placeholder="1500" placeholderTextColor={c.onSurfaceVariant} /></View>
                  <View style={{ flex: 1 }}><Label>Stock qty</Label><TextInput style={input} value={stock} onChangeText={setStock} keyboardType="number-pad" placeholderTextColor={c.onSurfaceVariant} /></View>
                </View>
                <View><Label>Reseller reward (Br)</Label><TextInput style={input} value={reward} onChangeText={setReward} keyboardType="number-pad" placeholder="optional" placeholderTextColor={c.onSurfaceVariant} /></View>
                <View><Label>Short description</Label><TextInput style={[input, { height: 76, textAlignVertical: 'top' }]} value={desc} onChangeText={setDesc} multiline placeholderTextColor={c.onSurfaceVariant} /></View>
                <Toggle label="Pay on Delivery (COD)" value={cod} onChange={setCod} c={c} font={font} />
                <Toggle label="Allow resellers to share" value={allowResellers} onChange={setAllowResellers} c={c} font={font} />
              </Card>
              {msg && <Text style={{ color: c.onSurfaceVariant, fontFamily: font.body, marginTop: 8 }}>{msg}</Text>}
              <TouchableOpacity disabled={busy} onPress={publish} style={[styles.primary, { backgroundColor: c.action, marginTop: 12 }]}>
                {busy ? <ActivityIndicator color={c.onAction} /> : <Text style={{ color: c.onAction, fontFamily: font.label, fontWeight: '700' }}>Publish product</Text>}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Toggle({ label, value, onChange, c, font }: { label: string; value: boolean; onChange: (v: boolean) => void; c: any; font: any }) {
  return (
    <TouchableOpacity onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: c.onSurface, fontFamily: font.body, fontSize: typography.bodyLg.fontSize }}>{label}</Text>
      <View style={{ width: 44, height: 26, borderRadius: 13, padding: 3, backgroundColor: value ? c.secondary : c.surfaceContainerHigh }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', alignSelf: value ? 'flex-end' : 'flex-start' }} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.pageMargin, paddingVertical: 10 },
  backBtn: { width: 34, height: 34, borderRadius: radius.DEFAULT, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: typography.headlineMd.fontSize, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  content: { padding: spacing.pageMargin, paddingBottom: 40 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  thumbWrap: { width: 72, height: 72, borderRadius: radius.DEFAULT, overflow: 'hidden' },
  thumb: { width: 72, height: 72 },
  thumbX: { position: 'absolute', top: 2, right: 2, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  addTile: { width: 72, height: 72, borderRadius: radius.DEFAULT, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  two: { flexDirection: 'row', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: radius.DEFAULT, paddingHorizontal: 12, paddingVertical: 11, fontSize: typography.bodyMd.fontSize, fontFamily: 'DMSans_400Regular' },
  primary: { paddingVertical: 14, borderRadius: radius.DEFAULT, alignItems: 'center' },
});
