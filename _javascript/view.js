import { Artboard } from './artboard.js';
import { getDrawing } from './gallery-api.js';

const id = new URLSearchParams(window.location.search).get('id');
const canvas = document.querySelector('.canvas');
const note = document.querySelector('#view-note');

getDrawing(id ?? '')
  .then((drawing) => new Artboard(canvas).open(drawing.data))
  .catch((error) => {
    canvas.hidden = true;
    note.textContent = error.message;
  });

document.querySelector('#print-btn').addEventListener('click', () => window.print());
