import type { AppData, Archive } from '../types';
import { dayHasContent, latestModuleValue } from './content';
import { fmtFull, rangeLabel } from './date';

export type SearchResult =
  | {
      kind: 'day';
      date: string;
      moduleTitle: string;
      snippet: string;
    }
  | {
      kind: 'shared';
      moduleId: string;
      moduleTitle: string;
      date: string;
      snippet: string;
    }
  | {
      kind: 'archive';
      archive: Archive;
      snippet: string;
    };

function makeSnippet(text: string, query: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const index = flat.toLowerCase().indexOf(query.toLowerCase());
  if (index < 0) return flat.slice(0, 90);
  const start = Math.max(0, index - 28);
  const end = Math.min(flat.length, index + query.length + 56);
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}

export function searchAll(data: AppData, rawQuery: string): SearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];
  const results: SearchResult[] = [];
  const days = Object.keys(data.days).sort((a, b) => b.localeCompare(a));

  for (const date of days) {
    if (!dayHasContent(data, date)) continue;
    const dateText = `${date} ${fmtFull(date)}`.toLowerCase();
    const dateMatches = dateText.includes(query);
    const sections = data.modules
      .filter((module) => !module.pinned)
      .map((module) => ({
        title: module.title,
        value: data.days[date]?.values[module.id] || '',
      }))
      .filter((section) => section.value.trim());

    const matched = sections.find((section) => section.value.toLowerCase().includes(query));
    if (matched || dateMatches) {
      const source = matched || sections[0];
      if (!source) continue;
      results.push({
        kind: 'day',
        date,
        moduleTitle: source.title,
        snippet: matched
          ? makeSnippet(matched.value, query)
          : makeSnippet(source.value, query),
      });
    }
  }

  for (const module of data.modules.filter((m) => m.pinned)) {
    const latest = latestModuleValue(data, module.id);
    if (!latest) continue;
    const titleMatches = module.title.toLowerCase().includes(query);
    const valueMatches = latest.value.toLowerCase().includes(query);
    if (titleMatches || valueMatches) {
      results.push({
        kind: 'shared',
        moduleId: module.id,
        moduleTitle: module.title,
        date: latest.date,
        snippet: makeSnippet(latest.value, query),
      });
    }
  }

  const archives = [...data.archives].sort((a, b) => b.createdAt - a.createdAt);
  for (const archive of archives) {
    const haystack = `${archive.title} ${archive.content} ${rangeLabel(archive.start, archive.end)} ${fmtFull(
      archive.start,
    )} ${fmtFull(archive.end)}`.toLowerCase();
    if (!haystack.includes(query)) continue;
    results.push({
      kind: 'archive',
      archive,
      snippet: makeSnippet(archive.content, query) || archive.title,
    });
  }

  return results;
}
