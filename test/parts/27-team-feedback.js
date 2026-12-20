// Tests: team feedback from December 2026: gains imported as Incoming, upgrade training, AEFI balance, building alerts,
// ServiceNow ticket links and picking the Echelon admins.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- team-feedback).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, tab, units, M, SCHEMA, day, addTask, own } = h;
  for (const k of ['Ech_Training', 'Ech_Recalls', 'Ech_RecallReplies']) if (!mock.lists[k]) mock.lists[k] = { fields: ['Title', 'Id', ...SCHEMA[k]], items: [] };
  const byName = (n) => M().find(m => m.Title === n), live = () => M().filter(m => !m.DepartedOn);
  const cfg = () => JSON.parse((mock.lists.Ech_Settings.items[0] || {}).Config || '{}');

  // ----- 1. A gains list with no teams adds the people not on Echelon as Incoming, sorted to the section it names -----
  await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
  await pg.fill('#imp-json', JSON.stringify({ echelon: 1, people: [{ name: 'Amn Gains One', projected: true, arrives: day(20), team: units.tb.Title, afsc: '1d731' }, { name: 'A1C Gains Two', projected: true }, { name: people.ashby.Title }] }));
  await pg.click('#imp-read'); await pg.waitForTimeout(1500);
  const inc = await pg.$eval('#imp-inc', b => b.checked).catch(() => false), pv = await pg.textContent('.itree');
  ok(inc && pv.includes('Incoming: ' + units.tb.Title) && /Incoming: not placed yet/.test(pv), 'inbounds: a gains list offers to add new people as Incoming, under the section it names or not placed yet');
  await pg.click('#imp-go'); await pg.waitForTimeout(1500);
  const g1 = byName('Amn Gains One'), g2 = byName('A1C Gains Two');
  ok(g1 && Number(g1.UnitId) === Number(units.tb.Id) && g1.ArrivalDate === day(20) && g1.AFSC === '1D731', 'inbounds: a gain the list puts in Team B goes under Team B, with arrival date and AFSC');
  ok(g2 && Number(g2.UnitId) === 0 && String(g2.ArrivalDate || '') > day(0), 'inbounds: a gain with no section waits in Incoming, not placed yet, with a guessed arrival date');
  ok(M().filter(m => m.Title === people.ashby.Title).length === 1, 'inbounds: someone already on Echelon is not added again');
  await tab('org'); await pg.click('[data-act=orgTab][data-tab=people]');
  ok(/A1C Gains Two/.test(await pg.textContent('.oinc-pool').catch(() => '')), 'inbounds: the unplaced gain shows in the pool to drag to a section');

  // ----- 2. Upgrade training on Team > Records, and the supervisor's reminder on My queue -----
  // A plain member of Team A (no seat), so Team A's supervisor leads them directly.
  const seated = new Set(mock.lists.Ech_Assignments.items.filter(a => !a.EndDate).map(a => Number(a.MemberId)));
  const ash = live().find(m => Number(m.UnitId) === Number(units.ta.Id) && m.Email && !seated.has(Number(m.Id)) && !(m.ArrivalDate && m.ArrivalDate > day(0))) || people.ashby, TR = () => mock.lists.Ech_Training.items;
  await as(people.calloway.Email); await tab('records'); await pg.click('[data-rtab=training]');
  ok(/Upgrade training/.test(await pg.textContent('main')), 'training: Records has a Training tab');
  await pg.click(`[data-rectr="${ash.Id}"]`); await pg.selectOption('#rt-lvl', '5-level'); await pg.fill('#rt-start', day(-200));
  await pg.fill('#rt-cdc', '2'); await pg.fill('#rt-cdct', '4'); await pg.fill('#rt-tk', '10'); await pg.fill('#rt-tkt', '40'); await pg.fill('#rt-chk', day(-40)); await pg.click('#rt-save'); await idle();
  const tr = TR().find(x => Number(x.MemberId) === Number(ash.Id));
  ok(tr && tr.Level === '5-level' && tr.StartDate === day(-200) && Number(tr.CDCDone) === 2 && Number(tr.CDCTotal) === 4 && Number(tr.TasksTotal) === 40 && tr.CheckedOn === day(-40), 'training: a supervisor records level, start date, CDCs and core tasks');
  ok(/2 of 4/.test(await pg.textContent('table.rec-t')) && /over 30 days/.test(await pg.textContent('table.rec-t')), 'training: the table shows progress and flags a check older than 30 days');
  await pg.click('.e-nav [data-nav=queue]'); await idle();
  ok(/Upgrade training check due/.test(await pg.textContent('#tr-due').catch(() => '')) && (await pg.textContent('#tr-due').catch(() => '')).includes(ash.Title), 'training: the supervisor gets a reminder on My queue when a check is over 30 days old');
  await pg.click(`#tr-due [data-rectr="${ash.Id}"]`); await pg.click('#rt-save'); await idle();
  ok(TR().find(x => x.Id === tr.Id).CheckedOn === day(0) && !(await pg.$('#tr-due')), 'training: saving a check from the reminder clears it');
  await as(ash.Email); await pg.click('[data-nav=log]');
  ok(/Upgrade training/.test(await pg.textContent('#my-rec').catch(() => '')) && /CDCs 2 of 4/.test(await pg.textContent('#my-rec').catch(() => '')), 'training: people see their own training on My log');

  // ----- 3. AEFI codes on Manpower, and whether they are balanced -----
  const here = live().filter(m => [units.wc.Id, units.ta.Id, units.tb.Id].includes(Number(m.UnitId)) && !(m.ArrivalDate && m.ArrivalDate > day(0)));
  here.forEach((m, i) => { m.AEFI = i === 0 ? 'A2' : 'A1'; });
  await as(people.morgan.Email); await tab('manpower');
  ok(here.length < 5 || /Not balanced/.test(await pg.textContent('#mp-aefi').catch(() => '')), 'AEFI: Manpower says when the codes are not balanced');
  here.forEach((m, i) => { m.AEFI = i % 2 ? 'A1' : 'A2'; });
  await as(people.morgan.Email); await tab('manpower');
  const mp = await pg.textContent('#mp-aefi').catch(() => '');
  ok(/Balanced/.test(mp) && !/Not balanced/.test(mp) && /A1/.test(mp) && /A2/.test(mp), 'AEFI: Manpower counts people by code and says when they are balanced');

  // ----- 8. Work building on each person, and an alert for one building -----
  const teamA = live().filter(m => Number(m.UnitId) === Number(units.ta.Id) && !(m.ArrivalDate && m.ArrivalDate > day(0)));
  teamA.forEach(m => { m.Building = ''; }); const bA = teamA.filter(m => m.Email && m.Id !== people.calloway.Id); bA.slice(0, 2).forEach(m => { m.Building = '1234'; });
  const inB = teamA.filter(m => m.Building === '1234').length;
  await as(people.calloway.Email); await tab('acct'); await pg.click('[data-actab=recall]'); await pg.waitForSelector('#rc-start');
  await pg.selectOption('#rc-unit', String(units.ta.Id)); await idle();
  await pg.selectOption('#rc-bldg', '1234'); await idle();
  await pg.fill('#rc-title', 'Water main break in building 1234'); await pg.click('[data-rckind=Alert]'); await idle();
  if (!(await pg.inputValue('#rc-title'))) await pg.fill('#rc-title', 'Water main break in building 1234');
  await pg.click('#rc-ask'); await pg.waitForSelector('#rc-go');
  ok(new RegExp(`to ${inB} people in Team A, building 1234`).test(await pg.textContent('#rc-start')), 'building: an alert can go to one building, and the confirm says how many it reaches');
  await pg.click('#rc-go'); await idle();
  const rc = mock.lists.Ech_Recalls.items.slice().sort((a, b) => b.Id - a.Id)[0];
  ok(rc && rc.Building === '1234' && rc.Kind === 'Alert', 'building: the alert keeps the building');
  await as(bA[0].Email);
  const inBar = !!(await pg.$(`#rc-bar-${rc.Id}`));
  const other = teamA.find(m => m.Building !== '1234' && m.Id !== people.calloway.Id && m.Email);
  let outBar = false; if (other) { await as(other.Email); outBar = !!(await pg.$(`#rc-bar-${rc.Id}`)); }
  ok(inBar && !outBar, 'building: only people in that building get the red bar');
  rc.EndedAt = new Date().toISOString(); rc.EndedByName = 'test';
  teamA.forEach(m => { m.Building = ''; });

  // ----- 7. ServiceNow ticket numbers in a task open the ticket -----
  await as(people.morgan.Email); await tab('admin');
  await pg.fill('#snow-url', 'https://example.servicenowservices.com/'); await pg.click('#snow-save'); await idle();
  ok(cfg().snow === 'https://example.servicenowservices.com', 'ServiceNow: an admin sets the ServiceNow address');
  const st = addTask(Object.assign({ Title: 'Swap the printer for INC0012345', Details: 'See also RITM0054321' }, own(people.morgan)));
  await as(people.morgan.Email); await pg.click(`[data-act=openModal][data-id="${st.Id}"]`); await idle();
  ok(!!(await pg.$('a[href*="sysparm_search=INC0012345"]')) && !!(await pg.$('a[href*="sysparm_search=RITM0054321"]')), 'ServiceNow: ticket numbers in a task link to the ticket');
  await pg.click('#md-close').catch(() => {});

  // ----- 4. Picking the Echelon admins: only they get the Admin tab and admin tools -----
  await tab('admin');
  ok(/Nobody is picked yet/.test(await pg.textContent('#adm-card')), 'admins: until someone is picked, every site owner is an admin');
  await pg.click('#adm-me'); await idle();
  ok(JSON.stringify(cfg().admins) === JSON.stringify([people.morgan.Email.toLowerCase()]), 'admins: Make it just me leaves only you as an Echelon admin');
  mock.admins.add(people.calloway.Email);
  await as(people.calloway.Email);
  const calNoAdmin = !(await pg.$('#ech-admin')) && !(await pg.$('.e-nav [data-nav=admin]')) && !(await pg.$('.statseg [data-nav=admin]'));
  mock.admins.delete(people.calloway.Email);
  ok(calNoAdmin, 'admins: a site owner who is not picked does not get the Admin tab or admin tools');
  await as(people.morgan.Email); await tab('admin');
  await pg.selectOption('#adm-pick', people.fairbanks.Email.toLowerCase()); await pg.click('#adm-add'); await idle();
  ok((cfg().admins || []).includes(people.fairbanks.Email.toLowerCase()), 'admins: you can add someone on the roster as an admin');
  await as(people.fairbanks.Email);
  ok(!!(await pg.$('#ech-admin')), 'admins: someone picked gets the admin tools even if they are not a site owner');
  await as(people.morgan.Email); await tab('admin');
  await pg.click(`[data-admdel="${people.fairbanks.Email.toLowerCase()}"]`); await idle();
  pg.once('dialog', d => d.accept()); await pg.click(`[data-admdel="${people.morgan.Email.toLowerCase()}"]`); await idle();
  ok(!(cfg().admins || []).length && /Nobody is picked yet/.test(await pg.textContent('#adm-card')), 'admins: removing the last admin goes back to every site owner, after asking');
};
