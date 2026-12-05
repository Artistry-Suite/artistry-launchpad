const { makeEnv } = require('./gas-mock.cjs');
const assert = require('assert');
const H = ['Client ID','Client Name','Street','City','State','Zip','Phone','Email','Added By','Date Added','Last Updated','AR Measured On','Estimate Date','Estimate Total','Job Type','Notes'];
const seed = [H, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','','','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test client (Victor)']];
const env = makeEnv(seed, { sheetId: 'SHEETID' });
const sub = (o) => env.call({ action: 'submit', p: JSON.stringify(Object.assign({ elapsed: 9000, hp: '' }, o)) });
const base = { name: 'Jenny Rivera', street: '123 Green Ave', city: 'Jupiter', state: 'FL', zip: '33458', phone: '(561) 555-0142', email: '' };
let r;
// ping
r = env.call({ action: 'ping' }); assert.deepStrictEqual(r, { ok: true }); console.log('ping ok', r);
// unknown
assert.strictEqual(env.call({ action: 'list' }).ok, false); console.log('list refused');
// new row
r = sub(Object.assign({ sid: 'a1' }, base)); assert.deepStrictEqual(r, { ok: true });
let row = env.grid[2]; console.log('new row', row);
assert.strictEqual(row[0], 'C-0002'); assert.strictEqual(row[8], 'Launchpad'); assert.strictEqual(row[6], '561-555-0142'); assert.strictEqual(env.formats['3:6'], '@'); assert.strictEqual(env.formats['3:7'], '@');
// same sid retry -> nothing new
r = sub(Object.assign({ sid: 'a1' }, base)); assert.strictEqual(env.grid.length, 3); assert.strictEqual(env.grid[2][15] || '', ''); console.log('sid retry ignored');
// duplicate by street+zip variant with email -> fills email, notes
r = sub({ name: 'Victor F', street: '4260 applecrest dr.', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '', email: 'Victor@Example.com', sid: 'b1' });
assert.ok(r.ok); assert.strictEqual(env.grid.length, 3); row = env.grid[1]; console.log('dup row', row);
assert.strictEqual(row[1], 'Victor Fernandez'); assert.strictEqual(row[7], 'victor@example.com'); assert.match(row[15], /^Test client \(Victor\); Launchpad resubmission \d{4}-\d{2}-\d{2} \(sent different name: Victor F\)$/);
// duplicate by phone
r = sub(Object.assign({}, base, { street: '9 Other St', zip: '33401', city: 'West Palm Beach', phone: '561.555.0142', sid: 'c1' }));
assert.strictEqual(env.grid.length, 3); console.log('dup by phone note:', env.grid[2][15]);
// honeypot
env.resetRate();
r = sub(Object.assign({}, base, { name: 'Bot Bot', street: '1 Spam Rd', zip: '11111', phone: '2125550199', hp: 'http://spam', sid: 'd1' }));
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(env.grid.length, 3); console.log('honeypot dropped silently');
// too fast
r = sub(Object.assign({}, base, { name: 'Fast Bot', street: '2 Spam Rd', zip: '11112', phone: '2125550198', elapsed: 800, sid: 'e1' }));
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(env.grid.length, 3); console.log('too-fast dropped silently');
// validation
const bad = [{ zip: '3345' }, { state: 'Florida' }, { phone: '123', email: '' }, { phone: '', email: 'nope' }, { phone: '', email: '' }, { name: '=HYPERLINK("x")', street: '' }, { city: 'C1ty' }];
bad.forEach(b => { const x = sub(Object.assign({}, base, b, { sid: 'v' + Math.random() })); assert.strictEqual(x.ok, false); console.log('rejected', JSON.stringify(b), '->', x.error, x.field); });
// formula injection stripped
env.resetRate();
r = sub({ name: '=cmd Smith', street: '+77 Main St', city: 'Lake Worth', state: 'fl', zip: '33460', phone: '', email: 'x@y.co', sid: 'f1' });
assert.ok(r.ok); row = env.grid[3]; console.log('sanitized row', row.slice(0, 9)); assert.strictEqual(row[1], 'cmd Smith'); assert.strictEqual(row[0], 'C-0003'); assert.strictEqual(row[4], 'FL');
// rate limit
env.resetRate(); let okc = 0, lim = null;
for (let i = 0; i < 8; i++) { const x = sub({ name: 'Person ' + 'abcdefgh'[i], street: (100 + i) + ' Rate St', city: 'Jupiter', state: 'FL', zip: '33458', email: `p${i}@t.co`, sid: 'r' + i }); if (x.ok) okc++; else lim = x.error; }
console.log('rate limit: accepted', okc, 'then', lim); assert.strictEqual(okc, 6); assert.strictEqual(lim, 'rate_limited');
// response never contains data
console.log('ALL BACKEND TESTS PASSED');
