import { Artboard } from './artboard.js';

document.addEventListener('DOMContentLoaded', () => {
  const API_BASE = '/api/v1';
  const artboardId = window.location.pathname.split('/')[2];
  const canvas = document.querySelector('.canvas');

  const fetchData = () => {
    fetch(`${API_BASE}/artboard/${artboardId}`)
      .then((stream) => stream.json())
      .then(res => recreateCanvas(res))
      .catch(error => console.log('error', error));
  };

  fetchData();

  const recreateCanvas = (canvasObj) => {
    new Artboard(canvas).open(canvasObj.canvasData);
  };
});
