// The five axes of the Index of Indexes.
// Every score goes from -1 (poles[0]) to +1 (poles[1]).
// On the map: poles[0] is left / bottom, poles[1] is right / top.
// On the radar: poles[1] is at the tip of the spoke, poles[0] at the centre.
// Rename labels here; keep the keys identical to the Excel column names.

export const axes = [
  { key: 'curation', name: 'Curation', poles: ['Human curation', 'Algorithmic curation'] },
  { key: 'recipient', name: 'Recipient', poles: ['For others', 'For self'] },
  { key: 'temporality', name: 'Temporality', poles: ['Feed', 'Garden'] },
  { key: 'gesture', name: 'Gesture', poles: ['Collecting', 'Archiving'] },
  { key: 'openness', name: 'Openness', poles: ['Walled', 'Open'] }
];

export const axisByKey = Object.fromEntries(axes.map(axis => [axis.key, axis]));

// Which axis is shown on which direction of the map. Changed by the axis menus.
export const view = {
  horizontal: 'curation',
  vertical: 'recipient'
};
