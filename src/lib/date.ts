export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayKey(): string {
  return toKey(new Date());
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return toKey(new Date(y, m - 1, d + delta));
}

export function fmtFull(key: string): string {
  const dt = parseKey(key);
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日 ${WEEKDAYS[dt.getDay()]}`;
}

export function fmtMonthDay(key: string): string {
  const dt = parseKey(key);
  return `${dt.getMonth() + 1}月${dt.getDate()}日`;
}

export function monthLabel(view: { year: number; month: number }): string {
  return `${view.year}年${view.month + 1}月`;
}

export interface CalendarCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Monday-first 6x7 grid. month is 0-based. */
export function calendarGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push({
      key: toKey(dt),
      day: dt.getDate(),
      inMonth: dt.getMonth() === month,
    });
  }
  return cells;
}

export function rangeLabel(start: string, end: string): string {
  const a = parseKey(start);
  const b = parseKey(end);
  if (start === end) {
    return `${a.getFullYear()}年${a.getMonth() + 1}月${a.getDate()}日`;
  }
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${a.getFullYear()}年${a.getMonth() + 1}月${a.getDate()}日–${b.getDate()}日`;
  }
  if (a.getFullYear() === b.getFullYear()) {
    return `${a.getFullYear()}年${a.getMonth() + 1}月${a.getDate()}日 – ${b.getMonth() + 1}月${b.getDate()}日`;
  }
  return `${a.getFullYear()}年${a.getMonth() + 1}月${a.getDate()}日 – ${b.getFullYear()}年${b.getMonth() + 1}月${b.getDate()}日`;
}

export function rangeDates(start: string, end: string): string[] {
  const out: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 400) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return out;
}

export function relativeDay(key: string): string {
  const today = todayKey();
  if (key === today) return '今天';
  if (key === addDays(today, -1)) return '昨天';
  if (key === addDays(today, 1)) return '明天';
  return '';
}

export function fmtDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
