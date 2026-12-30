// Tests: New for you at the top of My dashboard (the reason for the number beside My dashboard),
// and one calendar entry for several people (Add more people).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- news-top).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, people, M } = h;

  /* ===== New for you sits at the top ===== */
  await as(people.morgan.Email);
  const nwId = await pg.$eval('.qmain .next [data-act=openModal], .qmain .ql [data-act=openModal]', e => +e.dataset.id);
  mock.lists.Ech_TaskUpdates.items.push({ Id: 99980, Title: 'Comment', TaskId: nwId, AuthorName: people.calloway.Title, Note: 'Room 12 is free now', CreatedAt: new Date().toISOString(), Modified: new Date().toISOString() });
  await as(people.morgan.Email);
  await pg.click('[data-nav=schedule]'); await idle();
  ok(!!(await pg.$('[data-nav=queue] .nbadge')), 'news top: away from the dashboard, My dashboard shows a number');
  await pg.click('[data-nav=queue]'); await idle();
  const order = await pg.evaluate(() => { const n = document.querySelector('.qmain .news'), x = document.querySelector('.qmain .next'); return !!n && !!x && !!(n.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING); });
  ok(order && /Room 12 is free now/.test(await pg.textContent('.news')), 'news top: New for you, with the reason, sits above Do this next');
  ok(/number on My dashboard counts these/.test(await pg.textContent('.news')), 'news top: it says the number counts these');
  await pg.click('#nw-seen'); await idle();
  ok(!(await pg.$('.news')), 'news top: Got it still clears it');

  /* ===== One calendar entry for several people ===== */
  const AB = () => mock.lists.Ech_Absences.items, n0 = AB().length;
  const lday = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  // A lead with at least two people under them: the first one found among the usual test people.
  let lead = null, picks = [];
  for (const k of ['morgan', 'calloway', 'ashby', 'brandt']) {
    if (!people[k]) continue;
    await as(people[k].Email); await pg.click('[data-nav=schedule]'); await idle(); await pg.click('main [data-act=evNew]');
    const ids = await pg.$$eval('#ev-who option', o => o.map(x => +x.value)).catch(() => []);
    if (ids.length >= 3) { lead = M().find(m => m.Email === people[k].Email); picks = ids.filter(i => i !== lead.Id).slice(0, 2); break; }
    await pg.click('#md-close');
  }
  const brandt = lead, tessa = { Id: picks[0] }, mateo = { Id: picks[1] }; // the lead and two of their people
  ok(!!lead && !!(await pg.$('details.ev-also')), 'cal people: a lead sees Add more people on a new entry');
  await pg.click('details.ev-also > summary');
  await pg.selectOption('#ev-kind', 'Training'); await pg.fill('#ev-note', 'Cyber awareness class');
  await pg.fill('#ev-from', lday(20)); await pg.fill('#ev-t1', '09:00'); await pg.fill('#ev-t2', '10:00');
  await pg.check(`.ev-also-c[value="${tessa.Id}"]`); await pg.check(`.ev-also-c[value="${mateo.Id}"]`);
  ok((await pg.textContent('#ev-also-n')) === '(2)', 'cal people: it counts who is ticked');
  await pg.click('#ev-save'); await idle();
  const made = AB().slice(n0).filter(a => a.Note === 'Cyber awareness class');
  ok(made.length === 3 && [brandt.Id, tessa.Id, mateo.Id].every(id => made.some(a => a.MemberId === id && a.Kind === 'Training' && a.StartTime === '09:00' && a.StartDate === lday(20))), 'cal people: each person gets their own copy of the entry');
  ok(/Added for 3 people/.test(await pg.textContent('body')), 'cal people: it says how many people it was added for');
  // A member with nobody under them (Brandt by now) has no Add more people.
  await as(people.brandt.Email); await pg.click('[data-nav=schedule]'); await idle(); await pg.click('main [data-act=evNew]');
  ok(!(await pg.$('details.ev-also')), 'cal people: someone who only adds for themselves sees no Add more people');
  await pg.click('#md-close');
  mock.lists.Ech_Absences.items = AB().filter(a => !made.includes(a));
};
