// v1.11: optional project photo, attached INSIDE the Trello card (never as the cover). Mocked sheet, Trello and mail.
const { makeEnv } = require('./gas-mock.cjs');
const assert = require('assert'), fs = require('fs'), path = require('path');
const H = ['Client ID','Client Name','Street','City','State','Zip','Phone','Email','Added By','Date Added','Last Updated','AR Measured On','Estimate Date','Estimate Total','Job Type','Notes','Last Updated By'];
const seed = () => [H, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','561-555-0001','victor@example.com','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test client (Victor)','Route']];
const KEY = 'k'.repeat(32), TOKEN = 't'.repeat(64), LIST = '63d967aee40e6f36a1a56af2', CARD = '5f1e2d3c4b5a69788796a5b4';
const logs = [];
const cons = { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')) };
function jpeg(n) { const b = Buffer.alloc(n, 7); Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]).copy(b); b[n - 2] = 0xFF; b[n - 1] = 0xD9; return b; }
function png(n) { const b = Buffer.alloc(n, 9); Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]).copy(b); return b; }
function webp(n) { const b = Buffer.alloc(n, 5); Buffer.from('RIFF').copy(b, 0); Buffer.from('WEBP').copy(b, 8); return b; }
// attach: 'ok' | 'http500' | 'throw'
function mk(attach = 'ok', rows = seed(), noTrello = false) {
  const e = makeEnv(rows, { sheetId: 'SHEETID', console: cons });
  if (!noTrello) { e.props.set('TRELLO_KEY', KEY); e.props.set('TRELLO_TOKEN', TOKEN); e.props.set('TRELLO_LIST_ID', LIST); }
  e.setFetch((url, o) => {
    if (/\/attachments/.test(url)) {
      if (attach === 'throw') throw new Error('Exception: Timeout ' + KEY);
      if (attach === 'http500') return { getResponseCode: () => 500, getContentText: () => 'boom' };
      return { getResponseCode: () => 200, getContentText: () => '{"id":"a1","isUpload":true}' };
    }
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ id: CARD, shortUrl: 'https://trello.com/c/fT1tMp1G' }) };
  });
  return e;
}
const base = { action: 'submit', elapsed: 9000, hp: '', name: 'TEST Client', street: '123 TEST Street', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '561-555-0100', email: '' };
const send = (e, o) => e.post(Object.assign({}, base, o));
const N = 15;
const attCalls = (e) => e.fetchCalls.filter(c => /\/attachments/.test(c.url));
let e, r, n = 0;
const ok = (m) => console.log(++n + ' ok: ' + m);

