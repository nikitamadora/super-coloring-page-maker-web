// The panel beside the canvas: colors, fill, pick up, erase, undo, and redo.
const PALETTE = [
  '#ff4180', '#ff8fb3', '#ffd0dc', '#b3123f',
  '#ff6b3d', '#ffa552', '#ffd95c', '#fff2b0',
  '#2fa866', '#8fd694', '#d3f2c4', '#14654a',
  '#5cfff7', '#37b8e8', '#2f6fed', '#1d2f7a',
  '#8d5cff', '#c3a6ff', '#7439b8', '#3d1a6e',
  '#8a5a3c', '#d9b48f', '#9a9aa5', '#22222a',
];

export const setUpPaintTools = (artboard) => {
  const swatches = document.querySelector('#swatches');
  const customColor = document.querySelector('#custom-color');
  const currentColor = document.querySelector('#current-color');
  const toolButtons = document.querySelectorAll('[data-tool]');
  const undoButton = document.querySelector('#undo-btn');
  const redoButton = document.querySelector('#redo-btn');

  let color;
  let tool;

  const chooseTool = (name) => {
    tool = name;
    artboard.element.dataset.activeTool = name;
    artboard.clearPreview();
    toolButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.tool === name));
  };

  const chooseColor = (hex) => {
    color = hex;
    customColor.value = hex;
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

  customColor.addEventListener('input', () => chooseColor(customColor.value));
  toolButtons.forEach((button) => button.addEventListener('click', () => chooseTool(button.dataset.tool)));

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
  undoButton.addEventListener('click', () => artboard.undo());
  redoButton.addEventListener('click', () => artboard.redo());
  document.addEventListener('keydown', (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
    if (event.target.matches('input[type=number]')) return;
    event.preventDefault();
    if (event.shiftKey) artboard.redo();
    else artboard.undo();
  });

  artboard.onChange = () => {
    undoButton.disabled = !artboard.undoStack.length;
    redoButton.disabled = !artboard.redoStack.length;
  };
  artboard.onChange();
  chooseColor(PALETTE[0]);
};
