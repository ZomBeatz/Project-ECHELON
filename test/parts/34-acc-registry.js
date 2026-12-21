// Tests: account types registry (Admin), merging duplicates, Everyone with an account, needs-action card and bars. Runs after the parts before it, or alone (npm run test:part -- acc-registry).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people } = h;
  const A = () => mock.lists.Ech_Accounts.items, nid = () => A().reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  const w = people.morgan; const kids = mock.lists.Ech_Members.items.filter(m => m.UnitId !== w.UnitId && m.Email).slice(0, 2);
  // Someone made their own spelling of SIPR.
  kids.forEach(m => A().push({ Id: nid(), Title: 'x', MemberId: m.Id, MemberName: m.Title, Account: 'Sipr acct', Status: 'Waiting on me' }));
  await as(w.Email); await tab('admin'); await pg.waitForTimeout(500);
  ok(/Account types/.test(await pg.textContent('#accreg-card')) && /Possible duplicate/.test(await pg.textContent('#accreg-card')), 'accounts: Admin lists account types and flags a likely duplicate');
  await pg.selectOption('.accreg-into[data-from="Sipr acct"]', 'SIPR'); await pg.click('#accreg-save'); await idle();
  ok(!A().some(x => x.Account === 'Sipr acct'), 'accounts: merging moves every record to one name');
  const cfg = JSON.parse(mock.lists.Ech_Settings.items[0].Config || '{}');
  ok(Array.isArray(cfg.accReg) && cfg.accReg.includes('SIPR') && !cfg.accReg.includes('Sipr acct'), 'accounts: the site list is saved without the merged name');
  // Rename a type, and say two look-alike names are different
  A().push({ Id: nid(), Title: 'x', MemberId: kids[0].Id, MemberName: kids[0].Title, Account: 'Remedy test', Status: 'Active' });
  await as(w.Email); await tab('admin'); await pg.waitForTimeout(300);
  await pg.fill('.accreg-ren[data-from="Remedy test"]', 'Remedy QA'); await pg.click('#accreg-save'); await idle();
  ok(A().some(x => x.Account === 'Remedy QA') && !A().some(x => x.Account === 'Remedy test'), 'accounts: Rename moves every record to the new name');
  if (await pg.$('[data-accnotdup]')) { const n = await pg.getAttribute('[data-accnotdup]', 'data-accnotdup'); await pg.click('[data-accnotdup]'); await idle();
    ok(!(await pg.$(`[data-accnotdup="${n}"]`)) && (JSON.parse(mock.lists.Ech_Settings.items[0].Config).accNotDup || []).length > 0, 'accounts: Not a duplicate stops the flag'); }
  else ok(true, 'accounts: no look-alike names left to clear');
  await tab('records'); await pg.waitForTimeout(400);
  await pg.selectOption('#acc-who', 'SIPR'); await pg.waitForTimeout(300);
  ok(/people? in .* with SIPR/.test(await pg.textContent('#acc-who-card')), 'accounts: Everyone with an account lists the holders');
  await tab('queue'); await pg.waitForTimeout(400);
  ok(/Paperwork that needs action/.test(await pg.textContent('main')), 'accounts: a lead sees what needs action on the dashboard');
  ok(!!(await pg.$('#acc-team .acc-bar, #acc-team .acc-act')), 'accounts: the card shows bars by team or the people to chase');
  await pg.click('[data-nav=records]').catch(() => {}); await pg.click('[data-acccol=""]'); await pg.waitForTimeout(200);
  ok(await pg.$eval('#ac-name', e => e.tagName === 'SELECT'), 'accounts: once the list is set, new columns come from it');
  await pg.click('#md-close').catch(() => pg.keyboard.press('Escape'));
  // Hand out: pick teams, write several tasks, each team's supervisor gets each one.
  const T = () => mock.lists.Ech_Tasks.items;
  const p = h.addTask(Object.assign({ Title: 'Inspection prep', DueDate: h.day(8), DelegatedById: 9999, DelegatedByName: 'Capt Above' }, h.own(w)));
  await as(w.Email); await tab('delegate'); await pg.click(`[data-act=delegate][data-id="${p.Id}"] >> nth=0`);
  const nTeams = await pg.$$eval('.dlg-tk:checked', x => x.length);
  await pg.fill('.dlg-line >> nth=0', 'Clean the cage'); await pg.click('[data-act=dlgLine]'); await pg.fill('.dlg-line >> nth=1', 'Update the binders');
  await pg.click('[data-act=dlgChoice][data-c=each]'); await pg.click('[data-act=dlgChoice][data-c=teams]');
  ok(await pg.$$eval('.dlg-line', x => x.map(i => i.value).join('|')) === 'Clean the cage|Update the binders', 'hand out: task lines survive switching who gets it');
  await pg.click('#dlg-go'); await pg.waitForTimeout(2000);
  const hk = T().filter(t => Number(t.ParentTaskId) === p.Id);
  ok(nTeams > 1 && hk.length === nTeams * 2 && hk.filter(k => k.Title === 'Update the binders').length === nTeams, `hand out: each team's supervisor gets every task written (${hk.length})`);
};

