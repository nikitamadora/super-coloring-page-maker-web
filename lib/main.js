import { Artboard } from './artboard.js';
import { setUpPaintTools } from './paint-tools.js';
import { saveDrawing, replaceDrawing, getDrawing, links } from './gallery-api.js';
import { shapeCorners } from './regions.js';

document.addEventListener('DOMContentLoaded', () => {
  console.log('Hello Developer! Check out my GitHub, and feel free to play around!');
});

// ----------------------------------------------------
//                    Canvas Logic
// ----------------------------------------------------

const artboard = new Artboard(document.querySelector('.canvas'));
const paintTools = setUpPaintTools(artboard);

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
  if (onPhone.matches) foldShapes(true); // step one is done, so it steps aside
};

canvasForm.addEventListener('submit', createCanvas);

// ------------------------------------------- Folding, on phones
// Create shapes folds away after Create!, and the extra tools wait behind Tools.
// On wider screens the toggles are hidden and none of this shows.
const onPhone = window.matchMedia('(max-width: 700px)');
const shapesPanel = document.querySelector('.shapes');
const shapesToggle = document.querySelector('#shapes-toggle');
const toolbar = document.querySelector('#toolbar');
const toolsToggle = document.querySelector('#tools-toggle');

function foldShapes(folded) {
  shapesPanel.classList.toggle('is-folded', folded);
  shapesToggle.setAttribute('aria-expanded', String(!folded));
}

shapesToggle.addEventListener('click', () => foldShapes(!shapesPanel.classList.contains('is-folded')));
toolsToggle.addEventListener('click', () => {
  toolsToggle.setAttribute('aria-expanded', String(toolbar.classList.toggle('is-open')));
});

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

// --------------------------------------------- Add to Gallery
// The public copy on GitHub has no gallery, so it has no button either.

const collectionButton = document.querySelector('#collection-btn');
if (collectionButton) setUpGallery();

function setUpGallery() {
  const modal = document.querySelector('#save-modal');
  const ask = document.querySelector('#save-ask');
  const result = document.querySelector('#save-result');
  const message = document.querySelector('#save-message');
  const galleryLink = document.querySelector('#save-link');
  const yesButton = document.querySelector('#save-yes');

  // Kita, editing a drawing that is already in the gallery: ?edit=<its id>
  const editId = new URLSearchParams(window.location.search).get('edit');
  let editing = false;

  const show = (text, done = true) => {
    message.textContent = text;
    ask.hidden = true;
    result.hidden = false;
    galleryLink.hidden = !done;
    modal.classList.add('popop-show');
  };

  const save = async () => {
    yesButton.disabled = collectionButton.disabled = true;
    try {
      if (editing) await replaceDrawing(editId, artboard.pack());
      else await saveDrawing(artboard.pack());
      show(editing ? 'Your changes are saved.' : 'Your drawing is in the Gallery!');
    } catch (error) {
      show(error.message, false);
    }
    yesButton.disabled = collectionButton.disabled = false;
  };

  collectionButton.addEventListener('click', () => {
    if (!artboard.shapes.length) return show('Add some shapes first! A blank page can\u2019t go in the Gallery.', false);
    if (editing) return save();
    ask.hidden = false;
    result.hidden = true;
    modal.classList.add('popop-show');
  });
  yesButton.addEventListener('click', save);
  galleryLink.href = links.gallery;
  modal.querySelectorAll('.save-close').forEach((button) =>
    button.addEventListener('click', () => modal.classList.remove('popop-show')));

  if (editId) {
    getDrawing(editId)
      .then((drawing) => {
        if (!drawing.admin) return;
        artboard.open(drawing.data);
        paintTools.syncLines();
        editing = true;
        collectionButton.querySelector('span').textContent = 'Save changes';
      })
      .catch((error) => show(error.message, false));
  }
}
