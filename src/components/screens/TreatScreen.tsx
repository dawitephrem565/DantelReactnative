import TreatCheckoutSheet from '@/components/ui/TreatCheckoutSheet';
import TreatFriendsSheet from '@/components/ui/TreatFriendsSheet';
import LordIcon from '@/components/ui/LordIcon';
import QrScanModal from '@/components/ui/QrScanModal';
import { track } from '@/lib/analytics';
import {
  CampusOffer,
  GOAL_REWARD_ETB,
  GOAL_UNITS,
  TreatGoalType,
  fetchCampusOffers,
  offerEmoji,
  offerEndsLabel,
  offerImageUrl,
  offerInstruction,
  offerRefreshLabel,
  offerToTreatProduct,
} from '@/lib/campusCampaign';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabaseClient';
import { goBackOrFallback } from '@/lib/navigation';
import {
  STORE_QR_PREFIX,
  TREAT_QR_URL,
  TreatCartItem,
  TreatFriend,
  TreatFriendOrder,
  TreatOrderRecord,
  TreatProduct,
  formatETB,
  loadTreatOrders,
  loadUserPhone,
  markTreatOrderDelivered,
  saveUserPhone,
  normalizePhone,
} from '@/lib/treatData';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCodeSVG from 'react-native-qrcode-svg';

const OFFERS_CACHE_KEY = '@dantel_campus_offers';

