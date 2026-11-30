/**
 * Index of Indexes, community placements.
 * Paste this into Extensions > Apps Script of the Google Sheet, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone). See SETUP.md.
 * The first tab holds every placement: yours (source = curator) and the visitors' (source = community).
 *
 * GET  -> returns every visible placement as JSON
 * POST -> appends one anonymous placement
 * To hide a placement (spam, mistake): type x in its "hidden" column.
 * Scores go from -1 to 1. Decimals with a dot or a comma both work.
 */

const AXES = ['curation', 'recipient', 'temporality', 'gesture', 'openness'];
const HEADERS = ['date', 'name', 'url', 'cover_filename'].concat(AXES, ['source', 'hidden', 'why']);

// The Google Sheet "Index of Indexes, placements". Used when the script is not opened from the Sheet itself.
const SHEET_ID = '1luMPbl_qpEyZWhmwULXuqgM52dPa8yvnNf9rOchqSyw';

// Always the first tab of the spreadsheet, whatever its name.
function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID);
  const sheet = book.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  // Older sheets: add the "why" column if it is missing.
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (headers.indexOf('why') === -1) sheet.getRange(1, headers.length + 1).setValue('why');
  return sheet;
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  const values = sheet_().getDataRange().getValues();
  const headers = values.shift();
  const rows = values
    .map(row => Object.fromEntries(headers.map((header, index) => [header, row[index]])))
    .filter(row => row.url && !String(row.hidden).trim());
  return json_({ ok: true, rows: rows });
}

function clamp_(value) {
  const number = Number(String(value).replace(',', '.'));
  if (!isFinite(number)) return 0;
  return Math.max(-1, Math.min(1, Math.round(number * 100) / 100));
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const data = JSON.parse(event.postData.contents || '{}');

    if (data.website) return json_({ ok: true }); // honeypot filled: a bot, ignore silently

    const url = String(data.url || '').trim().slice(0, 500);
    const name = String(data.name || '').trim().slice(0, 120);
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url)) return json_({ ok: false, error: 'Invalid URL' });
    if (!name) return json_({ ok: false, error: 'Missing name' });

    // Basic flood guard: at most 30 placements per minute overall.
    const cache = CacheService.getScriptCache();
    const count = Number(cache.get('count') || 0);
    if (count > 30) return json_({ ok: false, error: 'Too many placements, try again in a minute' });
    cache.put('count', String(count + 1), 60);

    const why = String(data.why || '').trim().slice(0, 280);
    sheet_().appendRow([new Date().toISOString().slice(0, 10), name, url, ''].concat(AXES.map(key => clamp_(data[key])), ['community', '', why]));
    return json_({ ok: true });
  } catch (error) {
    return json_({ ok: false, error: String(error) });
  } finally {
    lock.releaseLock();
  }
}
