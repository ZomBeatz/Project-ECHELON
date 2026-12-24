  /* ===================== Tasks from email and To Do (test feature, Echelon admins only) =====================
     Echelon builds a prompt for the work AI that can read Microsoft 365 through Microsoft Graph (mail, Microsoft To Do and Planner,
     Teams, calendar). Echelon sends nothing itself: the person copies the prompt, pastes the AI's JSON answer back, and checks a preview.
     The prompt lists what is already in Echelon for them: their own open and recent tasks, what they handed out, what is open on their
     team, and the task above each one, so the AI skips work they already have or that someone above them already handed out.
     Echelon then matches every item against its tasks again itself and leaves a match unticked. Ticked items are saved as the
     person's own tasks. Undo removes the whole batch for 24 hours. Items hidden from My log never go in the prompt. */
  const AT_SRC = [['mail', 'Email'], ['todo', 'Microsoft To Do and Planner'], ['teams', 'Teams chats and channels'], ['cal', 'Meetings on my calendar']];
  const AT_UNDO = 'ech-at-undo', AT_MAX = 150, AT_DAYS = [7, 14, 30];
  const atOn = () => isAdmin() && !testPerson() && !!S.me && num(S.me.Id) > 0;
  const atOpt = () => Object.assign({ mail: true, todo: true, teams: true, cal: false, days: 14, cui: false }, (S.at && S.at.opt) || {});
  const atRecent = (t, days) => isOpen(t.Status) || (t.Status === 'Done' && localDay(t.CompletedAt || '') >= addDays(-days));
  // What is already in Echelon for this person, most useful first. "why" says how it ties to them.
  const atKnown = (cui) => { const me = num(S.me.Id), seats = mySeatIds(), hid = logHidden(), team = new Set(subtreeIds(num(S.me.UnitId))), out = new Map();
    const add = (t, why) => { if (!t || out.has(num(t.Id)) || t.Status === 'Cancelled' || notWork(t) || hid.has(num(t.Id)) || (!cui && yes(t.IsCUI))) return; out.set(num(t.Id), { t, why }); };
    const mine = (t) => num(t.OwnerMemberId) === me || seats.has(num(t.AssignedSeatId));
    S.tasks.filter(t => mine(t) && atRecent(t, 30)).forEach(t => { add(t, 'mine'); for (let p = taskById(t.ParentTaskId), i = 0; p && i < 6; p = taskById(p.ParentTaskId), i++) add(p, 'above'); });
    S.tasks.filter(t => num(t.DelegatedById) === me && !mine(t) && atRecent(t, 30)).forEach(t => add(t, 'gave'));
    S.tasks.filter(t => !mine(t) && isOpen(t.Status) && team.has(num(t.UnitId))).forEach(t => { add(t, 'team'); const p = taskById(t.ParentTaskId); if (p) add(p, 'above'); });
    const rank = { mine: 0, above: 1, gave: 2, team: 3 };
    return [...out.values()].sort((a, b) => rank[a.why] - rank[b.why] || isOpen(b.t.Status) - isOpen(a.t.Status) || String(a.t.DueDate || '9').localeCompare(String(b.t.DueDate || '9'))).slice(0, AT_MAX); };
  const atLine = ({ t, why }) => [`- #${t.Id} ${t.Title}`, isOpen(t.Status) ? (t.DueDate ? `due ${String(t.DueDate).slice(0, 10)}` : 'no due date') : `done ${localDay(t.CompletedAt || '')}`,
    why === 'mine' ? 'mine' : `${t.OwnerName || 'someone'}${why === 'gave' ? ' (I handed it out)' : why === 'above' ? ' (handed down from here)' : ''}`, t.DelegatedByName && why !== 'gave' ? `from ${t.DelegatedByName}` : ''].filter(Boolean).join(' | ').replace(/[\r\n]+/g, ' ');
  const atPrompt = (opt) => { const known = atKnown(opt.cui), src = AT_SRC.filter(([k]) => opt[k]).map(([, l]) => l), cuiOut = opt.cui ? 0 : S.tasks.filter(t => yes(t.IsCUI) && isOpen(t.Status) && num(t.OwnerMemberId) === num(S.me.Id)).length;
    const crew = isLead() ? `I lead ${unitTitle(S.me.UnitId) || 'a team'}.` : `I work in ${unitTitle(S.me.UnitId) || 'my team'}.`;
    return `You are helping me keep my task list in ECHELON, a tasking app for a US Air Force unit, up to date. Look through my Microsoft 365 data that you can reach: ${src.join(', ') || 'email'}, from the last ${opt.days} days. Find things I still need to do: requests and taskers sent to me, suspenses, action items from meetings, and tasks assigned to me in Microsoft To Do or Planner.

ME: ${S.me.Title}. ${crew}
TODAY: ${todayStr()}

SKIP:
- Anything already done: I replied with it, closed it, or someone said it is finished.
- FYI mail, newsletters, mass mail and automated alerts with nothing for me to do.
- Anything that matches a task already in Echelon below, even when it is worded differently. That list includes work my chain of command already handed out to me or to my team: if a tasker in my mail was already handed down, give its number in "already" and do not make it a new task.

ALREADY IN ECHELON (${known.length}${cuiOut ? `, and ${cuiOut} CUI ${cuiOut === 1 ? 'task' : 'tasks'} of mine not listed` : ''}):
${known.map(atLine).join('\n') || '- (nothing yet)'}

PRIORITY: "Urgent" is due within 2 days or asked by my commander or director. "High" is due within a week or asked by my supervisor or someone above them. "Normal" is everything else. "Low" is nice to have.

PRIVACY: Never copy email text, phone numbers, SSNs, DoD ID numbers, home addresses, or medical or other personal details into the answer. Write each title as what to do, in 12 words or fewer. If an item is CUI, set "cui": true and keep the title general.

OUTPUT: only this JSON, no other text, most important first.
{ "echelon": 1, "kind": "tasks", "tasks": [ { "title": "Submit Q1 training report", "details": "One line on what is needed", "due": "2027-01-05", "priority": "High", "lane": "Admin", "effort": 2, "from": "Maj Doe", "source": "Email, Dec 20", "already": 0, "cui": false } ] }
"lane" is one of: ${LANES.join(', ')}. "effort" is 1, 2, 3, 5, 8 or 13 (1 is under an hour, 13 is a week or more). Leave "due" empty when there is no date. "already" is the Echelon number (#) of the task it matches, or 0.`; };

  // Read the AI's answer: every item from a "tasks" list (or a bare list), cleaned to what Echelon saves.
  const atWords = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 1 && !AT_STOP.has(w));
  const AT_STOP = new Set(['the', 'an', 'to', 'for', 'of', 'and', 'on', 'in', 'by', 'with', 'my', 'your', 'our', 'at', 'from', 'is', 'are', 'be', 'it', 'this', 'that', 'please', 're', 'fw', 'fwd']);
  const atItems = (text) => { const out = [];
    jsonBlocks(text).forEach(b => { let j = null; try { j = JSON.parse(b); } catch (e) { return; } (Array.isArray(j) ? j : Array.isArray(j && j.tasks) ? j.tasks : []).forEach(x => { if (x && typeof x === 'object') out.push(x); }); });
    return out.map(x => { const lane = LANES.find(l => l.toLowerCase() === String(x.lane || '').toLowerCase().trim()) || 'Admin', pr = PRIOS.find(p => p.toLowerCase() === String(x.priority || '').toLowerCase().trim()) || 'Normal';
      const due = /^\d{4}-\d{2}-\d{2}$/.test(String(x.due || '').trim()) ? String(x.due).trim() : '', e = num(x.effort);
      return { title: impTxt(x.title, 250), details: impTxt(x.details, 1000), due, priority: pr, lane, effort: EFFORTS.reduce((a, v) => Math.abs(v - e) < Math.abs(a - e) ? v : a, 1), from: impTxt(x.from, 120), source: impTxt(x.source, 120),
        already: num(String(x.already || '').replace(/^#/, '')), cui: x.cui === true || /^(true|yes)$/i.test(String(x.cui || '')) }; }).filter(x => x.title); };
  // Echelon's own check: the number the AI gave, else the same words (most of the shorter title's words in the other one).
  const atMatch = (it, pool) => { const byNo = it.already && taskById(it.already); if (byNo && pool.some(t => num(t.Id) === num(byNo.Id))) return byNo;
    const a = new Set(atWords(it.title)); if (!a.size) return null; let best = null, top = 0;
    pool.forEach(t => { const b = new Set(atWords(t.Title)); if (!b.size) return; let n = 0; a.forEach(w => { if (b.has(w)) n++; });
      const sc = n / Math.min(a.size, b.size), need = Math.min(a.size, b.size) <= 2 ? 1 : 0.75; if (sc >= need && n >= Math.min(2, a.size, b.size) && sc > top) { top = sc; best = t; } });
    return best; };
  const atPool = () => { const seen = canSeeTask; return S.tasks.filter(t => t.Status !== 'Cancelled' && !notWork(t) && atRecent(t, 60) && seen(t)); };
  const atNote = (m) => { const me = num(m.OwnerMemberId) === num(S.me.Id); return `${m.Status === 'Done' ? 'Already done' : 'Already in Echelon'}: "${m.Title}"${me ? '' : `, ${m.OwnerName || 'someone else'}'s`}${m.DelegatedByName && num(m.DelegatedById) !== num(S.me.Id) ? `, from ${m.DelegatedByName}` : ''}`; };
  const atPlan = (text) => { const pool = atPool(), items = atItems(text), rows = [], seen = new Set();
    items.forEach(it => { const k = atWords(it.title).join(' '); const dup = seen.has(k); seen.add(k); const m = atMatch(it, pool);
      rows.push({ i: rows.length, it, match: m, tick: !m && !dup, note: m ? atNote(m) : dup ? 'Listed twice in the answer' : it.cui ? 'Marked CUI' : '' }); });
    return { rows, n: items.length }; };

  const atSave = async (btn) => { const A = S.at; if (!A || !A.plan) return; const go = A.plan.rows.filter(r => r.tick); if (!go.length) return toast('Tick at least one task');
    const ids = [], me = S.me; let n = 0;
    try { for (const r of go) { const x = r.it; if (btn) btn.textContent = `Adding ${++n} of ${go.length}...`;
      const det = [x.details, x.from ? `From: ${x.from}` : '', x.source ? `Found in: ${x.source}` : ''].filter(Boolean).join('\n');
      const t = await spCreate(L.tasks, { Title: x.title, Kind: 'Task', Lane: x.lane, Priority: x.priority, Status: 'Open', DueDate: x.due, Details: det, Effort: x.effort, ParentTaskId: 0, IsCUI: !!x.cui, IsPinned: false, CompletedAt: '',
        OwnerMemberId: num(me.Id), OwnerName: me.Title, AssignedSeatId: 0, UnitId: num(me.UnitId), TeamName: me.TeamName || '' });
      if (t && t.Id) { ids.push(num(t.Id)); await logUpdate(t.Id, 'Created', `by ${asWho()} from email and To Do (AI task import)`); } } }
    catch (e) { toast(`Added ${ids.length} before an error: ${e.message}`); }
    try { localStorage.setItem(AT_UNDO, JSON.stringify({ at: Date.now(), ids })); } catch (e) {}
    S.at = null; S.modal = null; await loadAll(); if (ids.length) toast(`Added ${ids.length} task${ids.length === 1 ? '' : 's'} to your dashboard`, () => atUndo()); };
  const atUndoRec = () => { try { const u = JSON.parse(localStorage.getItem(AT_UNDO) || 'null'); return u && Date.now() - u.at < 864e5 && (u.ids || []).length ? u : null; } catch (e) { return null; } };
  const atUndo = async () => { const u = atUndoRec(); if (!u) return toast('Nothing to undo'); let n = 0;
    for (const id of u.ids) { try { if (taskById(id)) { await spRecycle(L.tasks, id, 'Undo'); n++; } } catch (e) { /* keep going */ } }
    try { localStorage.removeItem(AT_UNDO); } catch (e) {}
    await loadAll(); toast(`Removed ${n} task${n === 1 ? '' : 's'} from the last import`); };

  const atTest = '<span class="chip" title="A test feature only Echelon admins see">Test</span>';
  const atButton = () => atOn() ? `<button type="button" class="btn sm" data-act="atOpen" title="Turn your email, To Do and Planner into tasks through your work AI">From email ${atTest}</button>` : '';
  const renderAiTasks = () => { const A = S.at = S.at || {}, opt = atOpt(), P = A.plan, rows = P ? P.rows : [], ticked = rows.filter(r => r.tick).length, known = atKnown(opt.cui).length;
    return `<div class="veil" id="ech-veil"><div class="modal wide at" role="dialog" aria-label="Tasks from your email and To Do">
      <div class="ch"><h3>Tasks from your email and To Do ${atTest}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">Your work AI reads your mail, To Do, Planner and Teams. Echelon gives it a prompt listing what is already in Echelon, so it skips work you have or that someone above you already handed out. Echelon sends nothing itself, and nothing saves until you press Add. Only Echelon admins see this while it is a test.</div>
      <h4>1. Pick what the AI looks through</h4>
      <div class="row" style="flex-wrap:wrap;gap:6px 14px">${AT_SRC.map(([k, l]) => `<label class="row" style="gap:5px;font-size:13px"><input type="checkbox" class="at-src" value="${k}" ${opt[k] ? 'checked' : ''} /> ${l}</label>`).join('')}
        <label class="row" style="gap:5px;font-size:13px">From the last <select id="at-days" class="sel" style="width:auto">${AT_DAYS.map(d => `<option value="${d}" ${num(opt.days) === d ? 'selected' : ''}>${d} days</option>`).join('')}</select></label>
        <label class="row" style="gap:5px;font-size:13px"><input type="checkbox" id="at-cui" ${opt.cui ? 'checked' : ''} /> List CUI task titles too</label></div>
      <h4>2. Copy the prompt into your work AI</h4>
      <div class="row"><button type="button" class="btn pri" id="at-copy">Copy the prompt</button><span class="muted" style="font-size:12.5px">It lists ${known} ${known === 1 ? 'task' : 'tasks'} already in Echelon: yours, ones you handed out, and ones open on your team with the task they came down from. Items hidden from My log stay out.</span></div>
      <details><summary>Show the prompt</summary><textarea id="at-prompt" readonly style="height:200px;font-family:ui-monospace,monospace;font-size:12px">${esc(atPrompt(opt))}</textarea></details>
      <h4>3. Paste the AI's answer</h4>
      <textarea id="at-json" style="height:120px;font-family:ui-monospace,monospace;font-size:12px" placeholder='{ "echelon": 1, "kind": "tasks", "tasks": [ ... ] }' aria-label="The AI's JSON answer">${esc(A.json || '')}</textarea>
      <div class="row"><button type="button" class="btn" id="at-read">Preview tasks</button>${P ? '<button type="button" class="btn sm" id="at-clear">Start over</button>' : ''}${atUndoRec() ? '<button type="button" class="btn sm" id="at-undo" title="Remove the tasks from your last import (for 24 hours)">Undo last import</button>' : ''}</div>
      ${P ? `<h4>4. Check the tasks (${rows.length})</h4>
        ${rows.length ? `<div class="scroll"><table class="tu-t at-t"><thead><tr><th><input type="checkbox" id="at-all" aria-label="Tick every task" ${ticked === rows.length ? 'checked' : ''} /></th><th>Task</th><th>Due</th><th>Priority</th><th>From</th><th></th></tr></thead><tbody>
          ${rows.map(r => `<tr class="${r.tick ? '' : 'off'}"><td><input type="checkbox" data-ato="${r.i}" ${r.tick ? 'checked' : ''} aria-label="Add ${esc(r.it.title)}" /></td><td><b>${esc(r.it.title)}</b>${r.it.details ? `<div class="muted" style="font-size:12px">${esc(r.it.details)}</div>` : ''}</td><td>${r.it.due ? esc(fmtDay(r.it.due)) : '<span class="muted">None</span>'}</td><td>${esc(r.it.priority)}</td><td class="muted">${esc([r.it.from, r.it.source].filter(Boolean).join(', '))}</td><td>${r.note ? `<span class="chip ${r.match ? 't-amb' : ''}">${esc(r.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>
          <div class="row"><button type="button" class="btn pri" id="at-save" ${ticked ? '' : 'disabled'}>Add ${ticked} task${ticked === 1 ? '' : 's'}</button><span class="muted" style="font-size:12.5px">They are added as your own tasks, so you can hand any of them out like any other. Matches with tasks already in Echelon start unticked. Undo removes the batch for 24 hours.</span></div>`
          : `<div class="muted">No tasks found in that answer. Check that you pasted the whole JSON${P.n ? '' : ', with a "tasks" list'}.</div>`}` : ''}
    </div></div>`; };
  // Admin > Settings > Features: where it is, while it is a test.
  const atAdmCard = () => `<div class="card" id="atadm-card"><div class="ch"><h3>Tasks from email and To Do ${atTest}</h3>${onChip(true)}</div>
      <div class="muted">Only Echelon admins see it, as From email on the dashboard above Up next. It builds a prompt for your work AI that can read Microsoft 365 (mail, To Do, Planner, Teams), then turns the AI's answer into tasks after you check them. It skips work already in Echelon, including work someone above you already handed out. Echelon sends nothing itself.</div>
      <div><button type="button" class="btn" data-act="atOpen">Open it</button></div></div>`;