function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString(
    undefined,
    { hour: '2-digit', minute: '2-digit' },
  )}`;
}

export default function TreatScreen({
  orderForOtherOnly = false,
  goalType = 'food',
}: {
  orderForOtherOnly?: boolean;
  goalType?: TreatGoalType;
}) {
  const goalTarget = GOAL_REWARD_ETB[goalType] ?? GOAL_REWARD_ETB.food;
  const [sheetProduct, setSheetProduct] = useState<TreatProduct | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [meItems, setMeItems] = useState<TreatCartItem[]>([]);
  const [friendOrders, setFriendOrders] = useState<TreatFriendOrder[]>([]);
  const [offline, setOffline] = useState(false);
  const [qrVisible, setQrVisible] = useState(false);
  const [orders, setOrders] = useState<TreatOrderRecord[]>([]);
  const [ordersVersion, setOrdersVersion] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const goalBounce = useRef(new Animated.Value(1)).current;
  const pingAnim = useRef(new Animated.Value(1)).current;
  const [offers, setOffers] = useState<CampusOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersError, setOffersError] = useState(false);
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [scanOrder, setScanOrder] = useState<TreatOrderRecord | null>(null);
  const [scanVisible, setScanVisible] = useState(false);
  const [scanning, setScanning] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    loadUserPhone().then((p) => {
      if (p) setUserPhone(p);
      else setPhoneModalVisible(true);
    });
  }, []);

  const handlePhoneSubmit = async () => {
    const normalized = normalizePhone(phoneInput);
    if (!normalized) {
      setPhoneError('Enter a valid Ethiopian number (09XXXXXXXX)');
      return;
    }
    setPhoneError('');
    await saveUserPhone(normalized);
    setUserPhone(normalized);
    setPhoneModalVisible(false);
  };

  const loadCachedOffers = async (): Promise<CampusOffer[]> => {
    try {
      const raw = await AsyncStorage.getItem(OFFERS_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as CampusOffer[]) : [];
    } catch {
      return [];
    }
  };

  const loadOffers = async () => {
    setOffersError(false);
    setOffersLoading(true);
    try {
      const rows = await fetchCampusOffers();
      setOffers(rows);
      AsyncStorage.setItem(OFFERS_CACHE_KEY, JSON.stringify(rows)).catch(() => {});
    } catch {
      // Network failure — fall back to the cached list.
      const cached = await loadCachedOffers();
      setOffers(cached);
      setOffersError(true);
    } finally {
      setOffersLoading(false);
    }
  };

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await loadOffers();
    setRefreshing(false);
  };

  useEffect(() => {
    // Show the cached list instantly, then refresh from the network.
    loadCachedOffers().then((cached) => {
      if (cached.length > 0) setOffers(cached);
      return loadOffers();
    });
  }, []);

  const wasOfflineRef = useRef(false);
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const isOfflineNow = state.isConnected === false;
      setOffline(isOfflineNow);
      // Back online — refresh the offers automatically.
      if (wasOfflineRef.current && !isOfflineNow) loadOffers();
      wasOfflineRef.current = isOfflineNow;
    });
    track('campus_deals_view');
    return unsubscribe;
  }, []);

  useEffect(() => {
    loadTreatOrders().then(setOrders);
  }, [ordersVersion]);

  // Auto-close checkout if the cart becomes empty after removing items
  useEffect(() => {
    if (checkoutVisible && meItems.length === 0 && friendOrders.length === 0) {
      setCheckoutVisible(false);
    }
  }, [checkoutVisible, meItems, friendOrders]);

  const openSheet = (product: TreatProduct) => {
    track('treat_my_friend_click', { product_id: product.id, price: product.price });
    setSheetProduct(product);
    setSheetVisible(true);
  };

  const addToMe = (product: TreatProduct) => {
    setMeItems((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i,
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const meCount = meItems.reduce((sum, i) => sum + i.qty, 0);
  const meTotal = meItems.reduce((sum, i) => sum + i.product.price * i.qty, 0);

  const friendCount = friendOrders.reduce(
    (sum, o) => sum + o.friends.reduce((s, f) => s + f.qty, 0),
    0,
  );

  const friendEarn = friendOrders.reduce(
    (sum, o) => sum + o.friends.reduce((s, f) => s + f.qty * o.product.earn, 0),
    0,
  );
  const friendTotal = friendOrders.reduce(
    (sum, o) => sum + o.friends.reduce((s, f) => s + f.qty * o.product.price, 0),
    0,
  );
  // For-me orders earn nothing — only treated friends earn.
  const totalEarnBar = friendEarn;
  const totalPayBar = meTotal + friendTotal;
  const totalProductsBar = meCount + friendCount;

  // Progress reflects the CURRENT cart (pending checkout), not already-paid history.
  const goalPct = Math.min(100, Math.round((friendEarn / goalTarget) * 100));
  const goalDone = friendEarn >= goalTarget;
  const goalUnits = GOAL_UNITS[goalType] ?? GOAL_UNITS.food;
  const unitsDone = Math.min(goalUnits.count, Math.floor(friendEarn / goalUnits.etb));
  const dantiMsg = goalDone
    ? goalType === 'coffee'
      ? 'Coffee on me today! ☕🎉'
      : 'Lunch on me today! 🍔🎉'
    : goalType === 'coffee'
      ? 'Keep ordering — I got your coffee ☕'
      : 'Keep ordering — lunch is on me 🍔';

  // Always-on animations: pinging reward dot + gentle mascot pulse.
  useEffect(() => {
    const ping = Animated.loop(
      Animated.sequence([
        Animated.timing(pingAnim, { toValue: 0.15, duration: 900, useNativeDriver: true }),
        Animated.timing(pingAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    const bounce = Animated.loop(
      Animated.sequence([
        Animated.timing(goalBounce, { toValue: 1.04, duration: 900, useNativeDriver: true }),
        Animated.timing(goalBounce, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    ping.start();
    bounce.start();
    return () => {
      ping.stop();
      bounce.stop();
    };
  }, [pingAnim, goalBounce]);

  const orderForFriends = (product: TreatProduct, friends: TreatFriend[]) => {
    const prevOrder = friendOrders.find((o) => o.product.id === product.id);
    const prevEarn = prevOrder
      ? prevOrder.friends.reduce((s, f) => s + f.qty * product.earn, 0)
      : 0;
    const newEarn = friends.reduce((s, f) => s + f.qty * product.earn, 0);
    track('treat_goal_earn', {
      product_id: product.id,
      delta: newEarn - prevEarn,
      goal_total: friendEarn - prevEarn + newEarn,
    });
    setFriendOrders((prev) => [
      ...prev.filter((o) => o.product.id !== product.id),
      { product, friends },
    ]);
    setSheetVisible(false);
  };

  const payForMe = () => {
    setCheckoutVisible(true);
  };

  const handlePaid = () => {
    // For-me orders earn nothing — the goal only grows from friend treats.
    setMeItems([]);
    setFriendOrders([]);
    setCheckoutVisible(false);
    setOrdersVersion((v) => v + 1);
    setShowHistory(true);
  };

  const removeMeItem = (productId: string) => {
    // Me earn is only added to the goal on payment — nothing to deduct here.
    // Checkout sheet + bottom bar totals update automatically from state.
    setMeItems((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const removeFriend = (productId: string, friendId: string) => {
    const order = friendOrders.find((o) => o.product.id === productId);
    const friend = order?.friends.find((f) => f.id === friendId);
    if (order && friend) {
      const deducted = friend.qty * order.product.earn;
      track('treat_goal_earn', {
        product_id: productId,
        delta: -deducted,
        goal_total: Math.max(0, friendEarn - deducted),
      });
    }
    setFriendOrders((prev) =>
      prev
        .map((o) =>
          o.product.id === productId
            ? { ...o, friends: o.friends.filter((f) => f.id !== friendId) }
            : o,
        )
        .filter((o) => o.friends.length > 0),
    );
  };

  // Deliver flow (option A): scan the static store QR, then verify payment
  // for every DB row linked to this grouped order via deliver_campus_order.
  const handleDeliver = (order: TreatOrderRecord) => {
    track('treat_deliver_click', { order_id: order.id });
    if (Platform.OS === 'web') {
      Alert.alert('Not available', 'Opening the scanner needs the mobile app.');
      return;
    }
    setScanOrder(order);
    setScanVisible(true);
  };

  const handleScanClosed = () => {
    setScanVisible(false);
  };

  const handleStoreScanned = async (payload: string) => {
    const order = scanOrder;
    if (!order || scanning) return;
    if (!payload.startsWith(STORE_QR_PREFIX)) {
      setScanVisible(false);
      Alert.alert(
        'Not a Dantel store code',
        'Point the camera at the QR code printed at the Dantel locker.',
      );
      return;
    }
    setScanning(true);
    try {
      const uid = user?.uid || user?.id;
      if (!uid) {
        setScanVisible(false);
        Alert.alert('Sign in required', 'Sign in to Dantel first to verify your pickup.');
        return;
      }
      if (!order.orderIds || order.orderIds.length === 0) {
        // Order was never linked to the database (campus RPC unavailable at checkout).
        await markTreatOrderDelivered(order.id);
        setOrdersVersion((v) => v + 1);
        setScanVisible(false);
        Alert.alert(
          'Marked delivered (on this device)',
          'This order has no linked database rows, so it was only marked delivered locally.',
        );
        return;
      }
      const { data, error } = await supabase.rpc('deliver_campus_order', {
        p_order_ids: order.orderIds,
        p_client_id: uid,
      });
      if (error) throw error;
      await markTreatOrderDelivered(order.id);
      setOrdersVersion((v) => v + 1);
      setScanVisible(false);
      const delivered = (data as { delivered?: number } | null)?.delivered ?? order.orderIds.length;
      Alert.alert(
        'Delivered',
        `Payment verified in the database · ${delivered} order row${delivered === 1 ? '' : 's'} marked delivered.`,
      );
    } catch (e: any) {
      const msg = String(e?.message || '');
      let title = 'Delivery check failed';
      let body = msg || 'Could not verify this order.';
      if (msg.includes('already_delivered')) {
        title = 'Already collected';
        body = 'This order was marked delivered before.';
      } else if (msg.includes('not_your_order')) {
        title = 'Not your order';
        body = 'This order belongs to another account.';
      } else if (msg.includes('not_paid')) {
        title = 'Order not paid';
        body = 'No confirmed payment found for this order.';
      } else if (msg.includes('cancelled')) {
        title = 'Order cancelled';
        body = 'This order was cancelled.';
      } else if (msg.includes('order_not_found')) {
        title = 'Order not found';
        body = 'The linked order rows could not be found.';
      }
      setScanVisible(false);
      Alert.alert(title, body);
    } finally {
      setScanning(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerIconBtn}
          hitSlop={8}
          onPress={() => goBackOrFallback('/treat')}
        >
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Image
          source={require('@/assets/images/dantel-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>Dantel</Text>
            <Text style={styles.brandAccent}>Campus</Text>
          </View>
          <Text style={styles.headerSub}>Dantel · Table 4</Text>
        </View>
        <TouchableOpacity style={styles.headerIconBtn} hitSlop={8}>
          <Ionicons name="notifications-outline" size={20} color="#0F172A" />
          <View style={styles.badgeDot} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.avatarBtn}
          hitSlop={8}
          onPress={() => {
            track('campus_qr_open');
            setQrVisible(true);
          }}
        >
          <Ionicons name="qr-code-outline" size={18} color={NAVY} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BLUE} />
        }
      >
        {/* Offline banner — like Home */}
        {(offline || offersError) && (
          <View style={styles.offlineBanner}>
            <View style={styles.offlineIndicator} />
            <Text style={styles.offlineTitle}>
              {offline ? 'No internet connection' : "Couldn't load offers"}
            </Text>
            <View style={{ flex: 1 }} />
            <TouchableOpacity
              style={styles.offlineRetryBtn}
              activeOpacity={0.8}
              onPress={loadOffers}
            >
              <Text style={styles.offlineRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Rewards progress card — Danti banner; button toggles history / opens checkout */}
        <View
          style={[
            styles.progressCard,
            goalDone && styles.progressCardDone,
          ]}
        >
          <View style={styles.progressLeft}>
            <View style={styles.pillsRow}>
              <View style={styles.pillBlue}>
                <View style={styles.pingWrap}>
                  <Animated.View style={[styles.pingDot, { opacity: pingAnim }]} />
                  <View style={styles.pingCore} />
                </View>
                <Text style={styles.pillBlueText}>
                  {goalType === 'coffee' ? '☕ Campus Coffee Rewards' : '🍔 Campus Food Rewards'}
                </Text>
              </View>
              <View style={styles.pillGreen}>
                <View style={styles.pillCheck}>
                  <Text style={styles.pillCheckText}>✓</Text>
                </View>
                <Text style={styles.pillGreenText}>
                  {unitsDone}/{goalUnits.count} Completed
                </Text>
              </View>
              <View style={styles.pillSlate}>
                <Text style={styles.pillSlateBrand}>Danti:</Text>
                <Text style={styles.pillSlateText} numberOfLines={1}>
                  {' '}{dantiMsg}
                </Text>
              </View>
            </View>
            <View style={styles.titleBlock}>
              <Text style={styles.progressTitle}>
                {goalType === 'coffee' ? 'Free Coffee Goal' : 'Free Food Goal'}
              </Text>
              <Text style={styles.progressSub} numberOfLines={1}>
                {goalType === 'coffee'
                  ? 'Enjoy covered campus cafe coffees, lattes and juices with Dantel points.'
                  : 'Enjoy covered campus canteen meals, injera combos, and burgers with Dantel points.'}
              </Text>
              <View style={styles.meterRow}>
                <Text style={styles.meterLabel}>
                  {unitsDone} of {goalUnits.count} {goalUnits.noun} completed
                </Text>
                <Text style={styles.meterPct}>{goalPct}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${goalPct}%`, backgroundColor: goalDone ? '#10B981' : '#0047AB' },
                  ]}
                />
              </View>
            </View>
            <TouchableOpacity
              style={styles.historyBtn}
              activeOpacity={0.8}
              onPress={() => {
                if (goalDone) {
                  payForMe();
                } else {
                  setShowHistory((v) => !v);
                }
              }}
            >
              <Ionicons name="receipt-outline" size={15} color="#64748B" />
              <Text style={styles.historyBtnText}>
                {goalDone ? 'Go to checkout' : 'View Order History'}
              </Text>
              <Text style={styles.historyBtnArrow}>→</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.mascotWrap}>
            <Animated.View style={[styles.mascotBox, { transform: [{ scale: goalBounce }] }]}>
              <ExpoImage
                source={require('@/assets/images/danti-mascot.gif')}
                style={styles.mascotImg}
                contentFit="contain"
              />
              <View style={styles.dantiBadgeWrap}>
                <View style={styles.dantiBadge}>
                  <Text style={styles.dantiBadgeText}>DANTI</Text>
                </View>
              </View>
            </Animated.View>
          </View>
        </View>

        {/* Order history — inline under the commission card */}
        {showHistory && (
          <View style={styles.historyWrap}>
            <Text style={styles.historyTitle}>Your order history</Text>
            {orders.length === 0 ? (
              <View style={styles.historyEmpty}>
                <Ionicons name="receipt-outline" size={20} color="#94A3B8" />
                <Text style={styles.historyEmptyText}>
                  No orders yet — your Dantel orders will appear here
                </Text>
              </View>
            ) : (
              orders.map((order) => {
                const forMeCount = order.lines
                  .filter((l) => l.label === 'For me')
                  .reduce((s, l) => s + l.qty, 0);
                const delivered = order.status === 'delivered';
                const groupLabel = [
                  order.friendCount > 0
                    ? `${order.friendCount} friend${order.friendCount === 1 ? '' : 's'} treated`
                    : '',
                  forMeCount > 0 ? 'you' : '',
                ]
                  .filter(Boolean)
                  .join(' + ');
                return (
                  <View key={order.id} style={styles.orderCard}>
                    <View style={styles.orderTopRow}>
                      <View
                        style={[styles.orderPaidChip, delivered && styles.orderDeliveredChip]}
                      >
                        <Ionicons
                          name={delivered ? 'checkmark-done' : 'checkmark-circle'}
                          size={12}
                          color={delivered ? NAVY : '#15803D'}
                        />
                        <Text
                          style={[styles.orderPaidText, delivered && styles.orderDeliveredText]}
                        >
                          {delivered ? 'Delivered' : 'Paid'}
                        </Text>
                      </View>
                      <Text style={styles.orderDate}>{formatOrderDate(order.createdAt)}</Text>
                    </View>
                    {order.lines.map((line, idx) => (
                      <View key={idx} style={styles.orderLineRow}>
                        <Text style={styles.orderLineEmoji}>{line.emoji}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.orderLineTitle} numberOfLines={1}>
                            {line.label}
                            {line.qty > 1 ? ` × ${line.qty}` : ''}
                          </Text>
                          <Text style={styles.orderLineDetail} numberOfLines={1}>
                            {line.detail}
                            {line.tag ? ` · ${line.tag}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.orderLineAmount}>{formatETB(line.amount)}</Text>
                      </View>
                    ))}
                    <View style={styles.orderFooterRow}>
                      <Text style={styles.orderFooterText}>
                        {order.totalItems} item{order.totalItems === 1 ? '' : 's'}
                        {groupLabel ? ` · ${groupLabel}` : ''}
                      </Text>
                      <Text style={styles.orderEarn}>+{order.totalEarn} ETB</Text>
                    </View>
                    {!delivered && (
                      <TouchableOpacity
                        style={styles.deliverBtn}
                        activeOpacity={0.85}
                        onPress={() => handleDeliver(order)}
                      >
                        <Ionicons name="qr-code-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.deliverBtnText}>Deliver · scan store QR</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Section header */}
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Today&apos;s campus specials</Text>
            <Text style={styles.sectionSub}>Live campus offers · Dantel</Text>
          </View>
          <TouchableOpacity hitSlop={8} onPress={() => { setOffersLoading(true); loadOffers(); }}>
            <Ionicons name="refresh" size={20} color="#64748B" />
          </TouchableOpacity>
        </View>

        {/* Live campus offer cards — campus-campaign-products ⋈ live offer rules */}
        {offers.map((offer) => (
          <OfferCard
            key={offer.id}
            offer={offer}
            goalType={goalType}
            orderForOtherOnly={orderForOtherOnly}
            onTreat={(o) => openSheet(offerToTreatProduct(o))}
            onForMe={(o) => addToMe(offerToTreatProduct(o))}
          />
        ))}
        {offersLoading && offers.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name="time-outline" size={24} color="#94A3B8" />
            <Text style={styles.emptyText}>Loading live offers…</Text>
          </View>
        )}
        {!offersLoading && offers.length === 0 && (offline || offersError) && (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 34 }}>🌐</Text>
            <Text style={styles.emptyTitle}>No Internet Connection</Text>
            <Text style={styles.emptyText}>
              Can&apos;t load live offers while offline. Tap to retry.
            </Text>
            <TouchableOpacity
              style={styles.emptyRetryBtn}
              activeOpacity={0.8}
              onPress={loadOffers}
            >
              <Text style={styles.emptyRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
        {!offersLoading && offers.length === 0 && !offline && !offersError && (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 34 }}>🎟️</Text>
            <Text style={styles.emptyTitle}>No live offers right now</Text>
            <Text style={styles.emptyText}>
              Offers rotate daily — check back after the next refresh.
            </Text>
          </View>
        )}

        {/* Dantel info */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="flash-outline" size={15} color={NAVY} />
            <Text style={styles.infoText}>Instant SMS pickup code · Dantel locker</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="card-outline" size={15} color={NAVY} />
            <Text style={styles.infoText}>Telebirr &amp; CBE Birr instant checkout</Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom cart bar */}
      {(meCount > 0 || friendCount > 0) && (
        <View style={styles.meBar}>
          <View style={styles.cartStatsRow}>
            <View style={styles.cartStat}>
              <Ionicons name="gift-outline" size={13} color={NAVY} />
              <Text style={styles.cartStatText}>
                {friendCount} for friends
              </Text>
            </View>
            <View style={styles.cartStatDivider} />
            {!orderForOtherOnly && (
              <>
                <View style={styles.cartStat}>
                  <Ionicons name="person-outline" size={13} color={NAVY} />
                  <Text style={styles.cartStatText}>
                    {meCount} for me
                  </Text>
                </View>
                <View style={styles.cartStatDivider} />
              </>
            )}
            <View style={styles.cartStat}>
              <Text style={styles.cartStatText}>
                {totalProductsBar} product{totalProductsBar === 1 ? '' : 's'}
              </Text>
            </View>
          </View>
          <View style={styles.cartTotalsRow}>
            <View style={styles.cartTotalBlock}>
              <Text style={styles.cartTotalLabel}>Total payment</Text>
              <Text style={styles.cartTotalValue}>{formatETB(totalPayBar)}</Text>
            </View>
            {totalEarnBar > 0 && (
              <View style={styles.cartTotalBlock}>
                <Text style={styles.cartTotalLabel}>You earn</Text>
                <Text style={styles.cartEarnValue}>+{totalEarnBar} ETB</Text>
              </View>
            )}
            <TouchableOpacity style={styles.mePayBtn} onPress={payForMe}>
              <Text style={styles.mePayText}>Checkout</Text>
              <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <TreatFriendsSheet
        product={sheetProduct}
        visible={sheetVisible}
        meItems={meItems}
        onClose={() => setSheetVisible(false)}
        onOrderForFriends={orderForFriends}
      />

      <TreatCheckoutSheet
        visible={checkoutVisible}
        meItems={meItems}
        friendOrders={friendOrders}
        onClose={() => setCheckoutVisible(false)}
        onPaid={handlePaid}
        onRemoveMeItem={removeMeItem}
        onRemoveFriend={removeFriend}
      />

      {/* QR modal — share the campus treat URL */}
      <Modal
        visible={qrVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setQrVisible(false)}
      >
        <View style={styles.qrBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setQrVisible(false)} />
          <View style={styles.qrCard}>
            <TouchableOpacity style={styles.qrClose} onPress={() => setQrVisible(false)} hitSlop={8}>
              <Ionicons name="close" size={18} color="#334155" />
            </TouchableOpacity>
            <LordIcon name="search" size={64} />
            <Text style={styles.qrTitle}>Scan to open Campus Treat</Text>
            <Text style={styles.qrSub}>
              Friends can scan this to browse the same campus deals and rewards
            </Text>
            <View style={styles.qrWhite}>
              <QRCodeSVG value={TREAT_QR_URL} size={190} color={NAVY} backgroundColor="#FFFFFF" />
            </View>
            <Text style={styles.qrUrl}>{TREAT_QR_URL}</Text>
          </View>
        </View>
      </Modal>
      {/* Phone capture — first visit only, before any ordering */}
      <Modal
        visible={phoneModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {}}
      >
        <View style={styles.qrBackdrop}>
          <View style={styles.phoneCard}>
            <Text style={{ fontSize: 40 }}>📱</Text>
            <Text style={styles.phoneTitle}>What&apos;s your phone number?</Text>
            <Text style={styles.phoneSub}>
              We&apos;ll use this for your Dantel pickup code and SMS notifications.
            </Text>
            <TextInput
              style={styles.phoneInput}
              placeholder="09XXXXXXXX"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              maxLength={13}
              value={phoneInput}
              onChangeText={(t) => { setPhoneInput(t); setPhoneError(''); }}
            />
            {phoneError ? <Text style={styles.phoneError}>{phoneError}</Text> : null}
            <TouchableOpacity style={styles.phoneSubmitBtn} activeOpacity={0.85} onPress={handlePhoneSubmit}>
              <Text style={styles.phoneSubmitText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Deliver flow — scan the store QR, verify paid, mark delivered */}
      <QrScanModal
        visible={scanVisible}
        onClose={handleScanClosed}
        onScanned={handleStoreScanned}
      />
    </SafeAreaView>
  );
}

const NAVY = '#0B2C50';
const BLUE = '#155EEF';

function OfferCard({
  offer,
  goalType,
  orderForOtherOnly,
  onTreat,
  onForMe,
}: {
  offer: CampusOffer;
  goalType: TreatGoalType;
  orderForOtherOnly: boolean;
  onTreat: (o: CampusOffer) => void;
  onForMe: (o: CampusOffer) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const uri = offerImageUrl(offer.productImage);
  const ends = offerEndsLabel(offer);
  const refresh = offerRefreshLabel(offer);
  const displayPrice = offer.campaignPrice ?? offer.originalPrice;
  const storeLabel = offer.storeName ?? 'Dantel';

  return (
    <View style={styles.card}>
      <View style={styles.cardImage}>
        {uri && !imgFailed ? (
          <Image
            source={{ uri }}
            style={styles.offerImg}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <Text style={styles.cardEmoji}>{offerEmoji(offer)}</Text>
        )}
      </View>

      <Text style={styles.cardName} numberOfLines={1}>
        {offer.productName ?? 'Campus special'}
      </Text>

      {/* The hook — live rule as a plain, fun instruction */}
      <View style={styles.ruleLine}>
        <Text style={styles.ruleEmoji}>🎁</Text>
        <Text style={styles.ruleText}>{offerInstruction(offer, goalType)}</Text>
      </View>

      {displayPrice !== null && (
        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatETB(displayPrice)}</Text>
          {offer.campaignPrice !== null &&
            offer.originalPrice !== null &&
            offer.originalPrice !== offer.campaignPrice && (
              <Text style={styles.oldPrice}>{formatETB(offer.originalPrice)}</Text>
            )}
        </View>
      )}

      {/* Scarcity & rules */}
      <View style={styles.metaBlock}>
        {offer.availableStock !== null && offer.availableStock <= 20 && (
          <View style={styles.metaRow}>
            <Ionicons name="flame" size={13} color="#E53935" />
            <Text style={styles.metaTextWarn}>Only {offer.availableStock} left</Text>
          </View>
        )}
        {offer.maxQuantity !== null && offer.maxQuantity > 0 && (
          <View style={styles.metaRow}>
            <Ionicons name="person-outline" size={13} color="#64748B" />
            <Text style={styles.metaText}>Max {offer.maxQuantity} per student</Text>
          </View>
        )}
        <View style={styles.metaRow}>
          <Ionicons name="storefront-outline" size={13} color="#64748B" />
          <Text style={styles.metaText}>{storeLabel}</Text>
        </View>

        {/* Time pressure — only when the dates exist */}
        {(ends || refresh) && (
          <View style={styles.metaRow}>
            {ends && (
              <>
                <Ionicons name="calendar-outline" size={13} color="#64748B" />
                <Text style={styles.metaText}>{ends}</Text>
              </>
            )}
            {ends && refresh && <Text style={styles.metaDot}>·</Text>}
            {refresh && (
              <>
                <Ionicons name="refresh-outline" size={13} color="#64748B" />
                <Text style={styles.metaText}>{refresh}</Text>
              </>
            )}
          </View>
        )}
      </View>

      <TouchableOpacity
        style={styles.treatBtn}
        activeOpacity={0.85}
        onPress={() => onTreat(offer)}
      >
        <Ionicons name="heart" size={15} color="#FFFFFF" />
        <Text style={styles.treatBtnText}>
          {orderForOtherOnly ? 'For friends' : 'For my friend'}
        </Text>
      </TouchableOpacity>
      {!orderForOtherOnly && (
        <TouchableOpacity style={styles.forMeBtn} activeOpacity={0.7} onPress={() => onForMe(offer)}>
          <Text style={styles.forMeBtnText}>For me</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  logo: {
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  brand: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
  },
  brandAccent: {
    fontSize: 12,
    fontWeight: '600',
    color: BLUE,
    fontFamily: 'Inter_600SemiBold',
  },
  headerSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
    fontFamily: 'Inter_400Regular',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F3F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  badgeDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E53935',
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCE9FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#F5C2C0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  offlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E53935',
  },
  offlineTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#E53935',
    fontFamily: 'Inter_700Bold',
  },
  offlineRetryBtn: {
    backgroundColor: '#E53935',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  offlineRetryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
  progressCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: 16,
    marginBottom: 20,
    gap: 10,
    shadowColor: '#0B2C50',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  progressCardDone: {
    borderWidth: 2,
    borderColor: '#A7F3D3',
  },
  progressLeft: {
    flex: 1,
    gap: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pillBlue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pingWrap: {
    width: 8,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pingDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0047AB',
  },
  pingCore: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0047AB',
  },
  pillBlueText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0047AB',
    fontFamily: 'Inter_700Bold',
  },
  pillGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D3',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillCheck: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillCheckText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pillGreenText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
    fontFamily: 'Inter_700Bold',
  },
  pillSlate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(241,245,249,0.85)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  pillSlateBrand: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#155EEF',
    fontFamily: 'Inter_700Bold',
  },
  pillSlateText: {
    fontSize: 10.5,
    color: '#334155',
    flexShrink: 1,
    fontFamily: 'Inter_400Regular',
  },
  titleBlock: {
    marginTop: 2,
  },
  progressTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
  },
  progressSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
    fontFamily: 'Inter_400Regular',
  },
  meterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  meterLabel: {
    fontSize: 11,
    color: '#64748B',
    fontFamily: 'Inter_400Regular',
  },
  meterPct: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0047AB',
    fontFamily: 'Inter_700Bold',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#0047AB',
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  historyBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    fontFamily: 'Inter_600SemiBold',
  },
  historyBtnArrow: {
    fontSize: 12,
    fontWeight: '900',
    color: '#334155',
  },
  mascotWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  mascotBox: {
    width: 104,
    height: 104,
    borderRadius: 16,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  mascotImg: {
    width: '100%',
    height: '100%',
  },
  dantiBadgeWrap: {
    position: 'absolute',
    bottom: -4,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  dantiBadge: {
    backgroundColor: '#0047AB',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  dantiBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
    fontFamily: 'Inter_700Bold',
  },
  historyWrap: {
    marginTop: -12,
    marginBottom: 18,
  },
  historyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    fontFamily: 'Inter_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  historyEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
  },
  historyEmptyText: {
    flex: 1,
    fontSize: 12.5,
    color: '#94A3B8',
    fontFamily: 'Inter_400Regular',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
  },
  sectionSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
    fontFamily: 'Inter_400Regular',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 16,
    ...({
      shadowColor: '#0F172A',
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    } as object),
  },
  badge: {
    position: 'absolute',
    top: 22,
    left: 24,
    zIndex: 2,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
  cardImage: {
    height: 170,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardEmoji: {
    fontSize: 64,
  },
  offerImg: {
    width: '100%',
    height: '100%',
  },
  ruleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#A7F3C7',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 8,
  },
  ruleEmoji: { fontSize: 15 },
  ruleText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: '#006838',
    fontFamily: 'Inter_700Bold',
  },
  coversChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#A7F3C7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  coversChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#006838',
    fontFamily: 'Inter_700Bold',
  },
  metaBlock: {
    marginTop: 10,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    color: '#475569',
    fontFamily: 'Inter_400Regular',
    flexShrink: 1,
  },
  metaTextWarn: {
    fontSize: 12,
    fontWeight: '800',
    color: '#E53935',
    fontFamily: 'Inter_700Bold',
  },
  metaDot: {
    fontSize: 12,
    color: '#94A3B8',
    marginHorizontal: 2,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EEF0F4',
    padding: 22,
    marginBottom: 16,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
    marginTop: 4,
  },
  emptyText: {
    fontSize: 12.5,
    color: '#94A3B8',
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
  },
  emptyRetryBtn: {
    marginTop: 10,
    backgroundColor: '#155EEF',
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 9,
  },
  emptyRetryText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
  cardName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
  },
  cardDesc: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 3,
    fontFamily: 'Inter_400Regular',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 7,
  },
  price: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
  },
  oldPrice: {
    fontSize: 13,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
    fontFamily: 'Inter_400Regular',
  },
  earnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F1FF',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  earnChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BLUE,
    fontFamily: 'Inter_600SemiBold',
  },
  treatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: NAVY,
    borderRadius: 24,
    height: 46,
    marginTop: 12,
    gap: 7,
  },
  treatBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
  forMeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F3F9',
    borderRadius: 24,
    height: 44,
    marginTop: 8,
  },
  forMeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    fontFamily: 'Inter_600SemiBold',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 12.5,
    color: '#475569',
    flex: 1,
    fontFamily: 'Inter_400Regular',
  },
  meBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF0F4',
  },
  cartStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 10,
  },
  cartStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cartStatText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    fontFamily: 'Inter_700Bold',
  },
  cartStatDivider: {
    width: 1,
    height: 12,
    backgroundColor: '#E2E8F0',
  },
  cartTotalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cartTotalBlock: {
    flex: 1,
  },
  cartTotalLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontFamily: 'Inter_400Regular',
  },
  cartTotalValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
    fontFamily: 'Inter_700Bold',
  },
  cartEarnValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 1,
    fontFamily: 'Inter_700Bold',
  },
  mePayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NAVY,
    borderRadius: 24,
    height: 48,
    paddingHorizontal: 20,
    gap: 6,
  },
  mePayText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  orderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderPaidChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EAF7EE',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  orderPaidText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
    fontFamily: 'Inter_700Bold',
  },
  orderDeliveredChip: {
    backgroundColor: '#E0EAFA',
  },
  orderDeliveredText: {
    color: NAVY,
  },
  deliverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: NAVY,
    borderRadius: 12,
    height: 40,
    marginTop: 10,
    gap: 7,
  },
  deliverBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
  orderDate: {
    flex: 1,
    textAlign: 'right',
    fontSize: 11.5,
    color: '#94A3B8',
    fontFamily: 'Inter_400Regular',
  },
  orderLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  orderLineEmoji: {
    fontSize: 20,
  },
  orderLineTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
  },
  orderLineDetail: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
    fontFamily: 'Inter_400Regular',
  },
  orderLineAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NAVY,
    fontFamily: 'Inter_700Bold',
  },
  orderFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#EEF0F4',
    paddingTop: 8,
    marginTop: 2,
  },
  orderFooterText: {
    fontSize: 11.5,
    color: '#64748B',
    fontFamily: 'Inter_400Regular',
  },
  orderEarn: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
    fontFamily: 'Inter_700Bold',
  },
  qrBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
  },
  qrClose: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F3F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
    marginTop: 10,
    textAlign: 'center',
  },
  qrSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 16,
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  qrWhite: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EEF0F4',
  },
  qrUrl: {
    fontSize: 13,
    fontWeight: '700',
    color: BLUE,
    marginTop: 12,
    fontFamily: 'Inter_700Bold',
  },
  phoneCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
  },
  phoneTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    fontFamily: 'Inter_700Bold',
    marginTop: 10,
    textAlign: 'center',
  },
  phoneSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 16,
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  phoneInput: {
    width: '100%',
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D9DEE7',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 10,
  },
  phoneError: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#E53935',
    fontFamily: 'Inter_700Bold',
    marginBottom: 8,
  },
  phoneSubmitBtn: {
    width: '100%',
    height: 50,
    borderRadius: 24,
    backgroundColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  phoneSubmitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
  },
});
