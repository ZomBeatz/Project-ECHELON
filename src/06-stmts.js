  /* ===== Write performance statements (My log) =====
     Builds a prompt for the person's own work AI (GenAI.mil or another AI the unit approves) from what My log shows right now
     (its dates and category), to draft evaluation (EPB) or award (AF Form 1206) performance statements. Echelon sends nothing itself:
     the person copies the prompt, or opens it in Ask AI when that is set up. Items hidden from My log stay out, CUI items stay out
     unless the person ticks them in, and no names go in (work you led says the rank of who did it). */
  const PS_FOR = [['epb', 'Evaluation (EPB)'], ['award', 'Award (AF Form 1206)']];
  const PS_MPA = ['Executing the Mission', 'Leading People', 'Managing Resources', 'Improving the Unit'];
  const PS_AWARD = ['Leadership and Job Performance in Primary Duty', 'Significant Self-Improvement', 'Base or Community Involvement'];
  const psOpt = () => Object.assign({ for: 'epb', cui: false }, S.psOpt || {});
  // Every item My log shows, as plain facts: { d, cat, t, imp, cui, rec }.
  const psAll = () => {
    const mine = myLog().map(t => ({ d: localDay(t.CompletedAt || t.DueDate || ''), cat: t.LogCategory || t.Lane || 'Admin', t: String(t.Title || ''), imp: String(t.Details || ''), cui: !!t.IsCUI, rec: kudosOn(t.Id).map(u => String(u.Note || '').trim()).filter(Boolean) }));
    const led = S.logCat === 'All' || S.logCat === 'Leadership' ? ledLog().map(t => ({ d: localDay(t.CompletedAt || ''), cat: 'Leadership', t: `Work they led: ${rankOf(t.OwnerName) ? 'a ' + rankOf(t.OwnerName) : 'a teammate'} finished "${t.Title}"`, imp: '', cui: !!t.IsCUI, rec: [] })) : [];
    return [...mine, ...led].sort((a, b) => a.d.localeCompare(b.d));
  };
  const psItems = (o) => psAll().filter(x => o.cui || !x.cui);
  const psRange = () => S.logFrom || S.logTo ? `${S.logFrom ? fmtDay(S.logFrom) : 'the start'} to ${S.logTo ? fmtDay(S.logTo) : 'today'}` : 'all dates';
  const psPrompt = (o) => {
    const items = psItems(o), r = rankOf((S.me || {}).Title), who = r && !['CIV', 'CTR'].includes(r) ? `a US Air Force member (rank: ${r})` : r === 'CIV' ? 'a Department of the Air Force civilian' : 'a US Air Force member';
    const line = (x, i) => `${i + 1}. [${x.d || 'no date'}] (${x.cat})${x.cui ? ' [CUI]' : ''} ${x.t.replace(/\s+/g, ' ').trim()}${x.imp ? ` | Impact: ${x.imp.replace(/\s+/g, ' ').trim()}` : ''}${x.rec.length ? ` | Recognized: ${x.rec.join('; ').replace(/\s+/g, ' ')}` : ''}`;
    const common = [
      'Rules:',
      '- Write performance statements, not bullets. Each one is a standalone sentence in plain language with an action and at least one impact or result.',
      '- Use only the facts in the list below. Do not invent numbers, people, units or results. Where a number would make a statement stronger and none is given, write [add number] so the member can fill it in.',
      '- Start each statement with what was done. Leave out the member\'s name and rank, so the rater can edit it in.',
      '- Spell out acronyms unless they are on the Air Force acronym list. Never add classified information.',
      '- Put the strongest items first, combine small related items, and list the item numbers you used after each statement in brackets, like [3, 7].',
      '- At the end, list under "Not used" the items that did not support a statement, with a few words on why.',
      '- The current DAFI 36-2406, the award announcement and the unit\'s writing guide win over these rules.'];
    const shape = o.for === 'award'
      ? ['This is for an award nomination on AF Form 1206.', `Group the statements under the award's categories. If the member does not give them, use: ${PS_AWARD.join('; ')}.`, 'The award announcement sets how many lines are allowed, so keep each statement tight and write 2 to 4 statements per category.']
      : ['This is for their Enlisted Performance Brief (EPB) in myEval.', `Group the statements under the four Major Performance Areas: ${PS_MPA.join('; ')}.`, 'Keep each area to 350 characters in total (2 or 3 statements), and show the character count after each area.'];
    return [`Help ${who} draft performance statements from their own accomplishment log, ${psRange()}.`, ...shape, '', ...common, '', `Their log (${items.length} ${items.length === 1 ? 'item' : 'items'}):`, ...(items.length ? items.map(line) : ['(no items)'])].join('\n');
  };
  const renderStmts = () => { const o = psOpt(), all = psAll(), cuiN = all.filter(x => x.cui).length, n = psItems(o).length;
    return `<div class="veil" id="ech-veil"><div class="modal wide ps" role="dialog" aria-label="Write performance statements">
      <div class="ch"><h3>Write performance statements</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">Echelon turns what My log shows into a prompt for GenAI.mil or another AI your unit approves. The AI drafts the statements, you check and fix them. Echelon sends nothing itself, and no names go in.</div>
      <h4>1. What is it for?</h4>
      <div class="seg" role="tablist" aria-label="What the statements are for">${PS_FOR.map(([k, l]) => `<button type="button" role="tab" data-psfor="${k}" aria-selected="${o.for === k}">${l}</button>`).join('')}</div>
      <h4>2. Which items</h4>
      <div style="font-size:13.5px"><b>${n}</b> ${n === 1 ? 'item' : 'items'} from My log: ${esc(psRange())}, ${S.logCat === 'All' ? 'every category' : esc(S.logCat)}. Close this and change From, To or Category on My log to pick others. Hidden items stay out.</div>
      ${cuiN ? `<label class="row" style="gap:5px;font-size:13px"><input type="checkbox" id="ps-cui" ${o.cui ? 'checked' : ''} /> Put in the ${cuiN} CUI ${cuiN === 1 ? 'item' : 'items'} too (only for a GenAI approved for CUI)</label>` : ''}
      ${n ? '' : '<div class="focus" style="font-size:13px">Nothing to write from yet. Finish tasks or press Log an accomplishment on My log, with the impact, and they show here.</div>'}
      <h4>3. Copy the prompt into your AI</h4>
      <div class="row"><button type="button" class="btn pri" id="ps-copy" ${n ? '' : 'disabled'}>Copy the prompt</button>${aiOn() ? `<button type="button" class="btn" id="ps-ai" ${n ? '' : 'disabled'}>Open it in Ask AI</button>` : ''}</div>
      <details><summary>Show the prompt</summary><textarea id="ps-prompt" readonly aria-label="The prompt" style="height:220px;font-family:ui-monospace,monospace;font-size:12px">${esc(psPrompt(o))}</textarea></details>
      <div class="muted" style="font-size:12.5px">Tip: the more each item says about the impact (numbers, who it helped, the mission effect), the better the statements. Edit impact on My log adds it.</div>
    </div></div>`; };
  const wireStmts = () => {
    root.querySelectorAll('[data-psfor]').forEach(b => b.onclick = () => { S.psOpt = Object.assign(psOpt(), { for: b.dataset.psfor }); render(); });
    if ($('ps-cui')) $('ps-cui').onchange = () => { S.psOpt = Object.assign(psOpt(), { cui: $('ps-cui').checked }); render(); };
    if ($('ps-copy')) $('ps-copy').onclick = async () => { const t = psPrompt(psOpt()); try { await navigator.clipboard.writeText(t); toast('Prompt copied. Paste it into your AI.'); } catch (e) { const a = $('ps-prompt'); if (a) { a.closest('details').open = true; a.select(); } toast('Select the prompt and copy it'); } };
    if ($('ps-ai')) $('ps-ai').onclick = () => { S.aiQ = psPrompt(psOpt()); S.modal = { type: 'ai' }; render(); };
  };
