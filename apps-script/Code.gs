/**
 * Artistry Launchpad - client self-entry ("public door") for the Artistry Suite Data sheet.
 *
 * This is a SEPARATE Apps Script project from the one Artistry Estimates / Route / AR / Templates use,
 * so it cannot change or break the other apps' connection. It can only ADD client info:
 * it never returns, lists, or reveals anything that is already in the sheet. No private key is required,
 * which is why a client can submit from the link Victor texts them.
 *
 *   PING   GET <exec url>?action=ping                 -> {"ok":true}
 *   SUBMIT GET <exec url>?action=submit&p=<json>      -> {"ok":true} or {"ok":false,"error":"..."}
 *          (POST with a text/plain JSON body {"action":"submit", ...fields} works the same way.)
 *
 * p = { name, street, city, state, zip, phone, email, hp, elapsed, sid }
 *   hp      = hidden honeypot field (must be empty; bots fill it)
 *   elapsed = ms between opening the form and sending (bots are instant)
 *   sid     = random id per entry, so an offline retry is never stored twice
 *
 * Phone is required; email is optional (stored blank when not given, but it must be valid if given).
 *
 * v1.10: two optional boxes, "work" (brief description of the work needed, up to 1000 characters, line breaks kept)
 * and "heard" (how did you hear about us, up to 200 characters). They are saved to a dedicated column only if the Clients
 * tab already has a matching header ("Work Needed" / "Work Description" / "Description of Work", or "How Heard" /
 * "Referral Source" / "Heard About Us"); otherwise they are written into the Notes column as
 * "Work needed: ...; Heard about us: ...". No columns are ever added. Older apps that don't send them still work.
 *
 * v1.11: one optional project photo. The app shrinks it to a JPEG (about 1600 px) and sends it as base64 in a POST body
 * (fields "photo", plus "photoName"/"photoType" which are ignored: the real type is read from the file itself).
 * The script checks it (JPEG, PNG or WebP only, at most 3 MB after decoding, one photo), and after the Trello card exists it
 * attaches the photo INSIDE the card (Trello "create attachment", setCover=false, so it is NOT the card cover and does not show
 * on the front of the card). A photo problem never blocks the sheet row, the card or the email. The Notes column gets
 * "Photo attached in Trello" or "Photo upload failed". The photo itself is never stored in the sheet. No new permissions are needed.
 *
 * Sheet rules: Client ID C-0001.. never reused, never add a second row for the same client,
 * Last Updated and Last Updated By on every write, never delete rows, Zip and Phone stored as plain text.
 * Rows created here get Added By = "Launchpad" and Last Updated By = "Launchpad" (column Q, if present).
 *
 * Email alert (on by default): after each saved submission an email is sent to the script owner (you) through MailApp,
 * so Gmail on your phone buzzes. Optional Script Properties: NOTIFY_EMAIL (send somewhere else) and NOTIFY_OFF = true (turn it off).
 *
 * Trello (optional): after a client is saved to the sheet, a card is also created in the "Visitas Pendientes" list of
 * the Artistry Pavers board. It needs three Script Properties (Project Settings > Script properties):
 *   TRELLO_KEY, TRELLO_TOKEN, TRELLO_LIST_ID.   If any is missing, Trello is skipped quietly.
 * A Trello problem NEVER blocks or fails the client's submission. The key and token live only in Script Properties:
 * never in this file, never in the public app.
 *
 * Columns are read from the Clients header row so the mapping stays exact if columns are added.
 * Expected headers (A–Q as of Dec 2026): Client ID, Client Name, Street, City, State, Zip, Phone, Email,
 * Added By, Date Added, Last Updated, AR Measured On, Estimate Date, Estimate Total, Job Type, Notes,
 * Last Updated By.
 */

// Paste the spreadsheet ID between the quotes (the long code in the sheet's address bar
// between /d/ and /edit). The copy Grok Bot gives you already has it filled in.
var SHEET_ID = '';
var SHEET_NAME = 'Clients';
var TZ = 'America/New_York';
var APP_NAME = 'Launchpad';
var TRELLO_CARDS_URL = 'https://api.trello.com/1/cards';

