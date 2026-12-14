  /* ===================== Groups =====================
     Groups sit outside the chain of command: booster club, UCC, a holiday party committee, a short project.
     Public: anyone can join. Private: anyone can see it and ask to join; an owner approves. */
  const grpLive = (g) => !!g && String(g.Active) !== 'false' && g.Active !== false && !(g.EndDate && String(g.EndDate).slice(0, 10) < todayStr());
  const gmOf = (gid) => (S.gmem || []).filter(x => num(x.GroupId) === num(gid));
  const myGm = (gid) => gmOf(gid).filter(x => num(x.MemberId) === num(S.me.Id)).sort((a, b) => num(b.Id) - num(a.Id))[0];
  const inGrp = (gid) => (myGm(gid) || {}).Status === 'Member';
  const grpMembers = (gid) => { const last = {}; gmOf(gid).forEach(x => { if (!last[num(x.MemberId)] || num(x.Id) > num(last[num(x.MemberId)].Id)) last[num(x.MemberId)] = x; }); return Object.values(last); };
  const grpIn = (gid) => grpMembers(gid).filter(x => x.Status === 'Member');
  const ownsGrp = (gid) => adminView() || (inGrp(gid) && (myGm(gid) || {}).Role === 'Owner');
  // Moderators help run a group: they let people in, remove posts and replies, and remove members. Only owners change settings or roles.
  const modsGrp = (gid) => ownsGrp(gid) || (inGrp(gid) && (myGm(gid) || {}).Role === 'Moderator');
  // Group settings an owner picks. Blank means the default: any member hands out group tasks, only owners add people.
  const canTaskOthers = (g) => g.TaskBy === 'Owners' ? modsGrp(g.Id) : (inGrp(g.Id) || ownsGrp(g.Id));
  const canAddPeople = (g) => ownsGrp(g.Id) || (g.AddBy === 'All' && inGrp(g.Id));
  const grpTasks = (gid) => S.tasks.filter(t => num(t.GroupId) === num(gid));
  // Who can find a group: everyone, people under one team (Reach = 'unit:ID'), or nobody but its members (Reach = 'hidden').
  const grpVisible = (g) => { const r = String(g.Reach || 'all'); if (r === 'all' || adminView() || myGm(g.Id)) return true; if (r === 'hidden') return false;
    const uid = num(r.replace('unit:', '')); return !!uid && subtreeIds(uid).includes(num(S.me.UnitId)); };
  const reachLabel = (g) => { const r = String(g.Reach || 'all'); return r === 'all' ? '' : r === 'hidden' ? 'Invite only' : `Only ${unitTitle(num(r.replace('unit:', '')))}`; };
  const isAnnounce = (g) => g.Posting === 'Owners';
  const canPost = (g) => isAnnounce(g) ? ownsGrp(g.Id) : (inGrp(g.Id) || adminView());
  const postsOf = (gid) => (S.gposts || []).filter(x => num(x.GroupId) === num(gid) && !num(x.ReplyTo)).sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
  const repliesOf = (pid) => (S.gposts || []).filter(x => num(x.ReplyTo) === num(pid)).sort((a, b) => num(a.Id) - num(b.Id));
  // A post can be a task people take on ("Need 2 people Saturday"). Taking it makes a group task for you, linked by FromPostId.
  const takersOf = (pid) => S.tasks.filter(t => num(t.FromPostId) === num(pid) && t.Status !== 'Cancelled');
  const myTake = (pid) => takersOf(pid).find(t => num(t.OwnerMemberId) === num(S.me.Id));
  const canReply = (g) => inGrp(g.Id) || ownsGrp(g.Id);
  const takeHtml = (x, g, small) => {
    if (!num(x.Slots)) return '';
    const tk = takersOf(x.Id), left = Math.max(0, num(x.Slots) - tk.length), mine = myTake(x.Id), past = x.DueDate && daysLeft(x.DueDate) < 0;
    return `<div class="gtake"><span class="chip ${left ? 't-blue' : 't-grn'}">${left ? `${left} of ${num(x.Slots)} spot${num(x.Slots) === 1 ? '' : 's'} open` : 'Covered'}</span>${x.DueDate ? ` <span class="muted">by ${esc(fmtDay(x.DueDate))}</span>` : ''}
      ${tk.length && !small ? ` <span class="muted">Taken by ${tk.map(t => esc(t.OwnerName) + (t.Status === 'Done' ? ' (done)' : '')).join(', ')}</span>` : ''}
      ${mine ? ` <button type="button" class="lnk" data-act="openModal" data-id="${mine.Id}">You took this</button>${!small && isOpen(mine.Status) ? ` <button type="button" class="btn sm" data-gact="drop" data-gid="${g.Id}" data-rid="${mine.Id}">Drop it</button>` : ''}` : left && !past && canReply(g) ? ` <button type="button" class="btn sm pri" data-gact="take" data-gid="${g.Id}" data-rid="${x.Id}">Take it on</button>` : ''}</div>`;
  };
  const postHtml = (x, g) => {
    const reps = repliesOf(x.Id);
    return `<div class="gpost ${yes(x.Urgent) ? 'urg' : ''}"><div class="ch"><b>${esc(x.AuthorName)}</b><span class="muted" style="font-size:12px">${yes(x.Urgent) ? '<span class="chip t-red">Urgent</span> ' : ''}${num(x.Slots) ? '<span class="chip t-blue">Open task</span> ' : ''}${whenTxt(x.CreatedAt)}${num(x.AuthorId) === num(S.me.Id) || modsGrp(g.Id) ? ` <button type="button" class="lnk" data-gact="unpost" data-gid="${g.Id}" data-rid="${x.Id}">Remove</button>` : ''}</span></div>
      <div style="white-space:pre-wrap">${esc(x.Body)}</div>${takeHtml(x, g)}
      ${reps.length ? `<div class="greps">${reps.map(r => `<div class="grep"><b>${esc(r.AuthorName)}</b> <span class="muted" style="font-size:11.5px">${whenTxt(r.CreatedAt)}</span>${num(r.AuthorId) === num(S.me.Id) || modsGrp(g.Id) ? ` <button type="button" class="lnk" style="font-size:11.5px" data-gact="unpost" data-gid="${g.Id}" data-rid="${r.Id}">Remove</button>` : ''}<div style="white-space:pre-wrap">${esc(r.Body)}</div></div>`).join('')}</div>` : ''}
      ${canReply(g) ? `<div class="row grep-new"><input id="grr-${x.Id}" class="inp grow" maxlength="1000" placeholder="Reply${yes(x.Urgent) ? ' (e.g. On my way, I have jumper cables)' : ''}..." /><button type="button" class="btn sm" data-gact="reply" data-gid="${g.Id}" data-rid="${x.Id}">Reply</button></div>` : ''}</div>`;
  };
  const myGroups = () => (S.groups || []).filter(g => grpLive(g) && inGrp(g.Id)).sort(byTitle);
  const grpRequests = () => (S.groups || []).filter(g => grpLive(g) && modsGrp(g.Id)).flatMap(g => grpMembers(g.Id).filter(x => x.Status === 'Requested').map(x => ({ g, x })));
  const grpName = (gid) => ((S.groups || []).find(g => num(g.Id) === num(gid)) || {}).Title || 'Group';
  const privChip = (g) => (isAnnounce(g) ? '<span class="chip t-blue">Announcements</span>' : '') + (g.Privacy === 'Private' ? '<span class="chip">Private</span>' : '<span class="chip t-grn">Public</span>') + (reachLabel(g) ? `<span class="chip">${esc(reachLabel(g))}</span>` : '');
  const grpCard = (g, extra) => { const n = grpIn(g.Id).length, open = grpTasks(g.Id).filter(t => isOpen(t.Status)).length;
    return `<div class="gcard" style="--c:${COLOR_HEX[g.Color || ''] || COLOR_HEX['']}"><div class="ch"><button type="button" class="lnk gt" data-gopen="${g.Id}">${esc(g.Title)}</button><span class="row" style="gap:4px">${privChip(g)}</span></div>
      <div class="muted gd">${esc(g.Description || '')}</div>
      <div class="row" style="font-size:12.5px"><span class="muted">${n} ${n === 1 ? 'member' : 'members'}${inGrp(g.Id) && open ? ` · ${open} open ${open === 1 ? 'task' : 'tasks'}` : ''}${g.EndDate ? ` · ends ${esc(fmtDay(g.EndDate))}` : ''}</span><span class="grow"></span>${extra || ''}</div></div>`; };
  const joinBtn = (g) => { const r = myGm(g.Id);
    if (r && r.Status === 'Member') return '<span class="chip t-grn">Member</span>';
    if (r && r.Status === 'Requested') return `<span class="chip t-amb">Requested</span><button type="button" class="btn sm" data-gact="cancel" data-gid="${g.Id}">Cancel</button>`;
    return g.Privacy === 'Private' ? `<button type="button" class="btn sm" data-gact="ask" data-gid="${g.Id}">Ask to join</button>` : `<button type="button" class="btn sm pri" data-gact="join" data-gid="${g.Id}">Join</button>`; };
  const reqRow = ({ g, x }, showGroup) => `<div class="ch gq"><span><b>${esc(x.MemberName)}</b> ${esc(teamOfName(x.MemberId))} wants to join${showGroup ? ` <b>${esc(g.Title)}</b>` : ''}</span><span class="row"><button type="button" class="btn sm pri" data-gact="approve" data-gid="${g.Id}" data-rid="${x.Id}">Approve</button><button type="button" class="btn sm" data-gact="decline" data-gid="${g.Id}" data-rid="${x.Id}">Decline</button></span></div>`;
  const teamOfName = (mid) => { const m = S.members.find(y => num(y.Id) === num(mid)); return m && m.TeamName ? `(${m.TeamName})` : ''; };
  const renderGroups = () => {
    if (S.missingLists.has(L.groups) || S.missingLists.has(L.gmem)) return `<div class="solo"><div class="card"><h3>Groups</h3><div class="focus" style="font-size:13px">The Ech_Groups and Ech_GroupMembers lists are not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add them with the list checker.'}</div></div></div>`;
    const sel = (S.groups || []).find(g => num(g.Id) === num(S.grp));
    if (sel) return renderGrpPage(sel);
    const mine = myGroups(), reqs = grpRequests(), q = String(S.gq || '').toLowerCase().trim();
    const others = (S.groups || []).filter(g => grpLive(g) && !inGrp(g.Id) && grpVisible(g) && (!q || `${g.Title} ${g.Description || ''}`.toLowerCase().includes(q))).sort((a, b) => grpIn(b.Id).length - grpIn(a.Id).length || byTitle(a, b));
    return `<div class="ch"><div><h2 style="font-size:21px">Groups</h2><div class="muted">Clubs, councils, committees and short projects that cross teams. Public groups anyone can join. Private groups you ask to join.</div></div><button type="button" class="btn pri" data-gact="new">Start a group</button></div>
      ${reqs.length ? `<div class="card"><h3>Waiting for you (${reqs.length})</h3>${reqs.map(r => reqRow(r, true)).join('')}</div>` : ''}
      <div class="card"><h3>My groups (${mine.length})</h3>${mine.length ? `<div class="ggrid">${mine.map(g => grpCard(g, (myGm(g.Id) || {}).Role === 'Owner' ? '<span class="chip">Owner</span>' : '')).join('')}</div>` : '<div class="muted">You are not in any groups yet. Find one below, or start one.</div>'}</div>
      <div class="card"><div class="ch"><h3>Find a group</h3><input id="g-q" class="inp" style="max-width:260px" placeholder="Search groups" value="${esc(S.gq || '')}" aria-label="Search groups" /></div>
        ${others.length ? `<div class="ggrid">${others.map(g => grpCard(g, joinBtn(g))).join('')}</div>` : `<div class="muted">${q ? 'No groups match that.' : 'You are in every group there is.'}</div>`}</div>`;
  };
  const renderGrpPage = (g) => {
    const me = inGrp(g.Id), own = ownsGrp(g.Id), mem = grpIn(g.Id).sort((a, b) => (a.Role === 'Owner' ? 0 : 1) - (b.Role === 'Owner' ? 0 : 1) || String(a.MemberName).localeCompare(String(b.MemberName)));
    const reqs = grpMembers(g.Id).filter(x => x.Status === 'Requested').map(x => ({ g, x })), tasks = grpTasks(g.Id), open = tasks.filter(t => isOpen(t.Status)).sort((a, b) => String(a.DueDate || '9').localeCompare(String(b.DueDate || '9'))), doneN = tasks.length - open.length;
    const canSee = me || own || g.Privacy !== 'Private';
    const owners = mem.filter(x => x.Role === 'Owner').map(x => x.MemberName);
    const notIn = S.members.filter(m => !mem.some(x => num(x.MemberId) === num(m.Id))).sort(byRank);
    return `<div class="ch"><div><button type="button" class="lnk" data-gopen="0">‹ All groups</button><h2 style="font-size:21px;margin-top:4px">${esc(g.Title)} ${privChip(g)}</h2>
        <div class="muted">${esc(g.Description || '')}</div><div class="muted" style="font-size:12.5px">Run by ${esc(owners.join(', ') || g.OwnerName || 'nobody yet')}${g.EndDate ? ` · ends ${esc(fmtDay(g.EndDate))}` : ''}</div></div>
      <div class="row">${me ? '' : joinBtn(g)}${own ? `<button type="button" class="btn" data-gact="edit" data-gid="${g.Id}">Edit</button>` : ''}${me ? `<button type="button" class="btn" data-gact="leave" data-gid="${g.Id}">Leave</button>` : ''}</div></div>
      ${modsGrp(g.Id) && reqs.length ? `<div class="card"><h3>Asking to join (${reqs.length})</h3>${reqs.map(r => reqRow(r, false)).join('')}</div>` : ''}
      ${canSee && (canPost(g) || postsOf(g.Id).length) ? `<div class="card"><div class="ch"><h3>${isAnnounce(g) ? 'Announcements' : 'Posts'}</h3>${isAnnounce(g) ? '<span class="muted">Only owners post here. Everyone in the group sees it beside their queue.</span>' : ''}</div>
        ${canPost(g) ? `<div class="gpost-new"><textarea id="gp-body" class="inp" rows="2" maxlength="1000" placeholder="${isAnnounce(g) ? 'Share an announcement or a volunteer opportunity' : 'Post to the group'}"></textarea><div class="row"><label class="row" style="font-size:13px"><input type="checkbox" id="gp-urgent" /> Urgent (needs help today)</label><label class="row" style="font-size:13px" title="People can press Take it on. It then shows in their group tasks so they can keep track of it."><input type="checkbox" id="gp-take" /> People can take it on</label><span class="row gp-takeo"><input id="gp-slots" type="number" min="1" max="99" value="1" class="inp" style="width:64px" aria-label="How many people" title="How many people" /><input id="gp-due" type="date" class="inp" style="width:150px" aria-label="By when" /></span><span class="grow"></span><button type="button" class="btn pri" data-gact="post" data-gid="${g.Id}">Post</button></div></div>` : ''}
        ${postsOf(g.Id).slice(0, 15).map(x => postHtml(x, g)).join('') || '<div class="muted">Nothing posted yet.</div>'}</div>` : ''}
      ${!canSee ? `<div class="card"><div class="muted">This group is private. Ask to join and an owner will let you in. ${mem.length} ${mem.length === 1 ? 'person is' : 'people are'} in it.</div></div>` : `<div class="cols2"><div class="stk">
        <div class="card"><div class="ch"><h3>Tasks (${open.length} open${doneN ? `, ${doneN} done` : ''})</h3></div>
          ${me || own ? `<div class="row gadd"><input id="gt-title" class="inp grow" maxlength="200" placeholder="New task for the group" /><select id="gt-who" class="sel" aria-label="Who">${mem.filter(x => canTaskOthers(g) || num(x.MemberId) === num(S.me.Id)).map(x => `<option value="${x.MemberId}" ${num(x.MemberId) === num(S.me.Id) ? 'selected' : ''}>${esc(x.MemberName)}</option>`).join('')}</select><input id="gt-due" type="date" class="inp" style="width:150px" aria-label="Due" /><button type="button" class="btn pri" data-gact="task" data-gid="${g.Id}">Add</button></div>` : ''}
          ${open.map(t => `<div class="ch gq"><span><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button> <span class="muted">${esc(t.OwnerName || '')}</span></span>${t.DueDate ? `<span class="chip ${daysLeft(t.DueDate) < 0 ? 't-red' : ''}">${esc(fmtDay(t.DueDate))}</span>` : ''}</div>`).join('') || '<div class="muted">No open tasks.</div>'}
          ${me && !hasCol(S.tasks, 'GroupId') && S.tasks.length ? '<div class="focus" style="font-size:12.5px">Group tasks need the GroupId column on Ech_Tasks. A site owner can add it from Admin, then the list checker.</div>' : ''}</div>
      </div><div class="stk">
        <div class="card"><h3>Members (${mem.length})</h3>${mem.map(x => `<div class="ch gq"><span>${esc(x.MemberName)} <span class="muted">${esc(teamOfName(x.MemberId))}</span>${x.Role === 'Owner' ? ' <span class="chip">Owner</span>' : x.Role === 'Moderator' ? ' <span class="chip t-blue">Moderator</span>' : ''}</span>${memBtns(g, x, own)}</div>`).join('')}
          ${canAddPeople(g) ? `<div class="row" style="margin-top:8px"><select id="ga-who" class="sel grow" aria-label="Add someone"><option value="">Add someone...</option>${notIn.map(m => `<option value="${m.Id}">${esc(m.Title)}${m.TeamName ? ` (${esc(m.TeamName)})` : ''}</option>`).join('')}</select><button type="button" class="btn" data-gact="add" data-gid="${g.Id}">Add</button></div>` : ''}</div>
      </div></div>`}`;
  };
  // Buttons beside a member: owners change roles and remove anyone but themselves; moderators remove plain members.
  const memBtns = (g, x, own) => { if (num(x.MemberId) === num(S.me.Id)) return ''; const b = (act, lbl) => `<button type="button" class="btn sm" data-gact="${act}" data-gid="${g.Id}" data-rid="${x.Id}">${lbl}</button>`;
    if (own) return `<span class="row">${x.Role === 'Owner' ? (grpIn(g.Id).filter(y => y.Role === 'Owner').length > 1 ? b('demote', 'Make member') : '') : b('own', 'Make owner') + (x.Role === 'Moderator' ? b('demote', 'Make member') : b('mod', 'Make moderator'))}${b('rm', 'Remove')}</span>`;
    return modsGrp(g.Id) && !['Owner', 'Moderator'].includes(x.Role) ? `<span class="row">${b('rm', 'Remove')}</span>` : ''; };
  const reachOpts = (g) => { const ids = []; let u = num(S.me.UnitId); for (let i = 0; i < 40 && u; i++) { ids.push(u); u = parentOf(u); }
    const cur = g ? String(g.Reach || '') : ''; if (cur.startsWith('unit:') && !ids.includes(num(cur.slice(5)))) ids.push(num(cur.slice(5)));
    return ids.map(id => `<option value="unit:${id}" ${cur === 'unit:' + id ? 'selected' : ''}>Only people in ${esc(unitTitle(id))}</option>`).join(''); };
  const renderGrpModal = () => {
    const g = S.modal.id ? (S.groups || []).find(x => num(x.Id) === num(S.modal.id)) : null, c0 = g ? g.Color || '' : 'blue';
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Group">
      <div class="ch"><h3>${g ? 'Edit group' : 'Start a group'}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="f"><label for="gr-title">Name</label><input id="gr-title" class="inp" maxlength="120" value="${esc(g ? g.Title : '')}" placeholder="e.g. Booster Club" /></div>
      <div class="f"><label for="gr-desc">What it is for</label><textarea id="gr-desc" class="inp" rows="3" maxlength="500">${esc(g ? g.Description || '' : '')}</textarea></div>
      <div class="f"><label>Who can join</label>
        <label class="qsw"><input type="radio" name="gr-priv" value="Public" ${!g || g.Privacy !== 'Private' ? 'checked' : ''} /><span><b>Public</b><span class="muted">Anyone can find it and join.</span></span></label>
        <label class="qsw"><input type="radio" name="gr-priv" value="Private" ${g && g.Privacy === 'Private' ? 'checked' : ''} /><span><b>Private</b><span class="muted">Anyone can find it and ask to join. An owner approves.</span></span></label></div>
      <div class="f"><label>Who can post</label>
        <label class="qsw"><input type="radio" name="gr-post" value="All" ${!g || g.Posting !== 'Owners' ? 'checked' : ''} /><span><b>Everyone in the group</b><span class="muted">A club, a project team, a help bulletin.</span></span></label>
        <label class="qsw"><input type="radio" name="gr-post" value="Owners" ${g && g.Posting === 'Owners' ? 'checked' : ''} /><span><b>Only owners (announcements)</b><span class="muted">Members read; owners broadcast. Volunteer opportunities, shirt's notes.</span></span></label></div>
      <div class="f"><label for="gr-reach">Who can find it</label><select id="gr-reach" class="sel"><option value="all">Everyone on Echelon</option>${reachOpts(g)}<option value="hidden" ${g && g.Reach === 'hidden' ? 'selected' : ''}>Nobody. Invite only (owners add people)</option></select></div>
      <div class="f"><label>Who can hand out group tasks</label>
        <label class="qsw"><input type="radio" name="gr-task" value="All" ${!g || g.TaskBy !== 'Owners' ? 'checked' : ''} /><span><b>Everyone in the group</b><span class="muted">Any member can give a group task to any other member.</span></span></label>
        <label class="qsw"><input type="radio" name="gr-task" value="Owners" ${g && g.TaskBy === 'Owners' ? 'checked' : ''} /><span><b>Owners and moderators</b><span class="muted">Members can still add tasks for themselves.</span></span></label></div>
      <div class="f"><label>Who can add people</label>
        <label class="qsw"><input type="radio" name="gr-add" value="Owners" ${!g || g.AddBy !== 'All' ? 'checked' : ''} /><span><b>Only owners</b><span class="muted">Others join, or ask to join if it is private.</span></span></label>
        <label class="qsw"><input type="radio" name="gr-add" value="All" ${g && g.AddBy === 'All' ? 'checked' : ''} /><span><b>Any member</b><span class="muted">Members can add people straight in, even to a private group.</span></span></label></div>
      <div class="muted" style="font-size:12.5px">Owners can make someone a moderator from the member list. Moderators let people in, remove posts and replies, and remove members.</div>
      <div class="fg"><div class="f"><label for="gr-end">Ends (optional)</label><input id="gr-end" type="date" class="inp" value="${esc(g ? String(g.EndDate || '').slice(0, 10) : '')}" /></div>
        <div class="f"><label>Color</label><div class="sws">${COLORS.map(c => `<button type="button" class="sw ${c0 === c ? 'on' : ''}" data-grc="${c}" style="--c:${COLOR_HEX[c]}" aria-label="${c || 'Plain'}"></button>`).join('')}</div><input type="hidden" id="gr-color" value="${esc(c0)}" /></div></div>
      <div class="row"><button type="button" class="btn pri" id="gr-save" data-id="${g ? g.Id : ''}">${g ? 'Save' : 'Start the group'}</button>${g ? `<button type="button" class="btn" data-gact="close" data-gid="${g.Id}">Close the group</button>` : ''}</div>
    </div></div>`;
  };
  // Beside the queue: what my groups need from me, kept apart from mission work.
  const groupsSide = () => { const mine = myGroups(), reqs = grpRequests(); if (!mine.length && !reqs.length) return '';
    const ids = new Set(mine.map(g => num(g.Id))), since = addDays(-7);
    const tasks = S.tasks.filter(t => ids.has(num(t.GroupId)) && isOpen(t.Status) && num(t.OwnerMemberId) === num(S.me.Id)).sort((a, b) => String(a.DueDate || '9').localeCompare(String(b.DueDate || '9')));
    const posts = (S.gposts || []).filter(x => ids.has(num(x.GroupId)) && !num(x.ReplyTo) && (localDay(x.CreatedAt || '') >= since || (num(x.Slots) > takersOf(x.Id).length && !(x.DueDate && daysLeft(x.DueDate) < 0)))).sort((a, b) => (yes(b.Urgent) - yes(a.Urgent)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt))).slice(0, 4);
    const open = ui.grpOpen !== false;
    return `<details class="card side-grp" ${open ? 'open' : ''}><summary><b>Your groups</b> <span class="muted">${tasks.length ? `${tasks.length} for you` : `${mine.length} ${mine.length === 1 ? 'group' : 'groups'}`}${reqs.length ? ` · ${reqs.length} waiting` : ''}</span></summary>
      ${reqs.length ? `<button type="button" class="lnk" data-nav="groups">${reqs.length} ${reqs.length === 1 ? 'person wants' : 'people want'} to join</button>` : ''}
      ${posts.map(x => `<div class="gpost sm ${yes(x.Urgent) ? 'urg' : ''}"><div class="muted" style="font-size:11.5px">${yes(x.Urgent) ? '<b style="color:#b91c1c">Urgent</b> · ' : ''}<button type="button" class="lnk" data-gopen="${x.GroupId}">${esc(grpName(x.GroupId))}</button> · ${esc(x.AuthorName)}</div><div class="gp-clip">${esc(x.Body)}</div>${takeHtml(x, (S.groups || []).find(g => num(g.Id) === num(x.GroupId)) || { Id: x.GroupId }, true)}${repliesOf(x.Id).length ? `<button type="button" class="lnk" style="font-size:11.5px" data-gopen="${x.GroupId}">${repliesOf(x.Id).length} repl${repliesOf(x.Id).length === 1 ? 'y' : 'ies'}</button>` : ''}</div>`).join('')}
      ${tasks.length ? `<div class="wg-sub">Your group tasks</div>${tasks.map(t => `<div class="ch gq"><span><button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button><span class="muted" style="display:block;font-size:11.5px">${esc(grpName(t.GroupId))}${t.DueDate ? ` · ${esc(fmtDay(t.DueDate))}` : ''}</span></span><button type="button" class="btn sm" data-act="done" data-type="task" data-id="${t.Id}">Done</button></div>`).join('')}` : ''}
      <div class="row" style="flex-wrap:wrap;gap:4px;margin-top:4px">${mine.map(g => `<button type="button" class="chip gchip" data-gopen="${g.Id}" style="--c:${COLOR_HEX[g.Color || ''] || COLOR_HEX['']}">${esc(g.Title)}</button>`).join('')}</div></details>`; };

