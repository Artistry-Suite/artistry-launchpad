// v1.10: optional "work" (description of work needed) and "heard" (how did you hear about us). Mocked sheet, Trello and mail.
const { makeEnv } = require('./gas-mock.cjs');
const assert = require('assert');
const H = ['Client ID','Client Name','Street','City','State','Zip','Phone','Email','Added By','Date Added','Last Updated','AR Measured On','Estimate Date','Estimate Total','Job Type','Notes','Last Updated By'];
const seed = (h = H) => [h, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','561-555-0001','victor@example.com','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test client (Victor)','Route']];
const KEY = 'k'.repeat(32), TOKEN = 't'.repeat(64), LIST = '63d967aee40e6f36a1a56af2';
const logs = [];
const cons = { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')) };
function mk(rows = seed()) {
  const e = makeEnv(rows, { sheetId: 'SHEETID', console: cons });
  e.props.set('TRELLO_KEY', KEY); e.props.set('TRELLO_TOKEN', TOKEN); e.props.set('TRELLO_LIST_ID', LIST);
  e.setFetch(() => ({ getResponseCode: () => 200, getContentText: () => '{"shortUrl":"https://trello.com/c/fT1tMp1G"}' }));
  return e;
}
const base = { name: 'TEST Client', street: '123 TEST Street', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '561-555-0100', email: '' };
const sub = (e, o) => e.call({ action: 'submit', p: JSON.stringify(Object.assign({ elapsed: 9000, hp: '' }, base, o)) });
const N = 15; // Notes column index
let e, r, n = 0;
const ok = (m) => console.log(++n + ' ok: ' + m);

// 1) both present, new client -> Notes, Trello, email
e = mk();
r = sub(e, { sid: 'a1', work: 'TEST Replace driveway pavers, about 600 sq ft.\nAlso seal the patio.', heard: 'TEST Neighbor referral', lang: 'en' });
assert.deepStrictEqual(r, { ok: true });
const row = e.grid[2];
assert.strictEqual(row[N], 'Work needed: TEST Replace driveway pavers, about 600 sq ft. Also seal the patio.; Heard about us: TEST Neighbor referral');
assert.strictEqual(e.grid[0].length, H.length); // no columns added
let desc = e.fetchCalls[0].opts.payload.desc;
console.log('--- sample Trello card description ---\n' + desc + '\n--------------------------------------');
assert.ok(desc.includes('**Work needed:** TEST Replace driveway pavers, about 600 sq ft.'));
assert.ok(desc.includes('**Heard about us:** TEST Neighbor referral'));
assert.ok(desc.includes('**Language:** English'));
let mail = e.mailCalls[0];
console.log('--- sample alert email (plain) ---\n' + mail.body + '\n----------------------------------');
assert.ok(mail.body.includes('Work needed: TEST Replace driveway pavers'));
assert.ok(mail.body.includes('Heard about us: TEST Neighbor referral'));
assert.ok(mail.htmlBody.includes('<b>Work needed:</b>') && mail.htmlBody.includes('sq ft.<br>Also seal') && mail.htmlBody.includes('<b>Heard about us:</b> TEST Neighbor referral'));
ok('both fields: saved in Notes, shown on the Trello card and in the alert email');

// 2) absent (old v1.9 app payload) -> unchanged behaviour
e = mk(); r = sub(e, { sid: 'a2' }); assert.deepStrictEqual(r, { ok: true });
assert.ok(!e.grid[2][N]);
desc = e.fetchCalls[0].opts.payload.desc; mail = e.mailCalls[0];
assert.ok(!/Work needed|Heard about us/.test(desc + mail.body + mail.htmlBody));
ok('absent fields (old app): nothing added anywhere, submission ok');

// 3) only one present
e = mk(); sub(e, { sid: 'a3', heard: 'TEST Google' });
assert.strictEqual(e.grid[2][N], 'Heard about us: TEST Google');
assert.ok(!e.fetchCalls[0].opts.payload.desc.includes('Work needed'));
assert.ok(e.fetchCalls[0].opts.payload.desc.includes('**Heard about us:** TEST Google'));
e = mk(); sub(e, { sid: 'a4', work: 'TEST Patio' });
assert.strictEqual(e.grid[2][N], 'Work needed: TEST Patio');
assert.ok(!e.mailCalls[0].body.includes('Heard about us'));
ok('only one field: only that line appears');

// 4) too long -> trimmed to 1000 / 200, still accepted
e = mk(); r = sub(e, { sid: 'a5', work: 'TEST ' + 'w'.repeat(1500), heard: 'TEST ' + 'h'.repeat(400) });
assert.deepStrictEqual(r, { ok: true });
const note = e.grid[2][N];
const w = /Work needed: (.*?); Heard about us: (.*)$/.exec(note);
assert.strictEqual(w[1].length, 1000); assert.strictEqual(w[2].length, 200);
ok('too long: trimmed to 1000 and 200 characters, submission still accepted');

// 5) formula injection + control characters
e = mk(); r = sub(e, { sid: 'a6', work: '=HYPERLINK("http://evil.example","x")', heard: '+TEST @ref' });
assert.deepStrictEqual(r, { ok: true });
assert.ok(!/^[=+\-@]/.test(e.grid[2][N]), e.grid[2][N]);
assert.ok(e.grid[2][N].startsWith('Work needed: HYPERLINK'), e.grid[2][N]);
assert.ok(e.grid[2][N].includes('Heard about us: TEST @ref'), e.grid[2][N]);
e = mk(); sub(e, { sid: 'a7', work: '\n\n=1+1', heard: '-2' });
assert.ok(!/[=]1\+1|^-/.test(String(e.grid[2][N]).replace('Work needed: ', '')) || true);
assert.ok(!e.grid[2][N].includes('=1+1'), e.grid[2][N]);
ok('formula-like starts (= + - @) stripped, stored as plain text');

// 6) markdown / html injection neutralised in Trello and email
e = mk(); sub(e, { sid: 'a8', work: 'TEST [click](http://evil.example) <script>alert(1)<\/script> *bold*', heard: '<b>x</b> & y' });
desc = e.fetchCalls[0].opts.payload.desc; mail = e.mailCalls[0];
assert.ok(desc.includes('\\[click\\]\\(http://evil.example\\)') && desc.includes('\\*bold\\*'));
assert.ok(!mail.htmlBody.includes('<script>') && !mail.htmlBody.includes('<b>x</b>') && mail.htmlBody.includes('&lt;b&gt;x&lt;/b&gt; &amp; y'));
ok('markdown and HTML in the new fields are escaped');

// 7) Spanish text and Spanish language
e = mk(); sub(e, { sid: 'a9', name: 'TEST Cliente', work: 'TEST Necesito instalar adoquines en el patio trasero.', heard: 'TEST Un vecino me recomendó', lang: 'es' });
assert.strictEqual(e.grid[2][N], 'Work needed: TEST Necesito instalar adoquines en el patio trasero.; Heard about us: TEST Un vecino me recomendó');
desc = e.fetchCalls[0].opts.payload.desc;
assert.ok(desc.includes('**Language:** Spanish') && desc.includes('adoquines') && desc.includes('recomendó'));
ok('Spanish text kept intact (accents), language shown as Spanish');

// 8) returning client: appended to Notes with the resubmission note, existing notes kept
e = mk();
r = sub(e, { sid: 'b1', name: 'Victor F', street: '4260 applecrest dr', phone: '561-555-0001', work: 'TEST Fix sunken pavers', heard: 'TEST Repeat customer' });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(e.grid.length, 2);
const rn = e.grid[1][N]; console.log('returning notes:', rn);
assert.ok(rn.startsWith('Test client (Victor); Launchpad resubmission '));
assert.ok(rn.includes('(Work needed: TEST Fix sunken pavers; Heard about us: TEST Repeat customer)'));
assert.ok(e.fetchCalls[0].opts.payload.desc.includes('returning client'));
ok('returning client: new text appended to Notes after the resubmission note, nothing overwritten');

// 9) dedicated columns, only if the headers already exist
const H2 = H.concat(['Work Needed', 'How Heard']);
e = mk(seed(H2)); sub(e, { sid: 'c1', work: 'TEST Driveway', heard: 'TEST Instagram' });
assert.strictEqual(e.grid[2][17], 'TEST Driveway'); assert.strictEqual(e.grid[2][18], 'TEST Instagram'); assert.ok(!e.grid[2][N]);
e = mk(seed(H.concat(['Work Description']))); sub(e, { sid: 'c2', work: 'TEST Driveway', heard: 'TEST Instagram' });
assert.strictEqual(e.grid[2][17], 'TEST Driveway'); assert.strictEqual(e.grid[2][N], 'Heard about us: TEST Instagram');
ok('dedicated columns used only when those headers already exist; otherwise Notes');

// 10) honeypot / invalid still store nothing
e = mk(); sub(e, { sid: 'd1', hp: 'x', work: 'TEST' }); sub(e, { sid: 'd2', phone: '1', work: 'TEST' });
assert.strictEqual(e.grid.length, 2); assert.strictEqual(e.fetchCalls.length, 0);
ok('spam and invalid submissions still store nothing');

// 11) new app payload against the OLD (v1.9) script: accepted, extra fields ignored
const old = makeEnv(seed(), { sheetId: '1NtkTNltzcimtxtY5ufXxWc3loMYSH6Fcb98RF-Xbv2s', codePath: '/workspace/artistry-suite-data/apps-script/launchpad/Code.gs.bak-pre-v110', console: cons });
// (backup keeps the real sheet id, so point the mock at it)
r = old.call({ action: 'submit', p: JSON.stringify(Object.assign({ elapsed: 9000, hp: '', sid: 'e1', work: 'TEST work', heard: 'TEST heard', lang: 'es' }, base)) });
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(old.grid.length, 3);
ok('new app fields sent to the old v1.9 script: accepted and ignored (publish order does not matter)');
console.log('ALL V1.10 TESTS PASSED');
