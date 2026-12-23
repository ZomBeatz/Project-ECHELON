// Tests: the second batch of team feedback (v0.0.59): update by hand, hiding the lists from everyone else, team names in the GenAI prompt,
// position numbers, sorting names, supervisors' own records, header colors, removing and deleting account columns, civilians and feedback,
// feedback cells and a new supervisor, roll call order, and the two-line subtask boxes.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- team-feedback-2).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, day, idle, units, SCHEMA } = h;
  const U = () => mock.lists.Ech_Units.items, M = () => mock.lists.Ech_Members.items;
  const me = people.morgan.Email;
  const cfgOf = (id) => { try { return JSON.parse((U().find(u => u.Id === id) || {}).Settings || '{}') || {}; } catch (e) { return {}; } };
  const setCfg = (id, patch) => { const u = U().find(x => x.Id === id); u.Settings = JSON.stringify(Object.assign(cfgOf(id), patch)); };
  const answer = (yes) => { const box = { msg: '' }; pg.removeAllListeners('dialog'); pg.once('dialog', async (d) => { box.msg = d.message(); if (yes) await d.accept(); else await d.dismiss(); }); return box; };
  for (const k of ['Ech_Accounts', 'Ech_PerfFeedback']) if (!mock.lists[k]) mock.lists[k] = { fields: ['Title', 'Id', ...SCHEMA[k]], items: [] };
  ['SupervisorId', 'SupervisorName'].forEach(f => { if (!mock.lists.Ech_PerfFeedback.fields.includes(f)) mock.lists.Ech_PerfFeedback.fields.push(f); });
  if (!mock.lists.Ech_Members.fields.includes('PositionNum')) mock.lists.Ech_Members.fields.push('PositionNum');

  /* ===== 1. Update by hand ===== */
  await as(me); await tab('admin'); await pg.waitForSelector('#upd-card');
  const hand = await pg.$$eval('#upd-hand a', a => a.map(x => x.getAttribute('href')));
  const nParts = h.registry.filter(x => /^Echelon-Part-\d+$/.test(x.Title)).length;
  ok(nParts > 1 && hand.length === nParts + 3 && /\/Lists\/AppRegistry\/AllItems\.aspx$/.test(hand[0]) && /download\/echelon-part-1\.txt$/.test(hand[1]) && new RegExp(`download/echelon-part-${nParts}\\.txt$`).test(hand[nParts])
    && /download\/echelon\.html\.txt$/.test(hand[nParts + 1]) && /download\/echelon-lists\.html\.txt$/.test(hand[nParts + 2]) && !!(await pg.$('#upd-h-all')),
    'update by hand: links to the AppRegistry list, each piece of Echelon, the starter and the list checker, with Open them all');

  /* ===== 2. Only Echelon people can read the lists ===== */
  const MEMBERS = 5, VISITORS = 4, READ = 1073741822, CONTRIB = 1073741823;
  const RD = { [READ]: { Id: READ, Name: 'Read', RoleTypeKind: 2 }, [CONTRIB]: { Id: CONTRIB, Name: 'Contribute', RoleTypeKind: 3 } };
  const g = mock.groups['Echelon Users'];
  const tl = mock.lists.Ech_Training || mock.lists.Ech_Duties;
  const tlName = Object.keys(mock.lists).find(k => mock.lists[k] === tl);
  const names = (arr) => (arr || []).filter(a => a.RoleDefinitionBindings.some(r => r.RoleTypeKind !== 1)).map(a => a.PrincipalId);
  tl.unique = true; tl.ra = (tl.ra || []).filter(a => ![MEMBERS, VISITORS].includes(a.PrincipalId))
    .concat([{ PrincipalId: MEMBERS, Member: { Id: MEMBERS, Title: 'Demo Site Members', PrincipalType: 8 }, RoleDefinitionBindings: [RD[READ]] }, { PrincipalId: VISITORS, Member: { Id: VISITORS, Title: 'Demo Site Visitors', PrincipalType: 8 }, RoleDefinitionBindings: [RD[READ]] }]);
  await pg.click('#acc-re'); await pg.waitForSelector('#acc-re');
  let ac = await pg.textContent('#acc-card');
  ok(/Only Echelon people can read the lists\s*Others can read \d+/.test(ac) && /Demo Site Members[\w ,]* can read names, records and tasks in Ech_\w+/.test(ac) && /Demo Site Visitors/.test(ac) && !!(await pg.$('#acc-hide')), 'hide the lists: Who can open Echelon names the lists others can still read');
  let bx = answer(true); await pg.click('#acc-hide'); await pg.waitForTimeout(1500); await pg.waitForSelector('#acc-re');
  const left = names(tl.ra);
  ok(/Hide .*Demo Site Members/.test(bx.msg) && !left.includes(MEMBERS) && !left.includes(VISITORS) && left.includes(g.Id) && left.includes(3), 'hide the lists: Members and Visitors lose read on the list, owners and Echelon Users keep theirs ' + JSON.stringify(left));
  ok(/Only Echelon people can read the lists\s*Yes/.test(await pg.textContent('#acc-card')), 'hide the lists: the check is green afterwards');

  /* ===== 3. Team names in the GenAI prompt ===== */
  await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]'); await pg.waitForSelector('#imp-prompt', { state: 'attached' });
  const pr = await pg.inputValue('#imp-prompt');
  ok(/TEAMS ALREADY IN ECHELON/.test(pr) && /- Team A \(under Work Center\)/.test(pr) && /- Team B/.test(pr) && /set "team" on that person/.test(pr) && /PRIVACY RULES/.test(pr), 'import prompt: lists the teams so GenAI puts inbound people on the right one');
  ok(/"position": the position number/.test(pr), 'import prompt: asks for the position number when the product shows it');

  /* ===== 4. Position numbers ===== */
  const ash = M().find(m => m.Id === people.ashby.Id), bra = M().find(m => m.Id === people.brandt.Id), cal = M().find(m => m.Id === people.calloway.Id);
  M().forEach(m => { if (!('PositionNum' in m)) m.PositionNum = ''; });
  ash.PositionNum = '0012345'; bra.PositionNum = '0012345'; cal.PositionNum = '0099887';
  await as(me); await tab('manpower'); await pg.waitForSelector('#mp-pos');
  const mp = await pg.textContent('#mp-pos');
  ok(/1 shared/.test(mp) && /On the same position:\s*0012345 \([^)]*(Ashby[^)]*Brandt|Brandt[^)]*Ashby)/.test(mp) && /0099887/.test(mp) && /no position number/.test(mp), 'position numbers: Manpower lists positions, two people on one, and who has none');
  await pg.$eval(`#mp-pos [data-act="person"][data-id="${cal.Id}"]`, b => b.click()).catch(() => {}); await pg.waitForTimeout(400);
  if (await pg.$('#pm-PositionNum')) {
    ok((await pg.inputValue('#pm-PositionNum')) === '0099887', 'position numbers: Edit person shows the position number');
    await pg.fill('#pm-PositionNum', '0099888'); await pg.click('#pm-save'); await idle();
    ok(cal.PositionNum === '0099888', 'position numbers: Edit person saves a new one');
  } else ok(false, 'position numbers: Edit person has a Position number box');
  await pg.click('#md-close').catch(() => {});

  /* ===== 5. Sort names ===== */
  await as(me); await tab('records'); await pg.waitForSelector('[data-namesort]');
  const order = async () => pg.$$eval('table.rec-t tbody tr td:first-child b', b => b.map(x => x.textContent.trim()));
  const byRankOrder = await order();
  await pg.selectOption('[data-namesort]', 'last'); await idle(); await pg.waitForSelector('table.rec-t');
  const byLast = await order(), lastOf = (t) => t.replace(/\s*\([^)]*\)\s*$/, '').split(/\s+/).pop();
  ok(byLast.length > 2 && byLast.every((n, i) => i === 0 || lastOf(byLast[i - 1]).localeCompare(lastOf(n)) <= 0), 'sort names: Last name sorts Records by last name alone ' + JSON.stringify(byLast.slice(0, 5)));
  const mine = M().find(m => m.Email === me), pf = JSON.parse(mine.Prefs || '{}');
  ok(pf.nameSort === 'last', 'sort names: the pick is saved for that person');
  await tab('manpower'); await pg.waitForSelector('[data-namesort]');
  ok((await pg.$eval('[data-namesort]', s => s.value)) === 'last', 'sort names: Manpower uses the same pick');
  await pg.selectOption('[data-namesort]', 'team'); await idle();
  await tab('records'); const byTeamOrder = await order();
  ok(byTeamOrder.length === byRankOrder.length, 'sort names: Team then rank keeps everyone');
  await pg.selectOption('[data-namesort]', 'rank'); await idle();
  ok(JSON.stringify(await order()) === JSON.stringify(byRankOrder), 'sort names: back to rank gives the old order');

  /* ===== 6. Supervisors keep their own records ===== */
  const P = mock.lists.Ech_PerfFeedback, A = mock.lists.Ech_Accounts;
  await pg.click('[data-rtab=perf]'); await pg.waitForSelector('table.rec-t');
  ok(!!(await pg.$(`[data-recperf="${mine.Id}"]`)), 'own records: a SSgt can add their own feedback');
  await pg.click(`button.btn[data-recperf="${mine.Id}"]`); await pg.selectOption('#rp-kind', 'Midterm'); await pg.fill('#rp-date', day(-3)); await pg.click('#rp-save'); await idle();
  ok(P.items.some(x => x.MemberId === mine.Id && x.Kind === 'Midterm' && x.DoneOn === day(-3)), 'own records: their own feedback session is saved');
  await pg.click('#md-close').catch(() => {});
  await pg.click('[data-rtab=accounts]'); await pg.waitForSelector('table.rec-t');
  const acName = (await pg.$$eval(`[data-recacc="${mine.Id}"][data-acc]`, b => b.map(x => x.dataset.acc).filter(Boolean)))[0];
  if (acName) {
    await pg.click(`[data-recacc="${mine.Id}"][data-acc="${acName}"]`);
    ok((await pg.$$eval('#ra-st option', o => o.map(x => x.value))).includes('Not needed'), 'own records: a supervisor can set Not needed for themselves');
    await pg.selectOption('#ra-st', 'Not needed'); await pg.click('#ra-save'); await idle();
    ok(A.items.some(x => x.MemberId === mine.Id && x.Account === acName && x.Status === 'Not needed'), 'own records: Not needed is saved for themselves');
  } else ok(false, 'own records: an account cell for themselves');
  // An Airman with nobody under them cannot.
  await as(people.ashby.Email); await tab('records').catch(() => {}); await pg.waitForTimeout(300);
  ok(!(await pg.$(`button.btn[data-recperf="${people.ashby.Id}"]`)) && !(await pg.$(`[data-rtab=perf]`) && await pg.$(`[data-recperf="${people.ashby.Id}"]`)), 'own records: an A1C cannot add their own feedback');

  /* ===== 7. Header colors and hex codes ===== */
  await as(me); await tab('records'); await pg.waitForSelector('[data-acccol]');
  const col = (await pg.$$eval('[data-acccol]', b => b.map(x => x.dataset.acccol).filter(Boolean)))[0];
  await pg.click(`[data-acccol="${col}"]`);
  ok((await pg.$$('[name=ac-color]')).length >= 20 && !!(await pg.$('#ac-hex')) && !!(await pg.$('#ac-pick')), 'header colors: more colors, a hex box and a color picker');
  await pg.fill('#ac-hex', '#1A2B3C'); await pg.click('#ac-colgo'); await idle();
  const colored = U().find(u => ((cfgOf(u.Id).accSet || {})[col] || {}).color === '#1a2b3c');
  ok(!!colored, 'header colors: a typed hex code is saved');
  ok(/26, 43, 60|#1a2b3c/i.test(await pg.$eval('table.rec-t thead', t => t.innerHTML)), 'header colors: the header shows the hex color');

  /* ===== 8. Remove column, and delete for good ===== */
  const wc = units.wc.Id;
  setCfg(wc, { accounts: ['NIPR', 'SIPR', 'Token'] });
  const tok = M().find(m => m.Id === people.ashby.Id);
  if (!A.items.some(x => x.MemberId === tok.Id && x.Account === 'Token')) A.items.push({ Id: A.items.reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: 'Token', MemberId: tok.Id, MemberName: tok.Title, UnitId: tok.UnitId, Account: 'Token', Status: 'Active' });
  U().filter(u => u.Id !== wc).forEach(u => { const c = cfgOf(u.Id); if (c.accounts) { delete c.accounts; delete c.accSet; u.Settings = JSON.stringify(c); } });
  await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await idle();
  const heads = async () => pg.$$eval('table.rec-t thead th', t => t.map(x => x.textContent));
  ok((await heads()).some(t => /Token/.test(t)), 'remove column: Token is a column');
  bx = answer(true); await pg.click('[data-acccol="Token"]'); await pg.click('#ac-coldel'); await idle();
  ok(!(await heads()).some(t => /Token/.test(t)) && (cfgOf(wc).accOff || []).includes('Token') && A.items.some(x => x.Account === 'Token'), 'remove column: the column is gone even though someone has a record for it, and the record stays');
  for (const a of ['NIPR', 'SIPR']) { answer(true); await pg.click(`[data-acccol="${a}"]`); await pg.click('#ac-coldel'); await idle(); }
  ok(Array.isArray(cfgOf(wc).accounts) && !cfgOf(wc).accounts.length && !(await heads()).some(t => /NIPR|SIPR/.test(t)), 'remove column: removing the last column leaves no columns, not the defaults');
  setCfg(wc, { accounts: ['NIPR', 'SIPR'], accOff: [] });
  // Admins delete a type for good.
  await tab('admin'); await pg.waitForSelector('#accreg-card');
  const nTok = A.items.filter(x => x.Account === 'Token').length;
  bx = answer(true); await pg.click('[data-accregdel="Token"]'); await pg.waitForTimeout(1200);
  ok(/Delete Token for good/.test(bx.msg) && !A.items.some(x => x.Account === 'Token') && nTok > 0 && (JSON.parse(mock.lists.Ech_Settings.items[0].Config || '{}').accGone || []).includes('Token'), 'delete for good: an admin deletes an account type and every record of it');
  ok(!/>Token</.test(await pg.$eval('#accreg-card', c => c.innerHTML)), 'delete for good: it is off the list of account types');

  /* ===== 9 and 10. Feedback: civilians, cells, new supervisor ===== */
  const civ = M().find(m => /\(CIV\)/.test(m.Title) && !m.DepartedOn && [units.wc.Id, units.ta.Id, units.tb.Id].includes(m.UnitId));
  let civM = civ;
  if (!civM) { const id = M().reduce((a, x) => Math.max(a, x.Id), 0) + 1; civM = { Id: id, Title: 'Dana Reyes (CIV)', Email: 'dana.reyes@us.af.mil', UnitId: units.ta.Id, TeamName: 'Team A', RoleLevel: 'Member', MemberType: 'Civilian' }; M().push(civM); }
  await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await pg.click('[data-rtab=perf]'); await pg.waitForSelector('.rp-skip');
  ok(/Dana Reyes|\(CIV\)/.test(await pg.textContent('table.rec-t')), 'civilians: on Feedback until a lead leaves them out');
  await pg.check('.rp-skip[value=Civilian]'); await idle();
  ok((cfgOf(wc).perfSkip || []).includes('Civilian') && !new RegExp(civM.Title.replace(/[()]/g, '\\$&')).test(await pg.textContent('table.rec-t')) && /left out \(civilian\)/.test(await pg.textContent('main')), 'civilians: left out of Feedback for the team and the teams under it');
  await pg.uncheck('.rp-skip[value=Civilian]'); await idle();
  // A date cell opens the window with that type picked.
  const brM = M().find(m => m.Id === people.brandt.Id);
  await pg.click(`[data-recperf="${brM.Id}"][data-kind="Final"]`); await pg.waitForSelector('#rp-kind');
  ok((await pg.inputValue('#rp-kind')) === 'Final', 'feedback: clicking a cell opens the window with that type picked');
  await pg.selectOption('#rp-kind', 'Initial'); await pg.fill('#rp-date', day(-40)); await pg.click('#rp-save'); await idle();
  const ini = P.items.filter(x => x.MemberId === brM.Id && x.Kind === 'Initial').sort((a, b) => b.Id - a.Id)[0];
  ok(ini && ini.SupervisorId > 0 && !!ini.SupervisorName, 'feedback: a session remembers the supervisor ' + (ini ? ini.SupervisorName : ''));
  await pg.click('#md-close').catch(() => {});
  // Brandt moves to a team with another supervisor: a new initial is needed.
  const oldUnit = brM.UnitId, oldTeam = brM.TeamName, newUnit = [units.tb.Id, units.ta.Id].find(id => id !== oldUnit);
  Object.assign(brM, { UnitId: newUnit, TeamName: (U().find(u => u.Id === newUnit) || {}).Title });
  await as(me); await tab('records'); await pg.selectOption('#rec-scope', String(wc)).catch(() => {}); await pg.click('[data-rtab=perf]'); await pg.waitForSelector('table.rec-t');
  const brRow = await pg.textContent(`table.rec-t tr:has([data-recperf="${brM.Id}"])`).catch(() => '');
  ok(/New supervisor: initial needed/.test(brRow), 'feedback: a new supervisor shows that a new initial is needed');
  Object.assign(brM, { UnitId: oldUnit, TeamName: oldTeam });

  /* ===== 11. Roll call order ===== */
  const ta = units.ta.Id;
  setCfg(ta, { acct: Object.assign({}, cfgOf(ta).acct || {}, { on: true, mode: 'day', moveDone: false }) });
  const taLead = M().find(m => m.Id === (mock.lists.Ech_Assignments.items.find(a => a.PositionId === h.seats.pA.Id && !a.EndDate) || {}).MemberId) || people.calloway;
  await as(taLead.Email); await pg.click('[data-nav=acct]'); await pg.selectOption('#ac-unit', String(ta)).catch(() => {}); await pg.waitForSelector('.acl .acr');
  const rows = async () => pg.$$eval('.acl > .acr b', b => b.map(x => x.textContent.trim()));
  const r0 = await rows(), firstId = await pg.$eval('.acl > .acr [data-acst]', b => b.dataset.acst);
  await pg.click(`[data-acst="${firstId}"][data-st=Present]`); await pg.waitForTimeout(250);
  ok(JSON.stringify(await rows()) === JSON.stringify(r0), 'roll call: marking someone leaves the order alone by default');
  await pg.click(`[data-act=tset][data-id="${ta}"]`); await pg.waitForSelector('#ts-movedone', { state: 'attached' });
  ok(!(await pg.isChecked('#ts-movedone')), 'roll call: Move people to the bottom is off by default');
  await pg.check('#ts-movedone'); await pg.click('#ts-save'); await idle();
  ok(cfgOf(ta).acct.moveDone === true, 'roll call: a lead can turn moving people to the bottom on');
  await pg.selectOption('#ac-unit', String(ta)).catch(() => {}); await pg.waitForSelector('.acl .acr');
  const f2 = await pg.$eval('.acl > .acr [data-acst]', b => b.dataset.acst);
  await pg.click(`[data-acst="${f2}"][data-st=Present]`); await pg.waitForTimeout(250);
  const r2 = await rows();
  const marks = await pg.$$eval('.acl', l => [...l[0].querySelectorAll(':scope > .acr')].map(r => r.classList.contains('unm') ? 0 : 1));
  ok(r2.length > 1 && marks.includes(0) && marks.includes(1) && marks.join('') === marks.slice().sort().join(''), 'roll call: with it on, marked people move to the bottom ' + marks.join(''));
  setCfg(ta, { acct: Object.assign({}, cfgOf(ta).acct, { on: false, moveDone: false }) });

  /* ===== 12. Two-line subtask boxes ===== */
  const t = h.addTask(Object.assign({ Title: 'Two line box check' }, h.own(mine)));
  await as(me); await h.search('Two line box check'); await pg.click(`[data-act=openModal][data-id="${t.Id}"]`); await pg.waitForSelector('#sub-title');
  ok((await pg.$eval('#sub-title', e => e.tagName + ':' + e.getAttribute('rows'))) === 'TEXTAREA:2', 'subtasks: Hand out a piece is a two-line box');
  const hgt = await pg.$eval('#sub-title', e => e.getBoundingClientRect().height);
  ok(hgt >= 50, `subtasks: the box is tall enough for two lines (${Math.round(hgt)}px)`);
  await pg.fill('#sub-title', 'Line one\nline two'); await pg.selectOption('#sub-owner', String(people.ashby.Id)).catch(() => {}); await pg.click('#sub-add'); await idle();
  ok(mock.lists.Ech_Tasks.items.some(x => x.ParentTaskId === t.Id && x.Title === 'Line one line two'), 'subtasks: a title typed over two lines is saved as one line');
  await pg.click('[data-act=breakdown]'); await pg.waitForSelector('.bd-t');
  ok((await pg.$eval('.bd-t', e => e.tagName + ':' + e.getAttribute('rows'))) === 'TEXTAREA:2' && (await pg.$eval('.bd-t', e => e.getBoundingClientRect().width)) > 200, 'subtasks: Hand out in pieces has wide two-line boxes');
  await pg.click('#md-close').catch(() => {});
  await as(me);
};
