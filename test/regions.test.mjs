import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDTH, HEIGHT, SCALE, findRegions, carryColors, packArtwork, unpackArtwork, applyFills } from '../_javascript/regions.js';

const square = (x, y, w) => ({ type: 'square', x, y, w, h: 1 });
const at = (regions, x, y) => regions.owner[y * SCALE * WIDTH + x * SCALE];
const count = (regions) => regions.seeds.length - 1;

test('an empty page is one space', () => assert.equal(count(findRegions([])), 1));

test('two overlapping squares make four spaces', () => {
  const regions = findRegions([square(100, 100, 100), square(150, 150, 100)]);
  assert.equal(count(regions), 4);
  assert.notEqual(at(regions, 110, 110), at(regions, 175, 175));
});

test('lines from a new layer join the older ones, and the pieces keep their color', () => {
  const first = [square(100, 100, 200)];
  const before = findRegions(first);
  const colors = before.seeds.map(() => null);
  colors[at(before, 200, 200)] = '#ff0000';

  const after = findRegions([...first, square(200, 200, 200)]);
  const carried = carryColors(before, colors, after);
  const [overlap, oldPart, newPart] = [[250, 250], [150, 150], [350, 350]].map(([x, y]) => at(after, x, y));
  assert.equal(new Set([overlap, oldPart, newPart]).size, 3);
  assert.equal(carried[overlap], '#ff0000');
  assert.equal(carried[oldPart], '#ff0000');
  assert.equal(carried[newPart], null);
});

test('ovals and circles of every size are sealed', () => {
  for (let w = 8; w < 350; w += 29) {
    for (const h of [8, 23, 90, 349]) {
      const regions = findRegions([{ type: 'oval', x: 101, y: 102, w, h }]);
      assert.notEqual(at(regions, 101 + (w >> 1), 102 + (h >> 1)), at(regions, 0, 0), `${w} by ${h} leaks`);
    }
  }
});

test('every pixel belongs to a space', () => {
  const regions = findRegions([square(-50, -50, 300), square(400, 500, 349)]);
  assert.ok(regions.owner.every((region) => region > 0));
  assert.equal(regions.owner.length, WIDTH * HEIGHT);
});

test('a saved drawing opens with the same colors, and old drawings still open', () => {
  const shapes = [square(100, 100, 100), square(150, 150, 100)];
  const regions = findRegions(shapes);
  const colors = regions.seeds.map((_, i) => (i % 2 ? '#123456' : null));
  const opened = unpackArtwork(packArtwork(shapes, regions, colors));
  assert.deepEqual(applyFills(findRegions(opened.shapes), opened.fills), colors);
  assert.deepEqual(unpackArtwork(JSON.stringify(shapes)), { shapes, fills: [] });
});

test('triangles and stars of every size and tilt are sealed', () => {
  const outside = (regions) => at(regions, 0, 0);
  for (const w of [14, 40, 133, 349]) {
    for (const turn of [0, 17, 90, 211]) {
      for (const lean of [0, 0.37, 1]) {
        const h = w + 9;
        const regions = findRegions([{ type: 'triangle', x: 150, y: 160, w, h, lean, turn }]);
        // a point a little way from the middle of the base toward the top corner is always inside
        const [mx, my] = [150 + w / 2, 160 + h / 2];
        const [bx, by] = [150 + w / 2, 160 + h];
        const [tx, ty] = [150 + lean * w, 160];
        const [ix, iy] = [bx + (tx - bx) * 0.4, by + (ty - by) * 0.4];
        const r = (turn * Math.PI) / 180;
        const px = Math.round(mx + (ix - mx) * Math.cos(r) - (iy - my) * Math.sin(r));
        const py = Math.round(my + (ix - mx) * Math.sin(r) + (iy - my) * Math.cos(r));
        assert.notEqual(at(regions, px, py), outside(regions), `triangle ${w} lean ${lean} turn ${turn} leaks`);
      }
      for (const points of [3, 5, 12]) {
        const regions = findRegions([{ type: 'star', x: 150, y: 160, w: w + 20, points, depth: 0.2, turn }]);
        const middle = Math.round(150 + (w + 20) / 2);
        assert.notEqual(at(regions, middle, middle + 10), outside(regions), `star ${w} with ${points} points leaks`);
      }
    }
  }
});
