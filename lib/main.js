import { Artboard } from './artboard.js';
import { setUpPaintTools } from './paint-tools.js';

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
