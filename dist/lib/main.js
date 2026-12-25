import { Artboard } from './artboard.js';
import { setUpPaintTools } from './paint-tools.js';
import { saveDrawing, replaceDrawing, getDrawing, links } from './gallery-api.js';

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

// Each Create! adds a new layer of shapes on top of what is already there.
const createCanvas = (e) => {
  e.preventDefault();
  let userShapeChoice = canvasForm.querySelector('input[type=radio]:checked').value;
  let numShapes = numShapesEl.value;
  let newShapes = [];
  for (let i = 0; i < numShapes; i++) {
    newShapes.push({
      id: i,
      type: userShapeChoice,
      x: getRandomNum(-100, 500),
      y: getRandomNum(-100, 600),
      h: getRandomNum(3, 350),
      w: getRandomNum(3, 350)
    });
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
        collectionButton.textContent = 'Save changes';
      })
      .catch((error) => show(error.message, false));
  }
}
