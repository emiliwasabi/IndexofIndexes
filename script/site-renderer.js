import { gridCellCount, gridCellSize } from './matrix-geometry.js';
import { view } from './axes.js';

const sitesLayer = document.getElementById('sites');
const markers = new Map();
let currentSites = new Map();
let onSelect = () => {};
let selectedId = null;

const centre = gridCellCount / 2;

// How many cells fit on each side of the axes inside the window.
function halfFrame() {
  const margin = gridCellSize;
  const columns = Math.floor((innerWidth - margin * 2) / gridCellSize);
  const rows = Math.floor((innerHeight - margin * 2) / gridCellSize);
  return {
    columns: Math.max(1, Math.min(centre - 1, Math.floor(columns / 2))),
    rows: Math.max(1, Math.min(centre - 1, Math.floor(rows / 2)))
  };
}

// Absolute mapping: score 0 sits on the axis, -1 and +1 on the edges of the window.
// The position no longer depends on the other sites.
function scoreToCell(site, frame) {
  const x = site.scores[view.horizontal] ?? 0;
  const y = site.scores[view.vertical] ?? 0;
  const column = Math.max(-frame.columns, Math.min(frame.columns - 1, Math.floor(x * frame.columns)));
  const row = Math.max(-frame.rows, Math.min(frame.rows - 1, Math.floor(-y * frame.rows)));
  return { column: centre + column, row: centre + row };
}

const cellKey = (column, row) => `${column}:${row}`;

function findAvailableCell(target, frame, occupied) {
  const minColumn = centre - frame.columns;
  const maxColumn = centre + frame.columns - 1;
  const minRow = centre - frame.rows;
  const maxRow = centre + frame.rows - 1;

  for (let distance = 0; distance < Math.max(frame.columns, frame.rows) * 2; distance += 1) {
    for (let rowOffset = -distance; rowOffset <= distance; rowOffset += 1) {
      for (let columnOffset = -distance; columnOffset <= distance; columnOffset += 1) {
        if (Math.max(Math.abs(columnOffset), Math.abs(rowOffset)) !== distance) continue;
        const column = target.column + columnOffset;
        const row = target.row + rowOffset;
        if (column < minColumn || column > maxColumn || row < minRow || row > maxRow) continue;
        if (!occupied.has(cellKey(column, row))) return { column, row };
      }
    }
  }
  return target;
}

// Screenshot service (WordPress mShots). The first request for a new site returns a
// "Generating preview" placeholder while the real capture is made (a few seconds to
// a minute), so we ask again until the real 640px-wide image arrives.
const screenshotWidth = 640;
export function screenshotUrl(url, attempt = 0) {
  const retry = attempt ? `&r=${attempt}-${Date.now()}` : '';
  return `https://s0.wp.com/mshots/v1/${encodeURIComponent(url)}?w=${screenshotWidth}&h=480${retry}`;
}
const isScreenshot = src => src.includes('/mshots/');

export function imageSources(site) {
  const image = site.image;
  if (!image) return [screenshotUrl(site.url)];
  if (/^(https?:)?\//.test(image)) return [image];
  const original = image.startsWith('assets/') ? image : `assets/images/${image}`;
  const baseName = original.split('/').pop().replace(/\.[^.]+$/, '');
  return [`assets/images/thumbs/${baseName}.webp`, original, screenshotUrl(site.url)];
}

export function attachImage(container, site, className) {
  const sources = imageSources(site);
  const image = document.createElement('img');
  image.className = className;
  image.alt = '';
  image.decoding = 'async';
  let index = 0;
  image.src = sources[index];
  let attempt = 0;
  image.addEventListener('load', () => {
    if (isScreenshot(image.src) && image.naturalWidth !== screenshotWidth && attempt < 8) {
      attempt += 1;
      setTimeout(() => { image.src = screenshotUrl(site.url, attempt); }, 4000);
      return;
    }
    container.classList.add('has-image');
  });
  image.addEventListener('error', () => {
    index += 1;
    if (index < sources.length) image.src = sources[index];
    else image.remove();
  });
  container.appendChild(image);
  return image;
}

function createMarker(site) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'site-marker';
  marker.title = site.name;
  marker.setAttribute('aria-label', site.name);
  marker.dataset.id = site.id;
  attachImage(marker, site, 'site-image');
  marker.addEventListener('click', () => onSelect(site.id));
  return marker;
}

export function setSelectHandler(handler) {
  onSelect = handler;
}

export function setSelected(id) {
  selectedId = id;
  markers.forEach((marker, key) => marker.classList.toggle('is-selected', key === id));
}

export function renderSites(sites = currentSites, { animate = true } = {}) {
  currentSites = sites;
  const frame = halfFrame();
  const occupied = new Set();
  const moves = [];

  // Place the most-evaluated sites first so they get their exact cell.
  const ordered = [...sites.values()].sort((a, b) => b.evaluations.length - a.evaluations.length);

  ordered.forEach(site => {
    let marker = markers.get(site.id);
    const isNew = !marker;
    if (isNew) {
      marker = createMarker(site);
      markers.set(site.id, marker);
      sitesLayer.appendChild(marker);
    }
    const cell = findAvailableCell(scoreToCell(site, frame), frame, occupied);
    occupied.add(cellKey(cell.column, cell.row));
    const x = cell.column * gridCellSize;
    const y = cell.row * gridCellSize;
    const previous = marker._position || { x, y };
    moves.push({ marker, x, y, distance: Math.hypot(x - previous.x, y - previous.y), isNew });
    marker._position = { x, y };
    marker.title = site.name;
  });

  // Sites that travel the shortest distance leave first, the far ones follow:
  // the map reorganises like a wave instead of everything jumping at once.
  moves.sort((a, b) => a.distance - b.distance);
  moves.forEach(({ marker, x, y, isNew }, index) => {
    marker.classList.toggle('no-transition', !animate || isNew);
    marker.style.transitionDelay = animate ? `${Math.min(index * 22, 420)}ms` : '0ms';
    marker.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });
  requestAnimationFrame(() => moves.forEach(({ marker }) => marker.classList.remove('no-transition')));

  markers.forEach((marker, id) => {
    if (!sites.has(id)) {
      marker.remove();
      markers.delete(id);
    }
  });

  setSelected(selectedId);
}

export function refreshSites() {
  renderSites(currentSites, { animate: false });
}

export function flashMarker(id) {
  const marker = markers.get(id);
  if (!marker) return;
  marker.classList.remove('is-new');
  void marker.offsetWidth;
  marker.classList.add('is-new');
}
