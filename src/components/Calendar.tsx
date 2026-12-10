import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { AppData, ArchiveType } from '../types';
import { dayHasContent } from '../lib/content';
import {
  WEEKDAYS,
  calendarGrid,
  fmtMonthDay,
  monthLabel,
  parseKey,
  rangeDates,
  todayKey,
} from '../lib/date';

const MONDAY_FIRST = ['一', '二', '三', '四', '五', '六', '日'];

interface CalendarProps {
  data: AppData;
  selectedDate: string;
  aiConfigured: boolean;
  onSelectDate: (date: string) => void;
  onGenerateReport: (type: ArchiveType, dates: string[]) => void;
}

export function Calendar({
  data,
  selectedDate,
  aiConfigured,
  onSelectDate,
  onGenerateReport,
}: CalendarProps) {
  const selected = parseKey(selectedDate);
  const [view, setView] = useState({ year: selected.getFullYear(), month: selected.getMonth() });
  const [multi, setMulti] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [anchor, setAnchor] = useState<string | null>(null);
  const dragRef = useRef<{
    start: string;
    base: Set<string>;
    mode: 'add' | 'remove';
    active: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    function endDrag() {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      if (drag.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    }
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', endDrag);
    return () => {
      window.removeEventListener('mouseup', endDrag);
      window.removeEventListener('blur', endDrag);
    };
  }, []);

  useEffect(() => {
    const dt = parseKey(selectedDate);
    setView({ year: dt.getFullYear(), month: dt.getMonth() });
  }, [selectedDate]);

  const cells = useMemo(() => calendarGrid(view.year, view.month), [view]);
  const checkedKeys = useMemo(() => [...checked].sort(), [checked]);

  function shiftView(delta: number) {
    const dt = new Date(view.year, view.month + delta, 1);
    setView({ year: dt.getFullYear(), month: dt.getMonth() });
  }

  function selectToday() {
    const key = todayKey();
    const dt = parseKey(key);
    setView({ year: dt.getFullYear(), month: dt.getMonth() });
    if (multi) {
      setChecked(new Set([key]));
      setAnchor(key);
    } else {
      onSelectDate(key);
    }
  }

  function toggleMulti() {
    if (multi) {
      setMulti(false);
      setChecked(new Set());
      setAnchor(null);
    } else {
      setMulti(true);
      setChecked(new Set([selectedDate]));
      setAnchor(selectedDate);
    }
  }

  function handleDayMouseDown(key: string, event: ReactMouseEvent) {
    if (!multi || event.button !== 0 || event.shiftKey) return;
    event.preventDefault();
    dragRef.current = {
      start: key,
      base: new Set(checked),
      mode: checked.has(key) ? 'remove' : 'add',
      active: false,
    };
    setAnchor(key);
  }

  function handleDayMouseEnter(key: string) {
    const drag = dragRef.current;
    if (!multi || !drag) return;
    if (!drag.active && key === drag.start) return;
    drag.active = true;
    const [start, end] = drag.start <= key ? [drag.start, key] : [key, drag.start];
    const next = new Set(drag.base);
    for (const date of rangeDates(start, end)) {
      if (drag.mode === 'add') next.add(date);
      else next.delete(date);
    }
    setChecked(next);
  }

  function handleDayClick(key: string, event: ReactMouseEvent) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (multi) {
      if (event.shiftKey && anchor) {
        const [start, end] = anchor <= key ? [anchor, key] : [key, anchor];
        setChecked(new Set(rangeDates(start, end)));
      } else {
        const next = new Set(checked);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        setChecked(next);
        setAnchor(key);
      }
    } else {
      onSelectDate(key);
    }
    const dt = parseKey(key);
    if (dt.getFullYear() !== view.year || dt.getMonth() !== view.month) {
      setView({ year: dt.getFullYear(), month: dt.getMonth() });
    }
  }

  function selectWholeMonth() {
    const keys = cells.filter((cell) => cell.inMonth).map((cell) => cell.key);
    setChecked(new Set(keys));
    setAnchor(keys[0] || null);
  }

  const today = todayKey();

  return (
    <section className="calendar" aria-label="日期选择">
      <div className="cal-head">
        <h2>{monthLabel(view)}</h2>
        <div className="cal-nav">
          <button type="button" className="icon-btn" aria-label="上个月" onClick={() => shiftView(-1)}>
            <ChevronLeft size={15} />
          </button>
          <button type="button" className="icon-btn" aria-label="下个月" onClick={() => shiftView(1)}>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="cal-sub">
        <button type="button" className="linkish" onClick={selectToday}>
          今天
        </button>
        <button type="button" className={`multi-toggle ${multi ? 'is-on' : ''}`} onClick={toggleMulti}>
          {multi ? <X size={12} /> : <Check size={12} />}
          {multi ? '退出多选' : '多选日期'}
        </button>
      </div>

      <div className="cal-weekdays" aria-hidden="true">
        {MONDAY_FIRST.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div className="cal-grid">
        {cells.map((cell) => {
          const hasContent = dayHasContent(data, cell.key);
          const isToday = cell.key === today;
          const isSelected = !multi && cell.key === selectedDate;
          const isChecked = multi && checked.has(cell.key);
          const classes = [
            'cal-cell',
            cell.inMonth ? '' : 'is-outside',
            isToday ? 'is-today' : '',
            isSelected ? 'is-selected' : '',
            isChecked ? 'is-checked' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={cell.key}
              type="button"
              className={classes}
              aria-pressed={multi ? isChecked : undefined}
              aria-label={`${fmtMonthDay(cell.key)} ${WEEKDAYS[parseKey(cell.key).getDay()]}${
                hasContent ? '，有记录' : ''
              }`}
              title={hasContent ? '当天有日报' : undefined}
              onClick={(e) => handleDayClick(cell.key, e)}
              onMouseDown={(e) => handleDayMouseDown(cell.key, e)}
              onMouseEnter={() => handleDayMouseEnter(cell.key)}
            >
              <span>{cell.day}</span>
              {hasContent && <i className="cal-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {multi && (
        <div className="multi-panel">
          <div className="multi-info">
            <strong>{checked.size} 天</strong>
            {checkedKeys.length > 0 && (
              <span>
                {fmtMonthDay(checkedKeys[0])}
                {checkedKeys.length > 1 ? ` – ${fmtMonthDay(checkedKeys[checkedKeys.length - 1])}` : ''}
              </span>
            )}
            <button type="button" className="linkish" onClick={selectWholeMonth}>
              选择整月
            </button>
          </div>
          <p className="multi-hint">按住左键滑过日期可批量选择，Shift 点击也可连选。</p>
          <div className="multi-buttons">
            <button
              type="button"
              className="btn btn-primary"
              disabled={checkedKeys.length === 0}
              onClick={() => onGenerateReport('weekly', checkedKeys)}
            >
              生成周报
            </button>
            <button
              type="button"
              className="btn btn-soft"
              disabled={checkedKeys.length === 0}
              onClick={() => onGenerateReport('monthly', checkedKeys)}
            >
              生成月报
            </button>
          </div>
          {!aiConfigured && <p className="multi-hint warn">需先在右上角配置 AI 服务</p>}
        </div>
      )}
    </section>
  );
}
