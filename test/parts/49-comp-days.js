// Tests: comp days (Ech_CompDays). Leads add days earned, the person uses them as Comp day entries on the Calendar,
// the Comp days card and window show earned, used and left, and saving more than is left asks first.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- comp-days).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, day, M, search, SCHEMA } = h;
  if (!mock.lists.Ech_CompDays) mock.lists.Ech_CompDays = { fields: ['Title', 'Id', ...SCHEMA.Ech_CompDays], items: [] };
  const CD = () => mock.lists.Ech_CompDays.items, AB = () => mock.lists.Ech_Absences.items;
  const me = (k) => M().find(m => m.Email === people[k].Email);
  const ash = me('ashby');
  // Start clean for Ashby.
  mock.lists.Ech_CompDays.items = [];
  mock.lists.Ech_Absences.items = AB().filter(a => !(a.MemberId === ash.Id && a.Kind === 'Comp day'));
  // A Tuesday and the Wednesday after it, a few weeks out and clear of fixed holidays.
  const FIXED = ['01-01', '06-19', '07-04', '11-11', '12-24', '12-25', '12-31'];
  let n = 14; for (; n < 80; n++) { const d = new Date(); d.setDate(d.getDate() + n); if (d.getDay() === 2 && !FIXED.includes(day(n).slice(5)) && !FIXED.includes(day(n + 1).slice(5))) break; }
  const tue = day(n), wed = day(n + 1);
  const answer = (yes) => { const box = { msg: '' }; pg.removeAllListeners('dialog'); pg.once('dialog', async (d) => { box.msg = d.message(); if (yes) await d.accept(); else await d.dismiss(); }); return box; };
  const card = async () => (await pg.$('#cp-card')) ? (await pg.textContent('#cp-card')).replace(/\s+/g, ' ') : '';
  const tile = (txt, label) => { const m = txt.match(new RegExp(`(-?[\\d.]+)\\s*${label}`)); return m ? m[1] : null; };

  /* ===== A lead adds earned days ===== */
  await as(people.morgan.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  let c = await card();
  ok(/Comp days/.test(c) && /No comp days on record for your people/.test(c) && !!(await pg.$('#cp-card [data-act=cpAdd]')), 'comp days: a lead sees the Comp days card with Add earned');
  ok((await pg.textContent('.calcard .legend')).includes('Comp day'), 'comp days: Comp day is one of the calendar kinds');
  // Comp day replaces Pass: Pass is no longer offered, and an older Pass entry keeps its kind.
  const old = { Id: AB().reduce((x, y) => Math.max(x, y.Id), 0) + 1, Title: 'Pass: ' + ash.Title, MemberId: ash.Id, MemberName: ash.Title, Kind: 'Pass', StartDate: day(2), EndDate: day(2), StartTime: '', EndTime: '', Note: '', AddedBy: ash.Title };
  ok(!(await pg.textContent('.calcard .legend')).includes('Pass'), 'comp days: Pass is gone from the calendar kinds');
  await pg.click('[data-act=evNew]'); await pg.waitForSelector('#ev-kind');
  ok(!(await pg.$$eval('#ev-kind option', o => o.map(x => x.value))).includes('Pass'), 'comp days: Add no longer offers Pass'); await pg.click('#md-close');
  AB().push(old); await as(people.ashby.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('.calcard');
  await pg.click('[data-calview=list]'); await pg.click(`[data-ev="${old.Id}"]`); await pg.waitForSelector('#ev-save');
  ok((await pg.$eval('#ev-kind', x => x.value)) === 'Pass', 'comp days: an older Pass entry still opens as Pass');
  await pg.click('#ev-save'); await pg.waitForTimeout(800);
  ok((AB().find(a => a.Id === old.Id) || {}).Kind === 'Pass', 'comp days: saving an older Pass entry keeps it a Pass');
  mock.lists.Ech_Absences.items = AB().filter(a => a.Id !== old.Id);
  await as(people.morgan.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  await pg.click('#cp-card [data-act=cpAdd]'); await pg.waitForSelector('#cp-save');
  await pg.selectOption('#cp-who', String(ash.Id)); await pg.fill('#cp-on', day(-3)); await pg.fill('#cp-days', '2'); await pg.fill('#cp-why', 'Weekend exercise'); await pg.fill('#cp-by', day(90));
  await pg.click('#cp-save'); await pg.waitForTimeout(800);
  const g1 = CD().find(r => r.MemberId === ash.Id);
  ok(g1 && g1.Days === 2 && g1.EarnedOn === day(-3) && g1.UseBy === day(90) && g1.Reason === 'Weekend exercise' && g1.UnitId === ash.UnitId && /Morgan/.test(g1.AddedBy), 'comp days: Add earned saves who, when, how many, what for and use by');
  ok(!!(await pg.$('#cp-earned')) && tile((await pg.textContent('.modal')).replace(/\s+/g, ' '), 'Left') === '2', 'comp days: the window opens on their history with 2 left');
  // Bad input is refused.
  await pg.click('.modal [data-act=cpAdd]'); await pg.waitForSelector('#cp-save');
  await pg.fill('#cp-days', '0'); await pg.click('#cp-save'); await pg.waitForTimeout(300);
  ok(CD().length === 1, 'comp days: 0 days is not saved');
  // One more day whose use-by date has passed: it drops off.
  await pg.selectOption('#cp-who', String(ash.Id)); await pg.fill('#cp-on', day(-40)); await pg.fill('#cp-days', '1'); await pg.fill('#cp-why', 'Holiday desk'); await pg.fill('#cp-by', day(-1));
  await pg.click('#cp-save'); await pg.waitForTimeout(800);
  let t = (await pg.textContent('.modal')).replace(/\s+/g, ' ');
  ok(CD().length === 2 && tile(t, 'Left') === '2' && tile(t, 'Earned') === '3' && tile(t, 'Ran out') === '1' && /ran out/.test(t), 'comp days: earned days past their use-by date show as ran out, not left');
  await pg.click('#md-close'); await pg.waitForTimeout(300);
  c = await card();
  ok(c.includes(ash.Title) && !/No comp days on record/.test(c), 'comp days: the lead\'s card lists their person');

  /* ===== The person sees and uses them ===== */
  await as(people.ashby.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  c = await card();
  ok(tile(c, 'Left') === '2' && tile(c, 'Earned') === '3', 'comp days: the person sees what they have left');
  if (await pg.$('#cp-card [data-act=cpAdd]')) { await pg.click('#cp-card [data-act=cpAdd]'); await pg.waitForSelector('.modal');
    ok(!(await pg.$(`#cp-who option[value="${ash.Id}"]`)), 'comp days: a lead cannot add earned days for themselves'); await pg.click('#md-close'); }
  ok(c.includes(fmt(day(90))) || /to use by/.test(c), 'comp days: the card says when the next ones run out');
  await pg.click(`#cp-card [data-cpuse="${ash.Id}"]`); await pg.waitForSelector('#ev-save');
  ok((await pg.$eval('#ev-kind', s => s.value)) === 'Comp day' && (await pg.$eval('#ev-all', x => x.checked)), 'comp days: Use one opens the calendar form on Comp day, all day');
  await pg.fill('#ev-from', tue); await pg.fill('#ev-to', tue); await pg.click('#ev-save'); await pg.waitForTimeout(900);
  const u1 = AB().find(a => a.MemberId === ash.Id && a.Kind === 'Comp day');
  ok(u1 && u1.StartDate === tue && !u1.StartTime, 'comp days: the comp day is saved on the calendar');
  c = await card();
  ok(tile(c, 'Left') === '1' && tile(c, 'On the calendar') === '1', 'comp days: a comp day on the calendar comes off what is left');
  // Two more work days with one left: asks first. Cancel saves nothing.
  const two = async (yes) => { await pg.click('[data-act=evNew]'); await pg.waitForSelector('#ev-save'); await pg.selectOption('#ev-kind', 'Comp day'); if (!(await pg.$eval('#ev-all', x => x.checked))) await pg.click('#ev-all');
    await pg.fill('#ev-from', tue); await pg.fill('#ev-to', wed); const bx = answer(yes); await pg.click('#ev-save'); await pg.waitForTimeout(900); return bx.msg; };
  const before = AB().length;
  let msg = await two(false);
  ok(/You have 1 day of comp left, and this uses 2 days/.test(msg) && AB().length === before, 'comp days: using more than is left asks first, and Cancel saves nothing');
  if (await pg.$('#md-close')) await pg.click('#md-close');
  msg = await two(true);
  c = await card();
  ok(AB().length === before + 1 && tile(c, 'Left') === '-1' && !!(await pg.$('#cp-card .cp-neg')), 'comp days: saving anyway shows a negative balance');
  // Part of a day counts half (under 6 hours).
  const half = { Id: AB().reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: 'Comp day: ' + ash.Title, MemberId: ash.Id, MemberName: ash.Title, Kind: 'Comp day', StartDate: day(-1), EndDate: day(-1), StartTime: '08:00', EndTime: '11:00', Note: '', AddedBy: ash.Title };
  AB().push(half);
  mock.lists.Ech_CompDays.items.push({ Id: 99, Title: 'x', MemberId: ash.Id, MemberName: ash.Title, UnitId: ash.UnitId, EarnedOn: day(-2), Days: 3, Reason: 'Extra', UseBy: '', AddedBy: 'SSgt Morgan' });
  await as(people.ashby.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  c = await card();
  ok(tile(c, 'Left') === '2' && tile(c, 'Used') === '0.5' && tile(c, 'Ran out') === '0.5', 'comp days: a comp day with times under 6 hours counts half a day, taken from the days that run out first');
  await pg.click(`#cp-card [data-cpwho="${ash.Id}"]`); await pg.waitForSelector('#cp-used');
  ok((await pg.$$('#cp-used .cl-it')).length === 3 && (await pg.$$('[data-cpdel]')).length === 0, 'comp days: history lists each comp day used, and the person cannot remove earned days');
  await pg.click('#md-close');

  /* ===== Who sees whose ===== */
  await as(people.calloway.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  ok((await card()).includes(ash.Title), 'comp days: their supervisor sees them');
  await as(people.fairbanks.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  ok(!(await card()).includes(ash.Title), 'comp days: another team\'s supervisor does not');
  const nm = { Id: M().reduce((x, m) => Math.max(x, m.Id), 0) + 1, Title: 'Amn Newcomb', Email: 'newcomb@us.af.mil', UnitId: me('fairbanks').UnitId, TeamName: me('fairbanks').TeamName, RoleLevel: 'Member' };
  M().push(nm);
  await as(nm.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('.calcard');
  ok(!(await pg.$('#cp-card')), 'comp days: someone with none and nobody under them gets no card');

  mock.lists.Ech_Members.items = M().filter(m => m.Id !== nm.Id);
  /* ===== A lead removes a wrong entry ===== */
  await as(people.morgan.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  await pg.click(`#cp-card [data-cpwho="${ash.Id}"]`); await pg.waitForSelector('#cp-earned');
  answer(true); await pg.click('[data-cpdel="99"]'); await pg.waitForTimeout(900);
  ok(!CD().some(r => r.Id === 99) && tile((await pg.textContent('.modal')).replace(/\s+/g, ' '), 'Left') === '-1', 'comp days: a lead removes a wrong entry and the balance follows');
  await pg.click('#md-close');

  /* ===== Search and the list checker ===== */
  const s = await search('comp days');
  ok(/Comp days/.test(s), 'comp days: search finds the guide article');
  const keep = mock.lists.Ech_CompDays; delete mock.lists.Ech_CompDays;
  await as(people.morgan.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('#cp-card');
  ok(/Ech_CompDays list is not on this site yet/.test(await card()), 'comp days: with no list, an admin is told to run the list checker');
  await as(people.ashby.Email); await pg.click('[data-nav=schedule]'); await pg.waitForSelector('.calcard');
  ok(!(await pg.$('#cp-card')), 'comp days: with no list, others see no card');
  mock.lists.Ech_CompDays = keep;
  pg.removeAllListeners('dialog');
  function fmt(d) { return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); }
};
