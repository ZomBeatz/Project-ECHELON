// Tests: search across everything, and phone-sized screens.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- phone).
module.exports = async (h) => {
  const { pg, ok, as, people, search, M, U, tab } = h;

  await as(people.morgan.Email);
  let st = await search('calloway');
  ok(/People \(\d+\)/.test(st) && /Tasks \(\d+\)/.test(st), 'search: finds people as well as tasks');
  ok(await pg.$$eval('main mark', x => x.length) > 0, 'search: shows what matched');
  const g = (h.mock.lists.Ech_Groups.items || []).find(x => String(x.Active) !== 'false');
  if (g) { st = await search(g.Title.slice(0, 6)); ok(/Groups \(\d+\)/.test(st), 'search: finds groups'); }
  st = await search('zzqx nothing');
  ok(/Nothing matches/.test(st), 'search: says where it looked when nothing matches');
  await pg.click('#srch-clr');

  // Phone
  await pg.setViewportSize({ width: 375, height: 760 });
  await as(people.morgan.Email);
  const wide = () => pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  ok(!(await wide()), 'phone: My queue fits the screen');
  ok(await pg.$eval('.e-me', e => { const a = e.getBoundingClientRect(), s = document.querySelector('#ech-srch').getBoundingClientRect(); return Math.abs(a.top - s.top) < 12; }), 'phone: search, New and your menu share one row');
  await pg.click('[data-nav=status]'); await pg.click('.statseg [data-nav=manpower]').catch(() => {});
  ok(!(await wide()), 'phone: Team pages fit the screen; the sub-tabs scroll on their own');
  ok(await pg.$eval('.statseg [aria-selected="true"]', e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; }).catch(() => false), 'phone: the open sub-tab is scrolled into view');
  ok(!!(await pg.$('.nav-more [data-nav=acct]')), 'phone: tabs that do not fit go into More');
  await pg.click('.nav-more > summary'); await pg.click('.nav-more [data-nav=acct]');
  ok(await pg.$eval('.e-nav [aria-current="page"]', e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; }), 'phone: the open tab in the top menu stays in view');
  await tab('schedule');
  ok(await pg.$eval('[data-calview=day]', e => e.getAttribute('aria-selected') === 'true'), 'phone: the calendar opens on Day');
  await pg.click('[data-nav=queue]'); await pg.click('.qmain [data-act=openModal]');
  ok(await pg.$eval('.modal', e => e.getBoundingClientRect().width <= window.innerWidth), 'phone: task details fit the screen');
  await pg.click('#md-close');
  await pg.setViewportSize({ width: 1366, height: 900 });
};
