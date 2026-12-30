const ETHIOPIAN_MOBILE = /^(?:\+251|251|0)?(9|7)\d{8}$/;

export function normalizeBuyerPhone(input: string): string | null {
  const digits = (input || '').replace(/[\s-()]/g, '');
  if (!ETHIOPIAN_MOBILE.test(digits)) return null;
  const local = digits.replace(/^\+?251/, '').replace(/^0/, '');
  return `+251${local}`;
}

export function maskPhone(masked: string | null | undefined): string {
  if (!masked) return '—';
  if (masked.includes('•') || masked.includes('*')) return masked;
  const digits = masked.replace(/\D/g, '');
  if (digits.length < 6) return '—';
  return `${digits.slice(0, 4)} ••• ••${digits.slice(-2)}`;
}
