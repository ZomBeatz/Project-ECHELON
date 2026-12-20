// Tests: who gets a team task (by type, person by person), roll call options (leave out, last name, named takers), linked calendars.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- audience).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, units, M, T } = h;
  if (!mock.lists.Ech_Members.fields.includes('MemberType')) mock.lists.Ech_Members.fields.push('MemberType');
  const teamA = () => M().filter(m => !m.DepartedOn && Number(m.UnitId) === Number(units.ta.Id));
  const civ = teamA().find(m => m.Id !== people.calloway.Id), keepType = civ.MemberType;
  civ.MemberType = 'Civilian';

  // ----- Team task: leave out a type, then one person -----
  await as(people.morgan.Email); await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=Mass]');
  await pg.selectOption('#nt-team', 'Team A'); await idle();
  const n = teamA().length;
  ok(new RegExp(`${n} of ${n} people`).test(await pg.textContent('#nt-aud')) && !!(await pg.$('#nt-aud [data-audtype="Civilian"]')), 'who gets it: the team is picked with a box for each type');
  await pg.uncheck('#nt-aud [data-audtype="Civilian"]');
  ok(new RegExp(`${n - 1} of ${n} people`).test(await pg.textContent('#nt-aud')), 'who gets it: unticking Civilian leaves civilians out');
  await pg.click('#nt-aud summary');
  const other = teamA().find(m => m.Id !== civ.Id);
  await pg.uncheck(`#nt-aud [data-audp="${other.Id}"]`);
  await pg.fill('#nt-title', 'Audience check'); await pg.click('#nt-save'); await idle();
  const got = T().filter(t => t.Title === 'Audience check').map(t => Number(t.OwnerMemberId));
  ok(got.length === n - 2 && !got.includes(Number(civ.Id)) && !got.includes(Number(other.Id)), 'who gets it: only the people still ticked get the task');
  mock.lists.Ech_Tasks.items = T().filter(t => t.Title !== 'Audience check');
  await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=List]'); await pg.selectOption('#nc-team', 'Team A'); await idle(); await pg.click('#nc-aud summary'); await pg.click('[data-audall="nc"][data-on="0"]');
  await pg.fill('#nc-title', 'Nobody list'); await pg.fill('#nc-items', 'One'); await pg.click('#nc-save'); await idle();
  ok(/Pick at least one person/.test(await pg.textContent('body')) && !mock.lists.Ech_Checklists.items.some(c => c.Title === 'Nobody list'), 'who gets it: None stops a checklist going to nobody');

  // ----- Roll call: leave out civilians and one person, sort by last name, and a named taker -----
  const ta = mock.lists.Ech_Units.items.find(u => u.Id === units.ta.Id), keepSet = ta.Settings;
  ta.Settings = JSON.stringify(Object.assign(JSON.parse(ta.Settings || '{}'), { acct: { on: true, mode: 'day', lateTo: 'none' } }));
  const taker = M().find(m => !m.DepartedOn && Number(m.UnitId) === Number(units.tb.Id) && m.RoleLevel === 'Member') || people.eberly;
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]'); await pg.selectOption('#ac-unit', String(units.ta.Id)); await pg.click(`[data-act=tset][data-id="${units.ta.Id}"]`);
  await pg.check('.ts-skipt[value="Civilian"]'); await pg.selectOption('#ts-sort', 'last');
  await pg.click('summary:has-text("Others who can take roll call")'); await pg.check(`.ts-taker[value="${taker.Id}"]`);
  await pg.click('#ts-save'); await idle();
  const a = JSON.parse(ta.Settings).acct;
  ok(a.skipTypes.includes('Civilian') && a.sort === 'last' && a.takers.includes(Number(taker.Id)), 'roll call: team settings save left-out types, sort and takers');
  await pg.selectOption('#ac-unit', String(units.ta.Id)).catch(() => {}); await idle();
  const rc = await pg.textContent('main'), ppl = teamA().filter(m => m.Id !== civ.Id);
  ok(!rc.includes(civ.Title) && ppl.every(m => rc.includes(m.Title)), 'roll call: civilians are left out');
  const pos = ppl.map(m => ({ t: m.Title, i: rc.indexOf(m.Title), l: m.Title.split(' ').pop().toLowerCase() })).sort((x, y) => x.i - y.i);
  ok(pos.every((p, i) => !i || pos[i - 1].l <= p.l), 'roll call: sorted by last name');
  await as(taker.Email);
  ok(!!(await pg.$('.e-nav [data-nav=acct], .statseg [data-nav=acct]')) || !!(await pg.$('[data-nav=status]')), 'roll call: a named taker reaches Accountability');
  await pg.click('[data-nav=acct]').catch(async () => { await pg.click('[data-nav=status]'); await pg.click('[data-nav=acct]'); }); await pg.click('[data-actab=take]').catch(() => {}); await idle();
  if (await pg.$('#ac-unit')) await pg.selectOption('#ac-unit', String(units.ta.Id)).catch(() => {});
  ok(!!(await pg.$('#ac-save')) && !(await pg.$(`[data-act=tset][data-id="${units.ta.Id}"]`)), 'roll call: a named taker can take it but not change the settings');

  // ----- Linked calendar: an org box .ics, appointments land on the right person -----
  const d = new Date(), ymd = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`;
  const byMail = ppl[0], byName = ppl.find(m => m.Id !== byMail.Id) || ppl[0], ln = byName.Title.split(' ').pop();
  mock.ics = ['BEGIN:VCALENDAR', 'VERSION:2.0',
    'BEGIN:VEVENT', 'UID:a1', `DTSTART:${ymd(d)}T090000`, `DTEND:${ymd(d)}T093000`, 'SUMMARY:Dental cleaning', `ATTENDEE;CN=X:mailto:${byMail.Email}`, 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a2', `DTSTART:${ymd(d)}T130000`, `DTEND:${ymd(d)}T140000`, `SUMMARY:Finance appt - ${ln}`, 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a3', `DTSTART:${ymd(d)}T150000`, `DTEND:${ymd(d)}T160000`, 'SUMMARY:Somebody Unknown', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]'); await pg.selectOption('#ac-unit', String(units.ta.Id)); await pg.click(`[data-act=tset][data-id="${units.ta.Id}"]`);
  await pg.fill('#ts-caln-0', 'Org box'); await pg.fill('#ts-calu-0', 'https://x.sharepoint.com/teams/Demo/Shared%20Documents/orgbox.ics');
  await pg.click('#ts-caltest'); await pg.waitForFunction(() => /matched|could not/.test(document.querySelector('#ts-calres').textContent));
  ok(/3 appointments.*2 matched to 2 people.*Not matched/.test(await pg.textContent('#ts-calres')), 'linked calendar: Check the links says what it found and who it matched');
  await pg.click('#ts-save'); await idle();
  ok(JSON.parse(ta.Settings).cal[0].url.endsWith('orgbox.ics'), 'linked calendar: the link saves with the team');
  await as(byMail.Email); await pg.waitForTimeout(800);
  const q = await pg.textContent('.myday').catch(() => '');
  ok(/Appointment/.test(q) && !/Dental/.test(q), 'linked calendar: the appointment shows on that person\'s calendar, title hidden');
  const ext = await pg.evaluate(() => 1);
  ok(ext === 1 && !mock.lists.Ech_Absences.items.some(x => x.Source === 'Org box'), 'linked calendar: nothing is written to Ech_Absences');

  ta.Settings = keepSet; civ.MemberType = keepType; mock.ics = null;
  await as(people.morgan.Email);
};
