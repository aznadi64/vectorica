import { useLayoutEffect, useRef, useState } from 'react';
import PrimitiveItem from './PrimitiveItem';
import type { Primitive } from './types';

function moveTo(primitives: Primitive[], id: string, index: number) {
  const primitive = primitives.find((p) => p.id === id)!;
  const rest = primitives.filter((p) => p.id !== id);
  return [...rest.slice(0, index), primitive, ...rest.slice(index)];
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

type PrimitiveListProps = {
  primitives: Primitive[];
  foreground: string;
  onUpdate: (update: (primitives: Primitive[]) => Primitive[]) => void;
};

export default function PrimitiveList({ primitives, foreground, onUpdate }: PrimitiveListProps) {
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

      onUpdate((primitives) => {
        const currentIndex = primitives.findIndex((p) => p.id === id);
        return currentIndex === index ? primitives : moveTo(primitives, id, index);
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
      {primitives.map((primitive) => (
        <PrimitiveItem
          key={primitive.id}
          primitive={primitive}
          foreground={foreground}
          dragging={primitive.id === dragging}
          onChange={(primitive) =>
            onUpdate((primitives) => primitives.map((p) => (p.id === primitive.id ? primitive : p)))
          }
          onDelete={() => onUpdate((primitives) => primitives.filter((p) => p.id !== primitive.id))}
          onDragStart={(event) => startDrag(primitive.id, event)}
        />
      ))}
    </ul>
  );
}
