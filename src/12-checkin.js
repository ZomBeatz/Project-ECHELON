  /* ===== Workload check-in (test feature, Ech_CheckIns) =====
     Admins turn it on under Admin > Settings (Ech_Settings.Config "checkin"). It is off until then and changes nothing else:
     points and the Workload percents stay as they are.
     Once a week each person taps Good, Busy or Too much. Echelon saves that answer with what it counted for the week:
     tasks finished that week plus tasks still open that were due by its end (the plate), and the days they were here.
     After 3 answers it learns their usual load: the plate of a week they called Good, scaled to a full week.
     Leads then see Busy or Too much when this week's plate passes it. Before that, and always for anyone clearly
     overloaded (2 or more overdue, or more due than they have days to do it), plain counts decide. */
  const CK_FEEL = [['Good', 'About right, or I had room'], ['Busy', 'Full, but I kept up'], ['Too much', 'More than I could get done']];
  const CK_MIN = 3; // answers needed before Echelon goes by someone's usual load
  const ckOn = () => !!orgCfg().checkin && !S.missingLists.has(L.checkins);
  const ckRows = (mid) => (S.checkins || []).filter(r => num(r.MemberId) === num(mid)).sort((a, b) => String(b.Week || '').localeCompare(String(a.Week || '')) || num(b.Id) - num(a.Id));
  const ckOf = (mid, wk) => ckRows(mid).find(r => String(r.Week || '').slice(0, 10) === wk);
  // The days of a week (Monday to Sunday) that person was due at work and not away for the whole day.
  const ckDays = (m, wk, from) => { let here = 0, work = 0; for (let i = 0; i < 7; i++) { const d = shiftDay(wk, i); if (!isWorkDay(num(m.UnitId), d)) continue; work++; if (from && d < from) continue; if (!absOn(m.Id, d).some(fullDay)) here++; } return { here, work }; };
  // What Echelon counts for a person's week: finished that week, still open and due by its end (overdue included), and days here.
  const ckPlate = (m, wk) => { const end = shiftDay(wk, 6), mine = S.tasks.filter(t => num(t.OwnerMemberId) === num(m.Id) && t.Kind !== 'Personal' && !notWork(t) && !childrenOf(t.Id).length);
    const done = mine.filter(t => t.Status === 'Done' && localDay(t.CompletedAt || '') >= wk && localDay(t.CompletedAt || '') <= end).length;
    const open = mine.filter(t => isOpen(t.Status) && t.DueDate && String(t.DueDate).slice(0, 10) <= end), over = open.filter(t => String(t.DueDate).slice(0, 10) < todayStr()).length;
    const dy = ckDays(m, wk); return { done, due: open.length, over, plate: done + open.length, here: dy.here, work: dy.work }; };
  const ckFull = (plate, here, work) => here > 0 ? plate / here * Math.max(1, work || 5) : null; // the same pace over a full work week
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
  // Their usual load from past answers: what a Good week held. With no Good week yet, a little under their Busy weeks.
  const ckUsual = (m, wk) => { const past = ckRows(m.Id).filter(r => String(r.Week || '').slice(0, 10) < wk && num(r.DaysHere) > 0).slice(0, 12);
    if (past.length < CK_MIN) return { n: past.length };
    const pace = (r) => ckFull(num(r.Plate), num(r.DaysHere), num(r.WorkDays) || 5), good = past.filter(r => r.Feel === 'Good').map(pace), hard = past.filter(r => r.Feel !== 'Good').map(pace);
    const usual = good.length ? median(good) : Math.max(1, Math.min(...hard) * 0.75), much = median(past.filter(r => r.Feel === 'Too much').map(pace));
    return { n: past.length, usual: Math.max(1, Math.round(usual * 10) / 10), much }; };
  /* Where someone stands this week: their answer, the plate so far, their usual load and the flag a lead sees.
     Plain counts first: 2 or more overdue, more open work due this week than twice the days they have left, or work due
     while they are away the rest of the week is Too much, whatever they tapped. */
  const ckStand = (m) => { const wk = mondayOf(todayStr()), p = ckPlate(m, wk), left = ckDays(m, wk, todayStr()).here, u = ckUsual(m, wk);
    const said = ckOf(m.Id, wk) || ckOf(m.Id, shiftDay(wk, -7));
    const clear = p.over >= 2 || (left > 0 ? p.due > left * 2 : p.due > 0);
    let flag = clear ? 'Too much' : p.due <= 1 && !p.over ? 'Has room' : 'Busy', why = clear ? (p.over >= 2 ? `${p.over} overdue` : left ? `${p.due} due, ${left} ${left === 1 ? 'day' : 'days'} left` : `${p.due} due, away the rest of the week`) : '';
    const pace = ckFull(p.plate, p.here, p.work);
    if (!clear && u.usual && pace !== null) { const r = pace / u.usual; flag = (u.much && pace >= u.much) || r > 1.5 ? 'Too much' : r > 1.15 ? 'Busy' : 'Has room'; why = `about ${Math.round(pace)} this week, usual ${u.usual}`; }
    return { m, wk, p, left, u, said, flag, why }; };
  const ckChip = (f) => `<span class="chip ${f === 'Too much' ? 't-red' : f === 'Busy' ? 't-amb' : 't-grn'}">${esc(f)}</span>`;
  const ckTest = '<span class="chip" title="A test feature an admin turned on">Test</span>';

  // My dashboard: from Thursday on, ask about this week; Monday to Wednesday, ask about last week if it has no answer yet.
  const ckWeekToAsk = () => { const wk = mondayOf(todayStr()), dow = parseDay(todayStr()).getDay();
    if ([4, 5, 6, 0].includes(dow) && !ckOf(S.me.Id, wk)) return wk;
    if ([1, 2, 3].includes(dow) && !ckOf(S.me.Id, shiftDay(wk, -7))) return shiftDay(wk, -7);
    return ''; };
  const ckCard = () => { if (!ckOn() || !S.me || !num(S.me.Id) || testPerson()) return ''; const wk = ckWeekToAsk(); if (!wk) return '';
    try { if (localStorage.getItem('ech-ck-later') === todayStr()) return ''; } catch (e) {}
    const p = ckPlate(S.me, wk), last = wk !== mondayOf(todayStr());
    return `<div class="card" id="ck-card"><div class="ch"><h3>How was your workload ${last ? 'last week' : 'this week'}?</h3>${ckTest}</div>
      <div class="muted" style="font-size:13px">Echelon counted ${p.plate} ${p.plate === 1 ? 'task' : 'tasks'} finished or due ${last ? 'last week' : 'this week'}, and you were here ${p.here} of ${p.work} work days. Your supervisors see your answer. After a few weeks, Echelon learns what a normal week is for you.</div>
      <div class="row ck-btns">${CK_FEEL.map(([k, d]) => `<button type="button" class="btn" data-ckfeel="${esc(k)}" data-wk="${wk}" title="${esc(d)}"><b>${esc(k)}</b><span class="muted" style="display:block;font-size:12px;font-weight:400">${esc(d)}</span></button>`).join('')}
        <button type="button" class="btn sm" id="ck-later">Ask me tomorrow</button></div></div>`; };
  const ckSave = async (feel, wk) => { const m = S.me, p = ckPlate(m, wk), prev = ckOf(m.Id, wk);
    const body = { Feel: feel, Plate: p.plate, Done: p.done, Due: p.due, Overdue: p.over, DaysHere: p.here, WorkDays: p.work, CreatedAt: new Date().toISOString() };
    if (prev) await spUpdate(L.checkins, prev.Id, body);
    else await spCreate(L.checkins, Object.assign({ Title: `${m.Title}: week of ${wk}`.slice(0, 250), MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Week: wk }, body)); };

  // Workload page and Your people: where each person stands, for leads.
  const ckLeadCard = (people) => { if (!ckOn() || !people.length) return '';
    const rows = people.map(ckStand).sort((a, b) => ['Too much', 'Busy', 'Has room'].indexOf(a.flag) - ['Too much', 'Busy', 'Has room'].indexOf(b.flag) || String(a.m.Title).localeCompare(b.m.Title));
    const saidTxt = (s) => s.said ? `${esc(s.said.Feel)}${String(s.said.Week).slice(0, 10) !== s.wk ? ' <span class="muted">(last week)</span>' : ''}` : '<span class="muted">No answer yet</span>';
    return `<div class="card" id="ck-lead"><div class="ch"><h3>Workload check-in</h3>${ckTest}</div>
      <div class="muted" style="font-size:13px">What each person said, what Echelon counted this week (finished plus still due, overdue included), and their usual week once they have answered ${CK_MIN} times. Anyone with 2 or more overdue, or more due than days left to do it, shows Too much whatever they said.</div>
      <div class="scroll"><table><thead><tr><th>Person</th><th>Said</th><th>This week</th><th>Usual week</th><th>Echelon says</th></tr></thead><tbody>
      ${rows.map(s => `<tr><td><b>${esc(s.m.Title)}</b><div class="muted" style="font-size:12px">${esc(s.m.TeamName || '')}</div></td><td>${saidTxt(s)}</td>
        <td>${s.p.plate} ${s.p.plate === 1 ? 'task' : 'tasks'}${s.p.over ? `, ${s.p.over} overdue` : ''}<div class="muted" style="font-size:12px">here ${s.p.here} of ${s.p.work} days</div></td>
        <td>${s.u.usual ? `about ${s.u.usual} ${s.u.usual === 1 ? 'task' : 'tasks'}` : `<span class="muted">Learning, ${s.u.n} of ${CK_MIN} answers</span>`}</td>
        <td>${ckChip(s.flag)}${s.why ? `<div class="muted" style="font-size:12px">${esc(s.why)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`; };
  const ckLeadLine = (people) => { if (!ckOn()) return ''; const hot = people.map(ckStand).filter(s => s.flag === 'Too much' || (s.said && s.said.Feel === 'Too much' && String(s.said.Week).slice(0, 10) === s.wk));
    return hot.length ? `<div class="focus" id="ck-hot" style="margin:8px 0"><span>${ckTest} Workload check-in: ${hot.slice(0, 4).map(s => `${esc(s.m.Title)} (${s.said && s.said.Feel === 'Too much' && String(s.said.Week).slice(0, 10) === s.wk ? 'says Too much' : 'looks like Too much'})`).join(', ')}${hot.length > 4 ? ` and ${hot.length - 4} more` : ''}.</span><button type="button" class="btn sm" data-act="wlAll">See workload</button></div>` : ''; };

  // Admin > Settings: the switch.
  const ckAdmCard = () => { const has = !S.missingLists.has(L.checkins), on = !!orgCfg().checkin;
    return `<div class="card" id="ckadm-card"><div class="ch"><h3>Workload check-in ${ckTest}</h3>${onChip(on)}</div>
      <div class="muted">Once a week everyone taps Good, Busy or Too much about their workload. Echelon saves it with what it counted, learns each person's usual week after ${CK_MIN} answers, and shows leads who is Busy or Too much on Workload and their dashboard. Points and Workload percents stay as they are. Answers are kept in Ech_CheckIns.</div>
      ${!has ? `<div class="focus" style="font-size:13px">The Ech_CheckIns list is not on this site yet. Open the list checker and press Add what's missing, then come back here.</div>` : ''}
      ${orgCfgOk() ? `<div class="row"><button type="button" class="btn ${on ? '' : 'pri'}" id="ckadm-tog" ${has || on ? '' : 'disabled'}>${on ? 'Turn the check-in off' : 'Turn the check-in on'}</button><span class="muted">${on ? 'On for everyone on this site.' : 'Off. Nobody sees it until you turn it on.'}</span></div>` : ''}</div>`; };
