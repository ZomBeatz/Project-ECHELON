// Tests: Who to get onto (account paperwork by person and by office) and Nudge. Runs after the parts before it, or alone (npm run test:part -- acc-chase).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people } = h;
  const A = () => mock.lists.Ech_Accounts.items, nid = () => A().reduce((a, x) => Math.max(a, x.Id), 0) + 1, old = new Date(Date.now() - 25 * 864e5).toISOString();
  const w = people.morgan, b = people.brandt;
  A().push({ Id: nid(), Title: 'x', MemberId: b.Id, MemberName: b.Title, Account: 'NIPR', Status: 'Waiting on me', Modified: old });
  A().push({ Id: nid(), Title: 'x', MemberId: b.Id, MemberName: b.Title, Account: 'Token', Status: 'Waiting on WCO', Modified: old });
  await as(w.Email); await pg.waitForFunction(() => /NIPR: account waiting on them/.test((document.querySelector('#acc-team') || {}).textContent || ''), null, { timeout: 6000 }).catch(() => {});
  const card = await pg.textContent('#acc-team').catch(() => '');
  ok(/They need to act/.test(card) && new RegExp(`${b.Title}[\\s\\S]*NIPR: account waiting on them \\(25 days\\)`).test(card), 'chase: the dashboard lists who owes paperwork and for how long');
  ok(/Waiting on an office[\s\S]*WCO/.test(card), 'chase: accounts waiting on an office are grouped by office');
  if (!(await pg.$('#acc-team details.acc-more[open]'))) await pg.click('#acc-team details.acc-more > summary');
  await pg.click(`#acc-team [data-accnudge="${b.Id}"]`); await idle();
  const t = mock.lists.Ech_Tasks.items.filter(x => x.OwnerMemberId === b.Id && /^Paperwork: /.test(x.Title)).pop();
  ok(!!t && /NIPR/.test(t.Title) && /waiting on them/.test(t.Details), 'chase: Nudge puts a task on their queue listing what they owe');
  ok(/Nudged/.test(await pg.textContent('#acc-team')), 'chase: the list shows they were nudged');
  await tab('records'); await pg.waitForTimeout(300);
  ok(/Who to follow up with/.test(await pg.textContent('main')), 'chase: Records > Accounts has Who to follow up with');
};
