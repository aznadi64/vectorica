export type Coord = [number, number];

type Base = {
  id: string;
  color: string | null;
  hidden: boolean;
};

export type Primitive = Base &
  (
    | { type: 'point'; x: number; y: number }
    | { type: 'segment'; x1: number; y1: number; x2: number; y2: number }
    | { type: 'vector'; x1: number; y1: number; x2: number; y2: number }
    | { type: 'line'; a: number; b: number }
    | { type: 'circle'; cx: number; cy: number; r: number }
    | { type: 'polyline'; points: Coord[] }
    | { type: 'polygon'; points: Coord[] }
    | { type: 'function'; expression: string }
    | { type: 'label'; text: string; x: number; y: number; size: number }
  );

export type PrimitiveType = Primitive['type'];

export type Canvas = {
  id: string;
  name: string;
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  xunit: number;
  yunit: number;
  grid: boolean;
  axes: boolean;
  primitives: Primitive[];
};
