// Tests: feedback link, GAL unit for import, ignoring access problems, refresh in the background, direct reports first, big widgets on their own row.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- feedback).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, tab, units, T } = h;
  const st = mock.lists.Ech_Settings;
  if (!st.fields.includes('Config')) st.fields.push('Config');
  st.items.forEach(x => { if (!('Config' in x)) x.Config = null; });

  // ----- Feedback link: admin sets it, everyone sees Send feedback -----
  await as(people.morgan.Email); await tab('admin');
  await pg.fill('#org-fb', 'javascript:alert(1)'); await pg.click('#org-fb-save'); await idle();
  ok(!/javascript/.test(st.items[0].Config || ''), 'feedback link: only https or mailto links are saved');
  await pg.fill('#org-fb', 'https://example.mil/feedback'); await pg.click('#org-fb-save'); await idle();
  ok(JSON.parse(st.items[0].Config).feedback === 'https://example.mil/feedback', 'feedback link: saved in Ech_Settings');
  await as(people.ashby.Email);
  ok(await pg.getAttribute('#fb-link', 'href') === 'https://example.mil/feedback', 'feedback link: everyone sees Send feedback');

  // ----- GAL unit: two people with one name, your unit picks the right one -----
  await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
  await pg.fill('#imp-unit', '99 XS');
  await pg.fill('#imp-json', JSON.stringify({ echelon: 1, teams: [{ name: 'Unit Pick', seats: [], teams: [], people: [{ name: 'Tessa Lindqvist' }] }] }));
  await pg.click('#imp-read'); await pg.waitForTimeout(1800);
  ok(!(await pg.$('[data-ipick]')) && !/1 CS/.test(await pg.textContent('.itree')), 'GAL unit: the person in your unit is picked, not the one elsewhere');
  ok(JSON.parse(st.items[0].Config).galUnit === '99 XS', 'GAL unit: remembered for next time');
  const tessa = h.M().find(m => m.Email === 'tessa.lindqvist@us.af.mil');
  if (tessa && await pg.$('[data-imove]')) {
    await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(2000);
    const up = mock.lists.Ech_Units.items.find(u => u.Title === 'Unit Pick');
    ok(up && h.M().find(m => m.Id === tessa.Id).UnitId === up.Id, 'import: someone already on Echelon is moved to the team the roster puts them in');
  } else { ok(false, 'import: someone already on Echelon is offered a move'); await pg.click('#imp-clear').catch(() => {}); }

  // ----- Who can open Echelon: ignore a problem that cannot be fixed -----
  await tab('admin'); await pg.waitForSelector('#acc-re');
  const fixed0 = /Nothing to fix/.test(await pg.textContent('#acc-card'));
  mock.lists.Ech_ProfileNotes.readSecurity = 1;
  await pg.click('#acc-re'); await pg.waitForSelector('#acc-re'); await pg.waitForFunction(() => /Profile notes private/.test(document.querySelector('#acc-card').textContent));
  ok(fixed0 && /Fix access \(1\)/.test(await pg.textContent('#acc-card')) && !!(await pg.$('[data-accign="priv:Ech_ProfileNotes"]')), 'ignore: a problem has an Ignore button');
  await pg.click('[data-accign="priv:Ech_ProfileNotes"]'); await idle();
  const ac = await pg.textContent('#acc-card');
  ok(/Nothing to fix/.test(ac) && /Ignored \(1\)/.test(ac) && !(await pg.$('.e-nav [data-nav=setup] .nbadge')), 'ignore: no longer counted, listed as Ignored');
  await pg.click('[data-accign][data-off="1"]'); await idle();
  ok(/Fix access \(1\)/.test(await pg.textContent('#acc-card')), 'ignore: Check these again counts it again');
  mock.lists.Ech_ProfileNotes.readSecurity = 2;

  // ----- New data shows up without pressing refresh -----
  await as(people.ashby.Email); await pg.click('[data-nav=queue]');
  mock.handle('POST', "https://x.sharepoint.com/teams/Demo/_api/web/lists/getByTitle('Ech_Tasks')/items", JSON.stringify({ Title: 'Arrived while open', Status: 'Not Started', Kind: 'Task', OwnerMemberId: people.ashby.Id, OwnerName: people.ashby.Title, Priority: 'Normal', Lane: 'Admin' }), { 'x-requestdigest': 'dig' });
  await pg.fill('#ech-srch', 'zz').catch(() => {});
  await pg.evaluate(() => { const n = Date.now; Date.now = () => n() + 90000; document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForTimeout(800);
  ok(!/Arrived while open/.test(await pg.textContent('main')), 'refresh: waits while something is typed');
  await pg.fill('#ech-srch', '').catch(() => {}); await pg.click('[data-nav=queue]').catch(() => {});
  await pg.evaluate(() => { const n = Date.now; Date.now = () => n() + 90000; document.activeElement && document.activeElement.blur(); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForFunction(() => /Arrived while open/.test(document.querySelector('main').textContent), null, { timeout: 4000 }).catch(() => {});
  ok(/Arrived while open/.test(await pg.textContent('main')), 'refresh: a task someone else made shows up on its own');
  mock.lists.Ech_Tasks.items = T().filter(t => t.Title !== 'Arrived while open');

  // ----- Assigning: the people directly under you first -----
  await as(people.morgan.Email); await pg.click('.e-new');
  const vis = () => pg.$$eval('#nt-owner option', o => o.filter(x => !x.hidden).length), all = await pg.$$eval('#nt-owner option', o => o.length);
  const v0 = await vis();
  ok(v0 > 1 && v0 < all && !!(await pg.$('#nt-ownall')), 'assign: only the people directly under you are listed');
  await pg.check('#nt-ownall');
  ok(await vis() === all, 'assign: Show everyone under me lists the rest');
  await pg.uncheck('#nt-ownall');

  // ----- Team board: a very tall widget gets its own row -----
  const DB = mock.lists.Ech_DashBlocks, nid = DB.items.reduce((n, x) => Math.max(n, x.Id), 0) + 1;
  DB.items.push({ Id: nid + 1, Title: 'Small', UnitId: units.ta.Id, Kind: 'note', SortOrder: 1, Width: 'half', Color: '', Pinned: false, DueDate: '', UpdatedBy: 'x', Body: JSON.stringify({ title: 'Small', text: 'Short note.' }), Modified: new Date().toISOString() });
  DB.items.push({ Id: nid, Title: 'Long list', UnitId: units.ta.Id, Kind: 'list', SortOrder: 2, Width: 'half', Color: '', Pinned: false, DueDate: '', UpdatedBy: 'x', Body: JSON.stringify({ title: 'Long list', items: Array.from({ length: 40 }, (_, i) => ({ t: 'Item ' + (i + 1), done: false })) }), Modified: new Date().toISOString() });
  await as(people.calloway.Email); await tab('team'); await pg.waitForSelector(`[data-blk="${nid}"]`);
  ok(await pg.$eval(`[data-blk="${nid}"]`, w => w.classList.contains('w-big')), 'team board: a widget much taller than the one beside it gets the whole row');
  DB.items = DB.items.filter(x => x.Id !== nid && x.Id !== nid + 1);
  await as(people.morgan.Email);
};
