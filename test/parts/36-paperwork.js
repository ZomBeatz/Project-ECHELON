// Tests: all-paperwork chase (checklists, feedback), office calls, saved and repeating hand-downs, holidays, areas off, Snapshot, live search.
// Runs after the parts before it, or alone (npm run test:part -- paperwork).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, day } = h;
  const LI = (n) => mock.lists[n].items, nid = (n) => LI(n).reduce((a, x) => Math.max(a, x.Id), 0) + 1, w = people.morgan, b = people.brandt;
  // A checklist past due that b has not checked off, and an overdue feedback for b.
  const cl = { Id: nid('Ech_Checklists'), Title: 'Past due list', UnitId: w.UnitId, Lane: 'Training', DueDate: day(-4), Audience: 'All', Active: true }; LI('Ech_Checklists').push(cl);
  LI('Ech_ChecklistMarks').push({ Id: nid('Ech_ChecklistMarks'), Title: 'x', ChecklistId: cl.Id, ChecklistTitle: cl.Title, ItemId: 1, ItemName: 'Fire safety', MemberId: b.Id, MemberName: b.Title, Status: 'Open' });
  const bm = LI('Ech_Members').find(m => m.Id === b.Id); bm.ArrivalDate = day(-120);
  await as(w.Email); await pg.waitForTimeout(400);
  const card = await pg.textContent('#acc-team').catch(() => '');
  ok(/Paperwork that needs action/.test(card) && /Fire safety: Past due list past due/.test(card), 'paperwork: a checklist box past due shows under They need to act');
  ok(/Supervisors need to act[\s\S]*initial feedback overdue/.test(card), 'paperwork: an overdue feedback shows under Supervisors need to act');
  // Office call
  if (await pg.$('#acc-team [data-offcall]')) { await pg.click('#acc-team details.acc-more > summary').catch(() => {}); const o = await pg.getAttribute('#acc-team [data-offcall]', 'data-offcall'); await pg.click('#acc-team [data-offcall]');
    await pg.fill('#oc-note', 'Said Friday'); await pg.fill('#oc-next', day(-1)); await pg.click('#oc-go'); await idle();
    const c = JSON.parse((LI('Ech_Shared')[0] || {}).Config || '{}').offCalls || {}; // leads save calls in Ech_Shared, not the admin-only Ech_Settings
    ok(c[o] && c[o].note === 'Said Friday' && /Follow up due/.test(await pg.textContent('#acc-team')), 'paperwork: Log a call saves what the office said and flags the follow-up'); }
  else ok(true, 'paperwork: no office waits in this state');
  // Saved, repeating hand-down
  const p = h.addTask(Object.assign({ Title: 'Quarterly inventory', DueDate: day(9), DelegatedById: 9999, DelegatedByName: 'Capt Above' }, h.own(w)));
  await as(w.Email); await tab('delegate'); await pg.click(`[data-act=delegate][data-id="${p.Id}"] >> nth=0`);
  await pg.fill('.dlg-line >> nth=0', 'Count the spares'); await pg.click('.dlg-save > summary'); await pg.fill('#dlg-tpl', 'Inventory push'); await pg.selectOption('#dlg-every', 'month');
  await pg.click('#dlg-go'); await pg.waitForTimeout(1500);
  const tp = (JSON.parse(LI('Ech_Units').find(u => u.Id === w.UnitId).Settings || '{}').handTpl || []).find(t => t.name === 'Inventory push');
  ok(!!tp && tp.every === 'month' && tp.lines[0] === 'Count the spares' && tp.teams.length > 0, 'hand-downs: Hand out can save the hand-down with a repeat');
  { const u = LI('Ech_Units').find(x => x.Id === w.UnitId), c = JSON.parse(u.Settings); c.handTpl.find(t => t.name === 'Inventory push').next = day(0); u.Settings = JSON.stringify(c); }
  await as(w.Email); await pg.waitForTimeout(300);
  ok(/Ready to hand out again[\s\S]*Inventory push/.test(await pg.textContent('#hand-due').catch(() => '')), 'hand-downs: a repeat that is due shows on the dashboard');
  const before = LI('Ech_Tasks').filter(t => t.Title === 'Count the spares').length;
  await pg.click('#hand-due [data-handrun]:not([data-skip])'); await pg.waitForTimeout(2000);
  ok(LI('Ech_Tasks').filter(t => t.Title === 'Count the spares').length > before && LI('Ech_Tasks').some(t => t.Title === 'Inventory push' && t.OwnerMemberId === w.Id), 'hand-downs: Send now makes my task and hands it out again');
  // Holidays: Christmas is a day off
  await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=Task]').catch(() => {});
  // The next Christmas on a weekday (a past date gets no warning, and on a weekend the holiday is observed on Friday or Monday).
  const xmas = (() => { const d = new Date(); let y = d.getFullYear() + (d.getMonth() === 11 && d.getDate() > 25 ? 1 : 0); while ([0, 6].includes(new Date(y, 11, 25).getDay())) y++; return `${y}-12-25`; })();
  await pg.fill('#nt-due', xmas); await pg.dispatchEvent('#nt-due', 'change');
  ok(/Christmas Day/.test(await pg.textContent('#nt-due + .wd-note').catch(() => '')), 'holidays: a due date on Christmas warns and names the holiday');
  // Areas: turning Groups off hides the tab for the team
  const wu = LI('Ech_Units').find(u => u.Id === w.UnitId), keep = wu.Settings; wu.Settings = JSON.stringify(Object.assign(JSON.parse(keep || '{}'), { featOff: ['groups'] }));
  await as(b.Email); ok(!(await pg.$('.e-nav [data-nav=groups]')) && !(await pg.$('.umenu [data-nav=groups]')), 'areas: a team that turns off Groups does not see it');
  wu.Settings = JSON.stringify(Object.assign(JSON.parse(wu.Settings), { featOff: undefined }));
  // Snapshot
  await as(w.Email); await tab('snapshot'); await pg.waitForTimeout(300);
  ok(/Snapshot/.test(await pg.textContent('main')) && (await pg.$$eval('.snap-t tbody tr', r => r.length)) > 0, 'snapshot: one page with a row per team');
  // Live search
  await tab('queue'); await pg.fill('#ech-srch', 'Quarterly'); await pg.waitForTimeout(800);
  ok(/Quarterly inventory/.test(await pg.textContent('main')), 'search: results show as you type');
  await pg.fill('#ech-srch', ''); await pg.waitForTimeout(600);
};
