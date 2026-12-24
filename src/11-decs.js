  /* ===== Team > Records > Decorations (Ech_Decorations) =====
     Awards, medals and decorations each person has in the works or has received, and the ones they could be put in for:
     people leaving (DEROS, separation or retirement) within DEC_SOON days with no end-of-tour decoration started.
     Like the other records, only the award and its status are kept here, never the write-up itself. */
  const DEC_ST = ['Not started', 'Drafting', 'In routing', 'Approved', 'Presented', 'Disapproved', 'Not recommended'];
  const DEC_WHY = ['PCS', 'PCA', 'Retirement', 'Separation', 'Achievement', 'Act of courage', 'Quarterly award', 'Annual award', 'Other'];
  const DEC_END = ['PCS', 'PCA', 'Retirement', 'Separation'];
  const DEC_NAMES = ['Meritorious Service Medal', 'Air and Space Commendation Medal', 'Air and Space Achievement Medal', 'Joint Service Commendation Medal', 'Joint Service Achievement Medal',
    'Defense Meritorious Service Medal', 'Legion of Merit', 'Bronze Star Medal', 'Military Outstanding Volunteer Service Medal', 'Airman of the Quarter', 'NCO of the Quarter', 'SNCO of the Quarter',
    'Company Grade Officer of the Quarter', 'Civilian of the Quarter', 'Airman of the Year', 'NCO of the Year', 'SNCO of the Year', 'Company Grade Officer of the Year', 'Civilian of the Year'];
  const DEC_SOON = 120;
  const decOn = () => recOn('decs');
  const decsOf = (mid) => (S.decs || []).filter(x => num(x.MemberId) === num(mid)).sort((a, b) => String(b.PeriodEnd || b.Created || '').localeCompare(String(a.PeriodEnd || a.Created || '')));
  const decOpen = (x) => !['Presented', 'Disapproved', 'Not recommended'].includes(x.Status);
  const decTasks = (x) => String((x && x.TaskIds) || '').split(',').map(num).filter(Boolean);
  // Work that could back a decoration: their finished tasks from the last year, newest first.
  const decWork = (mid) => S.tasks.filter(t => num(t.OwnerMemberId) === num(mid) && t.Status === 'Done' && String(t.CompletedAt || t.Modified || '').slice(0, 10) >= addDaysTo(todayStr(), -365)).sort((a, b) => String(b.CompletedAt || b.Modified || '').localeCompare(String(a.CompletedAt || a.Modified || '')));
  const decChip = (x) => `<span class="chip ${x.Status === 'Presented' ? 't-grn' : x.Status === 'Approved' ? 't-blue' : x.Status === 'Disapproved' || x.Status === 'Not recommended' ? '' : 't-amb'}">${esc(x.Status || 'Not started')}</span>`;
  // Leaving soon with no end-of-tour decoration started in the last year: { m, on, why } (why: PCS or Separation / retirement).
  const decOpp = (m) => { if (!m || isIncoming(m)) return null; const t = todayStr(), d = (x) => String(x || '').slice(0, 10);
    const legs = [[d(m.DEROS), 'PCS'], [d(m.SepDate), 'Separation or retirement']].filter(([x]) => x && x >= t && x <= addDaysTo(t, DEC_SOON)).sort((a, b) => a[0].localeCompare(b[0]));
    if (!legs.length) return null; const [on, why] = legs[0], yr = addDaysTo(t, -365);
    if (decsOf(m.Id).some(x => DEC_END.includes(x.Reason) && x.Status !== 'Disapproved' && (d(x.PeriodEnd) >= yr || d(x.Created) >= yr || !x.PeriodEnd))) return null;
    return { m, on, why, days: daysTo(on) }; };
  const decTab = (head, ppl, nm) => {
    const opp = ppl.map(decOpp).filter(Boolean).sort((a, b) => a.on.localeCompare(b.on)), open = ppl.reduce((n, m) => n + decsOf(m.Id).filter(decOpen).length, 0);
    const oppCard = `<div class="card" id="dec-opp"><div class="ch"><h3>Possible decorations</h3><span class="muted">People leaving in the next ${DEC_SOON} days with no end-of-tour decoration started. Decide for each: start one, or mark it not recommended.</span></div>
      ${opp.length ? `<div class="stk" style="gap:6px">${opp.map(o => `<div class="row" style="gap:8px"><b>${esc(o.m.Title)}</b><span class="muted grow">${esc(o.why)} ${esc(fmtDay(o.on))} (in ${o.days} days)</span>${canRec(o.m) ? `<button type="button" class="btn sm" data-recdec="${o.m.Id}" data-id="0" data-why="${esc(o.why === 'PCS' ? 'PCS' : 'Separation')}">Start one</button><button type="button" class="btn sm" data-decno="${o.m.Id}" data-why="${esc(o.why === 'PCS' ? 'PCS' : 'Separation')}" title="Decided: no end-of-tour decoration this time. They stop showing here.">Not recommended</button>` : ''}</div>`).join('')}</div>`
        : '<div class="muted" style="font-size:13px">Nobody leaving soon is missing one.</div>'}</div>`;
    const guide = `<details class="card fold" id="dec-guide"><summary class="ch"><h3>Quick guide: putting people in for decorations and awards</h3></summary><div style="font-size:13px" class="stk">
      <div><b>End of tour.</b> Anyone leaving for a PCS, PCA, retirement or separation can be put in for a decoration for that period of service. Echelon lists people leaving in the next ${DEC_SOON} days who have none started, so you can decide early: start one, or mark it not recommended.</div>
      <div><b>For a job well done.</b> Great work does not have to wait for the end of a tour. On any task, a supervisor or leader can press Put in for a decoration, or use Add here and tick the tasks that show what the person did. A decoration for an outstanding achievement should go in soon after the work, within 10 duty days if practical.</div>
      <div><b>Who can recommend.</b> Someone with firsthand knowledge of the work, usually the supervisor or someone in the chain. Nobody can recommend themselves.</div>
      <div><b>Time limits.</b> Recommendations go into official channels within 3 years of the act or service, so earlier is better.</div>
      <div><b>Where to look.</b> DAFMAN 36-2806, Military Awards: Criteria and Procedures, says which decoration fits each grade and kind of service, and how to submit. Most decorations for people serving now (MSM, commendation and achievement medals) are submitted in myDecs. Quarterly and annual awards are run by your unit or wing: ask your commander's support staff (CSS) or awards monitor for the schedule and the form.</div>
      <div class="muted">Echelon keeps the award, its status and dates, not the write-up.</div></div></details>`;
    return head + oppCard + guide + `<div class="card"><div class="ch"><h3>Decorations and awards</h3><span class="muted">${open ? `<span class="chip t-amb">${open} in the works</span> ` : ''}The award, why, its status and dates. The write-up is not kept here. Add one from the person's row.</span></div>
      <div style="overflow-x:auto"><table class="rec-t"><thead><tr><th>Person</th><th>Decorations and awards</th><th></th></tr></thead><tbody>
      ${ppl.map(m => `<tr>${nm(m)}<td>${decsOf(m.Id).map(x => `<div class="rec-duty">${canRec(m) ? `<button type="button" class="lnk" data-recdec="${m.Id}" data-id="${x.Id}"><b>${esc(x.Award)}</b></button>` : `<b>${esc(x.Award)}</b>`} <span class="muted">${esc(x.Reason || '')}${x.PeriodEnd ? `, through ${esc(fmtDay(String(x.PeriodEnd).slice(0, 10)))}` : ''}</span> ${decChip(x)}${x.DueDate && decOpen(x) ? ` <span class="muted" style="font-size:12px">needed by ${esc(fmtDay(String(x.DueDate).slice(0, 10)))}</span>` : ''}${decTasks(x).length ? ` <span class="muted" style="font-size:12px">based on ${decTasks(x).length} task${decTasks(x).length === 1 ? '' : 's'}</span>` : ''}</div>`).join('') || (decOpp(m) ? '<span class="chip t-amb">Leaving soon, none started</span>' : '<span class="muted">None</span>')}</td>
        <td>${canRec(m) ? `<button type="button" class="btn sm" data-recdec="${m.Id}" data-id="0">Add</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>`; };
  const renderDecModal = () => { const md = S.modal, m = S.members.find(x => num(x.Id) === num(md.mid)); if (!m) return '';
    const x = (S.decs || []).find(d => num(d.Id) === num(md.id)) || {}, o = decOpp(m), why = x.Reason || md.why || '';
    const endGuess = !x.Id && o ? o.on : String(x.PeriodEnd || '').slice(0, 10), needGuess = !x.Id && o ? addDaysTo(o.on, -30) : String(x.DueDate || '').slice(0, 10);
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="${esc(m.Title)}: decoration"><div class="ch"><h3>${esc(m.Title)}: ${x.Id ? 'decoration or award' : 'add a decoration or award'}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="f"><label for="dc-award">Decoration or award</label><input id="dc-award" class="inp" maxlength="120" list="dc-names" value="${esc(x.Award || '')}" placeholder="e.g. Air and Space Commendation Medal" /><datalist id="dc-names">${DEC_NAMES.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      <div class="fg"><div class="f"><label for="dc-why">Why</label><select id="dc-why" class="sel">${DEC_WHY.map(k => `<option ${k === why ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="f"><label for="dc-st">Status</label><select id="dc-st" class="sel">${DEC_ST.map(k => `<option ${k === (x.Status || 'Not started') ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>
      <div class="fg"><div class="f"><label for="dc-from">Period from</label><input id="dc-from" type="date" class="inp" value="${esc(String(x.PeriodStart || (!x.Id ? String(m.ArrivalDate || '').slice(0, 10) : '')).slice(0, 10))}" /></div>
        <div class="f"><label for="dc-to">Period to</label><input id="dc-to" type="date" class="inp" value="${esc(endGuess)}" /></div>
        <div class="f"><label for="dc-due">Needed by</label><input id="dc-due" type="date" class="inp" value="${esc(needGuess)}" /></div></div>
      ${(() => { const work = decWork(m.Id), picked = new Set(x.Id ? decTasks(x) : (md.task ? [num(md.task)] : [])); (S.tasks || []).forEach(t => { if (picked.has(num(t.Id)) && !work.includes(t)) work.unshift(t); });
        return work.length ? `<div class="f"><label>Based on this work (optional)</label><div class="dc-work">${work.slice(0, 40).map(t => `<label class="row" style="gap:6px;font-size:13px"><input type="checkbox" class="dc-task" value="${t.Id}" ${picked.has(num(t.Id)) ? 'checked' : ''} /> <span class="grow">${esc(t.Title)}</span><span class="muted" style="font-size:12px">${t.CompletedAt ? esc(fmtDay(String(t.CompletedAt).slice(0, 10))) : esc(t.Status || '')}</span></label>`).join('')}</div><div class="muted" style="font-size:12px">Tick the tasks that show what they did. Their finished tasks from the last year are listed.</div></div>` : ''; })()}
      <div class="f"><label for="dc-note">Note (no write-up text or PII)</label><input id="dc-note" class="inp" maxlength="200" value="${esc(x.Note || '')}" placeholder="e.g. with the flight chief for review" /></div>
      <div class="row"><button type="button" class="btn pri" id="dc-save" data-id="${x.Id || 0}">Save</button>${x.Id ? `<button type="button" class="btn" id="dc-del" data-id="${x.Id}">Remove</button>` : ''}${x.UpdatedBy ? `<span class="muted">Last changed by ${esc(x.UpdatedBy)}</span>` : ''}</div></div></div>`; };
