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
      { key: 'absences', label: 'Calendar entries that ended', rows: (S.absences || []).filter(x => String(x.EndDate || x.StartDate || '9').slice(0, 10) < cut), month: x => String(x.StartDate || '').slice(0, 7), unit: x => num((S.allMembers.find(m => num(m.Id) === num(x.MemberId)) || {}).UnitId), kind: x => x.Kind || 'Other' }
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
      <div class="row"><button type="button" class="btn" id="ar-dl" ${n ? '' : 'disabled'}>1. Download them (JSON)</button><button type="button" class="btn pri" id="ar-go" ${n && S.archSaved === pl.cut + ':' + n ? '' : 'disabled'}>2. Archive ${n.toLocaleString()} records</button></div>
      ${n && S.archSaved !== pl.cut + ':' + n ? '<div class="muted" style="font-size:12px">Download first. Archive turns on after the file is saved.</div>' : ''}
    </div>`;
  };
  const archSummary = (set) => {
    const g = {};
    set.rows.forEach(r => { const k = set.month(r) + '|' + set.unit(r); const o = g[k] = g[k] || {}; const kd = set.kind(r) || 'Other'; o[kd] = (o[kd] || 0) + 1; });
    return Object.entries(g).map(([k, o]) => { const [period, unit] = k.split('|'); return { period, unit: num(unit), count: Object.values(o).reduce((a, b) => a + b, 0), by: o }; });
  };

  const renderAdmin = () => {
    const miss = adminChecks(), site = siteUrl;
    return `<div class="ch"><div><h2 style="font-size:21px">Admin</h2><div class="muted">Site owners are Echelon admins. Maintenance tools live here. Running Echelon ${ECH_VERSION}.</div></div></div>
    <div class="cols2">
      <div class="stk">
        <div class="card"><h3>Lists and columns</h3>
          ${miss.length ? `<div class="focus" style="font-size:13px">Missing columns: ${miss.map(esc).join(', ')}. Open the list checker and press Add what's missing.</div>` : '<div class="muted">Everything this version needs looks present. Run the checker after pasting a new version.</div>'}
          <div class="row"><a class="btn pri" href="${esc(appUrl('Echelon-Lists'))}" id="ad-lists">Open the list checker</a><span class="muted">Adds missing lists and columns. Never deletes anything.</span></div>
        </div>
        <div class="card"><h3>Permissions and site access</h3>
          <div class="muted">The list checker's Permissions section sets up the <b>${ACCESS_GROUP}</b> group: read the site, edit only the Echelon lists, and keeps profile notes private to whoever wrote them.</div>
          <div class="row"><a class="btn" href="${esc(appUrl('Echelon-Lists'))}">Set up permissions</a><button type="button" id="ac-sync" class="btn">Give everyone on the roster access</button></div>
          <span id="ac-note" class="muted">${S.accessNote ? esc(S.accessNote) : ''}</span>
        </div>
        ${archCard()}
        <div class="card"><h3>Backup</h3>
          <div class="muted">Every Echelon list as one JSON file, or tasks as a CSV for Excel. The file can hold CUI: keep it on DAF365 (your OneDrive or this site), not on a personal device.</div>
          <div class="row"><button type="button" id="bk-json" class="btn pri">Download backup (JSON)</button><button type="button" id="bk-csv" class="btn">Download tasks (CSV)</button></div>
        </div>
      </div>
      <div class="stk">
        ${FEEDBACK_ON ? usageCard() : ''}${rankCard()}${renderOrgSettings()}
        <div class="card"><h3>Test mode</h3>
          <div class="muted">Only for you, in this browser. View the app as a role or a person, edit or remove any task, and delete people.</div>
          <div><button type="button" class="btn ${ui.test ? 'pri' : ''}" id="ad-test">${ui.test ? 'Turn test mode off' : 'Turn test mode on'}</button></div>
        </div>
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

  const renderOrgSettings = () => {
    const dcapCol = !S.settings || hasCol([S.settings], 'DefaultCapacity');
    return `<div class="card"><h3>Default weekly capacity</h3>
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
        <div class="f"><label for="pm-unit">Team</label><select id="pm-unit" class="sel">${unitOptsFor(m.UnitId)}</select></div>
        <div class="f"><label>Role</label><div style="padding-top:6px"><span class="chip t-blue">${roleOf(m) === 'Member' ? 'Member' : roleOf(m) === 'NCOIC' ? 'Leads several teams' : 'Team lead'}</span> <span class="muted" style="font-size:12px">Set by leading a team</span></div></div>
        <div class="f"><label for="pm-cap">Weekly pts</label><input id="pm-cap" class="inp" type="number" min="1" max="99" value="${esc(num(m.Capacity) || '')}" placeholder="${defaultCap()} (default)" ${capCol ? '' : 'disabled title="Add the Capacity column with Echelon-Lists"'} /></div>
        <div class="f"><label for="pm-arr">Arrived (or arriving)</label><input id="pm-arr" class="inp" type="date" value="${esc(String(m.ArrivalDate || '').slice(0, 10))}" /></div>
        <div class="f"><label for="pm-deros">DEROS / leaving</label><input id="pm-deros" class="inp" type="date" value="${esc(String(m.DEROS || '').slice(0, 10))}" /></div>
        <div class="f"><label for="pm-seat">Make them lead of</label><select id="pm-seat" class="sel"><option value="0">(No change)</option>${S.units.slice().sort(byTitle).map(u => `<option value="u${u.Id}">${esc(u.Title)}</option>`).join('')}${S.positions.filter(s => !yes(s.IsLead) && !hats.some(a => num(a.PositionId) === num(s.Id) && a.AssignType === 'Primary')).map(s => `<option value="${s.Id}">Duty position: ${esc(s.Title)}</option>`).join('')}</select></div>
      </div>
      <div id="pm-galnote" class="muted" style="font-size:12px"></div>
      <div class="row">${hats.map(a => `<span class="chip ${a.AssignType === 'Primary' ? 't-blue' : 't-amb'}">${esc(a.PositionName)} (${esc(a.AssignType)})</span>`).join('') || '<span class="muted">Not leading a team.</span>'}</div>
      ${p ? `<div class="lr"><span>Workload</span>${bar(p.util, p.band.color)}<span>${p.pts}/${p.cap} pts <span class="chip ${p.band.cls}">${p.band.label}</span></span></div>` : ''}
      <div class="row"><button type="button" class="btn pri" id="pm-save" data-id="${m.Id}">Save</button>${canProfile(m) ? `<button type="button" class="btn" data-act="prof" data-id="${m.Id}">Profile and notes</button>` : ''}${canMove(m) && !m.DepartedOn ? `<button type="button" class="btn" data-act="moveP" data-id="${m.Id}">Move to another team</button>` : ''}${(depCol || canDel) && !m.DepartedOn ? `<button type="button" class="btn" id="pm-leave">${depCol ? 'Mark departed (PCS, separation)' : ''}${depCol && canDel ? ' or delete' : canDel ? 'Delete person' : ''}</button>` : ''}</div>
      ${(depCol || canDel) && !m.DepartedOn ? `<div id="pm-leave-box" class="card" style="display:none;background:var(--soft)">
        <div>${depCol ? `Departed: ${esc(m.Title)} drops off the roster and out of every picker. Their positions end today. History stays.` : ''}${canDel ? ' <b>Delete (test mode):</b> also removes them from the roster list (it goes to the site recycle bin).' : ''}</div>
        <div class="f"><label for="pm-heir">Give their ${open.length} open task${open.length === 1 ? '' : 's'} to</label><select id="pm-heir" class="sel">${heirs.map(x => `<option value="${x.Id}" ${lead && num(lead.Id) === num(x.Id) ? 'selected' : ''}>${esc(x.Title)}</option>`).join('')}</select></div>
        <div class="row">${depCol ? `<button type="button" class="btn pri" id="pm-leave-go" data-id="${m.Id}">Confirm departure</button>` : ''}${canDel ? `<button type="button" class="btn" id="pm-del-go" data-id="${m.Id}">Delete person</button>` : ''}</div>
      </div>` : ''}
    </div></div>`;
  };