// Spam guard settings
var MIN_FILL_MS = 4000;          // a real person needs at least ~4 s to fill the form
var RATE_MAX = 6;                // accepted submissions...
var RATE_WINDOW_S = 600;         // ...per 10 minutes, across everyone
var DAY_MAX = 60;                // hard daily ceiling

// Photo limits (v1.11)
var PHOTO_MAX_BYTES = 3 * 1024 * 1024;                       // decoded photo, hard limit
var PHOTO_B64_MAX = Math.ceil(PHOTO_MAX_BYTES / 3) * 4 + 8;   // the same limit as base64 text, checked before decoding
var PHOTO_MIN_BYTES = 100;

/* ---------------- entry points ---------------- */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'ping') return json_({ ok: true });
  if (p.action === 'submit') {
    var data;
    try { data = JSON.parse(p.p || '{}'); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
    return json_(handleSubmit_(data));
  }
  return json_({ ok: false, error: 'unknown_action' });
}

function doPost(e) {
  var data;
  try { data = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  if (data.action === 'ping') return json_({ ok: true });
  if (data.action !== 'submit') return json_({ ok: false, error: 'unknown_action' });
  return json_(handleSubmit_(data));
}

/* ---------------- submit ---------------- */

function handleSubmit_(d) {
  try {
    d = d || {};
    // 1) Honeypot: a bot filled the invisible box. Pretend it worked, store nothing.
    if (text_(d.hp)) return { ok: true };
    // 2) Too fast to be a person. Same silent drop.
    var elapsed = Number(d.elapsed);
    if (!isFinite(elapsed) || elapsed < MIN_FILL_MS) return { ok: true };

    // 3) Re-check every field on the server.
    var c = clean_(d);
    if (!c.ok) return { ok: false, error: 'invalid', field: c.field };

    var stored = null;
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
    try {
      var cache = CacheService.getScriptCache();
      // Same entry sent twice (offline retry): already stored, just confirm.
      var sid = text_(d.sid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
      if (sid && cache.get('lp_sid_' + sid)) return { ok: true };
      // 4) Rate limit across everyone.
      if (!rateOk_(cache)) return { ok: false, error: 'rate_limited' };
      var res = store_(c);
      if (sid) cache.put('lp_sid_' + sid, '1', 21600);
      if (!res.ok) return res;
      stored = res;
    } finally {
      try { lock.releaseLock(); } catch (x) {}
    }
    // 5) Saved. Now (outside the lock, and never able to fail the submission) make the Trello card.
    if (c.photo.has) c.photoStatus = c.photo.ok ? 'attached' : 'failed';   // 'attached' is confirmed only after Trello accepts it
    var card = trelloCard_(c, stored);
    if (c.photo.has && !(card.id && c.photoStatus === 'attached')) c.photoStatus = 'failed';
    if (c.photo.has) notePhoto_(stored, c.photoStatus);
    notify_(c, stored, card.url);
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, error: 'server' };
  }
}

function rateOk_(cache) {
  var now = Math.floor(Date.now() / 1000);
  var list = [];
  try { list = JSON.parse(cache.get('lp_rate') || '[]'); } catch (e) { list = []; }
  list = list.filter(function (t) { return now - t < RATE_WINDOW_S; });
  if (list.length >= RATE_MAX) return false;
  var props = PropertiesService.getScriptProperties();
  var dayKey = 'lp_day_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd');
  var day = Number(props.getProperty(dayKey) || 0);
  if (day >= DAY_MAX) return false;
  list.push(now);
  cache.put('lp_rate', JSON.stringify(list), RATE_WINDOW_S + 60);
  if (!day) { // new day: forget older counters
    var all = props.getProperties();
    Object.keys(all).forEach(function (k) { if (k.indexOf('lp_day_') === 0 && k !== dayKey) props.deleteProperty(k); });
  }
  props.setProperty(dayKey, String(day + 1));
  return true;
}

/* ---------------- validation ---------------- */

function text_(v) { return v === null || v === undefined ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); }

// Never let a value start like a spreadsheet formula.
function safe_(s) { return s.replace(/^[=+\-@\t\r]+/, '').trim(); }

