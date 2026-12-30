import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

interface ShareBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  imageUrl?: string;
  productName?: string;
  productDescription?: string;
  price?: number;
  product?: any;
}

export const ShareBottomSheet: React.FC<ShareBottomSheetProps> = ({
  visible,
  onClose,
  imageUrl,
  productName,
  productDescription,
  price,
  product,
}) => {
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [localFileUri, setLocalFileUri] = useState<string | null>(null);

  const effectiveImageUrl = imageUrl || product?.product_image;
  const effectiveTitle = productName || product?.product_name || 'Dantel Product';
  const effectiveDescription =
    productDescription || product?.product_description || product?.description || '';

  const startImageDownload = async (remoteUrl: string) => {
    const cacheDir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
    const fileUri = `${cacheDir}dantel_share_${product?.id || Date.now()}.jpg`;

    const downloadResumable = FileSystem.createDownloadResumable(
      remoteUrl,
      fileUri,
      {},
      ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
        const percent =
          totalBytesExpectedToWrite > 0
            ? Math.round((totalBytesWritten / totalBytesExpectedToWrite) * 100)
            : 0;
        setProgress(percent);
      }
    );

    const result = await downloadResumable.downloadAsync();
    if (result?.uri) {
      setLocalFileUri(result.uri);
      setIsReady(true);
    }
  };

  const shareFile = async () => {
    if (!localFileUri) {
      return;
    }

    const priceLine =
      price != null && Number.isFinite(Number(price))
        ? `💵 Br ${Number(price).toLocaleString('en-ET', { maximumFractionDigits: 0 })} · Cash on delivery\n`
        : '';
    const message =
      `🔥 ${effectiveTitle}\n` +
      priceLine +
      (effectiveDescription ? `\n${effectiveDescription}\n` : '') +
      `\nOrder on Dantel 👉 https://dantel.org`;

    try {
      await Share.share(
        {
          title: effectiveTitle,
          message,
          url: localFileUri,
        },
        {
          dialogTitle: `Share ${effectiveTitle}`,
        }
      );
    } catch (error) {
      console.error('Share failed:', error);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localFileUri, {
          dialogTitle: `Share ${effectiveTitle}`,
        });
      }
    } finally {
      onClose();
    }
  };

  useEffect(() => {
    if (!visible) {
      setIsReady(false);
      setProgress(0);
      setLocalFileUri(null);
      return;
    }

    if (effectiveImageUrl) {
      setIsReady(false);
      setProgress(0);
      startImageDownload(effectiveImageUrl);
    }
  }, [visible, effectiveImageUrl]);

  return (
    <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} onPress={onClose} />
      <View style={styles.container}>
        {!isReady ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#0D3859" />
            <Text>Preparing image... {progress}%</Text>
          </View>
        ) : (
          <View style={styles.content}>
            <Text style={styles.title}>Share Product</Text>
            <TouchableOpacity style={styles.button} onPress={shareFile}>
              <Ionicons name="share-social" size={24} color="white" />
              <Text style={styles.btnText}>Share to Social Media</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  container: { backgroundColor: 'white', padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  center: { alignItems: 'center', padding: 40 },
  content: { alignItems: 'center', paddingBottom: 20 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 20 },
  button: { flexDirection: 'row', backgroundColor: '#0D3859', padding: 15, borderRadius: 10, width: '100%', justifyContent: 'center', gap: 10 },
  btnText: { color: 'white', fontWeight: '600' }
});