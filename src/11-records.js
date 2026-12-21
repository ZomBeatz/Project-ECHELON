  /* ===== Records (Team > Records): accounts each person holds, feedback sessions done, additional duties =====
     Supervisors (anyone over the person) and admins add and change them. People see their own on My log, read only. */
  const ACC_ST = ['Active', 'Pending', 'Expired', 'Not needed'], PERF_K = ['Initial', 'Midterm', 'Final', 'Objectives set', 'Other'];
  const ACC_DEF = ['NIPR', 'SIPR', 'Admin (elevated)', 'BUEM'];
  /* One list of account types for the site (Ech_Settings.Config "accReg"), kept by admins, so a unit has one SIPR, not five spellings of it.
     Teams pick their columns from it. Before an admin sets it, any name goes, but a name that matches one in use (ignoring case and spaces) uses that spelling. */
  const accNorm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const accReg = () => { const r = orgCfg().accReg; return Array.isArray(r) && r.length ? r : null; };
  const accInUse = () => { const n = {}; (S.accts || []).forEach(x => { if (x.Account) n[x.Account] = (n[x.Account] || 0) + 1; }); return n; };
  const accAllNames = () => [...new Set([...(accReg() || []), ...ACC_DEF, ...Object.keys(accInUse()), ...S.units.flatMap(u => unitCfg(u.Id).accounts || [])])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const accCanon = (n) => { const k = accNorm(n); if (!k) return ''; return (accReg() || []).find(x => accNorm(x) === k) || accAllNames().find(x => accNorm(x) === k) || String(n).trim().slice(0, 40); };
  const accTypes = (uid) => { const v = cfgUp(uid, 'accounts'); return Array.isArray(v) && v.length ? v : ACC_DEF; };
  /* Per account column, set by a supervisor (Team settings JSON "accSet", the nearest team up that sets it wins):
     every = days between logins to keep access (0 = not needed), self = the person updates their own status and login. */
  const accSetOf = (uid, a) => { let id = num(uid); for (let i = 0; i < 40 && id; i++) { const c = unitCfg(id).accSet; if (c && c[a]) return Object.assign({ every: 0, self: false, ends: false }, c[a]); id = parentOf(id); } return { every: 0, self: false, ends: false }; };
  // Offices an account can be waiting on (Team settings "accWait"); the person picks one as the status.
  const ACC_WAIT = ['Supervisor', 'CL', 'SM', 'WCO'];
  // Column header colors (accSet[name].color). Tints mix with the card color, so they read in light and dark looks.
  const ACC_COLORS = [['', 'None'], ['#3b82f6', 'Blue'], ['#22c55e', 'Green'], ['#f59e0b', 'Amber'], ['#ef4444', 'Red'], ['#8b5cf6', 'Purple'], ['#14b8a6', 'Teal'], ['#ec4899', 'Pink'], ['#6b7280', 'Gray']];
  const accColor = (uid, a) => { const c = accSetOf(uid, a).color; return ACC_COLORS.some(([v]) => v && v === c) ? c : ''; };
  const accWait = (uid) => { const v = cfgUp(uid, 'accWait'); return Array.isArray(v) && v.length ? v : ACC_WAIT; };
  const accStatuses = (uid) => ['Active', 'Waiting on me'].concat(accWait(uid).map(o => `Waiting on ${o}`), ['Expired', 'Not needed']);
  // Login to keep access: when the next one is due (null = not tracked).
  const accLoginDue = (uid, a, r) => { const ev = num(accSetOf(uid, a).every); if (!ev || !r || r.Status === 'Not needed') return null; const l = String(r.LastLogin || '').slice(0, 10); return l ? addDaysTo(l, ev) : todayStr(); };
  const addDaysTo = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  // What needs doing on one account, if anything: login overdue or due within a week, waiting on the person, waiting on an office, expired or ending.
  const ACC_ISS = [['over', 'Login overdue', '#ef4444'], ['soon', 'Login due this week', '#f59e0b'], ['me', 'Waiting on them', '#8b5cf6'], ['office', 'Waiting on an office', '#3b82f6'], ['exp', 'Expired or ending', '#6b7280']];
  const accIssue = (m, a, r) => { if (!r || r.Status === 'Not needed') return null; const due = accLoginDue(m.UnitId, a, r), dd = due ? daysTo(due) : null;
    if (r.Status === 'Expired') return 'exp'; if (/^Waiting on me$/i.test(r.Status || '')) return 'me'; if (/^Waiting on |^Pending$/i.test(r.Status || '')) return 'office';
    if (dd !== null && dd < 0) return 'over'; if (dd !== null && dd <= 7) return 'soon'; if (r.Status === 'Active' && daysTo(r.Expires) !== null && daysTo(r.Expires) <= 30) return 'exp'; return null; };
  const accIssuesOf = (m) => accFor(m).map(a => { const r = accOf(m.Id, a), k = accIssue(m, a, r); return k ? { m, a, r, k } : null; }).filter(Boolean);
  // Stacked bars: one row per team, one color per kind of action. Click a team to open its Records.
  const accChart = (rows) => { const max = Math.max(1, ...rows.map(x => x.n)); return `<div class="acc-ch">${rows.map(x => `<div class="acc-chr"><button type="button" class="lnk" data-recsc="${x.u.Id}" title="Open ${esc(x.u.Title)} in Records">${esc(x.u.Title)}</button>
      <div class="acc-bar" role="img" aria-label="${esc(x.u.Title)}: ${ACC_ISS.filter(([k]) => x.c[k]).map(([k, l]) => `${x.c[k]} ${l}`).join(', ') || 'nothing needed'}">${ACC_ISS.map(([k, l, col]) => x.c[k] ? `<i style="width:${x.c[k] / max * 100}%;background:${col}" title="${x.c[k]} ${esc(l)}"></i>` : '').join('')}</div><b>${x.n || '<span class="muted">0</span>'}</b></div>`).join('')}
      <div class="row acc-leg">${ACC_ISS.map(([, l, col]) => `<span><i style="background:${col}"></i>${esc(l)}</span>`).join('')}</div></div>`; };
  const accTeamRows = (roots, ppl) => { const rows = []; roots.forEach(r => { const kids = kidUnits(r).sort(byTitle); (kids.length ? kids : [{ Id: r, Title: unitTitle(r) }]).forEach(u => rows.push(u)); if (kids.length && ppl.some(m => num(m.UnitId) === num(r))) rows.unshift({ Id: r, Title: `${unitTitle(r)} (staff)`, staff: true }); });
    return rows.map(u => { const ids = u.staff ? [num(u.Id)] : subtreeIds(u.Id), c = {}; let n = 0; ppl.filter(m => ids.includes(num(m.UnitId))).forEach(m => accIssuesOf(m).forEach(x => { c[x.k] = (c[x.k] || 0) + 1; n++; })); return { u, c, n }; }); };
  // My dashboard, for leads: what accounts need action under you, by team when you have teams under you, and the people you lead directly.
  const accTeamCard = () => { if (!S.me || !num(S.me.Id) || !recOn('accts') || !isLead()) return ''; const below = everyoneBelow(); if (!below.length) return '';
    const all = below.flatMap(accIssuesOf); if (!all.length) return '';
    const tops = leadUnitsOf(S.me, 'all').filter(id => !leadUnitsOf(S.me, 'all').some(o => o !== id && subtreeIds(o).includes(id))), rows = accTeamRows(tops, below);
    return `<div class="card" id="acc-team"><div class="ch"><h3>Accounts that need action (${all.length})</h3><button type="button" class="btn sm" data-nav="records">Open Records</button></div>
      ${rows.length > 1 ? accChart(rows) : ''}
      ${accChaseHtml(below, 8)}</div>`; };
  /* Who to get onto: what each person still owes on their accounts, how long it has sat, and whether they were nudged.
     "Waiting on Supervisor" is on the lead; any other office is grouped by office so you know who to call. */
  const NUDGE = 'Account paperwork: ';
  const accDays = (s) => { const t = Date.parse(s || ''); return isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 864e5)); };
  const accNudgeOf = (m) => S.tasks.filter(t => num(t.OwnerMemberId) === num(m.Id) && String(t.Title || '').startsWith(NUDGE) && isOpen(t.Status)).sort((p, q) => num(q.Id) - num(p.Id))[0];
  const accChase = (ppl) => { const them = [], office = {}, you = [];
    ppl.forEach(m => { const owe = [];
      accIssuesOf(m).forEach(x => { const d = accDays(x.r.Modified), it = Object.assign({ d }, x);
        if (x.k === 'office') { const o = String(x.r.Status).replace(/^Waiting on /i, '') || 'an office'; if (/^supervisor$/i.test(o)) you.push(it); else (office[o] = office[o] || []).push(it); }
        else owe.push(Object.assign(it, { why: x.k === 'me' ? 'waiting on them' : x.k === 'over' ? 'login overdue' : x.k === 'soon' ? 'log in this week' : 'expired, needs renewing' })); });
      if (owe.length) them.push({ m, owe, old: Math.max(...owe.map(x => x.d || 0)), n: accNudgeOf(m) }); });
    them.sort((p, q) => q.old - p.old || q.owe.length - p.owe.length); return { them, office, you }; };
  const accChaseHtml = (ppl, max) => { const c = accChase(ppl), offs = Object.keys(c.office).sort(); if (!c.them.length && !offs.length && !c.you.length) return '';
    const age = (d) => d === null ? '' : d === 0 ? ' (today)' : ` (${d} day${d === 1 ? '' : 's'})`, show = c.them.slice(0, max || 999);
    return `<div class="acc-chase">${c.them.length ? `<div class="acc-cs"><div class="acc-csh">They owe paperwork <span class="muted">${c.them.length} ${c.them.length === 1 ? 'person' : 'people'}, longest wait first</span></div>
      ${show.map(x => `<div class="acc-cr"><div class="grow"><b>${esc(x.m.Title)}</b> <span class="muted">${esc(unitTitle(x.m.UnitId))}</span><div class="acc-ci">${x.owe.map(o => `<span class="chip ${o.k === 'over' || (o.d || 0) >= 14 ? 't-red' : 't-amb'}">${esc(o.a)}: ${esc(o.why)}${age(o.d)}</span>`).join(' ')}</div></div>
        ${x.n ? `<span class="muted" style="font-size:12px">Nudged ${fmtDay(String(x.n.Created || x.n.Modified || '').slice(0, 10))}</span>` : ''}<button type="button" class="btn sm${x.n ? '' : ' pri'}" data-accnudge="${x.m.Id}" title="Put a task on their queue listing what they owe">${x.n ? 'Nudge again' : 'Nudge'}</button></div>`).join('')}
      ${c.them.length > show.length ? `<div class="muted">and ${c.them.length - show.length} more in Records</div>` : ''}</div>` : ''}
      ${offs.length ? `<div class="acc-cs"><div class="acc-csh">Waiting on an office <span class="muted">who to call</span></div>${offs.map(o => `<div class="acc-cr"><div class="grow"><b>${esc(o)}</b> <span class="muted">${c.office[o].length} account${c.office[o].length === 1 ? '' : 's'}</span><div class="acc-ci">${c.office[o].sort((p, q) => (q.d || 0) - (p.d || 0)).map(x => `<span class="chip">${esc(x.m.Title)}, ${esc(x.a)}${age(x.d)}</span>`).join(' ')}</div></div></div>`).join('')}</div>` : ''}
      ${c.you.length ? `<div class="acc-cs"><div class="acc-csh">Waiting on a supervisor</div><div class="acc-ci">${c.you.map(x => `<span class="chip t-blue">${esc(x.m.Title)}, ${esc(x.a)}${age(x.d)}</span>`).join(' ')}</div></div>` : ''}</div>`; };
  // Admin: every account name in use, which ones are on the site's list, and merging duplicates into one.
  const accRegCard = () => { if (!recOn('accts')) return ''; const use = accInUse(), reg = accReg(), names = accAllNames();
    const twins = (n) => names.filter(x => x !== n && (accNorm(x) === accNorm(n) || accNorm(x).startsWith(accNorm(n)) || accNorm(n).startsWith(accNorm(x))));
    return `<div class="card" id="accreg-card"><h3>Account types</h3><div class="muted">One list for the whole site, so the same account always has the same name and a commander can see everyone with, say, SIPR. Teams pick their columns from the ticked ones.${reg ? '' : ' Nothing is ticked yet, so teams can still type any name.'} Merge moves every record and team column from one name to another.</div>
      <div class="tscroll"><table class="tt"><thead><tr><th>On the list</th><th>Name</th><th>Records</th><th>Merge into</th></tr></thead><tbody>${names.map(n => `<tr><td><input type="checkbox" class="accreg-on" value="${esc(n)}" ${!reg || reg.includes(n) ? 'checked' : ''} aria-label="${esc(n)} is on the list" /></td><td>${esc(n)}${twins(n).length ? ` <span class="chip t-amb" title="Looks like ${esc(twins(n).join(', '))}">Possible duplicate</span>` : ''}</td><td>${use[n] || 0}</td>
        <td><select class="sel accreg-into" data-from="${esc(n)}" style="width:auto" aria-label="Merge ${esc(n)} into"><option value="">Keep</option>${names.filter(x => x !== n).map(x => `<option ${twins(n).includes(x) ? 'style="font-weight:600"' : ''}>${esc(x)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
      <div class="f"><label for="accreg-new">Add types (comma separated)</label><input id="accreg-new" class="inp" placeholder="e.g. JWICS, SharePoint admin" /></div>
      <div class="row"><button type="button" class="btn pri" id="accreg-save">Save the list and merges</button></div></div>`; };
  const accLoginChip = (uid, a, r) => { const due = accLoginDue(uid, a, r); if (!due) return ''; const d = daysTo(due), l = String((r && r.LastLogin) || '').slice(0, 10);
    return !l ? '<span class="chip t-red">Never logged in</span>' : d < 0 ? `<span class="chip t-red">Log in overdue</span>` : d <= 7 ? `<span class="chip t-amb">Log in by ${esc(fmtDay(due))}</span>` : `<span class="muted" style="font-size:12px">Logged in ${esc(fmtDay(l))}</span>`; };
  /* A person updates their own account when the column lets them, or any time it is not Active (so they say where it is at).
     Only a supervisor sets Not needed. accLogSelf: they also record their own logins. */
  const accSelf = (m, a) => { if (!m || !S.me || num(m.Id) !== num(S.me.Id)) return false; const r = accOf(m.Id, a), st = (r && r.Status) || '';
    return st !== 'Not needed' && (accSetOf(m.UnitId, a).self || (!!st && st !== 'Active')); };
  const accLogSelf = (m, a) => accSelf(m, a) && accSetOf(m.UnitId, a).self;
  const accOpen = (r) => !!r && !!r.Status && !['Active', 'Not needed'].includes(r.Status); // set, and not Active: something to follow up
  // Who can add and change account columns for a team: admins, and leads of that team or one above it.
  const canAccCols = (uid) => isAdmin() || testOn() || leadUnitsOf(S.me, 'all').some(id => subtreeIds(id).includes(num(uid)));
  const recOn = (k) => !S.missingLists.has(L[k]);
  const canRec = (m) => canProfile(m);
  const daysTo = (d) => d ? Math.round((new Date(String(d).slice(0, 10) + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5) : null;
  /* Accounts per person: their team's list (Team settings, inherited from the teams above), plus any account added just for them
     (any record of theirs for an account their team does not list). "Not needed" stops one for them. */
  const accFor = (m) => { const t = accTypes(m.UnitId), own = [...new Set((S.accts || []).filter(x => num(x.MemberId) === num(m.Id) && x.Account).map(x => x.Account))];
    return t.concat(own.filter(a => !t.includes(a))); };
  const accOf = (mid, a) => (S.accts || []).filter(x => num(x.MemberId) === num(mid) && x.Account === a).sort((p, q) => num(q.Id) - num(p.Id))[0];
  const accChip = (r) => {
    if (!r || !r.Status) return '<span class="muted">Not set</span>';
    if (/^Waiting on me$/i.test(r.Status)) return '<span class="chip t-amb">Waiting on them</span>';
    if (/^Waiting on /i.test(r.Status)) return `<span class="chip t-blue">${esc(r.Status)}</span>`;
    const d = daysTo(r.Expires), exp = r.Expires ? ` ${fmtDay(String(r.Expires).slice(0, 10))}` : '';
    if (r.Status === 'Active' && d !== null && d < 0) return `<span class="chip t-red">Expired${exp}</span>`;
    if (r.Status === 'Active' && d !== null && d <= 30) return `<span class="chip t-amb">Active, ends${exp}</span>`;
    return `<span class="chip ${{ Active: 't-grn', Pending: 't-amb', Expired: 't-red' }[r.Status] || ''}">${esc(r.Status)}${r.Status === 'Active' && exp ? `, ends${exp}` : ''}</span>`;
  };
  const accBad = (r, uid, a) => !!r && (r.Status === 'Expired' || r.Status === 'Pending' || /^Waiting on /i.test(r.Status || '') || (r.Status === 'Active' && daysTo(r.Expires) !== null && daysTo(r.Expires) <= 30)
    || (uid && a ? (() => { const d = accLoginDue(uid, a, r); return d && daysTo(d) <= 7; })() : false));
  const perfOf = (mid) => (S.perf || []).filter(x => num(x.MemberId) === num(mid)).sort((a, b) => String(b.DoneOn).localeCompare(String(a.DoneOn)));
  const dutiesOf = (mid) => (S.duties || []).filter(x => num(x.MemberId) === num(mid)).sort((a, b) => String(a.EndDate || '9').localeCompare(String(b.EndDate || '9')));
  const dutyChip = (x) => { const d = daysTo(x.EndDate); return d === null ? '<span class="muted">No end date</span>' : d < 0 ? `<span class="chip t-red">Ended ${esc(fmtDay(String(x.EndDate).slice(0, 10)))}</span>` : d <= 30 ? `<span class="chip t-amb">Ends ${esc(fmtDay(String(x.EndDate).slice(0, 10)))}</span>` : `<span class="chip">Ends ${esc(fmtDay(String(x.EndDate).slice(0, 10)))}</span>`; };

  /* Upgrade training (Ech_Training): one row per level a person trains for, the newest row is the current one.
     Months count from the start date. Supervisors get a nudge on My dashboard when someone they directly lead has had no check in 30 days. */
  const TR_LVL = ['3-level', '5-level', '7-level', '9-level', 'Other'], TR_ST = ['In training', 'Paused', 'Completed'];
  const trOf = (mid) => (S.training || []).filter(x => num(x.MemberId) === num(mid)).sort((a, b) => num(b.Id) - num(a.Id))[0];
  const trMonths = (r) => { const st = String((r && r.StartDate) || '').slice(0, 10); if (!st) return null;
    const a = new Date(st + 'T00:00:00'), b = new Date(todayStr() + 'T00:00:00'); let n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) n--; return Math.max(0, n); };
  const trOpen = (r) => !!r && (r.Status || 'In training') === 'In training';
  const trDue = (r) => trOpen(r) && (!r.CheckedOn || daysTo(r.CheckedOn) < -30);
  const trAmt = (d, t) => num(t) ? `${num(d)} of ${num(t)}${num(d) >= num(t) ? ' <span class="chip t-grn">Done</span>' : ''}` : '<span class="muted">Not set</span>';
  const trChip = (r) => !r ? '<span class="muted">None</span>' : r.Status === 'Completed' ? `<span class="chip t-grn">${esc(r.Level || '')} done</span>` : r.Status === 'Paused' ? `<span class="chip">${esc(r.Level || '')} paused</span>` : `<span class="chip t-blue">${esc(r.Level || 'Training')}</span>`;
  const trCheck = (r) => !r || !trOpen(r) ? '' : !r.CheckedOn ? '<span class="chip t-amb">Never checked</span>' : trDue(r) ? `<span class="chip t-amb">${esc(fmtDay(String(r.CheckedOn).slice(0, 10)))}, over 30 days</span>` : esc(fmtDay(String(r.CheckedOn).slice(0, 10)));
  // The people you lead directly whose training check is due (over 30 days, or never).
  const trNag = () => recOn('training') && S.me && num(S.me.Id) ? nextTier().map(x => x.m).filter(m => m && trDue(trOf(m.Id))) : [];
  const trainingCard = () => { const l = trNag(); if (!l.length) return '';
    return `<div class="card" id="tr-due"><h3>Upgrade training check due</h3><div class="muted">${l.length === 1 ? 'This person has' : 'These people have'} had no training update in over 30 days. Check in on their progress, then update their record.</div>
      <div class="row">${l.map(m => { const r = trOf(m.Id), mo = trMonths(r); return `<button type="button" class="btn sm" data-rectr="${m.Id}">${esc(m.Title)}${r && r.Level ? `, ${esc(r.Level)}` : ''}${mo !== null ? `, month ${mo}` : ''}</button>`; }).join('')}</div></div>`; };

  const renderRecords = () => {
    const scopes = scopeOpts(), sc = scopes.some(x => num(x.u.Id) === num(S.recScope)) ? num(S.recScope) : num((scopes[0] || { u: {} }).u.Id);
    S.recSc = sc; const tab = S.recTab || 'accounts', need = { accounts: 'accts', perf: 'perf', duties: 'duties', training: 'training' }[tab];
    const ids = new Set(subtreeIds(sc)), ppl = S.members.filter(m => ids.has(num(m.UnitId)) && (canRec(m) || num(m.Id) === num(S.me.Id))).sort(byRank);
    const head = `<div class="ch"><div><h2 style="font-size:21px">Records</h2><div class="muted">Accounts, feedback sessions, additional duties and upgrade training for the people under you. Only supervisors over a person and admins change them; people see their own on My log.</div></div>
      <div class="row"><select id="rec-scope" class="sel" style="width:auto" aria-label="Whose records">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === sc ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select>
      <div class="seg">${[['accounts', 'Accounts'], ['perf', 'Feedback'], ['duties', 'Additional duties'], ['training', 'Training']].map(([k, l]) => `<button type="button" data-rtab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div></div></div>`;
    if (!recOn(need)) return head + `<div class="card"><div class="focus" style="font-size:13px">The ${esc(L[need])} list is not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add it with the list checker.'}</div></div>`;
    if (!ppl.length) return head + '<div class="card muted">Nobody here.</div>';
    const nm = (m) => `<td><b>${esc(m.Title)}</b><div class="muted" style="font-size:12px">${esc(unitTitle(m.UnitId))}</div></td>`;
    if (tab === 'accounts') {
      const types = [...new Set(accTypes(sc).concat(ppl.flatMap(accFor)))], bad = ppl.reduce((n, m) => n + accFor(m).filter(a => accBad(accOf(m.Id, a), m.UnitId, a)).length, 0), cols = canAccCols(sc);
      const show = (m, a) => { const r = accOf(m.Id, a); return accChip(r) + (accLoginChip(m.UnitId, a, r) ? `<div>${accLoginChip(m.UnitId, a, r)}</div>` : ''); };
      const cell = (m, a) => !accFor(m).includes(a) ? (canRec(m) ? `<button type="button" class="lnk muted" data-recacc="${m.Id}" data-acc="${esc(a)}" title="Not tracked for ${esc(m.Title)}. Click to track it for them.">-</button>` : '<span class="muted">-</span>')
        : canRec(m) || accSelf(m, a) ? `<button type="button" class="lnk" data-recacc="${m.Id}" data-acc="${esc(a)}">${show(m, a)}</button>` : show(m, a);
      const own = accTypes(sc), tint = (a, pc) => { const c = accColor(sc, a); return c ? ` style="background:color-mix(in srgb, ${c} ${pc}%, var(--panel))${pc > 15 ? `;border-top:4px solid ${c}` : ''}"` : ''; };
      const mv = (a) => { const i = own.indexOf(a); return cols && i >= 0 ? `<span class="acc-mv">${i > 0 ? `<button type="button" class="lnk" data-accmove="${esc(a)}" data-dir="-1" aria-label="Move ${esc(a)} left" title="Move left">&lsaquo;</button>` : ''}${i < own.length - 1 ? `<button type="button" class="lnk" data-accmove="${esc(a)}" data-dir="1" aria-label="Move ${esc(a)} right" title="Move right">&rsaquo;</button>` : ''}</span>` : ''; };
      const th = (a) => { const st = accSetOf(sc, a); return `<th${tint(a, 24)}>${mv(a)}${esc(a)}${st.every ? `<div class="muted" style="font-size:11px;font-weight:400">Log in every ${num(st.every)} days</div>` : ''}${st.self ? '<div class="muted" style="font-size:11px;font-weight:400">They update it</div>' : ''}${cols ? ` <button type="button" class="lnk" data-acccol="${esc(a)}" aria-label="Change the ${esc(a)} column" title="Change this column">Edit</button>` : ''}</th>`; };
      const kids = kidUnits(sc), chart = kids.length ? accTeamRows([sc], ppl) : [], tot = chart.reduce((n, x) => n + x.n, 0);
      const aPool = [...new Set(ppl.flatMap(accFor))].sort((x, y) => x.localeCompare(y)), who = aPool.includes(S.recWho) ? S.recWho : '';
      const holders = who ? ppl.map(m => ({ m, r: accOf(m.Id, who) })).filter(x => x.r && x.r.Status && x.r.Status !== 'Not needed') : [];
      const whoCard = `<div class="card" id="acc-who-card"><div class="ch"><h3>Everyone with an account</h3><select id="acc-who" class="sel" style="width:auto" aria-label="Account to list"><option value="">Pick an account</option>${aPool.map(x => `<option ${x === who ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
        ${who ? `<div class="muted" style="font-size:13px">${holders.length} ${holders.length === 1 ? 'person' : 'people'} in ${esc(unitTitle(sc))} with ${esc(who)}${holders.filter(x => x.r.Status === 'Active').length !== holders.length ? `, ${holders.filter(x => x.r.Status === 'Active').length} active` : ''}.</div>
          <div class="tscroll"><table class="tt"><thead><tr><th>Person</th><th>Team</th><th>Status</th><th>Last login</th></tr></thead><tbody>${holders.map(({ m, r }) => `<tr><td>${esc(m.Title)}</td><td>${esc(unitTitle(m.UnitId))}</td><td>${accChip(r)}</td><td>${r.LastLogin ? fmtDay(String(r.LastLogin).slice(0, 10)) : '<span class="muted">-</span>'}${accLoginChip(m.UnitId, who, r) ? ' ' + accLoginChip(m.UnitId, who, r) : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nobody yet.</td></tr>'}</tbody></table></div>`
          : '<div class="muted" style="font-size:13px">See everyone here who holds one account (for example SIPR), across every team under you.</div>'}</div>`;
      const chase = accChaseHtml(ppl.filter(m => num(m.Id) !== num(S.me.Id)));
      const chartCard = chart.length > 1 || chase ? `<div class="card" id="acc-chart-card"><div class="ch"><h3>Who to get onto</h3><span class="muted">${tot ? `${tot} account${tot === 1 ? '' : 's'} need action` : 'Nothing needs action'}</span></div>${chart.length > 1 ? accChart(chart) : ''}${chase}</div>` : '';
      return head + chartCard + whoCard + `<div class="card"><div class="ch"><h3>Accounts</h3><span class="muted">${bad ? `<span class="chip t-amb">${bad} need attention</span> ` : ''}Click a cell to change it. + on a row tracks another account just for that person.${cols ? ' The arrows on a header move the column; Edit sets its color.' : ''}</span>
        ${cols ? `<div class="row"><button type="button" class="btn sm pri" data-acccol="">+ Column</button><button type="button" class="btn sm" id="acc-waitbtn" title="The offices an account can be waiting on">Waiting on list</button></div>` : ''}</div>
        <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th>${types.map(th).join('')}<th></th></tr></thead><tbody>
        ${ppl.map(m => `<tr>${nm(m)}${types.map(a => `<td${tint(a, 7)}>${cell(m, a)}</td>`).join('')}<td>${canRec(m) ? `<button type="button" class="btn sm" data-recacc="${m.Id}" data-acc="" aria-label="Track another account for ${esc(m.Title)}">+</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    if (tab === 'perf') {
      return head + `<div class="card"><div class="ch"><h3>Feedback sessions</h3><span class="muted">The type and date of each session. Nothing said in it is kept here.</span></div>
        <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th>${PERF_K.slice(0, 4).map(k => `<th>${k}</th>`).join('')}<th></th></tr></thead><tbody>
        ${ppl.map(m => { const h = perfOf(m.Id), last = (k) => h.find(x => x.Kind === k), arr = String(m.ArrivalDate || '').slice(0, 10), late = !last('Initial') && arr && daysTo(arr) < -60;
          return `<tr>${nm(m)}${PERF_K.slice(0, 4).map(k => `<td>${last(k) ? esc(fmtDay(String(last(k).DoneOn).slice(0, 10))) : k === 'Initial' && late ? '<span class="chip t-amb">Not done</span>' : '<span class="muted">None</span>'}</td>`).join('')}
            <td>${canRec(m) ? `<button type="button" class="btn sm" data-recperf="${m.Id}">Add${h.length ? ` (${h.length})` : ''}</button>` : ''}</td></tr>`; }).join('')}
        </tbody></table></div></div>`;
    }
    if (tab === 'training') {
      const due = ppl.filter(m => trDue(trOf(m.Id))).length, inT = ppl.filter(m => trOpen(trOf(m.Id))).length;
      return head + `<div class="card"><div class="ch"><h3>Upgrade training</h3><span class="muted">${due ? `<span class="chip t-amb">${due} check${due > 1 ? 's' : ''} due</span> ` : ''}${inT} in training. Months count from the start date. A check older than 30 days puts a reminder on their supervisor's My dashboard.</span></div>
        <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th><th>Training</th><th>Started</th><th>Months</th><th>CDCs</th><th>Core tasks</th><th>Last check</th><th></th></tr></thead><tbody>
        ${ppl.map(m => { const r = trOf(m.Id), mo = trMonths(r), cur = r && r.Status !== 'Completed';
          return `<tr>${nm(m)}<td>${trChip(r)}</td><td>${r && r.StartDate ? esc(fmtDay(String(r.StartDate).slice(0, 10))) : '<span class="muted">Not set</span>'}</td><td>${cur && mo !== null ? mo : ''}</td>
            <td>${cur ? trAmt(r.CDCDone, r.CDCTotal) : ''}</td><td>${cur ? trAmt(r.TasksDone, r.TasksTotal) : ''}</td><td>${trCheck(r)}</td>
            <td>${canRec(m) ? `<button type="button" class="btn sm" data-rectr="${m.Id}">${cur ? 'Update' : r ? 'Start next' : 'Start'}</button>` : ''}</td></tr>`; }).join('')}
        </tbody></table></div><div class="muted" style="font-size:12px">For the CuOps slides: Copy table below gives one line per person in training.</div>
        <div class="row"><button type="button" class="btn sm" id="tr-copy" data-scope="${sc}">Copy table</button></div></div>`;
    }
    const rows = ppl.flatMap(m => dutiesOf(m.Id).map(x => ({ m, x })));
    return head + `<div class="card"><div class="ch"><h3>Additional duties</h3><span class="muted">${rows.filter(r => daysTo(r.x.EndDate) !== null && daysTo(r.x.EndDate) <= 30).length ? '<span class="chip t-amb">Some end soon</span> ' : ''}Add one from the person's row.</span></div>
      <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th><th>Duties</th><th></th></tr></thead><tbody>
      ${ppl.map(m => `<tr>${nm(m)}<td>${dutiesOf(m.Id).map(x => `<div class="rec-duty">${canRec(m) ? `<button type="button" class="lnk" data-recduty="${m.Id}" data-id="${x.Id}"><b>${esc(x.Duty)}</b></button>` : `<b>${esc(x.Duty)}</b>`} <span class="muted">from ${esc(x.StartDate ? fmtDay(String(x.StartDate).slice(0, 10)) : 'not set')}</span> ${dutyChip(x)}${yes(x.Letter) ? ' <span class="chip">Letter on file</span>' : ''}</div>`).join('') || '<span class="muted">None</span>'}</td>
        <td>${canRec(m) ? `<button type="button" class="btn sm" data-recduty="${m.Id}" data-id="0">Add</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  };

  // Pop-ups for one account, the feedback history, or one duty.
  const renderRecModal = () => {
    const md = S.modal, m = S.members.find(x => num(x.Id) === num(md.mid)); if (!m) return '';
    const shell = (title, body) => `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="${esc(title)}"><div class="ch"><h3>${esc(title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>${body}</div></div>`;
    if (md.type === 'recAcc') { const r = md.acc ? accOf(m.Id, md.acc) || {} : {}, team = accTypes(m.UnitId).includes(md.acc), known = (accReg() || accAllNames()).filter(a => a && !accFor(m).includes(a));
      return shell(md.acc ? `${m.Title}: ${md.acc}` : `${m.Title}: track another account`, `${md.acc ? '' : `<div class="f"><label for="ra-name">Account</label>${accReg() ? `<select id="ra-name" class="sel">${known.map(a => `<option>${esc(a)}</option>`).join('')}</select>` : `<input id="ra-name" class="inp" maxlength="40" list="ra-known" placeholder="e.g. JWICS, CAC PIN reset, SharePoint admin" /><datalist id="ra-known">${known.map(a => `<option value="${esc(a)}">`).join('')}</datalist>`}<div class="muted" style="font-size:12px">Just for ${esc(m.Title)}. To track it for a whole team, add it in Team settings.</div></div>`}
        ${md.acc && !team ? `<div class="muted" style="font-size:12px">Tracked just for ${esc(m.Title)} (their team does not list it).</div>` : md.acc && !accFor(m).includes(md.acc) ? '' : ''}<div class="fg"><div class="f"><label for="ra-st">Status</label><select id="ra-st" class="sel">${['', ...new Set(accStatuses(m.UnitId).filter(x => canRec(m) || x !== 'Not needed').concat(r.Status ? [r.Status] : []))].map(s => `<option value="${esc(s)}" ${s === (r.Status || '') ? 'selected' : ''}>${s ? esc(s) : 'Not set'}</option>`).join('')}</select></div>
        ${md.acc && (accSetOf(m.UnitId, md.acc).ends || r.Expires) || !md.acc ? `<div class="f"><label for="ra-exp">Ends or renews on</label><input id="ra-exp" type="date" class="inp" value="${esc(String(r.Expires || '').slice(0, 10))}" /></div>` : ''}</div>
        ${md.acc && accSetOf(m.UnitId, md.acc).every && (canRec(m) || accLogSelf(m, md.acc)) ? `<div class="f"><label for="ra-login">Last logged in</label><div class="row"><input id="ra-login" type="date" class="inp" style="width:170px" max="${todayStr()}" value="${esc(String(r.LastLogin || '').slice(0, 10))}" /><button type="button" class="btn sm" id="ra-today">Today</button></div><div class="muted" style="font-size:12px">Needs a login every ${num(accSetOf(m.UnitId, md.acc).every)} days to keep access. ${accLoginChip(m.UnitId, md.acc, r)}</div></div>` : ''}
        <div class="f"><label for="ra-note">Note (no passwords or PII)</label><input id="ra-note" class="inp" maxlength="200" value="${esc(r.Note || '')}" placeholder="e.g. waiting on 2875, ticket number" /></div>
        <div class="row"><button type="button" class="btn pri" id="ra-save">Save</button>${md.acc && !team && r.Id && canRec(m) ? `<button type="button" class="btn" id="ra-del">Stop tracking for them</button>` : ''}${r.UpdatedBy ? `<span class="muted">Last changed by ${esc(r.UpdatedBy)}</span>` : ''}</div>
        ${md.acc && team ? `<div class="muted" style="font-size:12px">Their team tracks ${esc(md.acc)}. If ${esc(m.Title)} does not need it, set Status to Not needed.</div>` : ''}`); }
    if (md.type === 'recPerf') { const h = perfOf(m.Id);
      return shell(`${m.Title}: feedback`, `<div class="fg"><div class="f"><label for="rp-kind">Type</label><select id="rp-kind" class="sel">${PERF_K.map(k => `<option>${k}</option>`).join('')}</select></div>
        <div class="f"><label for="rp-date">Done on</label><input id="rp-date" type="date" class="inp" value="${todayStr()}" max="${todayStr()}" /></div></div>
        <div class="row"><button type="button" class="btn pri" id="rp-save">Add</button></div>
        <h4>Done so far</h4>${h.map(x => `<div class="row"><span class="grow">${esc(x.Kind)}, ${esc(fmtDay(String(x.DoneOn).slice(0, 10)))} <span class="muted">${esc(x.RecordedBy || '')}</span></span><button type="button" class="lnk" data-rpdel="${x.Id}">Remove</button></div>`).join('') || '<div class="muted">None yet.</div>'}`); }
    if (md.type === 'recTr') { const cur = trOf(m.Id), r = cur && cur.Status !== 'Completed' ? cur : {}, nextLvl = cur && cur.Status === 'Completed' ? TR_LVL[Math.min(TR_LVL.indexOf(cur.Level) + 1, 3)] : '';
      const nf = (id, lbl, v) => `<div class="f"><label for="${id}">${lbl}</label><input id="${id}" type="number" min="0" max="999" class="inp" value="${v === '' || v == null ? '' : num(v)}" /></div>`;
      return shell(`${m.Title}: upgrade training`, `${cur && cur.Status === 'Completed' ? `<div class="muted">${esc(cur.Level || 'Training')} was finished. This starts the next one.</div>` : ''}
        <div class="fg"><div class="f"><label for="rt-lvl">Training for</label><select id="rt-lvl" class="sel">${TR_LVL.map(k => `<option ${k === (r.Level || nextLvl || '5-level') ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="f"><label for="rt-st">Status</label><select id="rt-st" class="sel">${TR_ST.map(k => `<option ${k === (r.Status || 'In training') ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="f"><label for="rt-start">Entered training on</label><input id="rt-start" type="date" class="inp" value="${esc(String(r.StartDate || '').slice(0, 10))}" /></div></div>
        <div class="fg">${nf('rt-cdc', 'CDC volumes done', r.CDCDone)}${nf('rt-cdct', 'CDC volumes in all', r.CDCTotal)}${nf('rt-tk', 'Core tasks signed off', r.TasksDone)}${nf('rt-tkt', 'Core tasks in all', r.TasksTotal)}</div>
        <div class="fg"><div class="f"><label for="rt-chk">Last checked with them</label><input id="rt-chk" type="date" class="inp" value="${todayStr()}" max="${todayStr()}" /></div></div>
        <div class="f"><label for="rt-note">Note (no scores or PII)</label><input id="rt-note" class="inp" maxlength="200" value="${esc(r.Note || '')}" placeholder="e.g. waiting on volume 3, EOC scheduled" /></div>
        <div class="row"><button type="button" class="btn pri" id="rt-save" data-id="${r.Id || 0}">Save</button>${r.UpdatedBy ? `<span class="muted">Last changed by ${esc(r.UpdatedBy)}</span>` : ''}</div>`); }
    const x = (S.duties || []).find(d => num(d.Id) === num(md.id)) || {};
    return shell(`${m.Title}: ${x.Id ? 'additional duty' : 'add an additional duty'}`, `<div class="f"><label for="rd-duty">Duty</label><input id="rd-duty" class="inp" maxlength="120" value="${esc(x.Duty || '')}" placeholder="e.g. Unit Deployment Manager" /></div>
      <div class="fg"><div class="f"><label for="rd-start">Started</label><input id="rd-start" type="date" class="inp" value="${esc(String(x.StartDate || '').slice(0, 10))}" /></div>
      <div class="f"><label for="rd-end">Expected end</label><input id="rd-end" type="date" class="inp" value="${esc(String(x.EndDate || '').slice(0, 10))}" /></div></div>
      <label class="row"><input type="checkbox" id="rd-letter" ${yes(x.Letter) ? 'checked' : ''} /> Appointment letter on file</label>
      <div class="row"><button type="button" class="btn pri" id="rd-save" data-id="${x.Id || 0}">Save</button>${x.Id ? `<button type="button" class="btn" id="rd-del" data-id="${x.Id}">Remove</button>` : ''}</div>`);
  };

  // Your own records, read only, on My log.
  // One of your accounts: its status, login reminder, and (when your supervisor lets you) Update and Logged in today.
  const accMineRow = (me, a, r) => { const self = accSelf(me, a), ev = num(accSetOf(me.UnitId, a).every) && accLogSelf(me, a);
    return `<div class="row" style="gap:8px;padding:4px 0;border-bottom:1px solid var(--line)"><b style="min-width:110px">${esc(a)}</b>${accChip(r)} ${accLoginChip(me.UnitId, a, r)}<span class="grow"></span>
      ${ev ? `<button type="button" class="btn sm pri" data-acclog="${esc(a)}">Logged in today</button>` : ''}${self ? `<button type="button" class="btn sm${accOpen(r) && !ev ? ' pri' : ''}" data-recacc="${me.Id}" data-acc="${esc(a)}">${accOpen(r) ? 'Where is it at?' : 'Update'}</button>` : ''}</div>`; };
  // My dashboard: your account logins due within a week.
  const accLoginCard = () => { const me = S.me; if (!me || !num(me.Id) || !recOn('accts')) return '';
    const login = (a, r) => { const d = accLoginDue(me.UnitId, a, r); return d && daysTo(d) <= 7; };
    const due = accFor(me).map(a => [a, accOf(me.Id, a)]).filter(([a, r]) => login(a, r) || (accOpen(r) && r.Status !== 'Expired') || (r && r.Status === 'Expired' && accSelf(me, a))); if (!due.length) return '';
    const anyLogin = due.some(([a, r]) => login(a, r)), anyOpen = due.some(([a, r]) => !login(a, r));
    return `<div class="card alertc" id="acc-due"><h3>${anyLogin && !anyOpen ? 'Log in to keep your access' : anyOpen && !anyLogin ? 'Your accounts: where are they at?' : 'Your accounts need you'}</h3><div class="muted">${anyLogin ? 'Some accounts lock if you do not log in: log in, then press Logged in today (or set the date with Update). ' : ''}${anyOpen ? 'For an account that is not active yet, say where it is at: waiting on you, or on which office.' : ''}</div>
      <div class="acc-mine">${due.map(([a, r]) => accMineRow(me, a, r)).join('')}</div></div>`; };
  const myRecordsCard = () => {
    const me = S.me; if (!me || !num(me.Id)) return '';
    const acc = recOn('accts') ? accFor(me).map(a => [a, accOf(me.Id, a)]).filter(([a, r]) => r || accSelf(me, a)) : [], pf = recOn('perf') ? perfOf(me.Id) : [], du = recOn('duties') ? dutiesOf(me.Id) : [];
    const tr = recOn('training') ? trOf(me.Id) : null, trm = trMonths(tr);
    if (!acc.length && !pf.length && !du.length && !tr) return '';
    return `<div class="card" id="my-rec"><h3>Your records</h3><div class="muted">Kept by your supervisor. Ask them if something is wrong. Accounts marked Update are yours to keep current.</div>
      ${acc.length ? `<div class="acc-mine">${acc.map(([a, r]) => accMineRow(me, a, r)).join('')}</div>` : ''}
      ${pf.length ? `<div><b>Feedback:</b> ${pf.map(x => `${esc(x.Kind)} ${esc(fmtDay(String(x.DoneOn).slice(0, 10)))}`).join(', ')}</div>` : ''}
      ${du.length ? `<div><b>Additional duties:</b> ${du.map(x => `${esc(x.Duty)} ${dutyChip(x)}`).join(' ')}</div>` : ''}
      ${tr ? `<div><b>Upgrade training:</b> ${trChip(tr)}${trOpen(tr) && trm !== null ? ` month ${trm}` : ''}${trOpen(tr) && num(tr.CDCTotal) ? `, CDCs ${num(tr.CDCDone)} of ${num(tr.CDCTotal)}` : ''}${trOpen(tr) && num(tr.TasksTotal) ? `, core tasks ${num(tr.TasksDone)} of ${num(tr.TasksTotal)}` : ''}</div>` : ''}</div>`;
  };

  // Supervisors: add or change an account column (name, login every N days, who updates it), and the Waiting on list.
  const renderAccSetModal = () => { const md = S.modal, uid = num(md.uid), shell = (title, body) => `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="${esc(title)}"><div class="ch"><h3>${esc(title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>${body}</div></div>`;
    if (md.type === 'accWait') return shell('Waiting on list', `<div class="muted" style="font-size:13px">For ${esc(unitTitle(uid))} and the teams under it. An account's status can be Waiting on me, Waiting on one of these, Active, Expired or Not needed.</div>
      <div class="f"><label for="aw-list">Offices, separated by commas</label><input id="aw-list" class="inp" value="${esc(accWait(uid).join(', '))}" /></div>
      <div class="row"><button type="button" class="btn pri" id="aw-go">Save</button></div>`);
    const a = md.acc, st = a ? accSetOf(uid, a) : { every: 0, self: true }, inList = a && accTypes(uid).includes(a);
    return shell(a ? `Column: ${a}` : 'Add an account column', `<div class="muted" style="font-size:13px">For everyone in ${esc(unitTitle(uid))} and the teams under it.</div>
      ${a ? '' : (() => { const free = (accReg() || accAllNames()).filter(x => !accTypes(uid).includes(x));
        return accReg() ? `<div class="f"><label for="ac-name">Account</label><select id="ac-name" class="sel">${free.map(x => `<option>${esc(x)}</option>`).join('')}</select><div class="muted" style="font-size:12px">From the site's list of account types. Missing one? Ask an Echelon admin to add it under Admin, Account types.</div></div>`
          : `<div class="f"><label for="ac-name">Account</label><input id="ac-name" class="inp" maxlength="40" list="ac-known" placeholder="e.g. JWICS, SharePoint admin, Remedy" /><datalist id="ac-known">${free.map(x => `<option value="${esc(x)}">`).join('')}</datalist><div class="muted" style="font-size:12px">Pick a name already in use when you can, so the whole unit counts it together.</div></div>`; })()}
      <div class="f"><label for="ac-every">Log in every how many days to keep access</label><input id="ac-every" type="number" min="0" max="999" class="inp" style="width:120px" value="${num(st.every) || ''}" placeholder="Not needed" /><div class="muted" style="font-size:12px">Leave blank if logging in is not needed. People get a reminder a week before.</div></div>
      <label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="ac-self" ${st.self ? 'checked' : ''} /> Each person updates their own status and login date (on My log)</label>
      <label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="ac-ends" ${st.ends ? 'checked' : ''} /> Track an end or renewal date (for accounts that run out on a set day)</label>
      <div class="muted" style="font-size:12px">People can always say where an account is at when it is not active. Only supervisors set Not needed.</div>
      <div class="f"><label>Header color</label><div class="row acc-sw" role="radiogroup" aria-label="Header color">${ACC_COLORS.map(([v, n]) => `<label class="acc-swi" title="${n}"><input type="radio" name="ac-color" value="${v}" ${(st.color || '') === v ? 'checked' : ''} /><span style="${v ? `background:${v}` : 'background:var(--panel);border-style:dashed'}" aria-hidden="true"></span><span class="sr-only">${n}</span></label>`).join('')}</div></div>
      ${(() => { const l = accTypes(uid).filter(x => x !== a), cur = a && accTypes(uid).includes(a) ? accTypes(uid).indexOf(a) : l.length; return `<div class="f"><label for="ac-pos">Place it</label><select id="ac-pos" class="sel" style="width:auto">${l.map((x, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>Before ${esc(x)}</option>`).join('')}<option value="${l.length}" ${cur >= l.length ? 'selected' : ''}>At the end</option></select></div>`; })()}
      <div class="row"><button type="button" class="btn pri" id="ac-colgo">Save</button>${inList ? `<button type="button" class="btn" id="ac-coldel">Remove column</button>` : ''}</div>`); };
