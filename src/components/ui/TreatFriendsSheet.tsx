import { useAuth } from '@/context/AuthContext';
import {
  FRIEND_TAGS,
  KIOSK_NAME,
  TreatCartItem,
  TreatFriend,
  TreatProduct,
  formatETB,
} from '@/lib/treatData';
import { Ionicons } from '@expo/vector-icons';
import { Contact } from 'expo-contacts';
import {
  PermissionStatus,
  getPermissionsAsync as getContactsPermission,
  requestPermissionsAsync as requestContactsPermission,
} from 'expo-contacts/legacy';
import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  product: TreatProduct | null;
  visible: boolean;
  meItems?: TreatCartItem[];
  onClose: () => void;
  onOrderForFriends?: (product: TreatProduct, friends: TreatFriend[]) => void;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function TreatFriendsSheet({
  product,
  visible,
  meItems = [],
  onClose,
  onOrderForFriends,
}: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [friends, setFriends] = useState<TreatFriend[]>([]);

  const ensureContactsPermission = async (): Promise<boolean> => {
    if (Platform.OS === 'web') return false;
    try {
      const current = await getContactsPermission();
      if (current.granted || current.status === PermissionStatus.GRANTED) {
        return true;
      }
      if (!current.canAskAgain) {
        Alert.alert(
          'Contacts access is off',
          'Enable Contacts for Dantel in system settings to add friends from your contact book.',
        );
        return false;
      }
      const asked = await requestContactsPermission();
      return asked.granted || asked.status === PermissionStatus.GRANTED;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    if (!visible) return;
    setFriends([]);
    // Ask for contacts access up front so "Add another friend" opens instantly.
    if (Platform.OS !== 'web') {
      ensureContactsPermission().catch(() => {});
    }
  }, [visible, product?.id]);

  if (!product) return null;

  const senderName =
    (typeof user?.displayName === 'string' && user.displayName.trim().split(/\s+/)[0]) ||
    (typeof user?.email === 'string' ? user.email.split('@')[0] : '') ||
    'A friend';

  const items = friends.reduce((sum, f) => sum + f.qty, 0);
  const total = friends.reduce((sum, f) => sum + f.qty * product.price, 0);
  const earn = friends.reduce((sum, f) => sum + f.qty * product.earn, 0);
  const coffeeCount = Math.max(1, Math.floor(earn / 100));

  const meItemsCount = meItems.reduce((sum, i) => sum + i.qty, 0);
  const meTotal = meItems.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const grandTotal = meTotal + total;

  const addFriend = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not available', 'Contact picker is only available on phones.');
      return;
    }
    const allowed = await ensureContactsPermission();
    if (!allowed) {
      Alert.alert(
        'Contacts access needed',
        'Allow Dantel to access your contacts to pick a friend from your contact book.',
      );
      return;
    }
    try {
      const picked = await Contact.presentPicker();
      if (!picked) return;
      const name = ((await picked.getFullName()) || '').trim();
      const phones = await picked.getPhones();
      const phone = (phones[0]?.number || '').trim();
      if (!name && !phone) {
        Alert.alert('No contact details', 'That contact has no name or phone number.');
        return;
      }
      setFriends((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          name: name || phone,
          phone,
          qty: 1,
          tag: FRIEND_TAGS[prev.length % FRIEND_TAGS.length],
        },
      ]);
    } catch {
      Alert.alert(
        'Could not open contacts',
        'Please allow Dantel to access your contacts in system settings, then try again.',
      );
    }
  };

  const changeQty = (id: string, delta: number) => {
    setFriends((prev) =>
      prev.flatMap((f) => {
        if (f.id !== id) return [f];
        const next = f.qty + delta;
        if (next < 1) return [f];
        if (next > 15) return [f];
        return [{ ...f, qty: next }];
      }),
    );
  };

  const confirmRemove = (friend: TreatFriend) => {
    Alert.alert('Remove friend?', `Remove ${friend.name} from this treat?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => setFriends((prev) => prev.filter((f) => f.id !== friend.id)),
      },
    ]);
  };

  const pay = () => {
    if (friends.length === 0) return;
    if (onOrderForFriends) {
      onOrderForFriends(product, friends);
      return;
    }
    Alert.alert(
      'Dantel order placed!',
      `${items} item${items === 1 ? '' : 's'} for ${friends.length} friend${
        friends.length === 1 ? '' : 's'
      }.\nTotal ${formatETB(total)} · You earned ${earn} ETB.`,
      [
        {
          text: 'OK',
          onPress: () => {
            setFriends([]);
            onClose();
          },
        },
      ],
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.grabber} />

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Ionicons name="gift-outline" size={22} color={NAVY} />
                  <Text style={styles.title}>Treat your friends</Text>
                </View>
                <Text style={styles.subtitle}>
                  Send care packages instantly to campus lockers
                </Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={8}>
                <Ionicons name="close" size={18} color="#334155" />
              </TouchableOpacity>
            </View>

            {/* Product summary */}
            <View style={styles.productCard}>
              <View style={[styles.productThumb, { backgroundColor: product.imageBg }]}>
                <Text style={{ fontSize: 26 }}>{product.emoji}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.productName} numberOfLines={1}>
                  {product.name}
                </Text>
                <View style={styles.priceRow}>
                  <Text style={styles.productPrice}>{formatETB(product.price)}</Text>
                  <Text style={styles.eachText}>each</Text>
                </View>
                <View style={styles.earnChip}>
                  <Ionicons name="add-circle-outline" size={13} color={BLUE} />
                  <Text style={styles.earnChipText}>Earn {product.earn} ETB each</Text>
                </View>
              </View>
            </View>

            {/* For me — items already in cart */}
            {meItems.length > 0 && (
              <>
                <View style={styles.sectionLabelRow}>
                  <Ionicons name="person-outline" size={14} color="#64748B" />
                  <Text style={styles.sectionLabel}>For me ({meItemsCount})</Text>
                </View>
                {meItems.map((item) => (
                  <View key={item.product.id} style={styles.meRow}>
                    <View style={[styles.meThumb, { backgroundColor: item.product.imageBg }]}>
                      <Text style={{ fontSize: 18 }}>{item.product.emoji}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.meName} numberOfLines={1}>
                        {item.product.name}
                      </Text>
                      <Text style={styles.meMeta}>
                        {item.qty} × {formatETB(item.product.price)}
                      </Text>
                    </View>
                    <Text style={styles.meLineTotal}>
                      {formatETB(item.product.price * item.qty)}
                    </Text>
                  </View>
                ))}
              </>
            )}

            {/* Friends list */}
            {friends.map((friend) => (
              <TouchableOpacity
                key={friend.id}
                activeOpacity={0.8}
                onLongPress={() => confirmRemove(friend)}
                style={styles.friendCard}
              >
                <View style={styles.friendTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initialsOf(friend.name)}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.friendName} numberOfLines={1}>
                      {friend.name} · {friend.qty} pack ({product.price} ETB)
                    </Text>
                    <View style={styles.phoneRow}>
                      <Text style={styles.friendPhone} numberOfLines={1}>
                        {friend.phone || 'No number'}
                      </Text>
                      <Ionicons name="checkmark-circle" size={14} color={BLUE} style={{ marginLeft: 4 }} />
                    </View>
                  </View>
                  <View style={styles.stepper}>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={() => (friend.qty === 1 ? confirmRemove(friend) : changeQty(friend.id, -1))}
                      hitSlop={6}
                    >
                      <Ionicons name="remove" size={15} color={NAVY} />
                    </TouchableOpacity>
                    <Text style={styles.stepQty}>{friend.qty}</Text>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={() => changeQty(friend.id, 1)}
                      hitSlop={6}
                    >
                      <Ionicons name="add" size={15} color={NAVY} />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.friendBottom}>
                  <View style={styles.tagChip}>
                    <Text style={styles.tagText}>{friend.tag}</Text>
                  </View>
                  <Text style={styles.pickupText}>Pickup: Dantel Locker</Text>
                </View>
              </TouchableOpacity>
            ))}

            {/* Add friend / Add another friend */}
            <TouchableOpacity style={styles.addBtn} onPress={addFriend}>
              <Ionicons name="person-add-outline" size={18} color={NAVY} />
              <Text style={styles.addBtnText}>
                {friends.length === 0 ? 'Add friend' : 'Add another friend'}
              </Text>
            </TouchableOpacity>

            {/* SMS preview */}
            <View style={styles.smsCard}>
              <View style={styles.smsTitleRow}>
                <Ionicons name="chatbubble-ellipses-outline" size={14} color="#64748B" />
                <Text style={styles.smsTitle}>Privacy-First SMS Preview</Text>
                <Ionicons name="lock-closed-outline" size={12} color="#64748B" />
              </View>
              <Text style={styles.smsQuote}>
                &ldquo;{senderName} treated you. Show code at {KIOSK_NAME} to collect.&rdquo;
              </Text>
              <Text style={styles.smsCaption}>(Item details kept 100% confidential)</Text>
            </View>

            {/* Summary */}
            <View style={styles.summaryCard}>
              {meItems.length > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>For me ({meItemsCount})</Text>
                  <Text style={styles.summarySubtotal}>{formatETB(meTotal)}</Text>
                </View>
              )}
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Treat friends ({friends.length} friend{friends.length === 1 ? '' : 's'} ·{' '}
                  {items} item{items === 1 ? '' : 's'})
                </Text>
                <Text style={styles.summarySubtotal}>{formatETB(total)}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryGrandLabel}>Total to pay</Text>
                <Text style={styles.summaryTotal}>{formatETB(grandTotal)}</Text>
              </View>
              <View style={styles.earnBanner}>
                <Text style={styles.earnBannerText}>
                  🎉 You will earn {earn} ETB from friends (worth {coffeeCount}+ free coffees!)
                </Text>
              </View>
            </View>

            {/* CTA — Done (adds to cart; user can treat another product next) */}
            <TouchableOpacity
              style={[styles.payBtn, friends.length === 0 && styles.payBtnDisabled]}
              onPress={pay}
              disabled={friends.length === 0}
            >
              <View style={styles.paySide}>
                <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                <Text style={styles.payText}>Done</Text>
              </View>
              <View style={styles.payDivider} />
              <View style={styles.paySide}>
                <Text style={styles.earnText}>Earn {earn} ETB</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            {/* Footer */}
            <View style={styles.footerRow}>
              <Ionicons name="shield-checkmark-outline" size={13} color="#94A3B8" />
              <Text style={styles.footerText}>
                Telebirr &amp; CBE Birr Instant · Money-back Dantel guarantee
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const NAVY = '#0B2C50';
const BLUE = '#155EEF';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  grabber: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#D9DEE7',
    marginBottom: 14,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13.5,
    color: '#64748B',
    marginTop: 4,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F3F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#F6F7FB',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  productThumb: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
    gap: 5,
  },
  productPrice: {
    fontSize: 17,
    fontWeight: '800',
    color: NAVY,
  },
  eachText: {
    fontSize: 12.5,
    color: '#64748B',
  },
  earnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#E8F1FF',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
    gap: 4,
  },
  earnChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BLUE,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  meRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F7FB',
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
  },
  meThumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  meMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  meLineTotal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NAVY,
  },
  friendCard: {
    backgroundColor: '#F3F4F8',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  friendTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DCE9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: NAVY,
  },
  friendName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  friendPhone: {
    fontSize: 13,
    color: '#64748B',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 4,
    paddingVertical: 3,
    marginLeft: 8,
    gap: 2,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepQty: {
    minWidth: 18,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  friendBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  tagChip: {
    backgroundColor: '#E9EDF5',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 11.5,
    color: '#334155',
  },
  pickupText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F8',
    borderRadius: 14,
    height: 50,
    gap: 8,
    marginTop: 2,
    marginBottom: 14,
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: NAVY,
  },
  smsCard: {
    backgroundColor: '#F6F7FB',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  smsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  smsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    flex: 1,
  },
  smsQuote: {
    fontSize: 13.5,
    fontStyle: 'italic',
    color: '#334155',
    lineHeight: 20,
  },
  smsCaption: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 6,
  },
  summaryCard: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 13.5,
    color: '#64748B',
    flex: 1,
    marginRight: 8,
  },
  summarySubtotal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#EEF0F4',
    marginVertical: 8,
  },
  summaryGrandLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryTotal: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0F172A',
  },
  earnBanner: {
    backgroundColor: '#E8F1FF',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  earnBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0B3A8F',
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    backgroundColor: NAVY,
    borderRadius: 16,
    height: 56,
  },
  payBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  paySide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  payText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  earnText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  payDivider: {
    width: 1,
    height: 22,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  footerText: {
    fontSize: 11.5,
    color: '#94A3B8',
  },
});
