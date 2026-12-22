// Tests: Customize, tips, own order, snooze, kudos, weekly recap.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- personal).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // Set up by earlier parts
  const tcU = U().find(u => u.Title === 'Team C'), tessaM = M().find(m => m.Email === 'tessa.lindqvist@us.af.mil');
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
  ok(/Welcome to Echelon/.test(await pg.textContent('.tour')) && /Step 1 of 4/.test(await pg.textContent('.tour')), 'quick start shows for a new person');
  await pg.click('#tour-next'); await pg.click('#tour-next');
  ok(/Put time off on the Calendar/.test(await pg.textContent('.tour')), 'quick start: next step');
  await pg.click('#tour-next'); await pg.click('#tour-next'); await idle();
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
};
