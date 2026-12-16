import { drawThumbnail } from './artboard.js';

document.addEventListener('DOMContentLoaded', () => {
  const API_BASE = '/api/v1';
  const galleryGrid = document.querySelector('#gallery-grid');

  const fetchData = () => {
    fetch(`${API_BASE}/artboard/`)
      .then(stream => stream.json())
      .then(res => createGalleryItems(res))
      .catch(error => console.log('error', error));
  };

  fetchData();

  const createGalleryItems = (galleryData) => {
    // galleryData is array from GET req
    galleryData.forEach(galleryObj => {
      // create div element for gallery
      let galleryItem = document.createElement('a');
      let artworkID = galleryObj._id;
      galleryItem.classList.add('gallery-item');
      galleryItem.setAttribute('href', `/view/${artworkID}`);

      // draw the artwork, with its colors
      drawThumbnail(galleryItem, galleryObj.canvasData, 412, 495);

      galleryGrid.appendChild(galleryItem);
    });
  };

});

//// Fetch index of all gallery entries
// Create an array to hold all of them
// Render the first six of them



// When someone clicks on the // TODO make See More button
// Render the next six entries
// When there are no more entries