// Optional free text: strip control characters (keep line breaks only when asked), collapse spaces, trim, limit length.
function freeText_(v, max, keepLines) {
  var s = v === null || v === undefined ? '' : String(v);
  s = s.replace(/\r\n?/g, '\n');
  s = keepLines ? s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ') : s.replace(/[\u0000-\u001f\u007f]/g, ' ');
  s = s.replace(/[^\S\n]+/g, ' ');
  if (keepLines) s = s.split('\n').map(function (l) { return l.trim(); }).join('\n').replace(/\n{3,}/g, '\n\n');
  s = safe_(s.trim());
  if (s.length > max) s = safe_(s.slice(0, max).trim());
  return s;
}
var WORK_MAX = 1000, HEARD_MAX = 200;

function zipClean_(v) {
  var s = text_(v);
  if (/^\d{9}$/.test(s)) return s.slice(0, 5) + '-' + s.slice(5);
  if (/^\d{5}-\d{4}$/.test(s)) return s;
  if (/^\d{5}$/.test(s)) return s;
  return '';
}

function clean_(d) {
  var name = safe_(text_(d.name)), street = safe_(text_(d.street)), city = safe_(text_(d.city));
  var state = text_(d.state).toUpperCase(), zip = zipClean_(d.zip), email = text_(d.email).toLowerCase();
  var phoneDigits = text_(d.phone).replace(/\D/g, '');
  if (phoneDigits.length === 11 && phoneDigits.charAt(0) === '1') phoneDigits = phoneDigits.slice(1);
  if (name.length < 2 || name.length > 80 || !/[A-Za-zÀ-ÿ]/.test(name)) return { ok: false, field: 'name' };
  if (street.length < 3 || street.length > 120 || !/\d/.test(street) || !/[A-Za-zÀ-ÿ]/.test(street)) return { ok: false, field: 'street' };
  if (city.length < 2 || city.length > 60 || !/^[A-Za-zÀ-ÿ .'\-]+$/.test(city)) return { ok: false, field: 'city' };
  if (!/^[A-Z]{2}$/.test(state)) return { ok: false, field: 'state' };
  if (!zip) return { ok: false, field: 'zip' };
  // Phone is required (10-digit US number; NANP: area and exchange cannot start with 0 or 1), always stored as ###-###-#### text.
  // Email is optional, but if it is given it must be valid.
  if (!phoneDigits || !/^[2-9]\d{2}[2-9]\d{6}$/.test(phoneDigits)) return { ok: false, field: 'phone' };
  if (email && (email.length > 120 || !/^[^\s@=+]+@[^\s@]+\.[a-z]{2,}$/i.test(email))) return { ok: false, field: 'email' };
  var phone = phoneDigits.slice(0, 3) + '-' + phoneDigits.slice(3, 6) + '-' + phoneDigits.slice(6);
  var lang = text_(d.lang).toLowerCase();
  lang = lang === 'es' ? 'Spanish' : lang === 'en' ? 'English' : '';
  var work = freeText_(d.work, WORK_MAX, true), heard = freeText_(d.heard, HEARD_MAX, false);
  return { ok: true, name: name, street: street, city: city, state: state, zip: zip, phone: phone, email: email, lang: lang, work: work, heard: heard,
           photo: photo_(d), photoStatus: '' };
}

// Optional project photo (v1.11). Never makes the submission fail: a bad photo is just marked not usable.
// Returns { has: false } (none sent), { has: true, ok: false } (sent, but not usable) or { has: true, ok: true, bytes, mime, ext }.
function photo_(d) {
  var raw = d.photo;
  if (raw === null || raw === undefined || raw === '') return { has: false };
  var bad = function (why) { console.error('Photo not used: ' + why); return { has: true, ok: false }; };
  if (typeof raw !== 'string') return bad('not text (only one photo is allowed)');
  var b64 = raw.replace(/^data:[^,]{0,80},/, '').replace(/\s+/g, '');
  if (b64.length > PHOTO_B64_MAX) return bad('too large');
  if (b64.length < 8 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) return bad('not base64');
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (e) { return bad('could not decode'); }
  if (!bytes || bytes.length < PHOTO_MIN_BYTES) return bad('too small');
  if (bytes.length > PHOTO_MAX_BYTES) return bad('too large');
  function b(i) { return bytes[i] & 255; }
  var mime = '', ext = '';
  if (b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) { mime = 'image/jpeg'; ext = 'jpg'; }
  else if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4E && b(3) === 0x47 && b(4) === 0x0D && b(5) === 0x0A && b(6) === 0x1A && b(7) === 0x0A) { mime = 'image/png'; ext = 'png'; }
  else if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) { mime = 'image/webp'; ext = 'webp'; }
  else return bad('not a JPEG, PNG or WebP image');
  return { has: true, ok: true, bytes: bytes, mime: mime, ext: ext };
}

