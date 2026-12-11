import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Settings2,
  Wand2,
} from 'lucide-react';
import type { AIConfig, Templates } from '../types';
import { DEFAULT_STYLE_PROMPT, PROVIDER_PRESETS } from '../defaults';
import { apiKeyFor, listModels, testAIConnection } from '../lib/ai';
import { Modal, ModalHead } from './Modal';

interface AISettingsDialogProps {
  ai: AIConfig;
  templates: Templates;
  stylePrompt: string;
  onSave: (ai: AIConfig, templates: Templates, stylePrompt: string) => void;
  onClose: () => void;
}

type TestState = { status: 'idle' | 'loading' | 'success' | 'error'; message: string };

const PROTOCOL_LABEL: Record<AIConfig['protocol'], string> = {
  openai: 'OpenAI 兼容接口',
  anthropic: 'Anthropic Messages',
  gemini: 'Google Gemini',
};

const TEMPLATE_TABS: { id: keyof Templates; label: string; placeholder: string }[] = [
  {
    id: 'daily',
    label: '日报',
    placeholder: '示例：\n【今日工作内容】\n……\n【明日计划】\n……',
  },
  {
    id: 'weekly',
    label: '周报',
    placeholder: '示例：\n一、本周概览\n二、重点工作与成果\n三、问题与风险\n四、下周计划',
  },
  {
    id: 'monthly',
    label: '月报',
    placeholder: '示例：\n一、本月整体进展\n二、关键成果\n三、问题与改进\n四、下月计划',
  },
];

function needsKey(ai: AIConfig): boolean {
  return ai.preset !== 'ollama' && ai.preset !== 'custom';
}

