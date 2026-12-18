// Tests: shop priorities (linked tasks move up), repeating calendar entries (meetings).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- shop).
module.exports = async (h) => {
  const { pg, mock, ok, as, people, idle, tab, T, day, addTask, own, units } = h;
  const AB = mock.lists.Ech_Absences; if (!AB.fields.includes('Repeat')) AB.fields.push('Repeat');

  // ----- Shop priorities -----
  const big = addTask(Object.assign({ Title: 'Work the ticket backlog', DueDate: day(20) }, own(people.calloway)));
  await as(people.morgan.Email); await tab('delegate'); await pg.click('[data-dview=prio]');
  ok(await pg.isVisible('#shop-prios'), 'shop priorities: leads set them on Tasks > Priorities');
  await pg.selectOption('#sp-for', String(units.ta.Id)).catch(() => {});
  await pg.fill('#sp-t', 'Lower the ticket queue'); await pg.fill('#sp-why', 'Under 20 open'); await pg.selectOption('#sp-task', String(big.Id)).catch(() => {}); await pg.click('#sp-add'); await idle();
  const ta = mock.lists.Ech_Units.items.find(u => u.Id === units.ta.Id), pr = (JSON.parse(ta.Settings || '{}').prios || [])[0];
  ok(pr && pr.t === 'Lower the ticket queue' && pr.tasks.includes(big.Id), 'shop priorities: saved for the team, linked to a task');
  await as(people.calloway.Email);
  ok(/Shop priorities:[\s\S]*Lower the ticket queue/.test(await pg.textContent('main')), 'shop priorities: people in the team see them on My queue');
  ok(/For: Lower the ticket queue/.test(await pg.textContent('main')), 'shop priorities: the linked task gets a chip');

  // ----- Repeating meetings -----
  await pg.click('[data-nav=schedule]'); await pg.click('[data-act=evNew]');
  await pg.uncheck('#ev-all').catch(() => {}); await pg.fill('#ev-from', day(1)); await pg.fill('#ev-to', day(1));
  await pg.fill('#ev-t1', '0900'); await pg.fill('#ev-t2', '1000'); await pg.fill('#ev-note', 'Weekly sync');
  await pg.selectOption('#ev-rep', 'w');
  ok(await pg.isVisible('.rep-w'), 'meetings: weekly shows the days to pick');
  await pg.click('#ev-save'); await idle();
  const mtg = AB.items.find(a => a.Note === 'Weekly sync'), r = mtg && JSON.parse(mtg.Repeat || '{}');
  ok(r && r.f === 'w' && r.days && r.days.length === 1, 'meetings: saved once with how it repeats');
  const copies = await pg.evaluate(() => 0);
  await pg.click('[data-calview=list]').catch(() => {});
  const n = await pg.$$eval('.cl-it', (x) => x.filter(e => /Weekly sync|0900/.test(e.textContent)).length).catch(() => 0);
  ok(n >= 2, 'meetings: it shows every week, not just once');
  const occ = await pg.$$eval('[data-evday]', x => (x.find(e => e.dataset.evday && /0900/.test(e.textContent)) || {}).dataset ? x.find(e => e.dataset.evday && /0900/.test(e.textContent)).dataset.evday : '');
  await pg.click(`[data-evday="${occ}"] >> nth=0`);
  ok(/Every week on/.test(await pg.textContent('.modal')), 'meetings: opening one shows how it repeats');
  await pg.click('#ev-skip'); await idle();
  ok((JSON.parse(mtg.Repeat).x || []).includes(occ), 'meetings: Skip only that day keeps the rest');
  await pg.click(`[data-ev="${mtg.Id}"] >> nth=0`); await pg.selectOption('#ev-rep', 'mn'); await pg.click('#ev-save'); await idle();
  ok(JSON.parse(mtg.Repeat).f === 'mn', 'meetings: change to monthly on the same weekday');
  await pg.click(`[data-ev="${mtg.Id}"] >> nth=0`); await pg.selectOption('#ev-rep', ''); await pg.click('#ev-save'); await idle();
  ok(!mtg.Repeat, 'meetings: Does not repeat turns it back into one entry');

  // ----- Admin tools: hidden until turned on -----
  await as(people.morgan.Email);
  const hasAdm = async () => !!(await pg.$('.e-nav [data-nav=setup], .e-nav [data-nav=admin]'));
  ok(await hasAdm(), 'admin tools: on (tests start with them on)');
  await pg.click('.umenu summary'); await pg.click('#ech-admin'); await idle();
  ok(!(await hasAdm()), 'admin tools: hiding them shows the app like everyone else sees it');
  await as(people.morgan.Email);
  ok(!(await hasAdm()), 'admin tools: stays hidden next time');
  await pg.click('.umenu summary'); await pg.click('#ech-admin'); await idle();
  ok(await hasAdm(), 'admin tools: Show admin tools brings them back');

  // ----- Update address through a web filter -----
  const seen = []; const watch = (q) => { if (/version\.json/.test(q.url())) seen.push(q.url()); }; pg.on('request', watch);
  await as(people.morgan.Email); await tab('admin');
  await pg.click('.upd-base summary'); await pg.fill('#upd-base', 'https://safe.example.com/https://zombeatz.github.io/Project-ECHELON'); await pg.click('#upd-base-save'); await idle();
  await pg.click('#upd-go'); await pg.waitForTimeout(800);
  ok(seen.some(u => u.startsWith('https://safe.example.com/https://zombeatz.github.io/Project-ECHELON/app/version.json')), 'updates: admins can change the address, like through a web filter');
  await pg.click('#upd-base-reset'); await idle(); pg.off('request', watch);
  ok(!/updBase":"h/.test((mock.lists.Ech_Settings.items[0] || {}).Config || ''), 'updates: Use the normal address puts it back');
};