// 1) good photo: attached inside the card, never as cover
const J = jpeg(200000);
e = mk(); r = send(e, { sid: 'p1', photo: J.toString('base64'), photoName: 'x.jpg', photoType: 'image/jpeg', work: 'TEST Patio' });
assert.deepStrictEqual(r, { ok: true });
let a = attCalls(e); assert.strictEqual(a.length, 1);
const u = new URL(a[0].url);
assert.strictEqual(u.origin + u.pathname, 'https://api.trello.com/1/cards/' + CARD + '/attachments');
assert.strictEqual(u.searchParams.get('setCover'), 'false');
assert.strictEqual(a[0].opts.method, 'post');
assert.strictEqual(a[0].opts.payload.setCover, 'false');
const blob = a[0].opts.payload.file;
assert.ok(blob && blob.__blob, 'file is a blob (multipart)');
assert.ok(Buffer.from(blob.getBytes().map(b => b & 255)).equals(J), 'blob bytes equal the photo');
assert.strictEqual(blob.getContentType(), 'image/jpeg'); assert.strictEqual(blob.getName(), 'Project photo.jpg');
assert.strictEqual(a[0].opts.payload.mimeType, 'image/jpeg'); assert.strictEqual(a[0].opts.payload.name, 'Project photo.jpg');
assert.ok(/^OAuth oauth_consumer_key="k+", oauth_token="t+"$/.test(a[0].opts.headers.Authorization));
assert.ok(!a[0].url.includes(KEY) && !a[0].url.includes(TOKEN), 'no key/token in the address');
assert.strictEqual(e.fetchCalls.length, 2); // card + attachment only (no cover PUT)
assert.ok(e.fetchCalls[0].opts.payload.desc.includes('**Photo:** attached in Trello card'));
assert.strictEqual(e.grid[2][N], 'Work needed: TEST Patio; Photo attached in Trello');
assert.ok(e.mailCalls[0].body.includes('Photo: attached in Trello card') && e.mailCalls[0].htmlBody.includes('<b>Photo:</b> attached in Trello card'));
assert.ok(e.mailCalls[0].body.includes('Trello card: https://trello.com/c/fT1tMp1G'));
assert.strictEqual(e.grid[0].length, H.length);
assert.ok(!e.grid.some(row => row.some(v => typeof v === 'string' && v.length > 500)), 'no photo data in the sheet');
console.log('--- sample Trello card description (with photo) ---\n' + e.fetchCalls[0].opts.payload.desc + '\n---\n--- sample alert email (with photo) ---\n' + e.mailCalls[0].body + '\n---');
ok('photo: card created, then ONE attachment call: POST .../cards/<id>/attachments?setCover=false, multipart file blob identical to the photo, Authorization header only');
ok('photo: Notes says "Photo attached in Trello", card + email say "Photo: attached in Trello card", no new column, photo bytes never in the sheet');

