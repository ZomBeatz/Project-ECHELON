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
  await pg.click(`[data-recacc="${me.Id}"][data-acc="SIPR"]`); ok(!(await pg.$('#ra-exp')), 'records: no end date unless the column tracks one'); await pg.click('#md-close');
  await pg.click('[data-acccol="SIPR"]'); await pg.check('#ac-ends'); await pg.click('#ac-colgo'); await idle();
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
  ok(!(await pg.$('[data-nav=records]')) && (await pg.$$eval('[data-recacc]', b => b.every(x => /Where is it at/.test(x.textContent)))), 'records: people cannot change their own, only say where a not-active account is at');
  // ----- Roll call settings: one list, A to Z, ticked first, with a Find box -----
  const UN = mock.lists.Ech_Units.items, ta = UN.find(u => u.Id === units.ta.Id), keepTa = ta.Settings;
  const tam = h.M().filter(m => !m.DepartedOn && m.UnitId === units.ta.Id && !(m.ArrivalDate && m.ArrivalDate > day(0)));
  ta.Settings = JSON.stringify(Object.assign(JSON.parse(ta.Settings || '{}'), { acct: { on: true, mode: 'day', lateTo: 'none', skip: [tam[tam.length - 1].Id] } }));
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]').catch(() => {}); await pg.selectOption('#ac-unit', String(units.ta.Id)); await pg.click(`[data-act=tset][data-id="${units.ta.Id}"]`);
  ok(await pg.$eval('[data-pick=ts-skip] .pick-row input', i => i.checked), 'roll call settings: people left out are listed first');
  const pick = tam[0], ln = pick.Title.split(' ').pop();
  await pg.click('summary:has-text("Others who can take roll call")'); await pg.fill('[data-pickq=ts-taker]', ln);
  ok(await pg.$$eval('[data-pick=ts-taker] .pick-row', (r, l) => r.filter(x => !x.hidden).length > 0 && r.filter(x => !x.hidden).every(x => x.textContent.includes(l)), ln), 'roll call settings: Find narrows the people list');
  await pg.click('#md-close').catch(() => {});

  // ----- Not here yet: off roll call until they arrive -----
  await as(people.calloway.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]').catch(() => {}); await pg.selectOption('#ac-unit', String(units.ta.Id)).catch(() => {});
  const nhId = Number(await pg.$eval('[data-acnothere]', b => b.dataset.acnothere)), nh = h.M().find(m => m.Id === nhId);
  pg.once('dialog', d => d.accept(day(15)));
  await pg.click(`.acr:has([data-acnothere="${nh.Id}"]) .ac-more > summary`); await pg.click(`[data-acnothere="${nh.Id}"]`); await idle();
  ok(h.M().find(m => m.Id === nh.Id).ArrivalDate === day(15) && !(await pg.$(`[data-acnothere="${nh.Id}"]`)), 'roll call: Not here yet sets their arrival and takes them off roll call');
  h.M().find(m => m.Id === nh.Id).ArrivalDate = null; ta.Settings = keepTa;

  // ----- Import: projected people come in as not here yet -----
  await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
  await pg.fill('#imp-json', JSON.stringify({ echelon: 1, teams: [{ name: 'Inbound Test', seats: [], teams: [], people: [{ name: 'Amn Future Person', projected: true, arrives: day(20) }] }] }));
  await pg.click('#imp-read'); await pg.waitForTimeout(1500);
  ok(await pg.$eval('[data-ilater]', b => b.checked), 'import: someone marked projected is ticked Not here yet');
  await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(1500);
  ok((h.M().find(m => m.Title === 'Amn Future Person') || {}).ArrivalDate === day(20), 'import: they get their arrival date, so roll call leaves them out until then');

  // ----- Roll call reasons: Sick call by default, and a team sets its own -----
  const ta2 = mock.lists.Ech_Units.items.find(u => u.Id === units.ta.Id), keep2 = ta2.Settings;
  ta2.Settings = JSON.stringify(Object.assign(JSON.parse(ta2.Settings || '{}'), { acct: { on: true, mode: 'day', lateTo: 'none' } }));
  await as(people.calloway.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]').catch(() => {}); await pg.selectOption('#ac-unit', String(units.ta.Id)).catch(() => {});
  await pg.click('.acl [data-st=Out] >> nth=0'); ok(await pg.$$eval('.ac-out option', o => o.some(x => x.textContent === 'Sick call')), 'roll call: Out shows the reasons, Sick call is one');
  await pg.click(`[data-act=tset][data-id="${units.ta.Id}"]`); await pg.fill('#ts-outs', 'Leave, Sick call, CTO'); await pg.click('#ts-save'); await idle(); await pg.click('.acl [data-st=Out] >> nth=0');
  ok(JSON.parse(ta2.Settings).acct.outs.join() === 'Leave,Sick call,CTO' && await pg.$$eval('.ac-out option', o => o.some(x => x.textContent === 'CTO')), 'roll call: leads set their own reasons');

  // ----- 24-hour time -----
  await pg.click('[data-nav=schedule]'); await pg.click('[data-act=evNew]'); await pg.uncheck('#ev-all').catch(() => {});
  await pg.fill('#ev-t1', '730'); await pg.press('#ev-t1', 'Tab');
  ok(await pg.inputValue('#ev-t1') === '07:30' && await pg.getAttribute('#ev-t1', 'placeholder') === 'HHMM', 'time: typed as 24-hour (730 becomes 07:30)');
  await pg.click('#md-close').catch(() => {});

  // ----- TDY or deployed, back around a month, with snooze -----
  const AB = mock.lists.Ech_Absences.items, ash = people.ashby;
  await pg.click('[data-act=awayNew]'); await pg.selectOption('#aw-who', String(ash.Id)); await pg.selectOption('#aw-kind', 'Deployed');
  const ym = day(120).slice(0, 7); await pg.fill('#aw-back', ym); await pg.click('#aw-save'); await idle();
  const dep = AB.find(x => x.MemberId === ash.Id && x.Kind === 'Deployed' && /^Back around/.test(x.Note || ''));
  ok(dep && dep.EndDate.slice(0, 7) === ym, 'deployed: saved on the calendar, ending the month they are back around');
  dep.EndDate = day(3); dep.Modified = new Date().toISOString();
  await as(people.calloway.Email);
  ok(/Due back soon/.test(await pg.textContent('main').catch(() => '')), 'deployed: a week before, their lead is asked if they are back');
  await pg.click(`[data-awsnz="${dep.Id}"][data-days="30"]`); await idle();
  ok(dep.EndDate === day(33), 'deployed: 1 more month moves the return out');
  dep.EndDate = day(2); await as(people.calloway.Email); await pg.click(`[data-awback="${dep.Id}"]`); await idle();
  ok(!AB.includes(dep) || (dep.EndDate < day(0) && !/^Back around/.test(dep.Note)), 'deployed: Back now ends it, so they are on roll call again');
  ta2.Settings = keep2;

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
