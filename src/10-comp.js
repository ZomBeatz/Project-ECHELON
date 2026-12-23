  /* ===================== Comp days (Ech_CompDays) =====================
     A lead adds the comp days someone earned: when, how many, why, and an optional use-by date. Using one is a Calendar
     entry of kind Comp day. A full-day entry counts each work day in it; an entry with times counts half a day, or a whole
     day at 6 hours or more. Days used come off the earned days that run out first. Earned days past their use-by date drop off.
     The person sees their own; leads see the people under them (canProfile). */
  const COMP = 'Comp day';
  const cpOn = () => !S.missingLists.has(L.comp);
  const cpN = (n) => String(Math.round(num(n) * 2) / 2);
  const cpDays = (n) => `${cpN(n)} ${Math.abs(num(n)) === 1 ? 'day' : 'days'}`;
  const cpMember = (mid) => (S.allMembers || S.members).find(m => num(m.Id) === num(mid));
  const cpCan = (m) => !!m && (isLead() || isAdmin()) && canProfile(m); // may add or remove earned days for m
  const cpSees = (m) => !!m && (num(m.Id) === num(S.me.Id) || canProfile(m));
  const cpGrants = (mid) => (S.comp || []).filter(r => num(r.MemberId) === num(mid));
  // What each Comp day entry uses, a day at a time. alt: { skip: entry id left out, add: an entry not saved yet }.
  const cpUses = (mid, alt) => {
    const m = cpMember(mid), uid = m ? num(m.UnitId) : 0, out = [];
    const list = (S.absences || []).filter(a => a.Kind === COMP && !a._ext && num(a.MemberId) === num(mid) && !(alt && alt.skip && num(a.Id) === num(alt.skip)));
    if (alt && alt.add) list.push(alt.add);
    for (const a of list) {
      if (a.StartTime) { const s = toMin(a.StartTime), e = toMin(a.EndTime), h = s !== null && e !== null && e > s ? (e - s) / 60 : 4; out.push({ day: startOf(a), n: h >= 6 ? 1 : 0.5, a }); continue; }
      let d = startOf(a); const end = endOf(a) < d ? d : endOf(a);
      for (let i = 0; i < 92 && d <= end; i++, d = shiftDay(d, 1)) if (isWorkDay(uid, d)) out.push({ day: d, n: 1, a });
    }
    return out.sort((x, y) => x.day.localeCompare(y.day));
  };
  const cpCalc = (mid, alt) => {
    const today = todayStr();
    const grants = cpGrants(mid).map(r => { const d = Math.max(0, num(r.Days)); return { r, on: String(r.EarnedOn || '').slice(0, 10), by: String(r.UseBy || '').slice(0, 10), days: d, left: d }; })
      .sort((a, b) => (a.by || '9999').localeCompare(b.by || '9999') || a.on.localeCompare(b.on) || num(a.r.Id) - num(b.r.Id));
    const uses = cpUses(mid, alt); let over = 0;
    for (const u of uses) {
      let need = u.n;
      for (const g of grants) { if (need <= 0) break; if (g.left <= 0 || (g.by && g.by < u.day)) continue; const t = Math.min(g.left, need); g.left -= t; need -= t; }
      over += need;
    }
    const sum = (l, f) => l.reduce((a, x) => a + f(x), 0), live = grants.filter(g => !g.by || g.by >= today);
    const soon = live.filter(g => g.by && g.left > 0).sort((a, b) => a.by.localeCompare(b.by))[0] || null;
    return { grants, uses, over, earned: sum(grants, g => g.days), used: sum(uses.filter(u => u.day <= today), u => u.n), planned: sum(uses.filter(u => u.day > today), u => u.n),
      lapsed: sum(grants.filter(g => g.by && g.by < today), g => g.left), left: sum(live, g => g.left) - over, soon };
  };
  const cpHas = (c) => c.grants.length > 0 || c.uses.length > 0;
  const cpTiles = (c) => `<div class="tiles cp-tiles"><div class="tile"><b class="${c.left < 0 ? 'cp-neg' : ''}">${cpN(c.left)}</b><span>Left</span></div><div class="tile"><b>${cpN(c.earned)}</b><span>Earned</span></div><div class="tile"><b>${cpN(c.used)}</b><span>Used</span></div>${c.planned ? `<div class="tile"><b>${cpN(c.planned)}</b><span>On the calendar</span></div>` : ''}${c.lapsed ? `<div class="tile"><b>${cpN(c.lapsed)}</b><span>Ran out</span></div>` : ''}</div>`;
  const cpSoon = (c) => c.soon ? `<div class="muted cp-soon" style="font-size:13px">${esc(cpDays(c.soon.left))} to use by ${esc(fmtDay(c.soon.by))}</div>` : '';
  const cpPeople = () => S.members.filter(m => cpSees(m) && num(m.Id) !== num(S.me.Id)).sort(byLastName);
  // The Comp days card on the Calendar.
  const cpCard = () => {
    if (!cpOn()) return isAdmin() ? `<div class="card" id="cp-card"><h3>Comp days</h3><div class="focus" style="font-size:13px">The ${L.comp} list is not on this site yet. Open Admin, then the list checker, and press Add what's missing.</div></div>` : '';
    const mine = cpCalc(S.me.Id), lead = isLead() || isAdmin(), rows = lead ? cpPeople().map(m => ({ m, c: cpCalc(m.Id) })).filter(x => cpHas(x.c)) : [];
    if (!cpHas(mine) && !lead) return '';
    return `<div class="card" id="cp-card"><div class="ch"><h3>Comp days</h3><div class="row">${lead && cpPeople().some(cpCan) ? '<button type="button" class="btn sm" data-act="cpAdd">Add earned</button>' : ''}${cpHas(mine) ? `<button type="button" class="btn sm" data-cpuse="${num(S.me.Id)}">Use one</button><button type="button" class="btn sm" data-cpwho="${num(S.me.Id)}">History</button>` : ''}</div></div>
      ${cpHas(mine) ? cpTiles(mine) + cpSoon(mine) : ''}
      ${lead ? (rows.length ? `${cpHas(mine) ? '<h4 class="cp-h">Your people</h4>' : ''}<div class="tscroll"><table class="tt cp-t"><thead><tr><th>Person</th><th>Earned</th><th>Used</th><th>Left</th><th>Use by</th></tr></thead><tbody>
        ${rows.map(({ m, c }) => `<tr><td><button type="button" class="lnk" data-cpwho="${num(m.Id)}">${esc(m.Title)}</button></td><td>${cpN(c.earned)}</td><td>${cpN(c.used + c.planned)}</td><td>${c.left < 0 ? `<span class="chip t-red">${cpN(c.left)}</span>` : `<b>${cpN(c.left)}</b>`}</td><td>${c.soon ? `${esc(fmtDay(c.soon.by))} <span class="muted">(${esc(cpN(c.soon.left))})</span>` : '<span class="muted">-</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="muted" style="font-size:13px">No comp days on record for your people.</div>`) : ''}</div>`;
  };
  // One person's comp days, or the form to add earned days (S.modal.add).
  const renderComp = () => {
    const md = S.modal, close = '<button type="button" class="btn sm" id="md-close">Close</button>';
    if (md.add) {
      const ppl = cpPeople().filter(cpCan), sel = num(md.mid) || (ppl[0] ? num(ppl[0].Id) : 0);
      return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Add comp days earned"><div class="ch"><h3>Add comp days earned</h3>${close}</div>
        ${ppl.length ? `<div class="fg"><div class="f"><label for="cp-who">Who</label><select id="cp-who" class="sel">${ppl.map(m => `<option value="${m.Id}" ${num(m.Id) === sel ? 'selected' : ''}>${esc(m.Title)}</option>`).join('')}</select></div>
          <div class="f"><label for="cp-on">Earned on</label><input id="cp-on" type="date" class="inp" value="${todayStr()}" /></div>
          <div class="f"><label for="cp-days">Days</label><input id="cp-days" type="number" class="inp" min="0.5" max="30" step="0.5" value="1" /></div>
          <div class="f"><label for="cp-by">Use by (optional)</label><input id="cp-by" type="date" class="inp" /></div></div>
          <div class="f"><label for="cp-why">What for</label><input id="cp-why" class="inp" maxlength="150" placeholder="Worked the weekend exercise" /></div>
          <div class="row"><button type="button" class="btn pri" id="cp-save">Add</button></div>` : '<div class="muted">Nobody under you to add comp days for.</div>'}</div></div>`;
    }
    const m = cpMember(md.mid); if (!m || !cpSees(m)) return '';
    const c = cpCalc(m.Id), can = cpCan(m), me = num(m.Id) === num(S.me.Id), today = todayStr();
    const gRow = (g) => `<tr><td>${esc(fmtDay(g.on))}</td><td>${cpN(g.days)}</td><td>${esc(g.r.Reason || '')}</td><td>${g.by ? `${esc(fmtDay(g.by))}${g.by < today ? (g.left > 0 ? ' <span class="chip t-amb">ran out</span>' : '') : ''}` : '<span class="muted">-</span>'}</td><td>${cpN(g.left)}</td><td>${can ? `<button type="button" class="lnk" data-cpdel="${g.r.Id}">Remove</button>` : ''}</td></tr>`;
    const byEntry = []; c.uses.forEach(u => { const k = `${u.a.Id}|${u.a._day || ''}`, x = byEntry.find(y => y.k === k); if (x) { x.n += u.n; x.last = u.day; } else byEntry.push({ k, a: u.a, n: u.n, first: u.day, last: u.day }); });
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Comp days for ${esc(m.Title)}"><div class="ch"><h3>Comp days: ${esc(me ? 'you' : m.Title)}</h3>${close}</div>
      ${cpTiles(c)}${cpSoon(c)}
      <h4 class="cp-h">Earned</h4>${c.grants.length ? `<div class="tscroll"><table class="tt cp-t" id="cp-earned"><thead><tr><th>Earned</th><th>Days</th><th>What for</th><th>Use by</th><th>Left</th><th></th></tr></thead><tbody>${c.grants.slice().sort((a, b) => b.on.localeCompare(a.on)).map(gRow).join('')}</tbody></table></div>` : '<div class="muted" style="font-size:13px">None yet.</div>'}
      <h4 class="cp-h">Used</h4>${byEntry.length ? `<div class="cp-used" id="cp-used">${byEntry.reverse().map(x => `<button type="button" class="cl-it ev-${evK(COMP)}" data-ev="${x.a.Id || ''}" ${x.a.Id ? '' : 'disabled'}><b>${esc(fmtDay(x.first))}${x.last !== x.first ? ' to ' + esc(fmtDay(x.last)) : ''}</b> <span>${esc(cpDays(x.n))}</span>${x.first > today ? ' <span class="muted">coming up</span>' : ''}</button>`).join('')}</div>` : '<div class="muted" style="font-size:13px">None yet.</div>'}
      <div class="row">${can ? `<button type="button" class="btn" data-act="cpAdd" data-id="${m.Id}">Add earned</button>` : ''}<button type="button" class="btn pri" data-cpuse="${m.Id}">Put a comp day on the calendar</button></div></div></div>`;
  };
  // Before saving a Comp day entry: true means go ahead. Asks first when it uses more than is left.
  const cpOk = (who, body, skip) => {
    if (!cpOn() || !who || body.Kind !== COMP) return true;
    const before = cpCalc(who.Id, { skip }), after = cpCalc(who.Id, { skip, add: body }), need = cpUses(who.Id, { add: body }).filter(u => u.a === body).reduce((a, u) => a + u.n, 0);
    if (after.over <= before.over) return true;
    return confirm(`${num(who.Id) === num(S.me.Id) ? 'You have' : who.Title + ' has'} ${cpDays(Math.max(0, before.left))} of comp left, and this uses ${cpDays(need)}. Save it anyway?`);
  };
