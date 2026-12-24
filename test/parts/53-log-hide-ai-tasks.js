// Tests: hiding items from My log (Show hidden, Unhide, kept off Your week and the CSV, task itself unchanged),
// and Tasks from email and To Do (admin-only test feature): the prompt lists what is already in Echelon, including work handed
// down on the team, leaves hidden and CUI items out, reads the AI's answer, leaves matches unticked, saves as your own tasks, Undo.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- log-hide).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, day, addTask, own, T, M, idle } = h;
  const me = people.morgan, mem = () => M().find(m => m.Id === me.Id);
  const now = new Date().toISOString();
  const answer = (yes) => { pg.removeAllListeners('dialog'); pg.once('dialog', async (d) => { if (yes) await d.accept(); else await d.dismiss(); }); };
  const csvText = async () => { const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#lg-csv')]); const r = await dl.createReadStream(); return new Promise(res => { let t = ''; r.on('data', c => t += c); r.on('end', () => res(t)); }); };

  /* ===== Hide from My log ===== */
  const paper = addTask(Object.assign({ Title: 'Gave counseling paperwork to Amn Test', Status: 'Done', CompletedAt: now, DueDate: day(-1), LogCategory: 'Leadership' }, own(me)));
  const keep = addTask(Object.assign({ Title: 'Rebuilt the bldg 9 switch stack', Status: 'Done', CompletedAt: now, DueDate: day(-1), LogCategory: 'Mission' }, own(me)));
  const before = JSON.stringify(paper);
  await as(me.Email); await pg.click('[data-nav=log]'); await pg.waitForSelector(`[data-loghide="${paper.Id}"]`);
  ok(/Gave counseling paperwork/.test(await pg.textContent('main')), 'log hide: the item shows on My log first');
  await pg.click(`[data-loghide="${paper.Id}"][data-hide="1"]`); await idle();
  ok(!/Gave counseling paperwork/.test(await pg.textContent('main')) && /Rebuilt the bldg 9/.test(await pg.textContent('main')), 'log hide: Hide takes only that item off My log');
  ok((JSON.parse(mem().Prefs || '{}').logHide || []).includes(paper.Id), 'log hide: it is saved on your own roster item, so it follows you');
  ok(JSON.stringify(T().find(t => t.Id === paper.Id)) === before, 'log hide: the task itself is not changed (leads still see it)');
  ok(/Show hidden \(1\)/.test(await pg.textContent('#lg-showhid')) && /1 hidden item is off this page/.test(await pg.textContent('#lg-hidnote')), 'log hide: Show hidden says how many are hidden');
  ok(!/Gave counseling paperwork/.test(await csvText()), 'log hide: a hidden item stays out of Export CSV');
  await pg.click('#lg-week'); await idle();
  const wk = await pg.textContent('.recap').catch(() => '');
  ok(/Your week/.test(wk) && !/Gave counseling paperwork/.test(wk), 'log hide: Your week leaves the hidden item out');
  await pg.click('#lg-week'); await idle();
  await pg.click('#lg-showhid'); await idle();
  ok(/Gave counseling paperwork/.test(await pg.textContent('main')) && !!(await pg.$('.lg-hid')) && !!(await pg.$(`[data-loghide="${paper.Id}"][data-hide="0"]`)), 'log hide: Show hidden brings it back, marked Hidden, with Unhide');
  await pg.click('[data-nav=queue]'); await idle(); await pg.click('[data-nav=log]'); await idle();
  ok(!/Gave counseling paperwork/.test(await pg.textContent('main')), 'log hide: leaving My log hides them again');
  await as(me.Email); await pg.click('[data-nav=log]'); await idle();
  ok(!/Gave counseling paperwork/.test(await pg.textContent('main')), 'log hide: still hidden after opening Echelon again');
  await pg.click('#lg-showhid'); await idle(); await pg.click(`[data-loghide="${paper.Id}"][data-hide="0"]`); await idle();
  ok(!(JSON.parse(mem().Prefs || '{}').logHide || []).includes(paper.Id) && !(await pg.$('#lg-showhid')), 'log hide: Unhide puts it back for good');
  await pg.click(`[data-loghide="${paper.Id}"][data-hide="1"]`); await idle(); // hidden again for the import test below
  await pg.click('#ech-undo'); await idle();
  ok(!(JSON.parse(mem().Prefs || '{}').logHide || []).includes(paper.Id), 'log hide: Undo on the message puts it back');
  await pg.click(`[data-loghide="${paper.Id}"][data-hide="1"]`); await idle();

  /* ===== Tasks from email and To Do (test, admins only) ===== */
  const ta = M().find(m => m.Id === people.brandt.Id);
  const down = addTask(Object.assign({ Title: 'Turn in the Q1 training report', DelegatedById: people.calloway.Id, DelegatedByName: M().find(m => m.Id === people.calloway.Id).Title, DueDate: day(6) }, own(ta)));
  const room = addTask(Object.assign({ Title: 'Reserve a room for the staff meeting', DueDate: day(3) }, own(me)));
  const secret = addTask(Object.assign({ Title: 'Quiet CUI tasker for the director', IsCUI: true, DueDate: day(2) }, own(me)));
  await as(people.calloway.Email);
  ok(!(await pg.$('[data-act=atOpen]')), 'ai tasks: people who are not admins do not see From email');
  await as(me.Email); await pg.waitForSelector('[data-act=atOpen]');
  ok(/Test/.test(await pg.textContent('#q-list-card [data-act=atOpen]')), 'ai tasks: admins see From email above Up next, marked Test');
  await pg.click('[data-act=atOpen]'); await pg.waitForSelector('#at-prompt', { state: 'attached' });
  let pr = await pg.$eval('#at-prompt', e => e.value);
  ok(pr.includes(`#${down.Id} Turn in the Q1 training report`) && pr.includes(`#${room.Id} Reserve a room`), 'ai tasks: the prompt lists your tasks and work open on your team');
  const cal = M().find(m => m.Id === people.calloway.Id);
  ok(pr.includes(`from ${cal.Title}`) && /ALREADY IN ECHELON/.test(pr) && /already handed down/.test(pr), 'ai tasks: the prompt says who handed work out and asks the AI to skip it');
  ok(!pr.includes('Gave counseling paperwork'), 'ai tasks: items hidden from My log stay out of the prompt');
  ok(!pr.includes('Quiet CUI tasker') && /CUI task/.test(pr), 'ai tasks: CUI task titles stay out unless ticked');
  await pg.check('#at-cui'); await idle();
  pr = await pg.$eval('#at-prompt', e => e.value);
  ok(pr.includes('Quiet CUI tasker'), 'ai tasks: List CUI task titles too adds them');
  await pg.uncheck('#at-cui'); await idle();
  await pg.uncheck('.at-src[value=teams]'); await idle();
  ok(!/Teams chats/.test(await pg.$eval('#at-prompt', e => e.value)), 'ai tasks: the sources you untick leave the prompt');
  const reply = '```json\n' + JSON.stringify({ echelon: 1, kind: 'tasks', tasks: [
    { title: 'Submit Q1 training report', due: day(6), priority: 'High', lane: 'Training', effort: 2, from: 'MSgt Above', source: 'Email, today', already: 0 },
    { title: 'Book the conference room for staff meeting', priority: 'normal', lane: 'admin', effort: 1, already: room.Id },
    { title: 'Send the new recall roster to the first sergeant', details: 'Use the December roster', due: day(4), priority: 'High', lane: 'Personnel', effort: 3, from: 'Maj Doe', source: 'Email, Dec 20', already: 0 },
    { title: 'Send the new recall roster to the first sergeant', already: 0 }] }) + '\n```';
  await pg.fill('#at-json', reply); await pg.click('#at-read'); await pg.waitForSelector('.at-t');
  const rows = await pg.$$eval('.at-t tbody tr', rs => rs.map(r => ({ t: r.textContent, on: r.querySelector('input').checked })));
  ok(rows.length === 4, 'ai tasks: every item in the answer is listed ' + rows.length);
  ok(!rows[0].on && /Already in Echelon: "Turn in the Q1 training report", SrA Brandt/.test(rows[0].t), 'ai tasks: work someone above already handed out is matched by its words and left unticked ' + rows[0].t);
  ok(!rows[1].on && /Reserve a room/.test(rows[1].t), 'ai tasks: the AI\'s "already" number is matched and left unticked');
  ok(rows[2].on && !rows[3].on && /Listed twice/.test(rows[3].t), 'ai tasks: a new item is ticked, a repeat in the answer is not');
  ok(/Add 1 task/.test(await pg.textContent('#at-save')), 'ai tasks: the button counts what will be added');
  await pg.click('#at-save'); await idle(); await pg.waitForTimeout(400);
  const made = T().find(t => t.Title === 'Send the new recall roster to the first sergeant');
  ok(made && made.OwnerMemberId === me.Id && made.Priority === 'High' && made.Lane === 'Personnel' && made.DueDate === day(4) && made.Effort === 3 && /From: Maj Doe/.test(made.Details) && /Use the December roster/.test(made.Details), 'ai tasks: Add saves it as your own task with its due date, priority, lane, size and where it came from');
  ok(T().filter(t => /Q1 training report/.test(t.Title)).length === 1 && T().filter(t => t.Title === 'Send the new recall roster to the first sergeant').length === 1, 'ai tasks: no duplicates were made');
  ok(mock.lists.Ech_TaskUpdates.items.some(u => made && u.TaskId === made.Id && /AI task import/.test(u.Note || '')), 'ai tasks: the timeline says it came from the import');
  await pg.click('[data-act=atOpen]'); await pg.waitForSelector('#at-undo', { state: 'attached' });
  answer(true); await pg.click('#at-undo'); await idle(); await pg.waitForTimeout(400);
  ok(!T().some(t => t.Title === 'Send the new recall roster to the first sergeant'), 'ai tasks: Undo removes the tasks from the last import');
  await pg.click('#md-close').catch(() => {}); await idle();
  await tab('admin');
  ok(!!(await pg.$('#atadm-card')), 'ai tasks: Admin > Settings explains where it is');
  // Leave the data as it was for the parts after this one.
  [down, room, secret].forEach(x => { const i = T().indexOf(x); if (i >= 0) T().splice(i, 1); });
  void keep;
};
