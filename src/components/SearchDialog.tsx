import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import type { AppData } from '../types';
import { searchAll, type SearchResult } from '../lib/search';
import { fmtFull, rangeLabel } from '../lib/date';
import { escapeRegExp } from '../lib/text';
import { Modal } from './Modal';

interface SearchDialogProps {
  data: AppData;
  onPick: (result: SearchResult) => void;
  onClose: () => void;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, 'ig'));
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === q.toLowerCase() ? <mark key={index}>{part}</mark> : <span key={index}>{part}</span>,
      )}
    </>
  );
}

export function SearchDialog({ data, onPick, onClose }: SearchDialogProps) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchAll(data, query), [data, query]);
  const days = results.filter((r) => r.kind === 'day');
  const shared = results.filter((r) => r.kind === 'shared');
  const archives = results.filter((r) => r.kind === 'archive');

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((prev) => Math.min(prev + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((prev) => Math.max(prev - 1, 0));
    } else if (event.key === 'Enter') {
      const target = results[active];
      if (target) onPick(target);
    }
  }

  function renderRow(result: SearchResult) {
    const index = results.indexOf(result);
    const isActive = index === active;
    if (result.kind === 'day') {
      return (
        <button
          type="button"
          key={`day-${result.date}`}
          className={`search-row ${isActive ? 'is-active' : ''}`}
          onMouseEnter={() => setActive(index)}
          onClick={() => onPick(result)}
        >
          <div className="search-row-top">
            <span className="search-row-title">{fmtFull(result.date)}</span>
            <span className="search-row-tag">{result.moduleTitle}</span>
          </div>
          <p className="search-row-snippet">
            <Highlight text={result.snippet} query={query} />
          </p>
        </button>
      );
    }
    if (result.kind === 'shared') {
      return (
        <button
          type="button"
          key={`shared-${result.moduleId}`}
          className={`search-row ${isActive ? 'is-active' : ''}`}
          onMouseEnter={() => setActive(index)}
          onClick={() => onPick(result)}
        >
          <div className="search-row-top">
            <span className="search-row-title">{result.moduleTitle}</span>
            <span className="search-row-tag">自动带入</span>
          </div>
          <p className="search-row-snippet">
            <Highlight text={result.snippet} query={query} />
          </p>
        </button>
      );
    }
    return (
      <button
        type="button"
        key={`archive-${result.archive.id}`}
        className={`search-row ${isActive ? 'is-active' : ''}`}
        onMouseEnter={() => setActive(index)}
        onClick={() => onPick(result)}
      >
        <div className="search-row-top">
          <span className="search-row-title">{result.archive.title}</span>
          <span className={`search-row-tag ${result.archive.type}`}>
            {result.archive.type === 'weekly' ? '周报' : '月报'}
          </span>
        </div>
        <p className="search-row-snippet">
          <Highlight text={result.snippet} query={query} />
        </p>
        <p className="search-row-meta">
          {rangeLabel(result.archive.start, result.archive.end)}
        </p>
      </button>
    );
  }

  const hasResults = results.length > 0;

  return (
    <Modal onClose={onClose} width="40rem" className="search-modal">
      <div className="search-head">
        <Search size={16} />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="搜索工作内容、模块、归档报告…"
          aria-label="搜索"
          spellCheck={false}
        />
        <kbd>Esc</kbd>
      </div>

      <div className="search-results">
        {!query.trim() && (
          <div className="search-empty">
            <p>输入关键词，搜索所有日期的日报内容与归档报告。</p>
            <p className="search-tip">支持搜索事项、项目名、日期，例如「上线」「12月10日」。</p>
          </div>
        )}

        {query.trim() && !hasResults && (
          <div className="search-empty">
            <p>没有找到相关内容。</p>
            <p className="search-tip">换个关键词试试，或检查日期是否记录在本地。</p>
          </div>
        )}

        {days.length > 0 && (
          <div className="search-group">
            <div className="search-group-title">日报 · {days.length}</div>
            {days.map(renderRow)}
          </div>
        )}
        {shared.length > 0 && (
          <div className="search-group">
            <div className="search-group-title">自动带入 · {shared.length}</div>
            {shared.map(renderRow)}
          </div>
        )}
        {archives.length > 0 && (
          <div className="search-group">
            <div className="search-group-title">归档 · {archives.length}</div>
            {archives.map(renderRow)}
          </div>
        )}
      </div>

      <div className="search-foot">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> 选择
        </span>
        <span>
          <kbd>Enter</kbd> 打开
        </span>
        <span>
          <kbd>Esc</kbd> 关闭
        </span>
      </div>
    </Modal>
  );
}
