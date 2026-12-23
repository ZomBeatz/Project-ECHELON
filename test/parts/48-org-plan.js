// Org chart: Structure outline, Undo, Plan a change, merge, split, a level above, proposals, placing new people.
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, units, U, M, T, boxOf, day } = h;
  const nid = (list) => mock.lists[list].items.reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  const put = (list, o) => { const it = Object.assign({ Id: nid(list) }, o); mock.lists[list].items.push(it); return it; };
  const A = put('Ech_Units', { Title: 'Plan Alpha', ParentUnitId: units.wc.Id, SortOrder: 90 });
  const B = put('Ech_Units', { Title: 'Plan Bravo', ParentUnitId: units.wc.Id, SortOrder: 91 });
  const mem = (t, mail, u, x) => put('Ech_Members', Object.assign({ Title: t, Email: mail, UnitId: u.Id, TeamName: u.Title, RoleLevel: 'Member' }, x || {}));
  const p1 = mem('SrA Pat Quill', 'pat.quill@us.af.mil', A, { AFSC: '1D771' }), p2 = mem('A1C Lee Voss', 'lee.voss@us.af.mil', A, { AFSC: '1D751' });
  const p3 = mem('SSgt Kim Arden', 'kim.arden@us.af.mil', B), p4 = mem('SrA Ray Cole', 'ray.cole@us.af.mil', B);
  const bl = put('Ech_Positions', { Title: 'Lead, Plan Bravo', UnitId: B.Id, SeatType: 'Lead', IsLead: true });
  put('Ech_Assignments', { Title: 'Lead, Plan Bravo Primary', PositionId: bl.Id, PositionName: bl.Title, UnitId: B.Id, MemberId: p3.Id, MemberName: p3.Title, AssignType: 'Primary', EndDate: '' });
  const al = put('Ech_Positions', { Title: 'Lead, Plan Alpha', UnitId: A.Id, SeatType: 'Lead', IsLead: true });
  put('Ech_Assignments', { Title: 'Lead, Plan Alpha Primary', PositionId: al.Id, PositionName: al.Title, UnitId: A.Id, MemberId: p1.Id, MemberName: p1.Title, AssignType: 'Primary', EndDate: '' });
  const tt = h.addTask({ Title: 'Plan Alpha team chore', UnitId: A.Id, TeamName: 'Plan Alpha', OwnerMemberId: 0, OwnerName: '' });
  const unitOf = (m) => M().find(x => x.Id === m.Id).UnitId;
  const go = async () => { await as(people.morgan.Email); await tab('org'); if (await pg.$('[data-act=orgTab][data-tab=people][aria-selected=false]')) await pg.click('[data-act=orgTab][data-tab=people]'); await pg.click(`.otree [data-act=osel][data-id="${units.wc.Id}"]`); await idle(); };
  const plus = async (uid, mode) => { await pg.click(`.otree [data-act=addTo][data-id="${uid}"]`); await idle(); if (mode) { await pg.click(`[data-act=addMode][data-mode=${mode}]`); await idle(); } };
  await pg.evaluate(() => { localStorage.removeItem('ech-orgundo'); localStorage.removeItem('ech-orgplan'); });

  await go();
  ok(/Org chart/.test(await pg.textContent('main h2')) && !!(await pg.$('.ostrip')) && !!(await pg.$('.otree')), 'org chart: the tab is called Org chart, with the numbers on top and Structure on the left');
  ok(/Plan Alpha/.test(await pg.textContent('.otree')) && /SrA Pat Quill/.test(await pg.textContent(`.otree [data-act=osel][data-id="${A.Id}"]`)), 'org chart: Structure lists each team with its lead');
  ok(await pg.$eval('.okids', e => getComputedStyle(e).display) === 'grid', 'org chart: teams under a team sit in a grid, so names are not squeezed');
  await pg.click(`.otree [data-act=osel][data-id="${A.Id}"]`); await idle();
  ok(/Plan Alpha/.test(await pg.textContent('.omain .obox.otop > .obox-h')), 'org chart: pressing a team in Structure opens it on the right');
  await pg.click(`.otree [data-act=osel][data-id="${units.wc.Id}"]`); await idle();

  // A live move can be undone
  await pg.dragAndDrop(`${boxOf(A.Id)} [data-act=person][data-id="${p2.Id}"]`, `${boxOf(B.Id)} > .obox-h`); await idle(); await pg.waitForTimeout(400);
  ok(unitOf(p2) === B.Id, 'org chart: dragging a person moves them at once');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(400);
  ok(unitOf(p2) === A.Id, 'undo: Undo puts the person back');

  // Plan a change: nothing saves until Make these changes
  await pg.click('#org-plan'); await idle();
  ok(!!(await pg.$('.planbar')), 'plan: Plan a change shows the plan bar');
  await pg.dragAndDrop(`${boxOf(A.Id)} [data-act=person][data-id="${p2.Id}"]`, `${boxOf(B.Id)} > .obox-h`); await idle();
  ok(unitOf(p2) === A.Id, 'plan: a move in a plan saves nothing');
  ok(/Move A1C Lee Voss to Plan Bravo/.test(await pg.textContent('.opanel:has-text("Changes in this plan")')) && /from Plan Alpha/.test(await pg.textContent(`${boxOf(B.Id)}`)), 'plan: the change is listed in words and marked on the chart');
  await plus(A.Id, 'shape'); await pg.selectOption('#om-into', String(B.Id)); await pg.click('#om-merge'); await idle();
  ok(U().some(u => u.Id === A.Id) && !(await pg.$(`.otree [data-act=osel][data-id="${A.Id}"]`)), 'plan: a merge shows on the chart but the team is still in SharePoint');
  ok(/Merge Plan Alpha into Plan Bravo/.test(await pg.textContent('.planbar ~ .card, .ochartc')), 'plan: the merge is listed');
  await pg.click('[data-act=opdel][data-i="1"]'); await idle();
  ok(!!(await pg.$(`.otree [data-act=osel][data-id="${A.Id}"]`)) && (await pg.$$('.ochg')).length === 1, 'plan: Remove takes one change out of the plan');
  await plus(A.Id, 'shape'); await pg.selectOption('#om-into', String(B.Id)); await pg.click('#om-merge'); await idle();
  await pg.click('#plan-go'); await idle(); await pg.waitForTimeout(600);
  ok(!U().some(u => u.Id === A.Id) && unitOf(p1) === B.Id && unitOf(p2) === B.Id && !(await pg.$('.planbar')), 'plan: Make these changes merges the team and moves its people');
  ok(T().find(t => t.Id === tt.Id).UnitId === B.Id && !mock.lists.Ech_Positions.items.some(p => p.Id === al.Id), 'merge: open team tasks go along and the old lead seat is removed');
  const dep = mock.lists.Ech_Positions.items.find(p => p.UnitId === B.Id && /^Deputy/.test(p.Title));
  ok(dep && mock.lists.Ech_Assignments.items.some(a => a.PositionId === dep.Id && a.MemberId === p1.Id && !a.EndDate), 'merge: the old lead becomes the deputy of the team it joins');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(800);
  ok(U().some(u => u.Id === A.Id) && unitOf(p1) === A.Id && unitOf(p2) === A.Id, 'undo: Undo brings a merged team back from the recycle bin with its people');
  ok(T().find(t => t.Id === tt.Id).UnitId === A.Id && mock.lists.Ech_Positions.items.some(p => p.Id === al.Id) && mock.lists.Ech_Assignments.items.some(a => a.PositionId === al.Id && a.MemberId === p1.Id && !a.EndDate), 'undo: the task, the lead seat and its holder come back too');

  // Split, live, then undo
  await go(); await plus(B.Id, 'shape'); await pg.click('[data-act=shapeSub][data-sub=split]'); await idle();
  await pg.fill('#sp-n0', 'Plan Charlie'); await pg.selectOption(`[data-spm="${p4.Id}"]`, 'n0'); await pg.click('#sp-go'); await idle(); await pg.waitForTimeout(400);
  const C = U().find(u => u.Title === 'Plan Charlie');
  ok(C && C.ParentUnitId === units.wc.Id && unitOf(p4) === C.Id && U().some(u => u.Id === B.Id), 'split: a new team beside it takes the people you pick, and the old team stays');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(500);
  ok(!U().some(u => u.Title === 'Plan Charlie') && unitOf(p4) === B.Id, 'undo: Undo takes a split back');

  // A level above, and several teams at once
  await go(); await plus(A.Id, 'level'); await pg.fill('#lv-name', 'Plan Group'); await pg.check(`.lv-with[value="${B.Id}"]`); await pg.click('#lv-go'); await idle(); await pg.waitForTimeout(400);
  const G = U().find(u => u.Title === 'Plan Group');
  ok(G && G.ParentUnitId === units.wc.Id && U().find(u => u.Id === A.Id).ParentUnitId === G.Id && U().find(u => u.Id === B.Id).ParentUnitId === G.Id, 'level above: a new team goes between the teams and their boss');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(500);
  ok(!U().some(u => u.Title === 'Plan Group') && U().find(u => u.Id === A.Id).ParentUnitId === units.wc.Id, 'undo: Undo takes the level away and the teams report where they did');
  await go(); await plus(A.Id, 'unit'); await pg.fill('#at-name', 'Plan Sub One\nPlan Sub Two'); await pg.click('#at-unit-go'); await idle(); await pg.waitForTimeout(400);
  const s2 = U().find(u => u.Title === 'Plan Sub Two');
  ok(U().some(u => u.Title === 'Plan Sub One' && u.ParentUnitId === A.Id) && s2 && s2.ParentUnitId === A.Id, 'teams under it: one name per line adds several teams at once');

  // Drag a team onto another team in Structure
  const s1 = U().find(u => u.Title === 'Plan Sub One');
  await go(); await pg.dragAndDrop(`.otree .otn[data-tdrag="${s1.Id}"] .otb`, `.otree .otn[data-drop="${B.Id}"]`); await idle(); await pg.waitForTimeout(400);
  ok(U().find(u => u.Id === s1.Id).ParentUnitId === B.Id, 'structure: dragging a team onto another team puts it under that team');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(400);
  ok(U().find(u => u.Id === s1.Id).ParentUnitId === A.Id, 'undo: the team goes back where it was');

  // Delete a team, then undo it
  await go(); await plus(s2.Id, 'team'); await pg.click('#at-del'); await pg.click('#at-del'); await idle(); await pg.waitForTimeout(400);
  ok(!U().some(u => u.Id === s2.Id), 'delete: the team is removed');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(500);
  ok(U().some(u => u.Id === s2.Id && u.ParentUnitId === A.Id), 'undo: a deleted team comes back with the same Id');

  // Proposals: save a plan for others, open it, make it
  await go(); await pg.click('#org-plan'); await idle();
  await pg.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); // the toast can sit over the person
  await pg.dragAndDrop(`${boxOf(B.Id)} [data-act=person][data-id="${p4.Id}"]`, `.otree .otn[data-drop="${A.Id}"]`); await idle(); // dropped on the team in Structure
  await pg.fill('#plan-name', 'Winter reorg'); await pg.click('#plan-share'); await idle();
  ok(/Winter reorg/.test(JSON.stringify(mock.lists.Ech_Shared.items)) && unitOf(p4) === B.Id, 'proposal: Save as a proposal keeps the plan for others and changes nothing');
  pg.once('dialog', d => d.accept()); await pg.click('#plan-drop'); await idle();
  ok(!(await pg.$('.planbar')) && !!(await pg.$('[data-act=oprops]')), 'proposal: after throwing the plan away, Proposals is on the toolbar');
  await pg.click('[data-act=oprops]'); await idle(); await pg.click('[data-act=popen]'); await idle();
  ok(/Plan: Winter reorg/.test(await pg.textContent('.planbar')), 'proposal: Open loads it as the plan');
  await pg.click('#plan-go'); await idle(); await pg.waitForTimeout(500);
  ok(unitOf(p4) === A.Id && !/Winter reorg/.test(JSON.stringify(mock.lists.Ech_Shared.items)), 'proposal: Make these changes applies it and takes it off the list');

  // Placing someone new: suggestions start with the team that has their AFSC
  const g = put('Ech_Members', { Title: 'Amn Jo Pike', Email: '', UnitId: 0, TeamName: '', RoleLevel: 'Member', AFSC: '1D731', ArrivalDate: day(20) });
  await go(); await pg.click('[data-act=ofocus][data-f=place]'); await idle();
  await pg.click(`[data-act=oplace][data-id="${g.Id}"]`); await idle();
  ok(/Plan Alpha/.test(await pg.textContent('.osug.best')) && /1D7X1/.test(await pg.textContent('.osug.best')), 'place: the first suggestion is the team with the same AFSC, with the reason');
  await pg.click('.osug.best [data-act=oput]'); await idle(); await pg.waitForTimeout(400);
  ok(unitOf(g) === A.Id, 'place: Place here puts them on that team');

  // Select several people and move them together
  await go(); await pg.click('#org-pick'); await idle();
  await pg.click(`${boxOf(A.Id)} [data-act=person][data-id="${p2.Id}"]`); await pg.click(`${boxOf(A.Id)} [data-act=person][data-id="${p4.Id}"]`); await idle();
  ok(/2 selected/.test(await pg.textContent('.bulk')), 'select: clicking people selects them');
  await pg.selectOption('#pick-to', String(B.Id)); await pg.click('#pick-go'); await idle(); await pg.waitForTimeout(400);
  ok(unitOf(p2) === B.Id && unitOf(p4) === B.Id, 'select: Move moves everyone selected');
  await pg.click('#org-undo'); await idle(); await pg.waitForTimeout(400);
  ok(unitOf(p2) === A.Id && unitOf(p4) === A.Id, 'undo: Undo moves them all back in one step');

  // A lead who is not an admin: proposals work, and every change stays inside their own area
  const O = put('Ech_Units', { Title: 'Plan Outside', ParentUnitId: 0, SortOrder: 99 });
  const po = mem('SrA Out Sider', 'out.sider@us.af.mil', O);
  mock.admins.delete(people.morgan.Email);
  await go();
  ok(!/Plan Outside/.test(await pg.textContent('.otree')) && !(await pg.$('[data-act=orgTab][data-tab=structure]')), 'area: a lead who is not an admin sees only their own area in Structure, with no Table');
  await pg.click('#org-plan'); await idle(); await pg.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  await pg.dragAndDrop(`${boxOf(A.Id)} [data-act=person][data-id="${p2.Id}"]`, `.otree .otn[data-drop="${B.Id}"]`); await idle();
  await pg.fill('#plan-name', 'Lead plan'); await pg.click('#plan-share'); await idle();
  ok(/Lead plan/.test(JSON.stringify(mock.lists.Ech_Shared.items)) && unitOf(p2) === A.Id, 'area: a lead who is not an admin can save a proposal, and nothing changes');
  pg.once('dialog', d => d.accept()); await pg.click('#plan-drop'); await idle();
  await pg.click('[data-act=oprops]'); await idle(); await pg.click('.modal .olist:has-text("Lead plan") [data-act=popen]'); await idle();
  await pg.click('#plan-go'); await idle(); await pg.waitForTimeout(500);
  ok(unitOf(p2) === B.Id && !/Lead plan/.test(JSON.stringify(mock.lists.Ech_Shared.items)), 'area: they can open their proposal and make it');
  await plus(A.Id, 'shape');
  ok(!(await pg.$$eval('#om-into option', os => os.some(o => /Plan Outside/.test(o.textContent)))), 'area: Merge into lists only teams in their area');
  await pg.click('#md-close'); await idle();
  await plus(units.wc.Id, 'level');
  ok(/top of your area/.test(await pg.textContent('.modal')) && !(await pg.$('#lv-go')), 'area: they cannot add a level above the top of their area');
  await pg.click('#md-close'); await idle();
  // A proposal from someone with a wider reach: the parts outside this lead's area cannot be made by them
  const cfg = JSON.parse(mock.lists.Ech_Shared.items[0].Config || '{}');
  cfg.orgPlans = [{ id: 'pwide', name: 'Wide plan', by: 'Capt Above', byKey: 'above@us.af.mil', at: new Date().toISOString(), seq: 1000000000,
    ops: [{ t: 'move', id: po.Id, to: A.Id }, { t: 'unit', id: O.Id, parent: units.wc.Id }, { t: 'unit', id: units.wc.Id, parent: O.Id }, { t: 'move', id: p4.Id, to: O.Id }] }];
  mock.lists.Ech_Shared.items[0].Config = JSON.stringify(cfg);
  await go(); await pg.click('[data-act=oprops]'); await idle(); await pg.click('.modal .olist:has-text("Wide plan") [data-act=popen]'); await idle();
  const chg = await pg.textContent('.opanel:has-text("Changes in this plan")');
  ok((await pg.$$('.ochg.off')).length === 4 && /outside your area/.test(chg) && await pg.isDisabled('#plan-go'), 'area: every change in a proposal that reaches outside their area is marked not possible, and Make these changes is off');
  ok(unitOf(po) === O.Id && U().find(u => u.Id === O.Id).ParentUnitId === 0 && U().find(u => u.Id === units.wc.Id).ParentUnitId !== O.Id && unitOf(p4) !== O.Id, 'area: nothing outside their area changed');
  pg.once('dialog', d => d.accept()); await pg.click('#plan-drop'); await idle();
  mock.admins.add(people.morgan.Email);
  mock.lists.Ech_Units.items = U().filter(u => u.Id !== O.Id); mock.lists.Ech_Members.items = M().filter(m => m.Id !== po.Id);
  { const c2 = JSON.parse(mock.lists.Ech_Shared.items[0].Config || '{}'); c2.orgPlans = []; mock.lists.Ech_Shared.items[0].Config = JSON.stringify(c2); }

  // Leave the roster as it was for anything after this part
  const mine = new Set([A.Id, B.Id, ...U().filter(u => /^Plan /.test(u.Title)).map(u => u.Id)]);
  mock.lists.Ech_Units.items = U().filter(u => !mine.has(u.Id));
  mock.lists.Ech_Members.items = M().filter(m => ![p1.Id, p2.Id, p3.Id, p4.Id, g.Id].includes(m.Id));
  mock.lists.Ech_Positions.items = mock.lists.Ech_Positions.items.filter(p => !mine.has(p.UnitId));
  mock.lists.Ech_Tasks.items = T().filter(t => t.Id !== tt.Id);
  await pg.evaluate(() => { localStorage.removeItem('ech-orgundo'); localStorage.removeItem('ech-orgplan'); });
};
