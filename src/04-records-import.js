  /* ===================== Import: records for each person =====================
     The roster import (Work center > Import roster) also reads, for each person: "duties" (additional duties), "accounts",
     "feedback" (session dates), "training" (upgrade training) and "other" (any other work info, label and value).
     Several GenAI answers can be pasted together; the same person in two of them is merged.
     Re-importing updates what is there and never makes duplicates. An import never deletes anything. */
  const IMP_KINDS = [['info', 'Personnel info'], ['duties', 'Additional duties'], ['accounts', 'Accounts'], ['feedback', 'Feedback sessions'], ['training', 'Upgrade training'], ['other', 'Other info']];
  const IMP_REC_LIST = { duties: 'duties', accounts: 'accts', feedback: 'perf', training: 'training' };
  const impArr = (v) => Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : typeof v === 'string' && v.trim() ? v.split(/[;\n]/).map(x => x.trim()).filter(Boolean) : [];
  const impTxt = (v, n) => String(v == null ? '' : v).trim().replace(/\s+/g, ' ').slice(0, n || 120);
  // A value by any of a few key names, ignoring case, spaces and punctuation.
  const impKey = (o, ...ks) => { if (!o || typeof o !== 'object') return undefined; for (const k of ks) { const hit = Object.keys(o).find(x => x.toLowerCase().replace(/[^a-z]/g, '') === k); if (hit != null && o[hit] != null && String(o[hit]).trim() !== '') return o[hit]; } return undefined; };
  const impNum = (v) => v == null || String(v).trim() === '' || isNaN(Number(v)) ? undefined : Math.max(0, Math.min(999, Math.round(Number(v))));
  const impYes = (v) => v === undefined ? undefined : v === true || /^(true|yes|y|1|on file|signed)$/i.test(String(v).trim());
  const impD = (v) => impDay(v) || undefined;
  const impOne = (v, list) => { const s = impTxt(v, 40).toLowerCase(); return s ? list.find(x => x.toLowerCase() === s) || list.find(x => x.toLowerCase().startsWith(s)) || '' : ''; };
  const impClean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));
  const impAccSt = (v) => { const s = impTxt(v, 40), w = s.match(/^wait(?:ing)?\s+(?:on|for)\s+(.+)$/i);
    if (w) return /^(me|member|them|person|user|individual)$/i.test(w[1].trim()) ? 'Waiting on me' : `Waiting on ${w[1].trim().slice(0, 30)}`;
    return impOne(s, ACC_ST) || (/not ?need|n\/a|none/i.test(s) ? 'Not needed' : /expir|lock|disab|revok/i.test(s) ? 'Expired' : /pend|wait|submit|process|request/i.test(s) ? 'Pending' : /activ|open|good|current|yes/i.test(s) ? 'Active' : ''); };
  const impLvl = (v) => { const s = impTxt(v, 30); const m = s.match(/\b([3579])\b|([3579])-?(?:level|lvl)/i); return m ? `${m[1] || m[2]}-level` : s ? 'Other' : ''; };
  const impRec = (p) => {
    const r = { duties: [], accounts: [], feedback: [], training: [], other: {} };
    impArr(impKey(p, 'duties', 'additionalduties', 'duty')).forEach(d => { if (typeof d === 'string') d = { duty: d };
      const duty = impTxt(impKey(d, 'duty', 'name', 'title'), 120); if (duty) r.duties.push(impClean({ Duty: duty, StartDate: impD(impKey(d, 'start', 'startdate', 'appointed', 'since')), EndDate: impD(impKey(d, 'end', 'enddate', 'until')), Letter: impYes(impKey(d, 'letter', 'appointmentletter')) })); });
    impArr(impKey(p, 'accounts', 'account')).forEach(a => { if (typeof a === 'string') a = { account: a };
      const acc = impTxt(impKey(a, 'account', 'name', 'type', 'system'), 40); if (!acc) return;
      r.accounts.push(impClean({ Account: acc, Status: impAccSt(impKey(a, 'status', 'state')), Expires: impD(impKey(a, 'expires', 'ends', 'enddate', 'renew', 'renews', 'expiration', 'due')), Note: impTxt(impKey(a, 'note', 'notes'), 200), LastLogin: impD(impKey(a, 'lastlogin', 'loggedin', 'lastloggedin', 'lastlogon')) })); });
    impArr(impKey(p, 'feedback', 'feedbacks', 'feedbacksessions')).forEach(f => { const date = impD(impKey(f, 'date', 'doneon', 'done', 'on'));
      const k0 = impTxt(impKey(f, 'kind', 'type'), 40); if (date) r.feedback.push({ Kind: impOne(k0, PERF_K) || (/\beor\b|end of/i.test(k0) ? 'Final' : /mid/i.test(k0) ? 'Midterm' : /request/i.test(k0) ? 'Requested' : 'Other'), DoneOn: date }); });
    impArr(impKey(p, 'training', 'upgradetraining', 'ugt')).forEach(t => { const lvl = impLvl(impKey(t, 'level', 'skilllevel', 'for', 'upgradeto')); if (!lvl) return;
      r.training.push(impClean({ Level: lvl, Status: impOne(impKey(t, 'status'), TR_ST) || undefined, StartDate: impD(impKey(t, 'start', 'startdate', 'entered', 'enteredtraining', 'datentered')),
        CDCDone: impNum(impKey(t, 'cdcdone', 'volumesdone')), CDCTotal: impNum(impKey(t, 'cdctotal', 'volumes', 'volumestotal')), TasksDone: impNum(impKey(t, 'tasksdone', 'coredone', 'coretasksdone')),
        TasksTotal: impNum(impKey(t, 'taskstotal', 'coretotal', 'coretaskstotal')), CheckedOn: impD(impKey(t, 'checked', 'checkedon', 'lastcheck')), Note: impTxt(impKey(t, 'note', 'notes'), 200) })); });
    const o = impKey(p, 'other', 'otherinfo');
    if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).slice(0, 40).forEach(k => { const v = impTxt(o[k], 200), l = impTxt(k, 60); if (l && v) r.other[l] = v; });
    return r;
  };
  const impRecMerge = (a, b) => { ['duties', 'accounts', 'feedback', 'training'].forEach(k => a[k].push(...b[k])); Object.assign(a.other, b.other); return a; };
  // Other info lives on the person (Ech_Members.OtherInfo, JSON of label: value).
  const otherOf = (m) => { try { const o = JSON.parse((m && m.OtherInfo) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  // Edit person: "Label: value" lines back to JSON.
  const otherSave = (txt) => { const o = {}; String(txt || '').split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) { const k = impTxt(l.slice(0, i), 60), v = impTxt(l.slice(i + 1), 200); if (k && v) o[k] = v; } }); return Object.keys(o).length ? JSON.stringify(o).slice(0, 8000) : ''; };
  // Fields in "want" that differ from the saved item.
  const impChanged = (cur, want) => Object.fromEntries(Object.entries(want).filter(([k, v]) => typeof v === 'boolean' ? yes(cur[k]) !== v : typeof v === 'number' ? (cur[k] == null || cur[k] === '' || num(cur[k]) !== v)
    : (/^\d{4}-\d{2}-\d{2}$/.test(v) ? String(cur[k] || '').slice(0, 10) : String(cur[k] == null ? '' : cur[k]).trim()) !== v));
  /* What an import would add or change in one person's records. mid 0 = a new person (everything is added).
     Each step: { kind, label, run(m) } where m is the saved person. */
  const recPlan = (p, mid, what, cols) => {
    const r = p.rec, ops = []; if (!r || p.skip || p.upd === false) return ops;
    const on = (k) => (!what || what[k] !== false) && (k === 'other' ? !!(cols && cols.has('OtherInfo')) : recOn(IMP_REC_LIST[k]));
    const base = (m, what2) => ({ Title: `${m.Title}: ${what2}`.slice(0, 250), MemberId: num(m.Id), MemberName: m.Title, UnitId: num(m.UnitId) });
    const last = (list, key) => [...new Map(list.map(x => [String(x[key]).toLowerCase(), x])).values()]; // the same thing twice: the later one wins
    if (on('duties')) last(r.duties, 'Duty').forEach(d => { const cur = mid ? dutiesOf(mid).find(x => String(x.Duty || '').toLowerCase() === d.Duty.toLowerCase()) : null;
      if (!cur) ops.push({ kind: 'duties', label: `Add duty ${d.Duty}`, run: (m) => spCreate(L.duties, Object.assign(base(m, d.Duty), { StartDate: '', EndDate: '', Letter: false }, d, { UpdatedBy: asWho() })) });
      else { const ch = impChanged(cur, Object.assign({}, d, { Duty: undefined })); delete ch.Duty; if (Object.keys(ch).length) ops.push({ kind: 'duties', label: `Update duty ${d.Duty}`, run: () => spUpdate(L.duties, cur.Id, Object.assign(ch, { UpdatedBy: asWho() })) }); } });
    if (on('accounts')) last(r.accounts, 'Account').forEach(a => { const cur = mid ? (S.accts || []).filter(x => num(x.MemberId) === num(mid) && String(x.Account || '').toLowerCase() === a.Account.toLowerCase()).sort((x, y) => num(y.Id) - num(x.Id))[0] : null;
      const want = Object.assign({}, a); delete want.Account; if (!hasCol(S.accts || [], 'LastLogin')) delete want.LastLogin;
      if (!cur) ops.push({ kind: 'accounts', label: `Add account ${a.Account}${a.Status ? ' (' + a.Status + ')' : ''}`, run: (m) => spCreate(L.accts, Object.assign(base(m, a.Account), { Account: a.Account, Status: '', Expires: '', Note: '' }, want, { UpdatedBy: asWho() })) });
      else { const ch = impChanged(cur, want); if (Object.keys(ch).length) ops.push({ kind: 'accounts', label: `Update account ${a.Account}`, run: () => spUpdate(L.accts, cur.Id, Object.assign(ch, { UpdatedBy: asWho() })) }); } });
    if (on('feedback')) r.feedback.filter((f, i, l) => l.findIndex(x => x.Kind === f.Kind && x.DoneOn === f.DoneOn) === i).forEach(f => {
      if (mid && perfOf(mid).some(x => x.Kind === f.Kind && String(x.DoneOn || '').slice(0, 10) === f.DoneOn)) return;
      ops.push({ kind: 'feedback', label: `Add ${f.Kind} feedback ${f.DoneOn}`, run: (m) => spCreate(L.perf, Object.assign(base(m, f.Kind), f, { RecordedBy: asWho() })) }); });
    if (on('training')) last(r.training, 'Level').forEach(t => { const cur = mid ? (S.training || []).filter(x => num(x.MemberId) === num(mid) && x.Level === t.Level).sort((x, y) => num(y.Id) - num(x.Id))[0] : null;
      if (!cur) ops.push({ kind: 'training', label: `Add ${t.Level} training`, run: (m) => spCreate(L.training, Object.assign(base(m, `${t.Level} training`), { Status: 'In training', StartDate: '', CDCDone: null, CDCTotal: null, TasksDone: null, TasksTotal: null, CheckedOn: todayStr(), Note: '' }, t, { UpdatedBy: asWho() })) });
      else { const ch = impChanged(cur, t); delete ch.Level; if (Object.keys(ch).length) ops.push({ kind: 'training', label: `Update ${t.Level} training`, run: () => spUpdate(L.training, cur.Id, Object.assign(ch, { UpdatedBy: asWho() })) }); } });
    if (on('other') && Object.keys(r.other).length) { const m0 = mid ? S.allMembers.find(x => num(x.Id) === num(mid)) : null, had = otherOf(m0), next = Object.assign({}, had, r.other);
      const ch = Object.keys(r.other).filter(k => had[k] !== r.other[k]);
      if (ch.length) ops.push({ kind: 'other', label: `Other info: ${ch.join(', ')}`, run: (m) => spUpdate(L.members, m.Id, { OtherInfo: JSON.stringify(Object.assign(otherOf(S.allMembers.find(x => num(x.Id) === num(m.Id)) || m), r.other)).slice(0, 8000) }) }); }
    return ops;
  };
  // Which kinds of data this import has (for the "What to import" boxes).
  const impHas = (I) => IMP_KINDS.filter(([k]) => I.people.some(p => k === 'info' ? Object.keys(p.info || {}).length || p.arrives : p.rec && (k === 'other' ? Object.keys(p.rec.other).length : p.rec[k].length)));
  const impWhatOk = (I, k) => !I.what || I.what[k] !== false;
  const impInfoDiff = (I, p, IC) => impWhatOk(I, 'info') ? impDiff(p, IC) : {};
  const impInfoNew = (I, p, IC) => impWhatOk(I, 'info') ? Object.fromEntries(Object.entries(p.info || {}).filter(([c]) => IC.has(c))) : {};
  // Run every record step for one saved person. Returns how many were saved.
  const recApply = async (I, p, mid, IC, btn) => { const m = S.allMembers.find(x => num(x.Id) === num(mid)); if (!m) return 0; let n = 0;
    for (const op of recPlan(p, mid, I.what, IC)) { if (btn) btn.textContent = `Saving records ${n + 1}...`; await op.run(m); n++; }
    return n; };
  const recChip = (I, p, mid, IC) => { const ops = recPlan(p, mid, I.what, IC); if (!ops.length) return '';
    const by = {}; ops.forEach(o => { by[o.kind] = (by[o.kind] || 0) + 1; });
    const nm = { duties: ['duty', 'duties'], accounts: ['account', 'accounts'], feedback: ['feedback date', 'feedback dates'], training: ['training', 'training'], other: ['other info', 'other info'] };
    return `<span class="chip t-blue" title="${esc(ops.map(o => o.label).join('\n'))}">${esc(Object.keys(by).map(k => `${by[k]} ${nm[k][by[k] > 1 ? 1 : 0]}`).join(', '))}</span>`; };
  // Several GenAI answers pasted together: every top-level { ... } is read.
  const jsonBlocks = (text) => { const s = String(text || '').replace(/```(json)?/gi, ''), out = []; let d = 0, st = -1, q = false, e = false;
    for (let i = 0; i < s.length; i++) { const c = s[i];
      if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; }
      if (c === '"') { if (d > 0) q = true; continue; }
      if (c === '{') { if (!d) st = i; d++; } else if (c === '}' && d) { d--; if (!d && st >= 0) { out.push(s.slice(st, i + 1)); st = -1; } } }
    return out; };
