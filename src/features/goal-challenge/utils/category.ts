const PLACEHOLDER = /^(no[\s_-]*categor(y|ies)?|uncategor(y|ies)|unknown|none|n\/?a)$/i;

export function isHiddenCategory(value?: string | null) {
  if (!value) return true;
  return PLACEHOLDER.test(value.trim());
}
