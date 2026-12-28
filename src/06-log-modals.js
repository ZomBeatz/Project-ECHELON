  /* ===== My Log: accomplishments ===== */
  // Hidden items (Prefs.logHide) stay out unless Show hidden is on, or withHid asks for them.
  const myLog = (withHid) => { const hid = withHid || S.logShowHid ? null : logHidden(); return S.tasks.filter(t => {
    if (num(t.OwnerMemberId) !== num(S.me.Id) || (t.Status !== 'Done' && t.Kind !== 'Personal') || notWork(t)) return false;
    if (hid && hid.has(num(t.Id))) return false;
    const d = localDay(t.CompletedAt || t.DueDate || '');
    if (S.logFrom && d < S.logFrom) return false;
    if (S.logTo && d > S.logTo) return false;
    if (S.logCat !== 'All' && (t.LogCategory || t.Lane || 'Admin') !== S.logCat) return false;
    return true;
  }).sort((a, b) => String(b.CompletedAt || '').localeCompare(String(a.CompletedAt || ''))); };
  const hideBtn = (t, isHid) => isHid ? `<span class="chip t-amb">Hidden</span><button type="button" class="btn sm" data-loghide="${t.Id}" data-hide="0" title="Show this on your log again">Unhide</button>` : `<button type="button" class="btn sm" data-loghide="${t.Id}" data-hide="1" title="Keep this off your log on screen. Your leads can still open the task.">Hide</button>`;

  const renderLog = () => {
    const done = myLog(), hid = logHidden(), hidN = myLog(true).filter(t => hid.has(num(t.Id))).length + ledLog(null, true).filter(t => hid.has(num(t.Id))).length;
    const list = done.map(t => `<div class="ev${hid.has(num(t.Id)) ? ' lg-hid' : ''}">
      <div class="ch">
        <div><strong>${esc(t.Title)}</strong> <span class="chip">${esc(t.LogCategory || t.Lane || 'Admin')}</span>${t.IsCUI ? ' <span class="chip t-cui">CUI</span>' : ''} <span class="muted">${esc(fmtDay(t.CompletedAt))}</span></div>
        <div class="row">${onWar(t) ? `<span class="chip">On WAR</span>${warLvlChip(t.Importance)}` : ''}<button type="button" class="btn sm" data-act="war" data-id="${t.Id}">${onWar(t) ? 'Edit WAR' : 'Add to WAR'}</button><button type="button" class="btn sm" data-act="openModal" data-id="${t.Id}">Edit impact</button>${hideBtn(t, hid.has(num(t.Id)))}</div>
      </div>
      ${t.Details ? `<div class="muted">${esc(t.Details)}</div>` : ''}
      ${kudosOn(t.Id).map(u => `<div class="kline">Recognized by ${esc(u.AuthorName)}: ${esc(u.Note)}</div>`).join('')}
    </div>`).join('') || `<div class="muted">No items match this filter.</div>`;
    const led = ledLog();

    return `<div class="solo">
      <div class="ch"><div><h2 style="font-size:21px">My log</h2></div></div>
      ${S.logWeek ? recapCard(true) : ''}${myRecordsCard()}
      <div class="card">
        <h3>Log an accomplishment</h3>
        <div class="fg">
          <div class="f"><label for="lg-title">What did you do?</label><input id="lg-title" class="inp" maxlength="250" /></div>
          <div class="f"><label for="lg-cat">Category</label><select id="lg-cat" class="sel">${CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
        </div>
        <div class="f"><label for="lg-det">Impact (numbers, mission effect)</label><textarea id="lg-det"></textarea></div>
        <div class="fg"><div class="f"><label for="lg-cust">Who it was for (shows on the WAR)</label><input id="lg-cust" class="inp" maxlength="200" placeholder="Who it was for" /></div>
          <div class="f"><label for="lg-lvl">Importance</label><select id="lg-lvl" class="sel"><option value="">(not set)</option>${WAR_LVL.map(l => `<option>${l}</option>`).join('')}</select></div></div>
        <label class="row" style="font-size:13px"><input type="checkbox" id="lg-war" checked /> Put this on the WAR (weekly activity report)</label>
        <div><button type="button" id="lg-add" class="btn pri">Add to log</button></div>
      </div>
      <div class="card">
        <div class="ch">
          <div><h3>Accomplishments (${done.length})</h3></div>
          <div class="row">${hidN ? `<button type="button" id="lg-showhid" class="btn sm" aria-pressed="${!!S.logShowHid}">${S.logShowHid ? 'Hide them again' : `Show hidden (${hidN})`}</button>` : ''}<button type="button" id="lg-week" class="btn sm">${S.logWeek ? 'Hide this week' : 'This week'}</button><button type="button" id="lg-ps" class="btn sm" title="Draft EPB or award statements from these items with your AI">Write statements</button><button type="button" id="lg-copy" class="btn sm">Copy text</button><button type="button" id="lg-csv" class="btn sm pri">Export CSV</button></div>
        </div>
        <div class="fg">
          <div class="f"><label for="lg-from">From</label><input id="lg-from" type="date" class="inp" value="${esc(S.logFrom)}" /></div>
          <div class="f"><label for="lg-to">To</label><input id="lg-to" type="date" class="inp" value="${esc(S.logTo)}" /></div>
          <div class="f"><label for="lg-fcat">Category</label><select id="lg-fcat" class="sel">${['All', ...CATS].map(c => `<option ${S.logCat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        </div>
        ${hidN ? `<div class="muted" id="lg-hidnote" style="font-size:12.5px">${S.logShowHid ? `Showing ${hidN} hidden ${hidN === 1 ? 'item' : 'items'} until you leave My log.` : `${hidN} hidden ${hidN === 1 ? 'item is' : 'items are'} off this page, Your week, Copy text and Export CSV.`} Hiding only changes your screen: your leads can still open the task, and anything on the WAR stays there.</div>` : ''}
        ${list}
      </div>
      ${led.length ? `<div class="card"><div class="ch"><h3>Work you led (${led.length})</h3><span class="muted">Tasks you handed out that got done. This stays yours if people change teams.</span></div>${led.map(t => `<div class="ch${hid.has(num(t.Id)) ? ' lg-hid' : ''}"><span>${esc(ledLine(t))}</span><span class="row"><span class="muted">${esc(fmtDay(t.CompletedAt))}</span>${hideBtn(t, hid.has(num(t.Id)))}</span></div>`).join('')}</div>` : ''}
    </div>`;
  };

  /* ===== Modals (Full Edit, Reassign, Breakdown, RFI, Mark) ===== */
  // Who can open a task in Echelon (canSeeTask): the person it is for, whoever handed it out, and the leads of its team and every team above.
  const whoSees = (t) => { const names = [], add = (n) => { n = String(n || '').trim(); if (n && !names.includes(n)) names.push(n); };
    const o = ownerMember(t); add(o ? o.Title : t.OwnerName); add(t.DelegatedByName);
    let uid = num(t.UnitId) || num(o && o.UnitId); for (let i = 0; uid && i < 40; i++, uid = parentOf(uid)) leadSeats(uid).forEach(st => { const hd = holderOf(st.Id); if (hd) add(hd.Title); });
    if (num(t.GroupId)) add('members of its group');
    return `<div class="md-read muted" style="font-size:12px" id="md-who">Who can open this in Echelon: ${esc(names.join(', '))}${names.length ? ', and' : ''} Echelon admins.</div>`; };
  const renderModal = () => {
    if (!S.modal) return '';
    if (S.modal.type === 'help') return helpModal();
    if (S.modal.type === 'guide') return guideModal();
    if (S.modal.type === 'ai') return renderAi();
    if (S.modal.type === 'watch') return renderWatchModal();
    if (S.modal.type === 'person') return renderPersonModal();
    if (/^rec(Acc|Perf|Duty|Tr)$/.test(S.modal.type)) return renderRecModal();
    if (S.modal.type === 'acctPrint') return renderAcctPrint();
    if (S.modal.type === 'restore') return renderRestore();
    if (S.modal.type === 'recDec') return renderDecModal();
    if (S.modal.type === 'offCall') return renderOffCallModal();
    if (S.modal.type === 'merge') return renderMergeModal();
    if (S.modal.type === 'accCol' || S.modal.type === 'accWait') return renderAccSetModal();
    if (S.modal.type === 'away') return renderAwayModal();
    if (S.modal.type === 'comp') return renderComp();
    if (S.modal.type === 'bd') return renderBreakdown();
    if (S.modal.type === 'dlg') return renderDlgModal();
    if (S.modal.type === 'look') return renderLook();
    if (S.modal.type === 'snooze') return renderSnooze();
    if (S.modal.type === 'focus') return renderFocusModal();
    if (S.modal.type === 'wgal') return renderWgal();
    if (S.modal.type === 'bug') return renderBug();
    if (S.modal.type === 'register') return renderRegister();
    if (S.modal.type === 'war') return renderWarModal();
    if (S.modal.type === 'ev') return renderEv();
    if (S.modal.type === 'outlook') return renderOutlook();
    if (S.modal.type === 'kudos') return renderKudos();
    if (S.modal.type === 'tset') return renderTset();
    if (S.modal.type === 'teamupd') return renderTeamUpd();
    if (S.modal.type === 'stmts') return renderStmts();
    if (S.modal.type === 'aiTasks') return atOn() ? renderAiTasks() : '';
    if (S.modal.type === 'grp') return renderGrpModal();
    if (S.modal.type === 'move') return renderMove();
    if (S.modal.type === 'prof') return renderProfile();
    if (S.modal.type === 'blk') return renderBlkModal();
    if (S.modal.type === 'addTo') return planView(renderAddTo);
    if (S.modal.type === 'omove') return planView(renderOMove);
    if (S.modal.type === 'oprops') return renderOProps();
    if (S.modal.type === 'incNew') return renderIncNew();
    if (S.modal.type === 'seat') return planView(renderSeatModal);
    if (S.modal.type === 'mark') {
      const mk = S.marks.find(m => num(m.Id) === num(S.modal.id));
      if (!mk) return '';
      return `<div class="veil" id="ech-veil"><div class="modal">
        <div class="ch"><h3>${esc(mk.MemberName)}: ${esc(mk.ItemName)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
        <div class="row">${['Open', 'In Progress', 'Done', 'N/A'].map(s => `<label class="opt"><input type="radio" name="mk-st" value="${s}" ${(mk.Status || 'Open') === s ? 'checked' : ''}/> ${s}</label>`).join('')}</div>
        <div class="f"><label>Note</label><input id="mk-note" class="inp" maxlength="250" value="${esc(mk.Note || '')}" /></div>
        <div><button type="button" class="btn pri" id="mk-save" data-id="${mk.Id}">Save</button></div>
      </div></div>`;
    }
    const t = taskById(S.modal.id);
    if (!t) return '';
    if (!canSeeTask(t)) return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Task"><div class="ch"><h3>Not your task</h3><button type="button" class="btn sm" id="md-close">Close</button></div><div class="muted">Only the person it is for, whoever handed it out and their leads can open this task.</div></div></div>`;
    const mine = num(t.OwnerMemberId) === num(S.me.Id) || mySeatIds().has(num(t.AssignedSeatId));
    const boss = (isLead() && inScope(t.TeamName)) || testOn();
    const gave = num(t.DelegatedById) === num(S.me.Id) && !mine;
    const canEdit = mine || boss || gave;
    // Delete: what you handed out, your own tasks, tasks of people under you, or anything in test mode. It goes to the recycle bin.
    const canDel = testOn() || gave || (boss && !mine) || (mine && (!num(t.DelegatedById) || num(t.DelegatedById) === num(S.me.Id)));
    const kids = childrenOf(t.Id), openKids = kids.filter(k => isOpen(k.Status));
    const parent = num(t.ParentTaskId) ? taskById(t.ParentTaskId) : null;
    const roll = rollupOf(t.Id);
    const wl = boss ? workload() : null;
    const memOpts = (sel) => assignable().slice().sort(byRank).map(m => `<option value="${m.Id}"${farAttr(m, sel)} ${num(m.Id) === num(sel) ? 'selected' : ''}>${esc(m.Title)}${wl ? esc(loadLabel(wl, m.Id)) : ''}</option>`).join('');
    const seatOpts = `<option value="0">(Person-owned)</option>` + S.positions.map(p => `<option value="${p.Id}" ${num(p.Id) === num(t.AssignedSeatId) ? 'selected' : ''}>Seat: ${esc(p.Title)}</option>`).join('');
    const effN = effortTasks(effortRoot(t)).length, whole = effN > 1 && S.tlWhole === true;
    const hist = trailHtml(taskTrail(t, whole), whole);
    const isQ = t.Kind === 'RFI';
    const ro = boss ? '' : 'disabled title="Only the task\'s leads can change this"';
    const stats = ['Open', 'In Progress', 'Blocked', 'Done', ...(boss ? ['Cancelled'] : [])];
    if (!stats.includes(t.Status)) stats.push(t.Status);
    const pDue = parent && parent.DueDate ? String(parent.DueDate).slice(0, 10) : '';
    const cuiLocked = yes(t.IsCUI) && (!boss || (parent && yes(parent.IsCUI)));

    // Opens as a read view: what it is, quick status buttons, the timeline. Edit shows the full form.
    const editing = !!S.mdEdit && !isQ && canEdit;
    return `<div class="veil" id="ech-veil"><div class="modal mdl${editing ? ' editing' : ''}" role="dialog" aria-label="Task">
      <div class="ch"><h3>${esc(t.Title)}</h3><div class="row">${!isQ && canEdit ? `<button type="button" class="btn sm ${editing ? 'pri' : ''}" id="md-edit" aria-pressed="${editing}">${editing ? 'Stop editing' : 'Edit'}</button>` : ''}<button type="button" class="btn sm" id="md-close">Close</button></div></div>
      ${parent ? `<div class="muted">Part of: <button type="button" class="lnk" data-act="openModal" data-id="${parent.Id}">${esc(parent.Title)}</button></div>` : ''}
      <div class="row">${chipFor(t)}<span class="chip">${esc(t.Status)}</span><span class="muted">${ownerOf(t)}</span>${seenChip(t)}</div>
      ${t.Status === 'Blocked' ? `<div class="focus" style="font-size:13px"><b>Blocked:</b> ${blockNote(t) ? esc(blockNote(t)) : 'No reason given. Add a note below saying what it is waiting on.'}</div>` : ''}
      ${roll ? `<div class="lr"><strong>Handed out</strong><div class="bar"><i style="width:${roll.pct}%"></i></div><span>${roll.done} of ${roll.total} done${roll.total > kids.length ? ', including teams below' : ''}</span></div>` : ''}
      ${t.Details ? `<div class="md-read md-det">${esc(t.Details)}</div>` : ''}${snowRow(t)}
      ${!isQ && canEdit && isOpen(t.Status) ? `<div class="row md-read">${t.Status !== 'In Progress' ? `<button type="button" class="btn sm" data-act="prog" data-type="task" data-id="${t.Id}">Start</button>` : ''}<button type="button" class="btn sm pri" data-act="done" data-type="task" data-id="${t.Id}">Done</button>${t.Status !== 'Blocked' ? `<button type="button" class="btn sm" id="md-block">It is blocked</button>` : ''}</div>` : ''}
      ${!isQ && canEdit ? stepsBox(t) : ''}
      ${isQ && mine && isOpen(t.Status) ? `
        <div class="f"><label>Your answer</label><input id="md-ans" class="inp" maxlength="250" placeholder="Type answer..." /></div>
        <div><button type="button" class="btn pri" id="md-answer" data-id="${t.Id}">Send answer</button></div>` : ''}
      ${!isQ && canEdit ? `<div class="md-form">
        <div class="f"><label for="md-title">Title</label><input id="md-title" class="inp" maxlength="250" value="${esc(t.Title)}" /></div>
        <div class="f"><label for="md-det">Details / Impact</label><textarea id="md-det">${esc(t.Details || '')}</textarea></div>
        <div class="fg">
          <div class="f"><label for="md-stat">Status</label><select id="md-stat" class="sel">${stats.map(st => `<option ${(S.mdBlock ? 'Blocked' : t.Status) === st ? 'selected' : ''}>${st}</option>`).join('')}</select></div>
          <div class="f"><label for="md-lane">Lane</label><select id="md-lane" class="sel ${boss ? '' : 'ro'}" ${ro}>${laneOpts(t.Lane)}</select></div>
          <div class="f"><label for="md-prio">Priority</label><select id="md-prio" class="sel ${boss ? '' : 'ro'}" ${ro}>${PRIOS.map(p => `<option ${t.Priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
          <div class="f"><label for="md-eff">Size (points)</label><select id="md-eff" class="sel ${boss || hasCrew() ? '' : 'ro'}" ${boss || hasCrew() ? '' : 'disabled title="Your supervisor sets the points"'}>${EFFORTS.map(e => `<option value="${e}" ${effortOf(t) === e ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
          <div class="f"><label for="md-due">Due${pDue ? ` (by ${esc(fmtDay(pDue))})` : ''}</label><input id="md-due" type="date" class="inp" value="${esc(String(t.DueDate || '').slice(0, 10))}" ${pDue ? `max="${pDue}"` : ''} /></div>
          ${boss ? `<div class="f"><label for="md-owner">Assign to person</label><select id="md-owner" class="sel">${memOpts(t.OwnerMemberId)}</select>${ownToggle('md-ownall')}</div><div class="f"><label for="md-seat">Or seat</label><select id="md-seat" class="sel">${seatOpts}</select></div>` : ''}
        </div>
        ${effortOf(t) >= 13 && !kids.length ? '<div class="muted">13 points is a lot for one task. Think about breaking it down below.</div>' : ''}
        <div class="row">
          <label style="font-size:13px;"><input type="checkbox" id="md-cui" ${yes(t.IsCUI) ? 'checked' : ''} ${cuiLocked ? 'disabled' : ''} /> CUI${cuiLocked ? ' (only a lead can clear it, and not while the parent is CUI)' : ''}</label>
          ${boss ? `<label style="font-size:13px;"><input type="checkbox" id="md-pin" ${yes(t.IsPinned) ? 'checked' : ''} /> Pin to Board</label>` : ''}
          ${boss && openKids.length ? `<label style="font-size:13px;"><input type="checkbox" id="md-casc" /> Apply due date, lane, and CUI changes to ${openKids.length} open subtask${openKids.length > 1 ? 's' : ''}</label>` : ''}
        </div>
        <div class="f"><label for="md-note">Update note</label><input id="md-note" class="inp" maxlength="250" placeholder="Required for Blocked or Cancelled" /></div>
        <div class="row"><button type="button" class="btn pri" id="md-save" data-id="${t.Id}">Save changes</button><span class="muted">Every change is written to the timeline.</span></div></div>` : ''}
      ${!canEdit && !isQ ? '<div class="muted">You can view this task. Only the person doing it and their leads can change it.</div>' : ''}
      ${(() => { const gs = goalsFor(t, true); return gs.length ? `<div class="mgoals"><h4>Counts toward</h4>${gs.map(b => { const d = bodyOf(b), ts = wTasks(d), p = b.Kind === 'objective' && ts.length ? Math.round(ts.reduce((a, x) => a + taskPct(x), 0) / ts.length) : null; return `<div class="lr"><span><b>${esc(d.title || WNAME[b.Kind] || '')}</b> <span class="muted">${esc(WNAME[b.Kind] || '')}, ${esc(unitTitle(b.UnitId) || '')}${ts.length > 1 ? `, follows ${ts.length} tasks` : ''}</span></span>${p !== null ? `${bar(p, p >= 100 ? '#4b8f6b' : 'var(--acc)')}<b>${p}%</b>` : ''}</div>`; }).join('')}</div>` : ''; })()}
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;"><div class="ch"><h4>Timeline</h4>${effN > 1 ? `<div class="seg" role="group" aria-label="Timeline scope"><button type="button" data-tl="whole" aria-selected="${whole}">Whole effort (${effN} tasks)</button><button type="button" data-tl="one" aria-selected="${!whole}">This task</button></div>` : ''}</div>
        <div class="row"><input id="md-cmt" class="inp grow" maxlength="1000" placeholder="Add a comment everyone on this ${effN > 1 ? 'effort' : 'task'} can see..." /><button type="button" class="btn sm pri" id="md-cmt-go" data-id="${t.Id}">Comment</button></div>
        ${hist}</div>
      ${whoSees(t)}
      <details class="spver" id="md-ver" data-id="${t.Id}"${S.verOpen === num(t.Id) ? ' open' : ''}><summary>History: every saved change</summary><div id="md-ver-body">${verHtml(t.Id)}</div></details>
      ${canBreak(t) || (boss && !isQ && t.Kind !== 'Personal') ? `
        <hr style="border:0;border-top:1px solid var(--line);margin:2px 0;">
        <h4>Handed out (${kids.length})</h4>
        ${kids.map(k => `<div class="ch" style="font-size:13px;"><span>${k.Status === 'Done' ? '✓' : '○'} <button type="button" class="lnk" data-act="openModal" data-id="${k.Id}">${esc(k.Title)}</button> <span class="muted">${ownerOf(k)}</span></span><span class="row">${k.Status === 'Done' ? '' : dueChip(k)}<span class="chip">${esc(k.Status)}</span></span></div>`).join('')}
        <textarea id="sub-title" class="inp sub-ta" rows="2" maxlength="250" placeholder="Hand out a piece: what needs doing?" aria-label="New piece to hand out"></textarea>
        <div class="row">
          <select id="sub-owner" class="sel" style="width:auto;max-width:240px" aria-label="Who does it">${memOpts(0)}</select>
          <select id="sub-eff" class="sel" style="width:auto" aria-label="Size in points">${EFFORTS.map(e => `<option value="${e}" ${e === 2 ? 'selected' : ''}>${e} ${e === 1 ? 'point' : 'points'}</option>`).join('')}</select>
          <input id="sub-due" type="date" class="inp" style="width:auto" aria-label="Due" value="${esc(String(t.DueDate || '').slice(0, 10))}" ${t.DueDate ? `max="${esc(String(t.DueDate).slice(0, 10))}"` : ''} />
          <button type="button" class="btn sm pri" id="sub-add" data-pid="${t.Id}">Add</button>
          <button type="button" class="btn sm" data-act="breakdown" data-id="${t.Id}">Add several</button>
        </div>
        <div class="muted" style="font-size:12px">You can hand pieces to ${assignable().length > 1 ? 'your team and the teams under you' : 'yourself'}.</div>` : ''}
      ${(() => { const ow = S.members.find(x => num(x.Id) === num(t.OwnerMemberId)); return ow && decOn() && num(ow.Id) !== num(S.me.Id) && canRec(ow) ? `<div class="row" style="font-size:13px"><button type="button" class="btn sm" data-recdec="${ow.Id}" data-id="0" data-why="Achievement" data-task="${t.Id}" title="Start a decoration or award for ${esc(ow.Title)} based on this task">Put in for a decoration</button><span class="muted">Great work here? Start a decoration or award for ${esc(ow.Title)}.</span></div>` : ''; })()}
      ${canDel || (gave && isOpen(t.Status)) ? `<div class="row" style="border-top:1px solid var(--line);padding-top:8px">${gave && isOpen(t.Status) ? `<button type="button" class="btn sm" id="md-recall" data-id="${t.Id}" title="Take it back from ${esc(t.OwnerName || '')} and put it on your own dashboard">Take it back</button>` : ''}${canDel ? `<button type="button" class="btn sm" id="md-del" data-id="${t.Id}">Delete task${kids.length ? ` and ${kids.length} subtask${kids.length > 1 ? 's' : ''}` : ''}</button><span class="muted">Goes to the site recycle bin, so it can be restored.</span>` : ''}</div>` : ''}
    </div></div>`;
  };

