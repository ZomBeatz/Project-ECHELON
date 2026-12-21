// Tests: work days (due dates on a day off, extra work days), and people saying where a not-active account is at.
// Runs after the parts before it, or alone (npm run test:part -- workdays).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, people, units, day } = h;
  const LI = (n) => mock.lists[n].items;
  const sat = (() => { for (let i = 1; i < 9; i++) { const d = day(i); if (new Date(d + 'T00:00:00').getDay() === 6) return d; } })(), fri = (() => { const d = new Date(sat + 'T00:00:00'); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  await as(people.morgan.Email); await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=Task]').catch(() => {});
  await pg.fill('#nt-due', sat); await pg.dispatchEvent('#nt-due', 'change');
  ok(/day off/.test(await pg.textContent('#nt-due + .wd-note')), 'work days: a due date on a Saturday gets a day off warning');
  await pg.click('.wd-move'); { const v = await pg.inputValue('#nt-due'), w = new Date(v + 'T00:00:00').getDay(); ok(v < sat && v >= day(0) && w > 0 && w < 6 && !/-12-25$|-01-01$/.test(v), `work days: Move puts it on the work day before (${v})`); }
  // A weekend the team is working: no warning
  const mu = LI('Ech_Units').find(u => u.Id === people.morgan.UnitId) || LI('Ech_Units').find(u => u.Id === units.wc.Id);
  await pg.click(`[data-nav=team]`).catch(() => {}); await as(people.morgan.Email);
  const keepS = LI('Ech_Units').map(u => [u, u.Settings]); LI('Ech_Units').forEach(u => { u.Settings = JSON.stringify(Object.assign(JSON.parse(u.Settings || '{}'), { extraDays: [sat] })); });
  await as(people.morgan.Email); await pg.click('[data-nav=new]'); await pg.click('[data-ntkind=Task]').catch(() => {});
  await pg.fill('#nt-due', sat); await pg.dispatchEvent('#nt-due', 'change');
  ok(!(await pg.$('#nt-due + .wd-note')), 'work days: no warning on a weekend the team is working');
  keepS.forEach(([u, s]) => { u.Settings = s; });
  // Team settings: pick work days
  await pg.goto(pg.url()); await as(people.morgan.Email); await h.tab('team'); await pg.click(`[data-act=tset][data-id="${units.wc.Id}"]`);
  await pg.check('.ts-wd[value="6"]'); await pg.click('#ts-save'); await idle();
  ok((JSON.parse(LI('Ech_Units').find(u => u.Id === units.wc.Id).Settings).workDays || []).includes(6), 'work days: a team adds Saturday as a work day');
  await pg.click(`[data-act=tset][data-id="${units.wc.Id}"]`); await pg.uncheck('.ts-wd[value="6"]'); await pg.click('#ts-save'); await idle();
  ok(!JSON.parse(LI('Ech_Units').find(u => u.Id === units.wc.Id).Settings).workDays, 'work days: back to the same days as above clears the setting');
  // ----- Not-active account: the person says where it is at -----
  const ash = people.ashby, A = LI('Ech_Accounts'), id = A.reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  A.push({ Id: id, Title: `${ash.Title}: BUEM`, MemberId: ash.Id, MemberName: ash.Title, UnitId: ash.UnitId, Account: 'BUEM', Status: 'Waiting on SM', Expires: '', Note: '', UpdatedBy: 'x', LastLogin: '' });
  await as(ash.Email); await pg.click('[data-nav=log]'); await pg.waitForTimeout(300);
  ok(/Waiting on SM/.test(await pg.textContent('#my-rec')) && /Update/.test(await pg.textContent(`#my-rec [data-recacc="${ash.Id}"][data-acc="BUEM"]`)), 'accounts: a not-active account that already says where it is offers Update, not Where is it at?');
  await pg.click(`#my-rec [data-recacc="${ash.Id}"][data-acc="BUEM"]`);
  const opts = await pg.$$eval('#ra-st option', o => o.map(x => x.value));
  ok(!opts.includes('Not needed') && !(await pg.$('#ra-exp')), 'accounts: the person cannot pick Not needed, and sees no end date');
  await pg.selectOption('#ra-st', 'Waiting on me'); await pg.click('#ra-save'); await idle();
  ok(A.find(x => x.Id === id).Status === 'Waiting on me', 'accounts: the person updates the status');
};
