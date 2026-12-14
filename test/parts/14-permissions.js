// Tests: SharePoint version history in task details, and the list checker's permission checks.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- permissions).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, edit, idle, T } = h;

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
};
