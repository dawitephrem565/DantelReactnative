import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Props {
  visible: boolean;
  onClose: () => void;
  onScanned: (payload: string) => void;
}

// Full-screen QR scanner used by the Deliver flow (option A: student scans the
// static store QR printed at the Dantel locker). Reads the payload and hands
// it to the caller for verification against the database.
export default function QrScanModal({ visible, onClose, onScanned }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const handledRef = useRef(false);
  const scannedRef = useRef(onScanned);
  scannedRef.current = onScanned;

  useEffect(() => {
    if (visible) handledRef.current = false;
  }, [visible]);

  const handleScan = (result: BarcodeScanningResult) => {
    if (handledRef.current) return;
    handledRef.current = true;
    scannedRef.current(result.data);
  };

  const body = () => {
    if (Platform.OS === 'web') {
      return (
        <View style={styles.center}>
          <Ionicons name="camera-outline" size={40} color="#94A3B8" />
          <Text style={styles.centerTitle}>Camera not available on web</Text>
          <Text style={styles.centerText}>
            Open the Dantel app on your phone to scan the store QR code.
          </Text>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Close</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (!permission) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      );
    }
    if (!permission.granted) {
      return (
        <View style={styles.center}>
          <Ionicons name="camera-outline" size={40} color="#94A3B8" />
          <Text style={styles.centerTitle}>Camera access needed</Text>
          <Text style={styles.centerText}>
            Allow Dantel to use the camera to scan the Dantel store QR code.
          </Text>
          <TouchableOpacity style={styles.grantBtn} onPress={requestPermission}>
            <Text style={styles.grantText}>Allow camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <>
        <CameraView
          style={{ ...({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as object) }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={handleScan}
        />
        <View style={styles.scanFrameWrap}>
          <View style={styles.scanFrame} />
          <Text style={styles.scanHint}>Point at the Dantel store QR code</Text>
        </View>
      </>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Verify pickup</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.stage}>{body()}</View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: 'rgba(11, 44, 80, 0.98)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSpacer: {
    width: 38,
  },
  stage: {
    flex: 1,
    overflow: 'hidden',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  centerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  centerText: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    lineHeight: 19,
  },
  grantBtn: {
    backgroundColor: '#155EEF',
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 12,
    marginTop: 8,
  },
  grantText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelBtn: {
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 12,
    marginTop: 4,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
  },
  scanFrameWrap: {
    ...({
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 64,
      alignItems: 'center',
    } as object),
  },
  scanFrame: {
    width: 230,
    height: 230,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'transparent',
    marginBottom: 16,
  },
  scanHint: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
