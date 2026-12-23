// Tests: v0.0.68. Acting and temp fills with a start date, changing and ending them; the full guide and search finding features;
// Ask AI suggesting changes that the person ticks and saves; the Navy and steel look.
module.exports = async (h) => {
  const { pg, mock, ok, as, people, seats, idle, menus, tab, addTask, own, day, T, upd } = h;
  const A = () => mock.lists.Ech_Assignments.items;

  // Coverage set up ahead of time
  await as(people.morgan.Email); await tab('coverage');
  ok(!!(await pg.$('#cv-start')), 'acting: Cover a seat has a From date');
  await pg.selectOption('#cv-pos', String(seats.pB.Id)); await pg.selectOption('#cv-mem', String(people.eberly.Id));
  await pg.fill('#cv-start', day(10)); await pg.fill('#cv-end', day(14)); await pg.click('#cv-add'); await idle();
  const later = A().filter(a => a.MemberId === people.eberly.Id && a.StartDate === day(10)).slice(-1)[0];
  ok(!!later && later.EndDate === day(14), 'acting: coverage that starts later saves its start and end');
  ok(/Coming up/.test(await pg.textContent('main')) && !!(await pg.$('#cov-ahead [data-cvend]')), 'acting: it shows under Coming up, with its end date to change');
  await pg.fill(`#cov-ahead [data-cvend="${later.Id}"]`, day(16)); await pg.dispatchEvent(`#cov-ahead [data-cvend="${later.Id}"]`, 'change'); await idle();
  ok(A().find(a => a.Id === later.Id).EndDate === day(16), 'acting: changing Until in the table saves it');
  await pg.click(`#cov-ahead [data-act=endCover][data-id="${later.Id}"]`); await idle();
  const gone = A().find(a => a.Id === later.Id);
  ok(gone.EndDate < gone.StartDate && !(await pg.$(`#cov-ahead [data-cvend="${later.Id}"]`)), 'acting: Cancel on coverage that has not started takes it off Coming up');
  // An old assignment with no team on it still shows for its seat's lead, with End
  const old = { Id: A().reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: 'old acting', PositionId: seats.pB.Id, PositionName: 'Old seat name', UnitId: 0, MemberId: people.ashby.Id, MemberName: people.ashby.Title, AssignType: 'Acting', EndDate: '' };
  A().push(old); await as(people.morgan.Email); await tab('coverage');
  ok(!!(await pg.$(`#cov-now [data-act=endCover][data-id="${old.Id}"]`)), 'acting: an old acting row with no team shows, with End');
  await pg.click(`#cov-now [data-act=endCover][data-id="${old.Id}"]`); await idle();
  ok(A().find(a => a.Id === old.Id).EndDate === day(-1), 'acting: End stops it');

  // The full guide and search
  await pg.fill('#ech-srch', 'acting'); await pg.waitForTimeout(500);
  ok(/Help and how to/.test(await pg.textContent('main')) && !!(await pg.$('[data-guideshow=coverage]')), 'guide: search for acting finds the Coverage article');
  await pg.click('main [data-guideshow=coverage]'); await idle();
  ok(!!(await pg.$('.modal.gd #gd-coverage')) && /From and Until/.test(await pg.textContent('#gd-coverage')), 'guide: Show me opens the guide at that article');
  await pg.fill('#gd-q', 'roll call'); await pg.dispatchEvent('#gd-q', 'input'); await pg.waitForTimeout(200);
  ok(await pg.isVisible('#gd-acct') && !(await pg.isVisible('#gd-coverage')), 'guide: the find box narrows the guide as you type');
  await pg.fill('#gd-q', ''); await pg.dispatchEvent('#gd-q', 'input');
  await pg.click('#gd-coverage [data-nav=coverage]'); await idle();
  ok(!(await pg.$('.modal.gd')) && !!(await pg.$('#cov-form')), 'guide: Go there opens the page');
  await pg.fill('#ech-srch', ''); await pg.waitForTimeout(300);
  await as(people.ashby.Email); await pg.keyboard.press('?'); await idle();
  ok(!!(await pg.$('#hp-full')), 'guide: Help has Full guide');
  await pg.click('#hp-full'); await idle();
  ok(!(await pg.$('#gd-admin-relay')) && !!(await pg.$('#gd-do-next')), 'guide: a worker sees the everyday articles, not the admin ones');
  await pg.click('#md-close'); await idle();

  // Ask AI suggests changes, the person ticks and saves
  const t1 = addTask(Object.assign({ Title: 'AI edit me', DueDate: day(2) }, own(people.morgan)));
  // Through the GenAI.mil relay (on after the relay tests) the test plays the flow; with a person's own link the fake GenAI answers.
  const ask = async (q, reply) => { await pg.fill('#ai-q', q);
    if (await pg.$('#ai-relay')) { await pg.click('#ai-ask'); await pg.waitForTimeout(400); const it = mock.lists.Ech_AIRequests.items.filter(x => x.Status === 'Waiting').slice(-1)[0];
      if (it) Object.assign(it, { Status: 'Done', Answer: reply, AnsweredAt: new Date().toISOString(), Modified: new Date().toISOString() }); await pg.waitForTimeout(3800); }
    else { mock.aiReply = reply; await pg.click('#ai-ask'); await pg.waitForTimeout(900); } };
  await as(people.morgan.Email); await menus(); await pg.click('#ech-ai'); await idle();
  if (await pg.$('#ai-url')) { await pg.fill('#ai-url', 'https://genai.example.com/api/v1/'); await pg.fill('#ai-model', 'm'); await pg.fill('#ai-key', 'k-9'); await pg.click('#ai-connect'); await idle(); }
  ok((await pg.textContent('#ai-ctx')).includes(`[T${t1.Id}] AI edit me`), 'ai edits: each task in the summary has a key');
  ok(/suggest changes/.test(await pg.textContent('#ai-ctx')), 'ai edits: the AI is told how to suggest changes');
  await ask('Push my AI edit task out', 'I moved it out a few days.\n```json\n' + JSON.stringify({ echelon_changes: [
    { task: `T${t1.Id}`, due: day(6), status: 'In Progress', comment: 'Waiting on parts' },
    { task: 'T999999', due: day(6) },
    { task: `T${t1.Id}`, priority: 'Whenever' }] }) + '\n```');
  const plan = await pg.textContent('.ai-plan');
  ok(/Suggested changes \(3\)/.test(plan) && !/echelon_changes/.test(await pg.textContent('.ai-chat')), 'ai edits: the answer shows a list of suggested changes, not the raw block');
  ok(/not in Echelon/.test(plan) && /not one Echelon has/.test(plan), 'ai edits: changes that break a rule are shown, unticked, with the reason');
  ok(T().find(t => t.Id === t1.Id).DueDate === day(2), 'ai edits: nothing changes before Save');
  await pg.click('[data-aisave="0"]'); await idle();
  const after = T().find(t => t.Id === t1.Id);
  ok(after.DueDate === day(6) && after.Status === 'In Progress', 'ai edits: Save changes the ticked task');
  ok(upd(t1.Id).some(u => /With Ask AI/.test(u.Note || '') && /Waiting on parts/.test(u.Note || '')), 'ai edits: the timeline says it was saved with Ask AI, with the note');
  mock.aiReply = ''; if (await pg.$('#ai-off')) { await pg.click('#ai-off'); await idle(); }
  mock.lists.Ech_Tasks.items = T().filter(t => t.Id !== t1.Id);

  // Roll call lists for a later day: look and print, not mark
  await as(people.morgan.Email); await tab('acct');
  if (await pg.$('#ac-unit option[value="all"]')) { const v = await pg.$$eval('#ac-unit option', o => (o.find(x => x.value !== 'all') || {}).value); if (v) { await pg.selectOption('#ac-unit', v); await idle(); } }
  await pg.fill('#ac-day', day(3)); await pg.dispatchEvent('#ac-day', 'change'); await idle();
  ok(!!(await pg.$('#ac-ahead')) && !!(await pg.$('#ac-ahead [data-act=acctPrint]')), 'roll call ahead: a later day shows the list with Print this list');
  ok(!(await pg.$('main [data-acst], main .acr button')), 'roll call ahead: nothing on the list can be marked');
  await pg.click('#ac-ahead [data-act=acctPrint]'); await idle();
  ok(await pg.$eval('#ap-day', i => i.value) === day(3), 'roll call ahead: the print window opens on that day');
  await pg.click('#md-close'); await idle();
  await pg.fill('#ac-day', day(0)); await pg.dispatchEvent('#ac-day', 'change'); await idle();

  // The look
  await as(people.brandt.Email);
  const look = await pg.evaluate(() => { const n = document.querySelector('#ech .next'), cs = n && getComputedStyle(n); return cs ? { left: cs.borderLeftWidth, shadow: cs.boxShadow } : null; });
  ok(look && look.left === '1px' && look.shadow === 'none', 'look: Do this next has no colored side bar and no colored shadow');
  ok(!(await pg.evaluate(() => [...document.querySelectorAll('#ech .nlab, #ech .sidehead')].some(e => getComputedStyle(e).textTransform === 'uppercase'))), 'look: no small all-caps labels');
  ok(!/Use the arrows to change it/.test(await pg.textContent('main')), 'look: Up next has no line explaining how it works');
};
