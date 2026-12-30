export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  finished: boolean;
}

export function computeCountdown(endsAtMs: number, nowMs: number): CountdownParts {
  const safeEnds = Number.isFinite(endsAtMs) ? endsAtMs : nowMs;
  const totalMs = Math.max(0, safeEnds - nowMs);
  return {
    days: Math.floor(totalMs / 86400000),
    hours: Math.floor((totalMs % 86400000) / 3600000),
    minutes: Math.floor((totalMs % 3600000) / 60000),
    seconds: Math.floor((totalMs % 60000) / 1000),
    totalMs,
    finished: totalMs <= 0,
  };
}

export function serverOffsetMs(serverNow: string | null | undefined, localNow: number): number {
  if (!serverNow) return 0;
  const ms = Date.parse(serverNow);
  if (!Number.isFinite(ms)) return 0;
  return ms - localNow;
}

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}
