import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import type { Canvas } from './types';

type CanvasMenuProps = {
  canvases: Canvas[];
  current: Canvas;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
};

export default function CanvasMenu({ canvases, current, onSelect, onCreate, onRename, onDelete }: CanvasMenuProps) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function close(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  function select(id: string) {
    setOpen(false);
    onSelect(id);
  }

  function rename() {
    setOpen(false);
    setRenaming(true);
  }

  function create() {
    onCreate();
    setRenaming(true);
  }

  function remove() {
    if (confirm(`Delete "${current.name}"? This cannot be undone.`)) {
      onDelete();
    }
  }

  function handleRenameKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.currentTarget.value = current.name;
      event.currentTarget.blur();
    }
  }

  function commitRename(event: React.FocusEvent<HTMLInputElement>) {
    const name = event.target.value.trim();

    if (name) {
      onRename(name);
    }

    setRenaming(false);
  }

  return (
    <div className="canvas-menu" ref={menu}>
      <div className="canvas-picker">
        {renaming ? (
          <div className="canvas-name">
            <input
              type="text"
              defaultValue={current.name}
              autoFocus
              onFocus={(event) => {
                const end = event.target.value.length;
                event.target.setSelectionRange(end, end);
              }}
              onKeyDown={handleRenameKey}
              onBlur={commitRename}
            />
          </div>
        ) : (
          <button className="canvas-name" onClick={() => setOpen(!open)}>
            <span>{current.name}</span>
            <Icon name="chevron" />
          </button>
        )}

        {open && (
          <div className="dropdown">
            {canvases.map((canvas) => (
              <button
                key={canvas.id}
                className={canvas.id === current.id ? 'selected' : undefined}
                onClick={() => select(canvas.id)}
              >
                {canvas.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <button className="button" title="Rename canvas" onClick={rename}>
        <Icon name="rename" />
      </button>

      <button className="button" title="New canvas" onClick={create}>
        <Icon name="plus" />
      </button>

      <button className="button delete" title="Delete canvas" disabled={canvases.length === 1} onClick={remove}>
        <Icon name="delete" />
      </button>
    </div>
  );
}
