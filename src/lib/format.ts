export const WEEKDAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
export const WEEKDAYS_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Thứ trong tuần, 0 là Thứ 2. */
export const weekdayIndex = (date: Date) => (date.getDay() + 6) % 7;

export function clock(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatClockTime(ms: number) {
  const d = new Date(ms);
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

export function restLabel([min, max]: [number, number]) {
  return min === max ? `${min / 60} phút` : `${min / 60}–${max / 60} phút`;
}

/** Đọc số người dùng gõ, chấp nhận cả "22,5" lẫn "22.5". */
export function toNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

export const formatNumber = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

export function formatDate(iso: string) {
  const d = new Date(iso);
  return `${WEEKDAYS[weekdayIndex(d)]}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

/** Bỏ dấu để tìm "nguc" vẫn ra "Ngực". */
export const plain = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
