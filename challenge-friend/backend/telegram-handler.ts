/**
 * Telegram Bot Handler — Challenge a Friend deep links
 *
 * This handler is meant to be added to your existing Telegraf.js bot
 * (dantel.org backend). It processes /start deep links from invite URLs.
 *
 * Deep link format:  https://t.me/DantelBot?start=challenge_<challengeId>
 *
 * Flow:
 *   1. User receives a share link like:  dantel://challenge-friend/<id>/accept
 *      or a Telegram link:  https://t.me/DantelBot?start=challenge_<id>
 *
 *   2. When opened in Telegram, the bot receives:
 *        /start challenge_<id>
 *
 *   3. The bot checks the challenge status in Supabase:
 *        - If pending → shows an "Accept" inline button
 *        - If already accepted/expired → shows a status message
 *
 *   4. On accept: the bot calls the Supabase REST API to update the challenge
 *      (sets opponent_id, status='active'), then opens the app via deep link.
 *
 * Dependencies: telegraf, @supabase/supabase-js
 */

import { Telegraf, Context } from 'telegraf';
import { createClient } from '@supabase/supabase-js';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const APP_DEEP_LINK = 'dantel://challenge-friend';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

export function registerChallengeHandlers(bot: Telegraf) {
  bot.start(async (ctx: Context) => {
    const text = ctx.message?.text || '';
    const match = text.match(/^\/start\s+challenge_(.+)$/);
    if (!match) return; // not a challenge deep link, let other handlers run

    const challengeId = match[1];
    const telegramId = String(ctx.from?.id || '');
    const telegramName = [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') || 'A Telegram user';

    // 1. Look up the challenge
    const { data: challenge, error: fetchErr } = await supabase
      .from('challenge_friend')
      .select('*')
      .eq('id', challengeId)
      .single();

    if (fetchErr || !challenge) {
      await ctx.reply('⚠️ This challenge link is invalid or has expired.');
      return;
    }

    // 2. Check status
    if (challenge.status === 'active') {
      await ctx.reply('🏁 This race is already live! Open the Dantel app to see the dashboard.');
      return;
    }
    if (challenge.status === 'completed' || challenge.status === 'expired' || challenge.status === 'declined') {
      await ctx.reply(`This challenge has ${challenge.status}. Start a new one from the Dantel app!`);
      return;
    }
    if (challenge.status === 'negotiating') {
      await ctx.reply('🔄 This challenge is being negotiated. Open the Dantel app to review the offer.');
      return;
    }

    // 3. Pending — show accept prompt
    if (challenge.opponent_id && challenge.opponent_id !== telegramId) {
      await ctx.reply('⚠️ This challenge already has an opponent. It may have been accepted by someone else.');
      return;
    }

    await ctx.reply(
      `🏁 **${challenge.host_name || 'Someone'}** challenges you!\n\n` +
      `Target: **Br ${Number(challenge.target_amount).toLocaleString()}** in earned commissions\n` +
      `Duration: until ${new Date(challenge.end_date).toLocaleDateString()}\n` +
      `Privacy: ${challenge.privacy_mode === 'exact' ? 'Exact amounts shown' : 'Who\'s ahead (no numbers)'}\n\n` +
      `Tap below to accept and start the race!`,
      {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: '🏁 Accept Challenge',
                web_app: { url: `${APP_DEEP_LINK}/${challengeId}/accept` },
              },
            ],
          ],
        },
      }
    );
  });

  // Handle the accept action (called from web_app callback or inline button)
  bot.action(/^accept_challenge_(.+)$/, async (ctx: Context) => {
    const challengeId = ctx.match?.[1];
    const telegramId = String(ctx.from?.id || '');

    if (!challengeId) {
      await ctx.answerCbQuery('Invalid challenge');
      return;
    }

    // Verify pending
    const { data: challenge } = await supabase
      .from('challenge_friend')
      .select('*')
      .eq('id', challengeId)
      .single();

    if (!challenge || challenge.status !== 'pending') {
      await ctx.answerCbQuery('This challenge is no longer available');
      return;
    }

    // Set opponent_id and activate
    const { error } = await supabase
      .from('challenge_friend')
      .update({ opponent_id: telegramId, status: 'active' })
      .eq('id', challengeId);

    if (error) {
      await ctx.answerCbQuery('Failed to accept — please try again');
      return;
    }

    await ctx.answerCbQuery('Challenge accepted!');
    await ctx.editMessageText(
      `🎉 **Challenge accepted!**\n\n` +
      `The race is now live. Open the Dantel app to see the dashboard and track your progress.`,
      { parse_mode: 'Markdown' }
    );
  });
}