/* ---------------- sheet ---------------- */

function sheet_() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss && ss.getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Clients tab not found');
  return sh;
}

// Map columns from the header row (Clients row 1). Last Updated By is optional.
function cols_(sh) {
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  function find(name) {
    var want = String(name).trim().toLowerCase();
    for (var i = 0; i < headers.length; i++) {
      if (String(headers[i] || '').trim().toLowerCase() === want) return i + 1;
    }
    return 0;
  }
  var col = {
    ID: find('Client ID'), NAME: find('Client Name'), STREET: find('Street'), CITY: find('City'),
    STATE: find('State'), ZIP: find('Zip'), PHONE: find('Phone'), EMAIL: find('Email'),
    ADDED_BY: find('Added By'), DATE_ADDED: find('Date Added'), UPDATED: find('Last Updated'),
    NOTES: find('Notes'), UPDATED_BY: find('Last Updated By'),
    WORK: find('Work Needed') || find('Work Description') || find('Description of Work'),
    HEARD: find('How Heard') || find('Referral Source') || find('Heard About Us')
  };
  var need = ['ID', 'NAME', 'STREET', 'CITY', 'STATE', 'ZIP', 'PHONE', 'EMAIL', 'ADDED_BY', 'DATE_ADDED', 'UPDATED'];
  for (var i = 0; i < need.length; i++) if (!col[need[i]]) throw new Error('Missing column: ' + need[i]);
  col.last = lastCol;
  return col;
}

