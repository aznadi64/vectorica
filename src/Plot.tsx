import type { Ref } from 'react';
import { tryParse } from './parser';
import type { PLOT_COLORS, Theme } from './theme';
import type { Canvas, Coord, Primitive } from './types';

export function plotSize(canvas: Canvas) {
  return {
    width: (canvas.xmax - canvas.xmin) * canvas.xunit,
    height: (canvas.ymax - canvas.ymin) * canvas.yunit,
  };
}

type VectorProps = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
};

const ARROW_LENGTH = 6;
const ARROW_HALF_WIDTH = 3;

function Vector({ x1, y1, x2, y2, color }: VectorProps) {
  const length = Math.hypot(x2 - x1, y2 - y1);

  if (length === 0) {
    return null;
  }

  const dx = (x2 - x1) / length;
  const dy = (y2 - y1) / length;

  const baseX = x2 - dx * ARROW_LENGTH;
  const baseY = y2 - dy * ARROW_LENGTH;

  const arrow = [
    [x2, y2],
    [baseX - dy * ARROW_HALF_WIDTH, baseY + dx * ARROW_HALF_WIDTH],
    [baseX + dy * ARROW_HALF_WIDTH, baseY - dx * ARROW_HALF_WIDTH],
  ];

  return (
    <g stroke={color}>
      <line x1={x1} y1={y1} x2={baseX} y2={baseY} />
      <polygon points={arrow.join(' ')} fill={color} stroke="none" />
    </g>
  );
}

type PlotProps = {
  canvas: Canvas;
  colors: (typeof PLOT_COLORS)[Theme];
  ref: Ref<SVGSVGElement>;
};

export default function Plot({ canvas, colors, ref }: PlotProps) {
  const { width, height } = plotSize(canvas);

  const X = (x: number) => (x - canvas.xmin) * canvas.xunit;
  const Y = (y: number) => (canvas.ymax - y) * canvas.yunit;

  const toPoints = (points: Coord[]) => points.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');

  function functionPath(expression: string) {
    const func = tryParse(expression);

    if (func === null) {
      return '';
    }

    const sampleCount = width * 2; // 2 samples per px
    const margin = canvas.ymax - canvas.ymin;

    let path = '';
    let previousVisible = false;

    for (let i = 0; i <= sampleCount; i++) {
      const x = canvas.xmin + (i / sampleCount) * (canvas.xmax - canvas.xmin);
      const y = func(x);
      const visible = Number.isFinite(y) && canvas.ymin - margin < y && y < canvas.ymax + margin;
      if (visible) {
        path += `${previousVisible ? 'L' : 'M'}${X(x)},${Y(y)} `;
      }
      previousVisible = visible;
    }

    return path;
  }

  function renderPrimitive(primitive: Primitive) {
    const { id } = primitive;
    const color = primitive.color ?? colors.foreground;

    switch (primitive.type) {
      case 'point':
        return <circle key={id} cx={X(primitive.x)} cy={Y(primitive.y)} r={3} fill={color} />;

      case 'segment':
        return (
          <line
            key={id}
            x1={X(primitive.x1)}
            y1={Y(primitive.y1)}
            x2={X(primitive.x2)}
            y2={Y(primitive.y2)}
            stroke={color}
          />
        );

      case 'vector':
        return (
          <Vector
            key={id}
            x1={X(primitive.x1)}
            y1={Y(primitive.y1)}
            x2={X(primitive.x2)}
            y2={Y(primitive.y2)}
            color={color}
          />
        );

      case 'line': {
        const { a, b } = primitive;

        return (
          <line
            key={id}
            x1={X(canvas.xmin)}
            y1={Y(a * canvas.xmin + b)}
            x2={X(canvas.xmax)}
            y2={Y(a * canvas.xmax + b)}
            stroke={color}
          />
        );
      }

      case 'circle':
        return (
          <ellipse
            key={id}
            cx={X(primitive.cx)}
            cy={Y(primitive.cy)}
            rx={primitive.r * canvas.xunit}
            ry={primitive.r * canvas.yunit}
            stroke={color}
          />
        );

      case 'polyline':
        return <polyline key={id} points={toPoints(primitive.points)} stroke={color} />;

      case 'polygon':
        return <polygon key={id} points={toPoints(primitive.points)} stroke={color} />;

      case 'function':
        return <path key={id} d={functionPath(primitive.expression)} stroke={color} />;

      case 'label':
        return (
          <text key={id} x={X(primitive.x)} y={Y(primitive.y)} fontSize={primitive.size} fill={color}>
            {primitive.text}
          </text>
        );
    }
  }

  const gridLines = [];

  for (let x = Math.ceil(canvas.xmin); x <= canvas.xmax; x++) {
    gridLines.push(<line key={`x${x}`} x1={X(x)} y1={0} x2={X(x)} y2={height} />);
  }

  for (let y = Math.ceil(canvas.ymin); y <= canvas.ymax; y++) {
    gridLines.push(<line key={`y${y}`} x1={0} y1={Y(y)} x2={width} y2={Y(y)} />);
  }

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
      fontFamily="'Times New Roman', serif"
      textAnchor="middle"
      dominantBaseline="central"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L10,5 L0,10 Z" fill={colors.axis} />
        </marker>
      </defs>

      <rect width={width} height={height} fill={colors.background} />

      {canvas.grid && <g stroke={colors.grid}>{gridLines}</g>}

      {canvas.axes && (
        <g stroke={colors.axis} markerEnd="url(#arrow)">
          <line x1={0} y1={Y(0)} x2={width - 4} y2={Y(0)} />
          <line x1={X(0)} y1={height} x2={X(0)} y2={4} />
        </g>
      )}

      {canvas.primitives.filter((primitive) => !primitive.hidden).map(renderPrimitive)}
    </svg>
  );
}
