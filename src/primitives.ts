import type { Canvas, Primitive, PrimitiveType } from './types';

export const PRIMITIVE_TYPES: PrimitiveType[] = [
  'point',
  'segment',
  'vector',
  'line',
  'circle',
  'polyline',
  'polygon',
  'function',
  'label',
];

export function createPrimitive(type: PrimitiveType): Primitive {
  const base = { id: crypto.randomUUID(), color: null, hidden: false };

  switch (type) {
    case 'point':
      return { ...base, type, x: 0, y: 0 };

    case 'segment':
    case 'vector':
      return { ...base, type, x1: 0, y1: 0, x2: 1, y2: 1 };

    case 'line':
      return { ...base, type, a: 1, b: 0 };

    case 'circle':
      return { ...base, type, cx: 0, cy: 0, r: 1 };

    case 'polyline':
    case 'polygon':
      return {
        ...base,
        type,
        points: [
          [0, 0],
          [1, 1],
          [2, 0],
        ],
      };

    case 'function':
      return { ...base, type, expression: 'sin(x)' };

    case 'label':
      return { ...base, type, text: 'Text', x: 0, y: 0, size: 12 };
  }
}

export function createCanvas(name: string): Canvas {
  return {
    id: crypto.randomUUID(),
    name,
    xmin: -10,
    xmax: 10,
    ymin: -10,
    ymax: 10,
    xunit: 20,
    yunit: 20,
    grid: true,
    axes: true,
    primitives: [],
  };
}
