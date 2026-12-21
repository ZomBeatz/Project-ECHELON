// Tests: Task editor, bulk edit, Work center org chart, roster import.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- tasks).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // ----- Task editor (card: Task editor) -----
  const editMe = addTask(Object.assign({ Title: 'Edit me' }, own(people.ashby)));
  const par = addTask(Object.assign({ Title: 'Parent P', Kind: 'Intent', DueDate: day(6) }, own(people.morgan)));
  const kid = addTask(Object.assign({ Title: 'Child C', ParentTaskId: par.Id, DueDate: day(6) }, own(people.brandt)));
  h.v.editMe = editMe.Id; h.v.par = par.Id; h.v.kid = kid.Id; // used again in 03-views
  const openTask = async (id) => { await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await wide(); await pg.click(`[data-act=openModal][data-id="${id}"]`); await pg.waitForSelector('#md-close'); await edit(); };
  await as(people.morgan.Email);
  await openTask(editMe.Id); await edit(); await pg.selectOption('#md-eff', '5'); await pg.selectOption('#md-lane', 'Training'); await pg.click('#md-save'); await idle();
  ok(editMe.Effort === 5 && editMe.Lane === 'Training' && upd(editMe.Id).some(u => /Size: 2 points to 5 points/.test(u.Note) && /Lane: Mission to Training/.test(u.Note)), 'editor saves changes and logs old and new values');
  ok(await pg.isVisible('#ech-undo'), 'editor save offers Undo');
  await openTask(kid.Id); await edit(); await pg.fill('#md-due', day(10)); await pg.click('#md-save'); await pg.waitForTimeout(300);
  ok(kid.DueDate === day(6) && /after the parent/.test(await pg.textContent('.toast')), 'subtask due date cannot be later than its parent');
  await pg.click('#md-close'); await openTask(par.Id); await edit(); await pg.fill('#md-due', day(4)); await pg.check('#md-casc'); await pg.click('#md-save'); await idle();
  ok(par.DueDate === day(4) && kid.DueDate === day(4), 'parent due date change pushed to open subtasks when asked');
  await openTask(editMe.Id); editMe.Title = 'Changed by someone else'; editMe.Modified = new Date(Date.now() + 5000).toISOString();
  pg.once('dialog', d => d.dismiss()); await edit(); await pg.fill('#md-title', 'My title'); await pg.click('#md-save'); await idle();
  ok(editMe.Title === 'Changed by someone else', 'editor asks before overwriting a newer save, and keeps theirs on Cancel');
  await pg.click('[data-nav=queue]');
  await as(people.ashby.Email); await pg.click(`[data-act=openModal][data-id="${editMe.Id}"]`); await pg.waitForSelector('#md-close'); await edit();
  ok(await pg.isDisabled('#md-lane') && !(await pg.$('#md-owner')), 'Airman can edit their task but not lane, priority, or owner');

  // ----- Bulk edit -----
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await wide();
  await pg.check(`[data-sel="${editMe.Id}"]`); await pg.check(`[data-sel="${kid.Id}"]`); await pg.selectOption('#bk-prio', 'High'); await pg.click('#bk-apply'); await idle();
  ok(editMe.Priority === 'High' && kid.Priority === 'High' && upd(kid.Id).some(u => u.Title === 'Bulk edit'), 'bulk edit sets priority on 2 tasks with history');

  // ----- Work center: org chart, + to add, seat pop-up, Edit as table -----
  await tab('org');
  ok(await pg.$(`${boxOf(units.wc.Id)} .okids ${boxOf(units.ta.Id)}`) && /NCOIC[\s\S]*SSgt Morgan/.test(await pg.textContent(`${boxOf(units.wc.Id)} > .obox-b`)), 'org chart: teams sit inside their parent, with the lead seat on top');
  // Edit as table: rename, holder swap, new team, Cancel
  await pg.click('[data-act=orgTab][data-tab=structure]');
  await pg.fill(`[data-unit="${units.tb.Id}"] [data-f=Title]`, 'Team Bravo');
  await pg.selectOption(`[data-seat="${seats.pH.Id}"] [data-f=_holder]`, String(people.eberly.Id));
  await pg.click('#org-add-unit'); await pg.fill('#org-units tr[data-unit=new] [data-f=Title]', 'Team C');
  ok(U().find(u => u.Id === units.tb.Id).Title === 'Team B', 'nothing is saved while editing the table');
  await pg.click('#org-done'); await pg.waitForTimeout(1200);
  ok(U().find(u => u.Id === units.tb.Id).Title === 'Team Bravo' && people.eberly.TeamName === 'Team Bravo', 'Done editing: team rename carries to its members');
  const ha = mock.lists.Ech_Assignments.items.filter(a => a.PositionId === seats.pH.Id);
  ok(ha.some(a => a.MemberId === people.brandt.Id && a.EndDate) && ha.some(a => a.MemberId === people.eberly.Id && a.AssignType === 'Primary' && !a.EndDate), 'Done editing: seat holder swap ends the old Primary and starts the new one');
  const tc = U().find(u => u.Title === 'Team C');
  ok(tc && tc.ParentUnitId === units.wc.Id && await pg.$('.ochart'), 'Done editing: new team added and back to the org chart');
  await pg.click('[data-act=orgTab][data-tab=structure]'); await pg.selectOption(`[data-unit="${units.wc.Id}"] [data-f=ParentUnitId]`, String(units.ta.Id)); await pg.click('#org-done'); await pg.waitForTimeout(300);
  ok(!U().find(u => u.Id === units.wc.Id).ParentUnitId && /under it/.test(await pg.textContent('.toast')), 'a team cannot report to a team under it');
  await pg.fill(`[data-unit="${units.ta.Id}"] [data-f=Title]`, 'Nope'); await pg.click('#org-cancel'); await pg.waitForTimeout(200);
  ok(U().find(u => u.Id === units.ta.Id).Title === 'Team A' && await pg.$('.ochart'), 'Cancel throws edits away');
  // + on a team: seat, sub-team, people from the GAL
  await pg.hover(`${boxOf(tc.Id)} > .obox-h`); await pg.waitForTimeout(300);
  ok(await pg.$eval(`${boxOf(tc.Id)} > .obox-h .oadd`, e => getComputedStyle(e).opacity === '1'), '+ shows when you hover a team');
  ok(/No lead yet/.test(await pg.textContent(boxOf(tc.Id))), 'a team without a lead says so');
  await pg.click(`${boxOf(tc.Id)} [data-act=setLead]`); await pg.selectOption('#at-lead', String(people.brandt.Id)); await pg.click('#at-lead-go'); await idle();
  const sc = mock.lists.Ech_Positions.items.find(p => p.Title === 'Lead, Team C');
  ok(sc && sc.IsLead === true && sc.UnitId === tc.Id && mock.lists.Ech_Assignments.items.some(a => a.PositionId === sc.Id && a.MemberId === people.brandt.Id), 'set a team lead in one step (no seats to set up)');
  await pg.click(`${boxOf(tc.Id)} > .obox-h .oadd`); await pg.click('[data-act=addMode][data-mode=lead]'); await pg.click('summary >> text=Add a duty position');
  await pg.fill('#at-seat', 'Unit Training Manager'); await pg.selectOption('#at-holder', String(people.fairbanks.Id)); await pg.click('#at-seat-go'); await idle();
  const utm = mock.lists.Ech_Positions.items.find(p => p.Title === 'Unit Training Manager');
  ok(utm && utm.IsLead === false && /Duty positions \(1\)/.test(await pg.textContent(boxOf(tc.Id))), 'duty positions are optional and folded away');
  await pg.click(`${boxOf(tc.Id)} > .obox-h .oadd`); await pg.click('[data-act=addMode][data-mode=unit]'); await pg.fill('#at-name', 'Imaging'); await pg.click('#at-unit-go'); await idle();
  const img = U().find(u => u.Title === 'Imaging');
  ok(img && img.ParentUnitId === tc.Id && await pg.$(`${boxOf(tc.Id)} .okids ${boxOf(img.Id)}`), '+ Sub-team: new box inside its parent');
  await pg.click(`${boxOf(tc.Id)} > .obox-h .oadd`);
  await pg.fill('#gal-q', 'lindqvist'); await pg.waitForTimeout(800);
  ok(await pg.$$eval('#gal-res .gal-row', x => x.length) === 2 && /TSgt Tessa Lindqvist/.test(await pg.textContent('#gal-res')), '+ People: GAL search turns "LINDQVIST, TESSA T TSgt USAF..." into TSgt Tessa Lindqvist');
  await pg.click('#gal-res [data-gal="0"]'); await idle();
  const tessa = M().find(m => m.Email === 'tessa.lindqvist@us.af.mil');
  ok(tessa && tessa.Title === 'TSgt Tessa Lindqvist' && tessa.TeamName === 'Team C' && tessa.RoleLevel === 'Member', '+ People: added to the team you clicked, no typing names');
  ok(/On roster/.test(await pg.textContent('#gal-res')) && await pg.isVisible('#gal-q'), 'the add window stays open for the next person');
  await pg.click('summary >> text=Paste a list of emails');
  await pg.fill('#gal-paste', 'Okafor, Mateo <mateo.okafor.12@us.af.mil>; nobody.x@us.af.mil, calloway@us.af.mil'); await pg.click('#gal-paste-go'); await pg.waitForTimeout(1200);
  const mateo = M().find(m => m.Email === 'mateo.okafor.12@us.af.mil');
  ok(mateo && mateo.Title === 'A1C Mateo Okafor' && mateo.UnitId === tc.Id && /nobody\.x/.test(await pg.textContent('.toast')), 'paste emails: adds GAL matches and lists the ones not found');
  await pg.click('#md-close');
  const tcNames = await pg.$$eval(`${boxOf(tc.Id)} > .obox-b > .prow`, x => x.map(e => e.textContent.trim()));
  ok(/TSgt Tessa Lindqvist/.test(tcNames[0]) && /A1C Mateo Okafor/.test(tcNames[tcNames.length - 1]), 'people sorted by rank, then last name');
  await pg.click('#gal-check'); await pg.waitForTimeout(1500);
  ok(/SSgt Calloway[\s\S]*TSgt Rhea Calloway/.test(await pg.textContent('#galfix-res')), 'name check finds roster names that differ from the GAL (promotion)');
  await pg.click('#galfix-res .gal-row:has-text("SSgt Calloway") [data-galfix]'); await idle();
  ok(people.calloway.Title === 'TSgt Rhea Calloway', 'one click takes the GAL name');
  // Seat pop-up
  await pg.click(`[data-act=seat][data-id="${sc.Id}"]`); await pg.fill('#st-title', 'NCOIC, Team C'); await pg.click('#st-save'); await idle();
  ok(mock.lists.Ech_Positions.items.find(p => p.Id === sc.Id).Title === 'NCOIC, Team C' && /Lead · NCOIC, Team C/.test(await pg.textContent(boxOf(tc.Id))), 'click Lead to rename the position or change who holds it');
  // Person editor, drag, departures
  await pg.click(`${boxOf(units.ta.Id)} [data-act=person][data-id="${people.brandt.Id}"]`).catch(() => pg.click(`[data-act=person][data-id="${people.brandt.Id}"] >> nth=0`));
  await pg.selectOption('#pm-unit', String(tc.Id)); await pg.click('#pm-save'); await pg.waitForTimeout(900);
  ok(people.brandt.TeamName === 'Team C' && kid.TeamName === 'Team C', 'person editor: moving a person moves their open tasks');
  await pg.click(`[data-act=person][data-id="${people.ashby.Id}"] >> nth=0`); await pg.fill('#pm-cap', '10'); await pg.click('#pm-save'); await idle();
  ok(people.ashby.Capacity === 10, 'person editor: weekly capacity saved');
  await pg.dragAndDrop(`[data-act=person][data-id="${tessa.Id}"]`, `${boxOf(units.tb.Id)} > .obox-h`); await pg.waitForTimeout(900);
  ok(tessa.TeamName === 'Team Bravo', 'drag a person into another team box');
  await pg.dragAndDrop(`[data-act=person][data-id="${tessa.Id}"]`, `${boxOf(img.Id)} > .obox-h`); await pg.waitForTimeout(900);
  ok(tessa.TeamName === 'Imaging', 'dropping on a sub-team picks the sub-team, not its parent');
  await pg.click(`[data-act=ocol][data-id="${tc.Id}"]`);
  ok(!(await pg.$(`${boxOf(img.Id)}`)), 'collapse a team box');
  await pg.click(`[data-act=ocol][data-id="${tc.Id}"]`);
  // Delete a duty position and a team
  const ut = addTask(Object.assign({ Title: 'UTM task', AssignedSeatId: utm.Id, OwnerMemberId: 0, OwnerName: utm.Title, UnitId: tc.Id, TeamName: 'Team C' }));
  await as(people.morgan.Email); await tab('org');
  await pg.$eval(`${boxOf(tc.Id)} details.duty`, d => { d.open = true; }); await pg.click(`.srow [data-act=seat][data-id="${utm.Id}"] >> nth=0`); await pg.click('#st-del');
  ok(mock.lists.Ech_Positions.items.some(p => p.Id === utm.Id), 'delete position needs a second click');
  await pg.click('#st-del'); await pg.waitForTimeout(900);
  ok(!mock.lists.Ech_Positions.items.some(p => p.Id === utm.Id) && ut.OwnerMemberId === people.fairbanks.Id && !ut.AssignedSeatId, 'delete position: its open task goes to whoever held it');
  await pg.click(`${boxOf(img.Id)} > .obox-h .oadd`); await pg.click('[data-act=addMode][data-mode=team]'); await pg.click('#at-del'); await pg.click('#at-del'); await pg.waitForTimeout(1200);
  ok(!U().some(u => u.Id === img.Id) && tessa.TeamName === 'Team C' && tessa.UnitId === tc.Id, 'delete team: its people move up to the team above');
  await pg.click(`${boxOf(units.wc.Id)} > .obox-h .oadd`); await pg.click('[data-act=addMode][data-mode=team]'); await pg.click('#at-del'); await pg.click('#at-del'); await idle();
  ok(U().some(u => u.Id === units.wc.Id) && /top team/.test(await pg.textContent('.toast')), 'a top team with people in it cannot be deleted');
  await pg.click('#md-close', { timeout: 2000 }).catch(() => {});
  const lt = addTask(Object.assign({ Title: 'Mateo task' }, own(mateo)));
  await as(people.morgan.Email); await tab('org');
  await pg.click(`[data-act=person][data-id="${mateo.Id}"]`); await pg.click('#pm-leave'); await pg.selectOption('#pm-heir', String(people.fairbanks.Id)); await pg.click('#pm-leave-go'); await pg.waitForTimeout(900);
  ok(mateo.DepartedOn && lt.OwnerMemberId === people.fairbanks.Id && !(await pg.$(`[data-act=person][data-id="${mateo.Id}"]`)), 'mark departed: off the roster, open tasks handed over');
  await as('mateo.okafor.12@us.af.mil');
  ok(/not on the Echelon roster/.test(await pg.textContent('#ech')), 'a departed person cannot use the app');
  await as(people.morgan.Email); await tab('org'); await pg.click('summary >> text=Departed'); await pg.click(`[data-act=restore][data-id="${mateo.Id}"]`); await idle();
  ok(!mateo.DepartedOn, 'restore a departed person');
  await tab('admin'); await pg.fill('#org-dcap', '20'); await pg.click('#org-dcap-save'); await idle();
  ok(mock.lists.Ech_Settings.items[0].DefaultCapacity === 20, 'default capacity saved');

  // ----- Import a recall roster (JSON from GenAI) -----
  await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
  ok(/PRIVACY RULES[\s\S]*phone numbers/.test(await pg.inputValue('#imp-prompt')), 'import: GenAI prompt is there and tells GenAI to drop personal details');
  const impJson = { echelon: 1, teams: [{ name: 'Client Operations', seats: [{ title: 'NCOIC, Client Operations', holder: { name: 'MSgt Lorna Ten Eyck-Barlow' } }], people: [], teams: [
    { name: 'Systems', seats: [{ title: 'Supervisor, Systems', holder: { name: "SrA Declan O'Rourke" } }], people: [{ name: 'Tessa Lindqvist' }, { name: 'A1C Hal Ashby' }, { name: 'Dev Quarles (CTR)' }, { name: 'SSgt Zed Nobody', check: true }], teams: [] },
    { name: 'Cyber Hangar', seats: [], people: [], teams: [] }] }] };
  await pg.fill('#imp-json', 'Here you go:\n```json\n' + JSON.stringify(impJson, null, 1) + '\n```'); await pg.click('#imp-read'); await pg.waitForTimeout(1800);
  const prev = await pg.textContent('.itree');
  ok(/GAL: MSgt Lorna Ten Eyck-Barlow/.test(prev) && /On roster|Move here/.test(prev) && /Not in the GAL/.test(prev) && await pg.$('[data-ipick]'), 'import preview: found, on roster, not found, and two Tessa Nguyens to pick from');
  ok(/Best guess/.test(prev) && !(await pg.isDisabled('#imp-go')), 'import: two people with one name, the one in the unit most people share is picked as a best guess');
  ok(!!(await pg.$('[data-imove]')), 'import: someone already in another team is offered a move');
  for (let el; (el = await pg.$('[data-imove]:checked'));) { await el.click(); await pg.waitForTimeout(150); }
  await pg.selectOption('[data-ipick]', '0'); await pg.check('#imp-skip'); await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(2500);
  const co = U().find(u => u.Title === 'Client Operations'), sys = U().find(u => u.Title === 'Systems');
  const lorna = M().find(m => m.Email === 'lorna.teneyckbarlow@us.af.mil'), declan = M().find(m => m.Email === 'declan.orourke@us.af.mil');
  ok(co && sys && sys.ParentUnitId === co.Id && co.ParentUnitId === units.wc.Id, 'import: nested teams created under the team you picked');
  ok(await pg.$eval(boxOf(co.Id), e => e.style.flexGrow) === '2' && await pg.$eval(boxOf(units.ta.Id), e => e.style.flexGrow) === '1', 'org chart: a lead of 2 teams gets twice the room of a lead of 1');
  ok(lorna && lorna.RoleLevel === 'NCOIC' && declan && declan.TeamName === 'Systems' && mock.lists.Ech_Assignments.items.some(a => a.MemberId === lorna.Id && /NCOIC, Client/.test(a.PositionName) && !a.EndDate), 'import: seat holders get the seat and the right role');
  ok(M().some(m => m.Email === 'dev.quarles.ctr@us.af.mil' && m.Title === 'Dev Quarles (CTR)') && !M().some(m => /Nobody/.test(m.Title)) && M().filter(m => m.Email === 'ashby@us.af.mil').length === 1, 'import: GAL names used, not-found skipped, people already on the roster not doubled');
  await pg.screenshot({ path: path.join(OUT, 'people.png'), fullPage: true });

  // Import: anyone new can be skipped, and when the GAL is unsure (or finds no one) an email can be typed in
  await pg.click('[data-act=orgTab][data-tab=import]');
  const imp2 = { echelon: 1, teams: [{ name: 'Night Shift', seats: [], teams: [], people: [{ name: 'Tessa Lindqvist' }, { name: 'SSgt Zed Nobody' }, { name: 'Ivy Unknown' }, { name: 'Colette Pemberton' }] }] };
  await pg.fill('#imp-json', JSON.stringify(imp2)); await pg.click('#imp-read'); await pg.waitForTimeout(1800);
  const opts = await pg.$$eval('[data-ipick] option', os => os.map(o => o.value));
  ok(opts.includes('type') && opts.includes('skip') && (await pg.$$('[data-iskip]')).length >= 3, 'import: each new person has Skip, and "which one?" can type an email or skip');
  await pg.selectOption('[data-ipick]', 'type'); await pg.fill('[data-imail]', 'tessa.typed@us.af.mil');
  const irow = (name) => pg.locator('.irow', { hasText: name });
  await irow('Zed Nobody').locator('[data-iskip]').check(); await irow('Colette Pemberton').locator('[data-iskip]').check();
  await irow('Ivy Unknown').locator('[data-imail]').fill('ivy.unknown@us.af.mil');
  ok(!(await pg.isDisabled('#imp-go')) && /Skipped/.test(await pg.textContent('.itree')), 'import: typing an email or skipping clears the "pick first" block');
  await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(2500);
  ok(M().some(m => m.Email === 'tessa.typed@us.af.mil' && m.Title === 'Tessa Lindqvist') && M().some(m => m.Email === 'ivy.unknown@us.af.mil') && !M().some(m => /Nobody/.test(m.Title)) && !M().some(m => /Pemberton/.test(m.Title) && m.TeamName === 'Night Shift'), 'import: typed emails are used and skipped people are left out');
  const ns = U().find(u => u.Title === 'Night Shift');
  mock.lists.Ech_Members.items = M().filter(m => !['tessa.typed@us.af.mil', 'ivy.unknown@us.af.mil'].includes(m.Email));
  if (ns) mock.lists.Ech_Units.items = U().filter(u => u.Id !== ns.Id);
};
