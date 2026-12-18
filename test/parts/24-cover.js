// Tests: leave cover. A supervisor going on leave gives their boss a task to name a temp.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- cover).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, seats, day } = h;
  const TK = () => mock.lists.Ech_Tasks.items, AS = mock.lists.Ech_Assignments.items;
  const fb = people.fairbanks, boss = people.morgan;
  // Nobody else covers Team B's seat on those dates yet.
  mock.lists.Ech_Assignments.items = AS.filter(a => !(a.PositionId === seats.pB.Id && a.MemberId !== fb.Id && a.AssignType !== 'Primary'));
  const askFor = () => TK().filter(t => /^Name a temp for Supervisor, Team B: /.test(t.Title) && t.Status === 'Open');
  await as(fb.Email); await pg.click('[data-nav=schedule]');
  await pg.click('main [data-act=evNew]'); await pg.selectOption('#ev-kind', 'Leave'); await pg.check('#ev-all'); await pg.fill('#ev-from', day(40)); await pg.fill('#ev-to', day(44)); await pg.click('#ev-save'); await idle();
  const ask = askFor()[0];
  ok(ask && ask.OwnerMemberId === boss.Id && ask.DueDate === day(39) && /SSgt Fairbanks Leave/.test(ask.Title), 'leave cover: a supervisor on leave gives their boss a task to name a temp, due the day before');
  ok(/Coverage/.test(ask.Details || ''), 'leave cover: the task says where to add the temp');
  await pg.click('main [data-act=evNew]'); await pg.selectOption('#ev-kind', 'Leave'); await pg.check('#ev-all'); await pg.fill('#ev-from', day(40)); await pg.fill('#ev-to', day(44)); await pg.click('#ev-save'); await idle();
  ok(askFor().length === 1, 'leave cover: the same trip does not make a second task');
  await pg.click('main [data-act=evNew]'); await pg.fill('#ev-note', 'Dentist'); await pg.fill('#ev-from', day(41)); await pg.fill('#ev-t1', '09:00'); await pg.fill('#ev-t2', '10:00'); await pg.click('#ev-save'); await idle();
  ok(askFor().length === 1, 'leave cover: an appointment does not ask for a temp');
  const before = TK().length;
  await as(people.eberly.Email); await pg.click('[data-nav=schedule]');
  await pg.click('main [data-act=evNew]'); await pg.selectOption('#ev-kind', 'Leave'); await pg.check('#ev-all'); await pg.fill('#ev-from', day(40)); await pg.fill('#ev-to', day(41)); await pg.click('#ev-save'); await idle();
  ok(TK().length === before, 'leave cover: someone without a lead seat going on leave makes no task');
  await as(boss.Email); await tab('coverage');
  await pg.selectOption('#cv-pos', String(seats.pB.Id)); await pg.selectOption('#cv-mem', String(people.eberly.Id)); await pg.selectOption('#cv-type', 'Temp Fill'); await pg.fill('#cv-end', day(44)); await pg.click('#cv-add'); await idle();
  ok(ask.Status === 'Done' && !askFor().length, 'leave cover: adding a Temp Fill for the seat closes the task');
};
