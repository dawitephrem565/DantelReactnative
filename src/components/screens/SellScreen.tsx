import { Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import {
  Ionicons,
  MaterialCommunityIcons,
  MaterialIcons
} from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

// --- SERVICE OR SYSTEM INTERFACE LAYERS ---
import { supabase } from '@/lib/supabaseClient';
import { joinTelegram } from '@/lib/commerceApi';
import StoreDashboardScreen from './StoreDashboardScreen';
import StoreSetupWorkflow from './StoreSetupWorkflow';
import { Platform, Linking } from 'react-native';

const TimerIllustration = ({ color = '#0B1220', size = 80 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 22c5.523 0 10-4.577 10-10S17.523 2 12 2 2 6.577 2 12s4.523 10 10 10z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M12 6v6l4 2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export default function SellScreen() {
  const theme = useTheme() as any;
  const { t } = useLanguage();
  const [checkingStore, setCheckingStore] = useState(true);
  const [storeLookupError, setStoreLookupError] = useState(false);
  const [storeLookupAttempt, setStoreLookupAttempt] = useState(0);
  const [existingStoreIds, setExistingStoreIds] = useState<string[]>([]);
  const [isWorkflowModalVisible, setIsWorkflowModalVisible] = useState(false);

  // Modal notification fallback layer states
  const [isComingSoonVisible, setIsComingSoonVisible] = useState(false);
  const [activeFeatureTitle, setActiveFeatureTitle] = useState('');

  const { user } = useAuth();
  const userUid: string | null = user?.uid || user?.id || null;

  const [joiningTelegram, setJoiningTelegram] = useState(false);
  async function handleJoinTelegram() {
    setJoiningTelegram(true);
    try {
      const { link } = await joinTelegram();
      await Linking.openURL(link);
    } catch (e: any) {
      const code = e?.code || e?.message || '';
      Alert.alert('Telegram', code === 'sign_in_required' ? 'Please sign in first.' : 'Could not start Telegram linking. Please try again.');
    } finally {
      setJoiningTelegram(false);
    }
  }

  useEffect(() => {
    async function checkUserStoreOwnership() {
      setCheckingStore(true);
      setStoreLookupError(false);
      setExistingStoreIds([]);
      if (!userUid) {
        setCheckingStore(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('stores')
          .select('id')
          .eq('owner_id', userUid)
          .order('created_at', { ascending: true });

        if (error) throw error;
        setExistingStoreIds((data || []).map((store) => store.id));
      } catch {
        setStoreLookupError(true);
      } finally {
        setCheckingStore(false);
      }
    }

    checkUserStoreOwnership();
  }, [userUid, storeLookupAttempt]);

  const handleFeaturePress = (featureTitle: string) => {
    setActiveFeatureTitle(featureTitle);
    setIsComingSoonVisible(true);
  };

  const handleCheckUpdate = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('https://apps.apple.com/us/app/dantel/id6499196586');
    } else {
      Linking.openURL('https://play.google.com/store/apps/details?id=com.filenber.Pulto&hl=en');
    }
  };

  const handleWorkflowFinished = (accountData: any) => {
    setIsWorkflowModalVisible(false);
    if (accountData?.storeId) {
      setExistingStoreIds((current) => current.includes(accountData.storeId)
        ? current
        : [...current, accountData.storeId]);
    }
  };

  if (checkingStore) {
    return (
      <View style={[styles.centeredLoading, { backgroundColor: theme?.background || '#F9FAFB' }]}>
        <ActivityIndicator size="large" color={theme?.primary || '#155EEF'} />
        <Text style={[styles.loadingText, { color: theme?.onSurfaceVariant || '#64748B' }]}>Loading configurations...</Text>
      </View>
    );
  }

  if (storeLookupError) {
    return (
      <View style={[styles.centeredLoading, { backgroundColor: theme?.background || '#F9FAFB' }]}>
        <Text style={[styles.loadingText, { color: theme?.onSurfaceVariant || '#64748B' }]}>
          Could not load your stores. Check your connection and try again.
        </Text>
        <TouchableOpacity onPress={() => setStoreLookupAttempt((attempt) => attempt + 1)} activeOpacity={0.7}>
          <Text style={[styles.loadingText, { color: theme?.primary || '#155EEF' }]}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // If store already exists, bypass the placeholder creation screen entirely
  if (existingStoreIds.length > 0) {
    return (
      <SafeAreaView style={[styles.safeAreaFrame, { backgroundColor: theme?.surface || '#F8F9FB' }]}>
        <StoreDashboardScreen
          storeId={existingStoreIds[0]}
          storeIds={existingStoreIds}
          ownerId={userUid || ''}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={[{ flex: 1 }, { backgroundColor: theme?.background || '#F9FAFB' }]}>
      <ScrollView style={[styles.container, { backgroundColor: theme?.background || '#F9FAFB' }]} showsVerticalScrollIndicator={false}>

        <View style={styles.profileSection}>
          <View style={styles.greetingTextContainer}>
            <Text style={[styles.greetingText, { color: theme?.onSurface || '#0F172A' }]}>Hello, Dave Ephrem</Text>
            <Text style={[styles.subtitle, { color: theme?.onSurfaceVariant || '#64748B' }]}>Grow your business today</Text>
          </View>
          <View style={[styles.avatarCircle, { backgroundColor: '#E0EAFF', borderColor: '#E0EAFF' }]}>
            <Text style={[styles.avatarText, { color: '#155EEF' }]}>DE</Text>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: theme?.onSurface || '#1E293B' }]}>Setup Actions Required</Text>

        <View style={{ paddingHorizontal: Spacing.lg, marginBottom: 20 }}>
          <TouchableOpacity
            style={[styles.setupStoreSplashCardCallout, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#E2E8F0' }]}
            activeOpacity={0.8}
            onPress={() => setIsWorkflowModalVisible(true)}
          >
            <View style={styles.setupTextIconAlignerRow}>
              <MaterialIcons name="storefront" size={28} color="#155EEF" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.setupCardHeadlineText, { color: theme?.onSurface || '#1E293B' }]}>Create Your Digital Display Window</Text>
                <Text style={[styles.setupCardParagraphSub, { color: theme?.onSurfaceVariant || '#64748B' }]}>Set up your store context mapping to begin listing inventory merchandise items.</Text>
              </View>
            </View>
            <View style={styles.actionPromptButtonInlineLink}>
              <Text style={styles.actionPromptButtonLabelText}>Get Started</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionTitle, { color: theme?.onSurface || '#1E293B' }]}>Other Actions</Text>
        <View style={styles.gridContainer}>
          <TouchableOpacity style={[styles.gridCard, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#E2E8F0' }]} activeOpacity={0.8} onPress={() => handleFeaturePress('Find Partner')}>
            <View style={[styles.iconContainer, { backgroundColor: '#ECFDF5' }]}>
              <MaterialCommunityIcons name="account-group-outline" size={22} color="#059669" />
            </View>
            <Text style={[styles.cardMainTitle, { color: theme?.onSurface || '#0F172A' }]}>{t('find_partner')}</Text>
            <Text style={[styles.cardSubTitle, { color: theme?.onSurfaceVariant || '#94A3B8' }]}>Collab & Grow</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.gridCard, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#E2E8F0' }]} activeOpacity={0.8} onPress={() => handleFeaturePress('Find Gigs')}>
            <View style={[styles.iconContainer, { backgroundColor: '#FFF7ED' }]}>
              <MaterialCommunityIcons name="folder-open-outline" size={20} color="#EA580C" />
            </View>
            <Text style={[styles.cardMainTitle, { color: theme?.onSurface || '#0F172A' }]}>{t('find_gigs')}</Text>
            <Text style={[styles.cardSubTitle, { color: theme?.onSurfaceVariant || '#94A3B8' }]}>Service requests</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.gridCard, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#E2E8F0' }]} activeOpacity={0.8} disabled={joiningTelegram} onPress={handleJoinTelegram}>
            <View style={[styles.iconContainer, { backgroundColor: '#E7F1FF' }]}>
              <MaterialCommunityIcons name="send" size={22} color="#155EEF" />
            </View>
            <Text style={[styles.cardMainTitle, { color: theme?.onSurface || '#0F172A' }]}>{joiningTelegram ? 'Opening…' : 'Join Telegram'}</Text>
            <Text style={[styles.cardSubTitle, { color: theme?.onSurfaceVariant || '#94A3B8' }]}>Link your channel & earn</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Here we pass the explicit ownerId context down to the workflow modal */}
      <StoreSetupWorkflow
        visible={isWorkflowModalVisible}
        onClose={() => setIsWorkflowModalVisible(false)}
        onSetupComplete={handleWorkflowFinished}
        ownerId={userUid}
      />

      <Modal visible={isComingSoonVisible} animationType="slide" transparent={true} onRequestClose={() => setIsComingSoonVisible(false)}>
        <View style={styles.bottomSheetOverlayBackdrop}>
          <TouchableOpacity style={styles.backdropDismissTappableArea} activeOpacity={1} onPress={() => setIsComingSoonVisible(false)} />
          <View style={[styles.bottomSheetContainerContent, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
            <View style={[styles.bottomSheetDragHandleNotch, { backgroundColor: '#E2E8F0' }]} />
            <View style={styles.illustrationWrapperBox}>
              <TimerIllustration color="#EF4444" size={60} />
              <ActivityIndicator size="small" color="#EF4444" style={styles.absoluteSpinnerRing} />
            </View>
            <Text style={[styles.comingSoonHeadingText, { color: theme?.onSurface || '#0F172A' }]}>{t('commission_soon')}</Text>
            <Text style={[styles.comingSoonDescriptionPara, { color: theme?.onSurfaceVariant || '#64748B' }]}>{t('feature_available_soon')}</Text>
            <TouchableOpacity style={[styles.bottomSheetCloseActionButton, { backgroundColor: '#155EEF' }]} activeOpacity={0.8} onPress={handleCheckUpdate}>
              <Text style={[styles.closeButtonLabelTextText, { color: '#FFFFFF' }]}>Check Update</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ marginTop: 16 }} activeOpacity={0.8} onPress={() => setIsComingSoonVisible(false)}>
              <Text style={{ color: theme?.onSurfaceVariant || '#64748B', fontSize: 14, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centeredLoading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: Spacing.sm, fontSize: 14, fontWeight: '500' },
  safeAreaFrame: { flex: 1 },
  profileSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingTop: 24, paddingBottom: Spacing.md },
  greetingTextContainer: { flex: 1 },
  greetingText: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontWeight: '500', marginTop: 4 },
  avatarCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 12, fontWeight: '700', paddingHorizontal: Spacing.lg, marginTop: 16, marginBottom: 14, letterSpacing: 0.8, textTransform: 'uppercase', color: '#64748B' },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.lg, gap: 14, justifyContent: 'space-between', marginBottom: 28 },
  gridCard: { width: '47%', borderRadius: 8, padding: 16, borderWidth: 1, gap: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  cardMainTitle: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  cardSubTitle: { fontSize: 11, fontWeight: '400' },
  setupStoreSplashCardCallout: { borderWidth: 1, borderRadius: 12, padding: 20, gap: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
  setupTextIconAlignerRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  setupCardHeadlineText: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  setupCardParagraphSub: { fontSize: 13, lineHeight: 18 },
  actionPromptButtonInlineLink: { height: 44, backgroundColor: '#155EEF', borderRadius: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  actionPromptButtonLabelText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  bottomSheetOverlayBackdrop: { flex: 1, backgroundColor: 'rgba(10, 13, 20, 0.45)', justifyContent: 'flex-end' },
  backdropDismissTappableArea: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bottomSheetContainerContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: 40, alignItems: 'center' },
  bottomSheetDragHandleNotch: { width: 40, height: 5, borderRadius: 2.5, marginBottom: Spacing.lg },
  illustrationWrapperBox: { width: 100, height: 100, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.md, position: 'relative' },
  absoluteSpinnerRing: { position: 'absolute', bottom: 8 },
  comingSoonHeadingText: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: Spacing.sm },
  comingSoonDescriptionPara: { fontSize: 14, textAlign: 'center', lineHeight: 20, paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  bottomSheetCloseActionButton: { width: '100%', height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  closeButtonLabelTextText: { fontSize: 14, fontWeight: '700' },
});