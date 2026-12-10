const { makeEnv } = require('./gas-mock.cjs');
const assert = require('assert');
const H = ['Client ID','Client Name','Street','City','State','Zip','Phone','Email','Added By','Date Added','Last Updated','AR Measured On','Estimate Date','Estimate Total','Job Type','Notes','Last Updated By'];
const seed = [H, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','','','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test client (Victor)','Route']];
const env = makeEnv(seed, { sheetId: 'SHEETID' });
const sub = (o) => env.call({ action: 'submit', p: JSON.stringify(Object.assign({ elapsed: 9000, hp: '' }, o)) });
const base = { name: 'Jenny Rivera', street: '123 Green Ave', city: 'Jupiter', state: 'FL', zip: '33458', phone: '(561) 555-0142', email: 'jenny@example.com' };
let r;
// ping — never returns sheet data
r = env.call({ action: 'ping' }); assert.deepStrictEqual(r, { ok: true }); console.log('ping ok', r);
assert.strictEqual(env.call({ action: 'list' }).ok, false); console.log('list refused');
// new row: Added By and Last Updated By = Launchpad, zip/phone as text, response is only {ok:true}
r = sub(Object.assign({ sid: 'a1' }, base)); assert.deepStrictEqual(r, { ok: true });
let row = env.grid[2]; console.log('new row', row);
assert.strictEqual(row[0], 'C-0002');
assert.strictEqual(row[8], 'Launchpad');
assert.strictEqual(row[16], 'Launchpad');
assert.strictEqual(row[6], '561-555-0142');
assert.strictEqual(env.formats['3:6'], '@'); // zip text
assert.strictEqual(env.formats['3:7'], '@'); // phone text
assert.ok(!('id' in r) && !('created' in r) && !('row' in r));
// same sid retry -> nothing new
r = sub(Object.assign({ sid: 'a1' }, base)); assert.strictEqual(env.grid.length, 3); assert.strictEqual(env.grid[2][15] || '', ''); console.log('sid retry ignored');
// duplicate by street+zip variant with email -> fills email, notes, Last Updated By Launchpad, does not overwrite name
r = sub({ name: 'Victor F', street: '4260 applecrest dr.', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '561-555-0111', email: 'Victor@Example.com', sid: 'b1' });
assert.ok(r.ok); assert.strictEqual(env.grid.length, 3); row = env.grid[1]; console.log('dup row', row);
assert.strictEqual(row[1], 'Victor Fernandez'); assert.strictEqual(row[7], 'victor@example.com');
assert.strictEqual(row[16], 'Launchpad');
assert.match(row[15], /^Test client \(Victor\); Launchpad resubmission \d{4}-\d{2}-\d{2} \(sent different name: Victor F\)$/);
// duplicate by phone
r = sub(Object.assign({}, base, { street: '9 Other St', zip: '33401', city: 'West Palm Beach', phone: '561.555.0142', sid: 'c1' }));
assert.strictEqual(env.grid.length, 3); console.log('dup by phone note:', env.grid[2][15]);
assert.strictEqual(env.grid[2][16], 'Launchpad');
// honeypot
env.resetRate();
r = sub(Object.assign({}, base, { name: 'Bot Bot', street: '1 Spam Rd', zip: '11111', phone: '2125550199', hp: 'http://spam', sid: 'd1' }));
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(env.grid.length, 3); console.log('honeypot dropped silently');
// too fast
r = sub(Object.assign({}, base, { name: 'Fast Bot', street: '2 Spam Rd', zip: '11112', phone: '2125550198', elapsed: 800, sid: 'e1' }));
assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(env.grid.length, 3); console.log('too-fast dropped silently');
// validation
const bad = [{ phone: '' }, { zip: '3345' }, { state: 'Florida' }, { phone: '123', email: '' }, { phone: '', email: 'nope' }, { phone: '', email: '' }, { name: '=HYPERLINK("x")', street: '' }, { city: 'C1ty' }];
bad.forEach(b => { const x = sub(Object.assign({}, base, b, { sid: 'v' + Math.random() })); assert.strictEqual(x.ok, false); console.log('rejected', JSON.stringify(b), '->', x.error, x.field); });
// 9-digit zip accepted and stored as text #####-####
env.resetRate();
r = sub({ name: 'Nine Zip', street: '10 Nine St', city: 'Jupiter', state: 'FL', zip: '334581234', phone: '561-555-0112', email: 'nine@y.co', sid: 'z9' });
assert.ok(r.ok); row = env.grid[3]; console.log('9-digit zip', row[5], env.formats[(env.grid.length) + ':6']);
assert.strictEqual(row[5], '33458-1234'); assert.strictEqual(row[8], 'Launchpad'); assert.strictEqual(row[16], 'Launchpad');
// formula injection stripped
r = sub({ name: '=cmd Smith', street: '+77 Main St', city: 'Lake Worth', state: 'fl', zip: '33460', phone: '561-555-0113', email: 'x@y.co', sid: 'f1' });
assert.ok(r.ok); row = env.grid[4]; console.log('sanitized row', row.slice(0, 9), 'updatedBy', row[16]);
assert.strictEqual(row[1], 'cmd Smith'); assert.strictEqual(row[0], 'C-0004'); assert.strictEqual(row[4], 'FL'); assert.strictEqual(row[16], 'Launchpad');
// email is optional: blank is accepted and stored blank; a filled-in email must still be valid
env.resetRate();
r = sub({ name: 'No Email', street: '55 Phone Only Rd', city: 'Jupiter', state: 'FL', zip: '33458', phone: '561-555-0177', email: '', sid: 'ne1' });
assert.deepStrictEqual(r, { ok: true }); row = env.grid[env.grid.length - 1]; assert.strictEqual(row[1], 'No Email'); assert.strictEqual(row[7], ''); assert.strictEqual(row[6], '561-555-0177');
r = sub({ name: 'No Email Two', street: '56 Phone Only Rd', city: 'Jupiter', state: 'FL', zip: '33458', phone: '561-555-0178', sid: 'ne2' });   // email missing entirely
assert.deepStrictEqual(r, { ok: true });
assert.strictEqual(env.grid.filter(x => x[1] === 'No Email' || x[1] === 'No Email Two').length, 2);   // two blank emails are not treated as duplicates
r = sub({ name: 'Bad Email', street: '57 Phone Only Rd', city: 'Jupiter', state: 'FL', zip: '33458', phone: '561-555-0179', email: 'not-an-email', sid: 'ne3' });
assert.deepStrictEqual(r, { ok: false, error: 'invalid', field: 'email' });
console.log('email optional: blank ok, invalid rejected, phone still required');
env.resetRate();
// rate limit
env.resetRate(); let okc = 0, lim = null;
for (let i = 0; i < 8; i++) { const x = sub({ name: 'Person ' + 'abcdefgh'[i], street: (100 + i) + ' Rate St', city: 'Jupiter', state: 'FL', zip: '33458', phone: `561-555-02${10 + i}`, email: `p${i}@t.co`, sid: 'r' + i }); if (x.ok) okc++; else lim = x.error; }
console.log('rate limit: accepted', okc, 'then', lim); assert.strictEqual(okc, 6); assert.strictEqual(lim, 'rate_limited');
// works without the Last Updated By column (older sheet)
const H16 = H.slice(0, 16);
const env16 = makeEnv([H16, ['C-0001','Victor Fernandez','4260 Applecrest Drive','Palm Beach Gardens','FL','33410','','','Route',new Date(2026,11,4),new Date(2026,11,4),'','','','','Test']], { sheetId: 'SHEETID' });
const r16 = env16.call({ action: 'submit', p: JSON.stringify(Object.assign({ elapsed: 9000, hp: '', sid: 'old1' }, base)) });
assert.deepStrictEqual(r16, { ok: true });
assert.strictEqual(env16.grid[2][8], 'Launchpad');
assert.strictEqual(env16.grid[2][16], undefined); // no Q column written
console.log('no Last Updated By column: still writes Launchpad in Added By');
// filled-in copy (sheet id already in the file) also loads
const envFilled = makeEnv(seed, { codePath: '/workspace/artistry-suite-data/apps-script/launchpad/Code.gs' });
assert.deepStrictEqual(envFilled.call({ action: 'ping' }), { ok: true });
console.log('filled-in Code.gs (with sheet id) pings ok');
console.log('ALL BACKEND TESTS PASSED');
