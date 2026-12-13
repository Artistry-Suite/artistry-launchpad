// Minimal Google Apps Script mock to run apps-script/Code.gs in Node.
const fs = require('fs'), vm = require('vm');
function makeEnv(initialRows, opts = {}) {
  const grid = initialRows.map(r => r.slice()); // row 0 = header
  const formats = {};
  const cache = new Map(), props = new Map(); const fetchCalls = [], mailCalls = []; let mailHandler = null; let fetchHandler = opts.fetchHandler || null;
  const range = (r, c, nr = 1, nc = 1) => ({
    getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (grid[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
    setValues(vals) { vals.forEach((row, i) => row.forEach((v, j) => { while (grid.length < r + i) grid.push([]); grid[r - 1 + i][c - 1 + j] = v; })); return this; },
    getValue() { return this.getValues()[0][0]; },
    setValue(v) { if (typeof v === 'string' && v.startsWith('=')) throw new Error('FORMULA WRITTEN: ' + v); return this.setValues([[v]]); },
    setNumberFormat(f) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) formats[(r + i) + ':' + (c + j)] = f; return this; },
    setNumberFormats(fs_) { fs_.forEach((row, i) => row.forEach((f, j) => formats[(r + i) + ':' + (c + j)] = f)); return this; },
  });
  const sheet = {
    getLastRow() { let n = grid.length; while (n > 0 && !(grid[n - 1] || []).some(v => v !== '' && v !== undefined)) n--; return n; },
    getLastColumn() { let m = 0; grid.forEach(r => { if (r && r.length > m) m = r.length; }); return m; },
    getRange: range
  };
  const fmtDate = (d, tz, f) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true, hourCycle: 'h12' }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {}); const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; const tok = { yyyy: p.year, MMM: MON[Number(p.month) - 1], MM: p.month, dd: p.day, d: String(Number(p.day)), h: String(Number(p.hour)), mm: p.minute, a: p.dayPeriod }; return f.replace(/yyyy|MMM|MM|dd|mm|d|h|a/g, t => tok[t]); };
  const ctx = {
    console: opts.console || console, JSON, Date, Math, Number, String, Object, isFinite, parseInt,
    SpreadsheetApp: { openById(id) { if (opts.sheetId && id !== opts.sheetId) throw new Error('bad id'); return { getSheetByName: n => n === 'Clients' ? sheet : null }; }, getActiveSpreadsheet: () => null },
    CacheService: { getScriptCache: () => ({ get: k => cache.has(k) ? cache.get(k) : null, put: (k, v) => cache.set(k, v) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, v), getProperties: () => Object.fromEntries(props), deleteProperty: k => props.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: fmtDate,
      base64Decode: (str) => { if (!/^[A-Za-z0-9+\/]*={0,2}$/.test(str)) throw new Error('Invalid base64'); return Array.from(Buffer.from(str, 'base64'), b => (b > 127 ? b - 256 : b)); },
      newBlob: (bytes, type, name) => ({ __blob: true, _bytes: Buffer.from(bytes.map(b => b & 255)), getBytes() { return Array.from(this._bytes, b => (b > 127 ? b - 256 : b)); }, getContentType: () => type, getName: () => name }) },
    encodeURIComponent,
    MailApp: { sendEmail(o) { if (mailHandler) mailHandler(o); mailCalls.push(o); } },
    Session: { getEffectiveUser: () => ({ getEmail: () => opts.owner === undefined ? 'victor@example.com' : opts.owner }) },
    UrlFetchApp: { fetch(url, opts) { const call = { url, opts }; fetchCalls.push(call); const h = opts.fetchHandler || fetchHandler; if (!h) throw new Error('no fetch handler'); return h(url, opts); } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
  };
  vm.createContext(ctx);
  let code = fs.readFileSync(opts.codePath || require('path').join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
  if (opts.sheetId) code = code.replace("var SHEET_ID = '';", `var SHEET_ID = '${opts.sheetId}';`);
  vm.runInContext(code, ctx);
  const call = (params) => JSON.parse(ctx.doGet({ parameter: params }).s);
  const post = (obj) => JSON.parse(ctx.doPost({ postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } }).s);
  return { ctx, grid, formats, cache, props, call, post, fetchCalls, mailCalls, setMail: (h) => { mailHandler = h; }, setFetch: (h) => { fetchHandler = h; }, resetRate: () => cache.delete('lp_rate') };
}
module.exports = { makeEnv };
