import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type TextareaHTMLAttributes,
  type UIEvent as ReactUIEvent,
} from 'react';

type ListTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  maxHeight?: number;
};

function stripBullets(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*•\s?/, ''))
    .join('\n');
}

export function ListTextarea({
  value,
  placeholder,
  maxHeight = 560,
  onScroll,
  ...rest
}: ListTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<number[]>([]);
  const [scrollTop, setScrollTop] = useState(0);

  const raw = String(value ?? '');
  const placeholderText = useMemo(
    () => stripBullets(placeholder || '在这里填写内容…'),
    [placeholder],
  );

  const measure = useCallback(() => {
    const textarea = textareaRef.current;
    const mirror = mirrorRef.current;
    if (!textarea || !mirror) return;
    const width = textarea.getBoundingClientRect().width;
    if (!width) return;

    const style = getComputedStyle(textarea);
    mirror.style.width = `${width}px`;
    mirror.style.fontFamily = style.fontFamily;
    mirror.style.fontSize = style.fontSize;
    mirror.style.fontWeight = style.fontWeight;
    mirror.style.lineHeight = style.lineHeight;
    mirror.style.letterSpacing = style.letterSpacing;
    mirror.style.padding = style.padding;
    mirror.replaceChildren();

    const lines = (raw || placeholderText).split('\n');
    const rows = lines.map((line) => {
      const row = document.createElement('div');
      row.className = 'line-mirror-row';
      row.textContent = line || '\u200b';
      mirror.appendChild(row);
      return row;
    });

    const base = mirror.getBoundingClientRect().top;
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.85;
    const next: number[] = rows.map(
      (row) => row.getBoundingClientRect().top - base + lineHeight / 2,
    );

    setMarks((prev) =>
      prev.length === next.length && prev.every((top, index) => Math.abs(top - next[index]) < 0.5)
        ? prev
        : next,
    );
  }, [raw, placeholderText]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const style = getComputedStyle(textarea);
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.85;
    const verticalPadding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

    textarea.style.height = '0px';
    const contentHeight = raw
      ? textarea.scrollHeight
      : Math.max(
          textarea.scrollHeight,
          lineHeight * placeholderText.split('\n').length + verticalPadding,
        );
    const needed = contentHeight + 2;
    textarea.style.height = `${Math.min(needed, maxHeight)}px`;
    textarea.style.overflowY = needed > maxHeight ? 'auto' : 'hidden';

    measure();
  }, [raw, maxHeight, placeholderText, measure]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(textarea);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => observer.disconnect();
  }, [measure]);

  function handleScroll(event: ReactUIEvent<HTMLTextAreaElement>) {
    setScrollTop(event.currentTarget.scrollTop);
    onScroll?.(event);
  }

  return (
    <div className="list-field">
      <div className={`line-marks ${raw ? '' : 'is-placeholder'}`} aria-hidden="true">
        {marks.map((top, index) => (
          <span key={index} className="line-mark" style={{ top: top - scrollTop }} />
        ))}
      </div>
      <textarea
        ref={textareaRef}
        rows={2}
        value={value}
        placeholder={placeholderText}
        onScroll={handleScroll}
        {...rest}
      />
      <div ref={mirrorRef} className="line-mirror" aria-hidden="true" />
    </div>
  );
}
