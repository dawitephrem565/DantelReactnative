import { Platform } from 'react-native';
import { supabase } from '@/lib/supabaseClient';

const ORIGIN = (process.env.EXPO_PUBLIC_COMMERCE_ORIGIN || 'https://dantel.org').replace(/\/+$/, '');

export const commerceOrigin = ORIGIN;

export class CommerceApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(code: string, status = 400) {
    super(code);
    this.name = 'CommerceApiError';
    this.code = code;
    this.status = status;
  }
}

async function firebaseToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { getApps, getApp } = require('firebase/app');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { getAuth } = require('firebase/auth');
      const user = getAuth(getApps().length ? getApp() : undefined).currentUser;
      return user ? await user.getIdToken() : null;
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const auth = require('@react-native-firebase/auth').default;
    const user = auth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

async function authToken(): Promise<string> {
  const token = await firebaseToken();
  if (token) return token;
  const { data } = await supabase.auth.getSession();
  const session = data.session?.access_token;
  if (!session) throw new CommerceApiError('sign_in_required', 401);
  return session;
}

async function request<T>(action: string, body: Record<string, unknown>): Promise<T> {
  const token = await authToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response: Response;
  try {
    response = await fetch(`${ORIGIN}/api/app/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new CommerceApiError('network', 0);
  } finally {
    clearTimeout(timer);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new CommerceApiError((data && data.error) || 'server_error', response.status);
  }
  return data as T;
}

export const commerceApi = { post: request, postAbsolute: requestAbsolute };

// POST to an arbitrary absolute path (not under /api/app) with the session Bearer token.
async function requestAbsolute<T>(path: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = await authToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response: Response;
  try {
    response = await fetch(`${ORIGIN}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new CommerceApiError('network', 0);
  } finally {
    clearTimeout(timer);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new CommerceApiError((data && data.error) || 'server_error', response.status);
  return data as T;
}

// Reseller "Join Telegram": asks Dantel for a one-time link and returns the t.me deep link.
export async function joinTelegram(): Promise<{ link: string; expires_at: string }> {
  return requestAbsolute('/api/reseller-bot/link/start', {});
}

export type TelegramChannel = { channel_id: number; name: string; username: string | null; verified: boolean };
export type TelegramStatus = { ok: boolean; linked: boolean; channels: TelegramChannel[]; verified: TelegramChannel[] };

// Reseller Telegram connect status: linked account + verified channels (to gate "Post to Telegram").
export async function resellerBotStatus(): Promise<TelegramStatus> {
  return requestAbsolute('/api/reseller-bot/status', {});
}

// Post one product to the reseller's own verified Telegram channel.
export async function resellerPostProduct(
  productId: string,
  channelId: number,
  force = false,
): Promise<{ ok: boolean; posted?: boolean; already_posted?: boolean; message_id?: number; price?: number }> {
  return requestAbsolute('/api/reseller-bot/post-product', { product_id: productId, channel_id: channelId, force });
}
