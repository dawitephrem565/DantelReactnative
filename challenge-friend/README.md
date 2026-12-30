# Challenge a Friend — Feature Guide

## Overview

A private, two-person sales challenge extending the existing "Pay My Bill" goal system. Two Dantel affiliates pick a target commission amount, race to reach it first, with a tug-of-war race dashboard.

## Navigation

Entry point: **Navigation Drawer → Challenge a Friend**

This routes to `/challenge-friend` (standalone screen with back button, not a tab).

## Screens

| Route | Screen | Purpose |
|---|---|---|
| `/challenge-friend` | Home | List all my challenges + "New Challenge" CTA |
| `/challenge-friend/create` | Create | Opponent search, target, duration, privacy mode |
| `/challenge-friend/[id]` | Detail | Dispatches to Waiting / Dashboard / Result based on status |
| `/challenge-friend/[id]/accept` | Accept | Accept / Negotiate / Decline (both roles) |

## State Machine

```
pending  ──(opponent accepts)──▶  active
   │                                │
   ├─(5 days no accept)──▶ expired  ├─(end_date passes)──▶ completed
   │                                │
   └─(opponent declines)──▶ declined
negotiating ──(both agree)──▶ active
   │
   ├─(2 rounds max)──▶ expired
   └─(opponent declines)──▶ declined
```

## Negotiation Rules

- Max **2 rounds** of counter-proposals
- Each round: propose a new `target_amount` + `end_date`
- Either side can accept a proposal at any time
- If 2 rounds are used without agreement, the challenge **expires**
- Host sees proposals and can Accept / Counter; Opponent sees proposals and can Accept / Negotiate

## Commission Rules

- **Earned** = orders with `status = 'delivered'` within the challenge window
- **Pending** = orders with `status IN ('pending','confirmed','in_transit')` are **not** counted
- Each participant's `earnedCommission = SUM(product_commission) WHERE status = 'delivered' AND client_id = user_id AND created_at BETWEEN start_date AND end_date`

## Privacy Modes

| Mode | What the opponent sees |
|---|---|
| `exact` | Exact Br amounts and product details |
| `directional` | Who's ahead + progress percentage only (no amounts) |

## Invite Flow

1. Host creates challenge → gets a share link (`dantel://challenge-friend/[id]/accept`)
2. Share via Telegram deep link: `https://t.me/DantelBot?start=challenge_[id]`
3. If friend has Telegram linked → bot sends an inline "Accept" button
4. On accept → challenge becomes `active` → both see the race dashboard
5. Unaccepted invites expire after **5 days**

## Race Dashboard (Tug-of-War)

- **Track**: Two colored bars growing toward a center flag. First to 100% wins.
- **Colors**: Host = deep blue `#00446b`, Opponent = violet `#7c3aed`
- **Pulse**: Leader's bar pulses when ahead
- **Confetti**: Animated dots when someone hits 100%
- **Tap to expand**: Shows per-participant product list with images, names, commissions

## Nudge Cadence

| Days remaining | Frequency |
|---|---|
| > 7 days | Every 2–3 days |
| ≤ 7 days | Daily |
| Final 3 days | Daily (stronger tone) |

Messages are playful, Ethiopian-context, light Amharic:
- "Yene derg!" (Let's go!)
- "Betam amesegenalehu!" (Thank you very much!)
- "Yikeram!" (Well done!)

## File Structure

```
src/
  app/
    challenge-friend/
      index.tsx          → Home route
      create.tsx         → Create route
      [id].tsx           → Detail route
      [id]/accept.tsx    → Accept route
  components/screens/challenge-friend/
    ChallengeHeader.tsx           → Shared header with back button
    ChallengeFriendHomeScreen.tsx → Challenge list + CTA
    CreateChallengeScreen.tsx     → Opponent search + form
    ChallengeFriendDetailScreen.tsx → Status-based dispatcher
    InviteWaitingCard.tsx         → Share link + pulse animation
    AcceptChallengeScreen.tsx     → Accept/negotiate/decline
    ActiveChallengeDashboardScreen.tsx → Race track + products
    ChallengeResultScreen.tsx     → Winner/loser/tie view
  lib/
    challengeFriend.ts  → Types + Supabase helpers
  components/ui/
    GlobalDrawerLayout.tsx → Menu item added

challenge-friend/
  supabase-migration.sql        → Database tables + RLS
  backend/
    telegram-handler.ts         → Telegraf.js deep-link handler
    nextjs-api-routes.ts        → API routes reference
    nudge-cron.ts               → Scheduled nudge job
```

## Database Tables

### `challenge_friend`
Core challenge record. Fields: `id`, `host_id`, `opponent_id`, `target_amount`, `start_date`, `end_date`, `privacy_mode`, `status`, `challenge_name`.

### `challenge_friend_negotiation`
Negotiation rounds (max 2). Fields: `id`, `challenge_id`, `proposed_by`, `proposed_target`, `proposed_end_date`, `round_number`.

### `user_profiles`
Public user profiles for search. Fields: `id`, `username`, `full_name`, `avatar_url`.

## RLS Policies

- Users can only **read** challenges where they are `host_id` or `opponent_id`
- Only the **host** can **insert** new challenges
- Both host and opponent can **update** (accept, negotiate)
- Users can read all `user_profiles` (needed for search) but only update their own
- Negotiation rounds are readable/writable only by challenge participants

## Deployment

1. Run `supabase-migration.sql` against your Supabase project SQL editor
2. Add Telegram bot handler to your existing Telegraf.js bot
3. Deploy nudge cron (Supabase Edge Function, Vercel Cron, or GitHub Actions)
4. Add API routes to your Next.js backend (if using server-side creation flow)
5. The mobile app code is ready — no additional setup needed

## Design Conventions

- Uses the app's `useTheme()` hook for light/dark support
- MaterialCommunityIcons for all icons
- `SafeAreaView` for safe area insets
- Color tokens from `src/constants/theme.ts`
- Plus Jakarta Sans font family (already configured)
- `lottie-react-native` available for future animations
