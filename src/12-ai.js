  /* ===================== Ask AI (browser-level link to your GenAI) =====================
     Each person connects their own GenAI: the address, model and key stay in THIS browser's
     localStorage, under their own sign-in. Nothing goes in a list, a backup or an export.
     The AI answers, and can suggest changes the person ticks and saves themselves (12-aiedit.js). It gets a short summary of what this person can already see in Echelon,
     and they can read exactly what will be sent before it goes. Profile notes, Records and
     contact details are never sent. */
  const aiKey = () => 'ech-ai:' + String((S.realMe || S.me || {}).Email || 'me').toLowerCase();
  const aiCfg = () => { try { return JSON.parse(localStorage.getItem(aiKey()) || 'null'); } catch (e) { return null; } };
  const aiSave = (c) => { try { if (c) localStorage.setItem(aiKey(), JSON.stringify(c)); else localStorage.removeItem(aiKey()); } catch (e) {} };
  const aiOn = () => { if (aiRelay()) return true; const c = aiCfg(); return !!(c && c.url && c.key); };
  // An address that already ends in /chat/completions is used as is; otherwise that path is added.
  const aiEndpoint = (url) => { const u = String(url || '').trim().replace(/\/+$/, ''); return /\/chat\/completions$/i.test(u) ? u : u + '/chat/completions'; };
  // CUI tasks are left out unless the person ticks them for this conversation.
  const aiPick = () => Object.assign({ mine: true, gave: true, team: isLead(), roll: true, recall: isLead(), cal: true, cui: false }, S.aiPick || {});
  // Admins can set the one GenAI address everyone may use (Admin > Ask AI, kept in Ech_Settings, which only admins can change).
  const aiFixed = () => { const u = String(orgCfg().aiUrl || '').trim(); return /^https:\/\/[^\s"'<>`\\]+$/i.test(u) ? u : ''; };
  const aiAllowed = (url) => !aiFixed() || aiEndpoint(url).toLowerCase() === aiEndpoint(aiFixed()).toLowerCase();

  /* ===== Unit relay: GenAI.mil through a Power Automate flow =====
     GenAI.mil refuses calls from a web page (CORS), so with the relay on, Ask AI never calls an AI itself. It saves the question
     (the same summary the person can preview) as an item in Ech_AIRequests. A Power Automate flow that an admin sets up holds the
     GenAI.mil key, sends the question, and writes the answer back. Echelon checks the item every few seconds. The key is never in the
     browser, a list or this code. People only read and edit the items they wrote (the list checker sets that); site owners see all.
     The flow also caps questions per person, so a changed browser cannot get round the cap shown here. */
  const AI_CAP = 20, AI_POLL_MS = 3000, AI_WAIT_MS = 180000, AI_MAX_PROMPT = 60000;
  const aiRelayHas = () => !S.missingLists.has(L.aireq);
  const aiRelay = () => !!orgCfg().aiRelay && aiRelayHas();
  const aiCap = () => { const n = num(orgCfg().aiCap); return n >= 1 && n <= 200 ? n : AI_CAP; };
  const aiMeId = () => num((S.realMe || S.me || {}).Id);
  // Questions this person asked in the last 24 hours (the flow counts the same window).
  const aiUsed = () => { const since = Date.now() - 864e5; return (S.aireq || []).filter(r => num(r.AskedById) === aiMeId() && Date.parse(r.AskedAt || r.Created || '') > since).length; };
  // The newest good answer: it carries what is left of the unit's daily GenAI.mil credits and any key warning.
  const aiLatest = () => (S.aireq || []).filter(r => r.AnsweredAt && r.Status === 'Done').sort((a, b) => String(b.AnsweredAt).localeCompare(String(a.AnsweredAt)))[0] || null;
  const aiWait = (ms) => new Promise(res => setTimeout(res, ms));
  const aiPoll = async (id, waitEl = 'ai-wait', maxMs = AI_WAIT_MS) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      await aiWait(AI_POLL_MS);
      const w = $(waitEl); if (w) w.textContent = `Waiting for GenAI.mil... ${Math.round((Date.now() - t0) / 1000)}s`;
      let it = null; try { it = (await spItem(L.aireq, id)).item; } catch (e) { if (e.status === 404) return { Status: 'Error', Error: 'The question was removed before it was answered.' }; continue; }
      if (/^(Done|Error|Limited)$/.test(it.Status || '')) return it;
    }
    return null;
  };
  const aiAskRelay = async (q) => {
    if (aiUsed() >= aiCap()) { S.aiErr = `You have asked ${aiCap()} questions in the last 24 hours, the most this site allows. Try again later.`; render(); return; }
    const ctx = aiContext(), me = S.realMe || S.me;
    const hist = (S.aiChat || []).slice(-6).flatMap(x => [{ role: 'user', content: x.q }, { role: 'assistant', content: x.a }]);
    const sys = { role: 'system', content: aiSys() + '\n\n' + ctx.text }, ask = { role: 'user', content: q };
    let prompt = JSON.stringify([sys, ...hist, ask]);
    if (prompt.length > AI_MAX_PROMPT) prompt = JSON.stringify([sys, ask]); // drop the earlier turns first
    if (prompt.length > AI_MAX_PROMPT) { S.aiErr = 'That is too much to send at once. Untick some of the boxes above (your teams\' tasks is the biggest) and ask again.'; render(); return; }
    S.aiBusy = true; S.aiErr = ''; render();
    try {
      const it = await spCreate(L.aireq, { Title: `Ask AI: ${me.Title}`.slice(0, 250), Kind: 'Ask', Prompt: prompt, Status: 'Waiting', AskedById: num(me.Id), AskedByName: me.Title, AskedAt: new Date().toISOString(), HasCUI: ctx.cui > 0 });
      (S.aireq = S.aireq || []).push(it);
      const r = await aiPoll(it.Id);
      if (r) Object.assign(it, r);
      if (!r) S.aiErr = 'No answer after 3 minutes. The unit relay (a Power Automate flow) may be off or failing. Your question is saved; let your Echelon admin know.';
      else if (r.Status === 'Done' && String(r.Answer || '').trim()) { aiPush(q, String(r.Answer).trim()); S.aiQ = ''; }
      else if (r.Status === 'Limited') S.aiErr = r.Error || 'The unit has used its GenAI.mil limit for now. Try again later.';
      else S.aiErr = `GenAI.mil could not answer: ${r.Error || 'no details came back'}${r.RequestId ? ` (request id ${r.RequestId}, for a support ticket)` : ''}`;
    } catch (e) {
      const m = String(e && e.message || e);
      S.aiErr = /\((403|401)\)/.test(m) ? `You cannot save in ${L.aireq}. Ask an admin to run Who can open Echelon > Fix it, or the list checker.` : `Could not send the question: ${m}`;
    }
    S.aiBusy = false; render();
  };
  // Admin card: turn the relay on, set the cap, and the setup steps for the flow.
  const aiRelayCard = () => {
    const has = aiRelayHas(), on = !!orgCfg().aiRelay, last = aiLatest();
    const step = (t) => `<li>${t}</li>`;
    return `<div class="card" id="airelay-card"><div class="ch"><h3>Ask AI through GenAI.mil (unit relay)</h3>${onChip(on)}</div>
      <div class="muted">GenAI.mil does not take calls from a web page, so Echelon sends questions through a Power Automate flow that holds your GenAI.mil key. When this is on, Ask AI saves each question in ${L.aireq}, the flow answers it, and nobody types a key into Echelon. GenAI.mil is approved for IL5, CUI and PII, not PHI. CUI tasks are still left out unless the person ticks them.</div>
      ${!has ? `<div class="focus" style="font-size:13px">The ${L.aireq} list is not on this site yet. Open the list checker and press Add what's missing, then come back here.</div>` : ''}
      ${orgCfgOk() ? `<div class="row"><button type="button" class="btn ${on ? '' : 'pri'}" id="airelay-tog" ${has || on ? '' : 'disabled'}>${on ? 'Turn the relay off' : 'Turn the relay on'}</button><span class="muted">${on ? (has ? 'On: Ask AI goes through the flow for everyone.' : 'On, but the list is missing, so Ask AI uses each person\'s own link.') : 'Off: Ask AI uses each person\'s own GenAI link, as before.'}</span></div>
      <div class="row"><label for="airelay-cap" class="muted">Questions per person per 24 hours</label><input id="airelay-cap" class="inp" type="number" min="1" max="200" style="width:90px" value="${aiCap()}" /><button type="button" class="btn sm" id="airelay-capsave">Save</button><span class="muted">Put the same number in the flow.</span></div>
      <div class="row"><button type="button" class="btn ${orgCfg().aiRoster ? '' : 'pri'}" id="airoster-tog" ${on && has || orgCfg().aiRoster ? '' : 'disabled'}>${orgCfg().aiRoster ? 'Turn roster files off' : 'Turn roster files on'}</button><span class="chip t-amb">Test</span><span class="muted">${orgCfg().aiRoster ? 'On: leads can hand GenAI.mil a roster or tracker file in Update from a roster.' : 'Lets leads hand GenAI.mil a roster or tracker file (CSV, Excel or text) in Update from a roster. Needs the relay on.'}</span></div>` : '<div class="muted">Add the Config column on Ech_Settings with the list checker first.</div>'}
      ${last && last.CreditsLeft != null && last.CreditsLeft !== '' ? `<div class="muted" id="airelay-credits">GenAI.mil credits left today: ${num(last.CreditsLeft)} (after the answer at ${esc(String(last.AnsweredAt).slice(11, 16))} UTC).</div>` : ''}
      ${last && last.KeyWarning ? `<div class="focus" id="airelay-keywarn" style="font-size:13px">${esc(last.KeyWarning)}</div>` : ''}
      <details><summary>How to set up the flow (about 30 minutes)</summary><ol style="font-size:13px">
        ${step('Before you start: ask your Power Platform admins whether the HTTP action is allowed in your environment and get a Power Automate Premium license for the flow owner. Brief your ISSM: SharePoint to GenAI.mil, IL5 to IL5, CUI and PII, no PHI.')}
        ${step(`Press Add what's missing in the list checker. It makes ${L.aireq} so each person only reads the questions they asked.`)}
        ${step('Keep the key out of Echelon. Either save it as the only line of a text file in your own OneDrive (for example Apps/Echelon/genai-key.txt, never shared), or paste it into the flow in step 5. With the file, a new key means replacing the file, not editing the flow.')}
        ${step(`New automated cloud flow, trigger SharePoint "When an item is created" on this site, list ${L.aireq}. Then "Get items" on the same list, filtered to items created in the last 24 hours by the same person (Created By, which nobody can change), and a Condition: if the count is more than ${aiCap()}, update the item to Status Limited with a short Error and stop.`)}
        ${step('Get the key: OneDrive for Business "Get file content using path", or a Compose holding the key. Open its Settings and turn on Secure inputs and Secure outputs.')}
        ${step('HTTP action: POST https://api.genai.mil/v1/chat/completions, headers Content-Type application/json and Authorization Bearer followed by the key, body {"model": "gemini-3.1-flash-lite-withtools", "messages": json(Prompt), "max_tokens": 800}, or 8000 when Kind is Roster (roster answers are long). Turn on Secure inputs and Secure outputs. Retry policy: exponential, 3 times. Set Configure run after on the next steps so failures are handled too.')}
        ${step('If the status code is 200: update the item with Status Done, Answer = the first choice\'s message content, Model, CreditsUsed and CreditsLeft from the X-RateLimit-Credits-Used and X-RateLimit-Remaining-Credits-Day headers, RequestId from x-request-id, AnsweredAt = utcNow(). If X-Stark-Key-Expiring-Soon is true, also set KeyWarning to "GenAI.mil key expires " plus X-Stark-Key-Expires-At.')}
        ${step('If it is 429: Status Limited, Error "GenAI.mil limit reached. Try again in N seconds" from Retry-After. Anything else: Status Error, Error = the status code and error message, RequestId, AnsweredAt.')}
        ${step(`A second flow, scheduled daily, deletes ${L.aireq} items older than 7 days so CUI and PII do not stay in the list.`)}
        ${step('Add a co-owner to both flows so they keep running when you PCS. Then turn the relay on here and ask Ask AI a test question.')}
      </ol><div class="muted" style="font-size:12px">The full walkthrough, with every expression, is docs/genai-relay.md in the Echelon repository.</div></details></div>`;
  };
  const wireAiAdm = () => {
    on('airelay-tog', async () => { const v = !orgCfg().aiRelay; await saveOrgCfg({ aiRelay: v }); await loadAll(); toast(v ? 'The GenAI.mil relay is on. Ask AI now goes through the flow.' : 'The relay is off. Ask AI uses each person\'s own link again.'); });
    on('airoster-tog', async () => { const v = !orgCfg().aiRoster; await saveOrgCfg({ aiRoster: v }); await loadAll(); toast(v ? 'Roster files are on (test). Leads see Send to GenAI.mil in Update from a roster.' : 'Roster files are off'); });
    on('airelay-capsave', async () => { const n = num($('airelay-cap').value); if (!(n >= 1 && n <= 200)) return toast('Use a number from 1 to 200'); await saveOrgCfg({ aiCap: n }); render(); toast(`Saved: ${n} questions per person per 24 hours. Put the same number in the flow.`); });
  };

  const aiTaskLine = (t, who) => {
    const d = daysLeft(t.DueDate);
    return `- [T${t.Id}] ${t.Title}${t.IsCUI ? ' [CUI]' : ''}${who ? ' | ' + who : ''} | ${t.Status || 'Open'} | ${t.Priority || 'Normal'}${t.Lane ? ' | ' + t.Lane : ''}${t.DueDate ? ` | due ${localDay(t.DueDate)}${d != null ? (d < 0 ? ` (${-d} days late)` : d === 0 ? ' (today)' : ` (in ${d} days)`) : ''}` : ''}`;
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
    if (p.recall) out.push(...aiRecallText());
    if (p.cal && S.absences) {
      const end = addDays(14), who = isLead() ? new Set(scopedMembers().map(m => num(m.Id)).concat(num(me.Id))) : new Set([num(me.Id)]);
      const l = S.absences.filter(a => who.has(num(a.MemberId)) && endOf(a) >= day && startOf(a) <= end).sort(byStart).slice(0, 80);
      const name = (id) => { const m = (S.allMembers || S.members).find(x => num(x.Id) === num(id)); return m ? m.Title : 'someone'; };
      out.push('', `Calendar, next 14 days (${l.length}):`, ...(l.length ? l.map(a => `- ${name(a.MemberId)}: ${a.Kind}, ${startOf(a)}${endOf(a) !== startOf(a) ? ' to ' + endOf(a) : ''}${a.StartTime ? ' ' + a.StartTime + (a.EndTime ? '-' + a.EndTime : '') : ''}`) : ['- nothing']));
    }
    return { text: out.join('\n'), cui };
  };
  const AI_SYS = 'You help a member of a military work center use Echelon, their task and team app. Answer only from the summary you are given and say when it does not hold the answer. Be short and plain. Use 24-hour time.';
  const aiSys = () => AI_SYS + AI_EDIT_SYS; // the change rules live in 12-aiedit.js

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
    if (aiRelay()) return aiAskRelay(q);
    const c = aiCfg(); if (!c) return;
    if (!aiAllowed(c.url)) { S.aiErr = `Your Echelon admins only allow ${aiFixed()}. Open Settings to switch to it.`; render(); return; }
    const ctx = aiContext();
    const hist = (S.aiChat || []).slice(-6).flatMap(x => [{ role: 'user', content: x.q }, { role: 'assistant', content: x.a }]);
    const body = { model: c.model || 'default', messages: [{ role: 'system', content: aiSys() + '\n\n' + ctx.text }, ...hist, { role: 'user', content: q }] };
    S.aiBusy = true; S.aiErr = ''; render();
    try {
      const r = await fetch(aiEndpoint(c.url), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.key }, body: JSON.stringify(body) });
      const raw = await r.text();
      if (!r.ok) throw new Error(`The AI said ${r.status} ${r.statusText || ''}: ${raw.slice(0, 600)}`);
      let j = null; try { j = JSON.parse(raw); } catch (e) {}
      const a = aiText(j) || (j ? '' : raw);
      if (!a) throw new Error('The AI answered, but Echelon could not find the text in its reply: ' + raw.slice(0, 600));
      aiPush(q, String(a).trim());
      S.aiQ = '';
    } catch (e) {
      const m = String(e && e.message || e);
      S.aiErr = /Failed to fetch|NetworkError|Load failed/i.test(m) ? `Could not reach ${aiEndpoint(c.url)}. Check the address. If it is right, the GenAI may not allow calls from this SharePoint site (CORS) or a web filter is blocking it. (${m})` : m;
    }
    S.aiBusy = false; render();
  };

  const renderAi = () => {
    const c = aiCfg(), relay = aiRelay();
    const head = `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Ask AI"><div class="ch"><h3>Ask AI</h3><button type="button" class="btn sm" id="md-close">Close</button></div>`;
    if (!relay && (!c || S.aiSetup)) {
      const v = c || {};
      return head + `<div class="muted" style="font-size:13px">Connect your own GenAI. The address, model and key are kept only in this browser, under your sign-in. They are never saved to SharePoint, a backup or an export. Disconnect removes them. The AI can suggest changes, and nothing saves until you tick them and press Save.</div>
        <div class="f"><label for="ai-url">GenAI address</label><input id="ai-url" class="inp" maxlength="300" placeholder="https://your-genai/api/v1" value="${esc(aiFixed() || v.url || '')}" ${aiFixed() ? 'readonly aria-readonly="true"' : ''} /></div>
        ${aiFixed() ? '<div class="muted" id="ai-fixed" style="font-size:12px">Your Echelon admins set this address. It is the only one Ask AI can use on this site.</div>' : ''}
        <div class="muted" style="font-size:12px">Echelon sends to the address plus /chat/completions (the common OpenAI style), unless the address already ends with it.</div>
        <div class="fg"><div class="f"><label for="ai-model">Model</label><input id="ai-model" class="inp" maxlength="120" placeholder="model name from your GenAI" value="${esc(v.model || '')}" /></div>
        <div class="f"><label for="ai-key">API key</label><input id="ai-key" class="inp" type="password" autocomplete="off" maxlength="500" placeholder="${v.key ? 'saved, leave blank to keep it' : 'paste your key'}" /></div></div>
        <div class="row"><button type="button" class="btn pri" id="ai-connect">${c ? 'Save' : 'Connect'}</button>${c ? '<button type="button" class="btn" id="ai-cancel">Cancel</button>' : ''}</div></div></div>`;
    }
    const p = aiPick(), ctx = aiContext(p);
    const box = (k, l) => `<label class="opt"><input type="checkbox" data-aipick="${k}" ${p[k] ? 'checked' : ''}/> ${l}</label>`;
    const chat = (S.aiChat || []).map((x, k) => `<div class="ai-q"><b>You:</b> ${esc(x.q)}</div>${x.a ? `<div class="ai-a">${esc(x.a).replace(/\n/g, '<br>')}</div>` : ''}${aiPlanHtml(x, k)}`).join('');
    const used = relay ? aiUsed() : 0, warn = relay && isAdmin() && aiLatest() && aiLatest().KeyWarning;
    return head + (relay ? `<div class="muted" style="font-size:13px" id="ai-relay">Asks GenAI.mil through your unit's relay. Your question and the summary below are saved in ${L.aireq}, where only you and the site owners can read them, and removed after a week. The AI can suggest changes; nothing saves until you tick them. ${used} of ${aiCap()} questions used in the last 24 hours.</div>${warn ? `<div class="focus" style="font-size:13px">${esc(aiLatest().KeyWarning)}</div>` : ''}` : `<div class="muted" style="font-size:13px">Connected to ${esc(c.url)}${c.model ? ' (' + esc(c.model) + ')' : ''}. The AI only sees the summary below and can only answer.</div>`) + `
      <div class="row" style="flex-wrap:wrap">${box('mine', 'My tasks')}${box('gave', 'Tasks I handed out')}${isLead() ? box('team', 'My teams\' tasks') : ''}${box('roll', 'Roll call')}${isLead() && rcOn() ? box('recall', 'Recalls') : ''}${box('cal', 'Calendar')}${box('cui', 'CUI tasks')}</div>
      ${ctx.cui ? `<div class="muted" style="font-size:12px">${ctx.cui} CUI task${ctx.cui === 1 ? '' : 's'} included (titles only). Only use a GenAI that is approved for CUI.</div>` : '<div class="muted" style="font-size:12px">CUI tasks are left out. Tick CUI tasks only if this GenAI is approved for CUI.</div>'}
      ${!relay && !aiAllowed(c.url) ? `<div class="focus" id="ai-notok" style="font-size:13px">Your Echelon admins only allow ${esc(aiFixed())}. Open Settings to switch to it.</div>` : ''}
      <details class="ai-prev"><summary>See exactly what will be sent</summary><pre id="ai-ctx" style="white-space:pre-wrap;max-height:240px;overflow:auto;font-size:12px">${esc(aiSys() + '\n\n' + ctx.text)}</pre></details>
      ${chat ? `<div class="ai-chat" aria-live="polite">${chat}</div>` : ''}
      ${S.aiErr ? `<div class="err" role="alert" id="ai-err" style="color:#b00020;font-size:13px;white-space:pre-wrap">${esc(S.aiErr)}</div>` : ''}
      <div class="f"><label for="ai-q">Your question</label><textarea id="ai-q" placeholder="What is due this week? Move my CBT task to Friday.">${esc(S.aiQ || '')}</textarea></div>
      ${S.aiBusy && relay ? '<div class="muted" id="ai-wait" role="status">Waiting for GenAI.mil... 0s</div>' : ''}
      <div class="row"><button type="button" class="btn pri" id="ai-ask" ${S.aiBusy ? 'disabled' : ''}>${S.aiBusy ? 'Asking...' : 'Ask'}</button>
      ${chat ? '<button type="button" class="btn" id="ai-clear">Start over</button>' : ''}
      ${relay ? '' : '<button type="button" class="btn sm" id="ai-edit">Settings</button><button type="button" class="btn sm" id="ai-off">Disconnect</button>'}</div></div></div>`;
  };

  const wireAi = () => {
    wireAiAdm(); wireTuAi(); wireAiEdit();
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
