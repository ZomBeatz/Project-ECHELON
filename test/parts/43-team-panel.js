// Tests: the Team panel rework. Six pages with Tasks and People holding their own small bar, Print snapshot,
// team rows that count the teams under them, Coverage that reads the Calendar and never ends a seat in one press,
// "Out today" only for a full day away, the task order list with a find box, Team settings in tabs, one word per person
// on Workload, admins on the Team tab, and Update from a roster (scoped to the lead's people, previewed, saved, undone).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- team-panel).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, seats, units, day } = h;
  const L = (n) => mock.lists[n].items, nid = (n) => L(n).reduce((a, x) => Math.max(a, x.Id), 0) + 1;

  // ----- Six pages along the top; Tasks and People open a small bar -----
  await as(people.morgan.Email); await pg.click('.e-nav [data-nav=status]'); await idle();
  const tabs = await pg.$$eval('.statseg [data-tab]', b => b.map(x => x.dataset.tab).join());
  ok(/^overview,tasks,workload,people(,team)?(,war)?$/.test(tabs), 'team panel: six pages along the top (' + tabs + ')');
  await tab('coverage'); ok(await pg.getAttribute('.statseg [data-tab=people]', 'aria-selected') === 'true' && !!(await pg.$('.subseg [data-nav=records]')) && !!(await pg.$('.subseg [data-nav=manpower]')), 'team panel: People holds Records, Manpower and Coverage');
  await tab('records');
  await tab('overview'); await pg.click('.statseg [data-tab=people]'); ok(await pg.getAttribute('.subseg [data-nav=records]', 'aria-selected') === 'true' || await pg.getAttribute('.subseg [data-nav=coverage]', 'aria-selected') === 'true', 'team panel: People opens the page you used last');
  await tab('board'); ok(/All open tasks/.test(await pg.textContent('main')) && !!(await pg.$('#bk-apply')) && !/Watch items \(RAG\)/.test(await pg.textContent('main')), 'team panel: Tasks > All open tasks keeps the bulk edit, and no longer repeats watch items or workload');
  await tab('overview'); ok(!!(await pg.$('#ov-watch #wi-add')) && !!(await pg.$('main [data-nav=snapshot]')), 'team panel: Overview has the watch items with Add, and Print snapshot');
  await pg.click('main [data-nav=snapshot]'); await idle(); ok(/Snapshot/.test(await pg.textContent('main')) && await pg.getAttribute('.statseg [data-tab=overview]', 'aria-selected') === 'true', 'team panel: Print snapshot opens Snapshot under Overview');

  // ----- Team rows count the teams under them -----
  const cc = { Id: nid('Ech_Units'), Title: 'Cable crew', ParentUnitId: units.tb.Id, SortOrder: 9 }; L('Ech_Units').push(cc);
  const cm = { Id: nid('Ech_Members'), Title: 'A1C Cabler', Email: 'cabler@us.af.mil', UnitId: cc.Id, TeamName: 'Cable crew', RoleLevel: 'Member' }; L('Ech_Members').push(cm);
  await as(people.morgan.Email); await tab('overview'); if (await pg.$('[data-depth=mine][aria-selected=false]')) await pg.click('[data-depth=mine]'); await idle();
  const tbRow = await pg.locator('.ov-teams tr', { hasText: 'Team B' }).first().textContent().catch(() => '');
  ok(/incl\. Cable crew/.test(tbRow) && !(await pg.locator('.ov-teams tr', { hasText: /^\s*Cable crew/ }).count()), 'numbers: at My level, Team B\'s row counts Cable crew under it and says so');

  // A team of our own for the rest, so names and seats are known whatever earlier parts changed.
  const pu = { Id: nid('Ech_Units'), Title: 'Panel Team', ParentUnitId: units.wc.Id, SortOrder: 10 }; L('Ech_Units').push(pu);
  const mk = (t, e, r) => { const m = { Id: nid('Ech_Members'), Title: t, Email: e, UnitId: pu.Id, TeamName: pu.Title, RoleLevel: r }; L('Ech_Members').push(m); return m; };
  const lead = mk('SSgt Panellead', 'panellead@us.af.mil', 'Supervisor'), amn = mk('A1C Panelamn', 'panelamn@us.af.mil', 'Member'), mate = mk('SrA Panelmate', 'panelmate@us.af.mil', 'Member');
  const pP = { Id: nid('Ech_Positions'), Title: 'Supervisor, Panel Team', UnitId: pu.Id, SeatType: 'Lead', IsLead: true }; L('Ech_Positions').push(pP);
  L('Ech_Assignments').push({ Id: nid('Ech_Assignments'), Title: 'Supervisor, Panel Team Primary', PositionId: pP.Id, PositionName: pP.Title, UnitId: pu.Id, MemberId: lead.Id, MemberName: lead.Title, AssignType: 'Primary', EndDate: '' });
  const ncoic = L('Ech_Members').find(m => m.Id === people.morgan.Id);

  // ----- Coverage: reads the Calendar, nobody picked by default, a Primary seat asks first -----
  L('Ech_Absences').push({ Id: nid('Ech_Absences'), Title: 'Leave: ' + lead.Title, MemberId: lead.Id, MemberName: lead.Title, Kind: 'Leave', StartDate: day(3), EndDate: day(6), StartTime: '', EndTime: '', AddedBy: lead.Title });
  await as(ncoic.Email); await tab('overview');
  ok(!!(await pg.$('#ov-covout')) && /Supervisor, Panel Team[\s\S]*nobody acting/.test(await pg.textContent('main')), 'coverage: Overview shows a seat whose holder is out with nobody acting');
  await tab('coverage');
  const row = () => pg.locator('#cov-out tr', { hasText: 'Supervisor, Panel Team' }).first().textContent().catch(() => '');
  ok(/SSgt Panellead[\s\S]*Nobody/.test(await row()), 'coverage: the holder-out list comes from the Calendar');
  ok(await pg.$eval('#cv-mem', s => s.value) === '' && await pg.$eval('#cv-add', b => b.disabled), 'coverage: nobody is picked until the lead picks, and the button waits');
  await pg.click(`[data-covit="${pP.Id}"]`); await idle();
  ok(await pg.$eval('#cv-pos', s => s.value) === String(pP.Id) && await pg.$eval('#cv-end', i => i.value) === day(6), 'coverage: Cover it fills in the seat and the last day out');
  ok(await pg.$eval('#cv-mem', s => (s.querySelector('optgroup') || {}).label || '') === 'Panel Team and the teams under it', "coverage: people from the seat's own team come first");
  await pg.selectOption('#cv-mem', String(mate.Id));
  ok(/Cover Supervisor, Panel Team with SrA Panelmate/.test(await pg.textContent('#cv-add')), 'coverage: the button names who and which seat');
  await pg.click('#cv-add'); await idle();
  ok(L('Ech_Assignments').some(a => a.PositionId === pP.Id && a.MemberId === mate.Id && a.AssignType === 'Acting' && a.EndDate === day(6)), 'coverage: Cover it saves the acting assignment');
  ok(/SrA Panelmate/.test(await row()) && !/Nobody/.test(await row()), 'coverage: the seat now shows who is acting');
  const pid = L('Ech_Assignments').find(a => a.PositionId === pP.Id && a.AssignType === 'Primary' && !a.EndDate).Id, primEnd = () => (L('Ech_Assignments').find(a => a.Id === pid) || {}).EndDate;
  pg.once('dialog', d => d.dismiss());
  await pg.click(`[data-act=endCover][data-id="${pid}"]`); await idle();
  ok(!primEnd(), 'coverage: taking someone out of a Primary seat asks first, and No keeps them');
  pg.once('dialog', d => d.accept());
  await pg.click(`[data-act=endCover][data-id="${pid}"]`); await idle();
  ok(!!primEnd() && !!(await pg.$('#ech-undo')), 'coverage: Yes takes them out, with Undo');
  if (await pg.$('#ech-undo')) { await pg.click('#ech-undo'); await idle(); }
  ok(!primEnd(), 'coverage: Undo puts them back in the seat');

  // ----- Out today only for a full day away -----
  L('Ech_Absences').push({ Id: nid('Ech_Absences'), Title: 'Appointment: ' + mate.Title, MemberId: mate.Id, MemberName: mate.Title, Kind: 'Appointment', StartDate: day(0), EndDate: day(0), StartTime: '07:00', EndTime: '09:00', AddedBy: mate.Title });
  await as(amn.Email); await tab('team');
  const mRow = await pg.locator('.tp-row', { hasText: 'SrA Panelmate' }).first().textContent().catch(() => '');
  ok(/Away 07:00 to 09:00/.test(mRow) && !/Out today/.test(mRow), 'my team: a two-hour appointment shows its hours, not Out today (' + mRow.replace(/\s+/g, ' ') + ')');
  ok(!/Beside the dashboard/.test(await pg.textContent('main')), 'my team: airmen no longer see the widget order list');

  // ----- Task order: a find box instead of every open task -----
  await as(people.morgan.Email); await tab('delegate'); await pg.click('[data-dview=prio]'); await idle();
  const rest = await pg.$$eval('.irow2', r => r.length), total = Number(((await pg.textContent('main')).match(/Everything else \((\d+)\)/) || [])[1] || 0);
  ok(total <= 25 ? rest === total : rest === 12 && !!(await pg.$('#pr-all')) && !!(await pg.$('#pr-q')), `priorities: a long task list shows 12 and a find box (${rest} of ${total})`);
  if (await pg.$('#pr-q')) { await pg.fill('#pr-q', 'zzz-nothing'); await pg.waitForTimeout(500); ok(/No open task matches/.test(await pg.textContent('main')), 'priorities: the find box filters the list'); await pg.fill('#pr-q', ''); await pg.waitForTimeout(400); }

  // ----- Team settings in tabs -----
  await as(lead.Email); await tab('overview'); await pg.click('#seg-tset'); await idle();
  ok(await pg.$$eval('.ts-pane', p => p.filter(x => !x.hidden).length) === 1 && await pg.isVisible('#ts-recap') && !(await pg.isVisible('#ts-acct')), 'team settings: one part shows at a time');
  await pg.click('[data-tspane=ts-h-roll]'); ok(await pg.isVisible('#ts-acct') && !(await pg.isVisible('#ts-recap')) && await pg.isVisible('#ts-save'), 'team settings: a tab shows its part, with Save in sight');
  await pg.click('#md-close'); await idle();

  // ----- Update from a roster -----
  await as(lead.Email); await tab('records');
  ok(!!(await pg.$('[data-act=tuOpen]')), 'roster update: Records has Update from a roster');
  await pg.click('[data-act=tuOpen]'); await idle();
  if (await pg.$('#tu-unit')) { await pg.selectOption('#tu-unit', String(pu.Id)); await idle(); }
  const prompt = await pg.$eval('#tu-prompt', e => e.value);
  ok(/ONLY THESE PEOPLE/.test(prompt) && prompt.includes(amn.Title) && prompt.includes(mate.Title) && !prompt.includes(ncoic.Title) && !prompt.includes(lead.Title + '\n'), "roster update: the prompt names only the lead's own people");
  ok(/PRIVACY RULES/.test(prompt) && !/"position"/.test(prompt), 'roster update: the prompt keeps the privacy rules, and position numbers are only for an NCOIC or admin');
  const acc = { Id: nid('Ech_Accounts'), Title: 'x', MemberId: mate.Id, MemberName: mate.Title, Account: 'SIPR', Status: 'Active', LastLogin: day(-3), UnitId: pu.Id }; L('Ech_Accounts').push(acc);
  const other = L('Ech_Members').find(m => m.Id === people.eberly.Id);
  const ans = { echelon: 1, people: [
    { name: amn.Title, deros: '2029-04-15' },
    { name: mate.Title, accounts: [{ account: 'SIPR', lastLogin: day(-40) }] },
    { name: other.Title, deros: '2029-01-01' },
    { name: 'SrA Nobodyhere', deros: '2029-01-01' } ] };
  await as(lead.Email); await tab('records'); await pg.click('[data-act=tuOpen]'); await idle(); if (await pg.$('#tu-unit')) { await pg.selectOption('#tu-unit', String(pu.Id)); await idle(); }
  await pg.fill('#tu-json', JSON.stringify(ans)); await pg.click('#tu-read'); await idle();
  const t = await pg.textContent('.modal');
  ok(/DEROS[\s\S]*2029/.test(t) && /Older than what Echelon has/.test(t), "roster update: the preview shows Echelon's value beside the product's");
  ok(t.includes(other.Title + ' (') && /Nobodyhere \(not found/.test(t), 'roster update: people outside the area or not found are skipped, with why');
  ok(await pg.$$eval('[data-tuo]', c => c.filter(x => !x.checked).length) === 1 && /Save 1 change/.test(await pg.textContent('#tu-save')), 'roster update: a change that goes backwards starts unticked');
  await pg.click('#tu-save'); await pg.waitForTimeout(1200);
  const amnM = () => L('Ech_Members').find(m => m.Id === amn.Id), accNow = () => L('Ech_Accounts').find(x => x.Id === acc.Id);
  ok(String(amnM().DEROS || '').slice(0, 10) === '2029-04-15' && String(accNow().LastLogin).slice(0, 10) === day(-3), 'roster update: Save writes the ticked change and leaves the unticked one');
  ok(!String(L('Ech_Members').find(m => m.Id === other.Id).DEROS || '').startsWith('2029-01'), 'roster update: nobody outside the area is changed');
  await tab('records'); ok(!!(await pg.$('#tu-undo')), 'roster update: Undo last roster update shows for 24 hours');
  pg.once('dialog', d => d.accept()); await pg.click('#tu-undo'); await pg.waitForTimeout(1200);
  ok(!String(amnM().DEROS || '').startsWith('2029'), 'roster update: Undo puts the old value back');
};
