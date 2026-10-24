import { Field, NumberField } from './Field';
import Icon from './Icon';
import { tryParse } from './parser';
import type { Coord, Shape } from './types';

type CoordinatesProps = {
  x: number;
  y: number;
  onChange: (x: number, y: number) => void;
};

function Coordinates({ x, y, onChange }: CoordinatesProps) {
  return (
    <span>
      (<NumberField value={x} onChange={(x) => onChange(x, y)} />,
      <NumberField value={y} onChange={(y) => onChange(x, y)} />)
    </span>
  );
}

type PointsProps = {
  points: Coord[];
  min: number;
  onChange: (points: Coord[]) => void;
};

function Points({ points, min, onChange }: PointsProps) {
  const [lastX, lastY] = points[points.length - 1];

  function update(index: number, point: Coord) {
    onChange(points.map((p, i) => (i === index ? point : p)));
  }

  return (
    <>
      {points.map(([x, y], index) => (
        <Coordinates key={index} x={x} y={y} onChange={(x, y) => update(index, [x, y])} />
      ))}

      <span className="stepper">
        <button title="Add point" onClick={() => onChange([...points, [lastX + 1, lastY]])}>
          +
        </button>

        <button title="Remove last point" disabled={points.length <= min} onClick={() => onChange(points.slice(0, -1))}>
          −
        </button>
      </span>
    </>
  );
}

type ShapeItemProps = {
  shape: Shape;
  foreground: string;
  dragging: boolean;
  onChange: (shape: Shape) => void;
  onDelete: () => void;
  onDragStart: (event: React.PointerEvent) => void;
};

export default function ShapeItem({ shape, foreground, dragging, onChange, onDelete, onDragStart }: ShapeItemProps) {
  function inputs() {
    switch (shape.type) {
      case 'point':
        return <Coordinates x={shape.x} y={shape.y} onChange={(x, y) => onChange({ ...shape, x, y })} />;

      case 'segment':
      case 'vector':
        return (
          <>
            <Coordinates x={shape.x1} y={shape.y1} onChange={(x1, y1) => onChange({ ...shape, x1, y1 })} />
            <Coordinates x={shape.x2} y={shape.y2} onChange={(x2, y2) => onChange({ ...shape, x2, y2 })} />
          </>
        );

      case 'line':
        return (
          <>
            <span>y =</span>
            <NumberField value={shape.a} onChange={(a) => onChange({ ...shape, a })} />
            <span>x +</span>
            <NumberField value={shape.b} onChange={(b) => onChange({ ...shape, b })} />
          </>
        );

      case 'circle':
        return (
          <>
            <span>center</span>
            <Coordinates x={shape.cx} y={shape.cy} onChange={(cx, cy) => onChange({ ...shape, cx, cy })} />
            <span>radius</span>
            <NumberField value={shape.r} min={0} onChange={(r) => onChange({ ...shape, r })} />
          </>
        );

      case 'polyline':
      case 'polygon':
        return (
          <Points
            points={shape.points}
            min={shape.type === 'polygon' ? 3 : 2}
            onChange={(points) => onChange({ ...shape, points })}
          />
        );

      case 'function':
        return (
          <Field
            multiline
            value={shape.expression}
            format={(expression: string) => expression}
            parse={(text: string) => (tryParse(text) === null ? null : text)}
            onChange={(expression) => onChange({ ...shape, expression })}
          />
        );

      case 'label':
        return (
          <>
            <Field
              multiline
              value={shape.text}
              format={(text: string) => text}
              parse={(text: string) => text}
              onChange={(text) => onChange({ ...shape, text })}
            />
            <span>at</span>
            <Coordinates x={shape.x} y={shape.y} onChange={(x, y) => onChange({ ...shape, x, y })} />
            <span>size</span>
            <NumberField value={shape.size} min={0} onChange={(size) => onChange({ ...shape, size })} />
          </>
        );
    }
  }

  return (
    <li
      className={['shape', shape.hidden && 'hidden', dragging && 'dragging'].filter(Boolean).join(' ')}
      data-id={shape.id}
    >
      <input
        type="color"
        value={shape.color ?? foreground}
        onChange={(event) => onChange({ ...shape, color: event.target.value })}
      />
      <Icon name={shape.type} color={shape.color ?? foreground} />
      <div className="inputs">{inputs()}</div>
      <div className="actions">
        <button className="button subtle drag" title="Drag to reorder" onPointerDown={onDragStart}>
          <Icon name="grip" />
        </button>
        <button
          className="button subtle"
          title={shape.hidden ? 'Show' : 'Hide'}
          onClick={() => onChange({ ...shape, hidden: !shape.hidden })}
        >
          <Icon name={shape.hidden ? 'hidden' : 'visible'} />
        </button>
        <button className="button subtle delete" title="Delete" onClick={onDelete}>
          <Icon name="delete" />
        </button>
      </div>
    </li>
  );
}
