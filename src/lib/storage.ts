import { createDefaultData } from '../defaults';
import { todayKey } from './date';
import type { AIConfig, AppData, Archive, ModuleDef, ProviderConfig } from '../types';

const STORAGE_KEY = 'daily-report.v2';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The former per-type prompts were replaced by one shared style prompt. */
function loadStylePrompt(parsed: Record<string, unknown>, fallback: string): string {
  if (typeof parsed.stylePrompt === 'string') return parsed.stylePrompt;
  if (!isRecord(parsed.prompts)) return fallback;

  const legacyDefaults = [
    '你是一名资深的中文职场写作编辑',
    '你是一名资深的中文工作汇报助手',
  ];
  for (const key of ['polish', 'weekly', 'monthly']) {
    const value = parsed.prompts[key];
    if (
      typeof value === 'string' &&
      value.trim() &&
      !legacyDefaults.some((prefix) => value.startsWith(prefix))
    ) {
      return value;
    }
  }
  return fallback;
}

function loadAI(parsed: Record<string, unknown>, fallback: AIConfig): AIConfig {
  if (!isRecord(parsed.ai)) return fallback;
  const raw = parsed.ai;
  const preset = typeof raw.preset === 'string' ? raw.preset : fallback.preset;
  const protocol =
    raw.protocol === 'anthropic' || raw.protocol === 'gemini' ? raw.protocol : 'openai';
  const baseUrl = typeof raw.baseUrl === 'string' ? raw.baseUrl : fallback.baseUrl;
  const model = typeof raw.model === 'string' ? raw.model : fallback.model;

  const apiKeys: Record<string, string> = {};
  if (isRecord(raw.apiKeys)) {
    // Keys used to be stored per `preset::model`; keep the active model's key first.
    const current = raw.apiKeys[`${preset}::${model}`];
    if (typeof current === 'string' && current.trim()) apiKeys[preset] = current.trim();
    for (const [slot, value] of Object.entries(raw.apiKeys)) {
      if (typeof value !== 'string' || !value.trim()) continue;
      const separator = slot.indexOf('::');
      const provider = separator === -1 ? slot : slot.slice(0, separator);
      if (!apiKeys[provider]) apiKeys[provider] = value.trim();
    }
  }
  // Older versions stored a single key for the active provider.
  if (typeof raw.apiKey === 'string' && raw.apiKey.trim() && !apiKeys[preset]) {
    apiKeys[preset] = raw.apiKey.trim();
  }

  const providerConfigs: Record<string, ProviderConfig> = {};
  if (isRecord(raw.providerConfigs)) {
    for (const [id, value] of Object.entries(raw.providerConfigs)) {
      if (isRecord(value) && typeof value.baseUrl === 'string' && typeof value.model === 'string') {
        providerConfigs[id] = { baseUrl: value.baseUrl, model: value.model };
      }
    }
  }

  return { preset, protocol, baseUrl, model, apiKeys, providerConfigs };
}

export function loadData(): AppData {
  const fallback = createDefaultData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 2) return fallback;

    const modules = Array.isArray(parsed.modules)
      ? (parsed.modules as ModuleDef[])
          .filter((m) => isRecord(m) && typeof m.id === 'string')
          .map((m) => ({
            id: m.id,
            title: typeof m.title === 'string' && m.title.trim() ? m.title : '未命名模块',
            placeholder: typeof m.placeholder === 'string' ? m.placeholder : '',
            pinned: Boolean(m.pinned),
          }))
      : fallback.modules;

    let days = isRecord(parsed.days) ? (parsed.days as AppData['days']) : {};

    // Older versions stored pinned content in one global `shared` map; move it to today.
    const legacyShared = isRecord(parsed.shared)
      ? (parsed.shared as Record<string, string>)
      : {};
    const legacyModules = modules.filter(
      (module) => module.pinned && (legacyShared[module.id] || '').trim(),
    );
    if (legacyModules.length) {
      const today = todayKey();
      const seeded = { ...days };
      let touched = false;
      for (const module of legacyModules) {
        const hasOwnValue = Object.values(days).some((entry) => {
          const value = entry?.values?.[module.id];
          return value !== undefined && value.trim().length > 0;
        });
        if (hasOwnValue) continue;
        const entry = seeded[today] ?? { values: {}, updatedAt: Date.now() };
        seeded[today] = {
          values: { ...entry.values, [module.id]: legacyShared[module.id] },
          updatedAt: Date.now(),
        };
        touched = true;
      }
      if (touched) days = seeded;
    }

    return {
      version: 2,
      modules: modules.length ? modules : fallback.modules,
      days,
      archives: Array.isArray(parsed.archives) ? (parsed.archives as Archive[]) : [],
      ai: loadAI(parsed, fallback.ai),
      templates: isRecord(parsed.templates)
        ? {
            daily:
              typeof parsed.templates.daily === 'string'
                ? parsed.templates.daily
                : fallback.templates.daily,
            weekly:
              typeof parsed.templates.weekly === 'string'
                ? parsed.templates.weekly
                : fallback.templates.weekly,
            monthly:
              typeof parsed.templates.monthly === 'string'
                ? parsed.templates.monthly
                : fallback.templates.monthly,
          }
        : fallback.templates,
      stylePrompt: loadStylePrompt(parsed, fallback.stylePrompt),
      restores: isRecord(parsed.restores)
        ? (parsed.restores as AppData['restores'])
        : {},
    };
  } catch {
    return fallback;
  }
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
