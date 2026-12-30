// supabase/functions/telegram-auth/index.ts
// Verifies Telegram Login Widget auth data, uperts the user in Supabase
// auth.users, and returns a valid Supabase session.
//
// Environment variables required:
//   TELEGRAM_BOT_TOKEN  – from @BotFather
//   SUPABASE_URL        – auto-injected by Supabase
//   SUPABASE_SERVICE_ROLE_KEY – auto-injected by Supabase
//   SUPABASE_ANON_KEY    – auto-injected by Supabase

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ─── Helpers ──────────────────────────────────────────────────────────────

/** Base64url-encode a Uint8Array or string. */
function base64url(input: Uint8Array | string): string {
  let str: string;
  if (typeof input === "string") {
    str = btoa(input);
  } else {
    str = btoa(String.fromCharCode(...input));
  }
  return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 digest as Uint8Array. */
async function sha256(data: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(data)));
}

/** HMAC-SHA-256 as hex string. */
async function hmacSha256Hex(key: Uint8Array, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Telegram hash verification:
 * 1. Data-check string = sorted key=value pairs (excluding "hash"), joined by \n
 * 2. Secret key = SHA-256(bot_token)
 * 3. Valid hash = HMAC-SHA-256(data-check-string, secret-key)
 */
async function verifyTelegramHash(
  data: Record<string, string | number>,
  hash: string,
  botToken: string,
): Promise<boolean> {
  const dataCheckString = Object.keys(data)
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join("\n");

  const secretKey = await sha256(botToken);
  const computed = await hmacSha256Hex(secretKey, dataCheckString);
  return computed === hash;
}

/** Build a deterministic password so we can GoTrue-password-grant later. */
function deterministicPassword(telegramId: number, botToken: string): string {
  return `tg_${telegramId}_${botToken.slice(0, 16)}`;
}

/** Create a Supabase-style JWT (HS256) for the anonymous role. */
async function createSupabaseJwt(
  payload: Record<string, unknown>,
  jwtSecret: string,
): Promise<string> {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(jwtSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(signingInput));
  return `${signingInput}.${base64url(sig)}`;
}

// ─── Main handler ─────────────────────────────────────────────────────────

Deno.serve(async (req: Request): Promise<Response> => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

    if (!BOT_TOKEN) {
      return new Response(JSON.stringify({ error: "TELEGRAM_BOT_TOKEN not set" }), {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Parse Telegram auth payload ────────────────────────────────────
    const body = await req.json();
    const { id, first_name, last_name, username, photo_url, auth_date, hash } = body;

    if (!id || !auth_date || !hash) {
      return new Response(JSON.stringify({ error: "Missing required Telegram fields" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Reject stale auth (5 min tolerance) ────────────────────────────
    const age = Math.floor(Date.now() / 1000) - Number(auth_date);
    if (age > 300 || age < -60) {
      return new Response(JSON.stringify({ error: "Auth data expired" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Verify HMAC-SHA-256 hash ───────────────────────────────────────
    const dataForHash: Record<string, string | number> = {
      id,
      auth_date,
    };
    if (first_name) dataForHash.first_name = first_name;
    if (last_name) dataForHash.last_name = last_name;
    if (username) dataForHash.username = username;
    if (photo_url) dataForHash.photo_url = photo_url;

    const valid = await verifyTelegramHash(dataForHash, hash, BOT_TOKEN);
    if (!valid) {
      return new Response(JSON.stringify({ error: "Invalid hash — data may be tampered" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Upsert user in Supabase auth.users ─────────────────────────────
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const email = `tg_${id}@dantel.auth`;
    const password = deterministicPassword(id, BOT_TOKEN);
    const fullName = [first_name, last_name].filter(Boolean).join(" ") || username || `User ${id}`;

    const { data: userData, error: upsertErr } = await admin.auth.admin.upsertUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        telegram_id: id,
        full_name: fullName,
        username: username || null,
        avatar_url: photo_url || null,
        provider: "telegram",
      },
    });

    if (upsertErr) {
      console.error("upsert error:", upsertErr);
      return new Response(JSON.stringify({ error: "Failed to create user" }), {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Obtain a GoTrue session (password grant) ───────────────────────
    const tokenRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ANON_KEY,
      },
      body: JSON.stringify({ email, password }),
    });

    const session = await tokenRes.json();

    if (session.error) {
      console.error("GoTrue token error:", session);
      return new Response(JSON.stringify({ error: "Failed to create session" }), {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Return session + profile ────────────────────────────────────────
    return new Response(
      JSON.stringify({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        expires_at: session.expires_at,
        user: {
          id: userData?.id ?? session.user?.id,
          email,
          user_metadata: {
            telegram_id: id,
            full_name: fullName,
            username: username || null,
            avatar_url: photo_url || null,
          },
        },
      }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("telegram-auth error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
