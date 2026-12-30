import { uploadImagesInBatches } from '@/lib/imageUpload';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabaseClient';
import { Platform } from 'react-native';

export interface RequestRecord {
  id: string;
  buyer_id: string;
  product_name: string;
  product_image: string | null;
  photos: string[];
  description: string | null;
  category: string | null;
  max_budget_etb: number | null;
  location: string;
  status: 'active' | 'accepted' | 'expired' | 'declined';
  accepted_pitch_id: string | null;
  pitches_count: number;
  view_count: number;
  pitch_list_view_count: number;
  accept_click_count: number;
  total_orders: number;
  total_reviews: number;
  total_cancellations: number;
  expires_at: string | null;
  created_at: string;
  requester_name?: string | null;
  requester_avatar?: string | null;
}

export interface PitchRecord {
  id: string;
  request_id: string;
  supplier_id: string;
  offered_price_etb: number;
  delivery_fee_etb: number;
  photos: string[];
  stock_location: string;
  note_to_buyer: string | null;
  status: 'submitted' | 'accepted' | 'declined' | 'sold_out';
  is_available: boolean;
  created_at: string;
  supplier_name?: string | null;
  supplier_avatar?: string | null;
  supplier_rating?: number | null;
  supplier_review_count?: number | null;
  supplier_completed_orders?: number | null;
  supplier_cancellation_rate?: number | null;
}

export interface OrderRecord {
  id: string;
  pitch_id: string;
  request_id: string;
  purchaser_id: string;
  supplier_id: string;
  total_amount: number;
  delivery_fee_etb: number;
  down_payment_etb: number | null;
  escrow_status: 'held_in_escrow' | 'dispatched' | 'delivered' | 'released' | 'refunded';
  shared_from: string;
  product_name?: string | null;
  recipient_name?: string | null;
  recipient_address?: string | null;
  recipient_city?: string | null;
  recipient_subcity?: string | null;
  recipient_phone?: string | null;
  status?: string | null;
  created_at: string;
  buyer_delivery_paid?: boolean;
  seller_delivery_paid?: boolean;
  buyer_chapa_tx_ref?: string | null;
  seller_chapa_tx_ref?: string | null;
  dual_payment_status?: 'pending_payments' | 'buyer_paid_only' | 'seller_paid_only' | 'both_paid_ready';
}

export const DOWN_PAYMENT_RATE = 0.25;

export function calcDownPayment(totalAmount: number): number {
  return Math.round(totalAmount * DOWN_PAYMENT_RATE);
}

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=200';

export async function fetchActiveRequests(): Promise<RequestRecord[]> {
  const { data, error } = await supabase
    .from('product_requests')
    .select('*')
    .in('status', ['active', 'accepted'])
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []) as RequestRecord[];
}

export async function fetchRequestById(requestId: string): Promise<RequestRecord | null> {
  const { data, error } = await supabase
    .from('product_requests')
    .select('*')
    .eq('id', requestId)
    .maybeSingle();

  if (error) throw error;
  return data as RequestRecord | null;
}

export async function fetchPitchesForRequest(requestId: string): Promise<PitchRecord[]> {
  const { data, error } = await supabase
    .from('pitches')
    .select('*')
    .eq('request_id', requestId)
    .neq('status', 'declined')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as PitchRecord[];
}

export async function fetchPitchById(pitchId: string): Promise<PitchRecord | null> {
  const { data, error } = await supabase
    .from('pitches')
    .select('*')
    .eq('id', pitchId)
    .maybeSingle();

  if (error) throw error;
  return data as PitchRecord | null;
}

export async function fetchMyRequests(userId: string): Promise<RequestRecord[]> {
  const { data, error } = await supabase
    .from('product_requests')
    .select('*')
    .eq('buyer_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []) as RequestRecord[];
}

export async function fetchMyPitches(userId: string): Promise<PitchRecord[]> {
  const { data, error } = await supabase
    .from('pitches')
    .select('*')
    .eq('supplier_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []) as PitchRecord[];
}

export async function fetchSavedPitchIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('saved_pitches')
    .select('pitch_id')
    .eq('user_id', userId);

  if (error) throw error;
  return (data || []).map((row) => row.pitch_id as string);
}

export async function fetchMyPitchedRequestIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('pitches')
    .select('request_id')
    .eq('supplier_id', userId);

  if (error) throw error;
  return (data || []).map((row) => row.request_id as string);
}

