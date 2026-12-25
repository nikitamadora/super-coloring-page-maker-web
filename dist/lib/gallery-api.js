// Talks to the gallery: the place saved drawings live.
//
// Each page says where that is in two <meta> tags, so the same files work on
// this computer (local.mjs) and at nikitamadora.com/color. Visitors can add a
// drawing and look at drawings. Hiding, changing and deleting only work for
// Kita, signed in to her own site; the server refuses everyone else.

const meta = (name, fallback) => document.querySelector(`meta[name='${name}']`)?.content ?? fallback;

const API = meta('gallery-api', '/api/color/drawings');
const ROOT = meta('site-root', '');

export const links = {
  gallery: `${ROOT}/gallery`,
  view: (id) => `${ROOT}/view?id=${encodeURIComponent(id)}`,
  edit: (id) => `${ROOT || '/'}?edit=${encodeURIComponent(id)}`,
};

const ask = async (path = '', method = 'GET', body) => {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body && JSON.stringify(body),
  });
  let answer = {};
  try {
    answer = await response.json();
  } catch {
    // An error page instead of an answer. The message below covers it.
  }
  if (response.ok) return answer;
  throw Object.assign(new Error(answer.error ?? 'That did not work. Try again in a moment.'), { status: response.status, answer });
};

// Only used when the server asks for it: a check that a person, not a script, is saving.
// Manual-sync point: the server expects this exact action name.
const botToken = async (siteKey) => {
  if (!window.grecaptcha) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
      script.onload = resolve;
      script.onerror = () => reject(new Error('The save check did not load. Try again in a moment.'));
      document.head.appendChild(script);
    });
  }
  await new Promise((resolve) => window.grecaptcha.ready(resolve));
  return window.grecaptcha.execute(siteKey, { action: 'color_save' });
};

export const listDrawings = (before) => ask(before ? `?before=${before}` : '');
export const getDrawing = (id) => ask(`/${encodeURIComponent(id)}`);

export const saveDrawing = async (canvasData) => {
  try {
    return await ask('', 'POST', { canvasData });
  } catch (error) {
    const siteKey = error.status === 428 && error.answer.recaptchaSiteKey;
    if (!siteKey) throw error;
    return ask('', 'POST', { canvasData, recaptchaToken: await botToken(siteKey) });
  }
};

// These three only work for Kita.
export const hideDrawing = (id, hidden) => ask(`/${encodeURIComponent(id)}`, 'PATCH', { hidden });
export const replaceDrawing = (id, canvasData) => ask(`/${encodeURIComponent(id)}`, 'PATCH', { canvasData });
export const deleteDrawing = (id) => ask(`/${encodeURIComponent(id)}`, 'DELETE');
export const resetLimits = () => ask('/limits', 'DELETE');
