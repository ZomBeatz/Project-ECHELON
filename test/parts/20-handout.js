// Tests: your own tasks never ask to be handed out, Keep it, taking back and deleting what you handed out, By person indents.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- handout).
module.exports = async (h) => {
  const { pg, ok, as, people, idle, tab, T } = h;

  // ----- A task you make for yourself is not "to hand out" -----
  await as(people.morgan.Email); await pg.click('.e-new'); await pg.fill('#nt-title', 'My own thing'); await pg.click('#nt-save'); await idle();
  await tab('delegate');
  ok(!/My own thing/.test(await pg.textContent('.needs').catch(() => '')), 'hand out: a task you made for yourself does not ask to be handed out');

  // ----- Hand one out, then take it back, then delete it -----
  await pg.click('.e-new'); await pg.check('#nt-ownall').catch(() => {});
  await pg.selectOption('#nt-owner', String(people.ashby.Id)); await pg.fill('#nt-title', 'Given then taken'); await pg.click('#nt-save'); await idle();
  const t = T().find(x => x.Title === 'Given then taken');
  ok(t && Number(t.OwnerMemberId) === people.ashby.Id && Number(t.DelegatedById) === people.morgan.Id, 'hand out: the task went to Ashby from you');
  await as(people.ashby.Email); await pg.click(`[data-act=openModal][data-id="${t.Id}"] >> nth=0`);
  ok(!(await pg.$('#md-del')) && !(await pg.$('#md-recall')), 'hand out: the person who got it cannot delete or take it back');
  await pg.click('#md-close').catch(() => {});
  await as(people.morgan.Email); await tab('delegate'); await pg.fill('#dl-q', 'Given then taken').catch(() => {}); await pg.press('#dl-q', 'Enter').catch(() => {});
  await pg.click(`[data-act=openModal][data-id="${t.Id}"] >> nth=0`);
  ok(!!(await pg.$('#md-save')) && !!(await pg.$('#md-recall')) && !!(await pg.$('#md-del')), 'hand out: whoever handed it out can edit it, take it back or delete it');
  pg.once('dialog', d => d.accept()); await pg.click('#md-recall'); await idle();
  ok(Number(t.OwnerMemberId) === people.morgan.Id, 'hand out: Take it back puts it on your own queue');
  await pg.click(`[data-act=openModal][data-id="${t.Id}"] >> nth=0`).catch(async () => { await pg.click('[data-nav=queue]'); await pg.click(`[data-act=openModal][data-id="${t.Id}"] >> nth=0`); });
  await pg.click('#md-del'); await pg.click('#md-del'); await idle();
  ok(!T().some(x => x.Id === t.Id), 'hand out: Delete removes it to the recycle bin');

  // ----- Keep it: something that came down to you, done yourself -----
  const own = T().find(x => x.Title === 'My own thing');
  own.DelegatedById = people.calloway.Id; own.Modified = new Date().toISOString();
  await as(people.morgan.Email); await tab('delegate');
  const had = /My own thing/.test(await pg.textContent('.needs').catch(() => ''));
  await pg.click(`[data-keep="${own.Id}"]`).catch(() => {});
  ok(had && !/My own thing/.test(await pg.textContent('.needs').catch(() => '')), 'hand out: Keep it stops it asking to be handed out');

  // ----- By person: people indent under their team and lead -----
  await pg.click('[data-dview=people]').catch(() => {});
  ok(await pg.$$eval('.pind', x => x.length) > 0 && await pg.$$eval('.pind', x => x.some(e => e.style.getPropertyValue('--i') === '1')), 'by person: people sit indented under their lead');
};
