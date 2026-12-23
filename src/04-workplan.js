  /* ===== Org chart: plans, Undo, merge and split, the Structure outline and placing new people =====
     Every change to the org chart is an "op" ({ t: 'move', id, to }, ...). orgView() plays ops onto copies of the teams, seats,
     people and assignments; orgDiff() compares that with SharePoint as it is; orgApply() writes the difference and keeps a record
     of how to put each write back. Outside a plan a change is applied at once and lands on the Undo list. Inside a plan
     (S.plan) ops only pile up and the chart shows the result; Make these changes applies them all as one Undo step.
     New teams and seats in a plan get ids from TMP up, so they sort after real ones (the lead seat is the lowest Id). */
  const TMP = 1e9, isTmp = (id) => num(id) >= TMP;
  const PLAN_KEY = 'ech-orgplan', UNDO_KEY = 'ech-orgundo', TREE_KEY = 'ech-otree';
  const meKey = () => String((S.me && (S.me.Email || S.me.Id)) || '').toLowerCase();
  const planLoad = () => { try { const p = JSON.parse(localStorage.getItem(PLAN_KEY) || 'null'); return p && Array.isArray(p.ops) && p.by === meKey() ? p : null; } catch (e) { return null; } };
  const planSave = () => { try { if (S.plan) localStorage.setItem(PLAN_KEY, JSON.stringify(Object.assign({}, S.plan, { by: meKey() }))); else localStorage.removeItem(PLAN_KEY); } catch (e) {} };
  const planNew = () => ({ ops: [], seq: TMP, name: '' });
  const planOn = () => !!S.plan;
  const tmpId = () => { if (S.plan) return ++S.plan.seq; S.tmpSeq = Math.max(num(S.tmpSeq) || TMP, TMP) + 1; return S.tmpSeq; };

  const liveOf = (arr) => arr.filter(a => (!a.EndDate || String(a.EndDate).slice(0, 10) >= todayStr()) && (!asgStart(a) || asgStart(a) <= todayStr()));
  const primaryIn = (arr, pid) => { const a = liveOf(arr).find(x => num(x.PositionId) === num(pid) && x.AssignType === 'Primary'); return num(a && a.MemberId); };
  const cp = (a) => a.map(x => Object.assign({}, x));
  const teamTaskOpen = (t, u, ppl) => isOpen(t.Status) && t.Kind !== 'Personal' && !num(t.AssignedSeatId) && (num(t.UnitId) === num(u.Id) || t.TeamName === u.Title) && !ppl.some(m => num(m.Id) === num(t.OwnerMemberId));

  // Play ops onto copies. Returns the copies plus what changed (for marks on the chart), a sentence for each op, and ops that no longer fit.
  const orgView = (opsIn) => {
    const ops = opsIn || (S.plan ? S.plan.ops : []);
    const V = { units: cp(S.units), allMembers: cp(S.allMembers), positions: cp(S.positions), assignments: cp(S.assignments), tasks: new Map(), moved: new Map(), fresh: new Set(), text: [], bad: new Set(), why: [] };
    let aSeq = TMP;
    const U = (id) => V.units.find(u => num(u.Id) === num(id));
    const M = (id) => V.allMembers.find(m => num(m.Id) === num(id) && !m.DepartedOn);
    const P = (id) => V.positions.find(p => num(p.Id) === num(id));
    const T = (id) => (U(id) || {}).Title || '';
    const kids = (id) => V.units.filter(u => num(u.ParentUnitId) === num(id) && num(u.Id) !== num(id));
    const sub = (id) => { const out = [num(id)]; for (let i = 0; i < out.length && i < 500; i++) kids(out[i]).forEach(k => { if (!out.includes(num(k.Id))) out.push(num(k.Id)); }); return out; };
    const ppl = (id) => V.allMembers.filter(m => !m.DepartedOn && num(m.UnitId) === num(id));
    const seatsOf = (id) => V.positions.filter(p => num(p.UnitId) === num(id));
    const leadsOf = (id) => seatsOf(id).filter(p => yes(p.IsLead)).sort((a, b) => num(a.Id) - num(b.Id));
    const holder = (pid) => primaryIn(V.assignments, pid);
    const nameOk = (name, except) => !!name && !V.units.some(u => num(u.Id) !== num(except) && String(u.Title).toLowerCase() === String(name).toLowerCase());
    const moveP = (id, to) => { const m = M(id); if (!m || num(m.UnitId) === num(to)) return; if (!V.moved.has(num(m.Id))) V.moved.set(num(m.Id), num((S.allMembers.find(x => num(x.Id) === num(id)) || {}).UnitId)); m.UnitId = num(to); m.TeamName = T(to); };
    const setHolder = (pid, mid) => {
      const p = P(pid); if (!p) return;
      liveOf(V.assignments).filter(a => num(a.PositionId) === num(pid) && a.AssignType === 'Primary').forEach(a => { a.EndDate = addDays(-1); });
      const m = M(mid); if (m) V.assignments.push({ Id: ++aSeq, PositionId: num(pid), PositionName: p.Title, UnitId: num(p.UnitId), MemberId: num(m.Id), MemberName: m.Title, AssignType: 'Primary', EndDate: '', StartDate: '' });
    };
    const dropSeat = (pid) => { liveOf(V.assignments).filter(a => num(a.PositionId) === num(pid)).forEach(a => { a.EndDate = addDays(-1); }); V.positions = V.positions.filter(p => num(p.Id) !== num(pid)); };
    const moveTasks = (from, to) => { const f = U(from), t2 = U(to); if (!f || !t2) return;
      S.tasks.filter(t => teamTaskOpen(t, f, ppl(from))).forEach(t => { if (!V.tasks.has(num(t.Id)) || num(V.tasks.get(num(t.Id)).UnitId) === num(from)) V.tasks.set(num(t.Id), { UnitId: num(to), TeamName: t2.Title }); }); };
    const removeUnit = (id, to) => { // people, teams under it, open team tasks go to `to`; its seats go away
      moveTasks(id, to); ppl(id).forEach(m => moveP(m.Id, to)); kids(id).forEach(k => { k.ParentUnitId = num(to); });
      seatsOf(id).forEach(p => dropSeat(p.Id)); V.units = V.units.filter(u => num(u.Id) !== num(id)); };
    const leadSeat = (uid, idx) => { let s = leadsOf(uid)[idx]; if (!s) { s = { Id: tmpSeat(), Title: `${idx ? 'Deputy' : 'Lead'}, ${T(uid)}`, UnitId: num(uid), SeatType: 'Lead', IsLead: true }; V.positions.push(s); } return s; };
    let sSeq = Math.max(TMP, ...ops.map(o => num(o.seatId) || 0)) + 500000;
    const tmpSeat = () => ++sSeq;
    const who = (id) => (M(id) || {}).Title || 'someone';
    // A lead who is not an admin changes only their own area. Teams they add inside it count as theirs; the top of their area
    // can be renamed and get a lead, but not moved, merged, split away, deleted or put under a new level.
    const sc = orgScope(), inSc = (id) => !sc || sc.has(num(id)) || V.fresh.has(num(id)), top = (id) => !!sc && !inSc((U(id) || {}).ParentUnitId);
    const opOk = (o) => { const P2 = (id) => (P(id) || {}).UnitId;
      if (!sc) return true;
      if (o.t === 'move') { const m = M(o.id); return !!m && inSc(m.UnitId) && !!num(o.to) && inSc(o.to); }
      if (o.t === 'unit') return inSc(o.id) && (o.parent == null || num(o.parent) === num((U(o.id) || {}).ParentUnitId) || (!top(o.id) && !!num(o.parent) && inSc(o.parent)));
      if (o.t === 'addUnit') return !!num(o.parent) && inSc(o.parent);
      if (o.t === 'wrap') return (o.with || [o.id]).every(x => inSc(x) && !top(x));
      if (o.t === 'delUnit') return inSc(o.id) && !top(o.id);
      if (o.t === 'merge') return inSc(o.id) && inSc(o.into) && !top(o.id);
      if (o.t === 'split') { const dests = Object.values(o.to || {}).concat(Object.values(o.kids || {})).filter(v => v && v !== 'stay' && String(v)[0] !== 'n');
        return inSc(o.id) && dests.every(inSc) && (!top(o.id) || (o.keep && o.under) || !(o.parts || []).some(p => p.name)) && (o.keep || !top(o.id)); }
      if (o.t === 'lead') return inSc(o.uid);
      if (o.t === 'addSeat') return inSc(o.unit);
      if (o.t === 'seat') return inSc(P2(o.id)) && (o.unit == null || inSc(o.unit));
      if (o.t === 'delSeat') return inSc(P2(o.id));
      return false; };
    ops.forEach((o, i) => {
      const no = (why) => { V.bad.add(i); V.why[i] = why; V.text[i] = V.text[i] || why; };
      try {
        if (!opOk(o)) return no('That change is outside your area');
        if (o.t === 'move') { const m = M(o.id); if (!m) return no('That person is no longer on the roster');
          if (num(o.to) && !U(o.to)) return no(`${m.Title}'s new team is gone`);
          V.text[i] = num(o.to) ? `Move ${m.Title} to ${T(o.to)}` : `Move ${m.Title} to Not placed yet`; moveP(o.id, o.to); return; }
        if (o.t === 'unit') { const u = U(o.id); if (!u) return no('That team is gone'); const was = u.Title, parts = [];
          if (o.name != null && o.name !== u.Title) { if (!nameOk(o.name, u.Id)) return no(`There is already a team called ${o.name}`); parts.push(`Rename ${was} to ${o.name}`); u.Title = o.name;
            V.allMembers.filter(m => num(m.UnitId) === num(u.Id)).forEach(m => { m.TeamName = o.name; }); leadsOf(u.Id).forEach(p => { if (/^(Lead|Deputy), /.test(p.Title)) p.Title = p.Title.replace(/, .*$/, ', ' + o.name); }); }
          if (o.parent != null && num(o.parent) !== num(u.ParentUnitId)) { if (num(o.parent) && (!U(o.parent) || sub(u.Id).includes(num(o.parent)))) return no(`${u.Title} cannot go under a team inside it`);
            parts.push(num(o.parent) ? `Move ${u.Title} under ${T(o.parent)}` : `Make ${u.Title} a top team`); u.ParentUnitId = num(o.parent); }
          V.text[i] = parts.join(', ') || `No change to ${u.Title}`; return; }
        if (o.t === 'addUnit') { if (num(o.parent) && !U(o.parent)) return no(`The team above ${o.name} is gone`); if (!nameOk(o.name)) return no(`There is already a team called ${o.name}`);
          V.units.push({ Id: num(o.id), Title: o.name, ParentUnitId: num(o.parent), SortOrder: 999 }); V.fresh.add(num(o.id));
          if (num(o.lead) && M(o.lead)) setHolder(leadSeat(o.id, 0).Id, o.lead);
          V.text[i] = `New team ${o.name}${num(o.parent) ? ` under ${T(o.parent)}` : ' at the top'}${num(o.lead) && M(o.lead) ? `, led by ${who(o.lead)}` : ''}`; return; }
        if (o.t === 'wrap') { const u = U(o.id); if (!u) return no('That team is gone'); if (!nameOk(o.name)) return no(`There is already a team called ${o.name}`);
          V.units.push({ Id: num(o.newId), Title: o.name, ParentUnitId: num(u.ParentUnitId), SortOrder: num(u.SortOrder) }); V.fresh.add(num(o.newId));
          (o.with || [u.Id]).map(U).filter(Boolean).forEach(x => { x.ParentUnitId = num(o.newId); });
          if (num(o.lead) && M(o.lead)) setHolder(leadSeat(o.newId, 0).Id, o.lead);
          V.text[i] = `New level ${o.name} above ${(o.with || [u.Id]).map(T).filter(Boolean).join(', ')}${num(o.lead) && M(o.lead) ? `, led by ${who(o.lead)}` : ''}`; return; }
        if (o.t === 'delUnit') { const u = U(o.id); if (!u) return no('That team is gone'); const to = num(u.ParentUnitId);
          if (!to && (ppl(u.Id).length || kids(u.Id).length)) return no(`${u.Title} is a top team. Move its people and teams out first.`);
          V.text[i] = `Remove ${u.Title}${to ? `. Its people and teams move up to ${T(to)}` : ''}`; removeUnit(u.Id, to); return; }
        if (o.t === 'merge') { const u = U(o.id), into = U(o.into); if (!u || !into) return no('A team in this merge is gone'); if (sub(u.Id).includes(num(into.Id))) return no(`${u.Title} cannot merge into a team inside it`);
          const lead = holder((leadsOf(u.Id)[0] || {}).Id);
          seatsOf(u.Id).filter(p => !yes(p.IsLead)).forEach(p => { p.UnitId = num(into.Id); liveOf(V.assignments).filter(a => num(a.PositionId) === num(p.Id)).forEach(a => { a.UnitId = num(into.Id); }); });
          V.text[i] = `Merge ${u.Title} into ${into.Title}`; removeUnit(u.Id, into.Id);
          if (o.dep && lead) { const d = leadSeat(into.Id, 1); if (!holder(d.Id) && holder((leadsOf(into.Id)[0] || {}).Id) !== lead) { setHolder(d.Id, lead); V.text[i] += `. ${who(lead)} becomes its deputy`; } }
          return; }
        if (o.t === 'split') { const u = U(o.id); if (!u) return no('That team is gone'); const parts = (o.parts || []).filter(p => p.name);
          for (const p of parts) if (!nameOk(p.name)) return no(`There is already a team called ${p.name}`);
          const under = o.keep && o.under ? num(u.Id) : num(u.ParentUnitId);
          if (!o.keep && !parts.length && !under && (ppl(u.Id).some(m => !o.to || !o.to[m.Id]) || kids(u.Id).some(k => !o.kids || !o.kids[k.Id]))) return no(`${u.Title} is a top team. Pick a team for everyone first.`);
          parts.forEach(p => { V.units.push({ Id: num(p.id), Title: p.name, ParentUnitId: under, SortOrder: num(u.SortOrder) }); V.fresh.add(num(p.id)); });
          const dest = (v) => !v || v === 'stay' ? 0 : String(v)[0] === 'n' ? num((parts.find(p => String(p.key) === String(v)) || {}).id) : num(v);
          Object.entries(o.to || {}).forEach(([mid, v]) => { const d = dest(v); if (d && U(d)) moveP(mid, d); });
          Object.entries(o.kids || {}).forEach(([kid, v]) => { const d = dest(v), k = U(kid); if (d && k && U(d) && !sub(k.Id).includes(d)) k.ParentUnitId = d; });
          parts.forEach(p => { if (num(p.lead) && M(p.lead)) setHolder(leadSeat(p.id, 0).Id, p.lead); });
          const names = parts.map(p => p.name);
          if (!o.keep) { const to = parts.length ? num(parts[0].id) : num(u.ParentUnitId);
            seatsOf(u.Id).filter(p => !yes(p.IsLead)).forEach(p => { p.UnitId = to; });
            removeUnit(u.Id, to); V.text[i] = parts.length ? `Split ${u.Title} into ${names.join(', ')}` : `Break up ${u.Title}`; }
          else V.text[i] = `Make ${names.join(', ')} out of ${u.Title}`;
          return; }
        if (o.t === 'lead') { const u = U(o.uid); if (!u) return no('That team is gone'); const idx = o.which === 'deputy' ? 1 : 0, word = idx ? 'deputy' : 'lead';
          if (!num(o.member)) { const s = leadsOf(u.Id)[idx]; if (s && holder(s.Id)) { setHolder(s.Id, 0); V.text[i] = `${u.Title} has no ${word}`; } else V.text[i] = `No change to ${u.Title}`; return; }
          if (!M(o.member)) return no('That person is no longer on the roster');
          const s = leadSeat(u.Id, idx); if (holder(s.Id) !== num(o.member)) setHolder(s.Id, o.member); V.text[i] = `${who(o.member)} is the ${word} of ${u.Title}`; return; }
        if (o.t === 'addSeat') { if (!U(o.unit)) return no('That team is gone'); V.positions.push({ Id: num(o.id), Title: o.title, UnitId: num(o.unit), SeatType: o.type || (o.isLead ? 'Lead' : 'Duty'), IsLead: !!o.isLead });
          if (num(o.holder) && M(o.holder)) setHolder(o.id, o.holder); V.text[i] = `New position ${o.title} on ${T(o.unit)}${num(o.holder) && M(o.holder) ? `, held by ${who(o.holder)}` : ''}`; return; }
        if (o.t === 'seat') { const p = P(o.id); if (!p) return no('That position is gone'); const parts = [], was = p.Title;
          if (o.title != null && o.title !== p.Title) { parts.push(`Rename ${was} to ${o.title}`); p.Title = o.title; }
          if (o.unit != null && num(o.unit) !== num(p.UnitId)) { if (!U(o.unit)) return no('That team is gone'); parts.push(`Move ${p.Title} to ${T(o.unit)}`); p.UnitId = num(o.unit); }
          if (o.isLead != null && (!!o.isLead !== yes(p.IsLead) || (o.type && o.type !== p.SeatType))) { p.IsLead = !!o.isLead; p.SeatType = !o.isLead ? 'Duty' : o.type || (isTL(p) ? 'TeamLead' : 'Lead'); parts.push(`${p.Title} is ${!o.isLead ? 'a duty position' : p.SeatType === 'TeamLead' ? 'a team lead seat' : 'a lead seat'}`); }
          liveOf(V.assignments).filter(a => num(a.PositionId) === num(p.Id)).forEach(a => { a.PositionName = p.Title; a.UnitId = num(p.UnitId); });
          if (o.holder != null && num(o.holder) !== holder(p.Id)) { if (num(o.holder) && !M(o.holder)) return no('That person is no longer on the roster'); setHolder(p.Id, o.holder); parts.push(num(o.holder) ? `${who(o.holder)} holds ${p.Title}` : `${p.Title} is vacant`); }
          V.text[i] = parts.join(', ') || `No change to ${p.Title}`; return; }
        if (o.t === 'delSeat') { const p = P(o.id); if (!p) return no('That position is gone'); V.text[i] = `Remove position ${p.Title}`; dropSeat(p.Id); return; }
        no('Echelon does not know this change');
      } catch (e) { no(e.message); }
    });
    V.members = V.allMembers.filter(m => !m.DepartedOn && !(m.ArrivalDate && String(m.ArrivalDate).slice(0, 10) > todayStr()));
    return V;
  };
  // Render with the plan applied: the chart, table and pop-ups read S as usual.
  const planView = (fn) => {
    if (!S.plan || !S.plan.ops.length || S.planV) return fn();
    const V = orgView(), keep = { units: S.units, members: S.members, allMembers: S.allMembers, positions: S.positions, assignments: S.assignments };
    Object.assign(S, { units: V.units, members: V.members, allMembers: V.allMembers, positions: V.positions, assignments: V.assignments }); S.planV = V; S.planReal = keep;
    try { return fn(); } finally { Object.assign(S, keep); S.planV = null; S.planReal = null; }
  };

  // What has to be written to SharePoint to get from now to the view.
  const orgDiff = (V) => {
    const ch = [], has = (arr, id) => arr.some(x => num(x.Id) === num(id));
    const goneU = new Set(S.units.filter(r => !has(V.units, r.Id)).map(r => num(r.Id)));
    V.units.filter(u => isTmp(u.Id)).forEach(u => ch.push({ k: 'newUnit', u }));
    V.units.filter(u => !isTmp(u.Id)).forEach(u => { const r = S.units.find(x => num(x.Id) === num(u.Id)); if (r && (r.Title !== u.Title || num(r.ParentUnitId) !== num(u.ParentUnitId))) ch.push({ k: 'unit', id: num(u.Id), v: { Title: u.Title, ParentUnitId: num(u.ParentUnitId) }, was: { Title: r.Title, ParentUnitId: num(r.ParentUnitId) } }); });
    V.positions.filter(p => isTmp(p.Id)).forEach(p => ch.push({ k: 'newSeat', p }));
    V.positions.filter(p => !isTmp(p.Id)).forEach(p => { const r = S.positions.find(x => num(x.Id) === num(p.Id)); const f = (x) => ({ Title: x.Title, UnitId: num(x.UnitId), IsLead: yes(x.IsLead), SeatType: x.SeatType || (yes(x.IsLead) ? 'Lead' : 'Duty') });
      if (r && JSON.stringify(f(r)) !== JSON.stringify(f(p))) ch.push({ k: 'seatEdit', id: num(p.Id), v: f(p), was: f(r) }); });
    V.allMembers.forEach(m => { const r = S.allMembers.find(x => num(x.Id) === num(m.Id)); if (r && !r.DepartedOn && num(r.UnitId) !== num(m.UnitId)) ch.push({ k: 'move', id: num(m.Id), to: num(m.UnitId), was: num(r.UnitId) }); });
    V.tasks.forEach((v, id) => { const t = S.tasks.find(x => num(x.Id) === num(id)); if (t && (num(t.UnitId) !== num(v.UnitId) || t.TeamName !== v.TeamName)) ch.push({ k: 'task', id: num(id), v, was: { UnitId: num(t.UnitId), TeamName: t.TeamName || '' } }); });
    V.positions.forEach(p => { const now = isTmp(p.Id) ? 0 : primaryIn(S.assignments, p.Id), next = primaryIn(V.assignments, p.Id); if (now !== next) ch.push({ k: 'holder', seat: num(p.Id), to: next, was: now }); });
    S.positions.filter(r => !has(V.positions, r.Id)).forEach(r => ch.push({ k: 'delSeat', id: num(r.Id) }));
    goneU.forEach(id => ch.push({ k: 'delUnit', id }));
    return ch;
  };

  // Write the changes. Returns the records Undo needs, newest last.
  const orgApply = async (ch, btn) => {
    const map = new Map(), undo = [], fails = [];
    const rid = (x) => isTmp(x) ? num(map.get(num(x))) : num(x);
    let n = 0; const prog = () => { if (btn) btn.textContent = `Saving ${++n} of ${ch.length}...`; };
    const step = async (what, fn) => { prog(); try { await fn(); } catch (e) { fails.push(`${what}: ${e.message}`); } };
    const of = (k) => ch.filter(c => c.k === k);
    let pend = of('newUnit');
    for (let g = 0; pend.length && g < 60; g++) {
      const ready = pend.filter(c => !isTmp(c.u.ParentUnitId) || map.has(num(c.u.ParentUnitId))); if (!ready.length) break;
      for (const c of ready) await step(`Add ${c.u.Title}`, async () => { const it = await spCreate(L.units, { Title: c.u.Title, ParentUnitId: rid(c.u.ParentUnitId), SortOrder: S.units.length + 1 });
        map.set(num(c.u.Id), num(it.Id)); S.units.push(Object.assign({}, it, { Id: num(it.Id), Title: c.u.Title, ParentUnitId: rid(c.u.ParentUnitId) })); undo.push({ k: 'newUnit', id: num(it.Id), title: c.u.Title }); });
      pend = pend.filter(c => !ready.includes(c));
    }
    for (const c of of('unit')) await step(`Change ${c.was.Title}`, async () => { await saveUnit(c.id, { Title: c.v.Title, ParentUnitId: rid(c.v.ParentUnitId) }); const u = S.units.find(x => num(x.Id) === c.id); if (u) Object.assign(u, { Title: c.v.Title, ParentUnitId: rid(c.v.ParentUnitId) }); undo.push({ k: 'unit', id: c.id, v: c.was }); });
    for (const c of of('newSeat')) await step(`Add ${c.p.Title}`, async () => { const it = await spCreate(L.positions, { Title: c.p.Title, UnitId: rid(c.p.UnitId), SeatType: c.p.SeatType, IsLead: !!c.p.IsLead });
      map.set(num(c.p.Id), num(it.Id)); S.positions.push(Object.assign({}, c.p, it, { Id: num(it.Id), UnitId: rid(c.p.UnitId) })); undo.push({ k: 'newSeat', id: num(it.Id) }); });
    const seatWrite = async (id, v) => { const p = S.positions.find(x => num(x.Id) === num(id)) || {}; await spUpdate(L.positions, id, { Title: v.Title, UnitId: rid(v.UnitId), IsLead: !!v.IsLead, SeatType: v.SeatType });
      if (v.Title !== p.Title || rid(v.UnitId) !== num(p.UnitId)) { await pool(activeAssignments().filter(a => num(a.PositionId) === num(id)), a => spUpdate(L.assignments, a.Id, { PositionName: v.Title, UnitId: rid(v.UnitId) }), 4);
        await pool(S.tasks.filter(t => num(t.AssignedSeatId) === num(id) && isOpen(t.Status)), t => spUpdate(L.tasks, t.Id, { OwnerName: v.Title }), 4); }
      Object.assign(p, { Title: v.Title, UnitId: rid(v.UnitId), IsLead: v.IsLead, SeatType: v.SeatType }); };
    for (const c of of('seatEdit')) await step(`Change ${c.was.Title}`, async () => { await seatWrite(c.id, c.v); undo.push({ k: 'seatEdit', id: c.id, v: c.was }); });
    for (const c of of('move')) await step('Move a person', async () => { const r = await saveMember(c.id, { UnitId: rid(c.to) }); if (r) undo.push({ k: 'move', id: c.id, to: c.was }); });
    for (const c of of('task')) await step('Move a team task', async () => { await spUpdate(L.tasks, c.id, { UnitId: rid(c.v.UnitId), TeamName: c.v.TeamName }); undo.push({ k: 'task', id: c.id, v: c.was }); });
    for (const c of of('holder')) await step('Change who holds a seat', async () => { const id = rid(c.seat), p = S.positions.find(x => num(x.Id) === id);
      if (c.to) await setPrimary(id, c.to, (p && p.Title) || 'Seat', num(p && p.UnitId)); else await clearPrimary(id); undo.push({ k: 'holder', seat: id, to: c.was }); });
    if (of('delSeat').length || of('delUnit').length) await loadAll();
    for (const c of of('delSeat')) await step('Remove a position', async () => { const rec = await seatRemove(c.id); if (rec) undo.push(rec); });
    const depth = (id) => { let d = 0, u = S.units.find(x => num(x.Id) === num(id)); while (u && num(u.ParentUnitId) && d < 50) { u = S.units.find(x => num(x.Id) === num(u.ParentUnitId)); d++; } return d; };
    for (const c of of('delUnit').sort((a, b) => depth(b.id) - depth(a.id))) await step('Remove a team', async () => { const u = S.units.find(x => num(x.Id) === num(c.id)); const g = await spRecycle(L.units, c.id, 'Remove team'); S.units = S.units.filter(x => num(x.Id) !== num(c.id)); undo.push({ k: 'delUnit', id: num(c.id), guid: g, title: u && u.Title }); });
    return { undo, fails, map };
  };
  // Removing a seat: its open tasks go to whoever holds it, its assignments end, it goes to the recycle bin. Undo puts all three back.
  const seatRemove = async (id) => {
    const p = S.positions.find(x => num(x.Id) === num(id)); if (!p) return null;
    const pr = activeAssignments().find(a => num(a.PositionId) === num(id) && a.AssignType === 'Primary'), holderM = pr && S.members.find(m => num(m.Id) === num(pr.MemberId));
    const tasks = [], asg = [];
    await pool(S.tasks.filter(t => isOpen(t.Status) && num(t.AssignedSeatId) === num(id)), async (t) => {
      tasks.push({ id: num(t.Id), was: { AssignedSeatId: num(id), OwnerMemberId: num(t.OwnerMemberId), OwnerName: t.OwnerName || '' } });
      await spUpdate(L.tasks, t.Id, holderM ? { AssignedSeatId: 0, OwnerMemberId: num(holderM.Id), OwnerName: holderM.Title } : { AssignedSeatId: 0, OwnerMemberId: 0, OwnerName: '' });
      await logUpdate(t.Id, 'Reassigned', `Position ${p.Title} was removed${holderM ? `, task went to ${holderM.Title}` : ''}`); }, 3);
    await pool(activeAssignments().filter(a => num(a.PositionId) === num(id)), async (a) => { asg.push({ id: num(a.Id), EndDate: a.EndDate || '' }); await spUpdate(L.assignments, a.Id, { EndDate: addDays(-1) }); }, 3);
    const g = await spRecycle(L.positions, num(id), 'Remove position');
    return { k: 'delSeat', id: num(id), guid: g, title: p.Title, tasks, asg };
  };
  const spRestore = async (guid) => { if (!guid || guid === true) throw new Error('Not in the recycle bin'); await write(`${siteUrl}/_api/web/RecycleBin('${guid}')/restore()`, {}, null, 'Restore from the recycle bin'); };

  // Undo list: newest last, kept for 24 hours on this browser.
  const undoList = () => { try { const v = JSON.parse(localStorage.getItem(UNDO_KEY) || '[]'); return (Array.isArray(v) ? v : []).filter(g => g && g.by === meKey() && Date.now() - g.at < 864e5); } catch (e) { return []; } };
  const undoSave = (v) => { try { localStorage.setItem(UNDO_KEY, JSON.stringify(v.slice(-20))); } catch (e) {} };
  const undoPush = (label, recs) => { if (!recs || !recs.length) return; const v = undoList(); v.push({ at: Date.now(), by: meKey(), label, ops: recs }); undoSave(v); };
  const undoLast = () => undoList().slice(-1)[0] || null;
  const orgUndo = async () => {
    const v = undoList(), g = v.pop(); if (!g) return toast('Nothing to undo');
    const fails = []; let fresh = false;
    const need = async () => { if (!fresh) { await loadAll(); fresh = true; } };
    for (const r of g.ops.slice().reverse()) { try {
      if (r.k === 'delUnit') { await spRestore(r.guid); await spUpdate(L.units, r.id, { Title: r.title }); fresh = false; }
      else if (r.k === 'delSeat') { await spRestore(r.guid); await spUpdate(L.positions, r.id, { Title: r.title });
        await pool(r.asg || [], a => spUpdate(L.assignments, a.id, { EndDate: a.EndDate }), 3); await pool(r.tasks || [], t => spUpdate(L.tasks, t.id, t.was), 3); fresh = false; }
      else if (r.k === 'holder') { await need(); const p = S.positions.find(x => num(x.Id) === num(r.seat)); if (r.to) await setPrimary(r.seat, r.to, (p && p.Title) || 'Seat', num(p && p.UnitId)); else await clearPrimary(r.seat); fresh = false; }
      else if (r.k === 'task') await spUpdate(L.tasks, r.id, r.v);
      else if (r.k === 'move') { await need(); await saveMember(r.id, { UnitId: r.to }); fresh = false; }
      else if (r.k === 'seatEdit') { await need(); await spUpdate(L.positions, r.id, { Title: r.v.Title, UnitId: num(r.v.UnitId), IsLead: !!r.v.IsLead, SeatType: r.v.SeatType });
        await pool(activeAssignments().filter(a => num(a.PositionId) === num(r.id)), a => spUpdate(L.assignments, a.Id, { PositionName: r.v.Title, UnitId: num(r.v.UnitId) }), 4); fresh = false; }
      else if (r.k === 'newSeat') { await need(); await pool(activeAssignments().filter(a => num(a.PositionId) === num(r.id)), a => spUpdate(L.assignments, a.Id, { EndDate: addDays(-1) }), 3); await spRecycle(L.positions, r.id, 'Undo'); fresh = false; }
      else if (r.k === 'unit') { await need(); await saveUnit(r.id, r.v); fresh = false; }
      else if (r.k === 'newUnit') { await need(); if (S.allMembers.some(m => num(m.UnitId) === num(r.id) && !m.DepartedOn) || S.units.some(u => num(u.ParentUnitId) === num(r.id))) fails.push(`${r.title} still has people or teams, so it stays`); else await spRecycle(L.units, r.id, 'Undo'); fresh = false; }
    } catch (e) { fails.push(e.message); } }
    undoSave(v); await loadAll();
    toast(fails.length ? `Undid most of it. ${fails[0]}` : `Undone: ${g.label}`);
  };

  // One way in for every change on the org chart.
  const orgDo = async (ops, label, opts) => {
    ops = [].concat(ops).filter(Boolean); if (!ops.length) return false;
    if (S.plan) {
      const V = orgView(S.plan.ops.concat(ops)), first = S.plan.ops.length, bad = ops.map((o, k) => V.why[first + k]).filter(Boolean);
      if (bad.length) { toast(bad[0]); return false; }
      S.plan.ops.push(...ops); planSave(); S.modal = null; render(); toast(`Added to your plan: ${V.text[first]}${ops.length > 1 ? ` and ${ops.length - 1} more` : ''}`); return true;
    }
    const V = orgView(ops), bad = ops.map((o, k) => V.why[k]).filter(Boolean);
    if (bad.length) { toast(bad[0]); return false; }
    const ch = orgDiff(V); if (!ch.length) { if (!(opts && opts.quiet)) toast('Nothing changed'); return false; }
    const r = await orgApply(ch, opts && opts.btn);
    undoPush(label || V.text.join('; '), r.undo);
    S.modal = null; await loadAll();
    toast(r.fails.length ? `Saved with ${r.fails.length} problem${r.fails.length === 1 ? '' : 's'}: ${r.fails[0]}` : (opts && opts.done) || label || V.text[0], r.undo.length ? () => orgUndo() : null);
    return r;
  };

  // Plan bar buttons
  const planStart = () => { S.plan = planNew(); planSave(); render(); toast('Planning. Nothing saves until you press Make these changes.'); };
  const planApply = async (btn) => {
    const V = orgView(), ch = orgDiff(V); if (!ch.length) { toast('Your plan has no changes to make'); return; }
    const n = S.plan.ops.length - V.bad.size, propId = S.plan.propId, name = S.plan.name;
    const r = await orgApply(ch, btn);
    undoPush(name ? `the plan ${name}` : `your plan (${n} change${n === 1 ? '' : 's'})`, r.undo);
    S.plan = null; planSave();
    if (propId) await saveShared((cur) => ({ orgPlans: (Array.isArray(cur.orgPlans) ? cur.orgPlans : []).filter(p => p.id !== propId) })).catch(() => {});
    await loadAll();
    toast(r.fails.length ? `Made the changes with ${r.fails.length} problem${r.fails.length === 1 ? '' : 's'}: ${r.fails[0]}` : `Made ${n} change${n === 1 ? '' : 's'}`, () => orgUndo());
  };
  const orgProps = () => { let c = {}; try { c = JSON.parse((S.shared && S.shared.Config) || (S.settings && S.settings.Config) || '{}') || {}; } catch (e) { c = {}; } return (Array.isArray(c.orgPlans) ? c.orgPlans : []).filter(p => p && Array.isArray(p.ops)); };
  const planShare = async () => {
    const name = (($('plan-name') || {}).value || S.plan.name || '').trim().slice(0, 80); if (!name) return fieldErr('plan-name', 'Give the plan a name');
    const id = S.plan.propId || `p${Date.now().toString(36)}`, rec = { id, name, by: (S.me && S.me.Title) || '', byKey: meKey(), at: new Date().toISOString(), ops: S.plan.ops.slice(0, 300), seq: S.plan.seq };
    await saveShared((cur) => { const list = (Array.isArray(cur.orgPlans) ? cur.orgPlans : []).filter(p => p.id !== id); list.push(rec); return { orgPlans: list.slice(-10) }; });
    S.plan.name = name; S.plan.propId = id; planSave(); render(); toast(`Saved the proposal ${name}. Anyone who can change the org chart can open it.`);
  };
  const propOpen = (id) => { const p = orgProps().find(x => x.id === id); if (!p) return toast('That proposal is gone');
    if (S.plan && S.plan.ops.length && !S.plan.propId && !confirm('Put your own plan aside and open this proposal? Your plan is thrown away.')) return;
    S.plan = { ops: p.ops.slice(), seq: Math.max(num(p.seq), TMP), name: p.name, propId: p.id }; planSave(); S.modal = null; render(); };
  const propDel = async (id) => { await saveShared((cur) => ({ orgPlans: (Array.isArray(cur.orgPlans) ? cur.orgPlans : []).filter(p => p.id !== id) })); if (S.plan && S.plan.propId === id) { S.plan.propId = null; planSave(); } render(); toast('Proposal deleted'); };

  const planBar = () => { if (!S.plan) return '';
    const V = S.planV || orgView(), n = S.plan.ops.length, bad = V.bad.size;
    return `<div class="planbar" role="region" aria-label="Plan a change">
      <b>${S.plan.name ? `Plan: ${esc(S.plan.name)}` : 'Planning a change'}</b><span class="grow">Nothing saves until you press Make these changes. ${n ? `${n - bad} change${n - bad === 1 ? '' : 's'}${bad ? `, ${bad} no longer possible` : ''}.` : 'Move people, add or merge teams, or change leads as usual.'}</span>
      <input id="plan-name" class="inp" style="width:170px" maxlength="80" placeholder="Name, to save it" value="${esc(S.plan.name || '')}" aria-label="Plan name" />
      <button type="button" class="btn sm" id="plan-share" ${n ? '' : 'disabled'}>${S.plan.propId ? 'Update proposal' : 'Save as a proposal'}</button>
      <button type="button" class="btn sm" id="plan-back" ${n ? '' : 'disabled'}>Undo last</button>
      <button type="button" class="btn sm" id="plan-drop">Throw away</button>
      <button type="button" class="btn sm pri" id="plan-go" ${n - bad ? '' : 'disabled'}>Make these changes</button></div>`; };
  // The plan's changes, each one removable, and how team sizes change.
  const planList = () => { if (!S.plan) return ''; const V = S.planV || orgView(), ops = S.plan.ops, R = S.planReal || S;
    const cnt = (members, id) => members.filter(m => num(m.UnitId) === num(id)).length;
    const delta = V.units.filter(u => !isTmp(u.Id)).map(u => ({ u, a: cnt(R.members, u.Id), b: cnt(V.members, u.Id) })).filter(x => x.a !== x.b);
    return `<div class="opanel"><div class="oph">Changes in this plan (${ops.length})</div><div class="opb">
      ${ops.map((o, i) => `<div class="ochg ${V.bad.has(i) ? 'off' : ''}"><span class="chip ${V.bad.has(i) ? 't-red' : 't-amb'}">${V.bad.has(i) ? 'Not possible' : esc(OPWORD[o.t] || 'Change')}</span><span class="grow">${esc(V.text[i] || '')}</span><button type="button" class="lnk" data-act="opdel" data-i="${i}" aria-label="Remove this change from the plan">Remove</button></div>`).join('') || '<div class="muted" style="font-size:13px">No changes yet.</div>'}
      ${delta.length ? `<div class="muted" style="font-size:12px">${delta.slice(0, 6).map(x => `${esc(x.u.Title)} ${x.a} to ${x.b} people`).join(' · ')}</div>` : ''}</div></div>`; };
  const OPWORD = { move: 'Move', unit: 'Team', addUnit: 'New team', wrap: 'New level', delUnit: 'Remove', merge: 'Merge', split: 'Split', lead: 'Lead', addSeat: 'New position', seat: 'Position', delSeat: 'Remove' };

  /* Structure outline: every team with its lead and headcount, folded where you fold it. Drag a team or a person onto a team. */
  const treeShut = () => { if (!S.treeShut) { S.treeShut = new Set(); try { const v = JSON.parse(localStorage.getItem(TREE_KEY) || 'null'); if (Array.isArray(v)) { v.forEach(x => S.treeShut.add(num(x))); S.treeInit = true; } } catch (e) {} } return S.treeShut; };
  const treeSave = () => { try { localStorage.setItem(TREE_KEY, JSON.stringify([...treeShut()])); } catch (e) {} };
  const treeHtml = (roots, kidsOf, cntOf, sel) => {
    const sh = treeShut(), V = S.planV, live = activeAssignments();
    // A big roster opens with Structure folded two levels below the top of what you can see.
    if (!S.treeInit) { S.treeInit = true; if (S.members.length >= 60) { const walk = (u, d) => { const k = kidsOf(u.Id); if (d >= 2 && k.length) sh.add(num(u.Id)); else k.forEach(x => walk(x, d + 1)); }; roots.forEach(r => walk(r, 0)); } }
    const leadOf = (id) => { const s = leadSeats(id)[0], a = s && live.find(x => num(x.PositionId) === num(s.Id) && x.AssignType === 'Primary'), m = a && S.members.find(x => num(x.Id) === num(a.MemberId)); return m ? m.Title : ''; };
    const row = (u, d) => { const k = kidsOf(u.Id), shut = sh.has(num(u.Id)) && k.length, l = leadOf(u.Id), on = num(sel) === num(u.Id);
      const real = !isTmp(u.Id) && S.units.find(x => num(x.Id) === num(u.Id)), chg = V && (V.fresh.has(num(u.Id)) || (real && false));
      return `<div class="otn ${on ? 'on' : ''} ${chg ? 'chg' : ''}" style="--d:${d}" data-drop="${u.Id}" data-tdrag="${u.Id}" draggable="true">
        ${k.length ? `<button type="button" class="otg" data-act="otog" data-id="${u.Id}" aria-expanded="${!shut}" aria-label="${shut ? 'Show' : 'Hide'} teams under ${esc(u.Title)}">${shut ? '▸' : '▾'}</button>` : '<span class="otg" aria-hidden="true"></span>'}
        <button type="button" class="otb" data-act="osel" data-id="${u.Id}" aria-current="${on}"><span class="otn-n">${esc(u.Title)}</span><span class="otn-c">${cntOf(u.Id)}</span>${l ? `<span class="otn-l">${esc(l)}</span>` : '<span class="otn-l nolead">No lead</span>'}</button>
        <button type="button" class="otp" data-act="addTo" data-id="${u.Id}" aria-label="Add to or change ${esc(u.Title)}" title="Add a team under it, a level above it, or change it">+</button></div>
        ${shut ? '' : k.map(x => row(x, d + 1)).join('')}`; };
    return roots.map(r => row(r, 0)).join('');
  };

  /* Placing people who are not on a team yet: suggestions from the AFSC, team sizes and how busy each team is. */
  const afscKey = (a) => { a = String(a || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return /^\d[A-Z]\d\d\d/.test(a) ? a.slice(0, 3) + 'X' + a.slice(4, 5) : a.slice(0, 4); };
  const placeFor = (m) => {
    const wl = workload(), key = afscKey(m.AFSC), kidsOf = (id) => S.units.filter(u => num(u.ParentUnitId) === num(id) && num(u.Id) !== num(id));
    const direct = (id) => S.members.filter(p => num(p.UnitId) === num(id) && num(p.Id) !== num(m.Id));
    return S.units.filter(u => inOrg(u.Id) && (direct(u.Id).length || !kidsOf(u.Id).length)).map(u => {
      const ppl = direct(u.Id), n = ppl.length, match = key ? ppl.filter(p => afscKey(p.AFSC) === key).length : 0;
      const sibs = kidsOf(u.ParentUnitId).filter(x => num(x.Id) !== num(u.Id)).map(x => direct(x.Id).length).sort((a, b) => a - b), med = sibs.length ? sibs[Math.floor((sibs.length - 1) / 2)] : null;
      const T = wl.teams.find(x => x.team === u.Title), util = T ? T.util : null, hasLead = leadSeats(u.Id).some(s => activeAssignments().some(a => num(a.PositionId) === num(s.Id) && a.AssignType === 'Primary'));
      const small = med != null && n < med;
      const score = match * 3 + (n ? match / n * 2 : 0) + (small ? 1.5 : 0) + (util != null && util < 85 ? 1 : 0) - (util != null && util > 110 ? 2 : 0) + (hasLead ? 0.5 : 0) - (n ? 0 : 0.5);
      const why = [match ? `${match} of its ${n} ${n === 1 ? 'person is' : 'people are'} ${key}` : '', small ? `smaller than its sister teams (${n} people, they have about ${med})` : `${n} ${n === 1 ? 'person' : 'people'}`, T ? `${T.band.label} ${util}%` : '', hasLead ? '' : 'no lead yet'].filter(Boolean);
      return { u, score, why };
    }).sort((a, b) => b.score - a.score || byTitle(a.u, b.u)).slice(0, 3);
  };
  const pathOf = (id) => { const out = []; let u = S.units.find(x => num(x.Id) === num(id)), d = 0; while (u && num(u.ParentUnitId) && d < 20) { u = S.units.find(x => num(x.Id) === num(u.ParentUnitId)); if (u) out.unshift(u.Title); d++; } return out.join(' > '); };
  const placeHtml = (pool) => {
    const m = pool.find(x => num(x.Id) === num(S.placeId)) || pool[0];
    if (!m) return '<div class="muted">Everyone is on a team.</div>';
    const sug = placeFor(m);
    return `<div class="oplace"><div class="opl-list" role="list" aria-label="People to place">${pool.map(p => `<button type="button" role="listitem" class="opl-p ${num(p.Id) === num(m.Id) ? 'on' : ''}" data-act="oplace" data-id="${p.Id}"><b>${esc(p.Title)}</b><span class="muted">${esc([p.AFSC, String(p.ArrivalDate || '').slice(0, 10) > todayStr() ? `Arrives ${fmtDay(p.ArrivalDate)}` : '', !String(p.Email || '').trim() ? 'Not in the GAL yet' : '', num(p.UnitId) ? '' : ''].filter(Boolean).join(' · ') || 'No AFSC yet')}</span></button>`).join('')}</div>
      <div class="opl-sug"><h4>Where should ${esc(m.Title)} go?</h4>
        ${m.AFSC ? '' : '<div class="muted" style="font-size:12.5px">Add their AFSC (press their name in a team) for better suggestions.</div>'}
        ${sug.map((s, i) => `<div class="osug ${i ? '' : 'best'}"><div class="grow"><b>${esc(s.u.Title)}</b> <span class="muted">${esc(pathOf(s.u.Id))}</span><div class="muted" style="font-size:12.5px">${esc(s.why.join(' · '))}</div></div><button type="button" class="btn sm ${i ? '' : 'pri'}" data-act="oput" data-id="${m.Id}" data-to="${s.u.Id}">Place here</button></div>`).join('') || '<div class="muted">Add a team first.</div>'}
        <div class="row"><label for="op-to" class="muted" style="font-size:13px">Somewhere else</label><select id="op-to" class="sel" style="width:auto;min-width:220px">${unitOptsFor(0)}</select><button type="button" class="btn sm" data-act="oput" data-id="${m.Id}" data-to="">Place</button></div></div></div>`;
  };

  /* Merge or split, from + on a team. */
  const shapeHtml = (u) => {
    const sub = S.modal.sub || 'merge', kids = S.units.filter(k => num(k.ParentUnitId) === num(u.Id) && num(k.Id) !== num(u.Id)), ppl = S.allMembers.filter(m => !m.DepartedOn && num(m.UnitId) === num(u.Id)).sort(byRank);
    const inside = subtreeIds(u.Id), others = S.units.filter(x => inOrg(x.Id) && !inside.includes(num(x.Id))).sort(byTitle);
    const lead = (() => { const s = leadSeats(u.Id)[0], id = s && primaryIn(S.assignments, s.Id); return S.members.find(m => num(m.Id) === num(id)); })();
    const parts = S.modal.parts || 2, sibs = S.units.filter(x => num(x.ParentUnitId) === num(u.ParentUnitId) && num(x.Id) !== num(u.Id) && inOrg(x.Id)).sort(byTitle);
    const dests = (v) => `<option value="stay" ${!v || v === 'stay' ? 'selected' : ''}>Stays (or first new team)</option>${Array.from({ length: parts }, (_, i) => `<option value="n${i}" ${v === 'n' + i ? 'selected' : ''}>New team ${i + 1}</option>`).join('')}${sibs.map(x => `<option value="${x.Id}">${esc(x.Title)}</option>`).join('')}`;
    const seg = `<div class="seg" style="align-self:flex-start"><button type="button" data-act="shapeSub" data-sub="merge" aria-selected="${sub === 'merge'}">Merge into another team</button><button type="button" data-act="shapeSub" data-sub="split" aria-selected="${sub === 'split'}">Split or break up</button></div>`;
    if (sub === 'merge') return `${seg}
      <div class="muted" style="font-size:13px">${esc(u.Title)}'s ${ppl.length} ${ppl.length === 1 ? 'person' : 'people'}, ${kids.length} ${kids.length === 1 ? 'team' : 'teams'} under it, its duty positions and its open team tasks join the team you pick. ${esc(u.Title)} is removed. Task history stays with each task.</div>
      <div class="f"><label for="om-into">Merge ${esc(u.Title)} into</label><select id="om-into" class="sel">${others.map(x => `<option value="${x.Id}" ${num(x.Id) === num(u.ParentUnitId) ? 'selected' : ''}>${esc(x.Title)}</option>`).join('')}</select></div>
      ${lead ? `<label class="ochk"><input type="checkbox" id="om-dep" checked /> Make ${esc(lead.Title)} the deputy of the team it joins, if that seat is open. Otherwise they join as a member.</label>` : ''}
      <div><button type="button" class="btn pri" id="om-merge" data-id="${u.Id}">${planOn() ? 'Add to my plan' : 'Merge'}</button></div>`;
    return `${seg}
      <div class="muted" style="font-size:13px">Name the new teams, then say where each person and team goes. Leave the names empty to break ${esc(u.Title)} up into the teams beside it.</div>
      <div class="fg">${Array.from({ length: parts }, (_, i) => `<div class="f"><label for="sp-n${i}">New team ${i + 1}</label><input id="sp-n${i}" class="inp" maxlength="100" value="${esc((S.modal.names || [])[i] || '')}" /></div><div class="f"><label for="sp-l${i}">Its lead</label><select id="sp-l${i}" class="sel">${holderOpts(0).replace('(Vacant)', '(Set later)')}</select></div>`).join('')}</div>
      ${parts < 6 ? '<div><button type="button" class="btn sm" data-act="shapeMore">+ Another new team</button></div>' : ''}
      ${ppl.length || kids.length ? `<div class="scroll" style="max-height:300px"><table><thead><tr><th>Who or what</th><th>Goes to</th></tr></thead><tbody>
        ${ppl.map(m => `<tr><td>${esc(m.Title)}</td><td><select class="sel" data-spm="${m.Id}" aria-label="Where ${esc(m.Title)} goes">${dests()}</select></td></tr>`).join('')}
        ${kids.map(k => `<tr><td>Team: ${esc(k.Title)}</td><td><select class="sel" data-spk="${k.Id}" aria-label="Where ${esc(k.Title)} goes">${dests()}</select></td></tr>`).join('')}</tbody></table></div>` : ''}
      <label class="ochk"><input type="checkbox" id="sp-keep" checked /> Keep ${esc(u.Title)}. Untick to remove it once everyone is moved.</label>
      <label class="ochk" style="margin-left:22px"><input type="checkbox" id="sp-under" /> Put the new teams under ${esc(u.Title)} instead of beside it</label>
      <div><button type="button" class="btn pri" id="sp-go" data-id="${u.Id}">${planOn() ? 'Add to my plan' : 'Make the change'}</button></div>`;
  };
  const splitOp = (uid) => {
    const parts = []; for (let i = 0; i < 6; i++) { const el = $('sp-n' + i); if (!el) break; const name = el.value.trim().slice(0, 100); if (name) parts.push({ key: 'n' + i, id: tmpId(), name, lead: num(($('sp-l' + i) || {}).value) }); }
    const to = {}, kids = {}; root.querySelectorAll('[data-spm]').forEach(s => { if (s.value !== 'stay') to[s.dataset.spm] = s.value; }); root.querySelectorAll('[data-spk]').forEach(s => { if (s.value !== 'stay') kids[s.dataset.spk] = s.value; });
    const keep = $('sp-keep').checked; if (keep && !parts.length) return null;
    return { t: 'split', id: num(uid), parts, to, kids, keep, under: keep && $('sp-under').checked };
  };
  // + Add a level above, and several teams under at once.
  const levelHtml = (u) => {
    const sibs = S.units.filter(x => num(x.ParentUnitId) === num(u.ParentUnitId) && num(x.Id) !== num(u.Id) && inOrg(x.Id)).sort(byTitle), top = !num(u.ParentUnitId) || (orgScope() && !orgScope().has(num(u.ParentUnitId)));
    if (top && !adminView()) return '<div class="muted">This is the top of your area. An admin can add a level above it.</div>';
    return `<div class="muted" style="font-size:13px">Puts a new team between ${esc(u.Title)} and ${num(u.ParentUnitId) ? esc(unitTitle(u.ParentUnitId)) : 'the top'}, for example a flight over work centers or a squadron over a flight. Teams keep their people, leads and tasks.</div>
      <div class="fg"><div class="f"><label for="lv-name">New level's name</label><input id="lv-name" class="inp" maxlength="100" placeholder="e.g. Operations Flight" /></div>
        <div class="f"><label for="lv-lead">Its lead (optional)</label><select id="lv-lead" class="sel">${holderOpts(0).replace('(Vacant)', '(Set later)')}</select></div></div>
      ${sibs.length ? `<div class="f"><label>Also put these under it</label><div class="row" style="flex-wrap:wrap;gap:4px 14px">${sibs.map(x => `<label class="row" style="gap:5px;font-size:13px"><input type="checkbox" class="lv-with" value="${x.Id}" /> ${esc(x.Title)}</label>`).join('')}</div></div>` : ''}
      <div><button type="button" class="btn pri" id="lv-go" data-id="${u.Id}">${planOn() ? 'Add to my plan' : 'Add the level'}</button></div>`;
  };

  // Pop-ups: moving someone inside a plan, and the saved proposals.
  const renderOMove = () => { const m = S.allMembers.find(x => num(x.Id) === num(S.modal.id)); if (!m) return '';
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Move ${esc(m.Title)}"><div class="ch"><h3>Move ${esc(m.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">You are planning a change, so this only goes into the plan. Change their other details after the plan.</div>
      <div class="f"><label for="om-unit">Team</label><select id="om-unit" class="sel">${unitOptsFor(m.UnitId)}</select></div>
      <div><button type="button" class="btn pri" id="om-go" data-id="${m.Id}">Add to my plan</button></div></div></div>`; };
  const renderOProps = () => { const ps = orgProps().slice().reverse();
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Proposals"><div class="ch"><h3>Proposed changes (${ps.length})</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">Plans someone saved for others to look at. Opening one changes nothing until you press Make these changes.</div>
      ${ps.map(p => `<div class="olist"><div class="grow"><b>${esc(p.name)}</b><div class="muted" style="font-size:12px">${esc(p.by || 'Someone')}, ${esc(fmtDay(String(p.at || '').slice(0, 10)))} · ${p.ops.length} change${p.ops.length === 1 ? '' : 's'}</div></div>
        <button type="button" class="btn sm pri" data-act="popen" data-id="${esc(p.id)}">Open</button>${p.byKey === meKey() || isAdmin() ? `<button type="button" class="btn sm" data-act="pdel" data-id="${esc(p.id)}">Delete</button>` : ''}</div>`).join('') || '<div class="muted">No proposals yet.</div>'}</div></div>`; };
