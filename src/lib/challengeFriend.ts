import { supabase } from './supabaseClient';

export type ChallengeStatus =
  | 'pending'
  | 'negotiating'
  | 'active'
  | 'completed'
  | 'expired'
  | 'declined';

export type PrivacyMode = 'exact' | 'directional';

export interface ChallengeFriend {
  id: string;
  host_id: string;
  opponent_id: string | null;
  opponent_contact: string | null;
  challenge_name: string | null;
  target_amount: number;
  start_date: string;
  end_date: string;
  privacy_mode: PrivacyMode;
  status: ChallengeStatus;
  created_at: string;
  host_name?: string | null;
  host_avatar?: string | null;
  opponent_name?: string | null;
  opponent_avatar?: string | null;
}

export interface ChallengeProgress {
  user_id: string;
  name: string | null;
  amount: number;
  percent: number;
}

export interface NegotiationRound {
  id: string;
  challenge_id: string;
  proposed_by: string;
  proposed_target: number;
  proposed_end_date: string;
  round_number: number;
  created_at: string;
}

const TELEGRAM_BOT = 'DantelBot';
const APP_DEEP_LINK = 'dantel://challenge-friend';

export function commissionOf(order: any): number {
  return Number(order?.product_commission ?? order?.commission_amount ?? 0);
}

export function isEarned(order: any): boolean {
  return (order?.status || '').toLowerCase() === 'delivered';
}

export function isPending(order: any): boolean {
  return ['pending', 'confirmed', 'in_transit'].includes((order?.status || '').toLowerCase());
}

export function generateInviteLink(challengeId: string): string {
  return `https://t.me/${TELEGRAM_BOT}?start=challenge_${challengeId}`;
}

export function deepLinkFor(challengeId: string): string {
  return `${APP_DEEP_LINK}/${challengeId}/accept`;
}

export async function fetchMyChallenges(userId: string): Promise<ChallengeFriend[]> {
  const { data, error } = await supabase
    .from('peer_challenges_friend')
    .select('*')
    .or(`host_id.eq.${userId},opponent_id.eq.${userId}`)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as ChallengeFriend[];
}

export async function fetchChallenge(id: string): Promise<ChallengeFriend | null> {
  const { data, error } = await supabase
    .from('peer_challenges_friend')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as ChallengeFriend) || null;
}

export async function fetchNamesFor(userIds: string[]): Promise<Record<string, { name: string; username?: string; avatar_url?: string | null }>> {
  const ids = userIds.filter(Boolean);
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from('users')
    .select('id, username, full_name, avatar_url')
    .in('id', ids);
  if (error) return {};
  const map: Record<string, { name: string; username?: string; avatar_url?: string | null }> = {};
  (data || []).forEach((p: any) => {
    map[p.id] = { name: p.full_name || p.username || 'Dantel user', username: p.username, avatar_url: p.avatar_url };
  });
  return map;
}

export function displayNameFor(
  uid: string,
  names: Record<string, { name: string; username?: string; avatar_url?: string | null }>,
  fallback: string
): string {
  return names[uid]?.name || fallback;
}

export interface CreateChallengeInput {
  hostId: string;
  opponentId?: string | null;
  opponentContact?: string | null;
  challengeName?: string | null;
  targetAmount: number;
  endDate: string;
  privacyMode: PrivacyMode;
}

export async function createChallenge(input: CreateChallengeInput): Promise<ChallengeFriend> {
  const { data, error } = await supabase
    .from('peer_challenges_friend')
    .insert({
      host_id: input.hostId,
      opponent_id: input.opponentId ?? null,
      opponent_contact: input.opponentContact ?? null,
      challenge_name: input.challengeName ?? null,
      target_amount: input.targetAmount,
      start_date: new Date().toISOString(),
      end_date: input.endDate,
      privacy_mode: input.privacyMode,
      status: input.opponentId ? 'pending' : 'pending',
    })
    .select()
    .single();
  if (error) throw error;
  return data as ChallengeFriend;
}

export async function searchUsersByUsername(query: string): Promise<Array<{ id: string; username: string | null; full_name: string | null; avatar_url: string | null }>> {
  const { data, error } = await supabase
    .from('users')
    .select('id, username, full_name, avatar_url')
    .or(`username.ilike.%${query}%,full_name.ilike.%${query}%`)
    .limit(10);
  if (error) throw error;
  return (data || []) as Array<{ id: string; username: string | null; full_name: string | null; avatar_url: string | null }>;
}

