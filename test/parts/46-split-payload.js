// Tests: Echelon in pieces. SharePoint refuses an item over about 1 MB ("Item length is too long"), and Echelon passed that in
// v0.0.63, so the item named Echelon holds a small starter and the app goes in Echelon-Part-1 and on (scripts/split-app.js).
// Covers: the limit itself, the starter (joins, falls back, says what is wrong, repairs itself), Update now at full size and over the
// limit, moving an old single-item site over, and the loader on a piece. Runs after the parts before it, or alone (npm run test:part -- split).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, read, registry } = h;
  const { split, join, ITEM_MAX } = require('../../scripts/split-app.js');
  const AR = () => mock.lists.AppRegistry.items, it = (t) => AR().find(x => x.Title === t) || {};
  const keep = () => JSON.parse(JSON.stringify(registry)), reset = () => { mock.lists.AppRegistry.items = keep(); };
  const full = read('echelon.html'), cur = (full.match(/ECH_VERSION = '(v[\d.]+)'/) || [])[1];
  const as9 = (v) => full.split(`ECH_VERSION = '${cur}'`).join(`ECH_VERSION = '${v}'`);
  const STARTER = read('starter.html'), siteStarter = (v) => `<!-- ECH_VERSION = '${v}' -->\n` + STARTER;
  const serve = (v, max) => { const sp = split(as9(v), v, max);
    mock.updInfo = { version: v, parts: sp.total, changes: [{ v, items: ['Pieces'] }] }; mock.updApp = siteStarter(v); mock.updLists = read('tools/echelon-lists.html');
    mock.updFiles = Object.assign({ 'echelon-parts.json': JSON.stringify({ version: v, sha: sp.sha, total: sp.total }) }, ...sp.parts.map((p, i) => ({ [`echelon-part-${i + 1}.html`]: p }))); return sp; };
  const unserve = () => { mock.updInfo = null; mock.updApp = null; mock.updLists = null; mock.updFiles = null; };
  const running = () => pg.evaluate(() => ({ v: (window.ECH_PARTS || {}).version || '', n: (window.ECH_PARTS || {}).total || 0, app: !!document.querySelector('#ech'), msg: (document.querySelector('#ech-start-msg') || {}).textContent || '' }));
  const updateNow = async () => { await tab('admin'); await pg.waitForSelector('#upd-card'); await pg.click('#upd-go'); await pg.waitForSelector('#upd-install', { timeout: 5000 });
    pg.once('dialog', d => d.accept()); await pg.click('#upd-install'); await pg.waitForSelector('#upd-done', { timeout: 15000 }).catch(() => {}); };

  // ----- The limit, and how the build splits -----
  ok(full.length > 1048576, `echelon.html is over 1 MB (${Math.round(full.length / 1024)} KB), so it cannot be one item`);
  await as(people.morgan.Email);
  const big = await pg.evaluate(async (len) => { const site = location.href.match(/https:\/\/[^/]+\/teams\/[^/?#]+/)[0];
    const d = await (await fetch(site + '/_api/contextinfo', { method: 'POST', headers: { Accept: 'application/json;odata=nometadata' } })).json();
    const r = await fetch(site + "/_api/web/lists/getByTitle('AppRegistry')/items", { method: 'POST', body: JSON.stringify({ Title: 'Too-Big', Payload: 'x'.repeat(len) }), headers: { Accept: 'application/json;odata=nometadata', 'Content-Type': 'application/json;odata=nometadata', 'X-RequestDigest': d.FormDigestValue } });
    return { status: r.status, text: await r.text() }; }, full.length);
  ok(big.status === 400 && /Item length is too long/.test(big.text) && !it('Too-Big').Id, 'the fake SharePoint refuses an item over 1 MB, like the real one');
  const pieces = registry.filter(x => /^Echelon-Part-\d+$/.test(x.Title));
  ok(pieces.length >= 5 && pieces.every(x => x.Payload.length < 260000) && /id="ech-start"/.test(it('Echelon').Payload) && it('Echelon').Payload.length < 20000, `the build splits Echelon into ${pieces.length} pieces under 260 KB each, with a small starter`);
  ok(!!join(pieces.map(x => x.Payload)) && join(pieces.map(x => x.Payload)).body === full.trim(), 'the pieces join back into exactly echelon.html');
  ok(!!join(pieces.map(x => '\r\n  ' + x.Payload.replace(/\n/g, '\r\n') + '  \r\n').reverse()), 'a paste that adds Windows line breaks or spaces at the ends, in any order, still joins');

  // ----- The starter runs Echelon from the pieces -----
  let r = await running();
  ok(r.app && r.v === cur && r.n === pieces.length, 'the starter joins the pieces and Echelon runs');

  // A piece pasted in the wrong item, or a newer set only half saved: the newest complete set runs.
  reset(); { const a = it('Echelon-Part-1'), b = it('Echelon-Part-2'); [a.Payload, b.Payload] = [b.Payload, a.Payload]; }
  const half = split(as9('v9.9.8'), 'v9.9.8'); AR().push({ Id: 901, Title: 'Echelon-Part-20', Payload: half.parts[0] });
  await as(people.morgan.Email); r = await running();
  ok(r.app && r.v === cur, 'it does not matter which Part item holds which piece, and a half-saved newer version is passed over');

  // A piece missing: the starter waits for a moment (an update can be on its way), then says which piece.
  reset(); mock.lists.AppRegistry.items = AR().filter(x => x.Title !== 'Echelon-Part-3');
  await as(people.morgan.Email); await pg.waitForSelector('#ech-start-fix', { timeout: 20000 }).catch(() => {}); r = await running();
  ok(!r.app && /Missing piece 3\b/.test(r.msg) && !!(await pg.$('#ech-start-fix')), 'a missing piece: Echelon says which one, with a button to download it');

  // A piece not pasted whole: the set does not join back, and the starter says so.
  reset(); it('Echelon-Part-2').Payload = it('Echelon-Part-2').Payload.slice(0, -500);
  await as(people.morgan.Email); await pg.waitForSelector('#ech-start-fix', { timeout: 20000 }).catch(() => {}); r = await running();
  ok(!r.app && /not pasted whole/.test(r.msg), 'a piece cut short: Echelon says one was not pasted whole');

  // The repair button downloads the newest pieces and saves them, for when Echelon cannot open to reach Update now.
  serve(cur); pg.once('dialog', d => d.accept()); await pg.click('#ech-start-fix'); await pg.waitForSelector('#ech', { timeout: 20000 }).catch(() => {});
  r = await running();
  ok(r.app && r.v === cur && !!join(AR().filter(x => /^Echelon-Part-\d+$/.test(x.Title)).map(x => x.Payload)), 'Download the newest pieces and save them: fixes the pieces and Echelon starts');
  unserve();

  // ----- Update now at full size -----
  reset(); await as(people.morgan.Email);
  const sp8 = serve('v9.9.10', 150000); await updateNow();
  ok(/id="ech-start"/.test(it('Echelon').Payload) && AR().filter(x => /^Echelon-Part-\d+$/.test(x.Title)).length === sp8.total && AR().every(x => !x.Payload || x.Payload.length <= ITEM_MAX),
    `Update now: a 1 MB Echelon goes in as ${sp8.total} pieces (adding Part items as needed), none over the limit`);
  await as(people.morgan.Email); r = await running();
  ok(r.app && r.v === 'v9.9.10' && r.n === sp8.total, 'Update now: after a reload Echelon runs the new version from its pieces');
  const sp5 = serve('v9.9.11'); await updateNow(); await as(people.morgan.Email); r = await running();
  ok(r.app && r.v === 'v9.9.11' && AR().filter(x => /^Echelon-Part-\d+$/.test(x.Title) && x.Payload).length === sp5.total, 'Update now: a version in fewer pieces empties the Part items left over');

  // Over the limit: Update now checks every piece before it saves anything, and tells the admin.
  serve('v9.9.12', 2000000); await as(people.morgan.Email); const before = JSON.stringify(AR());
  await tab('admin'); await pg.waitForSelector('#upd-card'); await pg.click('#upd-go'); await pg.waitForSelector('#upd-install', { timeout: 5000 });
  pg.once('dialog', d => d.accept()); await pg.click('#upd-install');
  await pg.waitForSelector('#upd-fail', { timeout: 15000 }).catch(() => {}); const tt = await pg.textContent('#upd-fail').catch(() => '');
  ok(/too long for one SharePoint item/.test(tt) && /Nothing was changed/.test(tt) && JSON.stringify(AR()) === before, 'Update now: a piece over the limit stops it before anything is saved, and says why');
  unserve();

  // ----- An old site, with all of Echelon in one item, moves over -----
  reset(); mock.lists.AppRegistry.items = [{ Id: 1, Title: 'Echelon', Payload: full }].concat(AR().filter(x => !/^Echelon(-Part-\d+)?$/.test(x.Title)));
  await as(people.morgan.Email); r = await running();
  ok(r.app && !r.n, 'an old single-item install still runs as it is');
  serve('v9.9.13'); await updateNow(); await as(people.morgan.Email); r = await running();
  ok(r.app && r.v === 'v9.9.13' && /id="ech-start"/.test(it('Echelon').Payload), 'Update now moves an old single-item install to the starter and pieces');
  // Older versions' Update now saves app/echelon.html (now the starter) into Echelon and nothing else: the starter then offers the pieces.
  mock.lists.AppRegistry.items = [{ Id: 1, Title: 'Echelon', Payload: siteStarter('v9.9.13') }].concat(AR().filter(x => !/^Echelon(-Part-\d+)?$/.test(x.Title)));
  await as(people.morgan.Email); await pg.waitForSelector('#ech-start-fix', { timeout: 20000 }).catch(() => {});
  ok(/no Echelon-Part items/i.test((await running()).msg), 'after an older Update now saved only the starter, Echelon says the pieces are not there yet');
  serve('v9.9.13'); pg.once('dialog', d => d.accept()); await pg.click('#ech-start-fix'); await pg.waitForSelector('#ech', { timeout: 20000 }).catch(() => {});
  r = await running(); ok(r.app && r.v === 'v9.9.13', '...and one press downloads and saves them');
  unserve();

  // ----- The loader on a piece -----
  reset(); await as(people.morgan.Email, '?app=Echelon-Part-2');
  ok(/one piece of an app kept in pieces/.test(await pg.textContent('#ech-mount')), 'opening a piece by itself says to open the app instead');
  reset(); await as(people.morgan.Email);
};
