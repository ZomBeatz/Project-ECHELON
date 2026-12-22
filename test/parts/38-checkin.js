// Tests: the workload check-in test feature (v0.0.61): off until an admin turns it on, the weekly Good, Busy or Too much card,
// what it saves, the lead's view, and each person's usual week after 3 answers.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- checkin).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, day } = h;
  const CK = () => mock.lists.Ech_CheckIns.items, cfg = () => JSON.parse((mock.lists.Ech_Settings.items[0] || {}).Config || '{}');
  const mon = (d) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const dow = new Date(day(0) + 'T00:00:00').getDay(), wk = [1, 2, 3].includes(dow) ? mon(day(-7)) : mon(day(0));
  CK().splice(0); // start clean
  await as(people.ashby.Email);
  ok(!(await pg.$('#ck-card')), 'check-in: nobody sees it while it is off');
  await as(people.morgan.Email); await tab('admin');
  ok(/Workload check-in/.test(await pg.textContent('#ckadm-card')) && /Test/.test(await pg.textContent('#ckadm-card')), 'check-in: Admin has the switch, marked Test');
  await pg.click('#ckadm-tog'); await idle();
  ok(cfg().checkin === true, 'check-in: the switch saves it on for the site');
  await as(people.ashby.Email);
  ok(!(await pg.$('#ck-card')) || !(await pg.$('#qs-card')), 'check-in: the card waits while the quick start shows');
  if (await pg.$('#tour-skip')) { await pg.click('#tour-skip'); await idle(); }
  ok(!!(await pg.$('#ck-card')) && /counted \d+ tasks? finished or due/.test(await pg.textContent('#ck-card')), 'check-in: a person sees the weekly card with what Echelon counted');
  await pg.click('#ck-card [data-ckfeel="Busy"]'); await idle();
  const r = CK().find(x => x.MemberId === people.ashby.Id);
  ok(r && r.Feel === 'Busy' && r.Week === wk && typeof r.Plate === 'number' && r.WorkDays > 0, 'check-in: the answer is saved with the week and what was counted ' + JSON.stringify(r && { w: r.Week, wk }));
  ok(!(await pg.$('#ck-card')), 'check-in: the card goes away once answered');
  const ashName = mock.lists.Ech_Members.items.find(m => m.Id === people.ashby.Id).Title, esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lead = async () => { await as(people.morgan.Email); await tab('workload'); if (await pg.$('[data-depth=all][aria-selected=false]')) { await pg.click('[data-depth=all]'); await idle(); } };
  await lead();
  const row = () => pg.textContent('#ck-lead').catch(() => '');
  ok(new RegExp(esc(ashName)).test(await row()) && /Busy/.test(await row()) && /Learning, [01] of 3 answers/.test(await row()), 'check-in: a lead sees the answer, and that Echelon is still learning');
  // Three earlier weeks, all Good at about 2 tasks: now Echelon has a usual week.
  [3, 2, 1].forEach((w, i) => CK().push({ Id: 900 + i, Title: 'x', MemberId: people.ashby.Id, MemberName: 'A1C Ashby', UnitId: people.ashby.UnitId, Week: mon(day(-7 * w - 7)), Feel: 'Good', Plate: 2, Done: 2, Due: 0, Overdue: 0, DaysHere: 5, WorkDays: 5, CreatedAt: '' }));
  await lead();
  ok(/about 2 tasks/.test(await row()), 'check-in: after 3 answers it shows their usual week');
  await as(people.morgan.Email); await tab('admin'); await pg.click('#ckadm-tog'); await idle();
  ok(cfg().checkin === false, 'check-in: the switch turns it off again');
};
