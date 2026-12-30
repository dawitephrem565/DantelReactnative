let pendingRedirect: string | null = null;

export const PHONE_CACHE_KEY = '@user_phone_number';
export const phonePromptSeenKey = (uid: string) => `@user_phone_prompt_seen_${uid}`;

export function setPendingRedirect(path?: string | null): void {
  pendingRedirect = path ?? null;
}

export function consumePendingRedirect(): string | null {
  const target = pendingRedirect;
  pendingRedirect = null;
  return target;
}
