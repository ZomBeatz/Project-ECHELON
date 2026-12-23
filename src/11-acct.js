  /* ===================== Accountability ===================== */
  const ACCT_OUT = ['Leave', 'Pass', 'Comp day', 'TDY', 'Deployed', 'Sick call', 'Quarters', 'Appointment', 'Training', 'Other'];
  // Reasons someone is out, per roll call. Leads and admins change them in Team settings; the calendar's types always stay usable.
  const outsFor = (uid) => { const o = (unitCfg(uid).acct || {}).outs; return Array.isArray(o) && o.length ? o : ACCT_OUT; };
  // Named takers: people a lead picks to take roll call for a team, even if they do not lead it (acct.takers in the team's settings).
  const acctTakerOf = (uid) => ((unitCfg(uid).acct || {}).takers || []).map(num).includes(num(S.me && S.me.Id));
  const acctTaker = () => !!S.me && S.units.some(u => (unitCfg(u.Id).acct || {}).on && acctTakerOf(u.Id));
  const acctUnits = () => S.units.filter(u => (unitCfg(u.Id).acct || {}).on && (isAdmin() || areaOf(S.me, 'all').has(num(u.Id)) || acctTakerOf(u.Id))).sort(byTitle);
  // Who is on a roll call: everyone under the team who is on board, minus the types and people the team leaves out (acct.skipTypes, acct.skip).
  // Sorted by rank, by last name (acct.sort = 'last') or by team then rank (acct.sort = 'team').
  const byLast = (a, b) => lastName(a.Title).localeCompare(lastName(b.Title)) || String(a.Title).localeCompare(String(b.Title));
  // One rule for who counts, used by roll call, alerts and reports: on board that day and not left out by the team (or the team whose roll call covers them).
  const acctSkipped = (uid, m) => { const a = (uid && unitCfg(uid).acct) || {}; return (a.skipTypes || []).includes(typeOf(m)) || (a.skip || []).map(num).includes(num(m.Id)); };
  const acctRoster = (uid, day) => { const ids = subtreeIds(uid), a = unitCfg(uid).acct || {};
    return S.members.filter(m => ids.includes(num(m.UnitId)) && onBoard(m, day) && !acctSkipped(uid, m)).sort(a.sort === 'last' ? byLast : a.sort === 'team' ? byTeam : byRankOnly); };
  // Out at roll call: a full-day entry, or (when roll call has a time) an appointment covering that time.
  const outAtRoll = (m, day, c) => { const a = absOn(m.Id, day), full = a.find(fullDay); if (full) return full;
    return (c && c.mode === 'time' && a.find(x => x.Kind === 'Appointment' && x.StartTime && x.StartTime <= c.time && (!x.EndTime || x.EndTime >= c.time))) || null; };
  const acctRec = (day, mid) => S.acct.filter(r => String(r.Day).slice(0, 10) === day && num(r.MemberId) === num(mid)).sort((a, b) => num(b.Id) - num(a.Id))[0];
  const supOf = (m) => { let uid = num(m.UnitId); for (let i = 0; i < 40 && uid; i++) { const l = unitLead(uid); if (l && num(l.Id) !== num(m.Id)) return l; uid = parentOf(uid); } return null; };
  const acctCfg = (uid) => Object.assign({ mode: 'time', time: '07:30', lateTo: 'sup' }, unitCfg(uid).acct || {});
  const checkLbl = (c) => c.mode === 'day' ? 'the day' : `roll call at ${c.time}`;
  const acctPrefill = (m, day, c) => {
    const r = acctRec(day, m.Id); if (r) return { st: r.Status || '', time: r.ArrivedAt || '', note: r.Note || '', send: c.lateTo, saved: r };
    const a = absOn(m.Id, day), full = a.find(fullDay);
    if (full) return { st: full.Kind, auto: 1, send: c.lateTo };
    const ap = c.mode === 'time' && a.find(x => x.Kind === 'Appointment' && x.StartTime && x.StartTime <= c.time && (!x.EndTime || x.EndTime >= c.time));
    return ap ? { st: ap.Kind, auto: 1, send: c.lateTo } : { st: '', send: c.lateTo, hint: a[0] };
  };
  const acctDraft = (uid, day) => {
    const key = `${uid}|${day}`, c = acctCfg(uid);
    if (!S.acctD || S.acctD.key !== key) { S.acctD = { key, rows: {} }; acctRoster(uid, day).forEach(m => { S.acctD.rows[num(m.Id)] = acctPrefill(m, day, c); }); }
    return S.acctD;
  };
  const acctSum = (rows) => { const s = { Present: 0, Late: 0, 'Not here': 0, out: {}, none: 0 }; Object.values(rows).forEach(r => { if (!r.st) s.none++; else if (s[r.st] !== undefined) s[r.st]++; else s.out[r.st] = (s.out[r.st] || 0) + 1; }); return s; };
  const acctReport = (uid, day) => {
    const c = acctCfg(uid), d = acctDraft(uid, day), s = acctSum(d.rows), roster = acctRoster(uid, day), nm = (st) => roster.filter(m => (d.rows[num(m.Id)] || {}).st === st).map(m => m.Title);
    const outN = Object.values(s.out).reduce((a, b) => a + b, 0);
    return `${unitTitle(uid)} accountability, ${fmtDay(day)}${c.mode === 'time' ? ' ' + c.time : ''}: ${roster.length} assigned, ${roster.length - s.none - s['Not here']} accounted for. Present ${s.Present}, late ${s.Late}${outN ? `, out ${outN} (${Object.entries(s.out).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}.` +
      (s.Late ? ` Late: ${nm('Late').join(', ')}.` : '') + (s['Not here'] ? ` Not here: ${nm('Not here').join(', ')}.` : '') + (s.none ? ` Not reported: ${roster.filter(m => !(d.rows[num(m.Id)] || {}).st).map(m => m.Title).join(', ')}.` : '');
  };
  const renderAcctTake = (uid, day) => {
    const c = acctCfg(uid), d = acctDraft(uid, day), s = acctSum(d.rows), roster = acctRoster(uid, day);
    const sendSel = (mid, v) => `<select class="sel ac-send" data-mid="${mid}" aria-label="Send a follow-up task to">${[['sup', 'Task to supervisor'], ['person', 'Task to them'], ['both', 'Task to both'], ['none', 'No task']].map(([k, l]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    /* Each row: Present, Late, Out, Not here. Out opens the reasons. Rarely used things (not here yet, skip, TDY entry) sit under More.
       People already out from their schedule wait in a closed group at the bottom. Marked people move down only when the team picks that. */
    const fq = String(S.acFind || '').trim().toLowerCase(), outs = outsFor(uid);
    const isOut = (r) => !!r.st && !['Present', 'Late', 'Not here'].includes(r.st);
    const row = (m) => { const r = d.rows[num(m.Id)] || {}, mid = num(m.Id), out = isOut(r), showOut = out || r.outOpen, trip = /^(TDY|Deployed)$/i.test(r.st || '') && !r.hint && !r.auto;
        return `<div class="acr ${r.st === 'Late' ? 'late' : ''} ${!r.st ? 'unm' : ''}" data-acq="${esc(`${m.Title} ${m.TeamName || ''}`.toLowerCase())}" ${fq && roster.length > 8 && !`${m.Title} ${m.TeamName || ''}`.toLowerCase().includes(fq) ? 'hidden' : ''}><div class="grow"><b>${esc(m.Title)}</b> <span class="muted">${esc(m.TeamName || '')}</span>${r.auto ? ' <span class="muted" style="font-size:12px">(from their schedule)</span>' : ''}${r.hint ? ` <span class="chip">${esc(awayLabel(r.hint))}</span>` : ''}${r.saved ? `<div class="muted" style="font-size:12px">Reported by ${esc(r.saved.TakenBy || '')}</div>` : ''}</div>
          <div class="seg">${['Present', 'Late', 'Out', 'Not here'].map(st => `<button type="button" data-acst="${mid}" data-st="${st}" aria-selected="${st === 'Out' ? !!showOut : r.st === st}" title="${({ Present: 'Here on time', Late: 'Here, but late', Out: 'Away and you know why (leave, appointment, TDY...)', 'Not here': 'Missing: not here and no known reason' })[st]}">${st}</button>`).join('')}</div>
          ${showOut ? `<select class="sel ac-out ${out ? 'on' : ''}" data-mid="${mid}" aria-label="Out for">${out ? '' : '<option value="">Why?</option>'}${(out && !outs.includes(r.st) ? [r.st] : []).concat(outs).map(k => `<option ${r.st === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>` : ''}
          ${trip ? `<button type="button" class="lnk" data-act="awayNew" data-id="${mid}" title="Put the trip on the calendar so they are left off roll call until they are back">Add the trip to the calendar</button>` : ''}
          ${r.st === 'Late' ? `<input type="text" inputmode="numeric" maxlength="5" placeholder="HHMM" data-t24="1" class="inp ac-time" data-mid="${mid}" value="${esc(r.time || '')}" aria-label="Arrived at" title="Arrived at" />${r.saved && r.saved.Status === 'Late' ? '' : sendSel(mid, r.send || c.lateTo)}` : ''}
          ${r.st === 'Late' || r.st === 'Not here' || out ? `<input class="inp ac-note" data-mid="${mid}" value="${esc(r.note || '')}" placeholder="Note (optional)" maxlength="200" />` : ''}
          ${!r.saved ? `<details class="ac-more"><summary class="lnk">More</summary><div class="ac-menu"><button type="button" class="lnk" data-acnothere="${mid}" title="They have not arrived on station yet. Set when they arrive; they are left off roll call until then.">Not here yet (arriving later)</button><button type="button" class="lnk" data-act="awayNew" data-id="${mid}">TDY or deployed for a while</button><button type="button" class="lnk" data-acskip="${mid}" data-uid="${uid}" title="Leave them off this roll call from now on. Undo in Team settings, Accountability.">Skip from roll call</button></div></details>` : ''}
        </div>`; };
    const early = roster.filter(m => { const r = d.rows[num(m.Id)] || {}; return r.auto && isOut(r); }), main = roster.filter(m => !early.includes(m));
    // Marked people move to the bottom only when the team turns that on (acct.moveDone); otherwise the list keeps its order.
    const ord = c.moveDone ? main.filter(m => !(d.rows[num(m.Id)] || {}).st).concat(main.filter(m => (d.rows[num(m.Id)] || {}).st)) : main;
    return `<div class="muted ac-hint" style="font-size:12px">Out: away and you know why. Not here: missing, no known reason.</div><div class="row ac-sum"><span class="chip">${roster.length} assigned</span><span class="chip t-grn">${s.Present} present</span>${s.Late ? `<span class="chip t-amb">${s.Late} late</span>` : ''}${Object.entries(s.out).map(([k, v]) => `<span class="chip t-blue">${v} ${esc(k)}</span>`).join('')}${s['Not here'] ? `<span class="chip t-red">${s['Not here']} not here</span>` : ''}${s.none ? `<span class="chip">${s.none} not marked</span>` : ''}
        <span class="grow"></span><button type="button" class="btn sm" id="ac-allp" ${s.none ? '' : 'disabled'}>Everyone not marked is present</button></div>
      ${roster.length > 8 ? `<div class="row"><input type="search" id="ac-find" class="inp" style="max-width:320px" placeholder="Find a name or team" aria-label="Find a person on the roll call" value="${esc(S.acFind || '')}" /><span class="muted" id="ac-findn" style="font-size:12.5px"></span></div>` : ''}
      <div class="acl">${ord.map(row).join('') || (early.length ? '' : '<div class="muted">Nobody is on this team yet.</div>')}</div>
      ${early.length ? `<details class="ac-early" ${fq ? 'open' : ''}><summary><b>Already out from their schedule (${early.length})</b> <span class="muted">Leave, TDY and so on from the calendar. Open to change one.</span></summary><div class="acl">${early.map(row).join('')}</div></details>` : ''}
      <div class="row"><button type="button" class="btn pri" id="ac-save">Save accountability</button><button type="button" class="btn" id="ac-copy">Copy report</button></div>`;
  };
  // On the roster on a day: arrived (ArrivalDate) and not yet gone (DEROS).
  const onBoard = (m, d) => { d = d || todayStr(); const a = String(m.ArrivalDate || '').slice(0, 10), z = String(m.DEROS || '').slice(0, 10); return (!a || a <= d) && (!z || z > d); };
  // Only the leads of the team that takes roll call do it. People above can watch it, not take it.
  const canTake = (uid) => acctTakerOf(uid) || leadsAcct(uid);
  const leadsAcct = (uid) => { if (testOn()) return true; const mine = leadUnitsOf(S.me, 'all'); if (mine.includes(num(uid))) return true;
    let id = num(uid); for (let i = 0; i < 40 && id; i++) { if (unitLead(id)) return mine.includes(id); id = parentOf(id); } return false; };
  const takerOf = (uid) => { let id = num(uid); for (let i = 0; i < 40 && id; i++) { const l = unitLead(id); if (l) return l; id = parentOf(id); } return null; };
  const latestRec = (mid, day) => acctRec(day, mid);
  const coverOf = (m) => { let id = num(m.UnitId); for (let i = 0; i < 40 && id; i++) { if ((unitCfg(id).acct || {}).on) return id; id = parentOf(id); } return 0; };
  const rollStatus = (uid, day) => { const recs = S.acct.filter(r => String(r.Day).slice(0, 10) === day && num(r.UnitId) === num(uid)), c = acctCfg(uid), base = acctRoster(uid, day);
    // Past days: anyone with a saved record that day counts, even if they have since moved or left.
    const roster = base.concat(recs.map(r => (S.allMembers || S.members).find(m => num(m.Id) === num(r.MemberId))).filter((m, i, l) => m && !base.includes(m) && l.indexOf(m) === i));
    const s = { roster, taken: recs.length > 0, by: recs[0] ? recs[0].TakenBy : '', at: recs[0] ? recs[0].ReportedAt : '', late: 0, notHere: 0, out: 0, present: 0, none: 0 };
    roster.forEach(m => { const r = latestRec(m.Id, day); const st = r ? r.Status : (outAtRoll(m, day, c) ? 'Out' : '');
      if (st === 'Present') s.present++; else if (st === 'Late') s.late++; else if (st === 'Not here') s.notHere++; else if (st) s.out++; else s.none++; });
    s.accounted = s.present + s.late + s.out; return s; };
  // Still not accounted for: no record (and not out on the schedule) or marked Not here. Only people whose team takes roll call.
  const unaccounted = (uid, day) => { const ids = subtreeIds(uid); return S.members.filter(m => ids.includes(num(m.UnitId)) && onBoard(m, day) && coverOf(m) && !acctSkipped(uid, m) && !acctSkipped(coverOf(m), m))
    .filter(m => { const r = latestRec(m.Id, day); return r ? r.Status === 'Not here' : !outAtRoll(m, day, acctCfg(coverOf(m))); }).sort(byRank); };
  // Alert time: each lead sets when they want to hear about anyone still unaccounted for. A lower level can only be earlier than the level above.
  const notifyAt = (uid) => cfgUp(uid, 'notifyAt') || '';
  const nowHHMM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const acctAlerts = () => { if (testPerson() && !testOn()) return []; 
    return leadUnitsOf(S.me, 'all').map(uid => ({ uid, at: notifyAt(uid) })).filter(x => x.at && isWorkDay(x.uid, todayStr()) && nowHHMM() >= x.at).map(x => Object.assign(x, { who: unaccounted(x.uid, todayStr()) })).filter(x => x.who.length); };
  const acctAlertCard = () => { const al = acctAlerts(); if (!al.length) return '';
    return al.map(x => `<div class="card alertc"><div class="ch"><h3>Not accounted for yet (${x.who.length})</h3><button type="button" class="btn sm pri" data-nav="acct">Open accountability</button></div>
      <div class="muted" style="font-size:13px">${esc(unitTitle(x.uid))}. Your alert time is ${esc(time12(x.at))}.</div>
      <div class="row" style="flex-wrap:wrap">${x.who.slice(0, 12).map(m => { const r = latestRec(m.Id, todayStr()), cov = coverOf(m), rs = rollStatus(cov, todayStr());
        return `<span class="chip ${r ? 't-red' : 't-amb'}" title="${esc(r ? 'Marked Not here' : rs.taken ? 'Not marked at roll call' : `${unitTitle(cov)} roll call not taken yet`)}">${esc(m.Title)} <span class="muted">${esc(m.TeamName || '')}</span></span>`; }).join('')}${x.who.length > 12 ? `<span class="muted">and ${x.who.length - 12} more</span>` : ''}</div></div>`).join(''); };
  const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;
  const trendData = (ids, days) => { const latest = {}; S.acct.filter(r => ids.has(num(r.MemberId)) && String(r.Day).slice(0, 10) >= days[0]).forEach(r => { const k = String(r.Day).slice(0, 10) + '|' + num(r.MemberId); if (!latest[k] || num(r.Id) > num(latest[k].Id)) latest[k] = r; });
    const by = {}; Object.values(latest).forEach(r => { const d = String(r.Day).slice(0, 10), b = by[d] = by[d] || { P: 0, L: 0, O: 0, N: 0 }; if (r.Status === 'Present') b.P++; else if (r.Status === 'Late') b.L++; else if (r.Status === 'Not here') b.N++; else b.O++; });
    const sum = (k) => Object.values(by).reduce((a, b) => a + b[k], 0); return { latest, by, P: sum('P'), L: sum('L'), O: sum('O'), N: sum('N') }; };
  const renderAcctTrends = (uid) => {
    const subIds = subtreeIds(uid), roster = S.members.filter(m => subIds.includes(num(m.UnitId)) && onBoard(m)).sort(byRank), ids = new Set(roster.map(m => num(m.Id))), n = Math.max(roster.length, 1);
    const days = Array.from({ length: 30 }, (_, i) => addDays(i - 29)), td = trendData(ids, days), { by, latest, P, L: Lt, O, N } = td, all = P + Lt + O + N, taken = Object.keys(by).length;
    const lates = {}; Object.values(latest).filter(r => r.Status === 'Late').forEach(r => { lates[r.MemberName] = (lates[r.MemberName] || 0) + 1; });
    const reasons = {}; Object.values(latest).filter(r => r.Status && !['Present', 'Late', 'Not here'].includes(r.Status)).forEach(r => { reasons[r.Status] = (reasons[r.Status] || 0) + 1; });
    const wk = [1, 2, 3, 4, 5].map(w => { const ds = Object.keys(by).filter(d => parseDay(d).getDay() === w); return { w, avg: ds.length ? ds.reduce((a, d) => a + by[d].O + by[d].N, 0) / ds.length : null }; });
    const fdays = Array.from({ length: 14 }, (_, i) => addDays(i + 1)).filter(d => isWorkDay(uid, d));
    const avail = (ppl, d) => ppl.filter(m => onBoard(m, d) && !awayFull(m.Id, d)).length;
    const seg = (v, cls, tot) => v ? `<i class="${cls}" style="height:${v / tot * 100}%"></i>` : '';
    const kids = kidUnits(uid).map(u => ({ u, ppl: S.members.filter(m => subtreeIds(u.Id).includes(num(m.UnitId)) && onBoard(m)) })).filter(k => k.ppl.length).sort((a, b) => byTitle(a.u, b.u));
    const own = roster.filter(m => num(m.UnitId) === num(uid));
    const teams = kids.length ? (own.length ? [{ u: { Id: uid, Title: `${unitTitle(uid)} (staff)` }, ppl: own, staff: true }] : []).concat(kids) : [];
    const teamRow = (k) => { const tids = new Set(k.ppl.map(m => num(m.Id))), t = trendData(tids, days), a = t.P + t.L + t.O + t.N, tn = Math.max(k.ppl.length, 1);
      return `<tr><td><b>${esc(k.u.Title)}</b></td><td>${k.ppl.length}</td><td>${pctOf(t.P + t.L, a)}%</td><td>${pctOf(t.P, t.P + t.L)}%</td><td>${t.L || '-'}</td><td>${t.O || '-'}</td><td class="${t.N ? 'bad' : ''}">${t.N || '-'}</td>
        <td><div class="tbars mini">${days.map(d => { const b = t.by[d]; return `<div class="tbar">${b ? seg(b.P, 'p', tn) + seg(b.L, 'l', tn) + seg(b.O, 'o', tn) + seg(b.N, 'n', tn) : ''}</div>`; }).join('')}</div></td></tr>`; };
    const cell = (a, tot) => { const p = tot ? a / tot : 1; return `<td class="fc ${p < 0.6 ? 'r' : p < 0.75 ? 'a' : 'g'}" title="${a} of ${tot}">${pctOf(a, tot)}</td>`; };
    return `<div class="muted" style="font-size:13px;margin-bottom:6px">${esc(unitTitle(uid))}: ${roster.length} people on the roster today${kids.length ? `, in ${kids.length} teams` : ''}.</div>
      <div class="card"><h3>Last 30 days</h3>
        <div class="tiles"><div class="tile"><b>${taken}</b><span>Days with roll call</span></div><div class="tile"><b>${pctOf(P + Lt, all)}%</b><span>Present (incl. late)</span></div><div class="tile"><b>${pctOf(P, P + Lt)}%</b><span>On time</span></div><div class="tile ${N ? 'bad' : ''}"><b>${N}</b><span>Not here</span></div></div>
        <div class="tbars" aria-label="Daily accountability, last 30 days">${days.map(d => { const b = by[d]; return `<div class="tbar" title="${esc(fmtDay(d))}${b ? `: ${b.P} present, ${b.L} late, ${b.O} out, ${b.N} not here` : ': no roll call'}">${b ? seg(b.P, 'p', n) + seg(b.L, 'l', n) + seg(b.O, 'o', n) + seg(b.N, 'n', n) : ''}</div>`; }).join('')}</div>
        <div class="muted" style="font-size:12px"><span class="key p"></span> Present <span class="key l"></span> Late <span class="key o"></span> Out <span class="key n"></span> Not here</div></div>
      ${teams.length ? `<div class="card"><h3>By team, last 30 days</h3><div class="scroll"><table class="tt"><thead><tr><th>Team</th><th>People</th><th>Present</th><th>On time</th><th>Late</th><th>Out</th><th>Not here</th><th>Daily</th></tr></thead><tbody>${teams.map(teamRow).join('')}</tbody></table></div></div>` : ''}
      <div class="cols2"><div class="stk">
      <div class="card"><h3>Patterns</h3>
        <div><b>Out or missing by weekday</b> <span class="muted">(average people)</span></div><div class="row">${wk.map(x => `<span class="chip">${DAYS[x.w].slice(0, 3)} ${x.avg === null ? '-' : x.avg.toFixed(1)}</span>`).join('')}</div>
        <div><b>Why people were out</b></div><div class="row">${Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="chip t-blue">${esc(k)} ${v}</span>`).join('') || '<span class="muted">No one marked out.</span>'}</div>
        <div><b>Late most often</b></div>${Object.entries(lates).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `<div class="ch"><span>${esc(k)}</span><span class="chip t-amb">${v} late</span></div>`).join('') || '<div class="muted">Nobody late.</div>'}</div>
      </div><div class="stk">
      <div class="card"><h3>Manpower forecast, next 2 weeks</h3><div class="muted">From everyone's calendar, arrivals and DEROS. Percent available each workday.</div>
        <div class="scroll"><table class="fct"><thead><tr><th></th>${fdays.map(d => `<th>${esc(parseDay(d).toLocaleDateString(undefined, { weekday: 'narrow' }))}<br>${parseDay(d).getDate()}</th>`).join('')}</tr></thead><tbody>
          ${(teams.length ? teams : [{ u: { Title: unitTitle(uid) }, ppl: roster }]).map(k => `<tr><td>${esc(k.u.Title)}</td>${fdays.map(d => cell(avail(k.ppl, d), k.ppl.filter(m => onBoard(m, d)).length)).join('')}</tr>`).join('')}
          ${teams.length ? `<tr class="tot"><td>All</td>${fdays.map(d => cell(avail(roster, d), roster.filter(m => onBoard(m, d)).length)).join('')}</tr>` : ''}</tbody></table></div>
        <div class="muted" style="font-size:12px">Green 75% or more, amber 60 to 74%, red under 60%.</div></div>
      </div></div>`;
  };
  // Read-only view of a roll call for people above the team that takes it.
  const renderAcctView = (uid, day) => { const s = rollStatus(uid, day), tk = takerOf(uid);
    return `<div class="row"><span class="chip">${s.roster.length} assigned</span><span class="chip t-grn">${s.present} present</span>${s.late ? `<span class="chip t-amb">${s.late} late</span>` : ''}${s.out ? `<span class="chip t-blue">${s.out} out</span>` : ''}${s.notHere ? `<span class="chip t-red">${s.notHere} not here</span>` : ''}${s.none ? `<span class="chip">${s.none} not reported</span>` : ''}</div>
      <div class="muted" style="font-size:13px">${s.taken ? `Taken by ${esc(s.by)}${s.at ? ` at ${esc(new Date(s.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }))}` : ''}.` : `Not taken yet. ${tk ? esc(tk.Title) + ' takes it.' : ''}`} You can see it; only that team's leads take it.</div>
      <div class="acl">${s.roster.map(m => { const r = latestRec(m.Id, day), aw = !r && awayFull(m.Id, day); const st = r ? r.Status : aw ? awayLabel(aw) : 'Not reported';
        return `<div class="acr ${st === 'Late' ? 'late' : ''} ${!r && !aw ? 'unm' : ''}"><div class="grow"><b>${esc(m.Title)}</b> <span class="muted">${esc(m.TeamName || '')}</span></div><span class="chip ${st === 'Present' ? 't-grn' : st === 'Late' ? 't-amb' : st === 'Not here' ? 't-red' : st === 'Not reported' ? '' : 't-blue'}">${esc(st)}${r && r.ArrivedAt ? ' ' + esc(r.ArrivedAt) : ''}</span>${r && r.Note ? `<span class="muted" style="font-size:12px">${esc(r.Note)}</span>` : ''}</div>`; }).join('')}</div>`; };
  // A day after today: nothing can be marked yet, but leads can see who the calendar has out and print the sheet ahead of time.
  const aheadRows = (uid, day) => rollStatus(uid, day).roster.map(m => { const full = awayFull(m.Id, day), part = full ? null : absOn(m.Id, day).find(x => !fullDay(x)); return { m, full, part }; });
  const renderAcctAhead = (uid, day) => { const rows = aheadRows(uid, day), out = rows.filter(r => r.full).length;
    return `<div class="row" id="ac-ahead"><span class="chip">${rows.length} on the roll call</span><span class="chip t-grn">${rows.length - out} expected here</span>${out ? `<span class="chip t-blue">${out} out on the calendar</span>` : ''}<span class="grow"></span><button type="button" class="btn pri sm" data-act="acctPrint" data-id="${uid}">Print this list</button></div>
      <div class="muted" style="font-size:13px">${esc(fmtDay(day))} has not come yet, so this list is to look at and print. Mark it on the day.</div>
      <div class="acl">${rows.map(({ m, full, part }) => `<div class="acr"><div class="grow"><b>${esc(m.Title)}</b> <span class="muted">${esc(m.TeamName || '')}</span></div>${full ? `<span class="chip t-blue">${esc(full.Kind)}</span>` : part ? `<span class="chip">${esc(part.Kind)}${part.StartTime ? ' ' + esc(part.StartTime) + (part.EndTime ? '-' + esc(part.EndTime) : '') : ''}</span>` : '<span class="chip t-grn">Expected here</span>'}</div>`).join('')}</div>`; };
  const renderAcctAheadAll = (units, day) => `<div class="card"><h3>Every roll call, ${esc(fmtDay(day))}</h3><div class="scroll"><table class="tt"><thead><tr><th>Team</th><th>Time</th><th>On the roll call</th><th>Out on the calendar</th><th></th></tr></thead><tbody>
    ${units.map(u => { const rows = aheadRows(u.Id, day), c = acctCfg(u.Id); return `<tr><td><b>${esc(u.Title)}</b></td><td>${c.mode === 'day' ? 'All day' : esc(time12(c.time))}</td><td>${rows.length}</td><td>${rows.filter(r => r.full).length || '-'}</td><td><button type="button" class="btn sm" data-act="acctPrint" data-id="${u.Id}">Print</button></td></tr>`; }).join('')}</tbody></table></div></div>`;
  const renderAcctAll = (units, day) => `<div class="card"><h3>Every roll call, ${esc(fmtDay(day))}</h3><div class="scroll"><table class="tt"><thead><tr><th>Team</th><th>Time</th><th>Taken by</th><th>Accounted for</th><th>Late</th><th>Not here</th><th>Not reported</th><th></th></tr></thead><tbody>
    ${units.map(u => { const s = rollStatus(u.Id, day), c = acctCfg(u.Id), tk = takerOf(u.Id); return `<tr><td><b>${esc(u.Title)}</b></td><td>${c.mode === 'day' ? 'All day' : esc(time12(c.time))}</td><td>${s.taken ? esc(s.by) : `<span class="muted">Not yet${tk ? ' (' + esc(tk.Title) + ')' : ''}</span>`}</td><td>${s.accounted}/${s.roster.length}</td><td>${s.late || '-'}</td><td class="${s.notHere ? 'bad' : ''}">${s.notHere || '-'}</td><td>${s.none || '-'}</td><td><button type="button" class="btn sm" data-acpick="${u.Id}">Open</button></td></tr>`; }).join('')}</tbody></table></div></div>`;
  const scopeOpts = () => { const tops = isAdmin() && !leadUnitsOf(S.me, 'all').length ? S.units.filter(u => !parentOf(u.Id)) : leadUnitsOf(S.me, 'all').map(id => S.units.find(u => num(u.Id) === id)).filter(Boolean);
    const out = [], seen = new Set(); const walk = (u, d) => { if (seen.has(num(u.Id))) return; seen.add(num(u.Id)); if (!S.members.some(m => subtreeIds(u.Id).includes(num(m.UnitId)))) return; out.push({ u, d }); kidUnits(u.Id).sort(byTitle).forEach(k => walk(k, d + 1)); };
    tops.filter(t => !tops.some(o => o !== t && subtreeIds(o.Id).includes(num(t.Id)))).forEach(t => walk(t, 0)); return out; };
  const renderAcct = () => {
    if (S.acctTab === 'recall') return renderRecall();
    const units = acctUnits(), mine = isAdmin() ? S.units : S.units.filter(u => leadUnitsOf(S.me, 'all').includes(num(u.Id)));
    if (S.missingLists.has(L.acct)) return `<div class="solo"><div class="card"><h2 style="font-size:21px">Accountability</h2><div class="focus" style="font-size:13px">The Ech_Accountability list is not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add it with the list checker.'}</div></div></div>`;
    if (!units.length) return `<div class="solo"><div class="card"><h2 style="font-size:21px">Accountability</h2>
      <div class="muted">Accountability is not turned on for any team you oversee. Turn it on at the level that takes it. For example, on the work center if the NCOIC takes it for everyone, or on a team if its supervisor does.</div>
      <div class="row">${mine.slice().sort(byTitle).map(u => `<button type="button" class="btn" data-act="tset" data-id="${u.Id}">Set up for ${esc(u.Title)}</button>`).join('') || '<span class="muted">You do not lead a team.</span>'}</div>
      <div class="row"><button type="button" class="btn" data-actab="recall">Recall and alerts</button><span class="muted">Reach everyone under you fast. Works without accountability turned on.</span></div></div></div>`;
    const tab = S.acctTab || 'take', day = S.acctDay || todayStr();
    const takeable = units.filter(u => canTake(u.Id)), many = units.length > 1;
    const sel = S.acctUnit === 'all' && many ? 'all' : units.some(u => num(u.Id) === num(S.acctUnit)) ? num(S.acctUnit) : num((takeable[0] || (many ? null : units[0]) || {}).Id) || (many ? 'all' : num(units[0].Id));
    const scopes = scopeOpts(), sc = scopes.some(x => num(x.u.Id) === num(S.acctScope)) ? num(S.acctScope) : num((scopes[0] || { u: units[0] }).u.Id);
    const stLbl = (u) => { const s = rollStatus(u.Id, todayStr()); return s.taken ? `${s.roster.length - s.none} of ${s.roster.length} marked` : 'not taken yet'; };
    const header = tab === 'trends'
      ? `<select id="ac-scope" class="sel" aria-label="Whose trends">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === sc ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select>`
      : `<select id="ac-unit" class="sel" aria-label="Roll call">${many ? `<option value="all" ${sel === 'all' ? 'selected' : ''}>Every roll call (${units.length})</option>` : ''}${units.map(u => `<option value="${u.Id}" ${num(u.Id) === sel ? 'selected' : ''}>${esc(u.Title)}: ${stLbl(u)}${canTake(u.Id) ? '' : ' (view)'}</option>`).join('')}</select>`;
    const c = sel === 'all' ? null : acctCfg(sel);
    return `<div class="ch"><div><h2 style="font-size:21px">Accountability</h2><div class="muted">${tab === 'trends' ? 'Trends and the manpower forecast for any team under you.' : sel === 'all' ? 'Every roll call under you, today at a glance.' : `${esc(unitTitle(sel))}: ${c.mode === 'day' ? 'for the whole day' : 'roll call at ' + esc(c.time)}, covers ${acctRoster(sel).filter(m => onBoard(m)).length} people`}</div></div>
      <div class="row">${header}
      ${(() => { const can = (isAdmin() ? S.units : S.units.filter(u => leadsAcct(u.Id))).filter(u => !(unitCfg(u.Id).acct || {}).on).sort(byTitle); return can.length && tab !== 'trends' ? `<select id="ac-new" class="sel" style="width:auto" aria-label="Set up roll call for another team"><option value="">Set up roll call for...</option>${can.map(u => `<option value="${u.Id}">${esc(u.Title)}</option>`).join('')}</select>` : ''; })()}
      <div class="seg"><button type="button" data-actab="take" aria-selected="${tab === 'take'}">Roll call</button><button type="button" data-actab="trends" aria-selected="${tab === 'trends'}">Trends and forecast</button><button type="button" data-actab="recall" aria-selected="false">Recall</button></div>
      ${sel !== 'all' && tab !== 'trends' && (leadsAcct(sel) || isAdmin()) ? `<button type="button" class="btn sm" data-act="tset" data-id="${sel}">Settings</button>` : ''}</div></div>
      ${tab === 'trends' ? renderAcctTrends(sc) : `<div class="card"><div class="row"><label for="ac-day"><b>Day</b></label><input type="date" id="ac-day" class="inp" value="${esc(day)}" max="${esc(addDays(60))}" style="width:170px" />${sel === 'all' ? '' : `<span class="grow"></span><button type="button" class="btn sm" data-act="acctPrint" data-id="${sel}" title="A paper sheet to take roll call without a computer, with room to initial and sign">Print sheet</button>`}</div>
        ${sel === 'all' ? '' : day > todayStr() ? renderAcctAhead(sel, day) : canTake(sel) ? renderAcctTake(sel, day) : renderAcctView(sel, day)}</div>${sel === 'all' ? (day > todayStr() ? renderAcctAheadAll(units, day) : renderAcctAll(units, day)) : ''}`}`;
  };

  /* ===================== Manpower: who was here, who is here, who is coming and going ===================== */
  const arrOf = (m) => String(m.ArrivalDate || '').slice(0, 10) || localDay(m.Created || '') || '2000-01-01';
  const onRosterOn = (m, d) => arrOf(m) <= d && !(m.DepartedOn && String(m.DepartedOn).slice(0, 10) <= d) && !(m.DEROS && String(m.DEROS).slice(0, 10) <= d);
  const monthStr = (k) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() + k); return localISO(x); };
  /* AEF indicator (AEFI) codes, from Edit person or the roster import. Balanced = every code in use holds about the same number of people:
     a code more than a quarter (and at least 2) away from the average is called out. */
  const aefiOf = (m) => String((m && m.AEFI) || '').trim().toUpperCase();
  const aefiBalance = (list) => { const c = {}; list.forEach(m => { const k = aefiOf(m); if (k) c[k] = (c[k] || 0) + 1; });
    const codes = Object.keys(c).sort(), avg = codes.length ? codes.reduce((a, k) => a + c[k], 0) / codes.length : 0, gap = Math.max(2, avg * 0.25);
    return { c, codes, avg, off: codes.filter(k => Math.abs(c[k] - avg) >= gap), none: list.filter(m => !aefiOf(m)) }; };
  const aefiCard = (now, groups) => { if (!hasCol(S.allMembers, 'AEFI')) return '';
    const b = aefiBalance(now); if (!b.codes.length) return `<div class="card" id="mp-aefi"><h3>AEF indicators (AEFI)</h3><div class="muted">Nobody here has an AEFI yet. Add it in Edit person (AEFI), or import a roster that shows it.</div></div>`;
    const state = b.codes.length < 2 ? '<span class="chip">One code in use</span>' : b.off.length ? `<span class="chip t-amb">Not balanced</span> <span class="muted">${b.off.map(k => `${esc(k)} has ${b.c[k]} (${b.c[k] > b.avg ? 'over' : 'under'})`).join(', ')}. The average is ${Math.round(b.avg * 10) / 10}.</span>` : '<span class="chip t-grn">Balanced</span>';
    const cell = (g, k) => now.filter(m => g.test(m) && aefiOf(m) === k).length || '-';
    return `<div class="card" id="mp-aefi"><div class="ch"><h3>AEF indicators (AEFI)</h3><span>${state}</span></div>
      <div class="muted" style="font-size:12.5px">People here now, by AEFI code. Balanced means each code in use holds about the same number of people.${b.none.length ? ` ${b.none.length} ${b.none.length === 1 ? 'person has' : 'people have'} no AEFI yet.` : ''}</div>
      <div class="scroll"><table class="tt"><thead><tr><th>Team</th>${b.codes.map(k => `<th class="${b.off.includes(k) ? 'bad' : ''}">${esc(k)}</th>`).join('')}${b.none.length ? '<th>None</th>' : ''}</tr></thead><tbody>
      ${groups.length > 1 ? groups.map(g => `<tr><td><b>${esc(g.title)}</b></td>${b.codes.map(k => `<td>${cell(g, k)}</td>`).join('')}${b.none.length ? `<td>${b.none.filter(g.test).length || '-'}</td>` : ''}</tr>`).join('') : ''}
      <tr><td><b>Total</b></td>${b.codes.map(k => `<td class="${b.off.includes(k) ? 'bad' : ''}"><b>${b.c[k]}</b></td>`).join('')}${b.none.length ? `<td>${b.none.length}</td>` : ''}</tr></tbody></table></div>
      ${b.none.length ? `<details><summary>Who has no AEFI</summary><div class="row">${b.none.sort(byRank).map(m => `<button type="button" class="lnk" data-act="person" data-id="${m.Id}">${esc(m.Title)}</button>`).join(' ')}</div></details>` : ''}</div>`; };
  /* Position numbers (the manning document's position number, on Edit person or from a roster import). Shows who sits on which position,
     two people on one position, and who has none, so the roster can be checked against the manning document. */
  const posOf = (m) => String((m && m.PositionNum) || '').trim().toUpperCase();
  const posCard = (now) => { if (!hasCol(S.allMembers, 'PositionNum')) return '';
    const by = {}; now.forEach(m => { const k = posOf(m); if (k) (by[k] = by[k] || []).push(m); });
    const keys = Object.keys(by).sort(), dup = keys.filter(k => by[k].length > 1), none = now.filter(m => !posOf(m));
    if (!keys.length) return `<div class="card" id="mp-pos"><h3>Position numbers</h3><div class="muted">Nobody here has a position number yet. Add it in Edit person (Position number), or import a manning document or roster that shows it.</div></div>`;
    const who = (l) => l.slice().sort(byRank).map(m => `<button type="button" class="lnk" data-act="person" data-id="${m.Id}">${esc(m.Title)}</button>`).join(', ');
    return `<div class="card" id="mp-pos"><div class="ch"><h3>Position numbers</h3><span>${dup.length ? `<span class="chip t-amb">${dup.length} shared</span>` : '<span class="chip t-grn">One person each</span>'}</span></div>
      <div class="muted" style="font-size:12.5px">${keys.length} position${keys.length === 1 ? '' : 's'} filled by the ${now.length - none.length} people here who have one.${none.length ? ` ${none.length} ${none.length === 1 ? 'person has' : 'people have'} no position number.` : ''} Check these against the manning document.</div>
      ${dup.length ? `<div class="focus" style="font-size:13px"><b>On the same position:</b> ${dup.map(k => `${esc(k)} (${who(by[k])})`).join('; ')}</div>` : ''}
      <details><summary>Every position (${keys.length})</summary><div class="scroll"><table class="tt"><thead><tr><th>Position</th><th>Who</th><th>Team</th></tr></thead><tbody>${keys.map(k => `<tr><td>${esc(k)}</td><td>${who(by[k])}</td><td>${esc([...new Set(by[k].map(m => unitTitle(m.UnitId)))].join(', '))}</td></tr>`).join('')}</tbody></table></div></details>
      ${none.length ? `<details><summary>Who has no position number (${none.length})</summary><div class="row">${who(none)}</div></details>` : ''}</div>`; };
  const renderManpower = () => {
    const scopes = scopeOpts(); if (!scopes.length) return '<div class="card"><div class="muted">You do not lead a team.</div></div>';
    const sc = scopes.some(x => num(x.u.Id) === num(S.mpScope)) ? num(S.mpScope) : num(scopes[0].u.Id), ids = subtreeIds(sc);
    const pool = S.allMembers.filter(m => ids.includes(num(m.UnitId))), now = pool.filter(m => onRosterOn(m, todayStr()));
    const months = Array.from({ length: 25 }, (_, i) => i - 12), pts = months.map(k => ({ k, d: k === 0 ? todayStr() : monthStr(k) }));
    const kids = kidUnits(sc).filter(u => pool.some(m => subtreeIds(u.Id).includes(num(m.UnitId)))).sort(byTitle);
    const groups = kids.length ? [{ id: sc, title: `${unitTitle(sc)} (staff)`, test: (m) => num(m.UnitId) === sc }].concat(kids.map(u => { const s = subtreeIds(u.Id); return { id: num(u.Id), title: u.Title, test: (m) => s.includes(num(m.UnitId)) }; })) : [{ id: sc, title: unitTitle(sc), test: () => true }];
    const PAL = ['#64748b', '#2563eb', '#4b8f6b', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#1e3a8a'];
    const cnt = pts.map(p => groups.map(g => pool.filter(m => g.test(m) && onRosterOn(m, p.d)).length)), max = Math.max(1, ...cnt.map(c => c.reduce((a, b) => a + b, 0)));
    const at = (k) => pool.filter(m => onRosterOn(m, monthStr(k))).length;
    const in90 = addDays(90), in365 = addDays(365);
    const leaving = pool.filter(m => !m.DepartedOn && m.DEROS && String(m.DEROS).slice(0, 10) > todayStr() && String(m.DEROS).slice(0, 10) <= in365).sort((a, b) => String(a.DEROS).localeCompare(String(b.DEROS)));
    const coming = pool.filter(m => !m.DepartedOn && arrOf(m) > todayStr()).sort((a, b) => arrOf(a).localeCompare(arrOf(b)));
    const gone = pool.filter(m => m.DepartedOn && String(m.DepartedOn).slice(0, 10) >= monthStr(-12)).sort((a, b) => String(b.DepartedOn).localeCompare(String(a.DepartedOn)));
    const arrived = pool.filter(m => arrOf(m) <= todayStr() && arrOf(m) >= monthStr(-12) && !m.DepartedOn).sort((a, b) => arrOf(b).localeCompare(arrOf(a)));
    const teamOf = (m) => (S.units.find(u => num(u.Id) === num(m.UnitId)) || {}).Title || m.TeamName || '';
    const ppl = (list, f, cls) => list.map(m => `<div class="ch gq"><span><button type="button" class="lnk" data-act="person" data-id="${m.Id}">${esc(m.Title)}</button> <span class="muted">${esc(teamOf(m))}</span></span><span class="chip ${cls ? cls(m) : ''}">${esc(fmtDay(f(m)))}</span></div>`).join('');
    const teamRow = (g) => { const w = pool.filter(g.test), c = (k) => w.filter(m => onRosterOn(m, k === 0 ? todayStr() : addDays(k))).length;
      const n0 = c(0), out90 = w.filter(m => leaving.includes(m) && String(m.DEROS).slice(0, 10) <= in90).length, in90n = w.filter(m => coming.includes(m) && arrOf(m) <= in90).length;
      const dv = (n) => n === n0 ? `${n}` : `${n} <span class="${n < n0 ? 'dn' : 'up'}">${n < n0 ? '' : '+'}${n - n0}</span>`;
      return `<tr><td><b>${esc(g.title)}</b></td><td>${n0}</td><td>${dv(c(90))}</td><td>${dv(c(182))}</td><td>${dv(c(365))}</td><td class="${out90 ? 'bad' : ''}">${out90 || '-'}</td><td>${in90n || '-'}</td></tr>`; };
    return `<div class="ch"><div><h2 style="font-size:21px">Manpower</h2></div>${tuButton() ? `<div class="row">${tuButton()}</div>` : ''}
        <div class="row">${nameSortSel()}<select id="mp-scope" class="sel" style="width:auto" aria-label="Team">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === sc ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select></div></div>
      <div class="tiles"><div class="tile"><b>${now.length}</b><span>Here now</span></div><div class="tile"><b>${at(-12)}</b><span>A year ago</span></div><div class="tile ${at(6) < now.length * 0.85 ? 'bad' : ''}"><b>${at(6)}</b><span>In 6 months</span></div><div class="tile ${at(12) < now.length * 0.85 ? 'bad' : ''}"><b>${at(12)}</b><span>In 12 months</span></div><div class="tile"><b>${leaving.filter(m => String(m.DEROS).slice(0, 10) <= in90).length} / ${coming.filter(m => arrOf(m) <= in90).length}</b><span>Leaving / arriving, 90 days</span></div></div>
      <div class="card"><div class="ch"><h3>Headcount by month</h3><span class="muted">Past is solid, future is from DEROS and known arrivals. Stacked by team.</span></div>
        <div class="mpc">${pts.map((p, i) => { const tot = cnt[i].reduce((a, b) => a + b, 0); return `<div class="mpm ${p.k === 0 ? 'now' : p.k > 0 ? 'fut' : ''}" title="${esc(parseDay(p.d).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}: ${tot}${groups.length > 1 ? ' (' + groups.map((g, gi) => `${g.title} ${cnt[i][gi]}`).join(', ') + ')' : ''}"><span class="mpn">${tot}</span><div class="mpb">${cnt[i].map((v, gi) => v ? `<i style="height:${v / max * 100}%;background:${PAL[gi % PAL.length]}"></i>` : '').join('')}</div><span class="mpl">${p.k % 3 === 0 ? esc(parseDay(p.d).toLocaleDateString(undefined, { month: 'short' })) + (p.k === 0 ? '' : '') : ''}</span></div>`; }).join('')}</div>
        ${groups.length > 1 ? `<div class="muted" style="font-size:12px;display:flex;flex-wrap:wrap;gap:10px">${groups.map((g, gi) => `<span><span class="key" style="background:${PAL[gi % PAL.length]}"></span> ${esc(g.title)}</span>`).join('')}</div>` : ''}</div>
      <div class="card"><h3>By team</h3><div class="scroll"><table class="tt"><thead><tr><th>Team</th><th>Now</th><th>In 3 months</th><th>In 6 months</th><th>In 12 months</th><th>Leaving, 90 days</th><th>Arriving, 90 days</th></tr></thead><tbody>${groups.map(teamRow).join('')}</tbody></table></div></div>
      ${aefiCard(now.filter(m => !m.DepartedOn), groups)}
      ${posCard(now.filter(m => !m.DepartedOn))}
      <div class="cols2"><div class="stk">
        <div class="card"><h3>Leaving in the next year (${leaving.length})</h3>${ppl(leaving, m => m.DEROS, m => String(m.DEROS).slice(0, 10) <= in90 ? 't-red' : String(m.DEROS).slice(0, 10) <= addDays(180) ? 't-amb' : '') || '<div class="muted">Nobody has a DEROS in the next year.</div>'}</div>
        <div class="card"><h3>Left in the past year (${gone.length})</h3>${ppl(gone, m => m.DepartedOn) || '<div class="muted">Nobody.</div>'}</div>
      </div><div class="stk">
        <div class="card"><h3>Inbound (${coming.length})</h3><div class="muted" style="font-size:12.5px">Add them to the roster with their arrival date. They stay out of tasks and roll call until they arrive.</div>${ppl(coming, arrOf, () => 't-grn') || '<div class="muted">No one inbound yet.</div>'}</div>
        <div class="card"><h3>Arrived in the past year (${arrived.length})</h3>${ppl(arrived, arrOf) || '<div class="muted">Nobody.</div>'}</div>
      </div></div>`;
  };

  /* ===================== Move someone to another team ===================== */
  const canMove = (m) => !!m && num(m.Id) !== num(S.me.Id) && (isAdmin() || areaOf(S.me, 'all').has(num(m.UnitId)));
  const renderMove = () => {
    const m = S.allMembers.find(x => num(x.Id) === num(S.modal.id)); if (!m) return '';
    const targets = (isAdmin() ? S.units : S.units.filter(u => areaOf(S.me, 'all').has(num(u.Id)))).filter(u => num(u.Id) !== num(m.UnitId)).sort(byTitle);
    const leads = activeAssignments().filter(a => num(a.MemberId) === num(m.Id)).map(a => S.positions.find(p => num(p.Id) === num(a.PositionId))).filter(p => p && yes(p.IsLead));
    const open = openOwned(m), back = open.filter(t => num(t.DelegatedById) && num(t.DelegatedById) !== num(m.Id)).length;
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Move to another team">
      <div class="ch"><h3>Move ${esc(m.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">From <b>${esc(m.TeamName || 'no team')}</b>. Their log and finished work stay with them. Whoever handed work to them keeps the credit for leading it.</div>
      <div class="f"><label for="mv-unit">To</label><select id="mv-unit" class="sel">${targets.map(u => `<option value="${u.Id}">${esc(u.Title)}</option>`).join('')}</select></div>
      ${leads.length ? `<label class="row" style="font-size:13px"><input type="checkbox" id="mv-endlead" checked /> End their lead position on ${leads.map(p => esc(unitTitle(p.UnitId))).join(', ')} (pick a new lead in the org chart)</label>` : ''}
      <div><b>Their ${open.length} open task${open.length === 1 ? '' : 's'}</b></div>
      <label class="row" style="font-size:13px"><input type="radio" name="mv-tasks" value="keep" checked /> They keep them</label>
      <label class="row" style="font-size:13px"><input type="radio" name="mv-tasks" value="back" /> Give them back to whoever handed them out, or to the old team's lead${back ? ` (${back} were handed out)` : ''}</label>
      <div><button type="button" class="btn pri" id="mv-go" data-id="${m.Id}" ${targets.length ? '' : 'disabled'}>Move</button></div>
    </div></div>`;
  };

  /* Break down: several subtasks at once. Paste lines into a title box to make one row per line. */
  const bdRow = (t, v) => {
    const due = String(t.DueDate || '').slice(0, 10), opts = assignable().slice().sort(byRank);
    return `<tr class="bd-row">
      <td class="bd-tc"><textarea class="inp bd-t sub-ta" rows="2" maxlength="250" placeholder="Subtask" aria-label="Subtask title">${esc(v || '')}</textarea></td>
      <td><select class="sel bd-o" aria-label="Who does it">${opts.map(m => `<option value="${m.Id}" ${num(m.Id) === num(S.me.Id) ? 'selected' : ''}>${esc(m.Title)}${m.TeamName !== S.me.TeamName ? ` (${esc(m.TeamName)})` : ''}</option>`).join('')}</select></td>
      <td><select class="sel bd-e" style="width:auto" aria-label="Points">${EFFORTS.map(e => `<option value="${e}" ${e === 2 ? 'selected' : ''}>${e}</option>`).join('')}</select></td>
      <td><input type="date" class="inp bd-d" style="width:auto" value="${esc(due)}" ${due ? `max="${esc(due)}"` : ''} aria-label="Due" /></td></tr>`;
  };
  const renderBreakdown = () => {
    const t = taskById(S.modal.id); if (!t) return '';
    const kids = childrenOf(t.Id);
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Hand out in pieces">
      <div class="ch"><h3>Hand out in pieces: ${esc(t.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">One row per step: what it is and who does it. Paste a list into a box to fill several rows at once. Subtasks keep this task's lane, priority and CUI marking, and can't be due after ${t.DueDate ? esc(fmtDay(t.DueDate)) : 'it'}.</div>
      ${kids.length ? `<div class="muted">Already has ${kids.length}: ${kids.map(k => esc(k.Title)).join(', ')}</div>` : ''}
      <div class="scroll"><table><thead><tr><th>Step</th><th>Who</th><th>Pts</th><th>Due</th></tr></thead><tbody id="bd-rows">${[0, 1, 2].map(() => bdRow(t)).join('')}</tbody></table></div>
      <div class="row"><button type="button" class="btn sm" id="bd-more">+ Row</button><span class="grow"></span><button type="button" class="btn pri" id="bd-go" data-id="${t.Id}">Send the steps</button></div>
    </div></div>`;
  };

  /* ===================== Printed roll call sheet =====================
     For taking accountability without a computer: names A to Z (by team if asked), boxes to tick, and room to initial and sign.
     Printed from a hidden frame so nothing else on the page prints. The classification line is at the top and bottom of every page. */
  const AP_DEF = { init: true, sign: false, time: true, boxes: true, note: true, outs: true, saved: false, team: true, blank: 5, foot: true };
  const apOpts = () => Object.assign({}, AP_DEF, S.acPrint || {});
  const acctSheet = (uid, day, o) => { const c = acctCfg(uid), roster = acctRoster(uid, day).slice().sort(byLast), outs = outsFor(uid);
    const pre = (m) => { const r = o.saved ? acctRec(day, m.Id) : null; if (r) return r.Status + (r.ArrivedAt ? ' ' + r.ArrivedAt : '');
      const a = o.outs ? outAtRoll(m, day, c) : null; return a ? awayLabel(a) : ''; };
    // Widths in points; Name takes what is left.
    const cols = [['Name', 0], ['Team', 80]].concat(o.boxes ? [['P', 22], ['L', 22], ['Out', 26]] : [], o.time ? [['Time in', 46]] : [], o.init ? [['Initials', 50]] : [], o.sign ? [['Signature', 110]] : [], o.note ? [['Note / reason', o.sign ? 90 : 140]] : []);
    const box = '<span class="bx"></span>';
    const row = (m, n) => `<tr><td class="n">${n}</td><td>${m ? esc(m.Title) : ''}</td><td>${m ? esc(m.TeamName || '') : ''}</td>${o.boxes ? `<td class="c">${box}</td><td class="c">${box}</td><td class="c">${box}</td>` : ''}${o.time ? '<td></td>' : ''}${o.init ? '<td></td>' : ''}${o.sign ? '<td></td>' : ''}${o.note ? `<td class="pre">${m ? esc(pre(m)) : ''}</td>` : ''}</tr>`;
    const groups = o.team ? [...new Set(roster.map(m => m.TeamName || ''))].sort().map(t => [t, roster.filter(m => (m.TeamName || '') === t)]) : [['', roster]];
    let n = 0; const span = cols.length + 1;
    const body = groups.map(([t, ppl]) => (o.team && groups.length > 1 ? `<tr class="g"><td colspan="${span}">${esc(t || 'No team')} (${ppl.length})</td></tr>` : '') + ppl.map(m => row(m, ++n)).join('')).join('')
      + (o.blank > 0 ? `<tr class="g"><td colspan="${span}">Not on the list</td></tr>` + Array.from({ length: Math.min(30, o.blank) }, () => row(null, '')).join('') : '');
    const ban = 'UNCLASSIFIED // CUI WHERE MARKED';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Roll call ${esc(unitTitle(uid))} ${esc(day)}</title><style>
      @page{size:letter portrait;margin:.45in .4in}*{box-sizing:border-box}body{font:11px Arial,Helvetica,sans-serif;color:#000;margin:0}
      .ban{font-weight:700;text-align:center;font-size:11px;letter-spacing:.04em}.top{position:running(x)}
      h1{font-size:16px;margin:6px 0 2px}.sub{font-size:11px;margin-bottom:6px}.key{font-size:10px;margin:0 0 6px}
      table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tfoot{display:table-footer-group}
      th,td{border:1px solid #000;padding:0 4px;height:24px;vertical-align:middle;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      th{background:#e6e6e6;font-size:10px;text-align:left;height:20px}td.n{width:26px;text-align:right;font-size:10px;color:#333}td.c{text-align:center}
      td.pre{font-size:10px;color:#333}tr.g td{background:#f2f2f2;font-weight:700;height:20px;font-size:11px}td{font-size:12px}tr{page-break-inside:avoid}
      .bx{display:inline-block;width:12px;height:12px;border:1px solid #000}
      .foot{margin-top:14px;display:flex;gap:18px;page-break-inside:avoid}.foot div{flex:1;border-top:1px solid #000;padding-top:3px;font-size:10px;margin-top:26px}
      th.bn,td.bn{border:0;height:auto;padding:2px 0;background:none;white-space:normal}td.n{width:auto}
    </style></head><body><table><colgroup><col style="width:22pt">${cols.map(([, w]) => `<col${w ? ` style="width:${w}pt"` : ''}>`).join('')}</colgroup><thead><tr><th class="bn" colspan="${span}"><div class="ban">${ban}</div>
      <h1>Roll call: ${esc(unitTitle(uid))}</h1><div class="sub">${esc(fmtDay(day))}${c.mode === 'day' ? '' : ` at ${esc(time12(c.time))}`} &nbsp; ${roster.length} assigned &nbsp; Printed ${esc(new Date().toLocaleString(undefined, { hour12: false }))} from Echelon</div>
      ${o.boxes ? `<div class="key">P = present, L = late (write the time in), Out = not in today (write why: ${esc(outs.slice(0, 6).join(', '))}). Blank = not here.</div>` : ''}</th></tr>
      <tr><th>#</th>${cols.map(([h]) => `<th>${h}</th>`).join('')}</tr></thead>
      <tfoot><tr><td class="bn" colspan="${span}"><div class="ban">${ban}</div></td></tr></tfoot><tbody>${body}</tbody></table>
      ${o.foot ? '<div class="foot"><div>Taken by (rank, name)</div><div>Signature</div><div>Time</div></div><div class="foot"><div>Entered in Echelon by</div><div>Date</div></div>' : ''}
      <div class="ban" style="margin-top:10px">${ban}</div></body></html>`; };
  const acctPrintGo = (html) => { const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f); const d = f.contentWindow.document; d.open(); d.write(html); d.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Printing is blocked here. Try another browser.'); } setTimeout(() => f.remove(), 60000); }, 250); };
  const renderAcctPrint = () => { const md = S.modal, o = apOpts(), u = S.units.find(x => num(x.Id) === num(md.uid));
    const ck = (k, l, t) => `<label class="row" style="gap:6px;font-size:13px" ${t ? `title="${esc(t)}"` : ''}><input type="checkbox" data-apo="${k}" ${o[k] ? 'checked' : ''} /> ${l}</label>`;
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Print roll call sheet"><div class="ch"><h3>Print roll call sheet</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">${esc(u ? u.Title : '')}: a paper sheet to take roll call without a computer. Enter it in Echelon afterward.</div>
      <div class="fg"><div class="f"><label for="ap-day">Day</label><input type="date" id="ap-day" class="inp" value="${esc(md.day)}" /></div>
      <div class="f"><label for="ap-blank">Blank rows for people not on the list</label><input type="number" id="ap-blank" class="inp" min="0" max="30" value="${num(o.blank)}" /></div></div>
      <div class="f"><b style="font-size:13px">Columns</b>${ck('boxes', 'Boxes to tick: P, L, Out')}${ck('time', 'Time in')}${ck('init', 'Initials', 'Each person initials next to their name')}${ck('sign', 'Signature', 'Each person signs next to their name')}${ck('note', 'Note / reason')}</div>
      <div class="f"><b style="font-size:13px">Fill in</b>${ck('outs', 'Who is already out (leave, TDY and so on from the calendar)')}${ck('saved', 'What is already saved for that day')}${ck('team', 'Group by team')}${ck('foot', 'Taken by and signature lines at the bottom')}</div>
      <div class="row"><button type="button" class="btn pri" id="ap-go">Print</button><span class="muted" style="font-size:12px">Your browser's print window opens. Choose a printer, or Save as PDF.</span></div></div></div>`; };
