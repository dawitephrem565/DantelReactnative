// supabase/functions/send-fcm-notification/index.ts
// Sends FCM push notifications via Firebase Admin SDK.
// Accepts JSON body with:
//   { user_id, title, body, data? }  — sends to a specific user's FCM token (from Firestore Users)
//   { topic, title, body, data? }    — sends to an FCM topic
//
// Environment variables:
//   FIREBASE_PROJECT_ID
//   FIREBASE_CLIENT_EMAIL
//   FIREBASE_PRIVATE_KEY (PEM format, \n escaped)

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationPayload {
  user_id?: string;
  topic?: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

// WebCrypto importKey expects raw DER bytes, NOT the PEM text.
// Passing the PEM string directly fails with:
//   "unknown/unsupported ASN.1 DER tag: 0x2d"  (0x2d = '-' from "-----BEGIN")
function pemToDer(pem: string): Uint8Array {
  const b64 = pem
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  if (!b64) throw new Error("FIREBASE_PRIVATE_KEY is empty or not a PKCS#8 PEM");
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signJwt(scope: string): Promise<string> {
  const clientEmail = Deno.env.get("FIREBASE_CLIENT_EMAIL") ?? "";
  const privateKey = (Deno.env.get("FIREBASE_PRIVATE_KEY") ?? "").replace(/\\n/g, "\n");

  if (!clientEmail || !privateKey) {
    throw new Error("Missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY env vars");
  }

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: clientEmail,
    scope,
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };

  const base64url = (data: object) =>
    btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const signingInput = `${base64url(header)}.${base64url(payload)}`;

  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(signingInput),
  );
  const b64urlSig = btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  return `${signingInput}.${b64urlSig}`;
}

async function getAccessToken(scope: string, label: string): Promise<string> {
  const jwt = await signJwt(scope);
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenData.access_token) {
    throw new Error(
      `${label} token failed (${tokenRes.status}): ${JSON.stringify(tokenData)}`,
    );
  }
  return tokenData.access_token;
}

const getFcmAccessToken = () =>
  getAccessToken(
    "https://www.googleapis.com/auth/firebase.messaging",
    "Firebase Messaging",
  );

const getFirestoreAccessToken = () =>
  getAccessToken("https://www.googleapis.com/auth/datastore", "Firestore");

async function getFcmTokenFromFirestore(userId: string): Promise<string | null> {
  const projectId = Deno.env.get("FIREBASE_PROJECT_ID") ?? "";
  try {
    const accessToken = await getFirestoreAccessToken();
    // Collection name is "Users" (capital U)
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/Users/${userId}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      console.error("Firestore read failed:", res.status, await res.text());
      return null;
    }
    const doc = await res.json();
    const fcmTokenField = doc.fields?.fcm_token;
    return fcmTokenField?.stringValue || null;
  } catch (err) {
    console.error("Firestore getFcmToken error:", err);
    return null;
  }
}

async function sendFcmMessage(
  accessToken: string,
  target: { token: string } | { topic: string },
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<boolean> {
  const projectId = Deno.env.get("FIREBASE_PROJECT_ID") ?? "";
  const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;

  const message = {
    message: {
      ...target,
      notification: { title, body },
      data: data || {},
      android: {
        priority: "high" as const,
        notification: {
          channel_id: "default_channel",
          sound: "default",
        },
      },
      apns: {
        payload: {
          aps: { sound: "default", badge: 1 },
        },
      },
    },
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(message),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("FCM send failed:", errText);
    return false;
  }
  return true;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const payload: NotificationPayload = await req.json();
    if (!payload.title || !payload.body) {
      return new Response(JSON.stringify({ error: "Missing title or body" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const accessToken = await getFcmAccessToken();

    // Topic notification
    if (payload.topic) {
      const sent = await sendFcmMessage(accessToken, { topic: payload.topic }, payload.title, payload.body, payload.data);
      return new Response(JSON.stringify({ success: sent }), {
        status: sent ? 200 : 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // User-specific notification — read FCM token from Firestore
    if (!payload.user_id) {
      return new Response(JSON.stringify({ error: "Missing user_id or topic" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const fcmToken = await getFcmTokenFromFirestore(payload.user_id);
    if (!fcmToken) {
      return new Response(JSON.stringify({ error: "No FCM token for user in Firestore" }), {
        status: 404,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const sent = await sendFcmMessage(accessToken, { token: fcmToken }, payload.title, payload.body, payload.data);

    return new Response(JSON.stringify({ success: sent }), {
      status: sent ? 200 : 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("send-fcm-notification error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
