import { ChevronLeft, ChevronRight, Eye, Pin, Plus, RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import type { AppData } from '../types';
import { ListTextarea } from './ListTextarea';
import { dayHasContent, moduleValue } from '../lib/content';
import {
  WEEKDAYS,
  addDays,
  fmtDateTime,
  fmtTime,
  parseKey,
  relativeDay,
} from '../lib/date';

interface DailyEditorProps {
  data: AppData;
  date: string;
  saveState: 'saving' | 'saved';
  savedAt: number;
  restoreAt: number | null;
  onSelectDate: (date: string) => void;
  onChangeValue: (moduleId: string, value: string) => void;
  onTogglePin: (moduleId: string) => void;
  onManageModules: () => void;
  onPolish: () => void;
  onPreviewDay: () => void;
  onRestorePolish: () => void;
  onDismissRestore: () => void;
}

export function DailyEditor({
  data,
  date,
  saveState,
  savedAt,
  restoreAt,
  onSelectDate,
  onChangeValue,
  onTogglePin,
  onManageModules,
  onPolish,
  onPreviewDay,
  onRestorePolish,
  onDismissRestore,
}: DailyEditorProps) {
  const dt = parseKey(date);
  const rel = relativeDay(date);
  const hasModules = data.modules.length > 0;

  return (
    <div className="editor-wrap">
      <div className="day-head">
        <div className="day-title">
          <button
            type="button"
            className="icon-btn day-arrow"
            aria-label="前一天"
            onClick={() => onSelectDate(addDays(date, -1))}
          >
            <ChevronLeft size={16} />
          </button>
          <div className="day-heading">
            <h1>
              {dt.getMonth() + 1}月{dt.getDate()}日
              <span className="weekday">{WEEKDAYS[dt.getDay()]}</span>
              {rel && <span className="today-chip">{rel}</span>}
            </h1>
            <p className="day-sub">
              {dt.getFullYear()}年 ·{' '}
              {saveState === 'saving' ? '保存中…' : `已自动保存 ${fmtTime(savedAt)}`}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn day-arrow"
            aria-label="后一天"
            onClick={() => onSelectDate(addDays(date, 1))}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="day-actions">
          <button type="button" className="btn btn-ghost" onClick={onPreviewDay}>
            <Eye size={15} />
            预览
          </button>
          <button type="button" className="btn btn-ghost" onClick={onManageModules}>
            <SlidersHorizontal size={15} />
            管理模块
          </button>
          <button type="button" className="btn btn-primary" onClick={onPolish}>
            <Sparkles size={15} />
            AI 润色
          </button>
        </div>
      </div>

      {restoreAt !== null && (
        <div className="restore-bar">
          <RotateCcw size={15} className="restore-icon" />
          <p>
            已回填 AI 润色内容（{fmtDateTime(restoreAt)}），回填前的原文已保留。
          </p>
          <button type="button" className="btn btn-text" onClick={onRestorePolish}>
            还原原文
          </button>
          <button
            type="button"
            className="restore-dismiss"
            aria-label="关闭提示，保留当前润色内容"
            title="保留润色内容，不再提示"
            onClick={onDismissRestore}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="modules">
        {data.modules.map((module) => {
          const value = moduleValue(data, date, module);
          return (
            <section key={module.id} className={`module-card ${module.pinned ? 'is-pinned' : ''}`}>
              <div className="module-head">
                <h3>{module.title}</h3>
                {module.pinned && (
                  <span className="pin-badge" title="没有内容的日期会自动带入之前最近一次填写的内容">
                    <Pin size={10} />
                    沿用上次
                  </span>
                )}
                <button
                  type="button"
                  className={`pin-btn ${module.pinned ? 'is-on' : ''}`}
                  title={
                    module.pinned
                      ? '关闭自动带入：各日期内容互不影响'
                      : '开启自动带入：没有内容的日期会显示之前最近一次填写的内容'
                  }
                  aria-label={
                    module.pinned
                      ? `关闭「${module.title}」的自动带入`
                      : `为「${module.title}」开启自动带入`
                  }
                  onClick={() => onTogglePin(module.id)}
                >
                  <Pin size={14} />
                </button>
              </div>
              <ListTextarea
                key={`${date}-${module.id}`}
                value={value}
                placeholder={module.placeholder || '在这里填写内容…'}
                onChange={(e) => onChangeValue(module.id, e.target.value)}
                maxHeight={520}
                spellCheck={false}
              />
            </section>
          );
        })}

        {!hasModules && (
          <div className="modules-empty">
            <p>还没有模块。点击「管理模块」，添加你每天想记录的内容。</p>
          </div>
        )}
      </div>

      <button type="button" className="add-module" onClick={onManageModules}>
        <Plus size={15} />
        添加模块
      </button>

      {hasModules && !dayHasContent(data, date) && (
        <p className="editor-hint">这一天还没有记录，直接在上方模块中填写即可。</p>
      )}

      <footer className="editor-foot">内容自动保存在本机浏览器中，不会上传。</footer>
    </div>
  );
}
