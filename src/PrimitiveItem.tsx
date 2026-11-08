import { Field, NumberField } from './Field';
import Icon from './Icon';
import { tryLayoutMath } from './math/layout';
import { tryParse } from './parser';
import type { Coord, Primitive } from './types';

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

type PrimitiveItemProps = {
  primitive: Primitive;
  foreground: string;
  dragging: boolean;
  onChange: (primitive: Primitive) => void;
  onDelete: () => void;
  onDragStart: (event: React.PointerEvent) => void;
};

export default function PrimitiveItem({
  primitive,
  foreground,
  dragging,
  onChange,
  onDelete,
  onDragStart,
}: PrimitiveItemProps) {
  function inputs() {
    switch (primitive.type) {
      case 'point':
        return <Coordinates x={primitive.x} y={primitive.y} onChange={(x, y) => onChange({ ...primitive, x, y })} />;

      case 'segment':
      case 'vector':
        return (
          <>
            <Coordinates x={primitive.x1} y={primitive.y1} onChange={(x1, y1) => onChange({ ...primitive, x1, y1 })} />
            <Coordinates x={primitive.x2} y={primitive.y2} onChange={(x2, y2) => onChange({ ...primitive, x2, y2 })} />
          </>
        );

      case 'line':
        return (
          <>
            <span>y =</span>
            <NumberField value={primitive.a} onChange={(a) => onChange({ ...primitive, a })} />
            <span>x +</span>
            <NumberField value={primitive.b} onChange={(b) => onChange({ ...primitive, b })} />
          </>
        );

      case 'circle':
        return (
          <>
            <span>center</span>
            <Coordinates x={primitive.cx} y={primitive.cy} onChange={(cx, cy) => onChange({ ...primitive, cx, cy })} />
            <span>radius</span>
            <NumberField value={primitive.r} min={0} onChange={(r) => onChange({ ...primitive, r })} />
          </>
        );

      case 'polyline':
      case 'polygon':
        return (
          <Points
            points={primitive.points}
            min={primitive.type === 'polygon' ? 3 : 2}
            onChange={(points) => onChange({ ...primitive, points })}
          />
        );

      case 'function':
        return (
          <Field
            multiline
            value={primitive.expression}
            format={(expression: string) => expression}
            parse={(text: string) => (tryParse(text) === null ? null : text)}
            onChange={(expression) => onChange({ ...primitive, expression })}
          />
        );

      case 'label':
        return (
          <>
            <Field
              multiline
              value={primitive.text}
              format={(text: string) => text}
              parse={(text: string) => (tryLayoutMath(text) === null ? null : text)}
              onChange={(text) => onChange({ ...primitive, text })}
            />
            <span>at</span>
            <Coordinates x={primitive.x} y={primitive.y} onChange={(x, y) => onChange({ ...primitive, x, y })} />
            <span>size</span>
            <NumberField value={primitive.size} min={0} onChange={(size) => onChange({ ...primitive, size })} />
          </>
        );
    }
  }

  return (
    <li
      className={['primitive', primitive.hidden && 'hidden', dragging && 'dragging'].filter(Boolean).join(' ')}
      data-id={primitive.id}
    >
      <input
        type="color"
        value={primitive.color ?? foreground}
        onChange={(event) => onChange({ ...primitive, color: event.target.value })}
      />
      <Icon name={primitive.type} color={primitive.color ?? foreground} />
      <div className="inputs">{inputs()}</div>
      <div className="actions">
        <button className="button subtle drag" title="Drag to reorder" onPointerDown={onDragStart}>
          <Icon name="grip" />
        </button>
        <button
          className="button subtle"
          title={primitive.hidden ? 'Show' : 'Hide'}
          onClick={() => onChange({ ...primitive, hidden: !primitive.hidden })}
        >
          <Icon name={primitive.hidden ? 'hidden' : 'visible'} />
        </button>
        <button className="button subtle delete" title="Delete" onClick={onDelete}>
          <Icon name="delete" />
        </button>
      </div>
    </li>
  );
}
