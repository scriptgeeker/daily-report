import type { AIConfig, AIRequest } from '../types';

export function apiKeyFor(ai: AIConfig): string {
  return (ai.apiKeys?.[ai.preset] || '').trim();
}

export function isAIConfigured(ai: AIConfig): boolean {
  if (!ai.baseUrl.trim() || !ai.model.trim()) return false;
  if (ai.preset === 'ollama' || ai.preset === 'custom') return true;
  return apiKeyFor(ai).length > 0;
}

export function presetName(
  ai: AIConfig,
  presets: { id: string; name: string; shortName?: string }[],
): string {
  const preset = presets.find((p) => p.id === ai.preset);
  return preset?.shortName || preset?.name || '自定义';
}

function trimBase(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  if (!text) return `请求失败（HTTP ${res.status}）`;
  try {
    const data = JSON.parse(text);
    const message = data?.error?.message || data?.message || data?.error;
    if (typeof message === 'string' && message.trim()) return message.trim();
  } catch {
    /* not json */
  }
  return text.slice(0, 300);
}

function networkMessage(err: unknown): string {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return '请求已取消或超时';
  }
  if (err instanceof TypeError) {
    return '网络请求失败。可能是网络不可用，或该服务商限制了浏览器跨域请求（CORS）。';
  }
  if (err instanceof Error) return err.message;
  return '请求失败，请稍后重试';
}

export async function requestAI(
  ai: AIConfig,
  request: AIRequest,
  signal?: AbortSignal,
): Promise<string> {
  if (!isAIConfigured(ai)) {
    throw new Error('AI 尚未配置，请先在设置中填写服务地址、模型与 API Key。');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 120_000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    let text: string;
    if (ai.protocol === 'anthropic') {
      text = await callAnthropic(ai, request, controller.signal);
    } else if (ai.protocol === 'gemini') {
      text = await callGemini(ai, request, controller.signal);
    } else {
      text = await callOpenAICompatible(ai, request, controller.signal);
    }
    const cleaned = text.trim();
    if (!cleaned) throw new Error('模型返回了空内容，请检查模型名称或服务商配置。');
    return cleaned;
  } catch (err) {
    if (signal?.aborted) throw new Error('已取消生成');
    if (controller.signal.aborted) throw new Error('请求超时（120 秒），请检查网络或稍后重试。');
    throw new Error(networkMessage(err));
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function callOpenAICompatible(
  ai: AIConfig,
  request: AIRequest,
  signal: AbortSignal,
): Promise<string> {
  const base = trimBase(ai.baseUrl);
  const key = apiKeyFor(ai);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;

  let body: Record<string, unknown> = {
    model: ai.model.trim(),
    messages: [
      { role: 'system', content: request.system },
      { role: 'user', content: request.user },
    ],
    max_tokens: 3000,
  };

  // 不发送 temperature：部分推理模型只接受默认值 1。
  // 部分新模型不再支持 max_tokens，遇到报错时改用 max_completion_tokens 重试。
  let data: unknown;
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });
    if (res.ok) {
      data = await res.json();
      break;
    }
    const message = await readError(res);
    if (attempt < 2 && res.status === 400 && /max_tokens/i.test(message)) {
      body = { ...body, max_completion_tokens: body.max_tokens };
      delete body.max_tokens;
      continue;
    }
    throw new Error(message);
  }

  const choices = data as { choices?: { message?: { content?: unknown } }[] };
  const content = choices?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part: { text?: string }) => part?.text || '').join('');
  }
  throw new Error('未能从服务商响应中解析出内容，请确认接口兼容 OpenAI Chat Completions。');
}

async function callAnthropic(
  ai: AIConfig,
  request: AIRequest,
  signal: AbortSignal,
): Promise<string> {
  const base = trimBase(ai.baseUrl);
  const url = base.endsWith('/v1') ? `${base}/messages` : `${base}/v1/messages`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKeyFor(ai),
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: ai.model.trim(),
      max_tokens: 4000,
      system: request.system,
      messages: [{ role: 'user', content: request.user }],
    }),
    signal,
  });
  if (!res.ok) throw new Error(await readError(res));
  const data = await res.json();
  const blocks = data?.content;
  if (Array.isArray(blocks)) {
    return blocks
      .filter((block: { type?: string }) => block?.type === 'text')
      .map((block: { text?: string }) => block.text || '')
      .join('');
  }
  throw new Error('未能从 Anthropic 响应中解析出内容。');
}

