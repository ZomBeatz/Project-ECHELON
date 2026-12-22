  /* ===================== Rank check (promotions) ===================== */
  const rankIn = (title) => { const t = String(title || ''); return RANKS.find(r => new RegExp('^' + r.replace(/ /g, '\\s+') + '(?=\\s|$)', 'i').test(t)) || ''; };
  const rankCard = () => {
    const r = S.rankCheck;
    return `<div class="card"><div class="ch"><h3>Rank check</h3><button type="button" class="btn sm" id="rk-go" ${r && r.busy ? 'disabled' : ''}>${r && r.busy ? `Checking ${r.done}/${r.total}...` : 'Check ranks'}</button></div>
      <div class="muted" style="font-size:13px">Compares each person's rank in Echelon with the address book, so promotions show up. Nothing changes until you press Update.</div>
      ${r && !r.busy ? (r.diffs.length ? `${r.diffs.map(d => `<div class="ch"><span><b>${esc(d.old)}</b> is <b>${esc(d.rank)}</b> in the address book</span><button type="button" class="btn sm pri" data-rkfix="${d.id}">Update to ${esc(d.name)}</button></div>`).join('')}${r.diffs.length > 1 ? '<div><button type="button" class="btn sm" id="rk-all">Update all</button></div>' : ''}`
        : `<div class="muted">Everyone matches (${r.total} checked${r.miss ? `, ${r.miss} not found in the address book` : ''}).</div>`) : ''}</div>`;
  };
  /* ===================== Usage, bug reports, registration =====================
     Data stays in SharePoint. Stats and reports go to the developer only when an admin sends the email themselves. */
  const DEV_MAIL = 'info@zombeatzmedia.com';
  const FEEDBACK_ON = false; // usage card, stats email, register and bug report are hidden for now
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return localISO(d); };
  const usageStats = () => {
    const m = S.members, seen = hasCol(S.allMembers, 'LastSeen'), d30 = ago(30), d7 = ago(7);
    const doneIn = (from) => S.tasks.filter(t => t.Status === 'Done' && localDay(t.CompletedAt || '') >= from).length;
    return { version: ECH_VERSION, people: m.length, teams: S.units.length, active30: seen ? m.filter(x => (x.LastSeen || '') >= d30).length : null, active7: seen ? m.filter(x => (x.LastSeen || '') >= d7).length : null,
      tasks: S.tasks.length, done30: doneIn(d30), war30: S.tasks.filter(t => onWar(t) && localDay(t.CompletedAt || '') >= d30).length, kudos: S.updates.filter(u => u.Title === 'Kudos').length };
  };
  const usageCard = () => {
    const u = usageStats(), n = (v) => v === null ? '-' : v;
    return `<div class="card"><h3>Usage</h3>
      <div class="tiles"><div class="tile"><b>${n(u.active7)}</b><span>Used it this week</span></div><div class="tile"><b>${n(u.active30)}</b><span>Last 30 days</span></div><div class="tile"><b>${u.people}</b><span>On the roster</span></div><div class="tile"><b>${u.done30}</b><span>Tasks done, 30 days</span></div></div>
      ${u.active30 === null ? '<div class="muted" style="font-size:13px">Add the LastSeen column with the list checker to count who uses it.</div>' : ''}
      <div class="muted" style="font-size:13px">Running ${esc(u.version)}. Send these numbers (no names) to the developer, or register this setup so you hear about updates.</div>
      <div class="row"><button type="button" class="btn sm" id="us-send">Email stats to the developer</button><button type="button" class="btn sm" data-act="register">Register this setup</button><button type="button" class="btn sm" data-act="bug">Report a problem</button></div></div>`;
  };
  const mailto = (subject, body) => { location.href = `mailto:${DEV_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; };
  const renderBug = () => `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Report a problem">
      <div class="ch"><h3>Report a problem or idea</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">This opens an email to the developer (${DEV_MAIL}) for you to check and send. Leave out names, CUI and anything sensitive.</div>
      <div class="f"><label for="bg-kind">Kind</label><select id="bg-kind" class="sel"><option>Something is broken</option><option>Idea or request</option><option>Question</option></select></div>
      <div class="f"><label for="bg-what">What happened, or what would help?</label><textarea id="bg-what"></textarea></div>
      <div class="f"><label for="bg-steps">Steps to see it (optional)</label><textarea id="bg-steps" placeholder="1. Open Team, then Tasks&#10;2. Press Hand out&#10;3. ..."></textarea></div>
      <div class="row"><button type="button" class="btn pri" id="bg-go">Open the email</button></div></div></div>`;
  const renderRegister = () => `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Register this setup">
      <div class="ch"><h3>Register this setup</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">Lets the developer know Echelon is running here, so you can hear about fixes and new versions. Opens an email for you to check and send.</div>
      <div class="fg"><div class="f"><label for="rg-org">Unit or office</label><input id="rg-org" class="inp" maxlength="120" /></div><div class="f"><label for="rg-poc">Point of contact</label><input id="rg-poc" class="inp" maxlength="120" value="${esc(S.realMe ? S.realMe.Title : '')}" /></div></div>
      <div class="f"><label for="rg-note">Anything else (optional)</label><textarea id="rg-note"></textarea></div>
      <div class="row"><button type="button" class="btn pri" id="rg-go">Open the email</button></div></div></div>`;
  const statsText = () => { const u = usageStats(); return `Version: ${u.version}\nPeople on roster: ${u.people}\nTeams: ${u.teams}\nUsed it in the last 7 days: ${u.active7 ?? 'not tracked'}\nUsed it in the last 30 days: ${u.active30 ?? 'not tracked'}\nTasks total: ${u.tasks}\nTasks done in 30 days: ${u.done30}\nWAR entries in 30 days: ${u.war30}\nKudos given: ${u.kudos}`; };

  /* ===== Old records: keep the lists small =====
     Roll call records, updates on long-closed tasks, group posts and calendar entries older than the cutoff
     are saved as a download, summed up per month in Ech_Archive (if that list exists), then sent to the site
     recycle bin (restorable for 93 days). Tasks themselves stay: they are everyone's accomplishment history. Kudos stay too. */
  const ARCH_MONTHS = [6, 12, 18, 24];
  const archCut = () => { const d = new Date(); d.setMonth(d.getMonth() - (num(S.archMonths) || 12)); return localISO(d); };
  const archPlan = () => {
    const cut = archCut(), closed = new Set(S.tasks.filter(t => !isOpen(t.Status) && localDay(t.CompletedAt || t.Modified || '') < cut).map(t => num(t.Id)));
    return { cut, sets: [
      { key: 'acct', label: 'Roll call records', rows: (S.acct || []).filter(r => String(r.Day || '') && String(r.Day).slice(0, 10) < cut), month: r => String(r.Day).slice(0, 7), unit: r => num(r.UnitId), kind: r => r.Status || 'Not reported' },
      { key: 'updates', label: 'History on tasks closed before then', rows: S.updates.filter(u => num(u.TaskId) && closed.has(num(u.TaskId)) && u.Title !== KUDOS), month: u => localDay(u.CreatedAt || u.Created || '').slice(0, 7), unit: u => num((taskById(u.TaskId) || {}).UnitId), kind: u => String(u.Title || '').split(':')[0] },
      { key: 'gposts', label: 'Group posts', rows: (S.gposts || []).filter(x => localDay(x.CreatedAt || x.Created || '') < cut), month: x => localDay(x.CreatedAt || x.Created || '').slice(0, 7), unit: () => 0, kind: x => grpName(x.GroupId) },
      { key: 'absences', label: 'Calendar entries that ended', rows: (S.absences || []).filter(x => !x._ext && String(x.EndDate || x.StartDate || '9').slice(0, 10) < cut), month: x => String(x.StartDate || '').slice(0, 7), unit: x => num((S.allMembers.find(m => num(m.Id) === num(x.MemberId)) || {}).UnitId), kind: x => x.Kind || 'Other' }
    ] };
  };
  const archCard = () => {
    const pl = archPlan(), n = pl.sets.reduce((a, x) => a + x.rows.length, 0);
    const sizes = Object.keys(L).map(k => [L[k], (S[k === 'settings' ? 'x' : k] || []).length]).filter(([, c]) => c > 2000).sort((a, b) => b[1] - a[1]);
    return `<div class="card" id="arch"><h3>Old records</h3>
      <div class="muted">Big lists load slower. Records older than the cutoff can be saved to a file, summed up by month, then moved to the recycle bin. Tasks and kudos always stay, so My log and accomplishments keep their history.</div>
      ${sizes.length ? `<div class="row">${sizes.map(([l, c]) => `<span class="chip ${c > 5000 ? 't-amb' : ''}">${esc(l)} ${c.toLocaleString()}</span>`).join('')}</div>` : ''}
      ${S.slowLists && S.slowLists.size ? `<div class="focus" style="font-size:13px">${[...S.slowLists].map(esc).join(', ')} ${S.slowLists.size === 1 ? 'loads' : 'load'} in full every time because SharePoint refused the quick check (over 5000 items, no index). Open the list checker and press Add what's missing to add the index.</div>` : ''}
      <div class="row"><label for="ar-m">Keep the last</label><select id="ar-m" class="sel" style="width:auto">${ARCH_MONTHS.map(m => `<option value="${m}" ${(num(S.archMonths) || 12) === m ? 'selected' : ''}>${m} months</option>`).join('')}</select><span class="muted">Older than ${esc(fmtDay(pl.cut))}</span></div>
      <table><tbody>${pl.sets.map(x => `<tr><td>${esc(x.label)}</td><td><b>${x.rows.length.toLocaleString()}</b></td></tr>`).join('')}</tbody></table>
      ${S.missingLists.has(L.archive) ? '<div class="muted" style="font-size:12px">The Ech_Archive list is not on this site, so no monthly summary is kept (the download still is). The list checker adds it.</div>' : ''}
      <div class="row"><button type="button" class="btn" id="ar-dl" ${n ? '' : 'disabled'}>1. Download them (JSON)</button><label class="btn" ${n ? '' : 'aria-disabled="true"'}>2. Check the saved file<input type="file" id="ar-chk" accept=".json,application/json" hidden ${n ? '' : 'disabled'} /></label><button type="button" class="btn pri" id="ar-go" ${n && S.archSaved === pl.cut + ':' + n ? '' : 'disabled'}>3. Archive ${n.toLocaleString()} records</button></div>
      ${n && S.archSaved !== pl.cut + ':' + n ? '<div class="muted" style="font-size:12px">Download first. Archive turns on after the file is saved.</div>' : ''}
    </div>`;
  };
  const archSummary = (set) => {
    const g = {};
    set.rows.forEach(r => { const k = set.month(r) + '|' + set.unit(r); const o = g[k] = g[k] || {}; const kd = set.kind(r) || 'Other'; o[kd] = (o[kd] || 0) + 1; });
    return Object.entries(g).map(([k, o]) => { const [period, unit] = k.split('|'); return { period, unit: num(unit), count: Object.values(o).reduce((a, b) => a + b, 0), by: o }; });
  };

  /* ===== Who can open Echelon =====
     Everyone on the roster needs to: open the page Echelon is on, read AppRegistry (the app code), and save in every Ech_ list.
     Nothing else: the group has no role on the site itself, so typing the address of the home page or any other page is refused.
     Each of those has its own permissions, and SharePoint adds a hidden Limited Access role on the site so people can reach them.
     Older versions can leave gaps: Read on the whole site, lists added after the group was set up, people added before Echelon gave access, or by a lead who could not. */
  const ACC_PRIVATE = ['Ech_ProfileNotes', 'Ech_Feedback', 'Ech_AIRequests'];
  /* Lists only admins change: Echelon Users can read them but not save in them. Ech_Settings holds who the admins are, where updates
     come from and other site settings. Site owners and the Echelon Admins group (when it is set up) can change it. */
  const ACC_ADMIN = ['Ech_Settings'];
  const accAdminList = (t) => ACC_ADMIN.includes(t);
  const apiJ = async (path) => { try { const r = await fetch(`${siteUrl}/_api/${path}`, { headers: H, credentials: 'same-origin' }); return r.ok ? r.json() : null; } catch (e) { return null; } };
  const lc = (s) => String(s || '').toLowerCase().trim();
  const rolesOf = (ra, id) => { const a = ((ra && ra.value) || []).find(x => num(x.PrincipalId) === num(id)); return a ? [].concat(a.RoleDefinitionBindings || []) : []; };
  // Real roles only, not the hidden Limited Access that SharePoint adds by itself.
  const realRoles = (ra, id) => rolesOf(ra, id).filter(r => num(r.RoleTypeKind) !== 1 && !r.Hidden);
  // Contribute, Design, Full Control, Edit, or a custom role with Edit Items.
  const canEditRole = (r) => [3, 4, 5, 6].includes(num(r.RoleTypeKind)) || (num((r.BasePermissions || {}).Low) & 4) !== 0;
  // Who else can change something Echelon runs on (a list, the app code, the page): anyone but the site owners group, people with Full Control,
  // and, on the lists only, Echelon Users. Breaking inheritance copies the site's roles, so the site Members group (Edit) usually lands here.
  const looseOn = (ra, oid, keep) => ((ra && ra.value) || []).filter(a => num(a.PrincipalId) !== num(oid) && ![].concat(keep || []).some(k => k && num(a.PrincipalId) === num(k)))
    .map(a => ({ id: num(a.PrincipalId), name: (a.Member && a.Member.Title) || `Id ${a.PrincipalId}`, roles: realRoles(ra, a.PrincipalId) }))
    .filter(a => a.roles.some(canEditRole) && !a.roles.some(y => num(y.RoleTypeKind) === 5));
  /* Who else can read an Echelon list: anyone with a real role on it besides the site owners group, Full Control holders, Echelon Users
     and the Echelon Admins group. Fix access leaves them Read; Hide the lists takes that away too, so only Echelon people see the data. */
  const seenOn = (ra, oid, keep) => { const ag = num(S.agrp && S.agrp.id); return ((ra && ra.value) || []).filter(a => ![num(oid), num(keep), ag].includes(num(a.PrincipalId)))
    .map(a => ({ id: num(a.PrincipalId), name: (a.Member && a.Member.Title) || `Id ${a.PrincipalId}`, roles: realRoles(ra, a.PrincipalId) }))
    .filter(a => a.roles.length && !a.roles.some(y => num(y.RoleTypeKind) === 5)); };
  const accGq = `web/sitegroups/getbyname('${ACCESS_GROUP}')`;
  const accPage = () => `web/getfilebyserverrelativeurl('${decodeURIComponent(location.pathname).replace(/'/g, "''")}')/listitemallfields`;
  // People who should get in: everyone on the roster who has not left (people arriving later too).
  const accRoster = () => (S.allMembers || S.members).filter(m => !m.DepartedOn && /@/.test(m.Email || ''));
  const accWho = async () => {
    const group = await apiJ(`${accGq}?$select=Id,Title,AllowMembersEditMembership`);
    const own = await apiJ('web/associatedownergroup/users?$select=Email,Title');
    const owners = new Set(((own && own.value) || []).map(u => lc(u.Email)));
    const users = group ? (((await apiJ(`${accGq}/users?$select=Id,Email,LoginName,Title`)) || {}).value || []) : [];
    const has = (e) => users.some(u => lc(u.Email) === e || lc(u.LoginName).endsWith('|' + e));
    const seen = new Set(), missing = [];
    for (const m of accRoster()) { const e = lc(m.Email); if (seen.has(e)) continue; seen.add(e); if (!owners.has(e) && !has(e)) missing.push(m); }
    const extra = users.filter(u => u.Email && !seen.has(lc(u.Email)) && !owners.has(lc(u.Email)) && ![...seen].some(e => lc(u.LoginName).endsWith('|' + e)));
    const admins = ((own && own.value) || []).map(u => u.Title || u.Email).filter(Boolean).sort();
    return { group, missing, extra, admins };
  };
  const accCheck = async () => {
    const r = Object.assign({ at: Date.now() }, await accWho());
    const gid = r.group && r.group.Id;
    const web = await apiJ('web/roleassignments?$expand=Member,RoleDefinitionBindings');
    const og = await apiJ('web/associatedownergroup?$select=Id'); r.ownerId = og ? num(og.Id) : 0;
    // A real role on the site lets the group open every page, not just Echelon's.
    r.siteOpen = !!gid && realRoles(web, gid).length > 0;
    // Others besides owners who can open every page. Echelon does not change these; the owner decides.
    r.others = ((web && web.value) || []).filter(a => num(a.PrincipalId) !== num(gid)).filter(a => { const x = realRoles(web, a.PrincipalId); return x.length && !x.some(y => num(y.RoleTypeKind) === 5); }).map(a => (a.Member && a.Member.Title) || 'Someone');
    const info = async (t, keepGroup = true) => {
      const q = `web/lists/getbytitle('${t}')`, l = await apiJ(`${q}?$select=HasUniqueRoleAssignments,ReadSecurity`); if (!l) return null;
      const ra = l.HasUniqueRoleAssignments ? await apiJ(`${q}/roleassignments?$expand=Member,RoleDefinitionBindings`) : web;
      const ag = num(S.agrp && S.agrp.exists && S.agrp.id), adm = accAdminList(t);
      return { t, unique: !!l.HasUniqueRoleAssignments, readSec: num(l.ReadSecurity), roles: gid ? realRoles(ra, gid) : [], agRoles: ag ? realRoles(ra, ag) : [],
        loose: looseOn(ra, r.ownerId, keepGroup ? gid : 0).filter(a => !(adm && ag && a.id === ag)).map(a => a.name), seen: keepGroup && l.HasUniqueRoleAssignments ? seenOn(ra, r.ownerId, gid).map(a => a.name) : [] };
    };
    r.lists = [];
    r.unverified = [];
    await pool(Object.values(L).filter(t => !S.missingLists.has(t)), async (t) => { const x = await info(t); if (x) r.lists.push(x); else r.unverified.push(t); }, 4);
    // Each list needs its own permissions with the group on it. A list that follows the site would close with the site.
    r.noEdit = r.lists.filter(x => !x.unique || (accAdminList(x.t) ? !x.roles.length : !x.roles.some(canEditRole))).map(x => x.t).sort();
    // Admin-only lists: Echelon Users must not be able to save in them, and the Echelon Admins group (if set up) must.
    r.lock = r.lists.filter(x => accAdminList(x.t) && x.unique && (x.roles.some(canEditRole) || (S.agrp && S.agrp.exists && !x.agRoles.some(canEditRole)))).map(x => x.t).sort();
    r.priv = r.lists.filter(x => ACC_PRIVATE.includes(x.t) && x.readSec !== 2).map(x => x.t);
    r.app = await info('AppRegistry', false); // the group only reads the app code
    r.appRead = !!r.app && r.app.unique && r.app.roles.length > 0; if (!r.app) r.appUnverified = true; // could not read it: say so, never count it as passing
    // The page Echelon is on needs its own permissions with the group on it, the same way.
    const pg = await apiJ(`${accPage()}?$select=Id,HasUniqueRoleAssignments`);
    if (pg) {
      const ra = await apiJ(`${accPage()}/roleassignments?$expand=Member,RoleDefinitionBindings`);
      r.page = { unique: !!pg.HasUniqueRoleAssignments, ok: !!gid && !!pg.HasUniqueRoleAssignments && realRoles(ra, gid).length > 0, loose: looseOn(ra, r.ownerId, 0).map(a => a.name) };
    } else r.page = null;
    // Everything that someone besides site owners and Echelon Users can change. Each one counts as a problem; Fix access takes the edit rights away.
    r.loose = [].concat(r.page && r.page.loose.length ? [{ k: 'page', what: 'the Echelon page', who: r.page.loose }] : [], r.app && r.app.loose.length ? [{ k: 'AppRegistry', what: 'AppRegistry (the app code)', who: r.app.loose }] : [],
      r.lists.filter(x => x.loose.length).sort((a, b) => a.t.localeCompare(b.t)).map(x => ({ k: x.t, what: x.t, who: x.loose })));
    // Lists others can still read (lists that follow the site count under Save in the Echelon lists; Fix access separates them first).
    r.seen = r.lists.filter(x => x.seen.length).sort((a, b) => a.t.localeCompare(b.t)).map(x => ({ k: x.t, what: x.t, who: x.seen }));
    return r;
  };
  // Problems an admin chose to ignore (they cannot be fixed here). Ignored ones are left out of the count and of Fix access.
  const accIgn = () => new Set(orgCfg().accIgnore || []);
  const accEff = (r) => {
    if (!r || r.loading || r.err || !r.group) return r;
    const ig = accIgn(), em = (m) => 'person:' + String(m.Email || '').toLowerCase();
    return Object.assign({}, r, {
      siteOpen: r.siteOpen && !ig.has('site'),
      page: r.page && ig.has('page') ? Object.assign({}, r.page, { ok: true, unique: true }) : r.page,
      app: r.app && ig.has('app') ? Object.assign({}, r.app, { unique: true }) : r.app, appRead: r.appRead || ig.has('app'),
      lists: r.lists.filter(x => !ig.has('list:' + x.t)), noEdit: r.noEdit.filter(t => !ig.has('list:' + t)),
      priv: r.priv.filter(t => !ig.has('priv:' + t)), lock: (r.lock || []).filter(t => !ig.has('lock:' + t)), missing: r.missing.filter(m => !ig.has(em(m))), loose: (r.loose || []).filter(x => !ig.has('loose:' + x.k)), seen: (r.seen || []).filter(x => !ig.has('seen:' + x.k))
    });
  };
  const accIgnored = (r) => { const ig = accIgn(), out = [];
    if (!r || !r.group) return out;
    if (r.siteOpen && ig.has('site')) out.push(['site', 'Rest of the site open']);
    if (r.page && !r.page.ok && ig.has('page')) out.push(['page', 'Opening the page']);
    if (!r.appRead && ig.has('app')) out.push(['app', 'Loading the app']);
    r.noEdit.filter(t => ig.has('list:' + t)).forEach(t => out.push(['list:' + t, `Saving in ${t}`]));
    r.priv.filter(t => ig.has('priv:' + t)).forEach(t => out.push(['priv:' + t, `${t} private`]));
    (r.lock || []).filter(t => ig.has('lock:' + t)).forEach(t => out.push(['lock:' + t, `${t} only admins change`]));
    (r.loose || []).filter(x => ig.has('loose:' + x.k)).forEach(x => out.push(['loose:' + x.k, `Others can change ${x.what}`]));
    (r.seen || []).filter(x => ig.has('seen:' + x.k)).forEach(x => out.push(['seen:' + x.k, `Others can read ${x.what}`]));
    r.missing.filter(m => ig.has('person:' + String(m.Email || '').toLowerCase())).forEach(m => out.push(['person:' + String(m.Email || '').toLowerCase(), `${m.Title} getting in`]));
    return out; };
  // How many things are wrong, for the Admin badge.
  // No group yet counts as one problem: everything else follows from it.
  const accIssues = (r0 = S.acc) => { const r = accEff(r0); return !r || r.loading || r.err ? 0 : !r.group ? 1 : (r.siteOpen ? 1 : 0) + (r.page && !r.page.ok ? 1 : 0) + (r.appRead ? 0 : 1) + r.noEdit.length + r.priv.length + (r.lock || []).length + r.missing.length + (r.loose || []).length; };
  // Only the card and the badge are redrawn when the check finishes, so nothing typed elsewhere on Admin is lost.
  const accRun = async () => {
    S.acc = { loading: true }; try { S.acc = await accCheck(); } catch (e) { S.acc = { err: e.message }; }
    const c = root.querySelector('#acc-card'); if (!c) return;
    const f = document.activeElement && c.contains(document.activeElement) ? document.activeElement.id : '';
    c.outerHTML = accCard(); accWire(); if (f && $(f)) $(f).focus();
    root.querySelectorAll('.e-nav [data-nav=setup], .e-nav [data-nav=admin], .statseg [data-nav=admin]').forEach(b => { b.innerHTML = b.innerHTML.replace(/\s*<span class="nbadge"[^>]*>\d+<\/span>/, '') + accBadge(); });
  };
  const accWire = () => {
    on('acc-fix', (btn) => accFix(btn));
    on('acc-re', () => { S.acc = null; render(); });
    on('acc-leads', (btn) => accLeads(btn.dataset.on === '1'));
    on('acc-drop', (btn) => accDrop(btn));
    on('acc-hide', (btn) => accHide(btn));
    root.querySelectorAll('[data-accign]').forEach(b => b.onclick = () => run(async () => {
      const keys = b.dataset.accign.split('|').filter(Boolean), ig = accIgn(), off = b.dataset.off === '1';
      keys.forEach(k => off ? ig.delete(k) : ig.add(k));
      await saveOrgCfg({ accIgnore: [...ig].slice(0, 300) });
      const c = root.querySelector('#acc-card'); if (c) { c.outerHTML = accCard(); accWire(); }
      root.querySelectorAll('.e-nav [data-nav=setup], .e-nav [data-nav=admin], .statseg [data-nav=admin]').forEach(x => { x.innerHTML = x.innerHTML.replace(/\s*<span class="nbadge"[^>]*>\d+<\/span>/, '') + accBadge(); });
      toast(off ? 'Checking it again' : `Ignoring ${keys.length === 1 ? 'it' : keys.length + ' items'}`);
    }, b));
  };

  const accFix = async (btn) => {
    const r = accEff(S.acc), log = [], step = (t) => { if (btn) btn.textContent = t; };
    try {
      let gid = r.group && r.group.Id;
      if (!gid) {
        step('Creating the group...');
        const vb = { Accept: 'application/json;odata=verbose', 'Content-Type': 'application/json;odata=verbose' };
        const g = await write(`${siteUrl}/_api/web/sitegroups`, { __metadata: { type: 'SP.Group' }, Title: ACCESS_GROUP, Description: 'People on the Echelon roster. Open the Echelon page, edit the Echelon lists, nothing else on the site.' }, vb, `Create ${ACCESS_GROUP}`);
        gid = num(g && (g.Id || (g.d && g.d.Id))); log.push(`created ${ACCESS_GROUP}`);
      }
      const rd = async (k) => num(((await apiJ(`web/roledefinitions/getbytype(${k})`)) || {}).Id);
      const read = await rd(2), edit = await rd(3);
      const own = (path, what) => write(`${siteUrl}/_api/${path}/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=true)`, {}, null, `Separate permissions on ${what}`);
      const pagePath = accPage(), appPath = `web/lists/getbytitle('AppRegistry')`, lp = (t) => `web/lists/getbytitle('${t}')`;
      // 1. The page, the app code and every list get their own permissions (a copy of the site's), so closing the site leaves them open.
      if (r.page && !r.page.unique) { step('Page...'); await own(pagePath, 'the page'); }
      if (r.app && !r.app.unique) { step('App code...'); await own(appPath, 'AppRegistry'); }
      for (const x of r.lists.filter(l => !l.unique)) { step(`${x.t}...`); await own(lp(x.t), x.t); }
      // 2. Close the rest of the site. Only from Echelon's own page, so the page is sure to stay open.
      const closing = r.siteOpen && !!r.page;
      if (closing) { step('Closing the rest of the site...'); await write(`${siteUrl}/_api/web/roleassignments/getbyprincipalid(${gid})/deleteobject()`, {}, null, 'Close the rest of the site'); log.push('closed the rest of the site to them'); }
      // 3. Give the group what it needs. After closing, each is given again, so SharePoint adds the Limited Access people need to reach it.
      const grant = async (path, role, need, what) => {
        if (!need && !closing) return false;
        if (closing) await write(`${siteUrl}/_api/${path}/roleassignments/getbyprincipalid(${gid})/deleteobject()`, {}, null, what).catch(() => {});
        await write(`${siteUrl}/_api/${path}/roleassignments/addroleassignment(principalid=${gid},roledefid=${role})`, {}, null, what);
        return need;
      };
      if (r.page) { step('Page...'); if (await grant(pagePath, read, !r.page.ok, 'Let the group open the page')) log.push('can open the page'); }
      if (r.app) { step('App code...'); if (await grant(appPath, read, !r.appRead, 'Let the group read AppRegistry')) log.push('can load the app'); }
      let more = 0;
      for (const x of r.lists) { step(`${x.t}...`); const adm = accAdminList(x.t); if (await grant(lp(x.t), adm ? read : edit, r.noEdit.includes(x.t), adm ? `Let the group read ${x.t}` : `Let the group edit ${x.t}`)) { if (!adm) more++; } }
      if (more) log.push(`can save in ${more} more list${more > 1 ? 's' : ''}`);
      // 4. Nobody else can change Echelon. Separating permissions copied the site's roles (usually the site Members group with Edit),
      // and older versions never took them off. Read each one fresh, so running it again cleans up whatever is left, then take away
      // every role that can change items from anyone but the site owners and (on the lists) the group. They keep Read.
      const oid = num(r.ownerId), skipped = [], whoLost = new Set(), ign = accIgn(); let tight = 0;
      const lockDown = async (path, what, keep, k) => {
        if (ign.has('loose:' + k)) return; // an admin chose to leave this one as it is
        const ra = await apiJ(`${path}/roleassignments?$expand=Member,RoleDefinitionBindings`); if (!ra) { skipped.push(what); return; }
        const loose = looseOn(ra, oid, keep); if (!loose.length) return;
        for (const a of loose) {
          // Read first, so they are never left with nothing on it partway through.
          if (!a.roles.some(x => !canEditRole(x))) await write(`${siteUrl}/_api/${path}/roleassignments/addroleassignment(principalid=${a.id},roledefid=${read})`, {}, null, `Let ${a.name} read ${what}`);
          for (const x of a.roles.filter(canEditRole)) await write(`${siteUrl}/_api/${path}/roleassignments/removeroleassignment(principalid=${a.id},roledefid=${num(x.Id)})`, {}, null, `Take ${x.Name || 'edit rights'} on ${what} away from ${a.name}`);
          whoLost.add(a.name);
        }
        tight++;
      };
      // 5. Admin-only lists (Ech_Settings): the Echelon Admins group can save in them, Echelon Users can only read them.
      const ag = num(S.agrp && S.agrp.exists && S.agrp.id); let locked = 0;
      for (const x of r.lists.filter(l => accAdminList(l.t) && !ign.has('lock:' + l.t))) {
        step(`${x.t}...`); const path = lp(x.t);
        if (ag && !x.agRoles.some(canEditRole)) await write(`${siteUrl}/_api/${path}/roleassignments/addroleassignment(principalid=${ag},roledefid=${edit})`, {}, null, `Let ${ADMIN_GROUP} edit ${x.t}`);
        const ra = await apiJ(`${path}/roleassignments?$expand=Member,RoleDefinitionBindings`); if (!ra) { skipped.push(x.t); continue; }
        const mine = realRoles(ra, gid);
        if (mine.some(canEditRole)) {
          if (!mine.some(y => !canEditRole(y))) await write(`${siteUrl}/_api/${path}/roleassignments/addroleassignment(principalid=${gid},roledefid=${read})`, {}, null, `Let the group read ${x.t}`);
          for (const y of mine.filter(canEditRole)) await write(`${siteUrl}/_api/${path}/roleassignments/removeroleassignment(principalid=${gid},roledefid=${num(y.Id)})`, {}, null, `Take ${y.Name || 'edit rights'} on ${x.t} away from ${ACCESS_GROUP}`);
          locked++;
        }
      }
      if (locked) log.push(`only admins can change ${ACC_ADMIN.join(', ')} now`);
      if (r.page) { step('Page...'); await lockDown(pagePath, 'the page', 0, 'page'); }
      if (r.app) { step('App code...'); await lockDown(appPath, 'AppRegistry', 0, 'AppRegistry'); }
      for (const x of r.lists) { step(`${x.t}...`); await lockDown(lp(x.t), x.t, accAdminList(x.t) ? [gid, ag] : gid, x.t); }
      if (tight) log.push(`only site owners and ${ACCESS_GROUP} can change ${tight === 1 ? '1 more place' : tight + ' more places'} (${[...whoLost].slice(0, 3).join(', ')}${whoLost.size > 3 ? '...' : ''} can only read)`);
      if (skipped.length) log.push(`could not read the permissions on ${skipped.join(', ')}`);
      for (const t of r.priv) { await write(`${siteUrl}/_api/web/lists/getbytitle('${t}')`, { ReadSecurity: 2, WriteSecurity: 2 }, { 'X-HTTP-Method': 'MERGE', 'IF-MATCH': '*' }, `Make ${t} private`); log.push(`${t} private to whoever wrote each note`); }
      let ok = 0; const bad = [];
      await pool(r.missing, async (m) => { if (await accessAdd(m.Email)) ok++; else bad.push(m.Title); }, 3, (d, n) => step(`People ${d}/${n}...`));
      if (ok) log.push(`gave ${ok} ${ok === 1 ? 'person' : 'people'} access`);
      toast(bad.length ? `Could not give ${bad.slice(0, 4).join(', ')}${bad.length > 4 ? '...' : ''} access. Check their email on the roster.` : log.length ? `Fixed: ${log.join('; ')}` : 'Nothing needed fixing');
    } catch (e) { toast(`Stopped: ${e.message}. You need to be a site owner.`); }
    await accRun();
  };
  // When a site owner opens Echelon, anyone on the roster who cannot get in yet is given access (once per visit).
  const accAuto = async () => {
    if (!S.admin || !S.realMe) return;
    const k = 'ech-accauto'; try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) {}
    const w = await accWho(); if (w.group) { const ig = accIgn(); w.missing = w.missing.filter(m => !ig.has('person:' + String(m.Email || '').toLowerCase())); } if (!w.group || !w.missing.length) return;
    const done = [], bad = [];
    await pool(w.missing, async (m) => { (await accessAdd(m.Email)) ? done.push(m.Title) : bad.push(m.Title); }, 3);
    if (done.length) toast(`Gave ${done.length} new ${done.length === 1 ? 'person' : 'people'} on the roster access to Echelon: ${done.slice(0, 3).join(', ')}${done.length > 3 ? '...' : ''}`);
    if (bad.length) { toast(`Could not give ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '...' : ''} access. Admin > Who can open Echelon shows why.`); accRun(); }
  };
  const accLeads = async (on) => {
    try { await write(`${siteUrl}/_api/web/sitegroups(${num(S.acc.group.Id)})`, { AllowMembersEditMembership: !!on }, { 'X-HTTP-Method': 'MERGE', 'IF-MATCH': '*' }, 'Change who can add people'); toast(on ? 'Leads can now give people access when they add them' : 'Only site owners can give access now'); }
    catch (e) { toast(`Could not change it: ${e.message}`); }
    await accRun();
  };
  // Hide the lists: take every role off each Echelon list from anyone but the site owners, Full Control, Echelon Users and Echelon Admins.
  // Read fresh, so it only touches what is there now. The site itself and the page and app code are not changed.
  const accHide = async (btn) => {
    const r = accEff(S.acc), gid = num(r.group && r.group.Id), oid = num(r.ownerId), l = r.seen || [];
    const who = [...new Set(l.flatMap(x => x.who))];
    if (!gid || !l.length || !confirm(`Hide ${l.length} Echelon list${l.length === 1 ? '' : 's'} from ${who.slice(0, 4).join(', ')}${who.length > 4 ? ` and ${who.length - 4} more` : ''}? They will not be able to read them. Site owners, ${ACCESS_GROUP} and ${ADMIN_GROUP} keep their access. Anyone on the roster is in ${ACCESS_GROUP}, so Echelon keeps working for them.`)) return;
    let n = 0; const skipped = [];
    try {
      for (const x of l) {
        if (btn) btn.textContent = `${x.k}...`; const path = `web/lists/getbytitle('${x.k}')`;
        const ra = await apiJ(`${path}/roleassignments?$expand=Member,RoleDefinitionBindings`); if (!ra) { skipped.push(x.k); continue; }
        for (const a of seenOn(ra, oid, gid)) for (const y of a.roles) await write(`${siteUrl}/_api/${path}/roleassignments/removeroleassignment(principalid=${a.id},roledefid=${num(y.Id)})`, {}, null, `Take ${y.Name || 'access'} on ${x.k} away from ${a.name}`);
        n++;
      }
      toast(`Hidden: ${n} list${n === 1 ? '' : 's'} only Echelon people can read now${skipped.length ? `. Could not read the permissions on ${skipped.join(', ')}` : ''}`);
    } catch (e) { toast(`Stopped: ${e.message}. You need to be a site owner.`); }
    await accRun();
  };
  const accDrop = async (btn) => {
    const x = S.acc.extra; if (!x.length || !confirm(`Take Echelon access away from ${x.map(u => u.Title || u.Email).join(', ')}? They are in ${ACCESS_GROUP} but not on the roster (or marked departed). You can add them back from the roster.`)) return;
    const res = []; await pool(x, async (u) => { btn.textContent = 'Removing...'; res.push(await accessRemove(u.Email, u.LoginName)); }, 3);
    const bad = res.filter(v => !v).length; toast(bad ? `Took access away from ${x.length - bad}. ${bad} could not be confirmed; check the group in SharePoint.` : `Took access away from ${x.length}, checked`); await accRun();
  };
  const accCard = () => {
    const raw = S.acc, r = accEff(raw);
    if (!r || r.loading) return `<div class="card" id="acc-card"><h3>Who can open Echelon</h3><div class="muted">Checking the group, the page, the app and every list...</div></div>`;
    if (r.err) return `<div class="card" id="acc-card"><h3>Who can open Echelon</h3><div class="muted">Could not check: ${esc(r.err)}</div><div class="row"><button type="button" class="btn" id="acc-re">Check again</button></div></div>`;
    const ok = (t) => `<span class="chip t-grn">${t}</span>`, bad = (t) => `<span class="chip t-red">${t}</span>`;
    const names = (a, f) => a.slice(0, 8).map(f).map(esc).join(', ') + (a.length > 8 ? ` and ${a.length - 8} more` : '');
    const ppl = accRoster().length, n = accIssues(r);
    const ignB = (keys) => r.group && orgCfgOk() && keys.length ? ` <button type="button" class="lnk" data-accign="${esc(keys.join('|'))}" title="Stop counting this as a problem, for example when only IT can fix it">Ignore</button>` : '';
    const row = (what, state, note = '', keys = []) => `<tr><td>${what}</td><td>${state}${note ? ` <span class="muted">${note}</span>` : ''}${ignB(keys)}</td></tr>`;
    const igd = accIgnored(raw);
    return `<div class="card" id="acc-card"><h3>Who can open Echelon</h3>
      ${r.group ? '' : `<div class="focus" style="font-size:13px">The ${ACCESS_GROUP} group is not set up yet, so nobody but site owners can use Echelon. Set up access creates it and does everything below.</div>`}
      <div class="muted">Everyone on the roster goes into the <b>${ACCESS_GROUP}</b> group. It can open the Echelon page, load the app and save in the Echelon lists, and nothing else: typing the address of the home page or any other page is refused. It cannot change pages, the app code or site settings.</div>
      <table class="acc-t"><tbody>
        ${row(agrpOn() ? `Site owners (${(r.admins || []).length})` : `Echelon admins (site owners, ${(r.admins || []).length})`, '<span class="chip">Admin</span>', (r.admins || []).map(esc).join(', ') + (agrpOn() ? `. They own the site. Only the people in ${ADMIN_GROUP} see the Admin tab.` : '. They can use Admin and test mode. Change them in Site permissions, Owners group.'))}
        ${row(`${ACCESS_GROUP} group`, r.group ? ok('Exists') : bad('Missing'))}
        ${row('Open the page Echelon is on', !r.page ? '<span class="chip">Not checked</span>' : r.page.ok ? ok('Yes') : bad('No'), !r.page ? 'Open Echelon from its own page to check this.' : !r.page.ok && r.group ? (r.page.unique ? 'The page has its own permissions and the group is not on it.' : 'The page needs its own permissions, so the group can open it without the rest of the site.') : '', r.page && !r.page.ok ? ['page'] : [])}
        ${row('Load the app (AppRegistry)', r.appUnverified ? '<span class="chip t-amb">Could not check</span>' : r.appRead ? ok('Yes') : bad('No'), !r.appRead && r.group && r.app ? (r.app.unique ? 'AppRegistry has its own permissions and the group is not on it.' : 'AppRegistry needs its own permissions, so the group can read it without the rest of the site.') : '', r.appRead ? [] : ['app'])}
        ${row('Rest of the site (home page, other pages)', r.siteOpen ? bad('Open to them') : ok('Closed to them'), r.siteOpen ? (r.page ? 'They can type the address of any page and open it. Fix access closes it and keeps Echelon open.' : 'Open Echelon from its own page to close it.') : '', r.siteOpen ? ['site'] : [])}
        ${row(`Save in the Echelon lists (${raw.lists.length})`, r.noEdit.length ? bad(`Not in ${r.noEdit.length}`) : ok('All'), r.noEdit.length ? names(r.noEdit, x => x) : '', r.noEdit.map(t => 'list:' + t))}
        ${(raw.lists || []).some(x => accAdminList(x.t)) ? row(`Only admins change site settings (${ACC_ADMIN.join(', ')})`, (r.lock || []).length ? bad('No') : ok('Yes'), (r.lock || []).length ? `${ACCESS_GROUP} can still save in ${names(r.lock, x => x)}${S.agrp && S.agrp.exists ? `, or ${ADMIN_GROUP} cannot` : ''}. Anyone on the roster could change who the admins are and where updates come from. Fix access leaves them Read.` : `${ACCESS_GROUP} can read it but not change it${S.agrp && S.agrp.exists ? `; ${ADMIN_GROUP} can` : ''}.`, (r.lock || []).map(t => 'lock:' + t)) : ''}
        ${row('Only site owners and the group can change Echelon', (r.loose || []).length ? bad(`Others can in ${r.loose.length}`) : ok('Yes'), (r.loose || []).length ? `${names(r.loose, x => `${x.what} (${x.who.join(', ')})`)}. Fix access takes their edit rights away; they can still read.` : '', (r.loose || []).map(x => 'loose:' + x.k))}
        ${row('Only Echelon people can read the lists', (r.seen || []).length ? `<span class="chip t-amb">Others can read ${r.seen.length}</span>` : ok('Yes'), (r.seen || []).length ? `${names(r.seen, x => `${x.what} (${x.who.join(', ')})`)}. Anyone with access to the site in these groups can read names, records and tasks. Hide the lists takes their access to the Echelon lists away.` : '', (r.seen || []).map(x => 'seen:' + x.k))}
        ${(raw.unverified || []).length ? row('Could not check', `<span class="chip t-amb">${raw.unverified.length}</span>`, `${names(raw.unverified, x => x)}. Echelon could not read their permissions, so it cannot say they are right. Try Check again; if it stays, look at them in SharePoint.`) : ''}
        ${r.priv.length ? row('Profile notes private', bad('No'), 'Anyone could read them.', r.priv.map(t => 'priv:' + t)) : ''}
        ${row(`People on the roster (${ppl})`, r.missing.length ? bad(`${r.missing.length} cannot get in`) : ok('All can get in'), r.missing.length ? names(r.missing, m => m.Title) : '', r.missing.map(m => 'person:' + String(m.Email || '').toLowerCase()))}
        ${r.group ? row('Leads can give access', r.group.AllowMembersEditMembership ? '<span class="chip">On</span>' : '<span class="chip">Off</span>', r.group.AllowMembersEditMembership ? 'Anyone in the group can add or remove people in it. Echelon only does that when a lead adds or removes someone.' : 'When a lead adds someone, they get access the next time a site owner opens Echelon.') : ''}
        ${r.others.length ? row('Others who can open the whole site', `<span class="chip t-amb">${r.others.length}</span>`, `${names(r.others, x => x)}. Anyone in these can open every page. Echelon does not change them; move people into ${ACCESS_GROUP} in Site permissions if they should only use Echelon.`) : ''}
        ${r.extra.length ? row('In the group but not on the roster', `<span class="chip t-amb">${r.extra.length}</span>`, names(r.extra, u => u.Title || u.Email)) : ''}
        ${igd.length ? row(`Ignored (${igd.length})`, '<span class="chip">Not counted</span>', names(igd, x => x[1]) + ` <button type="button" class="lnk" data-accign="${esc(igd.map(x => x[0]).join('|'))}" data-off="1">Check these again</button>`) : ''}
      </tbody></table>
      <div class="row"><button type="button" class="btn pri" id="acc-fix" ${n ? '' : 'disabled'}>${!r.group ? 'Set up access' : n ? `Fix access (${n})` : 'Nothing to fix'}</button><button type="button" class="btn" id="acc-re">Check again</button>
        ${r.group ? `<button type="button" class="btn" id="acc-leads" data-on="${r.group.AllowMembersEditMembership ? 0 : 1}">${r.group.AllowMembersEditMembership ? 'Only owners give access' : 'Let leads give access'}</button>` : ''}
        ${r.extra.length ? '<button type="button" class="btn" id="acc-drop">Take their access away</button>' : ''}
        ${(r.seen || []).length && r.group ? `<button type="button" class="btn" id="acc-hide">Hide the lists (${r.seen.length})</button>` : ''}</div>
      ${S.accessNote ? `<div class="muted" id="ac-note">${esc(S.accessNote)}</div>` : ''}
      <div class="muted">Version history, locking the app code and new lists are in the <a href="${esc(appUrl('Echelon-Lists'))}">list checker</a>.</div>
    </div>`;
  };

  /* Updates: only when asked, reads the public Echelon site's version.json and lists what changed since this version. No Echelon data is sent. */
  const UPD_DEF = 'https://zombeatz.github.io/Project-ECHELON/';
  // Admins can point updates through a web filter or proxy, like https://safe.menlosecurity.com/https://zombeatz.github.io/Project-ECHELON/
  /* The address is only used when it still leads to the Echelon site: the normal address, or a web filter's address with the Echelon site
     at the end. Anything else (another site, quotes, spaces, markup) is ignored and the normal address is used. */
  const updOk = (v) => { v = String(v || '').trim().replace(/\/*$/, '/'); if (!/^https:\/\/[^\s"'<>`\\]+$/i.test(v)) return ''; try { const u = new URL(v); if (u.protocol !== 'https:' || u.username || u.password) return ''; } catch (e) { return ''; }
    return v.toLowerCase().endsWith(UPD_DEF.toLowerCase()) ? v : ''; };
  const updBase = () => updOk(orgCfg().updBase) || UPD_DEF;
  const updOff = () => !!String(orgCfg().updBase || '').trim() && !updOk(orgCfg().updBase); // a saved address that is not used
  const verNum = (v) => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const verNewer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const updCheck = async () => {
    S.upd = { busy: true }; render();
    try { const r = await fetch(updBase() + 'app/version.json', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('HTTP ' + r.status); S.upd = { j: await r.json() }; }
    catch (e) { S.upd = { err: (e && e.message) || String(e) }; }
    render(); const u = S.upd; announce(u.err ? 'Could not check for updates.' : verNewer(u.j.version, ECH_VERSION) ? `${u.j.version} is out.` : 'You have the newest version.');
  };
  /* Echelon is kept in pieces: SharePoint holds only about 1 MB in one item, and Echelon passed that in v0.0.63.
     The item named Echelon holds a small starter (starter.html); the app is in Echelon-Part-1, Echelon-Part-2 and so on.
     Each piece starts with <!--ech-part n/total version sha-->, and the starter joins a complete set (scripts/split-app.js). */
  const PART_HEAD = /^\s*<!--ech-part (\d+)\/(\d+) (v[\d.]+) ([0-9a-f]{16})-->/, ITEM_MAX = 1000000;
  // Pulls the newest Echelon pieces, starter and list checker from the public site and saves them into the AppRegistry items.
  // Everything is downloaded and checked before anything is saved; the pieces are saved before the starter, so people opening
  // Echelon meanwhile get the old version (or a short wait), never a broken one.
  const updInstall = async () => {
    const u = S.upd, v = u.j.version; if (!S.admin) return toast('Only site owners can update Echelon'); u.fail = '';
    if (!confirm(`Update Echelon for everyone on this site from ${ECH_VERSION} to ${v}? It takes effect the next time each person opens Echelon.${updBase() !== UPD_DEF ? `\n\nIt downloads through ${updBase()}` : ''}`)) return;
    const step = (t) => { u.installing = t; const b = $('upd-install'); if (b) { b.textContent = t; b.disabled = true; } };
    let saved = 0;
    try {
      const get = async (f) => { const r = await fetch(updBase() + 'app/' + f + '?v=' + encodeURIComponent(v), { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`Could not download ${f} (${r.status})`); return r.text(); };
      step('Downloading...');
      let man; try { man = JSON.parse(await get('echelon-parts.json')); } catch (e) { throw new Error(/download/.test(e.message) ? e.message : 'The download is not the version expected. Try again later'); }
      if (!man || man.version !== v || !(man.total >= 1 && man.total <= 50) || !/^[0-9a-f]{16}$/.test(man.sha || '')) throw new Error('The download is not the version expected. Try again later');
      const parts = [], bodies = [];
      for (let i = 1; i <= man.total; i++) {
        const t = await get(`echelon-part-${i}.html`), c = t.replace(/\r/g, ''), m = c.match(PART_HEAD);
        if (!m || +m[1] !== i || +m[2] !== man.total || m[3] !== v || m[4] !== man.sha) throw new Error('The download is not the version expected. Try again later');
        parts.push(t); bodies.push(c.slice(m[0].length).trim());
      }
      if (window.crypto && crypto.subtle && window.TextEncoder) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bodies.join('')));
        const gotSha = [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
        if (gotSha !== man.sha) throw new Error('The downloaded pieces did not match their checksum. Try again later');
      }
      const starter = await get('echelon.html');
      if (!/id="ech-start"/.test(starter) || !starter.includes(`ECH_VERSION = '${v}'`)) throw new Error('The download is not the version expected. Try again later');
      // Nothing goes to SharePoint that it would refuse as too long: stop here, before anything is saved.
      const big = [...parts, starter].findIndex(t => t.length > ITEM_MAX);
      if (big >= 0) throw new Error(`${big < parts.length ? `Piece ${big + 1}` : 'The starter'} is too long for one SharePoint item (${Math.round([...parts, starter][big].length / 1024)} KB). Tell the Echelon team`);
      const items = (((await apiJ("web/lists/getbytitle('AppRegistry')/items?$select=Id,Title,Payload&$top=500")) || {}).value) || [];
      // The loader says which item it started (newer loaders); otherwise the one copy at this version, preferring the page's app name.
      const tag = `ECH_VERSION = '${ECH_VERSION}'`, run = window.ECH_ITEM && items.find(x => num(x.Id) === num(window.ECH_ITEM.Id));
      const cands = items.filter(x => String(x.Payload || '').includes(tag)), nm = (new URLSearchParams(location.search).get('app') || 'Echelon').toLowerCase();
      const me = run || (cands.length === 1 ? cands[0] : cands.find(x => String(x.Title).toLowerCase() === nm));
      if (!me) throw new Error(cands.length > 1 ? `${cands.length} AppRegistry items hold this version, so Echelon will not guess which to replace. Update from the setup page, or remove the extra copies.` : 'Could not find the AppRegistry item this copy of Echelon runs from');
      if (!/id="ech(-start)?"/.test(String(me.Payload || ''))) throw new Error('That AppRegistry item does not look like Echelon, so it was left alone');
      const base = String(me.Title), partRe = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-Part-(\\d+)$`, 'i');
      const have = new Map(items.filter(x => partRe.test(x.Title)).map(x => [String(x.Title).toLowerCase(), x]));
      for (let i = 0; i < parts.length; i++) {
        step(`Saving piece ${i + 1} of ${parts.length}...`);
        const t = `${base}-Part-${i + 1}`, ex = have.get(t.toLowerCase());
        if (ex) await spUpdate('AppRegistry', ex.Id, { Payload: parts[i] }); else await spCreate('AppRegistry', { Title: t, Payload: parts[i] });
        saved++;
      }
      // Pieces from an older, longer version would only confuse a hand update later: empty them.
      for (const x of have.values()) { const n = +String(x.Title).match(partRe)[1]; if (n > parts.length && x.Payload) await spUpdate('AppRegistry', x.Id, { Payload: '' }); }
      step('Saving...'); if (String(me.Payload || '') !== starter) await spUpdate('AppRegistry', me.Id, { Payload: starter });
      const chk = items.find(x => x.Title === 'Echelon-Lists'); let note = '';
      const gd = items.find(x => x.Title === 'Echelon-Guide');
      if (gd) { try { const t = await get('echelon-guide.html'); if (/id="echg"/.test(t)) await spUpdate('AppRegistry', gd.Id, { Payload: t }); } catch (e) {} }
      if (chk) { try { const t = await get('echelon-lists.html'); if (/id="echl"/.test(t)) { await spUpdate('AppRegistry', chk.Id, { Payload: t }); note = ' The list checker was updated too.'; } } catch (e) { note = ' The list checker could not be updated; update it from the setup page.'; } }
      u.done = `Saved into AppRegistry (${me.Title} and ${parts.length} piece${parts.length === 1 ? '' : 's'}, ${base}-Part-1 to ${base}-Part-${parts.length}).${note} Open the list checker next, then reload.`; u.installing = '';
    } catch (e) { u.installing = ''; u.fail = `Update stopped: ${e.message}. ${saved ? `${saved} piece${saved === 1 ? ' was' : 's were'} saved and the Echelon item was not changed, so this version keeps running. Press Update now again.` : 'Nothing was changed.'}`; }
    render(); if (u.fail) toast(u.fail); // after render, which redraws the page and would take a toast with it
  };
  // The full guide is optional: its own AppRegistry item (Echelon-Guide). Help shows a button when it is there.
  const guideCheck = async () => { const j = await apiJ("web/lists/getbytitle('AppRegistry')/items?$select=Id&$filter=Title eq 'Echelon-Guide'&$top=1"); S.guideId = num((((j || {}).value || [])[0] || {}).Id); };
  const guideAdd = async (btn) => {
    try { btn.textContent = 'Downloading...'; const r = await fetch(updBase() + 'app/echelon-guide.html', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('download ' + r.status);
      const t = await r.text(); if (!/id="echg"/.test(t)) throw new Error('the download is not the guide');
      btn.textContent = 'Saving...'; if (S.guideId) await spUpdate('AppRegistry', S.guideId, { Payload: t }); else await spCreate('AppRegistry', { Title: 'Echelon-Guide', Payload: t });
      await guideCheck(); toast('The full guide is on this site. Help has a button for it.'); }
    catch (e) { toast(`Could not add the guide: ${e.message}. You can paste echelon-guide.html from the setup page into an AppRegistry item named Echelon-Guide.`); }
    render();
  };
  const guideCard = () => `<div class="card"><h3>Full guide</h3><div class="muted">An optional how-to guide for everyone, kept as its own AppRegistry item (Echelon-Guide). When it is there, Help shows Open the full guide.</div>
    <div class="row"><button type="button" class="btn" id="gd-add">${S.guideId ? 'Update the guide' : 'Add the guide'}</button>${S.guideId ? `<a href="${esc(appUrl('Echelon-Guide'))}" target="_blank" rel="noopener">Open it</a>` : ''}</div></div>`;
  /* Update by hand: everything a site owner needs open to paste a new version in themselves, for when Update now cannot reach the site
     or they would rather do it by hand. The code pages are plain text copies of the newest version, so Select all and Copy works. */
  /* Echelon comes in pieces (see PART_HEAD): the hand update lists each piece, then the starter, then the list checker. */
  const updParts = () => num(((S.upd || {}).j || {}).parts) || num((window.ECH_PARTS || {}).total);
  const UPD_HAND = () => { const n = updParts(), base = String((window.ECH_ITEM || {}).Title || 'Echelon');
    return [['upd-h-list', 'AppRegistry list', `${siteUrl}/Lists/AppRegistry/AllItems.aspx`, `Where the code is pasted. Make any ${base}-Part item that is missing (Title only), then paste each piece into its own Part item.`],
      ...(n ? Array.from({ length: n }, (_, i) => [`upd-h-part${i + 1}`, `Echelon piece ${i + 1} of ${n}`, updBase() + `download/echelon-part-${i + 1}.txt`, `Paste into the Payload of the item named ${base}-Part-${i + 1}.`])
        : [['upd-h-parts', 'Echelon pieces (setup page)', updBase() + 'setup.html#pieces', `Each piece goes into its own item: ${base}-Part-1, ${base}-Part-2 and so on.`]]),
      ['upd-h-app', 'Echelon starter (echelon.html)', updBase() + 'download/echelon.html.txt', `Paste into the Payload of the item named ${base}. It changes rarely, so this one is often the same already.`],
      ['upd-h-lists', 'List checker code (echelon-lists.html)', updBase() + 'download/echelon-lists.html.txt', 'Paste into the Payload of the item named Echelon-Lists.']]; };
  const updHand = () => `<details class="upd-hand" id="upd-hand"><summary>Update by hand</summary>
    <ol class="upd-hl">${UPD_HAND().map(([id, t, u, n]) => `<li><a id="${id}" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a> <span class="muted" style="font-size:12px">${esc(n)}</span></li>`).join('')}</ol>
    <div class="row"><button type="button" class="btn sm" id="upd-h-all">Open them all</button><span class="muted" style="font-size:12px">In each code tab, press Ctrl+A then Ctrl+C, and paste over the old code. Then open the list checker and reload Echelon; if a piece is missing or pasted wrong, Echelon says which. If your browser only opens one tab, allow pop-ups for this site or use the links.</span></div></details>`;
  const updCard = () => {
    const u = S.upd || {}, j = u.j, newer = j ? (j.changes || []).filter(c => verNewer(c.v, ECH_VERSION)) : [];
    const body = u.busy ? '<div class="muted">Checking...</div>'
      : u.err ? `<div class="focus" style="font-size:13px">Could not reach the Echelon site from this network (${esc(u.err)}). You can look on another device: <a href="${esc(updBase())}" target="_blank" rel="noopener">${esc(updBase())}</a></div>`
      : !j ? ''
      : !verNewer(j.version, ECH_VERSION) ? `<div class="chip c-green" id="upd-res">You have the newest version, ${esc(ECH_VERSION)}.</div>`
      : `<div class="focus" id="upd-res" style="font-size:13px"><b>${esc(j.version)} is out.</b> This site runs ${esc(ECH_VERSION)}, ${newer.length} update${newer.length === 1 ? '' : 's'} behind.</div>
        <div class="upd-list">${newer.map(c => `<div><b>${esc(c.v)}</b>${c.date ? ` <span class="muted">${esc(c.date)}</span>` : ''}<ul>${(c.items || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>
        ${u.done ? `<div class="focus" id="upd-done" style="font-size:13px"><b>Updated to ${esc(j.version)}.</b> ${esc(u.done)}</div>
        <div class="row"><a class="btn pri" href="${esc(appUrl('Echelon-Lists'))}#autofix" id="upd-lists">Open the list checker (adds new lists and columns by itself)</a><button type="button" class="btn" id="upd-reload">Reload Echelon</button></div>`
        : `${u.fail ? `<div class="focus" id="upd-fail" role="alert" style="font-size:13px">${esc(u.fail)}</div>` : ''}<div class="muted">Update now saves the new version into AppRegistry for everyone (SharePoint keeps the old one in the item's version history), then the list checker adds any new lists and columns. Or do it by hand from the setup page.</div>
        <div class="row"><button type="button" class="btn pri" id="upd-install" ${u.installing ? 'disabled' : ''}>${u.installing ? esc(u.installing) : `Update now to ${esc(j.version)}`}</button><a class="btn" href="${esc(updBase() + 'setup.html')}" target="_blank" rel="noopener">Open the setup page</a></div>`}`;
    return `<div class="card" id="upd-card"><div class="ch"><h3>Updates</h3><button type="button" class="btn sm" id="upd-go" ${u.busy ? 'disabled' : ''}>Check for updates</button></div>
      <div class="muted">Running Echelon ${esc(ECH_VERSION)}${window.ECH_PARTS ? `, kept in ${num(window.ECH_PARTS.total)} piece${num(window.ECH_PARTS.total) === 1 ? '' : 's'} (SharePoint holds about 1 MB in one item)` : ''}. Checking asks the public Echelon site which version is newest and lists what changed. No Echelon data is sent.</div>${body}
      ${updHand()}
      <details class="upd-base" ${orgCfg().updBase ? 'open' : ''}><summary>Update address${orgCfg().updBase ? ' (changed)' : ''}</summary>
        <div class="muted" style="font-size:12px">If your network blocks the Echelon site, put the address your browser uses to reach it, for example through a web filter: https://safe.menlosecurity.com/${UPD_DEF}. It has to end with ${UPD_DEF}.</div>
        ${updOff() ? `<div class="focus" id="upd-off" style="font-size:13px">The saved address does not lead to the Echelon site, so it is not used. Updates come from ${UPD_DEF}.</div>` : ''}
        <div class="row"><input id="upd-base" class="inp" style="flex:1;min-width:240px" value="${esc(orgCfg().updBase || '')}" placeholder="${UPD_DEF}" aria-label="Update address" /><button type="button" class="btn sm" id="upd-base-save">Save</button>${orgCfg().updBase ? '<button type="button" class="btn sm" id="upd-base-reset">Use the normal address</button>' : ''}</div></details></div>`;
  };

  // First setup, in order, with a tick on each step that is done. It folds away once all four are done.
  const setupCard = (miss) => { const r = accEff(S.acc), accDone = !!r && !r.loading && !r.err && accIssues() === 0;
    const steps = [[!miss.length, 'Check the lists', 'Adds any missing lists and columns.', `<a class="btn sm" href="${esc(appUrl('Echelon-Lists'))}">Open the list checker</a>`],
      [S.members.length > 1, 'Add your people', 'Import the roster or add people and teams.', '<button type="button" class="btn sm" data-act="gotoImport">Import the roster</button>'],
      [accDone, 'Set up access', 'Make sure everyone on the roster can open Echelon.', '<button type="button" class="btn sm" data-jump="acc-card">Go to Who can open Echelon</button>'],
      [adminsLive().length > 0, 'Pick admins', 'Choose who runs Echelon, besides site owners.', '<button type="button" class="btn sm" data-jump="adm-card">Go to Echelon admins</button>']];
    const left = steps.filter(s => !s[0]).length;
    return `<details class="card" id="setup-card"${left ? ' open' : ''}><summary><b>Get set up</b> <span class="muted">${left ? `${4 - left} of 4 done` : 'All 4 steps done'}</span></summary>
      <ol class="setup-l">${steps.map(([ok, t, d, b]) => `<li class="${ok ? 'done' : ''}"><span class="chip ${ok ? 't-grn' : ''}">${ok ? 'Done' : 'To do'}</span> <b>${t}</b> <span class="muted">${d}</span> ${ok ? '' : b}</li>`).join('')}</ol></details>`; };
  const renderAdmin = () => {
    const miss = adminChecks(), site = siteUrl;
    if (!S.acc) { S.acc = { loading: true }; setTimeout(accRun, 0); }
    return `<div class="ch"><div><h2 style="font-size:21px">Settings</h2><div class="muted">${adminsLive().length ? 'Only the Echelon admins below see this tab.' : 'Site owners are Echelon admins until you pick who is, under Echelon admins.'} Maintenance tools live here. Running Echelon ${ECH_VERSION}.</div></div></div>
    ${setupCard(miss)}
    <div class="cols2">
      <div class="stk">
        <div class="card"><h3>Lists and columns</h3>
          ${miss.length ? `<div class="focus" style="font-size:13px">Missing columns: ${miss.map(esc).join(', ')}. Open the list checker and press Add what's missing.</div>` : '<div class="muted">Everything this version needs looks present. Run the checker after pasting a new version.</div>'}
          <div class="row"><a class="btn pri" href="${esc(appUrl('Echelon-Lists'))}" id="ad-lists">Open the list checker</a><span class="muted">Adds missing lists and columns. Never deletes anything.</span></div>
        </div>
        ${accCard()}
        ${archCard()}
        <div class="card"><h3>Backup</h3>
          <div class="muted">Every Echelon list as one JSON file, or tasks as a CSV for Excel. The file can hold CUI: keep it on DAF365 (your OneDrive or this site), not on a personal device.</div>
          <div class="row"><button type="button" id="bk-json" class="btn pri">Download backup (JSON)</button><button type="button" id="bk-csv" class="btn">Download tasks (CSV)</button></div>
        </div>
      </div>
      <div class="stk">
        ${adminsCard()}
        <div class="card" id="recall-link"><h3>Official recall roster</h3><div class="muted">Keep personal phone numbers and home addresses in your unit's approved recall roster, not in Echelon: anyone on the roster can open the Ech_ lists in SharePoint, and Echelon's backups and exports copy them. Put its address here and Recall shows an Open official recall roster button.</div>
          <div class="row"><input id="rl-url" class="inp" style="flex:1;min-width:240px" value="${esc(orgCfg().recallUrl || '')}" placeholder="https://..." aria-label="Recall roster address" /><button type="button" class="btn sm" id="rl-save">Save</button></div></div>
        ${snowCard()}
        ${aiAdmCard()}
        ${aiRelayCard()}
        ${ckAdmCard()}
        ${accRegCard()}
        ${updCard()}${guideCard()}${FEEDBACK_ON ? usageCard() : ''}${rankCard()}${renderOrgSettings()}
        ${S.admin ? `        <div class="card"><h3>Test mode</h3>
          <div class="muted">Only for you, in this browser. View the app as a role or a person, edit or remove any task, and delete people.</div>
          <div><button type="button" class="btn ${ui.test ? 'pri' : ''}" id="ad-test">${ui.test ? 'Turn test mode off' : 'Turn test mode on'}</button></div>
        </div>` : ''}
        <div class="card"><h3>SharePoint shortcuts</h3>
          <div class="stk" style="gap:6px">
            <a href="${esc(site)}/_layouts/15/viewlsts.aspx" target="_blank" rel="noopener">Site contents (all lists)</a>
            <a href="${esc(site)}/_layouts/15/user.aspx" target="_blank" rel="noopener">Site permissions and groups</a>
            <a href="${esc(site)}/_layouts/15/RecycleBin.aspx" target="_blank" rel="noopener">Recycle bin (restore deleted items)</a>
            <a href="${esc(site)}/Lists/AppRegistry" target="_blank" rel="noopener">AppRegistry (where the app code is pasted)</a>
            <a href="${esc(appUrl(''))}" >List every AppRegistry item</a>
          </div>
        </div>
      </div>
    </div>`;
  };

  /* ServiceNow ticket links. Echelon cannot call ServiceNow itself (the instance would have to allow this site and give it a key),
     so it links ticket numbers in a task's title or details to the instance an admin sets here. */
  const SNOW_RE = /\b(?:INC|RITM|REQ|SCTASK|TASK|CHG|PRB)\d{7,10}\b/g;
  const snowUrl = () => { const v = String(orgCfg().snow || '').trim().replace(/\/+$/, ''); return /^https:\/\/[^\s/?#]+$/i.test(v) ? v : ''; };
  const snowRow = (t) => { const base = snowUrl(); if (!base || !t) return '';
    const nums = [...new Set(`${t.Title || ''} ${t.Details || ''}`.toUpperCase().match(SNOW_RE) || [])].slice(0, 8); if (!nums.length) return '';
    return `<div class="row md-read" style="font-size:13px"><span class="muted">ServiceNow:</span>${nums.map(n => `<a href="${esc(`${base}/text_search_exact_match.do?sysparm_search=${encodeURIComponent(n)}`)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`).join(' ')}</div>`; };
  const snowCard = () => `<div class="card" id="snow-card"><h3>ServiceNow ticket links</h3><div class="muted">Your ServiceNow address, for example https://yourinstance.servicenowservices.com. Ticket numbers (INC, RITM, REQ, SCTASK, TASK, CHG, PRB) in a task's title or details then open the ticket. Echelon does not read or change tickets: that would need your ServiceNow admins to allow this site.</div>
      ${orgCfgOk() ? `<div class="row"><input id="snow-url" class="inp" style="flex:1;min-width:240px" value="${esc(orgCfg().snow || '')}" placeholder="https://..." aria-label="ServiceNow address" /><button type="button" class="btn sm" id="snow-save">Save</button></div>` : '<div class="muted">Add the Config column on Ech_Settings with the list checker first.</div>'}</div>`;
  // Ask AI: the one GenAI address people on this site may use. Empty lets each person pick their own, as before.
  const aiAdmCard = () => `<div class="card" id="aiadm-card"><h3>Ask AI address</h3><div class="muted">The GenAI everyone on this site may use with Ask AI, for example your approved one. When set, Ask AI only sends to this address. Leave it empty to let each person type their own. Each person still uses their own key, kept in their browser.${aiRelay() ? ' The GenAI.mil relay below is on, so Ask AI does not use this address now.' : ''}</div>
      ${orgCfgOk() ? `<div class="row"><input id="aiadm-url" class="inp" style="flex:1;min-width:240px" value="${esc(orgCfg().aiUrl || '')}" placeholder="https://your-genai/api/v1" aria-label="Ask AI address" /><button type="button" class="btn sm" id="aiadm-save">Save</button></div>` : '<div class="muted">Add the Config column on Ech_Settings with the list checker first.</div>'}</div>`;
  // Who sees the Admin tab and admin tools. Leaving it empty keeps the old rule (every site owner).
  // Site owners can always change the Echelon Admins group; people in it can when the group lets members change it (Echelon sets that up).
  const agrpCanEdit = () => !!S.admin || !!(S.agrp && S.agrp.me && S.agrp.allowEdit);
  const agrpCard = () => {
    const g = S.agrp, low = (e) => String(e || '').toLowerCase().trim(), can = agrpCanEdit();
    const inG = (m) => g.users.some(u => low(u.Email) === low(m.Email) || low(u.LoginName).endsWith('|' + low(m.Email)));
    const opts = S.members.filter(m => /@/.test(m.Email || '') && !inG(m)).sort(byLast);
    const who = (u) => { const m = (S.allMembers || []).find(x => low(x.Email) === low(u.Email)); return m ? m.Title : u.Title || u.Email; };
    return `<div class="card" id="adm-card"><h3>Echelon admins</h3>
      <div class="muted">Echelon admins are the people in the <b>${ADMIN_GROUP}</b> SharePoint group. Owning the site or the Team does not make someone an Echelon admin. ${g.hidden ? 'This group hides who is in it.' : g.users.length ? 'Only these people see the Admin tab and the admin tools in their menu.' : 'Nobody is in the group yet, so every site owner is an Echelon admin until you add someone.'} Only site owners${g.allowEdit ? ' and people in the group' : ''} can change who is in it.</div>
      ${g.users.map(u => `<div class="row"><span class="grow"><b>${esc(who(u))}</b> <span class="muted">${esc(u.Email || '')}</span></span>${can ? `<button type="button" class="lnk" data-agdel="${esc(u.LoginName || '')}" data-agmail="${esc(low(u.Email))}">Remove</button>` : ''}</div>`).join('')}
      ${g.hidden && S.admin ? '<div class="row"><button type="button" class="btn sm" id="agrp-show">Let everyone see who is in it</button></div>' : ''}
      ${can ? `<div class="row"><select id="agrp-pick" class="sel" style="flex:1;min-width:200px" aria-label="Add an Echelon admin"><option value="">Add someone on the roster...</option>${opts.map(m => `<option value="${esc(low(m.Email))}">${esc(m.Title)}</option>`).join('')}</select><button type="button" class="btn" id="agrp-add">Add</button></div>` : ''}</div>`;
  };
  const adminsCard = () => {
    if (S.agrp && S.agrp.exists) return agrpCard();
    const mk = S.admin ? `<div class="focus" style="font-size:13px"><span>Make Echelon admins their own SharePoint group, ${ADMIN_GROUP}. Owning the site or the Team then no longer makes someone an admin, and only site owners and admins can change who is one.</span><button type="button" class="btn sm" id="agrp-make">Set up the ${ADMIN_GROUP} group</button></div>` : '';
    const l = adminList(), live = adminsLive(), low = (e) => String(e || '').toLowerCase().trim();
    const who = (e) => { const m = (S.allMembers || []).find(x => low(x.Email) === e); return m ? m.Title : e; };
    const opts = S.members.filter(m => low(m.Email) && !l.includes(low(m.Email))).sort(byLast);
    if (!orgCfgOk()) return `<div class="card" id="adm-card"><h3>Echelon admins</h3><div class="muted">Every site owner is an Echelon admin. To pick who is, add the Config column on Ech_Settings with the list checker first.</div>${mk}</div>`;
    return `<div class="card" id="adm-card"><h3>Echelon admins</h3>
      <div class="muted">${live.length ? 'Only these people see the Admin tab and the admin tools in their menu.' : l.length ? 'None of the admins below is on the roster any more, so every site owner is an admin until you add someone who is.' : 'Nobody is picked yet, so every site owner is an Echelon admin. Pick who should be, starting with yourself.'} This only changes Echelon: site owners still manage SharePoint itself.</div>
      ${l.length ? `<div class="muted" id="adm-lock" style="font-size:12px">Site settings (${ACC_ADMIN.join(', ')}) can only be saved by site owners and the ${ADMIN_GROUP} group once Fix access has run. A picked admin who does not own the site needs to be in the ${ADMIN_GROUP} group to save them.</div>` : ''}
      ${mk}
      ${l.map(e => `<div class="row"><span class="grow"><b>${esc(who(e))}</b> <span class="muted">${esc(e)}</span></span><button type="button" class="lnk" data-admdel="${esc(e)}">Remove</button></div>`).join('')}
      ${l.length ? '' : '<div class="row"><button type="button" class="btn pri" id="adm-me">Make it just me</button></div>'}
      <div class="row"><select id="adm-pick" class="sel" style="flex:1;min-width:200px" aria-label="Add an Echelon admin"><option value="">Add someone on the roster...</option>${opts.map(m => `<option value="${esc(low(m.Email))}">${esc(m.Title)}</option>`).join('')}</select><button type="button" class="btn" id="adm-add">Add</button></div></div>`;
  };
  const fbUrl = () => { const u = String(orgCfg().feedback || '').trim(); return /^(https:\/\/|mailto:)/i.test(u) ? u : ''; };
  const renderOrgSettings = () => {
    const dcapCol = !S.settings || hasCol([S.settings], 'DefaultCapacity');
    return `<div class="card"><h3>Feedback button</h3>
      <div class="muted">A link to a form, list or mailbox for feedback. When set, everyone sees Send a suggestion at the bottom of every page and in Help.</div>
      ${orgCfgOk() ? `<div class="row"><input id="org-fb" class="inp" style="flex:1;min-width:220px" placeholder="https://... or mailto:..." value="${esc(orgCfg().feedback || '')}" aria-label="Feedback link" /><button type="button" id="org-fb-save" class="btn pri">Save</button></div>` : '<div class="muted">Add the Config column on Ech_Settings with the list checker first.</div>'}
    </div>
    <div class="card"><h3>Default weekly capacity</h3>
      <div class="muted">Effort points one person can carry in a week. Used for anyone without their own number.</div>
      ${dcapCol ? `<div class="row"><input id="org-dcap" class="inp" type="number" min="1" max="99" style="width:100px" value="${defaultCap()}" aria-label="Default capacity" /><button type="button" id="org-dcap-save" class="btn pri">Save</button></div>` : '<div class="focus" style="font-size:13px">The DefaultCapacity column is missing from Ech_Settings. Add it with the list checker. Until then the default is ' + CAP_LIMIT + '.</div>'}
    </div>`;
  };
  /* Person editor (pop-up from the People board) */
  const renderPersonModal = () => {
    const m = S.allMembers.find(x => num(x.Id) === num(S.modal.id)); if (!m) return '';
    const live = activeAssignments(), hats = live.filter(a => num(a.MemberId) === num(m.Id));
    const wl = workload(), p = wl.people.find(x => num(x.m.Id) === num(m.Id));
    const capCol = hasCol(S.allMembers, 'Capacity'), depCol = hasCol(S.allMembers, 'DepartedOn');
    const open = S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && num(t.OwnerMemberId) === num(m.Id) && !num(t.AssignedSeatId));
    const heirs = S.members.filter(x => num(x.Id) !== num(m.Id)).sort(byRank);
    const lead = S.members.find(x => num(x.Id) !== num(m.Id) && leadUnitsOf(x).includes(num(m.UnitId))) || S.members.find(x => num(x.Id) !== num(m.Id) && roleOf(x) !== 'Member');
    const canDel = testOn();
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Edit person">
      <div class="ch"><h3>${esc(m.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="fg">
        <div class="f"><label for="pm-name">Rank and name</label><div class="row" style="flex-wrap:nowrap"><input id="pm-name" class="inp" value="${esc(m.Title)}" /><button type="button" class="btn sm" id="pm-gal" title="Look this person up in the GAL by email">GAL</button></div></div>
        <div class="f"><label for="pm-email">DAF365 email</label><input id="pm-email" class="inp" type="email" value="${esc(m.Email || '')}" /></div>
        <div class="f"><label for="pm-unit">Team</label><select id="pm-unit" class="sel">${isIncoming(m) && !orgScope() ? `<option value="0" ${num(m.UnitId) ? '' : 'selected'}>Incoming, not placed yet</option>` : ''}${unitOptsFor(m.UnitId)}</select></div>
        <div class="f"><label>Role</label><div style="padding-top:6px"><span class="chip t-blue">${roleOf(m) === 'Member' ? 'Member' : roleOf(m) === 'NCOIC' ? 'Leads several teams' : 'Team lead'}</span> <span class="muted" style="font-size:12px">Set by leading a team</span></div></div>
        <div class="f"><label for="pm-cap">Weekly pts</label><input id="pm-cap" class="inp" type="number" min="1" max="99" value="${esc(num(m.Capacity) || '')}" placeholder="${defaultCap()} (default)" ${capCol ? '' : 'disabled title="Add the Capacity column with Echelon-Lists"'} /></div>
        ${PFIELDS.filter(([c]) => ['ArrivalDate', 'DEROS'].includes(c) || hasCol(S.allMembers, c)).map(([c, lbl, k]) => `<div class="f"><label for="pm-${c}">${esc(lbl)}</label><input id="pm-${c}" class="inp" ${k === 'd' ? 'type="date"' : 'maxlength="100"'} value="${esc(k === 'd' ? String(m[c] || '').slice(0, 10) : m[c] || '')}" /></div>`).join('')}
        <div class="f"><label for="pm-type">Type</label><select id="pm-type" class="sel" ${hasCol(S.allMembers, 'MemberType') ? '' : 'disabled title="Add the MemberType column with Echelon-Lists"'}><option value="">From the name (${esc(typeOf(Object.assign({}, m, { MemberType: '' })))})</option>${TYPES.map(t => `<option ${m.MemberType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="f"><label for="pm-seat">Make them lead of</label><select id="pm-seat" class="sel"><option value="0">(No change)</option>${S.units.slice().sort(byTitle).map(u => `<option value="u${u.Id}">${esc(u.Title)}</option>`).join('')}${S.positions.filter(s => !yes(s.IsLead) && !hats.some(a => num(a.PositionId) === num(s.Id) && a.AssignType === 'Primary')).map(s => `<option value="${s.Id}">Duty position: ${esc(s.Title)}</option>`).join('')}</select></div>
      </div>
      ${hasCol(S.allMembers, 'OtherInfo') ? `<div class="f"><label for="pm-other">Other info (one per line, Label: value)</label><textarea id="pm-other" style="height:${Object.keys(otherOf(m)).length ? 90 : 50}px" placeholder="Security clearance: Secret">${esc(Object.entries(otherOf(m)).map(([k, v]) => `${k}: ${v}`).join('\n'))}</textarea><div class="muted" style="font-size:12px">Roster imports add to this. Work information only: no phone numbers, addresses, medical or family details.</div></div>` : ''}
      <div id="pm-galnote" class="muted" style="font-size:12px"></div>
      <div class="row">${hats.map(a => `<span class="chip ${a.AssignType === 'Primary' ? 't-blue' : 't-amb'}">${esc(a.PositionName)} (${esc(a.AssignType)})</span>`).join('') || '<span class="muted">Not leading a team.</span>'}</div>
      ${p ? `<div class="lr"><span>Workload</span>${bar(p.util, p.band.color)}<span>${p.pts}/${p.cap} points <span class="chip ${p.band.cls}">${p.band.label}</span></span></div>` : ''}
      <div class="row"><button type="button" class="btn pri" id="pm-save" data-id="${m.Id}">Save</button>${canProfile(m) ? `<button type="button" class="btn" data-act="prof" data-id="${m.Id}">Profile and notes</button>` : ''}${canMove(m) && !m.DepartedOn ? `<button type="button" class="btn" data-act="moveP" data-id="${m.Id}">Move to another team</button>` : ''}${(depCol || canDel) && !m.DepartedOn ? `<button type="button" class="btn" id="pm-leave">${depCol ? 'Mark departed (PCS, separation)' : ''}${depCol && canDel ? ' or delete' : canDel ? 'Delete person' : ''}</button>` : ''}</div>
      ${(depCol || canDel) && !m.DepartedOn ? `<div id="pm-leave-box" class="card" style="display:none;background:var(--soft)">
        <div>${depCol ? `Departed: ${esc(m.Title)} drops off the roster and out of every picker. Their positions end today. History stays.` : ''}${canDel ? ' <b>Delete (test mode):</b> also removes them from the roster list (it goes to the site recycle bin).' : ''}</div>
        <div class="f"><label for="pm-heir">Give their ${open.length} open task${open.length === 1 ? '' : 's'} to</label><select id="pm-heir" class="sel">${heirs.map(x => `<option value="${x.Id}" ${lead && num(lead.Id) === num(x.Id) ? 'selected' : ''}>${esc(x.Title)}</option>`).join('')}</select></div>
        <div class="row">${depCol ? `<button type="button" class="btn pri" id="pm-leave-go" data-id="${m.Id}">Confirm departure</button>` : ''}${canDel ? `<button type="button" class="btn" id="pm-del-go" data-id="${m.Id}">Delete person</button>` : ''}</div>
      </div>` : ''}
    </div></div>`;
  };

