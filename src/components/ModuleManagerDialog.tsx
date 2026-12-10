import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Pin,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { ModuleDef } from '../types';
import { Modal, ModalHead } from './Modal';

interface ModuleManagerDialogProps {
  modules: ModuleDef[];
  onAdd: (title: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onTogglePin: (id: string) => void;
  onClose: () => void;
}

export function ModuleManagerDialog({
  modules,
  onAdd,
  onRename,
  onDelete,
  onMove,
  onTogglePin,
  onClose,
}: ModuleManagerDialogProps) {
  const [newTitle, setNewTitle] = useState('');

  function add() {
    const title = newTitle.trim();
    if (!title) return;
    onAdd(title);
    setNewTitle('');
  }

  function remove(module: ModuleDef) {
    if (
      window.confirm(
        `删除模块「${module.title}」？\n该模块在所有日期里的内容都会被移除，且无法撤销。`,
      )
    ) {
      onDelete(module.id);
    }
  }

  return (
    <Modal onClose={onClose} width="38rem">
      <ModalHead
        title="管理模块"
        subtitle="模块会显示在每一天；开启自动带入后，没有填写过的日期会沿用之前最近一次的内容，也可以按日期单独修改。"
        icon={<SlidersHorizontal size={17} />}
        onClose={onClose}
      />
      <div className="modal-body">
        <div className="manage-list">
          {modules.map((module, index) => (
            <div className="manage-row" key={module.id}>
              <span className="manage-index">{index + 1}</span>
              <input
                className="input manage-title-input"
                value={module.title}
                onChange={(e) => onRename(module.id, e.target.value)}
                onBlur={() => {
                  if (!module.title.trim()) onRename(module.id, '未命名模块');
                }}
                aria-label={`模块名称 ${index + 1}`}
              />
              <button
                type="button"
                className={`icon-btn ${module.pinned ? 'is-active' : ''}`}
                title={
                  module.pinned
                    ? '关闭自动带入：各日期内容互不影响'
                    : '开启自动带入：没有内容的日期显示之前最近一次填写的内容'
                }
                onClick={() => onTogglePin(module.id)}
              >
                <Pin size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="上移"
                disabled={index === 0}
                onClick={() => onMove(module.id, -1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="下移"
                disabled={index === modules.length - 1}
                onClick={() => onMove(module.id, 1)}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                className="icon-btn is-danger"
                title="删除模块"
                onClick={() => remove(module)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {modules.length === 0 && <p className="hint">还没有模块，先在下方添加一个。</p>}
        </div>

        <div className="manage-add">
          <input
            className="input"
            value={newTitle}
            placeholder="新模块名称，如：本周计划"
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
          />
          <button type="button" className="btn btn-primary" disabled={!newTitle.trim()} onClick={add}>
            <Plus size={14} />
            添加
          </button>
        </div>

        <p className="hint">
          自动带入适合「本周计划」「常用信息」这类基本不变的内容；每个日期仍可单独修改。删除模块不可撤销。
        </p>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          完成
        </button>
      </div>
    </Modal>
  );
}
