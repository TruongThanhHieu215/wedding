const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

export const formatVnd = (n: number) => vnd.format(Number.isFinite(n) ? n : 0);
export const formatCompactVnd = (n: number) => `${compact.format(n)} ₫`;
export const formatNumber = (n: number) => n.toLocaleString('vi-VN');
export const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

export function formatDate(iso: string, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', withTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'medium' });
}

/** "Thứ Bảy, 26/12/2026" */
export function formatLongDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const s = d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Whole days from today to the given date; negative once it has passed, null when unset. */
export function daysUntil(iso: string): number | null {
  if (!iso) return null;
  const d = Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  return Number.isFinite(d) ? d : null;
}

export function relativeTime(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'vừa xong';
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  return formatDate(iso, true);
}

/** Accepts "500000", "500.000", "500k", "1,5tr" style input; returns VND. */
export function parseMoney(input: string): number {
  const s = input.trim().toLowerCase().replace(/\s/g, '');
  if (!s) return 0;
  const m = s.match(/^([\d.,]+)(k|tr|m)?$/);
  if (!m) return Number(s.replace(/\D/g, '')) || 0;
  const [, num, unit] = m;
  if (!unit) return Number(num.replace(/[.,]/g, '')) || 0;
  const value = Number(num.replace(',', '.')) || 0;
  return Math.round(value * (unit === 'k' ? 1_000 : 1_000_000));
}

/** Lowercase + strip Vietnamese diacritics for search. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');
}

export const newId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
