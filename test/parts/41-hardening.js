// Tests: site settings only admins change, the update address, saving without undoing someone else's save, Ask AI limits,
// and loader.js, the loader as a file for sites where SharePoint's script policy blocks the pasted loader.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- hardening).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, tab, menus, people, units, read } = h;
  const me = people.morgan.Email, UPD_DEF = 'https://zombeatz.github.io/Project-ECHELON/';
  const st = mock.lists.Ech_Settings.items[0], cfg0 = st.Config;
  const cfg = () => JSON.parse(st.Config || '{}');
  const setCfg = (patch) => { st.Config = JSON.stringify(Object.assign(cfg(), patch)); };
  const roleNames = (arr, pid) => ((arr || []).find(a => a.PrincipalId === pid) || { RoleDefinitionBindings: [] }).RoleDefinitionBindings.map(r => r.Name);
  await pg.evaluate(() => sessionStorage.setItem('ech-accauto', '1'));

  /* ===== The update address ===== */
  const seen = []; const watch = (q) => { if (/version\.json/.test(q.url())) seen.push(q.url()); }; pg.on('request', watch);
  const bad = ['https://nope.invalid/"><svg/onload=(window.__x=1)>', `https://safe.example.com/"><img src=x onerror=window.__x=2>${UPD_DEF}`, 'https://evil.example.com/', `javascript:alert(1)//${UPD_DEF}`];
  for (const v of bad) {
    setCfg({ updBase: v }); seen.length = 0;
    await as(me); await tab('admin'); await pg.waitForSelector('#upd-go');
    await pg.click('#upd-go'); await pg.waitForTimeout(700);
    const ran = await pg.evaluate(() => window.__x || 0), html = await pg.innerHTML('#upd-card');
    ok(!ran && !/<svg|<img/i.test(html), `update address: markup saved in the address never runs or reaches the page (${v.slice(0, 30)})`);
    ok(seen.length > 0 && seen.every(u => u.startsWith(UPD_DEF)), 'update address: an address that does not lead to the Echelon site is not used');
    ok(!!(await pg.$('#upd-off')), 'update address: the card says the saved address is not used');
  }
  st.Config = cfg0;
  await as(me); await tab('admin'); await pg.click('.upd-base summary');
  await pg.fill('#upd-base', 'https://evil.example.com/'); await pg.click('#upd-base-save'); await idle();
  ok(!cfg().updBase, 'update address: Save refuses an address that does not end with the Echelon site');
  await pg.fill('#upd-base', 'https://safe.example.com/https://zombeatz.github.io/Project-ECHELON'); await pg.click('#upd-base-save'); await idle();
  ok(cfg().updBase === 'https://safe.example.com/https://zombeatz.github.io/Project-ECHELON', 'update address: a web filter address in front of the Echelon site is still allowed');
  seen.length = 0; await pg.click('#upd-go'); await pg.waitForTimeout(700);
  ok(seen.some(u => u.startsWith('https://safe.example.com/https://zombeatz.github.io/Project-ECHELON/app/version.json')), 'update address: and used');
  pg.off('request', watch); st.Config = cfg0;

  /* ===== Ech_Settings: only admins change it ===== */
  const AG = 'Echelon Admins', agKeep = mock.groups[AG];
  if (!mock.groups['Echelon Users']) mock.groups['Echelon Users'] = { Id: 150, users: [] };
  const g = mock.groups['Echelon Users'];
  mock.groups[AG] = { Id: 160, users: [me], allowEdit: true, hidden: false };
  const S = mock.lists.Ech_Settings, SH = mock.lists.Ech_Shared;
  // What an older Fix access left: Echelon Users could save in Ech_Settings like every other list.
  if (S.unique && S.ra) S.ra.forEach(a => { if (a.PrincipalId === g.Id) a.RoleDefinitionBindings = [{ Id: 1073741823, Name: 'Contribute', RoleTypeKind: 3 }]; });
  await as(me); await tab('admin'); await pg.waitForSelector('#acc-re'); await pg.waitForSelector('#acc-fix');
  let ac = await pg.textContent('#acc-card');
  ok(/Only admins change site settings \(Ech_Settings\)\s*No/.test(ac), 'site settings: Who can open Echelon says Echelon Users can still change Ech_Settings');
  pg.removeAllListeners('dialog'); pg.on('dialog', d => d.accept());
  await pg.click('#acc-fix'); await pg.waitForTimeout(3000); await pg.waitForSelector('#acc-re');
  pg.removeAllListeners('dialog');
  ok(S.unique && roleNames(S.ra, g.Id).join() === 'Read' && roleNames(S.ra, 160).includes('Contribute'), 'site settings: Fix access leaves Echelon Users Read on Ech_Settings and lets the Echelon Admins group change it ' + JSON.stringify(roleNames(S.ra, g.Id)));
  ok(SH && SH.unique && roleNames(SH.ra, g.Id).includes('Contribute'), 'site settings: Echelon Users can save in Ech_Shared');
  ac = await pg.textContent('#acc-card');
  ok(/Only admins change site settings \(Ech_Settings\)\s*Yes/.test(ac), 'site settings: the check is green afterwards');

  // SharePoint itself refuses the save now: an Echelon User's REST write to Ech_Settings fails, to Ech_Shared it works.
  const cal = String(people.calloway.Email).toLowerCase(); if (!g.users.includes(cal)) g.users.push(cal);
  mock.enforce = true;
  const rest = (list, id, body) => pg.evaluate(async ([list, id, body]) => (await fetch(`https://x.sharepoint.com/teams/Demo/_api/web/lists/getByTitle('${list}')/items(${id})`, { method: 'POST', body: JSON.stringify(body),
    headers: { Accept: 'application/json;odata=nometadata', 'Content-Type': 'application/json;odata=nometadata', 'X-RequestDigest': 'dig', 'X-HTTP-Method': 'MERGE', 'IF-MATCH': '*' } })).status, [list, id, body]);
  await as(people.calloway.Email);
  const shItem = SH.items[0] || (SH.items.push({ Id: 1, Title: 'Main', Config: '{}' }), SH.items[0]), shKeep = shItem.Config;
  const cfg1 = st.Config; // Fix access above added a line to Recent changes
  const s1 = await rest('Ech_Settings', st.Id, { Config: JSON.stringify({ updBase: 'https://evil.example.com/', admins: [cal] }) });
  ok(s1 === 403 && st.Config === cfg1, `site settings: an Echelon User's REST save to Ech_Settings is refused (${s1})`);
  const s2 = await rest('Ech_Shared', shItem.Id, { Config: shKeep || '{}' });
  ok(s2 === 204, `site settings: an Echelon User can still save in Ech_Shared (${s2})`);
  mock.groups[AG].users.push(cal);
  const s3 = await rest('Ech_Settings', st.Id, { Config: cfg0 || '{}' });
  ok(s3 === 204, `site settings: someone in the Echelon Admins group who does not own the site can save it (${s3})`);
  mock.groups[AG].users = [me]; mock.enforce = false;

  /* ===== Work center values leads change live in Ech_Shared, with the old ones still shown ===== */
  shItem.Config = '{}'; Object.assign(st, { FocusLane: 'Safety', FocusNote: 'Old focus', FocusUntil: h.day(5) });
  await as(me); await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]');
  ok(/Work center focus: Safety/.test(await pg.textContent('main')), 'shared: a work center focus saved by an older version still shows');
  await pg.click('[data-act=focusEd]'); await pg.selectOption('#fc-for', '0'); await pg.selectOption('#fc-lane', 'Readiness'); await pg.fill('#fc-note', 'New focus'); await pg.click('#fc-save'); await idle();
  ok(JSON.parse(shItem.Config).focus.lane === 'Readiness' && st.FocusLane === 'Safety' && /Work center focus: Readiness/.test(await pg.textContent('main')), 'shared: a new work center focus goes to Ech_Shared and wins');
  await pg.click('[data-act=focusEd]'); await pg.selectOption('#fc-for', '0'); await pg.click('#fc-clear').catch(() => {}); await idle();
  ok(!/Work center focus/.test(await pg.textContent('main')), 'shared: ending the work center focus hides the old one too');
  Object.assign(st, { FocusLane: '', FocusNote: '', FocusUntil: null }); shItem.Config = shKeep;

  /* ===== Saves read fresh, so nobody undoes someone else's change ===== */
  await as(me); await tab('admin'); await pg.waitForSelector('#snow-url');
  setCfg({ recallUrl: 'https://roster.example.mil/' }); // someone else saved after this page loaded
  await pg.fill('#snow-url', 'https://unit.servicenowservices.com'); await pg.click('#snow-save'); await idle();
  ok(cfg().snow === 'https://unit.servicenowservices.com' && cfg().recallUrl === 'https://roster.example.mil/', 'saving: a settings save keeps what someone else saved after the page loaded');
  // Someone saves at the very same moment: SharePoint refuses the older version tag (412) and Echelon reads again and retries.
  let hits = 0; mock.onUpdate = (name, it, bump) => { if (name !== 'Ech_Settings') return; hits++; mock.onUpdate = null; const c = JSON.parse(it.Config || '{}'); c.galUnit = '99 XS/SCO'; it.Config = JSON.stringify(c); bump(); };
  await pg.fill('#aiadm-url', 'https://genai.example.com/api/v1'); await pg.click('#aiadm-save'); await idle(); mock.onUpdate = null;
  ok(hits === 1 && cfg().aiUrl === 'https://genai.example.com/api/v1' && cfg().galUnit === '99 XS/SCO' && cfg().snow === 'https://unit.servicenowservices.com', 'saving: two saves at the same moment both stick');
  // Moving someone keeps a rename someone else just saved.
  const M = mock.lists.Ech_Members.items, mv = M.find(m => !m.DepartedOn && m.Email && m.UnitId === units.tb.Id && m.Email !== me) || M.find(m => !m.DepartedOn && m.Email && m.UnitId === units.ta.Id && m.Email !== me);
  if (mv) {
    const to = mv.UnitId === units.tb.Id ? units.ta.Id : units.tb.Id, t0 = mv.Title;
    await as(me); await tab('org'); await pg.click('[data-act=orgTab][data-tab=people]');
    mv.Title = t0 + ' Renamed'; // saved by someone else after this page loaded
    await pg.dragAndDrop(`[data-act=person][data-id="${mv.Id}"]`, `[data-drop="${to}"] .obox-h`); await idle(); await pg.waitForTimeout(600);
    ok(mv.UnitId === to && mv.Title === t0 + ' Renamed', `saving: moving someone keeps the new name someone else saved (${mv.Title}, ${mv.UnitId})`);
    await as(me); await tab('org'); await pg.click('[data-act=orgTab][data-tab=people]');
    await pg.dragAndDrop(`[data-act=person][data-id="${mv.Id}"]`, `[data-drop="${to === units.ta.Id ? units.tb.Id : units.ta.Id}"] .obox-h`); await idle(); await pg.waitForTimeout(600);
    mv.Title = t0;
  } else ok(true, 'saving: nobody to move in this state');

  /* ===== Ask AI: one address set by admins ===== */
  const key = 'ech-ai:' + people.ashby.Email.toLowerCase();
  await as(people.ashby.Email); await pg.evaluate((k) => localStorage.removeItem(k), key);
  await as(people.ashby.Email); await menus(); await pg.click('#ech-ai'); await idle();
  ok((await pg.getAttribute('#ai-url', 'value')) === 'https://genai.example.com/api/v1' && (await pg.getAttribute('#ai-url', 'readonly')) !== null && !!(await pg.$('#ai-fixed')), 'ask ai: the address admins set is filled in and cannot be changed');
  await pg.fill('#ai-key', 'k-9'); await pg.click('#ai-connect'); await idle();
  await pg.fill('#ai-q', 'Anything due?'); await pg.click('#ai-ask'); await pg.waitForTimeout(800);
  ok(((mock.aiGot || []).slice(-1)[0] || {}).url === 'https://genai.example.com/api/v1/chat/completions', 'ask ai: it sends to that address');
  await pg.evaluate((k) => localStorage.setItem(k, JSON.stringify({ url: 'https://other-ai.example.com/v1', model: 'm', key: 'k-9' })), key);
  const n0 = (mock.aiGot || []).length; const other = []; const w2 = (q) => { if (/other-ai/.test(q.url())) other.push(q.url()); }; pg.on('request', w2);
  await as(people.ashby.Email); await menus(); await pg.click('#ech-ai'); await idle();
  ok(!!(await pg.$('#ai-notok')), 'ask ai: a saved address that admins do not allow is flagged');
  await pg.fill('#ai-q', 'Anything due?'); await pg.click('#ai-ask'); await pg.waitForTimeout(600); pg.off('request', w2);
  ok(!other.length && (mock.aiGot || []).length === n0 && /only allow/.test(await pg.textContent('#ai-err')), 'ask ai: and nothing is sent to it');
  await pg.evaluate((k) => localStorage.removeItem(k), key);
  setCfg({ aiUrl: '' });

  /* ===== loader.js under a script policy like Microsoft's ===== */
  const loader = read('loader.html'), lj = read('loader.js'), body = (loader.match(/<script>\n?([\s\S]*?)<\/script>/) || [])[1] || '#';
  ok(lj.includes(body.trim()), 'loader.js: the same loader as loader.html');
  const CSP = "script-src 'self' 'unsafe-eval'; object-src 'none'";
  const pages = { inline: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + loader + '</body></html>',
    file: '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="ech-mount" data-app="Echelon"></div><script src="/teams/Demo/SiteAssets/loader.js"></script></body></html>' };
  const run = async (which) => {
    const p2 = await b.newPage({ viewport: { width: 1366, height: 900 } }); const csp = [], perr = [];
    p2.on('console', c => { if (/Content Security Policy|Refused to/i.test(c.text())) csp.push(c.text().slice(0, 120)); }); p2.on('pageerror', e => perr.push(e.message));
    await p2.route('**/*', r => { const q = r.request();
      if (q.url().includes('/_api/')) return r.fulfill(mock.handle(q.method(), q.url(), q.postData(), q.headers()));
      if (/\/SiteAssets\/loader\.js$/.test(q.url())) return r.fulfill({ status: 200, contentType: 'application/javascript', body: lj });
      return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'content-security-policy': CSP }, body: pages[which] }); });
    Object.assign(mock.user, { Email: people.ashby.Email, UserPrincipalName: people.ashby.Email, LoginName: 'i:0#.f|membership|' + people.ashby.Email });
    await p2.goto('https://x.sharepoint.com/teams/Demo/SitePages/Echelon.aspx'); await p2.waitForTimeout(2500);
    let started = !!(await p2.$('#ech .e-nav')), tabs = 0;
    if (started) for (const n of ['schedule', 'groups', 'log', 'queue']) { const el = await p2.$(`[data-nav="${n}"]`); if (el) { await el.click().catch(() => {}); await p2.waitForTimeout(250); tabs++; } }
    started = started && !!(await p2.$('#ech .e-nav'));
    await p2.close(); return { started, tabs, csp, perr };
  };
  const inl = await run('inline'), fil = await run('file');
  ok(!inl.started && inl.csp.length > 0, 'loader.js: under the policy, the loader pasted into the page is blocked (as Microsoft says it will be)');
  ok(fil.started && fil.tabs >= 3 && !fil.csp.length && !fil.perr.length, `loader.js: the same loader as a file on the site starts Echelon under the policy (${fil.csp.concat(fil.perr).join('; ')})`);

  if (agKeep) mock.groups[AG] = agKeep; else delete mock.groups[AG];
  st.Config = cfg0;
  await as(me);
};
