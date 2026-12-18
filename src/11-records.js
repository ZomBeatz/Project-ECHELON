  /* ===== Records (Team > Records): accounts each person holds, feedback sessions done, additional duties =====
     Supervisors (anyone over the person) and admins add and change them. People see their own on My log, read only. */
  const ACC_ST = ['Active', 'Pending', 'Expired', 'Not needed'], PERF_K = ['Initial', 'Midterm', 'Final', 'Objectives set', 'Other'];
  const ACC_DEF = ['NIPR', 'SIPR', 'Admin (elevated)', 'BUEM'];
  const accTypes = (uid) => { const v = cfgUp(uid, 'accounts'); return Array.isArray(v) && v.length ? v : ACC_DEF; };
  const recOn = (k) => !S.missingLists.has(L[k]);
  const canRec = (m) => canProfile(m);
  const daysTo = (d) => d ? Math.round((new Date(String(d).slice(0, 10) + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5) : null;
  const accOf = (mid, a) => (S.accts || []).filter(x => num(x.MemberId) === num(mid) && x.Account === a).sort((p, q) => num(q.Id) - num(p.Id))[0];
  const accChip = (r) => {
    if (!r || !r.Status) return '<span class="muted">Not set</span>';
    const d = daysTo(r.Expires), exp = r.Expires ? ` ${fmtDay(String(r.Expires).slice(0, 10))}` : '';
    if (r.Status === 'Active' && d !== null && d < 0) return `<span class="chip t-red">Expired${exp}</span>`;
    if (r.Status === 'Active' && d !== null && d <= 30) return `<span class="chip t-amb">Active, ends${exp}</span>`;
    return `<span class="chip ${{ Active: 't-grn', Pending: 't-amb', Expired: 't-red' }[r.Status] || ''}">${esc(r.Status)}${r.Status === 'Active' && exp ? `, ends${exp}` : ''}</span>`;
  };
  const accBad = (r) => !!r && (r.Status === 'Expired' || r.Status === 'Pending' || (r.Status === 'Active' && daysTo(r.Expires) !== null && daysTo(r.Expires) <= 30));
  const perfOf = (mid) => (S.perf || []).filter(x => num(x.MemberId) === num(mid)).sort((a, b) => String(b.DoneOn).localeCompare(String(a.DoneOn)));
  const dutiesOf = (mid) => (S.duties || []).filter(x => num(x.MemberId) === num(mid)).sort((a, b) => String(a.EndDate || '9').localeCompare(String(b.EndDate || '9')));
  const dutyChip = (x) => { const d = daysTo(x.EndDate); return d === null ? '<span class="muted">No end date</span>' : d < 0 ? `<span class="chip t-red">Ended ${esc(fmtDay(String(x.EndDate).slice(0, 10)))}</span>` : d <= 30 ? `<span class="chip t-amb">Ends ${esc(fmtDay(String(x.EndDate).slice(0, 10)))}</span>` : `<span class="chip">Ends ${esc(fmtDay(String(x.EndDate).slice(0, 10)))}</span>`; };

  const renderRecords = () => {
    const scopes = scopeOpts(), sc = scopes.some(x => num(x.u.Id) === num(S.recScope)) ? num(S.recScope) : num((scopes[0] || { u: {} }).u.Id);
    const tab = S.recTab || 'accounts', need = { accounts: 'accts', perf: 'perf', duties: 'duties' }[tab];
    const ids = new Set(subtreeIds(sc)), ppl = S.members.filter(m => ids.has(num(m.UnitId)) && (canRec(m) || num(m.Id) === num(S.me.Id))).sort(byRank);
    const head = `<div class="ch"><div><h2 style="font-size:21px">Records</h2><div class="muted">Accounts, feedback sessions and additional duties for the people under you. Only supervisors over a person and admins change them; people see their own on My log.</div></div>
      <div class="row"><select id="rec-scope" class="sel" style="width:auto" aria-label="Whose records">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === sc ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select>
      <div class="seg">${[['accounts', 'Accounts'], ['perf', 'Feedback'], ['duties', 'Additional duties']].map(([k, l]) => `<button type="button" data-rtab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div></div></div>`;
    if (!recOn(need)) return head + `<div class="card"><div class="focus" style="font-size:13px">The ${esc(L[need])} list is not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add it with the list checker.'}</div></div>`;
    if (!ppl.length) return head + '<div class="card muted">Nobody here.</div>';
    const nm = (m) => `<td><b>${esc(m.Title)}</b><div class="muted" style="font-size:12px">${esc(unitTitle(m.UnitId))}</div></td>`;
    if (tab === 'accounts') {
      const types = accTypes(sc), bad = ppl.reduce((n, m) => n + types.filter(a => accBad(accOf(m.Id, a))).length, 0);
      return head + `<div class="card"><div class="ch"><h3>Accounts</h3><span class="muted">${bad ? `<span class="chip t-amb">${bad} need attention</span> ` : ''}Click a cell to change it. Which accounts a team tracks is in Team settings.</span></div>
        <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th>${types.map(a => `<th>${esc(a)}</th>`).join('')}</tr></thead><tbody>
        ${ppl.map(m => `<tr>${nm(m)}${types.map(a => `<td>${canRec(m) ? `<button type="button" class="lnk" data-recacc="${m.Id}" data-acc="${esc(a)}">${accChip(accOf(m.Id, a))}</button>` : accChip(accOf(m.Id, a))}</td>`).join('')}</tr>`).join('')}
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
    if (md.type === 'recAcc') { const r = accOf(m.Id, md.acc) || {};
      return shell(`${m.Title}: ${md.acc}`, `<div class="fg"><div class="f"><label for="ra-st">Status</label><select id="ra-st" class="sel">${['', ...ACC_ST].map(s => `<option value="${s}" ${s === (r.Status || '') ? 'selected' : ''}>${s || 'Not set'}</option>`).join('')}</select></div>
        <div class="f"><label for="ra-exp">Ends or renews on</label><input id="ra-exp" type="date" class="inp" value="${esc(String(r.Expires || '').slice(0, 10))}" /></div></div>
        <div class="f"><label for="ra-note">Note (no passwords or PII)</label><input id="ra-note" class="inp" maxlength="200" value="${esc(r.Note || '')}" placeholder="e.g. waiting on 2875, ticket number" /></div>
        <div class="row"><button type="button" class="btn pri" id="ra-save">Save</button>${r.UpdatedBy ? `<span class="muted">Last changed by ${esc(r.UpdatedBy)}</span>` : ''}</div>`); }
    if (md.type === 'recPerf') { const h = perfOf(m.Id);
      return shell(`${m.Title}: feedback`, `<div class="fg"><div class="f"><label for="rp-kind">Type</label><select id="rp-kind" class="sel">${PERF_K.map(k => `<option>${k}</option>`).join('')}</select></div>
        <div class="f"><label for="rp-date">Done on</label><input id="rp-date" type="date" class="inp" value="${todayStr()}" max="${todayStr()}" /></div></div>
        <div class="row"><button type="button" class="btn pri" id="rp-save">Add</button></div>
        <h4>Done so far</h4>${h.map(x => `<div class="row"><span class="grow">${esc(x.Kind)}, ${esc(fmtDay(String(x.DoneOn).slice(0, 10)))} <span class="muted">${esc(x.RecordedBy || '')}</span></span><button type="button" class="lnk" data-rpdel="${x.Id}">Remove</button></div>`).join('') || '<div class="muted">None yet.</div>'}`); }
    const x = (S.duties || []).find(d => num(d.Id) === num(md.id)) || {};
    return shell(`${m.Title}: ${x.Id ? 'additional duty' : 'add an additional duty'}`, `<div class="f"><label for="rd-duty">Duty</label><input id="rd-duty" class="inp" maxlength="120" value="${esc(x.Duty || '')}" placeholder="e.g. Unit Deployment Manager" /></div>
      <div class="fg"><div class="f"><label for="rd-start">Started</label><input id="rd-start" type="date" class="inp" value="${esc(String(x.StartDate || '').slice(0, 10))}" /></div>
      <div class="f"><label for="rd-end">Expected end</label><input id="rd-end" type="date" class="inp" value="${esc(String(x.EndDate || '').slice(0, 10))}" /></div></div>
      <label class="row"><input type="checkbox" id="rd-letter" ${yes(x.Letter) ? 'checked' : ''} /> Appointment letter on file</label>
      <div class="row"><button type="button" class="btn pri" id="rd-save" data-id="${x.Id || 0}">Save</button>${x.Id ? `<button type="button" class="btn" id="rd-del" data-id="${x.Id}">Remove</button>` : ''}</div>`);
  };

  // Your own records, read only, on My log.
  const myRecordsCard = () => {
    const me = S.me; if (!me || !num(me.Id)) return '';
    const acc = recOn('accts') ? accTypes(me.UnitId).map(a => [a, accOf(me.Id, a)]).filter(([, r]) => r) : [], pf = recOn('perf') ? perfOf(me.Id) : [], du = recOn('duties') ? dutiesOf(me.Id) : [];
    if (!acc.length && !pf.length && !du.length) return '';
    return `<div class="card" id="my-rec"><h3>Your records</h3><div class="muted">Kept by your supervisor. Ask them if something is wrong.</div>
      ${acc.length ? `<div class="row">${acc.map(([a, r]) => `<span>${esc(a)}: ${accChip(r)}</span>`).join(' ')}</div>` : ''}
      ${pf.length ? `<div><b>Feedback:</b> ${pf.map(x => `${esc(x.Kind)} ${esc(fmtDay(String(x.DoneOn).slice(0, 10)))}`).join(', ')}</div>` : ''}
      ${du.length ? `<div><b>Additional duties:</b> ${du.map(x => `${esc(x.Duty)} ${dutyChip(x)}`).join(' ')}</div>` : ''}</div>`;
  };