function today_() {
  var parts = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd').split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}
function todayText_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function normPhone_(v) { var s = String(v || '').replace(/\D/g, ''); return s.length >= 10 ? s.slice(-10) : ''; }
function normEmail_(v) { return String(v || '').trim().toLowerCase(); }
function normZip_(v) {
  var s = String(v || '').replace(/\D/g, '');
  if (s.length >= 9) return s.slice(0, 5) + '-' + s.slice(5, 9);
  if (/^\d{1,4}$/.test(s)) s = ('00000' + s).slice(-5);
  return s.slice(0, 5);
}
var SUFFIX = { street: 'st', avenue: 'ave', av: 'ave', drive: 'dr', road: 'rd', court: 'ct', lane: 'ln', boulevard: 'blvd',
  circle: 'cir', place: 'pl', terrace: 'ter', trail: 'trl', parkway: 'pkwy', highway: 'hwy', way: 'way', north: 'n',
  south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', apartment: 'apt', suite: 'ste' };
function normStreet_(v) {
  return String(v || '').toLowerCase().replace(/[.,#]/g, ' ').split(/\s+/).filter(String)
    .map(function (w) { return SUFFIX[w] || w; }).join(' ');
}

function put_(sh, row, col, val, fmt) {
  if (!col) return;
  var cell = sh.getRange(row, col);
  if (fmt) cell.setNumberFormat(fmt);
  cell.setValue(val);
}

// Text for the Notes column when there is no dedicated column for a field.
function extraNotes_(c, COL) {
  var parts = [];
  if (c.work && !COL.WORK) parts.push('Work needed: ' + c.work.replace(/\s*\n+\s*/g, ' '));
  if (c.heard && !COL.HEARD) parts.push('Heard about us: ' + c.heard);
  return parts.join('; ');
}

function store_(c) {
  var sh = sheet_();
  var COL = cols_(sh);
  var last = sh.getLastRow();
  var rows = last >= 2 ? sh.getRange(2, 1, last - 1, COL.last).getValues() : [];
  var p = normPhone_(c.phone), em = normEmail_(c.email), st = normStreet_(c.street) + '|' + normZip_(c.zip);
  var match = -1, maxId = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var m = /^C-(\d+)$/.exec(String(r[COL.ID - 1]).trim());
    if (m) maxId = Math.max(maxId, parseInt(m[1], 10));
    if (match >= 0) continue;
    if ((p && normPhone_(r[COL.PHONE - 1]) === p) ||
        (em && normEmail_(r[COL.EMAIL - 1]) === em) ||
        (normStreet_(r[COL.STREET - 1]) && normStreet_(r[COL.STREET - 1]) + '|' + normZip_(r[COL.ZIP - 1]) === st)) match = i;
  }

  if (match >= 0) {
    // Existing client: never overwrite. Fill blank cells only, note the resubmission.
    var rowNum = match + 2, r0 = rows[match], diffs = [];
    var fields = [[COL.NAME, c.name, 'name'], [COL.STREET, c.street, 'street'], [COL.CITY, c.city, 'city'],
                  [COL.STATE, c.state, 'state'], [COL.ZIP, c.zip, 'zip'], [COL.PHONE, c.phone, 'phone'], [COL.EMAIL, c.email, 'email']];
    fields.forEach(function (f) {
      if (!f[1] || !f[0]) return;
      var cur = String(r0[f[0] - 1] === null || r0[f[0] - 1] === undefined ? '' : r0[f[0] - 1]).trim();
      if (!cur) {
        var fmt = (f[0] === COL.ZIP || f[0] === COL.PHONE) ? '@' : '';
        put_(sh, rowNum, f[0], f[1], fmt);
      } else {
        var same = f[0] === COL.PHONE ? normPhone_(cur) === normPhone_(f[1])
          : f[0] === COL.EMAIL ? normEmail_(cur) === normEmail_(f[1])
          : f[0] === COL.STREET ? normStreet_(cur) === normStreet_(f[1])
          : f[0] === COL.ZIP ? normZip_(cur) === normZip_(f[1])
          : cur.toLowerCase() === String(f[1]).toLowerCase();
        if (!same) diffs.push(f[2] + ': ' + f[1]);
      }
    });
    var note = 'Launchpad resubmission ' + todayText_() + (diffs.length ? ' (sent different ' + diffs.join(', ') + ')' : '');
    // Dedicated columns (only if they already exist): fill a blank cell; if it already says something else, keep it and note the new text.
    var extraDiffs = [];
    [[COL.WORK, c.work, 'work needed'], [COL.HEARD, c.heard, 'heard about us']].forEach(function (f) {
      if (!f[0] || !f[1]) return;
      var cur = String(r0[f[0] - 1] === null || r0[f[0] - 1] === undefined ? '' : r0[f[0] - 1]).trim();
      if (!cur) put_(sh, rowNum, f[0], f[1]);
      else if (cur.toLowerCase() !== f[1].toLowerCase()) extraDiffs.push(f[2] + ': ' + f[1].replace(/\s*\n+\s*/g, ' '));
    });
    var extra = extraNotes_(c, COL);
    if (extraDiffs.length) extra = extra ? extra + '; ' + extraDiffs.join('; ') : extraDiffs.join('; ');
    if (extra) note += ' (' + extra + ')';
    if (COL.NOTES) {
      var oldNotes = String(r0[COL.NOTES - 1] || '').trim();
      put_(sh, rowNum, COL.NOTES, safe_(oldNotes ? oldNotes + '; ' + note : note));
    }
    put_(sh, rowNum, COL.UPDATED, today_(), 'yyyy-mm-dd');
    put_(sh, rowNum, COL.UPDATED_BY, APP_NAME);
    return { ok: true, matched: true, id: String(r0[COL.ID - 1] || '').trim(), row: rowNum, notesCol: COL.NOTES };
  }

  // New client: next ID (highest existing number + 1, never reused).
  var id = 'C-' + ('0000' + (maxId + 1)).slice(-4);
  var row = Math.max(last + 1, 2);
  var t = today_();
  put_(sh, row, COL.ID, id, '@');
  put_(sh, row, COL.NAME, c.name);
  put_(sh, row, COL.STREET, c.street);
  put_(sh, row, COL.CITY, c.city);
  put_(sh, row, COL.STATE, c.state);
  put_(sh, row, COL.ZIP, c.zip, '@');
  put_(sh, row, COL.PHONE, c.phone, '@');
  put_(sh, row, COL.EMAIL, c.email);
  put_(sh, row, COL.ADDED_BY, APP_NAME);
  put_(sh, row, COL.DATE_ADDED, t, 'yyyy-mm-dd');
  put_(sh, row, COL.UPDATED, t, 'yyyy-mm-dd');
  put_(sh, row, COL.UPDATED_BY, APP_NAME);
  if (COL.WORK && c.work) put_(sh, row, COL.WORK, c.work);
  if (COL.HEARD && c.heard) put_(sh, row, COL.HEARD, c.heard);
  var extraNew = extraNotes_(c, COL);
  if (COL.NOTES && extraNew) put_(sh, row, COL.NOTES, safe_(extraNew));
  return { ok: true, created: true, id: id, row: row, notesCol: COL.NOTES };
}

// After the Trello step: add "Photo attached in Trello" / "Photo upload failed" to the end of this row's Notes. Never throws.
function notePhoto_(stored, status) {
  try {
    if (!stored || !stored.row || !stored.notesCol) return;
    var line = status === 'attached' ? 'Photo attached in Trello' : 'Photo upload failed';
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) { console.error('Photo note skipped: sheet busy'); return; }
    try {
      var cell = sheet_().getRange(stored.row, stored.notesCol);
      var old = String(cell.getValue() || '').trim();
      cell.setValue(safe_(old ? old + '; ' + line : line));
    } finally {
      try { lock.releaseLock(); } catch (x) {}
    }
  } catch (err) {
    console.error('Photo note failed: ' + String(err && err.message || err).slice(0, 150));
  }
}

/* ---------------- Trello card (optional, never blocks the client) ---------------- */

// Trello descriptions are Markdown: keep client text literal so it can't format or @mention anything.
function md_(s) { return String(s || '').replace(/([\\`*_{}\[\]()<>#~|!])/g, '\\$1'); }

function trelloText_(c, stored) {
  var maps = 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(c.street + ', ' + c.city + ', ' + c.state + ' ' + c.zip);
  var when = whenText_();
  var id = stored && stored.id ? stored.id : '';
  var lines = [
    '**Phone:** ' + c.phone,
    '**Email:** ' + (c.email ? md_(c.email) : '(none)'),
    '**Address:** ' + md_(c.street + ', ' + c.city + ', ' + c.state + ' ' + c.zip),
    '**Map:** ' + maps
  ];
  if (c.work) lines.push('**Work needed:** ' + md_(c.work).replace(/\n/g, '  \n'));
  if (c.heard) lines.push('**Heard about us:** ' + md_(c.heard));
  if (c.photo && c.photo.has) lines.push(c.photoStatus === 'failed' ? '**Photo:** the client added one, but it could not be attached' : '**Photo:** attached in Trello card');
  if (c.lang) lines.push('**Language:** ' + c.lang);
  if (id) lines.push('**Client ID:** ' + id + (stored.matched ? ' (returning client, sent the form again)' : ' (new client)'));
  lines.push('**Submitted:** ' + when);
  lines.push('');
  lines.push('_Added by ' + APP_NAME + '_');
  return {
    name: (c.name + ' - ' + c.city).slice(0, 150),
    desc: lines.join('  \n').slice(0, 8000)
  };
}

function whenText_() { return Utilities.formatDate(new Date(), TZ, 'MMM d, yyyy h:mm a') + ' ET'; }

// Returns { url, id } of the new card ('' for both if no card was made). Never throws.
// If the client sent a usable photo it is attached inside the card (never as the cover); a photo problem never undoes the card.
function trelloCard_(c, stored) {
  var out = { url: '', id: '' };
  try {
    var props = PropertiesService.getScriptProperties();
    var key = props.getProperty('TRELLO_KEY'), token = props.getProperty('TRELLO_TOKEN'), listId = props.getProperty('TRELLO_LIST_ID');
    if (!key || !token || !listId) return out;                   // not set up: skip quietly
    listId = String(listId).trim();
    if (!/^[0-9a-f]{24}$/i.test(listId)) { console.error('Trello skipped: TRELLO_LIST_ID is not a 24-character list id'); return out; }
    var auth = 'OAuth oauth_consumer_key="' + String(key).trim() + '", oauth_token="' + String(token).trim() + '"';
    var t = trelloText_(c, stored);
    var resp = UrlFetchApp.fetch(TRELLO_CARDS_URL, {
      method: 'post',
      headers: { Authorization: auth },
      payload: { idList: listId, name: t.name, desc: t.desc, pos: 'top' },
      muteHttpExceptions: true
    });
    var code = resp.getResponseCode();
    if (code < 200 || code >= 300) { console.error('Trello card not created (HTTP ' + code + ')'); return out; }
    var info = {};
    try { info = JSON.parse(resp.getContentText()) || {}; } catch (e2) { info = {}; }
    var u = String(info.shortUrl || '');
    out.url = /^https:\/\/trello\.com\/c\/[A-Za-z0-9]+$/.test(u) ? u : '';
    var cardId = String(info.id || '');
    out.id = /^[0-9a-f]{24}$/i.test(cardId) ? cardId : '';
    if (c.photo && c.photo.has && c.photo.ok) {
      var attached = false;
      try { attached = !!out.id && attachPhoto_(out.id, c.photo, auth); }
      catch (pe) { console.error('Photo upload failed: ' + String(pe && pe.message || pe).replace(/[A-Za-z0-9]{24,}/g, '***').slice(0, 150)); }
      if (!attached) {
        c.photoStatus = 'failed';
        if (out.id) {      // make the card say so, best effort
          try {
            UrlFetchApp.fetch(TRELLO_CARDS_URL + '/' + out.id, {
              method: 'put', headers: { Authorization: auth }, payload: { desc: trelloText_(c, stored).desc }, muteHttpExceptions: true
            });
          } catch (pe2) { console.error('Card note about the photo failed'); }
        }
      }
    }
    return out;
  } catch (err) {
    // Log only a short message; never the key, token or client details.
    console.error('Trello card failed: ' + String(err && err.message || err).replace(/[A-Za-z0-9]{24,}/g, '***').slice(0, 200));
    return out;
  }
}

// Trello "create attachment": POST /1/cards/{id}/attachments with the file (multipart). setCover=false keeps the photo INSIDE the
// card (under Attachments) instead of making it the card cover / a big picture on the front of the card. Trello documents setCover
// as a query parameter, so it is in the address (and repeated in the form). Returns true only if Trello accepted the photo.
function attachPhoto_(cardId, photo, auth) {
  var name = 'Project photo.' + photo.ext;
  var blob = Utilities.newBlob(photo.bytes, photo.mime, name);
  var url = TRELLO_CARDS_URL + '/' + cardId + '/attachments?setCover=false&name=' + encodeURIComponent(name) + '&mimeType=' + encodeURIComponent(photo.mime);
  var resp = UrlFetchApp.fetch(url, {
    method: 'post',
    headers: { Authorization: auth },
    payload: { file: blob, name: name, mimeType: photo.mime, setCover: 'false' },     // an object with a file = sent as multipart
    muteHttpExceptions: true
  });
  var code = resp.getResponseCode();
  if (code < 200 || code >= 300) { console.error('Photo upload failed (HTTP ' + code + ')'); return false; }
  return true;
}

/* ---------------- email alert to Victor (never blocks the client) ---------------- */

function esc_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function notify_(c, stored, cardUrl) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (/^(1|true|yes|on)$/i.test(String(props.getProperty('NOTIFY_OFF') || '').trim())) return;
    var to = String(props.getProperty('NOTIFY_EMAIL') || '').trim();
    if (!to) to = String(Session.getEffectiveUser().getEmail() || '').trim();
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[A-Za-z]{2,}$/.test(to)) { console.error('Email alert skipped: no valid address to send to'); return; }
    var returning = !!(stored && stored.matched);
    var id = stored && stored.id ? stored.id : '';
    var addr = c.street + ', ' + c.city + ', ' + c.state + ' ' + c.zip;
    var maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(addr);
    var when = whenText_();
    var kind = returning ? 'Returning client (sent the form again)' : 'New client';
    var subject = ('New Launchpad client: ' + c.name + ' - ' + c.city).replace(/[\r\n]+/g, ' ').slice(0, 150);
    var telHref = 'tel:+1' + c.phone.replace(/\D/g, '');
    var plain = [
      'A client just sent their info through Launchpad.', '',
      'Name: ' + c.name, 'Phone: ' + c.phone + ' (call: ' + telHref + ')', 'Email: ' + (c.email || '(none)'),
      'Address: ' + addr, 'Map: ' + maps, 'Client ID: ' + (id || '(not available)') + ' - ' + kind, 'Sent: ' + when
    ];
    if (c.work) plain.push('Work needed: ' + c.work);
    if (c.heard) plain.push('Heard about us: ' + c.heard);
    var photoLine = !(c.photo && c.photo.has) ? '' : c.photoStatus === 'attached' ? 'Photo: attached in Trello card' : 'Photo: the client added one, but it could not be attached';
    if (photoLine) plain.push(photoLine);
    if (cardUrl) plain.push('Trello card: ' + cardUrl);
    var html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">' +
      '<p><b>A client just sent their info through Launchpad.</b></p>' +
      '<p><b>' + esc_(c.name) + '</b><br>' +
      'Phone: <a href="' + esc_(telHref) + '">' + esc_(c.phone) + '</a><br>' +
      'Email: ' + (c.email ? '<a href="mailto:' + esc_(c.email) + '">' + esc_(c.email) + '</a>' : '(none)') + '<br>' +
      'Address: <a href="' + esc_(maps) + '">' + esc_(addr) + '</a></p>' +
      ((c.work || c.heard) ? '<p>' + (c.work ? '<b>Work needed:</b> ' + esc_(c.work).replace(/\n/g, '<br>') : '') +
        (c.work && c.heard ? '<br>' : '') + (c.heard ? '<b>Heard about us:</b> ' + esc_(c.heard) : '') + '</p>' : '') +
      (photoLine ? '<p><b>Photo:</b> ' + esc_(photoLine.slice(7)) + '</p>' : '') +
      '<p>Client ID: ' + esc_(id || '(not available)') + ' &ndash; ' + esc_(kind) + '<br>Sent: ' + esc_(when) + '</p>' +
      (cardUrl ? '<p><a href="' + esc_(cardUrl) + '">Open the Trello card</a></p>' : '') +
      '</div>';
    MailApp.sendEmail({ to: to, subject: subject, body: plain.join('\n'), htmlBody: html, name: 'Artistry Launchpad' });
  } catch (err) {
    console.error('Email alert failed: ' + String(err && err.message || err).replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+/g, '***').replace(/[A-Za-z0-9]{24,}/g, '***').slice(0, 200));
  }
}

// Run this ONCE from the Apps Script editor (select setupCheckTrello > Run). It asks Google for the permissions
// (talk to Trello + send you email) and checks your three Trello properties by reading the list's name. It creates no card.
// It sends ONE short test email to you (so you know the alert works) and is not reachable from the web app link.
function setupCheckTrello() {
  try {
    var me = String(PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || '').trim() || Session.getEffectiveUser().getEmail();
    MailApp.sendEmail({ to: me, subject: 'Launchpad alerts are working', body: 'This is a test. When a client sends their info through Launchpad, you will get an email like this one.', name: 'Artistry Launchpad' });
    console.log('Test email sent. Check your inbox.');
  } catch (e) { console.log('Could not send the test email: ' + String(e && e.message || e).slice(0, 150)); }
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('TRELLO_KEY'), token = props.getProperty('TRELLO_TOKEN'), listId = props.getProperty('TRELLO_LIST_ID');
  if (!key || !token || !listId) { console.log('Missing one of TRELLO_KEY, TRELLO_TOKEN, TRELLO_LIST_ID in Script properties.'); return; }
  var resp = UrlFetchApp.fetch('https://api.trello.com/1/lists/' + encodeURIComponent(String(listId).trim()) + '?fields=name', {
    headers: { Authorization: 'OAuth oauth_consumer_key="' + String(key).trim() + '", oauth_token="' + String(token).trim() + '"' },
    muteHttpExceptions: true
  });
  var code = resp.getResponseCode();
  if (code === 200) console.log('Trello OK. List found: ' + JSON.parse(resp.getContentText()).name);
  else console.log('Trello check failed (HTTP ' + code + '). Re-check the key, token and list id.');
}

function json_(obj) {
  // Only status flags ever leave this script, never sheet data (including IDs).
  var out = { ok: !!obj.ok };
  if (!obj.ok && obj.error) out.error = obj.error;
  if (!obj.ok && obj.field) out.field = obj.field;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
