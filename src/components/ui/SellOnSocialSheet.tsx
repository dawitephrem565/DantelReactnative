import { track } from '@/lib/analytics';
import { captureViewToPng } from '@/lib/captureView';
import { TREAT_QR_URL, formatETB } from '@/lib/treatData';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface SellProduct {
  id: string;
  name: string;
  price: number;
  description?: string;
  emoji?: string;
  imageBg?: string;
  imageUrl?: string;
  commission?: number;
}

interface Props {
  product: SellProduct | null;
  onClose: () => void;
}

function buildCaption(product: SellProduct): string {
  return (
    `🔥 ${product.name}\n` +
    `💰 Only ${formatETB(product.price)}\n` +
    `🚚 FREE delivery in Addis Ababa\n` +
    (product.description ? `✅ ${product.description}\n` : '') +
    (product.commission ? `💵 You earn ${product.commission} ETB commission\n` : '') +
    `\nOrder now on Dantel 👉 ${TREAT_QR_URL}\n` +
    `We handle the delivery for you.`
  );
}

export default function SellOnSocialSheet({ product, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const cardRef = useRef<View>(null);

  useEffect(() => {
    if (!product) {
      setCopied(false);
      setSavingImage(false);
    }
  }, [product]);

  if (!product) return null;

  const caption = buildCaption(product);

  const copyCaption = async () => {
    try {
      const Clipboard = require('expo-clipboard');
      await Clipboard.setStringAsync(caption);
      setCopied(true);
      track('make_money_caption_copy', { product_id: product.id });
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const downloadImage = async () => {
    if (savingImage || !cardRef.current) return;
    if (Platform.OS === 'web') {
      Alert.alert('Not on web', 'Open the Dantel app to download product cards.');
      return;
    }
    setSavingImage(true);
    try {
      const MediaLibrary = require('expo-media-library');
      const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
      if (!permission.granted) {
        Alert.alert(
          'Photos access needed',
          'Allow photo access so we can save the product card to your gallery.',
        );
        return;
      }
      const uri = await captureViewToPng(cardRef);
      await MediaLibrary.Asset.create(uri);
      track('make_money_image_download', { product_id: product.id });
      Alert.alert('Saved!', 'Product card image saved to your gallery. Post it anywhere.');
    } catch (err: any) {
      Alert.alert('Could not save', err?.message || 'Try again in a moment.');
    } finally {
      setSavingImage(false);
    }
  };

  const shareNow = async () => {
    try {
      await Share.share(
        { message: caption, title: product.name },
        { dialogTitle: 'Sell on social media' },
      );
      track('make_money_share', { product_id: product.id });
    } catch {}
  };

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.grabber} />

          <Text style={styles.title}>Sell on social media</Text>
          <Text style={styles.sub}>
            Post this caption + image on Facebook, Telegram or any website — we will handle the
            delivery for you.
          </Text>

          {/* Hidden capture target — product card saved as PNG */}
          <View style={styles.captureWrap} pointerEvents="none">
            <View ref={cardRef} collapsable={false} style={styles.captureCard}>
              <View style={styles.captureTop}>
                <Text style={styles.captureBrand}>Dantel</Text>
                <Text style={styles.captureCampus}>Campus</Text>
              </View>
              {product.imageUrl ? (
                <Image source={{ uri: product.imageUrl }} style={styles.captureImage} />
              ) : (
                <View style={[styles.captureThumb, { backgroundColor: product.imageBg || '#F1F5F9' }]}>
                  <Text style={{ fontSize: 48 }}>{product.emoji || '🛍️'}</Text>
                </View>
              )}
              <Text style={styles.captureName} numberOfLines={2}>
                {product.name}
              </Text>
              {!!product.description && (
                <Text style={styles.captureDesc} numberOfLines={2}>
                  {product.description}
                </Text>
              )}
              <Text style={styles.capturePrice}>{formatETB(product.price)}</Text>
              {!!product.commission && (
                <Text style={styles.captureCommission}>💵 You earn {product.commission} ETB commission</Text>
              )}
              <View style={styles.captureDelivery}>
                <Text style={styles.captureDeliveryText}>🚚 Free delivery in Addis Ababa</Text>
              </View>
              <Text style={styles.captureUrl}>{TREAT_QR_URL}</Text>
            </View>
          </View>

          {/* Caption preview + copy */}
          <View style={styles.captionCard}>
            <View style={styles.captionHeader}>
              <Ionicons name="chatbox-ellipses-outline" size={15} color={NAVY} />
              <Text style={styles.captionLabel}>Ready-made caption</Text>
              <View style={{ flex: 1 }} />
              <TouchableOpacity style={styles.copyBtn} onPress={copyCaption} hitSlop={8}>
                <Ionicons
                  name={copied ? 'checkmark-circle' : 'copy-outline'}
                  size={17}
                  color={copied ? '#15803D' : BLUE}
                />
                <Text style={[styles.copyText, copied && { color: '#15803D' }]}>
                  {copied ? 'Copied' : 'Copy'}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.captionText} numberOfLines={7}>
              {caption}
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.primaryBtn} activeOpacity={0.85} onPress={shareNow}>
              <Ionicons name="share-social" size={17} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Share now</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={downloadImage}
              disabled={savingImage}
            >
              <Ionicons
                name={savingImage ? 'hourglass-outline' : 'download-outline'}
                size={17}
                color={BLUE}
              />
              <Text style={styles.secondaryBtnText}>
                {savingImage ? 'Saving…' : 'Download image'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Guidance */}
          <View style={styles.guideCard}>
            <View style={styles.guideRow}>
              <View style={styles.guideIcon}>
                <Ionicons name="logo-facebook" size={15} color="#1877F2" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.guideTitle}>Sell on Facebook</Text>
                <Text style={styles.guideSub}>Paste the caption + image on your wall or stories</Text>
              </View>
            </View>
            <View style={styles.guideDivider} />
            <View style={styles.guideRow}>
              <View style={styles.guideIcon}>
                <Ionicons name="paper-plane" size={14} color="#229ED9" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.guideTitle}>Sell on Telegram</Text>
                <Text style={styles.guideSub}>Share to channels, groups or your status</Text>
              </View>
            </View>
            <View style={styles.guideDivider} />
            <View style={styles.guideRow}>
              <View style={styles.guideIcon}>
                <Ionicons name="globe-outline" size={15} color={GREEN} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.guideTitle}>Any other website</Text>
                <Text style={styles.guideSub}>We will handle the delivery for you</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const NAVY = '#0B2C50';
