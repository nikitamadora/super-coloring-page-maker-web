import { Artboard } from './artboard.js';
import { setUpPaintTools } from './paint-tools.js';
import { shapeCorners } from './regions.js';

document.addEventListener('DOMContentLoaded', () => {
  console.log('Hello Developer! Check out my GitHub, and feel free to play around!');
});

// ----------------------------------------------------
//                    Canvas Logic
// ----------------------------------------------------

const artboard = new Artboard(document.querySelector('.canvas'));
setUpPaintTools(artboard);

const canvasForm = document.querySelector('#canvas-form');
let numShapesEl = document.querySelector('#num-shapes');

let getRandomNum = (min, max) => {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min)) + min;
};

// ------------------------------------------- Shape options
const pick = (name) => canvasForm.querySelector(`input[name=${name}]:checked`).value;
const sameSize = document.querySelector('#same-size');
const tilt = document.querySelector('#tilt');
const starPoints = document.querySelector('#star-points');
const starDepth = document.querySelector('#star-depth');
const starPreview = document.querySelector('#star-preview');
const optionGroups = document.querySelectorAll('[data-for]');

const starDepthNow = () => 0.9 - Number(starDepth.value) / 100; // slider: more = pointier

const showOptions = () => {
  const shape = pick('shape');
  optionGroups.forEach((group) => { group.hidden = !group.dataset.for.split(' ').includes(shape); });
  document.querySelector('#star-points-value').textContent = starPoints.value;
  const corners = shapeCorners({ type: 'star', x: 4, y: 4, w: 92, points: starPoints.value, depth: starDepthNow() });
  starPreview.setAttribute('points', corners.map((corner) => corner.map((n) => n.toFixed(1)).join(',')).join(' '));
};
canvasForm.addEventListener('input', showOptions);
showOptions();

// How each kind of triangle is built: [height for a width, where the top corner leans]
const TRIANGLES = {
  equal: (w) => [w * Math.sqrt(3) / 2, 0.5],
  right: () => [getRandomNum(20, 350), Math.random() < 0.5 ? 0 : 1],
  tall: (w) => [w * (1.4 + Math.random() * 1.2), 0.5],
  mixed: () => [getRandomNum(20, 350), Math.random()],
};

// Each Create! adds a new layer of shapes on top of what is already there.
const createCanvas = (e) => {
  e.preventDefault();
  const type = pick('shape');
  const pointy = type === 'triangle' || type === 'star';
  const numShapes = numShapesEl.value;
  const newShapes = [];
  let first = null; // with "same size" on, every shape copies the first one's size
  for (let i = 0; i < numShapes; i++) {
    const shape = {
      id: i,
      type,
      x: getRandomNum(-100, 500),
      y: getRandomNum(-100, 600),
      h: getRandomNum(3, 350),
      w: getRandomNum(3, 350),
    };
    if (type === 'triangle') {
      shape.w = getRandomNum(30, 350);
      const [h, lean] = TRIANGLES[pick('triangle')](shape.w);
      shape.h = Math.round(Math.min(h, 500));
      shape.lean = Math.round(lean * 100) / 100;
    }
    if (type === 'star') {
      shape.w = getRandomNum(40, 350);
      shape.points = Number(starPoints.value);
      shape.depth = Math.round(starDepthNow() * 100) / 100;
    }
    if (sameSize.checked) {
      first ??= { w: Math.max(shape.w, 60), h: Math.max(shape.h, 60), lean: shape.lean };
      shape.w = first.w;
      shape.h = type === 'triangle' && pick('triangle') === 'equal' ? Math.round(first.w * Math.sqrt(3) / 2) : first.h;
      if (type === 'triangle') shape.lean = first.lean;
    }
    if (pointy && tilt.checked) shape.turn = getRandomNum(0, 360);
    newShapes.push(shape);
  }
  artboard.addShapes(newShapes);
};

canvasForm.addEventListener('submit', createCanvas);

// ------------------------------------------- Clear Canvas
const clearButton = document.querySelector('#clear-button');

clearButton.addEventListener('click', () => artboard.clear());

// --------------------------------
//             Buttons
// --------------------------------
// --------------------------------------- Print / Screenshot View
const printButton = document.querySelector('#print-btn');
printButton.addEventListener('click', () => {
  window.print();
});

// --------------------------------------------- Add to Collection

const collectionButton = document.querySelector('#collection-btn');

const addToCollection = () => {
  if (artboard.shapes.length > 0) {
    let exportableData = new URLSearchParams();
    exportableData.append("canvasData", artboard.pack());

    let postOptions = {
      method: 'POST',
      body: exportableData,
      redirect: 'follow'
    };

    fetch("/api/v1/artboard", postOptions)
      .then(response => response.json())
      .then(result => console.log(result))
      .catch(error => console.log('error', error));
    
    alert('Thank you for your submission!');
  } else {
    alert('Sorry! As subjectively lovely as a blank canvas is, you may not submit one to the collection.');
  }
};

// The public site has no gallery, so it has no button either.
collectionButton?.addEventListener('click', addToCollection);
