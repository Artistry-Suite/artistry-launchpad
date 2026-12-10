// Trello card creation tests (mocked UrlFetchApp + Script Properties). No network, no real sheet, no real Trello.
const { makeEnv } = require('./gas-mock.cjs');
const assert = require('assert');
const fs = require('fs'), path = require('path');
const H = ['Client ID','Client Name','Street','City','State','Zip','Phone','Email','Added By','Date Added','Last Updated','AR Measured On','Estimate Date','Estimate Total','Job Type','Notes','Last Updated By'];
const seed = () => [H, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','561-555-0001','victor@example.com','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test client (Victor)','Route']];
const KEY = 'k'.repeat(32), TOKEN = 't'.repeat(64) + 'ZZ', LIST = '63d967aee40e6f36a1a56af2';
const logs = [];
const cons = { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')) };
const ok200 = () => ({ getResponseCode: () => 200, getContentText: () => '{"id":"abc","shortUrl":"https://trello.com/c/fT1tMp1G"}' });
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
assert.strictEqual(e.mailCalls.length, 1);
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
e.ctx.setupCheckTrello(); assert.ok(logs.some(l => l.includes('VISITAS PENDIENTES'))); noSecrets('setup log', logs.join('\n')); assert.strictEqual(e.mailCalls.length, 1); assert.strictEqual(e.mailCalls[0].subject, 'Launchpad alerts are working');
e = mk(false); logs.length = 0; e.ctx.setupCheckTrello(); assert.ok(logs.some(l => l.includes('Missing')));
console.log('10 ok: setupCheckTrello is editor-only, read-only, secret-free');

// 13) email alert to Victor (script owner) after a saved submission
const mailSecrets = (m) => { const s = JSON.stringify(m); assert.ok(!s.includes(KEY) && !s.includes(TOKEN) && !s.includes('SHEETID')); };
e = mk(); r = sub(e, { sid: 'n1' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.mailCalls.length, 1);
let m = e.mailCalls[0];
assert.strictEqual(m.to, 'victor@example.com');                                                   // script owner, nothing hardcoded
assert.strictEqual(m.subject, 'New Launchpad client: Test Client - Palm Beach Gardens');
assert.ok(m.htmlBody.includes('<a href="tel:+15615550100">561-555-0100</a>'));                       // tap-to-call
assert.ok(m.body.includes('561-555-0100') && m.body.includes('test@example.com') && m.body.includes('123 Example Street, Palm Beach Gardens, FL 33410'));
assert.ok(m.htmlBody.includes('https://www.google.com/maps/search/?api=1&amp;query=123%20Example%20Street'));
assert.ok(m.body.includes('C-0002') && m.body.includes('New client') && /Sent: [A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d{2} (AM|PM) ET/.test(m.body));
assert.ok(m.body.includes('Trello card: https://trello.com/c/fT1tMp1G') && m.htmlBody.includes('href="https://trello.com/c/fT1tMp1G"'));
mailSecrets(m); console.log('--- alert email (plain) ---\n' + m.body + '\n---------------------------');
console.log('13 ok: owner gets a clear email with tel: link, map, id, ET time and the Trello card link');

// 14) blank email: optional end to end (card + alert say none)
e = mk(); r = sub(e, { sid: 'ne', email: '' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid[2][7], '');
assert.ok(e.fetchCalls[0].opts.payload.desc.includes('**Email:** (none)')); assert.ok(e.mailCalls[0].body.includes('Email: (none)')); assert.ok(!e.mailCalls[0].htmlBody.includes('mailto:'));
e = mk(); r = sub(e, { sid: 'bad', email: 'nope' }); assert.strictEqual(r.ok, false); assert.strictEqual(e.mailCalls.length, 0); assert.strictEqual(e.fetchCalls.length, 0);
console.log('14 ok: email blank -> saved, card and alert say (none); invalid email rejected, nothing sent');

// 15) overrides and off switch
e = mk(); e.props.set('NOTIFY_OFF', 'true'); sub(e, { sid: 'off' }); assert.strictEqual(e.mailCalls.length, 0); assert.strictEqual(e.fetchCalls.length, 1);
e = mk(); e.props.set('NOTIFY_OFF', 'false'); sub(e, { sid: 'off2' }); assert.strictEqual(e.mailCalls.length, 1);
e = mk(); e.props.set('NOTIFY_EMAIL', 'heather@example.com'); sub(e, { sid: 'ov' }); assert.strictEqual(e.mailCalls[0].to, 'heather@example.com');
e = mk(); e.props.set('NOTIFY_EMAIL', 'bad address, x@y.co'); logs.length = 0; r = sub(e, { sid: 'ov2' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.mailCalls.length, 0); assert.ok(logs.some(l => l.includes('Email alert skipped')));
const eNoOwner = makeEnv(seed(), { sheetId: 'SHEETID', console: cons, owner: '' }); eNoOwner.setFetch(ok200); r = sub(eNoOwner, { sid: 'no' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(eNoOwner.mailCalls.length, 0);
console.log('15 ok: NOTIFY_OFF skips, NOTIFY_EMAIL overrides, bad/no address skips quietly');

// 16) alert works without Trello; Trello failure or mail failure never breaks anything
e = mk(false); r = sub(e, { sid: 'nt' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.mailCalls.length, 1); assert.ok(!e.mailCalls[0].body.includes('Trello card:'));
e = mk(); e.setFetch(() => ({ getResponseCode: () => 500, getContentText: () => 'x' })); r = sub(e, { sid: 'tf' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.mailCalls.length, 1); assert.ok(!e.mailCalls[0].body.includes('Trello card:'));
e = mk(); e.setFetch(() => ({ getResponseCode: () => 200, getContentText: () => '{"shortUrl":"https://evil.example/x"}' })); sub(e, { sid: 'ev' }); assert.ok(!e.mailCalls[0].body.includes('evil.example'));
e = mk(); logs.length = 0; e.setMail(() => { throw new Error('Service invoked too many times: victor@example.com ' + TOKEN); });
r = sub(e, { sid: 'mf' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 3); assert.strictEqual(e.fetchCalls.length, 1);
assert.ok(logs.some(l => l.includes('Email alert failed'))); assert.ok(!logs.join('\n').includes('victor@example.com')); noSecrets('mail fail log', logs.join('\n'));
e = mk(); e.setMail(() => { throw new Error('boom'); }); e.setFetch(() => { throw new Error('boom'); }); r = sub(e, { sid: 'both' }); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 3);
console.log('16 ok: alert without Trello; Trello failure, mail failure, or both -> client still ok and row saved');

// 17) alert is safe: HTML escaped, no header injection, nothing for bots/invalid/retries; returning client labelled
e = mk(); sub(e, { sid: 'x', name: '<b>Eve</b> "O\'Neil" & Co', street: '1 <script>alert(1)<\/script> St', city: 'Jupiter' }); m = e.mailCalls[0];
assert.ok(!m.htmlBody.includes('<script>') && !m.htmlBody.includes('<b>Eve')); assert.ok(m.htmlBody.includes('&lt;b&gt;Eve&lt;/b&gt;') && m.htmlBody.includes('&amp; Co'));
assert.ok(!/[\r\n]/.test(m.subject)); assert.ok(m.subject.startsWith('New Launchpad client: '));
e = mk(); sub(e, { sid: 'hdr', name: 'Bob\r\nBcc: evil@example.com' }); assert.ok(!/[\r\n]/.test(e.mailCalls[0].subject)); assert.strictEqual(e.mailCalls[0].to, 'victor@example.com');
e = mk(); sub(e, { sid: 'a', phone: '123' }); sub(e, { sid: 'b', hp: 'x' }); sub(e, { sid: 'c', elapsed: 100 }); sub(e, { sid: 'd' }); sub(e, { sid: 'd' }); assert.strictEqual(e.mailCalls.length, 1);
e = mk(); sub(e, { sid: 'rt', name: 'Victor F', street: '4260 applecrest dr', zip: '33410', phone: '561-555-0001', email: 'victor@example.com' });
assert.ok(e.mailCalls[0].body.includes('C-0001 - Returning client'));
console.log('17 ok: HTML escaped, no header injection, bots/invalid/retries send nothing, returning client labelled');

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
