import { axes } from './axes.js';
import { attachImage } from './site-renderer.js';

const panel = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');

let onClose = () => {};
let onSubmit = async () => {};
let onReplace = () => {};
let findSite = () => null;
let onExisting = () => {};

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/* ---------- Grid sliders: one per axis ---------- */
// The line sits on a grid line, across the same 10 cells as the link box above.
// One tick on each vertical grid line (11 positions, the middle one is 0).
// The pole the square leans towards turns black.

const steps = 11;
const scoreToIndex = score => Math.round(((score ?? 0) + 1) / 2 * (steps - 1));
const indexToScore = index => Math.round((index / (steps - 1) * 2 - 1) * 100) / 100;
const positionOf = score => `calc(var(--cell) * ${((score ?? 0) + 1) / 2 * (steps - 1)} + .5px)`;

function sliderSkeleton(axis) {
  const row = el('div', 'grid-slider');
  const start = el('span', 'grid-slider-pole', axis.poles[0]);
  const end = el('span', 'grid-slider-pole grid-slider-pole-end', axis.poles[1]);
  const track = el('span', 'grid-slider-track');
  for (let index = 0; index < steps; index += 1) {
    const tick = el('span', 'grid-slider-tick');
    tick.style.left = `calc(var(--cell) * ${index})`;
    row.appendChild(tick);
  }
  const thumb = el('span', 'grid-slider-thumb');
  row.append(start, end, track, thumb);

  const show = (score, isSet = true) => {
    thumb.style.left = positionOf(score);
    thumb.classList.toggle('is-set', isSet);
    start.classList.toggle('is-active', isSet && score < 0);
    end.classList.toggle('is-active', isSet && score > 0);
  };
  return { row, thumb, show };
}

// Read-only: the square sits on the average; each other placement leaves a small grey mark.
function readSliders(site) {
  const wrap = el('div', 'grid-sliders');
  axes.forEach(axis => {
    const { row, show } = sliderSkeleton(axis);
    if (site.evaluations.length > 1) {
      site.evaluations.forEach(evaluation => {
        const mark = el('span', 'grid-slider-mark');
        mark.style.left = positionOf(evaluation.scores[axis.key]);
        row.appendChild(mark);
      });
    }
    show(site.scores[axis.key]);
    wrap.appendChild(row);
  });
  return wrap;
}

// Editable: drag the square, or click anywhere on the line. Untouched = centre.
function editSliders(scores, placed) {
  const wrap = el('div', 'grid-sliders');

  axes.forEach(axis => {
    const { row, show } = sliderSkeleton(axis);
    row.classList.add('is-editable');
    row.tabIndex = 0;
    row.setAttribute('role', 'slider');
    row.setAttribute('aria-label', `${axis.poles[0]} to ${axis.poles[1]}`);

    const set = index => {
      scores[axis.key] = indexToScore(index);
      placed[axis.key] = true;
      show(scores[axis.key]);
      row.setAttribute('aria-valuenow', String(index + 1));
    };
    show(scores[axis.key], placed[axis.key]);

    const fromPointer = event => {
      const rect = row.getBoundingClientRect();
      return Math.max(0, Math.min(steps - 1, Math.round((event.clientX - rect.left) / rect.width * (steps - 1))));
    };
    row.addEventListener('pointerdown', event => {
      row.setPointerCapture(event.pointerId);
      row.classList.add('is-dragging');
      set(fromPointer(event));
    });
    row.addEventListener('pointermove', event => {
      if (row.hasPointerCapture(event.pointerId)) set(fromPointer(event));
    });
    const release = () => row.classList.remove('is-dragging');
    row.addEventListener('pointerup', release);
    row.addEventListener('pointercancel', release);
    row.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const current = scoreToIndex(placed[axis.key] ? scores[axis.key] : 0);
      set(Math.max(0, Math.min(steps - 1, current + step)));
    });
    wrap.appendChild(row);
  });

  return wrap;
}

/* ---------- Site sheet ---------- */

export function showSite(site, where = 'br') {
  panelBody.replaceChildren();

  const cover = el('a', 'panel-cover');
  cover.href = site.url;
  cover.target = '_blank';
  cover.rel = 'noreferrer';
  attachImage(cover, site, 'panel-cover-image');

  const title = el('h2', 'panel-title', site.name);
  const link = el('a', 'panel-link', `${site.url.replace(/^https?:\/\//, '').replace(/\/$/, '')} ↗`);
  link.href = site.url;
  link.target = '_blank';
  link.rel = 'noreferrer';

  const replace = el('button', 'cell-button', 'Re-place');
  replace.type = 'button';
  replace.addEventListener('click', () => onReplace(site));

  const text = el('div', 'sheet-text');
  text.append(title, link);
  const head = el('div', 'sheet-head');
  head.append(cover, text, replace);

  const sheet = el('div', 'sheet');
  sheet.append(head, readSliders(site));
  panelBody.append(sheet);
  open(where);
}

