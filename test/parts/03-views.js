// Tests: Dark mode, Overview, Workload, test mode, purview, breakdown, backup.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- views).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // Set up by earlier parts
  const byId = (id) => T().find(t => t.Id === id), editMe = byId(h.v.editMe), kid = byId(h.v.kid), par = byId(h.v.par);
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
  await pg.click('[data-tl=whole]'); await pg.waitForTimeout(150);
  ok(/Cable ordered/.test(await pg.textContent('.trail')) && /Whole effort/.test(await pg.textContent('.modal')), 'task: Whole effort shows comments on subtasks too');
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
  ok(/A1C Ashby[\s\S]*13\/10 points[\s\S]*Overloaded 130%/.test(wlTxt), 'Ashby: 13 of 10 points = Overloaded 130%');
  const sug = await pg.$('[data-act=wlSuggest]');
  ok(!!sug && /Move Changed by someone else \(5 points\) from A1C Ashby/.test(wlTxt.replace(/\s+/g, ' ')), 'suggests moving work off the overloaded person');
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
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 6 && /Member \(test\)/.test(await pg.textContent('.e-who')), 'test mode: viewing as Member shows the member tabs');
  await as(people.morgan.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 6, 'test mode: picked role survives a page refresh');
  await pg.selectOption('#ech-test', 'Supervisor'); await pg.waitForTimeout(200);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 7 && !(await pg.$('[data-nav=org]')), 'test mode: viewing as Supervisor shows lead tabs, no Work center');
  await pg.selectOption('#ech-test', ''); await pg.waitForTimeout(200);
  ok(/NCOIC/.test(await pg.textContent('.e-who')) && !/\(test\)/.test(await pg.textContent('.e-who')), 'test mode: back to real role');
  await pg.selectOption('#ech-test', 'p:' + people.ashby.Id); await pg.waitForTimeout(300);
  ok(/Hello, A1C Ashby/.test(await pg.textContent('main')) && /Viewing as A1C Ashby/.test(await pg.textContent('#ech')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 6, 'test mode: view as a specific person (their queue, their tabs)');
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
  ok(!(await pg.$('#ech-test')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) <= 5, 'test mode: an Airman never gets the role picker');
  await as(people.calloway.Email);
  ok(!(await pg.$('#ech-test')) && !(await pg.$('#ech-testbtn')) && !(await pg.$('[data-nav=org]')), 'test mode and Work center are for admins (site owners) only');
  await as(people.morgan.Email); await pg.click('#ech-testbtn'); await pg.waitForTimeout(200);
  ok(!(await pg.$('#ech-test')) && !(await pg.$('#ech-testbtn')), 'Exit test turns it off again');

  // ----- Purview, breakdown, delete people, backup, access -----
  const tcU = U().find(u => u.Title === 'Team C');
  const secret = addTask(Object.assign({ Title: 'Zulu secret' }, own(people.brandt)));
  await as(people.calloway.Email);
  ok(!/Zulu secret/.test(await search('Zulu')), 'purview: a team lead cannot see tasks in a team outside their area');
  await as(people.brandt.Email);
  ok(/Zulu secret/.test(await search('Zulu')) && (await pg.$$eval('.e-nav [data-nav]', x => x.length)) === 7, 'purview: a lead sees their team; tabs come from having people under them, not the Role label');
  await as(people.morgan.Email);
  ok(/Zulu secret/.test(await search('Zulu')), 'purview: the lead above sees every team under them');
  await as(people.eberly.Email);
  ok((await pg.$$eval('.e-nav [data-nav]', x => x.length)) <= 5 && !(await pg.$('.e-nav [data-nav=team]')) && !!(await pg.$('.umenu [data-nav=team]')), 'purview: someone with nobody under them gets only the worker tabs, with My team in their menu');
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
  const gWeb = mock.roles.filter(r => r.scope === 'web' && r.principal === (g && g.Id)).map(r => r.role);
  ok(g && gWeb.length === 1 && gWeb[0] === 1073741821 && mock.roles.some(r => r.scope === 'Ech_Tasks' && r.role === 1073741823) && mock.roles.some(r => r.scope === 'AppRegistry' && r.role === 1073741822) && !mock.roles.some(r => r.scope === 'AppRegistry' && r.role === 1073741823) && mock.lists.Ech_Tasks.unique && mock.lists.AppRegistry.unique && mock.page.unique && mock.page.ra.some(a => a.PrincipalId === g.Id), 'lists tool: Echelon Users can open only the Echelon page, read the app code and edit the Ech_ lists; the rest of the site stays closed');
  ok(['Ech_Tasks', 'Ech_Members', 'AppRegistry'].every(k => !mock.lists[k].ra.some(a => a.Member.Title === 'Demo Site Members' && a.RoleDefinitionBindings.some(r => r.Name !== 'Read'))) && !mock.page.ra.some(a => a.Member.Title === 'Demo Site Members' && a.RoleDefinitionBindings.some(r => r.Name !== 'Read')), 'lists tool: the site Members group copied onto the lists, the app code and the page can only read there');
  await pg.evaluate(() => sessionStorage.setItem('ech-accauto', '1')); // the automatic grant is tested in the permissions part
  await as(people.morgan.Email); await tab('org'); await pg.click(`${boxOf(tcU.Id)} > .obox-h .oadd`);
  await pg.fill('#gal-q', 'mcallister'); await pg.waitForTimeout(800); await pg.click('#gal-res [data-gal="0"]'); await idle();
  ok(g.users.includes('paige.mcallister@us.af.mil'), 'adding a person also gives them site access');
  await pg.click('#md-close'); await tab('admin'); await pg.waitForSelector('#acc-fix:not([disabled])'); await pg.click('#acc-fix'); await pg.waitForTimeout(1500);
  ok(g.users.includes('ashby@us.af.mil') && g.users.includes('calloway@us.af.mil'), 'one button gives everyone on the roster access');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#bk-json')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(bk.echelonBackup === 1 && bk.lists.Ech_Tasks.length === T().length && bk.lists.Ech_Members.length === M().length, 'backup: every list downloads as one JSON file');
  const [dc] = await Promise.all([pg.waitForEvent('download'), pg.click('#bk-csv')]);
  ok(/^\ufeff?Id,Title,Kind/.test(fs.readFileSync(await dc.path(), 'utf8')), 'backup: tasks download as CSV for Excel');
  const lucas = M().find(m => m.Email === 'paige.mcallister@us.af.mil');
  await tab('org'); await pg.click('[data-act=orgTab][data-tab=people]'); await pg.click(`[data-act=person][data-id="${lucas.Id}"] >> nth=0`); await pg.click('#pm-leave'); await pg.click('#pm-leave-go'); await pg.waitForTimeout(900);
  ok(!g.users.includes('paige.mcallister@us.af.mil'), 'marking someone departed takes away their site access');

  // Overview: numbers that look like buttons show what they count
  const wl = mock.lists.Ech_WatchItems, wid = wl.items.reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  wl.items.push({ Id: wid, Title: 'Test red item', OwnerName: 'x', TeamName: M().find(m => m.Email === people.morgan.Email).TeamName, Severity: 'Red', Note: '', ChainOnly: false, Active: true, Modified: new Date().toISOString() });
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=overview]'); await wide(); await pg.waitForTimeout(200);
  const tcell = await pg.$('table [data-drill^="open@"]'), tkey = await tcell.getAttribute('data-drill');
  await tcell.click(); await pg.waitForTimeout(200);
  ok((await pg.textContent('#drill')).includes(`Open tasks in ${tkey.slice(5)} (`), 'overview: a team\'s open count shows that team\'s open tasks');
  const ichip = await pg.$('[data-drill^="sub:"]');
  if (ichip) { await ichip.click(); await pg.waitForTimeout(200); }
  ok(!!ichip && /Parts of .+ in .+ \(\d+\)/.test(await pg.textContent('#drill')), 'overview: a team chip on a big task shows that team\'s parts and how far along each is');
  const wcard = () => pg.locator('.card', { has: pg.locator('h3', { hasText: 'Watch items' }) });
  const wAll = await wcard().locator('.rag').count();
  await pg.click('[data-wfil=Amber]'); await pg.waitForTimeout(200);
  const wAmb = await wcard().locator('.rag-Amber').count();
  ok(wAmb > 0 && await wcard().locator('.rag').count() === wAmb && wAmb < wAll && await pg.getAttribute('[data-wfil=Amber]', 'aria-pressed') === 'true', 'overview: the Amber chip shows only Amber watch items');
  await pg.click('[data-wfil=Amber]'); await pg.waitForTimeout(200);
  ok(await wcard().locator('.rag').count() === wAll, 'overview: pressing it again shows them all');
  await wcard().locator('[data-act=watch]').first().click(); await pg.waitForTimeout(200);
  ok(!!(await pg.$('#md-close')), 'overview: a watch item opens its details');
  await pg.click('#md-close');
  wl.items = wl.items.filter(x => x.Id !== wid);

  // Status board: By team shows each team's % done and names, and Remind notes every open copy
  const ppl = M().filter(m => !m.DepartedOn && [units.ta.Id, units.tb.Id].includes(Number(m.UnitId)));
  ppl.forEach((m, i) => addTask(Object.assign({ Title: 'Progress tree check', Kind: 'Mass', DueDate: day(4), DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title, Status: i === 0 ? 'Done' : 'Open' }, own(m))));
  await as(people.morgan.Email); await pg.click('[data-nav=status]'); await pg.click('[data-nav=board]');
  await pg.click('[data-act=board]:has-text("Progress tree check")'); await pg.waitForSelector('.pbox');
  const root = await pg.textContent('.pbox > details.pb[open] > summary');
  ok(new RegExp(`Work Center.*1 of ${ppl.length} done`).test(root), 'status board: By team starts at the work center with everyone under it');
  const tbm = ppl.filter(m => Number(m.UnitId) === Number(units.tb.Id)), tbSel = `.pbox details[data-pbk$="|${units.tb.Id}"]`;
  await pg.click(`${tbSel} > summary`);
  const tbt = await pg.textContent(tbSel);
  ok(tbm.length > 0 && tbm.every(m => tbt.includes(m.Title)) && /Not started/.test(tbt), 'status board: opening a team lists who is and is not done');
  const rem = () => mock.lists.Ech_TaskUpdates.items.filter(u => u.Title === 'Reminder').length, n0 = rem();
  await pg.click('.pbox [data-act=remind]'); await idle(); await pg.waitForSelector('.pbox');
  ok(rem() - n0 === ppl.length - 1 && /Reminder sent/.test(await pg.textContent('.pbox')), 'status board: Remind adds a note to every open copy');
  ok(!!(await pg.$(`${tbSel}[open]`)), 'status board: an opened team stays open after a refresh');
  await pg.click('[data-act=board]:has-text("Annual CBTs")').catch(() => {}); await idle();
  ok(!(await pg.$('[data-act=board]:has-text("Annual CBTs")')) || /Percent is items done/.test(await pg.textContent('.pbox')), 'status board: checklists show By team too');
  mock.lists.Ech_Tasks.items = T().filter(t => t.Title !== 'Progress tree check');
};
