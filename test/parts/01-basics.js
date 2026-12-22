// Tests: Loader, list checker, roles (NCOIC, supervisor, seat holder, Airman).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- basics).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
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
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 8, 'NCOIC (site owner) sees 8 tabs (Team and Setup hold the rest, New is a button)');
  await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=List]'); await pg.fill('#nc-title', 'Annual CBTs'); await pg.fill('#nc-items', 'Cyber\nSABC'); await pg.click('#nc-save'); await pg.waitForSelector('.cell', { timeout: 10000 });
  ok(MK().length === 12, 'checklist to everyone: 6 people x 2 items = ' + MK().length);
  await pg.click('.cell >> nth=0'); await pg.check('input[value=Done]'); await pg.fill('#mk-note', 'early'); await pg.click('#mk-save'); await idle();
  ok(MK().filter(m => m.Status === 'Done' && m.Note === 'early').length === 1, 'checklist cell saves status and note');
  await pg.fill('#sb-additem', 'CBRN'); await pg.click('#sb-additem-btn'); await pg.waitForTimeout(800);
  ok(MK().length === 18, 'add checklist item for everyone: ' + MK().length);
  await pg.click('[data-nav=new]'); await pg.fill('#nt-title', 'VIP ticket'); await pg.selectOption('#nt-owner', String(people.calloway.Id)); await pg.selectOption('#nt-prio', 'Urgent'); await pg.click('#nt-save'); await idle();
  ok(task('VIP ticket') && task('VIP ticket').OwnerMemberId === people.calloway.Id, 'task assigned to Calloway');
  await pg.click('[data-nav=new]'); await pg.fill('#nt-title', 'Clear tickets'); await pg.click('#nt-more summary'); await pg.selectOption('#nt-seat', String(seats.pH.Id)); await pg.click('#nt-save'); await idle();
  ok(task('Clear tickets') && task('Clear tickets').AssignedSeatId === seats.pH.Id && task('Clear tickets').OwnerMemberId === 0, 'task assigned to a seat');
  await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=RFI]');
  ok(await pg.isVisible('#nt-team') && await pg.isVisible('#nt-opts'), 'RFI shows team picker and answer buttons field');
  await pg.fill('#nt-title', 'Holiday party?'); await pg.selectOption('#nt-team', 'Team A'); await pg.click('#nt-save'); await pg.waitForTimeout(900);
  ok(T().filter(t => t.Kind === 'RFI' && t.AnswerOptions === 'Yes, No').length === 3, 'RFI sent to Team A (3) with answer buttons');
  ok(mock.lists.Ech_TaskUpdates.items.filter(u => u.Title === 'Created').length === 5, 'every new task gets a Created history row');
  await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]'); await pg.click('[data-act=focusEd]'); await pg.selectOption('#fc-for', '0'); await pg.selectOption('#fc-lane', 'Training'); await pg.fill('#fc-note', 'CBT push'); await pg.click('#fc-save'); await idle();
  { const sh = (mock.lists.Ech_Shared || { items: [] }).items[0]; let f = {}; try { f = JSON.parse((sh && sh.Config) || '{}').focus || {}; } catch (e) {}
    ok(f.lane === 'Training' && f.note === 'CBT push', 'focus lane saved (in Ech_Shared, where leads can save it)'); }
  ok(/Work center focus: Training/.test(await pg.textContent('main')) && /move up on dashboards/.test(await pg.textContent('main')), 'focus: Overview says whose focus it is and what it does');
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
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 7, 'Calloway sees 7 lead tabs (no Work center)');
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
  { const nv = await pg.$$eval('.e-nav [data-nav]', x => x.map(n => n.dataset.nav)); ok(nv.join() === 'queue,schedule,log,feedback' || nv.join() === 'queue,schedule,groups,log,feedback', 'Airman sees only what they need: dashboard, calendar, (groups when in one), log, feedback ' + nv.join()); }
  ok(!!(await pg.$('.umenu [data-nav=team]')), 'Airman opens My team from their menu');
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
};
