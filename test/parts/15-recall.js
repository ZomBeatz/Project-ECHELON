// Tests: recall and alerts (Ech_Recalls, Ech_RecallReplies).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- recall).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, tab, units, M, OUT, path } = h;
  const { SCHEMA } = require('../../demo/seed.js');
  for (const k of ['Ech_Recalls', 'Ech_RecallReplies']) if (!mock.lists[k]) mock.lists[k] = { fields: ['Title', 'Id', ...SCHEMA[k]], items: [] };
  const RC = () => mock.lists.Ech_Recalls.items, RR = () => mock.lists.Ech_RecallReplies.items;
  const last = (mid, rid) => RR().filter(x => Number(x.MemberId) === Number(mid) && Number(x.RecallId) === Number(rid)).sort((a, b) => b.Id - a.Id)[0];
  const teamA = M().filter(m => !m.DepartedOn && Number(m.UnitId) === Number(units.ta.Id));
  // From the roster as earlier parts left it: a plain member of Team A answers, another person on the team gets marked by phone
  const ans = teamA.find(m => m.RoleLevel === 'Member' && !mock.lists.Ech_Assignments.items.some(a => Number(a.MemberId) === Number(m.Id) && !a.EndDate)) || people.ashby;
  const tgt = teamA.find(m => m.Id !== ans.Id && m.Id !== people.calloway.Id) || people.brandt;

  // A supervisor starts a recall for their team, after a confirm that says how many people it reaches
  await as(people.calloway.Email); await tab('acct'); await pg.click('[data-actab=recall]'); await pg.waitForSelector('#rc-start');
  await pg.selectOption('#rc-unit', String(units.ta.Id)); await idle();
  await pg.click('#rc-ask'); await idle();
  ok(!!(await pg.$('#rc-go')) === false && /Type a message first/.test(await pg.textContent('body')), 'recall: a message is required');
  await pg.fill('#rc-title', 'Recall test. Report to Bldg 401.'); await pg.click('#rc-ask'); await pg.waitForSelector('#rc-go');
  ok(new RegExp(`Send this recall to ${teamA.length} people`).test(await pg.textContent('#rc-start')), 'recall: the confirm says how many people it reaches');
  await pg.click('#rc-go'); await idle();
  const rc = RC().find(r => r.Title === 'Recall test. Report to Bldg 401.');
  ok(rc && Number(rc.UnitId) === Number(units.ta.Id) && rc.Kind === 'Recall' && rc.StartedByName === people.calloway.Title && !rc.EndedAt, 'recall: starting one saves it for the team');
  ok(!!(await pg.$(`#rc-board-${rc.Id}`)) && !!(await pg.$(`#rc-bar-${rc.Id}`)), 'recall: the starter sees the board, and the red bar for their own answer');

  // Someone on the team sees the red bar on every page and answers, with a note
  await as(ans.Email);
  ok(/RECALL/.test(await pg.textContent(`#rc-bar-${rc.Id}`)) && !(await pg.$('[data-rcboard]')), 'recall: a member on the team sees the red bar (and no board)');
  await pg.click('[data-nav=status]').catch(() => {}); await idle();
  ok(!!(await pg.$(`#rc-bar-${rc.Id}`)), 'recall: the bar stays on other pages');
  await pg.screenshot({ path: path.join(OUT, 'recall-bar.png'), clip: { x: 0, y: 0, width: 1366, height: 330 } });
  await pg.fill(`#rc-note-${rc.Id}`, 'ETA 10 min'); await pg.click(`#rc-bar-${rc.Id} [data-rcans="En route"]`); await idle();
  const a1 = last(ans.Id, rc.Id);
  ok(a1 && a1.Status === 'En route' && a1.Note === 'ETA 10 min' && !a1.MarkedBy, 'recall: an answer saves with its note');
  ok(/You answered En route/.test(await pg.textContent('.rcbar.rc-ok')), 'recall: after answering the bar shrinks to what they answered');
  await pg.click('[data-rcedit]'); await pg.click(`#rc-bar-${rc.Id} [data-rcans="Accounted for"]`); await idle();
  ok(last(ans.Id, rc.Id).Status === 'Accounted for' && RR().filter(x => Number(x.MemberId) === Number(ans.Id)).length === 2, 'recall: changing the answer adds a new one and keeps the first');

  // Not on the team: no bar. A sibling team's lead: no bar either.
  await as(people.eberly.Email);
  ok(!(await pg.$('.rcbar')), 'recall: people outside the team see nothing');
  await as(people.fairbanks.Email);
  ok(!(await pg.$('.rcbar')), "recall: another team's lead sees nothing");

  // The lead above sees a slim line, opens the board, filters to No answer and marks someone reached by phone
  await as(people.morgan.Email);
  ok(new RegExp(`Recall under way.*1 of ${teamA.length} answered`).test(await pg.textContent('.rcbar.rc-ok')), 'recall: the lead above sees how many answered');
  await pg.click('[data-rcboard]'); await pg.waitForSelector(`#rc-board-${rc.Id}`);
  await pg.screenshot({ path: path.join(OUT, 'recall-board.png'), fullPage: true });
  await pg.click(`#rc-board-${rc.Id} [data-rcfil=none]`); await idle();
  const rows = await pg.$$eval(`#rc-board-${rc.Id} tbody tr td:first-child`, els => els.map(e => e.textContent));
  ok(rows.length === teamA.length - 1 && !rows.includes(ans.Title), 'recall: No answer lists only those who have not answered');
  await pg.selectOption(`#rc-board-${rc.Id} [data-rcmark="${tgt.Id}"]`, 'Accounted for'); await idle();
  const a2 = last(tgt.Id, rc.Id);
  ok(a2 && a2.Status === 'Accounted for' && a2.MarkedBy === people.morgan.Title, 'recall: a lead marks someone reached by phone');

  // A new alert reaches someone already in Echelon without a reload (checked when the tab comes back into view)
  await as(people.eberly.Email);
  const al = { Id: RC().reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: 'Base closed for weather. Stay home.', Kind: 'Alert', UnitId: units.wc.Id, Details: '', StartedById: people.morgan.Id, StartedByName: people.morgan.Title, StartedAt: new Date().toISOString(), EndedAt: '', EndedByName: '', Modified: new Date().toISOString() };
  RC().push(al);
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pg.waitForSelector(`#rc-bar-${al.Id}`, { timeout: 5000 }).catch(() => {});
  ok(/ALERT/.test((await pg.textContent(`#rc-bar-${al.Id}`).catch(() => '')) || ''), 'alert: shows up without a reload');
  await pg.click(`#rc-bar-${al.Id} [data-rcans="Got it"]`); await idle();
  ok(last(people.eberly.Id, al.Id).Status === 'Got it' && !(await pg.$('[data-rcedit]')), 'alert: Got it confirms it, with nothing to change');

  // Ending it removes the bar; the board stays under Earlier with the summary
  await as(people.calloway.Email); await tab('acct'); await pg.click('[data-actab=recall]'); await pg.waitForSelector(`#rc-board-${rc.Id}`);
  await pg.click(`#rc-board-${rc.Id} [data-rcend]`); await idle();
  ok(!!RC().find(r => r.Id === rc.Id).EndedAt && /Ended/.test(await pg.textContent(`#rc-board-${rc.Id}`)), 'recall: ending it saves when');
  await as(ans.Email);
  ok(!(await pg.$(`#rc-bar-${rc.Id}`)) && !!(await pg.$(`#rc-bar-${al.Id}`)), 'recall: an ended recall leaves the bar; the alert still shows');

  // Without the lists, the Recall tab says to run the list checker and nothing breaks
  const keep = { a: mock.lists.Ech_Recalls, b: mock.lists.Ech_RecallReplies };
  delete mock.lists.Ech_Recalls; delete mock.lists.Ech_RecallReplies;
  await as(people.calloway.Email); await tab('acct'); await pg.click('[data-actab=recall]'); await idle();
  ok(/Ech_Recalls and Ech_RecallReplies lists are not on this site yet/.test(await pg.textContent('main')) && !(await pg.$('.rcbar')), 'recall: missing lists show the list checker message');
  mock.lists.Ech_Recalls = keep.a; mock.lists.Ech_RecallReplies = keep.b;
  RC().length = 0; RR().length = 0;
  await as(people.morgan.Email);
};
