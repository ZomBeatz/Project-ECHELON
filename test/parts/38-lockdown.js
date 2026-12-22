// Tests: Fix access and the list checker leave nobody but site owners and Echelon Users able to change Echelon.
// Separating permissions copies the site's roles, so the site Members group (Edit) used to stay on every list, the app code and the page.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- lockdown).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, tab } = h;
  const me = people.morgan.Email;
  const OWNERS = 3, MEMBERS = 5, VISITORS = 4, READ = 1073741822, EDIT = 1073741826, CONTRIB = 1073741823;
  if (!mock.groups['Echelon Users']) mock.groups['Echelon Users'] = { Id: 150, users: [] };
  const g = mock.groups['Echelon Users'];
  const RD = { [READ]: { Id: READ, Name: 'Read', RoleTypeKind: 2 }, [EDIT]: { Id: EDIT, Name: 'Edit', RoleTypeKind: 6 }, [CONTRIB]: { Id: CONTRIB, Name: 'Contribute', RoleTypeKind: 3 }, 1073741825: { Id: 1073741825, Name: 'Full Control', RoleTypeKind: 5 } };
  const ra = (pid, title, ...ids) => ({ PrincipalId: pid, Member: { Id: pid, Title: title, PrincipalType: pid > 1000 ? 1 : 8 }, RoleDefinitionBindings: ids.map(i => RD[i]) });
  // What an older version left: each place copied the site's roles (Owners Full Control, Members Edit, Visitors Read), then got the group.
  const oldSetup = (groupRole) => [ra(OWNERS, 'Demo Site Owners', 1073741825), ra(MEMBERS, 'Demo Site Members', EDIT), ra(VISITORS, 'Demo Site Visitors', READ), ra(g.Id, 'Echelon Users', groupRole)];
  const ech = Object.keys(mock.lists).filter(k => /^Ech_/.test(k));
  ech.forEach(k => { const l = mock.lists[k]; l.unique = true; l.ra = oldSetup(CONTRIB); });
  mock.lists.Ech_Tasks.ra.push(ra(4242, 'Someone added by hand', CONTRIB, READ)); // a person given Contribute and Read straight on a list
  const inh = mock.lists.Ech_Absences; inh.unique = false; delete inh.ra;           // a list that still follows the site
  mock.lists.AppRegistry.unique = true; mock.lists.AppRegistry.ra = oldSetup(READ);
  Object.assign(mock.page, { unique: true, ra: oldSetup(READ) });

  const roleNames = (arr, pid) => ((arr || []).find(a => a.PrincipalId === pid) || { RoleDefinitionBindings: [] }).RoleDefinitionBindings.map(r => r.Name);
  const canEdit = (n) => ['Contribute', 'Edit', 'Design', 'Full Control'].includes(n);
  // Who besides the owners (and the group, on lists) can change a place.
  const editors = (arr, keepGroup) => (arr || []).filter(a => a.PrincipalId !== OWNERS && !(keepGroup && a.PrincipalId === g.Id) && a.RoleDefinitionBindings.some(r => canEdit(r.Name))).map(a => a.Member.Title);

  await pg.evaluate(() => sessionStorage.setItem('ech-accauto', '1'));
  await as(me); await tab('admin'); await pg.waitForSelector('#acc-re');
  let ac = await pg.textContent('#acc-card');
  ok(/Only site owners and the group can change Echelon\s*Others can in \d+/.test(ac) && /Demo Site Members/.test(ac) && /and \d+ more/.test(ac) && /AppRegistry \(the app code\) \(Demo Site Members\)/.test(ac) && /the Echelon page \(Demo Site Members\)/.test(ac), 'lock down: Who can open Echelon shows the lists, the app code and the page that the site Members group can still change');
  const n0 = Number(((ac.match(/Others can in (\d+)/) || [])[1]) || 0);
  ok(n0 === ech.length + 2, `lock down: every Echelon list, the app code and the page count as a problem (${n0})`);

  mock.calls.length = 0;
  await pg.click('#acc-fix'); await pg.waitForTimeout(2500); await pg.waitForSelector('#acc-re');
  const left = ech.map(k => [k, editors(mock.lists[k].ra, true)]).filter(([, w]) => w.length);
  ok(!left.length && ech.every(k => mock.lists[k].unique), 'lock down: after Fix access, only site owners and Echelon Users can change any Echelon list ' + JSON.stringify(left));
  const ADM = ['Ech_Settings']; // admin-only: Echelon Users can read it, not change it
  ok(ech.every(k => roleNames(mock.lists[k].ra, MEMBERS).join() === 'Read' && (ADM.includes(k) ? roleNames(mock.lists[k].ra, g.Id).join() === 'Read' : roleNames(mock.lists[k].ra, g.Id).includes('Contribute')) && roleNames(mock.lists[k].ra, OWNERS).includes('Full Control') && roleNames(mock.lists[k].ra, VISITORS).join() === 'Read'), 'lock down: Members keep Read, Visitors are untouched, Echelon Users keep Contribute (Read on Ech_Settings), owners keep Full Control');
  ok(inh.unique && !editors(inh.ra, true).length && roleNames(inh.ra, g.Id).includes('Contribute'), 'lock down: a list that followed the site gets its own permissions without the copied Members Edit');
  ok(roleNames(mock.lists.Ech_Tasks.ra, 4242).join() === 'Read', 'lock down: someone given Contribute straight on a list keeps only Read');
  ok(!editors(mock.lists.AppRegistry.ra, false).length && roleNames(mock.lists.AppRegistry.ra, g.Id).join() === 'Read' && roleNames(mock.lists.AppRegistry.ra, MEMBERS).join() === 'Read', 'lock down: only site owners can change the app code');
  ok(!editors(mock.page.ra, false).length && roleNames(mock.page.ra, g.Id).join() === 'Read' && roleNames(mock.page.ra, MEMBERS).join() === 'Read', 'lock down: only site owners can change the Echelon page');
  ok(mock.calls.some(c => /removeroleassignment/i.test(c)) && !mock.calls.some(c => /^POST web\/roleassignments\/(removeroleassignment|getbyprincipalid\((3|4|5)\))/i.test(c)), 'lock down: the site itself is not changed');
  ac = await pg.textContent('#acc-card');
  ok(/Only site owners and the group can change Echelon\s*Yes/.test(ac) && /Nothing to fix/.test(ac), 'lock down: the check is green afterwards');

  // Running it again on a site that is already right changes nothing, and anything put back later is cleaned up.
  mock.lists.Ech_Groups.ra = mock.lists.Ech_Groups.ra.map(a => a.PrincipalId === MEMBERS ? ra(MEMBERS, 'Demo Site Members', READ, EDIT) : a); // someone gave Members Edit again
  await pg.click('#acc-re'); await pg.waitForSelector('#acc-fix:not([disabled])');
  ok(/Others can in 1\s*Ech_Groups \(Demo Site Members\)/.test(await pg.textContent('#acc-card')), 'lock down: finds edit rights put back on one list');
  mock.calls.length = 0;
  await pg.click('#acc-fix'); await pg.waitForTimeout(2000); await pg.waitForSelector('#acc-re');
  const rm = mock.calls.filter(c => /removeroleassignment/i.test(c));
  ok(rm.length === 1 && /Ech_Groups/.test(rm[0]) && roleNames(mock.lists.Ech_Groups.ra, MEMBERS).join() === 'Read' && /Nothing to fix/.test(await pg.textContent('#acc-card')), 'lock down: running it again only touches what changed');

  // The list checker's Set up access does the same.
  const tl = mock.lists.Ech_Units; tl.ra = tl.ra.map(a => a.PrincipalId === MEMBERS ? ra(MEMBERS, 'Demo Site Members', EDIT) : a);
  await as(me, '?app=Echelon-Lists'); await pg.waitForTimeout(800);
  let lt = await pg.textContent('body');
  ok(/Only site owners and Echelon Users can change Echelon\s*Others can in 1/.test(lt) && /Ech_Units \(Demo Site Members\)/.test(lt) && !(await pg.$eval('#echl-perm', b => b.disabled)), 'list checker: finds a list the site Members group can still change');
  await pg.click('#echl-perm'); await pg.waitForTimeout(2500);
  ok(!editors(tl.ra, true).length && roleNames(tl.ra, MEMBERS).join() === 'Read' && roleNames(tl.ra, g.Id).includes('Contribute'), 'list checker: Set up access takes the edit rights away and keeps the group');
  await as(me, '?app=Echelon-Lists'); await pg.waitForTimeout(800);
  ok(/Only site owners and Echelon Users can change Echelon\s*Yes/.test(await pg.textContent('body')), 'list checker: shows it is locked down');

  // A list the list checker creates is locked down from the start.
  const saved = mock.lists.Ech_WatchItems; delete mock.lists.Ech_WatchItems;
  await as(me, '?app=Echelon-Lists'); await pg.waitForTimeout(800);
  await pg.click('#echl-go'); await pg.waitForTimeout(2000);
  const nl = mock.lists.Ech_WatchItems;
  ok(nl && nl.unique && roleNames(nl.ra, g.Id).includes('Contribute') && !editors(nl.ra, true).length, 'list checker: a new list starts with only site owners and Echelon Users able to change it');
  if (nl) { nl.items = saved.items; nl.versioning = saved.versioning; nl.indexed = saved.indexed; nl.readSecurity = saved.readSecurity; }
  await as(me);
};
