// Echelon tests: loads the page the same way SharePoint does (loader.html pulls the app from AppRegistry)
// against the fake SharePoint in mock.js. Run: node test/run.js   (CHROME=/path/to/chrome to use your own browser)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const makeMock = require('./mock');
const { SCHEMA, seedRoster } = require('../demo/seed');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

(async () => {
  const mock = makeMock();
  const { seats, people, units } = seedRoster(mock);
  Object.values(mock.lists).forEach(l => { l.indexed = ['Modified']; }); // a set-up site: the list checker already indexed Modified
  const registry = JSON.parse(read('appregistry.json'));
  mock.lists.AppRegistry.items = Object.entries(registry).map(([t, f], i) => ({ Id: i + 1, Title: t, Payload: read(f) }));
  const page = '<!doctype html><html><head><meta charset="utf-8"></head><body style="background:#eee">' + read('loader.html') + '</body></html>';

  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pg = await b.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => {
    const q = r.request();
    if (q.url().includes('/_api/')) return r.fulfill(mock.handle(q.method(), q.url(), q.postData(), q.headers()));
    return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: page });
  });

  let fails = 0;
  const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  const idle = () => pg.waitForTimeout(500);
  const as = async (email, query = '') => {
    Object.assign(mock.user, { Email: email, UserPrincipalName: email, LoginName: 'i:0#.f|membership|' + email });
    if (S_wide) { S_wide = false; await pg.evaluate(() => { try { const u = JSON.parse(localStorage.getItem('ech-ui') || '{}'); delete u.depth; localStorage.setItem('ech-ui', JSON.stringify(u)); } catch (e) {} }).catch(() => {}); }
    await pg.goto('https://x.sharepoint.com/teams/Demo/SitePages/Echelon.aspx' + query);
    await pg.waitForTimeout(700);
  };
  // Status board and Overview follow "My level". Older tests look at the whole area: switch for this page only.
  const wide = async () => { if (await pg.$('[data-depth=all][aria-selected=false]')) { await pg.click('[data-depth=all]'); S_wide = true; } };
  // Leads reach Tasks and People through the Team tab; members have a plain Team tab.
  const tab = async (k) => { if (!(await pg.$(`.e-nav [data-nav=${k}]`)) && !(await pg.$(`.statseg [data-nav=${k}]`))) await pg.click(['org', 'admin'].includes(k) ? '[data-nav=setup]' : '[data-nav=status]'); await pg.click(`.e-nav [data-nav=${k}], .statseg [data-nav=${k}]`); };
  // Hand out, Break down and Later sit in a More menu on the queue.
  // Task details open as a read view; Edit shows the form.
  const edit = async () => { if (await pg.$('#md-edit[aria-pressed=false]')) await pg.click('#md-edit'); };
  const menus = () => pg.$$eval('details.mnu', ds => ds.forEach(d => { d.open = true; }));
  let S_wide = false;
  const T = () => mock.lists.Ech_Tasks.items, MK = () => mock.lists.Ech_ChecklistMarks.items;
  const task = (title) => T().find(t => t.Title === title);

  // ----- Loader -----
  await as(people.morgan.Email, '?mode=edit');
  ok(/paused/i.test(await pg.textContent('#ech-mount')), 'loader pauses in edit mode');
  const n0 = mock.calls.length; await as(people.morgan.Email, '?mode=edit');
  ok(!mock.calls.slice(n0).some(c => /AppRegistry/.test(c)), 'loader makes no AppRegistry call in edit mode');
  await as(people.morgan.Email, '?app=Nope');
  ok(/No AppRegistry item named/.test(await pg.textContent('#ech-mount')) && await pg.$$eval('#ech-mount a', x => x.length) === Object.keys(registry).length, 'unknown ?app= lists the items');
  await as(people.morgan.Email, '?app=');
  ok(await pg.$$eval('#ech-mount a', x => x.length) === Object.keys(registry).length, '?app= with no value lists the items');

  await as(people.morgan.Email, '#app=Echelon-Lists');
  ok(!!(await pg.$('#echl')), '#app=Echelon-Lists works like ?app=');

  // ----- Echelon-Lists tool -----
  const toolSrc = read('tools/echelon-lists.html');
  const toolSchema = Function('return ' + toolSrc.match(/const SCHEMA = (\{[\s\S]*?\n  \});/)[1])();
  const same = Object.keys(SCHEMA).filter(k => k !== 'AppRegistry').every(k => toolSchema[k] && JSON.stringify(Object.keys(toolSchema[k])) === JSON.stringify(SCHEMA[k])) && Object.keys(toolSchema).length === Object.keys(SCHEMA).length - 1;
  ok(same, 'lists tool schema matches demo/seed.js schema');
  await as(people.morgan.Email, '?app=Echelon-Lists');
  ok(await pg.isDisabled('#echl-go'), 'lists tool: nothing to add on a complete site');
  mock.lists.Ech_Accountability.indexed = [];
  await as(people.morgan.Email, '?app=Echelon-Lists');
  ok(/Needs index/.test(await pg.textContent('#echl')) && /1 indexes/.test(await pg.textContent('#echl-go')), 'lists tool: spots a big list with no index on Modified');
  await pg.click('#echl-go'); await pg.waitForTimeout(800);
  ok((mock.lists.Ech_Accountability.indexed || []).includes('Modified'), 'lists tool: adds the Modified index');
  mock.lists.Ech_Tasks.fields = mock.lists.Ech_Tasks.fields.filter(f => f !== 'Effort');
  const watchBackup = mock.lists.Ech_WatchItems; delete mock.lists.Ech_WatchItems;
  await as(people.morgan.Email, '?app=Echelon-Lists');
  ok(/1 lists, 8 columns/.test(await pg.textContent('#echl-go')), 'lists tool finds 1 missing list and 8 missing columns');
  await pg.click('#echl-go'); await pg.waitForSelector('#echl pre');
  ok(mock.lists.Ech_Tasks.fields.includes('Effort') && mock.lists.Ech_WatchItems && SCHEMA.Ech_WatchItems.every(c => mock.lists.Ech_WatchItems.fields.includes(c)), 'lists tool adds the missing list and columns');
  ok(await pg.isDisabled('#echl-go'), 'lists tool: re-check is clean after adding');
  ok(/\/SitePages\/Echelon\.aspx$/.test(await pg.getAttribute('#echl-back', 'href')), 'lists tool: a Back to Echelon link');
  mock.lists.Ech_WatchItems.items = watchBackup.items;

  // ----- Echelon v2 as NCOIC -----
  await as(people.morgan.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 7, 'NCOIC (site owner) sees 7 tabs (Team and Setup hold the rest, New is a button)');
  await pg.click('[data-nav=new]'); await pg.fill('#nc-title', 'Annual CBTs'); await pg.fill('#nc-items', 'Cyber\nSABC'); await pg.click('#nc-save'); await pg.waitForSelector('.cell', { timeout: 10000 });
  ok(MK().length === 12, 'checklist to everyone: 6 people x 2 items = ' + MK().length);
  await pg.click('.cell >> nth=0'); await pg.check('input[value=Done]'); await pg.fill('#mk-note', 'early'); await pg.click('#mk-save'); await idle();
  ok(MK().filter(m => m.Status === 'Done' && m.Note === 'early').length === 1, 'checklist cell saves status and note');
  await pg.fill('#sb-additem', 'CBRN'); await pg.click('#sb-additem-btn'); await pg.waitForTimeout(800);
  ok(MK().length === 18, 'add checklist item for everyone: ' + MK().length);
  await pg.click('[data-nav=new]'); await pg.fill('#nt-title', 'VIP ticket'); await pg.selectOption('#nt-owner', String(people.calloway.Id)); await pg.selectOption('#nt-prio', 'Urgent'); await pg.click('#nt-save'); await idle();
  ok(task('VIP ticket') && task('VIP ticket').OwnerMemberId === people.calloway.Id, 'task assigned to Calloway');
  await pg.click('[data-nav=new]'); await pg.fill('#nt-title', 'Clear tickets'); await pg.click('#nt-more summary'); await pg.selectOption('#nt-seat', String(seats.pH.Id)); await pg.click('#nt-save'); await idle();
  ok(task('Clear tickets') && task('Clear tickets').AssignedSeatId === seats.pH.Id && task('Clear tickets').OwnerMemberId === 0, 'task assigned to a seat');
  await pg.click('[data-nav=new]'); await pg.selectOption('#nt-kind', 'RFI');
  ok(await pg.isVisible('#nt-team') && await pg.isVisible('#nt-opts'), 'RFI shows team picker and answer buttons field');
  await pg.fill('#nt-title', 'Holiday party?'); await pg.selectOption('#nt-team', 'Team A'); await pg.click('#nt-save'); await pg.waitForTimeout(900);
  ok(T().filter(t => t.Kind === 'RFI' && t.AnswerOptions === 'Yes, No').length === 3, 'RFI sent to Team A (3) with answer buttons');
  ok(mock.lists.Ech_TaskUpdates.items.filter(u => u.Title === 'Created').length === 5, 'every new task gets a Created history row');
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]'); await pg.click('[data-act=focusEd]'); await pg.selectOption('#fc-for', '0'); await pg.selectOption('#fc-lane', 'Training'); await pg.fill('#fc-note', 'CBT push'); await pg.click('#fc-save'); await idle();
  ok(mock.lists.Ech_Settings.items[0] && mock.lists.Ech_Settings.items[0].FocusLane === 'Training', 'focus lane saved');
  ok(/Work center focus: Training/.test(await pg.textContent('main')) && /move up in queues/.test(await pg.textContent('main')), 'focus: Overview says whose focus it is and what it does');
  { const u = mock.lists.Ech_Units.items.find(x => x.Title === 'Team A');
    if (u) { await pg.click('[data-act=focusEd]'); await pg.selectOption('#fc-for', String(u.Id)); await pg.selectOption('#fc-lane', 'Admin'); await pg.click('#fc-save'); await idle();
      const f = (JSON.parse(mock.lists.Ech_Units.items.find(x => x.Id === u.Id).Settings || '{}').focus || {});
      ok(f.lane === 'Admin' && !!f.by, 'focus: a team can have its own focus, with who set it');
      await pg.click('[data-act=focusEd]'); await pg.selectOption('#fc-for', String(u.Id)); await pg.click('#fc-clear'); await idle();
      ok(!(JSON.parse(mock.lists.Ech_Units.items.find(x => x.Id === u.Id).Settings || '{}').focus), 'focus: End it now clears a team focus'); } }
  await pg.click('[data-nav=coverage]'); await pg.selectOption('#cv-pos', String(seats.pB.Id)); await pg.selectOption('#cv-mem', String(people.calloway.Id)); await pg.click('#cv-add'); await idle();
  ok(mock.lists.Ech_Assignments.items.some(a => a.MemberId === people.calloway.Id && a.PositionId === seats.pB.Id && a.AssignType === 'Acting'), 'Calloway made Acting for Team B');
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await pg.fill('#wi-title', 'Generator'); await pg.click('#wi-add'); await idle();
  ok(mock.lists.Ech_WatchItems.items.some(w => w.Title === 'Generator' && w.Severity === 'Amber'), 'watch item added');
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await pg.click(`[data-act=openModal][data-id="${task('VIP ticket').Id}"]`);
  await pg.fill('#sub-title', 'VIP sub'); await pg.selectOption('#sub-owner', String(people.ashby.Id)); await pg.click('#sub-add'); await idle();
  ok(task('VIP sub') && task('VIP sub').ParentTaskId === task('VIP ticket').Id, 'subtask added under VIP ticket');

  // ----- Supervisor -----
  await as(people.calloway.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 6, 'Calloway sees 6 lead tabs (no Work center)');
  ok(await pg.isVisible('#ech-hat'), 'Calloway (2 seats) gets the hat switcher');
  ok(/VIP/.test(await pg.textContent('.nt')), 'Calloway top item is the urgent VIP ticket');
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await pg.waitForTimeout(200);
  const rows = await pg.$$eval('.mx tbody tr:not(.tm)', x => x.length);
  ok(rows === 5, 'Calloway (acting Team B) sees Team A + B on the grid = 5 rows: ' + rows);

  // ----- Seat holder -----
  await as(people.brandt.Email);
  ok(/Clear tickets/.test(await pg.textContent('main')), 'seat task routes to the seat holder (Brandt)');

  // ----- Airman -----
  await as(people.ashby.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 5, 'Airman sees 5 tabs (queue, team, calendar, groups, log)');
  await pg.screenshot({ path: path.join(OUT, 'airman.png') });
  await pg.click('[data-act=quickAns][data-ans="Yes"]'); await idle();
  const doeQ = T().find(t => t.Kind === 'RFI' && t.OwnerMemberId === people.ashby.Id);
  ok(doeQ.Status === 'Done' && mock.lists.Ech_TaskUpdates.items.some(u => u.TaskId === doeQ.Id && u.Title === 'Answer' && u.Note === 'Yes'), 'one-tap RFI answer');
  await pg.click(`[data-act=done][data-id="${task('VIP sub').Id}"]`); await pg.waitForTimeout(900);
  ok(task('VIP sub').Status === 'Done' && task('VIP ticket').Status === 'Done', 'finishing the last subtask auto-closes the parent');
  ok(await pg.isVisible('#ech-undo'), 'Done shows an Undo button');
  const c0 = await pg.$$eval('.ql li', x => x.length); await pg.click('.next [data-act=done]'); await idle(); const c1 = await pg.$$eval('.ql li', x => x.length);
  ok(c1 === c0 - 1, 'Done on the top card moves the queue up');
  await pg.fill('#ech-qlog', 'Fixed printer'); await pg.click('#ech-qlog-btn'); await idle();
  ok(T().some(t => t.Kind === 'Personal' && t.Title === 'Fixed printer'), 'quick log saved');

  // ----- Back to NCOIC -----
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await pg.click('.gcard >> text=Holiday party?');
  ok(/Yes: 1/.test(await pg.textContent('main')), 'RFI answer tally on the board');
  await pg.screenshot({ path: path.join(OUT, 'board.png'), fullPage: true });

  // ----- Task editor (card: Task editor) -----
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const addTask = (o) => { const it = Object.assign({ Id: T().reduce((a, x) => Math.max(a, x.Id), 0) + 1, Kind: 'Task', Lane: 'Mission', Priority: 'Normal', Status: 'Open', DueDate: day(5), Effort: 2, AssignedSeatId: 0, ParentTaskId: 0, IsCUI: false, IsPinned: false, Details: '', CompletedAt: '' }, o); T().push(it); return it; };
  const own = (m) => ({ OwnerMemberId: m.Id, OwnerName: m.Title, UnitId: m.UnitId, TeamName: m.TeamName });
  const upd = (id) => mock.lists.Ech_TaskUpdates.items.filter(u => u.TaskId === id);
  const editMe = addTask(Object.assign({ Title: 'Edit me' }, own(people.ashby)));
  const par = addTask(Object.assign({ Title: 'Parent P', Kind: 'Intent', DueDate: day(6) }, own(people.morgan)));
  const kid = addTask(Object.assign({ Title: 'Child C', ParentTaskId: par.Id, DueDate: day(6) }, own(people.brandt)));
  const openTask = async (id) => { await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await wide(); await pg.click(`[data-act=openModal][data-id="${id}"]`); await pg.waitForSelector('#md-close'); await edit(); };
  await as(people.morgan.Email);
  await openTask(editMe.Id); await edit(); await pg.selectOption('#md-eff', '5'); await pg.selectOption('#md-lane', 'Training'); await pg.click('#md-save'); await idle();
  ok(editMe.Effort === 5 && editMe.Lane === 'Training' && upd(editMe.Id).some(u => /Effort: 2 pts to 5 pts/.test(u.Note) && /Lane: Mission to Training/.test(u.Note)), 'editor saves changes and logs old and new values');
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
  const U = () => mock.lists.Ech_Units.items, M = () => mock.lists.Ech_Members.items;
  await tab('org');
  const boxOf = (id) => `.obox[data-drop="${id}"]`;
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
  await pg.click('#md-close').catch(() => {});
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
  ok(/GAL: MSgt Lorna Ten Eyck-Barlow/.test(prev) && /On roster/.test(prev) && /Not in the GAL/.test(prev) && await pg.$('[data-ipick]'), 'import preview: found, on roster, not found, and two Tessa Nguyens to pick from');
  ok(await pg.isDisabled('#imp-go'), 'import waits until every "which one?" is picked');
  await pg.selectOption('[data-ipick]', '0'); await pg.check('#imp-skip'); await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(2500);
  const co = U().find(u => u.Title === 'Client Operations'), sys = U().find(u => u.Title === 'Systems');
  const lorna = M().find(m => m.Email === 'lorna.teneyckbarlow@us.af.mil'), declan = M().find(m => m.Email === 'declan.orourke@us.af.mil');
  ok(co && sys && sys.ParentUnitId === co.Id && co.ParentUnitId === units.wc.Id, 'import: nested teams created under the team you picked');
  ok(await pg.$eval(boxOf(co.Id), e => e.style.flexGrow) === '2' && await pg.$eval(boxOf(units.ta.Id), e => e.style.flexGrow) === '1', 'org chart: a lead of 2 teams gets twice the room of a lead of 1');
  ok(lorna && lorna.RoleLevel === 'NCOIC' && declan && declan.TeamName === 'Systems' && mock.lists.Ech_Assignments.items.some(a => a.MemberId === lorna.Id && /NCOIC, Client/.test(a.PositionName) && !a.EndDate), 'import: seat holders get the seat and the right role');
  ok(M().some(m => m.Email === 'dev.quarles.ctr@us.af.mil' && m.Title === 'Dev Quarles (CTR)') && !M().some(m => /Nobody/.test(m.Title)) && M().filter(m => m.Email === 'ashby@us.af.mil').length === 1, 'import: GAL names used, not-found skipped, people already on the roster not doubled');
  await pg.screenshot({ path: path.join(OUT, 'people.png'), fullPage: true });

  // ----- Dark mode and full screen -----
  await menus(); await pg.click('#ech-theme');
  ok(await pg.$eval('#ech', e => e.classList.contains('dark')), 'dark mode on');
  await as(people.morgan.Email);
  ok(await pg.$eval('#ech', e => e.classList.contains('dark')), 'dark mode is remembered after reload');
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]'); await pg.screenshot({ path: path.join(OUT, 'dark.png'), fullPage: true });
  await menus(); await pg.click('#ech-theme');
  await pg.evaluate(() => localStorage.removeItem('ech-ui')); await as(people.morgan.Email);
  ok(await pg.$eval('#ech', e => e.classList.contains('full') && e.parentElement === document.body && getComputedStyle(e).position === 'fixed'), 'opens in full screen by default, covering the page');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  ok(await pg.$eval('#ech', e => !e.classList.contains('full') && !!e.closest('#ech-mount')), 'Esc leaves full screen and puts the app back');
  await as(people.morgan.Email);
  ok(await pg.$eval('#ech', e => !e.classList.contains('full')), 'leaving full screen is remembered');
  await menus(); await pg.click('#ech-full');
  ok(await pg.$eval('#ech', e => e.classList.contains('full')), 'full screen button turns it back on');
  await menus(); await pg.click('#ech-full');

  // ----- Overview (card: overview dashboard) -----
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]'); await pg.waitForTimeout(200);
  const ovMine = await pg.$eval('.tiles .tile b', e => +e.textContent);
  ok(/leads right under you/.test(await pg.textContent('main')) && !!(await pg.$('[data-depth=all]')), 'overview: My level is the default for a lead with teams under them');
  await wide(); await pg.waitForTimeout(200);
  const ovAll = await pg.$eval('.tiles .tile b', e => +e.textContent);
  ok(ovAll > ovMine, `overview: Everyone below counts more open tasks than My level (${ovMine} vs ${ovAll})`);
  const ov = await pg.textContent('main');
  ok(await pg.$$eval('.tile', x => x.length) === 8 && /Parent P/.test(ov) && /Team Bravo/.test(ov) && /Needs attention/.test(ov), 'overview shows tiles, intents, teams, and needs attention');
  await pg.click('[data-drill=blocked]'); await pg.waitForTimeout(200);
  ok(/Blocked \(\d+\)/.test(await pg.textContent('#drill')), 'overview: the Blocked tile opens the list of blocked tasks');
  await pg.click('[data-drill=open]'); await pg.waitForTimeout(200);
  ok(/Open tasks \(\d+\)/.test(await pg.textContent('#drill')) && /Latest/.test(await pg.textContent('#drill')), 'overview: tiles switch the list and show the latest update');
  // Whole effort timeline and comments
  await pg.click(`#drill [data-act=openModal][data-id="${kid.Id}"]`).catch(async () => { await pg.click('[data-nav=board]'); await pg.click(`[data-act=openModal][data-id="${kid.Id}"]`); });
  await pg.waitForSelector('#md-cmt');
  await pg.fill('#md-cmt', 'Cable ordered, arrives Tuesday'); await pg.click('#md-cmt-go'); await idle();
  ok(upd(kid.Id).some(u => u.Title === 'Comment' && /Cable ordered/.test(u.Note)), 'task: anyone can add a comment');
  await pg.click(`.modal > .muted [data-act=openModal][data-id="${par.Id}"]`); await pg.waitForFunction(() => /Parent P/.test(document.querySelector('.modal h3').textContent));
  ok(/Cable ordered/.test(await pg.textContent('.trail')) && /Whole effort/.test(await pg.textContent('.modal')), 'task: the parent shows the whole effort timeline, including comments on subtasks');
  await pg.click('[data-tl=one]'); await pg.waitForTimeout(150);
  ok(!/Cable ordered/.test(await pg.textContent('.modal')), 'task: This task narrows the timeline');
  await pg.click('#md-close');

  // ----- Workload balance (card: workload balance tracker) -----
  const big = addTask(Object.assign({ Title: 'Big job', Effort: 8, DueDate: day(3) }, own(people.ashby)));
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=workload]'); await pg.waitForTimeout(200);
  ok(/Showing your team and the leads right under you/.test(await pg.textContent('main')) && !/Ashby/.test(await pg.textContent('main table')), 'care depth: a lead starts on their own level (team leads, not everyone below)');
  await pg.click('[data-depth=all]'); await pg.waitForTimeout(200);
  ok(!/Move Changed by someone else/.test((await pg.textContent('main')).replace(/\s+/g, ' ')), 'suggested moves never include training (this task is Training)');
  editMe.Lane = 'Mission'; await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=workload]'); await pg.waitForTimeout(200);
  const wlTxt = await pg.textContent('main');
  ok(/A1C Ashby[\s\S]*13\/10 pts[\s\S]*Overloaded 130%/.test(wlTxt), 'Ashby: 13 of 10 pts = Overloaded 130%');
  const sug = await pg.$('[data-act=wlSuggest]');
  ok(!!sug && /Move Changed by someone else \(5 pts\) from A1C Ashby/.test(wlTxt.replace(/\s+/g, ' ')), 'suggests moving work off the overloaded person');
  await pg.click('[data-act=wlSuggest] >> nth=0'); await idle(); await pg.waitForTimeout(300);
  ok(editMe.OwnerMemberId !== people.ashby.Id && upd(editMe.Id).some(u => u.Title === 'Reassigned'), 'suggested move reassigns the task and logs it');
  await pg.click(`[data-act=wlOpen][data-id="${people.ashby.Id}"] >> nth=0`); await pg.selectOption(`#wlm-${big.Id}`, String(people.fairbanks.Id)); await pg.click(`[data-act=wlMove][data-id="${big.Id}"]`); await idle();
  ok(big.OwnerMemberId === people.fairbanks.Id, 'move a task from the workload drill-down');
  await pg.selectOption('#wl-win', 'all'); await pg.waitForTimeout(150);
  ok(await pg.$eval('#wl-win', e => e.value) === 'all', 'workload window can switch to all open work');
  await pg.screenshot({ path: path.join(OUT, 'workload.png'), fullPage: true });
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]'); await pg.screenshot({ path: path.join(OUT, 'overview.png'), fullPage: true });

  // ----- Test mode (admins only, just for them) -----
  await as(people.morgan.Email);
  await tab('admin');
  ok(!(await pg.$('#ech-test')) && !(await pg.$('#ech-testbtn')) && await pg.isVisible('#ad-test'), 'test mode off: turned on from the Admin tab, no header button or picker');
  await pg.click('#ad-test'); await pg.waitForTimeout(200);
  ok(await pg.isVisible('#ech-test') && /TEST MODE[\s\S]*Only you see this/.test(await pg.textContent('#ech')), 'test mode on: picker and banner');
  await pg.selectOption('#ech-test', 'Member'); await pg.waitForTimeout(200);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 5 && /Member \(test\)/.test(await pg.textContent('.e-who')), 'test mode: viewing as Member shows 4 tabs');
  await as(people.morgan.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 5, 'test mode: picked role survives a page refresh');
  await pg.selectOption('#ech-test', 'Supervisor'); await pg.waitForTimeout(200);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 6 && !(await pg.$('[data-nav=org]')), 'test mode: viewing as Supervisor shows lead tabs, no Work center');
  await pg.selectOption('#ech-test', ''); await pg.waitForTimeout(200);
  ok(/NCOIC/.test(await pg.textContent('.e-who')) && !/\(test\)/.test(await pg.textContent('.e-who')), 'test mode: back to real role');
  await pg.selectOption('#ech-test', 'p:' + people.ashby.Id); await pg.waitForTimeout(300);
  ok(/Hello, A1C Ashby/.test(await pg.textContent('main')) && /Viewing as A1C Ashby/.test(await pg.textContent('#ech')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 5, 'test mode: view as a specific person (their queue, their tabs)');
  await as(people.morgan.Email);
  ok(/Hello, A1C Ashby/.test(await pg.textContent('main')), 'test mode: picked person survives a refresh');
  const dt = addTask(Object.assign({ Title: 'Ashby test task' }, own(people.ashby))); await as(people.morgan.Email);
  await pg.click(`[data-act=openModal][data-id="${dt.Id}"] >> nth=0`);
  await edit();
  ok(await pg.isVisible('#md-save') && await pg.isVisible('#md-del'), 'test mode: full editor and Remove on anyone\'s task');
  await edit(); await pg.fill('#md-title', 'Edited in test mode'); await pg.click('#md-save'); await idle();
  ok(dt.Title === 'Edited in test mode' && mock.lists.Ech_TaskUpdates.items.some(x => x.TaskId === dt.Id && /SSgt Morgan.*testing as A1C Ashby/.test(x.AuthorName)), 'test mode: edit saves, History says who really did it');
  await pg.click(`[data-act=openModal][data-id="${dt.Id}"] >> nth=0`); await pg.click('#md-del');
  ok(T().some(t => t.Id === dt.Id), 'test mode: Remove needs a second click');
  await pg.click('#md-del'); await idle();
  ok(!T().some(t => t.Id === dt.Id) && mock.recycled.some(t => t.Id === dt.Id), 'test mode: Remove sends the task to the recycle bin');
  await pg.selectOption('#ech-test', ''); await pg.waitForTimeout(200);
  ok(/Hello, SSgt Morgan/.test(await pg.textContent('main')), 'test mode: back to me');
  await as(people.ashby.Email);
  ok(!(await pg.$('#ech-test')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 5, 'test mode: an Airman never gets the role picker');
  await as(people.calloway.Email);
  ok(!(await pg.$('#ech-test')) && !(await pg.$('#ech-testbtn')) && !(await pg.$('[data-nav=org]')), 'test mode and Work center are for admins (site owners) only');
  await as(people.morgan.Email); await pg.click('#ech-testbtn'); await pg.waitForTimeout(200);
  ok(!(await pg.$('#ech-test')) && !(await pg.$('#ech-testbtn')), 'Exit test turns it off again');

  // ----- Purview, breakdown, delete people, backup, access -----
  const tcU = U().find(u => u.Title === 'Team C');
  const secret = addTask(Object.assign({ Title: 'Zulu secret' }, own(people.brandt)));
  const search = async (q) => { await pg.fill('#ech-srch', q); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400); return pg.textContent('main'); };
  await as(people.calloway.Email);
  ok(!/Zulu secret/.test(await search('Zulu')), 'purview: a team lead cannot see tasks in a team outside their area');
  await as(people.brandt.Email);
  ok(/Zulu secret/.test(await search('Zulu')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 6, 'purview: a lead sees their team; tabs come from having people under them, not the Role label');
  await as(people.morgan.Email);
  ok(/Zulu secret/.test(await search('Zulu')), 'purview: the lead above sees every team under them');
  await as(people.eberly.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 5, 'purview: someone with nobody under them gets the member tabs');
  // Break down from the queue, limited to my team
  const down = addTask(Object.assign({ Title: 'Came down from above', DueDate: day(6), Lane: 'Readiness', IsCUI: true }, own(people.brandt)));
  await as(people.brandt.Email);
  await menus(); await pg.click(`[data-act=breakdown][data-id="${down.Id}"] >> nth=0`);
  const who = await pg.$$eval('.bd-row:first-child .bd-o option', x => x.map(o => o.textContent));
  ok(who.some(w => /Mateo Okafor/.test(w)) && !who.some(w => /Calloway|Fairbanks|Ashby/.test(w)), 'subtasks can only go to people on your team (and teams under you)');
  await pg.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/plain', '- Order parts\n- Install parts\n- Test it'); const i = document.querySelector('.bd-t'); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  ok(await pg.$$eval('.bd-t', x => x.map(i => i.value).join('|')) === 'Order parts|Install parts|Test it', 'break down: pasting a list makes one row per line');
  await pg.selectOption('.bd-row:nth-child(2) .bd-o', String(M().find(m => m.Email === 'mateo.okafor.12@us.af.mil').Id));
  await pg.click('#bd-go'); await pg.waitForTimeout(1200);
  const subs = T().filter(t => t.ParentTaskId === down.Id);
  ok(subs.length === 3 && subs.every(t => t.Lane === 'Readiness' && t.IsCUI === true) && subs.some(t => t.Title === 'Install parts' && /Okafor/.test(t.OwnerName)), 'break down: creates all subtasks at once, keeping lane and CUI');
  // Delete a person (admin, test mode)
  const zed = M().find(m => m.Email === 'dev.quarles.ctr@us.af.mil');
  await as(people.morgan.Email); await tab('admin'); await pg.click('#ad-test'); await tab('org');
  await pg.click(`[data-act=person][data-id="${zed.Id}"] >> nth=0`); await pg.click('#pm-leave'); await pg.click('#pm-del-go'); await pg.click('#pm-del-go'); await pg.waitForTimeout(900);
  ok(!M().some(m => m.Id === zed.Id) && mock.recycled.some(m => m.Email === 'dev.quarles.ctr@us.af.mil'), 'test mode: delete a person (to the recycle bin)');
  await pg.click('#ech-testbtn');
  // Access group and backup
  ok((mock.groups['Echelon Users'] === undefined), 'no Echelon Users group yet');
  await as(people.morgan.Email, '?app=Echelon-Lists');
  ok(/Permissions[\s\S]*Missing[\s\S]*calloway@us\.af\.mil/.test(await pg.textContent('#echl')), 'lists tool: shows the access group is missing and who is in site Members');
  await pg.click('#echl-perm'); await pg.waitForTimeout(1500);
  const g = mock.groups['Echelon Users'];
  ok(mock.lists.Ech_ProfileNotes.readSecurity === 2 && mock.lists.Ech_ProfileNotes.writeSecurity === 2, 'lists tool: profile notes are private to whoever wrote them');
  ok(g && mock.roles.some(r => r.scope === 'web' && r.principal === g.Id && r.role === 1073741822) && mock.roles.some(r => r.scope === 'Ech_Tasks' && r.role === 1073741823) && !mock.roles.some(r => r.scope === 'AppRegistry') && mock.lists.Ech_Tasks.unique && !mock.lists.AppRegistry.unique, 'lists tool: Echelon Users can read the site and edit only the Ech_ lists (not AppRegistry)');
  await as(people.morgan.Email); await tab('org'); await pg.click(`${boxOf(tcU.Id)} > .obox-h .oadd`);
  await pg.fill('#gal-q', 'mcallister'); await pg.waitForTimeout(800); await pg.click('#gal-res [data-gal="0"]'); await idle();
  ok(g.users.includes('paige.mcallister@us.af.mil'), 'adding a person also gives them site access');
  await pg.click('#md-close'); await tab('admin'); await pg.click('#ac-sync'); await pg.waitForTimeout(1200);
  ok(g.users.includes('ashby@us.af.mil') && g.users.includes('calloway@us.af.mil'), 'one button gives everyone on the roster access');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#bk-json')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(bk.echelonBackup === 1 && bk.lists.Ech_Tasks.length === T().length && bk.lists.Ech_Members.length === M().length, 'backup: every list downloads as one JSON file');
  const [dc] = await Promise.all([pg.waitForEvent('download'), pg.click('#bk-csv')]);
  ok(/^\ufeff?Id,Title,Kind/.test(fs.readFileSync(await dc.path(), 'utf8')), 'backup: tasks download as CSV for Excel');
  const lucas = M().find(m => m.Email === 'paige.mcallister@us.af.mil');
  await tab('org'); await pg.click('[data-act=orgTab][data-tab=people]'); await pg.click(`[data-act=person][data-id="${lucas.Id}"] >> nth=0`); await pg.click('#pm-leave'); await pg.click('#pm-leave-go'); await pg.waitForTimeout(900);
  ok(!g.users.includes('paige.mcallister@us.af.mil'), 'marking someone departed takes away their site access');

  // ----- Delegation -----
  const tessaM = M().find(m => m.Email === 'tessa.lindqvist@us.af.mil'), mateoM = M().find(m => m.Email === 'mateo.okafor.12@us.af.mil');
  const kidsOf = (t) => T().filter(x => x.ParentTaskId === t.Id);
  const insp = addTask(Object.assign({ Title: 'Prep inspection', DueDate: day(6), Effort: 5 }, own(people.morgan)));
  await as(people.morgan.Email); await tab('delegate');
  ok(/Needs you[\s\S]*Prep inspection/.test(await pg.textContent('.needs')) && /Tasks/.test(await pg.textContent('.statseg')), 'Team tasks: what came down to me and is not handed out yet is at the top');
  await pg.click(`[data-act=delegate][data-id="${insp.Id}"] >> nth=0`);
  const teamRows = await pg.$$eval('.dlg-t', x => x.length);
  ok(teamRows === 4 && /SrA Brandt \(lead\)/.test(await pg.textContent('.modal')), 'simple: one task per team I oversee, each going to its lead');
  await pg.fill('#dlg-note', 'Binders first'); await pg.click('#dlg-go'); await pg.waitForTimeout(1200);
  ok(kidsOf(insp).length === 4 && kidsOf(insp).every(k => k.DelegatedById === people.morgan.Id && /Binders first/.test(k.Details)) && kidsOf(insp).some(k => k.OwnerMemberId === people.brandt.Id && k.Title === 'Prep inspection (Team C)'), 'simple: teams get their tasks, with my note, tracked as delegated by me');
  ok(!/Prep inspection/.test(await pg.$eval('main', e => (e.querySelector('.needs') || {}).textContent || '')), 'once handed out it leaves Needs you');
  await pg.click('[data-dview=tasks]');
  ok(/Prep inspection[\s\S]*0\/4 done/.test(await pg.textContent('main')) && await pg.$$eval('.tcard:has-text("Prep inspection") .apill', x => x.length) === 4, 'By task: the handed-out task with a pill for each team lead');
  const pass = addTask(Object.assign({ Title: 'Pass me down', DueDate: day(5) }, own(people.morgan)));
  await as(people.morgan.Email); await tab('delegate');
  await pg.click(`[data-act=delegate][data-id="${pass.Id}"] >> nth=0`); await pg.click('[data-act=dlgChoice][data-c=pass]');
  await pg.selectOption('#dlg-who', String(people.brandt.Id)); await pg.click('#dlg-go'); await idle();
  ok(pass.OwnerMemberId === people.brandt.Id && pass.DelegatedById === people.morgan.Id && mock.lists.Ech_TaskUpdates.items.some(u => u.TaskId === pass.Id && /passed it to SrA Brandt/.test(u.Note)), 'simple: pass the whole task to one person');
  await as(people.brandt.Email); await tab('delegate');
  ok(/Pass me down[\s\S]*from SSgt Morgan/.test(await pg.textContent('main')), 'the person it came down to sees who it came from');
  await pg.click(`[data-act=delegate][data-id="${pass.Id}"] >> nth=0`);
  ok(await pg.isChecked('[data-act=dlgChoice][data-c=each]') && await pg.$$eval('.dlg-p', x => x.length) === 2, 'a lead with no teams under them starts on "everyone next in chain"');
  await pg.click('#dlg-go'); await pg.waitForTimeout(900);
  ok(kidsOf(pass).length === 2 && kidsOf(pass).some(k => k.OwnerMemberId === tessaM.Id) && kidsOf(pass).some(k => k.OwnerMemberId === mateoM.Id), 'simple: everyone next in chain gets their own copy');
  const adv = addTask(Object.assign({ Title: 'Advanced job', DueDate: day(7) }, own(people.morgan)));
  await as(people.morgan.Email); await tab('delegate');
  await pg.click(`[data-act=delegate][data-mode=adv][data-id="${adv.Id}"] >> nth=0`);
  ok(await pg.$$eval('.dla-row', x => x.length) === 4, 'advanced: starts with a row per team lead');
  await pg.click('[data-dla=clear]'); await pg.click('[data-dla=all]');
  const allRows = await pg.$$eval('.dla-row', x => x.length);
  await pg.fill('.dla-row:first-child .dla-t', 'Custom piece'); await pg.selectOption('.dla-row:first-child .dla-p', 'Urgent'); await pg.fill('.dla-row:first-child .dla-d', 'Call me first');
  await pg.click('.dla-row:last-child .dla-x');
  await pg.click('#dla-go'); await pg.waitForTimeout(2000);
  ok(allRows > 4 && kidsOf(adv).length === allRows - 1 && kidsOf(adv).some(k => k.Title === 'Custom piece' && k.Priority === 'Urgent' && /Call me first/.test(k.Details)), 'advanced: everyone under me, edit any row, remove rows');
  // By person, by task, give a task
  addTask(Object.assign({ Title: 'Calloway late thing', DueDate: day(-2) }, own(people.calloway)));
  await as(people.morgan.Email); await tab('delegate');
  const board = await pg.textContent('.pboard');
  ok(/SrA Brandt[\s\S]*Pass me down/.test(board) && /TSgt Tessa Lindqvist/.test(board) && /Team C/.test(board), 'By person: everyone in my area, grouped by team, with their work');
  ok(/Calloway late thing/.test(await pg.textContent('.prow.has-late:has-text("TSgt Rhea Calloway")')), 'By person: overdue work is flagged on the person');
  await pg.click(`[data-tgrp="${tcU.Id}"]`);
  ok(!/TSgt Tessa Lindqvist/.test(await pg.textContent('.pboard')), 'By person: a team can be folded away');
  await pg.click(`[data-tgrp="${tcU.Id}"]`);
  await pg.click('[data-dtile=stuck]');
  const stuckTxt = await pg.textContent('.pboard');
  ok(/TSgt Rhea Calloway/.test(stuckTxt) && !/TSgt Tessa Lindqvist/.test(stuckTxt), 'Overdue or blocked tile shows only people with a problem');
  await pg.click('[data-dtile=stuck]');
  await pg.click(`[data-prow="${people.brandt.Id}"] >> nth=0`);
  await pg.fill(`.gv-t[data-mid="${people.brandt.Id}"]`, 'Quick job'); await pg.click(`[data-give="${people.brandt.Id}"]`); await idle();
  ok(T().some(t => t.Title === 'Quick job' && t.OwnerMemberId === people.brandt.Id && t.DelegatedById === people.morgan.Id), 'By person: give someone a task right from their row');
  await pg.fill('#dl-q', 'Quick job'); await pg.waitForTimeout(500);
  ok(await pg.$$eval('.prow', x => x.length) === 1, 'By person: find a person or task');
  await pg.fill('#dl-q', ''); await pg.waitForTimeout(500);
  await pg.click('[data-dview=tasks]');
  const byTask = await pg.textContent('main');
  ok(/Pass me down[\s\S]*Passed to SrA Brandt/.test(byTask) && /with their people/.test(byTask), 'By task: shows tasks passed whole and how far their people got');
  await pg.click(`[data-tcard="${pass.Id}"]`);
  ok(/TSgt Tessa Lindqvist/.test(await pg.textContent('.ttree')), 'By task: show every piece, all the way down');
  await pg.click('[data-dview=people]');
  // Priorities
  await pg.click(`[data-act=prioFor][data-id="${people.brandt.Id}"] >> nth=0`);
  const smithTasks = T().filter(t => t.OwnerMemberId === people.brandt.Id && t.Status !== 'Done' && t.Status !== 'Cancelled' && t.Kind !== 'Personal' && !t.AssignedSeatId);
  const p1 = smithTasks.find(t => t.Title === 'Prep inspection (Team C)'), p2 = smithTasks.find(t => t.Title === 'Pass me down');
  await pg.click(`[data-pmove=in][data-id="${p2.Id}"]`); await pg.click(`[data-pmove=in][data-id="${p1.Id}"]`); await pg.click(`[data-pmove=up][data-id="${p1.Id}"]`);
  await pg.click('#pr-save'); await pg.waitForTimeout(900);
  ok(p1.PriorityRank === 1 && p2.PriorityRank === 2 && /SSgt Morgan/.test(p1.RankedBy), 'Priorities: put tasks in order and save');
  await as(people.brandt.Email);
  ok(/Prep inspection \(Team C\)/.test(await pg.textContent('.next')) && /Priority 1\b/.test(await pg.textContent('.next')), 'their queue puts the #1 priority on top, marked');
  // Team dashboard
  await tab('team');
  ok(/Team C/.test(await pg.textContent('main')) && await pg.isVisible('#tm-edit'), 'Team tab: a lead gets their team board and can edit it');
  await pg.click('#tm-edit'); await pg.click('[data-act=wgal]'); await pg.click('[data-act=blkNew][data-kind=note]');
  await pg.fill('#bk-title', 'Welcome'); await pg.fill('#bk-text', '# Hey team\n**Read this** first\n- PT Tuesday\nhttps://example.mil'); await pg.click('#bk-save'); await idle();
  await pg.click('[data-act=wgal]'); await pg.click('[data-act=blkNew][data-kind=deadline]'); await pg.fill('#bk-title', 'UEI'); await pg.fill('#bk-due', day(4)); await pg.click('#bk-save'); await idle();
  await pg.click('[data-act=wgal]'); await pg.click('[data-act=blkNew][data-kind=list]'); await pg.fill('#bk-title', 'Bring'); await pg.fill('#re-rows .red:last-child .re-t', 'Badge'); await pg.click('#re-add'); await pg.fill('#re-rows .red:last-child .re-t', 'Laptop'); await pg.check('#re-rows .red:last-child .re-done'); await pg.click('#bk-save'); await idle();
  await pg.click('[data-act=wgal]'); await pg.click('[data-act=blkNew][data-kind=reward]'); await pg.fill('#bk-title', 'Down day'); await pg.fill('#bk-goal', '4'); await pg.fill('#bk-prog', '4'); await pg.click('#bk-save'); await idle();
  await pg.click('[data-act=wgal]'); await pg.click('.wg-adv summary'); await pg.click('[data-act=blkNew][data-kind=html]'); await pg.fill('#bk-title', 'Banner'); await pg.fill('#bk-html', '<h1 style="color:red">Go team</h1><script>parent.x=1</script>'); await pg.click('#bk-save'); await idle();
  const D = () => mock.lists.Ech_DashBlocks.items;
  ok(D().length === 5 && D().every(b => b.UnitId === tcU.Id) && D().find(b => b.Kind === 'deadline').Pinned === true, 'dashboard: notes, deadline (pinned), list, reward, free-form blocks saved');
  const boardHtml = await pg.innerHTML('.wgrid');
  ok(/<h4>Hey team<\/h4>/.test(boardHtml) && /<b>Read this<\/b>/.test(boardHtml) && /earned/.test(boardHtml) && await pg.$eval('.hframe', f => f.getAttribute('sandbox') === ''), 'dashboard: formatting works, reward shows earned, HTML runs in a sandbox with scripts off');
  await pg.click(`[data-bmove=up][data-id="${D()[1].Id}"]`); await idle();
  ok(D()[1].SortOrder < D()[0].SortOrder, 'dashboard: reorder blocks');
  await pg.click(`[data-bsize="${D()[0].Id}"]`); await idle();
  ok(D()[0].Width === 'full', 'widgets: resize from the board');
  await pg.click(`[data-bpin="${D()[2].Id}"]`); await idle();
  ok(D()[2].Pinned === true, 'widgets: one tap puts a widget on everyone\'s queue');
  await pg.click('#tm-edit');
  await pg.check(`[data-litem="${D()[2].Id}:0"]`); await idle();
  ok(JSON.parse(D()[2].Body).items[0].done === true, 'dashboard: a lead can tick list items');
  await as(tessaM.Email);
  const side = await pg.textContent('.qside');
  ok(/From your team/.test(side) && /UEI/.test(side) && /Bring/.test(side) && !/Hey team/.test(side), 'widgets marked Queue show beside the airman\'s queue, others stay on the board');
  ok(/My calendar/.test(side) && /Nothing on the calendar/.test(side), 'queue: my calendar for today sits beside the queue');
  await tab('team');
  ok(/Hey team/.test(await pg.textContent('main')) && !(await pg.$('#tm-edit')) && await pg.isDisabled(`[data-litem], .li input`), 'airmen see their lead\'s board but cannot change it');
  // Profiles
  await as(people.brandt.Email); await tab('delegate'); await pg.click(`[data-prow="${tessaM.Id}"] >> nth=0`);
  await pg.click(`[data-act=prof][data-id="${tessaM.Id}"]`);
  await pg.fill('#pf-new', 'Phone'); await pg.click('#pf-add'); await idle();
  await pg.fill('#pf-new', 'Shirt size'); await pg.selectOption('#pf-scope', String(tcU.Id)); await pg.click('#pf-add'); await idle();
  await pg.fill('.pf-v[data-field="Phone"]', '555-0100'); await pg.fill('.pf-v[data-field="Shirt size"]', 'M'); await pg.click('#pf-save'); await idle();
  await pg.fill('#pf-note', 'Crushed the switch install'); await pg.click('#pf-note-add'); await idle();
  const N = () => mock.lists.Ech_ProfileNotes.items;
  ok(N().some(n => n.Kind === 'Value' && n.MemberId === tessaM.Id && n.Field === 'Phone' && n.Value === '555-0100' && n.AuthorEmail === 'brandt@us.af.mil') && N().some(n => n.Kind === 'Note' && /switch install/.test(n.Value)), 'profile: custom details and notes saved for one troop');
  await pg.click('#md-close'); await pg.click(`[data-prow="${mateoM.Id}"] >> nth=0`); await pg.click(`[data-act=prof][data-id="${mateoM.Id}"]`);
  ok(await pg.$('.pf-v[data-field="Shirt size"]') && !(await pg.$('.pf-v[data-field="Phone"]')), 'profile: a team field shows up for everyone on that team');
  await as(people.calloway.Email);
  ok(!(await pg.$(`[data-act=prof][data-id="${tessaM.Id}"]`)), 'profiles are only for people in your area');

  // ----- Admin tab -----
  await as(people.morgan.Email); await tab('admin');
  ok(/Echelon-Lists/.test(await pg.getAttribute('#ad-lists', 'href')) && /Recycle bin/.test(await pg.textContent('main')), 'Admin tab: list checker link and SharePoint shortcuts');
  await as(people.calloway.Email);
  ok(!(await pg.$('[data-nav=admin]')), 'non-owners have no Admin tab');
  // ----- Customize my queue -----
  await as(people.brandt.Email); await pg.click('#lk-open');
  await pg.click('[data-lk=accent][data-v="#0f766e"]'); await pg.selectOption('#lk-font', { label: 'Verdana (wide, easy to read)' });
  await pg.fill('#lk-title', 'Brandt HQ'); await pg.fill('#lk-motto', 'One thing at a time'); await pg.click('[data-lk=banner][data-v=ocean]');
  ok(/Brandt HQ/.test(await pg.textContent('.qbanner')), 'customize: the queue changes behind the window as you go');
  await pg.click('#lk-save'); await idle();
  const sp = JSON.parse(people.brandt.Prefs || '{}');
  ok(sp.accent === '#0f766e' && /Verdana/.test(sp.font) && sp.banner === 'ocean' && sp.title === 'Brandt HQ', 'customize: saved on their own roster item');
  await as(people.brandt.Email);
  ok(/Brandt HQ/.test(await pg.textContent('.qbanner')) && /One thing at a time/.test(await pg.textContent('.qbanner')) && /Verdana/.test(await pg.$eval('#ech', e => e.style.fontFamily)) && await pg.$eval('#ech', e => e.style.getPropertyValue('--acc')) === '#0f766e', 'customize: their look comes back next time');
  await as(people.ashby.Email);
  ok(!/Brandt HQ/.test(await pg.textContent('main')) && !(await pg.$eval('#ech', e => e.style.fontFamily)), 'customize: nobody else sees it');
  for (let i = 0; i < 6; i++) addTask(Object.assign({ Title: 'Calm filler ' + i, DueDate: day(9 + i), Lane: 'Training', Effort: 2 }, own(people.ashby)));
  await as(people.ashby.Email); await pg.click('#lk-open'); await pg.check('[data-lkc=calm]'); await pg.click('#lk-save'); await idle();
  ok(await pg.$eval('#ech', e => e.classList.contains('calm')) && await pg.$$eval('.ql > li', x => x.length) === 4 && await pg.isVisible('#q-more'), 'calm view: shorter list with Show more');
  ok(!/pts</.test(await pg.innerHTML('.ql')) && !/>Training</.test(await pg.innerHTML('.ql')), 'calm view: fewer tags (no points or lane)');
  await pg.click('#q-more');
  ok(await pg.$$eval('.ql > li', x => x.length) > 4, 'calm view: Show more shows everything');

  // ----- Team status, tips -----
  await as(people.morgan.Email); await pg.click('[data-nav=status]');
  ok(await pg.isVisible('.statseg') && await pg.getAttribute('.e-nav [data-nav=status]', 'aria-current') === 'page', 'Team status: one tab with Overview, Workload, Status board, Coverage inside');
  await pg.click('.statseg [data-nav=workload]');
  ok(await pg.getAttribute('.e-nav [data-nav=status]', 'aria-current') === 'page' && await pg.getAttribute('.statseg [data-nav=workload]', 'aria-selected') === 'true', 'Team status: switching sections keeps you in the tab');
  await as(tessaM.Email);
  ok(/Tip 1 of 3/.test(await pg.textContent('.tour')), 'first-run tips show for a new person');
  await pg.click('#tour-next'); await pg.click('#tour-next');
  ok(/Calendar and log/.test(await pg.textContent('.tour')), 'tips: next tip');
  await pg.click('#tour-next'); await idle();
  ok(!(await pg.$('.tour')) && JSON.parse(tessaM.Prefs).tour === 1, 'tips: Got it hides them for good');
  await as(tessaM.Email);
  ok(!(await pg.$('.tour')), 'tips: they do not come back');
  // ----- My own order and snooze -----
  const oA = addTask(Object.assign({ Title: 'Order A', DueDate: day(20) }, own(tessaM))), oB = addTask(Object.assign({ Title: 'Order B', DueDate: day(21) }, own(tessaM))), oC = addTask(Object.assign({ Title: 'Order C', DueDate: day(22) }, own(tessaM)));
  await as(tessaM.Email);
  const qTitles = () => pg.$$eval('.ql > li .t', x => x.map(e => e.textContent.trim()));
  let qt = await qTitles();
  ok(qt.findIndex(t => /Order A/.test(t)) < qt.findIndex(t => /Order B/.test(t)), 'my order: starts by due date');
  await pg.click(`[data-qmove=down][data-key="task:${oA.Id}"]`); await idle();
  qt = await qTitles();
  ok(qt.findIndex(t => /Order B/.test(t)) < qt.findIndex(t => /Order A/.test(t)) && JSON.parse(tessaM.Prefs).order.includes(`task:${oA.Id}`), 'my order: move a task down, saved');
  await as(tessaM.Email); qt = await qTitles();
  ok(qt.findIndex(t => /Order B/.test(t)) < qt.findIndex(t => /Order A/.test(t)), 'my order: stays after a refresh');
  await menus(); await pg.click(`[data-act=snooze][data-key="task:${oC.Id}"]`); await pg.click('[data-snz] >> nth=0'); await idle();
  ok(!(await qTitles()).some(t => /Order C/.test(t)) && /Snoozed \(1\)/.test(await pg.textContent('main')), 'snooze: Later hides it until the day picked');
  await pg.click('summary >> text=Snoozed'); await pg.click(`[data-unsnooze="task:${oC.Id}"]`); await idle();
  ok((await qTitles()).some(t => /Order C/.test(t)), 'snooze: bring it back');
  // ----- Kudos and work you led -----
  oA.Status = 'Done'; oA.CompletedAt = new Date().toISOString();
  const kimCopy = T().find(t => t.Title === 'Pass me down' && t.OwnerMemberId === tessaM.Id); kimCopy.Status = 'Done'; kimCopy.CompletedAt = new Date().toISOString();
  await as(people.brandt.Email); await tab('delegate'); await pg.click('[data-dview=done]');
  ok(/Done by your people[\s\S]*Today[\s\S]*Order A/.test(await pg.textContent('main')), 'Done view: what their people finished, by day, today first');
  await pg.click(`[data-act=kudos][data-id="${oA.Id}"]`); await pg.click('[data-kq] >> nth=1'); await pg.click('#kd-go'); await idle();
  ok(mock.lists.Ech_TaskUpdates.items.some(u => u.Title === 'Kudos' && u.TaskId === oA.Id && /Above and beyond/.test(u.Note)) && /Kudos sent/.test(await pg.textContent('main')), 'kudos: sent');
  await pg.click('[data-nav=log]');
  ok(/Work you led[\s\S]*Led TSgt Tessa Lindqvist to complete Pass me down/.test(await pg.textContent('main')), 'My log: work you led');
  await as(tessaM.Email);
  ok(/SrA Brandt[\s\S]*Above and beyond/.test(await pg.textContent('.kudos')), 'kudos: shows on their queue');
  await pg.click('#kd-seen'); await idle();
  ok(!(await pg.$('.kudos')), 'kudos: Got it clears it');
  await pg.click('[data-nav=log]');
  ok(/Recognized by SrA Brandt: Above and beyond/.test(await pg.textContent('main')), 'kudos: in their log for the EPB');
  // ----- Weekly recap (day set by the team lead) -----
  await as(people.brandt.Email); await tab('team'); await pg.click(`[data-act=tset][data-id="${tcU.Id}"]`);
  await pg.selectOption('#ts-recap', String(new Date().getDay())); await pg.click('#ts-save'); await idle();
  ok(JSON.parse(tcU.Settings).recapDay === new Date().getDay(), 'recap: a lead sets the day for their team');
  await as(tessaM.Email);
  ok(/Your week[\s\S]*Order A/.test(await pg.textContent('.recap')) && /1 kudos/.test(await pg.textContent('.recap')), 'recap: shows on that day with the week\'s work and kudos');
  await pg.click('#rc-hide'); await idle();
  ok(!(await pg.$('.recap')), 'recap: hide until next week');
  await pg.click('[data-nav=log]'); await pg.click('#lg-week');
  ok(/Your week/.test(await pg.textContent('main')), 'recap: any time from My log');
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
  ok(/Mateo Okafor[\s\S]*from their schedule/.test(await pg.textContent('.acl')), 'accountability: people on their schedule are filled in');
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
  ok(/NCOIC/.test(await pg.textContent('.e-who')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 7, 'empty roster: first person in gets NCOIC to set it up');
  mock.lists.Ech_Members.items = roster;
  // ----- v0.0.4: WAR, team lead seat, rank check, usage, report a problem -----
  await as(people.ashby.Email); await pg.click('[data-nav=log]');
  await pg.fill('#lg-title', 'Fixed the CC printer'); await pg.fill('#lg-det', 'Staff meeting slides printed on time'); await pg.fill('#lg-cust', 'Squadron CC'); await pg.selectOption('#lg-lvl', 'High'); await pg.click('#lg-add'); await idle();
  const wr = T().find(t => t.Title === 'Fixed the CC printer');
  ok(wr && wr.OnWar === true && wr.Customer === 'Squadron CC' && wr.Importance === 'High', 'WAR: log entry saved with customer, impact and importance');
  await pg.click(`[data-act=war][data-id="${wr.Id}"]`); await pg.selectOption('#wr-l', 'Critical'); await pg.click('#wr-save'); await idle();
  ok(wr.Importance === 'Critical', 'WAR: edit an entry from My log');
  await as(people.calloway.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=war]');
  ok(/Squadron CC[\s\S]*Fixed the CC printer[\s\S]*Critical/.test(await pg.textContent('.wtab')) && (await pg.$$eval('.statseg', x => x.length)) === 1, 'WAR: the lead sees the week for their area');
  const posTL = mock.lists.Ech_Positions.items.length + 1;
  mock.lists.Ech_Positions.items.push({ Id: posTL, Title: 'Team lead, Team A', UnitId: units.ta.Id, SeatType: 'TeamLead', IsLead: true });
  mock.lists.Ech_Assignments.items.push({ Id: mock.lists.Ech_Assignments.items.length + 100, Title: 'TL', PositionId: posTL, PositionName: 'Team lead, Team A', UnitId: units.ta.Id, MemberId: people.ashby.Id, MemberName: people.ashby.Title, AssignType: 'Primary', EndDate: '' });
  await as(people.ashby.Email);
  ok(/Team lead/.test(await pg.textContent('.e-who')) && await pg.isVisible('[data-nav=status]'), 'team lead seat: hands out work, labelled Team lead, not Supervisor');
  await as(people.morgan.Email); await tab('admin');
  ok(!/Usage/.test(await pg.textContent('main')) && !(await pg.$('#us-send')), 'Admin: usage and stats email are hidden for now');
  mock.gal.find(g => g.email === 'ashby@us.af.mil').display = 'ASHBY, HAL A SrA USAF ACC 99 XS/SCOO';
  await pg.click('#rk-go'); await pg.waitForSelector('[data-rkfix], .card:has-text("Everyone matches")', { timeout: 15000 });
  const rk = await pg.textContent('main');
  ok(/Ashby[\s\S]*SrA/.test(rk), 'rank check: finds a promotion in the address book');
  const rvId = people.ashby.Id; await pg.click(`[data-rkfix="${rvId}"]`); await idle();
  ok(/^SrA /.test(M().find(m => m.Id === rvId).Title), 'rank check: update puts the new rank on the name');
  ok(/v0\.0\.\d+/.test(await pg.textContent('.efoot')) && !(await pg.$('.efoot [data-act=bug]')), 'footer shows the version; Report a problem is hidden for now');
  // ----- v0.0.6: an NCOIC (not a site owner) edits their own work center -----
  const UN = mock.lists.Ech_Units.items, flightU = { Id: UN.reduce((n, u) => Math.max(n, u.Id), 0) + 1, Title: 'Flight HQ', SortOrder: 0 };
  UN.push(flightU); const wcParent = units.wc.ParentUnitId; units.wc.ParentUnitId = flightU.Id;
  mock.admins.delete(people.morgan.Email);
  await as(people.morgan.Email);
  ok(await pg.isVisible('[data-nav=org]') && !(await pg.$('[data-nav=admin]')), 'NCOIC (not a site owner) gets the Work center tab, not Admin');
  ok(/NCOIC/.test(await pg.textContent('.e-who')) && !/App admin/.test(await pg.textContent('.e-who')), 'header: NCOIC and app admin are separate labels');
  await tab('org');
  const orgTxt = await pg.textContent('main');
  ok(/Your area/.test(orgTxt) && /Team A/.test(orgTxt) && !/Flight HQ/.test(orgTxt) && !(await pg.$('[data-tab=import]')), 'NCOIC sees only their area, no import or table tools');
  await pg.click(`[data-act=addTo][data-id="${units.wc.Id}"]`); await pg.click('[data-act=addMode][data-mode=team]');
  ok(await pg.isDisabled('#at-tparent') && !(await pg.$('#at-del')), 'NCOIC cannot move or delete the top of their area');
  await pg.click('#md-close');
  await pg.click(`[data-act=addTo][data-id="${units.tb.Id}"]`); await pg.click('[data-act=addMode][data-mode=team]');
  const tbOpts = await pg.$$eval('#at-tparent option', o => o.map(x => x.textContent));
  ok(!tbOpts.some(t => /Flight HQ|Top level/.test(t)) && !!(await pg.$('#at-del')), 'NCOIC can move teams only inside their area, and delete teams under them');
  await pg.fill('#at-tname', 'Team Bravo 2'); await pg.click('#at-team-go'); await idle();
  ok(units.tb.Title === 'Team Bravo 2', 'NCOIC renames a team in their area');
  mock.admins.add(people.morgan.Email); units.wc.ParentUnitId = wcParent; UN.splice(UN.indexOf(flightU), 1);
  // ----- v0.0.9: care depth, recap, training never moved, widget picker -----
  await as(people.morgan.Email); await tab('delegate'); await pg.click('[data-depth=mine]');
  const mineTxt = await pg.textContent('.pboard');
  ok(/Calloway/.test(mineTxt) && !/Ashby/.test(mineTxt), 'Team tasks, My level: the leads under me, not their people');
  await pg.click('[data-depth=all]');
  ok(/Ashby/.test(await pg.textContent('.pboard')), 'Team tasks, Everyone below: the whole area');
  const cbt = T()[0]; const trainT = { Id: T().reduce((n, t) => Math.max(n, t.Id), 0) + 1, Title: 'Finish Cyber Awareness CBT', Kind: 'Task', Lane: 'Training', Status: 'Done', OwnerMemberId: people.ashby.Id, OwnerName: people.ashby.Title, DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title, CompletedAt: new Date().toISOString(), DueDate: day(0), UnitId: units.ta.Id, TeamName: 'Team A' };
  T().push(trainT);
  await as(people.morgan.Email); await pg.click('[data-nav=log]'); await pg.click('#lg-week');
  ok(!/Led A1C Ashby to complete Finish Cyber Awareness CBT/.test(await pg.textContent('main')), 'recap: no credit for "leading" someone through a CBT');
  T().splice(T().indexOf(trainT), 1);
  const rfiT = Object.assign({}, trainT, { Id: trainT.Id + 1, Title: 'Attending the potluck?', Kind: 'RFI', Lane: 'Admin', OwnerMemberId: people.morgan.Id, OwnerName: people.morgan.Title, DelegatedById: 0 }); T().push(rfiT);
  await as(people.morgan.Email); await pg.click('[data-nav=log]'); await pg.click('#lg-week');
  ok(!/Attending the potluck/.test(await pg.textContent('main')), 'recap and log: answering a question (RFI) is not an accomplishment');
  T().splice(T().indexOf(rfiT), 1);
  await tab('team'); if (!(await pg.$('.wgrid.editing'))) await pg.click('#tm-edit'); await pg.click('[data-act=wgal]');
  ok(await pg.$$eval('[data-tpl]', x => x.length) >= 6 && /Share information/.test(await pg.textContent('.modal')) && /Track progress/.test(await pg.textContent('.modal')), 'widget picker: examples first, then blank widgets grouped by purpose');
  await pg.click('[data-tpl="4"]');
  ok(await pg.$$eval('#re-rows .red', x => x.length) === 3 && /Quick links/.test(await pg.textContent('#bk-prev')), 'widget editor: example filled in, links as rows, live preview');
  await pg.fill('#bk-title', 'Our links'); await pg.click('#re-add'); await pg.fill('#re-rows .red:last-child .re-l', 'Help desk'); await pg.fill('#re-rows .red:last-child .re-u', 'https://help.example.mil');
  ok(/Our links/.test(await pg.textContent('#bk-prev')) && /Help desk/.test(await pg.textContent('#bk-prev')), 'widget editor: preview updates as you type');
  await pg.click('[data-bksz=full]'); await pg.click('[data-bkc=green]'); await pg.click('#bk-save'); await idle();
  const nw = mock.lists.Ech_DashBlocks.items.find(b => b.Title === 'Our links');
  ok(nw && nw.Width === 'full' && nw.Color === 'green' && JSON.parse(nw.Body).links.length === 4, 'widget editor: size, color and rows save');
  // ----- v0.0.11: only people with someone under them break tasks down; everyone gets a checklist -----
  const myT = addTask(Object.assign({ Title: 'Eberly solo task', Effort: 3 }, own(people.eberly)));
  const openViaSearch = async (t) => { await search(t.Title); await pg.click(`main [data-act=openModal][data-id="${t.Id}"]`); await pg.waitForTimeout(200); };
  await as(people.eberly.Email); await openViaSearch(myT);
  ok(!(await pg.$('#sub-title')) && await pg.$eval('#md-eff', e => e.disabled) && !(await pg.$('#md-owner')), 'an Airman with nobody under them cannot break a task down, change its points or reassign it');
  await pg.fill('#st-new', 'Find the spare'); await pg.click('#st-add'); await idle(); await pg.fill('#st-new', 'Swap it'); await pg.click('#st-add'); await idle();
  await pg.check('[data-step="0"]'); await idle();
  ok(/1 of 2/.test(await pg.textContent('.modal')) && !/\[\{/.test(await pg.textContent('.modal')) && T().filter(t => t.ParentTaskId === myT.Id).length === 0, 'checklist: steps on your own task, no new tasks, not in history');
  await pg.click('#md-close'); await pg.fill('#ech-srch', ''); await as(people.calloway.Email); await openViaSearch(myT);
  ok(!!(await pg.$('#sub-title')) && !(await pg.$eval('#md-eff', e => e.disabled)), 'a supervisor can break it down and set points');
  await pg.click('#md-close'); await pg.fill('#ech-srch', ''); await pg.keyboard.press('Enter');
  // ----- v0.0.10: groups -----
  const GR = () => mock.lists.Ech_Groups.items, GM = () => mock.lists.Ech_GroupMembers.items;
  await as(people.calloway.Email); await pg.click('[data-nav=groups]'); await pg.click('[data-gact=new]');
  await pg.fill('#gr-title', 'Climate Council'); await pg.fill('#gr-desc', 'Talk freely'); await pg.check('[name=gr-priv][value=Private]'); await pg.click('#gr-save'); await idle();
  const cg = GR().find(g => g.Title === 'Climate Council');
  ok(cg && cg.Privacy === 'Private' && GM().some(x => x.GroupId === cg.Id && x.MemberId === people.calloway.Id && x.Role === 'Owner' && x.Status === 'Member'), 'groups: start a private group, starter is the owner');
  await pg.click('[data-gopen="0"]'); await pg.click('[data-gact=new]'); await pg.fill('#gr-title', 'Run Club'); await pg.click('#gr-save'); await idle();
  await as(people.ashby.Email); await pg.click('[data-nav=groups]');
  ok(/Climate Council/.test(await pg.textContent('main')) && /Run Club/.test(await pg.textContent('main')), 'groups: everyone can see public and private groups to join');
  const ccard = (t) => `.gcard:has-text("${t}")`;
  await pg.click(`${ccard('Run Club')} [data-gact=join]`); await idle();
  ok(GM().some(x => x.MemberId === people.ashby.Id && x.Status === 'Member' && GR().find(g => g.Id === x.GroupId).Title === 'Run Club'), 'groups: join a public group in one click');
  await pg.click(`${ccard('Climate Council')} [data-gact=ask]`); await idle();
  ok(GM().some(x => x.MemberId === people.ashby.Id && x.GroupId === cg.Id && x.Status === 'Requested') && /Requested/.test(await pg.textContent(ccard('Climate Council'))), 'groups: ask to join a private group');
  await pg.click('[data-gopen="' + cg.Id + '"]');
  ok(/This group is private/.test(await pg.textContent('main')) && !(await pg.$('#gt-title')), 'groups: private group hides its tasks and members until you are in');
  await as(people.calloway.Email);
  ok(/Groups\s*1/.test(await pg.textContent('.e-nav')), 'groups: owner sees a badge for waiting requests');
  await pg.click('[data-nav=groups]'); await pg.click('[data-gact=approve]'); await idle();
  ok(GM().filter(x => x.MemberId === people.ashby.Id && x.GroupId === cg.Id).pop().Status === 'Member', 'groups: owner approves the request');
  await as(people.ashby.Email); await pg.click('[data-nav=groups]'); await pg.click('[data-gopen="' + cg.Id + '"]');
  await pg.fill('#gt-title', 'Draft survey'); await pg.click('[data-gact=task]'); await idle();
  const gt = T().find(t => t.Title === 'Draft survey');
  ok(gt && gt.GroupId === cg.Id && gt.OwnerMemberId === people.ashby.Id, 'groups: members add group tasks');
  await pg.click('[data-nav=queue]');
  ok(/Climate Council/.test(await pg.textContent('main')), 'groups: group tasks land on your queue with the group name');
  pg.once('dialog', d => d.accept()); await pg.click('[data-nav=groups]'); await pg.click('[data-gact=leave]'); await idle();
  ok(GM().filter(x => x.MemberId === people.ashby.Id && x.GroupId === cg.Id).pop().Status === 'Left', 'groups: leave a group');
  // ----- v0.0.11: announcement groups, reach, group panel, blocked reasons -----
  await as(people.calloway.Email); await pg.click('[data-nav=groups]'); await pg.click('[data-gopen="0"]').catch(() => {}); await pg.click('[data-gact=new]');
  await pg.fill('#gr-title', 'Shirt notes'); await pg.check('[name=gr-post][value=Owners]'); await pg.click('#gr-save'); await idle();
  const an = GR().find(g => g.Title === 'Shirt notes');
  ok(an && an.Posting === 'Owners' && an.Reach === 'all', 'groups: announcement group (owners post)');
  await pg.fill('#gp-body', 'Volunteers needed Saturday'); await pg.check('#gp-urgent'); await pg.click('[data-gact=post]'); await idle();
  ok(mock.lists.Ech_GroupPosts.items.some(x => x.GroupId === an.Id && x.Urgent === true && /Volunteers needed/.test(x.Body)), 'groups: owner posts an urgent announcement');
  await pg.click('[data-gopen="0"]'); await pg.click('[data-gact=new]'); await pg.fill('#gr-title', 'Secret squirrel'); await pg.selectOption('#gr-reach', 'hidden'); await pg.click('#gr-save'); await idle();
  await pg.click('[data-gopen="0"]'); await pg.click('[data-gact=new]'); await pg.fill('#gr-title', 'Team A only'); await pg.selectOption('#gr-reach', 'unit:' + units.ta.Id); await pg.click('#gr-save'); await idle();
  const taM = mock.lists.Ech_Members.items.find(m => m.UnitId === units.ta.Id && m.Id !== people.calloway.Id && !m.DepartedOn);
  await as(taM.Email); await pg.click('[data-nav=groups]'); await pg.click('[data-gopen="0"]').catch(() => {});
  await pg.click(`.gcard:has-text("Shirt notes") [data-gact=join]`); await idle();
  let gtxt = await pg.textContent('main');
  ok(!/Secret squirrel/.test(gtxt) && /Team A only/.test(gtxt), 'groups: invite-only groups stay hidden; team-only groups show to that team');
  await pg.click(`.gcard [data-gopen="${an.Id}"]`);
  ok(!(await pg.$('#gp-body')) && /Volunteers needed Saturday/.test(await pg.textContent('main')), 'groups: members read announcements but cannot post');
  const vpost = mock.lists.Ech_GroupPosts.items.find(x => /Volunteers needed/.test(x.Body));
  await pg.fill(`#grr-${vpost.Id}`, 'Count me in'); await pg.click(`[data-gact=reply][data-rid="${vpost.Id}"]`); await idle();
  ok(mock.lists.Ech_GroupPosts.items.some(x => x.ReplyTo === vpost.Id && x.Body === 'Count me in') && /Count me in/.test(await pg.textContent('.greps')), 'groups: members can reply to an announcement');
  await as(people.calloway.Email); await pg.click('[data-nav=groups]'); await pg.click(`[data-gopen="${an.Id}"]`).catch(() => {});
  if (!(await pg.$('#gp-body'))) { await pg.click('[data-gopen="0"]').catch(() => {}); await pg.click(`.gcard [data-gopen="${an.Id}"]`); }
  await pg.fill('#gp-body', 'Need 1 person to run the coffee table Friday'); await pg.check('#gp-take'); await pg.fill('#gp-slots', '1'); await pg.click('[data-gact=post]'); await idle();
  const tpost = mock.lists.Ech_GroupPosts.items.find(x => /coffee table/.test(x.Body));
  ok(tpost && tpost.Slots === 1, 'groups: a post can be an open task people take on');
  await as(taM.Email); await pg.click('[data-nav=queue]');
  await pg.click(`.side-grp [data-gact=take][data-rid="${tpost.Id}"]`); await idle();
  const took = T().find(t => t.FromPostId === tpost.Id);
  ok(took && took.OwnerMemberId === taM.Id && took.GroupId === an.Id, 'groups: Take it on makes a group task for that person');
  ok(/You took this/.test(await pg.textContent('.side-grp')) && /coffee table/.test(await pg.textContent('.side-grp')), 'groups: the taken task shows in your group tasks beside the queue');
  await pg.click('[data-nav=queue]');
  ok(/Volunteers needed Saturday/.test(await pg.textContent('.side-grp')), 'groups: urgent posts show in the groups panel beside the queue');
  await as(people.fairbanks.Email); await pg.click('[data-nav=groups]'); await pg.click('[data-gopen="0"]').catch(() => {});
  gtxt = await pg.textContent('main');
  ok(!/Team A only/.test(gtxt), 'groups: a team-only group does not show to other teams');
  const gtask = T().find(t => t.Title === 'Draft survey');
  await as(people.ashby.Email); await pg.click('[data-nav=queue]');
  ok(!/Draft survey/.test(await pg.textContent('.qmain')), 'groups: group tasks stay out of the main queue');
  const blk = addTask(Object.assign({ Title: 'Stuck on parts', Status: 'Blocked' }, own(people.eberly)));
  mock.lists.Ech_TaskUpdates.items.push({ Id: 99990, Title: 'Status: Blocked', TaskId: blk.Id, AuthorName: 'x', Note: 'Status: Open to Blocked. Note: Waiting on supply', CreatedAt: new Date().toISOString() });
  await as(people.eberly.Email); await pg.click('[data-nav=queue]');
  ok(/Waiting on supply/.test(await pg.textContent('main')), 'blocked tasks show what they are waiting on');
  const num = (v) => Number(v) || 0;
  // ----- queue position and moving work up (replaces Copy Nudge) -----
  const ashT = addTask(Object.assign({ Title: 'Read the new policy', Kind: 'Mass', DueDate: day(3), DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title }, own(people.eberly)));
  const lqM = mock.lists.Ech_Members.items.find(m => m.Title === 'SrA Lindqvist') || people.brandt;
  addTask(Object.assign({ Title: 'Read the new policy', Kind: 'Mass', DueDate: day(3), DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title }, own(lqM)));
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]'); await pg.click('[data-act=board]:has-text("Read the new policy")');
  const wtxt = await pg.textContent('.qwait');
  ok(/in their queue/.test(wtxt) && !/Copy Nudge/.test(await pg.textContent('main')), 'tracker: shows where the task sits in each person\'s queue (no Copy Nudge)');
  const supA = (() => { const rk = { 'Temp Fill': 0, Acting: 1, Primary: 2 }; return mock.lists.Ech_Assignments.items.filter(a => a.UnitId === people.eberly.UnitId && /Supervisor|Lead/.test(a.PositionName) && (!a.EndDate || a.EndDate >= day(0))).sort((x, y) => (rk[x.AssignType] ?? 3) - (rk[y.AssignType] ?? 3))[0]; })();
  const askBtn = await pg.$(`[data-bumpask="${ashT.Id}"]`), goBtn = await pg.$(`[data-bumpgo="${ashT.Id}"]`);
  if (askBtn) {
    pg.once('dialog', d => d.accept('Inspection is Monday')); await askBtn.click(); await idle();
    ok(upd(ashT.Id).some(u => u.Title === 'Move up request' && /Inspection/.test(u.Note)), 'higher in the chain: asks the supervisor to move it up');
    const sup = mock.lists.Ech_Members.items.find(m => m.Id === supA.MemberId);
    await as(sup.Email); await pg.click('[data-nav=queue]');
    ok(/Asked to move work up/.test(await pg.textContent('main')), 'supervisor sees the request on their queue');
    await pg.click(`[data-bump=yes][data-id="${ashT.Id}"]`); await idle();
    ok(num(ashT.PriorityRank) === 1 && upd(ashT.Id).some(u => u.Title === 'Move up agreed'), 'supervisor agrees and it goes to the top of their queue');
  } else ok(false, 'expected the ask path for someone two levels down');
  // ----- accountability: who takes it, every roll call, alert times, team split -----
  const acSet = (u, o) => { u.Settings = JSON.stringify(Object.assign(JSON.parse(u.Settings || '{}'), o)); };
  const acUn = mock.lists.Ech_Units.items, acWc = acUn.find(u => u.Id === units.wc.Id), acTa = acUn.find(u => u.Id === units.ta.Id);
  acSet(acTa, { acct: { on: true, mode: 'time', time: '07:30', lateTo: 'sup' } });
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]');
  ok(await pg.$$eval('#ac-unit option', o => o.some(x => x.value === 'all') && o.some(x => /\(view\)/.test(x.textContent))), 'roll call: dropdown lists every roll call; ones you do not take are view only');
  await pg.selectOption('#ac-unit', String(units.ta.Id));
  ok(!(await pg.$('#ac-save')) && /only that team's leads take it/.test(await pg.textContent('main')), 'roll call: a higher level watches another team\'s roll call but cannot take it');
  await pg.selectOption('#ac-unit', 'all');
  ok(/Every roll call/.test(await pg.textContent('main')), 'roll call: every roll call at a glance');
  await pg.click('[data-actab=trends]'); await pg.selectOption('#ac-scope', String(units.wc.Id));
  ok(/By team, last 30 days/.test(await pg.textContent('main')) && await pg.$$eval('table.fct tbody tr', r => r.length) > 1, 'trends: higher levels see the bars and the forecast split by team');
  acSet(acWc, { notifyAt: '00:01' });
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]'); await pg.selectOption('#ac-unit', String(units.ta.Id)); await pg.click('[data-act=tset][data-id="' + units.ta.Id + '"]');
  await pg.fill('#ts-notify', '09:00'); await pg.click('#ts-save'); await pg.waitForTimeout(300);
  ok(!JSON.parse(acTa.Settings).notifyAt, 'alert time: a lower level cannot pick a later time than the level above');
  await pg.click('#md-close').catch(() => {});
  const acDow = new Date().getDay();
  if (![0, 6].includes(acDow)) { await pg.click('[data-nav=queue]'); ok(/Not accounted for yet/.test(await pg.textContent('main')), 'alert time: after it passes, the lead sees who is still not accounted for'); }
  acSet(acWc, { notifyAt: '' }); acSet(acTa, { acct: { on: false } });
  // ----- manpower: arrivals, DEROS, inbound -----
  const MEMS = mock.lists.Ech_Members.items, leaver = MEMS.find(m => m.Id === people.fairbanks.Id);
  leaver.DEROS = day(30);
  MEMS.push({ Id: MEMS.reduce((n, m) => Math.max(n, m.Id), 0) + 1, Title: 'Amn Newbie', Email: 'newbie@us.af.mil', UnitId: units.ta.Id, TeamName: 'Team A', RoleLevel: 'Member', ArrivalDate: day(25) });
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=manpower]');
  const mpt = await pg.textContent('main');
  ok(/Headcount by month/.test(mpt) && /Leaving in the next year[\s\S]*Fairbanks/.test(mpt) && /Inbound \(1\)[\s\S]*Amn Newbie/.test(mpt), 'manpower: history, DEROS and inbound people');
  await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]');
  ok(!/Amn Newbie/.test(await pg.textContent('main')), 'manpower: inbound people stay off roll call until they arrive');
  leaver.DEROS = ''; MEMS.pop();
  // ----- v0.0.15: delta loading, what shows beside the queue, old records -----
  await as(people.morgan.Email); const dc0 = mock.calls.length;
  await pg.click('[data-nav=queue]'); await pg.fill('#ech-qlog', 'Delta check'); await pg.click('#ech-qlog-btn'); await idle();
  const dcs = mock.calls.slice(dc0).filter(c => /^GET .*Ech_Tasks'\)\/items/.test(c));
  await pg.click('[data-nav=log]');
  ok(dcs.length && dcs.every(c => /Modified/.test(decodeURIComponent(c))) && /Delta check/.test(await pg.textContent('main')), 'loading: after a save only changed tasks are read, and the new one shows');
  mock.lists.Ech_TaskUpdates.indexed = []; const realLen = mock.lists.Ech_TaskUpdates.items.length;
  for (let i = 0; i < 5001 - realLen; i++) mock.lists.Ech_TaskUpdates.items.push({ Id: 200000 + i, Title: 'Old note', TaskId: 99999, AuthorName: 'x', Note: '', CreatedAt: '2024-01-01T00:00:00Z' });
  await as(people.morgan.Email); await pg.fill('#ech-qlog', 'Throttle check'); await pg.click('#ech-qlog-btn'); await idle();
  await pg.click('[data-nav=log]');
  ok(/Throttle check/.test(await pg.textContent('main')), 'loading: a big list without an index falls back to a full read');
  await tab('admin').catch(() => {});
  if (await pg.$('#arch')) ok(/Ech_TaskUpdates/.test(await pg.textContent('#arch')) && /loads? in full/.test(await pg.textContent('#arch')), 'admin: Old records names the list that needs an index');
  mock.lists.Ech_TaskUpdates.items = mock.lists.Ech_TaskUpdates.items.filter(u => u.Id < 200000); mock.lists.Ech_TaskUpdates.indexed = ['Modified'];
  // Old records
  const oldAc = { Id: 777001, Title: 'old', Day: '2023-01-05', UnitId: units.ta.Id, MemberId: people.ashby.Id, MemberName: 'A1C Ashby', Status: 'Present' };
  mock.lists.Ech_Accountability.items.push(oldAc);
  await as(people.morgan.Email); await tab('admin');
  ok(await pg.isDisabled('#ar-go') && /Roll call records/.test(await pg.textContent('#arch')), 'admin: archive stays off until the download is saved');
  const [ardl] = await Promise.all([pg.waitForEvent('download'), pg.click('#ar-dl')]); await idle();
  ok(/echelon-archive-before/.test(ardl.suggestedFilename()) && !(await pg.isDisabled('#ar-go')), 'admin: download first, then Archive turns on');
  pg.once('dialog', d => d.accept()); await pg.click('#ar-go'); await pg.waitForTimeout(1500);
  ok(!mock.lists.Ech_Accountability.items.some(x => x.Id === 777001) && mock.recycled.some(x => x.Id === 777001) && mock.lists.Ech_Archive.items.some(x => x.ListName === 'Ech_Accountability' && x.Period === '2023-01'), 'admin: archive recycles old roll call records and keeps a monthly count');
  // Beside the queue: a team lead hides a widget from above
  const topW = mock.lists.Ech_DashBlocks.items.find(b => b.Pinned && b.UnitId === units.wc.Id) || (() => { const w = { Id: 880001, Title: 'From the top', UnitId: units.wc.Id, Kind: 'note', Body: JSON.stringify({ title: 'From the top', text: 'Hi' }), SortOrder: 1, Width: 'half', Color: '', Pinned: true }; mock.lists.Ech_DashBlocks.items.push(w); return w; })();
  const topTitle = JSON.parse(topW.Body).title;
  const taLead = people.calloway; await as(taLead.Email); await tab('team');
  if (await pg.$('#tm-unit')) await pg.selectOption('#tm-unit', String(units.ta.Id)).catch(() => {});
  await pg.waitForTimeout(200);
  const hb = await pg.$(`[data-sqhide="${topW.Id}"]`);
  ok(!!hb && /Beside the queue/.test(await pg.textContent('main')), 'team: leads see what shows beside their team\'s queue');
  if (hb) { await hb.click(); await idle(); const ta = mock.lists.Ech_Units.items.find(u => u.Id === units.ta.Id); ok((JSON.parse(ta.Settings || '{}').qHide || []).includes(topW.Id), 'team: a lead can hide a widget from above for their team');
    const ash = mock.lists.Ech_Members.items.find(m => m.UnitId === units.ta.Id && m.Id !== taLead.Id && !m.DepartedOn); await as(ash.Email); await pg.click('[data-nav=queue]');
    ok(!(await pg.$(`.qside [data-blk="${topW.Id}"], aside [data-blk="${topW.Id}"]`)), 'team: hidden widgets leave that team\'s queue'); }
  // ----- v0.0.17: look studio -----
  await as(people.ashby.Email); await pg.click('[data-nav=queue]'); await pg.click('#lk-open'); await pg.click('[data-lktab=themes]');
  await pg.click('[data-lkth="2"]'); await pg.waitForTimeout(200);
  ok(await pg.$eval('#ech', e => e.classList.contains('ubg-all') && /gradient/.test(e.style.getPropertyValue('--userbg'))), 'look: a theme puts a layered background behind every page');
  await pg.click('[data-lktab=bg]'); await pg.click('[data-lkadd=pattern]'); await pg.waitForTimeout(150);
  await pg.selectOption('[data-lkp="layers.0.pat"]', 'checker'); await pg.waitForTimeout(150);
  ok(/conic-gradient/.test(await pg.$eval('#ech', e => e.style.getPropertyValue('--userbg'))), 'look: add a pattern layer and pick the pattern');
  await pg.click('[data-lktab=colors]'); await pg.fill('[data-lkhex="col.ink"]', '#123456'); await pg.waitForTimeout(100);
  ok(await pg.$eval('#ech', e => e.style.getPropertyValue('--ink') === '#123456'), 'look: hex codes set colors');
  await pg.click('[data-lktab=css]'); await pg.fill('#lk-css', '#ech .e-ban{display:none} #ech h2{letter-spacing:3px} @import url(https://evil.example/x.css); #ech .card{background:url(http://evil.example/a.png)}'); await pg.click('#lk-css-try'); await pg.waitForTimeout(150);
  const ucss = await pg.$eval('#ech-usercss', e => e.textContent);
  ok(/letter-spacing:3px/.test(ucss) && !/@import/.test(ucss) && !/evil\.example\/a/.test(ucss), 'look: your own CSS applies, without @import or outside links');
  ok(await pg.$eval('.e-ban', e => getComputedStyle(e).display !== 'none'), 'look: the classification banner stays visible whatever the CSS says');
  await pg.click('[data-lktab=share]'); const code = await pg.$eval('#lk-code', e => e.value);
  ok(/^ECH1:/.test(code), 'look: the Share tab gives a theme code');
  await pg.click('#lk-save'); await idle();
  const ashP = JSON.parse(mock.lists.Ech_Members.items.find(m => m.Id === people.ashby.Id).Prefs || '{}');
  ok(ashP.layers && ashP.layers.length >= 2 && ashP.col.ink === '#123456' && /letter-spacing/.test(ashP.css), 'look: the whole look saves to your roster item');
  await as(people.eberly.Email); await pg.click('[data-nav=queue]'); await pg.click('#lk-open'); await pg.click('[data-lktab=share]');
  await pg.fill('#lk-paste', code); await pg.click('#lk-import'); await pg.waitForTimeout(150);
  ok(await pg.$eval('#ech', e => e.style.getPropertyValue('--ink') === '#123456'), 'look: pasting someone\'s theme code loads their look');
  await pg.click('#lk-cancel');
  // ----- Goals that follow several tasks, and the tasks that count toward them -----
  { const ash = people.ashby, base = { OwnerMemberId: ash.Id, OwnerName: ash.Title, UnitId: ash.UnitId, TeamName: ash.TeamName, Status: 'Not Started', Priority: 'High', Kind: 'Task', DueDate: day(3), Lane: 'Mission' };
    const g1 = Object.assign({}, base, { Id: 990101, Title: 'Goal part one' }), g2 = Object.assign({}, base, { Id: 990102, Title: 'Goal part two', Status: 'Done' }), g3 = Object.assign({}, base, { Id: 990103, Title: 'Goal sub step', ParentTaskId: 990101 });
    T().push(g1, g2, g3);
    mock.lists.Ech_DashBlocks.items.push({ Id: 990201, Title: 'Two-task goal', UnitId: ash.UnitId, Kind: 'objective', Body: JSON.stringify({ title: 'Ship both parts', text: '', taskIds: [g1.Id, g2.Id], taskId: g1.Id }), SortOrder: 0, Width: 'third', Color: 'green', Pinned: true });
    await as(ash.Email); await pg.click('[data-nav=queue]');
    const gw = await pg.textContent('[data-blk="990201"]');
    ok(/Follows 2 tasks, 1 done/.test(gw) && /Goal part one/.test(gw) && /50/.test(gw), 'goals: a goal can follow several tasks and averages their progress');
    ok(await pg.$$eval('.goalc', x => x.filter(e => /Ship both parts/.test(e.textContent)).length) >= 2, 'goals: tasks in the effort (and their subtasks) show which goal they count toward');
    ok(/of your open tasks count toward this/.test(gw), 'goals: the goal says how many of your tasks count toward it');
    const rowSel = '[data-root="990101"]'; await pg.hover(rowSel + ' >> nth=0');
    ok(await pg.$eval('[data-blk="990201"]', e => e.classList.contains('relhi')), 'goals: hovering a task lights up its goal');
    await pg.hover('[data-blk="990201"] h4');
    ok(await pg.$$eval(rowSel, x => x.some(e => e.classList.contains('relhi'))), 'goals: hovering a goal lights up the tasks behind it');
    await pg.click(`[data-act=openModal][data-id="990103"] >> nth=0`);
    ok(/Counts toward[\s\S]*Ship both parts/.test(await pg.textContent('.modal')), 'goals: a task shows what it counts toward');
    await pg.click('#md-close');
    T().splice(T().findIndex(t => t.Id === 990101), 3); mock.lists.Ech_DashBlocks.items.pop(); }

  // ----- v0.0.19: easier to use -----
  await as(people.ashby.Email); await pg.click('[data-nav=queue]');
  ok(await pg.$eval('.qmain', e => e.firstElementChild && e.firstElementChild.classList.contains('next')), 'queue: Do this next is the first thing on the page');
  ok(!(await pg.isVisible('.ql [data-act=snooze]')) && !!(await pg.$('.ql details.mnu [data-act=snooze]')), 'queue: Later and the rest sit behind More');
  await pg.click('.ql details.mnu summary >> nth=0'); ok(await pg.isVisible('.ql details.mnu[open] .mnu-p'), 'queue: More opens its menu');
  await pg.click('.qb-title'); ok(!(await pg.$('.ql details.mnu[open]')), 'queue: clicking elsewhere closes the menu');
  await pg.click('.next [data-act=openModal]');
  ok(await pg.isVisible('#md-edit') && !(await pg.isVisible('#md-save')), 'task details open as a read view');
  await pg.click('#md-edit'); ok(await pg.isVisible('#md-save'), 'task details: Edit shows the form'); await pg.click('#md-close');
  await as(people.eberly.Email); await tab('team'); const mtt = await pg.textContent('main');
  ok(/Your team:/.test(mtt) && !/Quarters/.test(mtt), 'member Team tab: teammates and who is out, never why');
  await as(people.morgan.Email);
  ok(await pg.isVisible('.e-new') && !(await pg.$('.e-nav [data-nav=new]')) && await pg.isVisible('.e-me'), 'top bar: New is a button and your name, theme and refresh sit in one menu');
  await pg.click('.e-new'); ok(await pg.$eval('#nt-owner', e => e.options[e.selectedIndex].text.includes('(me)')), 'new task: starts assigned to you, not whoever sorts first');
  ok(!(await pg.isVisible('#nt-seat')), 'new task: seat is under More options');
  await pg.click('[data-nav=setup]'); ok(await pg.$$eval('.statseg [data-nav]', x => x.map(b => b.dataset.nav).join()) === 'org,admin', 'Setup holds Work center and Admin');

  // ----- Sticky top bar -----
  await pg.evaluate(() => window.scrollTo(0, 1500)); await pg.waitForTimeout(150);
  ok(await pg.$eval('.e-head', e => Math.abs(e.getBoundingClientRect().top) < 2 && e.classList.contains('stuck')), 'top bar: the banner and menu stay at the top, with a shadow once you scroll');
  await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(150);
  ok(!(await pg.$eval('.e-head', e => e.classList.contains('stuck'))) && !!(await pg.$('.e-brand svg')), 'top bar: no shadow at the top, and the logo is there');

  ok(errs.length === 0, 'no page errors ' + errs.join('; '));
  const dash = ['loader.html', 'tools/echelon-lists.html', 'demo/server.js'].filter(f => read(f).includes('—'));
  ok(!dash.length, 'no em dashes in loader, lists tool, demo ' + dash.join(', '));

  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exitCode = fails ? 1 : 0;
})();
