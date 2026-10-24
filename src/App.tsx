import { useEffect, useRef, useState } from 'react';
import CanvasMenu from './CanvasMenu';
import Icon from './Icon';
import Plot, { plotSize } from './Plot';
import Settings from './Settings';
import PrimitiveList from './PrimitiveList';
import Zoomable from './Zoomable';
import { exportPNG, exportSVG } from './export';
import { PRIMITIVE_TYPES, createCanvas, createPrimitive } from './primitives';
import { loadCanvases, loadCurrentCanvasId, loadTheme, saveCanvases, saveCurrentCanvasId, saveTheme } from './storage';
import { PLOT_COLORS } from './theme';
import type { Canvas, PrimitiveType } from './types';

export default function App() {
  const [canvases, setCanvases] = useState(loadCanvases);
  const [currentCanvasId, setCurrentCanvasId] = useState(loadCurrentCanvasId);
  const [theme, setTheme] = useState(loadTheme);
  const [sidebarWidth, setSidebarWidth] = useState(400);
  const plot = useRef<SVGSVGElement>(null);

  const current = canvases.find((canvas) => canvas.id === currentCanvasId) ?? canvases[0];
  const { width, height } = plotSize(current);

  useEffect(() => saveCanvases(canvases), [canvases]);
  useEffect(() => saveCurrentCanvasId(current.id), [current.id]);

  useEffect(() => {
    document.documentElement.className = theme;
    saveTheme(theme);
  }, [theme]);

  function updateCurrent(update: (canvas: Canvas) => Canvas) {
    setCanvases((canvases) => canvases.map((c) => (c.id === current.id ? update(c) : c)));
  }

  function createNewCanvas() {
    const canvas = createCanvas('Untitled Canvas');
    setCanvases([...canvases, canvas]);
    setCurrentCanvasId(canvas.id);
  }

  function deleteCurrentCanvas() {
    setCanvases(canvases.filter((canvas) => canvas.id !== current.id));
    setCurrentCanvasId(null);
  }

  function addPrimitive(type: PrimitiveType) {
    updateCurrent((canvas) => ({ ...canvas, primitives: [...canvas.primitives, createPrimitive(type)] }));
  }

  function resize(event: React.PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      setSidebarWidth(Math.min(Math.max(event.clientX, 250), window.innerWidth - 250));
    }
  }

  return (
    <main>
      <aside style={{ width: sidebarWidth }}>
        <CanvasMenu
          canvases={canvases}
          current={current}
          onSelect={setCurrentCanvasId}
          onCreate={createNewCanvas}
          onRename={(name) => updateCurrent((canvas) => ({ ...canvas, name }))}
          onDelete={deleteCurrentCanvas}
        />

        <PrimitiveList
          primitives={current.primitives}
          foreground={PLOT_COLORS[theme].foreground}
          onUpdate={(update) => updateCurrent((canvas) => ({ ...canvas, primitives: update(canvas.primitives) }))}
        />
      </aside>

      <div
        className="resizer"
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={resize}
      />

      <section key={current.id}>
        <Zoomable width={width} height={height}>
          <Plot canvas={current} colors={PLOT_COLORS[theme]} ref={plot} />
        </Zoomable>

        <div className="top-left">
          <div className="add-primitive">
            {PRIMITIVE_TYPES.map((type) => (
              <button key={type} className="button" title={`Add ${type}`} onClick={() => addPrimitive(type)}>
                <Icon name={type} />
              </button>
            ))}
          </div>

          <Settings canvas={current} onChange={(canvas) => updateCurrent(() => canvas)} />
        </div>

        <button
          className="button theme"
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>

        <div className="export">
          <button className="button" title="Export SVG" onClick={() => exportSVG(plot.current!, current.name)}>
            <Icon name="download" />
            SVG
          </button>

          <button className="button" title="Export PNG" onClick={() => exportPNG(plot.current!, current.name)}>
            <Icon name="download" />
            PNG
          </button>
        </div>
      </section>
    </main>
  );
}