export function AISettingsDialog({ ai, templates, stylePrompt, onSave, onClose }: AISettingsDialogProps) {
  const [draft, setDraft] = useState<AIConfig>({ ...ai });
  const [draftTemplates, setDraftTemplates] = useState<Templates>({ ...templates });
  const [draftStyle, setDraftStyle] = useState(stylePrompt);
  const [templateTab, setTemplateTab] = useState<keyof Templates>('daily');
  const [showKey, setShowKey] = useState(false);
  const [test, setTest] = useState<TestState>({ status: 'idle', message: '' });
  const [models, setModels] = useState<string[]>([]);
  const [modelLoad, setModelLoad] = useState<TestState>({ status: 'idle', message: '' });
  const [modelOpen, setModelOpen] = useState(false);
  const [providerOpen, setProviderOpen] = useState(false);
  const [loadedSignature, setLoadedSignature] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const modelsControllerRef = useRef<AbortController | null>(null);
  const modelFieldRef = useRef<HTMLDivElement | null>(null);
  const providerFieldRef = useRef<HTMLDivElement | null>(null);

  const preset = PROVIDER_PRESETS.find((item) => item.id === draft.preset);
  const currentKey = apiKeyFor(draft);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      modelsControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!modelOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!modelFieldRef.current?.contains(e.target as Node)) setModelOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setModelOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [modelOpen]);

  useEffect(() => {
    if (!providerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!providerFieldRef.current?.contains(e.target as Node)) setProviderOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setProviderOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [providerOpen]);

  function validate(): string | null {
    if (!draft.baseUrl.trim()) return '请填写接口地址。';
    if (!draft.model.trim()) return '请填写模型名称。';
    if (needsKey(draft) && !currentKey) return '请填写 API Key。';
    return null;
  }

  /** Persist manually edited address/model for the current provider; drop untouched defaults. */
  function syncProviderConfig(config: AIConfig): AIConfig['providerConfigs'] {
    const providerConfigs = { ...config.providerConfigs };
    const preset = PROVIDER_PRESETS.find((item) => item.id === config.preset);
    const baseUrl = config.baseUrl.trim();
    const model = config.model.trim();
    if (baseUrl && model && (!preset || baseUrl !== preset.baseUrl || model !== preset.model)) {
      providerConfigs[config.preset] = { baseUrl, model };
    } else {
      delete providerConfigs[config.preset];
    }
    return providerConfigs;
  }

  function changePreset(id: string) {
    const next = PROVIDER_PRESETS.find((item) => item.id === id);
    if (!next) return;
    modelsControllerRef.current?.abort();
    setDraft((prev) => {
      const providerConfigs = syncProviderConfig(prev);
      const saved = providerConfigs[next.id];
      return {
        ...prev,
        preset: next.id,
        protocol: next.protocol,
        baseUrl: saved?.baseUrl ?? next.baseUrl,
        model: saved?.model ?? next.model,
        providerConfigs,
      };
    });
    setTest({ status: 'idle', message: '' });
    setModels([]);
    setModelLoad({ status: 'idle', message: '' });
    setLoadedSignature('');
    setModelOpen(false);
  }

  function modelSignature(ai: AIConfig): string {
    return `${ai.preset}|${ai.baseUrl.trim()}|${apiKeyFor(ai)}`;
  }

  async function loadModels(): Promise<boolean> {
    if (!draft.baseUrl.trim()) {
      setModelLoad({ status: 'error', message: '请先填写接口地址。' });
      return false;
    }
    if (needsKey(draft) && !currentKey) {
      setModelLoad({ status: 'error', message: '请先填写 API Key。' });
      return false;
    }
    modelsControllerRef.current?.abort();
    const controller = new AbortController();
    modelsControllerRef.current = controller;
    const signature = modelSignature(draft);
    setModelLoad({ status: 'loading', message: '正在获取可用模型…' });
    try {
      const ids = await listModels(draft, controller.signal);
      if (controller.signal.aborted) return false;
      setModels(ids);
      setLoadedSignature(signature);
      setModelLoad({ status: 'success', message: `已获取 ${ids.length} 个可用模型。` });
      return true;
    } catch (err) {
      if (controller.signal.aborted) return false;
      setModels([]);
      setLoadedSignature('');
      setModelLoad({ status: 'error', message: err instanceof Error ? err.message : '获取失败' });
      return false;
    }
  }

  function openModelList(force = false) {
    if (modelOpen && !force) return;
    setProviderOpen(false);
    setModelOpen(true);
    if (force) {
      void loadModels();
      return;
    }
    if (modelLoad.status === 'loading') return;
    if (modelLoad.status === 'success' && loadedSignature === modelSignature(draft)) return;
    void loadModels();
  }

  function toggleModelList() {
    if (modelOpen) {
      setModelOpen(false);
      return;
    }
    openModelList(true);
  }

  function toggleProviderList() {
    setModelOpen(false);
    setProviderOpen((prev) => !prev);
  }

  async function runTest() {
    const problem = validate();
    if (problem) {
      setTest({ status: 'error', message: problem });
      return;
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setTest({ status: 'loading', message: '正在连接…' });
    try {
      const reply = await testAIConnection(draft, controller.signal);
      setTest({ status: 'success', message: `连接成功：${reply || 'OK'}` });
    } catch (err) {
      if (controller.signal.aborted) return;
      setTest({ status: 'error', message: err instanceof Error ? err.message : '连接失败' });
    }
  }

  function updateApiKey(value: string) {
    setDraft((prev) => {
      const apiKeys = { ...prev.apiKeys };
      if (value) apiKeys[prev.preset] = value;
      else delete apiKeys[prev.preset];
      return { ...prev, apiKeys };
    });
  }

  function save() {
    const problem = validate();
    if (problem) {
      setTest({ status: 'error', message: problem });
      return;
    }
    const apiKeys = Object.fromEntries(
      Object.entries(draft.apiKeys)
        .map(([slot, key]) => [slot, key.trim()] as const)
        .filter(([, key]) => key),
    );
    onSave(
      {
        ...draft,
        baseUrl: draft.baseUrl.trim(),
        model: draft.model.trim(),
        apiKeys,
        providerConfigs: syncProviderConfig(draft),
      },
      {
        daily: draftTemplates.daily,
        weekly: draftTemplates.weekly,
        monthly: draftTemplates.monthly,
      },
      draftStyle.trim(),
    );
    onClose();
  }

  const activeTemplate = TEMPLATE_TABS.find((tab) => tab.id === templateTab) ?? TEMPLATE_TABS[0];

  function resetStyle() {
    setDraftStyle(DEFAULT_STYLE_PROMPT);
  }

  return (
    <Modal onClose={onClose} width="44rem" className="settings-modal">
      <ModalHead
        title="AI 设置"
        subtitle="用于润色日报、生成周报和月报。密钥只保存在本机浏览器。"
        icon={<Settings2 size={17} />}
        onClose={onClose}
      />
      <div className="modal-body">
        <div className="field">
          <label>服务商</label>
          <div className="select-field" ref={providerFieldRef}>
            <button
              type="button"
              className={`input select-trigger ${providerOpen ? 'is-open' : ''}`}
              onClick={toggleProviderList}
              aria-haspopup="listbox"
              aria-expanded={providerOpen}
            >
              <span>{preset?.name || '选择服务商'}</span>
              <ChevronDown size={14} />
            </button>
            {providerOpen && (
              <div className="model-menu provider-menu" role="listbox">
                {PROVIDER_PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={item.id === draft.preset}
                    className={`model-option ${item.id === draft.preset ? 'is-active' : ''}`}
                    onClick={() => {
                      changePreset(item.id);
                      setProviderOpen(false);
                    }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          {preset?.hint && <p className="hint">{preset.hint}</p>}
        </div>

        <div className="field-grid">
          <div className="field">
            <label>接口地址</label>
            <input
              className="input"
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              placeholder={preset?.baseUrl || 'https://api.example.com/v1'}
              spellCheck={false}
            />
            <p className="hint">
              {draft.preset === 'custom'
                ? 'OpenAI 兼容接口，填基础地址即可。'
                : '已预填官方地址，使用代理时可替换。'}
            </p>
          </div>
          <div className="field">
            <label>模型</label>
            <div
              className={`key-field model-field ${modelOpen ? 'is-open' : ''}`}
              ref={modelFieldRef}
            >
              <input
                className="input"
                value={draft.model}
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                onClick={() => openModelList()}
                placeholder={preset?.models[0] || '模型名称'}
                spellCheck={false}
                autoComplete="off"
                role="combobox"
                aria-expanded={modelOpen}
                aria-controls="ai-model-menu"
              />
              <button
                type="button"
                className="icon-btn key-eye"
                title="查看可用模型（点击刷新）"
                aria-label="查看可用模型"
                onClick={toggleModelList}
              >
                {modelLoad.status === 'loading' ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <ChevronDown size={14} />
                )}
              </button>
              {modelOpen && (
                <div className="model-menu" id="ai-model-menu" role="listbox">
                  {modelLoad.status === 'error' ? (
                    <div className="model-menu-note is-error">
                      <AlertCircle size={13} />
                      {modelLoad.message}
                    </div>
                  ) : modelLoad.status === 'success' ? (
                    models.length ? (
                      models.map((id) => (
                        <button
                          key={id}
                          type="button"
                          role="option"
                          aria-selected={id === draft.model}
                          className={`model-option ${id === draft.model ? 'is-active' : ''}`}
                          onClick={() => {
                            setDraft({ ...draft, model: id });
                            setModelOpen(false);
                          }}
                        >
                          {id}
                        </button>
                      ))
                    ) : (
                      <div className="model-menu-note">没有可用的模型，可直接输入模型名称。</div>
                    )
                  ) : (
                    <div className="model-menu-note">
                      <Loader2 size={13} className="spin" />
                      正在获取可用模型…
                    </div>
                  )}
                </div>
              )}
            </div>
            <p className="hint">日常润色建议使用 flash / mini 等轻量模型。</p>
          </div>
        </div>

        <div className="field">
          <label>
            <KeyRound size={13} /> API Key
            {!needsKey(draft) && <span className="label-note">可留空</span>}
          </label>
          <div className="key-field">
            <input
              className="input"
              type={showKey ? 'text' : 'password'}
              value={currentKey}
              onChange={(e) => updateApiKey(e.target.value)}
              placeholder="sk-…"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="icon-btn key-eye"
              aria-label={showKey ? '隐藏密钥' : '显示密钥'}
              onClick={() => setShowKey((prev) => !prev)}
            >
              {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <p className="hint">
            每个模型提供商分别保存密钥，密钥仅存储在本机浏览器中。
          </p>
        </div>

        <div className="test-row">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={runTest}
            disabled={test.status === 'loading'}
          >
            {test.status === 'loading' ? <Loader2 size={14} className="spin" /> : <Wand2 size={14} />}
            测试连接
          </button>
          {test.status !== 'idle' && (
            <span className={`test-status is-${test.status}`}>
              {test.status === 'success' && <CheckCircle2 size={14} />}
              {test.status === 'error' && <AlertCircle size={14} />}
              {test.status === 'loading' && <Loader2 size={14} className="spin" />}
              {test.message}
            </span>
          )}
        </div>

        <section className="templates">
          <div className="templates-title">
            <BookOpen size={14} />
            <span>报告格式样例</span>
            <span className="label-note">可选</span>
          </div>
          <p className="hint">
            粘贴团队常用的日报、周报或月报格式，AI 生成时会按样例的标题、条目和详略输出，不会照抄示例文字。日报润色仍会保留原有模块标题，方便回填。
          </p>
          <div className="template-tabs" role="tablist" aria-label="报告格式样例类型">
            {TEMPLATE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={templateTab === tab.id}
                className={`template-tab ${templateTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setTemplateTab(tab.id)}
              >
                {tab.label}
                {draftTemplates[tab.id].trim() !== '' && (
                  <span className="template-dot" title="已填写" />
                )}
              </button>
            ))}
          </div>
          <textarea
            className="input template-area"
            value={draftTemplates[templateTab]}
            onChange={(e) =>
              setDraftTemplates({ ...draftTemplates, [templateTab]: e.target.value })
            }
            placeholder={activeTemplate.placeholder}
            spellCheck={false}
          />
        </section>

        <section className="templates">
          <div className="templates-title">
            <MessageSquareText size={14} />
            <span>语言风格提示词</span>
            <span className="label-note">高级</span>
          </div>
          <p className="hint">
            日报润色、周报和月报共用这一套提示词，用于统一语言风格。日期、记录、模块标题和格式样例会自动拼接在后面；留空则使用默认提示词。
          </p>
          <div className="prompt-tabs-row">
            <span className="prompt-state">
              {draftStyle.trim() !== '' && draftStyle.trim() !== DEFAULT_STYLE_PROMPT
                ? '已自定义'
                : '使用默认提示词'}
            </span>
            <button
              type="button"
              className="btn btn-ghost prompt-reset"
              onClick={resetStyle}
              disabled={draftStyle.trim() === DEFAULT_STYLE_PROMPT}
            >
              <RotateCcw size={13} />
              恢复默认
            </button>
          </div>
          <textarea
            className="input template-area"
            value={draftStyle}
            onChange={(e) => setDraftStyle(e.target.value)}
            spellCheck={false}
          />
        </section>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          取消
        </button>
        <button type="button" className="btn btn-primary" onClick={save}>
          保存设置
        </button>
      </div>
    </Modal>
  );
}
