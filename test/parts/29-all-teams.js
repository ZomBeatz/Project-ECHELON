// Tests: hand one task to all of your teams, or the teams you pick (New task and Hand it down).
// Runs after the parts before it, or alone (npm run test:part -- all-teams).
module.exports = async (h) => {
  const { pg, ok, idle, as, tab, people, T, addTask, own } = h;
  await as(people.morgan.Email); await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=Mass]');
  const opts = await pg.$$eval('#nt-team option', os => os.map(o => o.value));
  ok(opts[0] === '__all' && opts.includes('__some'), 'all teams: New task offers all my teams first, and some of my teams');
  await pg.selectOption('#nt-team', '__some'); await idle();
  const teams = await pg.$$eval('[data-audteam][data-pfx=nt]', x => x.map(b => b.dataset.audteam));
  for (const t of teams.slice(1)) { await pg.uncheck(`[data-audteam="${t}"][data-pfx=nt]`); await idle(); }
  const want = await pg.$$eval('[data-audp][data-pfx=nt]:checked', x => x.length);
  await pg.fill('#nt-title', 'Complete CBTs (some)'); await pg.click('#nt-save'); await pg.waitForTimeout(1500);
  const got = T().filter(t => t.Title === 'Complete CBTs (some)');
  ok(teams.length > 1 && want > 0 && got.length === want, `all teams: ticking some teams sends one copy to each person on them (${got.length})`);
  const big = addTask(Object.assign({ Title: 'Complete CBTs (all)', DelegatedById: 9999, DelegatedByName: 'Capt Above' }, own(people.morgan)));
  await as(people.morgan.Email); await tab('delegate'); await pg.click(`[data-act=delegate][data-id="${big.Id}"] >> nth=0`);
  await pg.click('[data-act=dlgChoice][data-c=each]');
  ok(!!(await pg.$('#dlg-deep')), 'all teams: Hand it down shows Everyone on all my teams');
  await pg.check('#dlg-deep'); await pg.click('#dlg-go'); await pg.waitForTimeout(2500);
  const kids = T().filter(t => Number(t.ParentTaskId) === big.Id);
  ok(kids.length > 2 && new Set(kids.map(k => k.TeamName)).size > 1, `all teams: everyone under you gets a copy, across teams (${kids.length})`);
};