// 2) no photo: nothing changes
e = mk(); r = send(e, { sid: 'p2' }); assert.deepStrictEqual(r, { ok: true });
assert.strictEqual(attCalls(e).length, 0); assert.strictEqual(e.fetchCalls.length, 1);
assert.ok(!e.grid[2][N]); assert.ok(!/Photo/.test(e.fetchCalls[0].opts.payload.desc + e.mailCalls[0].body + e.mailCalls[0].htmlBody));
r = send(e, { sid: 'p2b', phone: '561-555-0199', street: '9 TEST Rd', photo: '' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(attCalls(e).length, 0);
ok('no photo (or empty photo): no attachment call and no Photo text anywhere');

// 3) Trello refuses the photo: row, card and email all still happen
e = mk('http500'); r = send(e, { sid: 'p3', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true });
assert.strictEqual(e.grid.length, 3); assert.strictEqual(e.grid[2][N], 'Photo upload failed');
assert.strictEqual(e.mailCalls.length, 1);
assert.ok(e.mailCalls[0].body.includes('Photo: the client added one, but it could not be attached') && e.mailCalls[0].body.includes('Trello card: https://trello.com/c/'));
const put = e.fetchCalls.filter(c => c.opts.method === 'put'); assert.strictEqual(put.length, 1);
assert.ok(put[0].url.endsWith('/cards/' + CARD) && put[0].opts.payload.desc.includes('could not be attached') && !put[0].opts.payload.desc.includes('attached in Trello card'));
assert.ok(logs.some(l => l.includes('Photo upload failed (HTTP 500)')));
ok('Trello rejects the photo (HTTP 500): sheet row, card and email still done; Notes "Photo upload failed"; card description corrected');

// 4) upload throws (timeout): same, and no secret in the log
logs.length = 0;
e = mk('throw'); r = send(e, { sid: 'p4', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid[2][N], 'Photo upload failed'); assert.strictEqual(e.mailCalls.length, 1);
assert.ok(!logs.join('\n').includes(KEY) && !logs.join('\n').includes(TOKEN));
ok('upload throws an exception: submission ok, Notes "Photo upload failed", key/token never logged');

// 5) unusable photos: submission still saved, nothing uploaded
const big = Buffer.concat([jpeg(100), Buffer.alloc(3 * 1024 * 1024, 1)]);
const bads = {
  'a PDF': Buffer.from('%PDF-1.4 ' + 'x'.repeat(500)).toString('base64'),
  'plain text': Buffer.from('hello this is not an image at all '.repeat(10)).toString('base64'),
  'GIF': Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(500)]).toString('base64'),
  'SVG': Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">' + ' '.repeat(300) + '</svg>').toString('base64'),
  'over 3 MB': big.toString('base64'),
  'not base64': '!!!notbase64!!!'.repeat(20),
  'tiny': Buffer.from([0xFF, 0xD8, 0xFF]).toString('base64'),
  'two photos (array)': [J.toString('base64'), J.toString('base64')],
  'a number': 12345678
};
Object.keys(bads).forEach((k, i) => {
  e = mk(); r = send(e, { sid: 'q' + i, photo: bads[k] });
  assert.deepStrictEqual(r, { ok: true }, k); assert.strictEqual(e.grid.length, 3, k);
  assert.strictEqual(attCalls(e).length, 0, k); assert.strictEqual(e.grid[2][N], 'Photo upload failed', k);
  assert.strictEqual(e.mailCalls.length, 1, k); assert.ok(e.fetchCalls[0].opts.payload.desc.includes('could not be attached'), k);
});
ok('unusable photos (PDF, text, GIF, SVG, over 3 MB, not base64, tiny, two photos, wrong type): still saved, nothing uploaded, "Photo upload failed"');

// 6) PNG / WebP accepted; type comes from the file bytes, not from what the app claims
e = mk(); send(e, { sid: 'r1', photo: png(5000).toString('base64'), photoType: 'image/jpeg', photoName: 'evil.exe' });
a = attCalls(e); assert.strictEqual(a.length, 1); assert.strictEqual(a[0].opts.payload.file.getContentType(), 'image/png'); assert.strictEqual(a[0].opts.payload.file.getName(), 'Project photo.png');
e = mk(); send(e, { sid: 'r2', photo: 'data:image/webp;base64,' + webp(5000).toString('base64') });
a = attCalls(e); assert.strictEqual(a.length, 1); assert.strictEqual(a[0].opts.payload.file.getContentType(), 'image/webp');
e = mk(); send(e, { sid: 'r3', photo: jpeg(3 * 1024 * 1024).toString('base64') }); assert.strictEqual(attCalls(e).length, 1);
e = mk(); send(e, { sid: 'r4', photo: jpeg(3 * 1024 * 1024 + 1).toString('base64') }); assert.strictEqual(attCalls(e).length, 0);
ok('PNG and WebP accepted, real type read from the bytes (name/type sent by the app ignored), exactly 3 MB ok, 3 MB + 1 byte refused');

// 7) Trello not set up: sheet + email still fine
e = mk('ok', seed(), true); r = send(e, { sid: 's1', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.fetchCalls.length, 0); assert.strictEqual(e.grid[2][N], 'Photo upload failed');
assert.strictEqual(e.mailCalls.length, 1); assert.ok(e.mailCalls[0].body.includes('could not be attached'));
ok('Trello not set up: nothing sent to Trello, sheet and email still done, Notes "Photo upload failed"');

// 8) returning client: note appended after the resubmission note
e = mk(); r = send(e, { sid: 't1', name: 'Victor F', street: '4260 applecrest dr', phone: '561-555-0001', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 2);
assert.ok(e.grid[1][N].startsWith('Test client (Victor); Launchpad resubmission ') && e.grid[1][N].endsWith('; Photo attached in Trello'), e.grid[1][N]);
assert.strictEqual(attCalls(e).length, 1);
ok('returning client: "Photo attached in Trello" appended to the existing Notes, nothing overwritten');

// 9) same entry sent twice (retry): one row, one photo
e = mk(); send(e, { sid: 'u1', photo: J.toString('base64') }); r = send(e, { sid: 'u1', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 3); assert.strictEqual(attCalls(e).length, 1);
ok('retry of the same entry (same sid): stored once, photo attached once');

// 10) spam checks still run before any photo work
e = mk(); send(e, { sid: 'v1', hp: 'x', photo: J.toString('base64') }); send(e, { sid: 'v2', elapsed: 100, photo: J.toString('base64') }); send(e, { sid: 'v3', phone: '1', photo: J.toString('base64') });
assert.strictEqual(e.grid.length, 2); assert.strictEqual(e.fetchCalls.length, 0); assert.strictEqual(e.mailCalls.length, 0);
ok('honeypot / too-fast / invalid phone with a photo: nothing stored, nothing uploaded, no email');

// 11) rate limit and public-door rules unchanged
e = mk(); assert.strictEqual(e.ctx.RATE_MAX, 6); assert.strictEqual(e.ctx.RATE_WINDOW_S, 600); assert.strictEqual(e.ctx.DAY_MAX, 60);
for (let i = 0; i < 6; i++) assert.deepStrictEqual(send(e, { sid: 'w' + i, name: 'TEST C' + i, phone: '561-555-01' + (10 + i), street: i + ' TEST Rd' }), { ok: true });
assert.deepStrictEqual(send(e, { sid: 'w9', name: 'TEST C9', phone: '561-555-0199', street: '99 TEST Rd', photo: J.toString('base64') }), { ok: false, error: 'rate_limited' });
assert.strictEqual(attCalls(e).length, 0);
ok('rate limit unchanged (6 per 10 minutes); a rate-limited submission uploads nothing');

// 12) failing alert email or Trello card does not break a photo submission
e = mk(); e.setMail(() => { throw new Error('mail down'); }); r = send(e, { sid: 'x1', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid[2][N], 'Photo attached in Trello');
e = mk(); e.setFetch(() => ({ getResponseCode: () => 401, getContentText: () => 'unauthorized' })); r = send(e, { sid: 'x2', photo: J.toString('base64') });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid[2][N], 'Photo upload failed'); assert.strictEqual(e.mailCalls.length, 1);
ok('mail failure or Trello card failure with a photo: submission still ok, sheet row kept');

// 13) permissions: appsscript.json unchanged (no new scope); public app and repo hold no secrets
const man = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'appsscript.json'), 'utf8'));
assert.deepStrictEqual(man.oauthScopes.slice().sort(), ['https://www.googleapis.com/auth/script.external_request', 'https://www.googleapis.com/auth/script.send_mail', 'https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/userinfo.email']);
const appSrc = ['app.js', 'index.html', 'config.js', 'sw.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
assert.ok(!/TRELLO|api\.trello\.com|oauth_token|SHEETID|1NtkTNltz/i.test(appSrc), 'no Trello/sheet details in the public app');
assert.ok(!/UrlFetchApp|setCover/.test(appSrc));
const gs = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
assert.ok(/var SHEET_ID = '';/.test(gs) && !/[0-9a-f]{24}/i.test(gs.replace(/[^\n]*\/\/.*$/gm, '')) );
ok('appsscript.json needs no change (same 4 scopes); public app has no key/token/sheet id; repo Code.gs has a blank SHEET_ID');

// 14) new app payload against the OLD (v1.10) script: accepted, photo ignored (publish order does not matter)
const old = makeEnv(seed(), { sheetId: '1NtkTNltzcimtxtY5ufXxWc3loMYSH6Fcb98RF-Xbv2s', codePath: '/workspace/artistry-suite-data/apps-script/launchpad/Code.gs.bak-pre-v111', console: cons });
r = old.post(Object.assign({}, base, { sid: 'y1', photo: J.toString('base64'), photoName: 'a.jpg', photoType: 'image/jpeg' }));
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(old.grid.length, 3);
ok('new app (photo POST) against the old v1.10 script: accepted, photo ignored');
console.log('ALL V1.11 TESTS PASSED');
