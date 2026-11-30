import { axes } from './axes.js';
import { isConnected, loadCommunity } from './community.js';

const workbookPath = 'assets/content/site_index.xlsx';

function clampScore(value) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(number)) return null;
  return Math.max(-1, Math.min(1, number));
}

// Same site, whatever the spelling of its URL: https://www.are.na/ = are.na
export function siteKey(url) {
  const raw = String(url ?? '').trim();
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${host}${path}${parsed.search}`;
  } catch {
    return raw.toLowerCase();
  }
}

export function normalizeUrl(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

function toEvaluation(row, source) {
  const scores = {};
  axes.forEach(axis => { scores[axis.key] = clampScore(row[axis.key]); });
  return { scores, source, date: row.date || '', why: String(row.why ?? '').trim() };
}

function average(evaluations, key) {
  const values = evaluations.map(evaluation => evaluation.scores[key]).filter(value => value !== null);
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function computeMeans(site) {
  site.scores = {};
  axes.forEach(axis => { site.scores[axis.key] = average(site.evaluations, axis.key); });
  return site;
}

async function loadWorkbookRows() {
  const response = await fetch(workbookPath, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Unable to load ${workbookPath}`);
  const workbook = XLSX.read(await response.arrayBuffer(), { type: 'array' });
  const worksheet = workbook.Sheets.Sites;
  if (!worksheet) throw new Error('The workbook does not contain a Sites sheet');
  return XLSX.utils.sheet_to_json(worksheet, { defval: '' });
}

export function addEvaluation(sites, row, source = 'community') {
  const url = normalizeUrl(row.url);
  const name = String(row.name ?? '').trim();
  if (!url) return null;

  const id = siteKey(url);
  let site = sites.get(id);
  if (!site) {
    site = { id, name: name || id, url, image: '', evaluations: [] };
    sites.set(id, site);
  }
  if (!site.name && name) site.name = name;
  site.evaluations.push(toEvaluation(row, source));
  return computeMeans(site);
}

function addRow(sites, row, source) {
  if (String(row.hidden ?? '').trim()) return;
  const site = addEvaluation(sites, row, row.source || source);
  if (site && !site.image) site.image = String(row.image ?? row.cover_filename ?? '').trim();
}

// Connected: the Google Sheet is the only source (your rows + the visitors').
// Not connected (test mode): the Excel file + what was planted in this browser.
export async function loadSites() {
  const sites = new Map();

  if (isConnected()) {
    try {
      (await loadCommunity()).forEach(row => addRow(sites, row, 'community'));
      return sites;
    } catch (error) {
      console.warn('Google Sheet not reachable, falling back to the Excel file:', error);
    }
  }

  (await loadWorkbookRows()).forEach(row => addRow(sites, row, 'curator'));
  if (!isConnected()) (await loadCommunity()).forEach(row => addRow(sites, row, 'community'));
  return sites;
}
