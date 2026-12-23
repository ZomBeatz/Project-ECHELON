  /* ===== Status Board (Trackers, Pinned, Due 72h, Workload, Watch Items) ===== */
  const trackers = () => {
    const out = [];
    S.checklists.filter(c => c.Active !== false).forEach(c => {
      const marks = S.marks.filter(m => num(m.ChecklistId) === num(c.Id) && inScope(m.TeamName));
      if (!marks.length) return;
      const done = marks.filter(m => m.Status === 'Done').length, counted = marks.filter(m => m.Status !== 'N/A').length;
      out.push({ key: 'c' + c.Id, kind: 'Checklist', title: c.Title, due: c.DueDate, done, total: counted, c, marks });
    });
    const groups = {};
    S.tasks.filter(t => (t.Kind === 'Mass' || t.Kind === 'RFI') && t.Status !== 'Cancelled' && inScope(t.TeamName)).forEach(t => {
      const k = t.BroadcastId ? 'b' + t.BroadcastId : `${t.Kind}|${t.Title}|${String(t.DueDate || '').slice(0, 10)}`; // one send = one tracker, even if two sends match
      (groups[k] = groups[k] || []).push(t);
    });
    Object.entries(groups).forEach(([k, ts]) => {
      if (ts.every(t => t.Status === 'Done') && daysLeft(ts[0].DueDate) !== null && daysLeft(ts[0].DueDate) < -7) return;
      out.push({ key: 'g' + k, kind: ts[0].Kind === 'RFI' ? 'Question' : 'Team task', title: ts[0].Title, due: ts[0].DueDate, done: ts.filter(t => t.Status === 'Done').length, total: ts.length, ts, isCUI: ts[0].IsCUI });
    });
    return out;
  };

  /* By team: a checklist's or team task's people placed in the unit tree, from the lowest team holding all of them down.
     Each team shows % done for everyone under it. Open a team for its sub-teams and the names of who is and isn't done. */
  const progRows = (tr) => {
    const by = new Map(), unitByTeam = (team) => num((S.units.find(u => u.Title === team) || {}).Id);
    if (tr.kind === 'Checklist') tr.marks.forEach(mk => { if (mk.Status === 'N/A') return; const k = num(mk.MemberId), m = S.allMembers.find(x => num(x.Id) === k);
      const r = by.get(k) || { name: (m && m.Title) || mk.MemberName || '', uid: m ? num(m.UnitId) : unitByTeam(mk.TeamName), done: 0, total: 0, busy: 0 }; r.total++; if (mk.Status === 'Done') r.done++; if (mk.Status === 'In Progress') r.busy++; by.set(k, r); });
    else tr.ts.forEach(t => { const m = ownerMember(t), k = m ? 'm' + m.Id : 't' + t.Id;
      const r = by.get(k) || { name: m ? m.Title : (t.OwnerName || 'Unassigned'), uid: m ? num(m.UnitId) : unitByTeam(t.TeamName), done: 0, total: 0, busy: 0, blocked: 0 }; r.total++;
      if (t.Status === 'Done') r.done++; else if (t.Status === 'Blocked') r.blocked++; else if (t.Status === 'In Progress') r.busy++; by.set(k, r); });
    return [...by.values()];
  };
  const progHtml = (tr) => {
    const rows = progRows(tr); if (!rows.length) return '';
    const has = new Map(); rows.forEach(r => { const k = num(r.uid); if (!has.has(k)) has.set(k, []); has.get(k).push(r); });
    const keep = new Set(); [...has.keys()].forEach(u => { for (let i = 0, x = u; x && i < 40; i++, x = parentOf(x)) keep.add(x); });
    const kids = (u) => S.units.filter(k => keep.has(num(k.Id)) && num(k.Id) !== num(u) && parentOf(k.Id) === num(u)).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || byTitle(a, b)).map(k => num(k.Id));
    let roots = [...keep].filter(u => !keep.has(parentOf(u)));
    while (roots.length === 1 && !(has.get(roots[0]) || []).length && kids(roots[0]).length === 1) roots = kids(roots[0]);
    const fin = (r) => r.total > 0 && r.done === r.total, cl = tr.kind === 'Checklist';
    const st = (r) => fin(r) ? ['Done', 't-grn'] : r.blocked ? ['Blocked', 't-red'] : (r.done || r.busy) ? [cl ? `${r.done} of ${r.total}` : 'In progress', 't-amb'] : ['Not started', 't-red'];
    const person = (r) => { const [l, c] = st(r); return `<li><span>${esc(r.name)}</span><span class="chip ${c}">${esc(l)}</span></li>`; };
    const line = (name, p, pd, pn) => `<span class="pb-n">${esc(name)}</span><span class="bar"><i style="width:${p}%;${p < 50 ? 'background:#b45309' : ''}"></i></span><b>${p}%</b><span class="muted">${cl ? `${pd} of ${pn} people finished` : `${pd} of ${pn} done`}</span>`;
    const node = (u, depth) => {
      const mine = (has.get(u) || []).slice().sort((a, b) => (fin(a) - fin(b)) || a.name.localeCompare(b.name)), ks = kids(u).map(k => node(k, depth + 1));
      const done = mine.reduce((s, r) => s + r.done, 0) + ks.reduce((s, k) => s + k.done, 0), total = mine.reduce((s, r) => s + r.total, 0) + ks.reduce((s, k) => s + k.total, 0);
      const pn = mine.length + ks.reduce((s, k) => s + k.pn, 0), pd = mine.filter(fin).length + ks.reduce((s, k) => s + k.pd, 0), p = pct(done, total);
      return { done, total, pn, pd, html: `<details class="pb" data-pbk="${esc(tr.key + '|' + u)}" ${(k => k in (S.pbSt || {}) ? S.pbSt[k] : depth === 0 && roots.length === 1)(tr.key + '|' + u) ? 'open' : ''}><summary>${line(unitTitle(u) || 'Team', p, pd, pn)}</summary>
        <div class="pb-in">${ks.map(k => k.html).join('')}${mine.length ? `<ul class="pb-ppl">${mine.map(person).join('')}</ul>` : ''}</div></details>` };
    };
    const tops = roots.sort((a, b) => byTitle(S.units.find(x => num(x.Id) === a) || {}, S.units.find(x => num(x.Id) === b) || {})).map(u => node(u, 0)), loose = has.get(0) || [];
    const waiting = tr.ts ? tr.ts.filter(t => isOpen(t.Status)) : [];
    return `<div class="pbox"><div class="ch"><h4 style="margin:0">By team</h4>${waiting.length ? `<button type="button" class="btn sm" data-act="remind" data-key="${esc(tr.key)}" ${(S.reminded || {})[tr.key] ? 'disabled' : ''}>${(S.reminded || {})[tr.key] ? 'Reminder sent' : `Remind the ${waiting.length} not done`}</button>` : ''}</div>
      <div class="muted" style="font-size:12.5px">${cl ? 'The percent counts items checked off; the count beside it is people who finished every item. ' : ''}Open a team to see the teams under it and who is and isn't done.</div>
      ${tops.map(t => t.html).join('')}${loose.length ? `<details class="pb"><summary>${line('No team', pct(loose.reduce((s, r) => s + r.done, 0), loose.reduce((s, r) => s + r.total, 0)), loose.filter(fin).length, loose.length)}</summary><div class="pb-in"><ul class="pb-ppl">${loose.map(person).join('')}</ul></div></details>` : ''}</div>`;
  };
  // Remind: a note on each open copy of a team task, so it shows in New for you on their dashboard.
  const remindAll = async (key) => {
    const tr = trackers().find(t => t.key === key); if (!tr || !tr.ts) return;
    const open = tr.ts.filter(t => isOpen(t.Status));
    await Promise.all(open.map(t => logUpdate(t.Id, 'Reminder', `${S.me.Title} sent a reminder: this is still open${t.DueDate ? `, due ${fmtDay(t.DueDate)}` : ''}.`)));
    S.reminded = Object.assign(S.reminded || {}, { [key]: true }); toast(`Reminded ${open.length} ${open.length === 1 ? 'person' : 'people'}`); await loadAll();
  };

  const renderGrid = (tr) => {
    const items = S.items.filter(i => num(i.ChecklistId) === num(tr.c.Id)).sort((a, b) => num(a.SortOrder) - num(b.SortOrder));
    const people = [...new Set(tr.marks.map(m => num(m.MemberId)))];
    const nameOf = (id) => (tr.marks.find(m => num(m.MemberId) === id) || {}).MemberName || '';
    const teamOf = (id) => (tr.marks.find(m => num(m.MemberId) === id) || {}).TeamName || 'Unassigned';
    const teams = [...new Set(people.map(teamOf))].sort();
    const rate = (ms) => { const x = ms.filter(m => m.Status !== 'N/A'); return pct(x.filter(m => m.Status === 'Done').length, x.length); };
    const rollups = teams.length > 1 ? teams.map(t => { const p = rate(tr.marks.filter(m => (m.TeamName || 'Unassigned') === t)); return `<div class="lr"><strong>${esc(t)}</strong><div class="bar"><i style="width:${p}%;${p < 50 ? 'background:#b45309' : ''}"></i></div><span>${p}%</span></div>`; }).join('') : '';
    const cell = (pid, it) => {
      const mk = tr.marks.find(m => num(m.MemberId) === pid && num(m.ItemId) === num(it.Id));
      if (!mk) return `<td>-</td>`;
      const st = mk.Status || 'Open';
      const cls = st === 'Done' ? 'c-done' : st === 'In Progress' ? 'c-prog' : st === 'N/A' ? 'c-na' : '';
      const sym = st === 'Done' ? '&#10003;' : st === 'In Progress' ? '...' : st === 'N/A' ? 'N/A' : '';
      return `<td><button type="button" class="cell ${cls}" title="${esc(st + (mk.Note ? ': ' + mk.Note : ''))}" data-act="markModal" data-id="${mk.Id}">${sym}${mk.Note ? '<span class="dt"></span>' : ''}</button></td>`;
    };
    const body = teams.map(t => {
      const tp = people.filter(p => teamOf(p) === t).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
      const head = `<tr class="tm"><td>${esc(t)} (${tp.length})</td>${items.map(it => { const x = tr.marks.filter(m => num(m.ItemId) === num(it.Id) && tp.includes(num(m.MemberId)) && m.Status !== 'N/A'); return `<td>${x.filter(m => m.Status === 'Done').length}/${x.length}</td>`; }).join('')}<td></td></tr>`;
      return head + tp.map(p => { const r = rate(tr.marks.filter(m => num(m.MemberId) === p)); return `<tr><td>${esc(nameOf(p))}</td>${items.map(it => cell(p, it)).join('')}<td><b>${r}%</b></td></tr>`; }).join('');
    }).join('');
    return `${progHtml(tr) || (rollups ? `<div style="display:flex;flex-direction:column;gap:6px;">${rollups}</div>` : '')}
      <div class="scroll"><table class="mx"><thead><tr><th>Member</th>${items.map(i => `<th>${esc(i.Title)}</th>`).join('')}<th>Done</th></tr></thead><tbody>${body}</tbody></table></div>
      <div class="row"><input id="sb-additem" class="inp grow" maxlength="250" placeholder="Add an item for everyone on this checklist" /><button type="button" id="sb-additem-btn" class="btn" data-id="${tr.c.Id}">Add item</button></div>`;
  };

  /* Where a task sits in someone else's queue, and moving it up.
     Their direct supervisor can move it to the top. Anyone higher in the chain asks that supervisor to agree. */
  const queuePos = (m, tid) => { const keep = S.me, hat = S.hat; try { S.me = m; S.hat = 'all'; const q = myItems().q; const i = q.findIndex(x => x._type === 'task' && num(x.id) === num(tid)); return i < 0 ? 0 : i + 1; } catch (e) { return 0; } finally { S.me = keep; S.hat = hat; } };
  const directOver = (m) => !!m && num((supOf(m) || {}).Id) === num(S.me.Id);
  const BUMP = 'Move up request', BUMP_DONE = /^Move up (agreed|declined)/;
  const bumpOpen = (t) => { const ups = updsOf(num(t.Id)).filter(u => (u.Title === BUMP || BUMP_DONE.test(u.Title))).sort((a, b) => num(a.Id) - num(b.Id)); const last = ups[ups.length - 1]; return last && last.Title === BUMP ? last : null; };
  const bumpsForMe = () => S.tasks.filter(t => isOpen(t.Status) && bumpOpen(t)).filter(t => { const m = ownerMember(t); return m && num((supOf(m) || {}).Id) === num(S.me.Id); });
  const bumpCard = () => { const list = bumpsForMe(); if (!list.length || testPerson()) return '';
    return `<div class="card"><h3>Asked to move work up (${list.length})</h3>${list.map(t => { const u = bumpOpen(t), m = ownerMember(t), pos = queuePos(m, t.Id);
      return `<div class="ch gq"><span><b>${esc(u.AuthorName)}</b> asks to move <button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button> to the top of ${esc(m.Title)}'s list${pos ? ` (now #${pos})` : ''}.${u.Note ? `<span class="muted" style="display:block;font-size:12.5px">${esc(u.Note)}</span>` : ''}</span>
        <span class="row"><button type="button" class="btn sm pri" data-bump="yes" data-id="${t.Id}">Agree</button><button type="button" class="btn sm" data-bump="no" data-id="${t.Id}">Not now</button></span></div>`; }).join('')}</div>`; };
  const posLine = (t) => { const m = ownerMember(t); if (!m) return esc(t.OwnerName || ''); const pos = queuePos(m, t.Id), pend = bumpOpen(t);
    const can = num(m.Id) !== num(S.me.Id) && (directOver(m) || everyoneBelow().some(x => num(x.Id) === num(m.Id)));
    return `<span class="qpos"><b>${esc(m.Title)}</b> <span class="muted">${num(t.PriorityRank) === 1 ? 'top of their dashboard' : pos ? `#${pos} on their dashboard` : t.Status === 'Blocked' ? 'blocked' : ''}</span>${!can || num(t.PriorityRank) === 1 ? '' : pend ? ' <span class="chip t-amb">Asked their supervisor</span>' : directOver(m) ? ` <button type="button" class="lnk" data-bumpgo="${t.Id}">Move to top</button>` : ` <button type="button" class="lnk" data-bumpask="${t.Id}" title="Their supervisor ${esc((supOf(m) || {}).Title || '')} decides">Ask to move up</button>`}</span>`; };
  const renderGroup = (tr) => {
    const waiting = tr.ts.filter(t => isOpen(t.Status));
    let answers = '';
    if (tr.kind === 'Question') {
      const tally = {};
      tr.ts.filter(t => t.Status === 'Done').forEach(t => {
        const u = updsOf(num(t.Id)).filter(x => /^Answer/.test(x.Title)).pop();
        const a = u ? u.Note : '(no text)';
        tally[a] = (tally[a] || 0) + 1;
      });
      answers = Object.keys(tally).length ? `<div class="row">${Object.entries(tally).map(([a, n]) => `<span class="chip t-blue">${esc(a)}: ${n}</span>`).join('')}</div>` : '';
    }
    return `${answers}${progHtml(tr)}<div class="qwait">${waiting.length ? `<span class="muted">Waiting on ${waiting.length}:</span> ${waiting.map(posLine).join('')}` : '<span class="muted">Everyone is done.</span>'}</div>
      ${tr.kind === 'Question' ? `<div class="scroll"><table><thead><tr><th>Name</th><th>Team</th><th>Answer</th></tr></thead><tbody>${tr.ts.map(t => { const u = updsOf(num(t.Id)).filter(x => /^Answer/.test(x.Title)).pop(); return `<tr><td>${esc(t.OwnerName)}</td><td>${esc(t.TeamName)}</td><td>${t.Status === 'Done' ? esc(u ? u.Note : 'Answered') : '<span class="muted">Waiting</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : ''}`;
  };

  const renderBoard = () => {
    const lv = levelSet();
    const trs = trackers();
    const cur = trs.find(t => t.key === S.boardKey) || trs[0];
    const cards = trs.length ? `<div class="gl">${trs.map(t => { const p = pct(t.done, t.total); return `<button type="button" class="gcard" data-act="board" data-key="${esc(t.key)}" aria-current="${t === cur}"><div class="ch"><span class="t">${esc(t.title)}</span><b>${p}%</b></div><div class="muted">${esc(t.kind)}${t.due ? ', due ' + esc(fmtDay(t.due)) : ''} (${t.done}/${t.total})</div><div class="bar" style="flex:none"><i style="width:${p}%"></i></div></button>`; }).join('')}</div>` : `<div class="muted">No active trackers yet.</div>`;
    const detail = cur ? `<div class="card"><div class="ch"><div><h3>${esc(cur.title)}</h3><div class="muted">${esc(cur.kind)} · ${cur.done} of ${cur.total} done</div></div><b style="font-size:20px">${pct(cur.done, cur.total)}%</b></div>${cur.kind === 'Checklist' ? renderGrid(cur) : renderGroup(cur)}</div>` : '';

    const open = S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && t.Kind !== 'RFI' && t.Kind !== 'Mass' && atLevel(t, lv) && (S.boardLane === 'All' || t.Lane === S.boardLane)).sort((a, b) => scoreItem(b) - scoreItem(a));
    const openIds = new Set(open.map(t => num(t.Id)));
    [...S.sel].forEach(id => { if (!openIds.has(id)) S.sel.delete(id); });
    const taskRows = open.map(t => {
      const r = rollupOf(t.Id);
      return `<tr>
        <td><input type="checkbox" data-sel="${t.Id}" ${S.sel.has(num(t.Id)) ? 'checked' : ''} aria-label="Select ${esc(t.Title)}" /></td>
        <td><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${t.IsCUI ? '[CUI] ' : ''}${esc(t.Title)}</button>${unreadDot(t.Id)}${r ? ` <span class="chip t-grn">${r.pct}%</span>` : ''}</td>
        <td>${num(t.AssignedSeatId) ? 'Seat: ' + esc(seatTitle(t.AssignedSeatId)) : esc(t.OwnerName || 'Unassigned')}</td>
        <td>${esc(t.Lane)}</td><td>${num(t.Effort) || 1}</td><td>${t.Status === 'Blocked' ? '<span class="chip t-red">Blocked</span>' : esc(t.Status)}</td>
        <td>${t.DueDate ? (daysLeft(t.DueDate) < 0 ? '<span class="chip t-red">' + esc(fmtDay(t.DueDate)) + '</span>' : esc(fmtDay(t.DueDate))) : '-'}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="7" class="muted">No open tasks in this lane.</td></tr>`;
    const wlB = workload();
    const bulk = `<div class="bulk"><strong id="bk-n">${S.sel.size} selected</strong>
      <select id="bk-stat" class="sel" aria-label="Set status"><option value="">Status...</option>${['Open', 'In Progress', 'Done', 'Cancelled'].map(x => `<option>${x}</option>`).join('')}</select>
      <select id="bk-lane" class="sel" aria-label="Set lane"><option value="">Lane...</option>${LANES.map(x => `<option>${x}</option>`).join('')}</select>
      <select id="bk-prio" class="sel" aria-label="Set priority"><option value="">Priority...</option>${PRIOS.map(x => `<option>${x}</option>`).join('')}</select>
      <input id="bk-due" type="date" class="inp" aria-label="Set due date" />
      <select id="bk-owner" class="sel" aria-label="Assign to"><option value="">Assign to...</option>${scopedMembers().slice().sort(byRank).map(m => `<option value="${m.Id}">${esc(m.Title)}${esc(loadLabel(wlB, m.Id))}</option>`).join('')}</select>
      <input id="bk-note" class="inp" maxlength="250" placeholder="Note (needed to cancel)" />
      <button type="button" id="bk-apply" class="btn sm pri">Apply to selected</button></div>`;

    return `
      <div class="ch"><div><h2 style="font-size:21px">All open tasks</h2></div>${depthSeg()}</div>
      ${cards}${detail}
      <div class="card">
        <div class="ch"><h3>Open tasks (${open.length})</h3><select id="sb-lane" class="sel" style="width:auto;">${['All', ...LANES].map(l => `<option ${S.boardLane === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${bulk}
        <div class="scroll"><table><thead><tr><th><input type="checkbox" id="bk-all" aria-label="Select all" /></th><th>Title</th><th>Owner / Seat</th><th>Lane</th><th>Points</th><th>Status</th><th>Due</th></tr></thead><tbody>${taskRows}</tbody></table></div>
      </div>
`;
  };

  /* ===== Overview (leaders: everything at a glance) ===== */
  const scopeLabel = () => { const t = myTeams(); return t ? [...t].join(', ') : 'Whole work center'; };
  const winSel = () => `<select id="wl-win" class="sel" style="width:auto;" aria-label="Workload window">${Object.entries(WINDOWS).map(([k, v]) => `<option value="${k}" ${S.wlWin === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
  const dueChip = (t) => { const d = daysLeft(t.DueDate); return d === null ? '<span class="muted">No due date</span>' : d < 0 ? `<span class="chip t-red">Overdue ${esc(fmtDay(t.DueDate))}</span>` : d === 0 ? '<span class="chip t-amb">Due today</span>' : `<span class="chip">${esc(fmtDay(t.DueDate))}</span>`; };
  const ownerOf = (t) => num(t.AssignedSeatId) ? `Seat: ${esc(seatTitle(t.AssignedSeatId))}` : esc(t.OwnerName || 'Unassigned');

  /* ===== Timelines: one line of events and comments for a task, a whole effort, or a watch item ===== */
  const COMMENT = 'Comment';
  const effortRoot = (t) => { let r = t, g = 0; while (r && num(r.ParentTaskId) && g++ < 30) { const p = taskById(r.ParentTaskId); if (!p) break; r = p; } return r; };
  const effortTasks = (root) => { const out = [root], q = [root]; while (q.length) { const x = q.shift(); childrenOf(x.Id).forEach(k => { if (!out.includes(k)) { out.push(k); q.push(k); } }); } return out; };
  const whenTxt = (v) => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? esc(v) : esc(d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })); };
  const trailHtml = (ups, onTask) => ups.length ? `<div class="trail">${ups.map(u => { const t = onTask && taskById(u.TaskId), c = u.Title === COMMENT;
    return `<div class="tl ${c ? 'cmt' : ''}"><div class="tl-h"><b>${esc(u.AuthorName || '')}</b> <span class="muted">${whenTxt(u.CreatedAt || u.Created)}</span>${t ? ` <button type="button" class="lnk tl-on" data-act="openModal" data-id="${t.Id}">on ${esc(t.Title)}${t.OwnerName ? ' (' + esc(t.OwnerName) + ')' : ''}</button>` : ''}</div>
      ${c ? `<div class="tl-b">${esc(u.Note)}</div>` : `<div class="tl-b"><span class="tl-k">${esc(u.Title)}</span>${u.Note ? ' ' + esc(u.Note) : ''}</div>`}</div>`; }).join('')}</div>` : '<div class="muted">Nothing yet.</div>';
  const taskTrail = (t, whole) => {
    const ids = whole ? effortTasks(effortRoot(t)).map(x => num(x.Id)) : [num(t.Id)];
    return ids.flatMap(id => updsOf(id)).filter(u => u.Title !== CHECK).sort((a, b) => String(b.CreatedAt || b.Created || '').localeCompare(String(a.CreatedAt || a.Created || '')) || num(b.Id) - num(a.Id));
  };
  const watchCol = () => !S.updates.length || hasCol(S.updates, 'WatchId');
  const watchTrail = (wid) => S.updates.filter(u => num(u.WatchId) === num(wid)).sort((a, b) => num(b.Id) - num(a.Id));
  const logWatch = (wid, title, note) => watchCol() ? spCreate(L.updates, { Title: String(title).slice(0, 250), TaskId: 0, WatchId: num(wid), AuthorName: asWho(), Note: note || '', CreatedAt: new Date().toISOString() }).catch(() => {}) : Promise.resolve();
  const renderWatchModal = () => {
    const w = S.watch.find(x => num(x.Id) === num(S.modal.id)); if (!w) return '';
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Watch item">
      <div class="ch"><h3><span class="rag rag-${esc(w.Severity)}"></span> ${esc(w.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="row"><span class="chip">${esc(w.Severity)}</span>${w.ChainOnly ? '<span class="chip">Chain only</span>' : ''}<span class="muted">${esc(w.OwnerName || '')}${w.TeamName ? ', ' + esc(w.TeamName) : ''}${w.NextCheck ? ', next check ' + esc(fmtDay(w.NextCheck)) : ''}</span></div>
      ${w.Note ? `<div class="focus" style="font-size:13px">${esc(w.Note)}</div>` : ''}
      ${w.Active !== false ? `<div class="row"><span class="muted">Set to</span>${['Green', 'Amber', 'Red'].map(x => `<button type="button" class="btn sm ${x === w.Severity ? 'pri' : ''}" data-wsev="${x}" data-id="${w.Id}">${x}</button>`).join('')}<button type="button" class="btn sm" data-wclose="${w.Id}">Close it</button></div>` : '<div class="muted">Closed.</div>'}
      <h4>Comment trail</h4>
      ${watchCol() ? `<div class="row"><input id="wt-cmt" class="inp grow" maxlength="1000" placeholder="Add a comment or status update..." /><button type="button" class="btn pri sm" id="wt-post" data-id="${w.Id}">Post</button></div>` : '<div class="muted" style="font-size:12px">Comments need the Ech_TaskUpdates.WatchId column. A site owner adds it with the list checker.</div>'}
      ${trailHtml(watchTrail(w.Id))}
    </div></div>`;
  };
  // Overview tiles open a list of what they count.
  const DRILL = { openall: 'Open tasks', overdueall: 'Overdue', blockedall: 'Blocked', open: 'Open tasks', overdue: 'Overdue', blocked: 'Blocked', due3: 'Due in 3 days', done: 'Done in the last 7 days', over: 'People overloaded', room: 'People with room', vacant: 'Vacant seats' };
  const lastWord = (t) => { const u = taskTrail(t, false)[0]; return u ? `<b>${esc(u.AuthorName || '')}</b>: ${esc(u.Title === COMMENT ? u.Note : u.Title + (u.Note ? ' ' + u.Note : '')).slice(0, 160)} <span class="muted">${whenTxt(u.CreatedAt || u.Created)}</span>` : '<span class="muted">No updates</span>'; };
  // Keys: a tile ("overdue"), a tile for one team ("overdue@Systems"), or the parts of a big task, for one team ("sub:12@Systems").
  const drillHtml = (full, sets) => {
    const at = String(full).indexOf('@'), key = at < 0 ? full : full.slice(0, at), team = at < 0 ? null : full.slice(at + 1);
    const sub = /^sub:\d+$/.test(key) ? taskById(key.slice(4)) : null;
    let x = sub ? childrenOf(sub.Id) : sets[key]; if (!x) return '';
    if (team !== null) { const nm = (S._roll || {})[team] || new Set([team]); x = x.filter(t => nm.has(t.TeamName || 'Unassigned')); }
    const title = (sub ? `Parts of ${sub.Title}` : DRILL[key]) + (team !== null ? ` in ${team}` : '');
    let body = '';
    if (key === 'vacant') body = x.length ? `<div class="row">${x.map(p => `<span class="chip">${esc(p.Title)} <span class="muted">${esc(unitTitle(p.UnitId))}</span></span>`).join('')}</div>` : '<div class="muted">Every seat is filled.</div>';
    else if (key === 'over' || key === 'room') body = x.length ? `<div class="scroll"><table><thead><tr><th>Person</th><th>Team</th><th>Load</th><th>Open tasks</th></tr></thead><tbody>${x.map(p => `<tr><td><button type="button" class="lnk" data-act="wlPerson" data-id="${p.m.Id}">${esc(p.m.Title)}</button></td><td>${esc(p.m.TeamName || '')}</td><td style="min-width:140px">${bar(Math.min(p.util, 150) / 1.5, p.band.color)} <span class="chip ${p.band.cls}">${p.util}%</span></td><td>${p.tasks.length}</td></tr>`).join('')}</tbody></table></div>` : '<div class="muted">Nobody right now.</div>';
    else body = x.length ? `<div class="scroll"><table><thead><tr><th>Task</th><th>Owner</th><th>Status</th><th>Due</th><th>Latest</th></tr></thead><tbody>${x.slice().sort((a, b) => scoreItem(b) - scoreItem(a)).map(t => `<tr><td><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${t.IsCUI ? '[CUI] ' : ''}${esc(t.Title)}</button>${num(t.ParentTaskId) ? `<div class="muted" style="font-size:12px">Part of ${esc((effortRoot(t) || {}).Title || '')}</div>` : ''}</td><td>${ownerOf(t)}</td><td>${t.Status === 'Blocked' ? '<span class="chip t-red">Blocked</span>' : esc(t.Status)}</td><td>${dueChip(t)}</td><td style="max-width:360px;font-size:13px">${t.Status === 'Blocked' && blockNote(t) ? `<b>Waiting on:</b> ${esc(blockNote(t))}` : lastWord(t)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="muted">Nothing here.</div>';
    return `<div class="card drill" id="drill"><div class="ch"><h3>${esc(title)} (${x.length})</h3><button type="button" class="btn sm" data-drill="">Close</button></div>${body}${key !== 'vacant' && key !== 'over' && key !== 'room' && x.length ? '<div class="muted" style="font-size:12px">Open a task to see its whole timeline and add a comment.</div>' : ''}</div>`;
  };

  // "My level" on Overview and Status board: work done by me and my next tier, plus anything I handed out.
  // "Everyone below" (or someone who leads nothing): the whole area, as before.
  const levelSet = () => isLead() && !deep() && everyoneBelow().length > nextTier().length ? new Set(careBelow().concat([S.me]).map(m => num(m.Id))) : null;
  const atLevel = (t, lv) => !lv ? inScope(t.TeamName) : lv.has(num(doerOf(t))) || num(t.DelegatedById) === num(S.me.Id);
  // Each team without a row goes to its nearest team above that has one, so nothing is counted twice.
  const rollTeams = (shown, all) => { const have = new Set(shown.map(T => T.team)), home = {}; S._roll = {};
    all.filter(x => !have.has(x.team)).forEach(x => { let u = S.units.find(y => String(y.Title) === x.team), g = 0;
      while (u && g++ < 40) { const p = parentOf(u.Id); u = p ? S.units.find(y => num(y.Id) === num(p)) : null; if (u && have.has(String(u.Title))) { home[x.team] = String(u.Title); break; } } });
    return shown.map(T => { const add = all.filter(x => home[x.team] === T.team), R = Object.assign({}, T, { names: new Set([T.team, ...add.map(x => x.team)]), incl: add.map(x => x.team) });
      add.forEach(x => { R.people += x.people; R.pts += x.pts; R.cap += x.cap; R.over += x.over; });
      if (add.length) { R.util = pct(R.pts, R.cap); R.band = bandOf(R.util); } S._roll[T.team] = R.names; return R; }); };
  const renderOverview = () => {
    const lv = levelSet(), wl0 = workload();
    const wl = lv ? Object.assign({}, wl0, { people: wl0.people.filter(p => lv.has(num(p.m.Id))), teams: wl0.teams.filter(T => [...lv].some(id => ((S.members.find(m => num(m.Id) === id) || {}).TeamName || 'Unassigned') === T.team)) }) : wl0;
    const scope = S.tasks.filter(t => t.Kind !== 'Personal' && atLevel(t, lv));
    const open = scope.filter(t => isOpen(t.Status));
    const late = (t) => daysLeft(t.DueDate) !== null && daysLeft(t.DueDate) < 0;
    const overdue = open.filter(late), blocked = open.filter(t => t.Status === 'Blocked');
    const due3 = open.filter(t => { const d = daysLeft(t.DueDate); return d !== null && d >= 0 && d <= 3; });
    const doneWk = scope.filter(t => t.Status === 'Done' && localDay(t.CompletedAt || '') >= addDays(-7));
    const live = activeAssignments();
    const seats = S.positions.filter(p => inScope(unitTitle(p.UnitId)));
    const vacant = seats.filter(p => !live.some(a => num(a.PositionId) === num(p.Id)));
    const covOut = seatsOut().filter(o => !o.cover);
    const ending = live.filter(a => a.AssignType !== 'Primary' && a.EndDate && daysLeft(a.EndDate) <= 3 && inScope(unitTitle(a.UnitId)));
    const over = lv ? overBelow(wl0) : wl.people.filter(p => p.util > 110), room = wl.people.filter(p => p.util < 50);
    const tile = (n, label, cls, key) => `<button type="button" class="tile ${n && cls ? cls : ''} ${S.drill === key ? 'is-sel' : ''}" data-drill="${S.drill === key ? '' : key}" aria-pressed="${S.drill === key}" title="Show these"><b>${n}</b><span>${label}</span></button>`;
    // Team rows always count the whole team, so Open and Overdue match the Load column beside them, on either level.
    const openAll = lv ? S.tasks.filter(t => t.Kind !== 'Personal' && inScope(t.TeamName) && isOpen(t.Status)) : open;
    const lateAll = lv ? openAll.filter(late) : overdue, blkAll = lv ? openAll.filter(t => t.Status === 'Blocked') : blocked;
    // One rule for team rows on every page: a row counts its team and the teams under it that have no row of their own here.
    const rows = rollTeams(wl.teams, wl0.teams);
    const teamRows = rows.map(T => {
      const ot = openAll.filter(t => T.names.has(t.TeamName || 'Unassigned'));
      const K = (k) => lv ? k + 'all' : k;
      const cnt = (n, k0, cls) => { const k = K(k0); return n ? `<button type="button" class="chip ${cls}" data-drill="${S.drill === `${k}@${T.team}` ? '' : esc(`${k}@${T.team}`)}" aria-pressed="${S.drill === `${k}@${T.team}`}" title="Show these">${n}</button>` : '0'; };
      return `<tr><td><strong>${esc(T.team)}</strong><div class="muted">${T.people} ${T.people === 1 ? 'person' : 'people'}${T.incl.length ? `, incl. ${esc(T.incl.join(', '))}` : ''}</div></td><td data-l="Open">${cnt(ot.length, 'open', '')}</td>
        <td data-l="Overdue">${cnt(ot.filter(late).length, 'overdue', 't-red')}</td>
        <td data-l="Blocked">${cnt(ot.filter(t => t.Status === 'Blocked').length, 'blocked', 't-red')}</td>
        <td data-l="Load" style="min-width:140px">${bar(T.util, T.band.color)}</td><td data-l="Points">${T.pts}/${T.cap} points</td><td data-l="Band"><span class="chip ${T.band.cls}">${T.band.label} ${T.util}%</span>${overChip(T)}</td></tr>`;
    }).join('') || '<tr><td colspan="7" class="muted">No teams in scope.</td></tr>';

    const intents = open.filter(t => t.Kind === 'Intent' || childrenOf(t.Id).length).sort((a, b) => String(a.DueDate || '9').localeCompare(String(b.DueDate || '9')));
    const intentHtml = intents.map(t => {
      const r = rollupOf(t.Id) || { done: 0, total: 0, pct: 0 }, kids = childrenOf(t.Id), byTeam = {};
      kids.forEach(k => { const g = byTeam[k.TeamName || 'Unassigned'] = byTeam[k.TeamName || 'Unassigned'] || [0, 0]; g[1]++; if (k.Status === 'Done') g[0]++; });
      return `<div class="ev"><div class="ch"><div><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${t.IsCUI ? '[CUI] ' : ''}${esc(t.Title)}</button> <span class="muted">${ownerOf(t)}</span></div>${dueChip(t)}</div>
        <div class="lr"><span>${r.done}/${r.total} done</span>${bar(r.pct, 'var(--acc)')}<b>${r.pct}%</b></div>
        ${Object.keys(byTeam).length ? `<div class="row">${Object.entries(byTeam).map(([k, g]) => `<button type="button" class="chip ${g[0] === g[1] ? 't-grn' : ''}" data-drill="${esc(`sub:${t.Id}@${k}`)}" title="Show ${esc(k)}'s parts">${esc(k)} ${g[0]}/${g[1]}</button>`).join('')}</div>` : '<div class="muted">Not broken down yet.</div>'}</div>`;
    }).join('') || '<div class="muted">No open intents or broken-down tasks. Create an Intent on the New tab, then break it down.</div>';

    const trs = trackers();
    const trHtml = trs.map(x => { const p = pct(x.done, x.total); return `<div class="lr"><button type="button" class="lnk" data-act="gotoBoard" data-key="${esc(x.key)}">${esc(x.title)}</button>${bar(p, p === 100 ? '#16a34a' : 'var(--acc)')}<span>${x.done}/${x.total} (${p}%)</span></div>`; }).join('') || '<div class="muted">No checklists, team tasks, or questions open.</div>';

    const attention = [...overdue, ...blocked.filter(t => !late(t))].sort((a, b) => scoreItem(b) - scoreItem(a));
    const attHtml = attention.slice(0, 12).map(t => `<tr><td><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${t.IsCUI ? '[CUI] ' : ''}${esc(t.Title)}</button></td><td>${ownerOf(t)}</td><td>${t.Status === 'Blocked' ? '<span class="chip t-red">Blocked</span>' : esc(t.Status)}</td><td>${dueChip(t)}</td></tr>`).join('');

    const watchLive = S.watch.filter(w => w.Active !== false && (!w.ChainOnly || isLead()) && inScope(w.TeamName || S.me.TeamName));
    const rag = (s) => watchLive.filter(w => w.Severity === s).length;
    const ragBtn = (s, cls) => `<button type="button" class="chip ${cls}" data-wfil="${s}" aria-pressed="${S.watchFil === s}" title="${S.watchFil === s ? 'Show all' : `Show only ${s}`}">${s} ${rag(s)}</button>`;
    const watchShown = watchLive.filter(w => !S.watchFil || w.Severity === S.watchFil);
    const pinned = S.tasks.filter(t => t.IsPinned && isOpen(t.Status) && atLevel(t, lv)).slice(0, 5);

    return `
      <div class="ch"><div><h2 style="font-size:21px">Overview</h2>${lv ? '' : `<div class="muted">${esc(scopeLabel())}</div>`}</div><div class="row">${depthSeg()}${winSel()}<button type="button" class="btn" data-nav="snapshot" title="One page for a staff meeting, ready to print">Print snapshot</button></div></div>
      ${focusHtml() || (focusTargets().length ? '<div class="row"><button type="button" class="btn sm" data-act="focusEd">Set a focus</button><span class="muted" style="font-size:12.5px">Tell your people what to put first for a while. Tasks in that lane move up on their dashboards.</span></div>' : '')}
      <div class="tiles">
        ${tile(open.length, 'Open tasks', '', 'open')}${tile(overdue.length, 'Overdue', 'bad', 'overdue')}${tile(blocked.length, 'Blocked', 'bad', 'blocked')}
        ${tile(due3.length, 'Due in 3 days', 'warn', 'due3')}${tile(doneWk.length, 'Done last 7 days', '', 'done')}
        ${tile(over.length, lv ? 'People overloaded (everyone under you)' : 'People overloaded', 'bad', 'over')}${tile(room.length, 'People with room', '', 'room')}${tile(vacant.length, 'Vacant seats', 'warn', 'vacant')}${covOut.length ? `<button type="button" class="tile warn" data-act="goto" data-view="coverage" id="ov-covout" title="Open Coverage"><b>${covOut.length}</b><span>Seat holder out, nobody acting</span></button>` : ''}
      </div>
      ${lv && (lateAll.length > overdue.length || blkAll.length > blocked.length) ? `<div class="focus lv-all" id="ov-all-line"><span>These numbers are for your level. Every team under you has <b>${lateAll.length} overdue</b> and <b>${blkAll.length} blocked</b>, out of ${openAll.length} open.</span><button type="button" class="btn sm" data-depth="all">See every team</button></div>` : ''}
      ${S.drill ? drillHtml(S.drill, { open, overdue, blocked, due3, done: doneWk, over, room, vacant, openall: openAll, overdueall: lateAll, blockedall: blkAll }) : ''}
      <div class="card"><div class="ch"><h3>Teams</h3><button type="button" class="btn sm" data-act="goto" data-view="workload">Open workload</button></div>
        <div class="scroll"><table class="ov-teams"><thead><tr><th>Team</th><th>Open</th><th>Overdue</th><th>Blocked</th><th>Load</th><th>Points</th><th>Band</th></tr></thead><tbody>${teamRows}</tbody></table></div></div>
      <div class="cols">
        <div class="stk">
          <div class="card"><h3>Big goals and big tasks (${intents.length})</h3>${intentHtml}</div>
          <div class="card"><h3>Needs attention (${attention.length})</h3>${attHtml ? `<div class="scroll"><table><thead><tr><th>Task</th><th>Owner</th><th>Status</th><th>Due</th></tr></thead><tbody>${attHtml}</tbody></table></div>` : '<div class="muted">Nothing overdue or blocked.</div>'}</div>
        </div>
        <div class="stk">
          <div class="card"><h3>Checklists, team tasks, questions</h3>${trHtml}</div>
          <div class="card"><h3>Due in 3 days (${due3.length})</h3>${due3.slice(0, 8).map(t => `<div class="ch"><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button><span class="muted">${ownerOf(t)}, ${esc(fmtDay(t.DueDate))}</span></div>`).join('') || '<div class="muted">Nothing due in the next 3 days.</div>'}</div>
          <div class="card"><div class="ch"><h3>Coverage</h3><button type="button" class="btn sm" data-act="goto" data-view="coverage">Open coverage</button></div>
            ${vacant.length ? `<div><strong>Vacant:</strong> ${vacant.map(v => esc(v.Title)).join(', ')}</div>` : ''}
            ${covOut.map(o => `<div><strong>${esc(o.p.Title)}:</strong> ${esc(o.a.MemberName)} out ${esc(fmtDay(startOf(o.x)))}${endOf(o.x) !== startOf(o.x) ? ' to ' + esc(fmtDay(endOf(o.x))) : ''}, <span class="t-red-txt">nobody acting</span></div>`).join('')}
            ${!vacant.length && !covOut.length ? '<div class="muted">Every seat is filled, and no seat holder is out in the next 14 days without someone acting.</div>' : ''}
            ${ending.map(a => `<div class="muted">${esc(a.MemberName)} covering ${esc(a.PositionName)} ends ${esc(fmtDay(a.EndDate))}</div>`).join('')}
          </div>
          ${pinned.length ? `<div class="card"><h3>Pinned (${pinned.length}/5)</h3><div class="row">${pinned.map(p => `<button type="button" class="btn sm" data-act="openModal" data-id="${p.Id}">${esc(p.Title)}</button>`).join('')}</div></div>` : ''}
          <div class="card" id="ov-watch"><h3>Watch items</h3><div class="row">${ragBtn('Red', 't-red')}${ragBtn('Amber', 't-amb')}${ragBtn('Green', 't-grn')}</div>
            ${S.watchFil && !watchShown.length ? `<div class="muted">No ${esc(S.watchFil)} watch items.</div>` : ''}${watchShown.slice().sort((a, b) => ['Red', 'Amber', 'Green'].indexOf(a.Severity) - ['Red', 'Amber', 'Green'].indexOf(b.Severity)).map(w => `<div><span class="rag rag-${esc(w.Severity)}"></span> <button type="button" class="lnk" data-act="watch" data-id="${w.Id}"><strong>${esc(w.Title)}</strong></button> <span class="muted">${esc(w.Note || '')}${watchTrail(w.Id).length ? ` · ${watchTrail(w.Id).length} comment${watchTrail(w.Id).length === 1 ? '' : 's'}` : ''}</span></div>`).join('')}
            <details class="wi-new"${S.wiOpen ? ' open' : ''}><summary class="btn sm">Add a watch item</summary>
              <div class="fg"><input id="wi-title" class="inp" placeholder="New watch item..." aria-label="New watch item" /><select id="wi-sev" class="sel" aria-label="State"><option>Amber</option><option>Red</option><option>Green</option></select></div>
              <div class="row"><input id="wi-note" class="inp grow" placeholder="Short status note..." aria-label="Status note" /><label style="font-size:12px;"><input type="checkbox" id="wi-chain" /> Chain only</label><button type="button" id="wi-add" class="btn pri sm">Add</button></div></details></div>
        </div>
      </div>`;
  };

  /* ===== Workload balance ===== */
  const renderWorkload = () => {
    const wl0 = workload(), care = isAdmin() && !isLead() ? null : new Set(careBelow().concat([S.me]).map(m => num(m.Id)));
    const wl = care ? Object.assign({}, wl0, { people: wl0.people.filter(p => care.has(num(p.m.Id))) }) : wl0;
    const ppl = wl.people.slice().sort((a, b) => b.util - a.util || String(a.m.Title).localeCompare(b.m.Title));
    const sugg = suggestMoves(wl);
    const moveOpts = (exceptId) => wl.people.filter(p => num(p.m.Id) !== num(exceptId)).sort((a, b) => a.util - b.util)
      .map(p => `<option value="${p.m.Id}">${esc(p.m.Title)}${esc(loadLabel({ people: [p] }, p.m.Id))}</option>`).join('');
    const rows = ppl.map(p => {
      const id = num(p.m.Id), openRow = S.wlOpen === id;
      const drill = openRow ? `<tr><td colspan="6" style="background:var(--soft)">${p.tasks.map(t => `<div class="ch" style="padding:5px 0;border-bottom:1px solid var(--line)">
          <div><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${t.IsCUI ? '[CUI] ' : ''}${esc(t.Title)}</button> <span class="chip">${effortOf(t)} ${effortOf(t) === 1 ? 'point' : 'points'}</span> ${dueChip(t)} ${num(t.AssignedSeatId) ? `<span class="chip">Seat: ${esc(seatTitle(t.AssignedSeatId))}</span>` : ''}</div>
          ${num(t.AssignedSeatId) ? '<span class="muted">Seat task: follows the seat holder</span>' : `<div class="row"><select id="wlm-${t.Id}" class="sel" style="width:auto;max-width:260px" aria-label="Move to">${moveOpts(id)}</select><button type="button" class="btn sm" data-act="wlMove" data-id="${t.Id}">Move</button></div>`}
        </div>`).join('') || '<span class="muted">No open work in this window.</span>'}</td></tr>` : '';
      return `<tr><td><button type="button" class="lnk" data-act="wlOpen" data-id="${id}" aria-expanded="${openRow}">${esc(p.m.Title)}</button><div class="muted">${esc(p.m.TeamName || '')}</div></td>
        <td style="min-width:160px">${bar(p.util, p.band.color)}</td><td>${p.pts}/${p.cap} points</td>
        <td>${(() => { const v = verdictOf(p); return `<span class="chip ${v.cls}"${v.ck ? ` title="From the workload check-in. Points say ${esc(p.band.label)} ${p.util}%."` : ''}>${esc(v.label)}${v.ck ? '' : ' ' + p.util + '%'}</span>`; })()}</td><td>${p.tasks.length} ${p.tasks.length === 1 ? "task" : "tasks"}</td>
        <td><button type="button" class="btn sm" data-act="wlOpen" data-id="${id}">${openRow ? 'Hide' : 'Show'} tasks</button></td></tr>${drill}`;
    }).join('') || '<tr><td colspan="6" class="muted">No people in scope.</td></tr>';

    return `
      <div class="ch"><div><h2 style="font-size:21px">Workload balance</h2><div class="muted">${esc(scopeLabel())}. Only tasks with no subtasks count, so nothing is counted twice.${care && !deep() ? ' Showing your team and the leads right under you.' : ''}</div></div><div class="row">${care ? depthSeg() : ''}${winSel()}</div></div>
      ${(() => { if (!care || deep()) return ''; const hid = overBelow(wl0).filter(p => !care.has(num(p.m.Id))); return hid.length ? `<div class="focus" id="wl-hidden-over"><span>Below your level, ${overLine(hid)}</span><button type="button" class="btn sm" data-depth="all">Show everyone below</button></div>` : ''; })()}
      <div class="card"><h3>Teams</h3>${wl.teams.map(T => `<div class="lr"><strong>${esc(T.team)}</strong>${bar(T.util, T.band.color)}<span>${T.pts}/${T.cap} points <span class="chip ${T.band.cls}">${T.band.label} ${T.util}%</span>${overChip(T)}</span></div>`).join('')}</div>
      <div class="card"><div class="ch"><h3>Suggested moves (${sugg.length})</h3><span class="muted">From people over 85% to people under 50%${ckOn() ? ' (never to someone the check-in calls Too much, and Has room before Busy)' : ''}, same team first. Training and CBTs are never moved.</span></div>
        ${sugg.map(s => `<div class="ch" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>Move <strong>${esc(s.t.Title)}</strong> (${s.e} ${s.e === 1 ? 'point' : 'points'}) from ${esc(s.from.m.Title)} (${s.from.util}%) to ${esc(s.to.m.Title)} (${s.to.util}%)</span><button type="button" class="btn sm pri" data-act="wlSuggest" data-id="${s.t.Id}" data-to="${s.to.m.Id}">Move it</button></div>`).join('') || (() => { const over = ppl.filter(p => p.util > 85), lvl = isLead() && !deep() ? ' at your level' : '';
          let more = 0; if (lvl) { const all = new Set(everyoneBelow().concat([S.me]).map(m => num(m.Id))); more = suggestMoves(Object.assign({}, wl0, { people: wl0.people.filter(p => all.has(num(p.m.Id))) })).length; }
          return `<div class="muted">Nothing to suggest${lvl}. ${over.length ? `${over.length} ${over.length === 1 ? 'person is' : 'people are'} over 85%, but nobody${lvl} is under 50% with room for their work.` : `No one${lvl} is over 85%.`}${more ? ` <button type="button" class="lnk" data-depth="all">${more} suggestion${more === 1 ? '' : 's'} for everyone below you</button>` : ''}</div>`; })()}</div>
      ${wl.orphanSeat.length ? `<div class="focus">Seat tasks with no one in the seat: ${wl.orphanSeat.map(t => `<button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button> (${esc(seatTitle(t.AssignedSeatId))})`).join(', ')}. Fill the seat on the People and teams tab.</div>` : ''}
      ${ckLeadCard(ppl.map(p => p.m).filter(m => num(m.Id) !== num(S.me.Id)))}
      <div class="card"><h3>People (${ppl.length})</h3>
        <div class="scroll"><table><thead><tr><th>Person</th><th>Load</th><th>Points</th><th>Doing</th><th>Open</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="muted">Doing shows the check-in's Busy or Too much when the person or their week says so; otherwise the points band. Bands: Available under 50%, Loaded 50 to 85%, Full 85 to 110%, Overloaded over 110%. Capacity is weekly points per person (default ${defaultCap()}${adminView() ? ', change it on the People and teams tab' : ''}).</div>
      </div>`;
  };

  /* ===== Coverage ===== */
  /* Seats whose holder is out (leave, TDY, pass, quarters, training: a full day on the Calendar) in the next 14 days,
     with nobody acting or filling in for that stretch. Overview counts them and Coverage lists them with Cover it. */
  const covSeats = () => S.positions.filter(p => adminView() || inScope(unitTitle(p.UnitId)));
  const seatsOut = (days) => { const live = activeAssignments(), last = addDays(days || 14), out = [];
    covSeats().forEach(p => { live.filter(a => num(a.PositionId) === num(p.Id) && a.AssignType === 'Primary').forEach(a => {
      S.absences.filter(x => num(x.MemberId) === num(a.MemberId) && fullDay(x) && endOf(x) >= todayStr() && startOf(x) <= last).sort(byStart).forEach(x => {
        const cover = coverAssignments().find(c => num(c.PositionId) === num(p.Id) && c.AssignType !== 'Primary' && num(c.MemberId) !== num(a.MemberId) && (!c.EndDate || String(c.EndDate).slice(0, 10) >= endOf(x)) && (!asgStart(c) || asgStart(c) <= startOf(x)));
        out.push({ p, a, x, cover }); }); }); });
    return out; };
  const renderCoverage = () => {
    // Older assignments may have no UnitId: use the seat's team then, so a lead can still see and end them.
    const seen = (a) => adminView() || inScope(unitTitle(num(a.UnitId) || num((S.positions.find(p => num(p.Id) === num(a.PositionId)) || {}).UnitId))) || num(a.MemberId) === num(S.me.Id);
    const live = activeAssignments().filter(seen), ahead = upcomingAssignments().filter(seen);
    const myPrimary = myAssignments().filter(a => a.AssignType === 'Primary');
    const outs = seatsOut(), pre = S.covPre || {};
    const outRows = outs.map(o => `<tr><td><strong>${esc(o.p.Title)}</strong></td><td>${esc(o.a.MemberName)}</td><td>${esc(o.x.Kind)}, ${esc(fmtDay(startOf(o.x)))}${endOf(o.x) !== startOf(o.x) ? ' to ' + esc(fmtDay(endOf(o.x))) : ''}</td>
      <td>${o.cover ? `<span class="chip t-grn">${esc(o.cover.MemberName)}</span>` : '<span class="chip t-red">Nobody</span>'}</td>
      <td>${o.cover ? '' : `<button type="button" class="btn sm pri" data-covit="${o.p.Id}" data-start="${esc(startOf(o.x))}" data-end="${esc(endOf(o.x))}">Cover it</button>`}</td></tr>`).join('');
    // Acting and Temp Fill rows: the end date can be changed in place, and End or Cancel stops it.
    const covRow = (a, later) => `<tr>
      <td><strong>${esc(a.PositionName)}</strong></td><td>${esc(a.MemberName)}</td>
      <td><span class="chip ${a.AssignType === 'Primary' ? 't-blue' : 't-amb'}">${esc(a.AssignType)}</span></td>
      <td>${asgStart(a) ? esc(fmtDay(asgStart(a))) : ''}</td>
      <td>${a.AssignType === 'Primary' ? (a.EndDate ? esc(fmtDay(a.EndDate)) : 'No end') : `<input type="date" class="inp cv-until" data-cvend="${a.Id}" value="${esc(String(a.EndDate || '').slice(0, 10))}" aria-label="${esc(a.MemberName)} covers ${esc(a.PositionName)} until" style="width:150px;height:30px" />`}</td>
      <td>${a.AssignType !== 'Primary' ? `<button type="button" class="btn sm" data-act="endCover" data-id="${a.Id}">${later ? 'Cancel' : 'End'}</button>` : isNCOIC() || adminView() ? `<button type="button" class="btn sm" data-act="endCover" data-id="${a.Id}" data-primary="1" title="Ask before taking ${esc(a.MemberName)} out of this seat">Take out of seat</button>` : ''}</td>
    </tr>`;
    const rows = live.map(a => covRow(a)).join('') || `<tr><td colspan="6" class="muted">No seats assigned yet.</td></tr>`;
    const aheadRows = ahead.sort((a, b) => asgStart(a).localeCompare(asgStart(b))).map(a => covRow(a, true)).join('');
    const seats = covSeats();
    const vacant = seats.filter(p => !live.some(a => num(a.PositionId) === num(p.Id)));
    const pos0 = num(pre.pos) || num((myPrimary[0] || {}).PositionId) || num((seats[0] || {}).Id);
    const posOpts = seats.map(p => `<option value="${p.Id}" ${num(p.Id) === pos0 ? 'selected' : ''}>${esc(p.Title)}</option>`).join('');
    // Nobody is picked until the lead picks someone. People in the seat's team and the teams under it come first, with their week.
    const seat = seats.find(p => num(p.Id) === pos0), near = seat ? new Set(subtreeIds(seat.UnitId)) : new Set(), wl = workload(), end = pre.end || addDays(7);
    const holderIds = new Set(live.filter(a => num(a.PositionId) === pos0 && a.AssignType === 'Primary').map(a => num(a.MemberId)));
    const hereTill = (m) => { for (let d = 0; d <= Math.min(30, Math.max(0, daysTo(end))); d++) { const x = awayFull(m.Id, addDays(d)); if (x) return ` (out ${fmtDay(startOf(x))})`; } return ''; };
    const opt = (m) => `<option value="${m.Id}">${esc(m.Title)}${esc(hereTill(m) || loadLabel(wl, m.Id))}</option>`;
    const mine = S.members.filter(m => near.has(num(m.UnitId)) && !holderIds.has(num(m.Id))).sort(byRank);
    const rest = S.members.filter(m => !near.has(num(m.UnitId)) && inScope(m.TeamName) && !holderIds.has(num(m.Id))).sort(byRank);
    const others = S.members.filter(m => !near.has(num(m.UnitId)) && !inScope(m.TeamName)).sort(byRank);
    const memOpts = `<option value="">Pick who acts...</option>${mine.length ? `<optgroup label="${esc(seat ? unitTitle(seat.UnitId) : 'This team')} and the teams under it">${mine.map(opt).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="Elsewhere in your area">${rest.map(opt).join('')}</optgroup>` : ''}${others.length ? `<optgroup label="Everyone else">${others.map(m => `<option value="${m.Id}">${esc(m.Title)}</option>`).join('')}</optgroup>` : ''}`;
    return `<div class="stk cov">
        <div class="ch"><h2 style="font-size:21px">Coverage</h2></div>
        <div class="card" id="cov-out"><h3>Seats with the holder out (${outs.length})</h3>
          ${outs.length ? `<div class="scroll"><table><thead><tr><th>Seat</th><th>Holder</th><th>Out</th><th>Acting</th><th></th></tr></thead><tbody>${outRows}</tbody></table></div>` : '<div class="muted">No seat holder is out in the next 14 days.</div>'}
          ${vacant.length ? `<div class="focus" style="font-size:13px">Vacant: ${vacant.map(v => esc(v.Title)).join(', ')}</div>` : ''}</div>
        <div class="card" id="cov-form"><h3>Cover a seat</h3>
          <div class="fg">
            <div class="f"><label for="cv-pos">Seat</label><select id="cv-pos" class="sel">${posOpts}</select></div>
            <div class="f"><label for="cv-mem">Who acts</label><select id="cv-mem" class="sel">${memOpts}</select></div>
            <div class="f"><label for="cv-type">Type</label><select id="cv-type" class="sel"><option>Acting</option><option>Temp Fill</option>${isNCOIC() || adminView() ? '<option value="Primary">Primary (new holder)</option>' : ''}</select></div>
            <div class="f"><label for="cv-start">From</label><input id="cv-start" type="date" class="inp" value="${esc(pre.start && pre.start > todayStr() ? pre.start : todayStr())}" min="${esc(todayStr())}" /></div>
            <div class="f"><label for="cv-end">Until</label><input id="cv-end" type="date" class="inp" value="${esc(end)}" /></div>
          </div>
          <div class="row"><button type="button" id="cv-add" class="btn pri" disabled>Pick who acts first</button></div>
        </div>
        ${aheadRows ? `<div class="card" id="cov-ahead"><h3>Coming up (${ahead.length})</h3>
          <div class="scroll"><table><thead><tr><th>Seat</th><th>Member</th><th>Type</th><th>Starts</th><th>Until</th><th></th></tr></thead><tbody>${aheadRows}</tbody></table></div></div>` : ''}
        <div class="card" id="cov-now"><h3>Who holds each seat</h3>
          <div class="scroll"><table><thead><tr><th>Seat</th><th>Member</th><th>Type</th><th>Started</th><th>Until</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        </div>
    </div>`;
  };

  // ----- Every saved change: SharePoint's own version history for a task -----
  // Shows who saved what and when, including edits made straight in the list, outside Echelon.
  const VER_F = [['Title', 'Title'], ['Status', 'Status'], ['OwnerName', 'Owner'], ['DueDate', 'Due'], ['Priority', 'Priority'], ['Lane', 'Lane'], ['Effort', 'Size'], ['PriorityRank', 'Order'], ['IsCUI', 'CUI'], ['Details', 'Details']];
  const verLoad = async (id) => {
    S.ver = { id: num(id), rows: null };
    try {
      const r = await fetch(`${siteUrl}/_api/web/lists/getByTitle('${L.tasks}')/items(${num(id)})/versions?$top=100`, { headers: H, credentials: 'same-origin' });
      if (!r.ok) throw new Error(`SharePoint said ${r.status}`);
      S.ver = { id: num(id), rows: (await r.json()).value || [] };
    } catch (e) { S.ver = { id: num(id), err: e.message }; }
  };
  const verVal = (k, v) => k === 'DueDate' ? (v ? fmtDay(v) : 'none') : k === 'IsCUI' ? (yes(v) ? 'yes' : 'no') : (v === null || v === undefined || v === '' ? 'none' : String(v));
  const verWhen = (s) => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); };
  const verHtml = (id) => {
    const v = S.ver && S.ver.id === num(id) ? S.ver : null;
    if (!v || (!v.rows && !v.err)) return '<div class="muted">Loading...</div>';
    if (v.err) return `<div class="muted">Could not read the history (${esc(v.err)}).</div>`;
    const rows = v.rows.slice().sort((a, b) => parseFloat(b.VersionLabel) - parseFloat(a.VersionLabel));
    const out = rows.map((x, i) => {
      const p = rows[i + 1], who = (x.Editor && (x.Editor.LookupValue || x.Editor.Title)) || 'Someone';
      const ch = p ? VER_F.filter(([k]) => verVal(k, x[k]) !== verVal(k, p[k])).map(([k, n]) => k === 'Details' ? 'changed the details' : `${n}: ${verVal(k, p[k])} to ${verVal(k, x[k])}`) : ['saved it for the first time'];
      return ch.length ? `<li><span class="muted">${esc(verWhen(x.Created))}</span> <b>${esc(who)}</b>: ${esc(ch.join('; '))}</li>` : '';
    }).join('');
    return `<ul class="verl">${out}</ul>${rows.length < 2 ? '<div class="muted" style="font-size:12.5px">Changes show here once someone saves it again. If they never do, version history may be off for Ech_Tasks: a site owner turns it on in the list checker.</div>' : ''}`;
  };