export async function acceptChallenge(challengeId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('peer_challenges_friend')
    .update({ opponent_id: userId, status: 'active' })
    .eq('id', challengeId);
  if (error) throw error;
}

export async function declineChallenge(challengeId: string): Promise<void> {
  const { error } = await supabase
    .from('peer_challenges_friend')
    .update({ status: 'declined' })
    .eq('id', challengeId);
  if (error) throw error;
}

export async function counterPropose(challengeId: string, proposedBy: string, target: number, endDate: string): Promise<void> {
  const { data: challenge } = await supabase
    .from('peer_challenges_friend')
    .select('*')
    .eq('id', challengeId)
    .maybeSingle();
  if (!challenge) throw new Error('Challenge not found');

  const { data: rounds } = await supabase
    .from('peer_challenge_friend_negotiation')
    .select('*')
    .eq('challenge_id', challengeId);
  const count = rounds?.length || 0;
  if (count >= 2) {
    await supabase.from('peer_challenges_friend').update({ status: 'expired' }).eq('id', challengeId);
    throw new Error('Negotiation limit reached — challenge expired');
  }

  const { error } = await supabase.from('peer_challenge_friend_negotiation').insert({
    challenge_id: challengeId,
    proposed_by: proposedBy,
    proposed_target: target,
    proposed_end_date: endDate,
    round_number: count + 1,
  });
  if (error) throw error;
}

export async function acceptCounterProposal(challengeId: string, target: number, endDate: string): Promise<void> {
  const { error } = await supabase
    .from('peer_challenges_friend')
    .update({ target_amount: target, end_date: endDate, status: 'active' })
    .eq('id', challengeId);
  if (error) throw error;
}

export async function fetchProgress(
  challenge: ChallengeFriend,
  userId: string
): Promise<{ host: ChallengeProgress; opponent: ChallengeProgress }> {
  const start = challenge.start_date;
  const end = challenge.end_date;

  const { data, error } = await supabase
    .from('orders')
    .select('status, client_id, product_commission, commission_amount, total_amount, created_at')
    .in('client_id', [challenge.host_id, challenge.opponent_id])
    .gte('created_at', start)
    .lte('created_at', end);

  if (error) throw error;

  const sumFor = (uid: string): number =>
    (data || [])
      .filter((o) => o.client_id === uid && isEarned(o))
      .reduce((acc, o) => acc + commissionOf(o), 0);

  const hostAmt = sumFor(challenge.host_id);
  const oppAmt = sumFor(challenge.opponent_id || '');
  const target = Number(challenge.target_amount) || 1;

  return {
    host: {
      user_id: challenge.host_id,
      name: challenge.host_name || 'You',
      amount: hostAmt,
      percent: Math.min(100, (hostAmt / target) * 100),
    },
    opponent: {
      user_id: challenge.opponent_id || '',
      name: challenge.opponent_name || 'Friend',
      amount: oppAmt,
      percent: Math.min(100, (oppAmt / target) * 100),
    },
  };
}

export function daysLeft(endDate: string): number {
  const end = new Date(endDate).getTime();
  const now = Date.now();
  return Math.max(0, Math.ceil((end - now) / 86400000));
}

export function hoursLeft(endDate: string): number {
  const end = new Date(endDate).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((end - now) / 3600000));
}

