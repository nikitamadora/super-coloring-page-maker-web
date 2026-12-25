// Finds the closed areas between the lines. No DOM in here, so it can be tested with Node.
//
// Every shape, whichever layer it came from, is traced onto one shared grid. Lines from a
// new layer therefore join up with the older ones, and each space between them is a region.

export const SCALE = 2; // grid pixels per canvas pixel
export const WIDTH = 625 * SCALE;
export const HEIGHT = 750 * SCALE;

const MIN_REGION = 12; // specks smaller than this are treated as part of the line

const isRound = (shape) => shape.type === 'circle' || shape.type === 'oval';

// Squares, circles and stars only use their width.
const ONE_SIZE = ['square', 'circle', 'star'];
export const shapeSize = (shape) => ({
  w: Number(shape.w),
  h: Number(ONE_SIZE.includes(shape.type) ? shape.w : shape.h),
});

// The corners of a triangle or a star, in canvas pixels. Other shapes have none.
//   triangle  lean says where the top corner sits along the width: 0 left, 0.5 middle, 1 right
//   star      points is how many tips; depth is how far in the dips go (small = pointy)
//   turn      degrees the shape is turned around its middle
export const shapeCorners = (shape) => {
  const { w, h } = shapeSize(shape);
  const cx = shape.x + w / 2;
  const cy = shape.y + h / 2;
  let corners;
  if (shape.type === 'triangle') {
    const lean = Number(shape.lean ?? 0.5);
    corners = [[shape.x + lean * w, shape.y], [shape.x + w, shape.y + h], [shape.x, shape.y + h]];
  } else if (shape.type === 'star') {
    const points = Number(shape.points ?? 5);
    const depth = Number(shape.depth ?? 0.45);
    corners = [];
    for (let i = 0; i < points * 2; i++) {
      const radius = (w / 2) * (i % 2 ? depth : 1);
      const angle = (i * Math.PI) / points - Math.PI / 2;
      corners.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  } else {
    return null;
  }
  const turn = (Number(shape.turn ?? 0) * Math.PI) / 180;
  if (!turn) return corners;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return corners.map(([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos]);
};

const traceLines = (shapes) => {
  const lines = new Uint8Array(WIDTH * HEIGHT);

  const block = (left, top, width, height) => {
    const right = Math.min(WIDTH, left + width);
    const bottom = Math.min(HEIGHT, top + height);
    for (let y = Math.max(0, top); y < bottom; y++) {
      for (let x = Math.max(0, left); x < right; x++) lines[y * WIDTH + x] = 1;
    }
  };

  for (const shape of shapes) {
    const size = shapeSize(shape);
    const x = Math.round(shape.x * SCALE);
    const y = Math.round(shape.y * SCALE);
    const w = Math.round(size.w * SCALE);
    const h = Math.round(size.h * SCALE);

    const corners = shapeCorners(shape);
    if (corners) {
      // Walk each side in steps under one pixel long, like the round shapes below.
      corners.forEach(([ax, ay], i) => {
        const [bx, by] = corners[(i + 1) % corners.length];
        const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * SCALE * 1.5) + 1;
        for (let step = 0; step <= steps; step++) {
          const px = (ax + ((bx - ax) * step) / steps) * SCALE;
          const py = (ay + ((by - ay) * step) / steps) * SCALE;
          block(Math.round(px) - 1, Math.round(py) - 1, SCALE, SCALE);
        }
      });
    } else if (isRound(shape)) {
      const rx = w / 2 - SCALE / 2;
      const ry = h / 2 - SCALE / 2;
      // Steps are under one pixel long, so the traced outline never has a gap.
      const steps = Math.ceil(2 * Math.PI * Math.max(rx, ry) * 1.2) + 8;
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * 2 * Math.PI;
        const px = x + w / 2 + rx * Math.cos(angle);
        const py = y + h / 2 + ry * Math.sin(angle);
        block(Math.round(px) - 1, Math.round(py) - 1, SCALE, SCALE);
      }
    } else {
      block(x, y, w, SCALE);
      block(x, y + h - SCALE, w, SCALE);
      block(x, y, SCALE, h);
      block(x + w - SCALE, y, SCALE, h);
    }
  }
  return lines;
};

// Returns:
//   owner  for every grid pixel, the number of the region it belongs to (from 1)
//   seeds  for every region, one pixel that is safely inside it
//   boxes  for every region, the rectangle around it: [left, top, right, bottom]
export const findRegions = (shapes) => {
  const total = WIDTH * HEIGHT;
  const lines = traceLines(shapes);
  const owner = new Int32Array(total);
  const queue = new Int32Array(total);
  const seeds = [-1];

  const spread = (from, to, canEnter) => {
    let end = to;
    for (let i = from; i < end; i++) {
      const p = queue[i];
      const x = p % WIDTH;
      const region = owner[p];
      const visit = (next) => {
        if (owner[next] === 0 && canEnter(next)) {
          owner[next] = region;
          queue[end++] = next;
        }
      };
      if (x > 0) visit(p - 1);
      if (x < WIDTH - 1) visit(p + 1);
      if (p >= WIDTH) visit(p - WIDTH);
      if (p < total - WIDTH) visit(p + WIDTH);
    }
    return end;
  };

  const notALine = (p) => lines[p] === 0;
  for (let start = 0; start < total; start++) {
    if (lines[start] || owner[start]) continue;
    owner[start] = seeds.length;
    queue[0] = start;
    const size = spread(0, 1, notALine);
    if (size < MIN_REGION) {
      for (let i = 0; i < size; i++) {
        owner[queue[i]] = 0;
        lines[queue[i]] = 1;
      }
    } else {
      seeds.push(start);
    }
  }

  // Share the pixels under each line between the regions beside it, so color always
  // reaches the line, and a click that lands right on a line still finds a space.
  let count = 0;
  for (let p = 0; p < total; p++) if (owner[p]) queue[count++] = p;
  spread(0, count, () => true);

  const boxes = seeds.map(() => [WIDTH, HEIGHT, -1, -1]);
  for (let p = 0; p < total; p++) {
    const box = boxes[owner[p]];
    const x = p % WIDTH;
    const y = (p - x) / WIDTH;
    if (x < box[0]) box[0] = x;
    if (y < box[1]) box[1] = y;
    if (x > box[2]) box[2] = x;
    if (y > box[3]) box[3] = y;
  }

  return { owner, seeds, boxes };
};

// When new lines split a colored space, each piece keeps the color it already had.
export const carryColors = (before, colors, after) =>
  after.seeds.map((seed) => (seed < 0 ? null : colors[before.owner[seed]] ?? null));

// ------------------------------------------------ Saving and opening

// lineColor and linesHidden are only saved when they differ from plain black lines.
export const packArtwork = (shapes, regions, colors, lineColor, linesHidden) => {
  const fills = [];
  regions.seeds.forEach((seed, region) => {
    if (colors[region]) fills.push([seed, colors[region]]);
  });
  return JSON.stringify({ version: 2, shapes, fills, lineColor, linesHidden: linesHidden || undefined });
};

// Version 1 drawings are a plain list of shapes with no color.
export const unpackArtwork = (canvasData) => {
  const data = JSON.parse(canvasData);
  if (Array.isArray(data)) return { shapes: data, fills: [] };
  const { shapes, fills, lineColor, linesHidden } = data;
  return { shapes, fills, lineColor, linesHidden };
};

export const applyFills = (regions, fills) => {
  const colors = regions.seeds.map(() => null);
  for (const [seed, color] of fills) colors[regions.owner[seed]] = color;
  return colors;
};
