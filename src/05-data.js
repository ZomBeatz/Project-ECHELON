  /* ===== Admin > Data: restore from a backup file =====
     Loads an Echelon backup (Admin > Download backup, JSON) into lists that are empty, such as a new site or a new unit.
     Items point at each other by Id (a task's OwnerMemberId, a team's ParentUnitId, team settings keyed by team Id), so the restore keeps every Id:
     in each list it saves the items in Id order and fills each gap with a placeholder that is deleted at the end.
     That only works in a list that has never held items, so before anything is saved Echelon checks every list it will fill:
     one placeholder each, and if a list would not start at the backup's first Id, everything stops and the placeholders are removed.
     Lists that already have items are left alone. Nothing on the site is ever overwritten. */
  const RS_SKIP = new Set(['Id', 'ID', 'GUID', 'Created', 'Modified', 'Author', 'Editor', 'AuthorId', 'EditorId', 'Attachments', 'ContentTypeId', 'FileSystemObjectType',
    'ServerRedirectedEmbedUri', 'ServerRedirectedEmbedUrl', 'ComplianceAssetId', 'OData__UIVersionString', '_UIVersionString', 'odata.type', 'odata.id', 'odata.etag', 'odata.editLink', '__metadata']);
  const RS_HOLD = 'Echelon restore placeholder';
  const spDel = (list, id) => write(`${siteUrl}/_api/web/lists/getByTitle('${list}')/items(${num(id)})`, {}, { 'IF-MATCH': '*', 'X-HTTP-Method': 'DELETE' }, `Remove from ${list}`);
  // Reads a picked file: { ok, err, file } where file is the parsed backup.
  const rsRead = (text) => { let j; try { j = JSON.parse(text); } catch (e) { return { err: 'That file is not JSON. Pick the file from Download backup (JSON).' }; }
    if (!j || j.echelonBackup !== 1 || !j.lists || typeof j.lists !== 'object') return { err: j && j.echelonArchive ? 'That is an archive of old records, not a full backup. Pick a file from Download backup (JSON).' : 'That file is not an Echelon backup.' };
    return { ok: true, file: j }; };
  // What a restore would do, list by list: fill (the list is empty here), skip (it has items), missing (not on this site), none (nothing in the file).
  const rsPlan = async (file) => { const rows = [];
    for (const k of Object.keys(L)) { const list = L[k], items = (Array.isArray(file.lists[list]) ? file.lists[list] : []).filter(x => x && num(x.Id) > 0).sort((a, b) => num(a.Id) - num(b.Id));
      if (!items.length) { rows.push({ k, list, n: 0, have: 0, st: 'none' }); continue; }
      let have = 0, st = 'fill'; try { have = (await spGet(list, true)).length; if (S.missingLists.has(list)) st = 'missing'; } catch (e) { st = 'missing'; }
      if (st === 'fill' && have) st = 'skip';
      rows.push({ k, list, items, n: items.length, have, st, gaps: st === 'fill' ? num(items[items.length - 1].Id) - items.length : 0 }); }
    return rows; };
  // One item from the file as a save body: only columns this list has, never system fields, never empty values.
  const rsBody = (x, cols) => { const b = {}; Object.keys(x).forEach(c => { if (RS_SKIP.has(c) || /^odata\./i.test(c) || x[c] === null || x[c] === undefined) return; if (cols.size && !cols.has(c)) return; b[c] = x[c]; }); if (!b.Title) b.Title = String(x.Title || '').slice(0, 250); return b; };
  const rsGo = async (rows, step) => { const fill = rows.filter(r => r.st === 'fill'), probes = [];
    // 1. Check: each list's first new item must not come after the backup's first Id.
    for (const r of fill) { step(`Checking ${r.list}...`); const p = await spCreate(r.list, { Title: RS_HOLD }); probes.push({ r, id: num(p && (p.Id || p.ID)) }); }
    const bad = probes.filter(p => !p.id || p.id > num(p.r.items[0].Id));
    if (bad.length) { for (const p of probes) if (p.id) { try { await spDel(p.r.list, p.id); } catch (e) {} }
      return { ok: false, bad: bad.map(p => p.r.list) }; }
    // 2. Fill: the probe is item 1 (or a placeholder before the first one), then every item in Id order, with placeholders in the gaps.
    let saved = 0; const total = fill.reduce((a, r) => a + r.n, 0);
    for (const p of probes) { const r = p.r, cols = await listCols(r.list), holds = []; let next = p.id, used = false;
      const stop = async () => { for (const id of holds) { try { await spDel(r.list, id); } catch (e) {} } return { ok: false, bad: [r.list], part: saved }; };
      for (const x of r.items) { const want = num(x.Id);
        if (!used) { used = true; if (p.id === want) { await spUpdate(r.list, p.id, rsBody(x, cols)); next = want + 1; saved++; continue; } holds.push(p.id); next = p.id + 1; }
        while (next < want) { const h = await spCreate(r.list, { Title: RS_HOLD }), hid = num(h && (h.Id || h.ID)); holds.push(hid); if (hid !== next) return stop(); next = hid + 1; }
        // SharePoint gave a different number than expected: stop rather than save items under the wrong Ids.
        const c = await spCreate(r.list, rsBody(x, cols)), cid = num(c && (c.Id || c.ID)); if (cid !== want) return stop(); next = cid + 1; saved++;
        if (saved % 10 === 0) step(`Restoring ${saved} of ${total}...`); }
      step(`Tidying ${r.list}...`); for (const id of holds) { try { await spDel(r.list, id); } catch (e) {} } }
    return { ok: true, saved, lists: fill.length }; };
  const renderRestore = () => { const md = S.modal, rows = md.rows || [], fill = rows.filter(r => r.st === 'fill'), n = fill.reduce((a, r) => a + r.n, 0);
    const st = { fill: '<span class="chip t-grn">Restore</span>', skip: '<span class="chip t-amb">Has items here, left alone</span>', missing: '<span class="chip t-red">Not on this site</span>', none: '<span class="muted">Nothing in the file</span>' };
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Restore from a backup"><div class="ch"><h3>Restore from a backup</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted" style="font-size:13px">${md.from ? `Backup of ${esc(md.from)}` : 'Backup'}${md.at ? `, made ${esc(fmtDay(String(md.at).slice(0, 10)))}` : ''}${md.by ? ` by ${esc(md.by)}` : ''}.
        Only empty lists are filled, and every item keeps its number so links between tasks, people and teams still work. Created and changed dates start over from today.</div>
      ${rows.some(r => r.st === 'missing') ? '<div class="focus" style="font-size:13px">Some lists are not on this site. Open the list checker in Admin and press Add what\'s missing first, then pick the file again.</div>' : ''}
      <div class="tscroll" style="max-height:340px"><table class="tt"><thead><tr><th>List</th><th>In the file</th><th>Here now</th><th></th></tr></thead><tbody>
      ${rows.filter(r => r.st !== 'none').map(r => `<tr><td>${esc(r.list)}</td><td>${r.n}</td><td>${r.have}</td><td>${st[r.st]}</td></tr>`).join('')}</tbody></table></div>
      ${md.done ? `<div class="focus" style="font-size:13px">${esc(md.done)}</div>` : n ? `<div class="row"><button type="button" class="btn pri" id="rs-go">Restore ${n.toLocaleString()} item${n === 1 ? '' : 's'} into ${fill.length} list${fill.length === 1 ? '' : 's'}</button><span class="muted" style="font-size:12px">Keep this window open until it finishes.</span></div>`
        : '<div class="muted">Nothing to restore: every list in the file already has items here, or is missing.</div>'}</div></div>`; };

  /* ===== Admin > Data: remove Echelon from this site =====
     A big "I changed my mind about Echelon": every Ech_ list, the Echelon Users and Echelon Admins groups (which takes away every permission
     Echelon gave them on the page, the app code and the lists), and the Echelon items in AppRegistry.
     Only Echelon admins can start it, and only after downloading a backup that day. Then nothing happens for RM_WAIT hours, so anyone can change
     their mind (any admin can cancel). Nothing in SharePoint runs by itself, so after the wait an admin opens Echelon, downloads a fresh backup
     and presses Remove. Lists and AppRegistry items go to the site recycle bin (restorable for 93 days); the groups are deleted.
     The plan is kept in site settings as "removal": { at: when it was started (ISO), by, backupOn }. */
  const RM_WAIT = 72;
  const rmPlan = () => { const r = orgCfg().removal; return r && r.at && !isNaN(Date.parse(r.at)) ? r : null; };
  const rmReadyAt = (r) => new Date(Date.parse(r.at) + RM_WAIT * 36e5);
  const rmReady = (r) => !!r && Date.now() >= rmReadyAt(r).getTime();
  const rmBackedUpToday = () => { const b = orgCfg().backup; return !!(b && String(b.on || '').slice(0, 10) === todayStr()); };
  const rmWhen = (d) => d.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  // A bar on every page for admins while a removal is planned.
  const rmBar = () => { const r = rmPlan(); if (!r || !isAdmin()) return '';
    return `<div class="focus" id="rm-bar" style="border-radius:0;justify-content:center;font-size:13px"><strong>Echelon is set to be removed from this site.</strong><span>${esc(r.by || 'An admin')} started it. ${rmReady(r) ? 'The 72-hour wait is over: an admin can finish it in Admin, Data.' : `It can be finished after ${esc(rmWhen(rmReadyAt(r)))}.`}</span><button type="button" class="btn sm" id="rm-cancel2">Cancel removal</button></div>`; };
  const rmCard = () => { const r = rmPlan(), items = Object.keys(L).reduce((n, k) => n + (k === 'settings' ? 1 : (Array.isArray(S[k]) ? S[k].length : 0)), 0), bk = rmBackedUpToday();
    const what = `<ul style="margin:6px 0 6px 18px;font-size:13px"><li>All ${Object.keys(L).length} Echelon lists (about ${items.toLocaleString()} items): tasks, people, teams, records, settings and the rest</li><li>The ${ACCESS_GROUP} and ${ADMIN_GROUP} groups, and with them every permission Echelon gave on the page, the app code and the lists</li><li>The Echelon items in AppRegistry (the app code, its pieces, the guide and the list checker)</li></ul>`;
    const backup = bk ? '<span class="chip t-grn">Backup downloaded today</span>' : '<span class="chip t-amb">Download a backup first (above), today</span>';
    if (!r) return `<div class="card" id="rm-card"><h3>Remove Echelon from this site</h3><div class="muted">For when your unit decides to stop using Echelon. This takes away:</div>${what}
      <div class="muted" style="font-size:13px">Lists and app items go to the site recycle bin, where a site owner can restore them for 93 days. After you start, there is a ${RM_WAIT}-hour wait in case anyone changes their mind, and any admin can cancel. Then an admin downloads a fresh backup and presses Remove.</div>
      <div class="row">${backup}</div>
      <div class="row"><label for="rm-type" class="muted">Type REMOVE to start</label><input id="rm-type" class="inp" style="width:120px" autocomplete="off" ${bk ? '' : 'disabled'} /><button type="button" class="btn danger" id="rm-start" ${bk ? '' : 'disabled'}>Start the ${RM_WAIT}-hour wait</button></div></div>`;
    const ready = rmReady(r);
    return `<div class="card" id="rm-card"><h3>Remove Echelon from this site</h3><div class="focus" style="font-size:13px">${esc(r.by || 'An admin')} started removing Echelon on ${esc(rmWhen(new Date(r.at)))}. ${ready ? 'The wait is over.' : `It can be finished after ${esc(rmWhen(rmReadyAt(r)))}.`}</div>${what}
      <div class="row"><button type="button" class="btn" id="rm-cancel">Cancel removal</button></div>
      ${ready ? `<div class="row">${backup}</div><div class="row"><label for="rm-type" class="muted">Type REMOVE</label><input id="rm-type" class="inp" style="width:120px" autocomplete="off" ${bk ? '' : 'disabled'} /><button type="button" class="btn danger" id="rm-go" ${bk ? '' : 'disabled'}>Remove Echelon now</button></div>` : ''}</div>`; };
  // The removal itself. Settings go last, so a removal that stops part way can be finished by pressing Remove again.
  const rmGo = async (step) => { const done = [], fail = [], api = (path, extra) => write(`${siteUrl}/_api/${path}`, {}, extra || null, 'Remove');
    const apps = (((await apiJ("web/lists/getbytitle('AppRegistry')/items?$select=Id,Title,Payload&$top=500")) || {}).value || []).filter(x => /^Echelon(-Part-\d+|-Lists|-Guide)?$/i.test(String(x.Title || '')) || /id="ech(-start|l|g)?"/.test(String(x.Payload || '')));
    for (const k of Object.keys(L).filter(k => k !== 'settings').concat(['settings'])) { const list = L[k]; if (S.missingLists.has(list)) continue; step(`Removing ${list}...`);
      try { await api(`web/lists/getbytitle('${list}')/recycle()`); done.push(list); } catch (e) { fail.push(list); } }
    for (const g of [ACCESS_GROUP, ADMIN_GROUP]) { step(`Removing the ${g} group...`); const j = await apiJ(`web/sitegroups/getbyname('${g}')?$select=Id`), id = num(j && (j.Id || (j.d && j.d.Id)));
      if (!id) continue; try { await api(`web/sitegroups/removebyid(${id})`); done.push(g); } catch (e) { fail.push(g); } }
    for (const x of apps) { step(`Removing ${x.Title}...`); try { await spRecycle('AppRegistry', x.Id, 'Remove app item'); done.push(x.Title); } catch (e) { fail.push(x.Title); } }
    return { done, fail }; };
