  const wireEvents = () => {
    root.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { if (b.dataset.nav === 'new') { S.newKind = null; S.ntKeep = null; } const k = b.dataset.nav, tg = tabGroups()[k]; S.view = tg ? (lastSub()[k] || (tg[0] || [])[0] || 'queue') : k; const g = groupOf(S.view); if (g) lastSub()[g] = S.view; { const tt = g === 'status' && tabOfView(S.view); if (tt && tt[2]) lastSub()['sub:' + tt[0]] = S.view; } S.q = ''; S.modal = null; if (b.dataset.admcard) S.admGoTo = b.dataset.admcard; render(); });
    on('ech-ref', async () => { toast('Refreshing...'); await loadAll({ full: true }); });
    if ($('rec-scope')) $('rec-scope').onchange = () => { teamScopeSet(num($('rec-scope').value)); render(); };
    if ($('acc-who')) $('acc-who').onchange = () => { S.recWho = $('acc-who').value; render(); };
    root.querySelectorAll('[data-recsc]').forEach(b => b.onclick = () => { S.recScope = num(b.dataset.recsc); if (S.view !== 'snapshot') { S.recTab = 'accounts'; S.view = 'records'; } S.modal = null; render(); });
    root.querySelectorAll('details.acc-more').forEach(d => { d.ontoggle = () => { S.accChaseOpen = d.open; }; });
    { const d = $('acc-chart-card'); if (d) d.ontoggle = () => { S.recChase = d.open; }; }
    root.querySelectorAll('details.wi-new').forEach(d => { d.ontoggle = () => { S.wiOpen = d.open; }; });
    // Nudge: one task on the person's dashboard listing everything they owe.
    const nudge = async (m) => { const x = accChase([m]).them[0]; if (!x) return false;
      const list = x.owe.map(o => `- ${o.a}: ${o.why}`).join('\n');
      const t = await spCreate(L.tasks, Object.assign({ Title: (NUDGE + x.owe.map(o => o.a).join(', ')).slice(0, 250), Kind: 'Task', Lane: 'Admin', Priority: x.owe.some(o => o.k === 'over') || x.old >= 14 ? 'High' : 'Normal', Status: 'Open', DueDate: dueDefault(3),
        OwnerMemberId: num(m.Id), OwnerName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', AssignedSeatId: 0, Effort: 1, CompletedAt: '',
        Details: `${S.me.Title} asked you to take care of these:\n${list}\n\nAccounts: update them on My log (Where is it at? or Logged in today). Checklists and tasks: finish them as usual. Then mark this done.` }, dlgCols()));
      if (t && t.Id) await logUpdate(t.Id, 'Created', `${asWho()} nudged ${m.Title} about paperwork`); return true; };
    root.querySelectorAll('[data-accnudge]').forEach(b => b.onclick = () => run(async () => { const m = memById(b.dataset.accnudge); if (!m || !canRec(m)) return toast('Only their supervisors can nudge them');
      if (!(await nudge(m))) return toast('Nothing owed'); await loadAll(); toast(`Nudged ${m.Title}`); }, b));
    root.querySelectorAll('[data-accnudgeall]').forEach(b => b.onclick = () => run(async () => { const ids = String(b.dataset.ids).split(',').map(num).filter(Boolean), ms = ids.map(memById).filter(m => m && canRec(m));
      if (!ms.length || !confirm(`Put a paperwork task on the dashboard of ${ms.length} people (${ms.map(m => m.Title).join(', ')})?`)) return;
      let n = 0; for (const m of ms) { b.textContent = `Nudging ${n + 1}/${ms.length}...`; if (await nudge(m)) n++; } await loadAll(); toast(`Nudged ${n} people`); }, b));
    root.querySelectorAll('[data-offcall]').forEach(b => b.onclick = () => { S.modal = { type: 'offCall', office: b.dataset.offcall }; render(); });
    // Saved in Ech_Shared, merged into what is there now, so two leads logging calls to different offices keep both.
    const ocCur = (cur) => Object.assign({}, cur.offCalls && typeof cur.offCalls === 'object' ? cur.offCalls : (orgCfg().offCalls || {}));
    on('oc-go', async () => { const o = S.modal.office, call = { on: $('oc-on').value || todayStr(), note: $('oc-note').value.trim().slice(0, 300), next: $('oc-next').value || '', by: S.me.Title };
      await saveShared((cur) => { const all = ocCur(cur); all[o] = call; return { offCalls: all }; }); S.modal = null; await loadAll(); toast(`Call to ${o} saved`); });
    on('oc-clear', async () => { const o = S.modal.office; await saveShared((cur) => { const all = ocCur(cur); delete all[o]; return { offCalls: all }; }); S.modal = null; await loadAll(); toast('Cleared'); });
    on('snap-print', () => snapPrint());
    root.querySelectorAll('[data-accnotdup]').forEach(b => b.onclick = () => run(async () => { const n = b.dataset.accnotdup, names = accAllNames(), ok2 = new Set(orgCfg().accNotDup || []);
      names.filter(x => x !== n && (accNorm(x) === accNorm(n) || accNorm(x).startsWith(accNorm(n)) || accNorm(n).startsWith(accNorm(x)))).forEach(x => ok2.add([x, n].sort().join('|')));
      await saveOrgCfg({ accNotDup: [...ok2].slice(-200) }); render(); toast(`${n} is no longer flagged`); }, b));
    on('accreg-save', async () => { if (!isAdmin()) return toast('Only Echelon admins keep this list');
      const ren = [...root.querySelectorAll('.accreg-ren')].map(x => [x.dataset.from, x.value.trim().slice(0, 40)]).filter(([f, t]) => t && t !== f);
      const into = ren.concat([...root.querySelectorAll('.accreg-into')].map(x => [x.dataset.from, x.value]).filter(([f, t]) => t && t !== f && !ren.some(([r]) => r === f)));
      const add = $('accreg-new').value.split(',').map(x => x.trim().slice(0, 40)).filter(Boolean);
      let reg = [...root.querySelectorAll('.accreg-on:checked')].map(x => x.value).concat(add).concat(into.map(([, t]) => t));
      reg = [...new Set(reg.filter(x => !into.some(([f]) => f === x)))].sort((a, b) => a.localeCompare(b));
      for (const [f, t] of into) {
        await pool((S.accts || []).filter(x => x.Account === f), x => spUpdate(L.accts, x.Id, { Account: t }));
        for (const u of S.units) { const c = unitCfg(u.Id), l = c.accounts || [], st = c.accSet || {}; if (!l.includes(f) && !st[f]) continue;
          const nl = [...new Set(l.map(x => x === f ? t : x))], ns = Object.assign({}, st); if (ns[f]) { if (!ns[t]) ns[t] = ns[f]; delete ns[f]; }
          await accCfgSave(u.Id, { accounts: nl, accSet: ns }); } }
      await saveOrgCfg({ accReg: reg, accGone: (orgCfg().accGone || []).filter(x => !reg.includes(x)) }); await loadAll(); toast(into.length ? `Saved, merged ${into.length}` : 'Saved'); });
    // Admins: delete an account type for good. Every team loses the column and every record of it goes to the site recycle bin.
    root.querySelectorAll('[data-accregdel]').forEach(b => b.onclick = () => run(async () => { if (!isAdmin()) return toast('Only Echelon admins can do this');
      const a = b.dataset.accregdel, recs = (S.accts || []).filter(x => x.Account === a), teams = S.units.filter(u => { const c = unitCfg(u.Id); return (c.accounts || []).includes(a) || (c.accSet || {})[a] || (c.accOff || []).includes(a); });
      if (!confirm(`Delete ${a} for good? It comes off ${teams.length} team${teams.length === 1 ? '' : 's'} and the site's list, and its ${recs.length} record${recs.length === 1 ? '' : 's'} go to the site recycle bin (a site owner can bring them back from there).`)) return;
      b.textContent = 'Deleting...'; await pool(recs, x => spRecycle(L.accts, x.Id, 'Delete account record'), 3);
      for (const u of teams) { const c = unitCfg(u.Id), st = Object.assign({}, c.accSet || {}); delete st[a]; const patch = { accSet: st, accOff: (c.accOff || []).filter(x => x !== a) }; if (Array.isArray(c.accounts)) patch.accounts = c.accounts.filter(x => x !== a); await accCfgSave(u.Id, patch); }
      const reg = accReg(); await saveOrgCfg(Object.assign({ accGone: [...new Set((orgCfg().accGone || []).concat([a]))].slice(0, 100) }, reg && reg.includes(a) ? { accReg: reg.filter(x => x !== a) } : {}));
      await loadAll(); toast(`${a} deleted: ${recs.length} record${recs.length === 1 ? '' : 's'}, ${teams.length} team${teams.length === 1 ? '' : 's'}`); }, b));
    root.querySelectorAll('[data-namesort]').forEach(sel => sel.onchange = () => run(async () => { await savePrefsNow({ nameSort: sel.value }); render(); toast(`Names sorted by ${(NAME_SORTS.find(([k]) => k === sel.value) || ['', 'rank'])[1].toLowerCase()}`); }));
    root.querySelectorAll('[data-rtab]').forEach(b => b.onclick = () => { S.recTab = b.dataset.rtab; render(); });
    root.querySelectorAll('[data-recacc]').forEach(b => b.onclick = () => { S.modal = { type: 'recAcc', mid: num(b.dataset.recacc), acc: b.dataset.acc }; render(); });
    root.querySelectorAll('[data-recperf]').forEach(b => b.onclick = () => { S.modal = { type: 'recPerf', mid: num(b.dataset.recperf), kind: b.dataset.kind || '' }; render(); });
    root.querySelectorAll('.rp-skip').forEach(c => c.onchange = () => run(async () => { const uid = num(S.recSc); if (!canAccCols(uid)) return toast('Only leads over this team and admins can change this');
      const l = [...root.querySelectorAll('.rp-skip:checked')].map(x => x.value); await accCfgSave(uid, { perfSkip: l }); await loadAll(); toast(l.length ? `${l.join(' and ')} left out of feedback` : 'Everyone is counted for feedback'); }));
    root.querySelectorAll('[data-rectr]').forEach(b => b.onclick = () => { S.modal = { type: 'recTr', mid: num(b.dataset.rectr) }; render(); });
    root.querySelectorAll('[data-recdec]').forEach(b => b.onclick = () => { S.modal = { type: 'recDec', mid: num(b.dataset.recdec), id: num(b.dataset.id), why: b.dataset.why || '', task: num(b.dataset.task) }; render(); });
    root.querySelectorAll('[data-decno]').forEach(b => b.onclick = () => run(async () => { const m = S.members.find(x => num(x.Id) === num(b.dataset.decno)); if (!m || !canRec(m)) return;
      await spCreate(L.decs, { Title: `${m.Title}: end of tour`, MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Award: 'End-of-tour decoration', Reason: b.dataset.why || 'PCS', Status: 'Not recommended', PeriodStart: '', PeriodEnd: '', DueDate: '', Note: '', UpdatedBy: asWho() });
      await loadAll(); toast(`Marked not recommended for ${m.Title}`); }, b));
    on('dc-save', async (btn) => { const m = S.members.find(x => num(x.Id) === num(S.modal.mid)), id = num(btn.dataset.id), award = $('dc-award').value.trim(); if (!canRec(m)) return toast('Only their supervisors and admins can change this');
      if (!award) return fieldErr('dc-award', 'Name the decoration or award');
      const body = { Title: `${m.Title}: ${award}`.slice(0, 250), MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Award: award, Reason: $('dc-why').value, Status: $('dc-st').value,
        PeriodStart: $('dc-from').value || '', PeriodEnd: $('dc-to').value || '', DueDate: $('dc-due').value || '', Note: $('dc-note').value.trim().slice(0, 200), UpdatedBy: asWho() };
      if (hasCol(S.decs || [], 'TaskIds') || (await listCols(L.decs)).has('TaskIds')) body.TaskIds = [...root.querySelectorAll('.dc-task:checked')].map(c => num(c.value)).join(',');
      if (id) await spUpdate(L.decs, id, body); else await spCreate(L.decs, body);
      S.modal = null; await loadAll(); toast(`${award} saved for ${m.Title}`); });
    on('dc-del', async (btn) => { if (!confirm('Remove this decoration or award?')) return; await spRecycle(L.decs, num(btn.dataset.id), 'Remove decoration'); S.modal = null; await loadAll(); toast('Removed'); });
    root.querySelectorAll('[data-recduty]').forEach(b => b.onclick = () => { S.modal = { type: 'recDuty', mid: num(b.dataset.recduty), id: num(b.dataset.id) }; render(); });
    const recWho = () => S.members.find(x => num(x.Id) === num(S.modal.mid));
    on('ra-save', async () => {
      const m = recWho(), a = S.modal.acc || ($('ra-name') ? accCanon($('ra-name').value) : ''); if (!canRecOwn(m) && !accSelf(m, a)) return toast('Only their supervisors and admins can change this');
      if (!canRecOwn(m) && $('ra-st').value === 'Not needed') return toast('Only a supervisor can set Not needed');
      if (!a) return fieldErr('ra-name', 'Name the account'); const r = accOf(m.Id, a);
      const body = { Title: `${m.Title}: ${a}`, MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Account: a, Status: $('ra-st').value, ...($('ra-exp') ? { Expires: $('ra-exp').value || '' } : r ? {} : { Expires: '' }), Note: $('ra-note').value.trim().slice(0, 200), UpdatedBy: asWho() };
      if ($('ra-login')) { if (!(await listCols(L.accts)).has('LastLogin')) return toast('Login dates need a new column. An admin can add it: Admin, list checker, Add what\'s missing.'); body.LastLogin = $('ra-login').value || ''; }
      if (r) await spUpdate(L.accts, r.Id, body); else await spCreate(L.accts, body);
      S.modal = null; await loadAll(); toast(`${a} saved for ${m.Title}`);
    });
    root.querySelectorAll('[data-merge]').forEach(b => b.onclick = () => { S.modal = { type: 'merge', id: num(b.dataset.merge), whole: !!b.dataset.whole }; render(); });
    on('mg-go', async (btn) => { const t = taskById(S.modal.id), pick = root.querySelector('[name=mg-to]:checked'), u = pick && taskById(pick.value); if (!t || !u) return toast('Pick the task from above');
      const r = await doMerge(t, S.modal.whole, u, btn); S.modal = null; await loadAll(); toast(`Merged into ${u.Title}: ${r.moved} moved${r.folded ? `, ${r.folded} already had it` : ''}`); });
    on('ra-today', () => { $('ra-login').value = todayStr(); });
    // Logged in today, from My log or My dashboard.
    root.querySelectorAll('[data-acclog]').forEach(b => b.onclick = () => run(async () => { const a = b.dataset.acclog, me = S.me; if (!accLogSelf(me, a)) return;
      if (!(await listCols(L.accts)).has('LastLogin')) return toast('Login dates need a new column. An admin can add it: Admin, list checker, Add what\'s missing.');
      const r = accOf(me.Id, a), body = { LastLogin: todayStr(), UpdatedBy: asWho() };
      if (r) await spUpdate(L.accts, r.Id, body); else await spCreate(L.accts, Object.assign({ Title: `${me.Title}: ${a}`, MemberId: num(me.Id), MemberName: me.Title, UnitId: num(me.UnitId), Account: a, Status: 'Active', Expires: '', Note: '' }, body));
      await loadAll(); toast(`${a}: logged in today`); }, b));
    // Account columns (supervisors): add or change one, and the Waiting on list.
    root.querySelectorAll('[data-acccol]').forEach(b => b.onclick = () => { S.modal = { type: 'accCol', uid: S.recSc, acc: b.dataset.acccol }; render(); });
    root.querySelectorAll('[data-accmove]').forEach(b => b.onclick = () => run(async () => { const uid = num(S.recSc), a = b.dataset.accmove; if (!canAccCols(uid)) return;
      const l = accTypes(uid).slice(), i = l.indexOf(a), j = i + num(b.dataset.dir); if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]];
      await accCfgSave(uid, { accounts: l }); await loadAll(); }));
    on('acc-waitbtn', () => { S.modal = { type: 'accWait', uid: S.recSc }; render(); });
    const accCfgSave = (uid, patch) => saveUnitCfg(uid, patch);
    on('aw-go', async () => { const uid = num(S.modal.uid); if (!canAccCols(uid)) return toast('Only leads over this team and admins can change this');
      const l = [...new Set($('aw-list').value.split(',').map(x => x.trim().slice(0, 30)).filter(Boolean))].slice(0, 15);
      await saveUnitCfg(uid, { accWait: l.length ? l : undefined }); S.modal = null; await loadAll(); toast('Waiting on list saved'); });
    on('ac-colgo', async () => { const uid = num(S.modal.uid); if (!canAccCols(uid)) return toast('Only leads over this team and admins can change this');
      const a = S.modal.acc || ($('ac-name') ? accCanon($('ac-name').value) : ''); if (!a) return fieldErr('ac-name', 'Name the account');
      const ends = !!($('ac-ends') && $('ac-ends').checked);
      const c = unitCfg(uid), list = accTypes(uid).filter(x => x !== a), pos = $('ac-pos') ? Math.max(0, Math.min(list.length, num($('ac-pos').value))) : list.length; list.splice(pos, 0, a);
      let color = (root.querySelector('[name=ac-color]:checked') || {}).value || '';
      if (color === 'own') { color = hexNorm($('ac-hex') && $('ac-hex').value); if (!color) return toast('Type a hex code like #1a2b3c, or pick a color'); }
      const set = Object.assign({}, c.accSet || {}, { [a]: Object.assign({ every: Math.max(0, Math.min(999, num($('ac-every').value))), self: $('ac-self').checked, ends }, color ? { color } : {}) });
      await accCfgSave(uid, { accounts: list.slice(0, 30), accSet: set, accOff: (c.accOff || []).filter(x => x !== a) }); if (accGone().has(a) && isAdmin()) await saveOrgCfg((cur) => ({ accGone: (cur.accGone || []).filter(x => x !== a) })).catch(() => {}); S.modal = null; await loadAll(); toast(`${a} saved`); });
    // Typing a hex code or using the picker selects "your own color" and shows it in its swatch.
    const acOwn = (v) => { const c = hexNorm(v); const r = root.querySelector('[name=ac-color][value=own]'); if (!c || !r) return; r.checked = true; const sw = $('ac-own-sw'); if (sw) sw.style.background = c; if ($('ac-pick')) $('ac-pick').value = c; };
    if ($('ac-hex')) $('ac-hex').oninput = () => acOwn($('ac-hex').value);
    if ($('ac-pick')) $('ac-pick').oninput = () => { if ($('ac-hex')) $('ac-hex').value = $('ac-pick').value; acOwn($('ac-pick').value); };
    on('ac-coldel', async () => { const uid = num(S.modal.uid), a = S.modal.acc; if (!canAccCols(uid)) return toast('Only leads over this team and admins can change this');
      if (!confirm(`Remove the ${a} column from ${unitTitle(uid)} and the teams under it? Records already saved stay.`)) return;
      const c = unitCfg(uid), set = Object.assign({}, c.accSet || {}); delete set[a];
      // accOff keeps it from coming back as a column through people who still have a record for it.
      await accCfgSave(uid, { accounts: accTypes(uid).filter(x => x !== a), accSet: set, accOff: [...new Set((c.accOff || []).concat([a]))].slice(0, 60) }); S.modal = null; await loadAll(); toast(`${a} removed`); });
    on('ra-del', async () => { const m = recWho(), a = S.modal.acc; if (!canRecOwn(m)) return toast('Only their supervisors and admins can change this');
      if (!confirm(`Stop tracking ${a} for ${m.Title}? Its record goes to the site recycle bin.`)) return;
      for (const x of (S.accts || []).filter(x => num(x.MemberId) === num(m.Id) && x.Account === a)) await spRecycle(L.accts, x.Id, 'Remove account');
      S.modal = null; await loadAll(); toast(`${a} is no longer tracked for ${m.Title}`); });
    on('rp-save', async () => {
      const m = recWho(); if (!canRecOwn(m)) return toast('Only their supervisors and admins can change this');
      const d = $('rp-date').value; if (!d) return fieldErr('rp-date', 'Pick the date');
      // Remember who the supervisor was, so a later change of supervisor shows a new initial is due (left out on sites without the columns yet).
      const sp = supOf(m), cols = await listCols(L.perf), sup = sp ? Object.assign({}, cols.has('SupervisorId') ? { SupervisorId: num(sp.Id) } : {}, cols.has('SupervisorName') ? { SupervisorName: sp.Title } : {}) : {};
      await spCreate(L.perf, Object.assign({ Title: `${m.Title}: ${$('rp-kind').value}`, MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Kind: $('rp-kind').value, DoneOn: d, RecordedBy: asWho() }, sup));
      await loadAll(); toast('Feedback recorded');
    });
    root.querySelectorAll('[data-rpdel]').forEach(b => b.onclick = () => run(async () => { if (!confirm('Remove this feedback session?')) return; await spRecycle(L.perf, num(b.dataset.rpdel), 'Remove feedback'); await loadAll(); toast('Removed'); }, b));
    on('rd-save', async (btn) => {
      const m = recWho(), id = num(btn.dataset.id), duty = $('rd-duty').value.trim(); if (!canRec(m)) return toast('Only their supervisors and admins can change this');
      if (!duty) return toast('Name the duty');
      const body = { Title: `${m.Title}: ${duty}`.slice(0, 250), MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Duty: duty, StartDate: $('rd-start').value || '', EndDate: $('rd-end').value || '', Letter: $('rd-letter').checked, UpdatedBy: asWho() };
      if (id) await spUpdate(L.duties, id, body); else await spCreate(L.duties, body);
      S.modal = null; await loadAll(); toast('Duty saved');
    });
    // Echelon admins (Admin tab)
    // Echelon Admins SharePoint group: set it up, add and remove people. Reads the group again after each change.
    const agrpAddOne = async (email) => {
      let login = loginOf(email);
      try { const u = await write(`${siteUrl}/_api/web/ensureuser`, { logonName: String(email).trim() }, null, 'Find person'); if (u && u.LoginName) login = u.LoginName; } catch (e) {}
      await write(`${siteUrl}/_api/${ADMIN_GQ}/users`, { LoginName: login }, null, `Add to ${ADMIN_GROUP}`);
    };
    on('agrp-make', async () => {
      if (!S.admin) return toast('Only site owners can set up the group');
      const me = admMine(), first = [...new Set((adminsLive().length ? adminList() : []).concat(me ? [me] : []))];
      if (!confirm(`Create the ${ADMIN_GROUP} group with ${first.length === 1 ? 'you' : first.length + ' people (you and the admins picked now)'} in it? From then on only people in it see the Admin tab, even site and Team owners.`)) return;
      const vb = { Accept: 'application/json;odata=verbose', 'Content-Type': 'application/json;odata=verbose' };
      await write(`${siteUrl}/_api/web/sitegroups`, { __metadata: { type: 'SP.Group' }, Title: ADMIN_GROUP, Description: 'Echelon admins: who sees the Admin tab in Echelon. Separate from the site and Team owners.', OnlyAllowMembersViewMembership: false, AllowMembersEditMembership: true }, vb, `Create ${ADMIN_GROUP}`);
      let bad = 0; for (const e of first) { try { await agrpAddOne(e); } catch (x) { bad++; } }
      await loadAgrp(); render(); toast(bad ? `Group made. ${bad} could not be added; add them again below.` : `${ADMIN_GROUP} is set up. Only the people in it are Echelon admins now.`);
    });
    on('agrp-add', async () => { const e = ($('agrp-pick') || {}).value; if (!e) return toast('Pick someone first');
      await agrpAddOne(e); await loadAgrp(); await admLog(`Made ${(S.members.find(m => lc(m.Email) === lc(e)) || {}).Title || e} an Echelon admin`); render(); toast('Admin added'); });
    on('agrp-show', async () => {
      await write(`${siteUrl}/_api/web/sitegroups(${num(S.agrp.id)})`, { OnlyAllowMembersViewMembership: false }, { 'X-HTTP-Method': 'MERGE', 'IF-MATCH': '*' }, 'Show who is in the group');
      await loadAgrp(); render(); toast('Everyone can see who the admins are now'); });
    root.querySelectorAll('[data-agdel]').forEach(b => b.onclick = () => run(async () => {
      const e = b.dataset.agmail, left = S.agrp.users.filter(u => String(u.Email || '').toLowerCase().trim() !== e);
      if (!left.length && !confirm('With nobody in the group, every site owner is an Echelon admin again. Remove the last admin?')) return;
      if (left.length && myIds().includes(e) && !confirm('Remove yourself? You will lose the Admin tab and admin tools.')) return;
      await write(`${siteUrl}/_api/${ADMIN_GQ}/users/removeByLoginName(@v)?@v='${encodeURIComponent(b.dataset.agdel || loginOf(e))}'`, {}, null, `Remove from ${ADMIN_GROUP}`);
      await loadAgrp(); await admLog(`Took ${(S.members.find(m => lc(m.Email) === e) || {}).Title || e} off the Echelon admins`); render(); toast('Removed'); }, b));
    const admMine = () => { const me = String((S.realMe && S.realMe.Email) || '').toLowerCase().trim(); return /@/.test(me) ? me : myIds()[0]; };
    on('adm-me', async () => { const e = admMine(); if (!e) return toast('Could not read your email');
      await saveOrgCfg({ admins: [e] }); render(); toast(num(S.realMe && S.realMe.Id) ? 'Only you are an Echelon admin now' : 'Saved. Add yourself to the roster too, or site owners stay admins'); });
    on('adm-add', async () => { const e = ($('adm-pick') || {}).value; if (!e) return toast('Pick someone first');
      const l = adminList(), mine = admMine(), next = [...new Set((l.length ? l : (mine ? [mine] : [])).concat([e]))];
      await saveOrgCfg({ admins: next }); render(); toast(l.length ? 'Admin added' : 'Admin added, with you'); });
    root.querySelectorAll('[data-admdel]').forEach(b => b.onclick = () => run(async () => { const e = b.dataset.admdel, next = adminList().filter(x => x !== e);
      if (!next.length && !confirm('With nobody picked, every site owner is an Echelon admin again. Remove the last admin?')) return;
      if (next.length && myIds().includes(e) && !confirm('Remove yourself? You will lose the Admin tab and admin tools.')) return;
      await saveOrgCfg({ admins: next }); render(); toast('Removed'); }, b));
    on('rt-save', async (btn) => {
      const m = recWho(), id = num(btn.dataset.id); if (!canRec(m)) return toast('Only their supervisors and admins can change this');
      const n3 = (k) => { const v = $(k).value; return v === '' ? null : Math.max(0, Math.min(999, Math.round(num(v)))); };
      const body = { Title: `${m.Title}: ${$('rt-lvl').value} training`, MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Level: $('rt-lvl').value, Status: $('rt-st').value, StartDate: $('rt-start').value || '',
        CDCDone: n3('rt-cdc'), CDCTotal: n3('rt-cdct'), TasksDone: n3('rt-tk'), TasksTotal: n3('rt-tkt'), CheckedOn: $('rt-chk').value || todayStr(), Note: $('rt-note').value.trim().slice(0, 200), UpdatedBy: asWho() };
      if (id) await spUpdate(L.training, id, body); else await spCreate(L.training, body);
      S.modal = null; await loadAll(); toast(`Training saved for ${m.Title}`);
    });
    on('tr-copy', async (btn) => {
      const ids = new Set(subtreeIds(num(btn.dataset.scope))), rows = S.members.filter(m => ids.has(num(m.UnitId)) && trOpen(trOf(m.Id))).sort(byRank).map(m => { const r = trOf(m.Id);
        return [m.Title, r.Level, r.StartDate ? String(r.StartDate).slice(0, 10) : '', trMonths(r) === null ? '' : trMonths(r), num(r.CDCTotal) ? `${num(r.CDCDone)}/${num(r.CDCTotal)}` : '', num(r.TasksTotal) ? `${num(r.TasksDone)}/${num(r.TasksTotal)}` : '', r.CheckedOn ? String(r.CheckedOn).slice(0, 10) : ''].join('\t'); });
      if (!rows.length) return toast('Nobody here is in training');
      const txt = ['Name\tTraining\tStarted\tMonths\tCDCs\tCore tasks\tLast check', ...rows].join('\n');
      try { await navigator.clipboard.writeText(txt); toast(`Copied ${rows.length} ${rows.length === 1 ? 'person' : 'people'}. Paste into the slide table or Excel.`); } catch (e) { toast('Could not copy here'); }
    });
    on('rp-print', (btn) => perfPrint(num(btn.dataset.scope)));
    on('rp-copy', async (btn) => { const rows = perfReport(num(btn.dataset.scope)); if (!rows.length) return toast('Nobody here gets feedback tracked');
      const txt = ['Name\tTeam\tSupervisor\tNext session\tDue\tStatus\tInitial\tMidterm\tEnd of period\tRequested', ...rows.map(r => [r.m.Title, r.team, r.sp ? r.sp.Title : '', r.n ? perfLbl(r.n.k) : '', r.n ? r.n.due : '', perfState(r.n), r.ini, r.mid, r.eor, r.req].join('\t'))].join('\n');
      try { await navigator.clipboard.writeText(txt); toast(`Copied ${rows.length} ${rows.length === 1 ? 'person' : 'people'}. Paste into Excel or a Teams table.`); } catch (e) { toast('Could not copy here'); } });
    on('rp-scodsave', async (btn) => { const uid = num(btn.dataset.scope); if (!canAccCols(uid)) return toast('Only leads over this team and admins can change this');
      const v = {}; let bad = '';
      root.querySelectorAll('.rp-scodin').forEach(i => { const x = i.value.trim(); if (!x) return; const mm = x.match(/^(\d{1,2})[-/](\d{1,2})$/); if (!mm || num(mm[1]) < 1 || num(mm[1]) > 12 || num(mm[2]) < 1 || num(mm[2]) > 31) { bad = i.dataset.r; return; } v[i.dataset.r] = `${String(num(mm[1])).padStart(2, '0')}-${String(num(mm[2])).padStart(2, '0')}`; });
      if (bad) return toast(`Write the ${bad} date as MM-DD, for example 03-31`);
      await accCfgSave(uid, { scod: v }); await loadAll(); toast('Close-out dates saved'); });
    on('rd-del', async (btn) => { if (!confirm('Remove this duty?')) return; await spRecycle(L.duties, num(btn.dataset.id), 'Remove duty'); S.modal = null; await loadAll(); toast('Removed'); });
    on('fb-send', async () => {
      const t = $('fb-title').value.trim(), d = $('fb-det').value.trim(); if (!t) return toast('Say it in a few words first');
      const me = S.realMe || S.me, row = { Title: t.slice(0, 200), Kind: $('fb-kind').value, Details: d.slice(0, 4000), FromName: me.Title, FromEmail: String(me.Email || '').toLowerCase(), Status: 'New' };
      // When the feedback link is a Zomello form, the suggestion goes onto the board right away, with nothing to pick or see.
      // If the form cannot be reached it stays New, and admins can still send it from here later.
      if (zmForm()) { try { if (await zmSend([row], false) === 1) row.Status = 'Seen'; } catch (e) {} }
      await spCreate(L.feedback, row);
      await loadAll(); toast('Sent. Thank you.');
    });
    on('fb-zm', async () => {
      const items = (S.feedback || []).filter(x => (x.Status || 'New') === 'New'); if (!items.length) return toast('No new feedback to send');
      if (zmForm()) { let n = 0; try { n = await zmSend(items); await loadAll(); return toast(`Sent ${n} card${n === 1 ? '' : 's'} to Zomello`); } catch (e) { await loadAll(); if (n) return toast(`Sent ${n}, then stopped: ${e.message}`); toast('Could not reach Zomello from here, so the cards were copied instead'); } }
      const left = (S.feedback || []).filter(x => (x.Status || 'New') === 'New');
      const txt = '```json\n' + fbZomello(left) + '\n```';
      try { await navigator.clipboard.writeText(txt); } catch (e) { S.modal = null; return prompt('Copy this, then paste it on your Zomello board:', txt); }
      window.open(fbUrl(), '_blank', 'noopener');
      await pool(left, x => spUpdate(L.feedback, x.Id, { Status: 'Seen' }), 3); await loadAll(); toast(`Copied ${left.length} card${left.length === 1 ? '' : 's'}. Paste on the Zomello board.`);
    });
    root.querySelectorAll('[data-fbf]').forEach(b => b.onclick = () => { S.fbFilter = b.dataset.fbf; render(); });
    root.querySelectorAll('[data-fbsave]').forEach(b => b.onclick = () => run(async () => { const id = num(b.dataset.fbsave), x = (S.feedback || []).find(y => num(y.Id) === id); const rep = (root.querySelector(`[data-fbrep="${id}"]`) || {}).value || '';
      await spUpdate(L.feedback, id, { Status: root.querySelector(`[data-fbst="${id}"]`).value, Reply: rep.slice(0, 4000), RepliedBy: rep.trim() && rep !== (x && x.Reply) ? (S.realMe || S.me).Title : ((x && x.RepliedBy) || '') }); await loadAll(); toast('Saved'); }, b));
    on('gd-add', (btn) => guideAdd(btn));
    on('upd-install', () => updInstall());
    on('upd-reload', () => location.reload());
    on('upd-go', () => updCheck());
    on('upd-h-all', () => { UPD_HAND().forEach(([, , u]) => window.open(u, '_blank', 'noopener')); });
    // Recall and alerts
    const rcById = (id) => (S.recalls || []).find(x => num(x.Id) === num(id));
    const rcRead = () => { const d = S.rcDraft || { kind: 'Recall' }; if ($('rc-unit')) { d.unit = num($('rc-unit').value); d.title = $('rc-title').value.trim(); d.det = $('rc-det').value.trim(); d.bldg = $('rc-bldg') ? $('rc-bldg').value : ''; } S.rcDraft = d; return d; };
    if ($('rc-bldg')) $('rc-bldg').onchange = () => { rcRead(); S.rcConfirm = false; render(); };
    on('rc-mails', async () => { const d = rcRead(), l = rcPeople({ UnitId: d.unit, Building: d.bldg }).map(m => String(m.Email || '').trim()).filter(e => /@/.test(e));
      if (!l.length) return toast('Nobody there has an email yet');
      try { await navigator.clipboard.writeText(l.join('; ')); toast(`Copied ${l.length} email${l.length === 1 ? '' : 's'}. Paste them into the To line in Outlook.`); } catch (e) { toast('Copy did not work in this browser'); } });
    root.querySelectorAll('[data-rcans]').forEach(b => b.onclick = async () => { const r = rcById(b.dataset.id); if (!r) return; b.disabled = true;
      await rcAnswer(r, S.me, b.dataset.rcans, (($('rc-note-' + r.Id) || {}).value || '').trim(), ''); if (S.rcEdit) delete S.rcEdit[r.Id]; toast('Answer sent'); await loadAll(); });
    root.querySelectorAll('[data-rcedit]').forEach(b => b.onclick = () => { S.rcEdit = Object.assign(S.rcEdit || {}, { [b.dataset.rcedit]: true }); render(); });
    root.querySelectorAll('[data-rcboard]').forEach(b => b.onclick = () => { S.view = 'acct'; S.acctTab = 'recall'; S.rcOpen = num(b.dataset.rcboard); S.q = ''; render(); const el = root.querySelector('#rc-board-' + S.rcOpen); if (el) el.scrollIntoView({ block: 'start' }); });
    root.querySelectorAll('[data-rcfil]').forEach(b => b.onclick = () => { S.rcFil = S.rcFil === b.dataset.rcfil ? '' : b.dataset.rcfil; render(); });
    root.querySelectorAll('[data-rcmark]').forEach(sel => sel.onchange = async () => { const r = rcById(sel.dataset.id), m = S.allMembers.find(x => num(x.Id) === num(sel.dataset.rcmark)); if (!r || !m || !sel.value) return;
      await rcAnswer(r, m, sel.value, '', S.me.Title); toast(`${m.Title}: ${sel.value}`); await loadAll(); });
    root.querySelectorAll('[data-rccopy]').forEach(b => b.onclick = async () => { const r = rcById(b.dataset.rccopy); if (!r) return; try { await navigator.clipboard.writeText(rcSummary(r)); toast('Summary copied'); } catch (e) { toast('Copy did not work in this browser'); } });
    root.querySelectorAll('[data-rcend]').forEach(b => b.onclick = async () => { const r = rcById(b.dataset.rcend); if (!r) return; b.disabled = true;
      await spUpdate(L.recalls, r.Id, { EndedAt: new Date().toISOString(), EndedByName: asWho() }); S.rcOpen = num(r.Id); toast(`${rcKind(r)} ended`); await loadAll(); });
    root.querySelectorAll('[data-rckind]').forEach(b => b.onclick = () => { rcRead().kind = b.dataset.rckind; S.rcConfirm = false; render(); });
    if ($('rc-unit')) $('rc-unit').onchange = () => { rcRead(); S.rcConfirm = false; render(); };
    on('rc-ask', () => { const d = rcRead(); if (!d.title) { toast('Type a message first'); $('rc-title').focus(); return; } S.rcConfirm = true; render(); });
    on('rc-no', () => { S.rcConfirm = false; render(); });
    on('rc-go', async (b) => { const d = rcRead(); if (!d.title) return; b.disabled = true;
      const rec = { Title: d.title.slice(0, 250), Kind: d.kind, UnitId: num(d.unit), Details: d.det || '', StartedById: num(S.me.Id), StartedByName: S.me.Title, StartedAt: new Date().toISOString(), EndedAt: '', EndedByName: '' };
      if (d.bldg) rec.Building = d.bldg;
      try { await spCreate(L.recalls, rec); } catch (e) { b.disabled = false; if (d.bldg) throw new Error("Ech_Recalls needs the new Building column first: run the list checker and press Add what's missing"); throw e; }
      S.rcDraft = null; S.rcConfirm = false; S.rcFil = ''; toast(`${d.kind} started`); await loadAll(); });
    root.querySelectorAll('details[data-pbk]').forEach(d => d.ontoggle = () => { S.pbSt = S.pbSt || {}; S.pbSt[d.dataset.pbk] = d.open; });
    // A site owner not on the roster adds themselves.
    on('own-join', async () => { const rec = await joinRoster($('own-team').value); S.acc = null; await loadAll(); toast(rec ? `You are on the roster in ${rec.TeamName}` : 'You are already on the roster'); });
    on('own-hide', async () => { ui.ownerHide = true; saveUi(); render(); toast('Hidden. Org chart can add you any time.'); });
    if ($('ech-theme')) $('ech-theme').onclick = () => { ui.dark = !ui.dark; saveUi(); render(); };
    if ($('ech-full')) $('ech-full').onclick = () => { ui.full = !ui.full; saveUi(); render(); };
    const srch = $('ech-srch');
    // Results show as you type (after 2 letters), and Enter still works.
    const srchGo = () => { const v = srch.value, pos = srch.selectionStart; if (v.trim() === S.q.trim()) return; S.q = v; render(); const n = $('ech-srch'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } };
    if (srch) { srch.onkeydown = (e) => { if (e.key === 'Enter') { clearTimeout(srchGo.t); srchGo(); } };
      srch.oninput = () => { clearTimeout(srchGo.t); const v = srch.value.trim(); if (v.length === 1) return; srchGo.t = setTimeout(srchGo, 350); }; }
    const srchClr = $('srch-clr');
    if (srchClr) srchClr.onclick = () => { S.q = ''; render(); };
    const hatEl = $('ech-hat');
    if (hatEl) hatEl.onchange = () => { S.hat = hatEl.value; render(); };
    const testEl = $('ech-test');
    if (testEl) testEl.onchange = () => {
      S.testRole = testEl.value; S.modal = null; S.hat = 'all';
      try { if (S.testRole) sessionStorage.setItem(TEST_KEY, S.testRole); else sessionStorage.removeItem(TEST_KEY); } catch (e) {}
      // Switching person reloads so every screen is built from their point of view.
      S.me = S.realMe; if (testPerson()) { const who = S.members.find(m => num(m.Id) === testPerson()); if (who) S.me = who; }
      render();
    };
    const testToggle = () => {
      ui.test = !ui.test; saveUi(); S.testRole = ''; S.modal = null;
      try { sessionStorage.removeItem(TEST_KEY); } catch (e) {}
      S.me = S.realMe; render();
    };
    if ($('ad-test')) $('ad-test').onclick = testToggle;
    if ($('ech-testbtn')) $('ech-testbtn').onclick = testToggle;
    const dtTog = $('ech-dt-tog');
    if (dtTog) dtTog.onclick = () => { S.showDoneToday = !S.showDoneToday; render(); };

    root.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const act = b.dataset.act, id = num(b.dataset.id), type = b.dataset.type;
      if (act === 'openModal') { newsRead(id); markOpened(S.tasks.find(x => num(x.Id) === id)); S.verOpen = 0; S.ver = null; S.mdEdit = false; S.mdBlock = false; S.modal = { type: 'task', id, mod: (S.tasks.find(x => num(x.Id) === id) || {}).Modified || '' }; render(); return; }
      if (act === 'goto') { S.view = b.dataset.view; S.modal = null; render(); return; }
      if (act === 'gotoImport') { S.view = 'org'; S.orgTab = 'import'; S.modal = null; render(); return; }
      if (act === 'wlAll') { ui.depth = 'all'; saveUi(); S.view = 'workload'; S.modal = null; render(); return; }
      if (act === 'watch') { S.modal = { type: 'watch', id }; render(); return; }
      if (act === 'wlPerson') { S.view = 'workload'; lastSub().status = 'workload'; S.wlOpen = id; S.modal = null; render(); return; }
      if (act === 'kudos') { S.modal = { type: 'kudos', id }; render(); return; }
      if (act === 'war') { S.modal = { type: 'war', id }; render(); return; }
      if (act === 'bug') { S.modal = { type: 'bug' }; render(); return; }
      if (act === 'register') { S.modal = { type: 'register' }; render(); return; }
      if (act === 'wgal') { S.modal = { type: 'wgal' }; render(); return; }
      if (act === 'editBoard') { S.view = 'team'; S.dashUnit = id; S.dashEdit = true; S.modal = null; render(); return; }
      if (act === 'focusEd') { S.modal = { type: 'focus' }; render(); return; }
      if (act === 'evNew') { S.modal = { type: 'ev', day: S.view === 'queue' ? (S.qDay || todayStr()) : (S.calDay || todayStr()) }; render(); return; }
      if (act === 'calOutlook') { S.modal = { type: 'outlook' }; render(); return; }
      if (act === 'snooze') { S.modal = { type: 'snooze', key: b.dataset.key, title: b.dataset.title }; render(); return; }
      if (act === 'acctPrint') { S.modal = { type: 'acctPrint', uid: id, day: S.acctDay || todayStr() }; render(); return; }
      if (act === 'cpAdd') { S.modal = { type: 'comp', add: true, mid: id || 0 }; render(); return; }
      if (act === 'awayNew') { S.modal = { type: 'away', mid: id || num(S.me.Id) }; render(); return; }
      if (act === 'tset') { S.modal = { type: 'tset', id }; render(); return; }
      if (act === 'atOpen') { if (!atOn()) return; S.at = { opt: S.at && S.at.opt }; S.modal = { type: 'aiTasks' }; render(); return; }
      if (act === 'tuOpen') { S.tu = { uid: S.recScope || S.mpScope || 0 }; S.modal = { type: 'teamupd' }; render(); return; }
      if (act === 'moveP') { S.modal = { type: 'move', id }; render(); return; }
      if (act === 'gotoBoard') { S.view = 'board'; S.boardKey = b.dataset.key; render(); return; }
      if (act === 'orgTab') { S.orgTab = b.dataset.tab; S.orgEdit = false; render(); return; }
      if (act === 'person') {
        if (S.orgPick && b.closest('.ochartc')) { S.orgPick.has(id) ? S.orgPick.delete(id) : S.orgPick.add(id); render(); return; }
        S.modal = { type: planOn() && b.closest('.ochartc, .opanel') ? 'omove' : 'person', id }; render(); return; }
      // Org chart: Structure, the numbers on top, placing people, the plan's list, proposals, merge and split
      if (act === 'osel') { S.orgSel = id; S.modal = null; render(); const t = root.querySelector('.omain'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: 'start' }); return; }
      if (act === 'otog') { const sh = treeShut(); sh.has(id) ? sh.delete(id) : sh.add(id); treeSave(); render(); return; }
      if (act === 'ofocus') { S.orgSel = b.dataset.f || (typeof S.orgSel === 'string' ? 0 : S.orgSel); render(); return; }
      if (act === 'oplace') { S.placeId = id; render(); return; }
      if (act === 'oput') { const to = b.dataset.to ? num(b.dataset.to) : num(($('op-to') || {}).value); const m = S.allMembers.find(x => num(x.Id) === id); if (!m || !to) return;
        run(async () => { if (await orgDo({ t: 'move', id, to }, `Placed ${m.Title} in ${unitTitle(to)}`)) S.placeId = 0; }); return; }
      if (act === 'opdel') { if (!S.plan) return; S.plan.ops.splice(num(b.dataset.i), 1); planSave(); render(); return; }
      if (act === 'oprops') { S.modal = { type: 'oprops' }; render(); return; }
      if (act === 'popen') { propOpen(b.dataset.id); return; }
      if (act === 'pdel') { if (confirm('Delete this proposal for everyone?')) run(() => propDel(b.dataset.id)); return; }
      if (act === 'shapeSub') { S.modal.sub = b.dataset.sub; render(); return; }
      if (act === 'shapeMore') { S.modal.names = [...root.querySelectorAll('[id^=sp-n]')].map(x => x.value); S.modal.parts = Math.min(6, (S.modal.parts || 2) + 1); render(); return; }
      if (act === 'delegate') { S.modal = { type: 'dlg', id, mode: b.dataset.mode || 'simple' }; render(); return; }
      if (act === 'dlgMode') { S.modal.mode = b.dataset.mode; S.modal.seeded = false; render(); return; }
      if (act === 'dlgChoice' || act === 'dlgLine' || act === 'dlgLineX') { const ls = [...root.querySelectorAll('.dlg-line')].map(x => x.value); if (ls.length) S.modal.lines = ls;
        if (act === 'dlgChoice') S.modal.choice = b.dataset.c; if (act === 'dlgLine') S.modal.lines = (S.modal.lines || []).concat(['']); if (act === 'dlgLineX') S.modal.lines.splice(num(b.dataset.i), 1);
        render(); if (act === 'dlgLine') { const l = root.querySelectorAll('.dlg-line'); if (l.length) l[l.length - 1].focus(); } return; }
      if (act === 'prof') { S.modal = { type: 'prof', id }; render(); return; }
      if (act === 'prioFor') { S.view = 'delegate'; S.dlgView = 'prio'; S.prioScope = 'p:' + id; S.prioOrder = null; S.modal = null; render(); return; }
      if (act === 'blkNew') { S.modal = { type: 'blk', kind: b.dataset.kind }; render(); return; }
      if (act === 'blkEdit') { S.modal = { type: 'blk', id }; render(); return; }
      if (act === 'breakdown') { S.modal = { type: 'bd', id }; render(); setTimeout(() => { const f = root.querySelector('.bd-t'); if (f) f.focus(); }, 0); return; }
      if (act === 'seat') { S.modal = { type: 'seat', id }; render(); return; }
      if (act === 'addTo') { S.modal = { type: 'addTo', id, mode: id ? 'person' : 'unit' }; S.gal = []; S.galQ = ''; S.galNote = ''; render(); setTimeout(() => { const f = $('gal-q') || $('at-name'); if (f) f.focus(); }, 0); return; }
      if (act === 'addMode') { S.modal.mode = b.dataset.mode; render(); return; }
      if (act === 'incNew' && planOn()) { toast('Add people after your plan. Plans change teams, leads and positions.'); return; }
      if (act === 'incNew') { S.modal = { type: 'incNew', id }; render(); setTimeout(() => { const f = $('in-name'); if (f) f.focus(); }, 30); return; }
      if (act === 'setLead') { S.modal = { type: 'addTo', id, mode: 'lead' }; render(); return; }
      if (act === 'ocol') { S.collapsed.has(id) ? S.collapsed.delete(id) : S.collapsed.add(id); ocSave(); render(); return; }
      if (act === 'ocolAll') { if (S.collapsed.size) S.collapsed.clear(); else S.units.forEach(u => { if (S.units.some(k => num(k.ParentUnitId) === num(u.Id))) S.collapsed.add(num(u.Id)); }); ocSave(); render(); return; }
      if (act === 'wlOpen') { S.wlOpen = S.wlOpen === id ? 0 : id; render(); return; }
      if (act === 'markModal') { S.modal = { type: 'mark', id }; render(); return; }
      if (act === 'board') { S.boardKey = b.dataset.key; render(); return; }
      if (act === 'remind') { b.disabled = true; remindAll(b.dataset.key); return; }
      run(async () => {
        if (act === 'done' || act === 'prog' || act === 'reopen') {
          const st = act === 'done' ? 'Done' : act === 'reopen' ? 'Open' : 'In Progress';
          if (type === 'task' || act === 'reopen') {
            const prev = (S.tasks.find(t => num(t.Id) === id) || {}).Status || 'Open';
            const parentId = (S.tasks.find(t => num(t.Id) === id) || {}).ParentTaskId;
            await spUpdate(L.tasks, id, { Status: st, CompletedAt: st === 'Done' ? new Date().toISOString() : '' });
            await logUpdate(id, `Status: ${st}`, '');
            if (st === 'Done') {
              await loadAll();
              await checkAutoCloseParent(parentId); await loadAll();
              { const dn = taskById(id), war = dn && dn.Kind !== 'Personal' && dn.Kind !== 'RFI' && dn.Kind !== 'Mass' && (!S.tasks.length || hasCol(S.tasks, 'OnWar'));
                toast('Done!', async () => { await spUpdate(L.tasks, id, { Status: prev, CompletedAt: '' }); await loadAll(); await reopenAutoClosed(id); await loadAll(); },
                  war ? { label: 'Add to weekly report', fn: () => { S.modal = { type: 'war', id }; render(); } } : null); }
              return;
            }
            if (prev === 'Done') { await loadAll(); await reopenAutoClosed(id); }
          } else {
            await spUpdate(L.marks, id, { Status: st });
          }
          toast(`Marked ${st}`); await loadAll();
        } else if (act === 'quickAns') {
          const ans = b.dataset.ans;
          await logStrict(id, 'Answer', ans); // the answer first: if it fails, the question stays open
          await spUpdate(L.tasks, id, { Status: 'Done', CompletedAt: new Date().toISOString() });
          toast(`Answered: ${ans}`); await loadAll();
        } else if (act === 'wlMove') {
          await moveTask(id, num(($('wlm-' + id) || {}).value), 'workload balance');
        } else if (act === 'wlSuggest') {
          await moveTask(id, num(b.dataset.to), 'suggested workload move');
        } else if (act === 'restore') {
          await spUpdate(L.members, id, { DepartedOn: '' }); const rm = S.allMembers.find(x => num(x.Id) === id); if (rm) await accessAdd(rm.Email); S.acc = null; await loadAll(); toast('Back on the roster');
        } else if (act === 'endCover') {
          // A Primary seat never ends with one press: ask first, then offer Undo.
          const a = S.assignments.find(x => num(x.Id) === id), prim = a && a.AssignType === 'Primary';
          if (prim && !confirm(`Take ${a.MemberName} out of ${a.PositionName}? The seat is empty until someone else holds it, and work sent to the seat waits there.`)) return;
          const was = a ? (a.EndDate || '') : '';
          // Coverage that has not started yet is cancelled: its end goes before its start, so it never counts.
          await spUpdate(L.assignments, id, { EndDate: a && asgStart(a) > todayStr() ? shiftDay(asgStart(a), -1) : addDays(-1) });
          await loadAll(); toast(prim ? `${a.MemberName} is out of ${a.PositionName}` : 'Coverage ended', async () => { await spUpdate(L.assignments, id, { EndDate: was }); await loadAll(); toast('Put back'); });
        } else if (act === 'cycleRag') {
          const w = S.watch.find(x => num(x.Id) === id), ord = ['Green', 'Amber', 'Red'];
          const nxt = ord[(ord.indexOf(w.Severity) + 1) % 3];
          await spUpdate(L.watch, id, { Severity: nxt }); await logWatch(id, `Severity: ${w.Severity} to ${nxt}`); toast(`Set to ${nxt}`); await loadAll();
        } else if (act === 'closeRag') {
          await spUpdate(L.watch, id, { Active: false }); await logWatch(id, 'Closed'); toast('Watch item closed'); await loadAll();
        }
      }, b);
    });

    const addLog = async (title, details, cat, war) => {
      const rec = { Title: title, Kind: 'Personal', Lane: 'Admin', LogCategory: cat || 'Admin', Priority: 'Normal', Status: 'Done', DueDate: todayStr(), OwnerMemberId: num(S.me.Id), OwnerName: S.me.Title, UnitId: num(S.me.UnitId), TeamName: S.me.TeamName || '', Details: details || '', IsCCPriority: false, CompletedAt: new Date().toISOString() };
      // WAR columns may not exist yet on an older site: save without them rather than fail.
      if (war && (!S.tasks.length || hasCol(S.tasks, 'OnWar'))) Object.assign(rec, war);
      await spCreate(L.tasks, rec);
      
      toast('Saved to My log'); await loadAll();
    };
    on('ech-qlog-btn', async () => { const v = $('ech-qlog').value.trim(); if (v) await addLog(v, '', 'Mission'); });
    on('lg-add', async () => { const v = $('lg-title').value.trim(); if (v) await addLog(v, $('lg-det').value.trim(), $('lg-cat').value, { OnWar: $('lg-war').checked, Customer: $('lg-cust').value.trim(), Importance: $('lg-lvl').value }); });
    on('wr-save', async (btn) => {
      const t = taskById(btn.dataset.id);
      if (!(!S.tasks.length || hasCol(S.tasks, 'OnWar'))) return toast('The WAR columns are not on this site yet. A site owner can add them in Admin, list checker.');
      await spUpdate(L.tasks, t.Id, { Title: $('wr-t').value.trim().slice(0, 250) || t.Title, Customer: $('wr-c').value.trim(), Importance: $('wr-l').value, Details: $('wr-i').value.trim(), OnWar: $('wr-on').checked });
      S.modal = null; await loadAll(); toast('Saved');
    });
    root.querySelectorAll('[data-war]').forEach(b => b.onclick = () => { const n = num(b.dataset.war); S.warWeek = n ? shiftDay(warRange()[0], n * 7) : mondayOf(todayStr()); render(); });
    if ($('war-scope')) $('war-scope').onchange = () => { teamScopeSet(num($('war-scope').value), true); render(); };
    root.querySelectorAll('[data-warsc]').forEach(b => b.onclick = () => { S.warScope = num(b.dataset.warsc); render(); });
    on('war-nudge', async () => { const names = [...root.querySelectorAll('#war-input .chip')].map(c => c.textContent.replace(' (away)', '')).join(', ');
      const txt = `WAR reminder: please add your inputs for the week of ${fmtDay(warRange()[0])} in Echelon (My log, or when you finish a task). Still missing: ${names}`;
      try { await navigator.clipboard.writeText(txt); } catch (e) {} toast('Reminder copied'); });
    const warNow = () => { const [f, t] = warRange(), ids = S.warScope ? new Set(S.members.filter(m => num(m.UnitId) === num(S.warScope)).map(m => num(m.Id))) : warPeople(); return warList(f, t, ids); };
    on('war-copy', async () => { const list = warNow();
      try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([warHtml(list)], { type: 'text/html' }), 'text/plain': new Blob([warText(list)], { type: 'text/plain' }) })]); toast('Copied. Paste it into OneNote as a table.'); }
      catch (e) { try { await navigator.clipboard.writeText(warText(list)); toast('Copied as text'); } catch (e2) { toast('Copy did not work in this browser'); } } });
    on('war-csv', async () => { const list = warNow(), q = csvCell;
      download(`war-${warRange()[0]}.csv`, ['Who,Customer,What they did,Impact,Importance,Date,CUI', ...list.map(t => [t.OwnerName, t.Customer, t.Title, t.Details, t.Importance, warDay(t), yes(t.IsCUI) ? 'CUI' : ''].map(q).join(','))].join('\r\n'), 'text/csv'); });

    // Who gets it: types tick people on and off; the count follows.
    const audCount = (pfx) => { const all = root.querySelectorAll(`[data-audp][data-pfx="${pfx}"]`), on = [...all].filter(b => b.checked).length, el = $(pfx + '-audn'); if (el) el.textContent = `${on} of ${all.length} ${all.length === 1 ? 'person' : 'people'}`; };
    const wireAud = () => {
      root.querySelectorAll('[data-audtype]').forEach(b => b.onchange = () => { root.querySelectorAll(`[data-audp][data-pfx="${b.dataset.pfx}"]`).forEach(p => { if (p.dataset.type === b.dataset.audtype) p.checked = b.checked; }); audCount(b.dataset.pfx); });
      root.querySelectorAll('[data-audp]').forEach(b => b.onchange = () => audCount(b.dataset.pfx));
      root.querySelectorAll('[data-audteam]').forEach(b => b.onchange = () => { const pfx = b.dataset.pfx; S.audTeams = [...root.querySelectorAll(`[data-audteam][data-pfx="${pfx}"]:checked`)].map(x => x.dataset.audteam);
        $(pfx + '-aud').outerHTML = audBox(pfx, '__some'); wireAud(); });
      root.querySelectorAll('[data-audall]').forEach(b => b.onclick = () => { const pfx = b.dataset.audall, on = b.dataset.on === '1'; root.querySelectorAll(`[data-audp][data-pfx="${pfx}"], [data-audtype][data-pfx="${pfx}"]`).forEach(p => { p.checked = on; }); audCount(pfx); });
    };
    wireAud();
    // Due dates on a day off: warn under the box (the person's own team decides what a day off is).
    ['nt-due', 'nc-due', 'md-due', 'sub-due', 'dlg-due', 'q-add-due', 'gt-due', 'gp-due', 'bk-due'].forEach(id => { const el = $(id); if (!el || !S.me) return; const uid = num(S.me.UnitId);
      el.addEventListener('change', () => dueNote(el, uid)); dueNote(el, uid); });
    ['nt', 'nc'].forEach(pfx => { const sel = $(pfx + '-team'); if (sel && $(pfx + '-aud')) sel.onchange = () => { $(pfx + '-aud').outerHTML = audBox(pfx, sel.value); wireAud(); }; });
    root.querySelectorAll('[data-ownall]').forEach(b => b.onchange = () => { try { localStorage.setItem('ech-ownall', b.checked ? '1' : '0'); } catch (e) {}
      root.querySelectorAll('option[data-far]').forEach(o => { o.hidden = !b.checked; }); });
    // New: pick what you need. Redraws the page for that choice and keeps the title typed so far.
    // What you typed so far rides along when you switch what it is or who gets it.
    const ntKeep = (extra) => { const v = (id) => ($(id) || {}).value || ''; return Object.assign({ title: v('nt-title'), det: v('nt-det'), prio: v('nt-prio'), due: ($('nt-due') || {}).dataset && $('nt-due').dataset.touched ? v('nt-due') : '', owner: v('nt-owner'), tpl: (S.ntKeep || {}).tpl || '' }, extra || {}); };
    root.querySelectorAll('[data-ntkind]').forEach(b => b.onclick = () => { const t = ($('nt-title') || {}).value || ''; S.ntKeep = ntKeep(); S.newKind = b.dataset.ntkind; render(); const f = $(S.newKind === 'List' ? 'nc-title' : 'nt-title'); if (f) { if (t && S.newKind !== 'List') f.value = t; f.focus(); } });
    if ($('nt-card')) {
      const ntMem = (id) => S.members.find(x => num(x.Id) === num(id));
      const own = $('nt-owner'), due = $('nt-due'), wl = workload(), utilOf = (id) => ((wl.people.find(x => num(x.m.Id) === num(id)) || {}).util || 0);
      // A person picked who is overloaded or off on the due date gets a plain warning under the box.
      const ntWarn = () => { const w = $('nt-warn'); if (!w || !own) return; const m = ntMem(own.value), d = (due && due.value) || todayStr();
        if (!m || num(m.Id) === num(S.me.Id)) { w.textContent = ''; return; }
        const off = awayFull(m.Id, d), u = utilOf(m.Id), roomy = ntPicks(d).filter(x => num(x.Id) !== num(S.me.Id) && num(x.Id) !== num(m.Id))[0];
        w.textContent = off ? `${m.Title} is off on ${fmtDay(d)} (${awayLabel(off)}).${roomy ? ` ${roomy.Title} has more room.` : ''}` : u > 110 ? `${m.Title} is at ${u}%, more than a full plate.${roomy ? ` ${roomy.Title} is at ${utilOf(roomy.Id)}%.` : ''}` : '';
        w.className = 'nt-warn' + (w.textContent ? ' on' : ''); };
      // The line above the button says exactly what will happen, and the button says it too.
      const ntSum = () => { const sum = $('nt-sum'), btn = $('nt-save'); if (!sum || !btn) return; const kind = $('nt-kind').value, d = (due && due.value) || '', when = d ? `, due ${fmtDay(d)}` : '';
        let line = '', lbl = '';
        if (kind === 'Teams') { const rows = [...root.querySelectorAll('.nt-trow')].filter(r => r.querySelector('.nt-tk').checked), n = rows.length, back = d && daysTo(d) > 1 ? prevWorkDay(num(S.me.UnitId), d) : d;
          line = n ? `${n} team ${n === 1 ? 'supervisor gets' : 'supervisors each get'} it for their team, due back to you ${back ? fmtDay(back) : 'when you set'}${back && back !== d ? ', a work day before yours' : ''}. You keep one task that shows how every team is doing.` : 'Tick at least one team.';
          lbl = n ? `Send to ${n} ${n === 1 ? 'team' : 'teams'}` : 'Send to the teams'; }
        else if (kind === 'Mass' || kind === 'RFI') { const n = root.querySelectorAll('[data-audp][data-pfx="nt"]:checked').length;
          line = n ? `${n} ${n === 1 ? 'person gets' : 'people each get'} their own ${kind === 'RFI' ? 'copy of the question with answer buttons' : 'copy'}${when}. You follow it on Team, Tasks.` : 'Pick at least one person.';
          lbl = kind === 'RFI' ? `Send question to ${n} ${n === 1 ? 'person' : 'people'}` : `Send to ${n} ${n === 1 ? 'person' : 'people'}`; }
        else { const seat = num(($('nt-seat') || {}).value), m = ntMem(own && own.value);
          if (seat) { line = `It goes to the seat ${seatTitle(seat)}${when}, and follows whoever fills it.`; lbl = 'Send to the seat'; }
          else if (!m || num(m.Id) === num(S.me.Id)) { line = `It goes on your dashboard${when}.`; lbl = 'Add to my dashboard'; }
          else { line = `${m.Title} sees it under New for you and on their dashboard${when}. You can follow it on Team, Tasks, and you will see when they open it.`; lbl = `Send to ${m.Title}`; } }
        sum.textContent = line; btn.textContent = lbl; };
      const ntAll = () => { ntWarn(); ntSum(); root.querySelectorAll('[data-ntpick]').forEach(x => x.setAttribute('aria-pressed', String(own && x.dataset.ntpick === own.value))); };
      $('nt-card').addEventListener('change', ntAll); $('nt-card').addEventListener('input', (e) => { if (e.target && e.target.id === 'nt-title') return; ntAll(); });
      if (due) due.addEventListener('change', () => { due.dataset.touched = '1'; });
      root.querySelectorAll('[data-ntpick]').forEach(b => b.onclick = () => { if (!own) return; const o = own.querySelector(`option[value="${b.dataset.ntpick}"]`); if (o) o.hidden = false; own.value = b.dataset.ntpick; own.dispatchEvent(new Event('change', { bubbles: true })); });
      root.querySelectorAll('[data-ntdue]').forEach(b => b.onclick = () => { if (!due) return; due.value = b.dataset.ntdue; due.dataset.touched = '1'; due.dispatchEvent(new Event('change', { bubbles: true })); });
      // Start from a saved one: fills the title, who gets it and the due date, then you change what you like.
      const use = $('nt-use'); if (use) use.onchange = () => { const t = handTpls().find(x => x.id === use.value); if (!t) return;
        S.ntKeep = ntKeep({ title: (t.lines && t.lines[0]) || t.name, tpl: t.id, due: dueDefault(num(t.dueIn) || 7), det: t.note || ($('nt-det') || {}).value || '' });
        S.newKind = t.ch === 'teams' ? (teamsUnder().length ? 'Teams' : 'Task') : t.ch === 'each' || t.ch === 'all' ? 'Mass' : 'Task'; render(); };
      const K = S.ntKeep || {}, tpl = K.tpl && handTpls().find(x => x.id === K.tpl);
      if (tpl && !K.applied && $('nt-kind').value === 'Mass' && tpl.ch === 'each' && (tpl.people || []).length) { K.applied = true; const want = new Set(tpl.people.map(num));
        const sel = $('nt-team'); if (sel && [...sel.options].some(o => o.value === '__all') && sel.value !== '__all') { sel.value = '__all'; $('nt-aud').outerHTML = audBox('nt', '__all'); wireAud(); }
        root.querySelectorAll('[data-audp][data-pfx="nt"]').forEach(x => { x.checked = want.has(num(x.dataset.audp)); }); audCount('nt'); }
      ntAll();
    }

    on('nt-save', async () => {
      const title = $('nt-title').value.trim(); if (!title) return fieldErr('nt-title', 'Enter a title');
      const kind = $('nt-kind').value, seatId = (kind === 'Mass' || kind === 'RFI' || kind === 'Teams') ? 0 : num($('nt-seat')?.value); // a hidden seat box never routes a team send
      const base = {
        Title: title, Kind: kind === 'Teams' ? 'Task' : kind, Lane: $('nt-lane').value, Priority: $('nt-prio').value, Status: 'Open',
        DueDate: $('nt-due').value, Details: $('nt-det').value, Effort: num($('nt-eff').value) || 2,
        ParentTaskId: num($('nt-parent').value), AnswerOptions: kind === 'RFI' ? $('nt-opts').value : '',
        IsCCPriority: !!$('nt-cc')?.checked, IsCUI: !!$('nt-cui')?.checked, IsPinned: !!$('nt-pin')?.checked, CompletedAt: ''
      };
      // Saved for next time (and maybe on a repeat), the same as a saved hand-down.
      const keepTpl = async (o) => { const tn = (($('nt-tpl') || {}).value || '').trim(); if (!tn) return ''; const ev = ($('nt-every') || {}).value || '';
        await handTplSave(Object.assign({ name: tn.slice(0, 80), lines: tn === title ? [] : [title], every: ev, next: ev ? handNext(todayStr(), ev) : '', dueIn: Math.max(1, daysTo(base.DueDate) || 7), note: base.Details || '' }, o)); return `. Saved as "${tn.slice(0, 80)}"`; };
      // Teams: you keep one task, and each team's supervisor gets a piece of it, due back a work day before yours.
      if (kind === 'Teams') {
        const rows = [...root.querySelectorAll('.nt-trow')].filter(r => r.querySelector('.nt-tk').checked); if (!rows.length) return toast('Pick at least one team');
        const to = rows.map(r => memById(r.querySelector('.nt-tw').value)); if (to.some(m => !m)) return toast('A team you picked has nobody to send it to');
        const tt = rows.map(r => r.querySelector('b').textContent), uid = num(S.me.UnitId);
        const p = await spCreate(L.tasks, Object.assign({}, base, { OwnerMemberId: num(S.me.Id), OwnerName: S.me.Title, AssignedSeatId: 0, UnitId: uid, TeamName: S.me.TeamName || '' }));
        if (!p || !p.Id) return toast('Could not create it. Try again.');
        await logUpdate(p.Id, 'Created', `by ${S.me.Title}`);
        const back = base.DueDate && daysTo(base.DueDate) > 1 ? prevWorkDay(uid, base.DueDate) : base.DueDate;
        let msg = await handSend(p, { ch: 'teams', lines: [title], typed: false, to, tt, due: back, note: '', btn: $('nt-save') });
        msg += await keepTpl({ ch: 'teams', teams: rows.map(r => num(r.dataset.uid)), people: [] });
        S.ntKeep = null; S.view = 'board'; await loadAll(); return toast(`${msg}. Track it on Team, Tasks.`);
      }
      const who = (kind === 'Mass' || kind === 'RFI') ? audPicked('nt', $('nt-team').value) : [S.members.find(m => num(m.Id) === num($('nt-owner').value))].filter(Boolean);
      if (!who.length) return toast('Pick at least one person');
      if ((kind === 'Mass' || kind === 'RFI') && hasCol(S.tasks, 'BroadcastId')) base.BroadcastId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await pool(who, async (m) => {
        const t = await spCreate(L.tasks, Object.assign({}, base, seatId || num(m.Id) !== num(S.me.Id) ? dlgCols() : {}, { OwnerMemberId: seatId ? 0 : num(m.Id), OwnerName: seatId ? seatTitle(seatId) : m.Title, AssignedSeatId: seatId, ...(() => { const ps = seatId && S.positions.find(p => num(p.Id) === seatId); return ps && num(ps.UnitId) ? { UnitId: num(ps.UnitId), TeamName: unitTitle(ps.UnitId) } : { UnitId: num(m.UnitId), TeamName: m.TeamName || '' }; })() }));
        if (t && t.Id) await logUpdate(t.Id, 'Created', `by ${S.me.Title}`);
      }, 4, (d, n) => { const p = $('nt-prog'); if (p) p.textContent = `Sending ${d}/${n}...`; });
      // Say where it went, so nobody wonders whether it was sent.
      const saved = kind === 'Mass' ? await keepTpl({ ch: who.length === audience('__all').length && $('nt-team').value === '__all' ? 'all' : 'each', teams: [], people: who.map(m => num(m.Id)) }) : '';
      S.ntKeep = null;
      toast(who.length > 1 ? `Sent to ${who.length} people${saved}. Track it on Team, Tasks.` : seatId ? `Sent to ${seatTitle(seatId)}. Track it on Team, Tasks.` : num(who[0].Id) === num(S.me.Id) ? 'Created. It is on your dashboard.' : `Sent to ${who[0].Title}. Track it on Team, Tasks.`);
      S.view = who.length > 1 ? 'board' : 'queue'; await loadAll();
    });

    // A to-do for yourself, straight from the dashboard.
    const qAdd = async () => { if (!num(S.me.Id)) { toast('Add yourself to the roster first'); return; } const t = ($('q-add') || {}).value ? $('q-add').value.trim() : ''; if (!t) { toast('Type what you need to do'); return; }
      const nt = await spCreate(L.tasks, { Title: t.slice(0, 250), Kind: 'Task', Lane: focusOn() || 'Mission', Priority: 'Normal', Status: 'Open', DueDate: $('q-add-due').value || addDays(3), Details: '', Effort: 1, ParentTaskId: 0, IsCUI: false, IsPinned: false, CompletedAt: '',
        OwnerMemberId: num(S.me.Id), OwnerName: S.me.Title, AssignedSeatId: 0, UnitId: num(S.me.UnitId), TeamName: S.me.TeamName || '' });
      if (nt && nt.Id) await logUpdate(nt.Id, 'Created', `by ${S.me.Title}`);
      toast('Added to your dashboard'); await loadAll(); const f = $('q-add'); if (f) f.focus(); };
    on('q-add-btn', qAdd);
    if ($('q-add')) $('q-add').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); run(qAdd, $('q-add-btn')); } };
    on('nc-save', async () => {
      const title = $('nc-title').value.trim(), rawItems = $('nc-items').value.split(/\r?\n|,/).map(x => x.trim()).filter(Boolean);
      if (!title || !rawItems.length) return toast('Enter title and items');
      const team = $('nc-team').value, who = audPicked('nc', team); if (!who.length) return toast('Pick at least one person');
      const lane = $('nc-lane').value, due = $('nc-due').value;
      const cl = await spCreate(L.checklists, { Title: title, UnitId: num(S.units[0]?.Id), Lane: lane, DueDate: due, Audience: (team === '__all' ? 'All' : team) + (who.length < audience(team).length ? ` (${who.length} picked)` : ''), Active: true });
      const items = []; let idx = 1;
      for (const name of rawItems) items.push(await spCreate(L.items, { Title: name, ChecklistId: cl.Id, SortOrder: idx++ }));
      const pairs = []; items.forEach(ci => who.forEach(m => pairs.push([ci, m])));
      await pool(pairs, ([ci, m]) => spCreate(L.marks, { Title: `${ci.Title} - ${m.Title}`, ChecklistId: cl.Id, ChecklistTitle: title, ItemId: ci.Id, ItemName: ci.Title, MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', Lane: lane, DueDate: due, Status: 'Open', Note: '' }), 4, (d, n) => { const p = $('nc-prog'); if (p) p.textContent = `Assigning ${d}/${n}...`; });
      S.boardKey = 'c' + cl.Id; S.view = 'board'; toast('Checklist sent'); await loadAll();
    });

    if ($('sb-lane')) $('sb-lane').onchange = () => { S.boardLane = $('sb-lane').value; render(); };
    on('sb-additem-btn', async (btn) => {
      const name = $('sb-additem').value.trim(); if (!name) return;
      const cid = num(btn.dataset.id), cl = S.checklists.find(c => num(c.Id) === cid);
      const people = [...new Map(S.marks.filter(m => num(m.ChecklistId) === cid).map(m => [num(m.MemberId), m])).values()];
      const ci = await spCreate(L.items, { Title: name, ChecklistId: cid, SortOrder: S.items.filter(i => num(i.ChecklistId) === cid).length + 1 });
      await pool(people, (p) => spCreate(L.marks, { Title: `${name} - ${p.MemberName}`, ChecklistId: cid, ChecklistTitle: cl.Title, ItemId: ci.Id, ItemName: name, MemberId: num(p.MemberId), MemberName: p.MemberName, UnitId: num(p.UnitId), TeamName: p.TeamName || '', Lane: cl.Lane, DueDate: cl.DueDate, Status: 'Open', Note: '' }), 4);
      toast('Item added'); await loadAll();
    });

    const saveCfg = async (uid, patch) => { await saveUnitCfg(uid, patch); await loadAll(); };
    root.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => run(async () => {
      const uid = num(b.dataset.u), ids = sideList(uid, true).map(x => num(x.Id)), i = ids.indexOf(num(b.dataset.id)), j = b.dataset.sq === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; await saveCfg(uid, { qOrder: ids });
    }, b));
    root.querySelectorAll('[data-sqhide]').forEach(b => b.onclick = () => run(async () => {
      const uid = num(b.dataset.u), bid = num(b.dataset.sqhide), h = new Set((unitCfg(uid).qHide || []).map(num)); h.has(bid) ? h.delete(bid) : h.add(bid); await saveCfg(uid, { qHide: [...h] }); toast(h.has(bid) ? 'Hidden for this team' : 'Showing again');
    }, b));
    // Hover or focus a goal and the tasks behind it light up, and the other way round.
    const relHi = (src, onn) => (src.dataset.rel || src.dataset.root || '').split(' ').filter(Boolean).forEach(r => root.querySelectorAll(`[data-root="${r}"], [data-rel~="${r}"]`).forEach(el => { if (el !== src) el.classList.toggle('relhi', onn); }));
    root.querySelectorAll('[data-rel], [data-root]').forEach(el => { el.addEventListener('mouseenter', () => relHi(el, true)); el.addEventListener('mouseleave', () => relHi(el, false)); el.addEventListener('focusin', () => relHi(el, true)); el.addEventListener('focusout', () => relHi(el, false)); });
    root.querySelectorAll('[data-goal]').forEach(b => b.onclick = (e) => { e.stopPropagation(); const w = root.querySelector(`[data-blk="${b.dataset.goal}"]`); if (!w) return; const g = w.closest('details'); if (g) g.open = true; w.scrollIntoView({ block: 'center', behavior: 'smooth' }); w.classList.add('relhi'); setTimeout(() => w.classList.remove('relhi'), 1600); });
    root.querySelectorAll('.tp-q').forEach(q => q.oninput = () => { const v = q.value.trim().toLowerCase(); root.querySelectorAll(`#${q.dataset.tp} .tp-i`).forEach(l => { l.style.display = !v || l.textContent.toLowerCase().includes(v) || l.querySelector('input').checked ? '' : 'none'; }); });
    root.querySelectorAll('[data-wtask]').forEach(el => { const go = (e) => { if (e.target.closest('button,a,input,label,select,textarea,iframe')) return; S.modal = { type: 'task', id: num(el.dataset.wtask) }; render(); }; el.onclick = go; el.onkeydown = (e) => { if (e.key === 'Enter') go(e); }; });
    root.querySelectorAll('[data-wfil]').forEach(b => b.onclick = () => { S.watchFil = S.watchFil === b.dataset.wfil ? '' : b.dataset.wfil; render(); });
    root.querySelectorAll('[data-drill]').forEach(b => b.onclick = () => { S.drill = b.dataset.drill || null; render(); const d = $('drill'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'nearest' }); });
    root.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => { S.tlWhole = b.dataset.tl === 'whole'; render(); });
    on('md-cmt-go', async (btn) => { const txt = $('md-cmt').value.trim(); if (!txt) return toast('Write a comment first'); await spCreate(L.updates, { Title: COMMENT, TaskId: num(btn.dataset.id), AuthorName: asWho(), Note: txt.slice(0, 1000), CreatedAt: new Date().toISOString() }); await loadAll(); toast('Comment added'); });
    on('wt-post', async (btn) => { const txt = $('wt-cmt').value.trim(); if (!txt) return toast('Write a comment first'); await logWatch(btn.dataset.id, COMMENT, txt.slice(0, 1000)); await loadAll(); toast('Comment added'); });
    root.querySelectorAll('[data-wsev]').forEach(b => b.onclick = () => run(async () => { const w = S.watch.find(x => num(x.Id) === num(b.dataset.id)); if (!w || w.Severity === b.dataset.wsev) return; await spUpdate(L.watch, w.Id, { Severity: b.dataset.wsev }); await logWatch(w.Id, `Severity: ${w.Severity} to ${b.dataset.wsev}`); await loadAll(); toast(`Set to ${b.dataset.wsev}`); }, b));
    root.querySelectorAll('[data-wclose]').forEach(b => b.onclick = () => run(async () => { await spUpdate(L.watch, num(b.dataset.wclose), { Active: false }); await logWatch(b.dataset.wclose, 'Closed'); S.modal = null; await loadAll(); toast('Watch item closed'); }, b));
    on('wi-add', async () => {
      const title = $('wi-title').value.trim(); if (!title) return;
      const nw = await spCreate(L.watch, { Title: title, Severity: $('wi-sev').value, Note: $('wi-note').value.trim(), OwnerName: S.me.Title, TeamName: S.me.TeamName || '', ChainOnly: !!$('wi-chain').checked, Active: true }); if (nw && nw.Id) await logWatch(nw.Id, `Opened as ${$('wi-sev').value}`, $('wi-note').value.trim());
      toast('Watch item added'); await loadAll();
    });

    // Cover a seat: the button stays off until someone is picked, then names who and which seat.
    const cvLabel = () => { const b = $('cv-add'); if (!b) return; const p = S.positions.find(x => num(x.Id) === num($('cv-pos').value)), m = S.members.find(x => num(x.Id) === num($('cv-mem').value)), typ = $('cv-type').value;
      b.disabled = !p || !m; b.textContent = !p || !m ? 'Pick who acts first' : typ === 'Primary' ? `Make ${m.Title} the holder of ${p.Title}` : `${typ === 'Acting' ? 'Cover' : 'Temp fill'} ${p.Title} with ${m.Title}`; };
    if ($('cv-mem')) { $('cv-mem').onchange = cvLabel; $('cv-type').onchange = cvLabel; $('cv-pos').onchange = () => { S.covPre = { pos: num($('cv-pos').value), start: $('cv-start').value, end: $('cv-end').value }; render(); }; cvLabel(); }
    // From a seat's window on the org chart: open Coverage with that seat picked.
    root.querySelectorAll('[data-seatcover]').forEach(b => b.onclick = () => { S.covPre = { pos: num(b.dataset.seatcover) }; S.modal = null; S.view = 'coverage'; render(); const m = $('cv-mem'); if (m) m.focus(); });
    root.querySelectorAll('[data-covit]').forEach(b => b.onclick = () => { S.covPre = { pos: num(b.dataset.covit), start: b.dataset.start, end: b.dataset.end }; render(); const f = $('cov-form'); if (f) { f.scrollIntoView({ block: 'center' }); const m = $('cv-mem'); if (m) m.focus(); } });
    on('cv-add', async () => {
      const p = S.positions.find(x => num(x.Id) === num($('cv-pos').value)), m = S.members.find(x => num(x.Id) === num($('cv-mem').value)), typ = $('cv-type').value;
      if (!p || !m) return toast('Pick who acts first');
      if (typ === 'Primary' && !confirm(`Make ${m.Title} the holder of ${p.Title}? Work sent to this seat goes to them from now on.`)) return;
      const st = typ === 'Primary' ? '' : ($('cv-start') ? $('cv-start').value : ''), en = typ === 'Primary' ? '' : $('cv-end').value, later = st > todayStr();
      if (en && st && en < st) return toast('Until has to be on or after From');
      // Coverage that starts later needs the StartDate column (the list checker adds it on an older site).
      if (later && S.assignments.length && !hasCol(S.assignments, 'StartDate')) return toast('Open the list checker (Admin) to add StartDate to Ech_Assignments, then set coverage ahead of time');
      await spCreate(L.assignments, Object.assign({ Title: `${p.Title} ${typ}`, PositionId: num(p.Id), PositionName: p.Title, UnitId: num(p.UnitId), MemberId: num(m.Id), MemberName: m.Title, AssignType: typ, EndDate: en }, later ? { StartDate: st } : {}));
      if (typ !== 'Primary') await coverDone(p, m); S.covPre = null; toast(typ === 'Primary' ? `${m.Title} now holds ${p.Title}` : later ? `${m.Title} covers ${p.Title} from ${fmtDay(st)} until ${fmtDay(en)}` : `${m.Title} covers ${p.Title} until ${fmtDay(en)}`); await loadAll();
    });
    // Change how long someone covers a seat, right in the table.
    root.querySelectorAll('[data-cvend]').forEach(inp => inp.onchange = () => run(async () => {
      const a = S.assignments.find(x => num(x.Id) === num(inp.dataset.cvend)); if (!a) return;
      const v = inp.value, st = asgStart(a);
      if (!v) return toast('Pick an end date, or press End');
      if (st && v < st) { inp.value = String(a.EndDate || '').slice(0, 10); return toast('The end has to be on or after the start'); }
      await spUpdate(L.assignments, a.Id, { EndDate: v }); await loadAll(); toast(`${a.MemberName} covers ${a.PositionName} until ${fmtDay(v)}`);
    }));

    on('nm-add', async () => {
      const name = $('nm-name').value.trim(), email = $('nm-email').value.trim().toLowerCase();
      if (!name || !/@/.test(email)) return toast('Enter a name and email');
      await addFromGal({ name, email });
      await loadAll(); toast(`Added ${name}`);
    });

    // GAL search as you type (only the results area redraws, so typing is not interrupted)
    const galQ = $('gal-q'), galRes = $('gal-res');
    let galTimer = null, galSeq = 0;
    const drawGal = () => { if ($('gal-res')) $('gal-res').innerHTML = galHits(); if ($('galfix-res')) $('galfix-res').innerHTML = galFixes(); };
    if (galQ) galQ.oninput = () => {
      S.galQ = galQ.value; clearTimeout(galTimer);
      const q = galQ.value.trim();
      if (q.length < 3) { S.gal = []; S.galNote = ''; drawGal(); return; }
      galTimer = setTimeout(async () => {
        const seq = ++galSeq; S.galNote = 'Searching...'; drawGal();
        try { const hits = await galSearch(q); if (seq !== galSeq) return; S.gal = hits.filter(inGalUnit).concat(hits.filter(g => !inGalUnit(g))); S.galNote = hits.length ? '' : 'No one in the GAL matches that.'; }
        catch (e) { S.gal = []; S.galNote = e.message + '. You can still add someone by hand below.'; }
        drawGal();
      }, 350);
    };
    if ($('gal-role')) $('gal-role').onchange = () => { S.galRole = $('gal-role').value; };
    if (galRes) galRes.onclick = (e) => {
      const add = e.target.closest('[data-gal]');
      if (add) run(async () => { const g = S.gal[num(add.dataset.gal)]; await addFromGal(g); await loadAll(); toast(`Added ${g.name}`); }, add);
    };
    if ($('galfix-res')) $('galfix-res').onclick = (e) => {
      const fix = e.target.closest('[data-galfix]');
      if (fix) run(async () => {
        const list = fix.dataset.galfix === 'all' ? S.galFix : [S.galFix[num(fix.dataset.galfix)]];
        for (const f of list) await saveMember(f.m.Id, { Title: f.name });
        S.galFix = S.galFix.filter(f => !list.includes(f)); await loadAll(); toast(`Updated ${list.length} name${list.length > 1 ? 's' : ''}`);
      }, fix);
    };
    on('gal-paste-go', async (btn) => {
      const emails = [...new Set(($('gal-paste').value.match(/[^\s<>,;"']+@[^\s<>,;"']+/g) || []).map(x => x.toLowerCase()))];
      if (!emails.length) return toast('Paste at least one email');
      let added = 0; const missing = [], already = [];
      for (const em of emails) {
        btn.textContent = `Looking up ${added + missing.length + already.length + 1}/${emails.length}...`;
        if (onRoster(em)) { already.push(em); continue; }
        const g = (await galSearch(em).catch(() => [])).find(x => x.email === em);
        if (g) { await addFromGal(g); added++; } else missing.push(em);
      }
      await loadAll();
      toast(`Added ${added}${already.length ? `, ${already.length} already on the roster` : ''}${missing.length ? `, not found in the GAL: ${missing.join(', ')}` : ''}`);
    });
    on('gal-check', async (btn) => {
      const fixes = [];
      await pool(S.members.filter(m => /@/.test(m.Email || '')), async (m) => {
        const g = (await galSearch(m.Email).catch(() => [])).find(x => x.email === String(m.Email).toLowerCase().trim());
        if (g && g.name && g.name !== m.Title) fixes.push({ m, name: g.name, display: g.display });
      }, 3, (d, n) => { btn.textContent = `Checking ${d}/${n}...`; });
      btn.textContent = 'Check names against the GAL';
      S.galFix = fixes.sort((a, b) => byRank(a.m, b.m)); S.galFixNote = fixes.length ? '' : 'Every name matches the GAL.'; drawGal();
    });

    // Roster filter and drag a person to another team
    const pplQ = $('ppl-q');
    if (pplQ) pplQ.oninput = () => { const q = pplQ.value.trim().toLowerCase(); root.querySelectorAll('.prow').forEach(c => { c.style.display = !q || c.dataset.q.includes(q) ? '' : 'none'; });
      // Folded teams hold no rows to filter: open them all, then filter again.
      if (q && [...S.collapsed].some(x => typeof x === 'number')) { const v = pplQ.value; S.collapsed.clear(); ocSave(); render(); const n = $('ppl-q'); if (n) { n.value = v; n.focus(); n.dispatchEvent(new Event('input')); } } };
    root.querySelectorAll('.prow').forEach(c => { c.ondragstart = (e) => { e.stopPropagation(); e.dataTransfer.setData('text/plain', c.dataset.id); e.dataTransfer.effectAllowed = 'move'; }; });
    root.querySelectorAll('[data-tdrag]').forEach(c => { c.ondragstart = (e) => { if (e.target.closest && e.target.closest('.prow')) return; e.dataTransfer.setData('text/plain', 't' + c.dataset.tdrag); e.dataTransfer.effectAllowed = 'move'; }; });
    root.querySelectorAll('[data-drop]').forEach(col => {
      col.ondragover = (e) => { e.preventDefault(); e.stopPropagation(); col.classList.add('over'); };
      col.ondragleave = (e) => { e.stopPropagation(); col.classList.remove('over'); };
      col.ondrop = (e) => {
        e.preventDefault(); e.stopPropagation(); col.classList.remove('over');
        const raw = e.dataTransfer.getData('text/plain'), unit = num(col.dataset.drop); if (!unit) return;
        if (raw[0] === 't') { // a team dropped on a team: it now reports there
          const tid = num(raw.slice(1)), t = planView(() => S.units.find(x => num(x.Id) === tid)); if (!t || tid === unit || num(t.ParentUnitId) === unit) return;
          return run(() => orgDo({ t: 'unit', id: tid, parent: unit }, `Moved ${t.Title} under ${planView(() => unitTitle(unit))}`)); }
        const id = num(raw), m = S.allMembers.find(x => num(x.Id) === id && !x.DepartedOn); // incoming people too
        if (!m) return; const cur = planView(() => num((S.allMembers.find(x => num(x.Id) === id) || {}).UnitId)); if (cur === unit) return;
        run(() => orgDo({ t: 'move', id, to: unit }, `${m.Title} moved to ${planView(() => unitTitle(unit))}`));
      };
    });
    // Org chart toolbar, plan bar and selecting several people
    if ($('org-pick')) $('org-pick').onclick = () => { S.orgPick = S.orgPick ? null : new Set(); render(); };
    on('pick-clear', () => { S.orgPick = null; render(); });
    on('pick-go', async (btn) => { const to = num($('pick-to').value), ids = [...(S.orgPick || [])]; if (!to || !ids.length) return;
      const ops = ids.map(id => ({ t: 'move', id, to })), n = ids.length;
      if (await orgDo(ops, `Moved ${n} ${n === 1 ? 'person' : 'people'} to ${planView(() => unitTitle(to))}`, { btn })) { S.orgPick = null; render(); } });
    on('org-undo', () => orgUndo());
    if ($('org-plan')) $('org-plan').onclick = planStart;
    on('plan-go', async (btn) => { btn.disabled = true; await planApply(btn); });
    on('plan-share', () => planShare());
    if ($('plan-back')) $('plan-back').onclick = () => { if (S.plan && S.plan.ops.length) { S.plan.ops.pop(); planSave(); render(); toast('Took the last change out of the plan'); } };
    if ($('plan-drop')) $('plan-drop').onclick = () => { if (S.plan.ops.length && !confirm(`Throw away this plan and its ${S.plan.ops.length} change${S.plan.ops.length === 1 ? '' : 's'}? Nothing was saved, so nothing changes.`)) return; S.plan = null; planSave(); render(); toast(S.plan === null ? 'Plan thrown away' : ''); };
    if ($('plan-name')) $('plan-name').onchange = () => { if (S.plan) { S.plan.name = $('plan-name').value.trim().slice(0, 80); planSave(); } };
    // Find: people and teams anywhere in your area, not just the open team
    if (pplQ) { const fill = () => { const q = pplQ.value.trim().toLowerCase(), box = $('ofind'); if (!box) return; if (q.length < 2) { box.innerHTML = ''; return; }
        const hits = planView(() => { const ids = new Set(S.units.filter(u => inOrg(u.Id)).map(u => num(u.Id)));
          const ts = S.units.filter(u => ids.has(num(u.Id)) && u.Title.toLowerCase().includes(q)).slice(0, 6).map(u => `<button type="button" class="chip t-blue" data-act="osel" data-id="${u.Id}">${esc(u.Title)}</button>`);
          const ps = S.allMembers.filter(m => !m.DepartedOn && (ids.has(num(m.UnitId)) || !orgScope()) && `${m.Title} ${m.Email || ''}`.toLowerCase().includes(q)).slice(0, 8).map(m => `<span class="chip"><button type="button" class="lnk" data-act="person" data-id="${m.Id}">${esc(m.Title)}</button>${num(m.UnitId) && unitTitle(m.UnitId) ? ` in <button type="button" class="lnk" data-act="osel" data-id="${m.UnitId}">${esc(unitTitle(m.UnitId))}</button>` : ' not placed yet'}</span>`);
          return ts.concat(ps); });
        box.innerHTML = hits.length ? `<div class="row" style="flex-wrap:wrap;gap:6px">${hits.join('')}</div>` : '<div class="muted" style="font-size:13px">No person or team by that name.</div>';
        box.querySelectorAll('[data-act]').forEach(x => x.onclick = () => { const id = num(x.dataset.id); if (x.dataset.act === 'osel') { S.orgSel = id; pplQ.value = ''; render(); } else { S.modal = { type: planOn() ? 'omove' : 'person', id }; render(); } }); };
      pplQ.addEventListener('input', fill); }
    // Merge, split, a level above, and moving someone inside a plan
    on('om-merge', async (btn) => { const into = num($('om-into').value), u = S.units.find(x => num(x.Id) === num(btn.dataset.id)); if (!into) return;
      await orgDo({ t: 'merge', id: num(btn.dataset.id), into, dep: !!($('om-dep') && $('om-dep').checked) }, `Merged ${planView(() => unitTitle(btn.dataset.id))} into ${planView(() => unitTitle(into))}`, { btn }); });
    on('sp-go', async (btn) => { const op = splitOp(btn.dataset.id); if (!op) return toast('Name at least one new team, or untick Keep to break it up');
      const nm = planView(() => unitTitle(btn.dataset.id)); await orgDo(op, op.keep ? `Made ${op.parts.map(p => p.name).join(', ')} out of ${nm}` : op.parts.length ? `Split ${nm}` : `Broke up ${nm}`, { btn }); });
    on('lv-go', async (btn) => { const name = $('lv-name').value.trim().slice(0, 100); if (!name) return fieldErr('lv-name', 'Enter a name');
      const w = [num(btn.dataset.id), ...[...root.querySelectorAll('.lv-with:checked')].map(c => num(c.value))];
      await orgDo({ t: 'wrap', id: num(btn.dataset.id), newId: tmpId(), name, with: w, lead: num($('lv-lead').value) }, `Added ${name} above ${planView(() => unitTitle(btn.dataset.id))}`, { btn }); });
    on('om-go', async (btn) => { const to = num($('om-unit').value), id = num(btn.dataset.id); await orgDo({ t: 'move', id, to }); });

    on('in-save', async () => {
      const name = $('in-name').value.trim().replace(/\s+/g, ' ').slice(0, 100), email = $('in-email').value.trim().toLowerCase(), uid = num($('in-unit').value), arr = $('in-arr').value, afsc = $('in-afsc').value.trim().toUpperCase().slice(0, 12);
      if (!name) return toast('Enter their rank and name');
      if (email && !/@/.test(email)) return toast('That email does not look right');
      if (email && onRoster(email)) return toast(`${onRoster(email).Title} already has that email`);
      const cols = await memCols(), u = S.units.find(x => num(x.Id) === uid);
      await spCreate(L.members, Object.assign({ Title: name, Email: email, UnitId: uid, TeamName: u ? u.Title : '', RoleLevel: 'Member' }, cols.has('ArrivalDate') && arr ? { ArrivalDate: arr } : {}, cols.has('AFSC') && afsc ? { AFSC: afsc } : {}));
      if (email) { await accessAdd(email); S.acc = null; }
      S.modal = null; await loadAll(); toast(`${name} added as incoming${u ? ' to ' + u.Title : ''}`);
    });
    // Person editor
    on('pm-gal', async () => {
      const em = $('pm-email').value.trim().toLowerCase();
      if (!em) { // No email yet (someone incoming): look them up by name.
        const n = splitName($('pm-name').value); if (!n.last) { $('pm-galnote').textContent = 'Enter a name or an email first.'; return; }
        const hits = (await galSearch(n.first ? `${n.last}, ${n.first}` : n.last).catch(() => [])).filter(g => !onRoster(g.email));
        if (hits.length === 1) { $('pm-name').value = hits[0].name; $('pm-email').value = hits[0].email; $('pm-galnote').textContent = `GAL: ${hits[0].display}. Press Save to keep it.`; return; }
        $('pm-galnote').textContent = hits.length ? `${hits.length} in the GAL by that name: ${hits.slice(0, 6).map(g => `${g.display} (${g.email})`).join('; ')}. Type the right email, then Save.` : 'Not in the GAL yet. Try again after they get their DAF365 account.';
        return;
      }
      const g = (await galSearch(em)).find(x => x.email === em);
      if (!g) { $('pm-galnote').textContent = 'No GAL match for that email.'; return; }
      $('pm-name').value = g.name; $('pm-galnote').textContent = `GAL: ${g.display}`;
    });
    on('pm-save', async (btn) => {
      const id = num(btn.dataset.id), sv = $('pm-seat').value, oldU = num((S.allMembers.find(x => num(x.Id) === id) || {}).UnitId);
      const r = await saveMember(id, { Title: $('pm-name').value, Email: $('pm-email').value, UnitId: num($('pm-unit').value), Capacity: $('pm-cap').value, MemberType: $('pm-type') ? $('pm-type').value : '', ...($('pm-other') ? { OtherInfo: otherSave($('pm-other').value) } : {}), ...Object.fromEntries(PFIELDS.filter(([c]) => $('pm-' + c)).map(([c]) => [c, $('pm-' + c).value.trim()])) });
      if (!r) return;
      if (r.newEmail) { await accessAdd(r.newEmail); S.acc = null; } // incoming person got their email: give them access
      const recs = r.moved ? [{ k: 'move', id, to: oldU }] : []; // the team and lead parts of the save can be undone from the org chart
      if (sv[0] === 'u') { await loadAll(); const uid = num(sv.slice(1)), st = leadSeats(uid)[0], was = st ? primaryIn(S.assignments, st.Id) : 0; await setLead(uid, id, 'lead');
        await loadAll(); const s2 = leadSeats(uid)[0]; if (s2 && was !== id) recs.push(st ? { k: 'holder', seat: num(s2.Id), to: was } : { k: 'newSeat', id: num(s2.Id) }); }
      else if (num(sv)) { await loadAll(); const p = S.positions.find(x => num(x.Id) === num(sv)), was = primaryIn(S.assignments, sv); await setPrimary(num(sv), id, p.Title, p.UnitId); if (was !== id) recs.push({ k: 'holder', seat: num(sv), to: was }); }
      undoPush(`the team change for ${r.title}`, recs);
      S.modal = null; await loadAll(); toast(`${r.title} saved`, recs.length ? () => orgUndo() : null);
    });
    if ($('pm-leave')) $('pm-leave').onclick = () => { const b = $('pm-leave-box'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
    on('pm-leave-go', async (btn) => markDeparted(num(btn.dataset.id), num($('pm-heir').value)));
    on('pm-del-go', async (btn) => {
      if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.classList.add('pri'); btn.textContent = 'Click again to delete'; return; }
      await markDeparted(num(btn.dataset.id), num($('pm-heir').value), true);
    });

    // Teams and seats edit mode
    if ($('org-edit')) $('org-edit').onclick = () => { S.orgEdit = true; render(); };
    if ($('org-cancel')) $('org-cancel').onclick = () => { S.orgTab = 'people'; render(); toast('Changes discarded'); };
    // "+" on a team
    on('at-unit-go', async () => {
      const pid = num(S.modal.id), names = [...new Set($('at-name').value.split(/[\n;]/).map(x => x.trim().slice(0, 100)).filter(Boolean))];
      if (!names.length) return toast('Enter a team name');
      const taken = names.find(n => planView(() => S.units.some(u => u.Title.toLowerCase() === n.toLowerCase()))); if (taken) return toast(`There is already a team called ${taken}`);
      const ld = num($('at-sub-lead').value), ops = names.map((name, i) => ({ t: 'addUnit', id: tmpId(), name, parent: pid, lead: i ? 0 : ld }));
      if (await orgDo(ops, names.length === 1 ? `Added ${names[0]}` : `Added ${names.length} teams`)) S.collapsed.delete(pid);
    });
    on('at-lead-go', async () => {
      const uid = num(S.modal.id), l = num($('at-lead').value), d = num($('at-dep').value);
      if (l && l === d) return toast('Pick different people for lead and deputy');
      await orgDo([{ t: 'lead', uid, which: 'lead', member: l }, { t: 'lead', uid, which: 'deputy', member: d }], 'Lead saved', { done: 'Lead saved' });
    });
    on('at-team-go', async () => {
      const id = num(S.modal.id), name = $('at-tname').value.trim(), parent = num($('at-tparent').value);
      if (!name) return toast('Enter a team name');
      if (planView(() => S.units.some(u => num(u.Id) !== id && u.Title.toLowerCase() === name.toLowerCase()))) return toast(`There is already a team called ${name}`);
      if (parent && planView(() => subtreeIds(id).includes(parent))) return toast('A team cannot report to a team under it');
      await orgDo({ t: 'unit', id, name, parent }, `${name} saved`, { done: `${name} saved` });
    });
    on('at-del', async (btn) => {
      const u = planView(() => S.units.find(x => num(x.Id) === num(btn.dataset.id))); if (!u) return;
      if (!num(u.ParentUnitId) && planView(() => S.members.some(m => num(m.UnitId) === num(u.Id)) || S.units.some(k => num(k.ParentUnitId) === num(u.Id)))) return toast(`${u.Title} is a top team. Move its people and teams out first.`);
      if (!planOn() && !btn.dataset.armed) { btn.dataset.armed = '1'; btn.classList.add('pri'); btn.textContent = 'Click again to delete'; return; }
      await orgDo({ t: 'delUnit', id: num(u.Id) }, `${u.Title} deleted`, { done: `${u.Title} deleted` });
    });
    on('st-del', async (btn) => {
      if (!planOn() && !btn.dataset.armed) { btn.dataset.armed = '1'; btn.classList.add('pri'); btn.textContent = 'Click again to delete'; return; }
      await orgDo({ t: 'delSeat', id: num(btn.dataset.id) }, 'Position deleted', { done: 'Position deleted' });
    });
    on('at-seat-go', async () => {
      const title = $('at-seat').value.trim(), uid = num(S.modal.id), holder = num($('at-holder').value);
      if (!title) return fieldErr('at-seat', 'Enter a title');
      await orgDo({ t: 'addSeat', id: tmpId(), title, unit: uid, holder }, `Added seat ${title}`, { done: `Added seat ${title}` });
    });
    on('st-save', async (btn) => {
      const id = num(btn.dataset.id), title = $('st-title').value.trim();
      if (!title) return toast('Enter a seat title');
      const isLead = $('st-lead').checked || $('st-tl').checked;
      await orgDo({ t: 'seat', id, title, unit: num($('st-unit').value), isLead, type: $('st-tl').checked ? 'TeamLead' : isLead ? 'Lead' : 'Duty', holder: num($('st-holder').value) }, `${title} saved`, { done: `${title} saved`, quiet: true });
      if (S.modal) { S.modal = null; render(); }
    });
    // Import roster
    // Update from a roster (Team > People)
    if ($('tu-unit')) $('tu-unit').onchange = () => { S.tu = { uid: num($('tu-unit').value), what: S.tu && S.tu.what }; render(); };
    root.querySelectorAll('.tu-what').forEach(c => c.onchange = () => { const w = tuWhat(); w[c.value] = c.checked; S.tu.what = w; S.tu.json = ($('tu-json') || {}).value || ''; S.tu.plan = null; render(); });
    if ($('tu-copy')) $('tu-copy').onclick = async () => { const txt = tuPrompt(S.tu.uid, tuWhat());
      try { await navigator.clipboard.writeText(txt); toast('Prompt copied. Paste it into GenAI.mil with your product.'); }
      catch (e) { const d = root.querySelector('#tu-prompt'); d.closest('details').open = true; d.select(); toast('Press Ctrl+C to copy the selected prompt'); } };
    on('tu-read', () => { const txt = $('tu-json').value; S.tu.json = txt; if (!jsonBlocks(txt).length) return toast("Paste GenAI's JSON answer first");
      S.tu.plan = tuPlan(S.tu.uid, txt, tuWhat()); render(); const t = root.querySelector('.tu-t, .tu .focus'); if (t) t.scrollIntoView({ block: 'nearest' }); });
    on('tu-clear', () => { S.tu = { uid: S.tu.uid, what: S.tu.what }; render(); });
    root.querySelectorAll('[data-tuo]').forEach(c => c.onchange = () => { const r = S.tu.plan.rows[num(c.dataset.tuo)]; if (r) r.tick = c.checked; S.tu.json = $('tu-json').value; render(); });
    if ($('tu-all')) $('tu-all').onchange = () => { S.tu.plan.rows.forEach(r => { r.tick = $('tu-all').checked; }); render(); };
    on('tu-save', async (btn) => { btn.disabled = true; await tuSave(btn); });
    on('tu-undo', async () => { if (confirm('Put back every change from your last roster update?')) await tuUndo(); });
    // Tasks from email and To Do (test, admins only)
    const atKeep = () => { if (S.at) S.at.json = ($('at-json') || {}).value || S.at.json || ''; };
    root.querySelectorAll('.at-src').forEach(c => c.onchange = () => { atKeep(); S.at.opt = Object.assign(atOpt(), { [c.value]: c.checked }); render(); });
    if ($('at-days')) $('at-days').onchange = () => { atKeep(); S.at.opt = Object.assign(atOpt(), { days: num($('at-days').value) || 14 }); render(); };
    if ($('at-cui')) $('at-cui').onchange = () => { atKeep(); S.at.opt = Object.assign(atOpt(), { cui: $('at-cui').checked }); render(); };
    if ($('at-copy')) $('at-copy').onclick = async () => { const txt = atPrompt(atOpt());
      try { await navigator.clipboard.writeText(txt); toast('Prompt copied. Paste it into your work AI.'); }
      catch (e) { const d = root.querySelector('#at-prompt'); d.closest('details').open = true; d.select(); toast('Press Ctrl+C to copy the selected prompt'); } };
    on('at-read', () => { const txt = $('at-json').value; S.at.json = txt; if (!jsonBlocks(txt).length) return toast("Paste the AI's JSON answer first");
      S.at.plan = atPlan(txt); render(); const t = root.querySelector('.at-t'); if (t) t.scrollIntoView({ block: 'nearest' }); });
    on('at-clear', () => { S.at = { opt: S.at.opt }; render(); });
    root.querySelectorAll('[data-ato]').forEach(c => c.onchange = () => { const r = S.at.plan.rows[num(c.dataset.ato)]; if (r) r.tick = c.checked; atKeep(); render(); });
    if ($('at-all')) $('at-all').onchange = () => { S.at.plan.rows.forEach(r => { r.tick = $('at-all').checked; }); atKeep(); render(); };
    on('at-save', async (btn) => { btn.disabled = true; await atSave(btn); });
    on('at-undo', async () => { if (confirm('Remove every task your last import added?')) await atUndo(); });
    if ($('imp-copy')) $('imp-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(importPrompt()); toast('Prompt copied. Paste it into GenAI.mil with your roster.'); }
      catch (e) { const d = root.querySelector('#imp-prompt'); d.closest('details').open = true; d.select(); toast('Press Ctrl+C to copy the selected prompt'); }
    };
    ['imp-clear', 'imp-clear2'].forEach(k => { if ($(k)) $(k).onclick = () => { S.imp = null; render(); }; });
    on('imp-read', async (btn) => {
      const text = $('imp-json').value, gu = (($('imp-unit') || {}).value || '').trim().slice(0, 100);
      if (gu !== galUnit()) { try { localStorage.setItem('ech-galunit', gu); } catch (e) {} if (orgCfgOk() && S.settings) await saveOrgCfg({ galUnit: gu }).catch(() => {}); }
      let r; try { r = parseImport(text); } catch (e) { S.imp = { text }; render(); return toast(e.message); }
      S.imp = Object.assign(r, { text, parent: 0, note: 'Looking people up in the GAL...', busy: true, cols: await memCols() }); render();
      await impLookup((d, n) => { const b = $('imp-go'); if (b) b.textContent = `Looking up ${d}/${n}...`; });
      const miss = S.imp.people.filter(p => p.status === 'missing').length;
      S.imp.busy = false; S.imp.note = miss ? `${miss} not found in the GAL. Add an email, or they are added without one.` : 'Everyone was found.';
      render();
    });
    root.querySelectorAll('[data-ipick]').forEach(el => el.onchange = () => { const p = S.imp.people[num(el.dataset.ipick)]; if (el.value === 'skip') p.skip = true; else p.pick = el.value; p.guess = false; render(); }); // a person picked by hand is no longer a guess
    root.querySelectorAll('[data-ilater]').forEach(el => el.onchange = () => { S.imp.people[num(el.dataset.ilater)].later = el.checked; render(); });
    root.querySelectorAll('[data-iarr]').forEach(el => el.onchange = () => { S.imp.people[num(el.dataset.iarr)].arrives = el.value; });
    if ($('imp-only')) $('imp-only').onchange = (e) => { S.imp.only = e.target.checked; render(); };
    if ($('imp-inc')) $('imp-inc').onchange = (e) => { S.imp.inc = e.target.checked; render(); };
    root.querySelectorAll('[data-iwhat]').forEach(el => el.onchange = () => { S.imp.what = Object.assign({}, S.imp.what, { [el.dataset.iwhat]: el.checked }); render(); });
    root.querySelectorAll('[data-iteam]').forEach(el => el.onchange = () => { S.imp.people[num(el.dataset.iteam)].toUnit = num(el.value); });
    root.querySelectorAll('[data-iupd]').forEach(el => el.onchange = () => { S.imp.people[num(el.dataset.iupd)].upd = el.checked; render(); });
    root.querySelectorAll('[data-imove]').forEach(el => el.onchange = () => { S.imp.people[num(el.dataset.imove)].move = el.checked; render(); });
    root.querySelectorAll('[data-iskip]').forEach(el => el.onchange = () => { S.imp.people[num(el.dataset.iskip)].skip = el.checked; render(); });
    root.querySelectorAll('[data-imail]').forEach(el => el.oninput = () => { S.imp.people[num(el.dataset.imail)].email = el.value.trim(); });
    if ($('imp-parent')) $('imp-parent').onchange = () => { S.imp.parent = num($('imp-parent').value); };
    if ($('imp-skip')) $('imp-skip').onchange = () => { S.imp.skip = $('imp-skip').checked; };
    on('imp-go', runImport);
    on('org-done', saveStructure);
    if ($('org-add-unit')) $('org-add-unit').onclick = () => {
      const tr = document.createElement('tr'); tr.dataset.unit = 'new';
      tr.innerHTML = `<td><input class="inp" data-f="Title" placeholder="New team name" aria-label="New team name" /></td><td><select class="sel" data-f="ParentUnitId" aria-label="Reports to">${unitOptsFor(S.units[0] && S.units[0].Id, true)}</select></td><td class="muted">New</td>`;
      $('org-units').appendChild(tr); tr.querySelector('input').focus();
    };
    if ($('org-add-seat')) $('org-add-seat').onclick = () => {
      const tr = document.createElement('tr'); tr.dataset.seat = 'new';
      tr.innerHTML = `<td><input class="inp" data-f="Title" placeholder="e.g. Supervisor, Team C" aria-label="New seat title" /></td><td><select class="sel" data-f="UnitId" aria-label="Team">${unitOptsFor(S.units[0] && S.units[0].Id)}</select></td><td><label class="row" style="font-size:13px"><input type="checkbox" data-f="IsLead" /> Lead</label></td><td><select class="sel" data-f="_holder" aria-label="Primary holder">${holderOpts(0)}</select></td>`;
      $('org-seats').appendChild(tr); tr.querySelector('input').focus();
    };

    // Backup downloads
    const saveFile = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
    const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    if ($('ar-m')) $('ar-m').onchange = () => { S.archMonths = num($('ar-m').value); render(); };
    on('ar-dl', async () => {
      const pl = archPlan(), out = { echelonArchive: 1, site: siteUrl, olderThan: pl.cut, exportedAt: new Date().toISOString(), exportedBy: S.realMe ? S.realMe.Title : '', lists: {} };
      pl.sets.forEach(x => { out.lists[L[x.key]] = x.rows; });
      saveFile(`echelon-archive-before-${pl.cut}.json`, JSON.stringify(out, null, 1), 'application/json');
      toast('Saved. Keep the file on DAF365, then press Check the saved file and pick it, so Echelon can confirm it is complete.');
    });
    // Archive only turns on after the saved file is read back and holds every record that would be recycled.
    if ($('ar-chk')) $('ar-chk').onchange = () => { const f = $('ar-chk').files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(rd.result), pl = archPlan();
        const okAll = j && j.echelonArchive && j.olderThan === pl.cut && pl.sets.every(x => { const have = new Set(((j.lists || {})[L[x.key]] || []).map(r => num(r.Id))); return x.rows.every(r => have.has(num(r.Id))); });
        if (!okAll) { S.archSaved = null; render(); return toast('That file does not hold all of these records. Download again and pick the new file.'); }
        S.archSaved = pl.cut + ':' + pl.sets.reduce((a, x) => a + x.rows.length, 0); render(); toast('The file checks out. You can archive now.'); } catch (e) { toast('Could not read that file as an Echelon archive'); } };
      rd.readAsText(f); };
    on('ar-go', async (btn) => {
      const pl = archPlan(), n = pl.sets.reduce((a, x) => a + x.rows.length, 0);
      if (!window.confirm(`Move ${n} records older than ${archDay(pl.cut)} to the site recycle bin? They can be restored from there for 93 days.`)) return;
      const who = asWho();
      for (const x of pl.sets) {
        if (!x.rows.length) continue;
        if (!S.missingLists.has(L.archive)) for (const sm of archSummary(x)) await spCreate(L.archive, { Title: `${L[x.key]} ${sm.period}`, ListName: L[x.key], Period: sm.period, UnitId: sm.unit, Count: sm.count, Summary: JSON.stringify(sm.by), ArchivedBy: who });
        await pool(x.rows, r => spRecycle(L[x.key], r.Id, 'Archive'), 4, (d, t) => { btn.textContent = `${x.label}: ${d}/${t}`; });
      }
      await admLog(`Archived ${n} records older than ${pl.cut}`); S.archSaved = null; await loadAll(); toast(`Archived ${n} records`);
    });
    on('bk-json', async (btn) => {
      const out = { echelonBackup: 1, site: siteUrl, exportedAt: new Date().toISOString(), exportedBy: S.realMe ? S.realMe.Title : '', lists: {} };
      for (const k of Object.keys(L)) { btn.textContent = `Reading ${L[k]}...`; out.lists[L[k]] = await spGet(L[k], true); }
      saveFile(`echelon-backup-${stamp()}.json`, JSON.stringify(out, null, 1), 'application/json');
      await admLog('Downloaded a backup', { backup: { on: todayStr(), by: S.realMe ? S.realMe.Title : '' } }); render();
      toast(`Backup saved: ${Object.values(out.lists).reduce((n, v) => n + v.length, 0)} items`);
    });
    // Restore: read the file, show what would be filled, then fill on Restore.
    if ($('rs-file')) $('rs-file').onchange = () => { const f = $('rs-file').files[0]; if (!f) return; if (!isAdmin()) return toast('Only Echelon admins can restore');
      const rd = new FileReader(); rd.onload = () => run(async () => { const x = rsRead(rd.result); if (!x.ok) return toast(x.err);
        toast('Reading the lists here...'); const rows = await rsPlan(x.file);
        S.modal = { type: 'restore', rows, from: x.file.site || '', at: x.file.exportedAt || '', by: x.file.exportedBy || '' }; render(); }); rd.readAsText(f); };
    on('rs-go', async (btn) => { const md = S.modal; if (!md || md.type !== 'restore' || !isAdmin()) return;
      const n = md.rows.filter(r => r.st === 'fill').reduce((a, r) => a + r.n, 0);
      if (!window.confirm(`Restore ${n} items into the empty lists shown? Lists that already have items are not touched.`)) return;
      const res = await rsGo(md.rows, (t) => { btn.textContent = t; });
      md.done = res.ok ? `Restored ${res.saved} items into ${res.lists} list${res.lists === 1 ? '' : 's'}.` : `Stopped before anything was restored into ${res.bad.join(', ')}: ${res.bad.length === 1 ? 'that list has' : 'those lists have'} held items before, so item numbers would not line up and links between items would break. Make new, empty lists with the list checker (rename or remove the old ones in Site contents), then try again.${res.part ? ` ${res.part} items in other lists were already restored.` : ''}`;
      if (res.ok) await admLog(`Restored ${res.saved} items from a backup`);
      await loadAll({ full: true }); S.modal = md; render(); });
    // Remove Echelon: start the wait, cancel it, or (after the wait, with a fresh backup) remove.
    const rmTyped = () => String(($('rm-type') || {}).value || '').trim().toUpperCase() === 'REMOVE';
    on('rm-start', async () => { if (!isAdmin()) return toast('Only Echelon admins can do this'); if (!rmBackedUpToday()) return toast('Download a backup first');
      if (!rmTyped()) return fieldErr('rm-type', 'Type REMOVE to start');
      await saveOrgCfg({ removal: { at: new Date().toISOString(), by: S.realMe ? S.realMe.Title : '', backupOn: todayStr() } }, `Started removing Echelon (${RM_WAIT}-hour wait)`);
      await loadAll(); toast(`Removal started. It can be finished after ${rmWhen(rmReadyAt(rmPlan()))}.`); });
    const rmCancel = async () => { if (!isAdmin()) return toast('Only Echelon admins can do this'); if (!confirm('Cancel removing Echelon? Nothing was removed yet.')) return;
      await saveOrgCfg({ removal: null }, 'Cancelled removing Echelon'); await loadAll(); toast('Removal cancelled. Echelon stays.'); };
    on('rm-cancel', rmCancel); on('rm-cancel2', rmCancel);
    on('rm-go', async (btn) => { const r = rmPlan(); if (!isAdmin() || !rmReady(r)) return toast('The wait is not over yet'); if (!rmBackedUpToday()) return toast('Download a fresh backup first');
      if (!rmTyped()) return fieldErr('rm-type', 'Type REMOVE');
      if (!window.confirm('Remove Echelon from this site now? Every Echelon list and app item goes to the site recycle bin, and the Echelon groups are deleted.')) return;
      const res = await rmGo((t) => { btn.textContent = t; });
      root.innerHTML = `<div class="e-ban" style="${BAN_GUARD}">UNCLASSIFIED // CUI WHERE MARKED</div><div class="card" style="margin:24px"><h2>Echelon was removed</h2><div>${res.done.length} parts removed${res.fail.length ? `. These could not be removed and need a site owner: ${esc(res.fail.join(', '))}` : ''}.</div>
        <div class="muted" style="margin-top:8px">Lists and app items are in the site recycle bin for 93 days. To finish, edit this page and delete the web part that showed Echelon.</div></div>`; });
    on('bk-csv', async () => {
      const cols = ['Id', 'Title', 'Kind', 'Status', 'Priority', 'Lane', 'DueDate', 'OwnerName', 'TeamName', 'Effort', 'ParentTaskId', 'IsCUI', 'CompletedAt', 'Details'];
      const cell = csvCell;
      saveFile(`echelon-tasks-${stamp()}.csv`, '\ufeff' + [cols.join(','), ...S.tasks.map(t => cols.map(c => cell(t[c])).join(','))].join('\r\n'), 'text/csv');
    });
    accWire(); admWire();
    on('org-fb-save', async () => {
      const v = $('org-fb').value.trim();
      if (v && !/^(https:\/\/|mailto:)/i.test(v)) return toast('Use a link that starts with https:// or mailto:');
      await saveOrgCfg({ feedback: v.slice(0, 500) }); await loadAll(); toast(v ? 'Feedback button is on' : 'Feedback button removed');
    });
    on('org-dcap-save', async () => {
      const v = num($('org-dcap').value); if (v < 1) return toast('Enter a number of points');
      if (S.settings?.Id) await spUpdate(L.settings, S.settings.Id, { DefaultCapacity: v }); else await spCreate(L.settings, { Title: 'Main', DefaultCapacity: v });
      if (S.settings?.Id) await admLog(`Set the default weekly capacity to ${v}`);
      await loadAll(); toast(`Default capacity is ${v} points`);
    });

    const wlWin = $('wl-win');
    if (wlWin) wlWin.onchange = () => { S.wlWin = wlWin.value; render(); };

    // Bulk edit on the Status board
    const bkCount = () => { const n = $('bk-n'); if (n) n.textContent = `${S.sel.size} selected`; };
    root.querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { const id = num(c.dataset.sel); if (c.checked) S.sel.add(id); else S.sel.delete(id); bkCount(); });
    if ($('bk-all')) $('bk-all').onchange = () => { root.querySelectorAll('[data-sel]').forEach(c => { c.checked = $('bk-all').checked; const id = num(c.dataset.sel); if (c.checked) S.sel.add(id); else S.sel.delete(id); }); bkCount(); };
    on('bk-apply', async () => {
      if (!S.sel.size) return toast('Select tasks first');
      const st = $('bk-stat').value, lane = $('bk-lane').value, prio = $('bk-prio').value, due = $('bk-due').value, note = $('bk-note').value.trim();
      const m = S.members.find(x => num(x.Id) === num($('bk-owner').value));
      if (!st && !lane && !prio && !due && !m) return toast('Pick at least one change');
      if (st === 'Cancelled' && !note) return toast('Enter a note saying why they are cancelled');
      let done = 0, skipped = 0; const parents = new Set();
      await pool([...S.sel], async (id) => {
        const t = S.tasks.find(x => num(x.Id) === id); if (!t) return;
        const par = num(t.ParentTaskId) ? taskById(t.ParentTaskId) : null;
        if (due && par && par.DueDate && due > String(par.DueDate).slice(0, 10)) { skipped++; return; }
        const body = {}, ch = [];
        if (st && st !== t.Status) { body.Status = st; body.CompletedAt = st === 'Done' ? new Date().toISOString() : ''; ch.push(`Status: ${t.Status} to ${st}`); }
        if (lane && lane !== t.Lane) { body.Lane = lane; ch.push(`Lane: ${t.Lane || '(blank)'} to ${lane}`); }
        if (prio && prio !== t.Priority) { body.Priority = prio; ch.push(`Priority: ${t.Priority || '(blank)'} to ${prio}`); }
        if (due && due !== String(t.DueDate || '').slice(0, 10)) { body.DueDate = due; ch.push(`Due: ${t.DueDate ? fmtDay(t.DueDate) : 'none'} to ${fmtDay(due)}`); }
        if (m && (num(t.AssignedSeatId) || num(t.OwnerMemberId) !== num(m.Id))) { Object.assign(body, { OwnerMemberId: num(m.Id), OwnerName: m.Title, AssignedSeatId: 0, UnitId: num(m.UnitId), TeamName: m.TeamName || '' }); ch.push(`Owner: ${t.OwnerName || 'unassigned'} to ${m.Title}`); }
        if (!ch.length) return;
        await spUpdate(L.tasks, id, body);
        await logUpdate(id, 'Bulk edit', ch.join('; ') + (note ? `. Note: ${note}` : ''));
        if (st === 'Done' && num(t.ParentTaskId)) parents.add(num(t.ParentTaskId));
        done++;
      }, 4);
      S.sel.clear(); await loadAll();
      for (const pid of parents) await checkAutoCloseParent(pid);
      if (parents.size) await loadAll();
      toast(`Updated ${done} task${done === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} (due date after their parent's)` : ''}`);
    });

    const saveFocus = async (f) => {
      const uid = num($('fc-for').value);
      if (uid) await saveUnitCfg(uid, { focus: f });
      else if (sharedOn()) await saveShared({ focus: f ? { lane: f.lane, note: f.note, until: f.until } : null });
      else { const payload = f ? { FocusLane: f.lane, FocusNote: f.note, FocusUntil: f.until } : { FocusLane: '', FocusNote: '', FocusUntil: null };
        if (S.settings?.Id) await spUpdate(L.settings, S.settings.Id, payload); else await spCreate(L.settings, Object.assign({ Title: 'Main' }, payload)); }
      S.modal = null; await loadAll(); toast(f ? 'Focus set' : 'Focus ended');
    };
    if ($('fc-for')) $('fc-for').onchange = () => { S.modal = { type: 'focus', uid: num($('fc-for').value) }; render(); };
    on('fc-save', () => saveFocus({ lane: $('fc-lane').value, note: $('fc-note').value.trim().slice(0, 160), until: $('fc-until').value, by: S.me.Title, at: new Date().toISOString() }));
    on('fc-clear', () => saveFocus(null));

    if ($('lg-from')) $('lg-from').onchange = () => { S.logFrom = $('lg-from').value; render(); };
    if ($('lg-to')) $('lg-to').onchange = () => { S.logTo = $('lg-to').value; render(); };
    if ($('lg-fcat')) $('lg-fcat').onchange = () => { S.logCat = $('lg-fcat').value; render(); };
    // Hide an item from your own log (Prefs.logHide), or bring it back. Undo on the toast puts it back.
    root.querySelectorAll('[data-loghide]').forEach(b => b.onclick = () => run(async () => { const id = num(b.dataset.loghide), hide = b.dataset.hide === '1';
      await logHideSet(id, hide); render(); toast(hide ? 'Hidden from your log' : 'Back on your log', async () => { await logHideSet(id, !hide); render(); }); }, b));
    on('lg-showhid', () => { S.logShowHid = !S.logShowHid; render(); });
    on('lg-ps', () => { S.modal = { type: 'stmts' }; render(); });
    on('lg-copy', async () => {
      const txt = [...myLog().map(t => `- [${fmtDay(t.CompletedAt)}] (${t.LogCategory || t.Lane}) ${t.IsCUI ? '[CUI] ' : ''}${t.Title}${t.Details ? ': ' + t.Details : ''}${kudosOn(t.Id).map(u => ` (Recognized by ${u.AuthorName}: "${u.Note}")`).join('')}`), ...ledLog().map(t => `- [${fmtDay(t.CompletedAt)}] (Leadership) ${ledLine(t)}`)].join('\n') || 'No items.';
      await navigator.clipboard?.writeText(txt); toast('Copied');
    });
    on('lg-csv', async () => {
      const rows = [['Date','Category','CUI','Title','Impact'], ...myLog().map(t => [String(t.CompletedAt||'').slice(0,10), t.LogCategory||t.Lane||'', t.IsCUI?'CUI':'', t.Title, t.Details||''])];
      const csv = rows.map(r => r.map(csvCell).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `echelon-log-${todayStr()}.csv`; a.click();
      toast('CSV exported');
    });

    // Close on a click on the dim area only when the press also started there: selecting text and letting go outside the window keeps it open.
    if ($('ech-veil')) { const v = $('ech-veil'); let downOut = false;
      v.onmousedown = (e) => { downOut = e.target === v; };
      v.onclick = (e) => { if (e.target === v && downOut) { S.modal = null; render(); } downOut = false; }; }
    if ($('md-close')) $('md-close').onclick = () => { S.modal = null; render(); };
    if ($('md-edit')) $('md-edit').onclick = () => { S.mdEdit = !S.mdEdit; S.mdBlock = false; render(); };
    if ($('md-block')) $('md-block').onclick = () => { S.mdEdit = true; S.mdBlock = true; render(); const n = $('md-note'); if (n) { n.placeholder = 'What is it waiting on? (required)'; n.focus(); } };

    on('md-save', async (btn) => saveTask(num(btn.dataset.id)));
    // Test mode: remove a task (and its subtasks) to the recycle bin. Two clicks so it can't happen by accident.
    on('md-recall', async (btn) => {
      const t = taskById(btn.dataset.id); if (!t) return; const from = t.OwnerName || 'them';
      if (!confirm(`Take "${t.Title}" back from ${from}? It goes on your own dashboard.`)) return;
      await spUpdate(L.tasks, t.Id, { OwnerMemberId: num(S.me.Id), OwnerName: S.me.Title, AssignedSeatId: 0, TeamName: S.me.TeamName || t.TeamName });
      await logUpdate(t.Id, 'Taken back', `${asWho()} took it back from ${from}`);
      S.modal = null; await loadAll(); toast(`Took it back from ${from}`);
    });
    root.querySelectorAll('[data-keep]').forEach(b => b.onclick = () => { const k = keptIds(); k.add(num(b.dataset.keep)); try { localStorage.setItem('ech-kept', JSON.stringify([...k].slice(-500))); } catch (e) {} toast('Kept. It stays on your dashboard and stops asking to be handed out.'); render(); });
    on('md-del', async (btn) => {
      const id = num(btn.dataset.id);
      const all = [id]; for (let i = 0; i < all.length; i++) childrenOf(all[i]).forEach(k => all.push(num(k.Id)));
      if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.classList.add('pri'); btn.textContent = `Click again to remove ${all.length} task${all.length > 1 ? 's' : ''}`; return; }
      await pool(all.slice().reverse(), (tid) => spRecycle(L.tasks, tid, 'Remove task'), 3);
      S.modal = null; await loadAll(); toast(`Removed ${all.length} task${all.length > 1 ? 's' : ''} to the recycle bin`);
    });

    const saveSteps = async (tid, list) => { await spCreate(L.updates, { Title: CHECK, TaskId: num(tid), AuthorName: asWho(), Note: JSON.stringify(list), CreatedAt: new Date().toISOString() }); await loadAll(); };
    on('st-add', async (btn) => { const v = $('st-new').value.trim(); if (!v) return; await saveSteps(btn.dataset.tid, stepsOf(btn.dataset.tid).concat([{ t: v.slice(0, 200), done: false }])); const n = $('st-new'); if (n) n.focus(); });
    if ($('st-new')) $('st-new').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('st-add').click(); } };
    root.querySelectorAll('[data-step]').forEach(c => c.onchange = () => run(async () => { const l = stepsOf(c.dataset.tid); l[num(c.dataset.step)].done = c.checked; await saveSteps(c.dataset.tid, l); }));
    root.querySelectorAll('[data-stepx]').forEach(b => b.onclick = () => run(async () => { const l = stepsOf(b.dataset.tid); l.splice(num(b.dataset.stepx), 1); await saveSteps(b.dataset.tid, l); }, b));
    if ($('sub-title')) $('sub-title').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if ($('sub-add')) $('sub-add').click(); } };
    on('sub-add', async (btn) => {
      const pid = num(btn.dataset.pid), title = $('sub-title').value.replace(/\s+/g, ' ').trim(); if (!title) return;
      const p = S.tasks.find(x => num(x.Id) === pid), m = S.members.find(x => num(x.Id) === num($('sub-owner').value));
      if (!m || !assignable().some(x => num(x.Id) === num(m.Id))) return toast('Pick someone on your team');
      const due = ($('sub-due') && $('sub-due').value) || p.DueDate || '';
      if (p.DueDate && due > String(p.DueDate).slice(0, 10)) return toast(`Due date can't be after the parent task's (${fmtDay(p.DueDate)})`);
      const st = await spCreate(L.tasks, { Title: title, Kind: 'Task', Lane: p.Lane, Priority: p.Priority, Status: 'Open', DueDate: due, Effort: num($('sub-eff') && $('sub-eff').value) || 2, ParentTaskId: pid, OwnerMemberId: num(m.Id), OwnerName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', Details: '', IsCUI: !!p.IsCUI, CompletedAt: '' });
      if (st && st.Id) await logUpdate(st.Id, 'Created', `by ${S.me.Title}, subtask of ${p.Title}`);
      await logUpdate(pid, 'Broken down', `Added "${title}" for ${m.Title}`);
      await loadAll(); toast('Subtask added');
    });

    /* ----- Customize ----- */
    const lkPreview = () => { applyPrefs(); if (S.view === 'queue' && !S.q.trim()) { const mn = root.querySelector('main'); if (mn) mn.innerHTML = renderQueue(); } };
    const lkSet = (k, v, redraw) => { S.prefDraft = Object.assign({}, S.prefDraft || prefs, { [k]: v }); lkPreview(); if (redraw) { const sc = root.querySelector('.modal') && root.querySelector('.modal').scrollTop; render(); const md = root.querySelector('.modal'); if (md) md.scrollTop = sc; } };
    if ($('lk-open')) $('lk-open').onclick = () => { S.prefDraft = Object.assign({}, prefs); S.modal = { type: 'look' }; render(); };
    root.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => lkSet(b.dataset.lk, b.dataset.v, true));
    root.querySelectorAll('[data-lkc]').forEach(c => c.onchange = () => lkSet(c.dataset.lkc, c.checked, false));
    if ($('lk-color')) $('lk-color').oninput = () => lkSet('accent', $('lk-color').value, false);
    root.querySelectorAll('[data-lktab]').forEach(b => b.onclick = () => { S.lkTab = b.dataset.lktab; render(); });
    const lkPath = (path, v, redraw) => { S.prefDraft = setPath(S.prefDraft || prefs, path, v); lkPreview(); if (redraw) { const sc = root.querySelector('.modal') && root.querySelector('.modal').scrollTop; render(); const md = root.querySelector('.modal'); if (md) md.scrollTop = sc; } };
    root.querySelectorAll('[data-lkp]').forEach(el => { 
      el[el.type === 'checkbox' || el.tagName === 'SELECT' ? 'onchange' : 'oninput'] = () => {
        const v = el.dataset.bool ? el.checked : el.dataset.num ? num(el.value) : el.value;
        const lab = root.querySelector(`[data-lkv="${el.dataset.lkp}"]`); if (lab) lab.textContent = el.value + (lab.textContent.replace(/^-?[\d.]+/, '') || '');
        const hx = root.querySelector(`[data-lkhex="${el.dataset.lkp}"]`); if (hx && el.type === 'color') hx.value = el.value;
        lkPath(el.dataset.lkp, v, !!el.dataset.redraw);
      }; if (el.type === 'color' || el.type === 'range') el.onchange = () => lkPath(el.dataset.lkp, el.dataset.num ? num(el.value) : el.value, true); });
    root.querySelectorAll('[data-lkhex]').forEach(el => el.oninput = () => { let v = el.value.trim(); if (/^[0-9a-f]{6}$/i.test(v)) v = '#' + v; if (hexOk(v)) { const c = root.querySelector(`input[type=color][data-lkp="${el.dataset.lkhex}"]`); if (c) c.value = v; lkPath(el.dataset.lkhex, v.toLowerCase(), false); } });
    root.querySelectorAll('[data-lkclr]').forEach(b => b.onclick = () => lkPath(b.dataset.lkclr, '', true));
    root.querySelectorAll('[data-lkadd]').forEach(b => b.onclick = () => { const ls = ((S.prefDraft || prefs).layers || []).slice(), k = b.dataset.lkadd, acc = (S.prefDraft || prefs).accent || '#1d4ed8';
      ls.unshift(k === 'pattern' ? { k, pat: 'dots', c1: acc, a: 35, z: 22 } : k === 'image' ? { k, fit: 'cover', wash: 30 } : k === 'solid' ? { k, c1: '#f3f5f8' } : { k, c1: acc, c2: '#f9a8d4', ang: 135 });
      lkPath('layers', ls, true); if (!(S.prefDraft || {}).bgWhere) lkPath('bgWhere', 'all', true); });
    root.querySelectorAll('[data-lkly]').forEach(b => b.onclick = () => { const ls = ((S.prefDraft || prefs).layers || []).slice(), i = num(b.dataset.i);
      if (b.dataset.lkly === 'del') ls.splice(i, 1); else { const j = b.dataset.lkly === 'up' ? i - 1 : i + 1; if (j < 0 || j >= ls.length) return; [ls[i], ls[j]] = [ls[j], ls[i]]; } lkPath('layers', ls, true); });
    root.querySelectorAll('[data-lkup]').forEach(el => el.onchange = async () => { const f = el.files[0]; if (!f) return; try { lkPath(`layers.${el.dataset.lkup}.url`, await shrinkImage(f), true); } catch (e) { toast(e.message); } });
    root.querySelectorAll('[data-lkth]').forEach(b => b.onclick = () => { const t = THEMES[num(b.dataset.lkth)], cur = S.prefDraft || prefs, keep = Object.fromEntries(Object.entries(cur).filter(([k]) => !LOOK_KEYS.includes(k)));
      S.prefDraft = Object.assign(keep, JSON.parse(JSON.stringify(t))); delete S.prefDraft.name; lkPreview(); render(); toast(`${t.name}: press Save my look to keep it`); });
    if ($('lk-css-try')) $('lk-css-try').onclick = () => { lkPath('css', $('lk-css').value.slice(0, 20000), true); };
    if ($('lk-copy')) $('lk-copy').onclick = async () => { try { await navigator.clipboard.writeText($('lk-code').value); toast('Copied'); } catch (e) { $('lk-code').select(); toast('Press Ctrl+C to copy'); } };
    if ($('lk-import')) $('lk-import').onclick = () => { try { const t = readTheme($('lk-paste').value), cur = S.prefDraft || prefs, keep = Object.fromEntries(Object.entries(cur).filter(([k]) => !LOOK_KEYS.includes(k))); S.prefDraft = Object.assign(keep, t); lkPreview(); render(); toast('Look loaded. Press Save my look to keep it.'); } catch (e) { toast('That code did not work. Copy the whole thing, starting with ECH1:'); } };
    if ($('lk-font')) $('lk-font').onchange = () => lkSet('font', $('lk-font').value, false);
    ['title', 'icon', 'motto'].forEach(k => { const el = $('lk-' + k); if (el) el.oninput = () => lkSet(k, el.value, false); });
    [['lk-bimg', 'bannerImg'], ['lk-pimg', 'bgImg']].forEach(([id, k]) => { if ($(id)) $(id).onchange = async () => { const f = $(id).files[0]; if (!f) return; try { lkSet(k, await shrinkImage(f), true); } catch (e) { toast(e.message); } }; });
    if ($('lk-cancel')) $('lk-cancel').onclick = () => { S.prefDraft = null; S.modal = null; render(); };
    if ($('lk-reset')) $('lk-reset').onclick = () => { S.prefDraft = {}; lkPreview(); render(); };
    on('lk-save', async () => {
      const p = S.prefDraft || {}, txt = JSON.stringify(p);
      if (txt.length > 63000) return toast('Two big pictures are too much. Remove one, or use a plain style.');
      const me = S.realMe && S.realMe.Id && S.allMembers.find(m => num(m.Id) === num(S.realMe.Id));
      if (me && hasCol(S.allMembers, 'Prefs')) { await spUpdate(L.members, me.Id, { Prefs: txt }); me.Prefs = txt; }
      else { try { localStorage.setItem('ech-prefs', txt); } catch (e) {} }
      prefs = p; S.prefDraft = null; S.modal = null; render(); toast('Your look is saved');
    });
    if ($('q-more')) $('q-more').onclick = () => { S.showAllQ = !S.showAllQ; render(); };
    if ($('ech-skip')) $('ech-skip').onclick = () => { const m = $('ech-main'); if (m) m.focus(); };
    wireAi(); wireStmts();
    // The full guide: open it (at an article), find in it without redrawing, jump from the contents, and open the page an article is about.
    root.querySelectorAll('[data-guideopen],[data-guideshow]').forEach(b => b.onclick = () => { S.guideQ = ''; S.guideOpen = b.dataset.guideshow || ''; S.modal = { type: 'guide' }; render(); });
    root.querySelectorAll('[data-helptab]').forEach(b => b.onclick = () => { S.modal = { type: 'help' }; render(); });
    root.querySelectorAll('[data-guide]').forEach(b => b.onclick = () => { const a = $('gd-' + b.dataset.guide); if (a) { a.scrollIntoView({ block: 'start' }); root.querySelectorAll('[data-guide]').forEach(x => x.setAttribute('aria-current', String(x === b))); } });
    root.querySelectorAll('[data-guidemodal]').forEach(b => b.onclick = () => { const m = b.dataset.guidemodal; S.q = ''; if (m === 'look') S.prefDraft = Object.assign({}, prefs); if (m === 'ai') { S.aiSetup = false; S.aiErr = ''; } S.modal = { type: m }; render(); });
    if ($('gd-q')) { const q = $('gd-q'), apply = () => { S.guideQ = q.value; const hits = q.value.trim() ? new Set(guideHits(q.value).map(g => g[0])) : null;
        root.querySelectorAll('.gd-a').forEach(a => { a.hidden = !!hits && !hits.has(a.id.slice(3)); });
        root.querySelectorAll('[data-guide]').forEach(x => { x.hidden = !!hits && !hits.has(x.dataset.guide); });
        root.querySelectorAll('.gd-h,.gd-s').forEach(h => { const sec = h.dataset.sec; h.hidden = !!hits && !GUIDE.some(g => g[1] === sec && hits.has(g[0])); });
        const none = $('gd-none'); if (none) none.hidden = !hits || hits.size > 0; };
      q.oninput = apply; if (q.value) apply();
      if (S.guideOpen) { const a = $('gd-' + S.guideOpen); if (a) setTimeout(() => a.scrollIntoView({ block: 'start' }), 0); } else setTimeout(() => q.focus(), 0); }
    ['ech-help', 'ech-help-top'].forEach(k => { if ($(k)) $(k).onclick = () => { S.modal = { type: 'help' }; render(); }; });
    if ($('hp-close')) $('hp-close').onclick = () => { S.modal = null; render(); };
    const mver = $('md-ver');
    if (mver) mver.ontoggle = async () => { if (!mver.open) { S.verOpen = 0; return; } const id = num(mver.dataset.id); S.verOpen = id; if (!S.ver || S.ver.id !== id || S.ver.err) { await verLoad(id); const vb = $('md-ver-body'); if (vb) vb.innerHTML = verHtml(id); } };
    if ($('nw-all')) $('nw-all').onclick = () => { S.newsAll = true; render(); };
    if ($('nw-seen')) $('nw-seen').onclick = () => { newsSeen(); render(); toast('Cleared. Dots stay on tasks until you open them.'); };

    /* ----- Tips ----- */
    const endTour = () => { S.tourOff = true; S.qsOpen = false; S.tourStep = 0; try { localStorage.setItem(tourKey(), '1'); } catch (e) {} render(); savePrefsNow({ tour: 1 }).catch(() => {}); };
    if ($('tour-skip')) $('tour-skip').onclick = endTour;
    if ($('tour-next')) $('tour-next').onclick = () => { if ((S.tourStep || 0) >= tourSteps().length - 1) return endTour(); S.tourStep = (S.tourStep || 0) + 1; render(); };
    if ($('qs-back')) $('qs-back').onclick = () => { S.tourStep = Math.max(0, (S.tourStep || 0) - 1); render(); };
    if ($('qs-later')) $('qs-later').onclick = () => { S.qsOpen = false; try { localStorage.setItem('ech-qs-later', todayStr()); } catch (e) {} render(); toast('The quick start is back tomorrow. Help has it any time.'); };
    // Show me: go to the thing the step is about. The quick start stays on the step you were on.
    if ($('qs-show')) $('qs-show').onclick = () => { const g = $('qs-show').dataset.go;
      const scrollTo = (sel) => { const e = root.querySelector(sel); if (!e) return; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.add('qs-flash'); setTimeout(() => e.classList.remove('qs-flash'), 2200); };
      if (g === 'top') return scrollTo('.next');
      if (g === 'list') return scrollTo('#q-list-card');
      if (g === 'needs') { S.view = 'delegate'; S.dlgView = 'people'; S.dlgF = 'all'; render(); return; }
      if (g === 'all') { ui.depth = 'all'; saveUi(); S.view = 'overview'; render(); return; }
      if (g === 'new') { S.newKind = null; S.ntKeep = null; }
      S.view = g; render(); };
    // Help and the round menu open the quick start again, from step 1.
    root.querySelectorAll('[data-qs-open]').forEach(b => b.onclick = () => { S.qsOpen = true; S.tourOff = false; S.tourStep = 0; S.modal = null; S.view = 'queue'; try { localStorage.removeItem('ech-qs-later'); } catch (e) {} render(); setTimeout(() => { const c = root.querySelector('#qs-card'); if (c) c.scrollIntoView({ block: 'center' }); }, 50); });
    /* ----- Kudos ----- */
    on('kd-seen', async (btn) => { await savePrefsNow({ kudosSeen: num(btn.dataset.max) }); render(); });
    root.querySelectorAll('[data-kq]').forEach(b => b.onclick = () => { $('kd-text').value = b.dataset.kq; });
    on('kd-go', async (btn) => {
      const txt = $('kd-text').value.trim(); if (!txt) return toast('Write a few words, or pick one');
      await spCreate(L.updates, { Title: KUDOS, TaskId: num(btn.dataset.id), AuthorName: asWho(), Note: txt.slice(0, 400), CreatedAt: new Date().toISOString() });
      S.modal = null; await loadAll(); toast('Kudos sent');
    });
    /* ----- My own order and snooze ----- */
    root.querySelectorAll('[data-qmove]').forEach(b => b.onclick = () => run(async () => {
      const keys = myItems().q.filter(x => !num(x.PriorityRank)).map(qKey), i = keys.indexOf(b.dataset.key), j = b.dataset.qmove === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= keys.length) return;
      [keys[i], keys[j]] = [keys[j], keys[i]]; await savePrefsNow({ order: keys }); render();
    }, b));
    const snoozeTo = async (d) => {
      if (!d || d <= todayStr()) return toast('Pick a day after today');
      const sz = Object.fromEntries(Object.entries(myPrefs().snooze || {}).filter(([, v]) => v > todayStr()));
      sz[S.modal.key] = d; await savePrefsNow({ snooze: sz }); S.modal = null; render(); toast(`Snoozed until ${fmtDay(d)}`);
    };
    root.querySelectorAll('[data-snz]').forEach(b => b.onclick = () => run(() => snoozeTo(b.dataset.snz), b));
    on('sz-go', () => snoozeTo($('sz-date').value));
    root.querySelectorAll('[data-unsnooze]').forEach(b => b.onclick = () => run(async () => { const sz = Object.assign({}, myPrefs().snooze || {}); delete sz[b.dataset.unsnooze]; await savePrefsNow({ snooze: sz }); render(); }, b));
    /* ----- Weekly recap ----- */
    on('rc-hide', async () => { await savePrefsNow({ recapSeen: todayStr() }); render(); });
    if ($('lg-week')) $('lg-week').onclick = () => { S.logWeek = !S.logWeek; render(); };
    /* ----- Team settings ----- */
    root.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { const el = $(b.dataset.jump); if (el) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); const f = el.querySelector('button, a, input, select'); if (f) f.focus({ preventScroll: true }); } });
    root.querySelectorAll('[data-tspane]').forEach(b => b.onclick = () => { S.tsPane = b.dataset.tspane; root.querySelectorAll('.ts-pane').forEach(p => { p.hidden = p.dataset.pane !== S.tsPane; }); root.querySelectorAll('[data-tspane]').forEach(x => x.setAttribute('aria-selected', String(x === b))); });
    // Date pickers add a line to the box under them; the box is what gets saved.
    root.querySelectorAll('[data-tsadd]').forEach(b => b.onclick = () => { const k = b.dataset.tsadd, box = $(k), d = $(k + '-d'), n = $(k + '-n');
      if (!box || !d || !d.value) { if (d) d.focus(); return; } const line = `${d.value}${n && n.value.trim() ? ' ' + n.value.trim() : ''}`;
      box.value = (box.value.trim() ? box.value.trim() + '\n' : '') + line; d.value = ''; if (n) n.value = ''; announce(`Added ${line}`); });
    on('ts-caltest', async (btn) => {
      const uid = num(btn.dataset.id), out = $('ts-calres'), rows = [...root.querySelectorAll('.ts-cal')].map(r => ({ uid, name: r.querySelector('.ts-caln').value.trim(), url: r.querySelector('.ts-calu').value.trim(), titles: r.querySelector('.ts-calt').checked })).filter(x => x.url);
      if (!rows.length) { out.textContent = 'Paste a link first.'; return; } out.textContent = 'Checking...';
      const res = await Promise.all(rows.map(async c => { try { const r = await calRead(c), who = new Set(r.rows.map(x => x.MemberId)).size;
        return `${c.name || 'Calendar'}: ${r.n} appointment${r.n === 1 ? '' : 's'} in the next 60 days, ${r.n - r.miss.length} matched to ${who} ${who === 1 ? 'person' : 'people'}${r.miss.length ? `. Not matched: ${r.miss.slice(0, 5).map(x => c.titles ? x.title : `${fmtDay(x.d)} ${x.t1 || ''}`.trim()).join(', ')}${r.miss.length > 5 ? '...' : ''}` : ''}.`; }
        catch (e) { return `${c.name || 'Calendar'}: could not read it (${(e && e.message) || e}). ${/Failed to fetch|NetworkError|Load failed/i.test(String(e && e.message)) ? 'The network or the calendar server blocked it. Save the calendar as an .ics file in this site instead.' : ''}`; } }));
      out.textContent = res.join(' ');
    });
    if ($('ac-new')) $('ac-new').onchange = () => { const v = num($('ac-new').value); if (v) { S.modal = { type: 'tset', id: v }; render(); } };
    // Roll call: Find narrows the rows as you type, and stays while you mark people.
    if ($('ac-find')) { const f = $('ac-find'), apply = () => { const v = f.value.trim().toLowerCase(); let n = 0; S.acFind = f.value; root.querySelectorAll('.acr[data-acq]').forEach(r => { r.hidden = !!v && !r.dataset.acq.includes(v); if (!r.hidden) n++; }); const c = $('ac-findn'); if (c) c.textContent = v ? `${n} shown` : ''; };
      f.oninput = apply; f.defaultValue = f.value; if (f.value) apply(); }
    root.querySelectorAll('[data-pickq]').forEach(q => q.oninput = () => { const v = q.value.trim().toLowerCase(), l = root.querySelector(`[data-pick="${q.dataset.pickq}"]`); if (l) l.querySelectorAll('.pick-row').forEach(r => { r.hidden = !!v && !r.textContent.toLowerCase().includes(v); }); });
    root.querySelectorAll('[data-acnothere]').forEach(b => b.onclick = () => run(async () => {
      const m = S.members.find(x => num(x.Id) === num(b.dataset.acnothere)); if (!m) return;
      const d0 = new Date(Date.now() + 30 * 864e5), def = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
      const v = prompt(`${m.Title} is not here yet. When do they arrive? (YYYY-MM-DD) They are left off roll call until then and show as inbound on Manpower.`, def); if (v === null) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.trim()) || v.trim() <= todayStr()) return toast('Use a date after today, like ' + def);
      await spUpdate(L.members, m.Id, { ArrivalDate: v.trim() }); S.acctD = null; await loadAll(); toast(`${m.Title} is off roll call until ${fmtDay(v.trim())}`);
    }, b));
    on('aw-save', async () => {
      const who = S.members.find(m => num(m.Id) === num($('aw-who').value)), from = $('aw-from').value, ym = $('aw-back').value, kind = $('aw-kind').value;
      if (!who || !from || !/^\d{4}-\d{2}$/.test(ym)) return toast('Pick who, when they leave and about when they are back');
      const to = monthEnd(ym); if (to < from) return toast('Back around has to be after they leave');
      const note = `Back around ${monthLbl(ym)}.${$('aw-note').value.trim() ? ' ' + $('aw-note').value.trim().slice(0, 150) : ''}`;
      if (!lvOk(who, from, to, kind, true, 0)) return;
      const ab = await spCreate(L.absences, { Title: `${kind}: ${who.Title}`.slice(0, 250), MemberId: num(who.Id), MemberName: who.Title, Kind: kind, StartDate: from, EndDate: to, StartTime: '', EndTime: '', Note: note, AddedBy: asWho() });
      const cv = await coverAsk(who, ab);
      S.modal = null; S.acctD = null; await loadAll(); toast(`${who.Title}: ${kind}, back around ${monthLbl(ym)}${coverMsg(cv)}`);
    });
    root.querySelectorAll('[data-awback]').forEach(b => b.onclick = () => run(async () => { const a = S.absences.find(x => num(x.Id) === num(b.dataset.awback)); if (!a) return;
      // Back before the trip really started (it began today or later): remove the entry, so they are on roll call today.
      const y = shiftDay(todayStr(), -1); if (y < startOf(a)) await spRecycle(L.absences, a.Id, 'Back now'); else await spUpdate(L.absences, a.Id, { EndDate: y, Note: String(a.Note || '').replace(EST, 'Was back around ') }); S.acctD = null; await loadAll(); toast('Welcome back. They are on roll call again.'); }, b));
    root.querySelectorAll('[data-awsnz]').forEach(b => b.onclick = () => run(async () => { const a = S.absences.find(x => num(x.Id) === num(b.dataset.awsnz)); if (!a) return;
      const base = endOf(a) < todayStr() ? todayStr() : endOf(a), to = shiftDay(base, num(b.dataset.days)); await spUpdate(L.absences, a.Id, { EndDate: to }); S.acctD = null; await loadAll(); toast(`Now back around ${fmtDay(to)}`); }, b));
    on('ech-admin', () => { ui.admin = ui.admin !== true; saveUi(); if (!ui.admin && ['admin', 'setup'].includes(S.view)) S.view = 'queue'; toast(ui.admin ? 'Admin tools on' : 'Admin tools hidden. You see the app like everyone else.'); render(); });
    on('upd-base-save', async () => { const v = $('upd-base').value.trim(); if (v && !updOk(v)) return toast(`Start the address with https:// and end it with ${UPD_DEF}`);
      await saveOrgCfg({ updBase: v === UPD_DEF ? '' : v }); S.upd = null; await loadAll(); toast(v ? 'Saved. Press Check for updates to try it.' : 'Back to the normal address'); });
    on('upd-base-reset', async () => { await saveOrgCfg({ updBase: '' }); S.upd = null; await loadAll(); toast('Back to the normal address'); });
    on('snow-save', async () => { const v = $('snow-url').value.trim().replace(/\/+$/, ''); if (v && !/^https:\/\/[^\s/?#]+$/i.test(v)) return toast('Use just the address, starting with https://, like https://yourinstance.servicenowservices.com');
      await saveOrgCfg({ snow: v }); render(); toast(v ? 'Saved. Ticket numbers in tasks now open in ServiceNow.' : 'ServiceNow links turned off'); });
    // Workload check-in (test feature)
    root.querySelectorAll('[data-ckfeel]').forEach(b => b.onclick = () => run(async () => { await ckSave(b.dataset.ckfeel, b.dataset.wk); await loadAll(); toast(`Saved: ${b.dataset.ckfeel}. Thanks.`); }, b));
    on('ck-later', () => { try { localStorage.setItem('ech-ck-later', todayStr()); } catch (e) {} render(); });
    on('ckadm-tog', async () => { const on2 = !orgCfg().checkin; await saveOrgCfg({ checkin: on2 }); await loadAll(); toast(on2 ? 'Workload check-in is on' : 'Workload check-in is off'); });
    on('aiadm-save', async () => { const v = $('aiadm-url').value.trim(); if (v && !/^https:\/\/[^\s"'<>`\\]+$/i.test(v)) return toast('Use an address that starts with https://');
      await saveOrgCfg({ aiUrl: v.slice(0, 300) }); render(); toast(v ? 'Saved. Ask AI now only uses this address.' : 'Removed. Each person can use their own GenAI again.'); });
    on('rl-save', async () => { const v = $('rl-url').value.trim(); if (v && !/^https:\/\/\S+$/i.test(v)) return toast('Start the address with https://'); await saveOrgCfg({ recallUrl: v }); await loadAll(); toast(v ? 'Saved. Recall now links to it.' : 'Link removed'); });
    on('ts-up', async (btn) => {
      const uid = num(btn.dataset.id), up = parentOf(uid), c = unitCfg(uid), a = Object.assign({}, c.acct || {}, { on: true });
      if (!confirm(`Take roll call for ${unitTitle(up)} (and every team under it) instead of ${unitTitle(uid)}?`)) return;
      const pc = unitCfg(up), takers = new Set([...((pc.acct || {}).takers || []), ...(a.takers || [])].map(num));
      if (!leadsAcct(up) || isAdmin()) takers.add(num(S.me.Id));
      a.takers = [...takers].filter(Boolean);
      await saveUnitCfg(up, (pc) => ({ acct: Object.assign({}, a, { takers: [...new Set([...((pc.acct || {}).takers || []), ...(a.takers || [])].map(num))].filter(Boolean) }) }));
      await saveUnitCfg(uid, (cur) => ({ acct: Object.assign({}, cur.acct || {}, { on: false }) }));
      S.modal = null; S.acctUnit = up; S.acctD = null; await loadAll(); toast(`Roll call moved up to ${unitTitle(up)}`);
    });
    on('ts-save', async (btn) => {
      const uid = num(btn.dataset.id), c = unitCfg(uid), rv = $('ts-recap').value, mode = (root.querySelector('[name=ts-mode]:checked') || {}).value || 'time';
      const vals = (cls) => [...root.querySelectorAll('.' + cls + ':checked')].map(b => b.value);
      const cal = [...root.querySelectorAll('.ts-cal')].map(r => ({ name: r.querySelector('.ts-caln').value.trim(), url: r.querySelector('.ts-calu').value.trim(), titles: r.querySelector('.ts-calt').checked })).filter(x => x.url);
      const next = Object.assign({}, c, { acct: { on: $('ts-acct').checked, mode, time: $('ts-time').value || '07:30', lateTo: $('ts-late').value, sort: $('ts-sort') ? $('ts-sort').value : 'rank', moveDone: !!($('ts-movedone') && $('ts-movedone').checked), skipTypes: vals('ts-skipt'), skip: vals('ts-skip').map(num), takers: vals('ts-taker').map(num) } });
      { const o = [...new Set((($('ts-outs') || {}).value || '').split(',').map(x => x.trim().slice(0, 40)).filter(x => x && !['present', 'late', 'not here'].includes(x.toLowerCase())))].slice(0, 20); if (o.length && o.join() !== ACCT_OUT.join()) next.acct.outs = o; else delete next.acct.outs; }
      if (rv === '') delete next.recapDay; else next.recapDay = Number(rv);
      if (root.querySelector('.ts-wd')) { const wd = vals('ts-wd').map(Number).sort(), up = parentOf(uid) ? workDaysOf(parentOf(uid)) : WD_DEF;
        if (!wd.length) return toast('Pick at least one work day'); if (wd.join() === up.slice().sort().join()) delete next.workDays; else next.workDays = wd; }
      if ($('ts-extra')) { const ex = [...new Set(($('ts-extra').value.match(/\d{4}-\d{2}-\d{2}/g) || []).filter(d => d >= shiftDay(todayStr(), -30)))].sort().slice(0, 60); if (ex.length) next.extraDays = ex; else delete next.extraDays; }
      if ($('ts-off')) { const od = ($('ts-off').value.split('\n').map(l => { const m = l.match(/(\d{4}-\d{2}-\d{2})\s*(.*)/); return m ? { d: m[1], n: m[2].trim().slice(0, 40) } : null; }).filter(x => x && x.d >= shiftDay(todayStr(), -30))).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 60); if (od.length) next.offDays = od; else delete next.offDays; }
      if ($('ts-lv-min')) { const min = Math.max(0, Math.min(99, Math.round(Number($('ts-lv-min').value) || 0))), lead = $('ts-lv-lead').checked;
        const duties = $('ts-lv-duties').value.split('\n').map(l => { const m = l.trim().match(/^(.*?)(?:\s*,\s*(\d+))?$/); const d = m ? m[1].trim().slice(0, 80) : ''; return d ? { d, keep: Math.max(1, Math.min(9, num(m[2]) || 1)) } : null; }).filter(Boolean).slice(0, 20);
        if (min || lead || duties.length) next.leave = Object.assign({}, min ? { min } : {}, lead ? { lead: true } : {}, duties.length ? { duties } : {}); else delete next.leave; }
      if ($('ts-fedhol')) { const up = parentOf(uid) ? cfgUp(parentOf(uid), 'fedHol') !== false : true; if ($('ts-fedhol').checked === up) delete next.fedHol; else next.fedHol = $('ts-fedhol').checked; }
      if (root.querySelector('.ts-feat')) { const off = FEATS.map(([k]) => k).filter(k => !root.querySelector(`.ts-feat[value="${k}"]`).checked), up = parentOf(uid) ? featOff(parentOf(uid)) : [];
        if (off.slice().sort().join() === up.slice().sort().join()) delete next.featOff; else next.featOff = off; }
      if ($('ts-accts')) { const at = [...new Set($('ts-accts').value.split(',').map(x => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 20); if (at.length) next.accounts = at; else delete next.accounts; }
      const na = $('ts-notify') ? $('ts-notify').value : '', up = parentOf(uid) ? notifyAt(parentOf(uid)) : '';
      if (na && up && na > up) return toast(`The alert can't be later than ${unitTitle(parentOf(uid))}'s (${time12(up)}). Pick ${time12(up)} or earlier.`);
      const kidsLater = subtreeIds(uid).slice(1).map(id => ({ id, t: unitCfg(id).notifyAt })).filter(x => x.t && na && x.t > na);
      if (na) next.notifyAt = na; else delete next.notifyAt;
      if (cal.length) next.cal = cal; else delete next.cal; S.calAt = 0;
      await saveUnitCfg(uid, (cur) => {
        const out = Object.assign({}, cur, next);
        ['recapDay', 'workDays', 'extraDays', 'offDays', 'leave', 'fedHol', 'featOff', 'accounts', 'notifyAt', 'cal'].forEach(k => { if (!(k in next)) out[k] = undefined; });
        return out;
      });
      if (kidsLater.length) await pool(kidsLater, (x) => saveUnitCfg(x.id, { notifyAt: na }), 3);
      S.modal = null; S.acctD = null; await loadAll(); toast('Team settings saved');
    });
    /* ----- Schedule ----- */
    on('sc-add', async () => {
      const who = S.members.find(m => num(m.Id) === num($('sc-who') ? $('sc-who').value : S.me.Id)) || S.me;
      const from = $('sc-from').value, to = $('sc-to').value || from, t1 = $('sc-t1').value, t2 = $('sc-t2').value, kind = $('sc-kind').value;
      if (!from) return toast('Pick a start date');
      if (to < from) return toast('The end date is before the start date');
      if (!lvOk(who, from, to, kind, !t1, 0)) return;
      const ab = await spCreate(L.absences, { Title: `${kind}: ${who.Title}`.slice(0, 250), MemberId: num(who.Id), MemberName: who.Title, Kind: kind, StartDate: from, EndDate: to, StartTime: t1, EndTime: t2, Note: $('sc-note').value.trim().slice(0, 200), AddedBy: asWho() });
      const cv = await coverAsk(who, ab);
      S.acctD = null; await loadAll(); toast(`${kind} added for ${who.Title}${coverMsg(cv)}`);
    });
    root.querySelectorAll('[data-scdel]').forEach(b => b.onclick = () => run(async () => {
      await spRecycle(L.absences, num(b.dataset.scdel), 'Remove from schedule');
      S.acctD = null; await loadAll(); toast('Removed');
    }, b));
    /* ----- Accountability ----- */
    const acRow = (mid) => S.acctD && (S.acctD.rows[num(mid)] = S.acctD.rows[num(mid)] || {});
    if ($('ac-unit')) $('ac-unit').onchange = () => { const v = $('ac-unit').value; S.acctUnit = v === 'all' ? 'all' : num(v); render(); };
    if ($('mp-scope')) $('mp-scope').onchange = () => { teamScopeSet(num($('mp-scope').value)); render(); };
    if ($('ac-scope')) $('ac-scope').onchange = () => { S.acctScope = num($('ac-scope').value); render(); };
    root.querySelectorAll('[data-acpick]').forEach(b => b.onclick = () => { S.acctUnit = num(b.dataset.acpick); render(); });
    if ($('ac-day')) $('ac-day').onchange = () => { const v = $('ac-day').value || todayStr(); S.acctDay = v > addDays(60) ? addDays(60) : v; render(); };
    root.querySelectorAll('[data-actab]').forEach(b => b.onclick = () => { S.acctTab = b.dataset.actab; render(); });
    root.querySelectorAll('[data-acst]').forEach(b => b.onclick = () => { const r = acRow(b.dataset.acst), st = b.dataset.st, out = !!r.st && !['Present', 'Late', 'Not here'].includes(r.st);
      if (st === 'Out') { if (out || r.outOpen) { r.outOpen = false; if (out) r.st = ''; } else { r.outOpen = true; } r.auto = 0; render(); const sel = root.querySelector(`.ac-out[data-mid="${b.dataset.acst}"]`); if (sel) sel.focus(); return; }
      r.outOpen = false; r.st = r.st === st ? '' : st; r.auto = 0; render(); });
    root.querySelectorAll('.ac-out').forEach(s => s.onchange = () => { const r = acRow(s.dataset.mid); r.st = s.value; r.outOpen = !s.value; r.auto = 0; render(); });
    root.querySelectorAll('[data-acskip]').forEach(b => b.onclick = () => run(async () => { const uid = num(b.dataset.uid), m = S.members.find(x => num(x.Id) === num(b.dataset.acskip)); if (!m) return;
      if (!confirm(`Leave ${m.Title} off this roll call from now on? You can put them back in Team settings, Accountability.`)) return;
      await saveUnitCfg(uid, (cur) => { const a = Object.assign({}, cur.acct || {}); a.skip = [...new Set((a.skip || []).map(num).concat([num(m.Id)]))]; return { acct: a }; }); S.acctD = null; await loadAll(); toast(`${m.Title} is off this roll call`); }));
    root.querySelectorAll('.ac-time').forEach(s => s.oninput = () => { acRow(s.dataset.mid).time = s.value; });
    root.querySelectorAll('.ac-note').forEach(s => s.oninput = () => { acRow(s.dataset.mid).note = s.value; });
    root.querySelectorAll('.ac-send').forEach(s => s.onchange = () => { acRow(s.dataset.mid).send = s.value; });
    if ($('ac-allp')) $('ac-allp').onclick = () => { Object.values(S.acctD.rows).forEach(r => { if (!r.st) r.st = 'Present'; }); render(); };
    root.querySelectorAll('[data-apo]').forEach(el => el.onchange = () => { S.acPrint = Object.assign(apOpts(), { [el.dataset.apo]: el.checked }); });
    on('ap-go', () => { const o = Object.assign(apOpts(), { blank: Math.max(0, Math.min(30, num($('ap-blank').value))) }); S.acPrint = o;
      const day = $('ap-day').value || S.modal.day; acctPrintGo(acctSheet(num(S.modal.uid), day, o)); });
    on('ac-copy', async () => { const [uid, day] = S.acctD.key.split('|'); try { await navigator.clipboard.writeText(acctReport(num(uid), day)); } catch (e) {} toast('Report copied'); });
    on('ac-save', async () => {
      const [u, day] = S.acctD.key.split('|'), uid = num(u), c = acctCfg(uid), now = new Date().toISOString(), hasLate = hasCol(S.acct, 'LateTaskId') || !S.acct.length;
      let saved = 0, tasks = 0;
      for (const m of acctRoster(uid, day)) {
        const r = S.acctD.rows[num(m.Id)] || {}; if (!r.st) continue;
        const old = r.saved;
        if (old && old.Status === r.st && (old.ArrivedAt || '') === (r.time || '') && (old.Note || '') === (r.note || '')) continue;
        const body = { Title: `${day} ${m.Title}`.slice(0, 250), Day: day, UnitId: uid, MemberId: num(m.Id), MemberName: m.Title, Status: r.st, ArrivedAt: r.st === 'Late' ? (r.time || '') : '', CheckTime: c.mode === 'day' ? 'Day' : c.time, TakenBy: asWho(), Note: (r.note || '').slice(0, 200), ReportedAt: now };
        let rid = old && old.Id;
        if (old) await spUpdate(L.acct, old.Id, body); else rid = num((await spCreate(L.acct, body) || {}).Id);
        saved++;
        const send = r.send || c.lateTo;
        if (r.st === 'Late' && send !== 'none' && !(old && old.Status === 'Late')) {
          const sup = supOf(m), when = `${checkLbl(c)} on ${fmtDay(day)}${r.time ? ` (arrived ${r.time})` : ''}`;
          const mk = (owner, title, details) => spCreate(L.tasks, Object.assign({ Title: title.slice(0, 250), Kind: 'Task', Lane: 'Admin', Priority: 'Normal', Status: 'Open', DueDate: addDays(1), Effort: 1, OwnerMemberId: num(owner.Id), OwnerName: owner.Title, UnitId: num(owner.UnitId), TeamName: owner.TeamName || '', AssignedSeatId: 0, ParentTaskId: 0, Details: details, IsCUI: false, CompletedAt: '' }, dlgCols()));
          let first = null;
          if ((send === 'person' || send === 'both')) { first = await mk(m, `Late to accountability ${fmtDay(day)}`, `You were marked late for ${when}.${sup ? ` Check in with ${sup.Title}.` : ''}${r.note ? ' Note: ' + r.note : ''}`); tasks++; }
          if ((send === 'sup' || send === 'both') && sup) { const t2 = await mk(sup, `Follow up: ${m.Title} late to accountability`, `${m.Title} was marked late for ${when} by ${S.me.Title}.${r.note ? ' Note: ' + r.note : ''}`); first = first || t2; tasks++; }
          if (first && rid && hasLate) await spUpdate(L.acct, rid, { LateTaskId: num(first.Id) }).catch(() => {});
        }
      }
      S.acctD = null; await loadAll(); toast(saved ? `Accountability saved (${saved})${tasks ? `, ${tasks} follow-up task${tasks === 1 ? '' : 's'} sent` : ''}` : 'Nothing changed');
    });
    /* ----- Move to another team ----- */
    on('mv-go', async (btn) => {
      const m = S.allMembers.find(x => num(x.Id) === num(btn.dataset.id)), to = num($('mv-unit').value), from = num(m.UnitId), fromName = m.TeamName || '';
      const how = (root.querySelector('[name=mv-tasks]:checked') || {}).value || 'keep';
      if (how === 'back') {
        const oldLead = unitLead(from) && num(unitLead(from).Id) !== num(m.Id) ? unitLead(from) : supOf(m);
        for (const t of openOwned(m)) {
          const giver = S.members.find(x => num(x.Id) === num(t.DelegatedById) && num(x.Id) !== num(m.Id)) || oldLead;
          if (!giver) continue;
          await spUpdate(L.tasks, t.Id, { OwnerMemberId: num(giver.Id), OwnerName: giver.Title, UnitId: num(giver.UnitId), TeamName: giver.TeamName || '' });
          logUpdate(t.Id, 'Returned', `${m.Title} moved teams; ${asWho()} gave it back to ${giver.Title}`);
        }
        await loadAll();
      }
      if ($('mv-endlead') && $('mv-endlead').checked) {
        const ends = activeAssignments().filter(a => num(a.MemberId) === num(m.Id) && yes((S.positions.find(p => num(p.Id) === num(a.PositionId)) || {}).IsLead));
        await pool(ends, a => spUpdate(L.assignments, a.Id, { EndDate: addDays(-1) }), 3);
        await loadAll();
      }
      const r = await saveMember(m.Id, { UnitId: to }); if (!r) return;
      logUpdate(0, 'Team move', `${m.Title} moved from ${fromName} to ${unitTitle(to)} by ${asWho()}`);
      S.modal = null; await loadAll(); toast(`${m.Title} moved to ${unitTitle(to)}`);
    });

    /* ----- Team tasks ----- */
    root.querySelectorAll('[data-dview]').forEach(b => b.onclick = () => { S.dlgView = b.dataset.dview; render(); });
    root.querySelectorAll('[data-dtf]').forEach(b => b.onclick = () => { S.dlgTF = b.dataset.dtf; render(); });
    root.querySelectorAll('[data-lsgo]').forEach(b => b.onclick = () => { const k = b.dataset.lsgo; S.view = 'delegate'; S.dlgView = 'people'; S.dlgF = k === 'stuck' ? 'stuck' : 'all'; render();
      if (k === 'needs') { const n = root.querySelector('.needs'); if (n) n.scrollIntoView({ block: 'start' }); } });
    root.querySelectorAll('[data-dtile]').forEach(b => b.onclick = () => {
      const k = b.dataset.dtile;
      if (k === 'needs') { const n = root.querySelector('.needs'); if (n) n.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (k === 'done') S.dlgView = 'done'; else { S.dlgView = 'people'; S.dlgF = k === 'stuck' ? (S.dlgF === 'stuck' ? 'all' : 'stuck') : 'all'; }
      render();
    });
    const tog = (set, v) => { if (set.has(v)) set.delete(v); else set.add(v); render(); };
    root.querySelectorAll('[data-prow]').forEach(b => b.onclick = () => tog(S.prowOpen, num(b.dataset.prow)));
    root.querySelectorAll('.dpv-more').forEach(b => b.onclick = () => { const p = b.closest('.dpv'), o = p.classList.toggle('open'); b.textContent = o ? 'See less' : 'See more'; b.setAttribute('aria-expanded', String(o)); });
    root.querySelectorAll('details[data-inc]').forEach(d => { d.ontoggle = () => incSet(d.dataset.inc, d.open);
      d.querySelectorAll(':scope>summary button').forEach(b => b.addEventListener('click', e => e.preventDefault())); }); // + Add in the heading does not fold the list
    root.querySelectorAll('[data-tgrp]').forEach(b => b.onclick = () => tog(S.collapsed, 'tt' + num(b.dataset.tgrp)));
    root.querySelectorAll('[data-tcard]').forEach(b => b.onclick = () => tog(S.tcardOpen, num(b.dataset.tcard)));
    if ($('pr-q')) $('pr-q').oninput = () => { S.prQ = $('pr-q').value; clearTimeout(S.prqT); S.prqT = setTimeout(() => { render(); const el = $('pr-q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250); };
    on('pr-all', () => { S.prAll = true; render(); });
    if ($('dl-q')) $('dl-q').oninput = () => { S.dlgQ = $('dl-q').value; clearTimeout(S.dlqT); S.dlqT = setTimeout(() => { render(); const el = $('dl-q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250); };
    root.querySelectorAll('[data-give]').forEach(b => b.onclick = () => run(async () => {
      const mid = b.dataset.give, m = S.members.find(x => num(x.Id) === num(mid)), get = (c) => root.querySelector(`.${c}[data-mid="${mid}"]`);
      const title = get('gv-t').value.trim(); if (!title) return toast('Type what they should do');
      const r = await spCreate(L.tasks, Object.assign({ Title: title.slice(0, 250), Kind: 'Task', Lane: 'Mission', Priority: get('gv-p').value, Status: 'Open', DueDate: get('gv-d').value, Effort: 2, OwnerMemberId: num(m.Id), OwnerName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', AssignedSeatId: 0, ParentTaskId: 0, Details: '', IsCUI: false, CompletedAt: '' }, dlgCols()));
      logUpdate(r && r.Id, 'Created', `by ${asWho()} for ${m.Title}`);
      await loadAll(); toast(`Gave ${m.Title}: ${title}`);
    }, b));

    /* ----- Admin: rank check, stats, reports ----- */
    on('rk-go', async () => {
      const list = S.members.filter(m => m.Email && !/^(CIV|CTR)$/.test(rankIn(m.Title)));
      S.rankCheck = { busy: true, done: 0, total: list.length, diffs: [], miss: 0 }; render();
      await pool(list, async (m) => {
        let g = null; try { g = (await galSearch(m.Email)).find(x => x.email === String(m.Email).toLowerCase().trim()); } catch (e) {}
        S.rankCheck.done++;
        if (!g) { S.rankCheck.miss++; return; }
        const p = parseGal(g.display), old = rankIn(m.Title);
        if (p.rank && !/^(CIV|CTR)$/.test(p.rank) && p.rank !== old) S.rankCheck.diffs.push({ id: m.Id, old: m.Title, rank: p.rank, name: old ? m.Title.replace(new RegExp('^' + old.replace(/ /g, '\\s+'), 'i'), p.rank) : `${p.rank} ${m.Title}` });
        if (S.rankCheck.done % 5 === 0) render();
      }, 4);
      S.rankCheck.busy = false; render();
    });
    const rkFix = async (d) => { await saveMember(d.id, { Title: d.name }); S.rankCheck.diffs = S.rankCheck.diffs.filter(x => x !== d); };
    root.querySelectorAll('[data-rkfix]').forEach(b => b.onclick = () => run(async () => { const d = S.rankCheck.diffs.find(x => num(x.id) === num(b.dataset.rkfix)); if (d) { await rkFix(d); await loadAll(); toast(`Updated to ${d.name}`); } }, b));
    on('rk-all', async () => { const all = S.rankCheck.diffs.slice(); for (const d of all) await rkFix(d); await loadAll(); toast(`Updated ${all.length}`); });
    on('us-send', async () => mailto(`Echelon stats ${ECH_VERSION}`, statsText()));
    on('bg-go', async () => { if (!$('bg-what').value.trim()) return toast('Say what happened'); mailto(`Echelon ${ECH_VERSION}: ${$('bg-kind').value}`, `${$('bg-what').value.trim()}\n\nSteps:\n${$('bg-steps').value.trim() || '(none)'}\n\nVersion: ${ECH_VERSION}\nPage: ${S.view}\nBrowser: ${navigator.userAgent}`); S.modal = null; render(); });
    on('rg-go', async () => { mailto(`Echelon setup registered: ${$('rg-org').value.trim() || 'unit not given'}`, `Unit or office: ${$('rg-org').value.trim()}\nPoint of contact: ${$('rg-poc').value.trim()}\n${$('rg-note').value.trim()}\n\n${statsText()}`); S.modal = null; render(); });
    /* ----- Moving work up in someone's queue ----- */
    const toTop = async (t, why) => { await spUpdate(L.tasks, t.Id, { PriorityRank: 1, RankedBy: asWho() }); await logUpdate(t.Id, 'Priority', `Moved to the top of ${t.OwnerName}'s list by ${asWho()}${why ? ` (${why})` : ''}`); };
    root.querySelectorAll('[data-bumpgo]').forEach(b => b.onclick = () => run(async () => { const t = taskById(b.dataset.bumpgo); await toTop(t); await loadAll(); toast(`Top of ${t.OwnerName}'s list`); }, b));
    root.querySelectorAll('[data-bumpask]').forEach(b => b.onclick = () => run(async () => { const t = taskById(b.dataset.bumpask), sup = supOf(ownerMember(t)); const why = window.prompt(`Ask ${sup ? sup.Title : 'their supervisor'} to move this to the top of ${t.OwnerName}'s list. Why? (optional)`, ''); if (why === null) return;
      await logUpdate(t.Id, BUMP, why.trim()); await loadAll(); toast(`Asked ${sup ? sup.Title : 'their supervisor'}`); }, b));
    root.querySelectorAll('[data-bump]').forEach(b => b.onclick = () => run(async () => { const t = taskById(b.dataset.id), u = bumpOpen(t);
      if (b.dataset.bump === 'yes') { await toTop(t, `asked by ${u ? u.AuthorName : 'a lead'}`); await logUpdate(t.Id, 'Move up agreed', `by ${asWho()}`); toast('Moved to the top'); }
      else { await logUpdate(t.Id, 'Move up declined', `by ${asWho()}`); toast('Left where it is'); }
      await loadAll(); }, b));
    /* ----- Groups ----- */
    root.querySelectorAll('[data-gopen]').forEach(b => b.onclick = () => { S.grp = num(b.dataset.gopen); S.view = 'groups'; S.q = ''; render(); });
    if ($('g-q')) $('g-q').oninput = (e) => { S.gq = e.target.value; const pos = e.target.selectionStart; render(); const el = $('g-q'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } };
    root.querySelectorAll('[data-grc]').forEach(b => b.onclick = () => { $('gr-color').value = b.dataset.grc; root.querySelectorAll('[data-grc]').forEach(x => x.classList.toggle('on', x === b)); });
    const gmRec = (g, m, o) => Object.assign({ Title: `${m.Title} in ${g.Title}`.slice(0, 250), GroupId: num(g.Id), MemberId: num(m.Id), MemberName: m.Title, Role: 'Member', Status: 'Member', CreatedAt: new Date().toISOString() }, o);
    const gmSet = async (g, m, o) => { const cur = grpMembers(g.Id).find(x => num(x.MemberId) === num(m.Id)); if (cur) await spUpdate(L.gmem, cur.Id, o); else await spCreate(L.gmem, gmRec(g, m, o)); };
    root.querySelectorAll('[data-gact]').forEach(b => b.onclick = () => run(async () => {
      const act = b.dataset.gact, g = (S.groups || []).find(x => num(x.Id) === num(b.dataset.gid)), rid = num(b.dataset.rid), rec = rid ? (S.gmem || []).find(x => num(x.Id) === rid) : null;
      if (act === 'new') { S.modal = { type: 'grp' }; return render(); }
      if (act === 'edit') { S.modal = { type: 'grp', id: g.Id }; return render(); }
      if (act === 'join') { await gmSet(g, S.me, { Status: 'Member', Role: 'Member' }); toast(`You joined ${g.Title}`); }
      else if (act === 'ask') { await gmSet(g, S.me, { Status: 'Requested', Role: 'Member' }); toast('Asked. An owner will let you in.'); }
      else if (act === 'cancel') { await gmSet(g, S.me, { Status: 'Withdrawn' }); toast('Request canceled'); }
      else if (act === 'leave') { const owners = grpIn(g.Id).filter(x => x.Role === 'Owner'); if ((myGm(g.Id) || {}).Role === 'Owner' && owners.length < 2 && grpIn(g.Id).length > 1) return toast('Make someone else an owner first'); if (!window.confirm(`Leave ${g.Title}?`)) return; await gmSet(g, S.me, { Status: 'Left', Role: 'Member' }); S.grp = 0; toast(`You left ${g.Title}`); }
      else if (act === 'approve') { await spUpdate(L.gmem, rid, { Status: 'Member' }); toast(`${rec.MemberName} is in`); }
      else if (act === 'decline') { await spUpdate(L.gmem, rid, { Status: 'Declined' }); toast('Declined'); }
      else if (act === 'rm') { if (!window.confirm(`Remove ${rec.MemberName} from ${g.Title}?`)) return; await spUpdate(L.gmem, rid, { Status: 'Removed', Role: 'Member' }); }
      else if (act === 'own') { await spUpdate(L.gmem, rid, { Role: 'Owner' }); toast(`${rec.MemberName} is now an owner`); }
      else if (act === 'mod') { await spUpdate(L.gmem, rid, { Role: 'Moderator' }); toast(`${rec.MemberName} is now a moderator`); }
      else if (act === 'demote') { await spUpdate(L.gmem, rid, { Role: 'Member' }); toast(`${rec.MemberName} is now a member`); }
      else if (act === 'add') { const m = S.members.find(x => num(x.Id) === num($('ga-who').value)); if (!m) return toast('Pick someone'); await gmSet(g, m, { Status: 'Member', Role: 'Member' }); toast(`Added ${m.Title}`); }
      else if (act === 'post') { const body = $('gp-body').value.trim(); if (!body) return toast('Write something first'); if (S.missingLists.has(L.gposts)) return toast('Add the Ech_GroupPosts list first (Admin, list checker)');
        const take = $('gp-take') && $('gp-take').checked, extra = take ? { Slots: Math.max(1, num($('gp-slots').value) || 1), DueDate: $('gp-due').value || '' } : {};
        if (take && S.gposts.length && !hasCol(S.gposts, 'Slots')) return toast('Open tasks need the Slots column on Ech_GroupPosts (Admin, list checker)');
        await spCreate(L.gposts, Object.assign({ Title: `${g.Title}: ${body}`.slice(0, 250), GroupId: num(g.Id), AuthorId: num(S.me.Id), AuthorName: S.me.Title, Body: body, Urgent: !!$('gp-urgent').checked, CreatedAt: new Date().toISOString() }, extra)); toast('Posted'); }
      else if (act === 'reply') { const inp = $('grr-' + rid), body = inp ? inp.value.trim() : ''; if (!body) return toast('Write a reply first'); if (S.gposts.length && !hasCol(S.gposts, 'ReplyTo')) return toast('Replies need the ReplyTo column on Ech_GroupPosts (Admin, list checker)');
        await spCreate(L.gposts, { Title: `Re: ${body}`.slice(0, 250), GroupId: num(g.Id), AuthorId: num(S.me.Id), AuthorName: S.me.Title, Body: body, Urgent: false, ReplyTo: rid, CreatedAt: new Date().toISOString() }); toast('Replied'); }
      else if (act === 'take') { const x = (S.gposts || []).find(p => num(p.Id) === rid); if (!x) return; if (S.tasks.length && !hasCol(S.tasks, 'FromPostId')) return toast('Taking posts on needs the FromPostId column on Ech_Tasks (Admin, list checker)');
        if (myTake(rid)) return toast('You already took this'); if (takersOf(rid).length >= num(x.Slots)) return toast('All spots are taken');
        const first = String(x.Body || '').split('\n')[0].slice(0, 120);
        await spCreate(L.tasks, { Title: first.length < String(x.Body || '').length ? first + '...' : first, Kind: 'Task', Lane: 'Morale', Priority: yes(x.Urgent) ? 'High' : 'Normal', Status: 'Open', DueDate: x.DueDate || '', Effort: 1, OwnerMemberId: num(S.me.Id), OwnerName: S.me.Title, UnitId: num(S.me.UnitId), TeamName: S.me.TeamName || '', AssignedSeatId: 0, ParentTaskId: 0, Details: `${g.Title}, posted by ${x.AuthorName}:\n${x.Body}`, CompletedAt: '', GroupId: num(g.Id), FromPostId: rid });
        await spCreate(L.gposts, { Title: 'Re: taking it on', GroupId: num(g.Id), AuthorId: num(S.me.Id), AuthorName: S.me.Title, Body: "I'll take this on.", Urgent: false, ReplyTo: rid, CreatedAt: new Date().toISOString() }).catch(() => {});
        toast('It is in your group tasks'); }
      else if (act === 'drop') { await spUpdate(L.tasks, rid, { Status: 'Cancelled' }); await logUpdate(rid, 'Status: Cancelled', 'Dropped from the group post'); toast('Dropped. The spot is open again.'); }
      else if (act === 'unpost') { if (!window.confirm('Remove this post?')) return; await spRecycle(L.gposts, rid, 'Remove post'); }
      else if (act === 'close') { if (!window.confirm(`Close ${g.Title}? It drops out of everyone's list. Its tasks stay.`)) return; await spUpdate(L.groups, g.Id, { Active: false }); S.modal = null; S.grp = 0; toast('Group closed'); }
      else if (act === 'task') {
        const title = $('gt-title').value.trim(), m = S.members.find(x => num(x.Id) === num($('gt-who').value));
        if (!title) return toast('Name the task'); if (!m) return toast('Pick who'); if (!canTaskOthers(g) && num(m.Id) !== num(S.me.Id)) return toast('In this group only owners and moderators hand out tasks');
        if (S.tasks.length && !hasCol(S.tasks, 'GroupId')) return toast('Add the GroupId column first (Admin, list checker)');
        const t = await spCreate(L.tasks, Object.assign({ Title: title.slice(0, 250), Kind: 'Task', Lane: 'Admin', Priority: 'Normal', Status: 'Open', DueDate: $('gt-due').value, Effort: 1, OwnerMemberId: num(m.Id), OwnerName: m.Title, UnitId: num(m.UnitId), TeamName: m.TeamName || '', AssignedSeatId: 0, ParentTaskId: 0, Details: '', CompletedAt: '', GroupId: num(g.Id) }, num(m.Id) === num(S.me.Id) ? {} : dlgCols()));
        if (t && t.Id) await logUpdate(t.Id, 'Created', `in ${g.Title} by ${asWho()}`);
        toast('Added');
      }
      await loadAll();
    }, b));
    on('gr-save', async (btn) => {
      const id = num(btn.dataset.id), title = $('gr-title').value.trim(); if (!title) return toast('Name the group');
      const priv = (root.querySelector('[name=gr-priv]:checked') || {}).value || 'Public';
      const rec = { Title: title.slice(0, 120), Description: $('gr-desc').value.trim(), Privacy: priv, EndDate: $('gr-end').value, Color: $('gr-color').value };
      if (hasCol(S.groups || [], 'Posting') || !(S.groups || []).length) Object.assign(rec, { Posting: (root.querySelector('[name=gr-post]:checked') || {}).value || 'All', Reach: $('gr-reach').value || 'all' });
      // TaskBy and AddBy came in v0.0.31. Until the list checker adds them, a changed setting is tried on its own, so the rest still saves.
      const perms = { TaskBy: (root.querySelector('[name=gr-task]:checked') || {}).value || 'All', AddBy: (root.querySelector('[name=gr-add]:checked') || {}).value || 'Owners' };
      const known = hasCol(S.groups || [], 'TaskBy'), changed = perms.TaskBy !== 'All' || perms.AddBy !== 'Owners';
      if (known) Object.assign(rec, perms);
      let gid = id;
      if (id) await spUpdate(L.groups, id, rec);
      else { const g = await spCreate(L.groups, Object.assign(rec, { OwnerId: num(S.me.Id), OwnerName: S.me.Title, Active: true })); if (g && g.Id) { gid = num(g.Id); await spCreate(L.gmem, gmRec(g, S.me, { Role: 'Owner' })); S.grp = num(g.Id); S.view = 'groups'; } }
      let note = '';
      if (!known && changed && gid) { try { await spUpdate(L.groups, gid, perms); } catch (e) { note = '. Who hands out tasks and who adds people need the list checker first (Admin)'; } }
      S.modal = null; await loadAll(); toast((id ? 'Saved' : 'Group started') + note);
    });
    root.querySelectorAll('.side-grp').forEach(d => d.ontoggle = () => { if ((ui.grpOpen !== false) !== d.open) { ui.grpOpen = d.open; saveUi(); } });
    root.querySelectorAll('[data-depth]').forEach(b => b.onclick = () => { ui.depth = b.dataset.depth; saveUi(); render(); });
    /* ----- Widgets ----- */
    root.querySelectorAll('[data-bsize]').forEach(b => b.onclick = () => run(async () => {
      const w = (S.dash || []).find(x => num(x.Id) === num(b.dataset.bsize)); if (!w) return;
      const next = { third: 'half', half: 'full', full: 'third' }[w.Width] || 'full';
      await spUpdate(L.dash, w.Id, { Width: next }); w.Width = next; render();
    }, b));
    root.querySelectorAll('[data-bpin]').forEach(b => b.onclick = () => run(async () => {
      const w = (S.dash || []).find(x => num(x.Id) === num(b.dataset.bpin)); if (!w) return;
      const v = !yes(w.Pinned); await spUpdate(L.dash, w.Id, { Pinned: v }); w.Pinned = v; render(); toast(v ? 'Now on everyone\'s dashboard' : 'Taken off the dashboard');
    }, b));
    /* ----- Calendar ----- */
    root.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => {
      const k = b.dataset.cal, nw = (root.clientWidth || window.innerWidth) < 640, cv = nw && S.calView === 'week' ? 'day' : S.calView || (nw ? 'day' : 'week'), step = cv === 'day' ? 1 : 7; // same default view as the page
      S.calDay = k === 'today' ? null : shiftDay(S.calDay || (cv === 'week' ? calToday() : todayStr()), k === 'prev' ? -step : step); render();
    });
    root.querySelectorAll('[data-calview]').forEach(b => b.onclick = () => { S.calView = b.dataset.calview; render(); });
    // Phones: swipe left or right on the calendar to go to the next or previous day (or week).
    if (S.view === 'schedule' && $('ech-main')) { const mn = $('ech-main'); let sx = null, sy = 0;
      mn.ontouchstart = (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; };
      mn.ontouchend = (e) => { if (sx === null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && !e.target.closest('input,textarea,select,.modal')) { const b = root.querySelector(`[data-cal="${dx < 0 ? 'next' : 'prev'}"]`); if (b && !b.disabled) b.click(); } }; }
    root.querySelectorAll('[data-calteam]').forEach(b => b.onclick = () => { S.calTeam = b.dataset.calteam === '1'; render(); });
    if ($('cal-away')) $('cal-away').onchange = () => run(async () => { const on = $('cal-away').checked; await savePrefsNow({ calTeamAway: on }); render(); toast(on ? 'Your people\'s time away shows on Me' : 'Only your own entries show on Me now'); });
    root.querySelectorAll('[data-lvday]').forEach(b => b.onclick = () => { S.calDay = b.dataset.lvday; S.calView = 'day'; S.calTeam = true; render(); });
    root.querySelectorAll('[data-qday]').forEach(b => b.onclick = () => { const n = num(b.dataset.qday); S.qDay = n ? shiftDay(S.qDay || todayStr(), n) : todayStr(); render(); });
    root.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => { S.modal = { type: 'ev', id: num(b.dataset.ev), occ: b.dataset.evday || '' }; render(); });
    if ($('ev-all')) { const sync = () => root.querySelectorAll('.ev-time').forEach(x => { x.style.display = $('ev-all').checked ? 'none' : ''; }); $('ev-all').onchange = sync; sync(); }
    const absBody = (who) => {
      const all = $('ev-all').checked, from = $('ev-from').value, to = $('ev-to').value || from, kind = $('ev-kind').value;
      const body = { Title: `${kind}: ${who.Title}`.slice(0, 250), MemberId: num(who.Id), MemberName: who.Title, Kind: kind, StartDate: from, EndDate: to < from ? from : to, StartTime: all ? '' : $('ev-t1').value, EndTime: all ? '' : $('ev-t2').value, Note: $('ev-note').value.trim().slice(0, 200), AddedBy: asWho() };
      if ($('ev-rep')) { const f = $('ev-rep').value, old = repOf(S.absences.find(x => num(x.Id) === num(($('ev-save') || {}).dataset ? $('ev-save').dataset.id : 0))) || {};
        if (!f) body.Repeat = ''; else { const r = { f: f === 'w2' ? 'w' : f }; if (f === 'w2') r.n = 2; if (r.f === 'w') { const ds = [...root.querySelectorAll('.ev-wd:checked')].map(c => num(c.value)); if (ds.length) r.days = ds; }
          if ($('ev-until').value) r.until = $('ev-until').value; if (old.x && old.f === r.f) r.x = old.x.filter(d => d >= todayStr()).slice(-30); if (f === 'mn' && nthOf(from).last) r.last = 1; body.Repeat = JSON.stringify(r); } }
      return body;
    };
    on('ev-save', async (btn) => {
      if (!$('ev-from').value) return toast('Pick a date');
      if (!$('ev-all').checked && !$('ev-t1').value) return toast('Add a start time, or tick All day');
      const id = num(btn.dataset.id), a = id && S.absences.find(x => num(x.Id) === id && !x._occ);
      const who = a ? (S.allMembers.find(m => num(m.Id) === num(a.MemberId)) || S.me) : (S.members.find(m => num(m.Id) === num($('ev-who') ? $('ev-who').value : S.me.Id)) || S.me);
      // A new entry can go to more people at once (Add more people): each of them gets their own copy.
      const also = a ? [] : [...root.querySelectorAll('.ev-also-c:checked')].map(c => num(c.value)).filter(i => i !== num(who.Id));
      const whos = [who, ...also.map(i => calPeople().find(m => num(m.Id) === i)).filter(Boolean)];
      const body = absBody(who);
      if (whos.length > 1) {
        if (!lvOkMany(whos, body.StartDate, body.EndDate, body.Kind, !body.StartTime)) return;
        for (const w of whos) if (!cpOk(w, absBody(w), 0)) return;
        let n = 0, cvs = [];
        for (const w of whos) { const ab = await spCreate(L.absences, absBody(w)); n++; const cv = await coverAsk(w, ab); if (cv) cvs.push(cv); }
        S.modal = null; S.acctD = null; await loadAll();
        toast(`Added for ${n} people${cvs.length ? `. ${cvs.length === 1 ? cvs[0].boss.Title + ' has a task' : cvs.length + ' supervisors have tasks'} to name a temp.` : ''}`);
        return;
      }
      if (!lvOk(who, body.StartDate, body.EndDate, body.Kind, !body.StartTime, a ? a.Id : 0)) return;
      if (!cpOk(who, body, a ? a.Id : 0)) return;
      const ab = a ? Object.assign({}, a, body) : await spCreate(L.absences, body);
      if (a) await spUpdate(L.absences, a.Id, body);
      const cv = await coverAsk(who, ab);
      S.modal = null; S.acctD = null; await loadAll(); toast((a ? 'Saved' : `Added for ${who.Title}`) + coverMsg(cv));
    });
    // Add more people: keep the ticks when the window redraws, and show how many are ticked.
    const evAlsoSync = () => { const ids = [...root.querySelectorAll('.ev-also-c:checked')].map(c => num(c.value)); if (S.modal) S.modal.also = ids;
      const n = $('ev-also-n'); if (n) { n.hidden = !ids.length; n.textContent = ids.length ? `(${ids.length})` : ''; } };
    root.querySelectorAll('.ev-also-c').forEach(c => c.onchange = evAlsoSync);
    if ($('ev-also-all')) $('ev-also-all').onclick = () => { root.querySelectorAll('.ev-also-c').forEach(c => { c.checked = true; }); evAlsoSync(); };
    if ($('ev-also-none')) $('ev-also-none').onclick = () => { root.querySelectorAll('.ev-also-c').forEach(c => { c.checked = false; }); evAlsoSync(); };
    if ($('ev-rep')) $('ev-rep').onchange = () => { const f = $('ev-rep').value; root.querySelectorAll('.rep-o').forEach(x => { x.hidden = !f; }); root.querySelectorAll('.rep-w').forEach(x => { x.hidden = !(f === 'w' || f === 'w2'); }); };
    on('ev-skip', async (btn) => { const a = S.absences.find(x => num(x.Id) === num(btn.dataset.id) && !x._occ), r = repOf(a); if (!r) return;
      r.x = [...new Set((r.x || []).filter(d => d >= shiftDay(todayStr(), -62)).concat([btn.dataset.day]))].slice(-40); await spUpdate(L.absences, a.Id, { Repeat: JSON.stringify(r) });
      S.modal = null; S.acctD = null; await loadAll(); toast(`Skipped ${fmtDay(btn.dataset.day)}. The rest stay.`); });
    // Comp days (Calendar card and its window)
    root.querySelectorAll('[data-cpwho]').forEach(b => b.onclick = () => { S.modal = { type: 'comp', mid: num(b.dataset.cpwho) }; render(); });
    root.querySelectorAll('[data-cpuse]').forEach(b => b.onclick = () => { S.modal = { type: 'ev', kind: COMP, allDay: true, who: num(b.dataset.cpuse), day: S.calDay && S.calDay > todayStr() ? S.calDay : todayStr() }; render(); });
    on('cp-save', async () => {
      const m = S.members.find(x => num(x.Id) === num($('cp-who').value)), days = Math.round(num($('cp-days').value) * 2) / 2, on0 = $('cp-on').value, by = $('cp-by').value;
      if (!m || !cpCan(m)) return toast('Pick someone under you');
      if (!(days > 0) || days > 30) return toast('Days goes from 0.5 to 30');
      if (!on0) return toast('Pick the day it was earned');
      if (by && by < on0) return toast('Use by is before the day it was earned');
      await spCreate(L.comp, { Title: `${m.Title}: ${cpDays(days)} comp`.slice(0, 250), MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), EarnedOn: on0, Days: days, Reason: $('cp-why').value.trim().slice(0, 150), UseBy: by, AddedBy: asWho() });
      S.modal = { type: 'comp', mid: num(m.Id) }; await loadAll(); toast(`Added ${cpDays(days)} for ${m.Title}`);
    });
    root.querySelectorAll('[data-cpdel]').forEach(b => b.onclick = () => run(async () => { const r = (S.comp || []).find(x => num(x.Id) === num(b.dataset.cpdel)); if (!r || !cpCan(cpMember(r.MemberId))) return;
      if (!confirm(`Remove ${cpDays(r.Days)} earned ${fmtDay(r.EarnedOn)} for ${r.MemberName}?`)) return;
      await spRecycle(L.comp, r.Id, 'Remove comp days'); S.comp = (S.comp || []).filter(x => num(x.Id) !== num(r.Id)); await loadAll(); toast('Removed'); }, b));
    on('ev-del', async (btn) => { await spRecycle(L.absences, num(btn.dataset.id), 'Remove from calendar'); S.modal = null; S.acctD = null; await loadAll(); toast('Removed'); });
    on('ev-ics', async (btn) => { const a = S.absences.find(x => num(x.Id) === num(btn.dataset.id)); download(`echelon-${a.Id}.ics`, icsFor([a]), 'text/calendar'); toast('Open the file to add it to Outlook'); });
    if ($('ics-titles')) $('ics-titles').onchange = () => { S.modal.titles = $('ics-titles').checked; };
    if ($('ics-file')) $('ics-file').onchange = () => { const f = $('ics-file').files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const mineIds = new Set(S.absences.filter(a => num(a.MemberId) === num(S.me.Id) && a.ExtId).map(a => a.ExtId));
        const found = parseIcs(rd.result, todayStr(), addDays(60)).map(x => Object.assign(x, { dup: mineIds.has(x.uid) }));
        S.modal.found = found; S.modal.titles = $('ics-titles').checked; render(); if (!found.length) toast('No events found in the next 60 days'); } catch (e) { toast('Could not read that file'); } };
      rd.readAsText(f); };
    on('ics-go', async () => {
      const list = (S.modal.found || []).filter(x => !x.dup), titles = !!S.modal.titles; let n = 0;
      for (const x of list) {
        const base = { Title: `Outlook: ${S.me.Title}`.slice(0, 250), MemberId: num(S.me.Id), MemberName: S.me.Title, Kind: !x.t1 && x.oof ? 'Leave' : 'Busy', StartDate: x.d, EndDate: x.end, StartTime: x.t1, EndTime: x.t2, Note: titles ? x.title.slice(0, 200) : '', AddedBy: asWho() };
        try { await spCreate(L.absences, Object.assign({ Source: 'Outlook', ExtId: x.uid.slice(0, 250) }, base)); } catch (e) { await spCreate(L.absences, base); }
        n++;
      }
      S.modal = null; await loadAll(); toast(`Added ${n} from Outlook`);
    });
    on('ics-out', async () => { const mine = S.absences.filter(a => num(a.MemberId) === num(S.me.Id) && endOf(a) >= todayStr() && startOf(a) <= addDays(90) && a.Source !== 'Outlook'); if (!mine.length) return toast('Nothing in the next 90 days to send'); download('echelon-calendar.ics', icsFor(mine), 'text/calendar'); toast(`Downloaded ${mine.length} entries`); });

    /* ----- Delegation ----- */
    const memById = (id) => S.members.find(x => num(x.Id) === num(id));
    const dueOk = (p, due) => !(p.DueDate && due && due > String(p.DueDate).slice(0, 10));
    // Sending a hand out: each line to each team supervisor or person, under parent task p.
    const handSend = async (p, o) => { const jobs = o.to.flatMap((m, i) => o.lines.map(title => ({ m, title: !o.typed && o.ch === 'teams' ? `${title}: ${o.tt[i]}`.slice(0, 250) : title }))); let n = 0;
      for (const j of jobs) { if (o.btn) o.btn.textContent = `Sending ${++n}/${jobs.length}...`; await makeChild(p, { m: j.m, title: j.title, due: o.due, details: withNote(p, o.note) }); }
      await logUpdate(p.Id, 'Delegated', `${asWho()} handed out ${o.lines.length === 1 ? `"${o.lines[0]}"` : `${o.lines.length} tasks`} to ${o.ch === 'teams' ? 'the supervisors of ' + o.to.length + ' teams' : o.to.length + ' people'}: ${[...new Set(o.to.map(m => m.Title))].join(', ')}`);
      return `Sent ${jobs.length} task${jobs.length === 1 ? '' : 's'} to ${o.to.length} ${o.ch === 'teams' ? (o.to.length === 1 ? 'team' : 'teams') : (o.to.length === 1 ? 'person' : 'people')}`; };
    const handTplSave = async (t) => { const uid = num(S.me.UnitId);
      await saveUnitCfg(uid, (cur) => { const l = (cur.handTpl || []).filter(x => !(x.name === t.name && num(x.by) === num(S.me.Id))); l.push(Object.assign({ id: Date.now().toString(36), by: num(S.me.Id) }, t)); return { handTpl: l.slice(-40) }; }); };
    // A saved hand-down that is due again: make my own task for it, then hand it out the same way.
    const handRun = async (t, btn) => { const uid = num(S.me.UnitId), due = dueDefault(num(t.dueIn) || 7);
      const p = await spCreate(L.tasks, Object.assign({ Title: t.name.slice(0, 250), Kind: 'Task', Lane: 'Admin', Priority: 'Normal', Status: 'Open', DueDate: due, OwnerMemberId: num(S.me.Id), OwnerName: S.me.Title, UnitId: uid, TeamName: S.me.TeamName || '', AssignedSeatId: 0, Effort: 1, CompletedAt: '', Details: t.note || '' }));
      let to = [], tt = []; const lines = t.lines && t.lines.length ? t.lines : [t.name];
      if (t.ch === 'teams') { (t.teams || []).forEach(id => { const ppl = S.members.filter(x => subtreeIds(id).includes(num(x.UnitId))).sort(byRank), m = unitLead(id) || ppl[0]; if (m) { to.push(m); tt.push(unitTitle(id)); } }); }
      else if (t.ch === 'all') to = everyoneBelow(); else to = (t.people || []).map(memById).filter(Boolean);
      if (!to.length) return toast('Nobody to send it to any more. Open the task and hand it out yourself.');
      return handSend(p, { ch: t.ch === 'all' ? 'each' : t.ch, lines, typed: !!(t.lines && t.lines.length), to, tt, due: prevWorkDay(uid, due), note: t.note || '', btn }); };
    root.querySelectorAll('[data-handrun]').forEach(b => b.onclick = () => run(async () => { const c = unitCfg(S.me.UnitId), l = (c.handTpl || []).slice(), t = l.find(x => x.id === b.dataset.handrun); if (!t) return;
      const skip = b.dataset.skip === '1', msg = skip ? 'Skipped this time' : await handRun(t, b); if (!msg) return;
      const nextAt = handNext(t.next && t.next > todayStr() ? t.next : todayStr(), t.every), lastAt = todayStr();
      await saveUnitCfg(num(S.me.UnitId), (cur) => ({ handTpl: (cur.handTpl || []).map(x => x.id === t.id ? Object.assign({}, x, { next: nextAt, last: lastAt }) : x) })); await loadAll(); toast(`${t.name}: ${msg}`); }, b));
    root.querySelectorAll('[data-handdel]').forEach(b => b.onclick = () => run(async () => { if (!confirm('Delete this saved hand-down?')) return;
      await saveUnitCfg(num(S.me.UnitId), (cur) => ({ handTpl: (cur.handTpl || []).filter(x => x.id !== b.dataset.handdel) })); await loadAll(); toast('Deleted'); }, b));
    const dlgTpl = $('dlg-use'); if (dlgTpl) dlgTpl.onchange = () => { const t = handTpls().find(x => x.id === dlgTpl.value); if (!t) return; S.modal.lines = t.lines && t.lines.length ? t.lines.slice() : [''];
      S.modal.choice = t.ch === 'all' ? 'all' : t.ch; S.modal.tplTeams = t.teams || null; S.modal.tplPeople = t.people || null; S.modal.tplName = t.name; S.modal.tplEvery = t.every || ''; render(); };
    // Hand out: the button says how many teams or people it goes to, so one press never surprises anyone.
    const dlgCount = () => { const b = $('dlg-go'); if (!b) return; const ch = (root.querySelector('[data-act=dlgChoice][aria-selected=true]') || {}).dataset || {};
      let n = 0, w = '';
      if (ch.c === 'teams') { n = root.querySelectorAll('.dlg-tk:checked').length; w = n === 1 ? 'team' : 'teams'; }
      else if (ch.c === 'each') { n = $('dlg-deep') && $('dlg-deep').checked ? everyoneBelow().length : root.querySelectorAll('.dlg-p:checked').length; w = n === 1 ? 'person' : 'people'; }
      b.textContent = w ? `Hand it out to ${n} ${w}` : 'Hand it out'; };
    root.querySelectorAll('.dlg-tk, .dlg-p, #dlg-deep').forEach(x => x.addEventListener('change', dlgCount)); dlgCount();
    if ($('dlg-pall')) $('dlg-pall').onclick = () => { root.querySelectorAll('.dlg-p').forEach(x => { x.checked = true; }); dlgCount(); };
    on('dlg-go', async (btn) => {
      const p = taskById(btn.dataset.id); if (!p) return;
      let ch = S.modal.choice || (teamsUnder().length ? 'teams' : 'each'); if (ch === 'steps') ch = 'teams'; if (ch === 'all') ch = 'each';
      const due = $('dlg-due').value || String(p.DueDate || '').slice(0, 10), note = $('dlg-note').value.trim();
      if (!dueOk(p, due)) return toast(`Due date can't be after yours (${fmtDay(p.DueDate)})`);
      let msg = '';
      if (ch === 'pass') {
        const m = memById($('dlg-who').value); if (!m) return toast('Pick someone');
        await passDown(p, m, note, due); S.modal = null; await loadAll(); return toast(`Passed to ${m.Title}`);
      }
      const typed = [...root.querySelectorAll('.dlg-line')].map(x => x.value.trim().slice(0, 250)).filter(Boolean), lines = typed.length ? typed : [p.Title];
      let to = [], tt = [];
      if (ch === 'each') { to = $('dlg-deep') && $('dlg-deep').checked ? everyoneBelow() : [...root.querySelectorAll('.dlg-p:checked')].map(i => memById(i.value)).filter(Boolean); if (!to.length) return toast('Pick at least one person'); }
      else { const rows = [...root.querySelectorAll('.dlg-t')].filter(r => r.querySelector('.dlg-tk').checked); if (!rows.length) return toast('Pick at least one team');
        to = rows.map(r => memById(r.querySelector('.dlg-tw').value)); if (to.some(m => !m)) return toast('A team you picked has nobody to send it to');
        tt = rows.map(r => r.querySelector('b').textContent); }
      msg = await handSend(p, { ch, lines, typed: typed.length > 0, to, tt, due, note, btn });
      // Saved for next time (and maybe on a repeat): kept in this lead's unit settings.
      const tn = ($('dlg-tpl') || {}).value; if (tn && tn.trim()) { const ev = ($('dlg-every') || {}).value || '';
        const tids = ch === 'teams' ? [...root.querySelectorAll('.dlg-t')].filter(r => r.querySelector('.dlg-tk').checked).map(r => num(r.dataset.uid)) : [];
        await handTplSave({ name: tn.trim().slice(0, 80), lines: typed, ch: ch === 'each' && $('dlg-deep') && $('dlg-deep').checked ? 'all' : ch, teams: tids, people: ch === 'each' ? to.map(m => num(m.Id)) : [], every: ev, next: ev ? handNext(todayStr(), ev) : '', dueIn: Math.max(1, daysTo(due) || 7), note }); msg += `. Saved as "${tn.trim()}"`; }
      S.modal = null; await loadAll(); toast(msg);
    });
    const dlaCount = () => { const c = $('dla-count'); if (c) { const n = root.querySelectorAll('.dla-row').length; c.textContent = `${n} task${n === 1 ? '' : 's'} will be created`; } };
    const dlaAdd = (kind) => {
      const t = S.modal && taskById(S.modal.id), body = $('dla-rows'); if (!t || !body) return;
      let rows = [];
      if (kind === 'tier') rows = nextTier().map(x => ({ who: x.m.Id }));
      if (kind === 'teams') rows = teamsUnder().map(k => { const l = unitLead(k.Id) || S.members.find(x => num(x.UnitId) === num(k.Id)); return l ? { who: l.Id, title: `${t.Title} (${k.Title})` } : null; }).filter(Boolean);
      if (kind === 'all') rows = everyoneBelow().map(m => ({ who: m.Id }));
      if (kind === 'blank') rows = [{ who: (nextTier()[0] || { m: S.me }).m.Id }];
      if (kind === 'clear') body.innerHTML = '';
      body.insertAdjacentHTML('beforeend', rows.map(o => dlaRow(t, o)).join(''));
      root.querySelectorAll('.dla-x').forEach(x => x.onclick = () => { x.closest('tr').remove(); dlaCount(); });
      dlaCount();
    };
    root.querySelectorAll('[data-dla]').forEach(b => b.onclick = () => dlaAdd(b.dataset.dla));
    if ($('dla-rows') && !S.modal.seeded) { S.modal.seeded = true; dlaAdd(teamsUnder().length ? 'teams' : 'tier'); }
    on('dla-go', async (btn) => {
      const p = taskById(btn.dataset.id); if (!p) return;
      const note = $('dla-note').value.trim();
      const rows = [...root.querySelectorAll('.dla-row')].map(r => ({ title: r.querySelector('.dla-t').value.trim(), m: memById(r.querySelector('.dla-w').value) || (num(r.querySelector('.dla-w').value) === num(S.me.Id) ? S.me : null), eff: num(r.querySelector('.dla-e').value), prio: r.querySelector('.dla-p').value, due: r.querySelector('.dla-u').value, rn: r.querySelector('.dla-d').value.trim() }));
      if (!rows.length) return toast('Add at least one row');
      if (rows.some(r => !r.title || !r.m)) return toast('Every row needs a task and a person');
      const late = rows.find(r => !dueOk(p, r.due)); if (late) return toast(`"${late.title}" can't be due after ${fmtDay(p.DueDate)}`);
      if ($('dla-pass').checked && rows.length === 1) {
        const r = rows[0]; await passDown(p, r.m, [note, r.rn].filter(Boolean).join(' '), r.due);
        S.modal = null; await loadAll(); return toast(`Passed to ${r.m.Title}`);
      }
      let n = 0;
      for (const r of rows) { btn.textContent = `Creating ${++n}/${rows.length}...`; await makeChild(p, { m: r.m, title: r.title, eff: r.eff, prio: r.prio, due: r.due, details: withNote(p, [note, r.rn].filter(Boolean).join('\n')) }); }
      await logUpdate(p.Id, 'Delegated', `${asWho()} handed out ${rows.length}: ${rows.map(r => `"${r.title}" to ${r.m.Title}`).join('; ')}`);
      S.modal = null; await loadAll(); toast(`Delegated ${rows.length} task${rows.length > 1 ? 's' : ''}`);
    });

    /* ----- Priorities ----- */
    // Shop priorities
    const spSave = async (uid, list) => { list = list.slice(0, 12); if (uid) await saveUnitCfg(uid, { prios: list }); else await saveShared({ prios: list }); S._pti = null; await loadAll(); };
    const spCur = () => { const uid = num(($('sp-for') || {}).value); return { uid, list: (uid ? (unitCfg(uid).prios || []) : wcPrios()).slice() }; };
    if ($('sp-for')) $('sp-for').onchange = () => { S.spFor = num($('sp-for').value); render(); };
    on('sp-add', async () => { const t = $('sp-t').value.trim().slice(0, 120); if (!t) return toast('Name the priority'); const { uid, list } = spCur();
      const p = { id: Date.now().toString(36), t, why: $('sp-why').value.trim().slice(0, 200), until: $('sp-until').value || '', tasks: num($('sp-task').value) ? [num($('sp-task').value)] : [], by: S.me.Title, at: todayStr() };
      await spSave(uid, list.filter(x => !x.until || String(x.until).slice(0, 10) >= shiftDay(todayStr(), -30)).concat([p])); toast('Priority added'); });
    root.querySelectorAll('[data-spdel]').forEach(b => b.onclick = () => run(async () => { const { uid, list } = spCur(); list.splice(num(b.dataset.spdel), 1); await spSave(uid, list); toast('Removed'); }, b));
    root.querySelectorAll('[data-spmove]').forEach(b => b.onclick = () => run(async () => { const { uid, list } = spCur(), i = num(b.dataset.spmove); if (i < 1) return; [list[i - 1], list[i]] = [list[i], list[i - 1]]; await spSave(uid, list); }, b));
    root.querySelectorAll('.sp-link').forEach(s => s.onchange = () => run(async () => { if (!num(s.value)) return; const { uid, list } = spCur(), p = Object.assign({}, list[num(s.dataset.i)]); p.tasks = [...new Set((p.tasks || []).concat([num(s.value)]))].slice(0, 10); list[num(s.dataset.i)] = p; await spSave(uid, list); toast('Linked'); }));
    root.querySelectorAll('[data-spunlink]').forEach(b => b.onclick = () => run(async () => { const { uid, list } = spCur(), p = Object.assign({}, list[num(b.dataset.spunlink)]); p.tasks = (p.tasks || []).filter(x => num(x) !== num(b.dataset.id)); list[num(b.dataset.spunlink)] = p; await spSave(uid, list); }, b));
    if ($('pr-scope')) $('pr-scope').onchange = () => { S.prioScope = $('pr-scope').value; S.prioOrder = null; render(); };
    root.querySelectorAll('[data-pmove]').forEach(b => b.onclick = () => {
      const ids = S.prioOrder.ids, id = num(b.dataset.id), i = ids.indexOf(id), mv = b.dataset.pmove;
      if (mv === 'in') ids.push(id);
      else if (mv === 'out') ids.splice(i, 1);
      else if (mv === 'up' && i > 0) { ids.splice(i, 1); ids.splice(i - 1, 0, id); }
      else if (mv === 'down' && i < ids.length - 1) { ids.splice(i, 1); ids.splice(i + 1, 0, id); }
      S.prioOrder.dirty = true; render();
    });
    on('pr-save', async () => {
      const ids = S.prioOrder.ids, jobs = [];
      prioScopeTasks(S.prioOrder.scope).forEach(t => { const want = ids.indexOf(num(t.Id)) + 1; if (want !== num(t.PriorityRank)) jobs.push([t, want]); });
      await pool(jobs, async ([t, r]) => { await spUpdate(L.tasks, t.Id, { PriorityRank: r || null, RankedBy: r ? asWho() : '' }); await logUpdate(t.Id, 'Priority', r ? `Set to #${r} by ${asWho()}` : `Priority cleared by ${asWho()}`); }, 3);
      S.prioOrder = null; await loadAll(); toast(`Priorities saved (${jobs.length} changed)`);
    });

    /* ----- Team dashboard ----- */
    if ($('tm-unit')) $('tm-unit').onchange = () => { S.dashUnit = num($('tm-unit').value); S.dashEdit = false; render(); };
    if ($('tm-edit')) $('tm-edit').onclick = () => { S.dashEdit = !S.dashEdit; render(); };
    const unitBlocks = () => (S.dash || []).filter(b => num(b.UnitId) === num(S.dashUnit)).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || num(a.Id) - num(b.Id));
    root.querySelectorAll('[data-bmove]').forEach(btn => btn.onclick = () => run(async () => {
      const list = unitBlocks(), i = list.findIndex(b => num(b.Id) === num(btn.dataset.id)), j = btn.dataset.bmove === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      await pool(list.map((b, k) => [b, k + 1]).filter(([b, k]) => num(b.SortOrder) !== k), ([b, k]) => spUpdate(L.dash, b.Id, { SortOrder: k }), 3);
      await loadAll();
    }, btn));
    root.querySelectorAll('[data-bdel]').forEach(btn => btn.onclick = () => {
      if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.classList.add('pri'); btn.textContent = 'Click again'; return; }
      run(async () => { await spRecycle(L.dash, num(btn.dataset.bdel), 'Delete block'); await loadAll(); toast('Block deleted'); }, btn);
    });
    root.querySelectorAll('[data-litem]').forEach(cb => cb.onchange = () => run(async () => {
      const [bid, idx] = cb.dataset.litem.split(':').map(num), b = (S.dash || []).find(x => num(x.Id) === bid), d = bodyOf(b);
      if (!d.items || !d.items[idx]) return; d.items[idx].done = cb.checked;
      await spUpdate(L.dash, bid, { Body: JSON.stringify(d), UpdatedBy: asWho() }); await loadAll();
    }));
    if ($('bk-file')) $('bk-file').onchange = async () => {
      const f = $('bk-file').files[0]; if (!f) return;
      try { const url = await shrinkImage(f); $('bk-data').value = url; if ($('bk-thumb')) $('bk-thumb').innerHTML = `<img src="${url}" alt="" style="max-width:220px;border-radius:8px" />`;  if (typeof bkPreview === 'function') try { bkPreview(); } catch (e) {} }
      catch (e) { toast(e.message); }
    };
    // Reads the widget form. Returns { d, rec } or { err }.
    const bkCollect = (kind) => {
      const v = (k) => ($(k) ? $(k).value : '');
      const d = { title: v('bk-title').trim() };
      if (kind === 'note' || kind === 'objective' || kind === 'deadline' || kind === 'reward') d.text = v('bk-text');
      if (kind === 'list') d.items = [...root.querySelectorAll('#re-rows .red')].map(r => ({ t: r.querySelector('.re-t').value.trim(), done: r.querySelector('.re-done').checked })).filter(x => x.t);
      if (kind === 'links') d.links = [...root.querySelectorAll('#re-rows .red')].map(r => ({ label: r.querySelector('.re-l').value.trim(), url: r.querySelector('.re-u').value.trim() })).filter(x => x.url).map(x => ({ label: x.label || x.url, url: x.url }));
      if (kind === 'image') { d.src = v('bk-data') || v('bk-src').trim(); d.caption = v('bk-cap'); }
      const picked = (id) => [...root.querySelectorAll('#' + id + ' input:checked')].map(x => num(x.value));
      if (kind === 'objective') { d.taskIds = picked('bk-task'); d.taskId = d.taskIds[0] || 0; d.pct = Math.max(0, Math.min(100, num(v('bk-pct')))); }
      else if ($('bk-link')) { d.taskIds = picked('bk-link'); d.taskId = d.taskIds[0] || 0; }
      if ($('bk-cl')) d.checklistId = num($('bk-cl').value);
      if ($('bk-must')) d.must = !!$('bk-must').checked;
      if (kind === 'reward') { d.criteria = v('bk-crit'); d.goal = Math.max(1, num(v('bk-goal'))); d.progress = Math.max(0, num(v('bk-prog'))); d.auto = !$('bk-auto') || $('bk-auto').checked; }
      if (kind === 'html') { d.html = v('bk-html'); d.height = num(v('bk-h')) || 240; }
      const rec = { Title: (d.title || WNAME[kind] || 'Widget').slice(0, 250), Kind: kind, Body: JSON.stringify(d), Width: v('bk-w') || 'half', Color: v('bk-c'), Pinned: !!($('bk-pin') && $('bk-pin').checked), DueDate: v('bk-due'), UpdatedBy: asWho() };
      return { d, rec };
    };
    const bkPreview = () => { const box = $('bk-prev'), sv = $('bk-save'); if (!box || !sv) return; const { rec } = bkCollect(sv.dataset.kind); box.innerHTML = widgetHtml(Object.assign({ Id: 0, UnitId: num(S.dashUnit) }, rec), {}); };
    if ($('bk-prev')) {
      const form = root.querySelector('.bk-form');
      form.addEventListener('input', bkPreview); form.addEventListener('change', bkPreview);
      root.querySelectorAll('[data-bksz]').forEach(b => b.onclick = () => { $('bk-w').value = b.dataset.bksz; root.querySelectorAll('[data-bksz]').forEach(x => x.setAttribute('aria-selected', x === b)); bkPreview(); });
      root.querySelectorAll('[data-bkc]').forEach(b => b.onclick = () => { $('bk-c').value = b.dataset.bkc; root.querySelectorAll('[data-bkc]').forEach(x => x.classList.toggle('on', x === b)); bkPreview(); });
      const wireRows = () => root.querySelectorAll('#re-rows .re-x').forEach(x => x.onclick = () => { const rows = root.querySelectorAll('#re-rows .red'); if (rows.length > 1) x.closest('.red').remove(); else x.closest('.red').querySelectorAll('input').forEach(i => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; }); bkPreview(); });
      if ($('re-add')) $('re-add').onclick = () => { $('re-rows').insertAdjacentHTML('beforeend', $('re-tpl').innerHTML); wireRows(); const ins = $('re-rows').querySelectorAll('.red:last-child input:not([type=checkbox])'); if (ins[0]) ins[0].focus(); };
      wireRows(); bkPreview();
    }
    root.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => { S.modal = { type: 'blk', tpl: num(b.dataset.tpl) }; render(); });
    on('bk-save', async (btn) => {
      const kind = btn.dataset.kind, id = num(btn.dataset.id), { d, rec } = bkCollect(kind);
      if (kind === 'links' && d.links.some(l => !safeUrl(l.url))) return toast('Links must start with https:// or mailto:');
      if (kind === 'image' && !safeImg(d.src)) return toast('Upload a picture or paste an https link to one');
      if (kind === 'deadline' && !rec.DueDate) return toast('Pick the date');
      if (rec.Body.length > 63000) return toast('That is too much for one widget. Split it up, or use a smaller picture.');
      if (id) await spUpdate(L.dash, id, rec);
      else await spCreate(L.dash, Object.assign(rec, { UnitId: num(S.dashUnit), SortOrder: unitBlocks().reduce((n, b) => Math.max(n, num(b.SortOrder)), 0) + 1 }));
      S.modal = null; await loadAll(); toast(id ? 'Saved' : 'Added to the board');
    });
    // Drag widgets to reorder while editing the board.
    root.querySelectorAll('.wgrid.editing .wdg[data-blk]').forEach(el => {
      el.draggable = true;
      el.ondragstart = (e) => { e.dataTransfer.setData('text/plain', el.dataset.blk); el.classList.add('dragging'); };
      el.ondragend = () => el.classList.remove('dragging');
      el.ondragover = (e) => { e.preventDefault(); el.classList.add('drop-on'); };
      el.ondragleave = () => el.classList.remove('drop-on');
      el.ondrop = (e) => { e.preventDefault(); el.classList.remove('drop-on'); const from = num(e.dataTransfer.getData('text/plain')), to = num(el.dataset.blk); if (!from || from === to) return;
        run(async () => { const list = unitBlocks(), i = list.findIndex(x => num(x.Id) === from), j = list.findIndex(x => num(x.Id) === to); if (i < 0 || j < 0) return; const [m] = list.splice(i, 1); list.splice(j, 0, m);
          await pool(list.map((x, k) => [x, k + 1]).filter(([x, k]) => num(x.SortOrder) !== k), ([x, k]) => spUpdate(L.dash, x.Id, { SortOrder: k }), 3); await loadAll(); }); };
    });

    /* ----- Profiles ----- */
    const noteRec = (o) => Object.assign({ Title: String(o.Field || o.Kind).slice(0, 250), AuthorName: asWho(), AuthorEmail: myEmail(), CreatedAt: new Date().toISOString(), MemberId: 0, UnitId: 0, Field: '', Value: '' }, o);
    on('pf-add', async () => {
      const name = $('pf-new').value.trim(), scope = num($('pf-scope').value), mid = num(S.modal.id);
      if (!name) return toast('Name the detail, e.g. Shirt size');
      await spCreate(L.notes, scope ? noteRec({ Kind: 'Field', UnitId: scope, Field: name }) : noteRec({ Kind: 'Value', MemberId: mid, Field: name }));
      await loadAll(); toast(`Added ${name}`);
    });
    on('pf-save', async (btn) => {
      const mid = num(btn.dataset.id); let n = 0;
      for (const inp of root.querySelectorAll('.pf-v')) {
        const vid = num(inp.dataset.vid), val = inp.value, cur = vid && myNotes().find(x => num(x.Id) === vid);
        if (cur && cur.Value !== val) { await spUpdate(L.notes, vid, { Value: val }); n++; }
        else if (!vid && val.trim()) { await spCreate(L.notes, noteRec({ Kind: 'Value', MemberId: mid, Field: inp.dataset.field, Value: val })); n++; }
      }
      await loadAll(); toast(n ? `Saved ${n} detail${n > 1 ? 's' : ''}` : 'No changes');
    });
    on('pf-note-add', async (btn) => {
      const v = $('pf-note').value.trim(); if (!v) return toast('Write the note first');
      await spCreate(L.notes, noteRec({ Kind: 'Note', MemberId: num(btn.dataset.id), Value: v }));
      await loadAll(); toast('Note added');
    });
    root.querySelectorAll('[data-pfdel]').forEach(btn => btn.onclick = () => {
      if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.classList.add('pri'); btn.textContent = 'Click again'; return; }
      run(async () => { await spRecycle(L.notes, num(btn.dataset.pfdel), 'Delete note'); await loadAll(); toast('Note deleted'); }, btn);
    });

    // Break down window
    // Enter in a subtask box goes to the next row (a title is one line, even in the two-line box).
    const bdKeys = () => root.querySelectorAll('.bd-t').forEach(inp => { inp.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const nx = inp.closest('.bd-row').nextElementSibling; if (nx) nx.querySelector('.bd-t').focus(); else if ($('bd-more')) { $('bd-more').click(); const l = root.querySelectorAll('.bd-t'); l[l.length - 1].focus(); } }; });
    const bdWire = () => { bdKeys(); root.querySelectorAll('.bd-t').forEach(inp => inp.onpaste = (e) => {
      const lines = (e.clipboardData || window.clipboardData).getData('text').split(/\r?\n/).map(x => x.replace(/^\s*([-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
      if (lines.length < 2) return;
      e.preventDefault();
      const t = taskById(S.modal.id), body = $('bd-rows');
      let row = inp.closest('tr');
      lines.forEach((l, i) => {
        if (i) { const nx = row.nextElementSibling; if (nx && !nx.querySelector('.bd-t').value) row = nx; else { row.insertAdjacentHTML('afterend', bdRow(t)); row = row.nextElementSibling; } }
        row.querySelector('.bd-t').value = l;
      });
      bdWire();
    }); };
    bdWire();
    if ($('bd-more')) $('bd-more').onclick = () => { const t = taskById(S.modal.id); $('bd-rows').insertAdjacentHTML('beforeend', bdRow(t)); bdWire(); };
    on('bd-go', async (btn) => {
      const p = taskById(btn.dataset.id); if (!p) return;
      const rows = [...root.querySelectorAll('.bd-row')].map(r => ({ title: r.querySelector('.bd-t').value.replace(/\s+/g, ' ').trim(), m: S.members.find(x => num(x.Id) === num(r.querySelector('.bd-o').value)), eff: num(r.querySelector('.bd-e').value) || 2, due: r.querySelector('.bd-d').value || String(p.DueDate || '').slice(0, 10) })).filter(r => r.title);
      if (!rows.length) return toast('Type at least one subtask');
      if (rows.some(r => !r.m)) return toast('Pick who does each subtask');
      const late = rows.find(r => p.DueDate && r.due > String(p.DueDate).slice(0, 10)); if (late) return toast(`"${late.title}" can't be due after ${fmtDay(p.DueDate)}`);
      let n = 0;
      for (const r of rows) {
        btn.textContent = `Creating ${++n}/${rows.length}...`;
        const st = await spCreate(L.tasks, { Title: r.title, Kind: 'Task', Lane: p.Lane, Priority: p.Priority, Status: 'Open', DueDate: r.due, Effort: r.eff, ParentTaskId: num(p.Id), OwnerMemberId: num(r.m.Id), OwnerName: r.m.Title, UnitId: num(r.m.UnitId), TeamName: r.m.TeamName || '', Details: '', IsCUI: !!p.IsCUI, CompletedAt: '' });
        if (st && st.Id) await logUpdate(st.Id, 'Created', `by ${asWho()}, subtask of ${p.Title}`);
      }
      await logUpdate(p.Id, 'Broken down', rows.map(r => `"${r.title}" for ${r.m.Title}`).join('; '));
      S.modal = null; await loadAll(); toast(`Created ${rows.length} subtask${rows.length > 1 ? 's' : ''}`);
    });

    on('md-answer', async (btn) => {
      const ans = $('md-ans').value.trim(); if (!ans) return;
      await logStrict(num(btn.dataset.id), 'Answer', ans); // the answer first: if it fails, the question stays open
      await spUpdate(L.tasks, num(btn.dataset.id), { Status: 'Done', CompletedAt: new Date().toISOString() });
      S.modal = null; toast('Answer sent'); await loadAll();
    });

    on('mk-save', async (btn) => {
      const st = (root.querySelector('input[name="mk-st"]:checked') || {}).value || 'Open';
      await spUpdate(L.marks, num(btn.dataset.id), { Status: st, Note: $('mk-note').value.trim() });
      S.modal = null; toast('Saved'); await loadAll();
    });
  };

  // Counts who uses Echelon (Admin, Usage). One small write per person per day.
  const markSeen = async () => { const me = S.realMe; if (!me || me._boot || !hasCol(S.allMembers, 'LastSeen') || me.LastSeen === todayStr()) return; try { await spUpdate(L.members, me.Id, { LastSeen: todayStr() }); me.LastSeen = todayStr(); } catch (e) {} };
  loadAll().then(() => { markSeen(); accAuto(); guideCheck(); });
  // Recalls reach people without a reload: check every minute, and whenever the tab comes back into view.
  setInterval(rcPoll, 60000); setInterval(bgRefresh, 120000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { rcPoll(); bgRefresh(); } });
})();
