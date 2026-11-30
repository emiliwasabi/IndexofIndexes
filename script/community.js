// Community placements, stored in a Google Sheet through a Google Apps Script web app.
// No login, no database to maintain. See backend/SETUP.md.
// Paste the web app URL (ends with /exec) between the quotes:
export const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwuB20TvPK_yisKct4_-2VPy2GSbyZE_Z0byOx8A9R7c4t9OdGqW8QfZrZaI85VCU7yRg/exec';

const localKey = 'index-of-indexes:local-placements';

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(localKey) || '[]');
  } catch {
    return [];
  }
}

function writeLocal(rows) {
  try {
    localStorage.setItem(localKey, JSON.stringify(rows));
  } catch {}
}

export const isConnected = () => Boolean(ENDPOINT);

export async function loadCommunity() {
  if (!ENDPOINT) return readLocal();
  const response = await fetch(ENDPOINT, { cache: 'no-store' });
  if (!response.ok) throw new Error('Community sheet unavailable');
  const data = await response.json();
  return Array.isArray(data.rows) ? data.rows : [];
}

// row = { name, url, curation, recipient, temporality, gesture, openness, website }
export async function submitPlacement(row) {
  const stamped = { ...row, date: new Date().toISOString() };

  if (!ENDPOINT) {
    writeLocal([...readLocal(), stamped]);
    return { ok: true, local: true, row: stamped };
  }

  // text/plain keeps this a "simple" request, so Apps Script accepts it without a CORS preflight.
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    body: JSON.stringify(stamped)
  });
  const result = await response.json().catch(() => ({ ok: response.ok }));
  if (!result.ok) throw new Error(result.error || 'Submission failed');
  return { ok: true, local: false, row: stamped };
}
