// Tests: SharePoint version history in task details, and the list checker's permission checks.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- permissions).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, edit, idle, T, tab, units, boxOf, M } = h;

  // History reads SharePoint's versions, so it also shows edits made outside Echelon
  await as(people.morgan.Email); await pg.click('.e-new');
  await pg.fill('#nt-title', 'History check'); await pg.click('#nt-save'); await idle();
  const t = T().find(x => x.Title === 'History check');
  await pg.click('[data-nav=queue]');
  // Someone edits the task straight in the SharePoint list
  mock.handle('POST', `https://x.sharepoint.com/teams/Demo/_api/web/lists/getByTitle('Ech_Tasks')/items(${t.Id})`, JSON.stringify({ Status: 'In Progress' }), { 'x-requestdigest': 'dig' });
  await as(people.morgan.Email, '');
  await pg.evaluate(() => { const s = document.getElementById('ech-srch'); s.value = 'History check'; s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await pg.waitForTimeout(300); await pg.click(`main [data-act=openModal][data-id="${t.Id}"]`); await pg.waitForSelector('#md-ver');
  await pg.click('#md-ver summary'); await pg.waitForTimeout(400);
  const hv = await pg.textContent('#md-ver-body');
  ok(/saved it for the first time/.test(hv) && /Status: Open to In Progress/.test(hv), 'history: every saved change shows, with who and what');
  await pg.click('#md-close');

  // List checker: version history and who can change the app code
  // Set up access already left Members read-only on the app code; someone gives them Edit again by hand.
  { const a = mock.lists.AppRegistry.ra.find(x => x.PrincipalId === 5); if (a) a.RoleDefinitionBindings = [{ Id: 1073741826, Name: 'Edit', RoleTypeKind: 6 }]; }
  await as(people.morgan.Email, '?app=Echelon-Lists'); await pg.waitForTimeout(600);
  let lt = await pg.textContent('body');
  ok(/Version history on every Echelon list/.test(lt) && /Off for/.test(lt), 'list checker: says which lists have no version history');
  ok(/Not only owners/.test(lt) && /Demo Site Members \(Edit\)/.test(lt), 'list checker: warns that site Members can change the app code');
  await pg.click('#echl-ver'); await pg.waitForTimeout(800);
  ok(Object.keys(mock.lists).filter(k => /^Ech_|AppRegistry/.test(k)).every(k => mock.lists[k].versioning), 'list checker: Turn on version history turns it on for every list');
  pg.once('dialog', d => d.accept());
  await pg.click('#echl-lock'); await pg.waitForTimeout(800);
  const ar = mock.lists.AppRegistry;
  ok(ar.unique && ar.ra.find(a => a.Member.Title === 'Demo Site Members').RoleDefinitionBindings.every(r => r.Name === 'Read') && ar.ra.find(a => a.Member.Title === 'Demo Site Owners').RoleDefinitionBindings.some(r => r.Name === 'Full Control'), 'list checker: Lock AppRegistry leaves Members read-only and owners in charge');
  lt = await pg.textContent('body');
  ok(/Site owners only/.test(lt), 'list checker: shows the app code is locked');
  await as(people.morgan.Email);
  // ----- Who can open Echelon (Admin): the gaps older versions can leave, found and fixed in one place -----
  const g = mock.groups['Echelon Users'], me = people.morgan.Email;
  const grpRoles = (ra) => ((ra || []).find(a => a.Member && a.Member.Title === 'Echelon Users') || { RoleDefinitionBindings: [] }).RoleDefinitionBindings.map(r => r.Name);
  g.users = g.users.filter(e => e !== 'ashby@us.af.mil'); g.users.push('stranger@us.af.mil');           // added before Echelon gave access; someone added by hand
  const abs = mock.lists.Ech_Absences; abs.unique = false; delete abs.ra;                                   // a list added after the group was set up
  ar.ra = ar.ra.filter(a => a.Member.Title !== 'Echelon Users');        // app code locked before the group existed
  Object.assign(mock.page, { unique: true, ra: ar.ra.filter(a => a.Member.Title === 'Demo Site Owners') }); // the page got its own permissions
  mock.lists.Ech_ProfileNotes.readSecurity = 1;                                                            // created by an old list checker
  mock.roles.push({ scope: 'web', principal: g.Id, role: 1073741822 });                                     // an old list checker gave Read on the whole site
  await pg.evaluate(() => sessionStorage.setItem('ech-accauto', '1'));
  await as(me, '?app=Echelon-Lists'); await pg.waitForTimeout(600);
  lt = await pg.textContent('body');
  ok(/can save in every Ech_ list\s*Not in 1\s*Ech_Absences/.test(lt) && /can load the app \(AppRegistry\)\s*No/.test(lt) && !(await pg.$eval('#echl-perm', b => b.disabled)), 'list checker: finds a list and the app code the group cannot reach');
  await as(me); await tab('admin'); await pg.waitForSelector('#acc-re');
  let ac = await pg.textContent('#acc-card');
  ok(/Open the page Echelon is on\s*No/.test(ac) && /Load the app \(AppRegistry\)\s*No/.test(ac) && /Not in 1\s*Ech_Absences/.test(ac) && /Profile notes private\s*No/.test(ac) && /1 cannot get in\s*\S+ Ashby/.test(ac) && /not on the roster\s*1\s*stranger/.test(ac) && /Rest of the site \(home page, other pages\)\s*Open to them/.test(ac) && /Others who can open the whole site\s*2\s*Demo Site Members, Demo Site Visitors/.test(ac), 'who can open Echelon: shows the page, app code, list, private notes, people, and the rest of the site being open');
  ok((await pg.textContent('.e-nav [data-nav=setup]')).includes('7') && /can change Echelon\s*Others can in 1\s*Ech_Absences \(Demo Site Members\)/.test(ac), 'who can open Echelon: Setup shows how many problems there are (the list that follows the site also lets Members change it)');
  mock.calls.length = 0;
  await pg.click('#acc-fix'); await pg.waitForTimeout(1500); await pg.waitForSelector('#acc-re');
  ok(abs.unique && grpRoles(abs.ra).includes('Contribute') && grpRoles(ar.ra).includes('Read') && grpRoles(mock.page.ra).includes('Read') && mock.lists.Ech_ProfileNotes.readSecurity === 2 && g.users.includes('ashby@us.af.mil'), 'fix access: the group can open the page, load the app, save in every list, and everyone on the roster is in it');
  ok(mock.calls.some(c => /ensureuser/.test(c)) && /Nothing to fix/.test(await pg.textContent('#acc-card')) && !(await pg.$('.e-nav [data-nav=setup] .nbadge')), 'fix access: people are looked up first, then nothing is left to fix');
  const gw = mock.roles.filter(r => r.scope === 'web' && r.principal === g.Id).map(r => r.role);
  ok(gw.length === 1 && gw[0] === 1073741821 && /Closed to them/.test(await pg.textContent('#acc-card')) && mock.page.unique && grpRoles(mock.page.ra).includes('Read'), 'fix access: closes the rest of the site and keeps the page, app and lists open (SharePoint adds Limited Access)');
  pg.once('dialog', d => d.accept()); await pg.click('#acc-drop'); await pg.waitForTimeout(800);
  ok(!g.users.includes('stranger@us.af.mil') && g.users.includes('ashby@us.af.mil'), 'fix access: takes access away from people not on the roster, after asking');

  // Leads can give access when they add someone (a group setting), so new people get in right away
  await pg.waitForSelector('#acc-leads'); await pg.click('#acc-leads'); await pg.waitForTimeout(600);
  ok(g.allowEdit === true && /Leads can give access\s*On/.test(await pg.textContent('#acc-card')), 'leads can give access: turns on the group setting');
  const nu = mock.gal.find(x => !M().some(m => String(m.Email).toLowerCase() === x.email));
  if (!g.users.includes(me)) g.users.push(me); // leads are in the group like everyone else on the roster
  mock.admins.delete(me);
  await as(me); await tab('org'); await pg.click(`${boxOf(units.wc.Id)} > .obox-h .oadd`);
  await pg.fill('#gal-q', nu.email); await pg.waitForTimeout(800); await pg.click('#gal-res [data-gal="0"]'); await idle();
  ok(g.users.includes(nu.email), 'leads can give access: a lead who is not a site owner adds someone, and they can get in');
  await pg.click('#md-close').catch(() => {});
  mock.admins.add(me);

  // A site owner opening Echelon gives access to anyone on the roster who is still missing
  g.allowEdit = false; g.users = g.users.filter(e => e !== 'brandt@us.af.mil');
  await pg.evaluate(() => sessionStorage.removeItem('ech-accauto'));
  await as(me); await pg.waitForTimeout(900);
  ok(g.users.includes('brandt@us.af.mil') && /Gave 1 new person on the roster access/.test(await pg.textContent('.toast').catch(() => '')), 'a site owner opening Echelon gives anyone on the roster who is missing access');

  // The list checker gives the group new lists as it creates them
  const saved = mock.lists.Ech_Archive; delete mock.lists.Ech_Archive;
  await as(me, '?app=Echelon-Lists'); await pg.waitForTimeout(600);
  await pg.click('#echl-go'); await pg.waitForTimeout(1500);
  const na = mock.lists.Ech_Archive;
  ok(na && na.unique && grpRoles(na.ra).includes('Contribute'), 'list checker: a list it creates is open to Echelon Users right away');
  if (na) { na.items = saved.items; na.versioning = saved.versioning; }

  // Site owners always get in as admins, on the roster or not, and can add themselves
  const title0 = mock.user.Title, owner = 'site.owner@us.af.mil', e0 = h.errs.length;
  mock.admins.add(owner); mock.user.Title = 'OWNER, SAM T TSgt USAF ACC 99 XS/SCOO';
  await as(owner); await pg.waitForSelector('#own-card');
  ok(/You are here as a site owner/.test(await pg.textContent('#own-card')) && !!(await pg.$('.e-nav [data-nav=setup]')), 'site owners: one who is not on the roster still gets in, with Setup and Admin');
  for (const k of ['status', 'org', 'admin']) { await tab(k); await idle(); }
  await pg.click('.e-nav [data-nav=queue]'); await pg.waitForSelector('#own-team');
  ok(h.errs.length === e0 && !!(await pg.$('#acc-card, #own-card')), 'site owners: every page works for one who is not on the roster');
  await pg.selectOption('#own-team', String(units.wc.Id)); await pg.click('#own-join'); await idle();
  const orec = M().find(m => m.Email === owner);
  ok(orec && orec.Title === 'TSgt Sam Owner' && Number(orec.UnitId) === Number(units.wc.Id) && !(await pg.$('#own-card')), 'site owners: Add me to the roster puts them on it under their GAL name');
  mock.lists.Ech_Members.items = M().filter(m => m.Email !== owner); mock.admins.delete(owner);

  // Someone setting up an empty roster (not a site owner) goes on it when they add the first person, so they keep access
  const roster0 = mock.lists.Ech_Members.items, setup = 'setup.person@us.af.mil';
  mock.lists.Ech_Members.items = []; mock.user.Title = 'PERSON, SETUP A MSgt USAF ACC 99 XS/SCOO';
  await as(setup); await tab('org'); await pg.click(`${boxOf(units.wc.Id)} > .obox-h .oadd`);
  await pg.fill('#gal-q', nu.email); await pg.waitForTimeout(800); await pg.click('#gal-res [data-gal="0"]'); await idle();
  await pg.click('#md-close').catch(() => {}); await as(setup);
  const srec = M().find(m => m.Email === setup);
  ok(srec && srec.RoleLevel === 'NCOIC' && srec.Title === 'MSgt Setup Person' && M().some(m => m.Email === nu.email) && !/not on the Echelon roster/.test(await pg.textContent('body')), 'setup: the person setting up goes on the roster when they add the first person, so they are not locked out');
  const setCfg = () => JSON.parse((mock.lists.Ech_Settings.items[0] || {}).Config || '{}');
  ok((setCfg().admins || []).includes(setup), 'setup: the person setting up becomes the first Echelon admin');
  if (mock.lists.Ech_Settings.items[0]) { const c = setCfg(); delete c.admins; mock.lists.Ech_Settings.items[0].Config = JSON.stringify(c); }
  mock.lists.Ech_Members.items = roster0; mock.user.Title = title0;
  await as(me);
  // Check for updates: lists what changed since this version, or says it is the newest, or that the site could not be reached
  const cur = 'v' + require('../../package.json').version;
  mock.updInfo = { version: 'v9.9.9', changes: [{ v: 'v9.9.9', date: '2027-01-02', items: ['Newest thing'] }, { v: 'v9.9.8', items: ['Next thing'] }, { v: cur, items: ['This version'] }] };
  await tab('admin'); await pg.click('#upd-go'); await pg.waitForSelector('#upd-res');
  const ut = await pg.textContent('#upd-card');
  ok(/v9\.9\.9 is out/.test(ut) && /2 updates behind/.test(ut) && /Newest thing/.test(ut) && /Next thing/.test(ut) && !/This version/.test(ut), 'updates: Check for updates lists only the changes since this version');
  mock.updInfo = { version: cur, changes: [{ v: cur, items: ['This version'] }] };
  await pg.click('#upd-go'); await pg.waitForSelector('#upd-res');
  ok(/newest version/.test(await pg.textContent('#upd-card')), 'updates: says when this is the newest version');
  mock.updInfo = null; await pg.click('#upd-go'); await pg.waitForFunction(() => /Could not reach/.test(document.querySelector('#upd-card').textContent));
  ok(true, 'updates: says when the Echelon site cannot be reached');
};
