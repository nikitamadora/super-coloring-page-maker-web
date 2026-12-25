import { drawThumbnail } from './artboard.js';
import { listDrawings, hideDrawing, deleteDrawing, resetLimits, links } from './gallery-api.js';

const grid = document.querySelector('#gallery-grid');
const note = document.querySelector('#gallery-note');
const moreButton = document.querySelector('#gallery-more');
const adminNote = document.querySelector('#gallery-admin');
const selectAllButton = document.querySelector('#gallery-select-all');
const deleteSelectedButton = document.querySelector('#gallery-delete-selected');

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

  // A checkbox, so several drawings can be deleted in one go.
  const pick = document.createElement('label');
  pick.className = 'gallery-pick';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.dataset.id = drawing.id;
  box.addEventListener('change', () => {
    card.classList.toggle('is-picked', box.checked);
    showPicked();
  });
  pick.append(box, ' Select');

  showHidden(Boolean(drawing.hidden));
  tools.append(pick, hideButton, edit, deleteButton);
  return tools;
};

// Everyone gets their 10 a day back, right now.
const resetButton = document.querySelector('#gallery-reset-limits');
resetButton.addEventListener('click', async () => {
  resetButton.disabled = true;
  try {
    await resetLimits();
    note.textContent = "Done! Everyone can add 10 more drawings today.";
  } catch (error) {
    note.textContent = error.message;
  }
  resetButton.disabled = false;
});

// ------------------------------------ SELECT AND DELETE MANY
const boxes = () => [...grid.querySelectorAll('.gallery-pick input')];
const picked = () => boxes().filter((box) => box.checked);

const unsure = () => {
  delete deleteSelectedButton.dataset.sure;
};

function showPicked() {
  const count = picked().length;
  unsure();
  deleteSelectedButton.disabled = count === 0;
  deleteSelectedButton.textContent = count ? `Delete selected (${count})` : 'Delete selected';
  selectAllButton.textContent = count && count === boxes().length ? 'Select none' : 'Select all';
}

selectAllButton.addEventListener('click', () => {
  const all = picked().length !== boxes().length;
  for (const box of boxes()) {
    box.checked = all;
    box.closest('.gallery-card').classList.toggle('is-picked', all);
  }
  showPicked();
});

// Deleting is for good, so this takes two presses too.
deleteSelectedButton.addEventListener('click', async () => {
  const chosen = picked();
  if (!chosen.length) return;
  if (!deleteSelectedButton.dataset.sure) {
    deleteSelectedButton.dataset.sure = 'yes';
    deleteSelectedButton.textContent = `Really delete ${chosen.length} for good?`;
    setTimeout(() => deleteSelectedButton.dataset.sure && showPicked(), 5000);
    return;
  }
  unsure();
  deleteSelectedButton.disabled = true;
  selectAllButton.disabled = true;
  let removed = 0;
  let trouble = '';
  for (const box of chosen) {
    deleteSelectedButton.textContent = `Deleting ${removed + 1} of ${chosen.length}...`;
    try {
      await deleteDrawing(box.dataset.id);
      box.closest('.gallery-card').remove();
      removed += 1;
    } catch (error) {
      trouble = error.message;
      break;
    }
  }
  selectAllButton.disabled = false;
  showPicked();
  note.textContent = trouble
    ? `Deleted ${removed} of ${chosen.length}, then stopped: ${trouble}`
    : `Deleted ${removed} ${removed === 1 ? 'drawing' : 'drawings'}.`;
});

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
