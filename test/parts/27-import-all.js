// Tests: one import for everything. Several GenAI answers at once, records (duties, accounts, feedback, training, other info),
// inbounds placed by section, re-import without duplicates, What to import boxes, and accounts down to one person.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- import-all).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, units, day } = h;
  const LI = (n) => mock.lists[n].items, M = () => LI('Ech_Members');
  const ashE = people.ashby.Email;
  const roster = { echelon: 1, teams: [{ name: 'Import All Team', seats: [], teams: [], people: [{ name: 'SrA Rec Person', email: 'rec.person@us.af.mil' }, { name: 'Amn Coming Soon', projected: true, arrives: day(30) }] }] };
  const recs = (sipr, jw) => ({ echelon: 1, people: [
    { name: 'SrA Rec Person', duties: [{ duty: 'Unit Security Manager', start: day(-30), letter: 'yes' }], accounts: [{ account: 'SIPR', status: sipr, expires: day(200) }, { account: 'JWICS', status: jw }],
      feedback: [{ kind: 'initial', date: day(-20) }], training: [{ level: '5', start: day(-100), cdcDone: 2, cdcTotal: 4 }], other: { 'Security clearance': 'Secret' } },
    { name: 'A1C Ashby', email: ashE, duties: ['Fitness Monitor'] }] });
  const paste = async (blocks) => { await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
    await pg.fill('#imp-json', blocks.map(b => 'Answer:\n```json\n' + JSON.stringify(b) + '\n```').join('\n\n')); await pg.click('#imp-read'); await pg.waitForTimeout(1500); };
  const go = async () => { if (await pg.$('#imp-parent')) await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(2000); };
  await paste([roster, recs('active', 'pending')]);
  const pv = await pg.textContent('main');
  ok(/from 2 answers/.test(pv) && /Additional duties/.test(pv) && /1 duty/.test(pv), 'import all: two answers at once, with What to import boxes and records shown per person');
  await go();
  const rp = M().find(m => m.Email === 'rec.person@us.af.mil'), team = LI('Ech_Units').find(u => u.Title === 'Import All Team');
  ok(rp && LI('Ech_Duties').some(d => d.MemberId === rp.Id && d.Duty === 'Unit Security Manager' && d.Letter === true && d.StartDate === day(-30)), 'import all: additional duty saved with start date and letter');
  ok(LI('Ech_Accounts').some(a => a.MemberId === rp.Id && a.Account === 'SIPR' && a.Status === 'Active' && a.Expires === day(200)) && LI('Ech_Accounts').some(a => a.MemberId === rp.Id && a.Account === 'JWICS' && a.Status === 'Pending'), 'import all: account statuses saved, words like "active" read as Active');
  ok(LI('Ech_PerfFeedback').some(f => f.MemberId === rp.Id && f.Kind === 'Initial' && f.DoneOn === day(-20)) && LI('Ech_Training').some(t => t.MemberId === rp.Id && t.Level === '5-level' && t.CDCDone === 2 && t.CDCTotal === 4), 'import all: feedback date and upgrade training saved');
  ok(/Secret/.test(rp.OtherInfo || ''), 'import all: other info kept on the person');
  const ashM = M().find(m => m.Email === ashE);
  ok(LI('Ech_Duties').some(d => d.MemberId === ashM.Id && d.Duty === 'Fitness Monitor'), 'import all: records for someone already on Echelon');
  const cs = M().find(m => m.Title === 'Amn Coming Soon');
  ok(cs && cs.UnitId === team.Id && cs.ArrivalDate === day(30), 'import all: a projected inbound gets a spot in the section they are expected in');
  const counts = () => ['Ech_Duties', 'Ech_Accounts', 'Ech_PerfFeedback', 'Ech_Training'].map(n => LI(n).length).join(',');
  const before = counts();
  await paste([recs('expired', 'pending')]); await go();
  ok(counts() === before && LI('Ech_Accounts').some(a => a.MemberId === rp.Id && a.Account === 'SIPR' && a.Status === 'Expired'), 'import all: importing again updates and never makes duplicates');
  await paste([recs('expired', 'active')]); await pg.uncheck('[data-iwhat=accounts]'); await go();
  ok(LI('Ech_Accounts').some(a => a.MemberId === rp.Id && a.Account === 'JWICS' && a.Status === 'Pending'), 'import all: unticking Accounts under What to import leaves accounts alone');
  // ----- Accounts down to one person -----
  await tab('records'); await pg.waitForTimeout(400);
  if (await pg.$('#rec-scope')) await pg.selectOption('#rec-scope', String(units.wc.Id)).catch(() => {});
  await pg.click(`[data-recacc="${rp.Id}"][data-acc=""]`); await pg.fill('#ra-name', 'SharePoint admin'); await pg.selectOption('#ra-st', 'Active'); await pg.click('#ra-save'); await idle();
  ok(LI('Ech_Accounts').some(a => a.MemberId === rp.Id && a.Account === 'SharePoint admin' && a.Status === 'Active') && /SharePoint admin/.test(await pg.textContent('table.rec-t thead')), 'accounts: track another account just for one person');
  await pg.click(`[data-recacc="${rp.Id}"][data-acc="SharePoint admin"]`); pg.once('dialog', d => d.accept()); await pg.click('#ra-del'); await idle();
  ok(!LI('Ech_Accounts').some(a => a.MemberId === rp.Id && a.Account === 'SharePoint admin'), 'accounts: stop tracking an account for that person');
  await tab('org'); await pg.click(`[data-act=person][data-id="${rp.Id}"]`);
  ok(/Security clearance: Secret/.test(await pg.inputValue('#pm-other')), 'other info shows in Edit person');
};