export async function fetchSavedPitches(userId: string): Promise<PitchRecord[]> {
  const { data, error } = await supabase
    .from('saved_pitches')
    .select('id, created_at, pitches(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data || []) as any[])
    .map((row) => row.pitches)
    .filter(Boolean) as PitchRecord[];
}

export async function createRequest(payload: {
  buyer_id: string;
  product_name: string;
  photos?: string[];
  description?: string;
  category?: string;
  max_budget_etb?: number;
  location: string;
  expires_at?: string;
}): Promise<RequestRecord> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('product_requests')
    .insert({
      ...payload,
      photos: payload.photos || [],
      max_budget_etb: payload.max_budget_etb ?? null,
      status: 'active',
      pitches_count: 0,
      created_at: now,
    })
    .select()
    .single();

  if (error) throw error;

  // Notify all sellers about the new request. Best-effort.
  try {
    await sendTopicNotification(
      'all_users',
      'New Request Posted!',
      `Someone is looking for "${payload.product_name}" in ${payload.location}. Submit your best offer!`,
      { request_id: data.id, type: 'new_request' },
    );
  } catch (notifErr) {
    console.error('New request notification failed:', notifErr);
  }

  return data as RequestRecord;
}

export async function submitPitch(payload: {
  request_id: string;
  supplier_id: string;
  offered_price_etb: number;
  delivery_fee_etb: number;
  photos: string[];
  stock_location: string;
  note_to_buyer?: string;
}): Promise<PitchRecord> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('pitches')
    .insert({ ...payload, status: 'submitted', is_available: true, created_at: now })
    .select()
    .single();

  if (error) throw error;
  const pitch = data as PitchRecord;

  // Notify the buyer about the new pitch. Best-effort.
  try {
    const { data: reqData } = await supabase
      .from('product_requests')
      .select('buyer_id, product_name')
      .eq('id', payload.request_id)
      .maybeSingle();
    if (reqData?.buyer_id) {
      await sendPushNotification(
        reqData.buyer_id,
        'New Offer Received!',
        `Someone offered ${Number(payload.offered_price_etb).toLocaleString()} ETB for "${reqData.product_name || 'your request'}".`,
        { pitch_id: pitch.id, request_id: payload.request_id },
      );
    }
  } catch (notifErr) {
    console.error('Pitch notification failed:', notifErr);
  }

  // Bump the request's pitch counter. Best-effort: a failure here must never
  // block the pitch submission itself.
  try {
    const { data: current } = await supabase
      .from('product_requests')
      .select('pitches_count')
      .eq('id', payload.request_id)
      .maybeSingle();

    const currentCount = Number(current?.pitches_count || 0);
    await supabase
      .from('product_requests')
      .update({ pitches_count: currentCount + 1 })
      .eq('id', payload.request_id);
  } catch (counterErr) {
    console.error('Failed to bump pitches_count:', counterErr);
  }

  return pitch;
}

export async function toggleSavedPitch(userId: string, pitchId: string, shouldSave: boolean): Promise<void> {
  if (shouldSave) {
    const { error } = await supabase
      .from('saved_pitches')
      .insert({ user_id: userId, pitch_id: pitchId });
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('saved_pitches')
      .delete()
      .eq('user_id', userId)
      .eq('pitch_id', pitchId);
    if (error) throw error;
  }
}

