import AsyncStorage from '@react-native-async-storage/async-storage';

export interface TreatProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  oldPrice?: number;
  earn: number;
  badge?: { text: string; color: string };
  emoji: string;
  imageBg: string;
}

export const TREAT_PRODUCTS: TreatProduct[] = [
  {
    id: 'pads-14',
    name: 'Organic Cotton Sanitary Pads (14 pcs)',
    description: 'Ultra-thin, hypoallergenic daily care',
    price: 85,
    oldPrice: 100,
    earn: 10,
    badge: { text: '20% off', color: '#E53935' },
    emoji: '🌸',
    imageBg: '#FDEEF2',
  },
  {
    id: 'herbal-soap',
    name: 'Artisanal Botanical Herbal Soap',
    description: 'Handcrafted lavender & olive oil bar',
    price: 65,
    oldPrice: 75,
    earn: 8,
    badge: { text: 'Popular', color: '#155EEF' },
    emoji: '🧼',
    imageBg: '#EAF5EC',
  },
  {
    id: 'aura-parfum',
    name: "Aura D'or Eau de Parfum (50ml)",
    description: 'Delicate floral & amber long-lasting fragrance',
    price: 240,
    oldPrice: 300,
    earn: 25,
    badge: { text: 'Premium', color: '#111827' },
    emoji: '✨',
    imageBg: '#FBF3E2',
  },
  {
    id: 'cookie-pack',
    name: 'Crunchy Chocolate Chip Cookies (pack)',
    description: 'Fresh-baked campus snack pack',
    price: 45,
    oldPrice: 55,
    earn: 6,
    badge: { text: 'Snack', color: '#B45309' },
    emoji: '🍪',
    imageBg: '#FBF3E2',
  },
  {
    id: 'mint-juice',
    name: 'Fresh Mint Juice (500ml)',
    description: 'Cold-pressed, no added sugar',
    price: 35,
    earn: 5,
    badge: { text: 'New', color: '#15803D' },
    emoji: '🧃',
    imageBg: '#EAF5EC',
  },
  {
    id: 'lip-balm',
    name: 'Nourishing Lip Balm (10g)',
    description: 'Shea butter & vitamin E care',
    price: 55,
    oldPrice: 65,
    earn: 7,
    badge: { text: 'Beauty', color: '#BE185D' },
    emoji: '💄',
    imageBg: '#FDEEF2',
  },
];

export const FRIEND_TAGS = ['💙 Care package', '☕ Exam fuel', '🌸 Stay fresh'];

export const KIOSK_NAME = 'Dantel';

export const COFFEE_UNIT_ETB = 30;
export const TEA_UNIT_ETB = 20;
export const FOOD_UNIT_ETB = 110;

export function formatETB(amount: number): string {
  return `${amount.toFixed(2)} ETB`;
}

export interface TreatFriend {
  id: string;
  name: string;
  phone: string;
  qty: number;
  tag: string;
}

export interface TreatFriendOrder {
  product: TreatProduct;
  friends: TreatFriend[];
}

export interface TreatCartItem {
  product: TreatProduct;
  qty: number;
}

export interface RewardLadderRow {
  key: 'coffee' | 'tea' | 'food';
  emoji: string;
  reached: boolean;
  count: number;
  remainingEtb: number;
  text: string;
}

// Converts earned ETB into the reward ladder shown in checkout:
// reached → "1 Free coffee" / "1 Tea" / "1 free food";
// below   → "N ETB left for coffee/tea/food".
export function rewardLadder(earn: number): RewardLadderRow[] {
  const defs = [
    { key: 'coffee' as const, emoji: '☕', etb: COFFEE_UNIT_ETB, label: 'Free coffee' },
    { key: 'tea' as const, emoji: '🍵', etb: TEA_UNIT_ETB, label: 'Tea' },
    { key: 'food' as const, emoji: '🍛', etb: FOOD_UNIT_ETB, label: 'Free food' },
  ];
  return defs.map((d) => {
    const reached = earn >= d.etb;
    const count = reached ? Math.floor(earn / d.etb) : 0;
    const remainingEtb = reached ? 0 : d.etb - earn;
    return {
      key: d.key,
      emoji: d.emoji,
      reached,
      count,
      remainingEtb,
      text: reached ? `${count} ${d.label}` : `${remainingEtb} ETB left for ${d.key}`,
    };
  });
}

export const TREAT_QR_URL = 'https://dantel.org/treat';
export const TREAT_ORDERS_KEY = '@dantel_treat_orders';
export const USER_PHONE_KEY = '@dantel_user_phone';

// Store QR (option A): a static QR printed at the Dantel locker/store.
// The student scans it in the Deliver flow — presence proof, then the app
// verifies payment in the database via deliver_campus_order.
export const STORE_QR_PREFIX = 'dantel-store:';
export const STORE_QR_PAYLOAD = 'dantel-store:dantel';

export async function loadUserPhone(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(USER_PHONE_KEY);
  } catch {
    return null;
  }
}

export async function saveUserPhone(phone: string): Promise<void> {
  try {
    await AsyncStorage.setItem(USER_PHONE_KEY, phone);
  } catch {}
}

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^09\d{8}$/.test(digits)) return digits;
  if (/^2519\d{8}$/.test(digits)) return `+${digits}`;
  if (/^\+2519\d{8}$/.test(digits)) return digits;
  return null;
}

export interface TreatOrderLine {
  label: string;
  emoji: string;
  detail: string;
  qty: number;
  amount: number;
  tag?: string;
}

export interface TreatOrderRecord {
  id: string;
  createdAt: string;
  totalPay: number;
  totalEarn: number;
  totalItems: number;
  friendCount: number;
  lines: TreatOrderLine[];
  status: 'paid' | 'delivered';
  purchaserPhone?: string;
  orderIds?: string[];
  deliveredAt?: string;
}

export async function markTreatOrderDelivered(id: string): Promise<void> {
  try {
    const orders = await loadTreatOrders();
    const next = orders.map((o) =>
      o.id === id ? { ...o, status: 'delivered' as const, deliveredAt: new Date().toISOString() } : o,
    );
    await AsyncStorage.setItem(TREAT_ORDERS_KEY, JSON.stringify(next));
  } catch {}
}

export async function loadTreatOrders(): Promise<TreatOrderRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(TREAT_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TreatOrderRecord[]) : [];
  } catch {
    return [];
  }
}

export async function saveTreatOrder(order: TreatOrderRecord): Promise<void> {
  try {
    const orders = await loadTreatOrders();
    await AsyncStorage.setItem(
      TREAT_ORDERS_KEY,
      JSON.stringify([order, ...orders].slice(0, 50)),
    );
  } catch {}
}
