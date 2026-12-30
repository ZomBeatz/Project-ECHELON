  /* ===== Feedback (Ech_Feedback): anyone sends a bug, idea or question from inside Echelon; admins read, mark and reply ===== */
  const FB_KINDS = ['Bug', 'Feature', 'Question', 'Other'], FB_ST = ['New', 'Seen', 'Planned', 'Done', 'Won\'t do'];
  const fbOn = () => !S.missingLists.has(L.feedback);
  const fbMine = (x) => String(x.FromEmail || '').toLowerCase() === String((S.realMe || S.me || {}).Email || '').toLowerCase();
  const fbNew = () => isAdmin() && fbOn() ? (S.feedback || []).filter(x => (x.Status || 'New') === 'New').length : 0;
  // Zomello: when the feedback link is a Zomello board, admins can copy feedback as Zomello cards and paste them on the board.
  const isZomello = () => /zomello/i.test(fbUrl());
  const fbZomello = (items) => JSON.stringify({ zomello: 1, cards: items.map(x => ({
    title: String(x.Title || '').slice(0, 120),
    description: `From: ${x.FromName || 'someone'}${x.Created ? `, ${String(x.Created).slice(0, 10)}` : ''}\nType: ${x.Kind || 'Other'}\n\n${x.Details || ''}`,
    labels: [{ Bug: 'Bug', Feature: 'Feature', Question: 'Question' }[x.Kind] || 'Idea'], priority: 'medium' })) }, null, 1);
  // A Zomello form link (https://host/form/<token>) can take cards straight from here, through Zomello's JSON form API.
  const zmForm = () => { const m = fbUrl().match(/^(https:\/\/[^/]+)\/form\/([A-Za-z0-9_-]+)/); return m ? { base: m[1] + '/form/' + m[2] } : null; };
  // The text question on a Zomello form that asks for details, if it has one: a long text question first, then any text question whose label asks to describe or detail.
  const zmDetQ = (info, typeQ) => { const qs = (info.questions || []).filter(q => q !== typeQ && !['choice', 'checks', 'date', 'number', 'email'].includes(q.type));
    const asks = (q) => /detail|describ|explain|issue|problem|bug|feature|feedback|comment|tell us|what happened|suggest/i.test(q.label || '');
    return qs.find(q => /long|para|textarea/i.test(q.type || '') && asks(q)) || qs.find(asks) || qs.find(q => /long|para|textarea/i.test(q.type || '')) || null; };
  // mark: set each one to Seen after it goes (the admin button). A suggestion sent the moment someone presses Send is saved as Seen instead.
  const zmSend = async (items, mark = true) => {
    const f = zmForm(); if (!f) throw new Error('not a form link');
    const sig = () => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined); // never keep Send waiting on a network that blocks the form
    const info = await (await fetch(f.base + '/info', { credentials: 'omit', referrerPolicy: 'no-referrer', signal: sig() }).then(r => { if (!r.ok) throw new Error('form ' + r.status); return r; })).json();
    const typeQ = (info.questions || []).find(q => /type|kind/i.test(q.label || ''));
    let sent = 0;
    for (const x of items) {
      const answers = {}; if (typeQ) { const want = x.Kind || 'Other', ops = typeQ.options || [], opt = ops.find(o => String(o).toLowerCase() === want.toLowerCase()) || ops.find(o => /other/i.test(o));
        if (opt || !ops.length) answers[typeQ.id] = opt || want; else if (typeQ.required) answers[typeQ.id] = ops[0]; }
      // The form's own details question (like "Please detail your issue") gets what the person wrote, so their words reach the card.
      const detQ = zmDetQ(info, typeQ), det = String(x.Details || '').trim() || String(x.Title || '').trim();
      if (detQ && det) answers[detQ.id] = det.slice(0, 4000);
      // Questions the form requires that Echelon has no answer for get a plain filler, so the card still goes through.
      (info.questions || []).filter(q => q.required && answers[q.id] === undefined).forEach(q => { const ops = q.options || [];
        const v = q.type === 'choice' ? ops[0] : q.type === 'checks' ? ops.slice(0, 1) : q.type === 'date' ? todayStr() : q.type === 'number' ? '0' : q.type === 'email' ? null : 'Sent from Echelon';
        if (v !== null && v !== undefined) answers[q.id] = v; });
      const r = await fetch(f.base + '/json', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: sig(), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: x.FromName || 'Echelon user', what: String(x.Title || '').slice(0, 200), details: String(x.Details || '').slice(0, 4000), answers, source: 'echelon' }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || ('Zomello said ' + r.status));
      if (mark) await spUpdate(L.feedback, x.Id, { Status: 'Seen' }); sent++;
    }
    return sent;
  };
  const renderFeedback = () => {
    if (!fbOn()) return `<div class="solo"><div class="card"><h3>Suggestions</h3><div class="focus" style="font-size:13px">The Ech_Feedback list is not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to add it with the list checker.'}</div>${fbUrl() ? `<div class="row"><a class="btn" href="${esc(fbUrl())}" target="_blank" rel="noopener">Send feedback another way</a></div>` : ''}</div></div>`;
    const all = (S.feedback || []).slice().sort((a, b) => num(b.Id) - num(a.Id)), list = isAdmin() ? all : all.filter(fbMine);
    const f = S.fbFilter || 'open', shown = list.filter(x => f === 'all' || (f === 'open' ? !['Done', 'Won\'t do'].includes(x.Status || 'New') : (x.Status || 'New') === f));
    const item = (x) => `<div class="card fb-item" data-fb="${x.Id}">
        <div class="ch"><div><span class="chip t-blue">${esc(x.Kind || 'Other')}</span> <b>${esc(x.Title)}</b></div><span class="chip ${(x.Status || 'New') === 'New' ? 't-amb' : (x.Status === 'Done' ? 't-grn' : '')}">${esc(x.Status || 'New')}</span></div>
        <div class="muted" style="font-size:12px">${esc(x.FromName || '')}${x.Created ? `, ${esc(fmtDay(String(x.Created).slice(0, 10)))}` : ''}</div>
        <div style="white-space:pre-wrap">${esc(x.Details || '')}</div>
        ${x.Reply ? `<div class="fb-reply"><b>${esc(x.RepliedBy || 'Admin')}:</b> <span style="white-space:pre-wrap">${esc(x.Reply)}</span></div>` : ''}
        ${isAdmin() ? `<div class="row"><select class="sel" data-fbst="${x.Id}" style="width:auto" aria-label="Status">${FB_ST.map(s => `<option ${s === (x.Status || 'New') ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
          <input class="inp" data-fbrep="${x.Id}" style="flex:1;min-width:200px" placeholder="Reply (the sender sees it here)" value="${esc(x.Reply || '')}" aria-label="Reply" /><button type="button" class="btn sm" data-fbsave="${x.Id}">Save</button></div>` : ''}
      </div>`;
    return `<div class="ch"><div><h2 style="font-size:21px">Suggestions</h2>${isAdmin() ? '' : '<div class="muted">Only you and the admins see what you send.</div>'}</div></div>
      <div class="cols2"><div class="stk">
        <div class="card"><h3>Send a suggestion</h3>
          <div class="fg"><div class="f"><label for="fb-kind">Type</label><select id="fb-kind" class="sel">${FB_KINDS.map(k => `<option>${k}</option>`).join('')}</select></div>
          <div class="f"><label for="fb-title">In a few words</label><input id="fb-title" class="inp" maxlength="200" /></div></div>
          <div class="f"><label for="fb-det">Details</label><textarea id="fb-det" style="height:120px" placeholder="What happened or what you would like. Steps to repeat a problem help. No CUI or PII."></textarea></div>
          <div class="row"><button type="button" class="btn pri" id="fb-send">Send</button>${fbUrl() && !isZomello() ? `<a class="btn" href="${esc(fbUrl())}" target="_blank" rel="noopener">Or use the feedback form</a>` : ''}</div>
        </div></div>
      <div class="stk">${isAdmin() && isZomello() && (!zmForm() || fbNew()) ? `<div class="card"><div class="row"><button type="button" class="btn pri" id="fb-zm">Send ${fbNew()} new to Zomello</button><span class="muted">${zmForm() ? 'Suggestions go to your Zomello form by themselves when someone presses Send. These could not reach it then. This sends them now, or copies them for you to paste if Zomello still cannot be reached.' : 'Copies the new feedback as Zomello cards and opens your board. Paste it there to add them.'} They are marked Seen here.</span></div></div>` : ''}<div class="row"><b>${isAdmin() ? 'Everyone\'s feedback' : 'What you sent'}</b><div class="seg">${[['open', 'Open'], ['New', 'New'], ['Done', 'Done'], ['all', 'All']].map(([k, l]) => `<button type="button" data-fbf="${k}" aria-selected="${f === k}">${l}</button>`).join('')}</div></div>
        ${shown.map(item).join('') || '<div class="muted">Nothing here.</div>'}</div></div>`;
  };
