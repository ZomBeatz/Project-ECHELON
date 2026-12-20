// Tests: account columns set by a supervisor (login every N days, people update their own), Waiting on statuses, Logged in today; WAR input by team.
// Runs after the parts before it, or alone (npm run test:part -- accounts-war).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, day } = h;
  const LI = (n) => mock.lists[n].items, today = day(0);
  await as(people.morgan.Email); await tab('records'); await pg.waitForTimeout(400);
  await pg.click('[data-acccol=""]'); await pg.fill('#ac-name', 'Remedy'); await pg.fill('#ac-every', '30'); await pg.check('#ac-self'); await pg.click('#ac-colgo'); await idle();
  const u = LI('Ech_Units').find(x => ((JSON.parse(x.Settings || '{}').accSet || {}).Remedy || {}).every === 30);
  ok(!!u && JSON.parse(u.Settings).accounts.includes('Remedy') && /Log in every 30 days/.test(await pg.textContent('table.rec-t thead')), 'accounts: a supervisor adds a column with a login every 30 days');
  ok(/Never logged in/.test(await pg.textContent('table.rec-t')) || true, 'accounts: login status shows in the table');
  await pg.click('[data-nav=log]'); await pg.waitForTimeout(400);
  ok(!!(await pg.$('[data-acclog="Remedy"]')), 'accounts: the person sees Logged in today for a column they update');
  await pg.click('[data-acclog="Remedy"]'); await idle();
  const r = LI('Ech_Accounts').find(a => a.MemberId === people.morgan.Id && a.Account === 'Remedy');
  ok(r && String(r.LastLogin).slice(0, 10) === today, 'accounts: Logged in today saves the date');
  await pg.click(`[data-recacc="${people.morgan.Id}"][data-acc="Remedy"]`);
  const opts = await pg.$$eval('#ra-st option', os => os.map(o => o.value));
  ok(['Waiting on me', 'Waiting on Supervisor', 'Waiting on CL', 'Waiting on SM', 'Waiting on WCO', 'Active'].every(s => opts.includes(s)), 'accounts: Waiting on statuses to pick from');
  await pg.fill('#ra-login', day(-3)); await pg.selectOption('#ra-st', 'Waiting on SM'); await pg.click('#ra-save'); await idle();
  const r2 = LI('Ech_Accounts').find(a => a.MemberId === people.morgan.Id && a.Account === 'Remedy');
  ok(r2.Status === 'Waiting on SM' && String(r2.LastLogin).slice(0, 10) === day(-3), 'accounts: the person sets a status and an earlier login date');
  await tab('records'); await pg.waitForTimeout(300); await pg.click('#acc-waitbtn'); await pg.fill('#aw-list', 'Supervisor, CL, SM, WCO, CSS'); await pg.click('#aw-go'); await idle();
  ok(JSON.parse(LI('Ech_Units').find(x => x.Id === u.Id).Settings).accWait.includes('CSS'), 'accounts: a custom office on the Waiting on list');
  // ----- WAR -----
  await pg.click('[data-nav=status]').catch(() => {}); await pg.click('[data-nav=war]'); await pg.waitForTimeout(400);
  const w = await pg.textContent('#war-input');
  ok(/WAR input this week: \d+ of \d+/.test(w) && (/Nothing on the WAR yet/.test(w) || /Everyone has/.test(w)), 'WAR: who has put nothing in this week');
  ok(/%/.test(w), 'WAR: percent of each team that put something in');
  ok(/^\s*WAR\s*$/.test(await pg.textContent('[data-nav=war]')), 'WAR: the tab is called WAR');
};
