  /* ===== Records (Team > Records): accounts each person holds, feedback sessions done, additional duties =====
     Supervisors (anyone over the person) and admins add and change them. People see their own on My log, read only. */
  const ACC_ST = ['Active', 'Pending', 'Expired', 'Not needed'], PERF_K = ['Initial', 'Midterm', 'Final', 'Requested', 'Objectives set', 'Other'];
  const ACC_DEF = ['NIPR', 'SIPR', 'Admin (elevated)', 'BUEM'];
  /* One list of account types for the site (Ech_Settings.Config "accReg"), kept by admins, so a unit has one SIPR, not five spellings of it.
     Teams pick their columns from it. Before an admin sets it, any name goes, but a name that matches one in use (ignoring case and spaces) uses that spelling. */
  const accNorm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const accReg = () => { const r = orgCfg().accReg; return Array.isArray(r) && r.length ? r : null; };
  const accInUse = () => { const n = {}; (S.accts || []).forEach(x => { if (x.Account) n[x.Account] = (n[x.Account] || 0) + 1; }); return n; };
  // Types an admin deleted for good (Config "accGone") stay out of the defaults and the name lists until someone adds them again.
  const accGone = () => new Set(orgCfg().accGone || []);
  const accDef = () => ACC_DEF.filter(x => !accGone().has(x));
  const accAllNames = () => [...new Set([...(accReg() || []), ...accDef(), ...Object.keys(accInUse()), ...S.units.flatMap(u => unitCfg(u.Id).accounts || [])])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const accCanon = (n) => { const k = accNorm(n); if (!k) return ''; return (accReg() || []).find(x => accNorm(x) === k) || accAllNames().find(x => accNorm(x) === k) || String(n).trim().slice(0, 40); };
  // A team that removed every column has an empty list (no columns), not the defaults.
  const accTypes = (uid) => { const v = cfgUp(uid, 'accounts'); return Array.isArray(v) ? v : accDef(); };
  // Columns a team removed (Team settings "accOff", from this team and the ones above). Records stay, but nobody sees them as columns
  // unless a team lists the account again.
  const accOffUp = (uid) => { const out = new Set(); let id = num(uid); for (let i = 0; i < 40 && id; i++) { (unitCfg(id).accOff || []).forEach(x => out.add(x)); id = parentOf(id); } return out; };
  /* Per account column, set by a supervisor (Team settings JSON "accSet", the nearest team up that sets it wins):
     every = days between logins to keep access (0 = not needed), self = the person updates their own status and login. */
  const accSetOf = (uid, a) => { let id = num(uid); for (let i = 0; i < 40 && id; i++) { const c = unitCfg(id).accSet; if (c && c[a]) return Object.assign({ every: 0, self: false, ends: false }, c[a]); id = parentOf(id); } return { every: 0, self: false, ends: false }; };
  // Offices an account can be waiting on (Team settings "accWait"); the person picks one as the status.
  const ACC_WAIT = ['Supervisor', 'CL', 'SM', 'WCO'];
  // Column header colors (accSet[name].color). Tints mix with the card color, so they read in light and dark looks.
  // More main colors, plus any hex code typed in (accSet[name].color is #rrggbb).
  const ACC_COLORS = [['', 'None'], ['#3b82f6', 'Blue'], ['#1e3a8a', 'Navy'], ['#0ea5e9', 'Sky'], ['#06b6d4', 'Cyan'], ['#14b8a6', 'Teal'], ['#22c55e', 'Green'], ['#15803d', 'Dark green'], ['#84cc16', 'Lime'],
    ['#eab308', 'Yellow'], ['#f59e0b', 'Amber'], ['#f97316', 'Orange'], ['#ef4444', 'Red'], ['#9f1239', 'Maroon'], ['#ec4899', 'Pink'], ['#8b5cf6', 'Purple'], ['#6366f1', 'Indigo'], ['#92400e', 'Brown'], ['#6b7280', 'Gray'], ['#111827', 'Black']];
  const hexNorm = (c) => { let v = String(c || '').trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + v.slice(1).split('').map(x => x + x).join(''); return hexOk(v) ? v.toLowerCase() : ''; };
  const accColor = (uid, a) => { const c = accSetOf(uid, a).color; return hexOk(c) ? c : ''; };
  const accWait = (uid) => { const v = cfgUp(uid, 'accWait'); return Array.isArray(v) && v.length ? v : ACC_WAIT; };
  const accStatuses = (uid) => ['Active', 'Waiting on me'].concat(accWait(uid).map(o => `Waiting on ${o}`), ['Expired', 'Not needed']);
  // Login to keep access: when the next one is due (null = not tracked).
  const accLoginDue = (uid, a, r) => { const ev = num(accSetOf(uid, a).every); if (!ev || !r || (r.Status && r.Status !== 'Active')) return null; const l = String(r.LastLogin || '').slice(0, 10); return l ? addDaysTo(l, ev) : todayStr(); };
  const addDaysTo = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  // What needs doing on one account, if anything: login overdue or due within a week, waiting on the person, waiting on an office, expired or ending.
  const ACC_ISS = [['over', 'Login overdue', '#ef4444'], ['soon', 'Login due this week', '#f59e0b'], ['me', 'Waiting on them', '#8b5cf6'], ['office', 'Waiting on an office', '#3b82f6'], ['exp', 'Expired or ending', '#6b7280']];
  const accIssue = (m, a, r) => { if (!r || r.Status === 'Not needed') return null; const due = accLoginDue(m.UnitId, a, r), dd = due ? daysTo(due) : null;
    if (r.Status === 'Expired') return 'exp'; if (/^Waiting on me$/i.test(r.Status || '')) return 'me'; if (/^Waiting on |^Pending$/i.test(r.Status || '')) return 'office';
    if (dd !== null && dd < 0) return 'over'; if (dd !== null && dd <= 7) return 'soon'; if (r.Status === 'Active' && daysTo(r.Expires) !== null && daysTo(r.Expires) <= 30) return 'exp'; return null; };
  const accIssuesOf = (m) => accFor(m).map(a => { const r = accOf(m.Id, a), k = accIssue(m, a, r); return k ? { m, a, r, k } : null; }).filter(Boolean);
  const PAP = [['over', 'Login overdue', '#ef4444'], ['them', 'They need to act', '#f59e0b'], ['sup', 'Supervisor to act', '#8b5cf6'], ['office', 'Waiting on an office', '#3b82f6']];
  const papKind = (x) => x.k === 'over' ? 'over' : x.who;
  // Stacked bars: one row per team, one color per kind of action. Click a team to open its Records.
  const accChart = (rows) => { const max = Math.max(1, ...rows.map(x => x.n)); return `<div class="acc-ch">${rows.map(x => `<div class="acc-chr"><button type="button" class="lnk" data-recsc="${x.u.Id}" title="Open ${esc(x.u.Title)} in Records">${esc(x.u.Title)}</button>
      <div class="acc-bar" role="img" aria-label="${esc(x.u.Title)}: ${PAP.filter(([k]) => x.c[k]).map(([k, l]) => `${x.c[k]} ${l}`).join(', ') || 'nothing needed'}">${PAP.map(([k, l, col]) => x.c[k] ? `<i style="width:${x.c[k] / max * 100}%;background:${col}" title="${x.c[k]} ${esc(l)}"></i>` : '').join('')}</div><b>${x.n || '<span class="muted">0</span>'}</b></div>`).join('')}
      <div class="row acc-leg">${PAP.map(([, l, col]) => `<span><i style="background:${col}"></i>${esc(l)}</span>`).join('')}</div></div>`; };
  const accTeamRows = (roots, ppl) => { const rows = []; roots.forEach(r => { const kids = kidUnits(r).sort(byTitle); (kids.length ? kids : [{ Id: r, Title: unitTitle(r) }]).forEach(u => rows.push(u)); if (kids.length && ppl.some(m => num(m.UnitId) === num(r))) rows.unshift({ Id: r, Title: `${unitTitle(r)} (staff)`, staff: true }); });
    return rows.map(u => { const ids = u.staff ? [num(u.Id)] : subtreeIds(u.Id), c = {}; let n = 0; ppl.filter(m => ids.includes(num(m.UnitId))).forEach(m => paperItems(m).forEach(x => { const k = papKind(x); c[k] = (c[k] || 0) + 1; n++; })); return { u, c, n }; }); };
  // My dashboard, for leads: what accounts need action under you, by team when you have teams under you, and the people you lead directly.
  const accTeamCard = () => { if (!S.me || !num(S.me.Id) || !isLead() || !featOn('records')) return ''; const below = everyoneBelow(); if (!below.length) return '';
    const all = below.flatMap(paperItems); if (!all.length) return '';
    const tops = leadUnitsOf(S.me, 'all').filter(id => !leadUnitsOf(S.me, 'all').some(o => o !== id && subtreeIds(o).includes(id))), rows = accTeamRows(tops, below);
    return `<div class="card" id="acc-team"><div class="ch"><h3>Paperwork that needs action (${all.length})</h3><button type="button" class="btn sm" data-nav="records">Open Records</button></div>
      ${rows.length > 1 ? accChart(rows) : ''}
      ${(() => { const c = accChase(below, true), n = c.them.length + Object.keys(c.office).length + c.sups.length; return n ? `<details class="acc-more"${S.accChaseOpen ? ' open' : ''}><summary class="btn sm" title="People you lead directly, and anyone further down who has waited past the escalation limit. Records lists everyone.">See who to follow up with (${c.them.length} ${c.them.length === 1 ? 'person' : 'people'}${(() => { const a = accChase(below, false).them.length; return a > c.them.length ? ` of ${a}` : ''; })()}${Object.keys(c.office).length ? `, ${Object.keys(c.office).length} office${Object.keys(c.office).length === 1 ? '' : 's'}` : ''})</summary>${accChaseHtml(below, 8, true)}</details>` : ''; })()}</div>`; };
  /* Who to get onto: what each person still owes on their accounts, how long it has sat, and whether they were nudged.
     "Waiting on Supervisor" is on the lead; any other office is grouped by office so you know who to call. */
  const NUDGE = 'Paperwork: ', NUDGE_OLD = 'Account paperwork: ';
  const accDays = (s) => { const t = Date.parse(s || ''); return isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 864e5)); };
  const accNudgeOf = (m) => S.tasks.filter(t => num(t.OwnerMemberId) === num(m.Id) && (String(t.Title || '').startsWith(NUDGE) || String(t.Title || '').startsWith(NUDGE_OLD)) && isOpen(t.Status)).sort((p, q) => num(q.Id) - num(p.Id))[0];
  const escDays = (uid) => num(cfgUp(uid, 'escDays')) || 21;
  // Feedback is overdue when the initial is not done 60 days after arriving, or the last session was over 180 days ago.
  // Kinds of people a team leaves out of feedback (Team settings "perfSkip", nearest team up wins), for example civilians whose appraisals someone above handles.
  const perfSkipOf = (uid) => { const v = cfgUp(uid, 'perfSkip'); return Array.isArray(v) ? v : []; };
  const perfSkipped = (m) => !!m && perfSkipOf(m.UnitId).includes(typeOf(m));
  /* A new supervisor needs a new initial feedback. Each session saved from v0.0.59 remembers the supervisor (SupervisorId).
     When their last initial was with someone else, the new one is due 60 days after the new supervisor took the seat (or the person moved in). */
  const perfSupStart = (m, sp) => { if (!sp) return ''; let uid = num(m.UnitId);
    for (let i = 0; i < 40 && uid; i++) { const l = unitLead(uid); if (l && num(l.Id) !== num(m.Id)) break; uid = parentOf(uid); }
    const a = activeAssignments().filter(x => num(x.MemberId) === num(sp.Id) && num(x.UnitId) === uid).map(x => String(x.Created || '').slice(0, 10)).filter(Boolean).sort().pop() || '';
    return [a, String(m.DutyStart || '').slice(0, 10)].filter(Boolean).sort().pop() || ''; };
  const perfNewSup = (m) => { const sp = supOf(m), ini = perfOf(m.Id).find(x => x.Kind === 'Initial');
    return sp && ini && num(ini.SupervisorId) && num(ini.SupervisorId) !== num(sp.Id) ? { sp, from: perfSupStart(m, sp), was: ini.SupervisorName || '' } : null; };
  /* Formal feedback timelines (DAFI 36-2406, as MSgt Gomula listed them for the report):
     - Initial within 60 days of the supervisor starting (DutyStart or arrival, or when a new supervisor took over).
     - Midterm halfway between that start (or the last close-out, if later) and the next evaluation close-out.
     - End of period (stored as Final) within 60 days after a close-out the supervisor rated (120 days or more supervised), when applicable.
     - Requested within 30 days of the Airman asking (an "Asked" entry).
     - AB, Amn and A1C, and SrA with under 20 months of service (TAFMSD), a midterm every 180 days after the initial
       until an evaluation is written or the rater changes (a new supervisor starts a new initial).
     Close-out dates are the Regular Air Force static close-out dates unless Team settings ("scod", nearest team up wins) say otherwise. */
  const PERF_LBL = { Initial: 'Initial', Midterm: 'Midterm', Final: 'End of period', Requested: 'Requested', 'Objectives set': 'Objectives set', Other: 'Other', Asked: 'Asked for feedback' };
  const perfLbl = (k) => PERF_LBL[k] || k;
  const SCOD_DEF = { SrA: '03-31', SSgt: '01-31', TSgt: '11-30', MSgt: '09-30', SMSgt: '07-31', CMSgt: '05-31' }, SCOD_R = Object.keys(SCOD_DEF);
  const scodSet = (uid) => { const c = cfgUp(uid, 'scod'); return Object.assign({}, SCOD_DEF, c && typeof c === 'object' ? c : {}); };
  const scodOf = (m) => { const v = scodSet(m.UnitId)[rankOf(m.Title)]; return /^\d\d-\d\d$/.test(String(v || '')) ? v : ''; };
  // The close-out on or before d (next = false) or the first one after d (next = true).
  const scodNear = (mmdd, d, next) => { const y = num(String(d).slice(0, 4)); for (const k of next ? [y - 1, y, y + 1, y + 2] : [y + 1, y, y - 1, y - 2]) { const x = `${k}-${mmdd}`; if (next ? x > d : x <= d) return x; } return ''; };
  const pDay = (x) => String(x || '').slice(0, 10);
  const perfMid = (a, b) => addDaysTo(a, Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5 / 2));
  const svcMonths = (m) => { const t = pDay(m.TAFMSD); if (!/^\d{4}-\d\d-\d\d$/.test(t)) return null; const a = parseDay(t), b = parseDay(todayStr()); return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0); };
  // When the current supervisor started supervising them, as well as Echelon can tell.
  const perfStart = (m) => { const ns = perfNewSup(m); if (ns && ns.from) return ns.from; return [pDay(m.DutyStart), pDay(m.ArrivalDate)].filter(Boolean).sort().pop() || ''; };
  // Every session they are owed right now: { k: Kind, due: 'YYYY-MM-DD' or '', why }. Sessions already done are left out.
  const perfDue = (m) => { if (!m || perfSkipped(m)) return []; const h = perfOf(m.Id), t = todayStr(), r = rankOf(m.Title), out = [], ns = perfNewSup(m), st = perfStart(m);
    const ini = ns ? null : h.find(x => x.Kind === 'Initial'), iniD = ini ? pDay(ini.DoneOn) : '';
    const doneSince = (kinds, d) => h.some(x => kinds.includes(x.Kind) && pDay(x.DoneOn) >= d);
    if (!iniD) out.push({ k: 'Initial', due: st ? addDaysTo(st, 60) : '', why: ns ? 'with their new supervisor' : st ? '60 days after supervision started' : 'start date not set' });
    const sc = scodOf(m), mo = svcMonths(m);
    // A SrA who already got an evaluation from this supervisor leaves the 180-day cycle.
    const ratedSrA = r === 'SrA' && sc && st && (() => { const p = scodNear(sc, t, false); return p && st <= addDaysTo(p, -120); })();
    const young = ['AB', 'Amn', 'A1C'].includes(r) || (r === 'SrA' && mo !== null && mo < 20 && !ratedSrA);
    if (young) { if (iniD) { const last = h.filter(x => ['Initial', 'Midterm'].includes(x.Kind) && pDay(x.DoneOn) >= iniD).map(x => pDay(x.DoneOn)).sort().pop() || iniD;
        out.push({ k: 'Midterm', due: addDaysTo(last, 180), why: r === 'SrA' ? 'every 180 days (under 20 months of service)' : 'every 180 days until their first evaluation' }); } }
    else if (sc) { const prev = scodNear(sc, t, false); let close = scodNear(sc, t, true);
      // Under 120 days of supervision by the close-out means no evaluation then, so the cycle runs to the one after.
      if (st && st > addDaysTo(close, -120)) close = scodNear(sc, close, true);
      const from = [st, prev].filter(Boolean).sort().pop() || prev, mid = perfMid(from, close);
      if (!doneSince(['Midterm'], from)) out.push({ k: 'Midterm', due: mid, why: `halfway to the ${fmtDay(close)} close-out` });
      if (prev && st && st <= addDaysTo(prev, -120) && t <= mid && !doneSince(['Final'], prev)) out.push({ k: 'Final', due: addDaysTo(prev, 60), why: `within 60 days of the ${fmtDay(prev)} close-out` }); }
    // No close-out date for their rank (officers, civilians, ranks not set): one session every 180 days, as before.
    else if (h.length && iniD) { const last = h.filter(x => x.Kind !== 'Asked').map(x => pDay(x.DoneOn)).sort().pop(); if (last) out.push({ k: 'Midterm', due: addDaysTo(last, 180), why: 'a session every 180 days' }); }
    const ask = h.find(x => x.Kind === 'Asked');
    if (ask && !h.some(x => !['Asked', 'Objectives set'].includes(x.Kind) && pDay(x.DoneOn) >= pDay(ask.DoneOn))) out.push({ k: 'Requested', due: addDaysTo(pDay(ask.DoneOn), 30), why: `they asked on ${fmtDay(pDay(ask.DoneOn))}` });
    return out.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')); };
  // The one to do next (the soonest), with how it stands: late, soon (30 days), later, or none.
  const perfNext = (m) => { const n = perfDue(m)[0]; if (!n) return null; const d = n.due ? daysTo(n.due) : null; return Object.assign({ d, st: d === null ? 'unknown' : d < 0 ? 'late' : d <= 30 ? 'soon' : 'later' }, n); };
  const perfLate = (m) => { if (!recOn('perf') || perfSkipped(m)) return null; const late = perfDue(m).filter(x => x.due && x.due < todayStr()); if (!late.length) return null;
    const x = late[0], d = -daysTo(x.due), h = perfOf(m.Id), arr = pDay(m.ArrivalDate);
    const mo = (v) => parseDay(v).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    // Long past due with nothing on record usually means it was never entered, so say that and when they arrived.
    const why = x.k === 'Initial' ? (perfNewSup(m) ? 'initial feedback with their new supervisor overdue' : !h.length && arr && d > 60 ? `no feedback on record (arrived ${mo(arr)}), initial overdue` : 'initial feedback overdue')
      : `${perfLbl(x.k).toLowerCase()} feedback overdue`;
    return { d, why, k: x.k }; };
  const perfChip = (n) => !n ? '<span class="chip t-grn">Up to date</span>' : `<span class="chip ${n.st === 'late' ? 't-red' : n.st === 'soon' ? 't-amb' : n.st === 'unknown' ? '' : 't-grn'}" title="${esc(n.why)}">${esc(perfLbl(n.k))}${n.due ? ` ${n.st === 'late' ? 'was due' : 'due'} ${esc(fmtDay(n.due))}` : ', date not known'}</span>`;
  /* Everything paperwork-like that is late, sorted by who has to act:
     them   = the person (accounts, checklist boxes past due, overdue Admin tasks, no WAR input by Thursday)
     sup    = their supervisor (feedback sessions, upgrade training checks, accounts waiting on a supervisor)
     office = an outside office (accounts waiting on WCO, SM and so on) */
  const paperItems = (m) => { const out = [], add = (who, a, why, d, k, x) => out.push(Object.assign({ m, who, a, why, d: d === null || d === undefined ? 0 : d, k }, x || {}));
    if (recOn('accts')) accIssuesOf(m).forEach(x => { const d = accDays(x.r.Modified);
      if (x.k === 'office') { const o = String(x.r.Status).replace(/^Waiting on /i, '') || 'an office'; if (/^supervisor$/i.test(o)) add('sup', x.a, 'account waiting on the supervisor', d, 'acc'); else add('office', x.a, 'account', d, 'acc', { office: o }); }
      else add('them', x.a, x.k === 'me' ? 'account waiting on them' : x.k === 'over' ? 'login overdue' : x.k === 'soon' ? 'log in this week' : 'account expired, needs renewing', d, x.k === 'over' ? 'over' : 'acc'); });
    (S.marks || []).filter(k => num(k.MemberId) === num(m.Id) && k.Status !== 'Done').forEach(k => { const cl = (S.checklists || []).find(c => num(c.Id) === num(k.ChecklistId)); if (!cl || !yes(cl.Active) || !cl.DueDate) return; const d = daysTo(cl.DueDate); if (d !== null && d <= 3) add('them', k.ItemName || k.Title, d < 0 ? `${cl.Title} past due` : `${cl.Title} due ${fmtDay(String(cl.DueDate).slice(0, 10))}`, Math.max(0, -d), 'cl'); });
    S.tasks.filter(t => num(t.OwnerMemberId) === num(m.Id) && t.Lane === 'Admin' && isOpen(t.Status) && t.DueDate && daysTo(t.DueDate) < 0 && !String(t.Title).startsWith(NUDGE) && !String(t.Title).startsWith(NUDGE_OLD)).forEach(t => add('them', t.Title, 'admin task overdue', -daysTo(t.DueDate), 'task', { t }));
    if (new Date().getDay() >= 4 && typeof warList === 'function') { const mon = mondayOf(todayStr()); if (!warList(mon, shiftDay(mon, 6), new Set([num(m.Id)])).length && S.tasks.some(t => num(t.OwnerMemberId) === num(m.Id))) add('them', 'WAR', 'no WAR input this week', 0, 'war'); }
    const pl = perfLate(m); if (pl) add('sup', 'Feedback', pl.why, pl.d, 'perf');
    if (recOn('training')) { const r = trOf(m.Id); if (trDue(r)) add('sup', `${r.Level || 'Upgrade'} training`, r.CheckedOn ? 'training check over 30 days' : 'training never checked', r.CheckedOn ? -daysTo(r.CheckedOn) - 30 : accDays(r.StartDate || r.Created), 'tr'); }
    return out; };
  // focus: on the dashboard, people you lead directly plus anyone further down whose oldest item passed the escalation limit.
  const accChase = (ppl, focus) => { const them = [], office = {}, sups = {}, direct = focus ? new Set(nextTier().map(x => num(x.m.Id))) : null;
    ppl.forEach(m => { const it = paperItems(m), mine = it.filter(x => x.who === 'them'), lim = escDays(m.UnitId), old = Math.max(0, ...mine.map(x => x.d));
      if (mine.length && (!direct || direct.has(num(m.Id)) || old >= lim)) them.push({ m, owe: mine, old, esc: !!direct && !direct.has(num(m.Id)), n: accNudgeOf(m) });
      it.filter(x => x.who === 'office').forEach(x => { (office[x.office] = office[x.office] || []).push(x); });
      it.filter(x => x.who === 'sup').forEach(x => { const sp = supOf(m), k = sp ? num(sp.Id) : 0; if (direct && sp && num(sp.Id) !== num(S.me.Id) && x.d < escDays(m.UnitId)) return; (sups[k] = sups[k] || { sp, items: [] }).items.push(x); }); });
    them.sort((p, q) => (q.owe.some(o => o.k === 'over') - p.owe.some(o => o.k === 'over')) || q.old - p.old || q.owe.length - p.owe.length);
    return { them, office, sups: Object.values(sups), you: [] }; };
  const offCall = (o) => wcOffCalls()[o];
  const renderOffCallModal = () => { const o = S.modal.office, cl = offCall(o) || {};
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Log a call to ${esc(o)}"><div class="ch"><h3>Call to ${esc(o)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">Write down what they said and when to check back, so nobody calls twice and nobody forgets. Everyone sees it on Waiting on an office.</div>
      <div class="fg"><div class="f"><label for="oc-on">Called on</label><input id="oc-on" type="date" class="inp" value="${esc(todayStr())}" /></div><div class="f"><label for="oc-next">Follow up on</label><input id="oc-next" type="date" class="inp" value="${esc(cl.next && daysTo(cl.next) > 0 ? cl.next : shiftDay(todayStr(), 3))}" /></div></div>
      <div class="f"><label for="oc-note">What they said</label><input id="oc-note" class="inp" maxlength="300" placeholder="e.g. Waiting on the SAAR signature, should be done Friday" /></div>
      <div class="row"><button type="button" class="btn pri" id="oc-go">Save</button>${offCall(o) ? '<button type="button" class="btn" id="oc-clear">Clear the last call</button>' : ''}</div></div></div>`; };
  const accChaseHtml = (ppl, max, focus) => { const c = accChase(ppl, focus), offs = Object.keys(c.office).sort(); if (!c.them.length && !offs.length && !c.sups.length) return '';
    const age = (d) => !d ? '' : ` (${d} day${d === 1 ? '' : 's'})`, show = c.them.slice(0, max || 999), lim = escDays(S.recSc || S.me.UnitId);
    const bulk = [7, 14, lim].filter((v, i, a) => a.indexOf(v) === i).map(n => [n, c.them.filter(x => x.old >= n && canRec(x.m)).length]).filter(([, k]) => k > 1);
    return `<div class="acc-chase">${c.them.length ? `<div class="acc-cs"><div class="acc-csh">They need to act <span class="muted">${c.them.length} ${c.them.length === 1 ? 'person' : 'people'}, overdue logins first, then longest wait</span></div>
      ${bulk.length ? `<div class="row" style="gap:6px">${bulk.map(([n, k]) => `<button type="button" class="btn sm" data-accnudgeall="${n}" data-ids="${c.them.filter(x => x.old >= n && canRec(x.m)).map(x => x.m.Id).join(',')}">Nudge everyone waiting ${n}+ days (${k})</button>`).join('')}</div>` : ''}
      ${show.map(x => `<div class="acc-cr"><div class="grow"><b>${esc(x.m.Title)}</b> <span class="muted">${esc(unitTitle(x.m.UnitId))}</span>${x.esc ? ` <span class="chip t-red" title="Waiting longer than ${escDays(x.m.UnitId)} days, so it shows for leads above too">Escalated</span>` : ''}<div class="acc-ci">${x.owe.map(o => `<span class="chip ${o.k === 'over' || o.d >= 14 ? 't-red' : 't-amb'}">${esc(o.a)}: ${esc(o.why)}${age(o.d)}</span>`).join(' ')}</div></div>
        ${x.n ? `<span class="muted" style="font-size:12px">Nudged ${fmtDay(String(x.n.Created || x.n.Modified || '').slice(0, 10))}</span>` : ''}${canRec(x.m) ? `<button type="button" class="btn sm${x.n ? '' : ' pri'}" data-accnudge="${x.m.Id}" title="Put a task on their dashboard listing what they owe">${x.n ? 'Nudge again' : 'Nudge'}</button>` : ''}</div>`).join('')}
      ${c.them.length > show.length ? `<div class="muted">and ${c.them.length - show.length} more in Records</div>` : ''}</div>` : ''}
      ${c.sups.length ? `<div class="acc-cs"><div class="acc-csh">Supervisors need to act <span class="muted">feedback, training checks, accounts waiting on them</span></div>${c.sups.map(g => `<div class="acc-cr"><div class="grow"><b>${g.sp ? esc(g.sp.Title) + (num(g.sp.Id) === num(S.me.Id) ? ' (you)' : '') : 'No supervisor set'}</b><div class="acc-ci">${g.items.sort((p, q) => q.d - p.d).map(x => `<span class="chip ${x.d >= 14 ? 't-red' : 't-amb'}">${esc(x.m.Title)}: ${esc(x.why)}${age(x.d)}</span>`).join(' ')}</div></div></div>`).join('')}</div>` : ''}
      ${offs.length ? `<div class="acc-cs"><div class="acc-csh">Waiting on an office <span class="muted">who to call</span></div>${offs.map(o => { const cl = offCall(o), fu = cl && cl.next && daysTo(cl.next) <= 0;
        return `<div class="acc-cr"><div class="grow"><b>${esc(o)}</b> <span class="muted">${c.office[o].length} account${c.office[o].length === 1 ? '' : 's'}</span>${fu ? ' <span class="chip t-red">Follow up due</span>' : ''}
          ${cl ? `<div class="muted" style="font-size:12.5px">Called ${esc(fmtDay(cl.on))}${cl.by ? ` by ${esc(cl.by)}` : ''}${cl.note ? `: ${esc(cl.note)}` : ''}${cl.next ? `. Follow up ${esc(fmtDay(cl.next))}` : ''}</div>` : ''}
          <div class="acc-ci">${c.office[o].sort((p, q) => q.d - p.d).map(x => `<span class="chip">${esc(x.m.Title)}, ${esc(x.a)}${age(x.d)}</span>`).join(' ')}</div></div><button type="button" class="btn sm" data-offcall="${esc(o)}">Log a call</button></div>`; }).join('')}</div>` : ''}</div>`; };
  // Admin: every account name in use, which ones are on the site's list, and merging duplicates into one.
  const accRegCard = () => { if (!recOn('accts')) return ''; const use = accInUse(), reg = accReg(), names = accAllNames();
    const ok2 = new Set(orgCfg().accNotDup || []), pair = (a, b) => [a, b].sort().join('|');
    const twins = (n) => names.filter(x => x !== n && !ok2.has(pair(x, n)) && (accNorm(x) === accNorm(n) || accNorm(x).startsWith(accNorm(n)) || accNorm(n).startsWith(accNorm(x))));
    return `<div class="card" id="accreg-card"><h3>Account types</h3><div class="muted">One list for the whole site, so the same account always has the same name and a commander can see everyone with, say, SIPR. Teams pick their columns from the ticked ones.${reg ? '' : ' Nothing is ticked yet, so teams can still type any name.'} Rename or Merge moves every record and team column to the new name. Names that look alike are flagged; press Not a duplicate when they really are different accounts.</div>
      <div class="tscroll"><table class="tt"><thead><tr><th>On the list</th><th>Name</th><th>Records</th><th>Rename to</th><th>Or merge into</th><th></th></tr></thead><tbody>${names.map(n => `<tr><td><input type="checkbox" class="accreg-on" value="${esc(n)}" ${!reg || reg.includes(n) ? 'checked' : ''} aria-label="${esc(n)} is on the list" /></td><td>${esc(n)}${twins(n).length ? ` <span class="chip t-amb" title="Looks like ${esc(twins(n).join(', '))}">Possible duplicate of ${esc(twins(n).join(', '))}</span> <button type="button" class="lnk" data-accnotdup="${esc(n)}" title="These are different accounts. Stop flagging them.">Not a duplicate</button>` : ''}</td><td>${use[n] || 0}</td>
        <td><input class="inp accreg-ren" data-from="${esc(n)}" maxlength="40" style="width:150px" aria-label="Rename ${esc(n)} to" placeholder="New name" /></td><td><select class="sel accreg-into" data-from="${esc(n)}" style="width:auto" aria-label="Merge ${esc(n)} into"><option value="">Keep</option>${names.filter(x => x !== n).map(x => `<option ${twins(n).includes(x) ? 'style="font-weight:600"' : ''}>${esc(x)}</option>`).join('')}</select></td>
        <td><button type="button" class="btn sm" data-accregdel="${esc(n)}" title="Take ${esc(n)} off every team and delete its records">Delete for good</button></td></tr>`).join('')}</tbody></table></div>
      <div class="f"><label for="accreg-new">Add types (comma separated)</label><input id="accreg-new" class="inp" placeholder="e.g. JWICS, SharePoint admin" /></div>
      <div class="row"><button type="button" class="btn pri" id="accreg-save">Save the list, renames and merges</button></div></div>`; };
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
  /* Supervisors keep their own feedback dates and accounts too, and can say an account is not needed for them:
     SSgt and up, officers, and civilians who hold a lead seat. */
  const supSelf = () => !!S.me && (rankIdx(S.me.Title) <= RANK_ORDER.indexOf('SSgt') || (rankOf(S.me.Title) === 'CIV' && leadUnitsOf(S.me, 'all').length > 0));
  const canRecOwn = (m) => canRec(m) || (!!m && !!S.me && num(m.Id) === num(S.me.Id) && supSelf());
  const daysTo = (d) => d ? Math.round((new Date(String(d).slice(0, 10) + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5) : null;
  /* Accounts per person: their team's list (Team settings, inherited from the teams above), plus any account added just for them
     (any record of theirs for an account their team does not list). "Not needed" stops one for them. */
  const accFor = (m) => { const t = accTypes(m.UnitId), off = accOffUp(m.UnitId), own = [...new Set((S.accts || []).filter(x => num(x.MemberId) === num(m.Id) && x.Account).map(x => x.Account))];
    return t.concat(own.filter(a => !t.includes(a) && !off.has(a))); };
  const accOf = (mid, a) => (S.accts || []).filter(x => num(x.MemberId) === num(mid) && x.Account === a).sort((p, q) => num(q.Id) - num(p.Id))[0];
  // mine: shown to the person themselves, so "Waiting on me" reads as waiting on you.
  const accChip = (r, mine) => {
    if (!r || !r.Status) return '<span class="muted">Not set</span>';
    if (/^Waiting on me$/i.test(r.Status)) return `<span class="chip t-amb">${mine ? 'Waiting on you' : 'Waiting on them'}</span>`;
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
    S.recSc = sc; const tab = S.recTab || 'accounts', need = { accounts: 'accts', perf: 'perf', duties: 'duties', training: 'training', decs: 'decs' }[tab];
    const ids = new Set(subtreeIds(sc)), ppl = S.members.filter(m => ids.has(num(m.UnitId)) && (canRec(m) || num(m.Id) === num(S.me.Id))).sort(byRank);
    const head = `<div class="ch"><div><h2 style="font-size:21px">Records</h2></div>
      <div class="row">${tuButton()}${nameSortSel()}<select id="rec-scope" class="sel" style="width:auto" aria-label="Whose records">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === sc ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select>
      <div class="seg rec-seg">${[['accounts', 'Accounts'], ['perf', 'Feedback'], ['duties', 'Additional duties'], ['training', 'Training'], ['decs', 'Decorations']].map(([k, l]) => `<button type="button" data-rtab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div></div></div>`;
    if (!recOn(need)) return head + `<div class="card"><div class="focus" style="font-size:13px">The ${esc(L[need])} list is not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add it with the list checker.'}</div></div>`;
    if (!ppl.length) return head + '<div class="card muted">Nobody here.</div>';
    const nm = (m) => `<td><b>${esc(m.Title)}</b><div class="muted" style="font-size:12px">${esc(unitTitle(m.UnitId))}</div></td>`;
    if (tab === 'accounts') {
      const types = [...new Set(accTypes(sc).concat(ppl.flatMap(accFor)))], bad = ppl.reduce((n, m) => n + accFor(m).filter(a => accBad(accOf(m.Id, a), m.UnitId, a)).length, 0), cols = canAccCols(sc);
      const show = (m, a) => { const r = accOf(m.Id, a); return accChip(r) + (accLoginChip(m.UnitId, a, r) ? `<div>${accLoginChip(m.UnitId, a, r)}</div>` : ''); };
      const cell = (m, a) => !accFor(m).includes(a) ? (canRecOwn(m) ? `<button type="button" class="lnk muted" data-recacc="${m.Id}" data-acc="${esc(a)}" title="Not tracked for ${esc(m.Title)}. Click to track it for them.">-</button>` : '<span class="muted">-</span>')
        : canRecOwn(m) || accSelf(m, a) ? `<button type="button" class="lnk" data-recacc="${m.Id}" data-acc="${esc(a)}">${show(m, a)}</button>` : show(m, a);
      const own = accTypes(sc), tint = (a, pc) => { const c = accColor(sc, a); return c ? ` style="background:color-mix(in srgb, ${c} ${pc}%, var(--panel))${pc > 15 ? `;border-top:4px solid ${c}` : ''}"` : ''; };
      const mv = (a) => { const i = own.indexOf(a); return cols && i >= 0 ? `<span class="acc-mv">${i > 0 ? `<button type="button" class="lnk" data-accmove="${esc(a)}" data-dir="-1" aria-label="Move ${esc(a)} left" title="Move left">&lsaquo;</button>` : ''}${i < own.length - 1 ? `<button type="button" class="lnk" data-accmove="${esc(a)}" data-dir="1" aria-label="Move ${esc(a)} right" title="Move right">&rsaquo;</button>` : ''}</span>` : ''; };
      const th = (a) => { const st = accSetOf(sc, a); return `<th${tint(a, 24)}>${mv(a)}${esc(a)}${st.every ? `<div class="muted" style="font-size:11px;font-weight:400">Log in every ${num(st.every)} days</div>` : ''}${st.self ? '<div class="muted" style="font-size:11px;font-weight:400">They update it</div>' : ''}${cols ? ` <button type="button" class="lnk" data-acccol="${esc(a)}" aria-label="Change the ${esc(a)} column" title="Change this column">Edit</button>` : ''}</th>`; };
      const kids = kidUnits(sc), chart = kids.length ? accTeamRows([sc], ppl.filter(m => num(m.Id) !== num(S.me.Id))) : [], tot = chart.reduce((n, x) => n + x.n, 0);
      const aPool = [...new Set(ppl.flatMap(accFor))].sort((x, y) => x.localeCompare(y)), who = aPool.includes(S.recWho) ? S.recWho : '';
      const holders = who ? ppl.map(m => ({ m, r: accOf(m.Id, who) })).filter(x => x.r && x.r.Status && x.r.Status !== 'Not needed') : [];
      const whoCard = `<div class="card" id="acc-who-card"><div class="ch"><h3>Everyone with an account</h3><select id="acc-who" class="sel" style="width:auto" aria-label="Account to list"><option value="">Pick an account</option>${aPool.map(x => `<option ${x === who ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
        ${who ? `<div class="muted" style="font-size:13px">${holders.length} ${holders.length === 1 ? 'person' : 'people'} in ${esc(unitTitle(sc))} with ${esc(who)}${holders.filter(x => x.r.Status === 'Active').length !== holders.length ? `, ${holders.filter(x => x.r.Status === 'Active').length} active` : ''}.</div>
          <div class="tscroll"><table class="tt"><thead><tr><th>Person</th><th>Team</th><th>Status</th><th>Last login</th></tr></thead><tbody>${holders.map(({ m, r }) => `<tr><td>${esc(m.Title)}</td><td>${esc(unitTitle(m.UnitId))}</td><td>${accChip(r)}</td><td>${r.LastLogin ? fmtDay(String(r.LastLogin).slice(0, 10)) : '<span class="muted">-</span>'}${accLoginChip(m.UnitId, who, r) ? ' ' + accLoginChip(m.UnitId, who, r) : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nobody yet.</td></tr>'}</tbody></table></div>`
          : '<div class="muted" style="font-size:13px">See everyone here who holds one account (for example SIPR), across every team under you.</div>'}</div>`;
      const chase = accChaseHtml(ppl.filter(m => num(m.Id) !== num(S.me.Id)));
      // Who to follow up with folds into one line above the table; it opens on a press and stays open while you work.
      const chartCard = chart.length > 1 || chase ? `<details class="card fold" id="acc-chart-card"${S.recChase ? ' open' : ''}><summary class="ch"><h3>Who to follow up with</h3>${(() => { const cc = tot ? null : accChase(ppl.filter(m => num(m.Id) !== num(S.me.Id)), true), k = tot || (cc ? cc.them.length + Object.keys(cc.office).length + cc.sups.length : 0); return `<span class="chip ${k ? 't-amb' : 't-grn'}">${k ? `${k} to chase` : 'Nothing to chase'}</span>`; })()}</summary>${chart.length > 1 ? accChart(chart) : ''}${chase}</details>` : '';
      return head + chartCard + `<div class="card"><div class="ch"><h3>Accounts</h3><span class="muted">${bad ? `<span class="chip t-amb">${bad} need attention</span> ` : ''}Click a cell to change it. + on a row tracks another account just for that person.${cols ? ' The arrows on a header move the column; Edit sets its color.' : ''}</span>
        ${cols ? `<div class="row"><button type="button" class="btn sm pri" data-acccol="">+ Column</button><button type="button" class="btn sm" id="acc-waitbtn" title="The offices an account can be waiting on">Waiting on list</button></div>` : ''}</div>
        <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th>${types.map(th).join('')}<th></th></tr></thead><tbody>
        ${ppl.map(m => `<tr>${nm(m)}${types.map(a => `<td${tint(a, 7)}>${cell(m, a)}</td>`).join('')}<td>${canRecOwn(m) ? `<button type="button" class="btn sm" data-recacc="${m.Id}" data-acc="" aria-label="Track another account for ${esc(m.Title)}">+</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>` + whoCard;
    }
    if (tab === 'perf') {
      const skip = perfSkipOf(sc), shown = ppl.filter(m => !perfSkipped(m)), out = ppl.length - shown.length, sk = ['Civilian', 'Contractor'];
      // Each date cell opens that person's feedback window with its type picked. A new supervisor shows on the Initial cell.
      const cellIn = (m, k, inner) => canRecOwn(m) ? `<button type="button" class="lnk rp-cell" data-recperf="${m.Id}" data-kind="${k}" title="Add or change ${esc(m.Title)}'s ${perfLbl(k).toLowerCase()} feedback">${inner}</button>` : inner;
      // Late first, then due soonest, so the list reads as the report.
      const nx = new Map(shown.map(m => [num(m.Id), perfNext(m)])), ord = (m) => { const n = nx.get(num(m.Id)); return n ? (n.due || '9999') : '99999'; };
      const rows = shown.slice().sort((a, b) => ord(a).localeCompare(ord(b)) || byRank(a, b)), late = rows.filter(m => (nx.get(num(m.Id)) || {}).st === 'late').length, soon = rows.filter(m => (nx.get(num(m.Id)) || {}).st === 'soon').length;
      const cols = ['Initial', 'Midterm', 'Final', 'Requested'], sco = scodSet(sc);
      const scodBox = canAccCols(sc) ? `<details class="rp-scod"><summary class="lnk">Close-out dates</summary><div class="muted" style="font-size:12px">The evaluation close-out date for each rank, for ${esc(unitTitle(sc))} and the teams under it. Midterms fall halfway to it and end-of-period feedback is due 60 days after it. These start as the Regular Air Force dates.</div>
        <div class="row" style="flex-wrap:wrap;gap:10px">${SCOD_R.map(r => `<label class="row" style="gap:4px;font-size:13px">${r} <input class="inp rp-scodin" data-r="${r}" style="width:80px" maxlength="5" placeholder="MM-DD" value="${esc(sco[r] || '')}" aria-label="${r} close-out date (MM-DD)" /></label>`).join('')}<button type="button" class="btn sm" id="rp-scodsave" data-scope="${sc}">Save dates</button></div></details>` : '';
      return head + `<div class="card"><div class="ch"><h3>Feedback sessions</h3><span class="muted">${late ? `<span class="chip t-red">${late} late</span> ` : ''}${soon ? `<span class="chip t-amb">${soon} due in 30 days</span> ` : ''}The type and date of each session. Nothing said in it is kept here. Click a date to add one.</span></div>
        <div class="muted" style="font-size:12.5px">Owed by is their supervisor: whoever holds the nearest Lead seat above them. Someone in a Team lead seat (for example a SrA team lead) is not counted as a supervisor. Next due follows the formal feedback rules: initial within 60 days of supervision starting, midterm halfway to the close-out, end of period within 60 days after a close-out, requested within 30 days, and every 180 days for AB to A1C and SrA under 20 months of service.</div>
        ${canAccCols(sc) ? `<div class="row" style="font-size:13px;gap:10px"><span>Leave out of feedback:</span>${sk.map(t => `<label class="row" style="gap:4px"><input type="checkbox" class="rp-skip" value="${t}" ${skip.includes(t) ? 'checked' : ''} /> ${t === 'Civilian' ? 'Civilians' : 'Contractors'}</label>`).join('')}<span class="muted" style="font-size:12px">For ${esc(unitTitle(sc))} and the teams under it, for example when someone above you handles civilian appraisals.</span></div>` : ''}
        ${out ? `<div class="muted" style="font-size:12.5px">${out} ${out === 1 ? 'person is' : 'people are'} left out (${esc(skip.join(', ').toLowerCase())}). They are not counted as late.</div>` : ''}
        ${scodBox}
        <div style="overflow-x:auto"><table class="rec-t rp-t"><thead><tr><th>Person</th><th title="Their supervisor owes the next session: the person in the nearest Lead seat above them. Team lead seats do not count.">Owed by</th><th>Next due</th>${cols.map(k => `<th>${perfLbl(k)}</th>`).join('')}<th></th></tr></thead><tbody>
        ${rows.map(m => { const h = perfOf(m.Id), last = (k) => h.find(x => x.Kind === k), ns = perfNewSup(m), n = nx.get(num(m.Id)), iniLate = n && n.k === 'Initial' && n.st === 'late';
          const sp = supOf(m);
          return `<tr>${nm(m)}<td data-l="Owed by">${sp ? `${esc(sp.Title)}${num(sp.Id) === num(S.me.Id) ? ' <span class="muted">(you)</span>' : ''}` : '<span class="chip t-amb" title="No one is in a Lead seat above them. Set a lead on their team in the Org chart.">No supervisor set</span>'}</td><td data-l="Next due">${perfChip(n)}</td>${cols.map(k => `<td>${cellIn(m, k, k === 'Initial' && ns ? `<span class="chip t-amb" title="Their last initial was${ns.was ? ' with ' + esc(ns.was) : ' with someone else'}">New supervisor: initial needed</span>` : last(k) ? esc(fmtDay(String(last(k).DoneOn).slice(0, 10))) : k === 'Initial' && iniLate ? '<span class="chip t-amb">Not done</span>' : '<span class="muted">None</span>')}</td>`).join('')}
            <td>${canRecOwn(m) ? `<button type="button" class="btn sm" data-recperf="${m.Id}">Add${h.length ? ` (${h.length})` : ''}</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">Nobody here gets feedback tracked.</td></tr>'}
        </tbody></table></div>
        <div class="row"><button type="button" class="btn sm" id="rp-print" data-scope="${sc}">Print feedback report</button><button type="button" class="btn sm" id="rp-copy" data-scope="${sc}">Copy table</button><span class="muted" style="font-size:12px">One line per person with their next session and when it is due, for a report or Excel.</span></div></div>`;
    }
    if (tab === 'decs') return decTab(head, ppl, nm);
    if (tab === 'training') {
      const due = ppl.filter(m => trDue(trOf(m.Id))).length, inT = ppl.filter(m => trOpen(trOf(m.Id))).length;
      return head + `<div class="card"><div class="ch"><h3>Upgrade training</h3><span class="muted">${due ? `<span class="chip t-amb">${due} check${due > 1 ? 's' : ''} due</span> ` : ''}${inT} in training. Months count from the start date. A check older than 30 days puts a reminder on their supervisor's My dashboard.</span></div>
        <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th><th>Training</th><th>Started</th><th>Months</th><th>CDCs</th><th>Core tasks</th><th>Last check</th><th></th></tr></thead><tbody>
        ${ppl.slice().sort((a, b) => { const k = (m) => { const r = trOf(m.Id); return trDue(r) ? 0 : trOpen(r) ? 1 : r ? 2 : 3; }; return k(a) - k(b); }).map(m => { const r = trOf(m.Id), mo = trMonths(r), cur = r && r.Status !== 'Completed';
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
        ${md.acc && !team ? `<div class="muted" style="font-size:12px">Tracked just for ${esc(m.Title)} (their team does not list it).</div>` : md.acc && !accFor(m).includes(md.acc) ? '' : ''}<div class="fg"><div class="f"><label for="ra-st">Status</label><select id="ra-st" class="sel">${['', ...new Set(accStatuses(m.UnitId).filter(x => canRecOwn(m) || x !== 'Not needed').concat(r.Status ? [r.Status] : []))].map(s => `<option value="${esc(s)}" ${s === (r.Status || '') ? 'selected' : ''}>${s ? esc(s) : 'Not set'}</option>`).join('')}</select></div>
        ${md.acc && (accSetOf(m.UnitId, md.acc).ends || r.Expires) || !md.acc ? `<div class="f"><label for="ra-exp">Ends or renews on</label><input id="ra-exp" type="date" class="inp" value="${esc(String(r.Expires || '').slice(0, 10))}" /></div>` : ''}</div>
        ${md.acc && accSetOf(m.UnitId, md.acc).every && (canRecOwn(m) || accLogSelf(m, md.acc)) ? `<div class="f"><label for="ra-login">Last logged in</label><div class="row"><input id="ra-login" type="date" class="inp" style="width:170px" max="${todayStr()}" value="${esc(String(r.LastLogin || '').slice(0, 10))}" /><button type="button" class="btn sm" id="ra-today">Today</button></div><div class="muted" style="font-size:12px">Needs a login every ${num(accSetOf(m.UnitId, md.acc).every)} days to keep access. ${accLoginChip(m.UnitId, md.acc, r)}</div></div>` : ''}
        <div class="f"><label for="ra-note">Note (no passwords or PII)</label><input id="ra-note" class="inp" maxlength="200" value="${esc(r.Note || '')}" placeholder="e.g. waiting on 2875, ticket number" /></div>
        <div class="row"><button type="button" class="btn pri" id="ra-save">Save</button>${md.acc && !team && r.Id && canRecOwn(m) ? `<button type="button" class="btn" id="ra-del">Stop tracking for them</button>` : ''}${r.UpdatedBy ? `<span class="muted">Last changed by ${esc(r.UpdatedBy)}</span>` : ''}</div>
        ${md.acc && team ? `<div class="muted" style="font-size:12px">Their team tracks ${esc(md.acc)}. If ${esc(m.Title)} does not need it, set Status to Not needed.</div>` : ''}`); }
    if (md.type === 'recPerf') { const h = perfOf(m.Id), sp = supOf(m), ns = perfNewSup(m);
      return shell(`${m.Title}: feedback`, `${sp ? `<div class="muted" style="font-size:13px">Supervisor: ${esc(sp.Title)}.${ns ? ` Their last initial was${ns.was ? ' with ' + esc(ns.was) : ' with someone else'}, so a new initial is due.` : ''}</div>` : ''}<div class="fg"><div class="f"><label for="rp-kind">Type</label><select id="rp-kind" class="sel">${PERF_K.concat(['Asked']).map(k => `<option value="${k}" ${k === (md.kind || (ns ? 'Initial' : '')) ? 'selected' : ''}>${k === 'Asked' ? 'They asked for feedback (due in 30 days)' : perfLbl(k)}</option>`).join('')}</select></div>
        <div class="f"><label for="rp-date">Date (done, or asked)</label><input id="rp-date" type="date" class="inp" value="${todayStr()}" max="${todayStr()}" /></div></div>
        <div class="row"><button type="button" class="btn pri" id="rp-save">Add</button></div>
        ${(() => { const n = perfNext(m); return `<div class="muted" style="font-size:13px">Next: ${perfChip(n)}${n && n.why ? ` <span style="font-size:12px">(${esc(n.why)})</span>` : ''}</div>`; })()}
        <h4>Done so far</h4>${h.map(x => `<div class="row"><span class="grow">${esc(perfLbl(x.Kind))}, ${esc(fmtDay(String(x.DoneOn).slice(0, 10)))}${x.SupervisorName ? ` <span class="muted">with ${esc(x.SupervisorName)}</span>` : ''} <span class="muted">${esc(x.RecordedBy || '')}</span></span><button type="button" class="lnk" data-rpdel="${x.Id}">Remove</button></div>`).join('') || '<div class="muted">None yet.</div>'}`); }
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
  const accMineRow = (me, a, r) => { const self = accSelf(me, a), ev = num(accSetOf(me.UnitId, a).every) && accLogSelf(me, a) && !(r && r.Status && r.Status !== 'Active');
    return `<div class="row" style="gap:8px;padding:4px 0;border-bottom:1px solid var(--line)"><b style="min-width:110px">${esc(a)}</b>${accChip(r, true)} ${accLoginChip(me.UnitId, a, r)}<span class="grow"></span>
      ${ev ? `<button type="button" class="btn sm pri" data-acclog="${esc(a)}">Logged in today</button>` : ''}${self ? `<button type="button" class="btn sm${accOpen(r) && !ev ? ' pri' : ''}" data-recacc="${me.Id}" data-acc="${esc(a)}">${accOpen(r) && !(r && /^Waiting on /i.test(r.Status || '')) ? 'Where is it at?' : 'Update'}</button>` : ''}</div>`; };
  // My dashboard: your account logins due within a week.
  const accLoginCard = () => { const me = S.me; if (!me || !num(me.Id) || !recOn('accts')) return '';
    const login = (a, r) => { const d = accLoginDue(me.UnitId, a, r); return d && daysTo(d) <= 7; };
    const due = accFor(me).map(a => [a, accOf(me.Id, a)]).filter(([a, r]) => login(a, r) || (accOpen(r) && r.Status !== 'Expired') || (r && r.Status === 'Expired' && accSelf(me, a))); if (!due.length) return '';
    const anyLogin = due.some(([a, r]) => login(a, r)), anyOpen = due.some(([a, r]) => !login(a, r));
    return `<div class="card alertc" id="acc-due"><h3>${anyLogin && !anyOpen ? 'Log in to keep your access' : anyOpen && !anyLogin ? 'Accounts not active yet' : 'Your accounts need you'}</h3><div class="muted">${anyLogin ? 'Some accounts lock if you do not log in: log in, then press Logged in today (or set the date with Update). ' : ''}${anyOpen ? 'For an account that is not active yet, say where it is at: waiting on you, or on which office.' : ''}</div>
      <div class="acc-mine">${due.map(([a, r]) => accMineRow(me, a, r)).join('')}</div></div>`; };
  const myRecordsCard = () => {
    const me = S.me; if (!me || !num(me.Id)) return '';
    const acc = recOn('accts') ? accFor(me).map(a => [a, accOf(me.Id, a)]).filter(([a, r]) => r || accSelf(me, a)) : [], pf = recOn('perf') ? perfOf(me.Id) : [], du = recOn('duties') ? dutiesOf(me.Id) : [];
    const tr = recOn('training') ? trOf(me.Id) : null, trm = trMonths(tr);
    if (!acc.length && !pf.length && !du.length && !tr) return '';
    return `<div class="card" id="my-rec"><h3>Your records</h3><div class="muted">Kept by your supervisor. Ask them if something is wrong. Accounts marked Update are yours to keep current.</div>
      ${acc.length ? `<div class="acc-mine">${acc.map(([a, r]) => accMineRow(me, a, r)).join('')}</div>` : ''}
      ${pf.length ? `<div><b>Feedback:</b> ${pf.map(x => `${esc(perfLbl(x.Kind))} ${esc(fmtDay(String(x.DoneOn).slice(0, 10)))}`).join(', ')}</div>` : ''}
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
      ${(() => { const cur = hexOk(st.color) ? String(st.color).toLowerCase() : '', own = cur && !ACC_COLORS.some(([v]) => v === cur);
        return `<div class="f"><label>Header color</label><div class="row acc-sw" role="radiogroup" aria-label="Header color">${ACC_COLORS.map(([v, n]) => `<label class="acc-swi" title="${n}"><input type="radio" name="ac-color" value="${v}" ${cur === v ? 'checked' : ''} /><span style="${v ? `background:${v}` : 'background:var(--panel);border-style:dashed'}" aria-hidden="true"></span><span class="sr-only">${n}</span></label>`).join('')}
          <label class="acc-swi" title="Your own color"><input type="radio" name="ac-color" value="own" ${own ? 'checked' : ''} /><span id="ac-own-sw" style="background:${own ? cur : 'conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#8b5cf6,#ef4444)'}" aria-hidden="true"></span><span class="sr-only">Your own color</span></label></div>
          <div class="row" style="gap:6px;margin-top:6px"><label for="ac-hex" style="font-size:13px">Or a hex code</label><input id="ac-hex" class="inp" style="width:110px" maxlength="7" placeholder="#1a2b3c" value="${own ? cur : ''}" /><input id="ac-pick" type="color" value="${cur || '#3b82f6'}" aria-label="Pick a color" style="width:40px;height:32px;padding:0;border:0;background:none" /></div></div>`; })()}
      ${(() => { const l = accTypes(uid).filter(x => x !== a), cur = a && accTypes(uid).includes(a) ? accTypes(uid).indexOf(a) : l.length; return `<div class="f"><label for="ac-pos">Place it</label><select id="ac-pos" class="sel" style="width:auto">${l.map((x, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>Before ${esc(x)}</option>`).join('')}<option value="${l.length}" ${cur >= l.length ? 'selected' : ''}>At the end</option></select></div>`; })()}
      <div class="row"><button type="button" class="btn pri" id="ac-colgo">Save</button>${a ? `<button type="button" class="btn" id="ac-coldel">Remove column</button>` : ''}</div>
      ${a && !inList ? `<div class="muted" style="font-size:12px">${esc(a)} shows here because some people have a record for it. Remove column hides it for ${esc(unitTitle(uid))} and the teams under it.</div>` : ''}`); };

  /* ===== Snapshot (Team > Snapshot): one page per team for a staff meeting. Print it, or show it on screen. ===== */
  const snapRows = (sc) => { const kids = kidUnits(sc).sort(byTitle), units = kids.length ? kids.map(u => ({ u, ids: subtreeIds(u.Id) })) : [{ u: S.units.find(x => num(x.Id) === num(sc)) || { Id: sc, Title: unitTitle(sc) }, ids: subtreeIds(sc) }];
    if (kids.length && S.members.some(m => num(m.UnitId) === num(sc))) units.unshift({ u: { Id: sc, Title: `${unitTitle(sc)} (staff)` }, ids: [num(sc)] });
    const pc = (a, b) => b ? Math.round(a / b * 100) : null, today = todayStr();
    return units.map(({ u, ids }) => { const ppl = S.members.filter(m => ids.includes(num(m.UnitId)) && !m.DepartedOn), pid = new Set(ppl.map(m => num(m.Id)));
      let at = 0, ok = 0; if (recOn('accts')) ppl.forEach(m => accFor(m).forEach(a => { const r = accOf(m.Id, a); if (r && r.Status === 'Not needed') return; at++; if (r && r.Status === 'Active' && !accIssue(m, a, r)) ok++; }));
      const mk = (S.marks || []).filter(k => pid.has(num(k.MemberId)) && (S.checklists || []).some(c => num(c.Id) === num(k.ChecklistId) && yes(c.Active)));
      const fbp = ppl.filter(m => !perfSkipped(m)), fb = recOn('perf') ? fbp.filter(m => !perfLate(m)).length : null, tr = recOn('training') ? ppl.map(m => trOf(m.Id)).filter(trOpen) : [];
      const rc = { Present: 0, Late: 0, Out: 0, 'Not here': 0, none: 0 }; ppl.forEach(m => { const r = typeof latestRec === 'function' ? latestRec(m.Id, today) : null; const st = r ? r.Status : ''; if (st === 'Present' || st === 'Late' || st === 'Not here') rc[st]++; else if (st) rc.Out++; else rc.none++; });
      const late = S.tasks.filter(t => pid.has(num(t.OwnerMemberId)) && isOpen(t.Status) && t.DueDate && daysTo(t.DueDate) < 0).length, paper = ppl.reduce((n, m) => n + paperItems(m).length, 0);
      return { u, n: ppl.length, acc: pc(ok, at), cl: pc(mk.filter(k => k.Status === 'Done').length, mk.length), fb: fb === null ? null : pc(fb, fbp.length), tr: tr.length ? pc(tr.filter(r => !trDue(r)).length, tr.length) : null, rc, late, paper }; }); };
  const snapCell = (v) => v === null ? '<span class="muted">-</span>' : `<span class="snap-p ${v >= 90 ? 'g' : v >= 70 ? 'a' : 'r'}">${v}%</span>`;
  const snapRc = (rc) => rc.none === rc.Present + rc.Late + rc.Out + rc['Not here'] + rc.none ? '<span class="muted">Not taken</span>' : `${rc.Present + rc.Late} here${rc.Out ? `, ${rc.Out} out` : ''}${rc['Not here'] ? `, <b>${rc['Not here']} not here</b>` : ''}${rc.none ? `, ${rc.none} not marked` : ''}`;
  const renderSnapshot = () => { const scopes = scopeOpts(), sc = scopes.some(x => num(x.u.Id) === num(S.recScope)) ? num(S.recScope) : num((scopes[0] || { u: {} }).u.Id); S.recSc = sc;
    const rows = snapRows(sc), tot = (k) => rows.reduce((a, r) => a + r[k], 0);
    return `<div class="ch"><div><h2 style="font-size:21px">Snapshot</h2><div class="muted">${esc(unitTitle(sc))} on ${esc(fmtDay(todayStr()))}: one page for a staff meeting. Green is 90% or better, amber 70% or better.</div></div>
      <div class="row"><select id="rec-scope" class="sel" style="width:auto" aria-label="Which unit">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === sc ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select><button type="button" class="btn" id="snap-print">Print</button></div></div>
      <div class="card"><div class="tscroll"><table class="tt snap-t"><thead><tr><th>Team</th><th>People</th><th title="Accounts current">Accounts</th><th title="Checklists done">Checklists</th><th title="Feedback sessions current">Feedback</th><th title="Upgrade training checks">Training</th><th title="Roll call today">Roll call</th><th title="Overdue tasks">Overdue</th><th title="Paperwork still to chase">To chase</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><button type="button" class="lnk" data-recsc="${r.u.Id}"><b>${esc(r.u.Title)}</b></button></td><td data-l="People">${r.n}</td><td data-l="Accounts current">${snapCell(r.acc)}</td><td data-l="Checklists done">${snapCell(r.cl)}</td><td data-l="Feedback current">${snapCell(r.fb)}</td><td data-l="Training checks">${snapCell(r.tr)}</td><td data-l="Roll call today">${snapRc(r.rc)}</td><td data-l="Overdue tasks">${r.late ? `<b>${r.late}</b>` : '0'}</td><td data-l="Paperwork to chase">${r.paper ? `<b>${r.paper}</b>` : '0'}</td></tr>`).join('')}
      </tbody>${rows.length > 1 ? `<tfoot><tr><th>All</th><th>${tot('n')}</th><th colspan="5"></th><th>${tot('late')}</th><th>${tot('paper')}</th></tr></tfoot>` : ''}</table></div></div>`; };
  // The feedback report: everyone tracked under a team, late first. Used by Print feedback report and Copy table.
  const perfReport = (sc) => { const ids = new Set(subtreeIds(num(sc))); return S.members.filter(m => ids.has(num(m.UnitId)) && !perfSkipped(m) && !isIncoming(m)).map(m => { const n = perfNext(m), h = perfOf(m.Id), sp = supOf(m), last = (k) => { const x = h.find(y => y.Kind === k); return x ? pDay(x.DoneOn) : ''; };
      return { m, n, sp, team: unitTitle(m.UnitId), ini: last('Initial'), mid: last('Midterm'), eor: last('Final'), req: last('Requested') }; })
    .sort((a, b) => ((a.n && a.n.due) || '9999').localeCompare((b.n && b.n.due) || '9999') || byRank(a.m, b.m)); };
  const perfState = (n) => !n ? 'Up to date' : n.st === 'late' ? `Late ${-n.d} days` : n.st === 'unknown' ? 'Start date not set' : n.st === 'soon' ? `Due in ${n.d} days` : 'On track';
  const perfPrint = (sc) => { const rows = perfReport(sc), ban = 'UNCLASSIFIED // CUI WHERE MARKED', late = rows.filter(r => r.n && r.n.st === 'late').length, soon = rows.filter(r => r.n && r.n.st === 'soon').length, d = (x) => x ? esc(fmtDay(x)) : '-';
    acctPrintGo(`<!DOCTYPE html><html><head><title>Feedback report</title><style>body{font:12px "Segoe UI",Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:6px 0}.ban{text-align:center;font-weight:700;letter-spacing:.05em}table{border-collapse:collapse;width:100%;margin-top:10px}th,td{border:1px solid #888;padding:5px 7px;text-align:left}th{background:#eee}.late{font-weight:700}</style></head><body>
      <div class="ban">${ban}</div><h1>Formal feedback: ${esc(unitTitle(sc))}</h1><div>${esc(fmtDay(todayStr()))}. ${rows.length} people, ${late} late, ${soon} due in the next 30 days, ${rows.length - late - soon} on track.</div>
      <table><thead><tr><th>Name</th><th>Team</th><th>Supervisor</th><th>Next session</th><th>Due</th><th>Status</th><th>Initial</th><th>Midterm</th><th>End of period</th><th>Requested</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="${r.n && r.n.st === 'late' ? 'late' : ''}"><td>${esc(r.m.Title)}</td><td>${esc(r.team)}</td><td>${esc(r.sp ? r.sp.Title : '-')}</td><td>${r.n ? esc(perfLbl(r.n.k)) : '-'}</td><td>${r.n ? d(r.n.due) : '-'}</td><td>${esc(perfState(r.n))}</td><td>${d(r.ini)}</td><td>${d(r.mid)}</td><td>${d(r.eor)}</td><td>${d(r.req)}</td></tr>`).join('')}</tbody></table>
      <div style="margin-top:8px">Rules: initial within 60 days of supervision starting; midterm halfway between supervision start and the evaluation close-out; end of period within 60 days after an evaluation, when applicable; requested within 30 days of the request; AB through SrA with under 20 months of service, a midterm every 180 days after the initial until an evaluation is written or the rater changes.</div>
      <div class="ban" style="margin-top:14px">${ban}</div></body></html>`); };
  const snapPrint = () => { const sc = S.recSc, rows = snapRows(sc), ban = 'UNCLASSIFIED // CUI WHERE MARKED', pv = (v) => v === null ? '-' : v + '%';
    acctPrintGo(`<!DOCTYPE html><html><head><title>Snapshot</title><style>body{font:12px "Segoe UI",Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:6px 0}.ban{text-align:center;font-weight:700;letter-spacing:.05em}table{border-collapse:collapse;width:100%;margin-top:10px}th,td{border:1px solid #888;padding:5px 7px;text-align:left}th{background:#eee}</style></head><body>
      <div class="ban">${ban}</div><h1>Snapshot: ${esc(unitTitle(sc))}</h1><div>${esc(fmtDay(todayStr()))}. Printed ${esc(new Date().toLocaleString(undefined, { hour12: false }))}</div>
      <table><thead><tr><th>Team</th><th>People</th><th>Accounts current</th><th>Checklists done</th><th>Feedback current</th><th>Training checks</th><th>Roll call today</th><th>Overdue tasks</th><th>Paperwork to chase</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.u.Title)}</td><td>${r.n}</td><td>${pv(r.acc)}</td><td>${pv(r.cl)}</td><td>${pv(r.fb)}</td><td>${pv(r.tr)}</td><td>${snapRc(r.rc).replace(/<[^>]+>/g, '')}</td><td>${r.late}</td><td>${r.paper}</td></tr>`).join('')}</tbody></table>
      <div class="ban" style="margin-top:14px">${ban}</div></body></html>`); };
