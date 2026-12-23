// Tests: the first-login quick start (one for people who hand out work, one for everyone else), the leads' strip above
// Up next, work that came down showing who sent it with Hand out in sight, honest Overview numbers on My level,
// New for you naming the last hand-off, where Create sent a task, Help's How do I, and the bigger-task list.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- quick-start).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, addTask, own, day } = h;
  const M = mock.lists.Ech_Members.items, mem = (p) => M.find(m => m.Id === p.Id);
  const fresh = async (p) => { const m = mem(p); let pr = {}; try { pr = JSON.parse(m.Prefs || '{}'); } catch (e) {} delete pr.tour; m.Prefs = JSON.stringify(pr);
    await pg.evaluate((e) => { localStorage.removeItem('ech-tour-' + e.toLowerCase()); localStorage.removeItem('ech-qs-later'); }, p.Email).catch(() => {}); };
  const qs = () => pg.textContent('#qs-card').catch(() => '');
  const nav = (k) => pg.click(`.e-nav [data-nav=${k}]`);

  // ----- Worker version: someone new on Team A who leads nothing -----
  const nw = { Id: M.reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: 'Amn Quickstart', Email: 'quickstart@us.af.mil', UnitId: people.calloway.UnitId, TeamName: people.calloway.TeamName, RoleLevel: 'Member' };
  M.push(Object.assign({}, nw)); people.qsw = nw;
  await as(nw.Email); await fresh(nw); await as(nw.Email);
  ok(/Welcome to Echelon\. Here is all you need to start/.test(await qs()) && /Step 1 of \d: Your next task is on top/.test(await qs()), 'quick start: someone who hands out nothing gets the worker version');
  ok(await pg.$eval('#qs-card', e => !!e.previousElementSibling && e.previousElementSibling.classList.contains('next')), 'quick start: it sits right under Do this next');
  ok(/Your supervisor is \S+/.test(await qs()), 'quick start: it names their supervisor');
  ok(!(await pg.$('#ck-card')), 'quick start: the weekly check-in waits until it is done');
  ok(!/Hand out|Use the arrows/.test(await pg.textContent('#q-list-card .ch')), 'Up next: no line explaining how it works for a worker');
  await pg.click('#tour-next'); ok(/Step 2 of/.test(await qs()) && !!(await pg.$('#qs-back')), 'quick start: Next step, and Back from step 2');
  await pg.click('#qs-back'); ok(/Step 1 of/.test(await qs()), 'quick start: Back goes to the step before');
  await pg.click('#tour-next'); await pg.click('#tour-next'); await pg.click('#qs-show'); await idle();
  ok(/schedule/.test(await pg.getAttribute('.e-nav [aria-current=page]', 'data-nav').catch(() => '')) || !!(await pg.$('#ab-add, [data-act=absAdd], .cal')), 'quick start: Show me opens the Calendar for the time-off step');
  await nav('queue'); await idle();
  ok(/Step 3 of/.test(await qs()), 'quick start: it stays on the step you were on after Show me');
  await pg.click('#qs-later'); await idle();
  ok(!(await pg.$('#qs-card')), 'quick start: Show me this again later hides it for today');
  await as(nw.Email); ok(!(await pg.$('#qs-card')), 'quick start: still hidden later the same day');
  await pg.click('#ech-help-top'); await idle();
  ok(/How do I/.test(await pg.textContent('.modal.help')) && /Put leave or an appointment in/.test(await pg.textContent('.modal.help')) && !/Give someone a new task/.test(await pg.textContent('.modal.help')), 'Help: How do I lists a worker\'s jobs');
  await pg.click('#hp-qs'); await idle();
  ok(/Step 1 of/.test(await qs()), 'Help: Start the quick start again brings it back from step 1');
  await pg.click('#tour-skip'); await idle();
  ok(!(await pg.$('#qs-card')) && JSON.parse(mem(nw).Prefs || '{}').tour === 1, 'quick start: Skip puts it away for good');

  // ----- Lead version, the strip, and work that came down -----
  await as(people.calloway.Email); await fresh(people.calloway);
  const came = addTask(Object.assign({ Title: 'Came down for the strip test', DueDate: day(6), DelegatedById: people.morgan.Id, DelegatedByName: mem(people.morgan).Title }, own(people.calloway)));
  await as(people.calloway.Email);
  ok(/A few things get you through your first week/.test(await qs()) && /Step 1 of [56]: Your own work is on top/.test(await qs()), 'quick start: a supervisor gets the lead version');
  ok(/ask \S+/.test(await qs()), 'quick start: a lead is told who to ask');
  const stripY = await pg.$eval('#lead-strip', e => e.getBoundingClientRect().top).catch(() => 1e9), listY = await pg.$eval('#q-list-card', e => e.getBoundingClientRect().top);
  ok(stripY < listY && /Waiting on you to hand out/.test(await pg.textContent('#lead-strip')) && /Have too much/.test(await pg.textContent('#lead-strip')), 'dashboard: leads see their people\'s numbers above Up next');
  const row = `.qmain li:has([data-id="${came.Id}"])`;
  ok(new RegExp('From ' + mem(people.morgan).Title).test(await pg.textContent(row).catch(() => '')), 'dashboard: work that came down says who sent it');
  ok(await pg.isVisible(`${row} > .row > [data-act=delegate], ${row} .row > button[data-act=delegate]`).catch(() => false), 'dashboard: Hand out is in sight on work that came down, not inside More');
  ok(!/Use the arrows/.test(await pg.textContent('#q-list-card .ch')), 'Up next: no line explaining how it works, for a lead either');
  await pg.click('#tour-next'); await pg.click('#qs-show'); await idle();
  ok(/Needs you/.test(await pg.textContent('main')), 'quick start: Show me on the hand-down step opens Needs you');
  await pg.click('.e-nav [data-nav=queue]'); await idle(); await pg.click('#tour-skip'); await idle();

  // Hand out to people: load beside each name.
  await pg.click(`${row} [data-act=delegate] >> nth=0`); await idle();
  if (await pg.$('[data-act=dlgChoice][data-c=each]')) { await pg.click('[data-act=dlgChoice][data-c=each]'); await idle(); }
  ok(/\d+%/.test(await pg.textContent('.dlg-p >> xpath=..')) && await pg.$$eval('.dlg-p:checked', x => x.length) === 0, 'hand out: people start unticked, each with how loaded they are');
  await pg.click('#dlg-pall'); ok(await pg.$$eval('.dlg-p', x => x.every(i => i.checked)), 'hand out: Tick everyone ticks them all');
  await pg.click('[data-act=dlgChoice][data-c=pass]'); const toId = await pg.$eval('#dlg-who', s => s.value); await pg.click('#dlg-go'); await idle();

  // New for you names the last person who passed it on.
  const to = M.find(m => String(m.Id) === String(toId)); await as(to.Email);
  const nf = await pg.textContent('main');
  ok(new RegExp(mem(people.calloway).Title + ' gave you Came down for the strip test').test(nf) && !new RegExp(mem(people.morgan).Title + ' gave you Came down for the strip test').test(nf), 'New for you: a task passed on twice shows only the last hand-off');

  // ----- Their supervisor: Overview on My level -----
  await as(people.morgan.Email); await fresh(people.morgan); await as(people.morgan.Email);
  ok(/Step 1 of \d/.test(await qs()), 'quick start: an NCOIC gets the lead version');
  await tab('overview'); if (await pg.$('[data-depth=mine][aria-selected=false]')) { await pg.click('[data-depth=mine]'); await idle(); }
  const line = await pg.textContent('#ov-all-line').catch(() => '');
  ok(!line || !!(await pg.$('#ov-all-line [data-depth=all]')), 'Overview: the every-team line has a button to see it');
  const rowCells = async () => pg.$$eval('main table tbody tr', rs => rs.map(r => [...r.querySelectorAll('td')].slice(0, 4).map(td => td.innerText.trim().split('\n')[0])));
  const mine = await rowCells();
  const tileN = async (k) => Number((await pg.textContent(`[data-drill=${k}] b`).catch(() => '0')).trim());
  const mineLate = await tileN('overdue'), mineBlk = await tileN('blocked');
  await pg.click('[data-depth=all]'); await idle();
  const allLate = await tileN('overdue'), allBlk = await tileN('blocked');
  ok(allLate > mineLate || allBlk > mineBlk ? new RegExp(`has ${allLate} overdue and ${allBlk} blocked`).test(line) : !line, `Overview: My level gives every team's overdue and blocked counts when they are higher (${line.trim().slice(0, 90)})`);
  const all = await rowCells(), teamA = (rs) => JSON.stringify((rs.find(r => r[0] === people.calloway.TeamName) || []).slice(1));
  ok(teamA(mine) !== '[]' && teamA(mine) === teamA(all), `Overview: a team's row counts the whole team on either level (${teamA(mine)} vs ${teamA(all)})`);
  await pg.click('[data-depth=mine]').catch(() => {}); await idle();

  // ----- + New: where it went, and the bigger-task list -----
  await as(people.calloway.Email); await pg.click('.e-new'); await idle();
  ok(await pg.$$eval('#nt-parent option', o => o.slice(1).every(x => /\(.+\)$/.test(x.textContent))), 'New: each bigger task shows its owner (and due date)');
  await pg.fill('#nt-title', 'Toast says where it went'); await pg.evaluate(() => { window.__toasts = []; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast')) window.__toasts.push(n.textContent); }))).observe(document.body, { childList: true, subtree: true }); });
  const oth = await pg.$eval('#nt-owner', s => { const o = [...s.options].find(x => !/\(me\)/.test(x.text)); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return o.text.split(' (')[0]; }); await pg.click('#nt-save');
  await pg.waitForFunction((o) => (window.__toasts || []).some(t => t.includes('Sent to ' + o)), oth, { timeout: 20000 }).catch(() => {});
  const tt = await pg.evaluate(() => (window.__toasts || []).join(' | '));
  ok(new RegExp('Sent to ' + oth + '\\. Track it on Team, Tasks').test(tt), `New: Create says who it went to (${tt.slice(0, 120)})`);
  await pg.click('#ech-help-top'); await idle();
  ok(/Give someone a new task/.test(await pg.textContent('.modal.help')), 'Help: How do I lists a lead\'s jobs');
  await pg.click('#hp-close');
  // The round menu opens it again too.
  await pg.click('.umenu > summary'); ok(!!(await pg.$('.umenu [data-qs-open]')), 'round menu: Quick start is there');
};
