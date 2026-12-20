// Tests: Calendar, accountability, moving people, guards.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- calendar).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // Set up by earlier parts
  const tcU = U().find(u => u.Title === 'Team C'), tessaM = M().find(m => m.Email === 'tessa.lindqvist@us.af.mil'), mateoM = M().find(m => m.Email === 'mateo.okafor.12@us.af.mil');
  // ----- Calendar -----
  const lday = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  await as(tessaM.Email); await pg.click('[data-nav=schedule]');
  ok(await pg.$$eval('.tg-ch', x => x.length) === 5, 'calendar: opens on the work week, Monday to Friday');
  await pg.click('main [data-act=evNew]'); await pg.selectOption('#ev-kind', 'Leave'); await pg.check('#ev-all'); await pg.fill('#ev-from', lday(1)); await pg.fill('#ev-to', lday(3)); await pg.click('#ev-save'); await idle();
  const AB = () => mock.lists.Ech_Absences.items;
  ok(AB().some(a => a.MemberId === tessaM.Id && a.Kind === 'Leave' && a.StartDate === lday(1) && a.EndDate === lday(3) && !a.StartTime), 'calendar: a person adds their own leave');
  await pg.click('main [data-act=evNew]'); await pg.fill('#ev-note', 'Dentist'); await pg.fill('#ev-from', lday(0)); await pg.fill('#ev-t1', '13:00'); await pg.fill('#ev-t2', '14:00'); await pg.click('#ev-save'); await idle();
  ok(AB().some(a => a.MemberId === tessaM.Id && a.Kind === 'Appointment' && a.StartTime === '13:00' && a.Note === 'Dentist'), 'calendar: add a timed appointment');
  await pg.click('[data-calview=day]');
  ok(/Dentist/.test(await pg.textContent('.tg-body')) && await pg.$$eval('.tg-ch', x => x.length) === 1, 'calendar: day view shows it on the time grid');
  await pg.click('[data-cal=next]');
  ok(/Leave/.test(await pg.textContent('.tg-all')), 'calendar: next day shows the leave as all day');
  await pg.click('[data-calview=list]');
  ok(/Dentist/.test(await pg.textContent('.clist')) && /Leave/.test(await pg.textContent('.clist')), 'calendar: list view shows what is coming up');
  await pg.click('[data-act=calOutlook]');
  const icsDl = pg.waitForEvent('download'); await pg.click('#ics-out'); const ics = await (await icsDl).createReadStream().then(r => new Promise(res => { let t = ''; r.on('data', c => t += c); r.on('end', () => res(t)); }));
  ok(/BEGIN:VCALENDAR/.test(ics) && /SUMMARY:Dentist/.test(ics) && /DTSTART;VALUE=DATE:/.test(ics) && /BUSYSTATUS:OOF/.test(ics), 'Outlook: download my entries as .ics, leave marked Out of office');
  const icsIn = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:a1', `DTSTART:${lday(2).replace(/-/g, '')}T090000`, `DTEND:${lday(2).replace(/-/g, '')}T093000`, 'SUMMARY:Secret staff meeting', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:r1', `DTSTART:${lday(0).replace(/-/g, '')}T150000`, `DTEND:${lday(0).replace(/-/g, '')}T153000`, 'RRULE:FREQ=WEEKLY;COUNT=3', 'SUMMARY:Standup', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:f1', `DTSTART:${lday(1).replace(/-/g, '')}T120000`, 'TRANSP:TRANSPARENT', 'SUMMARY:Lunch', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  await pg.setInputFiles('#ics-file', { name: 'cal.ics', mimeType: 'text/calendar', buffer: Buffer.from(icsIn) }); await pg.waitForSelector('#ics-go');
  ok(/Found 4 events/.test(await pg.textContent('.modal')), 'Outlook: reads the file, repeats expanded, free time skipped');
  await pg.click('#ics-go'); await idle();
  const fromO = AB().filter(a => a.MemberId === tessaM.Id && a.Kind === 'Busy');
  ok(fromO.length === 4 && fromO.every(a => !a.Note) && fromO.some(a => a.StartTime === '09:00' && a.EndTime === '09:30'), 'Outlook: brought in as Busy, titles kept private by default');
  await pg.click('[data-act=calOutlook]'); await pg.setInputFiles('#ics-file', { name: 'cal.ics', mimeType: 'text/calendar', buffer: Buffer.from(icsIn) }); await pg.waitForSelector('#ics-go');
  ok(await pg.isDisabled('#ics-go') && /already here/.test(await pg.textContent('.modal')), 'Outlook: bringing the same file in twice adds nothing');
  await pg.click('#md-close');
  await as(tessaM.Email);
  ok(/Dentist/.test(await pg.textContent('.myday')), 'queue: my calendar shows today\'s appointment');
  await pg.click('[data-qday="1"]');
  ok(/Tomorrow/.test(await pg.textContent('.myday')) && /Leave/.test(await pg.textContent('.myday')), 'queue: step to the next day');
  ok(/Leave/.test(await pg.textContent('main')), 'calendar: their queue reminds them leave is coming');
  await as(people.brandt.Email); await pg.click('[data-nav=schedule]');
  await pg.click('main [data-act=evNew]'); await pg.selectOption('#ev-who', String(mateoM.Id)); await pg.selectOption('#ev-kind', 'Quarters'); await pg.check('#ev-all'); const wd = [1, 0, 0, 0, 0, 0, 2][new Date().getDay()]; await pg.fill('#ev-from', lday(0)); await pg.fill('#ev-to', lday(wd)); await pg.click('#ev-save'); await idle();
  ok(AB().some(a => a.MemberId === mateoM.Id && a.Kind === 'Quarters' && a.AddedBy), 'calendar: a lead adds for their people');
  await pg.click('[data-calteam="1"]');
  const wk = await pg.textContent('.wk-team');
  ok(/Mateo Okafor/.test(wk) && /Tessa/.test(wk) && /Available/.test(wk), 'calendar: team work week shows who is out each day');
  await pg.click('[data-calview=day]'); await pg.click('[data-cal=today]');
  ok(/Mateo Okafor: Quarters/.test(await pg.textContent('.cal-team')) && !/Dentist/.test(await pg.textContent('.cal-team')), 'calendar: team day view, appointment titles stay with the person');
  await tab('delegate');
  ok(/Quarters/.test(await pg.textContent(`.prow:has-text("Mateo Okafor")`)), 'schedule: Team tasks shows who is out');
  // ----- Accountability -----
  await pg.click('[data-nav=acct]');
  ok(/not turned on/.test(await pg.textContent('main')), 'accountability: off until a lead turns it on');
  await pg.click(`[data-act=tset][data-id="${tcU.Id}"]`); await pg.check('#ts-acct'); await pg.selectOption('#ts-late', 'both'); await pg.click('#ts-save'); await idle();
  ok(JSON.parse(tcU.Settings).acct.on === true && JSON.parse(tcU.Settings).recapDay === new Date().getDay(), 'accountability: turned on at the team level (recap day kept)');
  ok(/Already out from their schedule[\s\S]*Mateo Okafor[\s\S]*from their schedule/.test(await pg.textContent('.ac-early')), 'accountability: people already out from their schedule are filled in, in their own group');
  await pg.click(`[data-acst="${tessaM.Id}"][data-st=Late]`); await pg.fill(`.ac-time[data-mid="${tessaM.Id}"]`, '07:45'); await pg.click('#ac-allp');
  const tasksBefore = T().length;
  await pg.click('#ac-save'); await pg.waitForTimeout(1200);
  const AC = () => mock.lists.Ech_Accountability.items;
  ok(AC().length === 3 && AC().some(r => r.MemberId === tessaM.Id && r.Status === 'Late' && r.ArrivedAt === '07:45') && AC().some(r => r.MemberId === mateoM.Id && r.Status === 'Quarters') && AC().some(r => r.MemberId === people.brandt.Id && r.Status === 'Present'), 'accountability: saved for everyone');
  ok(T().length === tasksBefore + 2 && T().some(t => t.OwnerMemberId === tessaM.Id && /Late to accountability/.test(t.Title)) && T().some(t => t.OwnerMemberId === people.brandt.Id && /Follow up: TSgt Tessa Lindqvist late/.test(t.Title)) && AC().find(r => r.MemberId === tessaM.Id).LateTaskId, 'accountability: late sends a task to the person and the supervisor');
  await pg.click('#ac-save'); await idle();
  ok(T().length === tasksBefore + 2, 'accountability: saving again does not send the tasks twice');
  await pg.click('[data-actab=trends]');
  const tr = await pg.textContent('main');
  ok(/Days with roll call/.test(tr) && /Manpower forecast/.test(tr) && /Late most often[\s\S]*Tessa Lindqvist/.test(tr) && /Quarters 1/.test(tr), 'accountability: trends and forecast');
  // ----- Move to another team -----
  const luisOpen = addTask(Object.assign({ Title: 'Mateo open job', DelegatedById: people.brandt.Id, DelegatedByName: people.brandt.Title }, own(mateoM)));
  const luisCopy = T().find(t => t.Title === 'Pass me down' && t.OwnerMemberId === mateoM.Id); luisCopy.Status = 'Done'; luisCopy.CompletedAt = new Date().toISOString();
  const taU = U().find(u => u.Title === 'Team A');
  await as(people.morgan.Email); await tab('delegate'); await pg.click(`[data-prow="${mateoM.Id}"] >> nth=0`);
  await pg.click(`[data-act=moveP][data-id="${mateoM.Id}"]`); await pg.selectOption('#mv-unit', String(taU.Id)); await pg.check('[name=mv-tasks][value=back]'); await pg.click('#mv-go'); await pg.waitForTimeout(1200);
  ok(mateoM.UnitId === taU.Id && mateoM.TeamName === 'Team A', 'move: person is on the new team');
  ok(luisOpen.OwnerMemberId === people.brandt.Id && luisCopy.OwnerMemberId === mateoM.Id, 'move: open work goes back to who delegated it, finished work stays theirs');
  await as(people.brandt.Email); await pg.click('[data-nav=log]');
  ok(/Led A1C Mateo Okafor to complete Pass me down/.test(await pg.textContent('main')), 'move: the old lead keeps credit for work they led');

  // ----- Guards -----
  await as('nobody@us.af.mil');
  const stranger = await pg.textContent('#ech');
  ok(/not on the Echelon roster/.test(stranger) && /nobody@us\.af\.mil/.test(stranger) && !(await pg.$('[data-nav]')), 'someone not on the roster is stopped and shown their email');
  const roster = mock.lists.Ech_Members.items; mock.lists.Ech_Members.items = [];
  await as('first@us.af.mil');
  ok(/NCOIC/.test(await pg.textContent('.e-who')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 8, 'empty roster: first person in gets NCOIC to set it up');
  mock.lists.Ech_Members.items = roster;
};