export async function acceptPitch(payload: {
  requestId: string;
  pitchId: string;
  buyerId: string;
  supplierId: string;
  totalAmount: number;
  deliveryFee: number;
  shipping?: {
    recipient_name: string;
    recipient_address: string;
    recipient_city: string;
    recipient_subcity: string;
    recipient_phone: string;
  };
}): Promise<OrderRecord> {
  const downPayment = calcDownPayment(payload.totalAmount);
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('orders')
    .insert({
      pitch_id: payload.pitchId,
      request_id: payload.requestId,
      purchaser_id: payload.buyerId,
      supplier_id: payload.supplierId,
      total_amount: payload.totalAmount,
      delivery_fee_etb: payload.deliveryFee,
      down_payment_etb: downPayment,
      escrow_status: 'held_in_escrow',
      shared_from: 'find_this_for_me',
      created_at: now,
      ...(payload.shipping ? {
        recipient_name: payload.shipping.recipient_name,
        recipient_address: payload.shipping.recipient_address,
        recipient_city: payload.shipping.recipient_city,
        recipient_subcity: payload.shipping.recipient_subcity,
        recipient_phone: payload.shipping.recipient_phone,
      } : {}),
    })
    .select()
    .single();

  if (error) throw error;
  const order = data as OrderRecord;

  sendPushNotification(
    payload.supplierId,
    'Offer Accepted!',
    'A buyer has accepted your offer. Pay the delivery fee to confirm stock.',
    { order_id: order.id, pitch_id: payload.pitchId },
  ).catch(() => {});

  sendPushNotification(
    payload.buyerId,
    'Offer Accepted!',
    'Your offer has been accepted. Pay the delivery fee to proceed.',
    { order_id: order.id, pitch_id: payload.pitchId },
  ).catch(() => {});

  return order;
}

export async function fetchOrderByRequest(requestId: string): Promise<OrderRecord | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('request_id', requestId)
    .eq('shared_from', 'find_this_for_me')
    .maybeSingle();

  if (error) throw error;
  return data as OrderRecord | null;
}

export async function fetchOrderByPitchId(pitchId: string): Promise<OrderRecord | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('pitch_id', pitchId)
    .eq('shared_from', 'find_this_for_me')
    .maybeSingle();

  if (error) throw error;
  return data as OrderRecord | null;
}

export async function fetchOrderIdsByPitchIds(pitchIds: string[]): Promise<Record<string, string>> {
  if (pitchIds.length === 0) return {};
  const { data, error } = await supabase
    .from('orders')
    .select('pitch_id, id')
    .in('pitch_id', pitchIds)
    .eq('shared_from', 'find_this_for_me');

  if (error) throw error;
  const map: Record<string, string> = {};
  (data || []).forEach((row: any) => { map[row.pitch_id] = row.id; });
  return map;
}

export async function fetchMyOrderForPitch(pitchId: string, buyerId: string): Promise<OrderRecord | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('pitch_id', pitchId)
    .eq('purchaser_id', buyerId)
    .eq('shared_from', 'find_this_for_me')
    .maybeSingle();

  if (error) throw error;
  return data as OrderRecord | null;
}

export async function markOrderDispatched(orderId: string): Promise<void> {
  const { error } = await supabase
    .from('orders')
    .update({ escrow_status: 'dispatched' })
    .eq('id', orderId);
  if (error) throw error;
}

export async function fetchSupplierStats(supplierId: string): Promise<{
  rating: number;
  completed_orders: number;
  cancellation_rate: number;
}> {
  try {
    const { data: reviews } = await supabase
      .from('pitch_reviews')
      .select('rating')
      .eq('supplier_id', supplierId);

    const ratings = (reviews || []).map((r: any) => r.rating).filter((r: any) => typeof r === 'number');
    const avgRating = ratings.length > 0
      ? Math.round((ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length) * 10) / 10
      : 0;

    const { count: completedCount } = await supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('supplier_id', supplierId)
      .eq('escrow_status', 'delivered');

    const { count: totalOrders } = await supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('supplier_id', supplierId);

    const { count: cancelledCount } = await supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('supplier_id', supplierId)
      .eq('escrow_status', 'refunded');

    const total = totalOrders || 0;
    const cancelled = cancelledCount || 0;
    const cancelRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;

    return {
      rating: avgRating,
      completed_orders: completedCount || 0,
      cancellation_rate: cancelRate,
    };
  } catch {
    return { rating: 0, completed_orders: 0, cancellation_rate: 0 };
  }
}

