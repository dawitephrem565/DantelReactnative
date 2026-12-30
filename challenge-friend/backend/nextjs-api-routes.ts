/**
 * Next.js API Routes — Challenge a Friend
 *
 * These routes live on the dantel.org backend (not in this mobile repo).
 * Place them under  pages/api/challenge-friend/  in your Next.js project.
 *
 * They handle:
 *   - POST /api/challenge-friend/create  — create challenge + send Telegram invite
 *   - POST /api/challenge-friend/accept   — accept challenge (also callable from Telegram bot)
 *   - GET  /api/challenge-friend/[id]     — fetch challenge details + progress
 *   - POST /api/challenge-friend/negotiate — counter-propose
 *   - GET  /api/challenge-friend/search   — search users by username
 *
 * All routes verify the Firebase ID token from the Authorization header,
 * then use the Supabase service-role client for DB operations.
 */

import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import admin from 'firebase-admin';

// Initialize Firebase Admin (use your service account)
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
}

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function verifyAuth(req: NextApiRequest): Promise<string | null> {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}

// POST /api/challenge-friend/create
export async function POST(req: NextApiRequest, res: NextApiResponse) {
  const uid = await verifyAuth(req);
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const { opponentId, opponentContact, challengeName, targetAmount, endDate, privacyMode } = req.body;

  if (!targetAmount || targetAmount <= 0) {
    return res.status(400).json({ error: 'Invalid target amount' });
  }

  const { data, error } = await supabase
    .from('challenge_friend')
    .insert({
      host_id: uid,
      opponent_id: opponentId || null,
      opponent_contact: opponentContact || null,
      challenge_name: challengeName || null,
      target_amount: targetAmount,
      start_date: new Date().toISOString(),
      end_date: endDate,
      privacy_mode: privacyMode || 'directional',
      status: 'pending',
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });

  // If opponent has a Telegram chat ID, send invite
  if (opponentId) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('telegram_chat_id')
      .eq('id', opponentId)
      .single();

    if (profile?.telegram_chat_id) {
      const botToken = process.env.TELEGRAM_BOT_TOKEN!;
      const inviteUrl = `https://t.me/DantelBot?start=challenge_${data.id}`;
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: profile.telegram_chat_id,
          text: `🏁 You've been challenged!\n\n` +
                `Target: Br ${targetAmount.toLocaleString()}\n` +
                `Duration: until ${new Date(endDate).toLocaleDateString()}\n\n` +
                `Tap to accept:`,
          reply_markup: {
            inline_keyboard: [[{ text: 'Accept Challenge', url: inviteUrl }]],
          },
        }),
      });
    }
  }

  return res.json({ challenge: data });
}

// POST /api/challenge-friend/accept
export async function acceptChallenge(req: NextApiRequest, res: NextApiResponse) {
  const uid = await verifyAuth(req);
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const { challengeId } = req.body;

  const { data: challenge } = await supabase
    .from('challenge_friend')
    .select('*')
    .eq('id', challengeId)
    .single();

  if (!challenge) return res.status(404).json({ error: 'Challenge not found' });
  if (challenge.status !== 'pending') return res.status(400).json({ error: 'Challenge not pending' });
  if (challenge.host_id === uid) return res.status(400).json({ error: 'Cannot accept your own challenge' });

  const { error } = await supabase
    .from('challenge_friend')
    .update({ opponent_id: uid, status: 'active' })
    .eq('id', challengeId);

  if (error) return res.status(500).json({ error: error.message });
  return res.json({ ok: true });
}

// GET /api/challenge-friend/[id]
export async function getChallenge(req: NextApiRequest, res: NextApiResponse) {
  const uid = await verifyAuth(req);
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const { id } = req.query;

  const { data, error } = await supabase
    .from('challenge_friend')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return res.status(404).json({ error: 'Not found' });
  if (data.host_id !== uid && data.opponent_id !== uid) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  return res.json({ challenge: data });
}

// POST /api/challenge-friend/negotiate
export async function negotiate(req: NextApiRequest, res: NextApiResponse) {
  const uid = await verifyAuth(req);
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const { challengeId, target, endDate } = req.body;

  // Check round count
  const { data: rounds } = await supabase
    .from('challenge_friend_negotiation')
    .select('*')
    .eq('challenge_id', challengeId);

  if ((rounds?.length || 0) >= 2) {
    return res.status(400).json({ error: 'Negotiation limit reached' });
  }

  const { error } = await supabase.from('challenge_friend_negotiation').insert({
    challenge_id: challengeId,
    proposed_by: uid,
    proposed_target: target,
    proposed_end_date: endDate,
    round_number: (rounds?.length || 0) + 1,
  });

  if (error) return res.status(500).json({ error: error.message });

  // Update challenge status to negotiating
  await supabase
    .from('challenge_friend')
    .update({ status: 'negotiating' })
    .eq('id', challengeId);

  return res.json({ ok: true });
}

// GET /api/challenge-friend/search?q=username
export async function searchUsers(req: NextApiRequest, res: NextApiResponse) {
  const uid = await verifyAuth(req);
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const q = String(req.query.q || '');
  if (q.length < 2) return res.json({ users: [] });

  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, username, full_name, avatar_url')
    .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
    .neq('id', uid)
    .limit(10);

  if (error) return res.status(500).json({ error: error.message });
  return res.json({ users: data || [] });
}
