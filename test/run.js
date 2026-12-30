// Echelon tests: loads the page the same way SharePoint does (loader.html pulls the app from AppRegistry)
// against the fake SharePoint in mock.js. The tests live in test/parts/, one file per area, run in order.
//   npm test                      builds, then runs every part (saves the state after each one in test/out/)
//   npm run test:part -- groups   builds, then runs only the parts whose file name has "groups", starting
//                                 from the state the part before it left in the last full run
// CHROME=/path/to/chrome uses your own browser.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const makeMock = require('./mock');
const { SCHEMA, seedRoster } = require('../demo/seed');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

(async () => {
  const mock = makeMock();
  const { seats, people, units } = seedRoster(mock);
  Object.values(mock.lists).forEach(l => { l.indexed = ['Modified']; }); // a set-up site: the list checker already indexed Modified
  // AppRegistry as a set-up site has it: the starter in Echelon, the app in Echelon-Part-1 and on (scripts/split-app.js).
  const { registryItems } = require('../scripts/split-app.js');
  const registry = registryItems(ROOT);
  mock.lists.AppRegistry.items = registryItems(ROOT);
  const page = '<!doctype html><html><head><meta charset="utf-8"></head><body style="background:#eee">' + read('loader.html') + '</body></html>';

  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pg = await b.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  // Admins start with admin tools hidden; the tests (written before that) turn them on.
  await pg.addInitScript(() => { try { const u = JSON.parse(localStorage.getItem('ech-ui') || '{}'); if (u.admin === undefined) { u.admin = true; localStorage.setItem('ech-ui', JSON.stringify(u)); } } catch (e) {} });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => {
    const q = r.request();
    if (q.url().includes('/_api/')) return r.fulfill(mock.handle(q.method(), q.url(), q.postData(), q.headers()));
    if (/\.ics(\?|$)/.test(q.url())) return mock.ics ? r.fulfill({ status: 200, contentType: 'text/calendar', body: mock.ics }) : r.fulfill({ status: 404, body: '' });
    if (/^https:\/\/genai\.example\.com\//.test(q.url())) { const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization' };
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      (mock.aiGot = mock.aiGot || []).push({ url: q.url(), auth: q.headers().authorization, body: JSON.parse(q.postData() || '{}') });
      if (mock.aiFail) return r.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: '{"error":"bad key"}' });
      return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ choices: [{ message: { role: 'assistant', content: mock.aiReply || 'You have 2 tasks due this week.' } }] }) }); }
    if (/^https:\/\/zomello\.example\.com\/form\/abc\/(info|json)$/.test(q.url())) { const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (q.url().endsWith('/info')) return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ title: 'Feedback', questions: [{ id: 'q1', label: 'Type', type: 'choice', options: ['Bug', 'Feature', 'Question', 'Issue'] }, { id: 'q2', label: 'Please detail your issue, bug, or requested feature.', type: 'long', required: true }] }) });
      if (mock.zmDown) return r.abort();
      (mock.zmGot = mock.zmGot || []).push(JSON.parse(q.postData() || '{}')); return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '{"ok":true,"card":"form-1"}' }); }
    // Echelon in pieces: mock.updFiles maps app/ file names (echelon-parts.json, echelon-part-1.html, ...) to what the site serves.
    { const m = q.url().match(/\/app\/(echelon-parts\.json|echelon-part-\d+\.html)(\?|$)/); if (m) { const t = (mock.updFiles || {})[m[1]]; return t != null ? r.fulfill({ status: 200, contentType: /json$/.test(m[1]) ? 'application/json' : 'text/html', headers: { 'access-control-allow-origin': '*' }, body: t }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }); } }
    { const m = q.url().match(/\/app\/(echelon|echelon-lists|echelon-guide)\.html(\?|$)/); if (m) { const t = m[1] === 'echelon' ? mock.updApp : m[1] === 'echelon-guide' ? mock.updGuide : mock.updLists; return t ? r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: t }) : r.abort(); } }
    if (q.url().endsWith('/app/version.json')) return mock.updInfo ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(mock.updInfo) }) : r.abort();
    return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: page });
  });

  let fails = 0;
  const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  const idle = () => pg.waitForTimeout(500);
  const as = async (email, query = '') => {
    Object.assign(mock.user, { Email: email, UserPrincipalName: email, LoginName: 'i:0#.f|membership|' + email });
    if (S_wide) { S_wide = false; await pg.evaluate(() => { try { const u = JSON.parse(localStorage.getItem('ech-ui') || '{}'); delete u.depth; localStorage.setItem('ech-ui', JSON.stringify(u)); } catch (e) {} }).catch(() => {}); }
    await pg.goto('https://x.sharepoint.com/teams/Demo/SitePages/Echelon.aspx' + query);
    await pg.waitForTimeout(700);
  };
  // Status board and Overview follow "My level". Older tests look at the whole area: switch for this page only.
  const wide = async () => { if (await pg.$('[data-depth=all][aria-selected=false]')) { await pg.click('[data-depth=all]'); S_wide = true; } };
  // Leads reach Tasks and People through the Team tab; members have a plain Team tab.
  // Workers open My team and Groups from their round menu.
  const tabTo = async (k) => { if (await pg.$(`.nav-more [data-nav=${k}]`)) { await pg.click('.nav-more > summary'); await pg.click(`.nav-more [data-nav=${k}]`); return; }
    if (!(await pg.$(`.e-nav [data-nav=${k}]`)) && (await pg.$(`.umenu [data-nav=${k}]`))) { await pg.click('.umenu > summary'); await pg.click(`.umenu [data-nav=${k}]`); return; }
    // The group tab (Admin or Status) may itself sit in the More menu when the top bar is narrow (other fonts, other screens).
    const grp = ['org', 'admin'].includes(k) ? 'setup' : 'status';
    const inBar = async () => (await pg.$(`.statseg [data-nav=${k}]`)) || (await pg.$(`.subseg [data-nav=${k}]`)) || (await pg.$(`.statseg [data-kids~="${k}"]`));
    if (!(await pg.$(`.e-nav [data-nav=${k}]`)) && !(await inBar())) { if (await pg.$(`.nav-more [data-nav=${grp}]`)) { await pg.click('.e-nav .nav-more > summary'); await pg.click(`.nav-more [data-nav=${grp}]`); } else await pg.click(`.e-nav [data-nav=${grp}]`); }
    // Team pages inside Tasks or People: open that tab first, then the page in the small bar under it.
    if (!(await pg.$(`.statseg [data-nav=${k}]`)) && !(await pg.$(`.subseg [data-nav=${k}]`)) && (await pg.$(`.statseg [data-kids~="${k}"]`))) {
      if (await pg.$(`.seg-more [data-kids~="${k}"]`)) await pg.click('.seg-more > summary'); await pg.click(`.statseg [data-kids~="${k}"]`); }
    if (await pg.$(`.subseg [data-nav=${k}]`)) { await pg.click(`.subseg [data-nav=${k}]`); return; }
    if (k === 'snapshot' && (await pg.$('main [data-nav=snapshot]'))) { await pg.click('main [data-nav=snapshot]'); return; }
    if (await pg.$(`.seg-more [data-nav=${k}]`)) { await pg.click('.seg-more > summary'); await pg.click(`.seg-more [data-nav=${k}]`); return; }
    if (await pg.$(`.statseg [aria-selected=true][data-nav=${k}]`)) return;
    await pg.click(`.e-nav [data-nav=${k}], .statseg [data-nav=${k}]`); };
  // Admin > Settings shows one section at a time. Tests reach into every card, so they open All settings.
  const tab = async (k) => { await tabTo(k); if (k === 'admin' && (await pg.$('[data-admsec=all]'))) await pg.click('[data-admsec=all]'); };
  // Hand out, Break down and Later sit in a More menu on the queue.
  // Task details open as a read view; Edit shows the form.
  const edit = async () => { if (await pg.$('#md-edit[aria-pressed=false]')) await pg.click('#md-edit'); };
  // Team settings shows one part at a time: before touching a field in it, open the part that holds it.
  const tsGo = async (sel) => { if (typeof sel !== 'string' || !(await pg.$('.ts-pane[hidden]').catch(() => null))) return; const el = await pg.$(sel).catch(() => null);
    if (el) await el.evaluate(e => { const p = e.closest('.ts-pane'); if (p && p.hidden) { const b = document.querySelector(`[data-tspane="${p.dataset.pane}"]`); if (b) b.click(); } }).catch(() => {}); };
  for (const f of ['fill', 'check', 'uncheck', 'setChecked', 'selectOption', 'click', 'type', 'press', 'waitForSelector']) { const o = pg[f].bind(pg); pg[f] = async (sel, ...r) => { await tsGo(sel); return o(sel, ...r); }; }
  const menus = () => pg.$$eval('details.mnu', ds => ds.forEach(d => { d.open = true; }));
  let S_wide = false;
  const T = () => mock.lists.Ech_Tasks.items, MK = () => mock.lists.Ech_ChecklistMarks.items;
  const task = (title) => T().find(t => t.Title === title);

  // Helpers the parts share
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; // local date, like the app
  const addTask = (o) => { const it = Object.assign({ Id: T().reduce((a, x) => Math.max(a, x.Id), 0) + 1, Kind: 'Task', Lane: 'Mission', Priority: 'Normal', Status: 'Open', DueDate: day(5), Effort: 2, AssignedSeatId: 0, ParentTaskId: 0, IsCUI: false, IsPinned: false, Details: '', CompletedAt: '' }, o); T().push(it); return it; };
  const own = (m) => ({ OwnerMemberId: m.Id, OwnerName: m.Title, UnitId: m.UnitId, TeamName: m.TeamName });
  const upd = (id) => mock.lists.Ech_TaskUpdates.items.filter(u => u.TaskId === id);
  const U = () => mock.lists.Ech_Units.items, M = () => mock.lists.Ech_Members.items;
  const boxOf = (id) => `.obox[data-drop="${id}"]`;
  const search = async (q) => { await pg.fill('#ech-srch', q); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400); return pg.textContent('main'); };
  const h = { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, v: {}, day, addTask, own, upd, U, M, boxOf, search };

  // Saved state after each part, so one part can run alone later.
  const snapFile = (f) => path.join(OUT, 'snap-' + f.replace(/\.js$/, '') + '.json');
  const save = async (f) => {
    const st = await pg.evaluate(() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]).catch(() => ['{}', '{}']);
    fs.writeFileSync(snapFile(f), JSON.stringify({ lists: mock.lists, user: mock.user, groups: mock.groups, page: mock.page, admins: [...mock.admins], roles: mock.roles, recycled: mock.recycled, ls: st[0], ss: st[1], wide: S_wide, url: pg.url(), v: h.v }));
  };
  const restore = async (f) => {
    if (!fs.existsSync(snapFile(f))) throw new Error(`No saved state after ${f}. Run the whole suite once (npm test) first.`);
    const s = JSON.parse(fs.readFileSync(snapFile(f), 'utf8'));
    for (const k of Object.keys(mock.lists)) delete mock.lists[k]; Object.assign(mock.lists, s.lists);
    mock.lists.AppRegistry.items = registryItems(ROOT); // always the code just built, never the saved copy
    Object.assign(mock.user, s.user);
    for (const k of Object.keys(mock.groups)) delete mock.groups[k]; Object.assign(mock.groups, s.groups);
    mock.admins.clear(); s.admins.forEach(a => mock.admins.add(a));
    if (s.page) Object.assign(mock.page, s.page);
    mock.roles.splice(0, mock.roles.length, ...s.roles); mock.recycled.splice(0, mock.recycled.length, ...s.recycled);
    // The roster objects from seedRoster point at list items: point them at the restored ones.
    const re = (obj, list) => { for (const k of Object.keys(obj)) { const x = ((mock.lists[list] || {}).items || []).find(i => obj[k] && i.Id === obj[k].Id); if (x) obj[k] = x; } };
    re(people, 'Ech_Members'); re(units, 'Ech_Units'); re(seats, 'Ech_Positions');
    S_wide = s.wide; Object.assign(h.v, s.v || {});
    await pg.goto(s.url && s.url.startsWith('http') ? s.url : 'https://x.sharepoint.com/teams/Demo/SitePages/Echelon.aspx');
    await pg.evaluate(([ls, ss]) => { localStorage.clear(); sessionStorage.clear(); Object.entries(JSON.parse(ls)).forEach(([k, v]) => localStorage.setItem(k, v)); Object.entries(JSON.parse(ss)).forEach(([k, v]) => sessionStorage.setItem(k, v)); }, [s.ls, s.ss]);
    await pg.reload(); await pg.waitForTimeout(900);
    console.log(`(starting from the state after ${f})`);
  };

  const PARTS = fs.readdirSync(path.join(__dirname, 'parts')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
  const pick = process.argv[2] || '';
  const run = pick ? PARTS.filter(f => f.includes(pick)) : PARTS;
  if (!run.length) { console.log(`No test part matches "${pick}". Parts: ${PARTS.join(', ')}`); await b.close(); process.exitCode = 1; return; }
  if (pick && PARTS.indexOf(run[0]) > 0) await restore(PARTS[PARTS.indexOf(run[0]) - 1]);
  for (const f of run) {
    const t0 = Date.now();
    await require('./parts/' + f)(h);
    await save(f);
    console.log(`-- ${f} done in ${Math.round((Date.now() - t0) / 1000)}s`);
  }

  ok(errs.length === 0, 'no page errors ' + errs.join('; '));
  const dash = ['loader.html', 'tools/echelon-lists.html', 'demo/server.js'].filter(f => read(f).includes('—'));
  ok(!dash.length, 'no em dashes in loader, lists tool, demo ' + dash.join(', '));

  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exitCode = fails ? 1 : 0;
})();
