import { createCanvas, SHAPE_TYPES } from './shapes';
import type { Theme } from './theme';
import type { Canvas, Shape } from './types';

const CANVASES_KEY = 'vectorica:canvases';
const CURRENT_CANVAS_ID_KEY = 'vectorica:current-canvas-id';
const THEME_KEY = 'vectorica:theme';

function isCanvas(value: any): value is Canvas {
  return (
    typeof value?.id === 'string' &&
    typeof value.name === 'string' &&
    Number.isFinite(value.xmin) &&
    Number.isFinite(value.xmax) &&
    Number.isFinite(value.ymin) &&
    Number.isFinite(value.ymax) &&
    Number.isFinite(value.xunit) &&
    Number.isFinite(value.yunit) &&
    Array.isArray(value.shapes)
  );
}

function isShape(value: any): value is Shape {
  return typeof value?.id === 'string' && SHAPE_TYPES.includes(value.type);
}

export function loadCanvases(): Canvas[] {
  try {
    const savedCanvases = JSON.parse(localStorage.getItem(CANVASES_KEY) ?? '[]');

    const canvases = (Array.isArray(savedCanvases) ? savedCanvases : [])
      .filter(isCanvas)
      .map((canvas) => ({ ...canvas, shapes: canvas.shapes.filter(isShape) }));

    if (canvases.length > 0) {
      return canvases;
    }
  } catch {
    console.warn('Could not read saved canvases, starting fresh.');
  }

  return [createCanvas('Untitled Canvas')];
}

export function saveCanvases(canvases: Canvas[]) {
  localStorage.setItem(CANVASES_KEY, JSON.stringify(canvases));
}

export function loadCurrentCanvasId(): string | null {
  return localStorage.getItem(CURRENT_CANVAS_ID_KEY);
}

export function saveCurrentCanvasId(id: string) {
  localStorage.setItem(CURRENT_CANVAS_ID_KEY, id);
}

export function loadTheme(): Theme {
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, theme);
}
