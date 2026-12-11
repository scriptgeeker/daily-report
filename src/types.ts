export type AIProtocol = 'openai' | 'anthropic' | 'gemini';

export interface ModuleDef {
  id: string;
  title: string;
  placeholder: string;
  pinned: boolean;
}

export interface DayEntry {
  values: Record<string, string>;
  updatedAt: number;
}

export type ArchiveType = 'weekly' | 'monthly';

export interface Archive {
  id: string;
  type: ArchiveType;
  title: string;
  start: string;
  end: string;
  content: string;
  sourceDays: number;
  createdAt: number;
  updatedAt: number;
}

export interface ProviderConfig {
  baseUrl: string;
  model: string;
}

export interface AIConfig {
  preset: string;
  protocol: AIProtocol;
  baseUrl: string;
  model: string;
  /** API keys keyed by provider preset id, so each provider keeps its own key. */
  apiKeys: Record<string, string>;
  /** Manually edited base URL and model per provider. */
  providerConfigs: Record<string, ProviderConfig>;
}

export interface Templates {
  daily: string;
  weekly: string;
  monthly: string;
}

export interface RestoreEntry {
  /** Per-module values before backfill; null = entry written by older versions. */
  values: Record<string, string | null>;
  createdAt: number;
}

export interface AppData {
  version: 2;
  modules: ModuleDef[];
  days: Record<string, DayEntry>;
  archives: Archive[];
  ai: AIConfig;
  templates: Templates;
  stylePrompt: string;
  restores: Record<string, RestoreEntry>;
}

export interface AIRequest {
  system: string;
  user: string;
}
