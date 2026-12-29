import { Shapes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

// 1. Matched perfectly to your CheckoutScreen context architecture
import { useLanguage } from '@/context/LanguageContext';

import AsyncStorage from '@react-native-async-storage/async-storage';
let auth: any = null;
let firestore: any = null;
if (Platform.OS !== 'web') {
  auth = require('@react-native-firebase/auth').default;
  firestore = require('@react-native-firebase/firestore').default;
}

const PHONE_CACHE_KEY = '@user_phone_number';

import { router } from 'expo-router';

export default function SettingsScreen() {
  // 2. Consume the absolute global translation hook 
  const { t } = useLanguage();

  // Extract context values dynamically to watch internal hook mutations
  const themeContext = useTheme() as any;

  // Safely grab the actual dynamic color tokens mapping dictionary object from your theme provider
  const theme = themeContext.theme || themeContext;

  // Reactively track context booleans and mutation methods
  const isDarkMode = themeContext.isDark ?? false;
  const toggleThemeMode = themeContext.toggleTheme || (() => { });

  // Local state cache for profile information
  const [userPhone, setUserPhone] = useState('Loading...');

  // Bottom Sheet Operational States
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(false);
  const [inputPhoneBody, setInputPhoneBody] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Load existing phone layout data on mount from cache or Firestore
  useEffect(() => {
    let isMounted = true;

    const loadPhoneNumber = async () => {
      try {
        const cachedPhone = await AsyncStorage.getItem(PHONE_CACHE_KEY);
        if (cachedPhone && isMounted) {
          setUserPhone(cachedPhone);
          return;
        }

        const currentUser = auth().currentUser;
        if (currentUser && isMounted) {
          const userSnapshot = await firestore()
            .collection('users')
            .doc(currentUser.uid)
            .get();

          if (userSnapshot.exists() && isMounted) {
            const userData = userSnapshot.data();
            if (userData?.phone_number) {
              setUserPhone(userData.phone_number);
              await AsyncStorage.setItem(PHONE_CACHE_KEY, userData.phone_number);
              return;
            }
          }
        }
        if (isMounted) setUserPhone('No phone registered');
      } catch (err) {
        console.error('Error fetching layout initialization configurations:', err);
        if (isMounted) setUserPhone('Failed to load');
      }
    };

    loadPhoneNumber();
    return () => {
      isMounted = false;
    };
  }, []);

  // Parse existing phone number into the bottom sheet input field safely
  const handleOpenPhoneSheet = () => {
    if (userPhone.startsWith('+251')) {
      setInputPhoneBody(userPhone.replace('+251', ''));
    } else if (userPhone.startsWith('0')) {
      setInputPhoneBody(userPhone.substring(1));
    } else if (userPhone === 'Loading...' || userPhone === 'No phone registered' || userPhone === 'Failed to load') {
      setInputPhoneBody('');
    } else {
      setInputPhoneBody(userPhone);
    }
    setIsBottomSheetVisible(true);
  };

  const handleUpdatePhoneNumber = async () => {
    const cleanBody = inputPhoneBody.trim().replace(/[^0-9]/g, '');
    if (!cleanBody || cleanBody.length < 9) {
      alert('Please enter a valid Ethiopian phone number.');
      return;
    }

    const completeEthiopianFormat = `+251${cleanBody.replace(/^0/, '')}`;

    try {
      setIsUpdating(true);

      const currentUser = auth().currentUser;
      if (!currentUser) {
        throw new Error('Authentication session is missing. Please sign in again.');
      }

      await firestore()
        .collection('users')
        .doc(currentUser.uid)
        .set({
          phone_number: completeEthiopianFormat,
          updatedAt: firestore.FieldValue.serverTimestamp()
        }, { merge: true });

      await AsyncStorage.setItem(PHONE_CACHE_KEY, completeEthiopianFormat);

      setUserPhone(completeEthiopianFormat);
      setIsBottomSheetVisible(false);
    } catch (err: any) {
      console.error('Failed to update phone document property:', err);
      alert(`Update failed: ${err.message || 'Please check network connections.'}`);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={[styles.container, { backgroundColor: theme.background }]} showsVerticalScrollIndicator={false}>

        {/* Profile Card Banner */}
        <View style={[styles.profileSection, { backgroundColor: theme.surfaceContainer, borderColor: theme.outlineVariant }]}>
          <View style={styles.avatarWrapper}>
            <View style={[styles.avatarCircle, { backgroundColor: theme.primary }]}>
              <Text style={[styles.avatarText, { color: theme.onPrimary }]}>AR</Text>
            </View>
            <TouchableOpacity style={[styles.editBadge, { backgroundColor: theme.secondary, borderColor: theme.surfaceContainer }]}>
              <MaterialCommunityIcons name="pencil" color={theme.onSecondary} size={14} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.profileName, { color: theme.onSurface }]}>DE</Text>
          <Text style={[styles.profileEmail, { color: theme.onSurfaceVariant }]}>{t('no_email_linked')}</Text>
        </View>

        {/* Account Settings List */}
        <Text style={[styles.sectionHeader, { color: theme.primary }]}>{t('account')}</Text>

        <View style={[styles.settingsGroup, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>

          {/* Interactive Trigger Wrapper */}
          <TouchableOpacity
            style={[styles.settingsRow, { borderColor: theme.surfaceVariant }]}
            activeOpacity={0.7}
            onPress={handleOpenPhoneSheet}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
                <MaterialCommunityIcons name="phone-outline" color={theme.onSurfaceVariant} size={18} />
              </View>
              <Text style={[styles.rowLabel, { color: theme.onSurface }]}>{t('YourPhone')}</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: theme.onSurfaceVariant }]}>{userPhone}</Text>
              <MaterialCommunityIcons name="chevron-right" color={theme.outline} size={18} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.settingsRow, { borderColor: theme.surfaceVariant }]} activeOpacity={0.7}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
                <MaterialCommunityIcons name="earth" color={theme.onSurfaceVariant} size={18} />
              </View>
              <Text style={[styles.rowLabel, { color: theme.onSurface }]}>{t('language')}</Text>
            </View>
            <View style={styles.rowRight}>
              <View style={[styles.dropdownBadge, { backgroundColor: theme.surfaceContainer }]}>
                {/* Dynamically falls back directly to whatever the internal context evaluation renders */}
                <Text style={[styles.dropdownValue, { color: theme.onSurface }]}>{t('info')}</Text>
                <MaterialCommunityIcons name="menu-down" color={theme.onSurfaceVariant} size={16} />
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.settingsRow, { borderColor: theme.surfaceVariant }]} activeOpacity={0.7}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
                <MaterialCommunityIcons name="cash" color={theme.onSurfaceVariant} size={18} />
              </View>
              <Text style={[styles.rowLabel, { color: theme.onSurface }]}>{t('currency') || 'Currency'}</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: theme.onSurfaceVariant }]}>ETB ({t('birr')})</Text>
              <MaterialCommunityIcons name="chevron-right" color={theme.outline} size={18} />
            </View>
          </TouchableOpacity>

        </View>

        {/* Preferences Section */}
        <Text style={[styles.sectionHeader, { color: theme.primary }]}>{t('settings')}</Text>

        <View style={[styles.settingsGroup, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>

          {/* Dark Mode Toggle Switch Row */}
          <TouchableOpacity
            style={[styles.settingsRow, { borderColor: theme.surfaceVariant }]}
            activeOpacity={0.8}
            onPress={toggleThemeMode}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
                <MaterialCommunityIcons
                  name={isDarkMode ? "weather-night" : "white-balance-sunny"}
                  color={theme.onSurfaceVariant}
                  size={18}
                />
              </View>
              <Text style={[styles.rowLabel, { color: theme.onSurface }]}>{t('dark_mode') || 'Dark Mode'}</Text>
            </View>

            <View style={[
              styles.toggleBackground,
              {
                backgroundColor: isDarkMode ? theme.primary : '#cbd5e0',
                justifyContent: 'center',
                alignItems: isDarkMode ? 'flex-end' : 'flex-start'
              }
            ]}>
              <View style={[
                styles.toggleCircle,
                {
                  backgroundColor: isDarkMode ? theme.onPrimary : '#ffffff'
                }
              ]} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.settingsRow, { borderColor: theme.surfaceVariant }]} activeOpacity={0.7}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
                <MaterialCommunityIcons name="bell-outline" color={theme.onSurfaceVariant} size={18} />
              </View>
              <Text style={[styles.rowLabel, { color: theme.onSurface }]}>{t('notifications')}</Text>
            </View>
            <View style={[styles.toggleBackground, { backgroundColor: theme.primary, alignItems: 'flex-end' }]}>
              <View style={[styles.toggleCircle, { backgroundColor: theme.onPrimary }]} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.signOutRow, { borderColor: theme.surfaceVariant }]}
            activeOpacity={0.7}
            onPress={async () => {
              try {
                if (auth) {
                  await auth().signOut();
                }
                router.replace('/login');
              } catch (e) {
                console.error(e);
              }
            }}
          >
            <Text style={[styles.signOutLabel, { color: theme.error }]}>{t('sign_out')}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Phone Number Custom Bottom Sheet */}
      <Modal
        visible={isBottomSheetVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => !isUpdating && setIsBottomSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetBackdropOverlayDim}
          activeOpacity={1}
          onPress={() => !isUpdating && setIsBottomSheetVisible(false)}
        >
          <TouchableOpacity
            style={[styles.sheetInternalCardSurface, { backgroundColor: theme.surface || '#ffffff' }]}
            activeOpacity={1}
          >
            <View style={[styles.sheetLayoutHandleNotch, { backgroundColor: theme.outlineVariant || '#e2e8f0' }]} />

            <Text style={[styles.sheetHeaderHeadlineTitle, { color: theme.onSurface || '#1a202c' }]}>{t('purchaser_phone')}</Text>
            <Text style={[styles.sheetSubheadingDescriptorText, { color: theme.onSurfaceVariant || '#718096' }]}>
              {t('tap_to_enter_address')}
            </Text>

            <View style={[styles.compositePhoneInputContainerRow, { borderColor: theme.outlineVariant || '#e2e8f0', backgroundColor: theme.surface }]}>
              <View style={styles.countryPrefixFixedContainer}>
                <Text style={[styles.prefixStringLabelText, { color: theme.onSurfaceVariant || '#4a5568' }]}>+251</Text>
              </View>
              <View style={[styles.verticalInputDividerLine, { backgroundColor: theme.outlineVariant || '#cbd5e0' }]} />
              <TextInput
                style={[styles.phoneInternalTextInputElement, { color: theme.onSurface || '#1a202c' }]}
                value={inputPhoneBody}
                onChangeText={(v) => setInputPhoneBody(v.replace(/[^0-9]/g, ''))}
                keyboardType="phone-pad"
                placeholder="911234567"
                placeholderTextColor={theme.outline || "#a0aec0"}
                maxLength={9}
                editable={!isUpdating}
                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
              />
            </View>

            <View style={styles.smsVerificationInfoRowLayout}>
              <MaterialCommunityIcons name="information-outline" color={theme.onSurfaceVariant || "#4a5568"} size={15} style={{ marginTop: 1 }} />
              <Text style={[styles.smsInfoLabelDescriptorBodyText, { color: theme.onSurfaceVariant || '#718096' }]}>
                {t('security_disclaimer')}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.sheetActionExecutionSubmitButton, { backgroundColor: theme.primary || '#004c73' }]}
              onPress={handleUpdatePhoneNumber}
              disabled={isUpdating || inputPhoneBody.length < 9}
              activeOpacity={0.85}
            >
              {isUpdating ? (
                <ActivityIndicator size="small" color={theme.onPrimary || "#ffffff"} />
              ) : (
                <Text style={[styles.submitButtonLabelStringText, { color: theme.onPrimary || '#ffffff' }]}>{t('done') || t('save')}</Text>
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  profileSection: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
  },
  avatarWrapper: { position: 'relative', marginBottom: Spacing.md },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: Shapes.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { ...Typography.headline },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: Shapes.full,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  profileName: { ...Typography.title, marginBottom: Spacing.xs },
  profileEmail: { ...Typography.bodyMd },
  sectionHeader: {
    ...Typography.labelLg,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  settingsGroup: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm + 4,
    paddingHorizontal: Spacing.lg,
    minHeight: 48,
    borderBottomWidth: 1,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center' },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Shapes.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  rowLabel: { ...Typography.labelLg },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowValue: { ...Typography.bodyMd },
  dropdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Shapes.md,
    gap: Spacing.sm,
  },
  dropdownValue: { ...Typography.labelLg },
  toggleBackground: {
    width: 44,
    height: 24,
    borderRadius: Shapes.full,
    padding: 2,
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: Shapes.full,
  },
  signOutRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    minHeight: 48,
    borderBottomWidth: 1,
  },
  signOutLabel: { ...Typography.labelLg },
  sheetBackdropOverlayDim: {
    flex: 1,
    backgroundColor: 'rgba(17, 28, 45, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetInternalCardSurface: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 44 : 32,
  },
  sheetLayoutHandleNotch: {
    width: 40,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 24,
  },
  sheetHeaderHeadlineTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-medium',
  },
  sheetSubheadingDescriptorText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  compositePhoneInputContainerRow: {
    height: 50,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  countryPrefixFixedContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  prefixStringLabelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  verticalInputDividerLine: {
    width: 1,
    height: 20,
    marginHorizontal: 12,
  },
  phoneInternalTextInputElement: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    padding: 0,
  },
  smsVerificationInfoRowLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 24,
    paddingHorizontal: 2,
  },
  smsInfoLabelDescriptorBodyText: {
    fontSize: 13,
  },
  sheetActionExecutionSubmitButton: {
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButtonLabelStringText: {
    fontSize: 16,
    fontWeight: '600',
  },
});