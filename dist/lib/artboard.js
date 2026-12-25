// Draws the picture: color at the bottom, lines on top.
import { SCALE, WIDTH, HEIGHT, shapeSize, shapeCorners, findRegions, carryColors, packArtwork, unpackArtwork, applyFills } from './regions.js';

const HISTORY_LIMIT = 200;
export const LINE_COLOR = '#000000';

const toRGB = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const drawLines = (ctx, shapes, scale, color = LINE_COLOR) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = SCALE;
  ctx.lineJoin = 'round';
  const inset = SCALE / 2;
  for (const shape of shapes) {
    const { w, h } = shapeSize(shape);
    const [x, y, width, height] = [shape.x, shape.y, w, h].map((n) => n * scale);
    const corners = shapeCorners(shape);
    ctx.beginPath();
    if (corners) {
      corners.forEach(([cx, cy], i) => ctx[i ? 'lineTo' : 'moveTo'](cx * scale, cy * scale));
      ctx.closePath();
    } else if (shape.type === 'circle' || shape.type === 'oval') {
      ctx.ellipse(x + width / 2, y + height / 2, Math.max(0, width / 2 - inset), Math.max(0, height / 2 - inset), 0, 0, 2 * Math.PI);
    } else {
      ctx.rect(x + inset, y + inset, Math.max(0, width - SCALE), Math.max(0, height - SCALE));
    }
    ctx.stroke();
  }
};

const paintRegion = (ctx, regions, region, color, alpha = 255) => {
  const [left, top, right, bottom] = regions.boxes[region];
  if (right < left) return;
  const width = right - left + 1;
  const image = ctx.getImageData(left, top, width, bottom - top + 1);
  const [r, g, b] = color ? toRGB(color) : [0, 0, 0];
  const a = color ? alpha : 0;
  let i = 0;
  for (let y = top; y <= bottom; y++) {
    for (let p = y * WIDTH + left, end = p + width; p < end; p++, i += 4) {
      if (regions.owner[p] !== region) continue;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = a;
    }
  }
  ctx.putImageData(image, left, top);
};

const paintAll = (ctx, regions, colors) => {
  const image = ctx.createImageData(WIDTH, HEIGHT);
  const rgb = colors.map((color) => (color ? toRGB(color) : null));
  for (let p = 0; p < regions.owner.length; p++) {
    const color = rgb[regions.owner[p]];
    if (!color) continue;
    image.data[p * 4] = color[0];
    image.data[p * 4 + 1] = color[1];
    image.data[p * 4 + 2] = color[2];
    image.data[p * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
};

const addLayer = (parent, className, width, height, options) => {
  const layer = document.createElement('canvas');
  layer.className = `art-layer ${className}`;
  layer.width = width;
  layer.height = height;
  parent.appendChild(layer);
  return layer.getContext('2d', options);
};

export class Artboard {
  constructor(element) {
    this.element = element;
    this.colorLayer = addLayer(element, 'art-color', WIDTH, HEIGHT, { willReadFrequently: true });
    this.previewLayer = addLayer(element, 'art-preview', WIDTH, HEIGHT, { willReadFrequently: true });
    this.lineLayer = addLayer(element, 'art-lines', WIDTH, HEIGHT);
    this.undoStack = [];
    this.redoStack = [];
    this.previewed = 0;
    this.lineColor = LINE_COLOR;
    this.linesShown = true;
    this.onChange = () => {};
    this.show([], null);
  }

  // ------------------------------------------------ Drawing
  show(shapes, colors) {
    this.clearPreview();
    if (shapes !== this.shapes) {
      this.shapes = shapes;
      this.regions = findRegions(shapes);
      this.drawLines();
    }
    this.colors = colors ?? this.regions.seeds.map(() => null);
    paintAll(this.colorLayer, this.regions, this.colors);
  }

  drawLines() {
    this.lineLayer.clearRect(0, 0, WIDTH, HEIGHT);
    drawLines(this.lineLayer, this.shapes, SCALE, this.lineColor);
  }

  // The color under the lines already reaches from one space to the next,
  // so hiding the lines leaves no gaps.
  showLines(shown) {
    this.linesShown = shown;
    this.lineLayer.canvas.hidden = !shown;
  }

  colorLines(color) {
    this.lineColor = color;
    this.drawLines();
  }

  open(canvasData) {
    const { shapes, fills, lineColor, linesHidden } = unpackArtwork(canvasData);
    this.lineColor = lineColor ?? LINE_COLOR;
    this.showLines(!linesHidden);
    this.show(shapes, null);
    this.show(shapes, applyFills(this.regions, fills));
  }

  pack() {
    return packArtwork(this.shapes, this.regions, this.colors, this.lineColor, !this.linesShown);
  }

  // ------------------------------------------------ Changing
  addShapes(newShapes) {
    if (!newShapes.length) return;
    this.remember();
    const before = this.regions;
    const colors = this.colors;
    this.show([...this.shapes, ...newShapes], null);
    this.show(this.shapes, carryColors(before, colors, this.regions));
    this.onChange();
  }

  fill(region, color) {
    if (!region || this.colors[region] === color) return;
    this.remember();
    this.clearPreview();
    this.colors = this.colors.with(region, color);
    paintRegion(this.colorLayer, this.regions, region, color);
    this.onChange();
  }

  clear() {
    if (!this.shapes.length && !this.colors.some(Boolean)) return;
    this.remember();
    this.show([], null);
    this.onChange();
  }

  // Take every color off and keep the shapes, to try a new palette.
  clearColors() {
    if (!this.colors.some(Boolean)) return;
    this.remember();
    this.show(this.shapes, null);
    this.onChange();
  }

  // ------------------------------------------------ Undo and redo
  remember() {
    this.undoStack.push({ shapes: this.shapes, colors: this.colors });
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }

  step(from, to) {
    const previous = from.pop();
    if (!previous) return;
    to.push({ shapes: this.shapes, colors: this.colors });
    this.show(previous.shapes, previous.colors);
    this.onChange();
  }

  undo() { this.step(this.undoStack, this.redoStack); }
  redo() { this.step(this.redoStack, this.undoStack); }

  // ------------------------------------------------ Pointing
  regionAt(event) {
    const box = this.element.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.left) / box.width) * WIDTH);
    const y = Math.floor(((event.clientY - box.top) / box.height) * HEIGHT);
    if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return 0;
    return this.regions.owner[y * WIDTH + x];
  }

  preview(region, color) {
    if (region === this.previewed && color === this.previewColor) return;
    this.clearPreview();
    if (!region) return;
    paintRegion(this.previewLayer, this.regions, region, color, 120);
    this.previewed = region;
    this.previewColor = color;
  }

  clearPreview() {
    if (!this.previewed) return;
    this.previewLayer.clearRect(0, 0, WIDTH, HEIGHT);
    this.previewed = 0;
  }
}

// A small flat copy of a saved drawing, for the gallery.
export const drawThumbnail = (parent, canvasData, width, height) => {
  const { shapes, fills, lineColor, linesHidden } = unpackArtwork(canvasData);
  const thumbnail = addLayer(parent, 'art-thumbnail', width, height);
  if (fills.length) {
    const full = new OffscreenCanvas(WIDTH, HEIGHT);
    const regions = findRegions(shapes);
    paintAll(full.getContext('2d'), regions, applyFills(regions, fills));
    thumbnail.drawImage(full, 0, 0, width, height);
  }
  if (!linesHidden) drawLines(thumbnail, shapes, (width / WIDTH) * SCALE, lineColor);
};
