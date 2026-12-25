// A color mixer in the page's own look, in place of the browser's color box.
// It opens beside the button that owns it: a square for light and strength,
// a rainbow slider for the hue, and boxes for the exact numbers.

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const toHex = (rgb) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
const toRGB = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// h is 0 to 360; s and v are 0 to 1.
const hsvToRGB = (h, s, v) => {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return 255 * (v - v * s * clamp(Math.min(k, 4 - k), 0, 1));
  };
  return [f(5), f(3), f(1)];
};

const rgbToHSV = ([r, g, b]) => {
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  let h = 0;
  if (spread) {
    if (max === r) h = ((g - b) / spread) % 6;
    else if (max === g) h = (b - r) / spread + 2;
    else h = (r - g) / spread + 4;
  }
  return [(h * 60 + 360) % 360, max ? spread / max : 0, max / 255];
};

const TEMPLATE = `
  <div class='picker-square' tabindex='0' role='slider' aria-label='Light and strength'>
    <span class='picker-thumb'></span>
  </div>
  <input class='picker-hue' type='range' min='0' max='360' step='1' aria-label='Hue'>
  <div class='picker-fields'>
    <label>Hex<input class='picker-hex' type='text' maxlength='7' spellcheck='false' autocomplete='off'></label>
    <label>R<input data-channel='0' type='number' min='0' max='255'></label>
    <label>G<input data-channel='1' type='number' min='0' max='255'></label>
    <label>B<input data-channel='2' type='number' min='0' max='255'></label>
  </div>
  <button type='button' class='btn btn-night picker-done'>Done</button>
`;

// button   the button that opens the mixer; the mixer is added right after it
// onInput  called with a hex color every time the person changes it
export const createColorPicker = (button, onInput) => {
  const panel = document.createElement('div');
  panel.className = 'picker';
  panel.hidden = true;
  panel.innerHTML = TEMPLATE;
  button.after(panel);
  button.setAttribute('aria-expanded', 'false');

  const square = panel.querySelector('.picker-square');
  const thumb = panel.querySelector('.picker-thumb');
  const hue = panel.querySelector('.picker-hue');
  const hexField = panel.querySelector('.picker-hex');
  const channels = [...panel.querySelectorAll('[data-channel]')];

  let [h, s, v] = [0, 0, 0];

  const render = (skip) => {
    const rgb = hsvToRGB(h, s, v).map(Math.round);
    square.style.setProperty('--hue', h);
    thumb.style.left = `${s * 100}%`;
    thumb.style.top = `${(1 - v) * 100}%`;
    thumb.style.backgroundColor = toHex(rgb);
    hue.value = h;
    if (skip !== hexField) hexField.value = toHex(rgb);
    channels.forEach((field, i) => { if (field !== skip) field.value = rgb[i]; });
    return toHex(rgb);
  };

  const changed = (skip) => onInput(render(skip));

  // Grey has no hue of its own, so keep the slider where the person left it.
  const setRGB = (rgb) => {
    const [newHue, newS, newV] = rgbToHSV(rgb);
    if (newS && newV) h = newHue;
    [s, v] = [newS, newV];
  };

  // ------------------------------------------------ The square
  const pointAt = (event) => {
    const box = square.getBoundingClientRect();
    s = clamp((event.clientX - box.left) / box.width, 0, 1);
    v = 1 - clamp((event.clientY - box.top) / box.height, 0, 1);
    changed();
  };

  square.addEventListener('pointerdown', (event) => {
    square.setPointerCapture(event.pointerId);
    pointAt(event);
  });
  square.addEventListener('pointermove', (event) => {
    if (square.hasPointerCapture(event.pointerId)) pointAt(event);
  });
  square.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[event.key];
    if (!step) return;
    event.preventDefault();
    s = clamp(s + step[0], 0, 1);
    v = clamp(v + step[1], 0, 1);
    changed();
  });

  // ------------------------------------------------ The slider and the boxes
  hue.addEventListener('input', () => {
    h = Number(hue.value);
    changed();
  });

  hexField.addEventListener('input', () => {
    const typed = hexField.value.trim().replace(/^#?/, '#');
    if (!/^#[0-9a-f]{6}$/i.test(typed)) return;
    setRGB(toRGB(typed));
    changed(hexField);
  });
  hexField.addEventListener('blur', () => render());

  channels.forEach((field) => {
    field.addEventListener('input', () => {
      if (field.value === '') return;
      setRGB(channels.map((channel) => clamp(Number(channel.value) || 0, 0, 255)));
      changed(field);
    });
    field.addEventListener('blur', () => render());
  });

  // ------------------------------------------------ Opening and closing
  const open = (show) => {
    panel.hidden = !show;
    button.setAttribute('aria-expanded', show);
  };

  button.addEventListener('click', () => open(panel.hidden));
  panel.querySelector('.picker-done').addEventListener('click', () => {
    open(false);
    button.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) open(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    open(false);
    button.focus();
  });

  return {
    // Shows a color without calling onInput.
    set(hex) {
      setRGB(toRGB(hex));
      render();
    },
  };
};
