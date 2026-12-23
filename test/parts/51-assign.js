// Tests: assigning a new task from + New. What first, then who gets it (One person, Teams through their supervisors,
// Everyone), quick picks with room, a warning for someone off on the due date, due-date shortcuts, a line that says what
// will happen, saved sends on New, and "Opened" for whoever gave the task.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- assign).
module.exports = async (h) => {
  const { pg, ok, idle, as, people, mock, T, M, day, search } = h;
  const upd = (id) => mock.lists.Ech_TaskUpdates.items.filter(u => u.TaskId === id);
  const toasts = () => pg.evaluate(() => { window.__toasts = []; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast')) window.__toasts.push(n.textContent); }))).observe(document.body, { childList: true, subtree: true }); });
  const waitToast = (rx) => pg.waitForFunction((s) => (window.__toasts || []).some(t => new RegExp(s).test(t)), rx, { timeout: 20000 }).catch(() => {});
  const lastToast = () => pg.evaluate(() => (window.__toasts || []).join(' | '));
  const sumTxt = async () => ((await pg.textContent('#nt-sum')) || '').trim();
  const btnTxt = async () => ((await pg.textContent('#nt-save')) || '').trim();
  const openNew = async () => { await pg.click('.e-new'); await pg.waitForSelector('#nt-title'); await idle(); };

  /* ===== The page: what first, then who ===== */
  await as(people.morgan.Email); await openNew();
  const whats = await pg.$$eval('.ntk-what [data-ntkind]', b => b.map(x => x.dataset.ntkind));
  ok(whats.includes('Task') && whats.includes('RFI') && whats.includes('List') && !whats.includes('Mass'), `assign: New asks what you are sending first (${whats.join(',')})`);
  const whos = await pg.$$eval('.ntk-who [data-ntkind]', b => b.map(x => x.dataset.ntkind));
  ok(whos.join(',') === 'Task,Teams,Mass', `assign: a lead with teams sees One person, Teams and Everyone (${whos.join(',')})`);
  ok(await pg.isVisible('#nt-owner') && !(await pg.isVisible('#nt-tlist')), 'assign: One person is picked first');
  ok(/your dashboard/.test(await sumTxt()) && (await btnTxt()) === 'Add to my dashboard', `assign: with you picked, the line and button say it is yours (${await btnTxt()})`);

  /* ===== Switching keeps what you typed ===== */
  await pg.fill('#nt-title', 'Assign test: leave forms'); await pg.fill('#nt-det', 'Turn them in to the orderly room');
  await pg.click('[data-ntkind=Teams]'); await idle();
  ok((await pg.inputValue('#nt-title')) === 'Assign test: leave forms' && (await pg.inputValue('#nt-det')) === 'Turn them in to the orderly room', 'assign: switching to Teams keeps the title and details');

  /* ===== Teams ===== */
  const all = await pg.$$eval('.nt-trow', r => r.map(x => ({ uid: +x.dataset.uid, team: x.querySelector('b').textContent, to: +x.querySelector('.nt-tw').value, on: x.querySelector('.nt-tk').checked, empty: x.querySelector('.nt-tk').disabled })));
  const rows = all.filter(r => !r.empty);
  ok(rows.length >= 2 && rows.every(r => r.on && r.to) && all.filter(r => r.empty).every(r => !r.on), `assign: Teams lists each team under you, ticked, with who gets it; a team with nobody on it is not (${all.map(r => r.team + (r.empty ? ' (empty)' : '')).join(', ')})`);
  ok(/supervisors each get it/.test(await sumTxt()) && (await btnTxt()) === `Send to ${rows.length} teams`, `assign: the line and button count the teams (${await btnTxt()})`);
  await pg.locator('.nt-tk:checked').last().click(); await idle();
  ok((await btnTxt()) === `Send to ${rows.length - 1} ${rows.length - 1 === 1 ? 'team' : 'teams'}`, 'assign: unticking a team changes the button');
  await pg.locator('.nt-tk:not(:checked):not(:disabled)').last().click(); await idle();
  // Due-date shortcuts fill the box.
  const week = await pg.getAttribute('[data-ntdue]:nth-child(3)', 'data-ntdue');
  await pg.click('[data-ntdue]:nth-child(3)'); await idle();
  ok((await pg.inputValue('#nt-due')) === week && week >= day(5), `assign: In a week fills the due date (${week})`);
  ok(/due back to you/.test(await sumTxt()), 'assign: Teams says when it is due back to you');
  // Save it for next time, with a repeat.
  await pg.click('#nt-tplbox summary'); await pg.fill('#nt-tpl', 'Assign test monthly'); await pg.selectOption('#nt-every', 'month');
  const before = T().length;
  await toasts(); await pg.click('#nt-save'); await waitToast('teams'); await idle();
  const made = T().slice(before), parent = made.find(t => t.Title === 'Assign test: leave forms' && t.OwnerMemberId === people.morgan.Id);
  const kids = parent ? T().filter(t => t.ParentTaskId === parent.Id) : [];
  ok(!!parent && parent.Kind === 'Task' && parent.DueDate === week, 'assign: Teams keeps one task for you, due when you set');
  ok(kids.length === rows.length && rows.every(r => kids.some(k => k.OwnerMemberId === r.to && k.Title.includes(r.team))), `assign: each team's pick gets a piece with the team name (${kids.map(k => k.Title + ' > ' + k.OwnerName).join('; ')})`);
  ok(kids.every(k => k.DueDate <= week) && kids.some(k => k.DueDate < week), `assign: the pieces are due back before yours (${kids.map(k => k.DueDate).join(', ')} vs ${week})`);
  ok(kids.every(k => k.Details === 'Turn them in to the orderly room'), 'assign: the details go with every piece');
  const tt = await lastToast();
  ok(/Sent \d+ tasks to \d+ teams\. Saved as "Assign test monthly"\. Track it on Team, Tasks\./.test(tt), `assign: the message says what went and that it was saved (${tt.slice(0, 140)})`);

  /* ===== Start from a saved one ===== */
  await openNew();
  ok(!!(await pg.$('#nt-use')) && (await pg.$$eval('#nt-use option', o => o.map(x => x.textContent))).some(x => /Assign test monthly \(every month\)/.test(x)), 'assign: New offers the saved one, with its repeat');
  const tplId = await pg.$eval('#nt-use', s => [...s.options].find(o => /Assign test monthly/.test(o.textContent)).value);
  await pg.selectOption('#nt-use', tplId); await idle();
  ok((await pg.inputValue('#nt-kind')) === 'Teams' && (await pg.inputValue('#nt-title')) === 'Assign test: leave forms' && (await pg.$$('.nt-trow .nt-tk:checked')).length === rows.length, 'assign: picking it fills the title and the same teams');
  ok(await pg.$eval('#nt-tplbox', d => d.open) && (await pg.inputValue('#nt-every')) === 'month', 'assign: the saved name and repeat show, ready to change');

  /* ===== One person: quick picks, warning ===== */
  await pg.click('[data-ntkind=Task]'); await idle();
  const picks = await pg.$$eval('[data-ntpick]', b => b.map(x => ({ id: x.dataset.ntpick, t: x.textContent })));
  ok(picks.length >= 2 && /^Me$/.test(picks[0].t) && +picks[0].id === people.morgan.Id, `assign: quick picks start with Me (${picks.map(p => p.t).join(' | ')})`);
  await pg.click('[data-ntpick]:nth-child(2)'); await idle();
  const pickName = (M().find(m => String(m.Id) === picks[1].id) || {}).Title;
  ok((await pg.inputValue('#nt-owner')) === picks[1].id && (await btnTxt()) === `Send to ${pickName}` && (await sumTxt()).includes(pickName), `assign: a quick pick fills Who does it, the line and the button (${await btnTxt()})`);
  ok(await pg.getAttribute('[data-ntpick]:nth-child(2)', 'aria-pressed') === 'true', 'assign: the picked name shows as picked');
  // Someone off on the due date gets a warning.
  const off = M().find(m => m.Id === people.calloway.Id), due = await pg.inputValue('#nt-due');
  const AB = mock.lists.Ech_Absences.items, abId = AB.reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  AB.push({ Id: abId, Title: 'Leave: ' + off.Title, MemberId: off.Id, MemberName: off.Title, Kind: 'Leave', StartDate: day(-1), EndDate: day(30), StartTime: '', EndTime: '', Note: '', AddedBy: off.Title });
  await as(people.morgan.Email); await openNew();
  await pg.$eval('#nt-owner', (s, id) => { const o = s.querySelector(`option[value="${id}"]`); o.hidden = false; s.value = String(id); s.dispatchEvent(new Event('change', { bubbles: true })); }, off.Id); await idle();
  const warn = (await pg.textContent('#nt-warn')) || '';
  ok(new RegExp(off.Title + ' is off on .*Leave').test(warn), `assign: someone on leave that day gets a warning (${warn})`);
  ok(!(await pg.$$eval('[data-ntpick]', b => b.map(x => +x.dataset.ntpick))).includes(off.Id), 'assign: someone off that day is not a quick pick');
  mock.lists.Ech_Absences.items = AB.filter(a => a.Id !== abId);

  /* ===== Opened ===== */
  await as(people.morgan.Email); await openNew();
  const cal = people.calloway;
  await pg.fill('#nt-title', 'Assign test: opened receipt');
  await pg.$eval('#nt-owner', (s, id) => { const o = s.querySelector(`option[value="${id}"]`); o.hidden = false; s.value = String(id); s.dispatchEvent(new Event('change', { bubbles: true })); }, cal.Id);
  ok(/you will see when they open it/.test(await sumTxt()), 'assign: the line says you will see when they open it');
  await toasts(); await pg.click('#nt-save'); await waitToast('Sent to'); await idle();
  const rt = T().find(t => t.Title === 'Assign test: opened receipt');
  ok(!!rt && rt.OwnerMemberId === cal.Id, 'assign: sent to one person');
  const openTask = async (id) => { const t = T().find(x => x.Id === id); await search(t.Title); await pg.click(`[data-act=openModal][data-id="${id}"]`); await idle(); };
  await openTask(rt.Id);
  ok(!upd(rt.Id).some(u => u.Title === 'Opened'), 'assign: opening it as the one who gave it is not Opened');
  ok(/Not opened yet/.test((await pg.textContent('.modal')) || ''), 'assign: the one who gave it sees Not opened yet');
  await as(cal.Email); await openTask(rt.Id); await pg.waitForTimeout(800);
  const op = upd(rt.Id).filter(u => u.Title === 'Opened');
  ok(op.length === 1 && op[0].AuthorName === cal.Title, 'assign: the person it went to opening it saves Opened');
  await pg.click('#md-close').catch(() => {}); await openTask(rt.Id); await pg.waitForTimeout(600);
  ok(upd(rt.Id).filter(u => u.Title === 'Opened').length === 1, 'assign: Opened is saved once');
  await as(people.morgan.Email); await openTask(rt.Id);
  ok(/Opened (just now|\d+ (min|sec))/.test((await pg.textContent('.modal .chip.seen')) || ''), `assign: the one who gave it now sees Opened (${await pg.textContent('.modal .chip.seen').catch(() => '')})`);
  await pg.click('#md-close').catch(() => {});
  // A task you made for yourself never asks whether it was opened.
  await openNew(); await pg.fill('#nt-title', 'Assign test: my own'); await toasts(); await pg.click('#nt-save'); await waitToast('Created'); await idle();
  const mine = T().find(t => t.Title === 'Assign test: my own');
  await openTask(mine.Id);
  ok(!(await pg.$('.modal .chip.seen')) && !upd(mine.Id).some(u => u.Title === 'Opened'), 'assign: your own task shows no Opened line');
  await pg.click('#md-close').catch(() => {});

  /* ===== A supervisor without teams, and a phone ===== */
  await as(cal.Email); await openNew();
  const cw = await pg.$$eval('.ntk-who [data-ntkind]', b => b.map(x => x.dataset.ntkind));
  ok(!cw.includes('Teams') && cw.includes('Task') && cw.includes('Mass'), `assign: a supervisor with no teams under them sees no Teams (${cw.join(',')})`);
  await pg.setViewportSize({ width: 412, height: 900 }); await openNew();
  const wide = await pg.evaluate(() => { const c = document.querySelector('#nt-card'); return c ? c.scrollWidth - c.clientWidth : 99; });
  ok(wide <= 1, `assign: New fits a phone (${wide}px over)`);
  await pg.setViewportSize({ width: 1366, height: 900 });
};
