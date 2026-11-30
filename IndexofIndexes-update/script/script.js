import { addEvaluation, loadSites, siteKey } from './site-data.js';
import { flashMarker, refreshSites, renderSites, setSelected, setSelectHandler } from './site-renderer.js';
import { canvasSize, matrixOrigin } from './matrix-geometry.js';
import { initAxisMenus } from './axis-menu.js';
import { view } from './axes.js';
import { closePanel, currentQuadrant, initPanel, isPanelOpen, layoutPanel, showForm, showSite } from './panel.js';
import { submitPlacement } from './community.js';

const viewport = document.getElementById('viewport');
const canvas = document.getElementById('canvas');
const horizontalAxis = document.querySelector('.grid-axis-horizontal');
const verticalAxis = document.querySelector('.grid-axis-vertical');
const labels = {
  top: document.querySelector('.axis-label-top'),
  bottom: document.querySelector('.axis-label-bottom'),
  left: document.querySelector('.axis-label-left'),
  right: document.querySelector('.axis-label-right')
};
const cellSize = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cell'));
const referenceZoom = 1;
const navigationFactor = .9;
const minimumScale = () => Math.max(referenceZoom, innerWidth / canvasSize, innerHeight / canvasSize);

let scale = Math.max(referenceZoom, minimumScale());
let x;
let y;
let dragging = false;
let startX = 0;
let startY = 0;
let renderFrame = 0;

function centeredPosition() {
  return {
    x: innerWidth / 2 - matrixOrigin * scale,
    y: innerHeight / 2 - matrixOrigin * scale
  };
}

function panBounds() {
  const scaledSize = canvasSize * scale;
  const centered = centeredPosition();
  const horizontalAllowance = innerWidth / 2 * scale / referenceZoom * navigationFactor;
  const verticalAllowance = innerHeight / 2 * scale / referenceZoom * navigationFactor;

  return {
    minX: Math.max(innerWidth - scaledSize, centered.x - horizontalAllowance),
    maxX: Math.min(0, centered.x + horizontalAllowance),
    minY: Math.max(innerHeight - scaledSize, centered.y - verticalAllowance),
    maxY: Math.min(0, centered.y + verticalAllowance)
  };
}

function clampPan(nextX, nextY) {
  const bounds = panBounds();
  x = Math.min(bounds.maxX, Math.max(bounds.minX, nextX));
  y = Math.min(bounds.maxY, Math.max(bounds.minY, nextY));
}

function snapToGrid(nextX, nextY) {
  const cell = cellSize() * scale;
  const snappedX = innerWidth / 2 - Math.round((innerWidth / 2 - nextX) / cell) * cell;
  const snappedY = innerHeight / 2 - Math.round((innerHeight / 2 - nextY) / cell) * cell;
  clampPan(snappedX, snappedY);
}

function render() {
  clampPan(x, y);
  canvas.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  positionLabels();
}

function scheduleRender() {
  if (renderFrame) return;
  renderFrame = requestAnimationFrame(() => {
    renderFrame = 0;
    render();
  });
}

function positionLabels() {
  const horizontalRect = horizontalAxis.getBoundingClientRect();
  const verticalRect = verticalAxis.getBoundingClientRect();
  const horizontalY = Math.max(8, Math.min(innerHeight - 8, horizontalRect.top));
  const verticalX = Math.max(8, Math.min(innerWidth - 8, verticalRect.left));
  const horizontalStart = Math.max(8, Math.min(innerWidth - labels.left.offsetWidth - 8, horizontalRect.left + 8));
  const horizontalEnd = Math.max(labels.right.offsetWidth + 8, Math.min(innerWidth - 8, horizontalRect.right - 8));
  const verticalStart = Math.max(8, Math.min(innerHeight - labels.top.offsetHeight - 8, verticalRect.top + 8));
  const verticalEnd = Math.max(labels.bottom.offsetHeight + 8, Math.min(innerHeight - 8, verticalRect.bottom - 8));

  labels.left.style.left = `${horizontalStart}px`;
  labels.left.style.top = `${horizontalY}px`;
  labels.right.style.left = `${horizontalEnd}px`;
  labels.right.style.top = `${horizontalY}px`;
  labels.top.style.left = `${verticalX}px`;
  labels.top.style.top = `${verticalStart}px`;
  labels.bottom.style.left = `${verticalX}px`;
  labels.bottom.style.top = `${verticalEnd}px`;

  placeAddButton();

  layoutPanel({
    originX: verticalRect.left,
    originY: horizontalRect.top,
    canvasX: x,
    canvasY: y,
    cell: cellSize() * scale
  });
}