async function uploadToStorage(bucket: string, uris: string[], ownerId: string): Promise<string[]> {
  const result = await uploadImagesInBatches(uris, { bucket, ownerId });
  return result.urls;
}

export async function uploadPitchPhotos(uris: string[], supplierId: string): Promise<string[]> {
  return uploadToStorage('pitch-photos', uris, supplierId);
}

export async function uploadRequestPhotos(uris: string[], buyerId: string): Promise<string[]> {
  return uploadToStorage('request-photos', uris, buyerId);
}

export { DEFAULT_AVATAR };

export async function sendPushNotification(userId: string, title: string, body: string, data?: Record<string, string>): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const functionUrl = `${SUPABASE_URL}/functions/v1/send-fcm-notification`;
    await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ user_id: userId, title, body, data }),
    });
  } catch (err) {
    console.warn('Push notification skipped:', err);
  }
}

export async function sendTopicNotification(topic: string, title: string, body: string, data?: Record<string, string>): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const functionUrl = `${SUPABASE_URL}/functions/v1/send-fcm-notification`;
    await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ topic, title, body, data }),
    });
  } catch (err) {
    console.warn('Topic notification skipped:', err);
  }
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const y = date.getUTCFullYear();
  const mo = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  const h = pad(date.getUTCHours());
  const mi = pad(date.getUTCMinutes());
  const s = pad(date.getUTCSeconds());
  // Preserve the original fractional precision (Postgres returns microseconds).
  const fracMatch = String(dateStr).match(/\.(\d+)/);
  const micros = fracMatch ? fracMatch[1].slice(0, 6).padEnd(6, '0') : '000000';
  // timestamptz is stored in UTC; mirror Postgres' text output: 'YYYY-MM-DD HH:mm:ss.SSSSSS+00'
  return `${y}-${mo}-${d} ${h}:${mi}:${s}.${micros}+00`;
}

export function timeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = Date.now();
  const diffMs = now - date.getTime();
  if (isNaN(diffMs) || diffMs < 0) return 'just now';
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return date.toLocaleDateString();
}

export function timeRemaining(expiresAt: string | null | undefined): { label: string; expired: boolean } {
  if (!expiresAt) return { label: 'Open-ended', expired: false };
  const expiry = new Date(expiresAt).getTime();
  const now = Date.now();
  const diffMs = expiry - now;
  if (isNaN(diffMs) || diffMs <= 0) return { label: 'Expired', expired: true };
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 60) return { label: `Ends in ${minutes}m`, expired: false };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { label: `Ends in ${hours}h`, expired: false };
  const days = Math.floor(hours / 24);
  return { label: `Ends in ${days}d`, expired: false };
}

export function addWeeksFromNow(weeks: number): string {
  return new Date(Date.now() + weeks * 7 * 24 * 60 * 60 * 1000).toISOString();
}

export async function trackRequestView(requestId: string): Promise<void> {
  try {
    await supabase.rpc('increment_counter', {
      table_name: 'product_requests',
      row_id: requestId,
      column_name: 'view_count',
    });
  } catch {
    // Best-effort: don't block UI
  }
}

export async function trackPitchListView(requestId: string): Promise<void> {
  try {
    await supabase.rpc('increment_counter', {
      table_name: 'product_requests',
      row_id: requestId,
      column_name: 'pitch_list_view_count',
    });
  } catch {
    // Best-effort
  }
}

export async function trackAcceptClick(requestId: string): Promise<void> {
  try {
    await supabase.rpc('increment_counter', {
      table_name: 'product_requests',
      row_id: requestId,
      column_name: 'accept_click_count',
    });
  } catch {
    // Best-effort
  }
}

export async function cancelOrderAndReopenRequest(orderId: string, requestId: string): Promise<void> {
  await supabase
    .from('orders')
    .update({ status: 'cancelled', escrow_status: 'cancelled' })
    .eq('id', orderId);

  await supabase
    .from('product_requests')
    .update({ status: 'active', accepted_pitch_id: null })
    .eq('id', requestId);
}
