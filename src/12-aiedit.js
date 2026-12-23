  /* ===================== Ask AI changes: GenAI suggests, the person ticks and saves =====================
     Each task in the summary carries a key like [T123], and each person on a live recall a key like [M45].
     The AI may end its answer with a ```json block {"echelon_changes": [...]}. Echelon reads it, checks each change against
     what this person may change themselves, and shows a list to tick. Nothing saves until they press Save the ticked changes,
     and Undo puts task changes back. The AI never writes to a list itself, so the relay and the flow stay read only. */
  const AI_EDIT_SYS = `
You can also suggest changes. Do this only when the person asks you to change something. Write one or two plain sentences saying what you suggest, then end your answer with one block exactly like this:
\`\`\`json
{"echelon_changes": [{"task": "T123", "due": "2026-12-31", "priority": "High", "status": "In Progress", "title": "New title", "comment": "Text to add as a comment"}]}
\`\`\`
Rules: use only task keys from the summary. Put in only the fields that change. due is YYYY-MM-DD. status is one of Open, In Progress, Blocked, Done, Cancelled. priority is one of Urgent, High, Normal, Low. A Blocked status needs a comment saying what it waits on.
For a recall or alert in the summary, a lead can mark someone who answered another way: {"recall": "R7", "member": "M45", "answer": "Accounted for", "note": "Reached by phone"}. answer is one of the answers listed for that recall.
The person checks every change before anything is saved, so never say a change is done.`;
  const aiRefNum = (v, p) => { const m = String(v == null ? '' : v).match(new RegExp('^\\s*' + p + '?\\s*(\\d+)\\s*$', 'i')); return m ? num(m[1]) : 0; };
  // Pull the block out of the answer. Anything that does not parse is left in the text so nothing is lost.
  const aiSplit = (a) => {
    const re = /```(?:json)?\s*(\{[\s\S]*?"echelon_changes"[\s\S]*?\})\s*```/i, m = String(a || '').match(re);
    if (!m) return { text: String(a || '').trim(), raw: null };
    let j = null; try { j = JSON.parse(m[1]); } catch (e) { return { text: String(a).trim(), raw: null }; }
    return { text: String(a).replace(m[0], '').trim(), raw: Array.isArray(j && j.echelon_changes) ? j.echelon_changes.slice(0, 40) : null };
  };
  // What this person may change on a task: the same rules as the task window.
  const aiTaskRights = (t) => {
    const mine = num(t.OwnerMemberId) === num(S.me.Id) || mySeatIds().has(num(t.AssignedSeatId));
    const boss = (isLead() && inScope(t.TeamName)) || testOn(), gave = num(t.DelegatedById) === num(S.me.Id) && !mine;
    return { edit: (mine || boss || gave) && canSeeTask(t) && t.Kind !== 'RFI', boss };
  };
  const AI_ST = ['Open', 'In Progress', 'Blocked', 'Done', 'Cancelled'];
  const aiFix = (v, list) => list.find(x => x.toLowerCase() === String(v || '').trim().toLowerCase()) || '';
  // Turn the AI's list into rows to tick. Rows that break a rule stay in the list, unticked and greyed, with the reason.
  const aiPlan = (raw) => (raw || []).map((c, i) => {
    const row = { i, tick: false, ok: false, why: '', lines: [] };
    if (c && c.recall != null) {
      const r = (S.recalls || []).find(x => num(x.Id) === aiRefNum(c.recall, 'R')), m = r && S.allMembers.find(x => num(x.Id) === aiRefNum(c.member, 'M'));
      row.kind = 'recall'; row.rid = r && r.Id; row.mid = m && m.Id; row.title = r ? `${rcKind(r)}: ${r.Title}` : 'A recall';
      const ans = r ? aiFix(c.answer, RC_ANS[rcKind(r)]) : '', cur = r && m ? rcReply(r, m.Id) : null;
      row.lines.push(['Answer for ' + (m ? m.Title : 'someone'), cur ? cur.Status : 'No answer yet', ans || String(c.answer || '')]);
      row.answer = ans; row.note = String(c.note || '').slice(0, 250);
      row.why = !r ? 'That recall is not in Echelon' : r.EndedAt ? 'That recall has ended' : !m ? 'That person is not in Echelon' : !rcSees(r) || !rcMyPeople(r).some(x => num(x.Id) === num(m.Id)) ? 'Only their leads can mark them' : !ans ? 'Not an answer this recall takes' : cur && cur.Status === ans ? 'Already their answer' : '';
      row.ok = !row.why; row.tick = row.ok; return row;
    }
    const t = taskById(aiRefNum(c && c.task, 'T')); row.kind = 'task'; row.tid = t && t.Id; row.title = t ? t.Title : 'A task';
    if (!t) { row.why = 'That task is not in Echelon'; return row; }
    const rt = aiTaskRights(t); if (!rt.edit) { row.why = 'You cannot change this task'; return row; }
    const body = {}, bad = [];
    if (c.title != null && String(c.title).trim() && String(c.title).trim() !== t.Title) { body.Title = String(c.title).trim().slice(0, 250); row.lines.push(['Title', t.Title, body.Title]); }
    if (c.due != null) { const d = String(c.due).slice(0, 10), par = num(t.ParentTaskId) ? taskById(t.ParentTaskId) : null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) bad.push('the due date is not a date');
      else if (par && par.DueDate && d > String(par.DueDate).slice(0, 10)) bad.push(`the due date can't be after the bigger task's (${fmtDay(par.DueDate)})`);
      else if (d !== String(t.DueDate || '').slice(0, 10)) { body.DueDate = d; row.lines.push(['Due', t.DueDate ? fmtDay(t.DueDate) : 'none', fmtDay(d)]); } }
    if (c.priority != null) { const p = aiFix(c.priority, PRIOS); if (!p) bad.push('that priority is not one Echelon has'); else if (!rt.boss) bad.push('only the task\'s leads change priority'); else if (p !== t.Priority) { body.Priority = p; row.lines.push(['Priority', t.Priority || 'Normal', p]); } }
    if (c.status != null) { const s = aiFix(c.status, AI_ST); if (!s) bad.push('that status is not one Echelon has'); else if (s === 'Cancelled' && !rt.boss) bad.push('only the task\'s leads cancel it');
      else if ((s === 'Blocked' || s === 'Cancelled') && !String(c.comment || '').trim()) bad.push(`it needs a note saying why it is ${s.toLowerCase()}`); else if (s !== t.Status) { body.Status = s; row.lines.push(['Status', t.Status || 'Open', s]); } }
    if (c.comment != null && String(c.comment).trim()) { row.comment = String(c.comment).trim().slice(0, 1000); row.lines.push(['Comment', '', row.comment]); }
    row.body = body; row.why = bad.length ? 'Not saved: ' + bad.join(', ') : !row.lines.length ? 'Nothing would change' : '';
    row.ok = !row.why; row.tick = row.ok; return row;
  });
  const aiPush = (q, a) => { const sp = aiSplit(a), plan = sp.raw ? aiPlan(sp.raw) : null; (S.aiChat = S.aiChat || []).push({ q, a: sp.text || (plan ? 'Here is what I suggest.' : ''), plan }); };
  const aiPlanHtml = (x, k) => { if (!x.plan) return '';
    if (!x.plan.length) return '<div class="muted ai-plan">No changes came back.</div>';
    const n = x.plan.filter(r => r.ok && r.tick).length;
    return `<div class="ai-plan" id="ai-plan-${k}"><div class="ch"><b>Suggested changes (${x.plan.length})</b>${x.saved ? `<span class="chip t-grn">${esc(x.saved)}</span>` : ''}</div>
      ${x.plan.map(r => `<label class="ai-ch ${r.ok ? '' : 'no'}"><input type="checkbox" data-aitick="${k}:${r.i}" ${r.ok && r.tick && !x.saved ? 'checked' : ''} ${r.ok && !x.saved ? '' : 'disabled'} />
        <span class="grow"><b>${esc(r.title)}</b>${r.lines.map(([f, a, b]) => `<span class="ai-l">${esc(f)}: ${a ? `<s>${esc(a)}</s> ` : ''}${esc(b)}</span>`).join('')}${r.why ? `<span class="ai-why">${esc(r.why)}</span>` : ''}</span></label>`).join('')}
      ${x.saved ? '' : `<div class="row"><button type="button" class="btn pri sm" data-aisave="${k}" ${n ? '' : 'disabled'}>Save the ticked changes (${n})</button><button type="button" class="btn sm" data-aidrop="${k}">Not these</button></div>`}</div>`; };
  // Save the ticked rows. Each task is read fresh first, so a change someone made a minute ago is kept, and Undo puts every task back.
  const aiSavePlan = async (k) => {
    const x = (S.aiChat || [])[k]; if (!x || !x.plan || x.saved) return;
    const rows = x.plan.filter(r => r.ok && r.tick), undo = []; let done = 0, fail = 0;
    for (const r of rows) {
      try {
        if (r.kind === 'task') {
          if (Object.keys(r.body).length) {
            const body = Object.assign({}, r.body); if ('Status' in body) body.CompletedAt = body.Status === 'Done' ? new Date().toISOString() : '';
            const t = taskById(r.tid), back = {}; Object.keys(body).forEach(f => { back[f] = t[f] ?? ''; });
            await spUpdate(L.tasks, r.tid, body); undo.push([r.tid, back]);
            await logUpdate(r.tid, 'Status' in body ? `Status: ${body.Status}` : 'Edited', `With Ask AI: ${r.lines.filter(l => l[0] !== 'Comment').map(([f, a, b]) => `${f}: ${a || 'none'} to ${b}`).join('; ')}${r.comment ? '. Note: ' + r.comment : ''}`);
          }
          if (r.comment && !Object.keys(r.body).length) await spCreate(L.updates, { Title: COMMENT, TaskId: num(r.tid), AuthorName: asWho(), Note: r.comment, CreatedAt: new Date().toISOString() });
        } else {
          const rc = (S.recalls || []).find(y => num(y.Id) === num(r.rid)), m = S.allMembers.find(y => num(y.Id) === num(r.mid));
          await rcAnswer(rc, m, r.answer, r.note, `${S.me.Title} (Ask AI)`);
        }
        done++;
      } catch (e) { fail++; }
    }
    x.saved = fail ? `${done} saved, ${fail} did not save` : `${done} saved`;
    await loadAll();
    toast(fail ? `${done} saved. ${fail} could not be saved; try them in the task itself.` : `${done} ${done === 1 ? 'change' : 'changes'} saved`, undo.length ? async () => { for (const [id, back] of undo) await spUpdate(L.tasks, id, back); x.saved = 'Put back'; await loadAll(); toast('Put back'); } : null);
  };
  // For leads: live recalls in their area, with who has not answered, so the AI can say who to chase or suggest marking someone.
  const aiRecallText = () => {
    if (!rcOn() || !isLead()) return [];
    const out = [];
    rcLive().filter(rcSees).slice(0, 5).forEach(r => { const ppl = rcMyPeople(r), c = rcCount(r, ppl);
      out.push('', `${rcKind(r)} [R${r.Id}] "${r.Title}" for ${rcWhere(r)}, started ${rcTime(r.StartedAt)}. Answers it takes: ${RC_ANS[rcKind(r)].join(', ')}. ${ppl.length} people: ${Object.entries(c).filter(([s]) => s !== 'none').map(([s, n]) => `${n} ${s}`).join(', ') || 'no answers yet'}, ${c.none} not answered.`);
      ppl.slice(0, 120).forEach(m => { const a = rcReply(r, m.Id); out.push(`- [M${m.Id}] ${m.Title}, ${m.TeamName || ''}: ${a ? a.Status + (a.Note ? ' (' + String(a.Note).slice(0, 80) + ')' : '') : 'not answered'}`); }); });
    return out;
  };
  const wireAiEdit = () => {
    root.querySelectorAll('[data-aitick]').forEach(b => b.onchange = () => { const [k, i] = b.dataset.aitick.split(':').map(num), x = (S.aiChat || [])[k]; if (x && x.plan && x.plan[i]) x.plan[i].tick = b.checked; render(); });
    root.querySelectorAll('[data-aisave]').forEach(b => b.onclick = () => run(() => aiSavePlan(num(b.dataset.aisave)), b));
    root.querySelectorAll('[data-aidrop]').forEach(b => b.onclick = () => { const x = (S.aiChat || [])[num(b.dataset.aidrop)]; if (x) x.saved = 'Not saved'; render(); });
  };
