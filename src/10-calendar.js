  /* ===================== Schedule: leave, quarters, appointments ===================== */
  const startOf = (a) => String(a.StartDate || '').slice(0, 10), endOf = (a) => String(a.EndDate || a.StartDate || '').slice(0, 10);
  const byStart = (a, b) => startOf(a).localeCompare(startOf(b)) || String(a.StartTime || '').localeCompare(String(b.StartTime || ''));
  const absOn = (mid, day) => S.absences.filter(a => num(a.MemberId) === num(mid) && startOf(a) <= day && endOf(a) >= day);
  const fullDay = (a) => !!a && !['Appointment', 'Busy'].includes(a.Kind) && !a.StartTime;
  const awayNow = (mid, day) => { const a = absOn(mid, day || todayStr()); return a.find(fullDay) || a[0] || null; };
  const awayFull = (mid, day) => absOn(mid, day || todayStr()).find(fullDay) || null;
  /* ===================== Leave rules (Team settings > Leave rules) =====================
     A team can keep at least so many people at work on each of its work days (the team and the teams under it count together),
     with at least one of them a supervisor or team lead, and keep at least one person (or more) at work for an additional duty,
     like a building's facility manager. Out means a full day away of any kind (leave, TDY, quarters, training...). Saving leave that
     breaks a rule asks first; leads see the short days on the Calendar. Settings live in the team's Settings as leave: { min, lead, duties: [{ d, keep }] }. */
  const LV_DAYS = 60, LV_MAX = 92;
  const leaveRule = (uid) => { const r = unitCfg(uid).leave; return r && (num(r.min) > 0 || r.lead || (r.duties || []).length) ? r : null; };
  const lvTeams = () => S.units.filter(u => leaveRule(u.Id));
  const lvLead = (m) => leadUnitsOf(m, 'all').length > 0; // holds a supervisor or team lead seat
  const lvDuty = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const holdsDuty = (m, duty, day) => (S.duties || []).some(x => num(x.MemberId) === num(m.Id) && lvDuty(x.Duty) === lvDuty(duty) && (!x.StartDate || String(x.StartDate).slice(0, 10) <= day) && (!x.EndDate || String(x.EndDate).slice(0, 10) >= day));
  const lvPeople = (uid, day) => { const ids = subtreeIds(uid); return S.members.filter(m => ids.includes(num(m.UnitId)) && !(m.ArrivalDate && String(m.ArrivalDate).slice(0, 10) > day)); };
  // What breaks on one day for one team. alt: { out: member id (or ids, when one entry is added for several people) treated as out, skip: entry id left out (the one being changed) }.
  const lvBreaks = (uid, day, alt) => {
    const r = leaveRule(uid); if (!r || !isWorkDay(uid, day)) return [];
    const ppl = lvPeople(uid, day); if (!ppl.length) return [];
    const outIds = alt && alt.out !== undefined ? new Set([].concat(alt.out).map(num)) : null;
    const isOut = (m) => (outIds && outIds.has(num(m.Id))) || S.absences.some(a => num(a.MemberId) === num(m.Id) && !(alt && alt.skip && num(a.Id) === num(alt.skip)) && fullDay(a) && isAwayKind(a.Kind) && startOf(a) <= day && endOf(a) >= day);
    const outs = ppl.filter(isOut), inn = ppl.filter(m => !isOut(m)), res = [], min = Math.min(num(r.min), ppl.length);
    if (min > 0 && inn.length < min) res.push({ k: 'min', t: `${inn.length} of ${ppl.length} at work, needs ${min}` });
    if (r.lead && ppl.some(lvLead) && !inn.some(lvLead)) res.push({ k: 'lead', t: 'no supervisor or team lead at work' });
    for (const d of r.duties || []) {
      const hold = ppl.filter(m => holdsDuty(m, d.d, day)), keep = Math.min(Math.max(1, num(d.keep) || 1), hold.length);
      if (hold.length && hold.filter(m => !isOut(m)).length < keep) res.push({ k: 'duty:' + lvDuty(d.d), t: `${keep > 1 ? keep + ' ' : 'one '}${d.d} needed at work` });
    }
    return res.length ? res.map(x => Object.assign(x, { out: outs })) : [];
  };
  // Days a new or changed full-day entry for who would break a rule they are part of. Each: { day, uid, t }.
  // also: ids of the other people the same entry is being added for, who are out at the same time.
  const lvCheck = (who, from, to, kind, allDay, skip, also) => {
    if (!who || !allDay || !isAwayKind(kind) || !from) return [];
    const teams = lvTeams().filter(u => subtreeIds(u.Id).includes(num(who.UnitId))), out = [];
    if (!teams.length) return out;
    let day = from < todayStr() ? todayStr() : from; const end = to && to > from ? to : from;
    for (let i = 0; i < LV_MAX && day <= end; i++, day = shiftDay(day, 1)) {
      for (const u of teams) {
        const mine = lvBreaks(u.Id, day, { out: [num(who.Id), ...(also || []).map(num)], skip }).filter(x => x.k === 'min' || (x.k === 'lead' && lvLead(who)) || (x.k.startsWith('duty:') && holdsDuty(who, x.k.slice(5), day)));
        if (mine.length) out.push({ day, uid: num(u.Id), t: mine.map(x => x.t).join('; ') });
      }
    }
    return out;
  };
  // The warning before saving. True means go ahead.
  const lvOk = (who, from, to, kind, allDay, skip) => {
    const b = lvCheck(who, from, to, kind, allDay, skip); if (!b.length) return true;
    const lines = b.slice(0, 6).map(x => `${fmtDay(x.day)}, ${unitTitle(x.uid)}: ${x.t}`);
    return confirm(`This ${String(kind).toLowerCase()} breaks a leave rule on ${b.length === 1 ? '1 work day' : b.length + ' work days'}:\n\n${lines.join('\n')}${b.length > 6 ? `\nand ${b.length - 6} more` : ''}\n\nCheck with ${num(who.Id) === num(S.me.Id) ? 'your supervisor' : 'the team'} first. Save it anyway?`);
  };
  // The same warning when one new entry goes to several people at once: one question for all of them.
  const lvOkMany = (whos, from, to, kind, allDay) => {
    if (whos.length < 2) return lvOk(whos[0], from, to, kind, allDay, 0);
    const ids = whos.map(w => num(w.Id)), seen = new Set(), b = [];
    whos.forEach(w => lvCheck(w, from, to, kind, allDay, 0, ids.filter(i => i !== num(w.Id))).forEach(x => { const k = `${x.day}|${x.uid}|${x.t}`; if (!seen.has(k)) { seen.add(k); b.push(x); } }));
    if (!b.length) return true;
    const lines = b.slice(0, 6).map(x => `${fmtDay(x.day)}, ${unitTitle(x.uid)}: ${x.t}`);
    return confirm(`This ${String(kind).toLowerCase()} for ${whos.length} people breaks a leave rule on ${b.length === 1 ? '1 work day' : b.length + ' work days'}:\n\n${lines.join('\n')}${b.length > 6 ? `\nand ${b.length - 6} more` : ''}\n\nCheck with the team first. Save it anyway?`);
  };
  // Short days in the next LV_DAYS days for the teams this person leads (admins see all). Grouped by day.
  const lvShort = () => {
    const area = isAdmin() ? null : areaOf(S.me, 'all'), teams = lvTeams().filter(u => !area || area.has(num(u.Id))), out = [];
    if (!teams.length) return out;
    let day = todayStr();
    for (let i = 0; i < LV_DAYS; i++, day = shiftDay(day, 1)) for (const u of teams) { const b = lvBreaks(u.Id, day); if (b.length) out.push({ day, uid: num(u.Id), t: b.map(x => x.t).join('; '), out: b[0].out }); }
    return out;
  };
  const lvCard = () => {
    if (!(isLead() || isAdmin()) || !lvTeams().length) return '';
    const l = lvShort(), shown = l.slice(0, 10);
    return `<div class="card" id="lv-card"><h3>Leave rules</h3>
      <div class="muted">${l.length ? `${l.length === 1 ? '1 day' : l.length + ' days'} in the next ${LV_DAYS} days ${l.length === 1 ? 'breaks' : 'break'} a leave rule for your teams.` : `Every team you lead meets its leave rules for the next ${LV_DAYS} days.`} Change the rules in Team settings.</div>
      ${shown.map(x => `<div class="row lv-row" style="font-size:13px"><b style="min-width:110px">${esc(fmtDay(x.day))}</b><span class="grow"><b>${esc(unitTitle(x.uid))}</b>: ${esc(x.t)}. <span class="muted">Out: ${esc(x.out.map(m => m.Title).join(', ') || 'nobody')}</span></span><button type="button" class="lnk" data-lvday="${x.day}">Show day</button></div>`).join('')}
      ${l.length > shown.length ? `<div class="muted" style="font-size:12px">and ${l.length - shown.length} more</div>` : ''}</div>`;
  };
  const rangeTxt = (a) => `${fmtDay(startOf(a))}${endOf(a) !== startOf(a) ? ' to ' + fmtDay(endOf(a)) : ''}${a.StartTime ? `, ${a.StartTime}${a.EndTime ? '-' + a.EndTime : ''}` : ''}`;
  const awayLabel = (a) => !a ? '' : `${a.Kind}${a.StartTime ? ' ' + a.StartTime + (a.EndTime ? '-' + a.EndTime : '') : ''}${endOf(a) > todayStr() ? ' until ' + fmtDay(endOf(a)) : ''}`;
  const awayChip = (mid) => { const a = awayNow(mid); return a ? `<span class="chip t-amb">${esc(awayLabel(a))}</span>` : ''; };
  const canEditAbs = (a) => !a._ext && (num(a.MemberId) === num(S.me.Id) || isAdmin() || everyoneBelow().some(m => num(m.Id) === num(a.MemberId))); // linked calendar entries are read-only for everyone
  const awayAhead = () => {
    if (testPerson()) return '';
    const a = S.absences.filter(x => num(x.MemberId) === num(S.me.Id) && fullDay(x) && startOf(x) >= todayStr() && startOf(x) <= addDays(7)).sort(byStart)[0];
    if (!a) return '';
    const due = S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && num(t.OwnerMemberId) === num(S.me.Id) && t.DueDate && String(t.DueDate).slice(0, 10) <= endOf(a)).length;
    return `<div class="focus" style="font-size:13px"><strong>${esc(a.Kind)} ${esc(rangeTxt(a))}</strong><span>${due ? `${due} of your tasks are due by the time you are back.` : 'Nothing of yours is due while you are out.'}</span></div>`;
  };
  /* ===================== Leave cover =====================
     When someone who holds a lead seat (a supervisor) is out all day, their boss gets a task to name a temp for those dates.
     Skipped when the seat already has someone else as Acting or Temp Fill for that time. One task per seat and trip.
     Adding Acting or Temp Fill coverage for the seat (Status > Coverage) closes the task. */
  const COVER_T = 'Name a temp for ';
  const coverAsk = async (who, a) => {
    if (!who || !a || a._ext || a.StartTime || !isAwayKind(a.Kind) || endOf(a) < todayStr()) return null;
    const boss = supOf(who); if (!boss || num(boss.Id) === num(who.Id)) return null;
    const seats = [...new Map(activeAssignments().filter(x => num(x.MemberId) === num(who.Id))
      .map(x => S.positions.find(p => num(p.Id) === num(x.PositionId))).filter(p => p && yes(p.IsLead)).map(p => [num(p.Id), p])).values()];
    let n = 0;
    for (const p of seats) {
      const covered = coverAssignments().some(x => num(x.PositionId) === num(p.Id) && num(x.MemberId) !== num(who.Id) && ['Acting', 'Temp Fill'].includes(x.AssignType) && (!x.EndDate || String(x.EndDate).slice(0, 10) >= startOf(a)) && (!asgStart(x) || asgStart(x) <= endOf(a)));
      const title = `${COVER_T}${p.Title}: ${who.Title} ${a.Kind}, ${rangeTxt(a)}`.slice(0, 250);
      if (covered || S.tasks.some(t => isOpen(t.Status) && t.Title === title)) continue;
      const d = shiftDay(startOf(a), -1), due = d < todayStr() ? todayStr() : d;
      await spCreate(L.tasks, Object.assign({ Title: title, Kind: 'Task', Lane: 'Admin', Priority: startOf(a) <= addDays(2) ? 'High' : 'Normal', Status: 'Open', DueDate: due, Effort: 1,
        OwnerMemberId: num(boss.Id), OwnerName: boss.Title, UnitId: num(boss.UnitId), TeamName: boss.TeamName || '', AssignedSeatId: 0, ParentTaskId: 0, IsCUI: false, CompletedAt: '',
        Details: `${who.Title} is out (${a.Kind}) ${rangeTxt(a)} and holds the ${p.Title} seat. Pick someone to fill in while they are gone: open Status, then Coverage, and add them as Temp Fill (or Acting) for ${p.Title} until ${fmtDay(endOf(a))}. Adding that coverage closes this task.` }, dlgCols()));
      n++;
    }
    return n ? { n, boss } : null;
  };
  const coverMsg = (cv) => cv ? `. ${cv.boss.Title} has a task to name a temp.` : '';
  // Coverage was added for a seat: close the open "Name a temp" tasks for it.
  const coverDone = async (p, m) => {
    for (const t of S.tasks.filter(t => isOpen(t.Status) && String(t.Title || '').startsWith(`${COVER_T}${p.Title}: `))) {
      await spUpdate(L.tasks, t.Id, { Status: 'Done', CompletedAt: new Date().toISOString() });
      await logUpdate(t.Id, 'Auto-closed', `${m.Title} is covering ${p.Title}.`);
    }
  };
  /* ===================== Calendar (Ech_Absences) =====================
     Leave, appointments and anything else people put in. Day, work week and list views.
     Outlook: import an .ics file saved from Outlook, and download entries as .ics to add them to Outlook. */
  const CAL_KINDS = ['Appointment', 'Busy', 'Leave', 'Comp day', 'TDY', 'Deployed', 'Quarters', 'Training', 'Other'];
  /* Long TDY or deployment with a guessed return month. It is a calendar entry that ends on the last day of that month,
     marked "Back around". A week before, the person and their leads are asked: back, or snooze two weeks or a month. */
  const EST = /^Back around /;
  const isEst = (a) => !!a && EST.test(String(a.Note || ''));
  const monthEnd = (ym) => { const [y, m] = String(ym).split('-').map(Number); const d = new Date(y, m, 0); return `${y}-${pad(m)}-${pad(d.getDate())}`; };
  const monthLbl = (ym) => { const [y, m] = String(ym).split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
  const awayFor = (m) => (S.absences || []).filter(a => isEst(a) && num(a.MemberId) === num(m.Id) && !a._ext);
  // Estimated returns ending within a week (or past, up to two weeks), for me and the people under me.
  const dueBack = () => { const soon = shiftDay(todayStr(), 7), old = shiftDay(todayStr(), -14);
    return (S.absences || []).filter(a => isEst(a) && !a._ext && endOf(a) <= soon && endOf(a) >= old).map(a => ({ a, m: S.members.find(x => num(x.Id) === num(a.MemberId)) }))
      .filter(x => x.m && (num(x.m.Id) === num(S.me.Id) || canProfile(x.m))); };
  const dueBackCard = () => { const l = dueBack(); if (!l.length) return '';
    return `<div class="card" id="due-back"><h3>Due back soon</h3>${l.map(({ a, m }) => `<div class="row" style="justify-content:space-between"><span><b>${esc(num(m.Id) === num(S.me.Id) ? 'You' : m.Title)}</b> ${esc(a.Kind)}, ${esc(String(a.Note || '').split('.')[0].toLowerCase())}</span>
      <span class="row"><button type="button" class="btn sm" data-awback="${a.Id}">Back now</button><button type="button" class="btn sm" data-awsnz="${a.Id}" data-days="14">2 more weeks</button><button type="button" class="btn sm" data-awsnz="${a.Id}" data-days="30">1 more month</button></span></div>`).join('')}</div>`; };
  const renderAwayModal = () => { const md = S.modal, mine = S.members.filter(m => num(m.Id) === num(S.me.Id) || canProfile(m)).sort(byLast), sel = num(md.mid || S.me.Id);
    const d0 = new Date(); d0.setMonth(d0.getMonth() + 4); const ym = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}`;
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="TDY or deployed"><div class="ch"><h3>TDY or deployed</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">For long trips when the return date is a guess. They show as away on the calendar and roll call until then. A week before, you are asked if they are back, with buttons to add two weeks or a month.</div>
      <div class="fg"><div class="f"><label for="aw-who">Who</label><select id="aw-who" class="sel">${mine.map(m => `<option value="${m.Id}" ${num(m.Id) === sel ? 'selected' : ''}>${esc(m.Title)}${num(m.Id) === num(S.me.Id) ? ' (me)' : ''}</option>`).join('')}</select></div>
      <div class="f"><label for="aw-kind">What</label><select id="aw-kind" class="sel"><option>Deployed</option><option>TDY</option></select></div>
      <div class="f"><label for="aw-from">Leaves</label><input id="aw-from" type="date" class="inp" value="${todayStr()}" /></div>
      <div class="f"><label for="aw-back">Back around</label><input id="aw-back" type="month" class="inp" value="${ym}" /></div></div>
      <div class="f"><label for="aw-note">Note (where, no classified locations)</label><input id="aw-note" class="inp" maxlength="150" /></div>
      <div class="row"><button type="button" class="btn pri" id="aw-save">Save</button></div></div></div>`; };
  const CAL_LBL = { Busy: 'Busy / meeting' };
  const evK = (k) => esc(String(k || '').replace(/[^A-Za-z]/g, '')); // a kind as a CSS class: Comp day is ev-Compday
  const isAwayKind = (k) => !['Appointment', 'Busy'].includes(k);
  const toMin = (t) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? num(m[1]) * 60 + num(m[2]) : null; };
  const hhmm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const time12 = (t) => { const m = toMin(t); if (m === null) return ''; return `${pad(Math.floor(m / 60))}${pad(m % 60)}`; }; // 24-hour (military) time, like 0730
  const shiftDay = (d, n) => { const x = parseDay(d); x.setDate(x.getDate() + n); return localISO(x); };
  const calToday = () => { const w = new Date().getDay(); return w === 6 ? addDays(2) : w === 0 ? addDays(1) : todayStr(); };
  const mondayOf = (d) => { const x = parseDay(d), w = x.getDay(); x.setDate(x.getDate() - ((w + 6) % 7)); return localISO(x); };
  const evsFor = (mid, day) => absOn(mid, day).slice().sort((a, b) => (toMin(a.StartTime) ?? -1) - (toMin(b.StartTime) ?? -1));
  const evLabel = (a, mine) => a.Note && (mine || !a.Source) ? a.Note : (CAL_LBL[a.Kind] || a.Kind);
  const dueOn = (m, day) => workOf(m).filter(t => isOpen(t.Status) && String(t.DueDate || '').slice(0, 10) === day);
  // All-day entries across several days draw as one bar. days: the visible days in order. Returns { bars, lanes }.
  const spanBars = (list, days) => { const first = days[0], last = days[days.length - 1], idx = (d) => days.indexOf(d);
    const items = list.filter(a => !a.StartTime && startOf(a) <= last && endOf(a) >= first).map(a => {
      let s = idx(startOf(a)), e = idx(endOf(a)); if (s < 0) s = startOf(a) < first ? 0 : days.findIndex(d => d > startOf(a)); if (e < 0) e = endOf(a) > last ? days.length - 1 : days.length - 1 - [...days].reverse().findIndex(d => d < endOf(a));
      return { a, s, e, l: startOf(a) < days[s], r: endOf(a) > days[e] }; }).filter(x => x.s >= 0 && x.e >= x.s).sort((x, y) => x.s - y.s || (y.e - y.s) - (x.e - x.s));
    const lanes = []; items.forEach(x => { let i = lanes.findIndex(end => end < x.s); if (i < 0) { i = lanes.length; lanes.push(-1); } lanes[i] = x.e; x.lane = i; });
    return { bars: items, lanes: lanes.length }; };
  const barHtml = (x, col0, label) => `<button type="button" class="ad bar ev-${evK(x.a.Kind)} ${x.l ? 'cl' : ''} ${x.r ? 'cr' : ''}" data-ev="${x.a.Id}" data-evday="${x.a._day || ''}" style="grid-column:${col0 + x.s} / span ${x.e - x.s + 1};grid-row:${x.lane + 1}" title="${esc(label)}: ${esc(fmtDay(startOf(x.a)))}${endOf(x.a) !== startOf(x.a) ? ' to ' + esc(fmtDay(endOf(x.a))) : ''}">${x.l ? '‹ ' : ''}${esc(label)}${x.r ? ' ›' : ''}</button>`;
  const H0 = 6, H1 = 18, PXH = 46;
  const timeGrid = (cols, sb) => {
    // cols: [{ key, head, allDay: html, events: [abs], due: [tasks] }]
    let lo = H0 * 60, hi = H1 * 60;
    cols.forEach(c => c.events.forEach(a => { const s = toMin(a.StartTime), e = toMin(a.EndTime) ?? (s + 60); if (s !== null) { lo = Math.min(lo, Math.floor(s / 60) * 60); hi = Math.max(hi, Math.ceil(e / 60) * 60); } }));
    const hours = []; for (let m = lo; m < hi; m += 60) hours.push(m);
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const place = (list) => { const ev = list.map(a => ({ a, s: toMin(a.StartTime), e: Math.max(toMin(a.EndTime) ?? toMin(a.StartTime) + 60, toMin(a.StartTime) + 20) })).sort((x, y) => x.s - y.s), lanes = [];
      ev.forEach(x => { let i = lanes.findIndex(end => end <= x.s); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = x.e; x.lane = i; }); ev.forEach(x => { x.n = lanes.length; }); return ev; };
    return `<div class="tg" style="--cols:${cols.length}">
      <div class="tg-head"><div></div>${cols.map(c => `<div class="tg-ch ${c.today ? 'today' : ''}">${c.head}</div>`).join('')}</div>
      <div class="tg-all">${(() => { const L = sb ? sb.lanes : 0, pt = L ? `padding-top:${L * 25 + 5}px;` : ''; return `<div class="tg-lbl" style="grid-row:1 / span ${L + 1}">All day</div>${cols.map((c, i) => `<div class="tg-ac" style="grid-column:${i + 2};grid-row:1 / span ${L + 1};${pt}">${c.allDay || ''}</div>`).join('')}${sb ? sb.bars.map(x => barHtml(x, 2, sb.label(x.a))).join('') : ''}`; })()}</div>
      <div class="tg-body" style="height:${hours.length * PXH}px"><div class="tg-hours">${hours.map(m => `<div style="height:${PXH}px">${time12(hhmm(m))}</div>`).join('')}</div>
        ${cols.map(c => `<div class="tg-col">${hours.map(() => `<div class="tg-slot" style="height:${PXH}px"></div>`).join('')}
          ${c.today && nowMin >= lo && nowMin < hi ? `<div class="tg-now" style="top:${(nowMin - lo) / 60 * PXH}px"></div>` : ''}
          ${place(c.events).map(x => `<button type="button" class="tg-ev ev-${evK(x.a.Kind)}" data-ev="${x.a.Id}" data-evday="${x.a._day || ''}" style="top:${(x.s - lo) / 60 * PXH}px;height:${Math.max(20, (x.e - x.s) / 60 * PXH - 2)}px;left:calc(${x.lane / x.n * 100}% + 2px);width:calc(${100 / x.n}% - 4px)"><b>${esc(time12(x.a.StartTime))}${x.a.EndTime ? '-' + esc(time12(x.a.EndTime)) : ''}</b> ${esc(c.who ? c.who(x.a) : evLabel(x.a, true))}</button>`).join('')}</div>`).join('')}
      </div></div>`;
  };
  const allDayChips = (list, mine) => list.filter(a => !a.StartTime).map(a => `<button type="button" class="ad ev-${evK(a.Kind)}" data-ev="${a.Id}" data-evday="${a._day || ''}">${esc(mine ? evLabel(a, true) : `${a.MemberName}: ${CAL_LBL[a.Kind] || a.Kind}`)}</button>`).join('');
  const dueChips = (tasks) => tasks.map(t => `<button type="button" class="ad due" data-act="openModal" data-id="${t.Id}" title="Due">${dot(t)} ${esc(t.Title)}</button>`).join('');
  const calPeople = () => isLead() ? [S.me, ...everyoneBelow()] : [S.me];
  /* Team time away on your own calendar: a lead's Me view also shows when their people are out all day (leave, TDY, quarters...),
     as "Name: Leave", never the note. On unless they turn it off for themselves (Prefs.calTeamAway false). Before v0.0.77 the
     Me view showed only your own entries, so leave a lead put in for someone else seemed to disappear. */
  const calAwayOn = () => isLead() && myPrefs().calTeamAway !== false;
  const teamAwayOf = (a) => num(a.MemberId) !== num(S.me.Id) && fullDay(a) && isAwayKind(a.Kind);
  const meCal = () => { const ids = calAwayOn() ? new Set(everyoneBelow().map(m => num(m.Id))) : null;
    return S.absences.filter(a => num(a.MemberId) === num(S.me.Id) || (ids && ids.has(num(a.MemberId)) && teamAwayOf(a))); };
  const meLabel = (a) => teamAwayOf(a) ? `${a.MemberName}: ${CAL_LBL[a.Kind] || a.Kind}` : evLabel(a, true);
  const renderCalDay = (day, team) => {
    if (!team) {
      const ev = evsFor(S.me.Id, day), away = meCal().filter(a => teamAwayOf(a) && startOf(a) <= day && endOf(a) >= day);
      return timeGrid([{ key: day, head: esc(parseDay(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })), today: day === todayStr(), allDay: allDayChips(ev, true) + allDayChips(away, false) + dueChips(dueOn(S.me, day)), events: ev.filter(a => a.StartTime) }]);
    }
    const ppl = calPeople(), all = ppl.flatMap(m => evsFor(m.Id, day)), out = all.filter(a => !a.StartTime && isAwayKind(a.Kind)), timed = all.filter(a => a.StartTime);
    const avail = ppl.filter(m => !awayFull(m.Id, day)).length;
    return `<div class="cal-team"><div class="tiles"><div class="tile"><b>${avail}/${ppl.length}</b><span>Available</span></div><div class="tile"><b>${out.length}</b><span>Out all day</span></div><div class="tile"><b>${timed.length}</b><span>Appointments</span></div></div>
      ${timeGrid([{ key: day, head: esc(parseDay(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })), today: day === todayStr(), allDay: allDayChips(all, false), events: timed, who: (a) => `${a.MemberName}: ${CAL_LBL[a.Kind] || a.Kind}` }])}</div>`;
  };
  const renderCalWeek = (day, team) => {
    const mon = mondayOf(day), days = [0, 1, 2, 3, 4].map(i => shiftDay(mon, i)), head = (d) => `<span>${esc(parseDay(d).toLocaleDateString(undefined, { weekday: 'short' }))}</span> <b>${parseDay(d).getDate()}</b>`;
    if (!team) { const sb = Object.assign(spanBars(meCal(), days), { label: meLabel });
      return timeGrid(days.map(d => { const ev = evsFor(S.me.Id, d); return { key: d, head: head(d), today: d === todayStr(), allDay: dueChips(dueOn(S.me, d)), events: ev.filter(a => a.StartTime) }; }), sb); }
    const ppl = calPeople(), rows = ppl.filter(m => days.some(d => absOn(m.Id, d).length));
    return `<div class="wk-team"><div class="wk-row wk-h"><div></div>${days.map(d => `<div class="${d === todayStr() ? 'today' : ''}">${head(d)}</div>`).join('')}</div>
      ${rows.map(m => { const sb = spanBars(S.absences.filter(a => num(a.MemberId) === num(m.Id)), days), L = sb.lanes;
        return `<div class="wk-row"><div class="wk-who" style="grid-row:1 / span ${L + 1}">${esc(m.Title)}</div>${sb.bars.map(x => barHtml(x, 2, x.a.Note && !x.a.Source ? `${CAL_LBL[x.a.Kind] || x.a.Kind}: ${x.a.Note}` : (CAL_LBL[x.a.Kind] || x.a.Kind))).join('')}${days.map((d, di) => { const ev = evsFor(m.Id, d).filter(a => a.StartTime); return `<div class="wk-cell" style="grid-column:${di + 2};grid-row:1 / span ${L + 1};${L ? `padding-top:${L * 25 + 7}px` : ''}">${ev.map(a => `<button type="button" class="ad ev-${evK(a.Kind)}" data-ev="${a.Id}" data-evday="${a._day || ''}">${a.StartTime ? esc(time12(a.StartTime)) + ' ' : ''}${esc(CAL_LBL[a.Kind] || a.Kind)}</button>`).join('')}</div>`; }).join('')}</div>`; }).join('') || '<div class="muted" style="padding:12px">Nobody has anything this week.</div>'}
      <div class="wk-row wk-f"><div>Available</div>${days.map(d => { const n = ppl.filter(m => !awayFull(m.Id, d)).length; return `<div class="${n / ppl.length < 0.75 ? 'low' : ''}">${n}/${ppl.length}</div>`; }).join('')}</div></div>`;
  };
  const renderCalList = (team) => {
    const ids = new Set(calPeople().map(m => num(m.Id))), until = addDays(45);
    const list = (team ? S.absences.filter(a => ids.has(num(a.MemberId))) : meCal()).filter(a => endOf(a) >= todayStr() && startOf(a) <= until).sort(byStart);
    const by = {}; list.forEach(a => { const k = startOf(a) < todayStr() ? todayStr() : startOf(a); (by[k] = by[k] || []).push(a); });
    return `<div class="clist">${Object.keys(by).sort().map(d => `<div class="cl-day"><div class="cl-date"><b>${parseDay(d).getDate()}</b><span>${esc(parseDay(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short' }))}</span></div><div class="cl-items">
      ${by[d].map(a => `<button type="button" class="cl-it ev-${evK(a.Kind)}" data-ev="${a.Id}" data-evday="${a._day || ''}"><span class="cl-t">${a.StartTime ? esc(time12(a.StartTime)) + (a.EndTime ? '-' + esc(time12(a.EndTime)) : '') : 'All day'}</span><b>${esc(num(a.MemberId) !== num(S.me.Id) ? a.MemberName + ': ' + (CAL_LBL[a.Kind] || a.Kind) : evLabel(a, true))}</b>${endOf(a) !== startOf(a) ? `<span class="muted">until ${esc(fmtDay(endOf(a)))}</span>` : ''}</button>`).join('')}</div></div>`).join('') || '<div class="muted">Nothing in the next 45 days.</div>'}</div>`;
  };
  const renderSchedule = () => {
    if (S.missingLists.has(L.absences)) return `<div class="solo"><div class="card"><h3>Calendar</h3><div class="focus" style="font-size:13px">The Ech_Absences list is not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add it with the list checker.'}</div></div></div>`;
    // On a Saturday or Sunday the work week view starts on the coming Monday, not the week that just ended.
    const narrow = (root.clientWidth || window.innerWidth) < 640, view = narrow && S.calView === 'week' ? 'day' : S.calView || (narrow ? 'day' : 'week'), day = S.calDay || (view === 'week' ? calToday() : todayStr()), team = isLead() && S.calTeam;
    const label = view === 'day' ? parseDay(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : view === 'week' ? (() => { const m = mondayOf(day), f = shiftDay(m, 4); return `${parseDay(m).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} to ${parseDay(f).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`; })() : 'Coming up';
    return `<div class="calbar">
        <div class="row"><button type="button" class="btn" data-cal="today">Today</button><button type="button" class="btn icon" data-cal="prev" aria-label="Back" ${view === 'list' ? 'disabled' : ''}>‹</button><button type="button" class="btn icon" data-cal="next" aria-label="Forward" ${view === 'list' ? 'disabled' : ''}>›</button><h2 class="cal-lbl">${esc(label)}</h2></div>
        <div class="row">${isLead() ? `<div class="seg"><button type="button" data-calteam="0" aria-selected="${!team}">Me</button><button type="button" data-calteam="1" aria-selected="${!!team}">My team</button></div>` : ''}${isLead() && !team && !testPerson() ? `<label class="row cal-away" style="font-size:13px;gap:4px" title="Show when your people are out all day on your own calendar. Only you see this choice."><input type="checkbox" id="cal-away" ${calAwayOn() ? 'checked' : ''} />Team time away</label>` : ''}
          <div class="seg">${[['day', 'Day'], ...(narrow ? [] : [['week', 'Work week']]), ['list', 'List']].map(([k, l]) => `<button type="button" data-calview="${k}" aria-selected="${view === k}">${l}</button>`).join('')}</div>
          <button type="button" class="btn" data-act="awayNew">TDY or deployed</button><button type="button" class="btn" data-act="calOutlook">Outlook</button><button type="button" class="btn pri" data-act="evNew">Add</button></div></div>
      ${lvCard()}${cpCard()}
      <div class="card calcard">${view === 'day' ? renderCalDay(day, team) : view === 'week' ? renderCalWeek(day, team) : renderCalList(team)}
        <div class="legend">${CAL_KINDS.map(k => `<span><i class="lg ev-${evK(k)}"></i>${esc(CAL_LBL[k] || k)}</span>`).join('')}<span><i class="sd sd-todo"></i>Task due</span></div></div>`;
  };
  /* More people on one new entry (a meeting, a class, a team day off): each person gets their own copy, so each one
     can be changed or removed alone later. Only people you can already add entries for are listed. */
  const evAlso = (ppl) => { const on = new Set((S.modal.also || []).map(num)), n = on.size;
    return `<details class="ev-also"${n ? ' open' : ''}><summary>Add more people <span id="ev-also-n"${n ? '' : ' hidden'}>${n ? `(${n})` : ''}</span></summary>
      <div class="muted" style="font-size:12px">Each person gets their own copy of this entry.</div>
      <div class="row" style="gap:6px;margin:4px 0"><button type="button" class="lnk" id="ev-also-all">Tick everyone</button><button type="button" class="lnk" id="ev-also-none">Clear</button></div>
      <div class="ev-also-l" role="group" aria-label="Also for">${ppl.slice().sort(byLast).map(m => `<label class="row" style="font-size:13px;gap:6px"><input type="checkbox" class="ev-also-c" value="${m.Id}" ${on.has(num(m.Id)) ? 'checked' : ''} />${esc(m.Title)}${num(m.Id) === num(S.me.Id) ? ' (me)' : ''}${m.TeamName ? ` <span class="muted">${esc(m.TeamName)}</span>` : ''}</label>`).join('')}</div></details>`; };
  // Add or edit one entry.
  const renderEv = () => {
    const a = S.modal.id ? (S.absences.find(x => num(x.Id) === num(S.modal.id) && !x._occ) || S.absences.find(x => num(x.Id) === num(S.modal.id))) : null, can = !a || canEditAbs(a), mine = !a || num(a.MemberId) === num(S.me.Id);
    const ppl = calPeople(), d = a ? startOf(a) : (S.modal.day || S.calDay || todayStr()), allDay = a ? !a.StartTime : !!S.modal.allDay;
    const kind = a ? a.Kind : (S.modal.kind || 'Appointment');
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Calendar entry">
      <div class="ch"><h3>${a ? (can ? 'Edit' : '') + ' ' + esc(a.MemberName) : 'Add to the calendar'}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      ${a && a.Source ? `<div class="muted" style="font-size:12px">Brought in from ${esc(a.Source)}.${a._ext ? ' It updates from there; change it in that calendar.' : ''}</div>` : ''}
      <div class="fg">
        ${ppl.length > 1 && !a ? `<div class="f"><label for="ev-who">For</label><select id="ev-who" class="sel">${ppl.map(m => `<option value="${m.Id}" ${num(m.Id) === num(S.modal.who) ? 'selected' : ''}>${esc(m.Title)}${num(m.Id) === num(S.me.Id) ? ' (me)' : ''}</option>`).join('')}</select></div>` : ''}
        <div class="f"><label for="ev-kind">What</label><select id="ev-kind" class="sel" ${can ? '' : 'disabled'}>${(CAL_KINDS.includes(kind) ? CAL_KINDS : [...CAL_KINDS, kind]).map(k => `<option value="${esc(k)}" ${kind === k ? 'selected' : ''}>${esc(CAL_LBL[k] || k)}</option>`).join('')}</select></div>
      </div>
      ${ppl.length > 1 && !a ? evAlso(ppl) : ''}
      <div class="f"><label for="ev-note">Title or note</label><input id="ev-note" class="inp" maxlength="200" value="${esc(a ? (mine || !a.Source ? a.Note || '' : '') : '')}" placeholder="Optional. Everyone in Echelon can read this, so leave out medical details." ${can ? '' : 'disabled'} /></div>
      <label class="row" style="font-size:13px"><input type="checkbox" id="ev-all" ${allDay ? 'checked' : ''} ${can ? '' : 'disabled'} /> All day</label>
      <div class="fg">
        <div class="f"><label for="ev-from">From</label><input id="ev-from" type="date" class="inp" value="${esc(d)}" ${can ? '' : 'disabled'} /></div>
        <div class="f"><label for="ev-to">To</label><input id="ev-to" type="date" class="inp" value="${esc(a ? endOf(a) : d)}" ${can ? '' : 'disabled'} /></div>
        <div class="f ev-time"><label for="ev-t1">Start</label><input id="ev-t1" type="text" inputmode="numeric" maxlength="5" placeholder="HHMM" data-t24="1" class="inp" value="${esc(a ? a.StartTime || '' : allDay ? '' : '09:00')}" ${can ? '' : 'disabled'} /></div>
        <div class="f ev-time"><label for="ev-t2">End</label><input id="ev-t2" type="text" inputmode="numeric" maxlength="5" placeholder="HHMM" data-t24="1" class="inp" value="${esc(a ? a.EndTime || '' : allDay ? '' : '10:00')}" ${can ? '' : 'disabled'} /></div>
      </div>
      ${repOk() && !(a && a._ext) ? (() => { const r = repOf(a) || {}, f = r.f === 'w' && num(r.n) === 2 ? 'w2' : (r.f || ''), wd = r.days && r.days.length ? r.days.map(Number) : [parseDay(d).getDay()];
        return `<div class="fg"><div class="f"><label for="ev-rep">Repeats</label><select id="ev-rep" class="sel" ${can ? '' : 'disabled'}>${REP_OPTS.map(([k, l]) => `<option value="${k}" ${f === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="f rep-o" ${f ? '' : 'hidden'}><label for="ev-until">Until (optional)</label><input id="ev-until" type="date" class="inp" value="${esc(r.until || '')}" ${can ? '' : 'disabled'} /></div></div>
          <div class="row rep-w" ${f === 'w' || f === 'w2' ? '' : 'hidden'} role="group" aria-label="On these days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<label class="row" style="font-size:13px;gap:3px"><input type="checkbox" class="ev-wd" value="${i}" ${wd.includes(i) ? 'checked' : ''} ${can ? '' : 'disabled'} />${WDN[i]}</label>`).join('')}</div>
          ${a && repOf(a) ? `<div class="muted" style="font-size:12px">${esc(repTxt(a))}. Changes here apply to every one.${can && S.modal.occ ? ` <button type="button" class="lnk" id="ev-skip" data-id="${a.Id}" data-day="${esc(S.modal.occ)}">Skip only ${esc(fmtDay(S.modal.occ))}</button>` : ''}</div>` : ''}`; })() : ''}
      <div class="row">${can ? `<button type="button" class="btn pri" id="ev-save" data-id="${a ? a.Id : ''}">${a ? 'Save' : 'Add'}</button>` : ''}${a ? `<button type="button" class="btn" id="ev-ics" data-id="${a.Id}">Add to my Outlook</button>` : ''}${a && can ? `<button type="button" class="btn" id="ev-del" data-id="${a.Id}">Remove</button>` : ''}</div>
    </div></div>`;
  };
  /* --- Repeating entries (meetings). One list item holds the series in its Repeat column as JSON:
     f = d (every n days), wd (weekdays), w (every n weeks on days), m (monthly on the date), mn (monthly on the nth weekday), y (yearly);
     until = last day, x = days skipped. Copies are made for the calendar after each load; they open the series. --- */
  const REP_OPTS = [['', 'Does not repeat'], ['wd', 'Every weekday (Mon to Fri)'], ['d', 'Every day'], ['w', 'Every week'], ['w2', 'Every 2 weeks'], ['m', 'Every month on this date'], ['mn', 'Every month on this weekday (like the 2nd Tuesday)'], ['y', 'Every year']];
  const repOf = (a) => { try { const r = a && a.Repeat ? JSON.parse(a.Repeat) : null; return r && r.f ? r : null; } catch (e) { return null; } };
  const repOk = () => { const own = (S.absences || []).filter(a => !a._ext && !a._occ); return !own.length || hasCol(own, 'Repeat'); };
  const WDN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const nthOf = (d) => { const x = parseDay(d), n = Math.ceil(x.getDate() / 7), last = x.getDate() + 7 > new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return { n, last }; };
  const repTxt = (a) => { const r = repOf(a); if (!r) return ''; const sd = parseDay(startOf(a)), n = Math.max(1, num(r.n) || 1), nt = nthOf(startOf(a));
    const t = r.f === 'd' ? (n > 1 ? `Every ${n} days` : 'Every day') : r.f === 'wd' ? 'Every weekday' : r.f === 'w' ? `${n > 1 ? `Every ${n} weeks` : 'Every week'} on ${(r.days && r.days.length ? r.days : [sd.getDay()]).map(i => WDN[i]).join(', ')}`
      : r.f === 'm' ? `${n > 1 ? `Every ${n} months` : 'Monthly'} on the ${sd.getDate()}${['th', 'st', 'nd', 'rd'][(sd.getDate() % 100 > 10 && sd.getDate() % 100 < 14) || sd.getDate() % 10 > 3 ? 0 : sd.getDate() % 10]}`
      : r.f === 'mn' ? `Monthly on the ${nt.n === 5 || (r.last && nt.last) ? 'last' : ['1st', '2nd', '3rd', '4th'][nt.n - 1]} ${WDN[sd.getDay()]}` : 'Every year';
    return t + (r.until ? `, until ${fmtDay(r.until)}` : ''); };
  // The days a series lands on between from and to, after its first day.
  const repDays = (a, from, to) => { const r = repOf(a); if (!r) return []; const s = startOf(a), sd = parseDay(s), n = Math.max(1, num(r.n) || 1), x = new Set(r.x || []), nt = nthOf(s);
    const end = r.until && r.until < to ? r.until : to, days = r.days && r.days.length ? r.days.map(Number) : [sd.getDay()], out = [], wk0 = parseDay(mondayOf(s));
    for (let d = from > s ? from : shiftDay(s, 1), i = 0; d <= end && i < 1500; d = shiftDay(d, 1), i++) {
      const dt = parseDay(d), wd = dt.getDay(), mo = (dt.getFullYear() - sd.getFullYear()) * 12 + dt.getMonth() - sd.getMonth(); let hit = false;
      if (r.f === 'd') hit = Math.round((dt - sd) / 864e5) % n === 0;
      else if (r.f === 'wd') hit = wd > 0 && wd < 6;
      else if (r.f === 'w') hit = days.includes(wd) && Math.round((parseDay(mondayOf(d)) - wk0) / 6048e5) % n === 0;
      else if (r.f === 'm') hit = dt.getDate() === sd.getDate() && mo % n === 0;
      else if (r.f === 'mn') { const q = nthOf(d); hit = wd === sd.getDay() && mo % n === 0 && ((nt.n === 5 || (r.last && nt.last)) ? q.last : q.n === nt.n); }
      else if (r.f === 'y') hit = dt.getDate() === sd.getDate() && dt.getMonth() === sd.getMonth();
      if (hit && d > s && !x.has(d)) out.push(d); }
    return out; };
  const repExpand = () => { const from = shiftDay(todayStr(), -62), to = shiftDay(todayStr(), 200), out = [];
    (S.absences || []).filter(a => !a._ext && !a._occ && repOf(a)).forEach(a => { const dur = Math.max(0, Math.round((parseDay(endOf(a)) - parseDay(startOf(a))) / 864e5));
      repDays(a, shiftDay(from, -dur), to).slice(0, 400).forEach(d => out.push(Object.assign({}, a, { StartDate: d, EndDate: shiftDay(d, dur), _occ: num(a.Id), _day: d }))); });
    return out; };
  const repRRule = (a) => { const r = repOf(a); if (!r) return []; const n = Math.max(1, num(r.n) || 1), sd = parseDay(startOf(a)), nt = nthOf(startOf(a)), BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const p = r.f === 'd' ? `FREQ=DAILY;INTERVAL=${n}` : r.f === 'wd' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : r.f === 'w' ? `FREQ=WEEKLY;INTERVAL=${n};BYDAY=${(r.days && r.days.length ? r.days : [sd.getDay()]).map(i => BY[i]).join(',')}`
      : r.f === 'm' ? `FREQ=MONTHLY;INTERVAL=${n};BYMONTHDAY=${sd.getDate()}` : r.f === 'mn' ? `FREQ=MONTHLY;INTERVAL=${n};BYDAY=${nt.n === 5 || (r.last && nt.last) ? -1 : nt.n}${BY[sd.getDay()]}` : 'FREQ=YEARLY';
    return [`RRULE:${p}${r.until ? ';UNTIL=' + icsDate(r.until) : ''}`, ...(r.x || []).map(d => a.StartTime ? `EXDATE:${icsDT(d, a.StartTime)}` : `EXDATE;VALUE=DATE:${icsDate(d)}`)]; };
  /* --- .ics in and out --- */
  const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const icsDate = (d) => String(d).replace(/-/g, ''), icsDT = (d, t) => `${icsDate(d)}T${String(t).replace(':', '')}00`;
  const icsFor = (list) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Echelon//Calendar//EN', ...list.flatMap(a => ['BEGIN:VEVENT', `UID:echelon-${a.Id}@${location.hostname}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    ...(a.StartTime ? [`DTSTART:${icsDT(startOf(a), a.StartTime)}`, `DTEND:${icsDT(a.StartTime && endOf(a) === startOf(a) ? startOf(a) : endOf(a), a.EndTime || hhmm(toMin(a.StartTime) + 60))}`] : [`DTSTART;VALUE=DATE:${icsDate(startOf(a))}`, `DTEND;VALUE=DATE:${icsDate(shiftDay(endOf(a), 1))}`]),
    ...repRRule(a), `SUMMARY:${icsEsc(a.Note ? a.Note : (CAL_LBL[a.Kind] || a.Kind))}`, `X-MICROSOFT-CDO-BUSYSTATUS:${isAwayKind(a.Kind) ? 'OOF' : 'BUSY'}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  const download = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type })); const x = document.createElement('a'); x.href = u; x.download = name; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
  // Reads an .ics file (Outlook: File > Save Calendar, or drag a meeting out). Expands daily and weekly repeats inside the window.
  const parseIcs = (text, from, to) => {
    const lines = String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/), out = [];
    let ev = null;
    const val = (p) => { const i = p.indexOf(':'); return i < 0 ? '' : p.slice(i + 1); };
    const when = (p) => { const v = val(p).trim(), isDate = /VALUE=DATE(?!-)/.test(p.slice(0, p.indexOf(':'))) || /^\d{8}$/.test(v);
      const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/); if (!m) return null;
      if (isDate || !m[4]) return { d: `${m[1]}-${m[2]}-${m[3]}`, t: '' };
      if (/Z$/.test(v)) { const x = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); return { d: localISO(x), t: `${pad(x.getHours())}:${pad(x.getMinutes())}` }; }
      return { d: `${m[1]}-${m[2]}-${m[3]}`, t: `${m[4]}:${m[5]}` }; };
    for (const ln of lines) {
      if (ln === 'BEGIN:VEVENT') { ev = { ex: [] }; continue; }
      if (ln === 'END:VEVENT') { if (ev && ev.s) out.push(ev); ev = null; continue; }
      if (!ev) continue;
      const key = ln.split(/[;:]/)[0].toUpperCase();
      if (key === 'DTSTART') ev.s = when(ln); else if (key === 'DTEND') ev.e = when(ln); else if (key === 'SUMMARY') ev.title = val(ln).replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
      else if (key === 'ATTENDEE') (ev.who = ev.who || []).push(val(ln).replace(/^mailto:/i, '').trim().toLowerCase()); else if (key === 'DESCRIPTION') ev.desc = val(ln).replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
      else if (key === 'UID') ev.uid = val(ln); else if (key === 'RRULE') ev.rr = val(ln); else if (key === 'EXDATE') val(ln).split(',').forEach(x => ev.ex.push(x.slice(0, 8)));
      else if (key === 'STATUS' && /CANCELLED/i.test(val(ln))) ev.cancel = true; else if (key === 'X-MICROSOFT-CDO-BUSYSTATUS') ev.busy = val(ln).toUpperCase(); else if (key === 'TRANSP' && /TRANSPARENT/i.test(val(ln))) ev.free = true;
    }
    const res = [];
    out.filter(e => !e.cancel && !e.free && e.busy !== 'FREE').forEach(e => {
      const allDay = !e.s.t, span = e.e ? Math.max(0, Math.round((parseDay(e.e.d) - parseDay(e.s.d)) / 864e5) - (allDay ? 1 : 0)) : 0;
      const push = (d) => { if (d > to || shiftDay(d, span) < from || e.ex.includes(icsDate(d))) return; res.push({ uid: `${e.uid || e.title}|${d}`, title: e.title || '', d, end: shiftDay(d, span), t1: e.s.t, t2: e.e ? e.e.t : '', oof: e.busy === 'OOF', who: e.who || [], desc: e.desc || '' }); };
      if (!e.rr) return push(e.s.d);
      const r = Object.fromEntries(e.rr.split(';').map(x => x.split('='))), every = Math.max(1, num(r.INTERVAL) || 1), until = r.UNTIL ? `${r.UNTIL.slice(0, 4)}-${r.UNTIL.slice(4, 6)}-${r.UNTIL.slice(6, 8)}` : '9999', max = num(r.COUNT) || 9999;
      const byday = (r.BYDAY || '').split(',').filter(Boolean).map(x => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(x.slice(-2)));
      let n = 0;
      for (let i = 0, d = e.s.d; i < 800 && d <= to && d <= until && n < max; i++, d = shiftDay(d, 1)) {
        const diff = Math.round((parseDay(d) - parseDay(e.s.d)) / 864e5), dow = parseDay(d).getDay();
        let hit = false;
        if (r.FREQ === 'DAILY') hit = diff % every === 0;
        else if (r.FREQ === 'WEEKLY') hit = Math.floor(Math.round((parseDay(mondayOf(d)) - parseDay(mondayOf(e.s.d))) / 864e5) / 7) % every === 0 && (byday.length ? byday.includes(dow) : dow === parseDay(e.s.d).getDay());
        else if (r.FREQ === 'MONTHLY') hit = parseDay(d).getDate() === parseDay(e.s.d).getDate() && !byday.length;
        if (hit) { n++; push(d); }
      }
    });
    return res;
  };
  /* Linked calendars: a team links a calendar, such as an org box's, by a web address that returns .ics
     (an .ics file saved in this site, or a published calendar link that allows it). Echelon reads them when it loads,
     at most every 15 minutes, and puts each appointment on the calendar of the person it is for: matched by attendee
     email, or by a last name that only one person under the team has. Read only: change them in the org box.
     Titles stay hidden (shown as Appointment) unless the team turns them on, since org box titles can hold PHI. */
  const calLinks = () => S.units.flatMap(u => (unitCfg(u.Id).cal || []).filter(c => c && c.url).map(c => Object.assign({ uid: num(u.Id) }, c)));
  const calUrl = (u) => String(u || '').trim().replace(/^webcal:/i, 'https:');
  const calFetch = async (url) => { const u = new URL(calUrl(url), location.href), r = await fetch(u.href, { credentials: u.origin === location.origin ? 'same-origin' : 'omit', cache: 'no-store' });
    if (!r.ok) throw new Error(`the link answered ${r.status}`); const t = await r.text(); if (!/BEGIN:VCALENDAR/.test(t)) throw new Error('that link is not an .ics calendar'); return t; };
  const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const calMatch = (uid, ev) => { const ids = subtreeIds(uid), ppl = S.members.filter(m => ids.includes(num(m.UnitId)));
    const byMail = ppl.filter(m => (ev.who || []).includes(String(m.Email || '').toLowerCase().trim())); if (byMail.length) return byMail;
    const words = `${ev.title || ''} ${ev.desc || ''}`, ln = (m) => lastName(m.Title).toLowerCase();
    return ppl.filter(m => ln(m).length > 2 && new RegExp(`\\b${reEsc(ln(m))}\\b`, 'i').test(words) && ppl.filter(x => ln(x) === ln(m)).length === 1); };
  const calRead = async (c) => {
    const evs = parseIcs(await calFetch(c.url), addDays(-7), addDays(60)), rows = [], miss = [];
    evs.forEach(ev => { const who = calMatch(c.uid, ev); if (!who.length) { miss.push(ev); return; }
      who.forEach(m => rows.push({ MemberId: num(m.Id), MemberName: m.Title, Kind: 'Appointment', StartDate: ev.d, EndDate: ev.end, StartTime: ev.t1 || '', EndTime: ev.t2 || '', Note: c.titles ? ev.title : '', Source: c.name || 'a linked calendar', AddedBy: c.name || 'Linked calendar', ExtId: ev.uid, _ext: true })); });
    return { rows, n: evs.length, miss };
  };
  const calLoad = async () => {
    const links = calLinks(); S.calAt = Date.now(); const out = [], st = {};
    await Promise.all(links.map(async c => { try { const r = await calRead(c); out.push(...r.rows); st[c.uid + '|' + c.url] = { n: r.n, people: r.rows.length, miss: r.miss.length }; } catch (e) { st[c.uid + '|' + c.url] = { err: (e && e.message) || String(e) }; } }));
    out.forEach((r, i) => { r.Id = -(i + 1); }); S.calExt = out; S.calSt = st;
  };
  // Called after every load: puts the linked appointments in with the rest, and reads the links again when they are stale.
  const calMerge = () => {
    S.absences = (S.absences || []).filter(a => !a._ext && !a._occ).concat(S.calExt || []); S.absences = S.absences.concat(repExpand());
    if (calLinks().length && (!S.calAt || Date.now() - S.calAt > 15 * 60000)) calLoad().then(() => { S.absences = (S.absences || []).filter(a => !a._ext).concat(S.calExt || []); S.acctD = null;
      const el = document.activeElement; if (!(el && root.contains(el) && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) && !S.modal) render(); }).catch(() => {});
    else if (!calLinks().length) S.calExt = [];
  };
  const renderOutlook = () => {
    const imp = S.modal.found;
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Outlook">
      <div class="ch"><h3>Outlook</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">Echelon cannot read your Outlook calendar directly from SharePoint. That needs an app your IT office would have to approve. These two steps cover most of it.</div>
      <h4>Bring Outlook into Echelon</h4>
      <div class="muted" style="font-size:13px">In Outlook on your computer: File, Save Calendar, pick a date range, save the .ics file. (Or drag one meeting to your desktop.) Then choose it here. Repeating meetings come in for the next 60 days.</div>
      <div class="row"><input type="file" id="ics-file" accept=".ics,text/calendar" class="inp" style="padding-top:6px;max-width:320px" /></div>
      <label class="row" style="font-size:13px"><input type="checkbox" id="ics-titles" ${S.modal.titles ? 'checked' : ''} /> Bring in meeting titles (otherwise they show as Busy). Everyone in Echelon can read titles.</label>
      ${imp ? `<div class="focus" style="font-size:13px">Found ${imp.length} event${imp.length === 1 ? '' : 's'} between today and ${esc(fmtDay(addDays(60)))}.${imp.filter(x => x.dup).length ? ` ${imp.filter(x => x.dup).length} are already here and will be skipped.` : ''}</div><div><button type="button" class="btn pri" id="ics-go" ${imp.some(x => !x.dup) ? '' : 'disabled'}>Add ${imp.filter(x => !x.dup).length} to my calendar</button></div>` : ''}
      <h4>Put Echelon entries in Outlook</h4>
      <div class="muted" style="font-size:13px">Downloads your next 90 days as an .ics file. Open it and Outlook adds the entries. Leave you put in Echelon shows as Out of office.</div>
      <div><button type="button" class="btn" id="ics-out">Download my calendar (.ics)</button></div>
    </div></div>`;
  };
  // "My day" widget on the queue.
  const myDayWidget = () => {
    if (S.missingLists.has(L.absences)) return '';
    const d = S.qDay || todayStr(), ev = evsFor(S.me.Id, d), due = dueOn(S.me, d), up = S.absences.filter(a => num(a.MemberId) === num(S.me.Id) && startOf(a) > d && startOf(a) <= shiftDay(d, 14)).sort(byStart).slice(0, 3);
    const name = d === todayStr() ? 'Today' : d === addDays(1) ? 'Tomorrow' : parseDay(d).toLocaleDateString(undefined, { weekday: 'long' });
    return `<section class="wdg myday"><header><span class="wk">My calendar</span><div class="wtools vis"><button type="button" class="wt" data-qday="-1" aria-label="Previous day">‹</button><button type="button" class="wt" data-qday="0">Today</button><button type="button" class="wt" data-qday="1" aria-label="Next day">›</button></div></header>
      <h4 class="wt-title">${esc(name)} <span class="muted" style="font-weight:500">${esc(parseDay(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</span></h4>
      <div class="wb">${ev.map(a => `<button type="button" class="md-it ev-${evK(a.Kind)}" data-ev="${a.Id}" data-evday="${a._day || ''}"><span>${a.StartTime ? esc(time12(a.StartTime)) : 'All day'}</span><b>${esc(evLabel(a, true))}</b></button>`).join('')}
        ${due.map(t => `<button type="button" class="md-it due" data-act="openModal" data-id="${t.Id}"><span>Due</span><b>${esc(t.Title)}</b></button>`).join('')}
        ${!ev.length && !due.length ? '<div class="muted">Nothing on the calendar.</div>' : ''}
        ${up.length ? `<div class="wsub" style="margin-top:6px">Coming up</div>${up.map(a => `<button type="button" class="md-it up" data-ev="${a.Id}" data-evday="${a._day || ''}"><span>${esc(parseDay(startOf(a)).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</span><b>${esc(evLabel(a, true))}</b></button>`).join('')}` : ''}
        <div class="row" style="margin-top:6px"><button type="button" class="btn sm" data-act="evNew">Add</button><button type="button" class="btn sm" data-act="goto" data-view="schedule">Open calendar</button></div></div></section>`;
  };

