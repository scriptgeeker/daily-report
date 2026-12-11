import type { AIRequest, AppData, ArchiveType } from '../types';
import { DEFAULT_STYLE_PROMPT } from '../defaults';
import { dayHasContent, dayReportSections } from './content';
import { addDays, fmtFull, parseKey, rangeLabel } from './date';

/** User-edited style prompt if present, otherwise the built-in default. */
function stylePromptFor(data: AppData): string {
  const custom = (data.stylePrompt || '').trim();
  return custom || DEFAULT_STYLE_PROMPT;
}

/** Reports from the nearest previous days, oldest first. */
function recentDaysBlock(data: AppData, date: string, count: number): string {
  const blocks: string[] = [];
  const lastValues = new Map<string, string>();
  for (let offset = count; offset >= 1; offset -= 1) {
    const day = addDays(date, -offset);
    if (!dayHasContent(data, day)) continue;
    const sections = data.modules
      .map((module) => {
        const value = (data.days[day]?.values[module.id] || '').trim();
        if (!value || lastValues.get(module.id) === value) return null;
        lastValues.set(module.id, value);
        return { title: module.title, value };
      })
      .filter((section): section is { title: string; value: string } => section !== null);
    if (!sections.length) continue;
    blocks.push(
      `${fmtFull(day)}\n${sections
        .map((section) => `【${section.title}】\n${section.value}`)
        .join('\n')}`,
    );
  }
  return blocks.join('\n\n');
}

export function buildPolishPrompt(data: AppData, date: string): AIRequest | null {
  if (!dayHasContent(data, date)) return null;

  const sections = dayReportSections(data, date);

  const body = sections
    .map((section) => `【${section.module.title}】\n${section.value.trim()}`)
    .join('\n\n');

  const previous = recentDaysBlock(data, date, 3);
  const dailyTemplate = data.templates.daily.trim();

  const system = [
    stylePromptFor(data),
    '本次任务：把当天的工作记录改写为书面日报。按原有模块组织，每个模块标题单独占一行并用【】包裹，标题保持原样；只输出日报正文，不要解释、开场白或后缀。',
  ].join('\n');

  const lines = [
    '请把下面这份工作记录整理成当天的书面日报。',
    '',
    `日期：${fmtFull(date)}`,
  ];
  if (dailyTemplate) {
    lines.push(
      '',
      '【日报格式样例】（参考其行文方式和详略程度；输出时仍按原有模块标题分节，不要照抄示例文字）',
      '"""',
      dailyTemplate,
      '"""',
    );
  }
  if (previous) {
    lines.push('', '【最近几天的日报】（仅供把握工作连续性，不要照搬）', previous);
  }
  lines.push('', '【今天的记录】', body);

  return { system, user: lines.join('\n') };
}

export function buildReportPrompt(
  data: AppData,
  type: ArchiveType,
  dates: string[],
  start: string,
  end: string,
): AIRequest | null {
  if (!dates.some((date) => dayHasContent(data, date))) return null;

  const typeLabel = type === 'weekly' ? '周报' : '月报';
  const sorted = [...dates].sort();
  const contentDays = sorted.filter((date) => dayHasContent(data, date));

  // Use exactly what each selected day shows (own values, AI backfill and pinned carry).
  // Repeated unchanged values (e.g. a carried goal) are emitted once.
  const lastValues = new Map<string, string>();
  const dailyBlocks = contentDays
    .map((date) => {
      const sections = dayReportSections(data, date).filter((section) => {
        const value = section.value.trim();
        if (lastValues.get(section.module.id) === value) return false;
        lastValues.set(section.module.id, value);
        return true;
      });
      if (!sections.length) return '';
      return `${fmtFull(date)}\n${sections
        .map((section) => `【${section.module.title}】\n${section.value.trim()}`)
        .join('\n\n')}`;
    })
    .filter(Boolean)
    .join('\n\n');

  const template = (type === 'weekly' ? data.templates.weekly : data.templates.monthly).trim();
  const hasTemplate = template.length > 0;

  const structure = hasTemplate
    ? `用户提供了${typeLabel}格式样例，位于消息末尾。必须严格以该样例为输出结构：保留其各级标题文字、分节顺序和条目组织，只把示例内容替换为本次实际内容；不得自行增删章节或套用其他结构，也不得照抄样例文字。`
    : '建议结构：整体概述、重点工作与成果、问题与风险、下一步计划；可根据实际内容灵活调整，内容不足时宁可简洁。';

  const system = [
    stylePromptFor(data),
    `本次任务：把多天的日报内容归纳成一份${typeLabel}。${structure}`,
    '输出纯文本，不要使用样例之外的 Markdown 语法（如 #、**、表格、代码块），只输出正文，不要解释、开场白或后缀。',
  ].join('\n');

  const lines = [
    `请根据下面的多天工作日报，生成一份${typeLabel}。`,
    '',
    `报告类型：${typeLabel}`,
    `时间范围：${rangeLabel(start, end)}（共 ${sorted.length} 天，其中 ${contentDays.length} 天有日报记录）`,
  ];
  lines.push('', '【每日记录】', dailyBlocks);
  if (hasTemplate) {
    lines.push(
      '',
      `【${typeLabel}格式样例】（最高优先级：必须严格按此样例输出，保留标题、层级和分节顺序，只替换为本次实际内容，严禁照抄样例文字）`,
      '"""',
      template,
      '"""',
    );
  }

  return { system, user: lines.join('\n') };
}

export function defaultReportTitle(type: ArchiveType, start: string, end: string): string {
  if (type === 'weekly') {
    return `${rangeLabel(start, end)} 周报`;
  }
  if (start.slice(0, 7) === end.slice(0, 7)) {
    const dt = parseKey(start);
    return `${dt.getFullYear()}年${dt.getMonth() + 1}月 月报`;
  }
  return `${rangeLabel(start, end)} 月报`;
}

export function reportMetaLabel(type: ArchiveType, start: string, end: string): string {
  return type === 'weekly' ? `周报 · ${rangeLabel(start, end)}` : `月报 · ${rangeLabel(start, end)}`;
}
