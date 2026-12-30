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

import { useLanguage } from '@/context/LanguageContext';

import AsyncStorage from '@react-native-async-storage/async-storage';
let auth: any = null;
let firestore: any = null;
if (Platform.OS !== 'web') {
  try { auth = require('@react-native-firebase/auth').default; } catch {}
  try { firestore = require('@react-native-firebase/firestore').default; } catch {}
}

const PHONE_CACHE_KEY = '@user_phone_number';

import { router } from 'expo-router';

export default function SettingsScreen() {
  const { t } = useLanguage();
  const themeContext = useTheme() as any;
  const theme = themeContext.theme || themeContext;
  const isDarkMode = themeContext.isDark ?? false;
  const toggleThemeMode = themeContext.toggleTheme || (() => {});

  const [userPhone, setUserPhone] = useState('Loading...');
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(false);
  const [inputPhoneBody, setInputPhoneBody] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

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
            .collection('Users')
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
        console.error('Error fetching phone:', err);
        if (isMounted) setUserPhone('Failed to load');
      }
    };

    loadPhoneNumber();
    return () => { isMounted = false; };
  }, []);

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
        .collection('Users')
        .doc(currentUser.uid)
        .set({
          phone_number: completeEthiopianFormat,
          updatedAt: firestore.FieldValue.serverTimestamp()
        }, { merge: true });

      await AsyncStorage.setItem(PHONE_CACHE_KEY, completeEthiopianFormat);
      setUserPhone(completeEthiopianFormat);
      setIsBottomSheetVisible(false);
    } catch (err: any) {
      console.error('Failed to update phone:', err);
      alert(`Update failed: ${err.message || 'Please check network connections.'}`);
    } finally {
      setIsUpdating(false);
    }
  };

  const settingsRows = [
    {
      label: t('YourPhone'),
      value: userPhone,
      icon: 'phone-outline',
      onPress: handleOpenPhoneSheet,
      color: '#22c55e',
    },
    {
      label: t('language'),
      icon: 'earth',
      color: '#0843A2',
      right: (
        <View style={[styles.badge, { backgroundColor: theme?.surfaceContainer || '#eeeef0' }]}>
          <Text style={[styles.badgeText, { color: theme?.onSurface || '#1a1c1e' }]}>English</Text>
          <MaterialCommunityIcons name="menu-down" size={16} color={theme?.onSurfaceVariant || '#41474f'} />
        </View>
      ),
    },
    {
      label: t('currency') || 'Currency',
      value: 'ETB',
      icon: 'cash',
      color: '#FF8A3D',
    },
    {
      label: 'Transactions',
      icon: 'receipt',
      color: '#8b5cf6',
      onPress: () => router.push('/transactions'),
    },
  ];

  const preferenceRows = [
    {
      label: t('dark_mode') || 'Dark Mode',
      icon: isDarkMode ? 'weather-night' : 'white-balance-sunny',
      color: '#8b5cf6',
      toggle: true,
    },
    {
      label: t('notifications'),
      icon: 'bell-outline',
      color: '#ef4444',
      toggle: true,
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={[styles.container, { backgroundColor: theme?.surface || '#f9f9fc' }]} showsVerticalScrollIndicator={false}>

        {/* Profile Header */}
        <View style={[styles.profileHeader, { backgroundColor: theme?.surface || '#ffffff' }]}>
          <View style={[styles.coverArea, { backgroundColor: theme?.primary || '#0843A2' }]}>
            <View style={styles.coverPattern}>
              <View style={[styles.coverCircle, { right: -40, top: -40, width: 160, height: 160 }]} />
              <View style={[styles.coverCircle, { left: -60, bottom: -60, width: 200, height: 200 }]} />
            </View>
          </View>

          <View style={styles.profileInfo}>
            <View style={[styles.avatarWrap, { borderColor: theme?.surface || '#ffffff' }]}>
              <View style={[styles.avatar, { backgroundColor: theme?.primary || '#0843A2' }]}>
                <Text style={styles.avatarText}>DE</Text>
              </View>
              <View style={[styles.avatarBadge, { backgroundColor: theme?.primary || '#0843A2', borderColor: theme?.surface || '#ffffff' }]}>
                <MaterialCommunityIcons name="pencil" size={12} color="#ffffff" />
              </View>
            </View>
            <Text style={[styles.profileName, { color: theme?.onSurface || '#1a1c1e' }]}>DE</Text>
            <Text style={[styles.profileEmail, { color: theme?.onSurfaceVariant || '#41474f' }]}>{t('no_email_linked')}</Text>
          </View>
        </View>

        {/* Account Settings */}
        <Text style={[styles.sectionTitle, { color: theme?.primary || '#0843A2' }]}>{t('account')}</Text>
        <View style={[styles.sectionCard, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#e2e2e5' }]}>
          {settingsRows.map((row, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.settingsRow, i < settingsRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme?.outlineVariant || '#e2e2e5' }]}
              activeOpacity={0.7}
              onPress={row.onPress}
            >
              <View style={styles.rowLeft}>
                <View style={[styles.rowIcon, { backgroundColor: `${row.color}15` }]}>
                  <MaterialCommunityIcons name={row.icon as any} color={row.color} size={18} />
                </View>
                <Text style={[styles.rowLabel, { color: theme?.onSurface || '#1a1c1e' }]}>{row.label}</Text>
              </View>
              {row.right ? (
                row.right
              ) : (
                <View style={styles.rowRight}>
                  <Text style={[styles.rowValue, { color: theme?.onSurfaceVariant || '#41474f' }]} numberOfLines={1}>
                    {row.value}
                  </Text>
                  {row.onPress && <MaterialCommunityIcons name="chevron-right" size={18} color={theme?.outline || '#717880'} />}
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Preferences */}
        <Text style={[styles.sectionTitle, { color: theme?.primary || '#0843A2' }]}>{t('settings')}</Text>
        <View style={[styles.sectionCard, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#e2e2e5' }]}>
          {preferenceRows.map((row, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.settingsRow, i < preferenceRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme?.outlineVariant || '#e2e2e5' }]}
              activeOpacity={0.8}
              onPress={row.toggle ? toggleThemeMode : undefined}
            >
              <View style={styles.rowLeft}>
                <View style={[styles.rowIcon, { backgroundColor: `${row.color}15` }]}>
                  <MaterialCommunityIcons name={row.icon as any} color={row.color} size={18} />
                </View>
                <Text style={[styles.rowLabel, { color: theme?.onSurface || '#1a1c1e' }]}>{row.label}</Text>
              </View>
              {row.toggle && (
                <View style={[
                  styles.toggle,
                  {
                    backgroundColor: row.label === t('dark_mode') || row.label === 'Dark Mode'
                      ? (isDarkMode ? (theme?.primary || '#0843A2') : '#cbd5e0')
                      : (theme?.primary || '#0843A2'),
                    justifyContent: row.label === t('dark_mode') || row.label === 'Dark Mode'
                      ? (isDarkMode ? 'flex-end' : 'flex-start')
                      : 'flex-end'
                  }
                ]}>
                  <View style={[styles.toggleCircle, { backgroundColor: '#ffffff' }]} />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          style={[styles.signOutBtn, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#e2e2e5' }]}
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
          <MaterialCommunityIcons name="logout" size={18} color={theme?.error || '#ba1a1a'} />
          <Text style={[styles.signOutText, { color: theme?.error || '#ba1a1a' }]}>{t('sign_out')}</Text>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Phone Bottom Sheet */}
      <Modal visible={isBottomSheetVisible} animationType="slide" transparent onRequestClose={() => !isUpdating && setIsBottomSheetVisible(false)}>
        <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={() => !isUpdating && setIsBottomSheetVisible(false)}>
          <TouchableOpacity style={[styles.sheet, { backgroundColor: theme?.surface || '#ffffff' }]} activeOpacity={1}>
            <View style={[styles.sheetHandle, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
            <Text style={[styles.sheetTitle, { color: theme?.onSurface || '#1a1c1e' }]}>{t('purchaser_phone')}</Text>
            <Text style={[styles.sheetSub, { color: theme?.onSurfaceVariant || '#41474f' }]}>{t('tap_to_enter_address')}</Text>
            <View style={[styles.phoneInputWrap, { borderColor: theme?.outlineVariant || '#c0c7d0', backgroundColor: theme?.surface || '#ffffff' }]}>
              <View style={styles.phonePrefixBox}>
                <Text style={[styles.phonePrefix, { color: theme?.onSurfaceVariant || '#41474f' }]}>+251</Text>
              </View>
              <View style={[styles.phoneDivider, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
              <TextInput
                style={[styles.phoneInputField, { color: theme?.onSurface || '#1a1c1e' }]}
                value={inputPhoneBody}
                onChangeText={(v) => setInputPhoneBody(v.replace(/[^0-9]/g, ''))}
                keyboardType="phone-pad"
                placeholder="911234567"
                placeholderTextColor={theme?.outline || '#717880'}
                maxLength={9}
                editable={!isUpdating}
                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
              />
            </View>
            <View style={styles.phoneInfoRow}>
              <MaterialCommunityIcons name="information-outline" size={15} color={theme?.onSurfaceVariant || '#41474f'} />
              <Text style={[styles.phoneInfoText, { color: theme?.onSurfaceVariant || '#41474f' }]}>
                {t('security_disclaimer')}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.sheetBtn, { backgroundColor: theme?.primary || '#0843A2' }]}
              onPress={handleUpdatePhoneNumber}
              disabled={isUpdating || inputPhoneBody.length < 9}
              activeOpacity={0.85}
            >
              {isUpdating ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.sheetBtnText}>{t('done') || t('save')}</Text>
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

  // Profile Header
  profileHeader: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  coverArea: {
    height: 120,
    position: 'relative',
    overflow: 'hidden',
  },
  coverPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  coverCircle: {
    position: 'absolute',
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  profileInfo: {
    alignItems: 'center',
    marginTop: -32,
    paddingBottom: 20,
  },
  avatarWrap: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
    fontFamily: 'Inter_700Bold',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },

  // Sections
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 10,
    fontFamily: 'Inter_700Bold',
  },
  sectionCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  rowValue: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    maxWidth: 140,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 4,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },

  // Sign Out
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },

  // Bottom Sheet
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 28, 45, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 44 : 32,
  },
  sheetHandle: {
    width: 40,
    height: 5,
    borderRadius: 2.5,
    alignSelf: 'center',
    marginBottom: 24,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
    fontFamily: 'Inter_700Bold',
  },
  sheetSub: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    fontFamily: 'Inter_400Regular',
  },
  phoneInputWrap: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  phonePrefixBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  phonePrefix: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  phoneDivider: {
    width: 1,
    height: 20,
    marginHorizontal: 12,
  },
  phoneInputField: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    padding: 0,
    fontFamily: 'Inter_400Regular',
  },
  phoneInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 24,
    paddingHorizontal: 2,
  },
  phoneInfoText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  sheetBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
});
