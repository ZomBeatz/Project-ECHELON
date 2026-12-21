// Tests: ease-of-use review 2 (v0.0.56): overload is never hidden, the dashboard order, Help in the top bar,
// Team settings from any Team page, Get set up on Admin, and Hand it out saying who it goes to.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- review2).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, addTask, own, day, M } = h; // M: the roster list
  // Someone in the deepest team under the NCOIC, so "My level" leaves them out, with a tiny capacity.
  const U = mock.lists.Ech_Units.items, depth = (u) => { let d = 0, x = u; while (x && x.ParentUnitId && d < 9) { x = U.find(k => k.Id === x.ParentUnitId); d++; } return d; };
  const deep = U.filter(u => !/Unit Pick|Inbound|Import/.test(u.Title)).sort((a, b) => depth(b) - depth(a))[0];
  const rid = M().reduce((n, m) => Math.max(n, m.Id), 0) + 1, rev = { Id: rid, Title: 'Amn Review Two', Email: 'review.two@us.af.mil', UnitId: deep.Id, TeamName: deep.Title, RoleLevel: 'Member', Capacity: 1 };
  M().push(rev);
  addTask(Object.assign({ Title: 'Review 2 heavy job', Effort: 5, DueDate: day(1) }, own(rev)));
  await as(people.morgan.Email);
  ok(/Amn Review Two \(\d+%\)/.test(await pg.textContent('#lead-over').catch(() => '')), 'overload: a lead\'s Your people card names who is overloaded below them');
  const order = await pg.$$eval('.qmain > *', els => els.map(e => e.matches('.next') ? 'next' : /Up next/.test((e.querySelector('h3') || {}).textContent || '') ? 'up' : e.id === 'lead-sum' ? 'lead' : '').filter(Boolean));
  ok(order.indexOf('next') === 0 && order.indexOf('up') === 1 && order.indexOf('lead') > order.indexOf('up'), 'dashboard: Do this next, then Up next, then Your people ' + order.join(','));
  ok(!!(await pg.$('#ech-help-top')), 'help: a Help button sits in the top bar');
  await pg.click('#ech-help-top'); ok(await pg.isVisible('.modal.help'), 'help: the top bar button opens Help');
  ok(/Records/.test(await pg.textContent('.modal.help')) && /Snapshot/.test(await pg.textContent('.modal.help')), 'help: Help lists Records and Snapshot');
  await pg.click('#hp-close');
  await tab('overview');
  const mine = async () => { if (await pg.$('[data-depth=mine][aria-selected=false]')) { await pg.click('[data-depth=mine]'); await idle(); } };
  await mine();
  ok(/People overloaded \(everyone under you\)/.test(await pg.textContent('.tiles')) && /^[1-9]/.test((await pg.textContent('[data-drill=over] b')).trim()), 'overview: People overloaded counts everyone under you, not only My level');
  ok(/1 overloaded/.test(await pg.textContent('main')), 'overview: the team row says how many are overloaded');
  await tab('workload'); await mine();
  ok(/Amn Review Two/.test(await pg.textContent('#wl-hidden-over').catch(() => '')), 'workload: My level names anyone overloaded below it');
  await pg.click('#wl-hidden-over [data-depth=all]'); await idle();
  ok(!(await pg.$('#wl-hidden-over')) && /Amn Review Two/.test(await pg.textContent('main')), 'workload: Show everyone below lists them');
  await pg.click('[data-depth=mine]').catch(() => {}); await idle();
  ok(!!(await pg.$('#seg-tset')), 'team settings: a button at the end of the Team page bar');
  await pg.click('#seg-tset'); ok(/Team settings/.test(await pg.textContent('.modal')) && !!(await pg.$('.ts-jump [data-tsjump=ts-h-roll]')), 'team settings: opens, with jump buttons');
  await pg.fill('#ts-off-d', day(40)); await pg.fill('#ts-off-n', 'Review day'); await pg.click('[data-tsadd=ts-off]');
  ok((await pg.inputValue('#ts-off')).includes(`${day(40)} Review day`), 'team settings: the date picker adds a day off to the list');
  await pg.click('#md-close');
  await tab('admin');
  ok(/Get set up/.test(await pg.textContent('#setup-card')) && (await pg.$$('#setup-card li')).length === 4, 'admin: Get set up lists the 4 first steps');
  mock.lists.Ech_Members.items = M().filter(m => m.Id !== rid); mock.lists.Ech_Tasks.items = mock.lists.Ech_Tasks.items.filter(t => t.Title !== 'Review 2 heavy job');
};
