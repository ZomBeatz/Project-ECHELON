// Tests: Roll call rules, manpower, delta loading, old records, beside the queue.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- acct-loading).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // ----- accountability: who takes it, every roll call, alert times, team split -----
  const acSet = (u, o) => { u.Settings = JSON.stringify(Object.assign(JSON.parse(u.Settings || '{}'), o)); };
  const acUn = mock.lists.Ech_Units.items, acWc = acUn.find(u => u.Id === units.wc.Id), acTa = acUn.find(u => u.Id === units.ta.Id);
  acSet(acTa, { acct: { on: true, mode: 'time', time: '07:30', lateTo: 'sup' } });
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]');
  ok(await pg.$$eval('#ac-unit option', o => o.some(x => x.value === 'all') && o.some(x => /\(view\)/.test(x.textContent))), 'roll call: dropdown lists every roll call; ones you do not take are view only');
  await pg.selectOption('#ac-unit', String(units.ta.Id));
  ok(!(await pg.$('#ac-save')) && /only that team's leads take it/.test(await pg.textContent('main')), 'roll call: a higher level watches another team\'s roll call but cannot take it');
  await pg.selectOption('#ac-unit', 'all');
  ok(/Every roll call/.test(await pg.textContent('main')), 'roll call: every roll call at a glance');
  await pg.click('[data-actab=trends]'); await pg.selectOption('#ac-scope', String(units.wc.Id));
  ok(/By team, last 30 days/.test(await pg.textContent('main')) && await pg.$$eval('table.fct tbody tr', r => r.length) > 1, 'trends: higher levels see the bars and the forecast split by team');
  acSet(acWc, { notifyAt: '00:01' });
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]'); await pg.selectOption('#ac-unit', String(units.ta.Id)); await pg.click('[data-act=tset][data-id="' + units.ta.Id + '"]');
  await pg.fill('#ts-notify', '09:00'); await pg.click('#ts-save'); await pg.waitForTimeout(300);
  ok(!JSON.parse(acTa.Settings).notifyAt, 'alert time: a lower level cannot pick a later time than the level above');
  await pg.click('#md-close', { timeout: 2000 }).catch(() => {});
  const acDow = new Date().getDay();
  if (![0, 6].includes(acDow)) { await pg.click('[data-nav=queue]'); ok(/Not accounted for yet/.test(await pg.textContent('main')), 'alert time: after it passes, the lead sees who is still not accounted for'); }
  acSet(acWc, { notifyAt: '' }); acSet(acTa, { acct: { on: false } });
  // ----- manpower: arrivals, DEROS, inbound -----
  const MEMS = mock.lists.Ech_Members.items, leaver = MEMS.find(m => m.Id === people.fairbanks.Id);
  leaver.DEROS = day(30);
  MEMS.push({ Id: MEMS.reduce((n, m) => Math.max(n, m.Id), 0) + 1, Title: 'Amn Newbie', Email: 'newbie@us.af.mil', UnitId: units.ta.Id, TeamName: 'Team A', RoleLevel: 'Member', ArrivalDate: day(25) });
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=manpower]');
  const mpt = await pg.textContent('main');
  ok(/Headcount by month/.test(mpt) && /Leaving in the next year[\s\S]*Fairbanks/.test(mpt) && /Inbound \(1\)[\s\S]*Amn Newbie/.test(mpt), 'manpower: history, DEROS and inbound people');
  await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]');
  ok(!/Amn Newbie/.test(await pg.textContent('main')), 'manpower: inbound people stay off roll call until they arrive');
  leaver.DEROS = ''; MEMS.pop();
  // ----- v0.0.15: delta loading, what shows beside the queue, old records -----
  await as(people.morgan.Email); const dc0 = mock.calls.length;
  await pg.click('[data-nav=queue]'); await pg.fill('#ech-qlog', 'Delta check'); await pg.click('#ech-qlog-btn'); await idle();
  const dcs = mock.calls.slice(dc0).filter(c => /^GET .*Ech_Tasks'\)\/items/.test(c));
  await pg.click('[data-nav=log]');
  ok(dcs.length && dcs.every(c => /Modified/.test(decodeURIComponent(c))) && /Delta check/.test(await pg.textContent('main')), 'loading: after a save only changed tasks are read, and the new one shows');
  mock.lists.Ech_TaskUpdates.indexed = []; const realLen = mock.lists.Ech_TaskUpdates.items.length;
  for (let i = 0; i < 5001 - realLen; i++) mock.lists.Ech_TaskUpdates.items.push({ Id: 200000 + i, Title: 'Old note', TaskId: 99999, AuthorName: 'x', Note: '', CreatedAt: '2024-01-01T00:00:00Z' });
  await as(people.morgan.Email); await pg.fill('#ech-qlog', 'Throttle check'); await pg.click('#ech-qlog-btn'); await idle();
  await pg.click('[data-nav=log]');
  ok(/Throttle check/.test(await pg.textContent('main')), 'loading: a big list without an index falls back to a full read');
  await tab('admin').catch(() => {});
  if (await pg.$('#arch')) ok(/Ech_TaskUpdates/.test(await pg.textContent('#arch')) && /loads? in full/.test(await pg.textContent('#arch')), 'admin: Old records names the list that needs an index');
  mock.lists.Ech_TaskUpdates.items = mock.lists.Ech_TaskUpdates.items.filter(u => u.Id < 200000); mock.lists.Ech_TaskUpdates.indexed = ['Modified'];
  // Old records
  const oldAc = { Id: 777001, Title: 'old', Day: '2023-01-05', UnitId: units.ta.Id, MemberId: people.ashby.Id, MemberName: 'A1C Ashby', Status: 'Present' };
  mock.lists.Ech_Accountability.items.push(oldAc);
  await as(people.morgan.Email); await tab('admin');
  ok(await pg.isDisabled('#ar-go') && /Roll call records/.test(await pg.textContent('#arch')), 'admin: archive stays off until the download is saved');
  const [ardl] = await Promise.all([pg.waitForEvent('download'), pg.click('#ar-dl')]); await idle();
  ok(/echelon-archive-before/.test(ardl.suggestedFilename()) && await pg.isDisabled('#ar-go'), 'admin: download alone does not turn Archive on');
  const arPath = await ardl.path(); await pg.setInputFiles('#ar-chk', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"echelonArchive":1,"lists":{}}') }); await pg.waitForTimeout(300);
  ok(await pg.isDisabled('#ar-go'), 'admin: a file missing records does not turn Archive on');
  await pg.setInputFiles('#ar-chk', arPath); await pg.waitForTimeout(400);
  ok(!(await pg.isDisabled('#ar-go')), 'admin: the saved file checks out, then Archive turns on');
  pg.once('dialog', d => d.accept()); await pg.click('#ar-go'); await pg.waitForTimeout(1500);
  ok(!mock.lists.Ech_Accountability.items.some(x => x.Id === 777001) && mock.recycled.some(x => x.Id === 777001) && mock.lists.Ech_Archive.items.some(x => x.ListName === 'Ech_Accountability' && x.Period === '2023-01'), 'admin: archive recycles old roll call records and keeps a monthly count');
  // Beside the queue: a team lead hides a widget from above
  const topW = mock.lists.Ech_DashBlocks.items.find(b => b.Pinned && b.UnitId === units.wc.Id) || (() => { const w = { Id: 880001, Title: 'From the top', UnitId: units.wc.Id, Kind: 'note', Body: JSON.stringify({ title: 'From the top', text: 'Hi' }), SortOrder: 1, Width: 'half', Color: '', Pinned: true }; mock.lists.Ech_DashBlocks.items.push(w); return w; })();
  const topTitle = JSON.parse(topW.Body).title;
  const taLead = people.calloway; await as(taLead.Email); await tab('team');
  if (await pg.$('#tm-unit')) await pg.selectOption('#tm-unit', String(units.ta.Id)).catch(() => {});
  await pg.waitForTimeout(200);
  const hb = await pg.$(`[data-sqhide="${topW.Id}"]`);
  ok(!!hb && /Beside the dashboard/.test(await pg.textContent('main')), 'team: leads see what shows beside their team\'s queue');
  if (hb) { await hb.click(); await idle(); const ta = mock.lists.Ech_Units.items.find(u => u.Id === units.ta.Id); ok((JSON.parse(ta.Settings || '{}').qHide || []).includes(topW.Id), 'team: a lead can hide a widget from above for their team');
    const ash = mock.lists.Ech_Members.items.find(m => m.UnitId === units.ta.Id && m.Id !== taLead.Id && !m.DepartedOn); await as(ash.Email); await pg.click('[data-nav=queue]');
    ok(!(await pg.$(`.qside [data-blk="${topW.Id}"], aside [data-blk="${topW.Id}"]`)), 'team: hidden widgets leave that team\'s queue'); }
};
