// Tests: Team > Records: accounts, feedback sessions, additional duties, and the person's own read-only view.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- records).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, tab, units, SCHEMA, day } = h;
  for (const k of ['Ech_Accounts', 'Ech_PerfFeedback', 'Ech_Duties']) if (!mock.lists[k]) mock.lists[k] = { fields: ['Title', 'Id', ...SCHEMA[k]], items: [] };
  const A = mock.lists.Ech_Accounts, P = mock.lists.Ech_PerfFeedback, D = mock.lists.Ech_Duties, me = people.ashby;

  // ----- Team settings: which accounts a team tracks -----
  await as(people.morgan.Email); await tab('team'); await pg.click(`[data-act=tset][data-id="${units.wc.Id}"]`).catch(() => {});
  if (await pg.$('#ts-accts')) { await pg.fill('#ts-accts', 'NIPR, SIPR, BUEM, Token'); await pg.click('#ts-save'); await idle(); }
  ok((JSON.parse(mock.lists.Ech_Units.items.find(u => u.Id === units.wc.Id).Settings || '{}').accounts || []).includes('Token'), 'records: a team picks which accounts it tracks');

  // ----- Accounts -----
  await as(people.morgan.Email); await tab('records');
  ok(!!(await pg.$('table.rec-t')) && /Token/.test(await pg.textContent('table.rec-t thead')), 'records: accounts table with the team\'s account types');
  await pg.click(`[data-recacc="${me.Id}"][data-acc="SIPR"]`); await pg.selectOption('#ra-st', 'Active'); await pg.fill('#ra-exp', day(10)); await pg.click('#ra-save'); await idle();
  const ac = A.items.find(x => x.MemberId === me.Id && x.Account === 'SIPR');
  ok(ac && ac.Status === 'Active' && ac.Expires === day(10), 'records: a supervisor sets an account status and end date');
  ok(/Active, ends/.test(await pg.textContent(`[data-recacc="${me.Id}"][data-acc="SIPR"]`)), 'records: an account ending within 30 days is flagged');

  // ----- Feedback sessions -----
  await pg.click('[data-rtab=perf]'); await pg.click(`[data-recperf="${me.Id}"]`); await pg.selectOption('#rp-kind', 'Midterm'); await pg.fill('#rp-date', day(-2)); await pg.click('#rp-save'); await idle();
  ok(P.items.some(x => x.MemberId === me.Id && x.Kind === 'Midterm' && x.DoneOn === day(-2)), 'records: a feedback session is kept as its type and date');
  await pg.click('#md-close').catch(() => {});

  // ----- Additional duties -----
  await pg.click('[data-rtab=duties]'); await pg.click(`[data-recduty="${me.Id}"][data-id="0"]`);
  await pg.fill('#rd-duty', 'Safety Rep'); await pg.fill('#rd-start', day(-30)); await pg.fill('#rd-end', day(20)); await pg.check('#rd-letter'); await pg.click('#rd-save'); await idle();
  ok(D.items.some(x => x.MemberId === me.Id && x.Duty === 'Safety Rep' && x.EndDate === day(20) && x.Letter === true), 'records: an additional duty with start, expected end and letter');
  ok(/Ends/.test(await pg.textContent('main')), 'records: a duty ending soon is flagged');

  // ----- The person sees their own, read only -----
  await as(me.Email); await pg.click('[data-nav=log]');
  const mine = await pg.textContent('#my-rec').catch(() => '');
  ok(/SIPR/.test(mine) && /Midterm/.test(mine) && /Safety Rep/.test(mine), 'records: people see their own on My log');
  ok(!(await pg.$('[data-nav=records]')) && !(await pg.$('[data-recacc]')), 'records: people cannot change their own');
  // ----- The full guide: an optional AppRegistry item, added from Admin -----
  mock.updGuide = '<div id="echg">Guide</div>';
  await as(people.morgan.Email); await tab('admin'); await pg.click('#gd-add'); await idle(); await pg.waitForTimeout(400);
  ok(mock.lists.AppRegistry.items.some(x => x.Title === 'Echelon-Guide' && /echg/.test(x.Payload)), 'guide: Admin adds the full guide as its own AppRegistry item');
  await pg.keyboard.press('?');
  ok(!!(await pg.$('#hp-guide')), 'guide: Help shows Open the full guide when it is there');
  await pg.click('#hp-close').catch(() => {});
  mock.lists.AppRegistry.items = mock.lists.AppRegistry.items.filter(x => x.Title !== 'Echelon-Guide'); mock.updGuide = null;
  await as(people.morgan.Email);
};
