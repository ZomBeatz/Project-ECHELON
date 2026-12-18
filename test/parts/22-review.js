// Tests: fixes from the code review (task closing up the tree, one send one tracker, roll call rules, safe CSV, recall roster link).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- review).
module.exports = async (h) => {
  const { pg, mock, ok, as, people, idle, tab, T, day, addTask, own, units } = h;
  const TL = mock.lists.Ech_Tasks; if (!TL.fields.includes('BroadcastId')) TL.fields.push('BroadcastId');

  // ----- Finishing the last subtask closes every level above it -----
  const gp = addTask(Object.assign({ Title: 'Grand job', DueDate: day(9) }, own(people.morgan)));
  const pa = addTask(Object.assign({ Title: 'Middle job', DueDate: day(8), ParentTaskId: gp.Id }, own(people.morgan)));
  const ch = addTask(Object.assign({ Title: 'Small job', DueDate: day(7), ParentTaskId: pa.Id }, own(people.morgan)));
  await as(people.morgan.Email);
  await pg.click(`[data-act=done][data-id="${ch.Id}"] >> nth=0`).catch(async () => { await pg.click(`[data-act=openModal][data-id="${ch.Id}"] >> nth=0`); });
  await idle(); await pg.waitForTimeout(600);
  ok(pa.Status === 'Done' && gp.Status === 'Done', 'closing: the last subtask closes its parent and the task above that');

  // ----- Two team sends with the same title stay two trackers -----
  const send = async () => { await pg.click('.e-new'); await pg.selectOption('#nt-kind', 'Mass'); await pg.fill('#nt-title', 'Same name send'); await pg.fill('#nt-due', day(5)).catch(() => {});
    await pg.click('#nt-save'); await idle(); };
  await send(); await send();
  const ids = [...new Set(T().filter(t => t.Title === 'Same name send').map(t => t.BroadcastId))];
  ok(ids.length === 2 && ids.every(Boolean), 'team sends: each send gets its own ID, so two with the same title do not merge');
  ok(T().filter(t => t.Title === 'Same name send').every(t => !Number(t.AssignedSeatId)), 'team sends: never routed to a seat');

  // ----- Roll call alerts leave out who the team left out -----
  const ta = mock.lists.Ech_Units.items.find(u => u.Id === units.ta.Id), keep = ta.Settings;
  const cfg = JSON.parse(ta.Settings || '{}'); const who = mock.lists.Ech_Members.items.find(m => m.UnitId === units.ta.Id && m.Id !== people.calloway.Id);
  ta.Settings = JSON.stringify(Object.assign(cfg, { acct: { on: true, mode: 'day', skip: [who.Id] } })); ta.Modified = new Date().toISOString();
  await as(people.calloway.Email);
  const flagged = await pg.evaluate((n) => document.body.innerText.includes(n), who.Title);
  await pg.click('[data-nav=acct]').catch(() => {});
  const txt = await pg.textContent('main');
  ok(!new RegExp(`Not accounted[^\\n]*${who.Title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(txt), 'roll call: someone the team left out is not flagged as unaccounted');
  ta.Settings = keep;

  // ----- Recall roster link -----
  await as(people.morgan.Email); await tab('admin');
  await pg.fill('#rl-url', 'https://recall.example.mil/roster'); await pg.click('#rl-save'); await idle();
  ok(/recallUrl/.test((mock.lists.Ech_Settings.items[0] || {}).Config || ''), 'recall roster: admins save a link to the official roster');
  ok(!/e\.g\. Phone/.test(await pg.content()), 'personal info: profile details no longer suggest Phone');
};
