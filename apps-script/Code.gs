/**
 * Artistry Launchpad - client self-entry endpoint for the Artistry Suite Data sheet.
 *
 * This is a SEPARATE Apps Script project from the one Artistry Estimates uses, so it
 * cannot change or break the other apps' connection. It can only ADD client info:
 * it never returns, lists, or reveals anything that is already in the sheet.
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
 * Sheet rules (README tab of Artistry Suite Data): Client ID C-0001.. never reused,
 * never add a second row for the same client, Last Updated on every write, never delete rows,
 * Zip and Phone stored as plain text. Rows created here get Added By = "Launchpad".
 */

// Paste the spreadsheet ID between the quotes (the long code in the sheet's address bar
// between /d/ and /edit). The copy Grok Bot gives you already has it filled in.
var SHEET_ID = '';
var SHEET_NAME = 'Clients';
var TZ = 'America/New_York';
var NUM_COLS = 16;
var COL = { ID: 1, NAME: 2, STREET: 3, CITY: 4, STATE: 5, ZIP: 6, PHONE: 7, EMAIL: 8, ADDED_BY: 9,
            DATE_ADDED: 10, UPDATED: 11, AR_DATE: 12, EST_DATE: 13, EST_TOTAL: 14, JOB: 15, NOTES: 16 };

// Spam guard settings
var MIN_FILL_MS = 4000;          // a real person needs at least ~4 s to fill the form
var RATE_MAX = 6;                // accepted submissions...
var RATE_WINDOW_S = 600;         // ...per 10 minutes, across everyone
var DAY_MAX = 60;                // hard daily ceiling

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
      return res.ok ? { ok: true } : res;
    } finally {
      try { lock.releaseLock(); } catch (x) {}
    }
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

function clean_(d) {
  var name = safe_(text_(d.name)), street = safe_(text_(d.street)), city = safe_(text_(d.city));
  var state = text_(d.state).toUpperCase(), zip = text_(d.zip), email = text_(d.email).toLowerCase();
  var phoneDigits = text_(d.phone).replace(/\D/g, '');
  if (phoneDigits.length === 11 && phoneDigits.charAt(0) === '1') phoneDigits = phoneDigits.slice(1);
  if (name.length < 2 || name.length > 80 || !/[A-Za-zÀ-ÿ]/.test(name)) return { ok: false, field: 'name' };
  if (street.length < 3 || street.length > 120 || !/\d/.test(street) || !/[A-Za-zÀ-ÿ]/.test(street)) return { ok: false, field: 'street' };
  if (city.length < 2 || city.length > 60 || !/^[A-Za-zÀ-ÿ .'\-]+$/.test(city)) return { ok: false, field: 'city' };
  if (!/^[A-Z]{2}$/.test(state)) return { ok: false, field: 'state' };
  if (!/^\d{5}$/.test(zip)) return { ok: false, field: 'zip' };
  if (text_(d.phone) && !/^[2-9]\d{2}[2-9]\d{6}$/.test(phoneDigits)) return { ok: false, field: 'phone' };
  if (email && (email.length > 120 || !/^[^\s@=+]+@[^\s@]+\.[a-z]{2,}$/i.test(email))) return { ok: false, field: 'email' };
  if (!phoneDigits && !email) return { ok: false, field: 'contact' };
  var phone = phoneDigits ? phoneDigits.slice(0, 3) + '-' + phoneDigits.slice(3, 6) + '-' + phoneDigits.slice(6) : '';
  return { ok: true, name: name, street: street, city: city, state: state, zip: zip, phone: phone, email: email };
}

/* ---------------- sheet ---------------- */

function sheet_() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss && ss.getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Clients tab not found');
  return sh;
}

function today_() {
  var parts = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd').split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}
function todayText_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function normPhone_(v) { var s = String(v || '').replace(/\D/g, ''); return s.length >= 10 ? s.slice(-10) : ''; }
function normEmail_(v) { return String(v || '').trim().toLowerCase(); }
function normZip_(v) { var s = String(v || '').trim(); if (/^\d{1,4}$/.test(s)) s = ('00000' + s).slice(-5); return s.slice(0, 5); }
var SUFFIX = { street: 'st', avenue: 'ave', av: 'ave', drive: 'dr', road: 'rd', court: 'ct', lane: 'ln', boulevard: 'blvd',
  circle: 'cir', place: 'pl', terrace: 'ter', trail: 'trl', parkway: 'pkwy', highway: 'hwy', way: 'way', north: 'n',
  south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', apartment: 'apt', suite: 'ste' };
function normStreet_(v) {
  return String(v || '').toLowerCase().replace(/[.,#]/g, ' ').split(/\s+/).filter(String)
    .map(function (w) { return SUFFIX[w] || w; }).join(' ');
}

function store_(c) {
  var sh = sheet_();
  var last = sh.getLastRow();
  var rows = last >= 2 ? sh.getRange(2, 1, last - 1, NUM_COLS).getValues() : [];
  var p = normPhone_(c.phone), em = normEmail_(c.email), st = normStreet_(c.street) + '|' + c.zip;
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
      if (!f[1]) return;
      var cur = String(r0[f[0] - 1] === null || r0[f[0] - 1] === undefined ? '' : r0[f[0] - 1]).trim();
      var cell = sh.getRange(rowNum, f[0]);
      if (!cur) {
        if (f[0] === COL.ZIP || f[0] === COL.PHONE) cell.setNumberFormat('@');
        cell.setValue(f[1]);
      } else {
        var same = f[0] === COL.PHONE ? normPhone_(cur) === normPhone_(f[1])
          : f[0] === COL.EMAIL ? normEmail_(cur) === normEmail_(f[1])
          : f[0] === COL.STREET ? normStreet_(cur) === normStreet_(f[1])
          : f[0] === COL.ZIP ? normZip_(cur) === f[1]
          : cur.toLowerCase() === String(f[1]).toLowerCase();
        if (!same) diffs.push(f[2] + ': ' + f[1]);
      }
    });
    var note = 'Launchpad resubmission ' + todayText_() + (diffs.length ? ' (sent different ' + diffs.join(', ') + ')' : '');
    var oldNotes = String(r0[COL.NOTES - 1] || '').trim();
    sh.getRange(rowNum, COL.NOTES).setValue(safe_(oldNotes ? oldNotes + '; ' + note : note));
    sh.getRange(rowNum, COL.UPDATED).setNumberFormat('yyyy-mm-dd').setValue(today_());
    return { ok: true, matched: true };
  }

  // New client: next ID (highest existing number + 1, never reused).
  var id = 'C-' + ('0000' + (maxId + 1)).slice(-4);
  var row = Math.max(last + 1, 2);
  var t = today_();
  sh.getRange(row, 1, 1, 11).setNumberFormats([['@', '@', '@', '@', '@', '@', '@', '@', '@', 'yyyy-mm-dd', 'yyyy-mm-dd']]);
  sh.getRange(row, 1, 1, 11).setValues([[id, c.name, c.street, c.city, c.state, c.zip, c.phone, c.email, 'Launchpad', t, t]]);
  return { ok: true, created: true, id: id };
}

function json_(obj) {
  // Only status flags ever leave this script, never sheet data.
  var out = { ok: !!obj.ok };
  if (!obj.ok && obj.error) out.error = obj.error;
  if (!obj.ok && obj.field) out.field = obj.field;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
