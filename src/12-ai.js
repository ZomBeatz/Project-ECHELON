  /* ===================== Ask AI (browser-level link to your GenAI) =====================
     Each person connects their own GenAI: the address, model and key stay in THIS browser's
     localStorage, under their own sign-in. Nothing goes in a list, a backup or an export.
     The AI only answers. It gets a short summary of what this person can already see in Echelon,
     and they can read exactly what will be sent before it goes. Profile notes, Records and
     contact details are never sent. */
  const aiKey = () => 'ech-ai:' + String((S.realMe || S.me || {}).Email || 'me').toLowerCase();
  const aiCfg = () => { try { return JSON.parse(localStorage.getItem(aiKey()) || 'null'); } catch (e) { return null; } };
  const aiSave = (c) => { try { if (c) localStorage.setItem(aiKey(), JSON.stringify(c)); else localStorage.removeItem(aiKey()); } catch (e) {} };
  const aiOn = () => { const c = aiCfg(); return !!(c && c.url && c.key); };
  // An address that already ends in /chat/completions is used as is; otherwise that path is added.
  const aiEndpoint = (url) => { const u = String(url || '').trim().replace(/\/+$/, ''); return /\/chat\/completions$/i.test(u) ? u : u + '/chat/completions'; };
  // CUI tasks are left out unless the person ticks them for this conversation.
  const aiPick = () => Object.assign({ mine: true, gave: true, team: isLead(), roll: true, cal: true, cui: false }, S.aiPick || {});
  // Admins can set the one GenAI address everyone may use (Admin > Ask AI, kept in Ech_Settings, which only admins can change).
  const aiFixed = () => { const u = String(orgCfg().aiUrl || '').trim(); return /^https:\/\/[^\s"'<>`\\]+$/i.test(u) ? u : ''; };
  const aiAllowed = (url) => !aiFixed() || aiEndpoint(url).toLowerCase() === aiEndpoint(aiFixed()).toLowerCase();

  const aiTaskLine = (t, who) => {
    const d = daysLeft(t.DueDate);
    return `- ${t.Title}${t.IsCUI ? ' [CUI]' : ''}${who ? ' | ' + who : ''} | ${t.Status || 'Open'} | ${t.Priority || 'Normal'}${t.Lane ? ' | ' + t.Lane : ''}${t.DueDate ? ` | due ${localDay(t.DueDate)}${d != null ? (d < 0 ? ` (${-d} days late)` : d === 0 ? ' (today)' : ` (in ${d} days)`) : ''}` : ''}`;
  };
  // The summary that goes to the AI. Only open work, titles and dates, no task details or notes.
  const aiContext = (p) => {
    p = p || aiPick();
    const me = S.me, day = todayStr(), mine = mySeatIds(), out = [];
    const keep = (t) => isOpen(t.Status) && (p.cui || !t.IsCUI);
    const isMine = (t) => num(t.OwnerMemberId) === num(me.Id) || mine.has(num(t.AssignedSeatId));
    let cui = 0; const add = (t, who) => { if (t.IsCUI) cui++; return aiTaskLine(t, who); };
    out.push(`Echelon summary for ${me.Title} (${roleName(me, S.hat)}, ${me.TeamName || 'no team'}). Today is ${day}.`);
    if (p.mine) {
      const l = S.tasks.filter(t => isMine(t) && keep(t)).sort((a, b) => String(a.DueDate || '9').localeCompare(String(b.DueDate || '9')));
      out.push('', `My open tasks (${l.length}):`, ...(l.length ? l.slice(0, 80).map(t => add(t)) : ['- none']));
    }
    if (p.gave) {
      const l = S.tasks.filter(t => num(t.DelegatedById) === num(me.Id) && !isMine(t) && keep(t));
      if (l.length) out.push('', `Tasks I handed out that are still open (${l.length}):`, ...l.slice(0, 60).map(t => add(t, t.OwnerName || 'unassigned')));
    }
    if (p.team && isLead()) {
      const l = S.tasks.filter(t => inScope(t.TeamName) && !isMine(t) && num(t.DelegatedById) !== num(me.Id) && keep(t))
        .sort((a, b) => String(a.OwnerName || '').localeCompare(String(b.OwnerName || '')) || String(a.DueDate || '9').localeCompare(String(b.DueDate || '9')));
      out.push('', `Open tasks on teams I lead (${l.length}${l.length > 150 ? ', first 150' : ''}):`, ...(l.length ? l.slice(0, 150).map(t => add(t, `${t.OwnerName || 'unassigned'}, ${t.TeamName || ''}`)) : ['- none']));
    }
    if (p.roll && S.acct) {
      const r = acctRec(day, me.Id);
      out.push('', `My roll call today: ${r ? r.Status + (r.Reason ? ' (' + r.Reason + ')' : '') : 'not marked yet'}.`);
      if (isLead()) {
        const ids = [...new Set(scopedMembers().map(m => coverOf(m)).filter(Boolean))].slice(0, 20);
        ids.forEach(uid => { const s = rollStatus(uid, day); out.push(`Roll call ${unitTitle(uid) || 'team'}: ${s.taken ? 'taken' : 'not taken yet'}, ${s.roster.length} people, ${s.present} present, ${s.late} late, ${s.out} out, ${s.notHere} not here, ${s.none} not marked.`); });
      }
    }
    if (p.cal && S.absences) {
      const end = addDays(14), who = isLead() ? new Set(scopedMembers().map(m => num(m.Id)).concat(num(me.Id))) : new Set([num(me.Id)]);
      const l = S.absences.filter(a => who.has(num(a.MemberId)) && endOf(a) >= day && startOf(a) <= end).sort(byStart).slice(0, 80);
      const name = (id) => { const m = (S.allMembers || S.members).find(x => num(x.Id) === num(id)); return m ? m.Title : 'someone'; };
      out.push('', `Calendar, next 14 days (${l.length}):`, ...(l.length ? l.map(a => `- ${name(a.MemberId)}: ${a.Kind}, ${startOf(a)}${endOf(a) !== startOf(a) ? ' to ' + endOf(a) : ''}${a.StartTime ? ' ' + a.StartTime + (a.EndTime ? '-' + a.EndTime : '') : ''}`) : ['- nothing']));
    }
    return { text: out.join('\n'), cui };
  };
  const AI_SYS = 'You help a member of a military work center use Echelon, their task and team app. Answer only from the summary you are given and say when it does not hold the answer. You cannot change anything in Echelon: if asked to, explain the steps the person can take. Be short and plain. Use 24-hour time.';

  // Pull the answer out of the common reply shapes (OpenAI style first).
  const aiText = (j) => {
    if (!j) return '';
    const c = j.choices && j.choices[0];
    if (c) return (c.message && (typeof c.message.content === 'string' ? c.message.content : (c.message.content || []).map(x => x.text || '').join(''))) || c.text || '';
    if (typeof j.output_text === 'string') return j.output_text;
    if (Array.isArray(j.content)) return j.content.map(x => x.text || '').join('');
    return j.answer || j.response || j.text || '';
  };
  const aiAsk = async (q) => {
    const c = aiCfg(); if (!c) return;
    if (!aiAllowed(c.url)) { S.aiErr = `Your Echelon admins only allow ${aiFixed()}. Open Settings to switch to it.`; render(); return; }
    const ctx = aiContext();
    const hist = (S.aiChat || []).slice(-6).flatMap(x => [{ role: 'user', content: x.q }, { role: 'assistant', content: x.a }]);
    const body = { model: c.model || 'default', messages: [{ role: 'system', content: AI_SYS + '\n\n' + ctx.text }, ...hist, { role: 'user', content: q }] };
    S.aiBusy = true; S.aiErr = ''; render();
    try {
      const r = await fetch(aiEndpoint(c.url), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.key }, body: JSON.stringify(body) });
      const raw = await r.text();
      if (!r.ok) throw new Error(`The AI said ${r.status} ${r.statusText || ''}: ${raw.slice(0, 600)}`);
      let j = null; try { j = JSON.parse(raw); } catch (e) {}
      const a = aiText(j) || (j ? '' : raw);
      if (!a) throw new Error('The AI answered, but Echelon could not find the text in its reply: ' + raw.slice(0, 600));
      (S.aiChat = S.aiChat || []).push({ q, a: String(a).trim() });
      S.aiQ = '';
    } catch (e) {
      const m = String(e && e.message || e);
      S.aiErr = /Failed to fetch|NetworkError|Load failed/i.test(m) ? `Could not reach ${aiEndpoint(c.url)}. Check the address. If it is right, the GenAI may not allow calls from this SharePoint site (CORS) or a web filter is blocking it. (${m})` : m;
    }
    S.aiBusy = false; render();
  };

  const renderAi = () => {
    const c = aiCfg();
    const head = `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Ask AI"><div class="ch"><h3>Ask AI</h3><button type="button" class="btn sm" id="md-close">Close</button></div>`;
    if (!c || S.aiSetup) {
      const v = c || {};
      return head + `<div class="muted" style="font-size:13px">Connect your own GenAI. The address, model and key are kept only in this browser, under your sign-in. They are never saved to SharePoint, a backup or an export. Disconnect removes them. The AI can only answer; it cannot change anything.</div>
        <div class="f"><label for="ai-url">GenAI address</label><input id="ai-url" class="inp" maxlength="300" placeholder="https://your-genai/api/v1" value="${esc(aiFixed() || v.url || '')}" ${aiFixed() ? 'readonly aria-readonly="true"' : ''} /></div>
        ${aiFixed() ? '<div class="muted" id="ai-fixed" style="font-size:12px">Your Echelon admins set this address. It is the only one Ask AI can use on this site.</div>' : ''}
        <div class="muted" style="font-size:12px">Echelon sends to the address plus /chat/completions (the common OpenAI style), unless the address already ends with it.</div>
        <div class="fg"><div class="f"><label for="ai-model">Model</label><input id="ai-model" class="inp" maxlength="120" placeholder="model name from your GenAI" value="${esc(v.model || '')}" /></div>
        <div class="f"><label for="ai-key">API key</label><input id="ai-key" class="inp" type="password" autocomplete="off" maxlength="500" placeholder="${v.key ? 'saved, leave blank to keep it' : 'paste your key'}" /></div></div>
        <div class="row"><button type="button" class="btn pri" id="ai-connect">${c ? 'Save' : 'Connect'}</button>${c ? '<button type="button" class="btn" id="ai-cancel">Cancel</button>' : ''}</div></div></div>`;
    }
    const p = aiPick(), ctx = aiContext(p);
    const box = (k, l) => `<label class="opt"><input type="checkbox" data-aipick="${k}" ${p[k] ? 'checked' : ''}/> ${l}</label>`;
    const chat = (S.aiChat || []).map(x => `<div class="ai-q"><b>You:</b> ${esc(x.q)}</div><div class="ai-a">${esc(x.a).replace(/\n/g, '<br>')}</div>`).join('');
    return head + `<div class="muted" style="font-size:13px">Connected to ${esc(c.url)}${c.model ? ' (' + esc(c.model) + ')' : ''}. The AI only sees the summary below and can only answer.</div>
      <div class="row" style="flex-wrap:wrap">${box('mine', 'My tasks')}${box('gave', 'Tasks I handed out')}${isLead() ? box('team', 'My teams\' tasks') : ''}${box('roll', 'Roll call')}${box('cal', 'Calendar')}${box('cui', 'CUI tasks')}</div>
      ${ctx.cui ? `<div class="muted" style="font-size:12px">${ctx.cui} CUI task${ctx.cui === 1 ? '' : 's'} included (titles only). Only use a GenAI that is approved for CUI.</div>` : '<div class="muted" style="font-size:12px">CUI tasks are left out. Tick CUI tasks only if this GenAI is approved for CUI.</div>'}
      ${!aiAllowed(c.url) ? `<div class="focus" id="ai-notok" style="font-size:13px">Your Echelon admins only allow ${esc(aiFixed())}. Open Settings to switch to it.</div>` : ''}
      <details class="ai-prev"><summary>See exactly what will be sent</summary><pre id="ai-ctx" style="white-space:pre-wrap;max-height:240px;overflow:auto;font-size:12px">${esc(AI_SYS + '\n\n' + ctx.text)}</pre></details>
      ${chat ? `<div class="ai-chat" aria-live="polite">${chat}</div>` : ''}
      ${S.aiErr ? `<div class="err" role="alert" id="ai-err" style="color:#b00020;font-size:13px;white-space:pre-wrap">${esc(S.aiErr)}</div>` : ''}
      <div class="f"><label for="ai-q">Your question</label><textarea id="ai-q" placeholder="What is due this week? Who on my team is overloaded?">${esc(S.aiQ || '')}</textarea></div>
      <div class="row"><button type="button" class="btn pri" id="ai-ask" ${S.aiBusy ? 'disabled' : ''}>${S.aiBusy ? 'Asking...' : 'Ask'}</button>
      ${chat ? '<button type="button" class="btn" id="ai-clear">Start over</button>' : ''}
      <button type="button" class="btn sm" id="ai-edit">Settings</button><button type="button" class="btn sm" id="ai-off">Disconnect</button></div></div></div>`;
  };

  const wireAi = () => {
    if ($('ech-ai')) $('ech-ai').onclick = () => { S.modal = { type: 'ai' }; S.aiSetup = false; S.aiErr = ''; render(); };
    if (!S.modal || S.modal.type !== 'ai') return;
    const q = $('ai-q'); if (q) q.oninput = () => { S.aiQ = q.value; };
    if ($('ai-connect')) $('ai-connect').onclick = () => {
      const old = aiCfg() || {}, url = aiFixed() || $('ai-url').value.trim(), model = $('ai-model').value.trim(), key = $('ai-key').value.trim() || old.key || '';
      if (!/^https:\/\//i.test(url)) { toast('Enter the GenAI address, starting with https://'); return; }
      if (!key) { toast('Paste your API key'); return; }
      aiSave({ url, model, key }); S.aiSetup = false; toast('Connected. Kept only in this browser.'); render();
    };
    if ($('ai-cancel')) $('ai-cancel').onclick = () => { S.aiSetup = false; render(); };
    if ($('ai-edit')) $('ai-edit').onclick = () => { S.aiSetup = true; render(); };
    if ($('ai-off')) $('ai-off').onclick = () => { aiSave(null); S.aiChat = []; S.aiQ = ''; S.aiErr = ''; toast('Disconnected. The key was removed from this browser.'); render(); };
    if ($('ai-clear')) $('ai-clear').onclick = () => { S.aiChat = []; S.aiErr = ''; render(); };
    root.querySelectorAll('[data-aipick]').forEach(b => b.onchange = () => { S.aiPick = Object.assign(aiPick(), { [b.dataset.aipick]: b.checked }); render(); });
    if ($('ai-ask')) $('ai-ask').onclick = () => { const v = ($('ai-q').value || '').trim(); if (!v) { toast('Type a question first'); return; } S.aiQ = v; aiAsk(v); };
  };
