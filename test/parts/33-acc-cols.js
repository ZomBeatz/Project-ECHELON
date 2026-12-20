// Tests: Records > Accounts columns in the order a supervisor wants, with header colors. Runs after the parts before it, or alone (npm run test:part -- acc-cols).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people } = h;
  const U = () => mock.lists.Ech_Units.items;
  await as(people.morgan.Email); await tab('records'); await pg.waitForTimeout(400);
  const heads = async () => pg.$$eval('table.rec-t thead th', t => t.map(x => (x.childNodes[1] && x.childNodes[1].textContent || x.textContent).trim()));
  const before = await heads(), first = (await pg.$$eval('[data-accmove][data-dir="1"]', b => b.map(x => x.dataset.accmove)))[0];
  await pg.click(`[data-accmove="${first}"][data-dir="1"]`); await idle();
  const after = await heads();
  ok(after.indexOf(first) === before.indexOf(first) + 1, 'records: an arrow moves a column right');
  await pg.click(`[data-acccol="${first}"]`); await pg.check('[name=ac-color][value="#22c55e"]', { force: true }); await pg.selectOption('#ac-pos', '0'); await pg.click('#ac-colgo'); await idle();
  const u = U().find(x => ((JSON.parse(x.Settings || '{}').accSet || {})[first] || {}).color === '#22c55e');
  ok(!!u && JSON.parse(u.Settings).accounts[0] === first, 'records: Edit sets a header color and puts the column first');
  ok(/#22c55e|34, 197, 94/.test(await pg.$eval(`table.rec-t thead th:nth-child(2)`, t => t.getAttribute('style') || '')), 'records: the header shows its color');
  // A drag that starts inside a pop-up and ends outside it does not close it; a click outside does.
  await pg.click(`[data-acccol="${first}"]`); const box = await pg.$eval('#ech-veil .modal', m => { const r = m.getBoundingClientRect(); return { x: r.left + 40, y: r.top + 60 }; });
  await pg.mouse.move(box.x, box.y); await pg.mouse.down(); await pg.mouse.move(5, 300, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(200);
  ok(!!(await pg.$('#ech-veil')), 'pop-ups: letting go of a drag outside the window keeps it open');
  await pg.mouse.click(5, 300); await pg.waitForTimeout(200);
  ok(!(await pg.$('#ech-veil')), 'pop-ups: a click outside still closes it');
  // A reward counts a checklist: boxes checked off out of all of them.
  const C = mock.lists.Ech_Checklists.items[0], MK = mock.lists.Ech_ChecklistMarks.items.filter(x => x.ChecklistId === C.Id);
  if (C && MK.length) { const DB = mock.lists.Ech_DashBlocks.items; DB.push({ Id: DB.reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: 'Reward', UnitId: h.units.wc.Id, Kind: 'reward', SortOrder: 98, Width: 'half', Color: '', Pinned: false, DueDate: '', UpdatedBy: 'x',
      Body: JSON.stringify({ title: 'Checklist down day', text: '', criteria: '', auto: true, taskIds: [], goal: 99, progress: 0, checklistId: C.Id }) });
    await as(people.morgan.Email); await tab('team'); await pg.waitForTimeout(400);
    const dn = MK.filter(x => x.Status === 'Done').length;
    ok(new RegExp(`Checklist down day[\\s\\S]*${dn}\\s*/\\s*${MK.length}`).test(await pg.textContent('main')), `goals: a reward counts boxes checked off on a checklist (${dn} of ${MK.length})`); }
  else ok(true, 'goals: a reward counts a checklist (no checklist in this state)');
};
