import { NumberField } from './Field';
import Icon from './Icon';
import type { Canvas } from './types';

type SettingsProps = {
  canvas: Canvas;
  onChange: (canvas: Canvas) => void;
};

export default function Settings({ canvas, onChange }: SettingsProps) {
  return (
    <div className="settings">
      <div className="row">
        <span>x-axis</span> [
        <NumberField value={canvas.xmin} max={canvas.xmax} onChange={(xmin) => onChange({ ...canvas, xmin })} />
        ,
        <NumberField value={canvas.xmax} min={canvas.xmin} onChange={(xmax) => onChange({ ...canvas, xmax })} />
        ]
        <NumberField value={canvas.xunit} min={0} onChange={(xunit) => onChange({ ...canvas, xunit })} />
        px/unit
      </div>

      <div className="row">
        <span>y-axis</span> [
        <NumberField value={canvas.ymin} max={canvas.ymax} onChange={(ymin) => onChange({ ...canvas, ymin })} />
        ,
        <NumberField value={canvas.ymax} min={canvas.ymin} onChange={(ymax) => onChange({ ...canvas, ymax })} />
        ]
        <NumberField value={canvas.yunit} min={0} onChange={(yunit) => onChange({ ...canvas, yunit })} />
        px/unit
      </div>

      <div className="row">
        <span>grid</span>
        <button
          title={canvas.grid ? 'Hide grid' : 'Show grid'}
          onClick={() => onChange({ ...canvas, grid: !canvas.grid })}
        >
          <Icon name={canvas.grid ? 'visible' : 'hidden'} />
        </button>
      </div>

      <div className="row">
        <span>axes</span>
        <button
          title={canvas.axes ? 'Hide axes' : 'Show axes'}
          onClick={() => onChange({ ...canvas, axes: !canvas.axes })}
        >
          <Icon name={canvas.axes ? 'visible' : 'hidden'} />
        </button>
      </div>
    </div>
  );
}
