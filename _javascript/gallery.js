import { drawThumbnail } from './artboard.js';
import { listDrawings, hideDrawing, deleteDrawing, links } from './gallery-api.js';

const grid = document.querySelector('#gallery-grid');
const note = document.querySelector('#gallery-note');
const moreButton = document.querySelector('#gallery-more');
const adminNote = document.querySelector('#gallery-admin');

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const button = (label, onClick) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'mini-btn';
  element.textContent = label;
  element.addEventListener('click', () => onClick(element));
  return element;
};

// Kita's own buttons under each drawing. The server checks every one of them again.
const adminTools = (card, drawing) => {
  const tools = document.createElement('div');
  tools.className = 'gallery-tools';

  const showHidden = (hidden) => {
    card.classList.toggle('is-hidden', hidden);
    hideButton.textContent = hidden ? 'Show' : 'Hide';
  };
  const attempt = async (element, action) => {
    element.disabled = true;
    try {
      await action();
    } catch (error) {
      note.textContent = error.message;
    }
    element.disabled = false;
  };

  const hideButton = button('Hide', (element) => attempt(element, async () => {
    const hidden = !card.classList.contains('is-hidden');
    await hideDrawing(drawing.id, hidden);
    showHidden(hidden);
  }));

  const edit = document.createElement('a');
  edit.className = 'mini-btn';
  edit.href = links.edit(drawing.id);
  edit.textContent = 'Edit';

  // Deleting is for good, so it takes two presses.
  const deleteButton = button('Delete', (element) => {
    if (element.dataset.sure) return attempt(element, async () => {
      await deleteDrawing(drawing.id);
      card.remove();
    });
    element.dataset.sure = 'yes';
    element.textContent = 'Really delete?';
    setTimeout(() => {
      delete element.dataset.sure;
      element.textContent = 'Delete';
    }, 4000);
  });

  showHidden(Boolean(drawing.hidden));
  tools.append(hideButton, edit, deleteButton);
  return tools;
};

const addCard = (drawing, admin) => {
  const card = document.createElement('div');
  card.className = 'gallery-card';
  const picture = document.createElement('a');
  picture.className = 'gallery-item';
  picture.href = links.view(drawing.id);
  picture.setAttribute('aria-label', 'Open this drawing');
  drawThumbnail(picture, drawing.data, 412, 495);
  card.appendChild(picture);
  if (admin) card.appendChild(adminTools(card, drawing));
  grid.appendChild(card);
};

let next = null;

const loadPage = async () => {
  moreButton.hidden = true;
  note.textContent = 'Fetching drawings...';
  try {
    const page = await listDrawings(next);
    adminNote.hidden = !page.admin;
    for (const drawing of page.drawings) {
      try {
        addCard(drawing, page.admin);
      } catch (error) {
        console.log('A drawing would not open', drawing.id, error);
      }
      await nextFrame(); // one drawing per frame, so the page never freezes
    }
    next = page.next;
    moreButton.hidden = !next;
    note.textContent = grid.children.length ? '' : 'No drawings yet. Yours could be the first!';
  } catch (error) {
    note.textContent = error.message;
  }
};

moreButton.addEventListener('click', loadPage);
loadPage();
