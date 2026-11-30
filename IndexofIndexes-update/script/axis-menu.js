import { axes, axisByKey, view } from './axes.js';

// Hovering a pole label lists the other axes around it, by name only:
// top label -> below, bottom label -> above, side labels -> half above, half below.

const labels = [...document.querySelectorAll('.axis-label')];
let onChange = () => {};

const other = direction => (direction === 'horizontal' ? 'vertical' : 'horizontal');

function chooseAxis(direction, key) {
  // Picking the axis shown on the other direction swaps the two.
  if (view[other(direction)] === key) view[other(direction)] = view[direction];
  view[direction] = key;
  updateLabels();
  onChange();
}

function item(direction, axis) {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'axis-menu-item';
  button.textContent = axis.name;
  button.addEventListener('click', event => {
    event.stopPropagation();
    labels.forEach(label => label.classList.remove('is-open'));
    chooseAxis(direction, axis.key);
  });
  li.appendChild(button);
  return li;
}

function buildMenu(label) {
  const direction = label.dataset.direction;
  const before = label.querySelector('.axis-menu-before');
  const after = label.querySelector('.axis-menu-after');
  const choices = axes.filter(axis => axis.key !== view[direction]).map(axis => item(direction, axis));

  before.replaceChildren();
  after.replaceChildren();

  if (label.classList.contains('axis-label-top')) after.append(...choices);
  else if (label.classList.contains('axis-label-bottom')) before.append(...choices);
  else {
    const half = Math.ceil(choices.length / 2);
    before.append(...choices.slice(0, half));
    after.append(...choices.slice(half));
  }
}

export function updateLabels() {
  labels.forEach(label => {
    const axis = axisByKey[view[label.dataset.direction]];
    label.querySelector('.axis-label-text').textContent = axis.poles[Number(label.dataset.pole)];
    buildMenu(label);
  });
}

export function initAxisMenus(handler) {
  onChange = handler;

  // Touch screens: tap to open.
  labels.forEach(label => {
    label.addEventListener('click', event => {
      if (event.target.closest('.axis-menu')) return;
      const wasOpen = label.classList.contains('is-open');
      labels.forEach(other => other.classList.remove('is-open'));
      label.classList.toggle('is-open', !wasOpen);
    });
  });

  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.axis-label')) labels.forEach(label => label.classList.remove('is-open'));
  });

  updateLabels();
}
