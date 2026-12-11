import type { AIConfig, AIProtocol, AppData } from './types';

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface ProviderPreset {
  id: string;
  name: string;
  shortName?: string;
  protocol: AIProtocol;
  baseUrl: string;
  model: string;
  models: string[];
  hint?: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    models: ['deepseek-flash'],
  },
  {
    id: 'moonshot',
    name: 'Kimi',
    protocol: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'kimi-k3',
    models: ['kimi-k3'],
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    protocol: 'openai',
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3.1-Flash',
    models: ['MiniMax-M3.1-Flash'],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-6-luna',
    models: ['gpt-6-luna', 'gpt-6-sol', 'gpt-6-astra', 'gpt-5-mini'],
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-sonnet-5-5',
    models: ['claude-sonnet-5-5', 'claude-sonnet-5', 'claude-opus-4-5', 'claude-haiku-4-5'],
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-3-flash',
    models: ['gemini-3-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'],
  },
  {
    id: 'ollama',
    name: 'Ollama（本地）',
    protocol: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen3:8b',
    models: ['qwen3:8b', 'qwen2.5:7b', 'llama3.1:8b'],
    hint: '本地模型无需 API Key，需允许浏览器跨域访问（OLLAMA_ORIGINS=*）。',
  },
  {
    id: 'custom',
    name: '自定义（OpenAI 兼容）',
    shortName: '自定义',
    protocol: 'openai',
    baseUrl: '',
    model: '',
    models: [],
    hint: '填写兼容 OpenAI Chat Completions 的地址，通常以 /v1 结尾，API Key 可留空。',
  },
];

export const DEFAULT_AI: AIConfig = {
  preset: 'deepseek',
  protocol: 'openai',
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-flash',
  apiKeys: {},
  providerConfigs: {},
};

/** Shared language-style prompt for daily polish, weekly and monthly reports. */
export const DEFAULT_STYLE_PROMPT = [
  '你是一名资深的中文职场写作顾问，擅长把零散的工作记录整理成正式、专业、可直接提交给领导的书面材料。',
  '语言风格要求：',
  '1. 使用书面语，语气正式、克制、专业，避免口语化和流水账式罗列；',
  '2. 逻辑清晰、层次分明，句子通顺连贯，必要时先总述再分述；',
  '3. 在忠于原始记录的前提下，可以适当扩写和归纳，补充必要的背景、过程和结果，突出工作价值与实际产出；',
  '4. 不得编造事实、数字或成果，保留关键数据和专有名词；',
  '5. 输出纯文本，不使用 Markdown，只输出正文，不要任何解释、开场白或后缀。',
].join('\n');

export function createDefaultData(): AppData {
  return {
    version: 2,
    modules: [
      {
        id: uid(),
        title: '今日工作内容',
        placeholder: '完成了什么，结果如何\n关键数据和进展',
        pinned: false,
      },
      {
        id: uid(),
        title: '明日计划',
        placeholder: '明天重点推进的事项',
        pinned: false,
      },
      {
        id: uid(),
        title: '备注',
        placeholder: '需要记下的其他内容',
        pinned: false,
      },
    ],
    days: {},
    archives: [],
    ai: { ...DEFAULT_AI },
    templates: { daily: '', weekly: '', monthly: '' },
    stylePrompt: DEFAULT_STYLE_PROMPT,
    restores: {},
  };
}
