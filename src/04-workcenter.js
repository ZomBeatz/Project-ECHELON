  /* ===== GAL lookup through SharePoint's people picker (stays inside the tenant) ===== */
  // DoD GAL display names look like "ASHBY, IRIS A SSgt USAF ACC 99 XS/SCOO". We turn that into "SSgt Iris Ashby".
  const RANKS = ['Brig Gen', 'Maj Gen', 'Lt Gen', 'Lt Col', '2d Lt', '2nd Lt', '1st Lt', 'CMSgt', 'SMSgt', 'MSgt', 'TSgt', 'SSgt', 'SrA', 'A1C', 'Amn', 'AB', 'Capt', 'Maj', 'Col', 'Gen', 'CIV', 'CTR'];
  const titleCase = (w) => String(w).toLowerCase().replace(/(^|[\s\-'])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bMc([a-z])/g, (m, a) => 'Mc' + a.toUpperCase());
  const parseGal = (display) => {
    const raw = String(display || '').trim(), m = raw.match(/^([^,]+),\s*(.+)$/);
    if (!m) return { name: raw, rank: '' };
    const last = titleCase(m[1].trim()), rest = m[2].trim();
    let rank = '', at = rest.length;
    RANKS.forEach(r => [r, r.toUpperCase()].forEach(alt => {
      const hit = rest.match(new RegExp('(^|\\s)' + alt.replace(/ /g, '\\s+') + '(?=\\s|$)'));
      if (hit && hit.index < at) { at = hit.index; rank = r === '2nd Lt' ? '2d Lt' : r; }
    }));
    const first = titleCase((rest.slice(0, at).trim().split(/\s+/)[0]) || '');
    const name = rank === 'CIV' || rank === 'CTR' ? `${first} ${last} (${rank})` : [rank, first, last].filter(Boolean).join(' ');
    return { name: name.trim(), rank, first, last };
  };
  const galSearch = async (q) => {
    const r = await fetch(`${siteUrl}/_api/SP.UI.ApplicationPages.ClientPeoplePickerWebServiceInterface.clientPeoplePickerSearchUser`, {
      method: 'POST', credentials: 'same-origin',
      headers: { Accept: 'application/json;odata=verbose', 'Content-Type': 'application/json;odata=verbose', 'X-RequestDigest': await getDigest() },
      body: JSON.stringify({ queryParams: { __metadata: { type: 'SP.UI.ApplicationPages.ClientPeoplePickerQueryParameters' }, AllowEmailAddresses: true, AllowMultipleEntities: false, AllUrlZones: false, MaximumEntitySuggestions: 20, PrincipalSource: 15, PrincipalType: 1, QueryString: q } })
    });
    if (!r.ok) throw new Error(`GAL search failed (${r.status})`);
    const j = await r.json(), raw = (j.d && j.d.ClientPeoplePickerSearchUser) || j.value || '[]';
    return (typeof raw === 'string' ? JSON.parse(raw) : raw).filter(e => !e.EntityType || e.EntityType === 'User').map(e => {
      const ed = e.EntityData || {};
      const email = String(ed.Email || (/@/.test(e.Description || '') ? e.Description : '') || String(e.Key || '').split('|').pop() || '').toLowerCase().trim();
      return { email, key: e.Key || '', display: e.DisplayText || '', dept: ed.Department || '', name: parseGal(e.DisplayText).name };
    }).filter(g => /@/.test(g.email));
  };
  // Is this GAL entry in your unit? Looks for the unit (from Import roster) in the GAL name and office, ignoring spaces and dots.
  const flat = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const inGalUnit = (g) => { const us = galUnit().split(',').map(flat).filter(Boolean); if (!us.length) return false; const hay = flat(g.display) + '|' + flat(g.dept); return us.some(u => hay.includes(u)); };
  const onRoster = (email) => S.allMembers.find(m => String(m.Email || '').toLowerCase().trim() === String(email).toLowerCase().trim());

  /* ===== Work center setup (NCOIC): People board, Teams and seats, Settings ===== */
  const roleFromTitle = (s) => /ncoic/i.test(s) ? 'NCOIC' : /supervisor|lead|chief/i.test(s) ? 'Supervisor' : 'Member';
  const byTitle = (a, b) => String(a.Title).localeCompare(String(b.Title));
  const unitOptsFor = (sel, top, except) => (top && !orgScope() ? `<option value="0">(Top level)</option>` : '') + S.units.filter(u => num(u.Id) !== num(except) && inOrg(u.Id)).map(u => `<option value="${u.Id}" ${num(u.Id) === num(sel) ? 'selected' : ''}>${esc(u.Title)}</option>`).join('');
  const holderOpts = (sel) => `<option value="0">(Vacant)</option>` + S.members.filter(m => inOrg(m.UnitId) || num(m.Id) === num(sel)).sort(byRank).map(m => `<option value="${m.Id}" ${num(m.Id) === num(sel) ? 'selected' : ''}>${esc(m.Title)}</option>`).join('');
  const ROLES = ['Member', 'Supervisor', 'NCOIC'];

  const renderOrg = () => {
    if (S.plan === undefined) S.plan = planLoad();
    const tabs = orgScope() ? [['people', 'Chart']] : [['people', 'Chart'], ['structure', 'Table'], ['import', 'Import a roster']];
    if (orgScope()) S.orgTab = 'people';
    const seg = `<div class="seg" role="tablist" aria-label="Org chart">${tabs.map(([k, l]) => `<button type="button" role="tab" data-act="orgTab" data-tab="${k}" aria-selected="${S.orgTab === k}">${l}</button>`).join('')}</div>`;
    const pane = S.orgTab === 'import' ? renderImport : S.orgTab === 'structure' ? renderStructure : renderChart;
    return `<div class="ch"><h2 style="font-size:21px">Org chart</h2>${seg}</div>` + (S.orgTab === 'import' ? pane() : planView(() => planBar() + pane()));
  };

  const galHits = () => `${S.galNote ? `<div class="muted">${esc(S.galNote)}</div>` : ''}` + S.gal.map((g, i) => {
    const have = onRoster(g.email);
    return `<div class="gal-row"><div class="grow"><strong>${esc(g.name)}</strong> <span class="muted">${esc(g.email)}</span><div class="muted" style="font-size:12px">${esc(g.display)}</div></div>
      ${have ? `<span class="chip ${have.DepartedOn ? 't-amb' : 't-grn'}">${have.DepartedOn ? 'Departed' : 'On roster'}</span>` : `<button type="button" class="btn sm pri" data-gal="${i}">Add</button>`}</div>`;
  }).join('');
  const galFixes = () => S.galFix.length ? `<div class="card" style="background:var(--soft)"><h4>Names that differ from the GAL (${S.galFix.length})</h4>${S.galFix.map((f, i) => `<div class="gal-row"><div class="grow">${esc(f.m.Title)} <span class="muted">to</span> <strong>${esc(f.name)}</strong><div class="muted" style="font-size:12px">${esc(f.display)}</div></div><button type="button" class="btn sm" data-galfix="${i}">Use GAL name</button></div>`).join('')}${S.galFix.length > 1 ? '<div><button type="button" class="btn sm pri" data-galfix="all">Use all GAL names</button></div>' : ''}</div>` : (S.galFixNote ? `<div class="muted">${esc(S.galFixNote)}</div>` : '');

  /* Incoming: people coming to a team who are not here yet (arrival date ahead) or have no DAF365 account in the GAL yet (no email).
     Each team box has an Incoming spot under its people; gains not yet given to a team wait in "Incoming, not placed yet" (UnitId 0).
     Drag them to a team, or change Team in Edit person. Once they have an email and their arrival date passes, they are regular members. */
  const isIncoming = (m) => !!m && !m.DepartedOn && (!String(m.Email || '').trim() || String(m.ArrivalDate || '').slice(0, 10) > todayStr());
  const incomingIn = (uid) => S.allMembers.filter(m => isIncoming(m) && num(m.UnitId) === num(uid)).sort(byRank);
  const incSub = (m) => [String(m.ArrivalDate || '').slice(0, 10) > todayStr() ? `Arrives ${fmtDay(m.ArrivalDate)}` : '', !String(m.Email || '').trim() ? 'Not in the GAL yet' : '', m.AFSC || ''].filter(Boolean).join(' · ');
  /* Incoming lists fold. A list with more than 3 people starts folded; each list remembers what you last chose (ech-inc). Key 'pool' or a team id. */
  const incOpen = (k, n) => { try { const v = JSON.parse(localStorage.getItem('ech-inc') || '{}'); if (typeof v[k] === 'boolean') return v[k]; } catch (e) {} return n <= 3; };
  const incSet = (k, on) => { try { const v = JSON.parse(localStorage.getItem('ech-inc') || '{}'); v[k] = !!on; localStorage.setItem('ech-inc', JSON.stringify(v)); } catch (e) {} };
  const ocSave = () => { try { localStorage.setItem('ech-oc', JSON.stringify([...S.collapsed].filter(x => typeof x === 'number'))); } catch (e) {} };
  const ocInit = () => { if (S.ocDone) return; S.ocDone = true;
    try { const v = JSON.parse(localStorage.getItem('ech-oc') || 'null'); if (Array.isArray(v)) v.forEach(x => S.collapsed.add(num(x))); } catch (e) {} };
  // Org chart: Structure (every team, on the left) and the team you pick (on the right). In the team, each sub-team is a box with its
  // seats on top and its people below; on a big roster, teams two levels down show as small cards you open.
  const renderChart = () => {
    ocInit();
    const wl = workload(), live = activeAssignments(), depCol = hasCol(S.allMembers, 'DepartedOn'), R = S.planReal || S, V = S.planV;
    const ids = new Set(S.units.filter(u => inOrg(u.Id) || (V && V.fresh.has(num(u.Id)))).map(u => num(u.Id))), scoped = !!orgScope(), big = S.members.length >= 60;
    const kidsOf = (pid) => S.units.filter(u => num(u.ParentUnitId) === num(pid) && num(u.Id) !== num(pid)).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || byTitle(a, b));
    const roots = S.units.filter(u => ids.has(num(u.Id)) && (!num(u.ParentUnitId) || !ids.has(num(u.ParentUnitId)))).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || byTitle(a, b));
    const subtree = (uid) => { const out = [num(uid)]; for (let i = 0; i < out.length; i++) kidsOf(out[i]).forEach(k => out.push(num(k.Id))); return out; };
    const cntIn = (members, uid) => { const st = subtree(uid); return members.filter(m => st.includes(num(m.UnitId))).length; };
    const realTitle = (id) => (R.units.find(u => num(u.Id) === num(id)) || {}).Title || 'Not placed yet';
    const leadName = (uid) => { const s = leadSeats(uid)[0], a = s && live.find(x => num(x.PositionId) === num(s.Id) && x.AssignType === 'Primary'), m = a && S.members.find(x => num(x.Id) === num(a.MemberId)); return m ? m.Title : ''; };
    const prow = (m, sub, inSeat) => {
      const p = wl.people.find(x => num(x.m.Id) === num(m.Id)), r = roleOf(m), picked = S.orgPick && S.orgPick.has(num(m.Id)), was = V && V.moved.has(num(m.Id)) ? V.moved.get(num(m.Id)) : null;
      const q = `${m.Title} ${m.Email} ${r} ${sub || ''}`.toLowerCase();
      return `<button type="button" class="prow ocrow ${isCivOrCtr(m) ? 'civ' : ''} ${picked ? 'picked' : ''} ${was != null ? 'chg' : ''}" draggable="true" data-act="person" data-id="${m.Id}" data-q="${esc(q)}" ${S.orgPick ? `aria-pressed="${!!picked}"` : ''} aria-label="${S.orgPick ? 'Select' : planOn() ? 'Move' : 'Edit'} ${esc(m.Title)}">
        <span class="dot" style="background:${p ? p.band.color : 'transparent'}" ${p ? `title="${p.band.label} ${p.util}%"` : 'aria-hidden="true"'}></span>
        <span class="grow">${esc(m.Title)}${sub ? `<span class="muted" style="display:block;font-size:11px">${esc(sub)}</span>` : ''}${was != null ? `<span class="ofrom">from ${esc(realTitle(was))}</span>` : ''}</span>
        ${r !== 'Member' && !sub && !inSeat ? `<span class="chip t-blue">${esc(roleName(m))}</span>` : ''}
        ${p ? `<span class="muted pct">${p.util}%</span>` : ''}</button>`;
    };
    const hdrCount = (u) => { const n = cntIn(S.members, u.Id), was = V && !isTmp(u.Id) ? (() => { const st = (() => { const out = [num(u.Id)]; for (let i = 0; i < out.length; i++) R.units.filter(k => num(k.ParentUnitId) === out[i] && num(k.Id) !== out[i]).forEach(k => out.push(num(k.Id))); return out; })(); return R.members.filter(m => st.includes(num(m.UnitId))).length; })() : n;
      return `${n} ${n === 1 ? 'person' : 'people'}${was !== n ? ` (was ${was})` : ''}`; };
    const compact = (u) => { const k = kidsOf(u.Id), T = wl.teams.find(x => x.team === u.Title), l = leadName(u.Id);
      return `<div class="obox ocard ${V && V.fresh.has(num(u.Id)) ? 'onew' : ''}" data-drop="${u.Id}">
        <div class="obox-h"><button type="button" class="lnk grow" data-act="osel" data-id="${u.Id}" title="Open ${esc(u.Title)}"><strong>${esc(u.Title)}</strong></button><span class="oh-sub">${hdrCount(u)}</span>
          <button type="button" class="oadd" data-act="addTo" data-id="${u.Id}" aria-label="Add to or change ${esc(u.Title)}">+</button></div>
        <div class="obox-b"><div>${l ? `<span class="muted">Lead</span> ${esc(l)}` : '<span class="nolead">No lead</span>'}</div><div class="muted" style="font-size:12px">${[k.length ? `${k.length} ${k.length === 1 ? 'team' : 'teams'} under it` : '', T ? T.band.label : ''].filter(Boolean).join(' · ')}</div></div></div>`; };
    const box = (u, lvl) => {
      if (big && lvl >= 2) return compact(u);
      const held = new Set(), leads = leadSeats(u.Id), duty = S.positions.filter(p => num(p.UnitId) === num(u.Id) && !yes(p.IsLead)).sort(byTitle);
      const auto = (p) => /^(Lead|Deputy), /.test(p.Title);
      const seatRow = (p, label) => {
        const here = live.filter(a => num(a.PositionId) === num(p.Id));
        const pr = here.find(a => a.AssignType === 'Primary'), cover = here.filter(a => a.AssignType !== 'Primary');
        here.forEach(a => held.add(num(a.MemberId)));
        const who = (a) => S.members.find(m => num(m.Id) === num(a.MemberId));
        return `<div class="srow"><button type="button" class="lnk sl" data-act="seat" data-id="${p.Id}" title="${esc(p.Title)}">${esc(label)}${label === 'Lead' || label === 'Deputy' || label === 'Team lead' ? (auto(p) ? '' : ` · ${esc(p.Title)}`) : ''}</button>
          ${pr && who(pr) ? prow(who(pr), '', true) : `<button type="button" class="vacant" data-act="seat" data-id="${p.Id}">Vacant, click to fill</button>`}
          ${cover.filter(who).map(a => prow(who(a), `${a.AssignType}${a.EndDate ? ' until ' + fmtDay(a.EndDate) : ''}`)).join('')}</div>`;
      };
      const seatHtml = (leads.length ? leads.map((p, i) => seatRow(p, isTL(p) ? 'Team lead' : i ? 'Deputy' : 'Lead')).join('') : `<button type="button" class="vacant" data-act="setLead" data-id="${u.Id}">No lead yet, click to set one</button>`)
        + (duty.length ? `<details class="duty"><summary>Duty positions (${duty.length})</summary>${duty.map(p => seatRow(p, p.Title)).join('')}</details>` : '');
      const people = S.members.filter(m => num(m.UnitId) === num(u.Id) && !held.has(num(m.Id)) && !isIncoming(m)).sort(byRank), inc = incomingIn(u.Id);
      const incHtml = !inc.length ? '' : `<div class="sum-w">${scoped && !inOrg(u.Id) ? '' : `<span class="sum-acts oinc-acts"><button type="button" class="lnk" data-act="incNew" data-id="${u.Id}" aria-label="Add someone incoming to ${esc(u.Title)}">+ Add</button></span>`}<details class="oinc" data-inc="${u.Id}" ${incOpen(String(u.Id), inc.length) ? 'open' : ''}><summary class="oinc-h"><span>Incoming (${inc.length})</span></summary>${inc.map(m => prow(m, incSub(m))).join('')}</details></div>`;
      const kids = kidsOf(u.Id), shut = S.collapsed.has(num(u.Id)), T = wl.teams.find(x => x.team === u.Title);
      return `<div class="obox ${V && V.fresh.has(num(u.Id)) ? 'onew' : ''} ${lvl ? '' : 'otop'}" data-drop="${u.Id}">
        <div class="obox-h">
          <button type="button" class="otog" data-act="ocol" data-id="${u.Id}" aria-expanded="${!shut}" aria-label="${shut ? 'Expand' : 'Collapse'} ${esc(u.Title)}">${shut ? '▸' : '▾'}</button>
          ${lvl ? `<button type="button" class="lnk grow oname" data-act="ocol" data-id="${u.Id}" aria-expanded="${!shut}" title="${shut ? 'Show' : 'Fold'} ${esc(u.Title)}"><strong>${esc(u.Title)}</strong></button>` : `<strong class="grow">${esc(u.Title)}</strong>`}
          <span class="oh-sub">${hdrCount(u)}${T ? ` · ${T.band.label}` : ''}</span>
          <button type="button" class="oadd" data-act="addTo" data-id="${u.Id}" title="Add people, a team under it or a level above it, set its lead, or rename, move, merge or split it" aria-label="Add to or change ${esc(u.Title)}">+ Add or change</button>
        </div>
        ${shut ? '' : `<div class="obox-b">${!lvl && ids.has(num(u.ParentUnitId)) ? `<div class="muted" style="font-size:12px">Reports to <button type="button" class="lnk" data-act="osel" data-id="${u.ParentUnitId}">${esc(unitTitle(u.ParentUnitId))}</button></div>` : ''}${seatHtml}${people.map(m => prow(m)).join('')}${!people.length && !held.size ? '<div class="muted" style="font-size:12px">No one here yet. Use + to add people or drag them here.</div>' : ''}${incHtml}</div>
        ${kids.length ? `<div class="okids">${kids.map(k => box(k, lvl + 1)).join('')}</div>` : ''}`}
      </div>`;
    };
    const lost = scoped ? [] : S.members.filter(m => !ids.has(num(m.UnitId)) && !isIncoming(m)).sort(byRank);
    const pool = scoped ? [] : S.allMembers.filter(m => isIncoming(m) && !ids.has(num(m.UnitId))).sort(byRank);
    const gone = S.allMembers.filter(m => m.DepartedOn && (!scoped || ids.has(num(m.UnitId)))).sort(byRank);
    // The numbers a commander looks for first. Each one opens its list.
    const day = (d) => String(d || '').slice(0, 10), area = S.members.filter(m => ids.has(num(m.UnitId)));
    const noLead = S.units.filter(u => ids.has(num(u.Id)) && !leadName(u.Id));
    const arr = S.allMembers.filter(m => !m.DepartedOn && (ids.has(num(m.UnitId)) || (!scoped && !ids.has(num(m.UnitId)))) && day(m.ArrivalDate) > todayStr() && day(m.ArrivalDate) <= addDays(60)).sort((a, b) => day(a.ArrivalDate).localeCompare(day(b.ArrivalDate)));
    const leaveOn = (m) => [day(m.DEROS), day(m.SepDate)].filter(d => d && d >= todayStr()).sort()[0] || '';
    const leave = area.filter(m => leaveOn(m) && leaveOn(m) <= addDays(90)).sort((a, b) => leaveOn(a).localeCompare(leaveOn(b)));
    const unplaced = pool.concat(lost);
    const focus = typeof S.orgSel === 'string' ? S.orgSel : '';
    let sel = focus ? 0 : num(S.orgSel); if (!sel || !ids.has(sel)) sel = num(roots[0] && roots[0].Id);
    const selU = S.units.find(u => num(u.Id) === sel);
    const tile = (k, n, label, warn) => `<button type="button" class="otile ${warn && n ? 'warn' : ''}" data-act="ofocus" data-f="${k}" ${k ? `aria-pressed="${focus === k}"` : ''}><b>${n}</b><span>${label}</span></button>`;
    const strip = `<div class="ostrip">${tile('', area.length, scoped ? 'People in your area' : 'People on teams')}${tile('', ids.size, ids.size === 1 ? 'Team' : 'Teams')}${tile('nolead', noLead.length, noLead.length === 1 ? 'Team with no lead' : 'Teams with no lead', true)}${scoped ? '' : tile('place', unplaced.length, 'Not placed yet', true)}${tile('arr', arr.length, 'Arriving in 60 days')}${tile('leave', leave.length, 'Leaving in 90 days')}</div>`;
    const back = '<button type="button" class="btn sm" data-act="ofocus" data-f="">Back to the chart</button>';
    const plist = (title, rows) => `<div class="opanel"><div class="oph"><span class="grow">${title}</span>${back}</div><div class="opb">${rows.join('') || '<div class="muted">Nobody right now.</div>'}</div></div>`;
    const pline = (m, note) => `<div class="olist"><button type="button" class="lnk" data-act="person" data-id="${m.Id}">${esc(m.Title)}</button><span class="muted grow">${esc(num(m.UnitId) && unitTitle(m.UnitId) ? unitTitle(m.UnitId) : 'Not placed yet')}</span><span>${esc(note)}</span></div>`;
    const focusHtml = focus === 'place' ? `<div class="opanel"><div class="oph"><span class="grow">Not placed yet (${unplaced.length})</span>${back}</div><div class="opb">${placeHtml(unplaced)}</div></div>`
      : focus === 'nolead' ? plist(`Teams with no lead (${noLead.length})`, noLead.map(u => `<div class="olist"><button type="button" class="lnk" data-act="osel" data-id="${u.Id}">${esc(u.Title)}</button><span class="muted grow">${esc(pathOf(u.Id))}</span><button type="button" class="btn sm" data-act="setLead" data-id="${u.Id}">Set a lead</button></div>`))
      : focus === 'arr' ? plist(`Arriving in 60 days (${arr.length})`, arr.map(m => pline(m, `Arrives ${fmtDay(m.ArrivalDate)}`)))
      : focus === 'leave' ? plist(`Leaving in 90 days (${leave.length})`, leave.map(m => pline(m, `${leaveOn(m) === day(m.DEROS) ? 'DEROS' : 'Separates'} ${fmtDay(leaveOn(m))}`))) : '';
    const props = orgProps(), u0 = undoLast(), picked = S.orgPick ? [...S.orgPick].map(id => S.allMembers.find(m => num(m.Id) === id)).filter(Boolean) : [];
    const bulk = !S.orgPick ? '' : `<div class="bulk"><b>${picked.length} selected</b><span class="grow muted">${picked.length ? esc(picked.slice(0, 4).map(m => m.Title).join(', ') + (picked.length > 4 ? ` and ${picked.length - 4} more` : '')) : 'Click people to select them, in any team.'}</span>
      <label for="pick-to" class="muted">Move to</label><select id="pick-to" class="sel" style="width:auto;min-width:200px">${unitOptsFor(sel)}</select>
      <button type="button" class="btn sm pri" id="pick-go" ${picked.length ? '' : 'disabled'}>Move ${picked.length || ''}</button><button type="button" class="btn sm" id="pick-clear">Done selecting</button></div>`;
    // Buttons never go inside a summary (a screen reader then hears one control inside another), so they sit over its right end.
    const poolTitle = `<strong class="grow">Incoming, not placed yet${pool.length ? ` (${pool.length})` : ''}</strong>`, poolBtns = `${unplaced.length ? '<button type="button" class="btn sm" data-act="ofocus" data-f="place">Help me place them</button>' : ''}<button type="button" class="btn sm" data-act="incNew" data-id="0">+ Add incoming</button>`;
    const poolBox = scoped || !roots.length ? '' : pool.length ? `<div class="sum-w oinc-pw"><span class="sum-acts">${poolBtns}</span><details class="obox oinc-pool" data-inc="pool" ${incOpen('pool', pool.length) ? 'open' : ''}><summary class="obox-h ${unplaced.length ? 'acts2' : 'acts1'}">${poolTitle}</summary><div class="obox-b">${pool.map(m => prow(m, incSub(m))).join('')}</div></details></div>`
      : `<div class="obox oinc-pool"><div class="obox-h">${poolTitle}${poolBtns}</div></div>`;
    return `
      <div class="card ochartc">
        <div class="otools"><input id="ppl-q" class="inp" style="width:240px" placeholder="Find a person or team" aria-label="Find a person or team" />
          <span class="grow"></span>
          <button type="button" class="btn sm" id="org-pick" aria-pressed="${!!S.orgPick}">${S.orgPick ? 'Done selecting' : 'Select people'}</button>
          <button type="button" class="btn sm" id="org-undo" ${u0 && !planOn() ? '' : 'disabled'} title="${u0 ? esc('Undo: ' + u0.label) : 'Nothing to undo'}">Undo${u0 && !planOn() ? '' : ''}</button>
          ${planOn() ? '' : '<button type="button" class="btn sm" id="org-plan" title="Try a reorganization without saving anything">Plan a change</button>'}
          ${props.length ? `<button type="button" class="btn sm" data-act="oprops">Proposals (${props.length})</button>` : ''}
          <button type="button" class="btn sm" data-act="ocolAll">${S.collapsed.size ? 'Expand all' : 'Collapse all'}</button>
          ${scoped ? '' : '<button type="button" class="btn sm" id="gal-check">Check names against the GAL</button>'}
          ${scoped ? '' : `<button type="button" class="btn sm ${roots.length ? '' : 'pri'}" data-act="addTo" data-id="0">${roots.length ? '+ New top team' : '+ Add the first team'}</button>`}</div>
        <div id="ofind" aria-live="polite"></div>
        ${strip}${bulk}
        <div id="galfix-res" aria-live="polite">${galFixes()}</div>
        <div class="ocols">
          <div class="oside"><div class="opanel"><div class="oph">Structure${V ? ' (planned)' : ''}</div><div class="opb otree">${treeHtml(roots, kidsOf, (id) => cntIn(S.members, id), focus ? 0 : sel) || '<div class="muted">No teams yet.</div>'}
            ${scoped ? '' : `<div class="otn-x"><button type="button" class="lnk" data-act="ofocus" data-f="place">Not placed yet (${unplaced.length})</button></div>`}</div></div>${planList()}</div>
          <div class="omain">${focus ? focusHtml : `${poolBox}<div class="ochart">${selU ? box(selU, 0) : '<div class="muted">No teams yet. Add one, or import a recall roster.</div>'}</div>
            ${lost.length ? `<div class="obox" style="margin-top:10px"><div class="obox-h"><strong class="grow">Not on a team (${lost.length})</strong><button type="button" class="btn sm" data-act="ofocus" data-f="place">Help me place them</button></div><div class="obox-b">${lost.map(m => prow(m)).join('')}</div></div>` : ''}`}</div>
        </div>
      </div>
      ${gone.length ? `<details class="card"><summary><strong>Departed (${gone.length})</strong></summary>${gone.map(m => `<div class="ch" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>${esc(m.Title)} <span class="muted">${esc(m.Email)}, left ${esc(fmtDay(m.DepartedOn))}</span></span><button type="button" class="btn sm" data-act="restore" data-id="${m.Id}">Restore</button></div>`).join('')}</details>` : ''}
      ${depCol ? '' : '<div class="muted">To mark people as departed, add the DepartedOn column with ?app=Echelon-Lists.</div>'}`;
  };

  // Add someone incoming: no GAL account needed. Team 0 = not placed yet.
  const renderIncNew = () => { const uid = num(S.modal.id), d = new Date(Date.now() + 30 * 864e5), def = localISO(d);
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Add someone incoming"><div class="ch"><h3>Add someone incoming</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">For gains who are not in the GAL yet. They stay off roll call and out of task pickers until they arrive and have an email. Add their email later in Edit person, or press GAL there to find them.</div>
      <div class="fg"><div class="f"><label for="in-name">Rank and name</label><input id="in-name" class="inp" maxlength="100" placeholder="SrA Jane Doe" /></div>
        <div class="f"><label for="in-unit">Section</label><select id="in-unit" class="sel"><option value="0" ${uid ? '' : 'selected'}>Not placed yet</option>${S.units.filter(u => inOrg(u.Id)).slice().sort(byTitle).map(u => `<option value="${u.Id}" ${num(u.Id) === uid ? 'selected' : ''}>${esc(u.Title)}</option>`).join('')}</select></div>
        <div class="f"><label for="in-arr">Arrives</label><input id="in-arr" type="date" class="inp" value="${def}" /></div>
        <div class="f"><label for="in-afsc">AFSC (optional)</label><input id="in-afsc" class="inp" maxlength="12" /></div>
        <div class="f"><label for="in-email">Work email, if known</label><input id="in-email" type="email" class="inp" /></div></div>
      <div class="row"><button type="button" class="btn pri" id="in-save">Add</button><span class="muted" style="font-size:12px">Not sure of the date? Leave the guess of 30 days and change it later.</span></div></div></div>`; };
  // "+" on a team: add people from the GAL, a sub-team, or a seat.
  const renderAddTo = () => {
    const u = S.units.find(x => num(x.Id) === num(S.modal.id)), uname = u ? u.Title : 'the top level';
    const myTop = !!(u && orgScope() && !orgScope().has(num(u.ParentUnitId)));
    const tabs = u ? [...(planOn() ? [] : [['person', 'People']]), ['lead', 'Lead'], ['unit', 'Teams under it'], ['level', 'Level above'], ['team', 'Rename or move'], ...(myTop ? [] : [['shape', 'Merge or split']])] : [['unit', 'Team']];
    const mode = u ? (tabs.some(([k]) => k === S.modal.mode) ? S.modal.mode : tabs[0][0]) : 'unit';
    const lp = (i) => { const st = u && leadSeats(u.Id)[i]; const a = st && activeAssignments().find(x => num(x.PositionId) === num(st.Id) && x.AssignType === 'Primary'); return num(a && a.MemberId); };
    const body = mode === 'person' ? `
        <div class="row"><input id="gal-q" class="inp grow" style="min-width:200px" placeholder="Type a last name or email (3+ letters)" value="${esc(S.galQ)}" aria-label="Search the GAL" autocomplete="off" /></div>
        <div class="row"><button type="button" class="btn sm" data-act="incNew" data-id="${u.Id}">Add someone incoming (not here yet)</button></div>
        <div id="gal-res" aria-live="polite">${galHits()}</div>
        <details><summary>Paste a list of emails</summary>
          <div class="f" style="margin-top:8px"><textarea id="gal-paste" placeholder="One per line, or separated by commas or semicolons (Outlook To: lines work)"></textarea></div>
          <div><button type="button" id="gal-paste-go" class="btn pri sm">Look up and add</button></div>
        </details>
        <details><summary>Add someone by hand (not in the GAL)</summary>
          <div class="fg" style="margin-top:8px">
            <div class="f"><label for="nm-name">Rank and name</label><input id="nm-name" class="inp" placeholder="SSgt Jane Doe" /></div>
            <div class="f"><label for="nm-email">DAF365 email</label><input id="nm-email" class="inp" type="email" placeholder="jane.doe@us.af.mil" /></div>
          </div>
          <div style="margin-top:8px"><button type="button" id="nm-add" class="btn pri sm">Add person</button></div>
        </details>
        <div class="muted">${S.accessNote ? esc(S.accessNote) : 'New people are also added to the Echelon Users group so they can open the site.'}</div>`
      : mode === 'lead' ? `
        <div class="muted">The lead (and a deputy, if you have one) can see and assign work for ${esc(uname)} and every team under it. For leave or TDY cover, use the Coverage tab.</div>
        <div class="fg">
          <div class="f"><label for="at-lead">Lead of ${esc(uname)}</label><select id="at-lead" class="sel">${holderOpts(lp(0)).replace('(Vacant)', '(No lead)')}</select></div>
          <div class="f"><label for="at-dep">Deputy (optional)</label><select id="at-dep" class="sel">${holderOpts(lp(1)).replace('(Vacant)', '(No deputy)')}</select></div>
        </div>
        <div><button type="button" id="at-lead-go" class="btn pri">${planOn() ? 'Add to my plan' : 'Save lead'}</button></div>
        <details><summary>Add a duty position (optional)</summary>
          <div class="muted" style="margin-top:6px">For a job that work can be assigned to, like "Help Desk" or "Unit Training Manager". Tasks given to it follow whoever holds it. It gives no lead rights.</div>
          <div class="fg">
            <div class="f"><label for="at-seat">Title</label><input id="at-seat" class="inp" maxlength="100" placeholder="e.g. Unit Training Manager" /></div>
            <div class="f"><label for="at-holder">Held by</label><select id="at-holder" class="sel">${holderOpts(0)}</select></div>
          </div>
          <div style="margin-top:6px"><button type="button" id="at-seat-go" class="btn sm">Add duty position</button></div>
        </details>`
      : mode === 'level' ? levelHtml(u)
      : mode === 'shape' ? shapeHtml(u)
      : mode === 'unit' ? `
        <div class="fg">
          <div class="f"><label for="at-name">${u ? `New teams under ${esc(uname)}, one per line` : 'Top-level team name'}</label>${u ? '<textarea id="at-name" style="height:62px" placeholder="e.g. Imaging"></textarea>' : '<input id="at-name" class="inp" maxlength="100" placeholder="e.g. Operations Flight" />'}</div>
          <div class="f"><label for="at-sub-lead">Lead (optional, for one new team)</label><select id="at-sub-lead" class="sel">${holderOpts(0).replace('(Vacant)', '(Set later)')}</select></div>
        </div>
        <div><button type="button" id="at-unit-go" class="btn pri">${planOn() ? 'Add to my plan' : 'Add'}</button></div>`
      : `
        <div class="fg">
          <div class="f"><label for="at-tname">Team name</label><input id="at-tname" class="inp" maxlength="100" value="${esc(uname)}" /></div>
          <div class="f"><label for="at-tparent">Reports to</label>${myTop ? `<select id="at-tparent" class="sel" disabled><option value="${num(u.ParentUnitId)}">${esc(u.ParentUnitId ? unitTitle(u.ParentUnitId) : '(Top level)')}</option></select>` : `<select id="at-tparent" class="sel">${unitOptsFor(u.ParentUnitId, true, u.Id)}</select>`}</div>
        </div>
        ${myTop ? '<div class="muted" style="font-size:13px">This is the top of your area. Only a site owner can move or delete it.</div>' : ''}
        <div><button type="button" id="at-team-go" class="btn pri">${planOn() ? 'Add to my plan' : 'Save'}</button></div>
        ${myTop ? '' : `<div class="card" style="background:var(--soft)"><b>Delete ${esc(uname)}</b>
          <div class="muted">${u.ParentUnitId ? `Its ${S.members.filter(m => num(m.UnitId) === num(u.Id)).length} people, ${kidUnits(u.Id).length} teams under it, and open team tasks move up to ${esc(unitTitle(u.ParentUnitId))}. Its lead and duty positions are removed. ${planOn() ? 'This happens when you make the plan.' : 'Undo puts it all back.'}` : 'This is a top team. It can only be deleted once it has no people or teams in it.'}</div>
          <div><button type="button" id="at-del" class="btn sm" data-id="${u.Id}">Delete team</button></div></div>`}`;
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="${esc(uname)}">
      <div class="ch"><h3>${esc(uname)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      ${tabs.length > 1 ? `<div class="seg">${tabs.map(([k, l]) => `<button type="button" data-act="addMode" data-mode="${k}" aria-selected="${mode === k}">${l}</button>`).join('')}</div>` : ''}
      ${body}
    </div></div>`;
  };

  // Seat pop-up from the org chart
  const renderSeatModal = () => {
    const p = S.positions.find(x => num(x.Id) === num(S.modal.id)); if (!p) return '';
    const live = activeAssignments().filter(a => num(a.PositionId) === num(p.Id)), pr = live.find(a => a.AssignType === 'Primary');
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Seat">
      <div class="ch"><h3>${esc(p.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="fg">
        <div class="f"><label for="st-title">Seat title</label><input id="st-title" class="inp" maxlength="100" value="${esc(p.Title)}" /></div>
        <div class="f"><label for="st-unit">Team</label><select id="st-unit" class="sel">${unitOptsFor(p.UnitId)}</select></div>
        <div class="f"><label for="st-holder">Held by</label><select id="st-holder" class="sel">${holderOpts(pr && pr.MemberId)}</select></div>
      </div>
      <label class="row" style="font-size:13px"><input type="checkbox" id="st-lead" ${yes(p.IsLead) ? 'checked' : ''} /> Lead position (can see and assign work for this team and the teams under it)</label>
      <label class="row" style="font-size:13px;margin-left:22px"><input type="checkbox" id="st-tl" ${isTL(p) ? 'checked' : ''} /> Team lead only, not a supervisor (for example a SrA without ALS). They hand out work, but their people's supervisor stays the next lead up.</label>
      ${live.concat(upcomingAssignments().filter(a => num(a.PositionId) === num(p.Id))).filter(a => a.AssignType !== 'Primary').map(a => `<div class="row" style="font-size:13px"><span class="chip t-amb">${esc(a.AssignType)}</span><span class="grow">${esc(a.MemberName)}${asgStart(a) > todayStr() ? ' from ' + esc(fmtDay(asgStart(a))) : ''}${a.EndDate ? ' until ' + esc(fmtDay(a.EndDate)) : ', no end date'}</span><button type="button" class="btn sm" data-act="endCover" data-id="${a.Id}">${asgStart(a) > todayStr() ? 'Cancel' : 'End'}</button></div>`).join('')}
      <div><button type="button" class="btn sm" data-seatcover="${p.Id}">Someone covers this seat</button></div>
      <div class="row"><button type="button" class="btn pri" id="st-save" data-id="${p.Id}">Save</button><button type="button" class="btn" id="st-del" data-id="${p.Id}">Delete position</button>
        <span class="muted">${S.tasks.filter(t => isOpen(t.Status) && num(t.AssignedSeatId) === num(p.Id)).length} open tasks go to whoever holds it.</span></div>
    </div></div>`;
  };

  // Edit as table: everything editable at once, one Done editing.
  // Teams and seats: read view, or one edit mode that saves everything with "Done editing".
  const renderStructure = () => {
    const live = activeAssignments();
    const primaryOf = (pid) => live.find(a => num(a.PositionId) === num(pid) && a.AssignType === 'Primary');
    const depth = (u) => { let d = 0, p = num(u.ParentUnitId); while (p && d < 20) { d++; p = num((S.units.find(x => num(x.Id) === p) || {}).ParentUnitId); } return d; };
    // In the order of the org chart, each team indented under the one it reports to.
    const order = []; const walk = (pid, seen) => S.units.filter(u => num(u.ParentUnitId) === num(pid) && !seen.has(num(u.Id))).sort((a, b) => num(a.SortOrder) - num(b.SortOrder) || byTitle(a, b)).forEach(u => { seen.add(num(u.Id)); order.push(u); walk(u.Id, seen); });
    { const seen = new Set(); S.units.filter(u => !num(u.ParentUnitId) || !S.units.some(x => num(x.Id) === num(u.ParentUnitId))).sort(byTitle).forEach(u => { if (!seen.has(num(u.Id))) { seen.add(num(u.Id)); order.push(u); walk(u.Id, seen); } }); S.units.forEach(u => { if (!seen.has(num(u.Id))) order.push(u); }); }
    const pos = new Map(order.map((u, i) => [num(u.Id), i]));
    const unitRow = (u) => `<tr data-unit="${u.Id}">
      <td style="padding-left:${9 + Math.min(depth(u), 6) * 18}px"><input class="inp" data-f="Title" value="${esc(u.Title)}" aria-label="Team name" /></td>
      <td><select class="sel" data-f="ParentUnitId" aria-label="Reports to">${unitOptsFor(u.ParentUnitId, true, u.Id)}</select></td>
      <td class="muted">${S.members.filter(m => num(m.UnitId) === num(u.Id)).length} people</td></tr>`;
    const seatRow = (p) => { const pr = primaryOf(p.Id); return `<tr data-seat="${p.Id}">
      <td><input class="inp" data-f="Title" value="${esc(p.Title)}" aria-label="Seat title" /></td>
      <td><select class="sel" data-f="UnitId" aria-label="Team">${unitOptsFor(p.UnitId)}</select></td>
      <td><label class="row" style="font-size:13px"><input type="checkbox" data-f="IsLead" ${yes(p.IsLead) ? 'checked' : ''} /> Lead</label></td>
      <td><select class="sel" data-f="_holder" aria-label="Primary holder">${holderOpts(pr && pr.MemberId)}</select></td></tr>`; };
    return `<div class="card">
        <div class="ch"><h3>Teams</h3><button type="button" class="btn sm" id="org-add-unit">+ Add team</button></div>
        <div class="scroll"><table><thead><tr><th>Name</th><th>Reports to</th><th></th></tr></thead><tbody id="org-units">${order.map(unitRow).join('')}</tbody></table></div>
      </div>
      <div class="card">
        <div class="ch"><h3>Seats</h3><button type="button" class="btn sm" id="org-add-seat">+ Add seat</button></div>
        <div class="muted">Changing a holder ends the old Primary and starts the new one today. A new team can get seats after you save it.</div>
        <div class="scroll"><table><thead><tr><th>Seat</th><th>Team</th><th>Lead</th><th>Primary holder</th></tr></thead><tbody id="org-seats">${S.positions.slice().sort((a, b) => (pos.get(num(a.UnitId)) ?? 999) - (pos.get(num(b.UnitId)) ?? 999) || (yes(b.IsLead) ? 1 : 0) - (yes(a.IsLead) ? 1 : 0) || num(a.Id) - num(b.Id)).map(seatRow).join('')}</tbody></table></div>
      </div>
      <div class="donebar"><span class="muted">${planOn() ? 'Edit anything above. Done editing adds your edits to the plan.' : 'Edit anything above. Nothing is saved until you press Done editing, and Undo puts it back.'}</span><span class="row"><button type="button" class="btn" id="org-cancel">Cancel</button><button type="button" class="btn pri" id="org-done">Done editing</button></span></div>`;
  };

  /* ===== Import a recall or alpha roster (JSON made by GenAI.mil from the prompt below) ===== */
  const IMPORT_PROMPT_BASE = `You are helping keep ECHELON, a tasking app for a US Air Force unit, up to date. I will give you a personnel product: an alpha roster, recall roster, org chart, unit manning document, gains and losses list, DEROS or PCS report, or any other list of people. It may cover the whole unit or only part of it, and each product shows different columns. Turn what it actually shows into JSON. Never add people, teams or details that are not in the product.

PRIVACY RULES (most important):
- Output ONLY rank, name, work email address (if shown), team names, duty titles, the work dates and codes listed under PERSONNEL INFO, and the work records listed under RECORDS.
- Do NOT output phone numbers, home addresses, room or building numbers, dates of birth, SSNs or DoD ID numbers, personal email, family members, medical or duty status details, or any other personal details, even if the roster shows them.

TWO SHAPES (pick one):
- If the product shows teams, sections, flights, offices or an org chart, use the "teams" shape in the example at the bottom.
- If it is only a list of people with no team structure (for example a DEROS, PCS or date of rank report), do NOT invent teams. Use a top-level "people" list instead of "teams":
  { "echelon": 1, "people": [ { "name": "SrA Ann Lee", "deros": "2028-06-01" } ] }
- In a "people" list of gains or inbounds, add "projected": true and "arrives" to each person as below. If it shows the section or office symbol they are going to, add "team": "<that section or office symbol>".

STRUCTURE RULES (teams shape):
- Each box or section on the roster is a team. A team inside another team (indented, connected below it, or listed under it) goes in that team's "teams" array. Keep the same nesting as the roster.
- The person at the top of a team box, or listed first with a lead title, holds that team's lead seat. If the team has sub-teams, title the seat "NCOIC, <team name>" (use "Flight Commander" or "OIC, <team name>" for officers, and "Flight Chief" for the senior NCO of a flight). If the team has no sub-teams, title it "Supervisor, <team name>". If the roster shows a duty title, use it instead.
- A person who holds a lead seat goes ONLY in that seat, not in "people".
- Everyone else in the team goes in "people".
- Write names as "<Rank> <First> <Last>", for example "SSgt Jane Doe". Use Air Force rank abbreviations: AB, Amn, A1C, SrA, SSgt, TSgt, MSgt, SMSgt, CMSgt, 2d Lt, 1st Lt, Capt, Maj, Lt Col, Col. "(T)Sgt" means TSgt.
- Civilians (Mr., Ms., GS) are "<First> <Last> (CIV)". Contractors are "<First> <Last> (CTR)". Shaded boxes on org charts are often civilians or contractors.
- If only an initial or part of a name is visible, write what you can see and add "check": true to that person.
- Include "email" only if the roster shows a work email (ending in .mil). Otherwise leave it out; ECHELON looks people up in the GAL.
- If the roster marks someone as projected, inbound, gaining or not arrived yet, add "projected": true to that person, and "arrives": "YYYY-MM-DD" if a report or arrival date is shown.

PERSONNEL INFO (add each one to a person ONLY if the product shows it; never guess; leave out any the product does not have):
- Column names differ between products. Match them by meaning: DAS or Date Arrived Station is "arrived"; Duty Eff Date or Date Assigned to Duty is "dutyStart"; DOR or Date of Rank is "dor"; DOS, ETS or Retirement Date is "sepDate"; DAFSC or Duty AFSC is "afsc".
- Write every date as YYYY-MM-DD, whatever format the product uses (15 Jan 2026, 01/15/2026 and 20260115 are all "2026-01-15").
- "arrived": date arrived on station (DAS).
- "dutyStart": date they started their current duty or position (duty effective date).
- "deros": DEROS. If there is no DEROS but a projected departure (PCS out, retirement or separation date they are leaving on) is shown, use that.
- "dor": date of rank.
- "sepDate": date of separation or retirement (DOS, ETS).
- "afsc": duty AFSC (for example "1D771"). Civilians: the series, like "2210".
- "dutyTitle": duty title, also for people who are not in a lead seat.
- "aefi": AEF indicator (AEFI) code, exactly as shown (for example "A2").
- "position": the position number from the unit manning document (UMD) or manning list, exactly as shown (for example "0012345" or "CS0123"). Only when the product shows it.
- "tafmsd": the service date (TAFMSD, Total Active Federal Military Service Date), as YYYY-MM-DD. Only when the product shows it.

RECORDS (add to a person ONLY what the product shows; leave out the rest):
- "duties": additional duties, as a list: [ { "duty": "Unit Security Manager", "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "letter": true } ]. "letter" means an appointment letter is on file.
- "accounts": account status, as a list: [ { "account": "SIPR", "status": "Active", "expires": "YYYY-MM-DD", "note": "short note" } ]. Status is one of Active, Waiting on me (the person), Waiting on <office> (for example Waiting on SM), Pending, Expired, Not needed. Add "lastLogin": "YYYY-MM-DD" if the product shows the last login.
- "feedback": feedback session dates, as a list: [ { "kind": "Initial", "date": "YYYY-MM-DD" } ]. Kind is one of Initial, Midterm, Final (end of reporting period), Requested (a session the Airman asked for), Objectives set, Other. Never copy what was said in a session.
- "training": upgrade training, as a list: [ { "level": "5-level", "status": "In training", "start": "YYYY-MM-DD", "cdcDone": 2, "cdcTotal": 4, "tasksDone": 30, "tasksTotal": 50, "checked": "YYYY-MM-DD" } ]. Level is 3-level, 5-level, 7-level, 9-level or Other. Status is In training, Paused or Completed.
- "other": any other work information about the person that the product shows and that fits none of the above, as label and value: { "Security clearance": "Secret", "Shop": "Client Systems" }. Never put personal details here (see PRIVACY RULES), and nothing medical, financial, legal or about family.
- A product may have only one of these (for example a training tracker or an accounts list). Then use the "people" shape with just the names and that data.
- I may give you several products. Answer each one with its own JSON, or all in one; ECHELON merges the same person across answers.

OUTPUT: only the JSON below, no other text.

{
  "echelon": 1,
  "teams": [
    {
      "name": "SCO Flight",
      "seats": [ { "title": "Flight Commander", "holder": { "name": "Capt Jane Doe" } } ],
      "people": [],
      "teams": [
        {
          "name": "Client Operations",
          "seats": [ { "title": "NCOIC, Client Operations", "holder": { "name": "MSgt John Smith" } } ],
          "people": [ { "name": "SrA Ann Lee", "arrived": "2025-06-02", "dutyStart": "2025-07-01", "deros": "2028-06-01", "dor": "2025-03-01", "afsc": "1D751", "dutyTitle": "Client Systems Technician" }, { "name": "Bob Ray (CIV)", "check": true } ],
          "teams": []
        }
      ]
    }
  ]
}

Here is the roster:
`;
  /* The prompt with this site's team names in it, so GenAI puts people on a gains or inbound list on the team they are going to,
     and uses the same spelling for teams Echelon already has. Built each time it is shown or copied. */
  const importPrompt = () => { const t = S.units.filter(u => inOrg(u.Id) && String(u.Title || '').trim()).sort(byTitle).slice(0, 200); if (!t.length) return IMPORT_PROMPT_BASE;
    const lines = t.map(u => `- ${String(u.Title).trim()}${num(u.ParentUnitId) && num(u.ParentUnitId) !== num(u.Id) ? ` (under ${unitTitle(u.ParentUnitId)})` : ''}`).join('\n');
    return IMPORT_PROMPT_BASE.replace('\nOUTPUT: only the JSON below', `\nTEAMS ALREADY IN ECHELON (use these names exactly):
${lines}
- When someone is projected, inbound, gaining or arriving and the product shows the section, office symbol, work center or duty they are going to, set "team" on that person to the one name above that it matches, written exactly as above without the part in parentheses. If none clearly matches, leave "team" out; never guess.
- In the "teams" shape, when a box or section on the product is one of these teams, use its name exactly as written above.

OUTPUT: only the JSON below`); };

  const splitName = (full) => {
    const t = String(full || '').trim(), civ = /\((CIV|CTR)\)/i.exec(t);
    const r = rankOf(t), base = t.replace(/\s*\([^)]*\)\s*$/, '').replace(/^(Mr|Ms|Mrs|Dr)\.?\s+/i, '');
    const rest = (r && !/^(CIV|CTR)$/.test(r) && base.toLowerCase().startsWith(r.toLowerCase() + ' ') ? base.slice(r.length) : base).trim().split(/\s+/).filter(Boolean);
    const tail = rest.slice(1).filter(w => !/^[A-Z]\.?$/.test(w)).join(' ');
    return { rank: civ ? civ[1].toUpperCase() : r, first: rest.length > 1 ? rest[0] : '', last: rest[rest.length - 1] || '', lastFull: tail || rest[0] || '' };
  };
  /* Personnel info from the import JSON. Keys are matched without case, with a few common roster names too. Only real dates and short text are kept. */
  // Dates as YYYY-MM-DD; also takes 20260115, 01/15/2026 and 15 Jan 2026 in case GenAI copies the product's own format.
  const MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const impDay = (v) => { let s = String(v == null ? '' : v).trim(), m;
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) s = `${m[1]}-${m[2]}-${m[3]}`;
    else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) s = `${m[3]}-${pad(num(m[1]))}-${pad(num(m[2]))}`;
    else if ((m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ -](\d{4})$/)) && MON3.includes(m[2].toLowerCase())) s = `${m[3]}-${pad(MON3.indexOf(m[2].toLowerCase()) + 1)}-${pad(num(m[1]))}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''; const d = new Date(s + 'T12:00:00'); return !isNaN(d) && localISO(d) === s ? s : ''; };
  const IMP_KEYS = { ArrivalDate: ['arrived', 'das', 'arrivaldate'], DutyStart: ['dutystart', 'dutystartdate', 'dutyeffective', 'dutyeffectivedate'], DEROS: ['deros', 'leaves', 'departs'], RankDate: ['dor', 'daterank', 'dateofrank', 'rankdate'],
    SepDate: ['sepdate', 'dos', 'ets', 'separation', 'retirement'], AFSC: ['afsc', 'dafsc', 'series'], DutyTitle: ['dutytitle', 'duty'], AEFI: ['aefi', 'aefindicator', 'aef'],
    PositionNum: ['positionnumber', 'posnr', 'posnum', 'posno', 'positionno', 'position', 'pos', 'umdposition', 'positionnbr', 'authposition'], TAFMSD: ['tafmsd', 'tafms', 'servicedate', 'totalactivefederalmilitaryservice', 'tafmsdate'] };
  const impInfo = (p) => { const low = {}; Object.keys(p || {}).forEach(k => { low[k.toLowerCase().replace(/[^a-z]/g, '')] = p[k]; }); const o = {};
    PFIELDS.forEach(([c, , t]) => { const v = (IMP_KEYS[c] || []).map(k => low[k]).find(x => x != null && String(x).trim() !== ''); if (v == null) return;
      const s = t === 'd' ? impDay(v) : String(v).trim().replace(/\s+/g, ' ').slice(0, 100); if (s) o[c] = c === 'AFSC' ? s.toUpperCase().slice(0, 12) : c === 'AEFI' ? s.toUpperCase().replace(/\s+/g, '').slice(0, 8) : c === 'PositionNum' ? s.toUpperCase().replace(/\s+/g, '').slice(0, 20) : s; });
    return o; };
  // What an import would change on someone already on Echelon: { column: [old, new] } for each field the roster has that differs. Blank on the roster never clears a field.
  const impDiff = (p, cols) => { const m = S.allMembers.find(x => num(x.Id) === num(p.memberId)); if (!m) return {}; const d = {}, info = Object.assign({}, p.info, p.arrives ? { ArrivalDate: p.arrives } : {});
    Object.keys(info).forEach(c => { if (cols && !cols.has(c)) return; const old = String(m[c] == null ? '' : m[c]); const was = (PFIELDS.find(f => f[0] === c) || [])[2] === 'd' ? old.slice(0, 10) : old.trim();
      if (was !== info[c]) d[c] = [was, info[c]]; }); return d; };
  const pfLabel = (c) => (PFIELDS.find(f => f[0] === c) || [c, c])[1];
  const parseImport = (text) => {
    // One or more GenAI answers: each top-level { ... } is read, and the same person in two of them is merged.
    const blocks = jsonBlocks(text); if (!blocks.length) throw new Error('No JSON found. Paste the whole answer from GenAI.');
    const js = blocks.map((b, i) => { try { return JSON.parse(b); } catch (e) { throw new Error(`${blocks.length > 1 ? `Answer ${i + 1}: ` : ''}that JSON has a mistake in it (${e.message}). Ask GenAI to fix it, or fix it here.`); } });
    const roots = js.flatMap(j => Array.isArray(j.teams) ? j.teams : j.name && !j.people ? [j] : []), loose = js.flatMap(j => Array.isArray(j.people) && !Array.isArray(j.teams) ? j.people : []);
    const flatList = !roots.length && loose.length ? loose : null;
    if (!roots.length && !flatList) throw new Error('The JSON has no "teams" and no "people".');
    const units = [], people = [], seen = new Map();
    const person = (p, unitKey, seat) => {
      const name = String((p && (p.name || p.Name)) || '').trim(); if (!name) return null;
      const email = String(p.email || '').toLowerCase().trim();
      const key = email || name.toLowerCase();
      const info = impInfo(p), rec = impRec(p);
      // The same person from another answer: keep their team, add the new info and records.
      const twin = seen.get(key) || (!email && [...seen.values()].find(x => { const a = splitName(x.name), b = splitName(name); return a.last && a.first && a.last.toLowerCase() === b.last.toLowerCase() && a.first.toLowerCase() === b.first.toLowerCase(); }));
      if (twin) { const x = twin; if (seat) x.seats.push(seat); Object.assign(x.info, info); impRecMerge(x.rec, rec); if (!x.email && /@/.test(email)) x.email = email;
        if (x.unitKey < 0 && unitKey >= 0) x.unitKey = unitKey; if (p.projected || impDay(p.arrives)) { x.later = true; x.arrives = x.arrives || impDay(p.arrives); } if (!x.team) x.team = String(p.team || p.section || p.office || '').trim().slice(0, 100); return x; }
      // A future "arrived" date means they are not here yet.
      let arr = impDay(p.arrives); if (!arr && info.ArrivalDate > todayStr()) { arr = info.ArrivalDate; delete info.ArrivalDate; }
      const x = { i: people.length, name, email: /@/.test(email) ? email : '', unitKey, seats: seat ? [seat] : [], check: !!p.check, status: 'new', cands: [], pick: '', later: !!(p.projected || arr), arrives: arr, info, rec,
        team: String(p.team || p.section || p.office || '').trim().slice(0, 100) };
      seen.set(key, x); people.push(x); return x;
    };
    const walk = (t, parentKey, depth) => {
      if (!t || !String(t.name || '').trim() || depth > 12) return;
      const key = units.length, u = { key, name: String(t.name).trim().slice(0, 100), parentKey, depth, seats: [], people: [] };
      units.push(u);
      (t.seats || []).forEach(st => {
        const title = String(st.title || '').trim().slice(0, 100) || `Supervisor, ${u.name}`;
        const seat = { title, lead: st.lead !== false, holder: null };
        u.seats.push(seat);
        if (st.holder) seat.holder = person(st.holder, key, seat);
      });
      (t.people || []).forEach(p => { const x = person(p, key); if (x) u.people.push(x); });
      (t.teams || []).forEach(k => walk(k, key, depth + 1));
    };
    roots.forEach(t => walk(t, -1, 0));
    // A plain list of people (a DEROS report, part of the unit): no teams, so it updates people already on Echelon.
    // A gains or inbound list can also add the people not on Echelon yet as Incoming (see incTeam).
    if (flatList) flatList.forEach(p => person(p, -1));
    else loose.forEach(p => person(p, -1)); // lists with no teams pasted with a roster: their people are merged into it
    people.forEach(p => { const have = p.email && onRoster(p.email); if (have) { p.status = 'roster'; p.memberId = num(have.Id); } });
    const inc = !!flatList && people.some(p => p.later);
    if (flatList) people.forEach(p => { p.later = true; }); // anyone added from a plain list is coming in, until unticked
    return { units, people, flat: !!flatList, only: !!flatList, inc, n: blocks.length, what: {} };
  };
  // Incoming from a plain list: the section the list names, when exactly one team you can edit has that name. Otherwise Not placed yet (0).
  const incTeam = (p) => { const n = String(p.team || '').trim().toLowerCase(); if (!n) return 0;
    const hit = S.units.filter(u => inOrg(u.Id) && String(u.Title || '').trim().toLowerCase() === n); return hit.length === 1 ? num(hit[0].Id) : 0; };
  // Where an incoming person goes: the section picked in the preview, else the one the list names, else Not placed yet.
  const incUnit = (p) => p.toUnit != null ? num(p.toUnit) : incTeam(p);
  const incAdding = (I) => I.flat && I.inc ? I.people.filter(p => p.status !== 'roster' && !p.skip) : [];
  // Someone already on Echelon with the same last name and first name (and rank, if two match). Only a single clear match counts.
  const rosterByName = (name) => { const n = splitName(name); if (!n.last || !n.first) return null;
    const lo = (x) => String(x || '').toLowerCase(), hits = S.allMembers.filter(m => !m.DepartedOn).filter(m => { const q = splitName(m.Title);
      return q.first && (lo(q.last) === lo(n.last) || lo(q.lastFull) === lo(n.lastFull)) && lo(q.first).startsWith(lo(n.first).slice(0, 3)) && lo(n.first).startsWith(lo(q.first).slice(0, 3)); });
    const r = hits.length > 1 && n.rank ? hits.filter(m => rankOf(m.Title) === n.rank) : hits; return r.length === 1 ? r[0] : null; };
  // Find each person in the GAL by "Last, First", matching on first and last name.
  const impLookup = async (onProg) => {
    const todo = S.imp.people.filter(p => p.status === 'new' || p.status === 'missing');
    await pool(todo, async (p) => {
      const n = splitName(p.name);
      if (p.email) {
        const g = (await galSearch(p.email).catch(() => [])).find(x => x.email === p.email);
        if (g) { p.status = 'found'; p.gal = g; } else p.status = 'missing';
        return;
      }
      if (!n.last) { p.status = 'missing'; return; }
      // Updating only: someone on Echelon by that name is the match. A full import asks the GAL first, so namesakes there still get a pick.
      const mine = rosterByName(p.name); if (mine && S.imp.only) { p.status = 'roster'; p.memberId = num(mine.Id); return; }
      // Try "Van Dyke-Jones, Mary" first, then "Dyke-Jones, Mary", then the last name alone.
      const tries = [...new Set([n.first ? `${n.lastFull}, ${n.first}` : n.lastFull, n.first ? `${n.last}, ${n.first}` : '', n.last].filter(Boolean))];
      const fits = (g) => { const q = parseGal(g.display), gl = (q.last || '').toLowerCase(); return (gl === n.lastFull.toLowerCase() || gl === n.last.toLowerCase() || gl.endsWith(' ' + n.last.toLowerCase()) || gl.endsWith('-' + n.last.toLowerCase())) && (!n.first || (q.first || '').toLowerCase().startsWith(n.first.toLowerCase().slice(0, 3))); };
      let same = [];
      for (const q of tries) { same = (await galSearch(q).catch(() => [])).filter(fits); if (same.length) break; }
      if (same.length > 1 && n.rank) { const r = same.filter(g => rankOf(g.name) === n.rank); if (r.length === 1) same = r; }
      if (same.length > 1) { const u = same.filter(inGalUnit); if (u.length) same = u; }
      const onR = same.map(g => onRoster(g.email)).filter(Boolean), have = onR[0];
      if (have && (same.length === 1 || (S.imp.only && onR.length === 1))) { p.status = 'roster'; p.memberId = num(have.Id); p.gal = same[0]; }
      else if (same.length === 1) { p.status = 'found'; p.gal = same[0]; p.email = same[0].email; }
      else if (same.length > 1) { p.status = 'pick'; p.cands = same; }
      else if (mine) { p.status = 'roster'; p.memberId = num(mine.Id); }
      else p.status = 'missing';
    }, 3, onProg);
    // Best guess for the rest: most people found share a unit, so pick the one in that unit (still changeable).
    const key = (g) => flat(String(g.dept || String(g.display || '').split(' ').pop() || '').split('/')[0]);
    const cnt = {}; S.imp.people.filter(p => p.gal).forEach(p => { const k = key(p.gal); if (k) cnt[k] = (cnt[k] || 0) + 1; });
    const [top, n] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || [];
    const tot = Object.values(cnt).reduce((a, b) => a + b, 0);
    if (top && n >= 2 && n / tot > 0.5) S.imp.people.filter(p => p.status === 'pick' && p.pick === '').forEach(p => { const k = p.cands.map((g, i) => key(g) === top ? i : -1).filter(i => i >= 0); if (k.length === 1) { p.pick = String(k[0]); p.guess = true; } });
  };

  const renderImport = () => {
    const I = S.imp;
    const intro = `<div class="card">
        <h3>Import a roster or personnel product</h3>
        <div class="muted">1. Copy the prompt below into GenAI.mil and attach or paste your roster. 2. Paste GenAI's JSON answer here. 3. Check the preview. Everyone is looked up in the GAL, so names and emails come out right. 4. Press Import. You can clean anything up afterward in the org chart.</div>
        <details><summary>Show the GenAI prompt</summary><textarea id="imp-prompt" readonly style="height:220px;font-family:ui-monospace,monospace;font-size:12px">${esc(importPrompt())}</textarea></details>
        <div class="row"><button type="button" class="btn" id="imp-copy">Copy the GenAI prompt</button><span class="muted">The prompt tells GenAI to leave out phone numbers, addresses and other personal details.</span></div>
        <div class="f"><label for="imp-json">GenAI's JSON answer</label><textarea id="imp-json" style="height:160px;font-family:ui-monospace,monospace;font-size:12px" placeholder='{ "echelon": 1, "teams": [ ... ] }'>${esc(I ? I.text : '')}</textarea></div>
        <div class="f"><label for="imp-unit">Your unit as it shows in GAL names (optional)</label><input id="imp-unit" class="inp" style="max-width:320px" placeholder="e.g. 52 CS" value="${esc(galUnit())}" /><div class="muted" style="font-size:12px">When the GAL has more than one person with a name, the one whose GAL name has this in it is picked. Separate more than one with commas.</div></div>
        <div class="row"><button type="button" class="btn pri" id="imp-read">Preview</button>${I ? '<button type="button" class="btn" id="imp-clear">Start over</button>' : ''}</div>
      </div>`;
    if (!I || !I.units) return intro;
    // Each new person can be skipped, and anyone the GAL is unsure about can have an email typed in instead.
    const mail = (p) => `<input class="inp" data-imail="${p.i}" style="width:210px;height:28px;font-size:12px" placeholder="email (optional)" value="${esc(p.email)}" aria-label="Email for ${esc(p.name)}" />`;
    const skipBox = (p) => `<label class="row" style="font-size:12px;gap:4px"><input type="checkbox" data-iskip="${p.i}" ${p.skip ? 'checked' : ''} aria-label="Skip ${esc(p.name)}" />Skip</label>`;
    // Someone already on Echelon in another team is moved to where the roster puts them, unless unticked.
    const incTo = (p) => { const t = incUnit(p); return `<select class="sel" data-iteam="${p.i}" style="width:auto;height:28px;font-size:12px" aria-label="Section for ${esc(p.name)}" title="Where they go. Not placed yet waits above the org chart for you to drag to a section."><option value="0">Incoming: not placed yet</option>${S.units.filter(u => inOrg(u.Id)).slice().sort(byTitle).map(u => `<option value="${u.Id}" ${num(u.Id) === t ? 'selected' : ''}>Incoming: ${esc(u.Title)}</option>`).join('')}</select>`; };
    const chip = (p) => I.only && p.status === 'roster' ? '<span class="chip t-grn">On roster</span>' : I.only && !I.inc && !['pick', 'new'].includes(p.status) ? '<span class="chip">Not on Echelon: skipped</span>' : I.only && I.inc && !p.skip && p.status !== 'new' ? incTo(p) + chipGal(p) : p.status === 'roster' ? (() => { const m = S.allMembers.find(x => num(x.Id) === num(p.memberId)), from = m ? unitTitle(m.UnitId) : '', to = I.units[p.unitKey] ? I.units[p.unitKey].name : '';
        return m && from && to && from.toLowerCase() !== to.toLowerCase() ? `<span class="chip t-amb">In ${esc(from)}</span><label class="row" style="font-size:12px;gap:4px"><input type="checkbox" data-imove="${p.i}" ${p.move === false ? '' : 'checked'} />Move here</label>` : '<span class="chip t-grn">On roster</span>'; })()
      : chipGal(p) + (p.unitKey < 0 && !p.skip ? incTo(p) : '');
    function chipGal(p) { return p.skip ? `<span class="chip">Skipped</span>${skipBox(p)}`
      : p.status === 'found' ? `<span class="chip t-blue" title="${esc(p.gal.display)}">GAL: ${esc(p.gal.name)}</span>${skipBox(p)}`
      : p.status === 'pick' ? `<select class="sel" data-ipick="${p.i}" style="width:auto;height:28px;font-size:12px" aria-label="Which ${esc(p.name)}"><option value="">Which one? (${p.cands.length} in the GAL)</option>${p.cands.map((g, k) => `<option value="${k}" ${String(p.pick) === String(k) ? 'selected' : ''}>${esc(g.display)}</option>`).join('')}<option value="type" ${p.pick === 'type' ? 'selected' : ''}>None of these: type an email</option><option value="skip">Skip this person</option></select>${p.pick === 'type' ? mail(p) : ''}${skipBox(p)}`
      : p.status === 'missing' ? `<span class="chip t-amb">Not in the GAL</span>${mail(p)}${skipBox(p)}`
      : '<span class="chip">Checking...</span>'; }
    const later = (p) => (I.only && !I.inc) || p.status === 'roster' || p.skip ? '' : `<label class="row" style="font-size:12px;gap:4px" title="Not here yet: left off roll call until they arrive"><input type="checkbox" data-ilater="${p.i}" ${p.later ? 'checked' : ''} />Not here yet</label>${p.later ? `<input type="date" class="inp" data-iarr="${p.i}" style="width:150px;height:28px;font-size:12px" value="${esc(p.arrives || '')}" aria-label="Arrives on" title="Arrives on (leave empty if not known; 30 days from now is used)" />` : ''}`;
    const IC = I.cols || new Set();
    // Personnel info: what would change for people already here (tick to update), and what new people come with.
    const infoChip = (p) => { if (p.skip) return ''; const keys = Object.keys(p.info || {}).filter(c => IC.has(c));
      if (p.status !== 'roster') return (keys.length && impWhatOk(I, 'info') ? `<span class="chip" title="${esc(keys.map(c => `${pfLabel(c)}: ${p.info[c]}`).join('\n'))}">+ ${keys.length} info</span>` : '') + recChip(I, p, 0, IC);
      const d = impInfoDiff(I, p, IC), ch = Object.keys(d), rc = recChip(I, Object.assign({}, p, { upd: true }), p.memberId, IC); if (!ch.length && !rc) return '';
      return `<label class="row" style="font-size:12px;gap:4px" title="${esc(ch.map(c => `${pfLabel(c)}: ${d[c][0] || '(blank)'} to ${d[c][1]}`).join('\n'))}"><input type="checkbox" data-iupd="${p.i}" ${p.upd === false ? '' : 'checked'} />Update${ch.length ? ' ' + esc(ch.map(pfLabel).join(', ')) : ''}</label>${p.upd === false ? '' : rc}`; };
    const line = (p, seat) => `<div class="irow"><span class="grow">${seat ? `<span class="muted">${esc(seat)}: </span>` : ''}<strong>${esc(p.name)}</strong>${p.check ? ' <span class="chip t-amb">GenAI was unsure</span>' : ''}${p.guess && p.status === 'pick' ? ' <span class="chip t-blue" title="Picked because most people on this roster are in that unit. Change it if it is wrong.">Best guess</span>' : ''}</span>${chip(p)}${infoChip(p)}${later(p)}</div>`;
    const tree = I.units.map(u => `<div class="iunit" style="margin-left:${u.depth * 18}px"><div class="irow"><strong>${esc(u.name)}</strong>${S.units.some(x => x.Title.toLowerCase() === u.name.toLowerCase()) ? '<span class="chip">Team exists, will reuse</span>' : '<span class="chip t-blue">New team</span>'}</div>
      ${u.seats.map(st => st.holder ? line(st.holder, st.title) : `<div class="irow muted">${esc(st.title)}: vacant</div>`).join('')}${u.people.map(p => line(p)).join('')}</div>`).join('') + (I.flat ? `<div class="iunit">${I.people.map(p => line(p)).join('')}</div>` : I.people.some(p => p.unitKey < 0) ? `<div class="iunit"><div class="irow"><strong>From lists with no teams</strong><span class="muted" style="font-size:12px">People on Echelon are updated. New ones go in as Incoming.</span></div>${I.people.filter(p => p.unitKey < 0).map(p => line(p)).join('')}</div>` : '');
    const n = { u: I.units.length, s: I.units.reduce((a, u) => a + u.seats.length, 0), p: I.people.filter(p => p.status !== 'roster' && !p.skip).length, mv: I.people.filter(p => p.status === 'roster' && p.move !== false && impMoves(p)).length,
      up: I.people.filter(p => p.status === 'roster' && p.upd !== false && Object.keys(impInfoDiff(I, p, IC)).length).length,
      r: I.people.filter(p => !p.skip).reduce((a, p) => a + recPlan(p, p.status === 'roster' ? p.memberId : 0, I.what, IC).length, 0) };
    const has = impHas(I);
    const noCol = [...new Set(I.people.flatMap(p => Object.keys(p.info || {})))].filter(c => !IC.has(c));
    const adding = incAdding(I), need = I.only && !adding.length ? 0 : I.people.filter(p => p.status === 'pick' && p.pick === '' && !p.skip).length, gone = adding.length ? 0 : I.people.filter(p => p.status !== 'roster' && !p.skip).length;
    return intro + `<div class="card">
        <div class="ch"><h3>Preview</h3><span class="muted">${I.note ? esc(I.note) : ''}</span></div>
        ${has.length ? `<div class="row" style="font-size:13px;flex-wrap:wrap"><b>What to import${I.n > 1 ? ` (from ${I.n} answers)` : ''}:</b>${has.map(([k, l]) => `<label class="row" style="gap:4px"><input type="checkbox" data-iwhat="${k}" ${impWhatOk(I, k) ? 'checked' : ''} /> ${esc(l)}</label>`).join('')}</div>` : ''}
        <label class="row" style="font-size:13px"><input type="checkbox" id="imp-only" ${I.only ? 'checked' : ''} ${I.flat ? 'disabled' : ''} /> Only update info for people already on Echelon (add nobody, change no teams or seats, move nobody)${I.flat ? '. This list has no teams, so it updates the people already on Echelon.' : '. Use this for products that cover part of the unit.'}</label>
        ${I.flat ? `<label class="row" style="font-size:13px"><input type="checkbox" id="imp-inc" ${I.inc ? 'checked' : ''} /> Add the people not on Echelon as Incoming (for a gains or inbound list). Each goes under the section the list names, or waits in Incoming, not placed yet, for you to drag to a section.</label>` : ''}
        ${I.only ? '' : `<div class="row" style="font-size:13px"><label for="imp-parent">Put it under</label><select id="imp-parent" class="sel" style="width:auto">${unitOptsFor(I.parent || 0, true)}</select>`}
          <label class="row"><input type="checkbox" id="imp-skip" ${I.skip ? 'checked' : ''} /> Skip people not found in the GAL</label></div>
        ${noCol.length ? `<div class="focus" style="font-size:13px">The roster has ${esc(noCol.map(pfLabel).join(', '))}, but Ech_Members has no column for ${noCol.length === 1 ? 'it' : 'them'} yet, so ${noCol.length === 1 ? 'it is' : 'they are'} skipped. ${isAdmin() ? 'Open Admin, then the list checker, and press Add what\'s missing, then preview again.' : 'Ask a site owner to run the list checker.'}</div>` : ''}
        <div class="itree">${tree}</div>
        <div class="donebar"><span class="muted">${I.only ? `${n.up} to update${n.r ? `, ${n.r} record change${n.r > 1 ? 's' : ''}` : ''}${gone ? `, ${gone} not on Echelon (skipped)` : ''}${adding.length ? `, ${adding.length} to add as Incoming${need ? `. Pick the right person for ${need} name${need > 1 ? 's' : ''} first, type an email, or skip them.` : ''}` : ''}` : `${n.u} teams, ${n.s} seats, ${n.p} new people${n.mv ? `, ${n.mv} moved` : ''}${n.up ? `, ${n.up} updated` : ''}${n.r ? `, ${n.r} record change${n.r > 1 ? 's' : ''}` : ''}${need ? `. Pick the right person for ${need} name${need > 1 ? 's' : ''} first, type an email, or skip them.` : ''}`}</span><span class="row"><button type="button" class="btn" id="imp-clear2">Cancel</button><button type="button" class="btn pri" id="imp-go" ${need || I.busy ? 'disabled' : ''}>${I.only ? (adding.length ? 'Import' : 'Update info') : 'Import'}</button></span></div>
      </div>`;
  };

  const impMoves = (p) => { const m = S.allMembers.find(x => num(x.Id) === num(p.memberId)), u = S.imp.units[p.unitKey]; return !!m && !m.DepartedOn && !!u && unitTitle(m.UnitId).toLowerCase() !== u.name.toLowerCase(); };
  const runImport = async (btn) => {
    const I = S.imp, unitId = {}, memId = {}, IC = I.cols || await memCols();
    // Only update info: change the personnel fields of people already on Echelon, nothing else.
    if (I.only) { let up = 0, rc = 0;
      for (const p of I.people) { if (p.skip || p.upd === false) continue;
        let mid = p.status === 'roster' ? num(p.memberId) : 0;
        if (!mid && p.status === 'pick' && p.pick !== '' && p.pick !== 'type') { const ex = onRoster((p.cands[num(p.pick)] || {}).email || ''); if (ex) mid = num(ex.Id); }
        if (!mid) continue; p.memberId = mid;
        const d = impInfoDiff(I, p, IC), patch = Object.fromEntries(Object.keys(d).map(c => [c, d[c][1]]));
        if (Object.keys(patch).length) { btn.textContent = `Updating ${up + 1}...`; await saveMember(mid, patch); up++; }
        rc += await recApply(I, p, mid, IC, btn); }
      // A gains or inbound list: the people not on Echelon go in as Incoming, under the section the list names or Not placed yet.
      let add = 0, placed = 0;
      for (const p of incAdding(I)) {
        if (p.status === 'pick') { if (p.pick === '') continue; p.gal = p.pick === 'type' ? null : p.cands[num(p.pick)]; }
        const g = p.gal, email = (g ? g.email : String(p.email || '')).toLowerCase().trim();
        if (email && !/@/.test(email)) continue;
        if (email && onRoster(email)) continue;
        const uid = incUnit(p), u = S.units.find(x => num(x.Id) === uid);
        const arrive = p.later ? (p.arrives && p.arrives > todayStr() ? p.arrives : localISO(new Date(Date.now() + 30 * 864e5))) : '';
        const info = impInfoNew(I, p, IC);
        btn.textContent = `Adding ${add + 1}...`;
        const nm = await spCreate(L.members, Object.assign({ Title: g ? g.name : p.name, Email: email, UnitId: uid, TeamName: u ? u.Title : '', RoleLevel: 'Member' }, info, arrive && IC.has('ArrivalDate') ? { ArrivalDate: arrive } : {}));
        if (email) { await accessAdd(email, g && g.key); S.acc = null; }
        S.allMembers.push(Object.assign({}, nm, { Title: g ? g.name : p.name, Email: email, UnitId: uid })); add++; if (uid) placed++;
        rc += await recApply(I, p, num(nm.Id), IC, btn);
      }
      S.imp = null; S.orgTab = 'people'; await loadAll();
      const rcs = rc ? `, saved ${rc} record change${rc > 1 ? 's' : ''}` : '';
      return toast(add ? `Updated ${up}, added ${add} as Incoming${add - placed ? ` (${add - placed} not placed yet: drag them to a section)` : ''}${rcs}` : `Updated ${up} ${up === 1 ? 'person' : 'people'}${rcs}. Nobody was added or moved.`); }
    { const g = I.people.filter(p => p.guess && p.status === 'pick' && !p.skip); if (g.length && !confirm(`${g.length} ${g.length === 1 ? 'person was' : 'people were'} matched by best guess: ${g.slice(0, 8).map(p => p.name).join(', ')}${g.length > 8 ? '...' : ''}. Import with those picks? (Cancel to check them first.)`)) return; }
    const top = num($('imp-parent').value), skip = $('imp-skip').checked;
    let made = { u: 0, s: 0, p: 0, m: 0, up: 0, r: 0 };
    for (const u of I.units) {
      const parent = u.parentKey < 0 ? top : unitId[u.parentKey];
      // Same name under the same parent; otherwise only a single same-named team inside the chosen area (never a namesake somewhere else).
      const named = S.units.filter(x => x.Title.toLowerCase() === u.name.toLowerCase()), inArea = top ? named.filter(x => subtreeIds(top).includes(num(x.Id))) : named;
      const have = named.find(x => num(x.ParentUnitId) === num(parent)) || (inArea.length === 1 ? inArea[0] : null);
      if (have) { unitId[u.key] = num(have.Id); continue; }
      btn.textContent = `Adding team ${u.name}...`;
      const nu = await spCreate(L.units, { Title: u.name, ParentUnitId: num(parent), SortOrder: S.units.length + u.key + 1 });
      unitId[u.key] = num(nu.Id); made.u++;
      S.units.push(Object.assign({}, nu, { Title: u.name, ParentUnitId: num(parent) }));
    }
    const unitName = (k) => I.units[k].name;
    const typed = (p) => p.status === 'pick' && p.pick === 'type';
    await keepMe(I.people.filter(p => !p.skip).map(p => typed(p) ? p.email : p.status === 'pick' ? (p.cands[num(p.pick)] || {}).email : p.gal ? p.gal.email : p.email), unitId[(I.units.find(u => u.parentKey < 0) || {}).key] || top);
    for (const p of I.people) {
      if (p.status === 'roster') { memId[p.i] = p.memberId;
        const mv = p.move !== false && impMoves(p), d = p.upd === false ? {} : impInfoDiff(I, p, IC), up = Object.fromEntries(Object.keys(d).map(c => [c, d[c][1]]));
        if (mv || Object.keys(up).length) { btn.textContent = mv ? `Moving ${made.m + 1}...` : `Updating ${made.up + 1}...`; await saveMember(p.memberId, Object.assign(up, mv ? { UnitId: unitId[p.unitKey] } : {})); if (mv) made.m++; if (Object.keys(up).length) made.up++; }
        continue; }
      if (p.skip) continue;
      if (p.status === 'pick') { p.gal = typed(p) ? null : p.cands[num(p.pick)]; }
      if (p.status === 'missing' && skip) continue;
      const g = p.gal, email = (g ? g.email : String(p.email || '')).toLowerCase().trim();
      const ex = email && onRoster(email); if (ex) { memId[p.i] = num(ex.Id); continue; }
      btn.textContent = `Adding ${made.p + 1}...`;
      const role = p.seats.map(s => roleFromTitle(s.title)).sort((a, b) => ROLES.indexOf(b) - ROLES.indexOf(a))[0] || 'Member';
      const arrive = p.later ? (p.arrives && p.arrives > todayStr() ? p.arrives : (() => { const d = new Date(Date.now() + 30 * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })()) : '';
      const info = impInfoNew(I, p, IC);
      const uid = p.unitKey < 0 ? incUnit(p) : unitId[p.unitKey], tname = p.unitKey < 0 ? unitTitle(uid) : unitName(p.unitKey); // from a list with no teams: Incoming
      const nm = await spCreate(L.members, Object.assign({ Title: g ? g.name : p.name, Email: email, UnitId: uid, TeamName: tname, RoleLevel: role }, info, arrive ? { ArrivalDate: arrive } : {}));
      memId[p.i] = num(nm.Id); made.p++;
      await accessAdd(email, g && g.key); S.acc = null;
      const rec = Object.assign({}, nm, { Title: g ? g.name : p.name, Email: email }); S.allMembers.push(rec); S.members.push(rec);
    }
    // Records (duties, accounts, feedback, training, other info) for everyone on this import who is now on Echelon.
    for (const p of I.people) { if (p.skip || !memId[p.i]) continue; made.r += await recApply(I, p, memId[p.i], IC, btn); }
    for (const u of I.units) for (const st of u.seats) {
      const uid = unitId[u.key];
      let seat = S.positions.find(x => num(x.UnitId) === uid && x.Title.toLowerCase() === st.title.toLowerCase());
      if (!seat) { btn.textContent = `Adding seat ${st.title}...`; seat = await spCreate(L.positions, { Title: st.title, UnitId: uid, SeatType: st.lead ? 'Lead' : 'Duty', IsLead: !!st.lead }); made.s++; }
      const mid = st.holder && memId[st.holder.i];
      const pr = activeAssignments().find(a => num(a.PositionId) === num(seat.Id) && a.AssignType === 'Primary');
      if (mid && num(pr && pr.MemberId) !== mid) await setPrimary(num(seat.Id), mid, st.title, uid);
    }
    S.imp = null; S.orgTab = 'people'; await loadAll();
    toast(`Imported ${made.u} teams, ${made.s} seats, ${made.p} people${made.m ? `, moved ${made.m}` : ''}${made.up ? `, updated ${made.up}` : ''}${made.r ? `, saved ${made.r} record change${made.r > 1 ? 's' : ''}` : ''}`);
  };

  /* ===== Admin tab (site owners) ===== */
  const appUrl = (name) => `${location.pathname}?app=${encodeURIComponent(name)}`;
  const adminChecks = () => {
    const out = [];
    const col = (rows, c, list) => { if (rows.length && !hasCol(rows, c)) out.push(`${list}.${c}`); };
    col(S.allMembers, 'Capacity', 'Ech_Members'); col(S.allMembers, 'DepartedOn', 'Ech_Members'); col(S.allMembers, 'Prefs', 'Ech_Members'); col(S.allMembers, 'LastSeen', 'Ech_Members');
    col(S.tasks, 'DelegatedById', 'Ech_Tasks'); col(S.tasks, 'PriorityRank', 'Ech_Tasks'); col(S.tasks, 'OnWar', 'Ech_Tasks'); col(S.tasks, 'Customer', 'Ech_Tasks'); col(S.tasks, 'Importance', 'Ech_Tasks');
    col(S.groups || [], 'TaskBy', 'Ech_Groups'); col(S.groups || [], 'AddBy', 'Ech_Groups');
    if (S.settings) { col([S.settings], 'DefaultCapacity', 'Ech_Settings'); col([S.settings], 'Config', 'Ech_Settings'); }
    return out;
  };
