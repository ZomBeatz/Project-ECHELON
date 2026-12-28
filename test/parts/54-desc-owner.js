// Tests: a short look at a task's description on My dashboard (Do this next and Up next, with See more),
// and Owed by on Team > Records > Feedback (the supervisor in the nearest Lead seat, never a Team lead seat).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- desc-owner).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, day, M, U, units, addTask, own, idle } = h;
  const mem = (k) => M().find(m => m.Id === people[k].Id);
  const ash = mem('ashby'), cal = mem('calloway');

  /* ===== Description preview ===== */
  const long = 'Pull the outage reports for the last quarter.\nSort them by building.\nFlag any that took over four hours.\nSend the list to the NCOIC.\nThis last line should stay hidden until See more.';
  const tops = mock.lists.Ech_Tasks.items.filter(t => t.OwnerMemberId === ash.Id && t.Status !== 'Done' && t.Status !== 'Cancelled');
  const keep = tops.map(t => [t, t.Status]); tops.forEach(t => { t.Status = 'Done'; });
  // Checklist items can sit on top too: set Ashby's aside for this check.
  const marks = mock.lists.Ech_ChecklistMarks.items.filter(k => k.MemberId === ash.Id && k.Status !== 'Done'), keepM = marks.map(k => [k, k.Status]); marks.forEach(k => { k.Status = 'Done'; });
  const t1 = addTask(Object.assign(own(ash), { Title: 'Outage report roundup', Details: long, DueDate: day(1), Priority: 'High' }));
  const t2 = addTask(Object.assign(own(ash), { Title: 'Second task with notes', Details: 'Check the spare laptops in the cage and write down the serials of any that do not boot. ' .repeat(3), DueDate: day(6) }));
  const t3 = addTask(Object.assign(own(ash), { Title: 'Short note task', Details: 'Two words', DueDate: day(7) }));
  await as(ash.Email); await pg.waitForSelector('.next');
  const hero = await pg.$('.next .dpv');
  ok(!!hero && !(await pg.$eval('.next .dpv', d => d.classList.contains('open'))) && !!(await pg.$('.next .dpv-more')), 'description: Do this next shows the first lines folded, with See more');
  const h0 = await pg.$eval('.next .dpv-t', d => d.getBoundingClientRect().height);
  await pg.click('.next .dpv-more'); await pg.waitForTimeout(150);
  const h1 = await pg.$eval('.next .dpv-t', d => d.getBoundingClientRect().height);
  ok(h1 > h0 && (await pg.textContent('.next .dpv-more')) === 'See less' && (await pg.getAttribute('.next .dpv-more', 'aria-expanded')) === 'true', 'description: See more opens the rest in place');
  const list = await pg.textContent('#q-list-card');
  ok(/Check the spare laptops/.test(list) && !!(await pg.$(`#q-list-card li:has([data-id="${t2.Id}"]) .dpv-more`)), 'description: an Up next task shows a one-line preview with See more');
  ok(!!(await pg.$(`#q-list-card li:has([data-id="${t3.Id}"]) .dpv`)) && !(await pg.$(`#q-list-card li:has([data-id="${t3.Id}"]) .dpv-more`)), 'description: a short description shows whole, with no See more');
  // Put the board back.
  mock.lists.Ech_Tasks.items = mock.lists.Ech_Tasks.items.filter(t => ![t1.Id, t2.Id, t3.Id].includes(t.Id)); keep.forEach(([t, s]) => { t.Status = s; }); keepM.forEach(([k, s]) => { k.Status = s; });

  /* ===== Owed by ===== */
  // A Team lead seat in Team A, held by Ashby, must not make Ashby anyone's supervisor.
  const P = mock.lists.Ech_Positions.items, A = mock.lists.Ech_Assignments.items, nid = (a) => a.reduce((x, y) => Math.max(x, y.Id), 0) + 1;
  const tl = { Id: nid(P), Title: 'Team lead, Team A', UnitId: units.ta.Id, SeatType: 'TeamLead', IsLead: true }; P.push(tl);
  const ta = { Id: nid(A), Title: 'Team lead Primary', PositionId: tl.Id, PositionName: tl.Title, UnitId: units.ta.Id, MemberId: ash.Id, MemberName: ash.Title, AssignType: 'Primary', EndDate: '' }; A.push(ta);
  await as(people.morgan.Email); await tab('records'); await pg.selectOption('#rec-scope', String(units.wc.Id)).catch(() => {}); await pg.click('[data-rtab=perf]'); await pg.waitForSelector('table.rp-t');
  ok(/Owed by/.test(await pg.textContent('table.rp-t thead')), 'owed by: the Feedback table has an Owed by column');
  const owed = async (m) => (await pg.textContent(`table.rp-t tr:has([data-recperf="${m.Id}"]) td[data-l="Owed by"]`).catch(() => '')).trim();
  // Ashby (in the Team lead seat) is owed feedback by whoever holds Team A's Lead seat, not by themselves or the team lead.
  const leadA = A.find(x => x.PositionId === h.seats.pA.Id && x.AssignType === 'Primary' && !x.EndDate), supA = leadA ? (M().find(m => m.Id === leadA.MemberId) || {}).Title : '';
  ok(!!supA && (await owed(ash)) === supA && !/Ashby/.test(await owed(ash)), `owed by: someone in a Team lead seat is owed feedback by the Team A supervisor (${await owed(ash)})`);
  const mate = M().find(m => m.UnitId === units.ta.Id && !m.DepartedOn && m.Email && ![ash.Id, cal.Id].includes(m.Id) && (!leadA || m.Id !== leadA.MemberId));
  if (mate) ok((await owed(mate)) === supA, `owed by: a Team A member is owed feedback by the Team A supervisor, not the team lead (${await owed(mate)})`);
  ok(/\(you\)/.test(await owed(cal)), 'owed by: the supervisor above a supervisor is named, and marked (you) for yourself');
  mock.lists.Ech_Assignments.items = A.filter(x => x.Id !== ta.Id); mock.lists.Ech_Positions.items = P.filter(x => x.Id !== tl.Id);
};
