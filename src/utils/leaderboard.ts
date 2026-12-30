const AVATARS = ['👑', '🚀', '💎', '⚡', '🔥', '🌟', '🎯', '💪', '📈', '🏅'];
const LABELS = [
  'Top Reseller', 'Rising Star', 'Premium Partner', 'Fast Mover', 'On Fire',
  'Star Seller', 'Sharpshooter', 'Power User', 'Climber', 'Contender',
];

function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function getDaySeed() {
  const now = new Date();
  return parseInt(
    `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`,
    10
  );
}

function getElapsedHours() {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

function generatePhone(seed: number, index: number) {
  const r = Math.floor(seededRandom(seed + index * 7) * 100000);
  return `+251***${String(90000 + r).slice(0, 5)}`;
}

export interface LeaderboardEntry {
  rank: number;
  phone: string;
  emoji: string;
  referrals: number;
  earnings: number;
  label: string;
}

export function generateLeaderboard(): LeaderboardEntry[] {
  const daySeed = getDaySeed();
  const hours = getElapsedHours();
  const baseMultiplier = 1 + hours * 0.04;

  const entries: { id: number; value: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const raw = seededRandom(daySeed + i * 13) * 14000 + 100;
    const withTime = Math.min(Math.floor(raw * baseMultiplier), 15000);
    entries.push({ id: i, value: withTime });
  }

  entries.sort((a, b) => b.value - a.value);

  return entries.map((entry, rank) => ({
    rank: rank + 1,
    phone: generatePhone(daySeed, entry.id),
    emoji: AVATARS[entry.id],
    referrals: Math.max(2, Math.floor(entry.value / 380)),
    earnings: entry.value,
    label: LABELS[entry.id],
  }));
}

export function getActiveResellerCount() {
  const daySeed = getDaySeed();
  const base = 8000;
  const variance = Math.floor(seededRandom(daySeed) * 7000);
  return base + variance;
}

export function getDateString() {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
}
