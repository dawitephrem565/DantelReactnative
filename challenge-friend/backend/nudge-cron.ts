/**
 * Nudge Cron Job — sends Telegram reminders for active challenges
 *
 * Run daily via:
 *   - Supabase Edge Function (pg_cron)
 *   - Vercel Cron (vercel.json)
 *   - GitHub Actions scheduled workflow
 *
 * Cadence rules:
 *   - If ≤ 7 days remaining: send daily
 *   - If > 7 days remaining: send every 2–3 days
 *   - Final 3 days: always send daily
 *
 * The nudge goes to the participant who is BEHIND (or both if tied).
 * Message is playful, Ethiopian-context, light Amharic phrases allowed.
 */

import { createClient } from '@supabase/supabase-js';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const API_BASE = `https://api.telegram.org/bot${BOT_TOKEN}`;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

interface ActiveChallenge {
  id: string;
  host_id: string;
  opponent_id: string;
  target_amount: number;
  start_date: string;
  end_date: string;
  challenge_name: string | null;
}

function daysLeft(endDate: string): number {
  return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000));
}

function shouldNudge(endDate: string, lastNudge: string | null): boolean {
  const left = daysLeft(endDate);
  const now = Date.now();
  const lastNudgeTime = lastNudge ? new Date(lastNudge).getTime() : 0;
  const hoursSinceNudge = (now - lastNudgeTime) / 3600000;

  if (left <= 3) return hoursSinceNudge >= 20; // daily in final 3 days
  if (left <= 7) return hoursSinceNudge >= 22; // daily
  return hoursSinceNudge >= 48; // every 2 days
}

function pickBehindName(hostAmt: number, oppAmt: number, hostName: string, oppName: string): string {
  if (hostAmt < oppAmt) return hostName;
  if (oppAmt < hostAmt) return oppName;
  return ''; // tied
}

async function fetchProgress(challenge: ActiveChallenge) {
  const start = challenge.start_date;
  const end = challenge.end_date;
  const ids = [challenge.host_id, challenge.opponent_id].filter(Boolean);

  const { data } = await supabase
    .from('orders')
    .select('client_id, product_commission, commission_amount, status')
    .in('client_id', ids)
    .gte('created_at', start)
    .lte('created_at', end);

  const all = data || [];
  const isEarned = (o: any) => (o.status || '').toLowerCase() === 'delivered';
  const sumFor = (uid: string) =>
    all.filter((o) => o.client_id === uid && isEarned(o))
      .reduce((acc, o) => acc + Number(o.product_commission || o.commission_amount || 0), 0);

  return { hostAmt: sumFor(challenge.host_id), oppAmt: sumFor(challenge.opponent_id) };
}

async function sendTelegramMessage(chatId: string, text: string) {
  await fetch(`${API_BASE}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
  });
}

export async function runNudgeCron() {
  // 1. Find active challenges
  const { data: challenges } = await supabase
    .from('challenge_friend')
    .select('*')
    .eq('status', 'active')
    .lte('end_date', new Date().toISOString())
    .gte('end_date', new Date().toISOString());

  if (!challenges || challenges.length === 0) {
    console.log('No active challenges to nudge');
    return;
  }

  for (const challenge of challenges as ActiveChallenge[]) {
    if (!shouldNudge(challenge.end_date, null)) continue;

    const { hostAmt, oppAmt } = await fetchProgress(challenge);
    const left = daysLeft(challenge.end_date);
    const target = Number(challenge.target_amount);
    const hostPercent = Math.min(100, (hostAmt / target) * 100);
    const oppPercent = Math.min(100, (oppAmt / target) * 100);

    // Fetch Telegram chat IDs (you need a mapping table or users table with telegram_chat_id)
    // For now, we'll skip if we can't resolve the chat ID
    // In production, query user_profiles.telegram_chat_id

    const hostBehind = hostAmt < oppAmt;
    const oppBehind = oppAmt < hostAmt;

    const motivationalMessages = [
      `🏁 Only ${left} days left! Every sale counts. Yene derg!`,
      `📊 You're ${hostBehind ? 'behind' : oppBehind ? 'ahead' : 'tied'}! Keep the momentum going. Yikeram!`,
      `🔥 The finish line is ${left <= 3 ? 'RIGHT THERE' : 'getting closer'}. Don't stop now!`,
      `💪 ${left} days to go. A quick sale today changes everything. Betam amesegenalehu!`,
    ];

    const msg = motivationalMessages[Math.floor(Math.random() * motivationalMessages.length)];

    console.log(`Nudge for challenge ${challenge.id}: ${msg}`);
    // In production: resolve chat IDs and send via sendTelegramMessage()
  }
}

// Run directly for testing: npx tsx nudge-cron.ts
if (require.main === module) {
  runNudgeCron().catch(console.error);
}
