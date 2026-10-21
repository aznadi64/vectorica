import { useLayoutEffect, useRef, useState } from 'react';
import ShapeItem from './ShapeItem';
import type { Shape } from './types';

function moveTo(shapes: Shape[], id: string, index: number) {
  const shape = shapes.find((s) => s.id === id)!;
  const rest = shapes.filter((s) => s.id !== id);
  return [...rest.slice(0, index), shape, ...rest.slice(index)];
}

type Drag = {
  id: string;
  rowStartOffsetTop: number;
  pointerStartY: number;
  pointerY: number;
};

function slide(row: HTMLElement, from: number) {
  const keyframes = [{ transform: `translateY(${from}px)` }, { transform: 'none' }];
  const options = { duration: 150, easing: 'ease-out' };
  row.animate(keyframes, options);
}

type ShapeListProps = {
  shapes: Shape[];
  foreground: string;
  onUpdate: (update: (shapes: Shape[]) => Shape[]) => void;
};

export default function ShapeList({ shapes, foreground, onUpdate }: ShapeListProps) {
  const [dragging, setDragging] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  const rowTops = useRef(new Map<string, number>());

  const rows = () => [...list.current!.children] as HTMLElement[];
  const getRow = (id: string) => rows().find((row) => row.dataset.id === id)!;

  function offset(row: HTMLElement, { pointerStartY, rowStartOffsetTop, pointerY }: Drag) {
    return pointerY - pointerStartY - (row.offsetTop - rowStartOffsetTop);
  }

  useLayoutEffect(() => {
    const nextRowTops = new Map<string, number>();

    for (const row of rows()) {
      const id = row.dataset.id!;
      const rowTop = rowTops.current.get(id);

      if (drag.current?.id === id) {
        row.style.transform = `translateY(${offset(row, drag.current)}px)`;
      } else if (drag.current && rowTop !== undefined && rowTop !== row.offsetTop) {
        slide(row, rowTop - row.offsetTop);
      }

      nextRowTops.set(id, row.offsetTop);
    }

    rowTops.current = nextRowTops;
  });

  function startDrag(id: string, event: React.PointerEvent) {
    event.preventDefault();

    const row = getRow(id);
    const pointerStartInList = event.clientY - row.getBoundingClientRect().top + row.offsetTop;

    drag.current = {
      id,
      pointerStartY: event.clientY,
      rowStartOffsetTop: row.offsetTop,
      pointerY: event.clientY,
    };

    function move(event: PointerEvent) {
      const activeDrag = drag.current!;
      activeDrag.pointerY = event.clientY;

      const row = getRow(id);
      row.style.transform = `translateY(${offset(row, activeDrag)}px)`;

      const pointerInList = pointerStartInList + event.clientY - activeDrag.pointerStartY;

      const isOtherRowAbovePointer = (row: HTMLElement) =>
        row.dataset.id !== id && row.offsetTop + row.offsetHeight / 2 < pointerInList;

      const index = rows().filter(isOtherRowAbovePointer).length;

      onUpdate((shapes) => {
        const currentIndex = shapes.findIndex((s) => s.id === id);
        return currentIndex === index ? shapes : moveTo(shapes, id, index);
      });
    }

    function stop() {
      const row = getRow(id);
      const from = offset(row, drag.current!);

      row.style.transform = '';
      slide(row, from);
      drag.current = null;

      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      document.body.classList.remove('grabbing');
      setDragging(null);
    }

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    document.body.classList.add('grabbing');
    setDragging(id);
  }

  return (
    <ul ref={list}>
      {shapes.map((shape) => (
        <ShapeItem
          key={shape.id}
          shape={shape}
          foreground={foreground}
          dragging={shape.id === dragging}
          onChange={(shape) => onUpdate((shapes) => shapes.map((s) => (s.id === shape.id ? shape : s)))}
          onDelete={() => onUpdate((shapes) => shapes.filter((s) => s.id !== shape.id))}
          onDragStart={(event) => startDrag(shape.id, event)}
        />
      ))}
    </ul>
  );
}
