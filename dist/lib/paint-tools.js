// The panel beside the canvas: colors, fill, pick up, erase, lines, undo, and redo.
import { createColorPicker } from './color-picker.js';
import { LINE_COLOR } from './artboard.js';

const PALETTE = [
  '#ff4180', '#ff8fb3', '#ffd0dc', '#b3123f',
  '#ff6b3d', '#ffa552', '#ffd95c', '#fff2b0',
  '#2fa866', '#8fd694', '#d3f2c4', '#14654a',
  '#5cfff7', '#37b8e8', '#2f6fed', '#1d2f7a',
  '#8d5cff', '#c3a6ff', '#7439b8', '#3d1a6e',
  '#8a5a3c', '#d9b48f', '#9a9aa5', '#22222a',
];

// A crayon in the chosen color. Its tip, at the bottom left, is the point that clicks.
const crayonCursor = (hex) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>
    <g transform='translate(2 30) rotate(45)' stroke='#22222a' stroke-width='1.3' stroke-linejoin='round'>
      <path d='M-1.5 -1 L1.5 -1 L5 -9 V-34 H-5 V-9 Z' fill='#fff' stroke='#fff' stroke-width='3.5'/>
      <path d='M-1.5 -1 L1.5 -1 L4 -9 L-4 -9 Z' fill='${hex}'/>
      <rect x='-5' y='-34' width='10' height='25' rx='1.2' fill='${hex}'/>
      <path d='M-5 -13 H5 M-5 -30 H5' fill='none'/>
      <rect x='-5' y='-26' width='10' height='9' fill='#fff' fill-opacity='.55' stroke='none'/>
    </g>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 29, pointer`;
};

export const setUpPaintTools = (artboard) => {
  const swatches = document.querySelector('#swatches');
  const currentColor = document.querySelector('#current-color');
  const toolButtons = document.querySelectorAll('[data-tool]');
  const undoButton = document.querySelector('#undo-btn');
  const redoButton = document.querySelector('#redo-btn');
  const clearColorsButton = document.querySelector('#clear-colors-btn');

  let color;
  let tool;

  const chooseTool = (name) => {
    tool = name;
    artboard.element.dataset.activeTool = name;
    artboard.element.style.cursor = name === 'fill' ? crayonCursor(color) : '';
    artboard.clearPreview();
    toolButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.tool === name));
  };

  const chooseColor = (hex) => {
    color = hex;
    currentColor.style.backgroundColor = hex;
    swatches.querySelectorAll('button').forEach((swatch) => swatch.setAttribute('aria-pressed', swatch.value === hex));
    chooseTool('fill');
  };

  PALETTE.forEach((hex) => {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'swatch';
    swatch.value = hex;
    swatch.style.backgroundColor = hex;
    swatch.setAttribute('aria-label', `Color ${hex}`);
    swatch.addEventListener('click', () => chooseColor(hex));
    swatches.appendChild(swatch);
  });

  const mixer = createColorPicker(document.querySelector('#custom-color'), chooseColor);
  swatches.addEventListener('click', () => mixer.set(color));
  toolButtons.forEach((button) => button.addEventListener('click', () => chooseTool(button.dataset.tool)));

  // ------------------------------------------------ Lines
  const linesToggle = document.querySelector('#lines-toggle');
  const currentLineColor = document.querySelector('#current-line-color');

  const chooseLineColor = (hex) => {
    currentLineColor.style.backgroundColor = hex;
    artboard.colorLines(hex);
  };

  linesToggle.addEventListener('change', () => artboard.showLines(linesToggle.checked));
  const lineMixer = createColorPicker(document.querySelector('#line-color'), chooseLineColor);
  lineMixer.set(LINE_COLOR);
  // A reloaded page can keep the old choice in the switch.
  artboard.showLines(linesToggle.checked);
  chooseLineColor(LINE_COLOR);

  // ------------------------------------------------ On the canvas
  artboard.element.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const region = artboard.regionAt(event);
    if (tool === 'fill') artboard.preview(region, color);
    if (tool === 'erase') artboard.preview(artboard.colors[region] ? region : 0, '#ffffff');
  });
  artboard.element.addEventListener('pointerleave', () => artboard.clearPreview());

  artboard.element.addEventListener('click', (event) => {
    const region = artboard.regionAt(event);
    if (tool === 'fill') artboard.fill(region, color);
    if (tool === 'erase') artboard.fill(region, null);
    if (tool === 'pick' && artboard.colors[region]) chooseColor(artboard.colors[region]);
  });

  // ------------------------------------------------ Undo and redo
  clearColorsButton.addEventListener('click', () => artboard.clearColors());
  undoButton.addEventListener('click', () => artboard.undo());
  redoButton.addEventListener('click', () => artboard.redo());
  document.addEventListener('keydown', (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
    if (event.target.matches('input[type=number], input[type=text]')) return;
    event.preventDefault();
    if (event.shiftKey) artboard.redo();
    else artboard.undo();
  });

  artboard.onChange = () => {
    undoButton.disabled = !artboard.undoStack.length;
    redoButton.disabled = !artboard.redoStack.length;
    clearColorsButton.disabled = !artboard.colors.some(Boolean);
  };
  artboard.onChange();
  chooseColor(PALETTE[0]);
  mixer.set(color);

  return {
    // After a saved drawing is opened, show its line choices in the panel.
    syncLines() {
      linesToggle.checked = artboard.linesShown;
      currentLineColor.style.backgroundColor = artboard.lineColor;
      lineMixer.set(artboard.lineColor);
    },
  };
};
