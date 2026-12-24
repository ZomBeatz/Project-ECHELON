// Tests: leave rules (Team settings > Leave rules, the warning before saving leave, the Calendar card for leads)
// and the Echelon Admins SharePoint group (only people in it are Echelon admins, not every site or Team owner).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- leave-admin).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab, day, U, M, idle } = h;
  const me = people.morgan.Email, AG = 'Echelon Admins';
  const nav = async (k) => !!(await pg.$(`.e-nav [data-nav=${k}]`));
  const cfgOf = (id) => { try { return JSON.parse((U().find(u => u.Id === id) || {}).Settings || '{}') || {}; } catch (e) { return {}; } };
  const setCfg = (id, patch) => { const u = U().find(x => x.Id === id); const c = Object.assign(cfgOf(id), patch); Object.keys(patch).forEach(k => { if (patch[k] === undefined) delete c[k]; }); u.Settings = JSON.stringify(c); };
  const absFor = (id) => mock.lists.Ech_Absences.items.filter(a => a.MemberId === id);
  // Answers the next pop-up (OK or Cancel) and keeps its text.
  const answer = (yes) => { const box = { msg: '' }; pg.removeAllListeners('dialog'); pg.once('dialog', async (d) => { box.msg = d.message(); if (yes) await d.accept(); else await d.dismiss(); }); return box; };

  /* ===== Echelon Admins group ===== */
  delete mock.groups[AG];
  const st = mock.lists.Ech_Settings.items[0], cfg0 = st.Config;
  await as(me); await tab('admin'); await pg.waitForSelector('#adm-card');
  ok(!!(await pg.$('#agrp-make')), 'admin group: a site owner is offered to set up the Echelon Admins group');
  let bx = answer(true); await pg.click('#agrp-make'); await pg.waitForTimeout(900); const msg = bx.msg;
  const g = mock.groups[AG];
  ok(/Echelon Admins/.test(msg) && !!g && g.users.includes(me) && g.allowEdit && !g.hidden, 'admin group: set up makes the group, puts you in it, lets members change it and shows who is in it');
  ok(/people in the Echelon Admins SharePoint group/.test(await pg.textContent('#adm-card')) && !(await pg.$('#agrp-make')), 'admin group: the card now lists the group');
  await pg.selectOption('#agrp-pick', people.calloway.Email); await pg.click('#agrp-add'); await pg.waitForTimeout(700);
  ok(g.users.includes(people.calloway.Email) && (await pg.textContent('#adm-card')).includes(M().find(m => m.Email === people.calloway.Email).Title), 'admin group: add someone from the roster');

  // Another site owner (a Team owner, say) who is not in the group gets no Admin tab.
  mock.admins.add(people.ashby.Email);
  await as(people.ashby.Email);
  ok(!(await nav('setup')) && !(await nav('admin')) && !!(await pg.$('#ech-notadm')), 'admin group: a site owner not in the group gets no Admin tab, and their menu says why');
  mock.admins.delete(people.ashby.Email);
  // The picked list in Ech_Settings no longer makes anyone an admin once the group is in use.
  st.Config = JSON.stringify(Object.assign(JSON.parse(cfg0 || '{}'), { admins: [people.ashby.Email] }));
  await as(people.ashby.Email);
  ok(!(await nav('setup')) && !(await nav('admin')), 'admin group: adding yourself to the picked list in Ech_Settings does not make you an admin');
  st.Config = cfg0;
  // Someone in the group who is not a site owner gets the Admin tab and can change the group.
  await as(people.calloway.Email);
  ok((await nav('setup')) || (await nav('admin')), 'admin group: someone in the group gets the Admin tab without owning the site');
  await tab('admin'); await pg.waitForSelector('#adm-card');
  ok(!!(await pg.$('#agrp-add')) && (await pg.$$('[data-agdel]')).length === 2, 'admin group: people in the group can add and remove admins');
  // A site owner takes someone out.
  await as(me); await tab('admin'); await pg.waitForSelector('#adm-card');
  await pg.click(`[data-agmail="${people.calloway.Email}"]`); await pg.waitForTimeout(700);
  ok(!g.users.includes(people.calloway.Email), 'admin group: remove takes them out of the group');
  await as(people.calloway.Email);
  ok(!(await nav('setup')) && !(await nav('admin')), 'admin group: once out, no Admin tab');
  // An empty group hands Admin back to site owners, so nobody is locked out.
  g.users = [];
  await as(me);
  ok((await nav('setup')) || (await nav('admin')), 'admin group: with nobody in it, site owners are admins again');
  delete mock.groups[AG];

  /* ===== Leave rules ===== */
  // Team settings saves the rules.
  const wc = people.morgan.UnitId;
  await as(me); await tab('status'); await pg.click('#seg-tset'); await pg.waitForSelector('#ts-lv-min');
  ok(/Leave rules/.test(await pg.textContent('.ts-jump')), 'leave rules: Team settings has a Leave rules part');
  await pg.fill('#ts-lv-duties', 'Safety Rep, 1\nKey Control Custodian');
  await pg.click('#ts-save'); await pg.waitForTimeout(900);
  let lv = cfgOf(wc).leave || {};
  ok(JSON.stringify(lv.duties) === JSON.stringify([{ d: 'Safety Rep', keep: 1 }, { d: 'Key Control Custodian', keep: 1 }]) && !lv.min && !lv.lead, 'leave rules: duties saved with how many to keep');

  // The only Safety Rep asks for leave: warned first, and Cancel saves nothing.
  const DU = mock.lists.Ech_Duties.items, repM = people.brandt;
  DU.filter(x => x.Duty === 'Safety Rep').forEach(x => { x.EndDate = day(-1); });
  DU.push({ Id: DU.reduce((a, x) => Math.max(a, x.Id), 0) + 1, Title: `${repM.Title}: Safety Rep`, MemberId: repM.Id, MemberName: repM.Title, UnitId: repM.UnitId, Duty: 'Safety Rep', StartDate: day(-30), EndDate: '', Letter: true, Modified: new Date().toISOString() });
  const n0 = absFor(repM.Id).length;
  await as(repM.Email); await tab('schedule');
  const addLeave = async (kind, from, to, all = true) => { await pg.click('main [data-act=evNew]'); await pg.selectOption('#ev-kind', kind); if (all) await pg.check('#ev-all'); else { await pg.uncheck('#ev-all'); await pg.fill('#ev-t1', '09:00'); await pg.fill('#ev-t2', '10:00'); } await pg.fill('#ev-from', from); await pg.fill('#ev-to', to); };
  await addLeave('Leave', day(1), day(7));
  bx = answer(false); await pg.click('#ev-save'); await idle(); const warn = bx.msg;
  ok(/breaks a leave rule/.test(warn) && /one Safety Rep needed at work/.test(warn) && /Work Center/.test(warn), 'leave rules: the only Safety Rep gets a warning before saving leave ' + JSON.stringify(warn.slice(0, 160)));
  ok(absFor(repM.Id).length === n0 && !!(await pg.$('#ev-save')), 'leave rules: Cancel on the warning saves nothing and keeps the form open');
  bx = answer(true); await pg.click('#ev-save'); await pg.waitForTimeout(900);
  ok(absFor(repM.Id).length === n0 + 1, 'leave rules: Save anyway saves it');
  // An appointment for part of a day is not checked.
  let asked = false; const spy = (x) => { asked = true; x.accept(); }; pg.on('dialog', spy);
  await addLeave('Appointment', day(2), day(2), false); await pg.click('#ev-save'); await pg.waitForTimeout(800);
  pg.off('dialog', spy);
  ok(!asked && absFor(repM.Id).length === n0 + 2, 'leave rules: a part-day appointment is not checked');

  // A lead sees the short days on the Calendar.
  await as(me); await tab('schedule'); await pg.waitForSelector('#lv-card');
  let card = await pg.textContent('#lv-card');
  ok(/break a leave rule|breaks a leave rule/.test(card) && /Safety Rep needed at work/.test(card) && card.includes(repM.Title) && !!(await pg.$('[data-lvday]')), 'leave rules: the lead sees the short days, the rule and who is out on the Calendar');
  await pg.click('[data-lvday]'); await idle();
  ok(!!(await pg.$('[data-calview=day][aria-selected=true]')), 'leave rules: Show day opens that day');

  // Keep 2 at work with a supervisor: Team A's supervisor asking for leave hears about the supervisor rule.
  const ta = people.calloway.UnitId;
  // The checks only count work days: use the next weekday, with federal holidays turned off for this part (it may run on Christmas Eve).
  const wd = (() => { for (let n = 1; n < 5; n++) { const g = new Date(); g.setDate(g.getDate() + n); if (g.getDay() > 0 && g.getDay() < 6) return n; } return 1; })();
  setCfg(wc, Object.assign({}, cfgOf(wc), { fedHol: false }));
  setCfg(ta, { leave: { min: 1, lead: true } });
  // Team A's team lead is out those days too, so the supervisor is the last lead at work.
  const AB = mock.lists.Ech_Absences.items, tl = AB.reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  AB.push({ Id: tl, Title: 'Leave: team lead', MemberId: people.ashby.Id, MemberName: people.ashby.Title, Kind: 'Leave', StartDate: day(0), EndDate: day(6), StartTime: '', EndTime: '', Note: '', AddedBy: 'test', Modified: new Date().toISOString() });
  await as(people.calloway.Email); await tab('schedule');
  await addLeave('TDY', day(wd), day(Math.min(wd + 2, 6)));
  bx = answer(false); await pg.click('#ev-save'); await idle(); const w2 = bx.msg;
  ok(/no supervisor or team lead at work/.test(w2) && /Team A/.test(w2), 'leave rules: a supervisor going out with no other lead at work is warned');
  mock.lists.Ech_Absences.items = AB.filter(x => x.Id !== tl);
  // Nobody else in the team is warned about the supervisor rule, only about the head count.
  setCfg(ta, { leave: { min: 99 } });
  await as(people.ashby.Email); await tab('schedule');
  await addLeave('Leave', day(wd), day(wd));
  bx = answer(false); await pg.click('#ev-save'); await idle(); const w3 = bx.msg;
  ok(/at work, needs \d+/.test(w3) && !/no supervisor/.test(w3), 'leave rules: keep-at-least counts the team and says how many are at work');
  setCfg(ta, { leave: undefined }); setCfg(wc, { leave: undefined, fedHol: undefined });
  await as(me); await tab('schedule');
  ok(!(await pg.$('#lv-card')), 'leave rules: with no rules, the Calendar has no leave rules card');
  pg.removeAllListeners('dialog');
};