async function callGemini(ai: AIConfig, request: AIRequest, signal: AbortSignal): Promise<string> {
  const base = trimBase(ai.baseUrl);
  const versioned = base.endsWith('/v1beta') ? base : `${base}/v1beta`;
  const model = encodeURIComponent(ai.model.trim());
  const key = encodeURIComponent(apiKeyFor(ai));
  const res = await fetch(`${versioned}/models/${model}:generateContent?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: request.system }] },
      contents: [{ role: 'user', parts: [{ text: request.user }] }],
    }),
    signal,
  });
  if (!res.ok) throw new Error(await readError(res));
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((part: { text?: string }) => part?.text || '').join('');
  }
  throw new Error('未能从 Gemini 响应中解析出内容，请确认模型名称是否正确。');
}

export async function listModels(ai: AIConfig, signal?: AbortSignal): Promise<string[]> {
  if (!ai.baseUrl.trim()) throw new Error('请先填写服务地址（Base URL）。');
  if (ai.preset !== 'ollama' && ai.preset !== 'custom' && !apiKeyFor(ai)) {
    throw new Error('请先填写 API Key。');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30_000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    let ids: string[];
    if (ai.protocol === 'anthropic') {
      ids = await listAnthropicModels(ai, controller.signal);
    } else if (ai.protocol === 'gemini') {
      ids = await listGeminiModels(ai, controller.signal);
    } else {
      ids = await listOpenAICompatibleModels(ai, controller.signal);
    }
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) throw new Error('服务商没有返回可用的对话模型。');
    unique.sort((a, b) => a.localeCompare(b));
    return unique;
  } catch (err) {
    if (signal?.aborted) throw new Error('已取消');
    if (controller.signal.aborted) throw new Error('获取模型列表超时，请检查网络或服务地址。');
    throw new Error(networkMessage(err));
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function listOpenAICompatibleModels(
  ai: AIConfig,
  signal: AbortSignal,
): Promise<string[]> {
  const base = trimBase(ai.baseUrl);
  const key = apiKeyFor(ai);
  const res = await fetch(`${base}/models`, {
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    signal,
  });
  if (!res.ok) throw new Error(await readError(res));
  const data = await res.json();
  const items = data?.data;
  if (!Array.isArray(items)) throw new Error('未能解析模型列表，请确认接口兼容 OpenAI。');
  return items.map((item: { id?: string }) => item?.id || '');
}

async function listAnthropicModels(ai: AIConfig, signal: AbortSignal): Promise<string[]> {
  const base = trimBase(ai.baseUrl);
  const url = base.endsWith('/v1') ? `${base}/models?limit=1000` : `${base}/v1/models?limit=1000`;
  const res = await fetch(url, {
    headers: {
      'x-api-key': apiKeyFor(ai),
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    signal,
  });
  if (!res.ok) throw new Error(await readError(res));
  const data = await res.json();
  const items = data?.data;
  if (!Array.isArray(items)) throw new Error('未能解析模型列表。');
  return items.map((item: { id?: string }) => item?.id || '');
}

async function listGeminiModels(ai: AIConfig, signal: AbortSignal): Promise<string[]> {
  const base = trimBase(ai.baseUrl);
  const versioned = base.endsWith('/v1beta') ? base : `${base}/v1beta`;
  const ids: string[] = [];
  let pageToken = '';
  for (let page = 0; page < 5; page += 1) {
    const params = new URLSearchParams({ pageSize: '1000', key: apiKeyFor(ai) });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetch(`${versioned}/models?${params.toString()}`, { signal });
    if (!res.ok) throw new Error(await readError(res));
    const data = await res.json();
    const models = data?.models;
    if (!Array.isArray(models)) throw new Error('未能解析模型列表。');
    for (const model of models) {
      const methods = model?.supportedGenerationMethods;
      if (!Array.isArray(methods) || methods.includes('generateContent')) {
        ids.push(String(model?.name || '').replace(/^models\//, ''));
      }
    }
    pageToken = typeof data?.nextPageToken === 'string' ? data.nextPageToken : '';
    if (!pageToken) break;
  }
  return ids;
}

export async function testAIConnection(ai: AIConfig, signal?: AbortSignal): Promise<string> {
  const reply = await requestAI(
    ai,
    {
      system: '你是一个连接测试助手。',
      user: '请只回复两个字：成功',
    },
    signal,
  );
  return reply.slice(0, 40);
}
