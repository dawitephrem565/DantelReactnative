import LordIcon from '@/components/ui/LordIcon';
import { useAuth } from '@/context/AuthContext';
import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabaseClient';
import {
  KIOSK_NAME,
  TreatCartItem,
  TreatFriendOrder,
  TreatOrderLine,
  formatETB,
  loadUserPhone,
  rewardLadder,
  saveTreatOrder
} from '@/lib/treatData';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  visible: boolean;
  meItems: TreatCartItem[];
  friendOrders: TreatFriendOrder[];
  onClose: () => void;
  onPaid: () => void;
  onRemoveMeItem?: (productId: string) => void;
  onRemoveFriend?: (productId: string, friendId: string) => void;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function TreatCheckoutSheet({
  visible,
  meItems,
  friendOrders,
  onClose,
  onPaid,
  onRemoveMeItem,
  onRemoveFriend,
}: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [paying, setPaying] = useState(false);
  const txRefRef = useRef('');
  const finishingRef = useRef(false);
  const [userPhone, setUserPhone] = useState<string | null>(null);

  useEffect(() => {
    loadUserPhone().then(setUserPhone);
  }, [visible]);

  useEffect(() => {
    if (visible) finishingRef.current = false;
  }, [visible]);

  const friendLines = friendOrders.flatMap((order) =>
    order.friends.map((friend) => ({ order, friend })),
  );
  const friendItems = friendLines.reduce((sum, l) => sum + l.friend.qty, 0);
  const friendTotal = friendLines.reduce(
    (sum, l) => sum + l.friend.qty * l.order.product.price,
    0,
  );
  const friendEarn = friendLines.reduce(
    (sum, l) => sum + l.friend.qty * l.order.product.earn,
    0,
  );

  const meItemsCount = meItems.reduce((sum, i) => sum + i.qty, 0);
  const meTotal = meItems.reduce((sum, i) => sum + i.product.price * i.qty, 0);

  const totalPay = friendTotal + meTotal;
  // For-me orders earn nothing — only treated friends earn.
  const totalEarn = friendEarn;
  const totalItems = friendItems + meItemsCount;
  const ladder = rewardLadder(totalEarn);

  const senderName =
    (typeof user?.displayName === 'string' && user.displayName.trim().split(/\s+/)[0]) ||
    (typeof user?.email === 'string' ? user.email.split('@')[0] : '') ||
    'Customer';

  const pay = async () => {
    if (totalPay <= 0 || paying) return;
    Alert.alert(
      'Checkout unavailable',
      'Campus treat checkout is being upgraded. Please try again later.',
    );
  };

  const finish = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const lines: TreatOrderLine[] = [
      ...friendLines.map(({ order, friend }) => ({
        label: friend.name,
        emoji: order.product.emoji,
        detail: order.product.name,
        qty: friend.qty,
        amount: friend.qty * order.product.price,
        tag: friend.tag,
      })),
      ...meItems.map((item) => ({
        label: 'For me',
        emoji: item.product.emoji,
        detail: item.product.name,
        qty: item.qty,
        amount: item.qty * item.product.price,
      })),
    ];

    // Best-effort campus write-path: one RPC per distinct product (single-product contract).
    // Collect the returned order_id rows so the history card can be verified/delivered later.
    const uid = user?.uid || user?.id;
    const collectedOrderIds: string[] = [];
    if (uid) {
      const byProduct = new Map<string, { qty: number; total: number; name: string }>();
      for (const { order, friend } of friendLines) {
        const cur = byProduct.get(order.product.id) || { qty: 0, total: 0, name: order.product.name };
        cur.qty += friend.qty;
        cur.total += friend.qty * order.product.price;
        byProduct.set(order.product.id, cur);
      }
      for (const item of meItems) {
        const cur = byProduct.get(item.product.id) || { qty: 0, total: 0, name: item.product.name };
        cur.qty += item.qty;
        cur.total += item.qty * item.product.price;
        byProduct.set(item.product.id, cur);
      }
      await Promise.allSettled(
        Array.from(byProduct.entries()).map(([productId, info]) => {
          const rpcRef = `CC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`.slice(0, 50);
          return supabase.rpc('create_campus_order', {
            p_tx_ref: rpcRef,
            p_client_id: uid,
            p_campus_product_id: productId,
            p_order_type: 'paid_product',
            p_total_amount: info.total,
            p_is_for_friend: friendLines.length > 0,
            p_recipient_name: null,
            p_recipient_phone: userPhone || null,
          }).then(({ data, error }) => {
            if (error) {
              console.warn('[campus] create_campus_order failed:', error.message);
              return;
            }
            const oid = (data as { order_id?: string } | null)?.order_id;
            if (typeof oid === 'string' && oid) collectedOrderIds.push(oid);
          }, () => {});
        }),
      );
    }

    saveTreatOrder({
      id: txRefRef.current || `TREAT-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      totalPay,
      totalEarn,
      totalItems,
      friendCount: friendLines.length,
      lines,
      status: 'paid',
      purchaserPhone: userPhone || undefined,
      orderIds: collectedOrderIds.length > 0 ? collectedOrderIds : undefined,
    });

    track('order_placed', { total: totalPay, earn: totalEarn, items: totalItems });
    Alert.alert(
      'Dantel order placed!',
      totalEarn > 0
        ? `${totalItems} item${totalItems === 1 ? '' : 's'} · ${formatETB(totalPay)} paid.\nYou earned ${totalEarn} ETB.`
        : `${totalItems} item${totalItems === 1 ? '' : 's'} · ${formatETB(totalPay)} paid.`,
      [{ text: 'OK', onPress: onPaid }],
    );
  };

  return (
    <>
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
                    <Ionicons name="receipt-outline" size={22} color={NAVY} />
                    <Text style={styles.title}>Checkout</Text>
                  </View>
                  <Text style={styles.subtitle}>
                    {KIOSK_NAME} · locker pickup
                  </Text>
                </View>
                <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={8}>
                  <Ionicons name="close" size={18} color="#334155" />
                </TouchableOpacity>
              </View>

              {/* For friends */}
              {friendLines.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>
                    Ordered for friends ({friendLines.length})
                  </Text>
                  {friendLines.map(({ order, friend }) => (
                    <View key={friend.id} style={styles.lineCard}>
                      <View style={[styles.thumb, { backgroundColor: order.product.imageBg }]}>
                        <Text style={{ fontSize: 22 }}>{order.product.emoji}</Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.lineTitle} numberOfLines={1}>
                          {order.product.name}
                        </Text>
                        <View style={styles.whoRow}>
                          <View style={styles.avatarSm}>
                            <Text style={styles.avatarSmText}>{initialsOf(friend.name)}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.whoName} numberOfLines={1}>
                              For {friend.name}
                            </Text>
                            <Text style={styles.whoMeta} numberOfLines={1}>
                              {friend.phone || 'No number'} · {friend.qty} people
                            </Text>
                          </View>
                        </View>
                        <View style={styles.metaRow}>
                          <View style={styles.tagChip}>
                            <Text style={styles.tagText}>{friend.tag}</Text>
                          </View>
                          <Text style={styles.pickupText}>Pickup: {KIOSK_NAME}</Text>
                        </View>
                      </View>
                      <View style={styles.lineRight}>
                        <Text style={styles.lineTotal}>
                          {formatETB(order.product.price * friend.qty)}
                        </Text>
                        <TouchableOpacity
                          style={styles.removeBtn}
                          onPress={() => onRemoveFriend?.(order.product.id, friend.id)}
                          hitSlop={8}
                        >
                          <Ionicons name="close" size={13} color="#64748B" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* For me */}
              {meItems.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>For me ({meItemsCount})</Text>
                  {meItems.map((item) => (
                    <View key={item.product.id} style={styles.lineCard}>
                      <View style={[styles.thumb, { backgroundColor: item.product.imageBg }]}>
                        <Text style={{ fontSize: 22 }}>{item.product.emoji}</Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.lineTitle} numberOfLines={1}>
                          {item.product.name}
                        </Text>
                        <Text style={styles.lineSub}>
                          For me · {item.qty} × {formatETB(item.product.price)}
                        </Text>
                      </View>
                      <View style={styles.lineRight}>
                        <Text style={styles.lineTotal}>{formatETB(item.product.price * item.qty)}</Text>
                        <TouchableOpacity
                          style={styles.removeBtn}
                          onPress={() => onRemoveMeItem?.(item.product.id)}
                          hitSlop={8}
                        >
                          <Ionicons name="close" size={13} color="#64748B" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* Empty cart */}
              {meItems.length === 0 && friendLines.length === 0 && (
                <View style={styles.emptyCart}>
                  <Ionicons name="cart-outline" size={28} color="#94A3B8" />
                  <Text style={styles.emptyCartText}>Your cart is empty</Text>
                </View>
              )}

              {/* Totals breakdown */}
              <View style={styles.totalsCard}>
                {meItems.length > 0 && (
                  <View style={styles.totalRow}>
                    <View style={styles.totalLabelRow}>
                      <Ionicons name="person-outline" size={14} color="#64748B" />
                      <Text style={styles.totalLabel}>For me ({meItemsCount})</Text>
                    </View>
                    <Text style={styles.totalSubValue}>{formatETB(meTotal)}</Text>
                  </View>
                )}
                {friendLines.length > 0 && (
                  <View style={styles.totalRow}>
                    <View style={styles.totalLabelRow}>
                      <Ionicons name="gift-outline" size={14} color="#64748B" />
                      <Text style={styles.totalLabel}>
                        Treat friends ({friendLines.length})
                      </Text>
                    </View>
                    <Text style={styles.totalSubValue}>{formatETB(friendTotal)}</Text>
                  </View>
                )}
                <View style={styles.totalDivider} />
                <View style={styles.totalRow}>
                  <Text style={styles.grandLabel}>Total to pay</Text>
                  <Text style={styles.totalValue}>{formatETB(totalPay)}</Text>
                </View>
                <Text style={styles.itemsNote}>
                  {totalItems} item{totalItems === 1 ? '' : 's'} · {KIOSK_NAME}
                </Text>
              </View>

              {/* Earnings — friends only (for-me orders earn nothing) */}
              {totalEarn > 0 && (
                <View style={styles.earnCard}>
                  <View style={styles.earnHeaderRow}>
                    <LordIcon name="growth" size={34} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.earnTitle}>Your reward</Text>
                      <Text style={styles.earnSubtitle}>Credited after successful delivery</Text>
                    </View>
                    <Text style={styles.earnBigAmount}>+{totalEarn} ETB</Text>
                  </View>
                  {friendLines.length > 0 && (
                    <View style={styles.earnRow}>
                      <Text style={styles.earnRowLabel}>Treat friends</Text>
                      <Text style={styles.earnRowValue}>+{friendEarn} ETB</Text>
                    </View>
                  )}
                  <View style={styles.earnDivider} />
                  <View style={styles.earnRow}>
                    <Text style={styles.earnTotalLabel}>Total you earn</Text>
                    <Text style={styles.earnTotalValue}>+{totalEarn} ETB</Text>
                  </View>
                  <Text style={styles.rewardText}>
                    💰 {totalEarn} ETB pocket money from friends
                  </Text>
                  <View style={styles.ladderBox}>
                    {ladder.map((row) => (
                      <View key={row.key} style={styles.ladderRow}>
                        <Text style={styles.ladderEmoji}>{row.emoji}</Text>
                        <Text
                          style={[
                            styles.ladderText,
                            row.reached && styles.ladderTextReached,
                          ]}
                        >
                          {row.text}
                        </Text>
                        <View
                          style={[
                            styles.ladderCheck,
                            row.reached && styles.ladderCheckReached,
                          ]}
                        >
                          <Ionicons
                            name={row.reached ? 'checkmark-circle' : 'ellipse-outline'}
                            size={14}
                            color={row.reached ? '#15803D' : '#C7CDD8'}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* CTA */}
              <TouchableOpacity
                style={[styles.payBtn, (totalPay <= 0 || paying) && styles.payBtnDisabled]}
                onPress={pay}
                disabled={totalPay <= 0 || paying}
              >
                <View style={styles.paySide}>
                  <Ionicons name="card-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.payText}>
                    {paying ? 'Opening checkout…' : `Pay ${formatETB(totalPay)}`}
                  </Text>
                </View>
                <View style={styles.payDivider} />
                {totalEarn > 0 && (
                  <View style={styles.paySide}>
                    <Text style={styles.earnText}>Earn {totalEarn} ETB</Text>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                )}
                {totalEarn === 0 && (
                  <View style={styles.paySide}>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>

              {/* Footer */}
              <View style={styles.footerRow}>
                <Ionicons name="shield-checkmark-outline" size={13} color="#94A3B8" />
                <Text style={styles.footerText}>
                  Telebirr &amp; CBE Birr via Chapa · Money-back Dantel guarantee
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

    </>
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
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  lineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F8',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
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
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  lineSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
  },
  tagChip: {
    backgroundColor: '#E9EDF5',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: 11,
    color: '#334155',
  },
  pickupText: {
    fontSize: 10.5,
    color: '#94A3B8',
  },
  lineTotal: {
    fontSize: 15,
    fontWeight: '800',
    color: NAVY,
  },
  lineRight: {
    alignItems: 'flex-end',
    marginLeft: 6,
    gap: 6,
  },
  removeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F3F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  whoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
  },
  avatarSm: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#DCE9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSmText: {
    fontSize: 10,
    fontWeight: '700',
    color: NAVY,
  },
  whoName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  whoMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  emptyCart: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  emptyCartText: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: '600',
  },
  totalsCard: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    marginTop: 6,
    marginBottom: 12,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  totalLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  totalLabel: {
    fontSize: 13.5,
    color: '#64748B',
  },
  totalSubValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  totalDivider: {
    height: 1,
    backgroundColor: '#EEF0F4',
    marginVertical: 8,
  },
  grandLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  totalValue: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0F172A',
  },
  totalSub: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  itemsNote: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  earnCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  earnHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  earnTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
  },
  earnSubtitle: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 1,
  },
  earnBigAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#B45309',
  },
  earnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  earnRowLabel: {
    fontSize: 13,
    color: '#78350F',
  },
  earnRowValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#B45309',
  },
  earnDivider: {
    height: 1,
    backgroundColor: '#FDE68A',
    marginVertical: 6,
  },
  earnTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#78350F',
  },
  earnTotalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#B45309',
  },
  earnBanner: {
    backgroundColor: '#E8F1FF',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 6,
  },
  earnBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0B3A8F',
  },
  rewardText: {
    fontSize: 12,
    color: '#92400E',
    marginTop: 6,
    lineHeight: 17,
  },
  ladderBox: {
    marginTop: 8,
    gap: 6,
  },
  ladderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  ladderEmoji: {
    fontSize: 15,
  },
  ladderText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
    fontFamily: 'Inter_400Regular',
  },
  ladderTextReached: {
    fontWeight: '700',
    color: '#15803D',
  },
  ladderCheck: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ladderCheckReached: {},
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
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  earnText: {
    fontSize: 14,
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
  webHeader: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
  },
  webClose: {
    fontWeight: 'bold',
    fontSize: 15,
  },
  webTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
});
