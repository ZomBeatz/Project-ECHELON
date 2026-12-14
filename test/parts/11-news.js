// Tests: New for you.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- news).
module.exports = async (h) => {
  const { pg, b, mock, ok, idle, as, wide, tab, edit, menus, T, MK, task, people, seats, units, read, fs, path, OUT, ROOT, SCHEMA, seedRoster, registry, errs, day, addTask, own, upd, U, M, boxOf, search } = h;
  // ----- New for you: what others did to your work since your last visit -----
  await as(people.morgan.Email);
  const nwId = await pg.$eval('.qmain .next [data-act=openModal], .qmain .ql [data-act=openModal]', e => +e.dataset.id), nwDot = `.qmain :is(.next, .ql) [data-act=openModal][data-id="${nwId}"] + .udot`;
  mock.lists.Ech_TaskUpdates.items.push({ Id: 99970, Title: 'Comment', TaskId: nwId, AuthorName: people.calloway.Title, Note: 'Two phone numbers still missing', CreatedAt: new Date().toISOString(), Modified: new Date().toISOString() });
  await as(people.morgan.Email);
  ok(/commented on/.test(await pg.textContent('.news').catch(() => '')) && !!(await pg.$(nwDot)), 'new for you: a comment from someone else shows in the list, with a dot on the task');
  await pg.click(`.qmain :is(.next, .ql) [data-act=openModal][data-id="${nwId}"]`); await pg.click('#md-close');
  ok(!(await pg.$(nwDot)), 'new for you: opening the task clears its dot');
  await pg.click('#nw-seen'); await as(people.morgan.Email);
  ok(!(await pg.$('.news')), 'new for you: Got it clears the list, and it stays cleared after a refresh');
  await as(people.calloway.Email); ok(!/commented on/.test(await pg.textContent('main')), 'new for you: your own comment is not news to you');
};