const BLUE = '#155EEF';
const GREEN = '#006838';

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.5)' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '92%',
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
    alignSelf: 'center',
    marginBottom: 12,
  },

  title: { fontSize: 19, fontWeight: '900', color: '#0F172A' },
  sub: { fontSize: 12.5, color: '#6B7280', marginTop: 4, lineHeight: 17 },

  captureWrap: { height: 0, overflow: 'hidden' },
  captureCard: {
    margin: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    padding: 18,
    alignItems: 'center',
  },
  captureTop: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 10 },
  captureBrand: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  captureCampus: { fontSize: 12, fontWeight: '700', color: BLUE },
  captureThumb: {
    width: 88,
    height: 88,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  captureImage: {
    width: 120,
    height: 120,
    borderRadius: 16,
    resizeMode: 'cover',
    marginBottom: 10,
    backgroundColor: '#F1F5F9',
  },
  captureName: { fontSize: 15, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  captureDesc: { fontSize: 12, color: '#6B7280', marginTop: 3, textAlign: 'center' },
  capturePrice: { fontSize: 22, fontWeight: '900', color: NAVY, marginTop: 8 },
  captureCommission: { fontSize: 12, fontWeight: '800', color: GREEN, marginTop: 4 },
  captureDelivery: {
    marginTop: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  captureDeliveryText: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  captureUrl: { marginTop: 10, fontSize: 12, fontWeight: '700', color: BLUE },

  captionCard: {
    marginTop: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
  },
  captionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  captionLabel: { fontSize: 12.5, fontWeight: '800', color: NAVY },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: { fontSize: 13, fontWeight: '800', color: BLUE },
  captionText: { fontSize: 12.5, color: '#334155', lineHeight: 18 },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: NAVY,
    borderRadius: 13,
    paddingVertical: 13,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: BLUE,
    borderRadius: 13,
    paddingVertical: 13,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '800', color: BLUE },

  guideCard: {
    marginTop: 14,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  guideRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  guideIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  guideTitle: { fontSize: 13, fontWeight: '800', color: '#14532D' },
  guideSub: { fontSize: 11.5, color: '#4D7C5A', marginTop: 1 },
  guideDivider: { height: 1, backgroundColor: '#DCFCE7' },

  doneBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
  },
  doneBtnText: { fontSize: 14, fontWeight: '800', color: '#334155' },
});
