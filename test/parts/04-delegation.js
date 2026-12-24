// Tests: Delegation, priorities, team board, profiles, Admin tab.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- delegation).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // Set up by earlier parts
  const tcU = U().find(u => u.Title === 'Team C');
  // ----- Delegation -----
  const tessaM = M().find(m => m.Email === 'tessa.lindqvist@us.af.mil'), mateoM = M().find(m => m.Email === 'mateo.okafor.12@us.af.mil');
  const kidsOf = (t) => T().filter(x => x.ParentTaskId === t.Id);
  const insp = addTask(Object.assign({ Title: 'Prep inspection', DueDate: day(6), Effort: 5, DelegatedById: 9999, DelegatedByName: 'Capt Above' }, own(people.morgan)));
  await as(people.morgan.Email); await tab('delegate');
  ok(/Needs you[\s\S]*Prep inspection/.test(await pg.textContent('.needs')) && /Tasks/.test(await pg.textContent('.statseg')), 'Team tasks: what came down to me and is not handed out yet is at the top');
  await pg.click(`[data-act=delegate][data-id="${insp.Id}"] >> nth=0`);
  const teamRows = await pg.$$eval('.dlg-t', x => x.length);
  ok(teamRows === 4 && /SrA Brandt \(supervisor\)/.test(await pg.textContent('.modal')), 'simple: Teams, each going to its supervisor');
  await pg.fill('#dlg-note', 'Binders first'); await pg.click('#dlg-go'); await pg.waitForTimeout(1200);
  ok(kidsOf(insp).length === 4 && kidsOf(insp).every(k => k.DelegatedById === people.morgan.Id && /Binders first/.test(k.Details)) && kidsOf(insp).some(k => k.OwnerMemberId === people.brandt.Id && k.Title === 'Prep inspection: Team C'), 'simple: teams get their tasks, with my note, tracked as delegated by me');
  ok(!/Prep inspection/.test(await pg.$eval('main', e => (e.querySelector('.needs') || {}).textContent || '')), 'once handed out it leaves Needs you');
  await pg.click('[data-dview=tasks]');
  ok(/Prep inspection[\s\S]*0\/4 done/.test(await pg.textContent('main')) && await pg.$$eval('.tcard:has-text("Prep inspection") .apill', x => x.length) === 4, 'By task: the handed-out task with a pill for each team lead');
  const pass = addTask(Object.assign({ Title: 'Pass me down', DueDate: day(5), DelegatedById: 9999, DelegatedByName: 'Capt Above' }, own(people.morgan)));
  await as(people.morgan.Email); await tab('delegate');
  await pg.click(`[data-act=delegate][data-id="${pass.Id}"] >> nth=0`); await pg.click('[data-act=dlgChoice][data-c=pass]');
  await pg.selectOption('#dlg-who', String(people.brandt.Id)); await pg.click('#dlg-go'); await idle();
  ok(pass.OwnerMemberId === people.brandt.Id && pass.DelegatedById === people.morgan.Id && mock.lists.Ech_TaskUpdates.items.some(u => u.TaskId === pass.Id && /passed it to SrA Brandt/.test(u.Note)), 'simple: pass the whole task to one person');
  await as(people.brandt.Email); await tab('delegate');
  ok(/Pass me down[\s\S]*from SSgt Morgan/.test(await pg.textContent('main')), 'the person it came down to sees who it came from');
  await pg.click(`[data-act=delegate][data-id="${pass.Id}"] >> nth=0`);
  ok((await pg.getAttribute('[data-act=dlgChoice][data-c=each]', 'aria-selected')) === 'true' && await pg.$$eval('.dlg-p', x => x.length) === 2, 'a lead with no teams under them starts on "everyone next in chain"');
  ok(await pg.$$eval('.dlg-p:checked', x => x.length) === 0 && /Hand it out to 0 people/.test(await pg.textContent('#dlg-go')), 'hand out to people: nobody is ticked until the lead picks');
  await pg.click('#dlg-pall');
  await pg.click('#dlg-go'); await pg.waitForTimeout(900);
  ok(kidsOf(pass).length === 2 && kidsOf(pass).some(k => k.OwnerMemberId === tessaM.Id) && kidsOf(pass).some(k => k.OwnerMemberId === mateoM.Id), 'simple: everyone next in chain gets their own copy');
  const adv = addTask(Object.assign({ Title: 'Advanced job', DueDate: day(7), DelegatedById: 9999, DelegatedByName: 'Capt Above' }, own(people.morgan)));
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
  const p1 = smithTasks.find(t => t.Title === 'Prep inspection: Team C'), p2 = smithTasks.find(t => t.Title === 'Pass me down');
  await pg.click(`[data-pmove=in][data-id="${p2.Id}"]`); await pg.click(`[data-pmove=in][data-id="${p1.Id}"]`); await pg.click(`[data-pmove=up][data-id="${p1.Id}"]`);
  await pg.click('#pr-save'); await pg.waitForTimeout(900);
  ok(p1.PriorityRank === 1 && p2.PriorityRank === 2 && /SSgt Morgan/.test(p1.RankedBy), 'Priorities: put tasks in order and save');
  await as(people.brandt.Email);
  ok(/Prep inspection/.test(await pg.textContent('.next')) && /Priority 1\b/.test(await pg.textContent('.next')), 'their queue puts the #1 priority on top, marked');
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
  ok(/My calendar/.test(side) && /Nothing on the calendar|All day|Due/.test(side), // around a holiday, today can have an all-day entry or work moved to the day before
     'queue: my calendar for today sits beside the queue');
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
};
