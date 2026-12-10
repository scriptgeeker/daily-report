import type { AppData, ModuleDef } from '../types';

export interface ContentSection {
  module: ModuleDef;
  value: string;
}

/** Nearest earlier date that has a non-empty entry for the module. */
export function carriedModuleValue(data: AppData, date: string, moduleId: string): string {
  let sourceDate = '';
  for (const day of Object.keys(data.days)) {
    if (day >= date || day <= sourceDate) continue;
    const value = data.days[day]?.values[moduleId];
    if (value !== undefined && value.trim()) sourceDate = day;
  }
  return sourceDate ? data.days[sourceDate]?.values[moduleId] || '' : '';
}

/** Latest non-empty value for a module across all dates. */
export function latestModuleValue(
  data: AppData,
  moduleId: string,
): { date: string; value: string } | null {
  let best: { date: string; value: string } | null = null;
  for (const [date, entry] of Object.entries(data.days)) {
    const value = entry.values[moduleId];
    if (value === undefined || !value.trim()) continue;
    if (!best || date > best.date) best = { date, value };
  }
  return best;
}

export function moduleValue(data: AppData, date: string, module: ModuleDef): string {
  const own = data.days[date]?.values[module.id];
  if (own !== undefined) return own;
  return module.pinned ? carriedModuleValue(data, date, module.id) : '';
}

/** Whether a date has real per-day content (carried/pinned modules don't count). */
export function dayHasContent(data: AppData, date: string): boolean {
  return data.modules.some(
    (m) => !m.pinned && (data.days[date]?.values[m.id] || '').trim().length > 0,
  );
}

/** All module values shown for a date, including pinned auto-carry. */
export function dayReportSections(data: AppData, date: string): ContentSection[] {
  return data.modules
    .map((module) => ({ module, value: moduleValue(data, date, module) }))
    .filter((section) => section.value.trim().length > 0);
}

/** Plain-text copy of a date's report, module titles included. */
export function dayReportText(data: AppData, date: string): string {
  return dayReportSections(data, date)
    .map((section) => `【${section.module.title}】\n${section.value.trim()}`)
    .join('\n\n');
}

export function hasRangeContent(data: AppData, dates: string[]): boolean {
  return dates.some((date) => dayHasContent(data, date));
}

export function reportSourceDays(data: AppData, dates: string[]): number {
  return dates.filter((date) => dayHasContent(data, date)).length;
}

function normalizeHeading(line: string): string {
  let text = line.trim();
  text = text.replace(/^#{1,6}\s*/, '');
  text = text.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '');
  text = text.replace(/^\d+[、.．]\s*/, '');
  text = text.replace(/^[【\[「]/, '').replace(/[】\]」]$/, '');
  text = text.replace(/[：:]\s*$/, '');
  return text.trim();
}

function cleanSection(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*[•·]\s+/, '')
        .replace(/^\s*[-*]\s+/, '')
        .replace(/\s+$/, ''),
    );
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join('\n');
}

/** Split an AI-polished daily report back into module values by matching module titles. */
export function sectionsFromPolished(
  text: string,
  modules: ModuleDef[],
): Record<string, string> | null {
  const titleToId = new Map<string, string>();
  for (const module of modules) {
    const key = normalizeHeading(module.title);
    if (key && !titleToId.has(key)) titleToId.set(key, module.id);
  }

  const result: Record<string, string> = {};
  let currentId: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (!currentId) return;
    const value = cleanSection(buffer.join('\n'));
    if (value.trim()) result[currentId] = value;
    currentId = null;
    buffer = [];
  };

  for (const line of text.split(/\r?\n/)) {
    const id = titleToId.get(normalizeHeading(line));
    if (id) {
      flush();
      currentId = id;
    } else if (currentId) {
      buffer.push(line);
    }
  }
  flush();

  if (Object.keys(result).length) return result;
  if (modules.length === 1) {
    const value = cleanSection(text);
    return value.trim() ? { [modules[0].id]: value } : null;
  }
  return null;
}
