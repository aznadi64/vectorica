import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type ZoomableProps = {
  width: number;
  height: number;
  children: React.ReactNode;
};

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 20;

export default function Zoomable({ width, height, children }: ZoomableProps) {
  const [zoom, setZoom] = useState(1);
  const view = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null);

  useEffect(() => {
    const element = view.current!;

    function handleWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();

      const factor = Math.exp(-event.deltaY * 0.005);
      const rect = element.firstElementChild!.getBoundingClientRect();

      anchor.current = {
        x: event.clientX,
        y: event.clientY,
        fx: (event.clientX - rect.left) / rect.width,
        fy: (event.clientY - rect.top) / rect.height,
      };

      setZoom((zoom) => Math.min(Math.max(zoom * factor, MIN_ZOOM), MAX_ZOOM));
    }

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, []);

  useLayoutEffect(() => {
    const element = view.current!;

    if (anchor.current) {
      const { x, y, fx, fy } = anchor.current;
      const rect = element.firstElementChild!.getBoundingClientRect();

      element.scrollLeft += rect.left + fx * rect.width - x;
      element.scrollTop += rect.top + fy * rect.height - y;
      anchor.current = null;
    }
  }, [zoom]);

  const style = { '--ratio': width / height, '--zoom': zoom } as React.CSSProperties;

  return (
    <div className="zoomable">
      <div className="plot" ref={view} style={style}>
        {children}
      </div>

      {zoom !== 1 && (
        <button className="button reset-zoom" onClick={() => setZoom(1)}>
          {Math.round(zoom * 100)}%
        </button>
      )}
    </div>
  );
}
