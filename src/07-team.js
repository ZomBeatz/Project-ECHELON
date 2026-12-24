  /* ===================== Chain of command ===================== */
  // Who holds a position right now: Temp Fill, then Acting, then Primary.
  const holderOf = (seatId) => {
    const here = activeAssignments().filter(a => num(a.PositionId) === num(seatId));
    const pick = here.find(a => a.AssignType === 'Temp Fill') || here.find(a => a.AssignType === 'Acting') || here.find(a => a.AssignType === 'Primary');
    return pick ? S.members.find(m => num(m.Id) === num(pick.MemberId)) || null : null;
  };
  const unitLead = (uid) => { for (const p of leadSeats(uid).filter(x => !isTL(x))) { const h = holderOf(p.Id); if (h) return h; } return null; };
  // Next in chain: people in the teams you lead (not their other leads), plus the lead of each team directly under them.
  const nextTier = (m) => {
    m = m || S.me;
    const led = leadUnitsOf(m, num(m.Id) === num(S.me.Id) ? S.hat : 'all'), out = new Map();
    const add = (x, via, team) => { if (x && num(x.Id) !== num(m.Id) && !out.has(num(x.Id))) out.set(num(x.Id), { m: x, via, team: team || null }); };
    led.forEach(uid => {
      kidUnits(uid).forEach(k => { const l = unitLead(k.Id); if (l) add(l, k.Title, k); else S.members.filter(x => num(x.UnitId) === num(k.Id)).forEach(x => add(x, k.Title, k)); });
      S.members.filter(x => num(x.UnitId) === num(uid) && !leadUnitsOf(x).includes(num(uid))).forEach(x => add(x, unitTitle(uid)));
    });
    return [...out.values()].sort((a, b) => byRank(a.m, b.m));
  };
  // How far down a lead looks. "My level" (default): my own team and the leads of the teams right under me,
  // plus anything I handed out. "Everyone below": the whole area.
  const deep = () => ui.depth === 'all';
  const careBelow = () => deep() ? everyoneBelow() : nextTier().map(x => x.m);
  const depthSeg = () => everyoneBelow().length > nextTier().length ? `<div class="seg" role="group" aria-label="How far down to look"><button type="button" data-depth="mine" aria-selected="${!deep()}" title="Your team and the leads right under you">My level</button><button type="button" data-depth="all" aria-selected="${deep()}" title="Every team under you">Everyone below</button></div>` : '';
  const teamsUnder = (m) => { m = m || S.me; const out = []; leadUnitsOf(m, num(m.Id) === num(S.me.Id) ? S.hat : 'all').forEach(uid => kidUnits(uid).forEach(k => { if (!out.some(x => num(x.Id) === num(k.Id))) out.push(k); })); return out; };
  const everyoneBelow = (m) => { m = m || S.me; const a = areaOf(m, num(m.Id) === num(S.me.Id) ? S.hat : 'all'); return S.members.filter(x => num(x.Id) !== num(m.Id) && a.has(num(x.UnitId))).sort(byRank); };
  // People over 110% anywhere under me, whatever "My level" shows, so overload is never hidden by the view.
  const overBelow = (wl) => { if (!isLead()) return []; const ids = new Set(everyoneBelow().map(m => num(m.Id))); return (wl || workload()).people.filter(p => ids.has(num(p.m.Id)) && p.util > 110).sort((a, b) => b.util - a.util); };
  const overChip = (T) => T.over ? ` <span class="chip t-red" title="People over 110%">${T.over} overloaded</span>` : '';
  const overLine = (list) => `${list.length} ${list.length === 1 ? 'person is' : 'people are'} overloaded: ${list.slice(0, 4).map(p => `${esc(p.m.Title)} (${p.util}%)`).join(', ')}${list.length > 4 ? ` and ${list.length - 4} more` : ''}.`;
  const openOwned = (m) => S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && num(t.OwnerMemberId) === num(m.Id) && !num(t.AssignedSeatId));
  const byPriority = (a, b) => (num(a.PriorityRank) || 9999) - (num(b.PriorityRank) || 9999) || scoreItem(b) - scoreItem(a);
  const rankChip = (t) => num(t.PriorityRank) ? `<span class="chip t-pri" title="${t.RankedBy ? 'Set by ' + esc(t.RankedBy) : ''}">Priority ${num(t.PriorityRank)}</span>` : '';
  const personOpts = (list, sel) => list.map(x => { const m = x.m || x; return `<option value="${m.Id}" ${num(m.Id) === num(sel) ? 'selected' : ''}>${esc(m.Title)}${x.via ? ` (${esc(x.via)})` : m.TeamName ? ` (${esc(m.TeamName)})` : ''}</option>`; }).join('');

  /* ===================== Delegation ===================== */
  const canDelegate = (t) => !!t && isOpen(t.Status) && !['Personal', 'RFI', 'Mass'].includes(t.Kind) && isLead() && (num(t.OwnerMemberId) === num(S.me.Id) || mySeatIds().has(num(t.AssignedSeatId)) || inScope(t.TeamName));
  const dlgCols = () => hasCol(S.tasks, 'DelegatedById') ? { DelegatedById: num(S.me.Id), DelegatedByName: S.me.Title } : {};
  const fromOf = (t) => t.DelegatedByName || (num(t.ParentTaskId) ? ((taskById(t.ParentTaskId) || {}).OwnerName || '') : '');
  const makeChild = async (p, o) => {
    const m = o.m;
    const st = await spCreate(L.tasks, Object.assign({
      Title: (o.title || p.Title).slice(0, 250), Kind: 'Task', Lane: o.lane || p.Lane, Priority: o.prio || p.Priority, Status: 'Open',
      DueDate: o.due || String(p.DueDate || '').slice(0, 10), Effort: num(o.eff) || effortOf(p), ParentTaskId: num(p.Id),
      OwnerMemberId: num(m.Id), OwnerName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', AssignedSeatId: 0,
      Details: o.details !== undefined ? o.details : (p.Details || ''), IsCUI: !!p.IsCUI, CompletedAt: ''
    }, dlgCols()));
    if (st && st.Id) await logUpdate(st.Id, 'Delegated', `by ${asWho()}, from "${p.Title}"`);
    return st;
  };
  const passDown = async (p, m, note, due) => {
    await spUpdate(L.tasks, p.Id, Object.assign({ OwnerMemberId: num(m.Id), OwnerName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', AssignedSeatId: 0 }, due ? { DueDate: due } : {}, note ? { Details: withNote(p, note) } : {}, dlgCols()));
    await logUpdate(p.Id, 'Delegated', `${asWho()} passed it to ${m.Title}${note ? ': ' + note : ''}`);
  };
  /* Opened: the first time the person a task was given to opens it, a short "Opened" note goes on the task, so whoever gave it knows it landed. */
  const OPENED = 'Opened', GIVE_RX = /^(Created|Delegated|Reassigned)$/;
  const ownsTask = (t) => !!t && (num(t.AssignedSeatId) ? mySeatIds().has(num(t.AssignedSeatId)) : num(t.OwnerMemberId) === num(S.me && S.me.Id));
  const upAt = (u) => String(u.CreatedAt || u.Created || '');
  // The newest "gave it to you" note on the task, when someone other than the owner wrote it.
  const givenNote = (t) => { if (!t) return null; const own = String(t.OwnerName || ''); const g = updsOf(num(t.Id)).filter(u => GIVE_RX.test(u.Title || '') && String(u.AuthorName || '') !== own && !String(u.AuthorName || '').startsWith(own + ' (')).sort((a, b) => upAt(a).localeCompare(upAt(b))).pop();
    return g || null; };
  const openedNote = (t) => { const g = givenNote(t); if (!g) return null; return updsOf(num(t.Id)).filter(u => u.Title === OPENED && upAt(u) >= upAt(g)).sort((a, b) => upAt(a).localeCompare(upAt(b)))[0] || null; };
  const markOpened = (t) => { if (!t || !S.me || !ownsTask(t) || !isOpen(t.Status)) return; const g = givenNote(t); if (!g || byMe(g.AuthorName) || openedNote(t)) return;
    const u = { Title: OPENED, TaskId: num(t.Id), AuthorName: asWho(), Note: '', CreatedAt: new Date().toISOString() };
    S.updates = (S.updates || []).concat([Object.assign({ Id: 0 }, u)]);
    spCreate(L.updates, u).catch(() => {}); };
  // For whoever gave it: "Opened" with when, or "Not opened yet" while it sits untouched.
  const seenTxt = (t) => { if (!t || ownsTask(t) || !givenNote(t)) return ''; const o = openedNote(t); return o ? `Opened ${agoTxt(upAt(o))}` : t.Status === 'Open' ? 'Not opened yet' : ''; };
  const seenChip = (t) => { const x = seenTxt(t); return x ? `<span class="chip seen ${x === 'Not opened yet' ? 't-amb' : ''}" title="${x === 'Not opened yet' ? 'They have not opened it in Echelon yet' : 'When they first opened it'}">${esc(x)}</span>` : ''; };
  const withNote = (p, note) => note ? `${note}\n\n${p.Details || ''}`.trim() : (p.Details || '');

  /* Saved hand-downs (unit setting "handTpl"): the lines, who gets them, and an optional repeat. The lead who saved one sees it here and on their dashboard when it is due again. */
  const HAND_EVERY = [['', 'Just save it'], ['week', 'Every week'], ['month', 'Every month'], ['quarter', 'Every 3 months'], ['year', 'Every year']];
  const handNext = (d, ev) => { const x = parseDay(d); if (ev === 'week') x.setDate(x.getDate() + 7); else if (ev === 'month') x.setMonth(x.getMonth() + 1); else if (ev === 'quarter') x.setMonth(x.getMonth() + 3); else if (ev === 'year') x.setFullYear(x.getFullYear() + 1); else return ''; return localISO(x); };
  const handTpls = () => S.me ? (unitCfg(S.me.UnitId).handTpl || []).filter(t => num(t.by) === num(S.me.Id)) : [];
  const handDueCard = () => { const l = handTpls().filter(t => t.every && t.next && t.next <= todayStr()); if (!l.length || !isLead()) return '';
    return `<div class="card" id="hand-due"><h3>Ready to hand out again</h3>${l.map(t => `<div class="ch" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><b>${esc(t.name)}</b> <span class="muted">${esc((HAND_EVERY.find(([k]) => k === t.every) || ['', ''])[1].toLowerCase())}${t.last ? `, last sent ${esc(fmtDay(t.last))}` : ''}</span></span>
      <span class="row"><button type="button" class="btn sm pri" data-handrun="${esc(t.id)}">Send now</button><button type="button" class="btn sm" data-handrun="${esc(t.id)}" data-skip="1">Skip this time</button></span></div>`).join('')}</div>`; };
  const renderDlgModal = () => {
    const t = taskById(S.modal.id); if (!t) return '';
    const mode = S.modal.mode || 'simple', tier = nextTier(), teams = teamsUnder(), below = everyoneBelow();
    const wl = workload(), lightest = tier.filter(x => !awayFull(x.m.Id)).sort((a, b) => ((wl.people.find(x => num(x.m.Id) === num(a.m.Id)) || {}).util || 0) - ((wl.people.find(x => num(x.m.Id) === num(b.m.Id)) || {}).util || 0))[0];
    const pdue = String(t.DueDate || '').slice(0, 10), due = pdue && daysTo(pdue) > 1 ? prevWorkDay(num(S.me.UnitId), pdue) : pdue, ch = S.modal.choice || (teams.length ? 'teams' : 'each');
    const load = (m) => esc(loadLabel(wl, m.Id));
    const lines = S.modal.lines || [''], who = ch === 'all' ? 'each' : ch === 'steps' ? 'teams' : ch;
    const segB = (k, l) => `<button type="button" data-act="dlgChoice" data-c="${k}" aria-selected="${who === k}">${l}</button>`;
    const teamRows = teams.map(k => { const l = unitLead(k.Id), ppl = S.members.filter(x => subtreeIds(k.Id).includes(num(x.UnitId))).sort(byRank); return `<label class="dlg-t dlg-trow" data-uid="${k.Id}"><input type="checkbox" class="dlg-tk" ${ppl.length && (!S.modal.tplTeams || S.modal.tplTeams.includes(num(k.Id))) ? 'checked' : ppl.length ? '' : 'disabled'} aria-label="Include ${esc(k.Title)}" /><b>${esc(k.Title)}</b><span class="muted">${ppl.length} ${ppl.length === 1 ? 'person' : 'people'}${kidUnits(k.Id).length ? `, includes ${esc(kidUnits(k.Id).map(x => x.Title).join(', '))}` : ''}</span>
      <span class="row" style="gap:4px;margin-left:auto"><span class="muted" style="font-size:12px">goes to</span><select class="sel dlg-tw" style="width:auto" aria-label="Who gets it for ${esc(k.Title)}">${ppl.map(x => `<option value="${x.Id}" ${l && num(l.Id) === num(x.Id) ? 'selected' : ''}>${esc(x.Title)}${l && num(l.Id) === num(x.Id) ? ' (supervisor)' : ''}</option>`).join('') || '<option value="">(nobody on this team)</option>'}</select></span></label>`; }).join('');
    const tpls = handTpls();
    const simple = `
      ${tpls.length ? `<div class="row" style="gap:8px"><label for="dlg-use" class="muted" style="font-size:13px">Reuse one you saved</label><select id="dlg-use" class="sel" style="width:auto"><option value="">Pick one</option>${tpls.map(x => `<option value="${esc(x.id)}" ${S.modal.tplName === x.name ? 'selected' : ''}>${esc(x.name)}${x.every ? ` (${esc(HAND_EVERY.find(([k]) => k === x.every)[1].toLowerCase())})` : ''}</option>`).join('')}</select>${(() => { const x = tpls.find(y => y.name === S.modal.tplName); return x ? `<button type="button" class="btn sm" data-handdel="${esc(x.id)}">Delete it</button>` : ''; })()}</div>` : ''}
      <div class="dlg-step"><div class="dlg-sh"><span class="dlg-n">1</span> Who gets it</div>
        <div class="seg">${teams.length ? segB('teams', 'Teams') : ''}${segB('each', 'People')}${segB('pass', 'One person')}</div>
        ${who === 'teams' ? `<div class="muted" style="font-size:12.5px">Each team's supervisor gets it for their team and can pass it on to their people.</div><div class="dlg-tlist">${teamRows}</div>` : ''}
        ${who === 'each' ? `<div class="muted" style="font-size:12.5px">Tick who gets it. Each person gets their own copy. The number beside each name is how loaded they are.</div><div class="row" style="flex-wrap:wrap">${tier.map(x => `<label class="opt"><input type="checkbox" class="dlg-p" value="${x.m.Id}" ${S.modal.tplPeople && S.modal.tplPeople.includes(num(x.m.Id)) ? 'checked' : ''} /> ${esc(x.m.Title)}<span class="muted" style="font-size:12px">${load(x.m)}</span></label>`).join('')}<button type="button" class="btn sm" id="dlg-pall">Tick everyone</button></div>
          ${below.length > tier.length ? `<label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="dlg-deep" ${ch === 'all' ? 'checked' : ''} /> Everyone on all my teams instead (${below.length} people, every level)</label>` : ''}` : ''}
        ${who === 'pass' ? `<div class="muted" style="font-size:12.5px">The whole task becomes theirs. You still see how it is going.</div><select id="dlg-who" class="sel">${tier.map(x => `<option value="${x.m.Id}" ${lightest && num(lightest.m.Id) === num(x.m.Id) ? 'selected' : ''}>${esc(x.m.Title)} (${esc(x.via)})${load(x.m)}${awayNow(x.m.Id) ? ', ' + esc(awayLabel(awayNow(x.m.Id))) : ''}</option>`).join('')}</select>` : ''}</div>
      ${who !== 'pass' ? `<div class="dlg-step"><div class="dlg-sh"><span class="dlg-n">2</span> What needs to get done</div>
        <div class="muted" style="font-size:12.5px">Each line is its own task for every ${who === 'teams' ? 'team' : 'person'} you picked. Leave it blank to send "${esc(t.Title)}"${who === 'teams' ? ' with the team name added' : ''}.</div>
        <div id="dlg-lines">${lines.map((x, i) => `<div class="row dlg-lrow"><input class="inp dlg-line" maxlength="250" value="${esc(x)}" aria-label="Task ${i + 1}" placeholder="${i ? 'Another task' : `${esc(t.Title)} (leave blank to send this)`}" />${lines.length > 1 ? `<button type="button" class="btn sm" data-act="dlgLineX" data-i="${i}" aria-label="Remove task ${i + 1}">Remove</button>` : ''}</div>`).join('')}</div>
        <button type="button" class="btn sm" data-act="dlgLine">+ Add another task</button></div>` : ''}
      <div class="dlg-step"><div class="dlg-sh"><span class="dlg-n">${who === 'pass' ? 2 : 3}</span> When</div><div class="fg">
        <div class="f"><label for="dlg-due">Due back to you</label><input id="dlg-due" type="date" class="inp" value="${esc(due)}" ${due ? `max="${esc(due)}"` : ''} /></div>
        <div class="f"><label for="dlg-note">Note to them (optional)</label><input id="dlg-note" class="inp" maxlength="500" placeholder="Intent, what good looks like, who to call" /></div></div></div>
      ${who !== 'pass' ? `<details class="dlg-save"${S.modal.tplName ? ' open' : ''}><summary>Save this for next time</summary><div class="fg"><div class="f"><label for="dlg-tpl">Name</label><input id="dlg-tpl" class="inp" maxlength="80" placeholder="e.g. Monthly CBT push" value="${esc(S.modal.tplName || '')}" /></div>
        <div class="f"><label for="dlg-every">Repeat</label><select id="dlg-every" class="sel">${HAND_EVERY.map(([k, l]) => `<option value="${k}" ${(S.modal.tplEvery || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
        <div class="muted" style="font-size:12px">With a repeat, it shows on your dashboard when it is due again, and one press sends it to the same teams or people.</div></details>` : ''}
      <div class="row"><button type="button" class="btn pri" id="dlg-go" data-id="${t.Id}">Hand it out</button><span class="muted">Your task stays on your dashboard and shows their progress. Different pieces for different people? Use Advanced.</span></div>`;
    const advanced = `
      <div class="muted">Build exactly what goes to whom. Add rows with the buttons, then change any title, person, points, priority, due date or note.</div>
      <div class="row"><button type="button" class="btn sm" data-dla="tier">+ Each person next in chain (${tier.length})</button>${teams.length ? `<button type="button" class="btn sm" data-dla="teams">+ Each team lead (${teams.length})</button>` : ''}${below.length > tier.length ? `<button type="button" class="btn sm" data-dla="all">+ Everyone under me (${below.length})</button>` : ''}<button type="button" class="btn sm" data-dla="blank">+ Blank row</button><button type="button" class="btn sm" data-dla="clear">Clear</button></div>
      <div class="scroll"><table><thead><tr><th>Task</th><th>Who</th><th>Pts</th><th>Priority</th><th>Due</th><th></th></tr></thead><tbody id="dla-rows"></tbody></table></div>
      <div class="f"><label for="dla-note">Note added to every task (optional)</label><input id="dla-note" class="inp" maxlength="500" /></div>
      <label class="row" style="font-size:13px"><input type="checkbox" id="dla-pass" /> Hand my task over too: if there is exactly one row, give that person my task instead of making a copy</label>
      <div class="row"><button type="button" class="btn pri" id="dla-go" data-id="${t.Id}">Hand it out</button><span class="muted" id="dla-count"></span></div>`;
    return `<div class="veil" id="ech-veil"><div class="modal wide" role="dialog" aria-label="Hand out">
      <div class="ch"><h3>Hand out: ${esc(t.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="row">${chipFor(Object.assign({ _type: 'task', id: t.Id }, t))}${fromOf(t) ? `<span class="muted">From ${esc(fromOf(t))}</span>` : ''}</div>
      ${!tier.length ? '<div class="focus">You have nobody under you yet. Set yourself as a team lead on the Org chart tab.</div>' : ''}
      <div class="seg"><button type="button" data-act="dlgMode" data-mode="simple" aria-selected="${mode === 'simple'}">Simple</button><button type="button" data-act="dlgMode" data-mode="adv" aria-selected="${mode === 'adv'}">Advanced</button></div>
      ${mode === 'simple' ? simple : advanced}
    </div></div>`;
  };
  const dlaRow = (t, o) => {
    const due = String(t.DueDate || '').slice(0, 10), people = everyoneBelow().concat([S.me]);
    const groups = {}; people.forEach(m => { (groups[m.TeamName || 'No team'] = groups[m.TeamName || 'No team'] || []).push(m); });
    return `<tr class="dla-row">
      <td><input class="inp dla-t" maxlength="250" value="${esc(o.title || t.Title)}" aria-label="Task" /><input class="inp dla-d" style="margin-top:4px;height:30px;font-size:12px" placeholder="Note for this person (optional)" aria-label="Note" /></td>
      <td><select class="sel dla-w" aria-label="Who">${Object.keys(groups).sort().map(g => `<optgroup label="${esc(g)}">${groups[g].sort(byRank).map(m => `<option value="${m.Id}" ${num(m.Id) === num(o.who) ? 'selected' : ''}>${esc(m.Title)}${num(m.Id) === num(S.me.Id) ? ' (me)' : ''}</option>`).join('')}</optgroup>`).join('')}</select></td>
      <td><select class="sel dla-e" style="width:auto" aria-label="Points">${EFFORTS.map(e => `<option ${e === (o.eff || effortOf(t)) ? 'selected' : ''}>${e}</option>`).join('')}</select></td>
      <td><select class="sel dla-p" style="width:auto" aria-label="Priority">${PRIOS.map(p => `<option ${p === (o.prio || t.Priority || 'Normal') ? 'selected' : ''}>${p}</option>`).join('')}</select></td>
      <td><input type="date" class="inp dla-u" style="width:auto" value="${esc(due)}" ${due ? `max="${esc(due)}"` : ''} aria-label="Due" /></td>
      <td><button type="button" class="btn sm dla-x" aria-label="Remove row">✕</button></td></tr>`;
  };

  /* ===================== Delegate tab ===================== */
  /* ===================== Team tasks (was Delegate) =====================
     One page for a lead: what came down to you, who is doing what, what you handed out, what got done. */
  const doneOn = (t) => localDay(t.CompletedAt || '');
  const isLate = (t) => isOpen(t.Status) && daysLeft(t.DueDate) !== null && daysLeft(t.DueDate) < 0;
  const stOf = (t) => t.Status === 'Done' ? 'done' : t.Status === 'Blocked' ? 'blocked' : isLate(t) ? 'late' : t.Status === 'In Progress' ? 'doing' : 'todo';
  const ST_LBL = { done: 'Done', doing: 'Doing', todo: 'To do', blocked: 'Blocked', late: 'Overdue' };
  const dot = (t) => `<i class="sd sd-${stOf(t)}" title="${ST_LBL[stOf(t)]}"></i>`;
  const ownerMember = (t) => num(t.AssignedSeatId) ? holderOf(t.AssignedSeatId) : S.members.find(m => num(m.Id) === num(t.OwnerMemberId));
  const workOf = (m) => S.tasks.filter(t => t.Kind !== 'Personal' && t.Status !== 'Cancelled' && (num(t.AssignedSeatId) ? num((holderOf(t.AssignedSeatId) || {}).Id) === num(m.Id) : num(t.OwnerMemberId) === num(m.Id)));
  const done7 = (t) => t.Status === 'Done' && daysLeft(doneOn(t)) !== null && daysLeft(doneOn(t)) >= -6;
  const dueTxt = (t) => { const d = daysLeft(t.DueDate); return d === null ? '' : d < 0 ? `${-d}d late` : d === 0 ? 'today' : d === 1 ? 'tomorrow' : fmtDay(t.DueDate).replace(/^\w+, /, ''); };
  const tchip = (t) => `<button type="button" class="tchip st-${stOf(t)}" data-act="openModal" data-id="${t.Id}" title="${esc(t.Title)}${t.DueDate ? ' (due ' + esc(fmtDay(t.DueDate)) + ')' : ''}${seenTxt(t) ? '. ' + esc(seenTxt(t)) : ''}">${dot(t)}<span>${num(t.PriorityRank) ? `<b>#${num(t.PriorityRank)}</b> ` : ''}${esc(t.Title)}</span>${t.Status !== 'Done' && t.DueDate ? `<em>${esc(dueTxt(t))}</em>` : ''}</button>`;
  // Tasks that came down to me (or my seat) and are not handed out yet.
  const myIncoming = () => {
    const seats = mySeatIds();
    const mine = S.tasks.filter(t => isOpen(t.Status) && !['Personal', 'RFI', 'Mass'].includes(t.Kind) && (num(t.AssignedSeatId) ? seats.has(num(t.AssignedSeatId)) : num(t.OwnerMemberId) === num(S.me.Id))).sort(byPriority);
    // Only work that came down to you counts: a task you made for yourself, or one you chose to keep, never asks to be handed out.
    const kept = keptIds();
    return mine.filter(t => (num(t.AssignedSeatId) || (num(t.DelegatedById) && num(t.DelegatedById) !== num(S.me.Id)) || (num(t.ParentTaskId) && num((taskById(t.ParentTaskId) || {}).OwnerMemberId) !== num(S.me.Id))) && !kept.has(num(t.Id)) && !childrenOf(t.Id).some(k => num(k.OwnerMemberId) !== num(S.me.Id)));
  };
  const keptIds = () => { try { return new Set(JSON.parse(localStorage.getItem('ech-kept') || '[]').map(Number)); } catch (e) { return new Set(); } };
  const delegatedByMe = () => S.tasks.filter(t => {
    if (t.Kind === 'Personal' || num(t.OwnerMemberId) === num(S.me.Id)) return false;
    if (num(t.DelegatedById) === num(S.me.Id)) return true;
    const p = num(t.ParentTaskId) && taskById(t.ParentTaskId);
    return !!p && num(p.OwnerMemberId) === num(S.me.Id);
  });
  // Everything I handed out, as top-level items: my tasks that have pieces with other people, and tasks I passed whole.
  const handedOut = () => {
    const mineIds = new Set(S.tasks.filter(t => num(t.OwnerMemberId) === num(S.me.Id) || mySeatIds().has(num(t.AssignedSeatId))).map(t => num(t.Id)));
    const parents = S.tasks.filter(t => mineIds.has(num(t.Id)) && t.Kind !== 'Personal' && t.Status !== 'Cancelled' && childrenOf(t.Id).some(k => num(k.OwnerMemberId) !== num(S.me.Id)));
    const whole = S.tasks.filter(t => num(t.DelegatedById) === num(S.me.Id) && num(t.OwnerMemberId) !== num(S.me.Id) && t.Status !== 'Cancelled' && !mineIds.has(num(t.ParentTaskId)));
    return [...parents.map(t => ({ t, kids: childrenOf(t.Id).filter(k => num(k.OwnerMemberId) !== num(S.me.Id)), whole: false })), ...whole.map(t => ({ t, kids: [t], whole: true }))];
  };
  /* Merge: you pushed something to your people, then the same thing came down from above. Your copies move under the task from above,
     so everyone counts once and up the chain. Someone with a copy from both keeps the one from above (done if either was done); the extra is cancelled. */
  const fromAbove = () => S.tasks.filter(t => num(t.OwnerMemberId) === num(S.me.Id) && num(t.DelegatedById) && num(t.DelegatedById) !== num(S.me.Id) && isOpen(t.Status) && t.Kind !== 'Personal');
  const myCopies = (t, whole) => whole ? (t.BroadcastId ? S.tasks.filter(x => x.BroadcastId === t.BroadcastId && num(x.DelegatedById) === num(S.me.Id) && x.Status !== 'Cancelled') : [t]) : childrenOf(t.Id).filter(k => k.Status !== 'Cancelled' && num(k.OwnerMemberId) !== num(S.me.Id));
  const mergeSim = (a, b) => { const w = (s) => new Set(String(s).toLowerCase().match(/[a-z0-9]{3,}/g) || []), x = w(a), y = w(b); let n = 0; x.forEach(v => { if (y.has(v)) n++; }); return n; };
  const renderMergeModal = () => { const t = taskById(S.modal.id); if (!t) return ''; const cands = fromAbove().filter(u => num(u.Id) !== num(t.Id) && num(t.ParentTaskId) !== num(u.Id)).sort((a, b) => mergeSim(b.Title, t.Title) - mergeSim(a.Title, t.Title)), mine = myCopies(t, S.modal.whole);
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Merge into a task from above"><div class="ch"><h3>Merge into a task from above</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">You sent <b>${esc(t.Title)}</b> to ${mine.length} ${mine.length === 1 ? 'person' : 'people'}. If the same thing came down to you from above, merge yours into it: your people's copies move under it, so their progress counts up the chain. Anyone with both keeps one copy (done if either was done).${S.modal.whole ? '' : ' Your own task is closed as merged.'}</div>
      ${cands.length ? `<div class="f"><label>Came down to you</label><div class="tp-list">${cands.map((u, i) => `<label class="tp-i"><input type="radio" name="mg-to" value="${u.Id}" ${i === 0 ? 'checked' : ''} /> <span>${esc(u.Title)}</span> <span class="muted">from ${esc(u.DelegatedByName || fromOf(u))}${u.DueDate ? ', due ' + esc(fmtDay(u.DueDate)) : ''}</span></label>`).join('')}</div></div>
      <div class="row"><button type="button" class="btn pri" id="mg-go" data-id="${t.Id}">Merge</button></div>` : '<div class="muted">Nothing open came down to you from above.</div>'}</div></div>`; };
  const doMerge = async (t, whole, u, btn) => { const mine = myCopies(t, whole), sib = new Map();
    (u.BroadcastId ? S.tasks.filter(x => x.BroadcastId === u.BroadcastId && x.Status !== 'Cancelled') : []).concat(childrenOf(u.Id).filter(x => x.Status !== 'Cancelled')).forEach(x => { if (!sib.has(num(x.OwnerMemberId))) sib.set(num(x.OwnerMemberId), x); });
    let moved = 0, folded = 0, n = 0;
    for (const c of mine) { if (btn) btn.textContent = `Merging ${++n}/${mine.length}...`; const ex = num(c.OwnerMemberId) !== num(S.me.Id) && sib.get(num(c.OwnerMemberId));
      if (ex && num(ex.Id) !== num(c.Id)) { if (c.Status === 'Done' && ex.Status !== 'Done') await spUpdate(L.tasks, ex.Id, { Status: 'Done', CompletedAt: c.CompletedAt || new Date().toISOString() });
        await spUpdate(L.tasks, c.Id, { Status: 'Cancelled' }); await logUpdate(c.Id, 'Merged', `${asWho()} merged it into ${u.Title}; ${c.OwnerName} keeps the copy from above`); folded++; }
      else { await spUpdate(L.tasks, c.Id, { ParentTaskId: num(u.Id) }); await logUpdate(c.Id, 'Merged', `${asWho()} moved it under ${u.Title}`); moved++; } }
    if (!whole && num(t.OwnerMemberId) === num(S.me.Id) && isOpen(t.Status)) { await spUpdate(L.tasks, t.Id, { Status: 'Cancelled' }); await logUpdate(t.Id, 'Merged', `${asWho()} merged it into ${u.Title}`); }
    await logUpdate(u.Id, 'Merged', `${asWho()} merged ${t.Title} into this: ${moved} moved under it${folded ? `, ${folded} already had a copy` : ''}`);
    return { moved, folded }; };
  // "Q1 inventory (Team A)" under "Q1 inventory" reads as "Team A".
  const shortOf = (title, parent) => String(title).indexOf(parent) === 0 ? String(title).slice(parent.length).replace(/^[\s:(\-]+/, '').replace(/\)$/, '') : title;
  const tree = (t) => { const out = []; const walk = (x, d) => { childrenOf(x.Id).forEach(k => { out.push({ k, d }); if (d < 4) walk(k, d + 1); }); }; walk(t, 0); return out; };
  const counts = (list) => { const c = { done: 0, doing: 0, todo: 0, blocked: 0, late: 0 }; list.forEach(t => c[stOf(t)]++); return c; };
  const countTxt = (c) => ['late', 'blocked', 'doing', 'todo', 'done'].filter(k => c[k]).map(k => `<span class="cnt c-${k}">${c[k]} ${ST_LBL[k].toLowerCase()}</span>`).join('');
  const legend = () => `<div class="legend">${['todo', 'doing', 'blocked', 'late', 'done'].map(k => `<span><i class="sd sd-${k}"></i>${ST_LBL[k]}</span>`).join('')}</div>`;
  // Teams in my area, top-down, each with the people in it (not me).
  const areaTeams = () => {
    const roots = leadUnitsOf(S.me, S.hat).filter(u => !leadUnitsOf(S.me, S.hat).includes(parentOf(u))), out = [], seen = new Set();
    const walk = (uid, depth) => { if (seen.has(num(uid))) return; seen.add(num(uid)); if (!deep() && depth > 1) return; let ppl = S.members.filter(m => num(m.UnitId) === num(uid) && num(m.Id) !== num(S.me.Id)).sort(byRank); if (!deep() && depth === 1 && unitLead(uid)) ppl = [unitLead(uid)]; out.push({ uid: num(uid), depth, ppl, lead: unitLead(uid) }); kidUnits(uid).slice().sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || byTitle(a, b)).forEach(k => walk(k.Id, depth + 1)); };
    roots.forEach(u => walk(u, 0));
    return out;
  };
  const giveForm = (m) => `<div class="give"><input class="inp gv-t" data-mid="${m.Id}" maxlength="250" placeholder="Give ${esc(m.Title)} a task..." aria-label="New task for ${esc(m.Title)}" /><input type="date" class="inp gv-d" data-mid="${m.Id}" value="${addDays(3)}" aria-label="Due" /><select class="sel gv-p" data-mid="${m.Id}" aria-label="Priority">${PRIOS.map(p => `<option ${p === 'Normal' ? 'selected' : ''}>${p}</option>`).join('')}</select><button type="button" class="btn sm pri" data-give="${m.Id}">Give task</button></div>`;
  const personRow = (m, wl, q) => {
    const all = workOf(m), open = all.filter(t => isOpen(t.Status)).sort(byPriority);
    const todo = open.filter(t => t.Status !== 'In Progress'), doing = open.filter(t => t.Status === 'In Progress'), dn = all.filter(done7).sort((a, b) => doneOn(b).localeCompare(doneOn(a)));
    const p = wl.people.find(y => num(y.m.Id) === num(m.Id)), late = open.filter(isLate).length, blocked = open.filter(t => t.Status === 'Blocked').length, openRow = S.prowOpen.has(num(m.Id));
    const cell = (list, k) => `<div class="pcell" data-l="${k}">${list.slice(0, openRow ? 99 : 3).map(tchip).join('')}${!openRow && list.length > 3 ? `<button type="button" class="lnk more" data-prow="${m.Id}">+${list.length - 3} more</button>` : ''}${list.length ? '' : '<span class="none">None</span>'}</div>`;
    const isL = leadUnitsOf(m).length > 0;
    return `<div class="prow ${late ? 'has-late' : ''} ${openRow ? 'open' : ''}">
      <div class="pwho"><button type="button" class="pname" data-prow="${m.Id}" aria-expanded="${openRow}"><span class="car">${openRow ? '▾' : '▸'}</span><b>${esc(m.Title)}</b></button>
        <div class="pmeta">${isL ? '<span class="chip">Lead</span>' : ''}${awayChip(m.Id)}${late ? `<span class="chip t-red">${late} overdue</span>` : ''}${blocked ? `<span class="chip t-amb">${blocked} blocked</span>` : ''}</div>
        ${p ? `<div class="pload" title="${p.pts} of ${p.cap} points this week">${bar(p.util, p.band.color)}<span>${p.util}%</span></div>` : ''}</div>
      ${cell(todo, 'To do')}${cell(doing, 'Doing')}${cell(dn, 'Done this week')}
      ${openRow ? `<div class="pmore">${giveForm(m)}<div class="row">${canProfile(m) ? `<button type="button" class="btn sm" data-act="prof" data-id="${m.Id}">Profile</button>` : ''}<button type="button" class="btn sm" data-act="prioFor" data-id="${m.Id}">Set their priorities</button>${canMove(m) ? `<button type="button" class="btn sm" data-act="moveP" data-id="${m.Id}">Move team</button>` : ''}${dn.filter(t => !sentKudos(t)).length ? `<span class="muted" style="font-size:12px">Kudos:</span>${dn.filter(t => !sentKudos(t)).slice(0, 3).map(t => `<button type="button" class="btn sm" data-act="kudos" data-id="${t.Id}" title="${esc(t.Title)}">${esc(t.Title.length > 26 ? t.Title.slice(0, 25) + '...' : t.Title)}</button>`).join('')}` : ''}</div></div>` : ''}
    </div>`;
  };
  const renderPeopleView = () => {
    const wl = workload(), q = (S.dlgQ || '').trim().toLowerCase(), f = S.dlgF || 'all', teams = areaTeams();
    const keep = (m) => {
      const w = workOf(m);
      if (f === 'stuck' && !w.some(t => isLate(t) || t.Status === 'Blocked')) return false;
      return !q || String(m.Title).toLowerCase().includes(q) || w.some(t => isOpen(t.Status) && String(t.Title).toLowerCase().includes(q));
    };
    const groups = teams.map(g => Object.assign({}, g, { ppl: g.ppl.filter(keep) })).filter(g => g.ppl.length);
    if (!teams.some(g => g.ppl.length)) return '<div class="card"><div class="muted">Nobody is under you yet. Leads are set on the Org chart tab.</div></div>';
    return `<div class="card pboard">
      <div class="phead"><span>Person</span><span>To do</span><span>Doing</span><span>Done this week</span></div>
      ${groups.map(g => { const shut = S.collapsed.has('tt' + g.uid), all = g.ppl.flatMap(workOf).filter(t => isOpen(t.Status));
        return `<div class="tgroup" style="--d:${g.depth}"><button type="button" class="thead" data-tgrp="${g.uid}" aria-expanded="${!shut}"><span class="car">${shut ? '▸' : '▾'}</span><b>${esc(unitTitle(g.uid))}</b><span class="muted">${g.lead ? 'Lead: ' + esc(g.lead.Title) + ' · ' : ''}${(() => { const tot = S.members.filter(x => subtreeIds(g.uid).includes(num(x.UnitId))).length; return tot > g.ppl.length ? `showing ${g.ppl.length} of ${tot} people${deep() ? '' : ' (Everyone below shows the rest)'}` : `${g.ppl.length} ${g.ppl.length === 1 ? 'person' : 'people'}`; })()}</span><span class="grow"></span>${countTxt(counts(all))}</button>
        ${shut ? '' : g.ppl.map(m => `<div class="pind" style="--i:${g.lead && num(g.lead.Id) === num(m.Id) ? 0 : 1}">${personRow(m, wl, q)}</div>`).join('')}</div>`; }).join('') || '<div class="muted" style="padding:10px">No one matches.</div>'}
      ${legend()}</div>`;
  };
  const renderTasksView = () => {
    const f = S.dlgTF || 'open', items = handedOut().map(x => { const all = x.whole ? [x.t, ...tree(x.t).map(y => y.k)] : tree(x.t).map(y => y.k); const c = counts(all.filter(t => !(x.whole && t === x.t && childrenOf(t.Id).length))); return Object.assign(x, { all, c, closed: x.t.Status === 'Done' || (all.length && all.every(t => t.Status === 'Done')) }); })
      .filter(x => f === 'all' || (f === 'open' ? !x.closed : x.closed))
      .sort((a, b) => (b.c.late + b.c.blocked > 0) - (a.c.late + a.c.blocked > 0) || String(a.t.DueDate || '9').localeCompare(String(b.t.DueDate || '9')));
    const seg = `<div class="seg">${[['open', 'Still open'], ['done', 'Finished'], ['all', 'All']].map(([k, l]) => `<button type="button" data-dtf="${k}" aria-selected="${f === k}">${l}</button>`).join('')}</div>`;
    const card = (x) => {
      const t = x.t, c = x.c, tot = c.done + c.doing + c.todo + c.blocked + c.late, pct = tot ? Math.round(c.done / tot * 100) : 0, open = S.tcardOpen.has(num(t.Id));
      const pills = (x.whole ? [t] : x.kids).map(k => { const sub = tree(k).map(y => y.k), r = sub.length ? counts(sub) : null;
        return `<button type="button" class="apill st-${stOf(k)}" data-act="openModal" data-id="${k.Id}" title="${esc(k.Title)}">${dot(k)}<b>${esc(k.OwnerName || '')}</b>${x.whole ? '' : `<span>${esc(shortOf(k.Title, t.Title))}</span>`}${r ? `<em>${r.done}/${sub.length} with their people</em>` : seenTxt(k) === 'Not opened yet' ? '<em class="seen">not opened yet</em>' : ''}${unreadDot(k.Id)}</button>`; }).join('');
      return `<div class="tcard ${c.late ? 'has-late' : ''}">
        <div class="ch"><div class="grow"><button type="button" class="lnk tc-title" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button>${unreadDot(t.Id)}
          <div class="row" style="margin-top:2px">${t.DueDate ? `<span class="chip ${isLate(t) ? 't-red' : ''}">Due ${esc(fmtDay(t.DueDate))}</span>` : ''}${x.whole ? `<span class="muted">Passed to ${esc(t.OwnerName)}</span>` : ''}${fromOf(t) && !x.whole ? `<span class="muted">from ${esc(fromOf(t))}</span>` : ''}${countTxt(c)}</div></div>
          <div class="tprog"><div class="bar"><i style="width:${pct}%;background:#4b8f6b"></i></div><span>${c.done}/${tot} done</span></div></div>
        <div class="apills">${pills}</div>
        ${fromAbove().some(u => num(u.Id) !== num(t.Id)) && x.t.Status !== 'Done' ? `<button type="button" class="lnk more" data-merge="${t.Id}" data-whole="${x.whole ? 1 : ''}" title="The same thing came down from above? Fold yours into it.">Merge into a task from above</button>` : ''}
        ${tree(x.whole ? t : t).length ? `<button type="button" class="lnk more" data-tcard="${t.Id}">${open ? 'Hide details' : 'Show every piece'}</button>` : ''}
        ${open ? `<div class="ttree">${tree(t).map(({ k, d }) => `<div class="tline" style="padding-left:${d * 20}px">${dot(k)}<b>${esc(k.OwnerName || '')}</b><button type="button" class="lnk" data-act="openModal" data-id="${k.Id}">${esc(k.Title)}</button><span class="muted">${k.Status === 'Done' ? 'done ' + esc(fmtDay(doneOn(k))) : k.DueDate ? 'due ' + esc(fmtDay(k.DueDate)) : ''}</span>${k.Status === 'Done' ? kudosBtn(k) : ''}</div>`).join('')}</div>` : ''}
      </div>`;
    };
    return `<div class="card"><div class="ch"><div><h3>What you handed out (${items.length})</h3><span class="muted">Each task with everyone working on it. Overdue first.</span></div>${seg}</div>
      ${items.map(card).join('') || `<div class="muted">${f === 'open' ? 'Nothing you handed out is still open.' : 'Nothing here yet.'}</div>`}${legend()}</div>`;
  };
  const renderDoneView = () => {
    const ids = new Set(everyoneBelow().map(m => num(m.Id)));
    const list = S.tasks.filter(t => t.Status === 'Done' && t.Kind !== 'Personal' && ids.has(num(t.OwnerMemberId)) && daysLeft(doneOn(t)) !== null && daysLeft(doneOn(t)) >= -13)
      .sort((a, b) => String(b.CompletedAt || '').localeCompare(String(a.CompletedAt || '')));
    const byDay = {}; list.forEach(t => (byDay[doneOn(t)] = byDay[doneOn(t)] || []).push(t));
    const parentT = (t) => num(t.ParentTaskId) ? taskTitle(t.ParentTaskId) : '';
    return `<div class="card"><div class="ch"><div><h3>Done by your people, last 14 days (${list.length})</h3><span class="muted">Newest first. A quick kudos goes a long way.</span></div></div>
      ${Object.keys(byDay).sort().reverse().map(d => `<div class="dday"><h4>${daysLeft(d) === 0 ? 'Today' : daysLeft(d) === -1 ? 'Yesterday' : esc(fmtDay(d))} <span class="muted">(${byDay[d].length})</span></h4>
        ${byDay[d].map(t => `<div class="dline"><i class="sd sd-done"></i><b>${esc(t.OwnerName)}</b><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button>${parentT(t) ? `<span class="muted">part of ${esc(parentT(t))}</span>` : ''}<span class="grow"></span>${kudosBtn(t)}</div>`).join('')}</div>`).join('') || '<div class="muted">Nothing finished in the last two weeks.</div>'}</div>`;
  };
  const renderDelegate = () => {
    const view = S.dlgView || 'people', below = careBelow(), ids = new Set(below.map(m => num(m.Id)));
    const theirs = S.tasks.filter(t => t.Kind !== 'Personal' && (ids.has(num((ownerMember(t) || {}).Id)) || (!deep() && num(t.DelegatedById) === num(S.me.Id) && num(t.OwnerMemberId) !== num(S.me.Id))));
    const inc = myIncoming(), openN = theirs.filter(t => isOpen(t.Status)).length, stuck = theirs.filter(t => isLate(t) || t.Status === 'Blocked').length, dn = theirs.filter(done7).length;
    const tile = (n, l, act, cls, on) => `<button type="button" class="tile ${cls || ''} ${on ? 'is-sel' : ''}" data-dtile="${act}"><b>${n}</b><span>${l}</span></button>`;
    const views = [['people', 'By person'], ['tasks', 'By task'], ['done', 'Done'], ['prio', 'Priorities']];
    const needs = inc.length ? `<div class="card needs"><div class="ch"><div><h3>Needs you: hand these out (${inc.length})</h3><span class="muted">Came down to you and not passed on yet.</span></div></div>
      ${inc.map(t => `<div class="nrow">${dot(t)}<div class="grow"><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}"><b>${esc(t.Title)}</b></button> <span class="muted">${t.DueDate ? 'due ' + esc(fmtDay(t.DueDate)) : ''}${fromOf(t) ? ' · from ' + esc(fromOf(t)) : ''}</span></div>
        ${nextTier().length ? `<button type="button" class="btn sm pri" data-act="delegate" data-id="${t.Id}">Hand out</button><button type="button" class="btn sm" data-act="delegate" data-mode="adv" data-id="${t.Id}">Advanced</button>` : ''}<button type="button" class="btn sm" data-keep="${t.Id}" title="Do it yourself; it stops asking to be handed out">Keep it</button><button type="button" class="btn sm" data-act="done" data-type="task" data-id="${t.Id}">Done</button></div>`).join('')}</div>` : '';
    return `<div class="ch"><div><h2 style="font-size:21px">Tasks</h2><div class="muted">${deep() ? `Who is doing what across all ${below.length} people under you` : `Your team and the ${below.length} people who report to you, plus everything you handed out`}, and what got done.</div></div>
        <div class="row">${depthSeg()}${view === 'people' ? nameSortSel() : ''}${view === 'people' ? `<input id="dl-q" class="inp" style="width:220px" placeholder="Find a person or task" value="${esc(S.dlgQ || '')}" aria-label="Find a person or task" />` : ''}<button type="button" class="btn" data-act="goto" data-view="new">New task</button></div></div>
      <div class="tiles">${tile(inc.length, 'To hand out', 'needs', inc.length ? 'warn' : '')}${tile(openN, 'Open with your people', 'open', '', view === 'people' && (S.dlgF || 'all') === 'all')}${tile(stuck, 'Overdue or blocked', 'stuck', stuck ? 'bad' : '', view === 'people' && S.dlgF === 'stuck')}${tile(dn, 'Done this week', 'done', '', view === 'done')}</div>
      ${needs}
      <div class="seg" role="tablist">${views.map(([k, l]) => `<button type="button" role="tab" data-dview="${k}" aria-selected="${view === k}">${l}</button>`).join('')}</div>
      ${({ people: renderPeopleView, tasks: renderTasksView, done: renderDoneView, prio: renderPrio }[view])()}`;
  };

  /* ===================== Priorities ===================== */
  const prioScopeTasks = (sc) => {
    let ppl = everyoneBelow().concat([S.me]);
    if (/^team:/.test(sc)) { const ids = subtreeIds(num(sc.slice(5))); ppl = ppl.filter(m => ids.includes(num(m.UnitId))); }
    if (/^p:/.test(sc)) ppl = ppl.filter(m => num(m.Id) === num(sc.slice(2)));
    const ids = new Set(ppl.map(m => num(m.Id)));
    return S.tasks.filter(t => isOpen(t.Status) && !['Personal', 'RFI'].includes(t.Kind) && ids.has(num(t.OwnerMemberId)) && !num(t.AssignedSeatId));
  };
  /* Shop priorities: a few standing aims for a team or the whole work center, like "Lower the ticket queue".
     Kept in the team's Settings (or Ech_Settings Config for the work center). Each can be part of tasks: those tasks and their subtasks move up and get a chip. */
  const shopPrios = (uid) => (uid ? (unitCfg(uid).prios || []) : wcPrios()).filter(p => p && p.t && (!p.until || String(p.until).slice(0, 10) >= todayStr()));
  const myPrios = () => [{ uid: 0, who: 'Work center' }].concat(queueUnits(S.me.UnitId).slice().reverse().map(id => ({ uid: num(id), who: unitTitle(id) }))).flatMap(x => shopPrios(x.uid).map(p => Object.assign({ who: x.who, uid: x.uid }, p)));
  const prioTaskIds = () => { if (S._pti && S._pti.u === S.units && S._pti.s === S.settings && S._pti.h === S.shared && S._pti.t === S.tasks) return S._pti.v; const v = new Map();
    const all = [{ uid: 0 }].concat(S.units.map(u => ({ uid: num(u.Id) }))).flatMap(x => shopPrios(x.uid));
    all.forEach(p => (p.tasks || []).forEach(id => { const walk = (tid, d) => { if (d > 6 || v.has(num(tid))) return; v.set(num(tid), p.t); childrenOf(tid).forEach(k => walk(k.Id, d + 1)); }; walk(id, 0); }));
    S._pti = { u: S.units, s: S.settings, h: S.shared, t: S.tasks, v }; return v; };
  const prioChip = (t) => { const p = t && prioTaskIds().get(num(t.Id || t.id)); return p ? `<span class="chip t-pri" title="Part of a shop priority">For: ${esc(p)}</span>` : ''; };
  const prioStrip = () => { const l = myPrios(); if (!l.length) return '';
    return `<div class="focus fstrip sprio"><details><summary><b>Shop priorities:</b> <span class="fsm">${l.slice(0, 3).map(p => esc(p.t)).join('; ')}${l.length > 3 ? ` and ${l.length - 3} more` : ''}</span></summary><div class="fcs-b">${l.map((p, i) => `<div class="fc1"><strong>${i + 1}. ${esc(p.t)}</strong><span class="muted">${esc(p.who)}</span>${p.why ? `<span>${esc(p.why)}</span>` : ''}${p.until ? `<span class="chip">Until ${esc(fmtDay(p.until))}</span>` : ''}${(p.tasks || []).map(id => taskById(id) ? `<button type="button" class="lnk" data-act="openModal" data-id="${id}">${esc(taskById(id).Title)}</button>` : '').join(' ')}</div>`).join('')}</div></details></div>`; };
  const shopPrioCard = () => { const tg = focusTargets(); if (!tg.length) return '';
    const sel = S.spFor !== undefined ? num(S.spFor) : tg[0].uid, cur = shopPrios(sel), raw = sel ? (unitCfg(sel).prios || []) : wcPrios(), open = prioScopeTasks('area').filter(t => isOpen(t.Status) && !num(t.ParentTaskId)).sort((a, b) => String(a.Title).localeCompare(String(b.Title)));
    // One row per task that went to several people (all copies of one send share a family), with how many it went to.
    const fams = []; { const seen = new Map(); open.forEach(t => { const k = famKey(t); if (seen.has(k)) { seen.get(k).n++; return; } const r = { t, n: 1 }; seen.set(k, r); fams.push(r); }); }
    const tOpts = (p) => fams.filter(r => !(p.tasks || []).includes(num(r.t.Id))).map(r => `<option value="${r.t.Id}">${esc(String(r.t.Title).slice(0, 70))} (${r.n > 1 ? `${r.n} people` : esc(r.t.OwnerName || r.t.TeamName || '')})</option>`).join('');
    return `<div class="card" id="shop-prios"><div class="ch"><div><h3>Shop priorities</h3><span class="muted">A few standing aims, like "Lower the ticket queue". Everyone in that team (and teams under it) sees them on My dashboard. Link tasks to one and those tasks and their subtasks move up.</span></div>
        <select id="sp-for" class="sel" style="width:auto" aria-label="Priorities for">${tg.map(x => `<option value="${x.uid}" ${x.uid === sel ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      ${raw.length ? `<ol class="plist">${raw.map((p, i) => `<li><span class="num">${i + 1}</span><span class="grow"><b>${esc(p.t)}</b>${p.why ? ` <span class="muted">${esc(p.why)}</span>` : ''}${p.until ? ` <span class="chip">${String(p.until).slice(0, 10) < todayStr() ? 'Ended' : 'Until'} ${esc(fmtDay(p.until))}</span>` : ''}
          <span class="row" style="margin-top:3px">${(p.tasks || []).map(id => `<span class="chip">${esc((taskById(id) || {}).Title || 'Task ' + id)} <button type="button" class="lnk" data-spunlink="${i}" data-id="${id}" aria-label="Unlink">x</button></span>`).join('')}
          <select class="sel sp-link" data-i="${i}" style="width:auto;max-width:260px" aria-label="Link a task"><option value="">Link a task...</option>${tOpts(p)}</select></span></span>
          <button type="button" class="btn sm" data-spmove="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn sm" data-spdel="${i}">Remove</button></li>`).join('')}</ol>` : '<div class="muted">None yet.</div>'}
      <div class="fg"><div class="f"><label for="sp-t">New priority</label><input id="sp-t" class="inp" maxlength="120" placeholder="Lower the ticket queue" /></div>
        <div class="f"><label for="sp-why">Why, or how you will know (optional)</label><input id="sp-why" class="inp" maxlength="200" placeholder="Under 20 open tickets by the end of the month" /></div>
        <div class="f"><label for="sp-task">Part of a task (optional)</label><select id="sp-task" class="sel"><option value="">None</option>${tOpts({})}</select></div>
        <div class="f"><label for="sp-until">Until (optional)</label><input id="sp-until" type="date" class="inp" min="${todayStr()}" /></div></div>
      <div class="row"><button type="button" class="btn pri" id="sp-add">Add priority</button>${cur.length >= 5 ? '<span class="muted">Tip: three to five is plenty.</span>' : ''}</div></div>`; };
  const renderPrio = () => {
    const sc = S.prioScope || 'area';
    if (!S.prioOrder || S.prioOrder.scope !== sc) S.prioOrder = { scope: sc, ids: prioScopeTasks(sc).filter(t => num(t.PriorityRank)).sort(byPriority).map(t => num(t.Id)), dirty: false };
    const all = prioScopeTasks(sc), pick = S.prioOrder.ids.map(id => all.find(t => num(t.Id) === id)).filter(Boolean), rest = all.filter(t => !S.prioOrder.ids.includes(num(t.Id))).sort(byPriority);
    const teams = S.units.filter(u => areaOf(S.me, S.hat).has(num(u.Id)));
    const col = hasCol(S.tasks, 'PriorityRank');
    return `${shopPrioCard()}<div class="card">
        <div class="ch"><h3>Task order</h3><select id="pr-scope" class="sel" style="width:auto" aria-label="Whose priorities">
          <option value="area" ${sc === 'area' ? 'selected' : ''}>Everyone under me</option>
          <optgroup label="A team">${teams.map(u => `<option value="team:${u.Id}" ${sc === 'team:' + u.Id ? 'selected' : ''}>${esc(u.Title)}</option>`).join('')}</optgroup>
          <optgroup label="One person">${everyoneBelow().map(m => `<option value="p:${m.Id}" ${sc === 'p:' + m.Id ? 'selected' : ''}>${esc(m.Title)}</option>`).join('')}</optgroup></select></div>
        <div class="muted">Put tasks in the order you want them worked. Each person's dashboard shows their ranked tasks first, marked Priority 1, 2, 3... with your name.</div>
        ${col ? '' : '<div class="focus">The PriorityRank column is missing from Ech_Tasks. Add it with ?app=Echelon-Lists before saving.</div>'}
        <h4>In priority order (${pick.length})</h4>
        <ol class="plist">${pick.map((t, i) => `<li><span class="num">${i + 1}</span><span class="grow"><b>${esc(t.Title)}</b> <span class="muted">${esc(t.OwnerName)}</span> ${dueChip(t)}</span>
          <button type="button" class="btn sm" data-pmove="up" data-id="${t.Id}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn sm" data-pmove="down" data-id="${t.Id}" aria-label="Move down" ${i < pick.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="btn sm" data-pmove="out" data-id="${t.Id}" aria-label="Remove from priorities">✕</button></li>`).join('') || '<li class="muted">No priorities set. Add tasks from the list below.</li>'}</ol>
        <div class="row"><button type="button" class="btn pri" id="pr-save" ${col && S.prioOrder.dirty ? '' : 'disabled'}>Save priorities</button>${S.prioOrder.dirty ? '<span class="muted">Not saved yet</span>' : ''}</div>
        <div class="ch"><h4>Everything else (${rest.length})</h4>${rest.length > 12 ? `<input id="pr-q" class="inp" style="width:240px" placeholder="Find a task or person" aria-label="Find a task to add" value="${esc(S.prQ || '')}" />` : ''}</div>
        ${(() => { const q = String(S.prQ || '').trim().toLowerCase(), hit = q ? rest.filter(t => (String(t.Title) + ' ' + String(t.OwnerName || '')).toLowerCase().includes(q)) : rest, cut = !q && !S.prAll && hit.length > 25 ? 12 : hit.length;
          return hit.slice(0, cut).map(t => `<div class="irow2"><span class="grow">${esc(t.Title)} <span class="muted">${esc(t.OwnerName)}</span> ${dueChip(t)}</span><button type="button" class="btn sm" data-pmove="in" data-id="${t.Id}">+ Priority</button></div>`).join('') + (cut < hit.length ? `<div class="row"><span class="muted">Showing ${cut} of ${hit.length}, overdue and soonest first. Type above to find one.</span><button type="button" class="btn sm" id="pr-all">Show all ${hit.length}</button></div>` : '') || `<div class="muted">${q ? 'No open task matches.' : 'Nothing else open.'}</div>`; })()}
      </div>`;
  };

  /* ===================== Team dashboard ===================== */
  const BLOCKS = { note: ['', 'Note'], list: ['', 'List'], links: ['', 'Links'], image: ['', 'Picture'], objective: ['', 'Objective'], deadline: ['', 'Deadline'], reward: ['', 'Reward'], html: ['', 'Free-form (HTML)'] };
  const COLORS = ['', 'blue', 'green', 'amber', 'red', 'purple', 'navy'];
  const bodyOf = (b) => { try { return JSON.parse(b.Body || '{}') || {}; } catch (e) { return {}; } };
  const safeUrl = (u) => /^(https?:|mailto:)/i.test(String(u || '').trim()) ? String(u).trim() : '';
  const safeImg = (u) => /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(u || '') || /^https:\/\//i.test(u || '') ? u : '';
  // Small, safe formatting: # heading, **bold**, *italic*, - bullets, links.
  const md = (txt) => esc(txt || '').split('\n').map(l => {
    let x = l.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    if (/^#\s/.test(l)) return `<h4>${x.slice(2)}</h4>`;
    if (/^[-*]\s/.test(l)) return `<div class="bul">• ${x.slice(2)}</div>`;
    return x ? `<div>${x}</div>` : '<div style="height:6px"></div>';
  }).join('');
  const countdown = (d) => { const n = daysLeft(d); return n === null ? '' : n < 0 ? `<span class="chip t-red">${-n} day${n === -1 ? '' : 's'} past</span>` : n === 0 ? '<span class="chip t-amb">Today</span>' : `<span class="chip ${n <= 3 ? 't-amb' : 't-blue'}">${n} day${n === 1 ? '' : 's'} left</span>`; };
  const dashUnits = () => {
    const mine = []; let u = S.units.find(x => num(x.Id) === num(S.me.UnitId)), g = 0;
    while (u && g++ < 20) { mine.push(u); u = S.units.find(x => num(x.Id) === num(u.ParentUnitId) && num(x.Id) !== num(u.Id)); }
    const area = areaOf(S.me, S.hat); S.units.forEach(x => { if (area.has(num(x.Id)) && !mine.includes(x)) mine.push(x); });
    return mine;
  };
  const canEditDash = (uid) => isAdmin() || areaOf(S.me, 'all').has(num(uid));
  /* ===================== Team widgets =====================
     Each Ech_DashBlocks item is a widget. "Pinned" means it shows on the team's My dashboard. */
  const WDESC = { note: 'Text with headings, bold, bullets and links. Good for news.', list: 'A checklist everyone can see.', links: 'Quick links to forms and sites.', image: 'A picture or flyer.',
    objective: 'A goal with a progress bar. Can follow a task.', deadline: 'A countdown to a date.', reward: 'Something to earn, with progress toward it.', html: 'Your own HTML and CSS, for a custom look.' };
  const WNAME = { note: 'News or note', list: 'Checklist', links: 'Links', image: 'Picture', objective: 'Goal', deadline: 'Countdown', reward: 'Reward', html: 'Custom' };
  /* ===== Goals and the tasks behind them =====
     A widget can follow one or more tasks (Body.taskIds; older ones keep a single Body.taskId).
     A task counts toward a widget when the widget follows it, or another task in the same effort (same top task). */
  const wTaskIds = (d) => [...new Set((Array.isArray(d.taskIds) && d.taskIds.length ? d.taskIds : [d.taskId]).map(num).filter(Boolean))];
  const wTasks = (d) => wTaskIds(d).map(taskById).filter(Boolean);
  const rootId = (t) => num((effortRoot(t) || t).Id);
  /* A push: every copy of one send (same BroadcastId), or everyone who took on one group post (same FromPostId). Linking any one task links the whole push,
     including copies made later. Copies handed further down count by the people who end up doing them. */
  const famKey = (t) => t.BroadcastId ? 'b:' + t.BroadcastId : num(t.FromPostId) ? 'p:' + num(t.FromPostId) : 't:' + num(t.Id);
  const famOf = (t) => { const k = famKey(t); return k[0] === 't' ? [t] : S.tasks.filter(x => famKey(x) === k && x.Status !== 'Cancelled'); };
  const leavesOf = (t) => { const out = [], seen = new Set(); const walk = (x, d) => { if (seen.has(num(x.Id)) || d > 6) return; seen.add(num(x.Id)); const k = childrenOf(x.Id).filter(c => c.Status !== 'Cancelled'); if (k.length) k.forEach(c => walk(c, d + 1)); else out.push(x); }; walk(t, 0); return out; };
  const postOf = (k) => k[0] === 'p' ? (S.gposts || []).find(x => num(x.Id) === num(k.slice(2))) : null;
  // What a goal or reward counts: for a group post, people signed up out of the spots; otherwise people done out of everyone with a copy.
  const wCount = (d) => { const fams = new Map(); wTasks(d).forEach(t => { const k = famKey(t); if (!fams.has(k)) fams.set(k, famOf(t)); });
    let need = 0, have = 0, post = 0, plain = 0, push = 0; const reps = [];
    fams.forEach((ts, k) => { const p = postOf(k);
      if (k[0] !== 't') push++;
      if (k[0] === 'p') { const n = Math.max(num(p && p.Slots), ts.length); need += n; have += ts.length; post++; reps.push({ t: ts[0], txt: `${ts.length} of ${n} signed up` }); return; }
      const ls = [...new Set(ts.flatMap(leavesOf))], dn = ls.filter(x => x.Status === 'Done').length; need += ls.length; have += dn; if (k[0] === 't' && ls.length === 1 && ls[0] === ts[0]) plain++;
      reps.push({ t: ts[0], txt: ls.length > 1 ? `${dn} of ${ls.length} done` : '' }); });
    // A checklist (for example Annual CBTs): every box people tick, out of every box on it.
    const cl = num(d.checklistId) && (S.checklists || []).find(x => num(x.Id) === num(d.checklistId));
    if (cl) { const mk = (S.marks || []).filter(x => num(x.ChecklistId) === num(cl.Id)), dn = mk.filter(x => x.Status === 'Done').length; need += mk.length; have += dn; push++; reps.push({ cl, txt: `${dn} of ${mk.length} checked off` }); }
    return { need, have, post, plain, push, n: fams.size + (cl ? 1 : 0), reps, pct: need ? Math.min(100, Math.round(have / need * 100)) : 0 }; };
  const famList = (c) => `<div class="wfol">${c.reps.map(r => r.cl ? `<span class="wft"><span class="chip">${esc(r.txt)}</span> <span>Checklist: ${esc(r.cl.Title)}</span></span>` : `<button type="button" class="lnk wft" data-act="openModal" data-id="${r.t.Id}"><span class="chip ${r.t.Status === 'Done' && !r.txt ? 't-grn' : ''}">${esc(r.txt || r.t.Status)}</span> <span>${esc(r.t.Title)}</span></button>`).join('')}</div>`;
  const wRoots = (b) => b.Kind === 'html' ? [] : [...new Set(wTasks(bodyOf(b)).flatMap(t => famOf(t).flatMap(x => [x, ...leavesOf(x)])).map(rootId))];
  const goalIdx = (uid) => { S._gi = S._gi || {}; const k = num(uid); if (S._gi[k]) return S._gi[k]; const m = new Map();
    sideList(k).forEach(b => wRoots(b).forEach(r => { if (!m.has(r)) m.set(r, []); m.get(r).push(b); })); return (S._gi[k] = m); };
  // Widgets a task counts toward: from my queue, plus the owner's queue when it is someone else's task.
  const goalsFor = (t, withOwner) => { if (!t) return []; const r = rootId(t), seen = new Set(), out = [];
    [S.me.UnitId, withOwner ? t.UnitId : 0].filter(Boolean).forEach(u => (goalIdx(u).get(r) || []).forEach(b => { if (!seen.has(num(b.Id))) { seen.add(num(b.Id)); out.push(b); } })); return out; };
  const goalChips = (t) => goalsFor(t).map(b => `<button type="button" class="chip goalc" data-goal="${b.Id}" title="Counts toward this. Click to see it.">${b.Kind === 'objective' ? 'Goal' : 'For'}: ${esc(bodyOf(b).title || WNAME[b.Kind] || '')}</button>`).join('');
  const relAttr = (t) => t && goalsFor(t).length ? ` data-root="${rootId(t)}"` : '';
  const taskPct = (t) => t.Status === 'Done' ? 100 : (rollupOf(t.Id) || {}).pct || 0;
  const folList = (ts) => `<div class="wfol">${ts.map(t => `<button type="button" class="lnk wft" data-act="openModal" data-id="${t.Id}"><span class="chip ${t.Status === 'Done' ? 't-grn' : t.Status === 'Blocked' ? 't-red' : ''}">${esc(t.Status)}</span> <span>${esc(t.Title)}</span>${rollupOf(t.Id) && t.Status !== 'Done' ? ` <span class="muted">${taskPct(t)}%</span>` : ''}</button>`).join('')}</div>`;

  const widgetHtml = (b, o) => {
    o = o || {};
    const d = bodyOf(b), kind = WNAME[b.Kind] || 'Note', ttl = d.title || kind, side = !!o.side;
    let inner = '';
    if (b.Kind === 'note') inner = `<div class="wnote">${md(d.text)}</div>`;
    else if (b.Kind === 'list') { const it = d.items || [], dn = it.filter(x => x.done).length;
      inner = `${it.length ? `<div class="wsub">${dn} of ${it.length} done</div>` : ''}${it.map((x, i) => `<label class="li ${x.done ? 'done' : ''}"><input type="checkbox" ${x.done ? 'checked' : ''} ${canEditDash(b.UnitId) ? `data-litem="${b.Id}:${i}"` : 'disabled'} /> <span>${esc(x.t)}</span></label>`).join('') || '<div class="muted">Empty</div>'}`; }
    else if (b.Kind === 'links') inner = `<div class="wlinks">${(d.links || []).map(l => safeUrl(l.url) ? `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label || l.url)}<span aria-hidden="true">↗</span></a>` : '').join('') || '<div class="muted">No links</div>'}</div>`;
    else if (b.Kind === 'image') inner = safeImg(d.src) ? `<img class="wimg" src="${esc(safeImg(d.src))}" alt="${esc(d.caption || ttl)}" />${d.caption ? `<div class="wsub">${esc(d.caption)}</div>` : ''}` : '<div class="muted">No picture</div>';
    else if (b.Kind === 'objective') { const wc = wCount(d), counted = wc.push > 0, ts = counted ? [] : wTasks(d), t = ts.length === 1 ? ts[0] : null, pct = counted ? wc.pct : ts.length ? Math.round(ts.reduce((a, x) => a + taskPct(x), 0) / ts.length) : num(d.pct);
      inner = `<div class="wbig">${pct}<small>%</small></div>${bar(pct, pct >= 100 ? '#4b8f6b' : 'var(--acc)')}${d.text ? `<div class="wnote">${md(d.text)}</div>` : ''}${b.DueDate ? `<div class="wsub">By ${esc(fmtDay(b.DueDate))}</div>` : ''}${t ? `<button type="button" class="lnk wsub" data-act="openModal" data-id="${t.Id}">Follows: ${esc(t.Title)}</button>` : ts.length ? `<div class="wsub">Follows ${ts.length} tasks, ${ts.filter(x => x.Status === 'Done').length} done</div>${folList(ts)}` : ''}${counted ? `<div class="wsub">${wc.post && wc.post === wc.n ? `${wc.have} of ${wc.need} signed up` : `${wc.have} of ${wc.need} done`}, counted automatically</div>${famList(wc)}` : ''}`; }
    else if (b.Kind === 'deadline') { const n = daysLeft(b.DueDate);
      inner = n === null ? '<div class="muted">No date set</div>' : `<div class="wbig ${n < 0 ? 'past' : n <= 3 ? 'soon' : ''}">${n < 0 ? -n : n}<small>${n === 0 ? ' today' : Math.abs(n) === 1 ? ' day' : ' days'}${n < 0 ? ' ago' : n > 0 ? ' to go' : ''}</small></div><div class="wsub">${esc(fmtDay(b.DueDate))}</div>${d.text ? `<div class="wnote">${md(d.text)}</div>` : ''}`; }
    else if (b.Kind === 'reward') { const wc = wCount(d), auto = d.auto !== false && wc.push > 0, g = auto ? Math.max(1, wc.need) : Math.max(1, num(d.goal) || 1), p = Math.min(g, auto ? wc.have : num(d.progress)), won = p >= g;
      inner = `${d.text ? `<div class="wnote">${md(d.text)}</div>` : ''}<div class="wbig ${won ? 'won' : ''}">${p}<small> / ${g}${won ? ' earned' : ''}</small></div>${bar(Math.round(p / g * 100), won ? '#4b8f6b' : '#d97706')}${d.criteria ? `<div class="wsub">How to earn it: ${esc(d.criteria)}</div>` : ''}`; }
    else if (b.Kind === 'html') inner = `<iframe class="hframe" sandbox="" title="${esc(ttl)}" style="height:${Math.min(side ? 360 : 1200, Math.max(80, num(d.height) || 240))}px" srcdoc="${esc(d.html || '')}"></iframe>`;
    const tools = o.edit ? `<div class="wtools">
        <button type="button" class="wt" data-bmove="up" data-id="${b.Id}" aria-label="Move earlier" title="Move earlier">←</button><button type="button" class="wt" data-bmove="down" data-id="${b.Id}" aria-label="Move later" title="Move later">→</button>
        <button type="button" class="wt" data-bsize="${b.Id}" title="Change size">${{ third: 'S', half: 'M', full: 'L' }[b.Width] || 'M'}</button>
        <button type="button" class="wt ${yes(b.Pinned) ? 'on' : ''}" data-bpin="${b.Id}" aria-pressed="${yes(b.Pinned)}" title="${yes(b.Pinned) ? 'Showing on everyone\'s dashboard' : 'Show on everyone\'s dashboard'}">Dashboard</button>
        <button type="button" class="wt" data-act="blkEdit" data-id="${b.Id}">Edit</button><button type="button" class="wt" data-bdel="${b.Id}" aria-label="Remove widget" title="Remove">✕</button></div>` : '';
    const lts = b.Kind === 'html' ? [] : wTasks(d), lwc = lts.length || num(d.checklistId) ? wCount(d) : null, lt = lts.length === 1 && !lwc.push ? lts[0] : null;
    if (lwc && !lt && b.Kind !== 'objective') inner += lwc.push ? `<div class="wlinkf"><div class="muted">${b.Kind === 'reward' && d.auto !== false ? 'Counted automatically' : 'Follows'}</div>${famList(lwc)}</div>` : `<div class="wlinkf"><div class="muted">Follows ${lts.length} tasks</div>${folList(lts)}</div>`;
    if (lt && b.Kind !== 'objective') { const r = rollupOf(lt.Id), last = taskTrail(lt, true)[0];
      inner += `<div class="wlinkf"><span class="chip">${esc(lt.Status)}</span>${r ? ` <span class="chip t-grn">${r.pct}%</span>` : ''} <span>${esc(lt.Title)}</span>${last ? `<div class="muted">Latest: ${esc(last.AuthorName || '')}, ${esc(String(last.Title === COMMENT ? last.Note : last.Title).slice(0, 80))}</div>` : ''}</div>`; }
    const roots = o.edit ? [] : wRoots(b);
    if (side && roots.length) { const mine = S.tasks.filter(x => num(x.OwnerMemberId) === num(S.me.Id) && isOpen(x.Status) && roots.includes(rootId(x))).length;
      if (mine) inner += `<div class="wmine">${mine} of your open tasks ${mine === 1 ? 'counts' : 'count'} toward this</div>`; }
    return `<section class="wdg w-${esc(b.Width || 'half')} wc-${esc(b.Color || 'none')} k-${esc(b.Kind)}${lt && !o.edit ? ' wlinked' : ''}" data-blk="${b.Id}"${roots.length ? ` data-rel="${roots.join(' ')}"` : ''}${lt && !o.edit ? ` data-wtask="${lt.Id}" title="Open ${esc(lt.Title)}" tabindex="0" role="link"` : ''}>
      <header><span class="wk">${esc(kind)}${!o.edit && !side && yes(b.Pinned) ? ' · on dashboard' : ''}${side && o.unit ? ' · ' + esc(o.unit) : ''}</span>${tools}</header>
      <h4 class="wt-title">${esc(ttl)}</h4><div class="wb">${inner}</div></section>`;
  };
  // Units whose widgets show on my queue: my team and every team above it.
  const queueUnits = (from) => { const out = []; let id = num(from || S.me.UnitId); for (let i = 0; i < 40 && id; i++) { out.push(id); id = parentOf(id); } return out; };
  /* What shows beside the queue for people in a team: pinned widgets from that team and every team above it.
     A team's leads can hide widgets that come from above (unless the team that made it locked it on) and set the order.
     Saved in Ech_Units.Settings as qHide and qOrder; a hide applies to that team and every team under it. */
  const sideList = (uid, withHidden) => {
    const ids = queueUnits(uid), hid = new Set();
    ids.forEach((id, i) => (unitCfg(id).qHide || []).forEach(bid => { const b = (S.dash || []).find(x => num(x.Id) === num(bid)); if (b && ids.indexOf(num(b.UnitId)) > i && !bodyOf(b).must) hid.add(num(bid)); }));
    const ordU = ids.find(id => (unitCfg(id).qOrder || []).length), ord = ordU ? unitCfg(ordU).qOrder.map(num) : [];
    const pos = (b) => { const k = ord.indexOf(num(b.Id)); return k < 0 ? 1e4 : k; };
    return (S.dash || []).filter(b => yes(b.Pinned) && ids.includes(num(b.UnitId)) && (withHidden || !hid.has(num(b.Id))))
      .sort((a, b) => pos(a) - pos(b) || ids.indexOf(num(a.UnitId)) - ids.indexOf(num(b.UnitId)) || num(a.SortOrder) - num(b.SortOrder) || num(a.Id) - num(b.Id))
      .map(b => Object.assign({}, b, { _hid: hid.has(num(b.Id)) }));
  };
  // Members' Team tab: who is on my team, who leads it, and who is out this week.
  // Members only see that someone is out, never the reason (Quarters is medical).
  const teamPeopleCard = () => {
    const uid = num(S.me.UnitId), lead = unitLead(uid), mates = S.members.filter(m => num(m.UnitId) === uid).sort(byRank), week = [0, 1, 2, 3, 4, 5, 6].map(addDays);
    // Only a full day away (leave, TDY, pass, quarters, training) is "out". A part-day appointment shows its hours; Busy shows nothing.
    const part = (a) => a && !fullDay(a) && a.Kind !== 'Busy' && a.StartTime ? a : null;
    const row = (m) => { const now = awayFull(m.Id, todayStr()), bit = !now && absOn(m.Id, todayStr()).map(part).find(Boolean), soon = !now && week.slice(1).map(d => awayFull(m.Id, d)).find(Boolean);
      return `<div class="ch tp-row"><span><button type="button" class="lnk" data-act="prof" data-id="${m.Id}">${esc(m.Title)}</button>${num(m.Id) === num(S.me.Id) ? ' <span class="muted">(you)</span>' : ''}${lead && num(lead.Id) === num(m.Id) ? ' <span class="chip">Lead</span>' : ''}</span>${now ? '<span class="chip t-amb">Out today</span>' : bit ? `<span class="chip">Away ${esc(bit.StartTime)}${bit.EndTime ? ' to ' + esc(bit.EndTime) : ''}</span>` : soon ? `<span class="chip">Out from ${esc(fmtDay(startOf(soon)))}</span>` : '<span class="muted" style="font-size:12px">Here this week</span>'}</div>`; };
    return `<div class="card"><div class="ch"><h3>Your team: ${esc(unitTitle(uid))}</h3>${lead && !mates.some(m => num(m.Id) === num(lead.Id)) ? `<span class="muted">Lead: <button type="button" class="lnk" data-act="prof" data-id="${lead.Id}">${esc(lead.Title)}</button></span>` : ''}</div>
      ${mates.map(row).join('') || '<div class="muted">Nobody else on this team yet.</div>'}<div class="muted" style="font-size:12px">Who is out comes from the Calendar. Click a name for their details.</div></div>`;
  };
  const sideCard = (u, can) => {
    const list = sideList(u.Id, true), ids = queueUnits(u.Id);
    return `<div class="card"><div class="ch"><div><h3>Beside the dashboard for ${esc(u.Title)}</h3><div class="muted">${can ? 'Pick what your people see next to their tasks and in what order. Widgets from teams above you can be hidden unless that team locked them on.' : 'What people on this team see next to their tasks, top to bottom.'}</div></div></div>
      ${list.length ? `<div class="sidelist">${list.map((b, i) => { const d = bodyOf(b), above = num(b.UnitId) !== num(u.Id), locked = above && d.must, hiddenHere = b._hid;
        return `<div class="sq-row ${hiddenHere ? 'off' : ''}"><span class="sl-n">${hiddenHere ? '-' : i + 1}</span><div class="grow"><b>${esc(d.title || WNAME[b.Kind] || 'Widget')}</b> <span class="muted">${esc(WNAME[b.Kind] || '')} from ${above ? esc(unitTitle(b.UnitId)) : 'this team'}${locked ? ', locked on' : ''}${hiddenHere ? ', hidden' : ''}</span></div>
        ${can ? `<button type="button" class="wt" data-sq="up" data-u="${u.Id}" data-id="${b.Id}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button type="button" class="wt" data-sq="down" data-u="${u.Id}" data-id="${b.Id}" aria-label="Move down" ${i < list.length - 1 ? '' : 'disabled'}>↓</button>${above && !locked ? `<button type="button" class="btn sm" data-sqhide="${b.Id}" data-u="${u.Id}">${hiddenHere ? 'Show' : 'Hide'}</button>` : ''}` : ''}</div>`; }).join('')}</div>` : '<div class="muted">Nothing is set to show beside the dashboard yet.</div>'}
    </div>`;
  };
  const teamSide = () => {
    const ids = queueUnits(), list = sideList(S.me.UnitId);
    const mine = leadUnitsOf(S.me, 'all').find(u => ids.includes(u)) || leadUnitsOf(S.me, 'all')[0];
    if (!list.length && !mine) return '';
    return `<div class="sidehead"><span>From your team</span>${mine ? `<button type="button" class="lnk" data-act="editBoard" data-id="${mine}">Edit</button>` : ''}</div>
      ${list.map(b => widgetHtml(b, { side: true, unit: num(b.UnitId) !== num(S.me.UnitId) ? unitTitle(b.UnitId) : '' })).join('') || `<div class="wdg empty"><div class="muted">Nothing here yet. Add widgets on your team board and press Dashboard on one so your people see it here.</div></div>`}`;
  };
  /* ----- Widget picker: start from an example, or build from a grouped list ----- */
  const WTPL = [
    { name: "This week's news", kind: 'note', Color: 'navy', Width: 'half', Pinned: true, body: { title: 'This week', text: '**Main effort:** inspection prep\n- PT moved to Thursday\n- New laptops arrive Wednesday\n- Ask your supervisor about holiday leave' } },
    { name: 'Inspection countdown', kind: 'deadline', Color: 'red', Width: 'third', Pinned: true, due: 21, body: { title: 'Inspection', text: 'Binders current and spares counted.' } },
    { name: 'Team goal', kind: 'objective', Color: 'green', Width: 'third', Pinned: true, due: 45, body: { title: 'Close 200 tickets this quarter', text: 'Track it here and update the percent each week.', pct: 40 } },
    { name: 'Award race', kind: 'reward', Color: 'amber', Width: 'third', Pinned: false, body: { title: 'Down day', text: 'Team down day', criteria: 'Ten weeks with zero overdue tasks', goal: 10, progress: 3 } },
    { name: 'Useful links', kind: 'links', Color: 'blue', Width: 'third', Pinned: true, body: { title: 'Quick links', links: [{ label: 'Leave request', url: 'https://www.af.mil' }, { label: 'Training tracker', url: 'https://www.af.mil' }, { label: 'Unit SharePoint', url: 'https://www.af.mil' }] } },
    { name: 'New Airman checklist', kind: 'list', Color: 'purple', Width: 'half', Pinned: false, body: { title: 'First week', items: [{ t: 'Meet your supervisor', done: false }, { t: 'Get building access', done: false }, { t: 'Set up your accounts', done: false }, { t: 'Read the continuity binder', done: false }] } },
    { name: 'PT schedule', kind: 'note', Color: 'green', Width: 'third', Pinned: true, body: { title: 'PT this week', text: '**Mon** 0630 track\n**Wed** 0630 gym\n**Fri** 0630 run' } },
    { name: 'Shout-outs', kind: 'note', Color: 'amber', Width: 'third', Pinned: true, body: { title: 'Shout-outs', text: '- Thanks to the cable crew for the weekend outage fix\n- Welcome to our newest Airman' } }
  ];
  const WGROUPS = [['Share information', ['note', 'links', 'image']], ['Track progress', ['objective', 'list', 'deadline', 'reward']]];
  const fakeBlk = (t) => ({ Id: 0, Kind: t.kind, Width: t.Width, Color: t.Color, Pinned: t.Pinned, DueDate: t.due ? addDays(t.due) : '', UnitId: 0, Body: JSON.stringify(t.body) });
  const renderWgal = () => `<div class="veil" id="ech-veil"><div class="modal wide" role="dialog" aria-label="Add a widget">
      <div class="ch"><h3>Add a widget</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="wg-h">Start from an example <span class="muted">Pick one, then change the words.</span></div>
      <div class="wtpl">${WTPL.map((t, i) => `<button type="button" class="wtp" data-tpl="${i}"><span class="wtp-prev" aria-hidden="true">${widgetHtml(fakeBlk(t), { side: true })}</span><b>${esc(t.name)}</b></button>`).join('')}</div>
      <div class="wg-h">Or start blank</div>
      ${WGROUPS.map(([g, ks]) => `<div class="wg-sub">${g}</div><div class="wgal">${ks.map(k => `<button type="button" class="wgo" data-act="blkNew" data-kind="${k}"><b>${WNAME[k]}</b><span>${WDESC[k]}</span></button>`).join('')}</div>`).join('')}
      <details class="wg-adv"><summary>Advanced</summary><div class="wgal" style="margin-top:8px"><button type="button" class="wgo" data-act="blkNew" data-kind="html"><b>${WNAME.html}</b><span>${WDESC.html}</span></button></div></details>
    </div></div>`;
  // Editable rows instead of "Label | link" and "[x]" syntax.
  const rowEd = (kind, rows) => {
    const one = (r) => kind === 'list'
      ? `<div class="red"><input type="checkbox" class="re-done" ${r.done ? 'checked' : ''} aria-label="Done" /><input class="inp re-t" maxlength="200" value="${esc(r.t || '')}" placeholder="Item" /><button type="button" class="wt re-x" aria-label="Remove">✕</button></div>`
      : `<div class="red"><input class="inp re-l" maxlength="100" value="${esc(r.label || '')}" placeholder="Label, e.g. Leave form" /><input class="inp re-u" maxlength="500" value="${esc(r.url || '')}" placeholder="https://..." /><button type="button" class="wt re-x" aria-label="Remove">✕</button></div>`;
    return `<div class="f"><label>${kind === 'list' ? 'Items' : 'Links'}</label><div id="re-rows" data-kind="${kind}">${(rows.length ? rows : [{}]).map(one).join('')}</div>
      <div><button type="button" class="btn sm" id="re-add">+ Add ${kind === 'list' ? 'item' : 'link'}</button></div><template id="re-tpl">${one({})}</template></div>`;
  };
  // A widget much taller than the ones beside it gets the whole row, so small ones are not stretched next to it.
  const fitWidgets = () => root.querySelectorAll('.wgrid:not(.editing)').forEach(g => {
    const ws = [...g.querySelectorAll('.wdg[data-blk]:not(.w-full):not(.k-image)')]; if (ws.length < 2) return;
    ws.forEach(w => w.classList.remove('w-big')); g.style.alignItems = 'start';
    const rows = new Map(); ws.forEach(w => { const k = w.offsetTop; rows.set(k, (rows.get(k) || []).concat([[w, w.offsetHeight]])); });
    g.style.alignItems = '';
    rows.forEach(r => { if (r.length < 2) return; r.forEach(([w, h]) => { const o = Math.max(...r.filter(x => x[0] !== w).map(x => x[1])); if (h > 360 && h > 2 * o) w.classList.add('w-big'); }); });
  });
  const WSIZES = [['third', 'Small'], ['half', 'Medium'], ['full', 'Large']];
  const COLOR_HEX = { '': '#cbd5e1', blue: '#3b82f6', green: '#4b8f6b', amber: '#d97706', red: '#dc2626', purple: '#7c3aed', navy: '#1e3a8a' };
  const renderTeam = () => {
    const units = dashUnits();
    if (!units.length) return '<div class="card">You are not on a team yet.</div>';
    if (!S.dashUnit || !units.some(u => num(u.Id) === num(S.dashUnit))) S.dashUnit = num((leadUnitsOf(S.me, S.hat).map(id => units.find(u => num(u.Id) === id)).find(Boolean) || units[0]).Id);
    const u = units.find(x => num(x.Id) === num(S.dashUnit)), can = canEditDash(u.Id), edit = S.dashEdit && can;
    const blocks = (S.dash || []).filter(b => num(b.UnitId) === num(u.Id)).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || num(a.Id) - num(b.Id));
    return `${!isLead() ? teamPeopleCard() : ''}<div class="ch"><div><h2 style="font-size:21px">${esc(u.Title)} board</h2><div class="muted">${can ? (edit ? 'Arrange, resize and edit widgets. Dashboard puts a widget on everyone\'s My dashboard.' : 'Your team sees this. Widgets marked "on dashboard" also show beside their dashboard list.') : 'From your leads'}</div></div>
        <div class="row">${units.length > 1 ? `<select id="tm-unit" class="sel" style="width:auto" aria-label="Which team board">${units.map(x => `<option value="${x.Id}" ${num(x.Id) === num(u.Id) ? 'selected' : ''}>${esc(x.Title)}</option>`).join('')}</select>` : ''}
        ${can ? `${num(tsetUnit()) === num(u.Id) && S.view === 'team' && teamPanel() ? '' : `<button type="button" class="btn" data-act="tset" data-id="${u.Id}">Team settings</button>`}<button type="button" class="btn ${edit ? 'pri' : ''}" id="tm-edit">${edit ? 'Done editing' : 'Edit board'}</button>` : ''}</div></div>
      <div class="wgrid ${edit ? 'editing' : ''}">${blocks.map(b => widgetHtml(b, { edit })).join('')}${edit ? '<button type="button" class="wadd" data-act="wgal"><b>+</b><span>Add a widget</span></button>' : ''}
        ${!blocks.length && !edit ? (can ? `<div class="wdg empty w-full"><div class="muted">Nothing here yet. Press Edit board to add news, checklists, links, pictures, goals, countdowns or rewards.</div></div>` : '<div class="muted w-full" style="font-size:13px">Nothing on this board yet.</div>') : ''}</div>      ${can ? sideCard(u, can) : ''}`;
  };

  const renderBlkModal = () => {
    const b = S.modal.id ? (S.dash || []).find(x => num(x.Id) === num(S.modal.id)) : null;
    const tpl = !b && S.modal.tpl != null ? WTPL[S.modal.tpl] : null;
    const kind = b ? b.Kind : tpl ? tpl.kind : S.modal.kind, d = b ? bodyOf(b) : tpl ? tpl.body : {}, nm = WNAME[kind] || 'Note', icon = '';
    const taskOpts = S.tasks.filter(t => isOpen(t.Status) && inScope(t.TeamName) && !['Personal', 'RFI'].includes(t.Kind)).sort(byTitle);
    // One row per push: all copies of one send, or all sign-ups for one group post, are picked together.
    const taskPick = (id, sel) => { const onK = new Set(sel.map(taskById).filter(Boolean).map(famKey)), seen = new Set(), rows = [];
      [...sel.map(taskById).filter(Boolean), ...taskOpts].forEach(t => { const k = famKey(t); if (seen.has(k)) return; seen.add(k); rows.push(t); });
      const who = (t) => { const k = famKey(t), f = famOf(t), p = postOf(k); return k[0] === 'p' ? `${f.length} signed up${p && num(p.Slots) ? ` of ${num(p.Slots)} needed` : ''}` : k[0] === 'b' ? `${f.length} ${f.length === 1 ? 'person' : 'people'}` : (t.OwnerName || t.TeamName || ''); };
      return `<div class="tpick"><input class="inp tp-q" data-tp="${id}" placeholder="Find a task" aria-label="Find a task" /><div class="tp-list" id="${id}">${rows.map(t => `<label class="tp-i"><input type="checkbox" value="${t.Id}" ${onK.has(famKey(t)) ? 'checked' : ''} /> <span>${esc(t.Title)}</span> <span class="muted">${esc(who(t))}</span></label>`).join('') || '<div class="muted">No open tasks.</div>'}</div></div>`; };
    const f = {
      note: `<div class="f"><label for="bk-text">Text</label><textarea id="bk-text" style="height:180px" placeholder="# Heading&#10;**bold**, *italic*, - bullet, links work">${esc(d.text || '')}</textarea></div>`,
      list: rowEd('list', d.items || []),
      links: rowEd('links', d.links || []),
      image: `<div class="f"><label for="bk-file">Upload a picture</label><input id="bk-file" type="file" accept="image/*" class="inp" style="padding-top:6px" /></div><div class="f"><label for="bk-src">Or picture link (https)</label><input id="bk-src" class="inp" value="${esc(/^https/.test(d.src || '') ? d.src : '')}" /></div><input type="hidden" id="bk-data" value="${esc(/^data:/.test(d.src || '') ? d.src : '')}" /><div id="bk-thumb">${safeImg(d.src) ? `<img src="${esc(d.src)}" alt="" style="max-width:220px;border-radius:8px" />` : ''}</div><div class="f"><label for="bk-cap">Caption</label><input id="bk-cap" class="inp" value="${esc(d.caption || '')}" /></div><div class="muted" style="font-size:12px">Uploads are shrunk to fit. For big or high-detail pictures, put them in a site library and paste the link.</div>`,
      objective: `<div class="f"><label for="bk-text">What and why</label><textarea id="bk-text" style="height:100px">${esc(d.text || '')}</textarea></div><div class="f"><label>Tasks behind this goal (optional)</label>${taskPick('bk-task', wTaskIds(d))}<span class="muted" style="font-size:12px">Pick as many as you like. A push counts by itself: everyone done out of everyone who got it, or for a group post, people signed up out of the spots needed. A single task counts by its own progress. Anyone with one of these tasks, or a subtask of one, sees it marked on their dashboard.</span></div><div class="f"><label for="bk-pct">Progress % (only if no tasks are picked)</label><input id="bk-pct" type="number" min="0" max="100" class="inp" style="width:120px" value="${num(d.pct)}" /></div>`,
      deadline: `<div class="f"><label for="bk-text">Details (optional)</label><textarea id="bk-text" style="height:90px">${esc(d.text || '')}</textarea></div>`,
      reward: `<div class="f"><label for="bk-text">The reward</label><textarea id="bk-text" style="height:80px" placeholder="e.g. Down day for the team">${esc(d.text || '')}</textarea></div><div class="f"><label for="bk-crit">How to earn it</label><input id="bk-crit" class="inp" value="${esc(d.criteria || '')}" placeholder="e.g. 100% CBTs by the 15th" /></div><label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="bk-auto" ${d.auto !== false ? 'checked' : ''} /> Count it automatically from the linked tasks (below). Goal and So far are only used when nothing is linked.</label><div class="fg"><div class="f"><label for="bk-goal">Goal</label><input id="bk-goal" type="number" min="1" class="inp" value="${num(d.goal) || 10}" /></div><div class="f"><label for="bk-prog">So far</label><input id="bk-prog" type="number" min="0" class="inp" value="${num(d.progress)}" /></div></div>`,
      html: `<div class="f"><label for="bk-html">HTML and CSS (scripts are turned off for safety)</label><textarea id="bk-html" style="height:220px;font-family:ui-monospace,monospace;font-size:12px">${esc(d.html || '')}</textarea></div><div class="f"><label for="bk-h">Height (px)</label><input id="bk-h" type="number" class="inp" style="width:120px" value="${num(d.height) || 240}" /></div>`
    }[kind] || '';
    const dated = ['objective', 'deadline', 'reward'].includes(kind);
    const w0 = b ? b.Width : tpl ? tpl.Width : (kind === 'html' || kind === 'image' ? 'full' : 'half'), c0 = b ? b.Color || '' : tpl ? tpl.Color : '', pin0 = b ? yes(b.Pinned) : tpl ? tpl.Pinned : dated;
    const due0 = String((b && b.DueDate) || (tpl && tpl.due ? addDays(tpl.due) : '')).slice(0, 10);
    return `<div class="veil" id="ech-veil"><div class="modal wide bkm" role="dialog" aria-label="${esc(nm)}">
      <div class="ch"><h3>${icon} ${b ? 'Edit' : 'Add'} ${esc(nm)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="bk-cols"><div class="bk-form">
      <div class="f"><label for="bk-title">Title</label><input id="bk-title" class="inp" maxlength="120" value="${esc(d.title || '')}" /></div>
      ${f}
      ${kind === 'objective' || kind === 'reward' ? `<div class="f"><label for="bk-cl">Count a checklist (optional)</label><select id="bk-cl" class="sel"><option value="0">No checklist</option>${(S.checklists || []).filter(x => yes(x.Active) || num(x.Id) === num(d.checklistId)).map(x => `<option value="${x.Id}" ${num(x.Id) === num(d.checklistId) ? 'selected' : ''}>${esc(x.Title)}</option>`).join('')}</select><span class="muted" style="font-size:12px">Counts every box people check off, out of all of them (for example Annual CBTs: Cyber Awareness, SABC, CBRN for everyone).</span></div>` : ''}
      ${kind !== 'objective' && kind !== 'html' ? `<div class="f"><label>Link to tasks (optional)</label>${taskPick('bk-link', wTaskIds(d))}<span class="muted" style="font-size:12px">With one task, clicking the widget opens it. With several, the widget lists them.</span></div>` : ''}
      ${dated ? `<div class="f"><label for="bk-due">${kind === 'deadline' ? 'Date' : 'Deadline (optional)'}</label><input id="bk-due" type="date" class="inp" value="${esc(due0)}" /></div>` : ''}
      <div class="f"><label>Size</label><div class="seg" role="group" aria-label="Size">${WSIZES.map(([k, l]) => `<button type="button" data-bksz="${k}" aria-selected="${w0 === k}">${l}</button>`).join('')}</div><input type="hidden" id="bk-w" value="${esc(w0)}" /></div>
      <div class="f"><label>Color</label><div class="sws">${COLORS.map(c => `<button type="button" class="sw ${c0 === c ? 'on' : ''}" data-bkc="${c}" style="--c:${COLOR_HEX[c]}" title="${c || 'Plain'}" aria-label="${c || 'Plain'}"></button>`).join('')}</div><input type="hidden" id="bk-c" value="${esc(c0)}" /></div>
      <label class="qsw"><input type="checkbox" id="bk-must" ${d.must ? 'checked' : ''} /><span><b>Teams below can't hide it</b><span class="muted">For must-see items like safety notices. Otherwise each team's leads choose what shows on their people's dashboard.</span></span></label>
      <label class="qsw"><input type="checkbox" id="bk-pin" ${pin0 ? 'checked' : ''} /><span><b>Show on My dashboard</b><span class="muted">Everyone on the team sees it beside their tasks, under "From your team".</span></span></label>
      <div class="row"><button type="button" class="btn pri" id="bk-save" data-id="${b ? b.Id : ''}" data-kind="${esc(kind)}">${b ? 'Save' : 'Add to the board'}</button>${b ? '' : '<button type="button" class="btn" data-act="wgal">Back</button>'}</div>
      </div><div class="bk-side"><div class="wg-sub">Preview</div><div id="bk-prev"></div></div></div>
    </div></div>`;
  };
  // Shrink an uploaded picture until it fits in one list item.
  const shrinkImage = (file) => new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onload = () => { const im = new Image(); im.onload = () => {
      let w = im.width, h = im.height, max = 1000, q = 0.8, out = '';
      for (let i = 0; i < 8; i++) {
        const s = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q);
        if (out.length < 60000) return res(out);
        max = Math.round(max * 0.8); q = Math.max(0.5, q - 0.05);
      }
      rej(new Error('That picture is too big even after shrinking. Put it in a site library and paste the link.'));
    }; im.onerror = () => rej(new Error('Could not read that picture')); im.src = rd.result; };
    rd.readAsDataURL(file);
  });
  const pinnedForMe = () => { const ids = dashUnits().map(u => num(u.Id)); return (S.dash || []).filter(b => yes(b.Pinned) && ids.includes(num(b.UnitId)) && (b.Kind !== 'deadline' || daysLeft(b.DueDate) === null || daysLeft(b.DueDate) >= -1)).sort((a, b) => String(a.DueDate || '9').localeCompare(String(b.DueDate || '9'))).slice(0, 6); };

