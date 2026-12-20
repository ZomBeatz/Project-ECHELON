  /* ===================== Recall and alerts (Ech_Recalls, Ech_RecallReplies) =====================
     A lead starts a recall (everyone says where they are) or an alert (everyone confirms they read it)
     for a team and every team under it. Everyone it covers sees a red bar on every page until they answer.
     Leads see who answered, by team, mark people they reached by phone, copy a summary and end it.
     In Echelon only: no email, Teams or Power Automate. While Echelon is open it checks for new recalls
     every minute and whenever the tab comes back into view. Answers are never edited: a new answer is a
     new item, and the newest one counts, so the history stays. */
  const RC_ANS = { Recall: ['Accounted for', 'En route', "Can't make it"], Alert: ['Got it'] };
  const RC_CLS = { 'Accounted for': 't-grn', 'Got it': 't-grn', 'En route': 't-amb', "Can't make it": 't-red' };
  const rcOn = () => !S.missingLists.has(L.recalls) && !S.missingLists.has(L.rreplies);
  const rcLive = () => (S.recalls || []).filter(r => !r.EndedAt).sort((a, b) => num(b.Id) - num(a.Id));
  const rcKind = (r) => r.Kind === 'Alert' ? 'Alert' : 'Recall';
  // A recall or alert can be for one building only (Ech_Recalls.Building, matched to each person's Work building without case).
  const bldgOf = (m) => String((m && m.Building) || '').trim().replace(/\s+/g, ' ');
  const rcInBldg = (r, m) => !String(r.Building || '').trim() || bldgOf(m).toLowerCase() === String(r.Building).trim().replace(/\s+/g, ' ').toLowerCase();
  const rcCovers = (r, m) => !!m && !m._boot && subtreeIds(r.UnitId).includes(num(m.UnitId)) && rcInBldg(r, m);
  const rcPeople = (r) => { const ids = subtreeIds(r.UnitId); return S.allMembers.filter(m => !m.DepartedOn && ids.includes(num(m.UnitId)) && rcInBldg(r, m)).sort(byRank); };
  const rcWhere = (r) => `${unitTitle(r.UnitId)}${String(r.Building || '').trim() ? `, building ${String(r.Building).trim()}` : ''}`;
  const rcReply = (r, mid) => (S.rreplies || []).filter(x => num(x.RecallId) === num(r.Id) && num(x.MemberId) === num(mid)).sort((a, b) => num(b.Id) - num(a.Id))[0];
  // Leads see the board for a recall that touches their area; admins see every one.
  const rcArea = () => isAdmin() ? null : areaOf(S.me, 'all');
  const rcSees = (r) => { if (isAdmin() || num(r.StartedById) === num(S.me.Id)) return true; if (!isLead()) return false; const a = rcArea(); return subtreeIds(r.UnitId).some(id => a.has(id)) || a.has(num(r.UnitId)); };
  const rcMyPeople = (r) => { const a = rcArea(); return !a || num(r.StartedById) === num(S.me.Id) || a.has(num(r.UnitId)) ? rcPeople(r) : rcPeople(r).filter(m => a.has(num(m.UnitId))); };
  const rcCanEnd = (r) => isAdmin() || num(r.StartedById) === num(S.me.Id) || (isLead() && rcArea().has(num(r.UnitId)));
  const rcTime = (s) => { const d = new Date(s || ''); if (isNaN(d)) return ''; const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); return localDay(s) === todayStr() ? t : `${fmtDay(s)} ${t}`; };
  const rcCount = (r, ppl) => { const c = { none: 0 }; ppl.forEach(m => { const a = rcReply(r, m.Id); if (!a) c.none++; else c[a.Status] = (c[a.Status] || 0) + 1; }); return c; };

  const rcAnswer = (r, m, status, note, by) => spCreate(L.rreplies, { Title: `${m.Title}: ${status}`.slice(0, 250), RecallId: num(r.Id), MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId), Status: status, Note: note || '', AnsweredAt: new Date().toISOString(), MarkedBy: by || '' });

  // The bar at the top of every page.
  const rcBar = () => {
    if (!rcOn() || !S.me || S.me._boot) return '';
    const mine = rcLive().filter(r => rcCovers(r, S.me)), edit = S.rcEdit || {};
    const bars = mine.map(r => {
      const a = rcReply(r, S.me.Id), opts = RC_ANS[rcKind(r)], k = rcKind(r);
      const board = rcSees(r) ? `<button type="button" class="btn sm" data-rcboard="${r.Id}">Open the board</button>` : '';
      if (a && !edit[r.Id]) return `<div class="rcbar rc-ok" role="status"><span><b>${k}:</b> ${esc(r.Title)}. You answered <b>${esc(a.Status)}</b> at ${esc(rcTime(a.AnsweredAt))}${a.MarkedBy ? ` (marked by ${esc(a.MarkedBy)})` : ''}.</span>
        <span class="row">${opts.length > 1 ? `<button type="button" class="btn sm" data-rcedit="${r.Id}">Change my answer</button>` : ''}${board}</span></div>`;
      return `<div class="rcbar" role="alert" id="rc-bar-${r.Id}"><div class="rcb-h"><b>${k.toUpperCase()}</b> ${esc(r.Title)}</div>
        ${r.Details ? `<div class="rcb-det">${esc(r.Details)}</div>` : ''}<div class="rcb-from">From ${esc(r.StartedByName)} at ${esc(rcTime(r.StartedAt))}. ${k === 'Alert' ? 'Confirm you read it.' : 'Say where you are.'}</div>
        <div class="row">${k === 'Recall' ? `<input class="inp" id="rc-note-${r.Id}" maxlength="250" placeholder="Status or ETA only, e.g. ETA 0745. No phone numbers or addresses." aria-label="Note with your answer" value="${esc(a && edit[r.Id] ? a.Note || '' : '')}" />` : ''}
        ${opts.map(o => `<button type="button" class="btn ${o === opts[0] ? 'pri' : ''}" data-rcans="${esc(o)}" data-id="${r.Id}">${esc(o)}</button>`).join('')}${board}</div></div>`;
    });
    // Leads also see recalls under them that do not cover them, as a slim line.
    const watch = rcLive().filter(r => !rcCovers(r, S.me) && rcSees(r)).map(r => { const ppl = rcMyPeople(r), c = rcCount(r, ppl);
      return `<div class="rcbar rc-ok" role="status"><span><b>${rcKind(r)} under way:</b> ${esc(r.Title)} (${esc(rcWhere(r))}). ${ppl.length - c.none} of ${ppl.length} answered.</span><span class="row"><button type="button" class="btn sm" data-rcboard="${r.Id}">Open the board</button></span></div>`; });
    return bars.concat(watch).join('');
  };

  const rcSummary = (r) => {
    const ppl = rcMyPeople(r), c = rcCount(r, ppl), names = (st) => ppl.filter(m => { const a = rcReply(r, m.Id); return st ? a && a.Status === st : !a; }).map(m => m.Title);
    const parts = RC_ANS[rcKind(r)].map(o => `${o} ${c[o] || 0}`).concat([`no answer ${c.none}`]).join(', ');
    return `${rcKind(r)}: ${r.Title}. ${rcWhere(r)}, started ${rcTime(r.StartedAt)} by ${r.StartedByName}${r.EndedAt ? `, ended ${rcTime(r.EndedAt)}` : ''}. ${ppl.length} people: ${parts}.`
      + (c["Can't make it"] ? ` Can't make it: ${names("Can't make it").join(', ')}.` : '') + (c['En route'] ? ` En route: ${names('En route').join(', ')}.` : '') + (c.none ? ` No answer: ${names('').join(', ')}.` : '');
  };

  // Personal phone numbers and addresses stay in the unit's official recall roster, never in Echelon. Admins set a link to it.
  const recallUrl = () => { const v = String(orgCfg().recallUrl || '').trim(); return /^https:\/\/\S+$/i.test(v) ? v : ''; };
  const recallLink = () => recallUrl() ? `<a class="btn" href="${esc(recallUrl())}" target="_blank" rel="noopener noreferrer">Open official recall roster</a>` : '';
  const rcBoard = (r) => {
    const ppl = rcMyPeople(r), c = rcCount(r, ppl), k = rcKind(r), opts = RC_ANS[k], fil = S.rcFil || '';
    const chip = (key, lbl, n, cls) => `<button type="button" class="chip ${cls}" data-rcfil="${esc(key)}" aria-pressed="${fil === key}">${esc(lbl)} ${n}</button>`;
    // Teams: every team under the recall that has people, indented, with how many answered.
    const ids = new Set(ppl.map(m => num(m.UnitId))), keep = new Set(); ids.forEach(u => { for (let i = 0, x = u; x && i < 40; i++, x = parentOf(x)) keep.add(x); });
    const rows = []; const walk = (u, d) => { if (!keep.has(u) || d > 12) return; const sub = new Set(subtreeIds(u)), tp = ppl.filter(m => sub.has(num(m.UnitId))), tc = rcCount(r, tp), p = pct(tp.length - tc.none, tp.length);
      rows.push(`<div class="lr rc-team" style="padding-left:${d * 16}px"><strong>${esc(unitTitle(u))}</strong><div class="bar"><i style="width:${p}%;${p < 50 ? 'background:#b45309' : ''}"></i></div><span>${tp.length - tc.none} of ${tp.length}${tc["Can't make it"] ? `, <b class="red">${tc["Can't make it"]} can't</b>` : ''}</span></div>`);
      S.units.filter(x => parentOf(x.Id) === u && num(x.Id) !== u).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || byTitle(a, b)).forEach(x => walk(num(x.Id), d + 1)); };
    walk(num(r.UnitId), 0);
    if (!rows.length) [...ids].forEach(u => walk(u, 0));
    const list = ppl.filter(m => { const a = rcReply(r, m.Id); return !fil || (fil === 'none' ? !a : a && a.Status === fil); });
    const can = rcCanEnd(r) || isLead();
    const mark = (m) => `<select class="sel" style="max-width:170px" data-rcmark="${m.Id}" data-id="${r.Id}" aria-label="Mark ${esc(m.Title)}"><option value="">Mark as...</option>${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    const tr = list.map(m => { const a = rcReply(r, m.Id);
      return `<tr><td>${esc(m.Title)}</td><td>${esc(unitTitle(m.UnitId))}</td><td>${a ? `<span class="chip ${RC_CLS[a.Status] || 't-blue'}">${esc(a.Status)}</span>` : '<span class="chip t-red">No answer</span>'}</td>
        <td>${a ? esc(rcTime(a.AnsweredAt)) : ''}</td><td>${a ? esc(a.Note || '') + (a.MarkedBy ? ` <span class="muted">(marked by ${esc(a.MarkedBy)})</span>` : '') : ''}</td><td>${can && num(m.Id) !== num(S.me.Id) ? mark(m) : ''}</td></tr>`; }).join('') || `<tr><td colspan="6" class="muted">Nobody here.</td></tr>`;
    return `<div class="card rc-board" id="rc-board-${r.Id}"><div class="ch"><div><h3>${k}: ${esc(r.Title)}</h3><div class="muted">${esc(unitTitle(r.UnitId))} and every team under it${String(r.Building || '').trim() ? `, only people in building ${esc(String(r.Building).trim())}` : ''}. Started by ${esc(r.StartedByName)} at ${esc(rcTime(r.StartedAt))}${r.EndedAt ? `. Ended ${esc(rcTime(r.EndedAt))}${r.EndedByName ? ` by ${esc(r.EndedByName)}` : ''}` : ''}.</div>${r.Details ? `<div style="font-size:13px">${esc(r.Details)}</div>` : ''}</div>
        <b style="font-size:20px">${ppl.length - c.none}/${ppl.length}</b></div>
      <div class="row">${chip('', 'Everyone', ppl.length, 't-blue')}${opts.map(o => chip(o, o, c[o] || 0, RC_CLS[o])).join('')}${chip('none', 'No answer', c.none, 't-red')}</div>
      <div class="stk" style="gap:5px">${rows.join('')}</div>
      <div class="scroll"><table><thead><tr><th>Name</th><th>Team</th><th>Answer</th><th>Time</th><th>Note</th><th>${can ? 'Reached another way' : ''}</th></tr></thead><tbody>${tr}</tbody></table></div>
      <div class="row"><button type="button" class="btn" data-rccopy="${r.Id}">Copy summary</button>${!r.EndedAt && rcCanEnd(r) ? `<button type="button" class="btn" data-rcend="${r.Id}">End ${k.toLowerCase()}</button>` : ''}</div></div>`;
  };

  const rcStartCard = () => {
    const scopes = scopeOpts(); if (!scopes.length) return '';
    const d = S.rcDraft || { kind: 'Recall', unit: num(scopes[0].u.Id), title: '', det: '', bldg: '' }, all = rcPeople({ UnitId: d.unit });
    const blds = [...new Map(all.filter(m => bldgOf(m)).map(m => [bldgOf(m).toLowerCase(), bldgOf(m)])).values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const bldg = blds.find(b => b.toLowerCase() === String(d.bldg || '').toLowerCase()) || '', who = rcPeople({ UnitId: d.unit, Building: bldg }), n = who.length;
    return `<div class="card" id="rc-start"><h3>Start a recall or alert</h3>
      <div class="muted">Everyone in the team you pick, and every team under it, sees a red bar on every page of Echelon until they answer. It only reaches people who open Echelon: call the people who don't answer and mark them here.</div>
      <div class="seg" role="radiogroup" aria-label="Kind"><button type="button" data-rckind="Recall" aria-selected="${d.kind === 'Recall'}">Recall: everyone says where they are</button><button type="button" data-rckind="Alert" aria-selected="${d.kind === 'Alert'}">Alert: everyone confirms they read it</button></div>
      <div class="f"><label for="rc-unit">Who</label><select id="rc-unit" class="sel">${scopes.map(x => `<option value="${x.u.Id}" ${num(x.u.Id) === num(d.unit) ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)} and under</option>`).join('')}</select></div>
      ${blds.length ? `<div class="f"><label for="rc-bldg">Building</label><select id="rc-bldg" class="sel"><option value="">Every building (${all.length})</option>${blds.map(b => `<option value="${esc(b)}" ${b === bldg ? 'selected' : ''}>Only building ${esc(b)} (${all.filter(m => bldgOf(m).toLowerCase() === b.toLowerCase()).length})</option>`).join('')}</select>
        <div class="muted" style="font-size:12px">From each person's Work building in Edit person.${all.length - all.filter(m => bldgOf(m)).length ? ` ${all.length - all.filter(m => bldgOf(m)).length} here have no building set and are left out when you pick one.` : ''}${bldg ? ' <button type="button" class="lnk" id="rc-mails">Copy their emails</button> to also send it in Outlook.' : ''}</div></div>` : ''}
      <div class="f"><label for="rc-title">Message</label><input id="rc-title" class="inp" maxlength="200" value="${esc(d.title)}" placeholder="${d.kind === 'Recall' ? 'e.g. Recall exercise. Report to the squadron by 0800.' : 'e.g. Base closed today for weather. Stay home.'}" /></div>
      <div class="f"><label for="rc-det">Details (optional)</label><textarea id="rc-det" class="inp" rows="2" maxlength="1000">${esc(d.det)}</textarea></div>
      ${S.rcConfirm ? `<div class="focus" style="font-size:13px">Send this ${d.kind.toLowerCase()} to ${n} ${n === 1 ? 'person' : 'people'} in ${esc(unitTitle(d.unit))}${bldg ? `, building ${esc(bldg)}` : ''}?</div>
        <div class="row"><button type="button" class="btn pri" id="rc-go">Yes, start it</button><button type="button" class="btn" id="rc-no">Cancel</button></div>`
        : `<div class="row"><button type="button" class="btn pri" id="rc-ask">Start ${d.kind.toLowerCase()}</button></div>`}</div>`;
  };

  const renderRecall = () => {
    const seg = `<div class="seg"><button type="button" data-actab="take" aria-selected="false">Roll call</button><button type="button" data-actab="trends" aria-selected="false">Trends and forecast</button><button type="button" data-actab="recall" aria-selected="true">Recall</button></div>`;
    const head = `<div class="ch"><div><h2 style="font-size:21px">Recall and alerts</h2><div class="muted">Reach everyone under you fast, see who answered, and follow up on who didn't.</div></div><div class="row">${recallLink()}${seg}</div></div>`;
    if (!rcOn()) return `${head}<div class="solo"><div class="card"><h3>Recall</h3><div class="focus" style="font-size:13px">The Ech_Recalls and Ech_RecallReplies lists are not on this site yet. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing.' : 'Ask a site owner to run the list checker.'}</div></div></div>`;
    const live = rcLive().filter(rcSees), past = (S.recalls || []).filter(r => r.EndedAt && rcSees(r)).sort((a, b) => num(b.Id) - num(a.Id)).slice(0, 5);
    const pick = S.rcOpen && (S.recalls || []).find(r => num(r.Id) === num(S.rcOpen) && rcSees(r));
    return `${head}<div class="stk">${live.map(rcBoard).join('')}${pick && pick.EndedAt ? rcBoard(pick) : ''}${rcStartCard()}
      ${past.length ? `<div class="card"><h3>Earlier</h3>${past.map(r => { const ppl = rcMyPeople(r), c = rcCount(r, ppl); return `<div class="ch gq"><span><button type="button" class="lnk" data-rcboard="${r.Id}">${rcKind(r)}: ${esc(r.Title)}</button> <span class="muted">${esc(unitTitle(r.UnitId))}, ${esc(rcTime(r.StartedAt))}</span></span><span class="muted">${ppl.length - c.none} of ${ppl.length} answered</span></div>`; }).join('')}</div>` : ''}</div>`;
  };

  // Checks for new recalls and answers without a full reload. Never re-draws while someone is typing.
  const rcSig = () => JSON.stringify(rcLive().map(r => [r.Id, (S.rreplies || []).filter(x => num(x.RecallId) === num(r.Id)).length]));
  const rcPoll = async () => {
    if (!S.me || document.visibilityState === 'hidden' || S.rcBusy || !rcOn()) return;
    S.rcBusy = true;
    try {
      const before = S.rcLast || rcSig();
      S.recalls = (await fullRead('recalls')).slice().sort((a, b) => num(a.Id) - num(b.Id));
      if (rcLive().length) S.rreplies = (await (sync.rreplies && !sync.rreplies.noDelta ? deltaRead('rreplies') : fullRead('rreplies'))).slice().sort((a, b) => num(a.Id) - num(b.Id));
      const now = rcSig(), el = document.activeElement, typing = el && root.contains(el) && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !S.modal;
      if (now !== before && !typing && !S.modal) { S.rcLast = now; render(); } else if (now === before) S.rcLast = now;
    } catch (e) {} finally { S.rcBusy = false; }
  };
