// Tests: the formal feedback rules (Next due on Team > Records > Feedback), close-out dates, "They asked for feedback",
// Decorations (possible end-of-tour decorations and saving one), Incoming lists that fold, team names that fold instead of opening the team,
// restoring a backup into empty lists (same item numbers), and removing Echelon (backup first, 72-hour wait, cancel, remove).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- feedback-rules).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, day, M, units, SCHEMA, idle } = h;
  ['Ech_Decorations', 'Ech_PerfFeedback'].forEach(l => { if (!mock.lists[l]) mock.lists[l] = { fields: ['Title', 'Id', ...SCHEMA[l]], items: [] }; });
  if (!mock.lists.Ech_Members.fields.includes('TAFMSD')) mock.lists.Ech_Members.fields.push('TAFMSD');
  const PF = () => mock.lists.Ech_PerfFeedback.items, DC = () => mock.lists.Ech_Decorations.items;
  const nextId = (a) => a.reduce((x, y) => Math.max(x, y.Id), 0) + 1;
  const mem = (k) => M().find(m => m.Id === people[k].Id);
  const addPF = (m, Kind, DoneOn) => PF().push({ Id: nextId(PF()), Title: `${m.Title}: ${Kind}`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Kind, DoneOn, RecordedBy: 'Test' });
  const mmdd = (n) => day(n).slice(5);
  const answer = (yes) => { pg.removeAllListeners('dialog'); pg.once('dialog', async (d) => { if (yes) await d.accept(); else await d.dismiss(); }); };
  const me = people.morgan.Email, wc = units.wc.Id;

  /* ===== Feedback rules ===== */
  const ash = mem('ashby'), br = mem('brandt'), eb = mem('eberly'), cal = mem('calloway');
  let tq = M().find(m => m.Title === 'TSgt Quill Test');
  if (!tq) { tq = { Id: nextId(M()), Title: 'TSgt Quill Test', Email: 'quill.test@us.af.mil', UnitId: units.ta.Id, TeamName: 'Team A', RoleLevel: 'Member' }; M().push(tq); }
  const ids = [ash, br, eb, cal, tq].map(m => m.Id);
  mock.lists.Ech_PerfFeedback.items = PF().filter(x => !ids.includes(x.MemberId));
  Object.assign(ash, { DutyStart: day(-300), ArrivalDate: day(-300), TAFMSD: '' }); addPF(ash, 'Initial', day(-200)); // A1C: a midterm 180 days after the initial
  Object.assign(eb, { DutyStart: day(-30), ArrivalDate: day(-30), TAFMSD: '' }); // Amn, new: initial within 60 days
  Object.assign(br, { DutyStart: day(-200), ArrivalDate: day(-200), TAFMSD: day(-365) }); addPF(br, 'Initial', day(-190)); // SrA under 20 months: 180-day midterm
  Object.assign(tq, { DutyStart: day(-400), ArrivalDate: day(-400) }); addPF(tq, 'Initial', day(-390)); addPF(tq, 'Midterm', day(-200)); // TSgt: end of period after the close-out
  Object.assign(cal, { DutyStart: day(-15), ArrivalDate: day(-15) }); addPF(cal, 'Initial', day(-10)); // up to date, then asks for feedback
  const openPerf = async () => { await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await pg.click('[data-rtab=perf]'); await pg.waitForSelector('table.rp-t'); };
  const rowOf = async (m) => (await pg.textContent(`table.rp-t tr:has([data-recperf="${m.Id}"])`).catch(() => '')).replace(/\s+/g, ' ');
  await openPerf();
  ok(/Next due/.test(await pg.textContent('table.rp-t thead')) && /End of period/.test(await pg.textContent('table.rp-t thead')), 'feedback rules: the table has Next due and End of period columns');
  // Close-out dates: TSgt 20 days ago, SrA in 10 days (so this test does not depend on today's date).
  await pg.click('.rp-scod summary'); await pg.fill('.rp-scodin[data-r=TSgt]', mmdd(-20)); await pg.fill('.rp-scodin[data-r=SrA]', mmdd(10)); await pg.click('#rp-scodsave'); await idle(); await pg.waitForSelector('table.rp-t');
  const scod = ['Ech_Shared', 'Ech_Settings', 'Ech_Units'].some(l => JSON.stringify((mock.lists[l] || {}).items || []).includes(`"TSgt\\":\\"${mmdd(-20)}`) || JSON.stringify((mock.lists[l] || {}).items || []).includes(mmdd(-20)));
  ok(scod, 'feedback rules: close-out dates are saved for the team');
  ok(/Midterm was due/.test(await rowOf(ash)), 'feedback rules: an A1C is due a midterm 180 days after the initial ' + await rowOf(ash));
  ok(/Initial due/.test(await rowOf(eb)), 'feedback rules: someone new is due an initial within 60 days ' + await rowOf(eb));
  ok(/Midterm was due/.test(await rowOf(br)), 'feedback rules: a SrA under 20 months of service is on the 180-day cycle ' + await rowOf(br));
  ok(/End of period due/.test(await rowOf(tq)), 'feedback rules: a TSgt is due end-of-period feedback within 60 days of the close-out ' + await rowOf(tq));
  ok(/Up to date|Midterm due/.test(await rowOf(cal)) && !/was due/.test(await rowOf(cal)), 'feedback rules: someone with a fresh initial is not late ' + await rowOf(cal));
  // Late people come first.
  const order = await pg.$$eval('table.rp-t tbody tr', rs => rs.map(r => r.textContent));
  ok(order.findIndex(t => /was due/.test(t)) === 0, 'feedback rules: late people are listed first');
  // They asked for feedback: a requested session is due in 30 days.
  await pg.click(`button.btn[data-recperf="${cal.Id}"]`); await pg.waitForSelector('#rp-kind');
  ok((await pg.$$eval('#rp-kind option', o => o.map(x => x.value))).includes('Asked'), 'feedback rules: the window offers "They asked for feedback"');
  await pg.selectOption('#rp-kind', 'Asked'); await pg.fill('#rp-date', day(-5)); await pg.click('#rp-save'); await idle(); await pg.click('#md-close').catch(() => {});
  ok(PF().some(x => x.MemberId === cal.Id && x.Kind === 'Asked' && x.DoneOn === day(-5)), 'feedback rules: the request is saved');
  await openPerf();
  ok(/Requested due/.test(await rowOf(cal)), 'feedback rules: a requested session is due within 30 days of asking ' + await rowOf(cal));
  ok(!!(await pg.$('#rp-print')) && !!(await pg.$('#rp-copy')), 'feedback rules: Print feedback report and Copy table are there');
  // Overdue feedback reaches the supervisor's paperwork list with its type.
  await as(people.calloway.Email); await pg.waitForTimeout(400);
  ok(/midterm feedback overdue/i.test(await pg.textContent('main')), 'feedback rules: an overdue midterm shows for the supervisor');

  /* ===== Decorations ===== */
  mock.lists.Ech_Decorations.items = [];
  Object.assign(eb, { DEROS: day(60) });
  await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await pg.click('[data-rtab=decs]'); await pg.waitForSelector('#dec-opp');
  ok(/Amn Eberly/.test(await pg.textContent('#dec-opp')) && /PCS/.test(await pg.textContent('#dec-opp')), 'decorations: someone leaving in 60 days with none started is listed as possible');
  await pg.click(`#dec-opp [data-recdec="${eb.Id}"]`); await pg.waitForSelector('#dc-award');
  ok((await pg.inputValue('#dc-why')) === 'PCS' && (await pg.inputValue('#dc-to')) === day(60), 'decorations: Start one fills in why and the period end');
  await pg.fill('#dc-award', 'Air and Space Commendation Medal'); await pg.selectOption('#dc-st', 'Drafting'); await pg.click('#dc-save'); await idle();
  ok(DC().some(x => x.MemberId === eb.Id && x.Award === 'Air and Space Commendation Medal' && x.Reason === 'PCS' && x.Status === 'Drafting'), 'decorations: saved with why and status');
  ok(!/Amn Eberly/.test(await pg.textContent('#dec-opp')) && /Air and Space Commendation Medal/.test(await pg.textContent('main')) && /1 in the works/.test(await pg.textContent('main')), 'decorations: no longer listed as possible, and shows on their row');
  // Not recommended: decided, so they stop showing as possible.
  Object.assign(br, { SepDate: day(90) });
  await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await pg.click('[data-rtab=decs]'); await pg.waitForSelector('#dec-opp');
  await pg.click(`[data-decno="${br.Id}"]`); await idle();
  ok(DC().some(x => x.MemberId === br.Id && x.Status === 'Not recommended') && !/SrA Brandt/.test(await pg.textContent('#dec-opp')), 'decorations: Not recommended records the decision and they stop showing');
  ok(/Quick guide/.test(await pg.textContent('#dec-guide')) && /DAFMAN 36-2806/.test(await pg.textContent('#dec-guide')), 'decorations: the quick guide says where to look');
  // Great work outside the end of a tour: tick the tasks that show it.
  const T = mock.lists.Ech_Tasks.items, tid = nextId(T);
  T.push({ Id: tid, Title: 'Rebuilt the comm outage plan', Kind: 'Task', Lane: 'Mission', Priority: 'Normal', Status: 'Done', CompletedAt: day(-10), OwnerMemberId: ash.Id, OwnerName: ash.Title, UnitId: ash.UnitId, TeamName: ash.TeamName, Effort: 3 });
  await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await pg.click('[data-rtab=decs]');
  await pg.click(`button.btn[data-recdec="${ash.Id}"][data-id="0"]`); await pg.waitForSelector('#dc-award');
  ok(!!(await pg.$(`.dc-task[value="${tid}"]`)), 'decorations: their finished work is listed to pick from');
  await pg.fill('#dc-award', 'Air and Space Achievement Medal'); await pg.selectOption('#dc-why', 'Achievement'); await pg.check(`.dc-task[value="${tid}"]`); await pg.click('#dc-save'); await idle();
  ok(DC().some(x => x.MemberId === ash.Id && x.Reason === 'Achievement' && String(x.TaskIds) === String(tid)), 'decorations: a decoration can be based on tasks');
  ok(/based on 1 task/.test(await pg.textContent('main')), 'decorations: the row says what it is based on');
  // The task itself offers it to a leader.
  await as(me); await h.search('Rebuilt the comm outage plan'); await pg.click(`[data-act=openModal][data-id="${tid}"]`).catch(() => {}); await pg.waitForTimeout(500);
  ok(!!(await pg.$(`.modal [data-recdec="${ash.Id}"][data-task="${tid}"]`)), 'decorations: a task offers Put in for a decoration to a leader');
  await pg.click(`.modal [data-recdec="${ash.Id}"][data-task="${tid}"]`).catch(() => {}); await pg.waitForSelector('#dc-award').catch(() => {});
  ok(await pg.$eval(`.dc-task[value="${tid}"]`, c => c.checked).catch(() => false) && (await pg.inputValue('#dc-why').catch(() => '')) === 'Achievement', 'decorations: starting from a task ticks that task');
  await pg.click('#md-close').catch(() => {});
  Object.assign(eb, { DEROS: '' }); Object.assign(br, { SepDate: '' });

  /* ===== Incoming folds, team names fold ===== */
  const incs = [1, 2, 3, 4].map(i => ({ Id: nextId(M()) + i, Title: `AB Fold ${i}`, Email: '', UnitId: 0, TeamName: '', RoleLevel: 'Member', ArrivalDate: day(20 + i) }));
  incs.forEach(x => M().push(x));
  await pg.evaluate(() => localStorage.removeItem('ech-inc'));
  await as(me); await tab('org'); if (await pg.$('[data-act=orgTab][data-tab=people][aria-selected=false]')) await pg.click('[data-act=orgTab][data-tab=people]'); await pg.waitForSelector('.oinc-pool');
  ok(!(await pg.$eval('.oinc-pool', d => d.open)), 'incoming: a long Incoming list starts folded');
  ok(/\(\d+\)/.test(await pg.textContent('.oinc-pool > summary')), 'incoming: the folded list shows how many are coming');
  await pg.click('.oinc-pool > summary strong'); await pg.waitForTimeout(200);
  ok(await pg.$eval('.oinc-pool', d => d.open) && /AB Fold 1/.test(await pg.textContent('.oinc-pool')), 'incoming: clicking it opens the list');
  await as(me); await tab('org'); if (await pg.$('[data-act=orgTab][data-tab=people][aria-selected=false]')) await pg.click('[data-act=orgTab][data-tab=people]'); await pg.waitForSelector('.oinc-pool');
  ok(await pg.$eval('.oinc-pool', d => d.open), 'incoming: it stays the way you left it');
  mock.lists.Ech_Members.items = M().filter(m => !/^AB Fold /.test(m.Title));
  // A team's name folds that team instead of opening it on its own.
  await as(me); await tab('org'); if (await pg.$('[data-act=orgTab][data-tab=people][aria-selected=false]')) await pg.click('[data-act=orgTab][data-tab=people]');
  const nameSel = `.obox[data-drop="${units.ta.Id}"] .oname`; await pg.waitForSelector(nameSel);
  await pg.click(nameSel); await idle();
  ok(!!(await pg.$(`.obox[data-drop="${units.wc.Id}"]`)) && (await pg.getAttribute(nameSel, 'aria-expanded')) === 'false' && !(await pg.$(`.obox[data-drop="${units.ta.Id}"] > .obox-b`)), 'org chart: clicking a team name folds it and keeps the whole chart in view');
  await pg.click(nameSel); await idle();
  ok((await pg.getAttribute(nameSel, 'aria-expanded')) === 'true', 'org chart: clicking it again opens it');

  /* ===== Restore from a backup ===== */
  mock.lists.Ech_Decorations.items = [];
  const file = { echelonBackup: 1, site: 'https://x.sharepoint.com/teams/Old', exportedAt: new Date().toISOString(), exportedBy: 'Test', lists: {
    Ech_Decorations: [{ Id: 2, Title: 'A: MSM', MemberId: ash.Id, MemberName: ash.Title, UnitId: ash.UnitId, Award: 'Meritorious Service Medal', Status: 'Approved', Created: '2020-01-01', AuthorId: 9 },
      { Id: 5, Title: 'B: AFAM', MemberId: br.Id, MemberName: br.Title, UnitId: br.UnitId, Award: 'Air and Space Achievement Medal', Status: 'Presented', Reason: 'Achievement' }],
    Ech_Tasks: [{ Id: 1, Title: 'Should not come back' }] } };
  const tasksBefore = mock.lists.Ech_Tasks.items.length;
  await as(me); await tab('admin'); await pg.waitForSelector('#rs-file', { state: 'attached' });
  await pg.setInputFiles('#rs-file', { name: 'echelon-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await pg.waitForSelector('#rs-go', { timeout: 8000 }).catch(() => {});
  const rsTxt = (await pg.textContent('.modal').catch(() => '')).replace(/\s+/g, ' ');
  ok(/Ech_Decorations/.test(rsTxt) && /Has items here, left alone/.test(rsTxt) && /Restore 2 items into 1 list/.test(rsTxt), 'restore: shows what would be filled and leaves lists with items alone');
  answer(true); await pg.click('#rs-go'); await pg.waitForTimeout(1500);
  const D = DC().slice().sort((a, b) => a.Id - b.Id);
  ok(D.length === 2 && D[0].Id === 2 && D[0].Award === 'Meritorious Service Medal' && D[1].Id === 5 && D[1].Reason === 'Achievement', 'restore: items come back with the same numbers, and the placeholders are gone ' + JSON.stringify(D.map(x => [x.Id, x.Award])));
  ok(mock.lists.Ech_Tasks.items.length === tasksBefore && !mock.lists.Ech_Tasks.items.some(t => t.Title === 'Should not come back'), 'restore: a list that already has items is not touched');
  ok(/Restored 2 items/.test(await pg.textContent('.modal').catch(() => '')), 'restore: says what was restored');
  await pg.click('#md-close').catch(() => {});
  // A list that already has items is never filled.
  mock.lists.Ech_Decorations.items = [{ Id: 20, Title: 'already here' }];
  const st2 = { echelonBackup: 1, lists: { Ech_Decorations: file.lists.Ech_Decorations } };
  await as(me); await tab('admin'); await pg.waitForSelector('#rs-file', { state: 'attached' });
  await pg.setInputFiles('#rs-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(st2)) }); await pg.waitForTimeout(1200);
  ok(/Has items here, left alone/.test(await pg.textContent('.modal').catch(() => '')), 'restore: a list with any items is left alone');
  await pg.click('#md-close').catch(() => {});
  mock.lists.Ech_Decorations.items = [];

  /* ===== Remove Echelon ===== */
  if (!mock.lists.Ech_Settings.items.length) mock.lists.Ech_Settings.items.push({ Id: 1, Title: 'Main', Config: '{}' });
  const setCfg = (patch) => { const s = mock.lists.Ech_Settings.items[0]; const c = JSON.parse(s.Config || '{}'); Object.assign(c, patch); s.Config = JSON.stringify(c); };
  const cfgNow = () => JSON.parse(mock.lists.Ech_Settings.items[0].Config || '{}');
  setCfg({ backup: { on: day(-3), by: 'Test' }, removal: null });
  await as(me); await tab('admin'); await pg.waitForSelector('#rm-card');
  ok(/Remove Echelon from this site/.test(await pg.textContent('#rm-card')) && await pg.$eval('#rm-start', b => b.disabled), 'remove: needs a backup from today before it can start');
  setCfg({ backup: { on: day(0), by: 'Test' } });
  await as(me); await tab('admin'); await pg.waitForSelector('#rm-start');
  await pg.click('#rm-start'); await idle();
  ok(!cfgNow().removal, 'remove: does not start without typing REMOVE');
  await pg.fill('#rm-type', 'remove'); await pg.click('#rm-start'); await idle();
  ok(cfgNow().removal && cfgNow().removal.at && !!(await pg.$('#rm-bar')), 'remove: starts the 72-hour wait and shows a bar to admins');
  ok(!(await pg.$('#rm-go')), 'remove: Remove now is not offered during the wait');
  answer(true); await pg.click('#rm-cancel'); await idle();
  ok(!cfgNow().removal && !(await pg.$('#rm-bar')), 'remove: any admin can cancel during the wait');
  // After the wait: a fresh backup, REMOVE, then lists, groups and app items go.
  const keep = JSON.parse(JSON.stringify(mock.lists)), keepGroups = JSON.parse(JSON.stringify(mock.groups));
  setCfg({ removal: { at: new Date(Date.now() - 73 * 36e5).toISOString(), by: 'Test', backupOn: day(-3) }, backup: { on: day(0), by: 'Test' } });
  await as(me); await tab('admin'); await pg.waitForSelector('#rm-go');
  await pg.fill('#rm-type', 'REMOVE'); answer(true); await pg.click('#rm-go'); await pg.waitForTimeout(2500);
  const gone = ['Ech_Tasks', 'Ech_Members', 'Ech_Settings', 'Ech_Decorations'].every(l => !mock.lists[l]);
  ok(gone && !mock.groups['Echelon Users'] && !mock.lists.AppRegistry.items.some(x => /^Echelon/.test(x.Title)), 'remove: every Echelon list, the Echelon groups and the app items are removed');
  ok(/Echelon was removed/.test(await pg.textContent('body')), 'remove: says it is done and what is left to do');
  // Put the site back for any part after this one.
  Object.keys(keep).forEach(k => { mock.lists[k] = keep[k]; }); Object.keys(keepGroups).forEach(k => { mock.groups[k] = keepGroups[k]; });
  setCfg({ removal: null });
};
