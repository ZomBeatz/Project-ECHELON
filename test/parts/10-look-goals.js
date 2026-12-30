// Tests: Look studio, goals, v0.0.19 ease of use, sticky top bar.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- look-goals).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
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
  // New for you, when there is news, sits above it (it is why the number beside My dashboard lit up).
  ok(await pg.$eval('.qmain', e => { let f = e.firstElementChild; if (f && f.classList.contains('news')) f = f.nextElementSibling; return !!f && f.classList.contains('next'); }), 'queue: Do this next is the first thing on the page, under New for you when there is news');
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
};
