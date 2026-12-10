// Trello card creation tests (mocked UrlFetchApp + Script Properties). No network, no real sheet, no real Trello.
const { makeEnv } = require('./gas-mock.cjs');
const assert = require('assert');
const fs = require('fs'), path = require('path');
const H = ['Client ID','Client Name','Street','City','State','Zip','Phone','Email','Added By','Date Added','Last Updated','AR Measured On','Estimate Date','Estimate Total','Job Type','Notes','Last Updated By'];
const seed = () => [H, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','561-555-0001','victor@example.com','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test client (Victor)','Route']];
const KEY = 'k'.repeat(32), TOKEN = 't'.repeat(64) + 'ZZ', LIST = '63d967aee40e6f36a1a56af2';
const logs = [];
const cons = { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')) };
const ok200 = () => ({ getResponseCode: () => 200, getContentText: () => '{"id":"abc"}' });
function mk(withProps = true) {
  const e = makeEnv(seed(), { sheetId: 'SHEETID', console: cons });
  if (withProps) { e.props.set('TRELLO_KEY', KEY); e.props.set('TRELLO_TOKEN', TOKEN); e.props.set('TRELLO_LIST_ID', LIST); }
  e.setFetch(ok200);
  return e;
}
const base = { name: 'Test Client', street: '123 Example Street', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '561-555-0100', email: 'test@example.com' };
const sub = (e, o) => e.call({ action: 'submit', p: JSON.stringify(Object.assign({ elapsed: 9000, hp: '' }, base, o)) });
const noSecrets = (label, x) => { const s = typeof x === 'string' ? x : JSON.stringify(x); assert.ok(!s.includes(KEY), label + ' leaks key'); assert.ok(!s.includes(TOKEN), label + ' leaks token'); };
let e, r;

// 1) success: right payload, sheet row first, response unchanged
e = mk(); logs.length = 0;
r = sub(e, { sid: 's1', lang: 'es' });
assert.deepStrictEqual(r, { ok: true });
assert.strictEqual(e.grid.length, 3); assert.strictEqual(e.grid[2][0], 'C-0002');
assert.strictEqual(e.fetchCalls.length, 1);
let { url, opts } = e.fetchCalls[0];
assert.strictEqual(url, 'https://api.trello.com/1/cards'); assert.strictEqual(opts.method, 'post');
assert.strictEqual(opts.payload.idList, LIST); assert.strictEqual(opts.payload.pos, 'top');
assert.strictEqual(opts.payload.name, 'Test Client - Palm Beach Gardens');
const d = opts.payload.desc; console.log('--- card description ---\n' + d + '\n------------------------');
['561-555-0100', 'test@example.com', '123 Example Street, Palm Beach Gardens, FL 33410', 'https://www.google.com/maps/search/?api=1&query=123%20Example%20Street%2C%20Palm%20Beach%20Gardens%2C%20FL%2033410',
 'Spanish', 'C-0002', '(new client)', 'Added by Launchpad'].forEach(s => assert.ok(d.includes(s), 'desc missing ' + s));
assert.match(d, /\*\*Submitted:\*\* [A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d{2} (AM|PM) ET/);
assert.ok(opts.headers.Authorization.includes(KEY) && opts.headers.Authorization.includes(TOKEN)); // auth only in header
assert.ok(!JSON.stringify(opts.payload).includes(KEY) && !JSON.stringify(opts.payload).includes(TOKEN)); // never in body or URL
assert.ok(!url.includes(KEY) && !url.includes(TOKEN));
assert.strictEqual(opts.muteHttpExceptions, true);
noSecrets('response', r); noSecrets('logs', logs.join('\n'));
console.log('1 ok: success posts the right card and the client still gets {ok:true}');

// 2) Trello error (HTTP 401/500) never fails the client; logged without secrets
['401', '500'].forEach(code => {
  e = mk(); logs.length = 0; e.setFetch(() => ({ getResponseCode: () => Number(code), getContentText: () => 'invalid token ' + TOKEN }));
  r = sub(e, { sid: 'e' + code }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 3);
  assert.ok(logs.some(l => l.includes('HTTP ' + code))); noSecrets('error log', logs.join('\n')); noSecrets('response', r);
});
console.log('2 ok: Trello 401/500 -> client still ok, row saved, log has no secrets');

// 3) Trello throws (no permission / network) -> still ok
e = mk(); logs.length = 0; e.setFetch(() => { throw new Error('Exception: Request failed ' + TOKEN + ' permission'); });
r = sub(e, { sid: 'x1' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 3);
assert.ok(logs.some(l => l.includes('Trello card failed'))); noSecrets('throw log', logs.join('\n'));
console.log('3 ok: fetch exception -> client still ok, secrets redacted in the log');

// 4) missing properties -> skip quietly (no fetch, no log)
['TRELLO_KEY', 'TRELLO_TOKEN', 'TRELLO_LIST_ID'].forEach(k => {
  e = mk(); e.props.delete(k); logs.length = 0; r = sub(e, { sid: 'm' + k });
  assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.fetchCalls.length, 0); assert.strictEqual(e.grid.length, 3); assert.strictEqual(logs.length, 0);
});
e = mk(false); r = sub(e, { sid: 'none' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.fetchCalls.length, 0);
console.log('4 ok: any missing property -> no Trello call, quiet, sheet still saved');

// 5) bad list id -> skipped
e = mk(); e.props.set('TRELLO_LIST_ID', 'not-a-list'); r = sub(e, { sid: 'bl' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.fetchCalls.length, 0);
console.log('5 ok: malformed list id -> skipped');

// 6) no card unless the sheet row was saved
e = mk(); r = sub(e, { sid: 'v1', phone: '123' }); assert.strictEqual(r.ok, false); assert.strictEqual(e.fetchCalls.length, 0);               // validation
r = sub(e, { sid: 'h1', hp: 'spam' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.fetchCalls.length, 0);                    // honeypot
r = sub(e, { sid: 'f1', elapsed: 500 }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.fetchCalls.length, 0);                  // too fast
const eBad = makeEnv([['Nope']], { sheetId: 'SHEETID', console: cons }); eBad.props.set('TRELLO_KEY', KEY); eBad.props.set('TRELLO_TOKEN', TOKEN); eBad.props.set('TRELLO_LIST_ID', LIST); eBad.setFetch(ok200);
r = sub(eBad, { sid: 'sf' }); assert.strictEqual(r.ok, false); assert.strictEqual(eBad.fetchCalls.length, 0);                                     // sheet failure
console.log('6 ok: validation / honeypot / too-fast / sheet failure -> no card');

// 7) retry with same sid -> one row, one card
e = mk(); sub(e, { sid: 'same' }); sub(e, { sid: 'same' }); assert.strictEqual(e.fetchCalls.length, 1); assert.strictEqual(e.grid.length, 3);
console.log('7 ok: offline retry (same sid) -> still exactly one card');

// 8) returning client: card still made, shows the existing id, sheet not overwritten
e = mk(); r = sub(e, { sid: 'rt', name: 'Victor F', street: '4260 applecrest dr', zip: '33410', phone: '561-555-0001', email: 'victor@example.com' });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 2); assert.strictEqual(e.fetchCalls.length, 1);
assert.ok(e.fetchCalls[0].opts.payload.desc.includes('C-0001 (returning client')); assert.strictEqual(e.grid[1][1], 'Victor Fernandez');
console.log('8 ok: returning client -> card says C-0001 returning client');

// 9) text is sanitized: markdown / links / mentions can't be injected, control chars gone
e = mk(); r = sub(e, { sid: 'inj', name: '@board *Evil* Name', street: '9 [click](http://evil.example) St', city: "O'Brien Beach", email: 'a_b@example.com' });
assert.ok(r.ok); const p = e.fetchCalls[0].opts.payload;
assert.ok(!p.name.startsWith('@')); assert.ok(!/\[click\]\(http/.test(p.desc), p.desc); assert.ok(p.desc.includes('\\[click\\]\\(http://evil.example\\)'));
assert.ok(p.desc.includes('a\\_b@example.com')); assert.ok(!/[\u0000-\u0008\u000b-\u001f]/.test(p.name + p.desc));
e = mk(); r = sub(e, { sid: 'ctl', name: 'Line\nBreak\tName' }); assert.ok(r.ok); assert.strictEqual(e.fetchCalls[0].opts.payload.name, 'Line Break Name - Palm Beach Gardens');
console.log('9 ok: markdown/link/@mention text neutralised, control characters removed');

// 10) setup helper is not reachable from the web
e = mk(); assert.deepStrictEqual(e.call({ action: 'setupCheckTrello' }), { ok: false, error: 'unknown_action' }); assert.strictEqual(e.fetchCalls.length, 0);
// and it works from the editor: reads the list name, logs, creates nothing
e = mk(); logs.length = 0; e.setFetch((u, o) => { assert.ok(u.startsWith('https://api.trello.com/1/lists/' + LIST)); assert.ok(!o.method || o.method === 'get'); return { getResponseCode: () => 200, getContentText: () => '{"name":"VISITAS PENDIENTES"}' }; });
e.ctx.setupCheckTrello(); assert.ok(logs.some(l => l.includes('VISITAS PENDIENTES'))); noSecrets('setup log', logs.join('\n'));
e = mk(false); logs.length = 0; e.ctx.setupCheckTrello(); assert.ok(logs.some(l => l.includes('Missing')));
console.log('10 ok: setupCheckTrello is editor-only, read-only, secret-free');

// 11) no credentials or sheet id in public/repo files
const root = path.join(__dirname, '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.name === '.git' ? [] : x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
const bad = walk(root).filter(f => !/\.(png|ico|mp3|wav|ogg)$/.test(f) && !f.includes(path.sep + 'tests' + path.sep) && /1NtkTNltzcimtxtY5ufXxWc3loMYSH6Fcb98RF|[0-9a-f]{32}\b.*trello|ATTA[0-9A-Za-z]{20,}/i.test(fs.readFileSync(f, 'utf8')));
assert.deepStrictEqual(bad, []); 
assert.ok(!/TRELLO_(KEY|TOKEN|LIST_ID)\s*=\s*['"][^'"]+['"]/.test(fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8')));
assert.ok(!/trello/i.test(fs.readFileSync(path.join(root, 'app.js'), 'utf8') + fs.readFileSync(path.join(root, 'index.html'), 'utf8') + fs.readFileSync(path.join(root, 'config.js'), 'utf8')));
console.log('11 ok: no Trello credentials, list id or sheet id anywhere in the repo or public app');

// 12) Trello call happens after the lock is released (never holds up other submissions)
e = mk(); let released = false; let lockWasReleased = null;
e.ctx.LockService.getScriptLock = () => ({ tryLock: () => true, releaseLock() { released = true; } });
e.setFetch(() => { lockWasReleased = released; return ok200(); }); sub(e, { sid: 'lk' }); assert.strictEqual(lockWasReleased, true);
console.log('12 ok: card is created after the lock is released');
console.log('ALL TRELLO TESTS PASSED');
