// Tests: the Admin > Settings page (sections, finding a setting, the checks, one person, usage, the roster, recent changes, backup reminder).
// Runs after the parts before it, or alone (npm run test:part -- admin-page).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, day, U, M, idle } = h;
  const me = people.morgan.Email, cfg = () => JSON.parse(mock.lists.Ech_Settings.items[0].Config || '{}');
  const setCfg = (p) => { const s = mock.lists.Ech_Settings.items[0], c = Object.assign(cfg(), p); Object.keys(p).forEach(k => { if (p[k] === undefined) delete c[k]; }); s.Config = JSON.stringify(c); };
  const vis = (sel) => pg.isVisible(sel);
  const txt = (sel) => pg.textContent(sel).then(t => t.replace(/\s+/g, ' '));
  const open = async () => { await as(me); await h.tab('admin'); await pg.click('[data-admsec=overview]'); await pg.waitForFunction(() => { const c = document.querySelector('#acc-card'); return c && !/Checking the group/.test(c.textContent); }); };
  const nm = { Id: M().reduce((x, m) => Math.max(x, m.Id), 0) + 1, Title: 'Amn Nomail Test', Email: '', UnitId: people.ashby.UnitId, TeamName: people.ashby.TeamName, RoleLevel: 'Member', LastSeen: '' };
  M().push(nm); const brandt = M().find(m => m.Id === people.brandt.Id), keepSep = brandt.SepDate, keepSeen = brandt.LastSeen; brandt.SepDate = day(-5); brandt.LastSeen = day(-60);
  setCfg({ backup: undefined, log: undefined, recallUrl: '' });

  /* ===== Sections ===== */
  await open();
  ok(await vis('#health-card') && !(await vis('#upd-card')) && !(await vis('#acc-card')), 'admin page: opens on Overview, with the other sections hidden');
  await pg.click('[data-admsec=links]'); await pg.fill('#snow-url', 'https://half.typed');
  await pg.click('[data-admsec=data]'); ok(await vis('#bk-card') && !(await vis('#snow-card')), 'admin page: a section shows only its own cards');
  await pg.click('[data-admsec=links]'); ok(await pg.inputValue('#snow-url') === 'https://half.typed', 'admin page: switching sections keeps what was typed'); await pg.fill('#snow-url', '');
  await pg.fill('#adm-q', 'sipr'); ok(await vis('#accreg-card') && !(await vis('#snow-card')) && /1 setting found/.test(await txt('#adm-found')), 'admin page: Find a setting shows only the cards that match');
  await pg.fill('#adm-q', 'zzqq'); ok(/No setting matches/.test(await txt('#adm-found')), 'admin page: Find a setting says when nothing matches');
  await pg.press('#adm-q', 'Escape'); ok(await vis('#snow-card') && !(await vis('#adm-found')), 'admin page: Escape goes back to the open section');

  /* ===== What needs a look ===== */
  await pg.click('[data-admsec=overview]');
  const hc = await txt('#health-card');
  ok(/No backup on record/.test(hc) && /The roster needs a look/.test(hc) && /with no email, so they cannot sign in/.test(hc) && /past their DEROS or separation date/.test(hc), 'admin page: Overview lists a missing backup and roster problems');
  await pg.click('#health-card [data-admgo="ros-card"]');
  ok(await vis('#ros-card') && /No email \(\d+\).*Amn Nomail Test/.test(await txt('#ros-card')) && (await txt('#ros-card')).includes(brandt.Title), 'admin page: its button opens the roster check, which names them');

  /* ===== One person ===== */
  const pick = async (id) => { await pg.evaluate((v) => { const s = document.getElementById('who-pick'); s.value = String(v); s.dispatchEvent(new Event('change', { bubbles: true })); }, id); return txt('#who-out'); };
  ok(/Cannot get in.*no email on the roster/.test(await pick(nm.Id)), 'check one person: says someone with no email cannot sign in');
  ok(/Can get in/.test(await pick(people.ashby.Id)) && (await txt('#who-out')).includes(people.ashby.Email), 'check one person: says who can open Echelon');
  const g = mock.groups && mock.groups['Echelon Users'];
  if (g) { const was = g.users.slice(); g.users = g.users.filter(e => (e.Email || e) !== people.ashby.Email); await pg.click('#acc-re'); await pg.waitForFunction(() => /not in the Echelon Users group/.test((document.querySelector('#who-out') || {}).textContent || ''));
    ok(await vis('#who-give'), 'check one person: someone left out of the group can be given access'); await pg.click('#who-give'); await pg.waitForFunction(() => /Can get in/.test(document.querySelector('#who-out').textContent));
    ok(g.users.some(e => (e.Email || e) === people.ashby.Email) && cfg().log.some(x => /^Gave .* access$/.test(x.t)), 'check one person: Give access adds them and is in Recent changes'); if (!g.users.length) g.users = was; }

  /* ===== Usage ===== */
  ok(/never opened it/.test(await txt('#use-card')) && /not in 30 days/.test(await txt('#use-card')), 'usage: says who never opened Echelon and who has been away');

  /* ===== Saving, Enter and Recent changes ===== */
  await pg.click('[data-admsec=links]'); await pg.fill('#rl-url', 'https://recall.example.mil/x'); await pg.press('#rl-url', 'Enter'); await idle();
  ok(cfg().recallUrl === 'https://recall.example.mil/x' && await vis('#recall-link') && /On/.test(await txt('#recall-link .chip')), 'admin page: Enter saves a box, the section stays open and the card says On');
  const lg = cfg().log[0]; ok(lg.t === 'Set the recall roster link' && lg.by === people.morgan.Title && !/example\.mil/.test(JSON.stringify(cfg().log)), 'recent changes: says what changed and who did it, without the value');
  await pg.click('[data-admsec=overview]'); ok(/Set the recall roster link/.test(await txt('#log-card')) && /Official recall roster link\s*On/.test(await txt('#on-card')), 'admin page: Overview shows the change and that the link is on');

  /* ===== Backup reminder ===== */
  await pg.click('[data-admsec=data]'); await Promise.all([pg.waitForEvent('download'), pg.click('#bk-json')]); await idle(); await pg.waitForTimeout(500);
  ok(cfg().backup && cfg().backup.by === people.morgan.Title && /Last one/.test(await txt('#bk-card')), 'backup: the day of the last one is kept');
  setCfg({ backup: { on: day(-45), by: 'x' } }); await open(); ok(/Last backup was 45 days ago/.test(await txt('#health-card')), 'backup: Overview says when the last one is old');

  /* ===== Areas a team turned off ===== */
  const u = U().find(x => x.Id === people.ashby.UnitId), keep = u.Settings; u.Settings = JSON.stringify(Object.assign(JSON.parse(keep || '{}'), { featOff: ['groups'] }));
  await open(); ok(/Areas teams turned off.*Groups \(1 team\)/.test(await txt('#on-card')), 'admin page: shows which areas a team turned off'); u.Settings = keep;

  /* ===== Guide: straight to the card ===== */
  await pg.click('#ech-help-top'); await pg.click('#hp-full'); await pg.waitForTimeout(200);
  if (await pg.$('[data-admcard=bk-card]')) { await pg.click('[data-admcard=bk-card]'); await pg.waitForTimeout(400); ok(await vis('#bk-card') && !(await vis('#health-card')), 'guide: Go there opens the card the article is about'); }
  else { ok(false, 'guide: the backup article has Go there'); }

  /* ===== See Echelon as them ===== */
  await pg.click('[data-admsec=people]').catch(() => {}); await pick(people.ashby.Id); await pg.click('#who-view'); await pg.waitForTimeout(400);
  ok(/TEST MODE/.test(await pg.textContent('#ech')) && (await pg.textContent('#ech')).includes(`Viewing as ${people.ashby.Title}`), 'check one person: See Echelon as them turns on test mode as that person');
  await pg.click('#ech-testbtn');

  /* ===== Phone ===== */
  const vp = pg.viewportSize(); await pg.setViewportSize({ width: 390, height: 800 }); await open().catch(() => {});
  await pg.selectOption('#adm-sel', 'updates'); ok(await vis('#upd-card') && !(await vis('#adm-nav')) && await pg.evaluate(() => document.querySelector('#adm').scrollWidth <= document.querySelector('#adm').clientWidth + 1), 'admin page: on a phone the sections are a drop-down and nothing runs off the side');
  await pg.setViewportSize(vp);

  mock.lists.Ech_Members.items = M().filter(m => m.Id !== nm.Id); brandt.SepDate = keepSep; brandt.LastSeen = keepSeen; setCfg({ recallUrl: undefined });
};