viewport.addEventListener('pointerdown', event => {
  if (event.target.closest('.site-marker')) return;
  dragging = true;
  startX = event.clientX - x;
  startY = event.clientY - y;
  viewport.classList.add('is-dragging');

  try {
    viewport.setPointerCapture(event.pointerId);
  } catch {}
});

viewport.addEventListener('pointermove', event => {
  if (!dragging) return;
  x = event.clientX - startX;
  y = event.clientY - startY;
  scheduleRender();
});

function finishDrag() {
  if (!dragging) return;
  dragging = false;
  if (renderFrame) cancelAnimationFrame(renderFrame);
  renderFrame = 0;
  snapToGrid(x, y);
  render();
  viewport.classList.remove('is-dragging');
}

viewport.addEventListener('pointerup', finishDrag);
viewport.addEventListener('pointercancel', finishDrag);

window.addEventListener('resize', () => {
  scale = Math.max(scale, minimumScale());
  snapToGrid(x, y);
  render();
  refreshSites();
});

({ x, y } = centeredPosition());
snapToGrid(x, y);
render();

/* ---------- Index ---------- */

let sites = new Map();

// The sheet opens in the quadrant opposite the site, so the site stays visible.
function oppositeQuadrant(site) {
  const right = (site.scores[view.horizontal] ?? 0) >= 0;
  const top = (site.scores[view.vertical] ?? 0) >= 0;
  return `${top ? 'b' : 't'}${right ? 'l' : 'r'}`;
}

function selectSite(id) {
  const site = sites.get(id);
  if (!site) return;
  setSelected(id);
  formOpen = false;
  showSite(site, oppositeQuadrant(site));
}

setSelectHandler(selectSite);

initAxisMenus(() => {
  renderSites(sites);
  requestAnimationFrame(positionLabels);
});

initPanel({
  findSite: url => sites.get(siteKey(url)) || null,
  onExisting: (site, carry) => {
    formOpen = false;
    setSelected(site.id);
    flashMarker(site.id);
    showForm(site, oppositeQuadrant(site), carry);
  },
  onClose: () => { setSelected(null); formOpen = false; },
  onReplace: site => { formOpen = false; showForm(site, currentQuadrant()); },
  onSubmit: async row => {
    const result = await submitPlacement(row);
    const site = addEvaluation(sites, result.row, 'community');
    renderSites(sites);
    setSelected(site.id);
    flashMarker(site.id);
    showSite(site, oppositeQuadrant(site));
  }
});

// The + is one cell of the grid, in the last full cell at the bottom right.
function placeAddButton() {
  const addButton = document.getElementById('add-button');
  const cell = cellSize() * scale;
  const column = Math.floor((innerWidth - 8 - x) / cell) - 1;
  const row = Math.floor((innerHeight - 8 - y) / cell) - 1;
  addButton.style.left = `${x + column * cell}px`;
  addButton.style.top = `${y + row * cell}px`;
}

let formOpen = false;
document.getElementById('add-button').addEventListener('click', () => {
  if (isPanelOpen() && formOpen) { closePanel(); return; }
  setSelected(null);
  showForm(null, 'br');
  formOpen = true;
});

// A click (not a drag) on an empty part of the map closes whatever is open.
let downAt = null;
viewport.addEventListener('pointerdown', event => { downAt = { x: event.clientX, y: event.clientY }; }, true);
viewport.addEventListener('click', event => {
  if (!downAt || event.target.closest('.site-marker')) return;
  const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
  if (moved < 5 && isPanelOpen()) closePanel();
});

requestAnimationFrame(positionLabels);

loadSites()
  .then(loaded => {
    sites = loaded;
    renderSites(sites, { animate: false });
    // Deep link: index.html#are.na opens that site's sheet.
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash && sites.has(siteKey(hash))) selectSite(siteKey(hash));
  })
  .catch(error => console.error('Site index loading failed:', error));