export function formatTimeLeft(endDate: string): string {
  const ms = new Date(endDate).getTime() - Date.now();
  if (ms <= 0) return 'Finished';
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  if (days > 0) return `${days}d ${hours}h left`;
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hours}h ${mins}m left`;
}

export interface ChallengeCardData extends ChallengeFriend {
  myAmount: number;
  theirAmount: number;
  myName: string;
  theirName: string;
}

export async function fetchMyChallengesWithProgress(userId: string): Promise<ChallengeCardData[]> {
  const list = await fetchMyChallenges(userId);
  const ids = list.flatMap((c) => [c.host_id, c.opponent_id].filter((x): x is string => !!x));
  const names = await fetchNamesFor(ids);

  const result: ChallengeCardData[] = [];
  for (const c of list) {
    const isHost = c.host_id === userId;
    const myId = isHost ? c.host_id : c.opponent_id || '';
    const theirId = isHost ? c.opponent_id || '' : c.host_id;
    let myAmount = 0;
    let theirAmount = 0;

    if (c.status === 'active' && myId && theirId) {
      try {
        const p = await fetchProgress(c, userId);
        myAmount = isHost ? p.host.amount : p.opponent.amount;
        theirAmount = isHost ? p.opponent.amount : p.host.amount;
      } catch (e) {
        /* keep zeros */
      }
    }

    result.push({
      ...c,
      myAmount,
      theirAmount,
      myName: displayNameFor(myId, names, isHost ? c.host_name || 'You' : c.opponent_name || 'You'),
      theirName: displayNameFor(theirId, names, isHost ? c.opponent_name || 'Friend' : c.host_name || 'Friend'),
    });
  }
  return result;
}

export function isActive(challenge: ChallengeFriend): boolean {
  return challenge.status === 'active' && new Date(challenge.end_date).getTime() > Date.now();
}

export function isCompleted(challenge: ChallengeFriend): boolean {
  return challenge.status === 'completed' || new Date(challenge.end_date).getTime() <= Date.now();
}

export interface OrderItem {
  id: string;
  product_name: string | null;
  product_image: string | null;
  product_price: number;
  product_commission: string | number;
  commission_amount: string | number;
  total_amount: string | number;
  status: string;
  client_id: string;
  created_at: string;
}

export async function fetchOrdersForChallenge(
  challenge: ChallengeFriend
): Promise<{ hostOrders: OrderItem[]; oppOrders: OrderItem[] }> {
  const start = challenge.start_date;
  const end = challenge.end_date;
  const ids = [challenge.host_id, challenge.opponent_id].filter(
    (x): x is string => !!x
  );
  if (ids.length === 0) return { hostOrders: [], oppOrders: [] };

  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, product_name, product_image, product_price, product_commission, commission_amount, total_amount, status, client_id, created_at'
    )
    .in('client_id', ids)
    .gte('created_at', start)
    .lte('created_at', end)
    .order('created_at', { ascending: false });

  if (error) throw error;

  const all = (data || []) as OrderItem[];
  return {
    hostOrders: all.filter(
      (o) => o.client_id === challenge.host_id && isEarned(o)
    ),
    oppOrders: all.filter(
      (o) => o.client_id === challenge.opponent_id && isEarned(o)
    ),
  };
}

export interface ChallengeProduct {
  id: string;
  product_name: string;
  product_price: number;
  product_image: string | null;
  product_category: string | null;
  product_descr: string | null;
  brand: string | null;
  stock_quantity: number;
  commission: number;
  created_at: string;
}

export interface ChallengeProductPage {
  products: ChallengeProduct[];
  hasMore: boolean;
}

const PRODUCT_API = 'https://dantel.org/mobileapi/newproductapi';

function mapProduct(p: any): ChallengeProduct {
  return {
    id: String(p.id || p.product_id),
    product_name: p.product_name || 'Premium Item',
    product_price: Number(p.product_price || 0),
    product_image: p.product_image || null,
    product_category: p.product_category || null,
    product_descr: p.product_descr || p.description || p.product_description || null,
    brand: p.brand || null,
    stock_quantity: Number(p.stock_quantity || 0),
    commission: Number(
      p.commission ||
        p.product_commission ||
        p.affiliate?.current_markup ||
        Math.round(Number(p.product_price || 0) * 0.2)
    ),
    created_at: p.created_at,
  };
}

function extractProducts(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.selection_search_product)) return data.selection_search_product;
  if (data && Array.isArray(data.products)) return data.products;
  return [];
}

export async function fetchProductsForChallenge(
  page = 0,
  limit = 20
): Promise<ChallengeProductPage> {
  const url = `${PRODUCT_API}?page=${page}&limit=${limit}&select=*&order=created_at.desc`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
    const data = await res.json();
    const raw = extractProducts(data);
    return {
      products: raw.map(mapProduct),
      hasMore: raw.length === limit,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchChallengeProductById(id: string): Promise<ChallengeProduct | null> {
  const url = `${PRODUCT_API}?id=${encodeURIComponent(id)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
    const data = await res.json();
    const p = data?.product || (Array.isArray(data) ? data[0] : null);
    if (!p) return null;
    return mapProduct(p);
  } finally {
    clearTimeout(timeoutId);
  }
}
