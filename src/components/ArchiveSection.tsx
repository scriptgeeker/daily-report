import { Archive as ArchiveIcon } from 'lucide-react';
import type { Archive } from '../types';
import { fmtDateTime, rangeLabel } from '../lib/date';

interface ArchiveSectionProps {
  archives: Archive[];
  onOpen: (id: string) => void;
}

export function ArchiveSection({ archives, onOpen }: ArchiveSectionProps) {
  const sorted = [...archives].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <section className="archive-section" aria-label="报告归档">
      <div className="archive-head">
        <h2>归档</h2>
        <span className="archive-count">{sorted.length}</span>
      </div>
      <div className="archive-list">
        {sorted.length === 0 ? (
          <div className="archive-empty">
            <ArchiveIcon size={18} />
            <p>生成的周报、月报会归档在这里。</p>
          </div>
        ) : (
          sorted.map((archive) => (
            <button
              type="button"
              key={archive.id}
              className="archive-card"
              onClick={() => onOpen(archive.id)}
            >
              <div className="archive-top">
                <span className={`archive-tag ${archive.type}`}>
                  {archive.type === 'weekly' ? '周报' : '月报'}
                </span>
                <span className="archive-created">{fmtDateTime(archive.createdAt)}</span>
              </div>
              <div className="archive-title">{archive.title}</div>
              <div className="archive-meta">
                {rangeLabel(archive.start, archive.end)} · {archive.sourceDays} 天记录
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
