  /* ===================== Update my team's info (Team > People > Records or Manpower) =====================
     A lead refreshes dates and records for the people under them from a roster or tracker, through GenAI.
     The prompt names only the people in the lead's area, so GenAI drops everyone else. It does not send Echelon's own values:
     GenAI only reads the product, and Echelon compares. Nothing is added, moved, cleared or deleted, and nothing saves until the
     lead ticks the changes and presses Save. Each save reads the item fresh first, and Undo puts the whole batch back for 24 hours. */
  const TU_KINDS = [['info', 'Personnel dates and codes'], ['accounts', 'Accounts'], ['duties', 'Additional duties'], ['feedback', 'Feedback dates'], ['training', 'Upgrade training']];
  const TU_UNDO = 'ech-tu-undo';
  const tuCanRun = () => teamPanel() && scopeOpts().length > 0;
  const tuPool = (uid) => { const ids = new Set(subtreeIds(uid)); return S.members.filter(m => ids.has(num(m.UnitId)) && canRec(m)).sort(byRank); };
  const tuWhat = () => Object.assign({ info: true, accounts: true, duties: true, feedback: true, training: true }, (S.tu && S.tu.what) || {});
  const tuKindOn = (k) => k === 'info' ? true : recOn({ accounts: 'accts', duties: 'duties', feedback: 'perf', training: 'training' }[k]);
  const tuPrompt = (uid, what) => {
    const B = IMPORT_PROMPT_BASE, cut = (a, b) => B.slice(B.indexOf(a), B.indexOf(b)).trim();
    const kinds = TU_KINDS.filter(([k]) => what[k] && tuKindOn(k)), names = tuPool(uid).map(m => `- ${m.Title}`).join('\n');
    let info = cut('PERSONNEL INFO', 'RECORDS ('); if (!canOrg()) info = info.split('\n').filter(l => !/"position"/.test(l)).join('\n');
    const rec = cut('RECORDS (', 'OUTPUT:').split('\n').filter(l => !/^- "(duties|accounts|feedback|training|other)"/.test(l) || what[{ duties: 'duties', accounts: 'accounts', feedback: 'feedback', training: 'training', other: '' }[(l.match(/^- "(\w+)"/) || [])[1]]]).join('\n');
    return `You are helping keep ECHELON, a tasking app for a US Air Force unit, up to date for one team: ${unitTitle(uid)} and the teams under it. I will give you a personnel product (an alpha roster, an account list, a training tracker, a feedback tracker or any other list of people). Turn what it shows about the people below into JSON. Never add people or details that are not in the product.

ONLY THESE PEOPLE (rank and last name as Echelon has them). Leave out everyone else in the product, even if they look related:
${names || '- (nobody)'}

ONLY FILL THESE PARTS: ${kinds.map(([, l]) => l.toLowerCase()).join(', ')}. Leave out the rest even if the product shows it.

${cut('PRIVACY RULES', 'TWO SHAPES')}

${what.info ? info + '\n\n' : ''}${kinds.some(([k]) => k !== 'info') ? rec + '\n\n' : ''}NAMES: write each name as "<Rank> <First> <Last>" when the product shows a first name, otherwise as it shows. If you are not sure a person in the product is one of the people above, add "check": true to them.

OUTPUT: only this JSON, no other text.
{ "echelon": 1, "scope": "${unitTitle(uid).replace(/"/g, '')}", "people": [ { "name": "SSgt Jane Doe", "deros": "2028-06-01", "accounts": [ { "account": "SIPR", "status": "Active", "lastLogin": "2026-12-18" } ] } ] }

Here is the product:
`; };
  // Every person in the answer, from a "people" list or from the "teams" shape the full import uses.
  const tuPeople = (text) => { const out = [];
    const walk = (t) => { if (!t || typeof t !== 'object') return; (Array.isArray(t.people) ? t.people : []).forEach(p => out.push(p));
      (Array.isArray(t.seats) ? t.seats : []).forEach(s => { if (s && s.holder) out.push(s.holder); }); (Array.isArray(t.teams) ? t.teams : []).forEach(walk); };
    jsonBlocks(text).forEach(b => { try { walk(JSON.parse(b)); } catch (e) { /* not JSON: skipped */ } }); return out; };
  // Match a name to one person: same last name, then same rank when that is not enough. Two or none matching = not sure.
  const tuMatch = (name, pool) => { const ln = lastName(name).toLowerCase(), rk = rankOf(name); if (!ln) return null;
    let hit = pool.filter(m => lastName(m.Title).toLowerCase() === ln); if (hit.length > 1 && rk) hit = hit.filter(m => rankOf(m.Title) === rk);
    if (hit.length > 1) { const full = String(name).toLowerCase().replace(/\s+/g, ' ').trim(); const ex = hit.filter(m => full.endsWith(String(m.Title).toLowerCase().replace(/^\S+\s+/, ''))); if (ex.length === 1) hit = ex; }
    return hit.length === 1 ? hit[0] : null; };
  const tuDay = (v) => String(v || '').slice(0, 10);
  const tuFmt = (v) => /^\d{4}-\d{2}-\d{2}$/.test(tuDay(v)) ? parseDay(tuDay(v)).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : String(v || '');
  const tuAccTxt = (a) => !a ? 'none' : [a.Status || 'No status', a.Expires ? `ends ${tuFmt(a.Expires)}` : '', a.LastLogin ? `logged in ${tuFmt(a.LastLogin)}` : ''].filter(Boolean).join(', ');
  const tuDutyTxt = (d) => !d ? 'none' : [d.Duty, d.StartDate ? `since ${tuFmt(d.StartDate)}` : '', d.EndDate ? `until ${tuFmt(d.EndDate)}` : '', yes(d.Letter) ? 'letter on file' : ''].filter(Boolean).join(', ');
  const tuTrTxt = (t) => !t ? 'none' : [t.Level, t.Status, num(t.CDCTotal) ? `CDCs ${num(t.CDCDone)} of ${num(t.CDCTotal)}` : '', num(t.TasksTotal) ? `tasks ${num(t.TasksDone)} of ${num(t.TasksTotal)}` : '', t.CheckedOn ? `checked ${tuFmt(t.CheckedOn)}` : ''].filter(Boolean).join(', ');
  // The changes one answer would make: one row per changed value or record, each with Echelon's value and the product's.
  const tuPlan = (uid, text, what) => {
    const pool = tuPool(uid), poolIds = new Set(pool.map(m => num(m.Id))), rows = [], skipped = [], seen = new Map();
    tuPeople(text).forEach(p => { const name = impTxt(impKey(p, 'name', 'fullname'), 80); if (!name) return;
      const m = tuMatch(name, pool);
      if (!m) { const any = tuMatch(name, S.members); skipped.push({ name, why: any && num(any.Id) === num(S.me.Id) ? 'that is you; your own records are on My log' : any && !poolIds.has(num(any.Id)) ? `not in ${unitTitle(uid)}${unitLead(any.UnitId) ? `; ${unitLead(any.UnitId).Title} can update them` : ''}` : 'not found, or more than one person has that name' }); return; }
      const prev = seen.get(num(m.Id)); const info = impInfo(p), rec = impRec(p), unsure = !!impYes(impKey(p, 'check'));
      if (prev) { Object.assign(prev.info, info); impRecMerge(prev.rec, rec); prev.unsure = prev.unsure || unsure; } else seen.set(num(m.Id), { m, info, rec, unsure }); });
    const add = (o) => rows.push(Object.assign({ i: rows.length, tick: true, note: '' }, o));
    seen.forEach(({ m, info, rec, unsure }) => { const base = { m, unsure };
      const flag = (o) => { if (unsure) { o.tick = false; o.note = 'GenAI was not sure of this name'; } return o; };
      if (what.info) Object.keys(info).forEach(c => { if (c === 'PositionNum' && !canOrg()) return; if (!hasCol(S.allMembers, c) && S.allMembers.length) return;
        const was = (PFIELDS.find(f => f[0] === c) || [])[2] === 'd' ? tuDay(m[c]) : String(m[c] == null ? '' : m[c]).trim();
        if (was === info[c]) return; add(flag(Object.assign({}, base, { kind: 'info', col: c, label: pfLabel(c), now: was ? ((PFIELDS.find(f => f[0] === c) || [])[2] === 'd' ? tuFmt(was) : was) : 'none', next: (PFIELDS.find(f => f[0] === c) || [])[2] === 'd' ? tuFmt(info[c]) : info[c], val: info[c], was }))); });
      if (what.accounts && tuKindOn('accounts')) [...new Map(rec.accounts.map(a => [a.Account.toLowerCase(), a])).values()].forEach(a => {
        const cur = (S.accts || []).filter(x => num(x.MemberId) === num(m.Id) && String(x.Account || '').toLowerCase() === a.Account.toLowerCase()).sort((x, y) => num(y.Id) - num(x.Id))[0];
        const want = Object.assign({}, a); delete want.Account; if (!hasCol(S.accts || [], 'LastLogin') && (S.accts || []).length) delete want.LastLogin;
        const ch = cur ? impChanged(cur, want) : want; if (!Object.keys(ch).length) return;
        const o = flag(Object.assign({}, base, { kind: 'accounts', label: a.Account, now: tuAccTxt(cur), next: tuAccTxt(Object.assign({}, cur || {}, want)), cur, want, list: L.accts, ch }));
        // A last login older than the one Echelon has goes backwards: unticked unless the lead ticks it.
        if (cur && ch.LastLogin && cur.LastLogin && tuDay(ch.LastLogin) < tuDay(cur.LastLogin) && Object.keys(ch).length === 1) { o.tick = false; o.note = o.note || 'Older than what Echelon has'; }
        add(o); });
      if (what.duties && tuKindOn('duties')) [...new Map(rec.duties.map(d => [d.Duty.toLowerCase(), d])).values()].forEach(d => {
        const cur = dutiesOf(m.Id).find(x => String(x.Duty || '').toLowerCase() === d.Duty.toLowerCase()), want = Object.assign({}, d); delete want.Duty;
        const ch = cur ? impChanged(cur, want) : d; if (!Object.keys(ch).length) return;
        add(flag(Object.assign({}, base, { kind: 'duties', label: cur ? `Duty: ${d.Duty}` : 'Additional duty', now: tuDutyTxt(cur), next: tuDutyTxt(Object.assign({}, cur || {}, d)), cur, want: cur ? want : d, list: L.duties, ch }))); });
      if (what.feedback && tuKindOn('feedback')) rec.feedback.filter((f, i, l) => l.findIndex(x => x.Kind === f.Kind && x.DoneOn === f.DoneOn) === i).forEach(f => {
        const h = perfOf(m.Id); if (h.some(x => x.Kind === f.Kind && tuDay(x.DoneOn) === f.DoneOn)) return;
        const same = h.filter(x => x.Kind === f.Kind).map(x => tuDay(x.DoneOn)).sort().pop();
        const o = flag(Object.assign({}, base, { kind: 'feedback', label: `${f.Kind} feedback`, now: same ? tuFmt(same) : 'none', next: tuFmt(f.DoneOn), want: f, list: L.perf }));
        if (same && f.DoneOn < same) { o.tick = false; o.note = o.note || 'Older than what Echelon has'; } else if (same) o.note = o.note || `Adds a second ${f.Kind.toLowerCase()}`; add(o); });
      if (what.training && tuKindOn('training')) [...new Map(rec.training.map(t => [t.Level, t])).values()].forEach(t => {
        const cur = (S.training || []).filter(x => num(x.MemberId) === num(m.Id) && x.Level === t.Level).sort((x, y) => num(y.Id) - num(x.Id))[0];
        const ch = cur ? impChanged(cur, t) : t; if (cur) delete ch.Level; if (!Object.keys(ch).length) return;
        const o = flag(Object.assign({}, base, { kind: 'training', label: `${t.Level} training`, now: tuTrTxt(cur), next: tuTrTxt(Object.assign({}, cur || {}, t)), cur, want: t, list: L.training, ch }));
        if (cur && ch.CheckedOn && cur.CheckedOn && tuDay(ch.CheckedOn) < tuDay(cur.CheckedOn)) { o.tick = false; o.note = o.note || 'Older than what Echelon has'; } add(o); });
    });
    return { rows, skipped }; };
  // Save the ticked rows. Each write reads the item fresh; each one is recorded so Undo can put it back.
  const tuSave = async (btn) => { const T = S.tu; if (!T || !T.plan) return; const go = T.plan.rows.filter(r => r.tick && canRec(r.m)); if (!go.length) return toast('Tick at least one change');
    const undo = [], who = `${asWho()} (from a roster)`; let n = 0;
    const byM = new Map(); go.filter(r => r.kind === 'info').forEach(r => { const k = num(r.m.Id); if (!byM.has(k)) byM.set(k, { m: r.m, patch: {}, was: {} }); byM.get(k).patch[r.col] = r.val; byM.get(k).was[r.col] = r.was; });
    try {
      for (const { m, patch, was } of byM.values()) { if (btn) btn.textContent = `Saving ${++n} of ${go.length}...`; await saveMember(m.Id, patch); undo.push({ t: 'member', id: num(m.Id), was }); n += Object.keys(patch).length - 1; }
      for (const r of go.filter(x => x.kind !== 'info')) { if (btn) btn.textContent = `Saving ${++n} of ${go.length}...`;
        const base = { Title: `${r.m.Title}: ${r.label}`.slice(0, 250), MemberId: num(r.m.Id), MemberName: r.m.Title, UnitId: num(r.m.UnitId) };
        if (r.kind === 'feedback') { const it = await spCreate(r.list, Object.assign(base, r.want, { RecordedBy: who })); if (it && it.Id) undo.push({ t: 'new', list: r.list, id: it.Id }); continue; }
        if (!r.cur) { const extra = r.kind === 'accounts' ? { Account: r.label, Status: '', Expires: '', Note: '' } : r.kind === 'training' ? { Status: 'In training', CheckedOn: todayStr() } : { StartDate: '', EndDate: '', Letter: false };
          const it = await spCreate(r.list, Object.assign(base, extra, r.want, { UpdatedBy: who })); if (it && it.Id) undo.push({ t: 'new', list: r.list, id: it.Id }); continue; }
        let before = null;
        await spSaveFresh(r.list, r.cur.Id, (item) => { const ch = impChanged(item, r.want); if (r.kind === 'training') delete ch.Level; if (r.kind === 'duties') delete ch.Duty; if (!Object.keys(ch).length) return null;
          before = Object.fromEntries(Object.keys(ch).concat('UpdatedBy').map(k => [k, item[k] == null ? '' : item[k]])); return Object.assign(ch, { UpdatedBy: who }); });
        if (before) undo.push({ t: 'upd', list: r.list, id: num(r.cur.Id), was: before }); }
    } catch (e) { toast(`Saved ${undo.length} before an error: ${e.message}`); }
    try { localStorage.setItem(TU_UNDO, JSON.stringify({ at: Date.now(), by: S.me.Title, n: go.length, ops: undo })); } catch (e) {}
    S.tu = null; S.modal = null; await loadAll(); toast(`Saved ${go.length} change${go.length === 1 ? '' : 's'} from the roster`, () => tuUndo()); };
  const tuUndoRec = () => { try { const u = JSON.parse(localStorage.getItem(TU_UNDO) || 'null'); return u && Date.now() - u.at < 864e5 && (u.ops || []).length ? u : null; } catch (e) { return null; } };
  const tuUndo = async () => { const u = tuUndoRec(); if (!u) return toast('Nothing to undo');
    for (const op of u.ops.slice().reverse()) { try {
      if (op.t === 'member') await saveMember(op.id, op.was);
      else if (op.t === 'new') await spRecycle(op.list, op.id, 'Undo');
      else if (op.t === 'upd') await spSaveFresh(op.list, op.id, () => op.was); } catch (e) { /* keep going: put back what we can */ } }
    try { localStorage.removeItem(TU_UNDO); } catch (e) {}
    await loadAll(); toast(`Put back the ${u.n} change${u.n === 1 ? '' : 's'} from the roster`); };
  const tuButton = () => tuCanRun() ? `<button type="button" class="btn" data-act="tuOpen" title="Update dates and records for your people from a roster or tracker, through GenAI">Update from a roster</button>${tuUndoRec() ? '<button type="button" class="btn sm" id="tu-undo" title="Put back the last update from a roster (for 24 hours)">Undo last roster update</button>' : ''}` : '';
  const renderTeamUpd = () => {
    const scopes = scopeOpts(), T = S.tu = S.tu || {}, uid = scopes.some(x => num(x.u.Id) === num(T.uid)) ? num(T.uid) : num((scopes.find(x => num(x.u.Id) === num(S.recScope)) || scopes[0] || { u: {} }).u.Id);
    T.uid = uid; const what = tuWhat(), pool = tuPool(uid), P = T.plan;
    const rows = P ? P.rows : [], ticked = rows.filter(r => r.tick).length;
    return `<div class="veil" id="ech-veil"><div class="modal wide tu" role="dialog" aria-label="Update from a roster">
      <div class="ch"><h3>Update ${esc(unitTitle(uid))}'s info from a roster</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">You can update the ${pool.length} ${pool.length === 1 ? 'person' : 'people'} in ${esc(unitTitle(uid))} and the teams under it. Nothing is added, moved, cleared or deleted, and nothing saves until you press Save.</div>
      ${scopes.length > 1 ? `<div class="f"><label for="tu-unit">Team</label><select id="tu-unit" class="sel" style="width:auto">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === uid ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select></div>` : ''}
      <h4>1. Pick what to update</h4>
      <div class="row" style="flex-wrap:wrap;gap:6px 14px">${TU_KINDS.filter(([k]) => tuKindOn(k)).map(([k, l]) => `<label class="row" style="gap:5px;font-size:13px"><input type="checkbox" class="tu-what" value="${k}" ${what[k] ? 'checked' : ''} /> ${l}</label>`).join('')}</div>
      <h4>2. Get the JSON from GenAI</h4>
      <div class="row"><button type="button" class="btn pri" id="tu-copy">Copy the prompt</button><span class="muted" style="font-size:12.5px">Paste it into GenAI.mil with your product (an alpha roster, account list or training tracker). It names only your ${pool.length} people and asks for no phone numbers, addresses or other personal details.</span></div>
      <details><summary>Show the prompt</summary><textarea id="tu-prompt" readonly style="height:200px;font-family:ui-monospace,monospace;font-size:12px">${esc(tuPrompt(uid, what))}</textarea></details>
      ${tuAiHtml(uid, what, pool.length)}
      <h4>3. Paste GenAI's answer</h4>
      <textarea id="tu-json" style="height:120px;font-family:ui-monospace,monospace;font-size:12px" placeholder='{ "echelon": 1, "people": [ ... ] }' aria-label="GenAI's JSON answer">${esc(T.json || '')}</textarea>
      <div class="row"><button type="button" class="btn" id="tu-read">Preview changes</button>${P ? '<button type="button" class="btn sm" id="tu-clear">Start over</button>' : ''}</div>
      ${P ? `<h4>4. Check the changes (${rows.length})</h4>
        ${rows.length ? `<div class="scroll"><table class="tu-t"><thead><tr><th><input type="checkbox" id="tu-all" aria-label="Tick every change" ${ticked === rows.length ? 'checked' : ''} /></th><th>Person</th><th>What</th><th>Echelon now</th><th>From your product</th><th></th></tr></thead><tbody>
          ${rows.map(r => `<tr class="${r.tick ? '' : 'off'}"><td><input type="checkbox" data-tuo="${r.i}" ${r.tick ? 'checked' : ''} aria-label="Save ${esc(r.label)} for ${esc(r.m.Title)}" /></td><td>${esc(r.m.Title)}</td><td>${esc(r.label)}</td><td class="muted">${esc(r.now)}</td><td><b>${esc(r.next)}</b></td><td>${r.note ? `<span class="chip t-amb">${esc(r.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`
          : '<div class="muted">Nothing to change: Echelon already has everything this answer shows for your people.</div>'}
        ${P.skipped.length ? `<div class="focus" style="font-size:13px"><b>Skipped ${P.skipped.length}:</b> ${P.skipped.slice(0, 12).map(x => `${esc(x.name)} (${esc(x.why)})`).join('; ')}${P.skipped.length > 12 ? ` and ${P.skipped.length - 12} more` : ''}</div>` : ''}
        ${rows.length ? `<div class="row"><button type="button" class="btn pri" id="tu-save" ${ticked ? '' : 'disabled'}>Save ${ticked} change${ticked === 1 ? '' : 's'}</button><span class="muted" style="font-size:12.5px">Each saved record is marked as updated by you from a roster. Undo puts the whole batch back for 24 hours.</span></div>` : ''}` : ''}
    </div></div>`; };
