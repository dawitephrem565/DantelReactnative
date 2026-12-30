const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;
const ADDIS_TIME_ZONE = 'Africa/Addis_Ababa';

function groupThousands(value: number): string {
  const rounded = Math.round(Math.abs(value));
  const digits = String(rounded);
  let out = '';
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
    out += digits[i];
  }
  return value < 0 ? `-${out}` : out;
}

export function formatETB(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  try {
    const value = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount);
    return `${value} ETB`;
  } catch {
    return `${groupThousands(amount)} ETB`;
  }
}

export function formatSignedETB(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  return `+${formatETB(amount)}`;
}

export function parseIso(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function formatAddisDate(
  iso: string | null | undefined,
  locale: 'eng' | 'amha' | 'oromifa' = 'eng'
): string {
  const ms = parseIso(iso);
  if (ms === null) return '—';
  try {
    return new Intl.DateTimeFormat(locale === 'amha' ? 'am-ET' : 'en-GB', {
      timeZone: ADDIS_TIME_ZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms + ADDIS_OFFSET_MS).toISOString().slice(0, 10);
  }
}

export function formatAddisDateTime(
  iso: string | null | undefined,
  locale: 'eng' | 'amha' | 'oromifa' = 'eng'
): string {
  const ms = parseIso(iso);
  if (ms === null) return '—';
  try {
    return new Intl.DateTimeFormat(locale === 'amha' ? 'am-ET' : 'en-GB', {
      timeZone: ADDIS_TIME_ZONE,
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ms));
  } catch {
    const d = new Date(ms + ADDIS_OFFSET_MS);
    return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
  }
}

export function minutesSince(iso: string | null | undefined, nowMs: number): number | null {
  const ms = parseIso(iso);
  if (ms === null) return null;
  return Math.max(0, Math.floor((nowMs - ms) / 60000));
}
