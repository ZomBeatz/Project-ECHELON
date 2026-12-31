  /* ===== Render Shell ===== */
  // Tabs that hold pages along their top: Team (leads) and Setup (when you have both Work center and Admin).
  // Admin shows how many access problems the last check found (Admin > Who can open Echelon).
  const accBadge = () => { const n = isAdmin() ? accIssues() : 0; return n ? ` <span class="nbadge" title="Access problems">${n}</span>` : ''; };
  const setupSubs = () => canOrg() && adminView() ? [['org', 'Org chart'], ['admin', 'Settings' + accBadge()]] : [];
  const tabGroups = () => ({ status: statusSubs(), setup: setupSubs() });
  const groupOf = (v) => { const g = tabGroups(); return Object.keys(g).find(k => g[k].some(([x]) => x === v)) || ''; };
  const lastSub = () => (S.lastSub = S.lastSub || {});
  const initials = (name) => String(name || '').replace(/^(Brig Gen|Maj Gen|Lt Gen|Lt Col|2d Lt|1st Lt|CMSgt|SMSgt|MSgt|TSgt|SSgt|SrA|A1C|Amn|AB|Capt|Maj|Col|Gen|CIV|CTR)\s+/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  const workerView = () => !!S.me && !S.me._boot && !isLead() && !acctTaker() && !adminView() && !canOrg() && !testOn();
  // Pages a worker opens from their menu instead of the top bar.
  const menuViews = () => workerView() ? [['team', 'My team'], ...(navFor().some(([k]) => k === 'groups') || !featOn('groups') ? [] : [['groups', 'Groups']])] : [];
  const navFor = () => {
    const nn = S.view === 'queue' ? 0 : newsItems().length, n = [['queue', nn ? `My dashboard <span class="nbadge nb-calm" title="New for you">${nn}</span>` : 'My dashboard']];
    // Workers (nobody under them, no roll call to take, no admin or setup work) get only what they need to get working.
    // Their team page and Groups move to their menu; Groups stays on top while they are in a group or have an invite.
    const worker = workerView();
    if (teamPanel()) n.push(['status', 'Team']); else if (!worker) n.push(['team', 'Team']);
    n.push(['schedule', 'Calendar']);
    { const r = grpRequests().length; if (featOn('groups') && (!worker || r || myGroups().length)) n.push(['groups', r ? `Groups <span class="nbadge">${r}</span>` : 'Groups']); }
    if ((isLead() || acctTaker()) && featOn('acct')) { const a = acctAlerts().reduce((k, x) => k + x.who.length, 0); n.push(['acct', a ? `Accountability <span class="nbadge" title="Not accounted for yet: not marked, or marked Not here">${a}</span>` : 'Accountability']); }
    n.push(['log', 'My log']);
    if (fbOn() || isAdmin()) { const k = fbNew(); n.push(['feedback', k ? `Suggestions <span class="nbadge">${k}</span>` : 'Suggestions']); }
    if (setupSubs().length) n.push(['setup', 'Admin' + accBadge()]); else if (canOrg()) n.push(['org', 'Org chart']); else if (adminView()) n.push(['admin', 'Admin' + accBadge()]);
    return n;
  };

  const render = () => {
    const pre = a11yBefore();
    S._gi = null;
    if (S.view !== 'log') S.logShowHid = false; // Show hidden on My log lasts only while you are on it
    const nav = navFor();
    const grp = groupOf(S.view), subOk = !!grp && nav.some(([k]) => k === grp);
    if (!subOk && !nav.some(([k]) => k === S.view) && !menuViews().some(([k]) => k === S.view) && !(S.view === 'new' && isLead())) S.view = 'queue';
    const body = S.q.trim() ? renderSearch() : { snapshot: renderSnapshot, records: renderRecords, feedback: renderFeedback, groups: renderGroups, schedule: renderSchedule, acct: renderAcct, admin: renderAdmin, queue: renderQueue, delegate: renderDelegate, team: renderTeam, overview: renderOverview, workload: renderWorkload, war: renderWar, new: renderNew, board: renderBoard, coverage: renderCoverage, manpower: renderManpower, org: renderOrg, log: renderLog }[S.view]();
    const hats = myAssignments();
    const hatSel = hats.length > 1 ? `<select id="ech-hat" class="e-hat" aria-label="Switch hat"><option value="all" ${S.hat==='all'?'selected':''}>All hats (${hats.length})</option>${hats.map(a => `<option value="${a.PositionId}" ${String(S.hat)===String(a.PositionId)?'selected':''}>${esc(a.PositionName)}</option>`).join('')}</select>` : '';
    const testing = testOn();
    const testSel = testing ? `<select id="ech-test" class="e-hat" aria-label="Test mode: view as role or person"><option value="" ${!S.testRole?'selected':''}>Test: me</option><optgroup label="View as a role">${['Member', 'Supervisor', 'NCOIC'].map(r => `<option ${S.testRole===r?'selected':''}>${r}</option>`).join('')}</optgroup><optgroup label="View as a person">${S.members.filter(m => num(m.Id) !== num(S.realMe && S.realMe.Id)).sort(byRank).map(m => `<option value="p:${m.Id}" ${S.testRole===('p:'+m.Id)?'selected':''}>${esc(m.Title)}</option>`).join('')}</optgroup></select>` : '';
    const viewing = testPerson() ? `Viewing as ${esc(S.me.Title)} (${esc(roleName(S.me, S.hat))}). Your changes are logged as you. ` : S.testRole ? `Viewing as ${esc(S.testRole)}. ` : '';
    const testBar = testing ? `<div class="focus" style="border-radius:0;justify-content:center;font-size:13px;"><strong>TEST MODE</strong><span>${viewing}Only you see this. Anything you save still goes to the real lists. You can edit or remove any task and delete people. Turn it off with Exit test.</span></div>` : '';
    // Test mode is turned on from the Admin tab. The header only shows a way out while it is on.
    const testBtn = isAdmin() && ui.test ? `<button type="button" id="ech-testbtn" aria-pressed="true" title="Turn test mode off">Exit test</button>` : '';

    applyUi(); applyPrefs();
    root.innerHTML = `
      <button type="button" class="skip" id="ech-skip">Skip to main content</button>
      <div class="e-head${S.stuck ? ' stuck' : ''}" style="display:block !important;visibility:visible !important;opacity:1 !important;position:sticky !important;top:0 !important">
      <div class="e-ban" style="${BAN_GUARD}">UNCLASSIFIED // CUI WHERE MARKED<span class="ban-x">. DO NOT ENTER CLASSIFIED INFORMATION OR PHI</span></div>
      <header class="e-top">
        <div class="e-brand">${LOGO}ECHELON</div>
        <nav class="e-nav">${nav.map(([k, lbl]) => `<button type="button" data-nav="${k}" ${(S.view===k || (k === grp && subOk)) && !S.q.trim()?'aria-current="page"':''}>${lbl}</button>`).join('')}</nav>
        <input id="ech-srch" class="e-srch" type="search" placeholder="Search (press /)" aria-label="Search tasks, people, groups and posts" title="Search tasks, people, groups and posts. Press / to jump here." value="${esc(S.q)}" />
        ${hatSel}${testSel}
        ${isLead() ? `<button type="button" class="e-new" data-nav="new" ${S.view === 'new' && !S.q.trim() ? 'aria-current="page"' : ''} title="New task, checklist or question">+ New</button>` : ''}
        ${testBtn}
        <button type="button" class="e-help" id="ech-help-top" aria-label="Help" title="Help: how Echelon works, its words and shortcuts (press ?)">?</button>
        <details class="mnu umenu"><summary class="e-me" aria-label="Your menu: ${esc(S.me.Title)}" title="${esc(S.me.Title)}">${esc(initials(S.me.Title))}</summary><div class="mnu-p" role="menu">
          <div class="e-who"><b>${esc(S.me.Title)}</b><span>${testing && S.testRole && !testPerson() ? esc(S.testRole) + ' (test)' : esc(roleName(S.me, S.hat))}${adminView() ? ' · App admin' : ''}</span></div>
          ${S.admin && !isAdmin() && agrpOn() ? `<div class="muted" id="ech-notadm" style="font-size:12px">You own this site, but Echelon admin tools are only for people in the ${ADMIN_GROUP} group.</div>` : ''}${isAdmin() ? `<button type="button" class="btn sm" id="ech-admin" aria-pressed="${ui.admin === true}" title="Admin tools show the Admin tab and every team in the work center">${ui.admin === true ? 'Hide admin tools' : 'Show admin tools'}</button>` : ''}
          ${menuViews().map(([k, l]) => `<button type="button" class="btn sm" data-nav="${k}" ${S.view === k ? 'aria-current="page"' : ''}>${l}</button>`).join('')}
          <button type="button" class="btn sm" id="ech-theme" aria-pressed="${!!ui.dark}">${ui.dark ? 'Light mode' : 'Dark mode'}</button>
          <button type="button" class="btn sm only-wide" id="ech-full" aria-pressed="${!!ui.full}">${ui.full ? 'Exit full screen (Esc)' : 'Full screen'}</button>
          <button type="button" class="btn sm" id="ech-ref">Refresh</button>
          <button type="button" class="btn sm" id="ech-ai" title="Ask your own GenAI about what you can see in Echelon">${aiOn() ? 'Ask AI' : 'Connect AI'}</button>
          ${S.me && num(S.me.Id) && !testPerson() ? '<button type="button" class="btn sm" data-qs-open="1">Quick start</button>' : ''}<button type="button" class="btn sm" id="ech-help">Help and shortcuts (?)</button></div></details>
      </header>
      </div>
      ${testBar}${rmBar()}${rcBar()}
      <main id="ech-main" tabindex="-1">${subOk && !S.q.trim() ? statusSeg(grp) : ''}${body}<div class="efoot">Echelon ${ECH_VERSION}${fbUrl() ? ` &middot; ${isZomello() && fbOn() ? '<button type="button" class="lnk" data-nav="feedback" id="fb-link">Send a suggestion</button>' : `<a href="${esc(fbUrl())}" target="_blank" rel="noopener" id="fb-link">Send a suggestion</a>`}` : ''}${FEEDBACK_ON ? ` &middot; <button type="button" class="lnk" data-act="bug">Report a problem or idea</button>` : ''}</div></main>
      ${renderModal()}`;
    wireEvents();
    fitWidgets(); pickSearch(); root.querySelectorAll('.wgrid img').forEach(i => { if (!i.complete) i.addEventListener('load', fitWidgets, { once: true }); });
    a11yAfter(pre); fitNav();
    // On a phone the tab rows scroll: keep the open tab in view.
    [['.statseg', '[aria-selected="true"]'], ['.e-nav', '[aria-current="page"]']].forEach(([r, c]) => { const sg = root.querySelector(r), on = sg && sg.querySelector(c); if (on && sg.scrollWidth > sg.clientWidth) sg.scrollLeft = Math.max(0, on.offsetLeft - sg.offsetLeft - 12); });
  };

  /* Tabs that do not fit (a phone, or Echelon in a SharePoint page on a laptop) go into a More menu at the end, so none hide off the side.
     The open tab always stays in the bar. */
  const fitBar = (bar, cur, cls) => { if (!bar) return; bar.classList.remove('fit'); if (bar.scrollWidth <= bar.clientWidth + 1) return;
    bar.classList.add('fit'); const more = document.createElement('details'); more.className = 'mnu nav-more ' + (cls || '');
    more.innerHTML = '<summary aria-label="More pages">More</summary><div class="mnu-p" role="menu"></div>'; bar.appendChild(more); const panel = more.querySelector('.mnu-p');
    for (let g = 0; g < 30 && bar.scrollWidth > bar.clientWidth + 1; g++) { const v = [...bar.querySelectorAll(':scope > button')].reverse().find(b => !b.matches(cur)); if (!v) break; v.classList.add('btn', 'sm'); panel.prepend(v); }
    if (!panel.children.length) more.remove(); };
  const fitNav = () => { fitBar(root.querySelector('.e-nav'), '[aria-current]'); fitBar(root.querySelector('.statseg'), '[aria-selected="true"]', 'seg-more'); };
  /* While dragging (people in Work center, board widgets), the page scrolls when the pointer nears the top or bottom edge,
     because many browsers ignore the mouse wheel during a drag. Works for the window and for SharePoint's own scrolling box. */
  const scrollerOf = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) return n; } return document.scrollingElement || document.documentElement; };
  let dragScr = null;
  document.addEventListener('dragover', (e) => { if (!root.contains(e.target)) return; const sc = scrollerOf(e.target), r = sc === document.scrollingElement || sc === document.documentElement ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect(), edge = 70;
    const v = e.clientY < r.top + edge ? -Math.ceil((r.top + edge - e.clientY) / 4) : e.clientY > r.bottom - edge ? Math.ceil((e.clientY - (r.bottom - edge)) / 4) : 0;
    dragScr = v ? { sc, v } : null; if (v && !scrollerOf.raf) { const step = () => { if (!dragScr) { scrollerOf.raf = 0; return; } dragScr.sc.scrollTop += dragScr.v; scrollerOf.raf = requestAnimationFrame(step); }; scrollerOf.raf = requestAnimationFrame(step); } }, true);
  ['dragend', 'drop'].forEach(k => document.addEventListener(k, () => { dragScr = null; }, true));
  let navW = 0; window.addEventListener('resize', () => { clearTimeout(fitNav.t); fitNav.t = setTimeout(() => { const w = root.clientWidth; if (w !== navW && root.querySelector('.e-nav')) { navW = w; if (S.modal || edited()) { fitNav(); fitWidgets(); } else render(); } }, 250); });

  // A missing or wrong field: the message sits under the box, the box is marked invalid and gets focus. Typing clears it.
  const fieldErr = (id, msg) => { const el = $(id); if (!el) return toast(msg); let er = $(id + '-err');
    if (!er) { er = document.createElement('div'); er.id = id + '-err'; er.className = 'ferr'; er.setAttribute('role', 'alert'); el.insertAdjacentElement('afterend', er); }
    er.textContent = msg; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', er.id); el.focus();
    el.addEventListener('input', () => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); er.remove(); }, { once: true }); };

  /* ===== Writes & Events ===== */
  // Timeline entries: a failure no longer vanishes; it says so, and the change itself stays saved.
  const logStrict = (taskId, title, note) => spCreate(L.updates, { Title: String(title).slice(0, 250), TaskId: num(taskId), AuthorName: asWho(), Note: note || '', CreatedAt: new Date().toISOString() });
  const logUpdate = (taskId, title, note) => logStrict(taskId, title, note).catch(() => { toast('Saved, but the timeline note did not save. It will be missing from the history.'); });
  // Spreadsheet-safe CSV cell: text that starts like a formula (= + - @, tab, return) gets a leading ' so Excel shows it as text.
  const csvCell = (v) => { let x = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return `"${x.replace(/"/g, '""')}"`; };
  const $ = (id) => root.querySelector('#' + id);
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = () => run(() => fn(el), el); };


  const moveTask = async (id, toId, why) => {
    const t = taskById(id), m = S.members.find(x => num(x.Id) === num(toId));
    if (!t || !m) return toast('Pick someone to move it to');
    const back = { OwnerMemberId: num(t.OwnerMemberId), OwnerName: t.OwnerName || '', AssignedSeatId: num(t.AssignedSeatId), UnitId: num(t.UnitId), TeamName: t.TeamName || '' };
    await spUpdate(L.tasks, t.Id, { OwnerMemberId: num(m.Id), OwnerName: m.Title, AssignedSeatId: 0, UnitId: num(m.UnitId), TeamName: m.TeamName || '' });
    await logUpdate(t.Id, 'Reassigned', `From ${t.OwnerName || 'unassigned'} to ${m.Title}${why ? ` (${why})` : ''}`);
    await loadAll();
    toast(`Moved to ${m.Title}`, async () => { await spUpdate(L.tasks, t.Id, back); await logUpdate(t.Id, 'Reassign undone', `Back to ${back.OwnerName || 'unassigned'}`); await loadAll(); });
  };

  // Team rename carries the new name to members, tasks, checklist marks, and watch items that used the old one.
  const saveUnit = async (id, v) => {
    const u = S.units.find(x => num(x.Id) === num(id)), old = u.Title;
    await spUpdate(L.units, id, { Title: v.Title, ParentUnitId: num(v.ParentUnitId) });
    if (v.Title !== old) {
      const jobs = [
        ...S.allMembers.filter(m => num(m.UnitId) === num(id) || m.TeamName === old).map(m => [L.members, m.Id]),
        ...S.tasks.filter(t => t.TeamName === old).map(t => [L.tasks, t.Id]),
        ...S.marks.filter(m => m.TeamName === old).map(m => [L.marks, m.Id]),
        ...S.watch.filter(w => w.TeamName === old).map(w => [L.watch, w.Id])
      ];
      await pool(jobs, ([list, iid]) => spUpdate(list, iid, { TeamName: v.Title }), 4);
    }
  };

  const setPrimary = async (seatId, memberId, title, unitId) => {
    const cur = activeAssignments().find(a => num(a.PositionId) === num(seatId) && a.AssignType === 'Primary');
    if (num(cur && cur.MemberId) === num(memberId)) return;
    if (cur) await spUpdate(L.assignments, cur.Id, { EndDate: addDays(-1) });
    const m = S.members.find(x => num(x.Id) === num(memberId));
    if (m) await spCreate(L.assignments, { Title: `${title} Primary`, PositionId: num(seatId), PositionName: title, UnitId: num(unitId), MemberId: num(m.Id), MemberName: m.Title, AssignType: 'Primary', EndDate: '' });
  };

  const saveSeat = async (id, v) => {
    const p = S.positions.find(x => num(x.Id) === num(id)), live = activeAssignments().filter(a => num(a.PositionId) === num(id));
    await spUpdate(L.positions, id, { Title: v.Title, UnitId: num(v.UnitId), IsLead: !!v.IsLead, SeatType: !v.IsLead ? 'Duty' : v.SeatType || (isTL(p) ? 'TeamLead' : 'Lead') });
    if (v.Title !== p.Title || num(v.UnitId) !== num(p.UnitId)) {
      await pool(live, a => spUpdate(L.assignments, a.Id, { PositionName: v.Title, UnitId: num(v.UnitId) }), 4);
      await pool(S.tasks.filter(t => num(t.AssignedSeatId) === num(id) && isOpen(t.Status)), t => spUpdate(L.tasks, t.Id, { OwnerName: v.Title }), 4);
    }
    await setPrimary(id, v.holder, v.Title, v.UnitId);
  };

  // One save for everything changed in "Edit teams and seats".
  const saveStructure = async () => {
    const val = (tr, f) => { const el = tr.querySelector(`[data-f="${f}"]`); return !el ? '' : el.type === 'checkbox' ? el.checked : el.value; };
    const units = [...root.querySelectorAll('#org-units tr')].map(tr => ({ id: tr.dataset.unit === 'new' ? 0 : num(tr.dataset.unit), Title: String(val(tr, 'Title')).trim(), ParentUnitId: num(val(tr, 'ParentUnitId')) })).filter(u => u.id || u.Title);
    const seats = [...root.querySelectorAll('#org-seats tr')].map(tr => ({ id: tr.dataset.seat === 'new' ? 0 : num(tr.dataset.seat), Title: String(val(tr, 'Title')).trim(), UnitId: num(val(tr, 'UnitId')), IsLead: !!val(tr, 'IsLead'), holder: num(val(tr, '_holder')) })).filter(p => p.id || p.Title);
    if (units.some(u => !u.Title)) return toast('Every team needs a name');
    const names = units.map(u => u.Title.toLowerCase());
    if (new Set(names).size !== names.length) return toast('Two teams have the same name');
    if (seats.some(p => !p.Title)) return toast('Every seat needs a title');
    const parentOf = new Map(units.filter(u => u.id).map(u => [u.id, u.ParentUnitId]));
    for (const u of units.filter(x => x.id)) {
      for (let p = u.ParentUnitId, hops = 0; p && hops < 50; hops++) {
        if (p === u.id) return toast(`${u.Title} can't report to itself or to a team under it`);
        p = parentOf.has(p) ? parentOf.get(p) : num((S.units.find(x => num(x.Id) === p) || {}).ParentUnitId);
      }
    }
    // Every edit becomes a change on the org chart, so it can be undone, or goes into the plan.
    const ops = [], V = S.plan ? orgView() : null, P = V ? V.positions : S.positions, Us = V ? V.units : S.units, asg = V ? V.assignments : S.assignments;
    for (const u of units) {
      if (!u.id) { ops.push({ t: 'addUnit', id: tmpId(), name: u.Title, parent: u.ParentUnitId }); continue; }
      const cur = Us.find(x => num(x.Id) === u.id);
      if (cur && (cur.Title !== u.Title || num(cur.ParentUnitId) !== u.ParentUnitId)) ops.push(Object.assign({ t: 'unit', id: u.id }, cur.Title !== u.Title ? { name: u.Title } : {}, num(cur.ParentUnitId) !== u.ParentUnitId ? { parent: u.ParentUnitId } : {}));
    }
    for (const p of seats) {
      if (!p.id) { ops.push({ t: 'addSeat', id: tmpId(), title: p.Title, unit: p.UnitId, isLead: p.IsLead, holder: p.holder }); continue; }
      const cur = P.find(x => num(x.Id) === p.id); if (!cur) continue; const was = primaryIn(asg, p.id);
      if (cur.Title !== p.Title || num(cur.UnitId) !== p.UnitId || yes(cur.IsLead) !== p.IsLead || was !== p.holder) ops.push({ t: 'seat', id: p.id, title: p.Title, unit: p.UnitId, isLead: p.IsLead, holder: p.holder });
    }
    S.orgTab = 'people';
    if (!ops.length) { render(); return toast('No changes to save'); }
    const n = ops.length;
    if (S.plan) { await orgDo(ops); return; }
    await orgDo(ops, `${n} edit${n > 1 ? 's' : ''} in the table`, { done: `Saved ${n} change${n > 1 ? 's' : ''}` });
  };

  // Person save: name, email, team, role, capacity. Moving teams moves their open tasks too.
  // Long dropdowns in a form (people, teams) get a Find box above them that narrows the list as you type.
  /* Long dropdowns (10 or more choices) become one box: it shows the choice, you can type to filter, and the arrow or a click opens the whole list.
     The real select stays in the page, out of sight, so every save and change handler works as before. */
  let comboN = 0;
  const pickSearch = () => root.querySelectorAll('.f select, .fg select').forEach(sel => {
    if (sel.options.length < 10 || sel.dataset.ps || sel.multiple) return; sel.dataset.ps = '1';
    const id = `cb${++comboN}`, lbl = sel.getAttribute('aria-label') || (sel.id && (root.querySelector(`label[for="${sel.id}"]`) || {}).textContent) || 'Choose';
    const wrap = document.createElement('div'); wrap.className = 'combo';
    const box = document.createElement('input'); box.type = 'text'; box.className = 'inp combo-in'; box.autocomplete = 'off'; box.spellcheck = false;
    box.setAttribute('role', 'combobox'); box.setAttribute('aria-expanded', 'false'); box.setAttribute('aria-controls', id); box.setAttribute('aria-autocomplete', 'list'); box.setAttribute('aria-label', lbl.trim());
    const arrow = document.createElement('button'); arrow.type = 'button'; arrow.className = 'combo-btn'; arrow.tabIndex = -1; arrow.setAttribute('aria-label', 'Show all choices'); arrow.textContent = '▾';
    const list = document.createElement('ul'); list.className = 'combo-list'; list.id = id; list.setAttribute('role', 'listbox'); list.hidden = true;
    const cur = () => sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.trim() : '';
    let hi = -1, shown = [];
    const draw = (q) => { const all = !!root.querySelector('[data-ownall]:checked'); q = (q || '').trim().toLowerCase(); shown = []; let html = '', grp = null;
      [...sel.options].forEach(o => { if (o.disabled && !o.value) return; const far = o.dataset.far === '1' && !all && !q; if (far || (q && !o.textContent.toLowerCase().includes(q))) return;
        const g = o.parentNode.tagName === 'OPTGROUP' ? o.parentNode.label : null; if (g !== grp) { grp = g; if (g) html += `<li class="combo-g" role="presentation">${esc(g)}</li>`; }
        html += `<li role="option" id="${id}-${shown.length}" data-i="${o.index}" aria-selected="${o.selected}">${esc(o.textContent.trim())}</li>`; shown.push(o.index); });
      list.innerHTML = html || '<li class="combo-g" role="presentation">No match</li>'; hi = Math.max(0, shown.indexOf(sel.selectedIndex)); mark(); };
    const mark = () => { list.querySelectorAll('[role=option]').forEach((li, k) => li.classList.toggle('hi', k === hi)); const on = list.querySelector('.hi');
      if (on) { box.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' }); } else box.removeAttribute('aria-activedescendant'); };
    const open = (q) => { draw(q); list.hidden = false; box.setAttribute('aria-expanded', 'true'); };
    const close = () => { list.hidden = true; box.setAttribute('aria-expanded', 'false'); box.value = cur(); };
    const pick = (idx) => { if (idx == null || idx < 0) return close(); if (sel.selectedIndex !== idx) { sel.selectedIndex = idx; sel.dispatchEvent(new Event('change', { bubbles: true })); } if (box.isConnected) close(); };
    box.value = cur(); box.placeholder = 'Type to find, or open the list';
    box.onfocus = () => { box.select(); }; box.onclick = () => { if (list.hidden) open(''); };
    box.oninput = () => open(box.value);
    box.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) return open(''); hi = Math.max(0, Math.min(shown.length - 1, hi + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
      else if (e.key === 'Enter') { if (!list.hidden) { e.preventDefault(); pick(shown[hi]); } } else if (e.key === 'Escape') { if (!list.hidden) { e.preventDefault(); e.stopPropagation(); close(); } } else if (e.key === 'Tab' && !list.hidden && box.value.trim() && box.value !== cur()) pick(shown[hi]); };
    box.onblur = () => setTimeout(() => { if (!wrap.contains(document.activeElement)) close(); }, 150);
    arrow.onmousedown = (e) => e.preventDefault(); arrow.onclick = () => { if (list.hidden) { box.focus(); open(''); } else close(); };
    list.onmousedown = (e) => e.preventDefault(); list.onclick = (e) => { const li = e.target.closest('[role=option]'); if (li) pick(num(li.dataset.i)); };
    sel.addEventListener('change', () => { if (list.hidden) box.value = cur(); });
    // Keep the select for the code and tests, but out of sight and out of the tab order.
    sel.classList.add('combo-src'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    if (sel.id) { const l = root.querySelector(`label[for="${sel.id}"]`); if (l) { box.id = sel.id + '-cb'; l.htmlFor = box.id; } }
    wrap.style.width = sel.style.width || ''; sel.parentNode.insertBefore(wrap, sel); wrap.append(box, arrow, list, sel);
  });
  // patch is an object of keys to set (undefined removes a key), or a function that gets the freshly read settings and returns that object.
  const cfgMerge = (raw, patch) => { let cur = {}; try { cur = JSON.parse(raw || '{}') || {}; } catch (e) { cur = {}; } const out = Object.assign({}, cur, typeof patch === 'function' ? patch(cur) : patch); Object.keys(out).forEach(k => { if (out[k] === undefined) delete out[k]; }); return JSON.stringify(out); };
  // Ech_Settings is for admins only once Fix access has run, so someone else's save is refused by SharePoint (403).
  const cfgErr = (e) => { if (/\(403\)/.test(String(e && e.message))) throw new Error('Only Echelon admins can change this. SharePoint refused the save'); throw e; };
  // note: something to add to Recent changes on Admin besides what the changed settings say themselves.
  const saveOrgCfg = async (patch, note) => {
    const logged = (cur) => admLogged(cur, typeof patch === 'function' ? patch(cur) : patch, note);
    if (!orgCfgOk()) throw new Error("Add the Config column on Ech_Settings first: open the list checker and press Add what's missing");
    try {
      if (S.settings && S.settings.Id) { const it = await spSaveFresh(L.settings, S.settings.Id, (cur) => ({ Config: cfgMerge(cur.Config, logged) })); S.settings.Config = it.Config; }
      else { const body = { Config: cfgMerge('{}', logged) }; await spCreate(L.settings, Object.assign({ Title: 'Main' }, body)); }
    } catch (e) { cfgErr(e); }
  };
  // Work center values leads change (Ech_Shared). Before the list checker adds Ech_Shared, they still go to Ech_Settings like before.
  const saveShared = async (patch) => {
    if (!sharedOn()) return saveOrgCfg(patch);
    if (S.shared && S.shared.Id) { const it = await spSaveFresh(L.shared, S.shared.Id, (cur) => ({ Config: cfgMerge(cur.Config, patch) })); S.shared.Config = it.Config; }
    else { const body = { Config: cfgMerge('{}', patch) }; const it = await spCreate(L.shared, Object.assign({ Title: 'Main' }, body)); S.shared = Object.assign({ Title: 'Main' }, body, it && it.Id ? { Id: it.Id } : {}); }
  };
  // Unit settings (Ech_Units.Settings): read fresh and save with ETag so two leads changing different settings never overwrite each other.
  const saveUnitCfg = async (uid, patch) => {
    const u = S.units.find(x => num(x.Id) === num(uid));
    const it = await spSaveFresh(L.units, uid, (cur) => ({ Settings: cfgMerge(cur.Settings, patch) }));
    if (u) u.Settings = it.Settings;
    return it;
  };
  const saveMember = async (id, patch, tries = 0) => {
    const m0 = S.allMembers.find(x => num(x.Id) === num(id)); if (!m0) return;
    // The record as it is in SharePoint now, not the copy loaded minutes ago, so a change someone else just made is kept.
    let fresh = null; try { fresh = await spItem(L.members, id); } catch (e) { fresh = null; }
    const m = fresh ? Object.assign({}, m0, fresh.item) : m0;
    const v = Object.assign({ Title: m.Title, Email: m.Email, UnitId: m.UnitId, RoleLevel: m.RoleLevel, Capacity: m.Capacity }, patch);
    const title = String(v.Title || '').trim(), email = String(v.Email || '').trim().toLowerCase();
    // Someone incoming may have no email yet; someone who had one keeps needing one.
    if (!title || (!email && String(m.Email || '').trim())) return toast('Enter a name and email');
    if (email && S.allMembers.some(x => num(x.Id) !== num(id) && String(x.Email || '').toLowerCase().trim() === email)) return toast('Someone else already has that email');
    const u = S.units.find(x => num(x.Id) === num(v.UnitId));
    const body = { Title: title, Email: email, RoleLevel: v.RoleLevel, UnitId: num(u && u.Id), TeamName: (u && u.Title) || m.TeamName || '' };
    if (hasCol(S.allMembers, 'Capacity')) body.Capacity = v.Capacity === '' || v.Capacity == null ? null : num(v.Capacity);
    if (hasCol(S.allMembers, 'MemberType') && 'MemberType' in v) body.MemberType = v.MemberType || '';
    PFIELDS.forEach(([c]) => { if (hasCol(S.allMembers, c) && c in v) body[c] = v[c] || ''; });
    if (hasCol(S.allMembers, 'OtherInfo') && 'OtherInfo' in v) body.OtherInfo = v.OtherInfo || '';
    // Only what changed is sent, with the version tag of the record just read. If it changed again in between, start over from the newest.
    const send = {}; Object.keys(body).forEach(k => { const a = body[k], b = m[k]; if (!((a == null || a === '') && (b == null || b === '')) && String(a) !== String(b)) send[k] = a; });
    if (Object.keys(send).length) { if (!fresh) await spUpdate(L.members, id, send); else if (!(await spUpdateAt(L.members, id, fresh.etag, send))) { if (tries > 3) throw new Error('Someone else kept saving this person at the same time. Try again.'); return saveMember(id, patch, tries + 1); } }
    const moved = body.TeamName !== m.TeamName, renamed = title !== m.Title;
    if (moved || renamed) {
      const mine = S.tasks.filter(t => num(t.OwnerMemberId) === num(id) && !num(t.AssignedSeatId) && (isOpen(t.Status) || renamed));
      await pool(mine, t => spUpdate(L.tasks, t.Id, Object.assign(renamed ? { OwnerName: title } : {}, moved && isOpen(t.Status) ? { UnitId: body.UnitId, TeamName: body.TeamName } : {})), 4);
      await pool(S.marks.filter(k => num(k.MemberId) === num(id) && k.Status !== 'Done'), k => spUpdate(L.marks, k.Id, Object.assign(renamed ? { MemberName: title } : {}, moved ? { UnitId: body.UnitId, TeamName: body.TeamName } : {})), 4);
      if (renamed) await pool(activeAssignments().filter(a => num(a.MemberId) === num(id)), a => spUpdate(L.assignments, a.Id, { MemberName: title }), 4);
    }
    return { moved, title, team: body.TeamName, newEmail: email && !String(m.Email || '').trim() ? email : '' };
  };

  // Departure: off the roster, seats end today, open tasks go to someone else, open checklist items become N/A.
  // Team lead and deputy are just lead positions on the team. Created when first needed.
  const leadSeats = (uid) => S.positions.filter(p => num(p.UnitId) === num(uid) && yes(p.IsLead)).sort((a, b) => num(a.Id) - num(b.Id));
  const clearPrimary = async (seatId) => { const cur = activeAssignments().find(a => num(a.PositionId) === num(seatId) && a.AssignType === 'Primary'); if (cur) await spUpdate(L.assignments, cur.Id, { EndDate: addDays(-1) }); };
  const setLead = async (uid, memberId, which) => {
    const u = S.units.find(x => num(x.Id) === num(uid)); if (!u) return;
    const seats = leadSeats(uid), idx = which === 'deputy' ? 1 : 0;
    let seat = seats[idx];
    if (!seat && !memberId) return;
    if (!seat) { seat = await spCreate(L.positions, { Title: `${idx ? 'Deputy' : 'Lead'}, ${u.Title}`, UnitId: num(uid), SeatType: 'Lead', IsLead: true }); S.positions.push(seat); }
    if (memberId) await setPrimary(num(seat.Id), memberId, seat.Title, uid); else await clearPrimary(seat.Id);
  };
  // Delete a position: its open tasks go to whoever holds it, its assignments end, then it goes to the recycle bin.
  const deleteSeat = async (id) => {
    const p = S.positions.find(x => num(x.Id) === num(id)); if (!p) return;
    const pr = activeAssignments().find(a => num(a.PositionId) === num(id) && a.AssignType === 'Primary');
    const who = pr && S.members.find(m => num(m.Id) === num(pr.MemberId));
    const open = S.tasks.filter(t => isOpen(t.Status) && num(t.AssignedSeatId) === num(id));
    await pool(open, async (t) => {
      await spUpdate(L.tasks, t.Id, who ? { AssignedSeatId: 0, OwnerMemberId: num(who.Id), OwnerName: who.Title } : { AssignedSeatId: 0, OwnerMemberId: 0, OwnerName: '' });
      await logUpdate(t.Id, 'Reassigned', `Position ${p.Title} was deleted${who ? `, task went to ${who.Title}` : ''}`);
    }, 3);
    await pool(activeAssignments().filter(a => num(a.PositionId) === num(id)), a => spUpdate(L.assignments, a.Id, { EndDate: addDays(-1) }), 3);
    await spRecycle(L.positions, num(id), 'Delete position');
  };
  // Delete a team: its people, sub-teams and open tasks move up to the team above; its positions are deleted.
  const deleteUnit = async (id) => {
    const u = S.units.find(x => num(x.Id) === num(id)); if (!u) return false;
    const parent = S.units.find(x => num(x.Id) === num(u.ParentUnitId) && num(x.Id) !== num(id));
    const ppl = S.members.filter(m => num(m.UnitId) === num(id)), kids = kidUnits(id);
    if (!parent && (ppl.length || kids.length)) { toast(`${u.Title} is a top team. Move its people and teams out first.`); return false; }
    for (const k of kids) await spUpdate(L.units, k.Id, { ParentUnitId: num(parent.Id) });
    for (const m of ppl) await saveMember(m.Id, { UnitId: num(parent.Id) });
    const left = S.tasks.filter(t => isOpen(t.Status) && (num(t.UnitId) === num(id) || t.TeamName === u.Title) && !ppl.some(m => num(m.Id) === num(t.OwnerMemberId)));
    if (parent) await pool(left, t => spUpdate(L.tasks, t.Id, { UnitId: num(parent.Id), TeamName: parent.Title }), 3);
    for (const p of S.positions.filter(x => num(x.UnitId) === num(id))) await deleteSeat(p.Id);
    await spRecycle(L.units, num(id), 'Delete team');
    return true;
  };

  const markDeparted = async (id, heirId, del) => {
    const m = S.allMembers.find(x => num(x.Id) === num(id)), heir = S.members.find(x => num(x.Id) === num(heirId));
    if (!m || !heir) return toast('Pick who gets their open tasks');
    const open = S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && num(t.OwnerMemberId) === num(id) && !num(t.AssignedSeatId));
    await pool(open, async (t) => {
      await spUpdate(L.tasks, t.Id, { OwnerMemberId: num(heir.Id), OwnerName: heir.Title, UnitId: num(heir.UnitId), TeamName: heir.TeamName || '' });
      await logUpdate(t.Id, 'Reassigned', `From ${m.Title} to ${heir.Title} (${m.Title} departed)`);
    }, 4);
    await pool(activeAssignments().filter(a => num(a.MemberId) === num(id)), a => spUpdate(L.assignments, a.Id, { EndDate: addDays(-1) }), 4);
    await pool(S.marks.filter(k => num(k.MemberId) === num(id) && k.Status !== 'Done' && k.Status !== 'N/A'), k => spUpdate(L.marks, k.Id, { Status: 'N/A', Note: 'Departed' }), 4);
    if (del) await spRecycle(L.members, num(id), 'Delete person');
    else await spUpdate(L.members, id, { DepartedOn: todayStr() });
    const gone = await accessRemove(m.Email); S.acc = null; if (gone === false && isAdmin()) setTimeout(() => toast(`Could not confirm ${m.Title} was taken out of ${ACCESS_GROUP}. Check Admin > Who can open Echelon.`), 2500);
    S.modal = null; await loadAll();
    toast(`${m.Title} ${del ? 'deleted' : 'marked departed'}. ${open.length} open task${open.length === 1 ? '' : 's'} went to ${heir.Title}.`);
  };

  const addFromGal = async (g) => {
    if (onRoster(g.email)) return toast(`${g.name} is already on the roster`);
    const u = S.units.find(x => num(x.Id) === num(S.modal && S.modal.type === 'addTo' ? S.modal.id : 0)) || S.units[0];
    await keepMe([g.email], u && u.Id);
    await spCreate(L.members, { Title: g.name, Email: g.email, UnitId: num(u && u.Id), TeamName: (u && u.Title) || 'Work Center', RoleLevel: 'Member' });
    await accessAdd(g.email, g.key); S.acc = null;
  };

  /* Task editor save: only changed fields are written, each change goes to History with old and new values. */
  const TASK_FIELDS = [['Title', 'Title'], ['Status', 'Status'], ['Lane', 'Lane'], ['Priority', 'Priority'], ['Effort', 'Size'], ['DueDate', 'Due'], ['IsCUI', 'CUI'], ['IsPinned', 'Pinned'], ['Details', 'Details']];
  const normF = (k, x) => k === 'DueDate' ? String(x || '').slice(0, 10) : (k === 'IsCUI' || k === 'IsPinned') ? yes(x) : k === 'Effort' ? (num(x) || 2) : String(x ?? '');
  const showF = (k, x) => k === 'DueDate' ? (x ? fmtDay(x) : 'none') : (k === 'IsCUI' || k === 'IsPinned') ? (x ? 'yes' : 'no') : k === 'Effort' ? `${x} ${num(x) === 1 ? 'point' : 'points'}` : (String(x) || '(blank)');
  const saveTask = async (id) => {
    const t = taskById(id); if (!t) return;
    const note = $('md-note').value.trim();
    const want = { Title: $('md-title').value.trim(), Details: $('md-det').value, Status: $('md-stat').value, Lane: $('md-lane').value, Priority: $('md-prio').value, Effort: num($('md-eff').value) || 2, DueDate: $('md-due').value, IsCUI: !!$('md-cui').checked };
    if ($('md-pin')) want.IsPinned = !!$('md-pin').checked;
    if (!want.Title) return fieldErr('md-title', 'Enter a title');
    if ((want.Status === 'Blocked' || want.Status === 'Cancelled') && want.Status !== t.Status && !note) return toast(`Enter a note saying why it is ${want.Status.toLowerCase()}`);
    if (want.Status === 'Blocked' && t.Status === 'Blocked' && !note && !blockNote(t)) return toast('Say what it is waiting on in the update note');
    const par = num(t.ParentTaskId) ? taskById(t.ParentTaskId) : null;
    if (par && par.DueDate && want.DueDate && want.DueDate > String(par.DueDate).slice(0, 10)) return toast(`Due date can't be after the parent task's (${fmtDay(par.DueDate)})`);
    if (yes(t.IsCUI) && !want.IsCUI && par && yes(par.IsCUI)) return toast('The parent task is CUI, so this one stays CUI');
    const body = {}, back = {}, ch = [];
    TASK_FIELDS.forEach(([k, label]) => {
      if (!(k in want)) return;
      const a = normF(k, t[k]), b = normF(k, want[k]);
      if (a === b) return;
      body[k] = want[k]; back[k] = t[k] ?? (typeof b === 'boolean' ? false : '');
      ch.push(k === 'Details' ? 'Details edited' : `${label}: ${showF(k, a)} to ${showF(k, b)}`);
    });
    if ($('md-owner')) {
      const seatId = num($('md-seat').value), mem = S.members.find(m => num(m.Id) === num($('md-owner').value));
      const nOwner = seatId ? 0 : num(mem && mem.Id);
      if (seatId !== num(t.AssignedSeatId) || nOwner !== num(t.OwnerMemberId)) {
        const name = seatId ? seatTitle(seatId) : (mem ? mem.Title : '');
        Object.assign(body, { AssignedSeatId: seatId, OwnerMemberId: nOwner, OwnerName: name });
        if (mem && !seatId) Object.assign(body, { UnitId: num(mem.UnitId), TeamName: mem.TeamName || '' });
        Object.assign(back, { AssignedSeatId: num(t.AssignedSeatId), OwnerMemberId: num(t.OwnerMemberId), OwnerName: t.OwnerName || '', UnitId: num(t.UnitId), TeamName: t.TeamName || '' });
        ch.push(`Assigned: ${t.OwnerName || 'unassigned'} to ${seatId ? 'seat ' : ''}${name}`);
      }
    }
    if (!ch.length && !note) return toast('No changes to save');
    if ('Status' in body) { body.CompletedAt = body.Status === 'Done' ? new Date().toISOString() : ''; back.CompletedAt = t.CompletedAt || ''; }
    // Someone else saved it after you opened it? Ask before overwriting.
    if (ch.length && S.modal && S.modal.mod) {
      try {
        const r = await fetch(`${siteUrl}/_api/web/lists/getByTitle('${L.tasks}')/items(${num(id)})`, { headers: H, credentials: 'same-origin' });
        const cur = r.ok ? await r.json() : null;
        if (cur && cur.Modified && cur.Modified !== S.modal.mod && !window.confirm('Someone else saved this task after you opened it. Save your changes over theirs?')) { S.modal = null; await loadAll(); return toast('Not saved. Showing the latest version.'); }
      } catch (e) { /* if the check fails, save anyway */ }
    }
    if (ch.length) await spUpdate(L.tasks, id, body);
    const title = 'Status' in body ? `Status: ${body.Status}` : ch.some(c => c.startsWith('Assigned')) ? 'Reassigned' : ch.length ? 'Edited' : 'Note';
    await logUpdate(id, title, [ch.join('; '), note && `Note: ${note}`].filter(Boolean).join('. '));
    // Push due date, lane, and CUI down to open subtasks when asked.
    let pushed = 0;
    if ($('md-casc') && $('md-casc').checked) {
      const down = {}; ['DueDate', 'Lane', 'IsCUI'].forEach(k => { if (k in body) down[k] = body[k]; });
      if (Object.keys(down).length) {
        const kids = childrenOf(id).filter(k => isOpen(k.Status));
        await pool(kids, async (k) => { await spUpdate(L.tasks, k.Id, down); await logUpdate(k.Id, 'Edited', `From parent: ${ch.filter(c => /^(Due|Lane|CUI)/.test(c)).join('; ')}`); pushed++; }, 4);
      }
    }
    S.modal = null; await loadAll();
    if (body.Status === 'Done') { await checkAutoCloseParent(t.ParentTaskId); await loadAll(); }
    else if ('Status' in body && t.Status === 'Done') { await reopenAutoClosed(id); await loadAll(); }
    const late = !pushed && 'DueDate' in body && body.DueDate ? childrenOf(id).filter(k => isOpen(k.Status) && k.DueDate && String(k.DueDate).slice(0, 10) > body.DueDate).length : 0;
    const msg = `Saved${pushed ? `, ${pushed} subtask${pushed > 1 ? 's' : ''} updated` : ''}${late ? `. ${late} subtask${late > 1 ? 's are' : ' is'} now due after this task` : ''}`;
    if (ch.length) toast(msg, async () => { await spUpdate(L.tasks, id, back); await logUpdate(id, 'Edit undone', ch.join('; ')); await loadAll(); });
    else toast('Note added');
  };

