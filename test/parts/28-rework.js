// Tests: the December 2026 rework: My dashboard, who can see a task, the New page by what you need, the worker's top bar and the lead's summary.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- rework).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, tab, units, M, day, addTask, own, search, T } = h;
  const seated = new Set(mock.lists.Ech_Assignments.items.filter(a => !a.EndDate).map(a => Number(a.MemberId)));
  const plain = M().filter(m => !m.DepartedOn && Number(m.UnitId) === Number(units.ta.Id) && m.Email && !seated.has(Number(m.Id)) && !(m.ArrivalDate && m.ArrivalDate > day(0)));
  const [w1, w2] = plain;

  // ----- My dashboard -----
  await as(w1.Email);
  ok(/My dashboard/.test(await pg.textContent('.e-nav')) && !/My queue/.test(await pg.textContent('.e-nav')), 'dashboard: the first tab is My dashboard');

  // ----- A worker only sees their own tasks, not a teammate's -----
  if (w2) {
    const t = addTask(Object.assign({ Title: 'Kilo private counseling prep', Details: 'Only for w1 and their leads' }, own(w1)));
    await as(w2.Email);
    await search('Kilo private');
    ok(!(await pg.$(`main [data-act=openModal][data-id="${t.Id}"]`)), 'privacy: a worker cannot find a teammate\'s task in search');
    await pg.fill('#ech-srch', ''); await pg.keyboard.press('Enter');
    await as(w1.Email);
    await search('Kilo private');
    ok(!!(await pg.$(`main [data-act=openModal][data-id="${t.Id}"]`)), 'privacy: the person it is for finds it');
    await pg.click(`main [data-act=openModal][data-id="${t.Id}"]`); await idle();
    ok(/Only for w1/.test(await pg.textContent('.modal')), 'privacy: the person it is for can open it');
    const ws = await pg.textContent('#md-who').catch(() => '');
    ok(ws.includes(w1.Title) && ws.includes(people.calloway.Title) && !ws.includes(w2.Title), 'privacy: the task says who can open it: them and their leads, not teammates');
    await pg.click('#md-close');
    await as(people.calloway.Email);
    await search('Kilo private');
    ok(!!(await pg.$(`main [data-act=openModal][data-id="${t.Id}"]`)), 'privacy: their lead finds it');
    mock.lists.Ech_Tasks.items = T().filter(x => x.Id !== t.Id);
  } else ok(false, 'privacy: needs two plain members of Team A');

  // ----- Anyone adds a to-do for themselves from the dashboard -----
  await as(w1.Email); await pg.fill('#q-add', 'Call the vendor about the loaner'); await pg.press('#q-add', 'Enter'); await idle(); await pg.waitForTimeout(400);
  const td = T().find(x => x.Title === 'Call the vendor about the loaner');
  ok(td && Number(td.OwnerMemberId) === Number(w1.Id) && td.Status === 'Open' && /Call the vendor/.test(await pg.textContent('main')), 'dashboard: a to-do typed on the dashboard goes on your own list');
  if (td) mock.lists.Ech_Tasks.items = T().filter(x => x.Id !== td.Id);

  // ----- Workers: only what they need on top, their team and groups in the menu -----
  await as(w1.Email);
  const nv = await pg.$$eval('.e-nav [data-nav]', x => x.map(n => n.dataset.nav));
  ok(!nv.includes('team') && !nv.includes('status') && nv.includes('queue') && nv.includes('schedule') && nv.includes('log'), 'worker: the top bar has dashboard, calendar and log, not the team pages');
  await tab('team');
  ok(/board|Your team|team/i.test(await pg.textContent('main')) && !(await pg.$('#ech-new')), 'worker: My team still opens from the menu');

  // ----- Leads: a summary of their people at the top of the dashboard -----
  await as(people.calloway.Email);
  const ls = await pg.textContent('#lead-sum').catch(() => '');
  ok(/Your people/.test(ls) && /To hand out/.test(ls) && /Overdue/.test(ls) && /Blocked/.test(ls), 'lead: the dashboard shows their people: to hand out, overdue, blocked, open');
  await pg.click('#lead-sum [data-lsgo=stuck]'); await idle();
  ok(!!(await pg.$('[data-dtile=stuck].is-sel')), 'lead: Overdue opens Team > Tasks filtered to overdue or blocked');

  // ----- New: pick what you need, and only those boxes show -----
  await pg.click('[data-nav=new]');
  ok(await pg.isVisible('#nt-owner') && !(await pg.isVisible('#nt-team')) && !(await pg.isVisible('#nc-title')), 'new: For one person shows who does it');
  await pg.fill('#nt-title', 'Kept title'); await pg.click('[data-ntkind=Mass]');
  ok(await pg.isVisible('#nt-team') && !(await pg.isVisible('#nt-owner')) && (await pg.inputValue('#nt-title')) === 'Kept title', 'new: For everyone on a team shows the team and keeps the title typed');
  await pg.click('[data-ntkind=List]');
  ok(await pg.isVisible('#nc-title') && !(await pg.isVisible('#nt-title')), 'new: A checklist shows the checklist form');
  await pg.click('[data-ntkind=Task]');
  ok(!(await pg.isVisible('#nt-lane')) && !(await pg.isVisible('#nt-eff')), 'new: lane and size wait under More options');
};
