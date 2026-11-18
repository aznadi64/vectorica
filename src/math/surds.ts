import { SURDS } from './glyphs';

type Shape = (lineEnd: number) => string;

function shape(path: string): Shape {
  return (lineEnd) => path.replaceAll('{lineEnd}', String(lineEnd));
}

const MAIN = shape(SURDS.sqrtMain);

const LARGE: [height: number, shape: Shape][] = [
  [1.2, shape(SURDS.sqrtSize1)],
  [1.8, shape(SURDS.sqrtSize2)],
  [2.4, shape(SURDS.sqrtSize3)],
  [3, shape(SURDS.sqrtSize4)],
];

const PADDING = 0.08;
const VIEWBOX_PADDING = 80;

function tallShape(viewBoxHeight: number): Shape {
  const stem = viewBoxHeight - VIEWBOX_PADDING - 40 - 14;
  const path = SURDS.sqrtTall.replace('{stem}', String(stem));
  return shape(path);
}

type Size = {
  shape: Shape;
  height: number;
  svgHeight: number;
  viewBoxHeight: number;
  advance: number;
  minWidth: number;
  sizeMultiplier: number;
};

export type Surd = {
  path: Shape;
  height: number;
  svgHeight: number;
  unit: number;
  advance: number;
  minWidth: number;
  ruleWidth: number;
};

const RULE_THICKNESS = 0.04;

function inLabelEms(size: Size, scale: number): Surd {
  const unit = size.svgHeight / size.viewBoxHeight;

  return {
    path: size.shape,
    height: size.height * scale,
    svgHeight: size.svgHeight * scale,
    unit: unit * scale,
    advance: size.advance * scale,
    minWidth: size.minWidth * scale,
    ruleWidth: RULE_THICKNESS * size.sizeMultiplier * scale,
  };
}

export function surd(height: number, scale: number): Surd {
  const labelHeight = height * scale;

  if (labelHeight < 1) {
    let sizeMultiplier = scale;

    if (height < 1) {
      sizeMultiplier = 1;
    } else if (height < 1.4) {
      sizeMultiplier = 0.7;
    }

    const size: Size = {
      shape: MAIN,
      height: 1 / sizeMultiplier,
      svgHeight: (1 + PADDING) / sizeMultiplier,
      viewBoxHeight: 1000 + VIEWBOX_PADDING,
      advance: 0.833 / sizeMultiplier,
      minWidth: 0.853,
      sizeMultiplier,
    };

    return inLabelEms(size, scale);
  }

  const large = LARGE.find(([largeHeight]) => labelHeight < largeHeight);

  if (large) {
    const [largeHeight, shape] = large;

    const size: Size = {
      shape,
      height: largeHeight / scale,
      svgHeight: (largeHeight + PADDING) / scale,
      viewBoxHeight: (1000 + VIEWBOX_PADDING) * largeHeight,
      advance: 1 / scale,
      minWidth: 1.02,
      sizeMultiplier: scale,
    };

    return inLabelEms(size, scale);
  }

  const viewBoxHeight = Math.floor(1000 * height) + VIEWBOX_PADDING;

  const size: Size = {
    shape: tallShape(viewBoxHeight),
    height,
    svgHeight: height + PADDING,
    viewBoxHeight,
    advance: 1.056,
    minWidth: 0.742,
    sizeMultiplier: scale,
  };

  return inLabelEms(size, scale);
}