/* ---------- Add / re-place form: one link, five sliders, one button ---------- */

export function showForm(site = null, where = 'br', carry = null) {
  panelBody.replaceChildren();

  const form = el('form', 'sheet sheet-form');
  form.noValidate = true;

  const scores = {};
  const placed = {};
  axes.forEach(axis => {
    const touched = carry?.placed[axis.key];
    scores[axis.key] = touched ? carry.scores[axis.key] : site ? site.scores[axis.key] : 0;
    placed[axis.key] = Boolean(touched || site);
  });

  const urlInput = el('input', 'text-input');
  urlInput.type = 'url';
  urlInput.name = 'url';
  urlInput.placeholder = 'PASTE A LINK';
  urlInput.required = true;
  if (site) {
    urlInput.value = site.url;
    urlInput.readOnly = true;
  }

  // Honeypot against bots: humans never see it.
  const trap = el('input', 'trap');
  trap.type = 'text';
  trap.name = 'website';
  trap.tabIndex = -1;
  trap.autocomplete = 'off';

  const submit = el('button', 'cell-button', 'Plant');
  submit.type = 'submit';

  const head = el('div', 'sheet-head');
  head.append(urlInput, trap, submit);

  const status = el('p', 'form-status');
  form.append(head, editSliders(scores, placed), status);

  const readUrl = () => {
    let value = urlInput.value.trim();
    if (value && !/^https?:\/\//i.test(value)) value = `https://${value}`;
    try {
      const url = new URL(value);
      return url.hostname.includes('.') ? url : null;
    } catch {
      return null;
    }
  };

  // A site that is already on the map: go to it, so the person re-places it instead of adding a double.
  const redirectIfKnown = () => {
    if (site) return false;
    const url = readUrl();
    const existing = url && findSite(url.href);
    if (!existing) return false;
    onExisting(existing, { scores: { ...scores }, placed: { ...placed } });
    return true;
  };

  urlInput.addEventListener('change', () => {
    const url = readUrl();
    if (url) urlInput.value = url.href;
    redirectIfKnown();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const url = readUrl();
    if (!url) { status.textContent = 'Invalid link'; urlInput.focus(); return; }
    if (redirectIfKnown()) return;

    const row = {
      url: url.href,
      name: site ? site.name : url.hostname.replace(/^www\./, ''),
      website: trap.value,
      ...scores
    };

    submit.disabled = true;
    status.textContent = '';
    try {
      await onSubmit(row);
    } catch (error) {
      status.textContent = 'Error, try again';
      submit.disabled = false;
      console.error(error);
    }
  });

  panelBody.appendChild(form);
  open(where);
  if (!site) urlInput.focus();
}

/* ---------- Quadrant ---------- */

// The panel fills one quadrant of the map, between the two axes and the window edges.
// quadrant: 'tl' | 'tr' | 'bl' | 'br'
let quadrant = 'br';
let geometry = null;

export function layoutPanel(next) {
  if (next) geometry = next;
  if (!geometry || panel.hidden) return;
  const { originX, originY, canvasX, canvasY, cell } = geometry;
  const minimum = Math.min(innerWidth, 4 * cell);
  const right = quadrant[1] === 'r';
  const bottom = quadrant[0] === 'b';

  // The axis line is the pixel [origin, origin + 1): the quadrant starts just after it
  // (or stops just before it) so the axis is never drawn twice.
  let left = right ? originX + 1 : 0;
  let width = right ? innerWidth - originX - 1 : originX;
  let top = bottom ? originY + 1 : 0;
  let height = bottom ? innerHeight - originY - 1 : originY;

  // If the axes were dragged near an edge, keep the quadrant usable.
  if (width < minimum) { width = minimum; left = right ? innerWidth - minimum : 0; }
  if (height < minimum) { height = minimum; top = bottom ? innerHeight - minimum : 0; }

  Object.assign(panel.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    backgroundSize: `${cell}px ${cell}px`,
    backgroundPosition: `${((canvasX - left) % cell + cell) % cell}px ${((canvasY - top) % cell + cell) % cell}px`
  });
}

function open(where) {
  quadrant = where;
  panel.dataset.quadrant = where;
  panel.hidden = false;
  panel.classList.remove('is-open');
  layoutPanel();
  panel.scrollTop = 0;
  document.body.classList.add('has-panel');
  requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('is-open')));
}

export const isPanelOpen = () => !panel.hidden;
export const currentQuadrant = () => quadrant;

export function closePanel() {
  panel.classList.remove('is-open');
  panel.hidden = true;
  document.body.classList.remove('has-panel');
  onClose();
}

export function initPanel(handlers) {
  onClose = handlers.onClose;
  onSubmit = handlers.onSubmit;
  onReplace = handlers.onReplace;
  findSite = handlers.findSite;
  onExisting = handlers.onExisting;
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });
}
