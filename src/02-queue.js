  /* ===== Queue & Scoring ===== */
  /* ===== Focus: what to put first for a while =====
     The whole work center can have one (wcFocus: Ech_Shared, or the older Ech_Settings FocusLane/FocusNote/FocusUntil, set by the NCOIC or an admin),
     and so can any team (Ech_Units.Settings.focus, set by that team's leads or anyone above them).
     You see the work center focus and the focus of your team and every team above it.
     Tasks in a focus lane get a bump on your dashboard, and new tasks start in the nearest focus lane. */
  const liveFocus = (f) => !!(f && f.lane && (!f.until || String(f.until).slice(0, 10) >= todayStr()));
  const focusList = (uid) => {
    const out = [], st = S.settings || {};
    const wf = wcFocus(); if (liveFocus({ lane: wf.lane, until: wf.until })) out.push({ uid: 0, who: 'Work center', lane: wf.lane, note: wf.note || '', until: wf.until || '', by: '' });
    queueUnits(uid || S.me.UnitId).slice().reverse().forEach(id => { const f = unitCfg(id).focus; if (liveFocus(f)) out.push({ uid: id, who: unitTitle(id), lane: f.lane, note: f.note || '', until: f.until || '', by: f.by || '' }); });
    return out;
  };
  const focusLanes = () => { if (!S._fl || S._fl.k !== S.units || S._fl.s !== S.settings || S._fl.u !== S.me.UnitId) S._fl = { k: S.units, s: S.settings, u: S.me.UnitId, v: new Set(focusList().map(f => f.lane)) }; return S._fl.v; };
  const focusOn = () => { const l = focusList(); return l.length ? l[l.length - 1].lane : ''; };
  // Who can set a focus, and for what: the work center (NCOIC or admin) and any team you lead or that sits under you.
  const focusTargets = () => [...(isNCOIC() || isAdmin() ? [{ uid: 0, name: 'Whole work center' }] : []),
    ...(hasCol(S.units, 'Settings') ? S.units.filter(u => canEditDash(u.Id)).sort((a, b) => queueUnits(a.Id).length - queueUnits(b.Id).length || String(a.Title).localeCompare(String(b.Title))).map(u => ({ uid: num(u.Id), name: u.Title })) : [])];
  const focusHtml = (uid, slim) => {
    const fs = focusList(uid), can = focusTargets().length;
    if (!fs.length) return '';
    const lanes = [...new Set(fs.map(f => f.lane))];
    // On the queue it is one line that opens up; on Overview it shows in full.
    if (slim) return `<div class="focus fstrip"><details><summary><b>Focus: ${esc(lanes.join(', '))}</b> <span class="fsm">${esc(fs.map(f => f.who).join(', '))}</span></summary><div class="fcs-b">${fs.map(f => `<div class="fc1"><strong>${esc(f.who)}:</strong>${f.note ? `<span>${esc(f.note)}</span>` : ''}${f.until ? `<span class="chip">Until ${esc(fmtDay(f.until))}</span>` : ''}${f.by ? `<span class="fcby">Set by ${esc(f.by)}</span>` : ''}</div>`).join('')}${can ? '<div><button type="button" class="btn sm" data-act="focusEd">Change focus</button></div>' : ''}</div></details></div>`;
    return `<div class="focus fcs">${fs.map(f => `<div class="fc1"><strong>${esc(f.who)} focus: ${esc(f.lane)}</strong>${f.note ? `<span>${esc(f.note)}</span>` : ''}${f.until ? `<span class="chip">Until ${esc(fmtDay(f.until))}</span>` : ''}${f.by ? `<span class="fcby">Set by ${esc(f.by)}</span>` : ''}</div>`).join('')}
      ${can ? '<div class="fcfoot"><span></span><button type="button" class="btn sm" data-act="focusEd">Change focus</button></div>' : ''}</div>`;
  };
  const scoreItem = (it) => {
    let s = 0, d = daysLeft(it.DueDate);
    if (d !== null && d < 0) s += 1000; else if (d === 0) s += 400;
    s += ({ Urgent: 300, High: 200, Normal: 100, Low: 25 })[it.Priority] || 100;
    if (it.Lane && focusLanes().has(it.Lane)) s += 150;
    if (it.IsCCPriority) s += 120;
    if (it._type === 'task' && prioTaskIds().has(num(it.id))) s += 130;
    if (d !== null) s += 60 - Math.max(0, Math.min(60, d));
    return s;
  };

  const myItems = () => {
    const myId = num(S.me.Id), seats = mySeatIds();
    const tasks = S.tasks.filter(t => {
      if (!isOpen(t.Status) || t.Kind === 'Personal' || num(t.GroupId)) return false; // group tasks live in the groups panel beside the queue
      const bySeat = num(t.AssignedSeatId) && seats.has(num(t.AssignedSeatId));
      const byMe = S.hat === 'all' && num(t.OwnerMemberId) === myId && !num(t.AssignedSeatId);
      return bySeat || byMe;
    }).map(t => ({
      _type: 'task', id: t.Id, Title: t.Title, Kind: t.Kind, Lane: t.Lane, Priority: t.Priority,
      Status: t.Status, DueDate: t.DueDate, IsCCPriority: t.IsCCPriority, IsCUI: t.IsCUI,
      Details: t.Details, AnswerOptions: t.AnswerOptions, AssignedSeatId: t.AssignedSeatId, Effort: t.Effort, PriorityRank: t.PriorityRank, RankedBy: t.RankedBy
    }));
    const marks = (S.hat === 'all' ? S.marks.filter(m => num(m.MemberId) === myId && m.Status !== 'Done' && m.Status !== 'N/A') : [])
      .map(m => ({ _type: 'mark', id: m.Id, Title: m.ItemName, Sub: m.ChecklistTitle, Kind: 'Checklist', Lane: m.Lane, Priority: 'Normal', Status: m.Status, DueDate: m.DueDate, Details: m.Note || '' }));
    const all = [...tasks, ...marks];
    const live = all.filter(x => x.Status !== 'Blocked');
    return {
      q: live.filter(x => !snoozedTill(x)).sort((a, b) => (num(a.PriorityRank) || 9999) - (num(b.PriorityRank) || 9999) || ordIdx(a) - ordIdx(b) || scoreItem(b) - scoreItem(a)),
      snoozed: live.filter(x => snoozedTill(x)),
      blocked: all.filter(x => x.Status === 'Blocked')
    };
  };

  const chipFor = (it) => {
    const out = [], d = daysLeft(it.DueDate);
    if (num(it.PriorityRank)) out.push(rankChip(it));
    if (it.IsCUI) out.push(`<span class="chip t-cui">CUI</span>`);
    if (it._type === 'task') { const pc = prioChip(taskById(it.id)); if (pc) out.push(pc); }
    { const st = it.Id || it.id ? stepsOf(it.Id || it.id) : []; if (st.length) out.push(`<span class="chip">${st.filter(x => x.done).length}/${st.length} steps</span>`); }
    if (num(it.GroupId)) out.push(`<span class="chip t-purple">${esc(grpName(it.GroupId))}</span>`);
    if (d !== null && d < 0) out.push(`<span class="chip t-red">Overdue (${esc(fmtDay(it.DueDate))})</span>`);
    else if (d === 0) out.push(`<span class="chip t-amb">Due today</span>`);
    else if (d === 1) out.push(`<span class="chip">Due tomorrow</span>`);
    else if (d !== null) out.push(`<span class="chip">Due ${esc(fmtDay(it.DueDate))}</span>`);
    if (it.Priority === 'Urgent') out.push(`<span class="chip t-red">Urgent</span>`);
    else if (it.Priority === 'High') out.push(`<span class="chip t-amb">High</span>`);
    if (it.Lane) out.push(`<span class="chip t-blue">${esc(it.Lane)}</span>`);
    if (it.IsCCPriority) out.push(`<span class="chip t-amb" title="Marked a top priority by the commander or NCOIC">Top priority</span>`);
    if (num(it.AssignedSeatId)) out.push(`<span class="chip">Seat: ${esc(seatTitle(it.AssignedSeatId))}</span>`);
    if (num(it.Effort)) out.push(`<span class="chip">${num(it.Effort)} ${num(it.Effort) === 1 ? "point" : "points"}</span>`);
    if (it.Kind === 'RFI') out.push(`<span class="chip t-blue">Question</span>`);
    if (it.Status === 'Blocked') { const bn = blockNote(taskById(it.Id || it.id)); out.push(`<span class="chip t-red" title="${esc(bn || 'No reason given')}">Blocked${bn ? '' : ' (no reason)'}</span>`); }
    // Calm view keeps only what changes what you do: priority, CUI, due, urgent, blocked.
    if (P().calm) return out.filter(h => /t-pri|t-cui|t-red|Due |Due today|Due tomorrow|>High</.test(h)).join(' ');
    return out.join(' ');
  };

  // Only people with someone under them (supervisors, team leads) can break a task into more tasks or change its points.
  // Everyone else can keep a personal checklist on their own tasks.
  const hasCrew = () => testOn() || isAdmin() || nextTier().length > 0;
  const canBreak = (t) => !!t && t.Kind !== 'RFI' && t.Kind !== 'Personal' && isOpen(t.Status) && hasCrew() && (num(t.OwnerMemberId) === num(S.me.Id) || mySeatIds().has(num(t.AssignedSeatId)) || (isLead() && inScope(t.TeamName)) || testOn());
  // Personal checklist on a task: steps for yourself, not new tasks. Saved as a task update so no new columns are needed.
  // Why a task is blocked: the note from the update that blocked it.
  const blockNote = (t) => { if (!t || t.Status !== 'Blocked') return ''; const u = updsOf(num(t.Id)).filter(x => /Blocked/.test(x.Title || '') && x.Note).sort((a, b) => num(b.Id) - num(a.Id))[0];
    if (!u) return ''; const m = String(u.Note).match(/Note: ([\s\S]*)$/); return (m ? m[1] : u.Note).trim(); };
  const CHECK = 'Checklist';
  const stepsOf = (tid) => { const u = updsOf(num(tid)).filter(x => x.Title === CHECK).sort((a, b) => num(b.Id) - num(a.Id))[0]; try { return u ? JSON.parse(u.Note || '[]') : []; } catch (e) { return []; } };
  const stepsBox = (t) => { const st = stepsOf(t.Id), d = st.filter(x => x.done).length;
    return `<div class="f"><label>Steps${st.length ? ` (${d} of ${st.length})` : ''} <span class="muted" style="font-weight:400">Your own to-do steps for this task. They don't go to anyone.</span></label>
      ${st.map((x, i) => `<div class="red"><input type="checkbox" data-step="${i}" data-tid="${t.Id}" ${x.done ? 'checked' : ''} aria-label="Done" /><span class="grow" style="${x.done ? 'text-decoration:line-through;color:var(--sub)' : ''}">${esc(x.t)}</span><button type="button" class="wt" data-stepx="${i}" data-tid="${t.Id}" aria-label="Remove step">✕</button></div>`).join('')}
      <div class="row"><input id="st-new" class="inp grow" maxlength="200" placeholder="Add a step" /><button type="button" class="btn sm" id="st-add" data-tid="${t.Id}">Add step</button></div></div>`; };
  // A small pop-up menu. Closes when you click anywhere else (see the listener in 01-core.js).
  const menuHtml = (inner, big) => `<details class="mnu"><summary class="btn ${big ? '' : 'sm'}" aria-label="More actions" title="More actions">More</summary><div class="mnu-p" role="menu">${inner}</div></details>`;
  const actionBtns = (it, big) => {
    const c = big ? 'btn' : 'btn sm';
    if (it._type === 'task' && it.Kind === 'RFI') {
      const opts = String(it.AnswerOptions || '').split(',').map(x => x.trim()).filter(Boolean);
      if (opts.length) {
        return opts.map(o => `<button type="button" class="${c} pri" data-act="quickAns" data-id="${it.id}" data-ans="${esc(o)}">${esc(o)}</button>`).join('') +
          `<button type="button" class="${c}" data-act="openModal" data-id="${it.id}">Other</button>`;
      }
      return `<button type="button" class="${c} pri" data-act="openModal" data-id="${it.id}">Answer</button>`;
    }
    // Done (and Start and Details on the top card) stay in sight. Everything else sits behind More.
    const t = it._type === 'task' ? taskById(it.id) : null, mine = !testPerson() && !num(it.PriorityRank), keyA = `data-key="${esc(qKey(it))}" data-title="${esc(it.Title)}"`;
    // Work that came down to a lead and is not passed on yet shows Hand out in sight, next to Done.
    const hand = t && canDelegate(t) && nextTier().length, came = hand && S._incIds && S._incIds.has(num(t.Id));
    const more = (!big && it.Status !== 'In Progress' ? `<button type="button" class="btn sm" data-act="prog" data-type="${it._type}" data-id="${it.id}">Start</button>` : '') +
      (hand && !came ? `<button type="button" class="btn sm" data-act="delegate" data-id="${it.id}" title="Give this to someone under you">Hand out</button>` : '') +
      (t && canBreak(t) ? `<button type="button" class="btn sm" data-act="breakdown" data-id="${it.id}" title="Give different pieces of this to different people">Hand out in pieces</button>` : '') +
      (mine ? `<button type="button" class="btn sm" data-act="snooze" ${keyA} title="Snooze until later">Later</button>` : '');
    return (came ? `<button type="button" class="${c} pri" data-act="delegate" data-id="${it.id}" title="Pass this on to your people">Hand out</button><button type="button" class="${c}" data-act="done" data-type="${it._type}" data-id="${it.id}">Done</button>` : `<button type="button" class="${c} pri" data-act="done" data-type="${it._type}" data-id="${it.id}">Done</button>`) +
      (big && it.Status !== 'In Progress' ? `<button type="button" class="${c}" data-act="prog" data-type="${it._type}" data-id="${it.id}">Start</button>` : '') +
      (big && t ? `<button type="button" class="${c}" data-act="openModal" data-id="${it.id}">Details</button>` : '') + (more ? menuHtml(more, big) : '');
  };

  /* ===== Views ===== */
  const renderSearch = () => {
    const q = S.q.trim().toLowerCase(), has = (...v) => v.some(x => String(x ?? '').toLowerCase().includes(q));
    // Shows the match in bold so you can see why something came up.
    const hl = (s) => { s = String(s ?? ''); const i = s.toLowerCase().indexOf(q); return i < 0 || !q ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
    const snip = (s) => { s = String(s ?? ''); const i = s.toLowerCase().indexOf(q); if (i < 0) return ''; const a = Math.max(0, i - 50); return (a ? '...' : '') + hl(s.slice(a, i + q.length + 70)) + (i + q.length + 70 < s.length ? '...' : ''); };
    const tHit = S.tasks.filter(t => inScope(t.TeamName) && canSeeTask(t) && has(t.Title, t.Details, t.OwnerName))
      .sort((a, b) => (a.Status === 'Done') - (b.Status === 'Done') || String(a.DueDate || '9').localeCompare(String(b.DueDate || '9'))).slice(0, 60);
    const wHit = S.watch.filter(w => w.Active !== false && (!w.ChainOnly || isLead()) && has(w.Title, w.Note));
    const pHit = S.members.filter(m => has(m.Title, m.Email, unitTitle(m.UnitId))).slice(0, 30);
        const gHit = (S.groups || []).filter(g => grpLive(g) && grpVisible(g)).filter(g => has(g.Title, g.Description));
    const mineG = new Set(myGroups().map(g => num(g.Id)));
    const poHit = (S.gposts || []).filter(p => mineG.has(num(p.GroupId)) && has(p.Body, p.AuthorName)).sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt))).slice(0, 20);
    const aHit = (S.absences || []).filter(a => num(a.MemberId) === num(S.me.Id) && has(a.Title, a.Kind, a.Note)).slice(0, 20);
    // Help and how to: the parts of the guide that match, so "acting" or "leave" finds how to do it and opens the page.
    const hHit = guideHits(S.q).slice(0, 6);
    const total = tHit.length + wHit.length + pHit.length + gHit.length + poHit.length + aHit.length + hHit.length;
    const sec = (title, n, rows) => n ? `<div class="sres"><h4>${title} (${n})</h4>${rows}</div>` : '';
    const row = (left, right = '') => `<div class="ch sr-row"><div class="grow">${left}</div>${right ? `<div>${right}</div>` : ''}</div>`;
    const gName = (id) => ((S.groups || []).find(g => num(g.Id) === num(id)) || {}).Title || 'Group';
    return `<div class="solo"><div class="card">
      <div class="ch"><h3>Search results for "${esc(S.q)}" (${total})</h3><button type="button" class="btn sm" id="srch-clr">Clear search</button></div>
      ${hHit.length ? `<div class="sres sr-help"><h4>Help and how to (${hHit.length})</h4>${hHit.map(g => row(`<button type="button" class="lnk" data-guideshow="${esc(g[0])}">${hl(g[2])}</button> <span class="muted">${esc(g[1])}</span><div class="muted sr-snip">${esc(String(g[5].find(l => !/^[-!]/.test(l)) || '').replace(/^\d+\. /, '').replace(/^(.{140}\S*)\s.+$/, '$1...'))}</div>`, `<button type="button" class="btn sm" data-guideshow="${esc(g[0])}">Show me</button>${guideGo(g)}`)).join('')}</div>` : ''}
      ${sec('Tasks', tHit.length, tHit.map(t => row(`<button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${hl(t.Title)}</button>${unreadDot(t.Id)} <span class="muted">${hl(t.OwnerName)}</span>${has(t.Details) && !has(t.Title) ? `<div class="muted sr-snip">${snip(t.Details)}</div>` : ''}`, t.Status === 'Done' ? '<span class="chip t-grn">Done</span>' : chipFor(t))).join(''))}
      ${sec('People', pHit.length, pHit.map(m => row(`${canProfile(m) ? `<button type="button" class="lnk" data-act="prof" data-id="${m.Id}">${hl(m.Title)}</button>` : `<b>${hl(m.Title)}</b>`} <span class="muted">${hl(unitTitle(m.UnitId))}</span>`, m.Email ? `<a class="muted" href="mailto:${esc(m.Email)}">${hl(m.Email)}</a>` : '')).join(''))}
      ${sec('Groups', gHit.length, gHit.map(g => row(`<button type="button" class="lnk" data-gopen="${g.Id}">${hl(g.Title)}</button>${g.Description ? ` <span class="muted">${snip(g.Description) || esc(String(g.Description).slice(0, 90))}</span>` : ''}`, inGrp(g.Id) ? '<span class="chip">Member</span>' : '')).join(''))}
      ${sec('Group posts', poHit.length, poHit.map(p => row(`<button type="button" class="lnk" data-gopen="${p.GroupId}">${esc(gName(p.GroupId))}</button> <span class="muted">${hl(p.AuthorName)}</span><div class="sr-snip">${snip(p.Body) || esc(String(p.Body).slice(0, 120))}</div>`)).join(''))}
      ${sec('Watch items', wHit.length, wHit.map(w => row(`<span class="rag rag-${esc(w.Severity)}"></span> <button type="button" class="lnk" data-act="watch" data-id="${w.Id}"><strong>${hl(w.Title)}</strong></button> <span class="muted">${hl(w.Note)}</span>`)).join(''))}
      ${sec('Your calendar', aHit.length, aHit.map(a => row(`<button type="button" class="lnk" data-nav="schedule">${hl(a.Title || a.Kind)}</button> <span class="muted">${esc(fmtDay(a.StartDate))}${a.EndDate && a.EndDate !== a.StartDate ? ' to ' + esc(fmtDay(a.EndDate)) : ''}</span>`)).join(''))}
      ${total ? '' : '<div class="muted">Nothing matches. Search looks at tasks, people, groups, posts in your groups, watch items, your own calendar and the guide.</div>'}
    </div></div>`;
  };

  // A site owner who is not on the roster still gets in as an admin. This offers to add them, so work can be handed to them too.
  const ownerCard = () => {
    const me = S.realMe; if (!me || !me._owner || S.me !== me || !S.members.length || ui.ownerHide) return '';
    return `<div class="card" id="own-card"><h3>You are here as a site owner</h3><div class="muted" style="margin-bottom:8px">Site owners always have Admin. You are not on the roster, so no one can hand you work. Add yourself if you also take tasks.</div>
      <div class="row"><label for="own-team">Team</label><select id="own-team" class="sel" style="width:auto">${unitOptsFor(0)}</select><button type="button" class="btn pri" id="own-join">Add me to the roster</button><button type="button" class="btn" id="own-hide">Not now</button></div></div>`;
  };
  // Leads: how their people are doing, at the top of the dashboard, with one press to act on it.
  const leadSummary = () => {
    if (!isLead() || testPerson() || !S.me || S.me._boot) return '';
    const below = careBelow(); if (!below.length) return '';
    const ids = new Set(below.map(m => num(m.Id))), open = S.tasks.filter(t => t.Kind !== 'Personal' && isOpen(t.Status) && ids.has(num((ownerMember(t) || {}).Id)));
    const inc = myIncoming(), late = open.filter(isLate).length, blk = open.filter(t => t.Status === 'Blocked').length;
    const out = below.filter(m => absOn(m.Id, todayStr()).some(a => fullDay(a) && !a._ext)).length;
    const tile = (n, l, go, cls) => `<button type="button" class="tile ${n && cls ? cls : ''}" data-lsgo="${go}"><b>${n}</b><span>${l}</span></button>`;
    return `<div class="card" id="lead-sum"><div class="ch"><h3>Your people</h3><span class="muted">${below.length} ${below.length === 1 ? 'person reports' : 'people report'} to you${out ? `, ${out} out today` : ''}.</span></div>
      <div class="tiles">${tile(inc.length, 'To hand out', 'needs', 'warn')}${tile(late, 'Overdue', 'stuck', 'bad')}${tile(blk, 'Blocked', 'stuck', 'bad')}${tile(open.length, 'Open with your people', 'open', '')}</div>
      ${(() => { const ov = overBelow(); return ov.length ? `<div class="focus" id="lead-over" style="margin:8px 0"><span>${overLine(ov)}</span><button type="button" class="btn sm" data-act="wlAll">See workload</button></div>` : ''; })()}
      ${ckLeadLine(everyoneBelow())}
      <div class="row"><button type="button" class="btn sm pri" data-nav="new">New task</button><button type="button" class="btn sm" data-lsgo="open">See who has what</button></div></div>`;
  };
  // Leads: three numbers above Up next, so what is waiting on them is seen without scrolling. The full card stays further down.
  const canHandOut = () => isLead() && !!nextTier().length;
  const leadStrip = () => {
    if (!isLead() || testPerson() || !S.me || S.me._boot) return '';
    const below = careBelow(); if (!below.length) return '';
    const ids = new Set(below.map(m => num(m.Id))), late = S.tasks.filter(t => t.Kind !== 'Personal' && isOpen(t.Status) && ids.has(num((ownerMember(t) || {}).Id)) && isLate(t)).length;
    const inc = myIncoming().length, ov = overBelow(), hot = ckOn() ? everyoneBelow().map(ckStand).filter(s => s.flag === 'Too much') : [];
    const much = new Set(ov.map(p => num(p.m.Id)).concat(hot.map(s => num(s.m.Id)))).size;
    const b = (n, l, go, cls, act) => `<button type="button" class="tile ${n && cls ? cls : ''}" ${act ? `data-act="${act}"` : `data-lsgo="${go}"`}><b>${n}</b><span>${l}</span></button>`;
    return `<div class="card lstrip" id="lead-strip"><div class="ch"><h3>Your people at a glance</h3><button type="button" class="lnk" data-lsgo="open">See who has what</button></div>
      <div class="tiles">${b(inc, 'Waiting on you to hand out', 'needs', 'warn')}${b(late, 'Overdue with your people', 'stuck', 'bad')}${b(much, 'Have too much', '', 'bad', 'wlAll')}</div></div>`;
  };
  // Order: why the My dashboard number lit up (New for you), the one thing to do next, then your own list, then everything else (your people, news, accounts and the rest).
  // Who sent a task down to you, on your own dashboard rows. Nothing for a task you made yourself.
  const fromChip = (t) => { if (!t || num(t.OwnerMemberId) !== num(S.me.Id)) return ''; const f = num(t.DelegatedById) && num(t.DelegatedById) !== num(S.me.Id) ? t.DelegatedByName : num(t.ParentTaskId) && num((taskById(t.ParentTaskId) || {}).OwnerMemberId) !== num(S.me.Id) ? (taskById(t.ParentTaskId) || {}).OwnerName : '';
    return f ? `<span class="chip chip-from" title="Came down to you from ${esc(f)}">From ${esc(String(f).replace(/ \(testing as .*\)$/, ''))}</span>` : ''; };
  /* A short look at a task's description on the Dashboard: the first lines, with See more when there is more to read.
     lines = how many lines show folded (3 on Do this next, 1 in Up next). See more opens it in place, nothing is redrawn. */
  const descPv = (text, lines) => { const t = String(text || '').trim(); if (!t) return '';
    const long = t.length > (lines > 1 ? 220 : 90) || t.split('\n').length > lines;
    return `<div class="dpv${long ? '' : ' open'}" style="--dpv:${lines}"><div class="dpv-t muted">${esc(t)}</div>${long ? '<button type="button" class="lnk dpv-more" aria-expanded="false">See more</button>' : ''}</div>`; };
  const renderQueue = () => {
    S._incIds = isLead() ? new Set(myIncoming().map(t => num(t.Id))) : null;
    const { q, blocked, snoozed } = myItems(), top = q[0], rest = q.slice(1), keys = q.filter(x => !num(x.PriorityRank)).map(qKey), own = !testPerson();
    const doneToday = S.tasks.filter(t => num(t.OwnerMemberId) === num(S.me.Id) && t.Status === 'Done' && t.Kind !== 'Personal' && localDay(t.CompletedAt || '') === todayStr());
    const focus = focusHtml(0, true);

    const topRoll = top && top._type === 'task' ? rollupOf(top.id) : null;
    const hero = top ? `
      <div class="next"${top._type === 'task' ? relAttr(taskById(top.id)) : ''}>
        <div class="nlab">Do this next</div>
        <h2 class="nt">${top._type === 'task' ? `<button type="button" class="lnk nt-l" data-act="openModal" data-id="${top.id}">${esc(top.Title)}</button>${unreadDot(top.id)}` : esc(top.Title)}</h2>
        <div class="row">${chipFor(top)}${top._type === 'task' ? fromChip(taskById(top.id)) + goalChips(taskById(top.id)) : ''}${top.Sub ? `<span class="muted">Checklist: ${esc(top.Sub)}</span>` : ''}</div>
        ${topRoll ? `<div class="lr"><span>Handed out</span><div class="bar"><i style="width:${topRoll.pct}%"></i></div><span>${topRoll.done}/${topRoll.total} (${topRoll.pct}%)</span></div>` : ''}
        ${descPv(top.Details, 3)}
        <div class="row" style="margin-top:4px;">${actionBtns(top, true)}</div>
      </div>` : `<div class="next"><div class="nlab">All caught up</div><h2 class="nt">Nothing on your dashboard</h2><div class="muted">New work shows up here, most important first.</div></div>`;

    // The quick start sits right under Do this next on a first login, and the weekly check-in waits until it is done.
    const qs = tourCard();
    const calm = !!P().calm, shown = calm && !S.showAllQ ? rest.slice(0, 4) : rest;
    const listHtml = rest.length ? `<ol class="ql">${shown.map((it, i) => {
      const r = it._type === 'task' ? rollupOf(it.id) : null;
      return `<li${it._type === 'task' ? relAttr(taskById(it.id)) : ''}><span class="num">${i + 2}</span>
        <div class="grow">
          <div class="t">${it._type === 'task' ? `<button type="button" class="lnk" data-act="openModal" data-id="${it.id}">${esc(it.Title)}</button>${unreadDot(it.id)}` : esc(it.Title)} ${r ? `<span class="chip t-grn">${r.done}/${r.total}</span>` : ''}</div>
          <div class="row" style="margin-top:4px;">${chipFor(it)}${it._type === 'task' ? fromChip(taskById(it.id)) + goalChips(taskById(it.id)) : ''}${it.Sub ? `<span class="muted">${esc(it.Sub)}</span>` : ''}</div>
          ${descPv(it.Details, 1)}
        </div>
        <div class="row">${actionBtns(it, false)}${own && !num(it.PriorityRank) ? `<span class="qmv"><button type="button" class="btn sm" data-qmove="up" data-key="${esc(qKey(it))}" aria-label="Move up" title="Move up" ${keys.indexOf(qKey(it)) > 0 ? '' : 'disabled'}>↑</button><button type="button" class="btn sm" data-qmove="down" data-key="${esc(qKey(it))}" aria-label="Move down" title="Move down" ${keys.indexOf(qKey(it)) < keys.length - 1 ? '' : 'disabled'}>↓</button></span>` : ''}</div>
      </li>`;
    }).join('')}</ol>` : `<div class="muted">Nothing else queued right now.</div>`;

    const bg = P().bgWhere === 'all' ? '' : pageBg(P());
    return `<div class="qwrap ${bg ? 'has' : ''}" ${bg ? `style="background:${esc(bg)}"` : ''}><div class="qlay">
      ${queueBanner(q, doneToday)}
      <div class="qgrid"><div class="qmain">
      ${ownerCard()}${own ? newsCard() : ''}${hero}${qs}${focus}${prioStrip()}${qs ? '' : ckCard()}${leadStrip()}
      <div class="card" id="q-list-card"><div class="ch"><h3>Up next (${rest.length})</h3>${own ? atButton() : ''}</div>${num(S.me.Id) && own ? `<div class="row q-addrow" style="margin:4px 0 10px"><input id="q-add" class="inp grow" maxlength="250" placeholder="Add a to-do for yourself..." aria-label="Add a to-do for yourself" /><input id="q-add-due" type="date" class="inp" style="width:150px" value="${dueDefault(3)}" aria-label="Due" /><button type="button" class="btn" id="q-add-btn">Add</button></div>` : ''}${listHtml}${calm && rest.length > 4 ? `<div><button type="button" class="btn sm" id="q-more">${S.showAllQ ? 'Show fewer' : `Show ${rest.length - 4} more`}</button></div>` : ''}</div>
      ${leadSummary()}
      ${S.showDoneToday && doneToday.length ? `<div class="card"><h4>✓ Done today</h4>${doneToday.map(d => `<div class="ch"><span>${esc(d.Title)}</span><button type="button" class="btn sm" data-act="reopen" data-id="${d.Id}">Reopen</button></div>`).join('')}</div>` : ''}
      ${dueBackCard()}${handDueCard()}${featOn('records') ? accLoginCard() + trainingCard() : ''}${featOn('acct') ? acctAlertCard() : ''}${bumpCard()}${awayAhead()}${kudosCard()}${recapCard()}
      ${accTeamCard()}
      ${snoozedCard(snoozed || [])}
      ${blocked.length ? `<div class="card"><h3>Waiting on someone (${blocked.length})</h3>${blocked.map(b => { const bn = blockNote(taskById(b.id)); return `<div class="ch"><span>${esc(b.Title)}<span class="muted" style="display:block;font-size:12.5px">${bn ? esc(bn) : 'No reason given yet. Open it and say what you are waiting on.'}</span></span><button type="button" class="btn sm" data-act="prog" data-type="${b._type}" data-id="${b.id}">Unblock</button></div>`; }).join('')}</div>` : ''}
      ${calm ? '<details class="card"><summary><b>Quick log</b></summary>' : '<div class="card"><div class="ch"><h3>Quick log</h3><span class="muted">Saved to My log</span></div>'}
        <div class="row"><input id="ech-qlog" class="inp grow" maxlength="250" placeholder="Log a win or completed action..." /><button type="button" id="ech-qlog-btn" class="btn pri">Save</button></div>
      ${calm ? '</details>' : '</div>'}
      </div><aside class="qside" aria-label="Your calendar and team">${myDayWidget()}${groupsSide()}${teamSide()}</aside></div>
    </div></div>`;
  };

  const teamOptions = () => {
    const teams = audTeams(), n = scopedMembers().length;
    // More than one team: send to all of them at once, or tick the ones you want.
    return (isNCOIC() || teams.length > 1 ? `<option value="__all">${isNCOIC() ? 'Everyone' : 'All my teams'} (${n} people)</option>` : '') + (teams.length > 1 ? `<option value="__some">Some of my teams...</option>` : '')
      + teams.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  };
  const laneOpts = (sel) => LANES.map(l => `<option ${l === sel ? 'selected' : ''}>${l}</option>`).join('');
  const audTeams = () => [...new Set(scopedMembers().map(m => m.TeamName || 'Unassigned'))].sort();
  const audSome = () => S.audTeams || audTeams(); // the teams ticked under Some of my teams (all at first)
  const audience = (team) => scopedMembers().filter(m => team === '__all' || (team === '__some' ? audSome().includes(m.TeamName || 'Unassigned') : m.TeamName === team));
  /* Person type: set on the person (MemberType), or read from the name. GAL names mark civilians (CIV) and contractors (CTR); anyone with a rank is military. */
  const TYPES = ['Active duty', 'Guard/Reserve', 'Civilian', 'Contractor', 'Other'];
  const typeOf = (m) => { const t = String((m && m.MemberType) || ''); if (TYPES.includes(t)) return t; const n = String((m && m.Title) || '');
    if (/\(CTR\)|\bCTR\b/.test(n)) return 'Contractor'; if (/\(CIV\)|\bCIV\b|\bGS-?\d/.test(n)) return 'Civilian';
    return RANKS.some(r => r !== 'CIV' && r !== 'CTR' && (n === r || n.startsWith(r + ' '))) ? 'Active duty' : 'Civilian'; };
  // Who gets a team task, question or checklist: the team, narrowed by type, then person by person.
  const audBox = (pfx, team) => { const ppl = audience(team).slice().sort(byRank), types = TYPES.filter(t => ppl.some(m => typeOf(m) === t));
    return `<div class="aud" id="${pfx}-aud">${team === '__some' ? `<div class="row" role="group" aria-label="Which teams" style="flex-wrap:wrap"><b style="font-size:13px">Teams:</b>${audTeams().map(t => `<label class="row" style="font-size:13px;gap:4px"><input type="checkbox" data-audteam="${esc(t)}" data-pfx="${pfx}" ${audSome().includes(t) ? 'checked' : ''} /> ${esc(t)} (${scopedMembers().filter(m => (m.TeamName || 'Unassigned') === t).length})</label>`).join('')}</div>` : ''}<div class="row" role="group" aria-label="Which people">${types.length > 1 ? types.map(t => `<label class="row" style="font-size:13px"><input type="checkbox" data-audtype="${esc(t)}" data-pfx="${pfx}" checked /> ${esc(t)} (${ppl.filter(m => typeOf(m) === t).length})</label>`).join('') : ''}</div>
      <details class="aud-ppl"><summary><b id="${pfx}-audn">${ppl.length} of ${ppl.length} people</b> <span class="muted">Choose people</span></summary>
        <div class="row"><button type="button" class="btn sm" data-audall="${pfx}" data-on="1">All</button><button type="button" class="btn sm" data-audall="${pfx}" data-on="0">None</button></div>
        <div class="aud-list">${ppl.map(m => `<label class="row"><input type="checkbox" data-audp="${m.Id}" data-pfx="${pfx}" data-type="${esc(typeOf(m))}" checked /> ${esc(m.Title)} <span class="muted">${esc(m.TeamName || '')}, ${esc(typeOf(m))}</span></label>`).join('') || '<span class="muted">Nobody on this team.</span>'}</div></details></div>`; };
  const audPicked = (pfx, team) => { const on = new Set([...root.querySelectorAll(`[data-audp][data-pfx="${pfx}"]:checked`)].map(b => num(b.dataset.audp))); return audience(team).filter(m => on.has(num(m.Id))); };

  // Who you hand work to: you and the people directly under you. "Show everyone under me" lists the rest.
  const ownAll = () => { try { return localStorage.getItem('ech-ownall') === '1'; } catch (e) { return false; } };
  const directsOf = (me = S.me) => !num(me && me.Id) ? [] : S.members.filter(m => num(m.Id) !== num(me.Id) && num((supOf(m) || {}).Id) === num(me.Id));
  // Everyone else stays in the list, hidden until the box is ticked, so ticking it never redraws the form.
  const ownFar = (m, keep = 0) => { const d = directsOf(); return !!d.length && num(m.Id) !== num(S.me.Id) && num(m.Id) !== num(keep) && !d.some(x => num(x.Id) === num(m.Id)); };
  const farAttr = (m, keep) => ownFar(m, keep) ? ` data-far="1" ${ownAll() ? '' : 'hidden'}` : '';
  const ownToggle = (id) => directsOf().length ? `<label class="row muted" style="font-size:12px;gap:4px"><input type="checkbox" id="${id}" data-ownall="1" ${ownAll() ? 'checked' : ''} /> Show everyone under me</label>` : '';
  // Due-date shortcuts on New: tomorrow, this Friday (next if it is Friday or later), a week, two weeks. Days off move back a work day.
  const dueQuick = () => { const t = parseDay(todayStr()), fri = new Date(t); fri.setDate(t.getDate() + (((5 - t.getDay()) + 7) % 7 || 7));
    const u = num((S.me || {}).UnitId), wd = (d) => !u || isWorkDay(u, d) ? d : prevWorkDay(u, d);
    return [['Tomorrow', dueDefault(1)], ['Friday', wd(localISO(fri))], ['In a week', dueDefault(7)], ['In 2 weeks', dueDefault(14)]]; };
  // Quick picks for one person: you, then the people right under you with the most room who are not off that day.
  const ntPicks = (due) => { const wl = workload(), util = (m) => ((wl.people.find(x => num(x.m.Id) === num(m.Id)) || {}).util || 0);
    const tier = nextTier().map(x => x.m).filter(m => !awayFull(m.Id, due || todayStr())).sort((a, b) => util(a) - util(b)).slice(0, 3);
    return [S.me].concat(tier).filter(m => m && num(m.Id)); };
  // Teams on New: each team under you, sent to its supervisor (or the first person on it), the same as Hand out.
  const ntTeamRows = (tpl) => teamsUnder().map(k => { const l = unitLead(k.Id), ppl = S.members.filter(x => subtreeIds(k.Id).includes(num(x.UnitId))).sort(byRank), wl = workload();
    const on = ppl.length && (!tpl || tpl.includes(num(k.Id)));
    return `<label class="dlg-trow nt-trow" data-uid="${k.Id}"><input type="checkbox" class="nt-tk" ${on ? 'checked' : ppl.length ? '' : 'disabled'} aria-label="Include ${esc(k.Title)}" /><b>${esc(k.Title)}</b><span class="muted">${ppl.length} ${ppl.length === 1 ? 'person' : 'people'}</span>
      <span class="row" style="gap:4px;margin-left:auto"><span class="muted" style="font-size:12px">goes to</span><select class="sel nt-tw" style="width:auto" aria-label="Who gets it for ${esc(k.Title)}">${ppl.map(x => `<option value="${x.Id}" ${l && num(l.Id) === num(x.Id) ? 'selected' : ''}>${esc(x.Title)}${l && num(l.Id) === num(x.Id) ? ' (supervisor)' : ''}${esc(loadLabel(wl, x.Id))}</option>`).join('') || '<option value="">(nobody on this team)</option>'}</select></span></label>`; }).join('');
  const renderNew = () => {
    const mems = scopedMembers().slice().sort((a, b) => String(a.TeamName + a.Title).localeCompare(b.TeamName + b.Title));
    const wlN = workload();
    // You are first and picked, so a task never lands on whoever happens to sort first.
    const meFirst = [...mems.filter(m => num(m.Id) === num(S.me.Id)), ...mems.filter(m => num(m.Id) !== num(S.me.Id))];
    const K = S.ntKeep || {}, pick = num(K.owner) || num(S.me.Id);
    const memOpts = meFirst.map(m => `<option value="${m.Id}"${farAttr(m, pick)} ${num(m.Id) === pick ? 'selected' : ''}>${esc(m.Title)}${num(m.Id) === num(S.me.Id) ? ' (me)' : ` (${esc(m.TeamName)})`}${esc(loadLabel(wlN, m.Id))}</option>`).join('');
    const seatOpts = `<option value="0">(Assign to person)</option>` + S.positions.filter(p => inScope(unitTitle(p.UnitId))).map(p => `<option value="${p.Id}">Seat: ${esc(p.Title)}</option>`).join('');
    const parentOpts = `<option value="0">(None, it stands alone)</option>` + S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && inScope(t.TeamName)).sort((a, b) => String(a.Title).localeCompare(String(b.Title))).map(t => `<option value="${t.Id}">${esc(t.Title)} (${esc(String(t.OwnerName || 'nobody yet').replace(/ \(testing as .*\)$/, ''))}${t.DueDate ? ', due ' + esc(fmtDay(t.DueDate).replace(/^\w+, /, '')) : ''})</option>`).join('');
    // First what you are making, then (for a task) who gets it. Each choice shows only the boxes it uses. Less-used settings sit under More options.
    const canTeams = teamsUnder().length > 0;
    const whats = [['Task', 'A task', 'Something to get done'], ['RFI', 'A question', 'Each person answers with a button'], ['List', 'A checklist', 'Several items for a group, like CBTs'], ...(isNCOIC() ? [['Intent', 'A big goal', 'You break it into tasks for teams later']] : [])];
    const whos = [['Task', 'One person', 'You, or someone under you'], ...(canTeams ? [['Teams', 'Teams', 'Each supervisor gets it and passes it on to their people']] : []), ['Mass', isNCOIC() ? 'Everyone' : 'Everyone on my teams', 'Each person gets their own copy (like Complete CBTs)']];
    const all = whats.concat(whos);
    const k0 = S.newKind && all.some(([k]) => k === S.newKind) ? S.newKind : 'Task', multi = k0 === 'Mass' || k0 === 'RFI', list = k0 === 'List', teams = k0 === 'Teams';
    const w0 = ['Task', 'Mass', 'Teams'].includes(k0) ? 'Task' : k0, taskish = w0 === 'Task';
    const show = (on) => on ? '' : ' style="display:none"';
    const tpls = taskish ? handTpls() : [], tplOn = tpls.find(x => x.id === K.tpl);
    const due0 = K.due || (teams ? dueDefault(7) : dueDefault(3));
    return `<div class="solo nt-page"><div class="ch"><div><h2 style="font-size:21px">New</h2><div class="muted">What are you sending?</div></div></div>
      <div class="ntk ntk-what" role="radiogroup" aria-label="What are you sending">${whats.map(([k, l, d]) => `<button type="button" class="ntk-b" role="radio" data-ntkind="${k}" aria-checked="${k === w0}"><b>${l}</b><span>${d}</span></button>`).join('')}</div>
      <div class="card" id="nt-card"${show(!list)}>
        <input type="hidden" id="nt-kind" value="${list ? 'Task' : k0}" />
        ${tpls.length ? `<div class="row nt-tpl"><label for="nt-use" class="muted" style="font-size:13px">Start from one you saved</label><select id="nt-use" class="sel" style="width:auto"><option value="">Pick one</option>${tpls.map(x => `<option value="${esc(x.id)}" ${tplOn && tplOn.id === x.id ? 'selected' : ''}>${esc(x.name)}${x.every ? ` (${esc(HAND_EVERY.find(([k]) => k === x.every)[1].toLowerCase())})` : ''}</option>`).join('')}</select></div>` : ''}
        <div class="nt-step"><div class="dlg-sh"><span class="dlg-n">1</span> <label for="nt-title" id="nt-title-lbl">${k0 === 'RFI' ? 'Question' : k0 === 'Intent' ? 'Goal' : 'What needs doing'}</label></div><input id="nt-title" class="inp" maxlength="250" value="${esc(K.title || '')}" placeholder="${k0 === 'RFI' ? 'e.g. Can you work the Saturday detail?' : 'Short and actionable, like Turn in leave forms for the holiday block'}" /></div>
        <div class="nt-step"><div class="dlg-sh"><span class="dlg-n">2</span> Who gets it</div>
          ${taskish ? `<div class="ntk ntk-who" role="radiogroup" aria-label="Who gets it">${whos.map(([k, l, d]) => `<button type="button" class="ntk-b" role="radio" data-ntkind="${k}" aria-checked="${k === k0}"><b>${l}</b><span>${d}</span></button>`).join('')}</div>` : ''}
          <div class="f" id="nt-owner-wrap"${show(!multi && !teams)}><label for="nt-owner">Who does it</label>
            <div class="row nt-picks" role="group" aria-label="Quick picks">${ntPicks(due0).map(m => `<button type="button" class="btn sm nt-pick" data-ntpick="${m.Id}" aria-pressed="${num(m.Id) === pick}">${num(m.Id) === num(S.me.Id) ? 'Me' : esc(m.Title)}${num(m.Id) === num(S.me.Id) ? '' : `<span class="muted">${esc((wlN.people.find(x => num(x.m.Id) === num(m.Id)) || { util: 0 }).util)}%</span>`}</button>`).join('')}</div>
            <select id="nt-owner" class="sel">${memOpts}</select>${ownToggle('nt-ownall')}<div class="nt-warn" id="nt-warn" role="status"></div></div>
          <div id="nt-teams-wrap"${show(teams)}>${teams ? `<div class="muted" style="font-size:12.5px">Each team's supervisor gets it for their team and can pass it on to their people. You keep one task that shows how every team is doing.</div><div class="dlg-tlist" id="nt-tlist">${ntTeamRows(tplOn && tplOn.ch === 'teams' ? tplOn.teams : null)}</div>` : ''}</div>
          <div class="f" id="nt-team-wrap"${show(multi)}><label for="nt-team">Send to</label><select id="nt-team" class="sel">${teamOptions()}</select></div>
          <div id="nt-aud-wrap"${show(multi)}>${audBox('nt', (teamOptions().match(/value="([^"]*)"/) || [])[1] || '')}</div>
        </div>
        <div class="nt-step"><div class="dlg-sh"><span class="dlg-n">3</span> When</div>
          <div class="fg">
            <div class="f"><label for="nt-due">${teams ? 'Your due date' : 'Due'}</label><input id="nt-due" type="date" class="inp" value="${esc(due0)}" /><div class="row nt-dq" role="group" aria-label="Due date shortcuts">${dueQuick().map(([l, d]) => `<button type="button" class="btn sm" data-ntdue="${d}">${l}</button>`).join('')}</div></div>
            <div class="f"><label for="nt-prio">Priority</label><select id="nt-prio" class="sel">${PRIOS.map(p => `<option ${p === (K.prio || 'Normal') ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
          </div></div>
        <div class="f" id="nt-opts-wrap"${show(k0 === 'RFI')}><label for="nt-opts">Answer buttons (separate with commas)</label><input id="nt-opts" class="inp" value="Yes, No" placeholder="e.g. Yes, No, N/A" /></div>
        <div class="f"><label for="nt-det" id="nt-det-lbl">Details (optional)</label><textarea id="nt-det" placeholder="Intent, what done looks like, links, who to call">${esc(K.det || '')}</textarea></div>
        <label class="row" style="font-size:13px;"><input type="checkbox" id="nt-cui" /> Contains CUI</label>
        <details class="nt-more" id="nt-more"><summary>More options</summary><div class="fg" style="margin-top:8px">
          <div class="f"><label for="nt-lane">Lane</label><select id="nt-lane" class="sel">${laneOpts(focusOn() || 'Mission')}</select></div>
          <div class="f"><label for="nt-eff" title="1 is about an hour, 2 half a day, 3 a day, 5 a few days, 8 a week. 13 is too big: break it down.">Size (points)</label><select id="nt-eff" class="sel">${EFFORTS.map(e => `<option value="${e}" ${e === 2 ? 'selected' : ''}>${e}</option>`).join('')}</select><span class="muted" style="font-size:12px">1 is about an hour, 3 a day, 8 a week.</span></div>
          <div class="f"><label for="nt-parent">Part of a bigger task</label><select id="nt-parent" class="sel">${parentOpts}</select></div>
          <div class="f" id="nt-seat-wrap"${show(!multi && !teams)}><label for="nt-seat">Give it to a seat instead</label><select id="nt-seat" class="sel">${seatOpts}</select><span class="muted" style="font-size:12px">A seat is a job, like "Client Systems NCOIC". The task follows whoever fills it, including someone acting.</span></div></div>
          <div class="row" style="margin-top:6px">${isNCOIC() ? `<label class="row" style="font-size:13px;" title="Marks it as a commander or NCOIC priority, so it sorts higher everywhere"><input type="checkbox" id="nt-cc" /> CC / NCOIC priority</label>` : ''}
          <label class="row" style="font-size:13px;" title="Shows it on the leaders' Team Overview"><input type="checkbox" id="nt-pin" /> Pin to the Team Overview</label></div></details>
        ${teams || k0 === 'Mass' ? `<details class="dlg-save" id="nt-tplbox"${tplOn ? ' open' : ''}><summary>Save this for next time</summary><div class="fg"><div class="f"><label for="nt-tpl">Name</label><input id="nt-tpl" class="inp" maxlength="80" placeholder="e.g. Monthly CBT push" value="${esc(tplOn ? tplOn.name : '')}" /></div>
          <div class="f"><label for="nt-every">Repeat</label><select id="nt-every" class="sel">${HAND_EVERY.map(([k, l]) => `<option value="${k}" ${((tplOn && tplOn.every) || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
          <div class="muted" style="font-size:12px">With a repeat, it shows on your dashboard when it is due again, and one press sends it to the same ${teams ? 'teams' : 'people'}.</div></details>` : ''}
        <div class="nt-sum" id="nt-sum" role="status"></div>
        <div class="row"><button type="button" id="nt-save" class="btn pri">${k0 === 'RFI' ? 'Send question' : multi ? 'Send to the team' : teams ? 'Send to the teams' : 'Create'}</button><span class="muted" id="nt-prog"></span></div>
      </div>

      <div class="card" id="nc-card"${show(list)}>
        <h3>New checklist for a group</h3>
        <div class="muted">Everyone selected gets each item on their dashboard. Track progress on Team > Tasks > All open tasks.</div>
        <div class="f"><label for="nc-title">Checklist title</label><input id="nc-title" class="inp" maxlength="250" placeholder="e.g. Annual CBTs" /></div>
        <div class="fg">
          <div class="f"><label for="nc-team">Send to</label><select id="nc-team" class="sel">${teamOptions()}</select></div>
          <div class="f"><label for="nc-due">Due</label><input id="nc-due" type="date" class="inp" value="${dueDefault(14)}" /></div>
          <div class="f"><label for="nc-lane">Lane</label><select id="nc-lane" class="sel">${laneOpts('Training')}</select></div>
        </div>
        ${audBox('nc', (teamOptions().match(/value="([^"]*)"/) || [])[1] || '')}
        <div class="f"><label for="nc-items">Items (one per line)</label><textarea id="nc-items" style="min-height:110px" placeholder="Cyber Awareness&#10;SABC&#10;CBRN"></textarea></div>
        <div class="row"><button type="button" id="nc-save" class="btn pri">Create and send</button><span class="muted" id="nc-prog"></span></div>
      </div>
    </div>`;
  };

