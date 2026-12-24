(() => {
  const root = document.getElementById('ech');
  if (!root || root.dataset.started) return;
  root.dataset.started = '1';

  // Lanes: what kind of work it is. Used for focus, filters and the board.
  const LANES = ['Mission', 'Customer support', 'Readiness', 'Training', 'Equipment', 'Facilities', 'Safety', 'Security', 'Personnel', 'Admin', 'Morale'];
  const PRIOS = ['Urgent', 'High', 'Normal', 'Low'];
  const EFFORTS = [1, 2, 3, 5, 8, 13];
  const CATS = ['Mission', 'Leadership', 'Training', 'Innovation', 'Admin'];
  const CAP_LIMIT = 15; // weekly effort points per person
  const L = {
    units: 'Ech_Units', positions: 'Ech_Positions', members: 'Ech_Members', assignments: 'Ech_Assignments',
    tasks: 'Ech_Tasks', updates: 'Ech_TaskUpdates', checklists: 'Ech_Checklists', items: 'Ech_ChecklistItems',
    marks: 'Ech_ChecklistMarks', settings: 'Ech_Settings', watch: 'Ech_WatchItems',
    dash: 'Ech_DashBlocks', notes: 'Ech_ProfileNotes', absences: 'Ech_Absences', acct: 'Ech_Accountability', groups: 'Ech_Groups', gmem: 'Ech_GroupMembers', gposts: 'Ech_GroupPosts', archive: 'Ech_Archive', recalls: 'Ech_Recalls', rreplies: 'Ech_RecallReplies', feedback: 'Ech_Feedback', accts: 'Ech_Accounts', perf: 'Ech_PerfFeedback', duties: 'Ech_Duties', training: 'Ech_Training', shared: 'Ech_Shared', checkins: 'Ech_CheckIns', aireq: 'Ech_AIRequests', comp: 'Ech_CompDays', decs: 'Ech_Decorations'
  };

  const siteUrl = (window._spPageContextInfo && _spPageContextInfo.webAbsoluteUrl) ||
    ((location.href.match(/(https:\/\/[^\/]+\/(?:sites|teams)\/[^\/?#]+)/i) || [])[1]) || location.origin;
  const H = { Accept: 'application/json;odata=nometadata' };
  let digest = null, digestAt = 0;

  const getDigest = async () => {
    if (digest && Date.now() - digestAt < 20 * 60000) return digest;
    const r = await fetch(`${siteUrl}/_api/contextinfo`, { method: 'POST', headers: H, credentials: 'same-origin' });
    if (!r.ok) throw new Error(`Save token error (${r.status})`);
    const d = await r.json();
    digest = d.FormDigestValue || (d.d && d.d.GetContextWebInformation.FormDigestValue);
    digestAt = Date.now();
    return digest;
  };

  // Retry helper for SharePoint throttling (429/503) and stale digest (403 on write).
  const spWait = (ms) => new Promise(res => setTimeout(res, ms));
  const retryDelay = (r, attempt) => {
    const ra = Number(r && r.headers && r.headers.get && r.headers.get('Retry-After'));
    return Math.min(10000, ra > 0 ? ra * 1000 : 400 * Math.pow(2, attempt));
  };

  // Reads every item, 5000 per page (the most SharePoint Online returns at once), following odata.nextLink.
  // filter: an OData $filter. Filtering a list over 5000 items needs an index on that column, or SharePoint refuses.
  const spGet = async (list, optional = false, filter = '') => {
    let url = `${siteUrl}/_api/web/lists/getByTitle('${list}')/items?$top=5000${filter ? '&$filter=' + encodeURIComponent(filter) : ''}`, out = [];
    if (!filter) S.missingLists.delete(list);
    while (url) {
      let r;
      for (let i = 0; ; i++) {
        r = await fetch(url, { headers: H, credentials: 'same-origin' });
        if ((r.status === 429 || r.status === 503) && i < 3) { await spWait(retryDelay(r, i)); continue; }
        break;
      }
      if (!r.ok) { if (optional && r.status === 404) { S.missingLists.add(list); return []; } const e = new Error(`Could not read ${list} (${r.status})`); e.status = r.status; try { e.body = (await r.text()).slice(0, 600); } catch (x) {} throw e; }
      const j = await r.json();
      out = out.concat(j.value || []);
      url = j['odata.nextLink'] || null;
    }
    return out;
  };

  const write = async (url, body, extra, what) => {
    let r, retried403 = false;
    for (let i = 0; ; i++) {
      r = await fetch(url, {
        method: 'POST', credentials: 'same-origin', body: JSON.stringify(body),
        headers: Object.assign({}, H, { 'Content-Type': 'application/json;odata=nometadata', 'X-RequestDigest': await getDigest() }, extra || {})
      });
      if ((r.status === 429 || r.status === 503) && i < 3) { await spWait(retryDelay(r, i)); continue; }
      if (r.status === 403 && !retried403 && digest) { retried403 = true; digest = null; digestAt = 0; continue; }
      break;
    }
    if (!r.ok) throw new Error(`${what} (${r.status})`);
    return r.status === 204 ? null : r.json();
  };
  const spCreate = (list, body) => write(`${siteUrl}/_api/web/lists/getByTitle('${list}')/items`, body, null, `Save to ${list}`);
  const spUpdate = (list, id, body) => write(`${siteUrl}/_api/web/lists/getByTitle('${list}')/items(${id})`, body, { 'IF-MATCH': '*', 'X-HTTP-Method': 'MERGE' }, `Update ${list}`);
  /* Saves that rewrite a whole value (site settings JSON, a person's record) read the item fresh first and send its version tag (etag),
     so two people saving close together never silently undo each other: SharePoint answers 412 and the save reads again and retries. */
  const spItem = async (list, id) => {
    const r = await fetch(`${siteUrl}/_api/web/lists/getByTitle('${list}')/items(${num(id)})`, { headers: { Accept: 'application/json;odata=minimalmetadata' }, credentials: 'same-origin', cache: 'no-store' });
    if (!r.ok) { const e = new Error(`Could not read ${list} (${r.status})`); e.status = r.status; throw e; }
    const j = await r.json(); return { item: j, etag: j['odata.etag'] || (j.__metadata && j.__metadata.etag) || '*' };
  };
  const spUpdateAt = async (list, id, etag, body) => {
    let r, retried403 = false;
    for (let i = 0; ; i++) {
      r = await fetch(`${siteUrl}/_api/web/lists/getByTitle('${list}')/items(${num(id)})`, { method: 'POST', credentials: 'same-origin', body: JSON.stringify(body),
        headers: Object.assign({}, H, { 'Content-Type': 'application/json;odata=nometadata', 'X-RequestDigest': await getDigest(), 'IF-MATCH': etag || '*', 'X-HTTP-Method': 'MERGE' }) });
      if ((r.status === 429 || r.status === 503) && i < 3) { await spWait(retryDelay(r, i)); continue; }
      if (r.status === 403 && !retried403 && digest) { retried403 = true; digest = null; digestAt = 0; continue; }
      break;
    }
    if (r.status === 412) return false;
    if (!r.ok) throw new Error(`Update ${list} (${r.status})`);
    return true;
  };
  // Read fresh, build the body from the fresh item, save with its etag; if someone saved in between, do it again (a few times at most).
  const spSaveFresh = async (list, id, build) => {
    for (let i = 0; i < 4; i++) { const { item, etag } = await spItem(list, id); const body = build(item); if (!body) return item; if (await spUpdateAt(list, id, etag, body)) return Object.assign({}, item, body); }
    throw new Error(`Update ${list}: someone else kept saving it at the same time. Try again.`);
  };

  /* Site access: everyone on the roster goes into the "Echelon Users" SharePoint group, which can open the Echelon page and the app
     and edit the Ech_ lists, and nothing else on the site. Admin > Who can open Echelon checks all of it and fixes what is missing, including what older versions left. */
  const ACCESS_GROUP = 'Echelon Users';
  /* Echelon admins can be their own SharePoint group, "Echelon Admins", apart from site owners (in a Teams site every Team owner is a site owner).
     Once the group has someone in it, only the people in it are Echelon admins. Only site owners and people in the group can change who is in it,
     unlike the picked list in Ech_Settings, which anyone who can save in the Echelon lists could change. */
  const ADMIN_GROUP = 'Echelon Admins';
  const ADMIN_GQ = `web/sitegroups/getbyname('${ADMIN_GROUP}')`;
  const loadAgrp = async () => {
    const J = (r) => r.json().then(j => j.d && j.d.results ? { value: j.d.results } : j.d || j);
    try {
      const g = await fetch(`${siteUrl}/_api/${ADMIN_GQ}?$select=Id,AllowMembersEditMembership,OnlyAllowMembersViewMembership`, { headers: H, credentials: 'same-origin' });
      if (g.status === 404) { S.agrp = { exists: false, users: [] }; return; }
      if (!g.ok) { S.agrp = null; return; }
      const gj = await J(g), ids = myIds(), low = (x) => String(x || '').toLowerCase().trim();
      const base = { exists: true, id: num(gj.Id), allowEdit: !!gj.AllowMembersEditMembership, users: [] };
      const r = await fetch(`${siteUrl}/_api/${ADMIN_GQ}/users?$select=Id,Email,LoginName,Title`, { headers: H, credentials: 'same-origin' });
      if (r.ok) { const users = (await J(r)).value || []; S.agrp = Object.assign(base, { users, me: users.some(u => ids.includes(low(u.Email)) || ids.some(e => low(u.LoginName).endsWith('|' + e))) }); return; }
      // The group hides who is in it from people outside it: ask SharePoint which groups I am in instead.
      const mine = await fetch(`${siteUrl}/_api/web/currentuser/groups?$select=Title`, { headers: H, credentials: 'same-origin' });
      const mj = mine.ok ? await J(mine) : {};
      S.agrp = Object.assign(base, { hidden: true, me: (mj.value || []).some(x => x.Title === ADMIN_GROUP) });
    } catch (e) { S.agrp = null; }
  };
  // The group decides once it has people in it (or hides them, so it is clearly in use).
  const agrpOn = () => !!(S.agrp && S.agrp.exists && (S.agrp.hidden || S.agrp.users.length));
  const loginOf = (email, key) => key && /\|/.test(key) ? key : `i:0#.f|membership|${String(email).toLowerCase().trim()}`;
  const accessAdd = async (email, key) => {
    if (!email || !/@/.test(email)) return false;
    try {
      // Look the person up first, so their real sign-in name is used even when it is not their email.
      let login = loginOf(email, key);
      try { const u = await write(`${siteUrl}/_api/web/ensureuser`, { logonName: key && /\|/.test(key) ? key : String(email).trim() }, null, 'Find person'); if (u && u.LoginName) login = u.LoginName; } catch (e) {}
      await write(`${siteUrl}/_api/web/sitegroups/getbyname('${ACCESS_GROUP}')/users`, { LoginName: login }, null, `Add to ${ACCESS_GROUP}`);
      S.accessNote = ''; return true;
    } catch (e) { S.accessNote = isAdmin() ? `Could not add them to the ${ACCESS_GROUP} group (${e.message}). Admin > Who can open Echelon shows what is wrong and fixes it.` : `They are on the roster. They can open Echelon as soon as a site owner next opens it, since Echelon gives everyone on the roster access then.`; return false; }
  };
  const accessRemove = async (email, login) => {
    if (!email || !/@/.test(email)) return;
    const gu = `${siteUrl}/_api/web/sitegroups/getbyname('${ACCESS_GROUP}')/users`;
    try {
      // Use the sign-in name SharePoint has for them, which is not always their email.
      if (!login) { const r = await fetch(`${gu}?$select=Email,LoginName`, { headers: H, credentials: 'same-origin' }); const u = r.ok ? ((await r.json()).value || []).find(x => String(x.Email || '').toLowerCase() === String(email).toLowerCase().trim()) : null; login = u && u.LoginName; }
      await write(`${gu}/removeByLoginName(@v)?@v='${encodeURIComponent(login || loginOf(email))}'`, {}, null, `Remove from ${ACCESS_GROUP}`);
    } catch (e) {}
    // Read the group again: only report it gone when it is.
    try { const r = await fetch(`${gu}?$select=Email,LoginName`, { headers: H, credentials: 'same-origin' }); if (!r.ok) return false;
      return !((await r.json()).value || []).some(x => String(x.Email || '').toLowerCase() === String(email).toLowerCase().trim()); } catch (e) { return false; }
  };
  // Who is signed in, in every form SharePoint gives: email, UPN, and the end of the login name.
  const myIds = () => !S.user ? [] : [S.user.Email, S.user.UserPrincipalName, String(S.user.LoginName || '').split('|').pop()].filter(Boolean).map(s => String(s).toLowerCase().trim());
  const myName = () => (typeof parseGal === 'function' ? parseGal(S.user.Title).name : '') || S.user.Title || myIds()[0] || 'Me';
  /* Site owners always get in as admins, on the roster or not. Anyone else needs to be on the roster, so the person
     setting up an empty roster (who is not a site owner) goes on it before anyone else, or adding the first person locks them out. */
  const joinRoster = async (unitId, role) => {
    const ids = myIds(); if (!ids.length || S.allMembers.some(m => !m.DepartedOn && ids.includes(String(m.Email || '').toLowerCase().trim()))) return null;
    const u = S.units.find(x => num(x.Id) === num(unitId)) || S.units.find(x => !num(x.ParentUnitId)) || S.units[0];
    const body = { Title: myName(), Email: ids[0], UnitId: num(u && u.Id), TeamName: (u && u.Title) || 'Work Center', RoleLevel: role || 'Member' };
    const rec = Object.assign({}, await spCreate(L.members, body), body);
    S.allMembers.push(rec); S.members.push(rec);
    return rec;
  };
  const keepMe = async (emails, unitId) => {
    // The person setting up an empty roster becomes the first Echelon admin.
    if (S.realMe && S.realMe._boot && !S.members.length && !adminList().length && myIds()[0]) await saveOrgCfg({ admins: [myIds()[0]] }).catch(() => {});
    if (!S.realMe || !S.realMe._boot || S.admin) return null;
    const ids = myIds(); if ((emails || []).some(e => ids.includes(String(e || '').toLowerCase().trim()))) return null;
    return joinRoster(unitId, 'NCOIC');
  };


  const pool = async (arr, fn, n = 4, onProg) => {
    let i = 0, done = 0;
    const w = async () => { while (i < arr.length) { const x = arr[i++]; await fn(x); done++; if (onProg) onProg(done, arr.length); } };
    await Promise.all(Array.from({ length: Math.min(n, arr.length) }, w));
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const pad = (n) => String(n).padStart(2, '0');
  const localISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => localISO(new Date());
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return localISO(d); };
  // Timestamps are saved in UTC (toISOString). Read them back as the local calendar day, or late-day work lands on tomorrow.
  const localDay = (v) => { const x = String(v || ''); if (x.length <= 10) return x.slice(0, 10); const d = new Date(x); return isNaN(d) ? x.slice(0, 10) : localISO(d); };
  const parseDay = (s) => { const p = String(s).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const daysLeft = (s) => s ? Math.round((parseDay(localDay(s)) - parseDay(todayStr())) / 864e5) : null;
  const fmtDay = (s) => s ? parseDay(localDay(s)).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
  const isOpen = (st) => st !== 'Done' && st !== 'Cancelled';
  const num = (v) => Number(v) || 0;
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

  /* Rank order: officers, then enlisted high to low, then civilians and contractors. Ties go by last name. */
  const RANK_ORDER = ['Gen', 'Lt Gen', 'Maj Gen', 'Brig Gen', 'Col', 'Lt Col', 'Maj', 'Capt', '1st Lt', '2d Lt', 'CMSgt', 'SMSgt', 'MSgt', 'TSgt', 'SSgt', 'SrA', 'A1C', 'Amn', 'AB'];
  const RANK_BY_LEN = RANK_ORDER.concat(['2nd Lt']).sort((a, b) => b.length - a.length);
  const rankOf = (title) => {
    const t = String(title || '').trim();
    if (/\((CTR|contractor)\)/i.test(t) || /\bCTR$/i.test(t)) return 'CTR';
    if (/\((CIV|GS[-\s]?\d*|civilian)\)/i.test(t) || /^(Mr|Ms|Mrs|Dr)\.?\s/i.test(t)) return 'CIV';
    const r = RANK_BY_LEN.find(x => t.toLowerCase().startsWith(x.toLowerCase() + ' '));
    return r === '2nd Lt' ? '2d Lt' : (r || '');
  };
  const rankIdx = (title) => { const r = rankOf(title); return r === 'CIV' ? 50 : r === 'CTR' ? 51 : r ? RANK_ORDER.indexOf(r) : 49; };
  const lastName = (title) => {
    let t = String(title || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
    const r = RANK_BY_LEN.find(x => t.toLowerCase().startsWith(x.toLowerCase() + ' ')) || (/^(Mr|Ms|Mrs|Dr)\.?\s/i.test(t) ? t.split(' ')[0] : '');
    if (r) t = t.slice(r.length).trim();
    return t.split(/\s+/).pop() || t;
  };
  const byRankOnly = (a, b) => rankIdx(a.Title) - rankIdx(b.Title) || lastName(a.Title).localeCompare(lastName(b.Title)) || String(a.Title).localeCompare(String(b.Title));
  const byLastName = (a, b) => lastName(a.Title).localeCompare(lastName(b.Title)) || String(a.Title).localeCompare(String(b.Title));
  const teamNameOf = (m) => String(((S.units || []).find(u => num(u.Id) === num(m && m.UnitId)) || {}).Title || (m && m.TeamName) || '');
  const byTeam = (a, b) => teamNameOf(a).localeCompare(teamNameOf(b)) || byRankOnly(a, b);
  /* Lists of names follow each person's own pick (personal setting "nameSort"): rank then last name (the default), last name only, or team then rank.
     The pick is read late, so this works before the personal settings code has loaded. */
  const NAME_SORTS = [['rank', 'Rank, then last name'], ['last', 'Last name'], ['team', 'Team, then rank']];
  const nameSort = () => { try { const v = (myPrefs() || {}).nameSort; return NAME_SORTS.some(([k]) => k === v) ? v : 'rank'; } catch (e) { return 'rank'; } };
  const byRank = (a, b) => { const k = nameSort(); return k === 'last' ? byLastName(a, b) : k === 'team' ? byTeam(a, b) : byRankOnly(a, b); };
  // The picker that changes it, for pages with lists of names. Saved right away, for this person only.
  const nameSortSel = () => `<label class="row nsort" style="gap:6px;font-size:13px">Sort names <select class="sel" data-namesort style="width:auto" aria-label="Sort names by">${NAME_SORTS.map(([k, l]) => `<option value="${k}" ${nameSort() === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const isCivOrCtr = (m) => /^(CIV|CTR)$/.test(rankOf(m && m.Title));

  const S = {
    view: 'queue', user: null, me: null, hat: 'all', q: '',
    units: [], positions: [], members: [], assignments: [],
    tasks: [], updates: [], checklists: [], items: [], marks: [], settings: null, shared: null, watch: [],
    boardLane: 'All', boardKey: null, modal: null, busy: false, showDoneToday: false,
    logFrom: '', logTo: '', logCat: 'All',
    wlWin: 'week', wlOpen: 0, sel: new Set(),
    allMembers: [], orgTab: 'people', orgEdit: false, gal: [], galQ: '', galNote: '', galFix: [], galFixNote: '', collapsed: new Set(), imp: null, chainOpen: new Set(), prowOpen: new Set(), tcardOpen: new Set(), dash: [], notes: [], absences: [], acct: [], missingLists: new Set()
  };

  /* Dark mode and full screen: remembered per browser */
  // The Echelon shield, drawn here so the app needs no picture file.
  const LOGO = '<svg class="e-logo" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 L90 18 Q93 19 93 22 V49 Q93 82 50 97 Q7 82 7 49 V22 Q7 19 10 18 Z" fill="#f5b942"/><path d="M50 10 L86 22.5 V49 Q86 77 50 91 Q14 77 14 49 V22.5 Z" fill="#0c1f4a"/><path d="M50 15.5 L80.5 26 V49 Q80.5 73 50 85.5 Q19.5 73 19.5 49 V26 Z" fill="none" stroke="#3060e0" stroke-width="1.8"/><path d="M35 27.5 H70 L65 36.5 H35 Z" fill="#f5b942"/><path d="M35 36.5 H45 V45 H63 L58.5 53 H45 V61 H67 L62 70 H35 Z" fill="#fff"/></svg>';
  const ECH_VERSION = 'v0.0.73'; // bump the last number on every change
  const UI_KEY = 'ech-ui';
  let ui = {};
  try { ui = JSON.parse(localStorage.getItem(UI_KEY) || '{}') || {}; } catch (e) { ui = {}; }
  // Opens in full screen unless this person turned it off (Exit full screen or Esc is remembered).
  if (ui.full === undefined) ui.full = true;
  const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} };
  let homeSpot = null;
  const applyUi = () => {
    root.classList.toggle('dark', !!ui.dark);
    // Full screen moves the app to the top of the page so nothing in SharePoint can sit on top of it.
    if (ui.full && !homeSpot && root.parentNode) {
      homeSpot = document.createComment('echelon'); root.parentNode.insertBefore(homeSpot, root);
      document.body.appendChild(root); document.documentElement.style.overflow = 'hidden';
    }
    if (!ui.full && homeSpot) {
      homeSpot.parentNode.insertBefore(root, homeSpot); homeSpot.remove(); homeSpot = null;
      document.documentElement.style.overflow = '';
    }
    root.classList.toggle('full', !!ui.full);
  };
  applyUi();
  // The banner and top bar stay put while you scroll. A shadow under them means you are not at the top.
  const onScroll = () => { const h = root.querySelector('.e-head'); if (!h) return; const st = root.classList.contains('full') ? root.scrollTop > 2 : h.getBoundingClientRect().top - root.getBoundingClientRect().top > 1;
    if (st !== !!S.stuck) { S.stuck = st; h.classList.toggle('stuck', st); } };
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  // More menus close when you click anywhere else, or press Esc.
  document.addEventListener('click', (e) => root.querySelectorAll('details.mnu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') root.querySelectorAll('details.mnu[open]').forEach(d => { d.open = false; }); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !S.me) return;
    if (S.modal) { S.modal = null; render(); }
    else if (ui.full) { ui.full = false; saveUi(); render(); }
  });

  let toastTimer;
  // extra: one more button, { label, fn }, such as Add to WAR after Done.
  const toast = (msg, undoFn, extra) => {
    let t = root.querySelector('.toast');
    if (t) t.remove();
    t = document.createElement('div');
    t.className = 'toast'; announce(msg);
    t.innerHTML = `<span>${esc(msg)}</span>` + (extra ? `<button type="button" id="ech-tx">${esc(extra.label)}</button>` : '') + (undoFn ? `<button type="button" id="ech-undo">Undo</button>` : '');
    root.appendChild(t);
    if (undoFn) t.querySelector('#ech-undo').onclick = () => { t.remove(); run(undoFn); };
    if (extra) t.querySelector('#ech-tx').onclick = () => { t.remove(); extra.fn(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), undoFn || extra ? 7000 : 2800);
  };

  const run = async (fn, btn) => {
    if (S.busy) return;
    S.busy = true;
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { console.error(e); toast(e.message.slice(0, 150)); }
    finally { S.busy = false; if (btn && btn.isConnected) btn.disabled = false; }
  };

  /* ===== Roles, Hats & Scope ===== */
  // A seat assignment counts from its StartDate (blank = already started) to its EndDate (blank = no end).
  const asgStart = (a) => String((a && a.StartDate) || '').slice(0, 10);
  const activeAssignments = () => S.assignments.filter(a => (!a.EndDate || String(a.EndDate).slice(0, 10) >= todayStr()) && (!asgStart(a) || asgStart(a) <= todayStr()));
  // Coverage set up ahead of time: starts after today and has not been ended.
  // Coverage that runs now or is set up for later: what a seat holder's time away is checked against.
  const coverAssignments = () => activeAssignments().concat(upcomingAssignments());
  const upcomingAssignments = () => S.assignments.filter(a => asgStart(a) > todayStr() && (!a.EndDate || String(a.EndDate).slice(0, 10) >= asgStart(a)));
  const myAssignments = () => activeAssignments().filter(a => num(a.MemberId) === num(S.me?.Id));
  // Seats whose work is mine right now: only when I am the one covering it (Temp Fill, then Acting, then Primary), so two people never both own it.
  const mySeatIds = () => new Set(myAssignments().filter(a => (S.hat === 'all' || String(a.PositionId) === String(S.hat)) && seatHolder(a.PositionId) === num(S.me.Id)).map(a => num(a.PositionId)));
  const unitTitle = (id) => (S.units.find(u => num(u.Id) === num(id)) || {}).Title || '';
  const seatTitle = (id) => (S.positions.find(p => num(p.Id) === num(id)) || {}).Title || '';

  /* Test mode: Ech_Settings.TestMode = Yes lets someone whose real role is NCOIC preview the app as a role,
     or as one specific person (S.me becomes that person; S.realMe stays who is really signed in). */
  const yes = (v) => v === true || v === 1 || /^(true|yes|1)$/i.test(String(v ?? ''));
  const TEST_KEY = 'ech-test-role';
  try { S.testRole = sessionStorage.getItem(TEST_KEY) || ''; } catch (e) { S.testRole = ''; }
  /* Rights come from the org chart, not the RoleLevel label:
     - your area = every team you hold a lead position on (Primary, Acting, or Temp Fill), plus all teams under them;
     - Supervisor = someone is in your area besides you; NCOIC = your area also has people in teams below the ones you lead;
     - Admin = site owner (can manage the site). Admins get the Work center and their own test mode. */
  const kidUnits = (id) => S.units.filter(u => num(u.ParentUnitId) === num(id) && num(u.Id) !== num(id));
  const subtreeIds = (id) => { const out = [num(id)]; for (let i = 0; i < out.length && i < 500; i++) kidUnits(out[i]).forEach(k => { if (!out.includes(num(k.Id))) out.push(num(k.Id)); }); return out; };
  const leadUnitsOf = (m, hat) => !m ? [] : activeAssignments()
    .filter(a => num(a.MemberId) === num(m.Id) && (!hat || hat === 'all' || String(a.PositionId) === String(hat)))
    .map(a => S.positions.find(p => num(p.Id) === num(a.PositionId))).filter(p => p && yes(p.IsLead)).map(p => num(p.UnitId));
  const areaOf = (m, hat) => { const ids = new Set(); leadUnitsOf(m, hat).forEach(u => subtreeIds(u).forEach(x => ids.add(x))); return ids; };
  const roleOf = (m, hat) => {
    if (!m) return 'Member';
    if (m._boot) return 'NCOIC';
    const lead = leadUnitsOf(m, hat), area = areaOf(m, hat);
    const below = S.members.filter(x => num(x.Id) !== num(m.Id) && area.has(num(x.UnitId)));
    if (!below.length) return 'Member';
    if (below.some(x => !lead.includes(num(x.UnitId)))) return 'NCOIC';
    return teamLeadOnly(m, hat) ? 'Team lead' : 'Supervisor';
  };
  // Team lead seat: leads work on a team (hands out tasks, sees the team's work) but is not anyone's supervisor.
  const isTL = (p) => !!p && p.SeatType === 'TeamLead';
  const teamLeadOnly = (m, hat) => { const seats = activeAssignments().filter(a => num(a.MemberId) === num(m.Id) && (!hat || hat === 'all' || String(a.PositionId) === String(hat))).map(a => S.positions.find(p => num(p.Id) === num(a.PositionId))).filter(p => p && yes(p.IsLead)); return seats.length > 0 && seats.every(isTL); };
  // What to call someone: the name of their highest lead seat (Flight Commander, Flight Chief, NCOIC, Supervisor).
  // Rights still come from the tier (roleOf). An officer at the NCOIC tier with no named seat shows as OIC.
  const OFFICER = /^(2d Lt|1st Lt|Capt|Maj|Lt Col|Col|Brig Gen|Maj Gen|Lt Gen|Gen)\b/;
  const roleName = (m, hat) => {
    const tier = roleOf(m, hat); if (tier === 'Member' || !m) return tier;
    const seats = activeAssignments().filter(a => num(a.MemberId) === num(m.Id) && (!hat || hat === 'all' || String(a.PositionId) === String(hat)))
      .map(a => S.positions.find(p => num(p.Id) === num(a.PositionId))).filter(p => p && yes(p.IsLead)).sort((a, b) => subtreeIds(b.UnitId).length - subtreeIds(a.UnitId).length);
    const name = seats[0] ? String(seats[0].Title).split(',')[0].trim() : '';
    if (name && !/^(Lead|Deputy|Team lead|Primary)$/i.test(name)) return name;
    if (tier === 'NCOIC' && OFFICER.test(m.Title || '')) return 'OIC';
    return tier;
  };
  /* Echelon admins (Admin > Echelon admins, kept in Ech_Settings Config as emails). Until someone is picked, every site owner is an admin,
     and so is the person setting up an empty roster, who becomes the first admin when they add the first person.
     If none of the picked admins is on the roster any more, site owners are admins again, so nobody is locked out. */
  const adminList = () => { const a = orgCfg().admins; return Array.isArray(a) ? [...new Set(a.map(x => String(x || '').toLowerCase().trim()).filter(x => /@/.test(x)))] : []; };
  const adminsLive = () => { const l = adminList(); return l.length && (S.allMembers || []).some(m => !m.DepartedOn && l.includes(String(m.Email || '').toLowerCase().trim())) ? l : []; };
  const isAdmin = () => {
    if (agrpOn()) return !!S.agrp.me;
    // The group is there but empty: site owners run Echelon until someone is added. The picked list no longer counts.
    if (S.agrp && S.agrp.exists) return !!S.admin || !!(S.realMe && S.realMe._boot);
    const l = adminsLive(); if (l.length) return myIds().some(e => l.includes(e)); return !!S.admin || !!(S.realMe && S.realMe._boot); };
  // Test mode is only for real site owners, never for someone let in to set up an empty roster.
  const testOn = () => !!S.admin && !!ui.test && isAdmin();
  const testPerson = () => testOn() && /^p:\d+$/.test(S.testRole) ? num(S.testRole.slice(2)) : 0;
  const realRole = () => roleOf(S.me, S.hat);
  const role = () => (testOn() && S.testRole && !testPerson()) ? S.testRole : realRole();
  const asWho = () => S.realMe && S.me && num(S.realMe.Id) !== num(S.me.Id) ? `${S.realMe.Title} (testing as ${S.me.Title})` : S.me.Title;
  // Admins see the app like everyone else until they turn Admin tools on in their menu (remembered on this computer).
  const adminView = () => isAdmin() && !testPerson() && !S.testRole && ui.admin === true;

  const isLead = () => role() !== 'Member';
  const isNCOIC = () => role() === 'NCOIC';
  // Work center editing: site owners edit everything; an NCOIC edits the teams they lead and everything under them.
  const orgScope = () => adminView() ? null : areaOf(S.me, 'all');
  const inOrg = (uid) => { const sc = orgScope(); return !sc || sc.has(num(uid)); };
  const canOrg = () => adminView() || isNCOIC();

  // Teams you can see: your own team, plus your area (teams you lead and everything under them). null = everything.
  const myTeams = () => {
    if (S.me && S.me._boot) return null;
    if (testOn() && S.testRole === 'NCOIC') return null;
    const area = areaOf(S.me, S.hat);
    if (S.units.length && S.units.every(u => area.has(num(u.Id)))) return null;
    const t = new Set(S.hat === 'all' ? [S.me.TeamName] : []);
    area.forEach(id => { const ut = unitTitle(id); if (ut) t.add(ut); });
    if (!t.size) t.add(S.me.TeamName);
    return t;
  };
  // People you can hand work to: your area plus your own team.
  const assignable = () => S.members.filter(m => inScope(m.TeamName) || m.TeamName === S.me.TeamName || num(m.Id) === num(S.me.Id));
  const inScope = (team) => { const t = myTeams(); return !t || t.has(team); };
  const scopedMembers = () => S.members.filter(m => inScope(m.TeamName));
  /* Whose tasks you can open in Echelon: your own (or your seat's), what you handed out, tasks in the teams you lead and every team under them,
     your groups' tasks, and a task above one you can see (so "Part of" makes sense). A worker no longer sees a teammate's task.
     Admins with admin tools on, and test mode, see everything. This is what Echelon shows: anyone with access to the site can still open the
     Ech_Tasks list itself in SharePoint. */
  const canSeeTask = (t, d = 0) => { if (!t || !S.me) return false;
    if (adminView() || testOn() || S.me._boot) return true;
    const me = num(S.me.Id);
    if (num(t.OwnerMemberId) === me || num(t.DelegatedById) === me || mySeatIds().has(num(t.AssignedSeatId))) return true;
    if (isLead() && inScope(t.TeamName)) return true;
    if (num(t.GroupId) && inGrp(t.GroupId)) return true;
    return d < 4 && childrenOf(t.Id).some(k => canSeeTask(k, d + 1)); };

  /* ===== Parent/Child Rollup ===== */
  // Lookups built once per load (the arrays are replaced on every load), so views don't rescan big lists.
  const memo = (get, build) => { let a = null, v = null; return () => { const x = get(); if (x !== a) { a = x; v = build(x || []); } return v; }; };
  const updIdx = memo(() => S.updates, arr => { const m = new Map(); arr.forEach(u => { const k = num(u.TaskId); if (!m.has(k)) m.set(k, []); m.get(k).push(u); }); return m; });
  const updsOf = (tid) => updIdx().get(num(tid)) || [];
  const taskIdx = memo(() => S.tasks, arr => new Map(arr.map(t => [num(t.Id), t])));
  const taskById = (id) => taskIdx().get(num(id)) || null;
  const kidIdx = memo(() => S.tasks, arr => { const m = new Map(); arr.forEach(t => { const p = num(t.ParentTaskId); if (p && t.Status !== 'Cancelled') { if (!m.has(p)) m.set(p, []); m.get(p).push(t); } }); return m; });
  const childrenOf = (pid) => kidIdx().get(num(pid)) || [];
  const rollupOf = (pid) => {
    const kids = childrenOf(pid);
    if (!kids.length) return null;
    let total = 0, done = 0;
    // Counts the leaf tasks at any depth (a task with subtasks counts through them).
    const walk = (k, d) => { const sub = d < 8 ? childrenOf(k.Id) : []; if (sub.length) sub.forEach(x => walk(x, d + 1)); else { total += 1; if (k.Status === 'Done') done += 1; } };
    kids.forEach(k => walk(k, 1));
    return { done, total, pct: pct(done, total) };
  };

  /* ===== Workload: effort points on open leaf tasks vs. weekly capacity (spec section 10) ===== */
  const hasCol = (arr, c) => arr.some(x => Object.prototype.hasOwnProperty.call(x, c));
  /* Personnel info on Ech_Members, from the roster import or Edit person. [column, label, d = date or t = text]
     ArrivalDate and DEROS were there before; the rest were added in v0.0.42, PositionNum (the manning document's position number) in v0.0.59, TAFMSD (for the 180-day feedback rule) in v0.0.73. */
  const PFIELDS = [['ArrivalDate', 'Arrived on station (DAS)', 'd'], ['DutyStart', 'Duty start', 'd'], ['DEROS', 'DEROS / leaving', 'd'], ['RankDate', 'Date of rank', 'd'],
    ['SepDate', 'Separation or retirement (DOS)', 'd'], ['AFSC', 'Duty AFSC', 't'], ['DutyTitle', 'Duty title', 't'], ['AEFI', 'AEFI (AEF indicator)', 't'], ['Building', 'Work building', 't'], ['PositionNum', 'Position number (UMD)', 't'], ['TAFMSD', 'Service date (TAFMSD)', 'd']];
  // Which Ech_Members columns exist (asked once). Used where no loaded person can tell, such as the first import into an empty roster.
  // Columns a list has (cached), so a save leaves out ones an older site does not have yet.
  const listCols = async (list) => { S.cols = S.cols || {}; if (S.cols[list]) return S.cols[list];
    try { const r = await fetch(`${siteUrl}/_api/web/lists/getByTitle('${list}')/fields?$select=InternalName`, { headers: H, credentials: 'same-origin' }); if (r.ok) S.cols[list] = new Set(((await r.json()).value || []).map(f => f.InternalName)); } catch (e) { /* unknown */ }
    return S.cols[list] || new Set(); };
  const memCols = async () => { if (S.memCols) return S.memCols;
    try { const r = await fetch(`${siteUrl}/_api/web/lists/getByTitle('${L.members}')/fields?$select=InternalName`, { headers: H, credentials: 'same-origin' });
      if (r.ok) S.memCols = new Set(((await r.json()).value || []).map(f => f.InternalName)); } catch (e) { /* fall back to what loaded people show */ }
    return S.memCols || new Set(S.allMembers.length ? Object.keys(S.allMembers[0]) : []); };
  // Settings for the whole site (Ech_Settings.Config, JSON): feedback link, GAL unit, access checks to ignore.
  const orgCfg = () => { try { return JSON.parse((S.settings && S.settings.Config) || '{}') || {}; } catch (e) { return {}; } };
  const orgCfgOk = () => !S.settings || hasCol([S.settings], 'Config');
  /* Ech_Settings is for admins only (Fix access gives Echelon Users Read on it). What leads change for the whole work center lives in
     Ech_Shared (one item, Config JSON) that everyone can save in: calls logged to offices, the work center focus and shop priorities.
     Until something is saved there, the old values in Ech_Settings are shown. Nothing that decides who is an admin or where code
     comes from is ever read from Ech_Shared. */
  const SHARED_KEYS = ['offCalls', 'focus', 'prios', 'orgPlans'];
  const sharedCfg = () => { let c = {}; try { c = JSON.parse((S.shared && S.shared.Config) || '{}') || {}; } catch (e) { c = {}; } const o = {}; SHARED_KEYS.forEach(k => { if (k in c) o[k] = c[k]; }); return o; };
  const sharedOn = () => !S.missingLists.has(L.shared);
  const wcOffCalls = () => { const c = sharedCfg(); return Object.assign({}, c.offCalls && typeof c.offCalls === 'object' ? c.offCalls : (orgCfg().offCalls || {})); };
  const wcPrios = () => { const c = sharedCfg(); return (Array.isArray(c.prios) ? c.prios : (orgCfg().prios || [])).slice(); };
  const wcFocus = () => { const c = sharedCfg(); if ('focus' in c) return c.focus || {}; const st = S.settings || {}; return { lane: st.FocusLane, note: st.FocusNote, until: st.FocusUntil }; };
  const galUnit = () => { let v = orgCfg().galUnit || ''; if (!v) try { v = localStorage.getItem('ech-galunit') || ''; } catch (e) {} return v; };
  const defaultCap = () => num(S.settings && S.settings.DefaultCapacity) || CAP_LIMIT;
  const capOf = (m) => num(m && m.Capacity) || defaultCap();
  const bandOf = (u) => u < 50 ? { label: 'Available', cls: 't-grn', color: '#16a34a' }
    : u <= 85 ? { label: 'Loaded', cls: '', color: '#64748b' }
    : u <= 110 ? { label: 'Full', cls: 't-amb', color: '#d97706' }
    : { label: 'Overloaded', cls: 't-red', color: '#dc2626' };
  const WINDOWS = { week: 'Due in 7 days + overdue', two: 'Due in 14 days + overdue', all: 'All open work' };
  const inWindow = (due) => {
    if (S.wlWin === 'all') return true;
    const d = daysLeft(due);
    return d === null || d <= (S.wlWin === 'two' ? 14 : 7);
  };
  // Who actually does a seat's work right now: Temp Fill, then Acting, then Primary.
  const seatHolder = (seatId) => {
    const live = activeAssignments().filter(a => num(a.PositionId) === num(seatId));
    const a = live.find(x => x.AssignType === 'Temp Fill') || live.find(x => x.AssignType === 'Acting') || live.find(x => x.AssignType === 'Primary') || live[0];
    return a ? num(a.MemberId) : 0;
  };
  const doerOf = (t) => num(t.AssignedSeatId) ? seatHolder(t.AssignedSeatId) : num(t.OwnerMemberId);
  const effortOf = (t) => num(t.Effort) || (t.Kind === 'RFI' ? 1 : 2);
  const workload = () => {
    const parents = new Set(S.tasks.filter(t => num(t.ParentTaskId) && t.Status !== 'Cancelled').map(t => num(t.ParentTaskId)));
    const live = S.tasks.filter(t => isOpen(t.Status) && t.Kind !== 'Personal' && !parents.has(num(t.Id)) && inWindow(t.DueDate));
    const byMember = new Map(), orphanSeat = [];
    live.forEach(t => {
      const who = doerOf(t);
      if (!who) { if (num(t.AssignedSeatId)) orphanSeat.push(t); return; }
      if (!byMember.has(who)) byMember.set(who, []);
      byMember.get(who).push(t);
    });
    const people = scopedMembers().map(m => {
      const tasks = (byMember.get(num(m.Id)) || []).sort((a, b) => String(a.DueDate || '9').localeCompare(String(b.DueDate || '9')));
      const pts = tasks.reduce((s, t) => s + effortOf(t), 0), cap = capOf(m), util = pct(pts, cap);
      return { m, tasks, pts, cap, util, band: bandOf(util) };
    });
    const teams = {};
    people.forEach(p => {
      const k = p.m.TeamName || 'Unassigned';
      const T = teams[k] = teams[k] || { team: k, people: 0, pts: 0, cap: 0, over: 0 };
      T.people++; T.pts += p.pts; T.cap += p.cap; if (p.util > 110) T.over++;
    });
    Object.values(teams).forEach(T => { T.util = pct(T.pts, T.cap); T.band = bandOf(T.util); });
    return { people, teams: Object.values(teams).sort((a, b) => a.team.localeCompare(b.team)), orphanSeat: orphanSeat.filter(t => inScope(t.TeamName)) };
  };
  // With the workload check-in on, a person the check-in calls Busy or Too much says so here too, so points and the check-in never give two answers.
  const ckWord = (m) => { if (!m || !ckOn()) return ''; const f = ckStand(m).flag; return f === 'Busy' || f === 'Too much' ? f : ''; };
  // One word per person everywhere: the check-in's Busy or Too much when it says so, otherwise the points band.
  const verdictOf = (p) => { const w = ckWord(p.m); return w ? { label: w, cls: w === 'Too much' ? 't-red' : 't-amb', color: w === 'Too much' ? '#dc2626' : '#d97706', ck: true } : p.band; };
  const loadLabel = (wl, id) => { const p = wl.people.find(x => num(x.m.Id) === num(id)); if (!p) return ''; const v = verdictOf(p); return ` (${v.label}, ${p.util}%)`; };
  const bar = (u, color) => `<div class="bar"><i style="width:${Math.min(100, u)}%;background:${color}"></i></div>`;

  // Personal requirements: training, CBTs, PME, PT. Each person has to do their own, so they are never moved to someone else
  // and a lead never gets credit for "leading" someone through them.
  const SELF_REQ = /\b(CBTs?|SABC|PME|ALS|PT test|PT assessment|ancillary|cyber awareness|annual training|refresher|ADLS|CDCs?|upgrade training)\b/i;
  // Answering a question (RFI) or signing something everyone signs (Mass) is not an accomplishment.
  const notWork = (t) => !!t && (t.Kind === 'RFI' || t.Kind === 'Mass');
  const isSelfReq = (t) => !!t && (t.Lane === 'Training' || t.LogCategory === 'Training' || SELF_REQ.test(String(t.Title || '')));
  // Suggested moves: take work off people over 85% and give it to people under 50%, same team first.
  const suggestMoves = (wl) => {
    const sim = new Map(wl.people.map(p => [num(p.m.Id), p.pts]));
    const utilOf = (p) => pct(sim.get(num(p.m.Id)), p.cap);
    const out = [];
    wl.people.filter(p => p.util > 85).sort((a, b) => b.util - a.util).forEach(from => {
      const movable = from.tasks.filter(t => !num(t.AssignedSeatId) && t.Kind !== 'Mass' && t.Kind !== 'RFI' && t.Kind !== 'Personal' && t.Status !== 'In Progress' && !isSelfReq(t) && !num(t.GroupId) && !num(t.FromPostId) && !(t.Priority === 'Urgent' && daysLeft(t.DueDate) !== null && daysLeft(t.DueDate) < 0)).sort((a, b) => effortOf(a) - effortOf(b));
      for (const t of movable) {
        if (utilOf(from) <= 85 || out.length >= 6) break;
        const e = effortOf(t);
        const takers = wl.people.filter(p => p !== from && utilOf(p) < 50 && pct(sim.get(num(p.m.Id)) + e, p.cap) <= 85 && ckWord(p.m) !== 'Too much')
          .sort((a, b) => ((a.m.TeamName === from.m.TeamName ? 0 : 1) - (b.m.TeamName === from.m.TeamName ? 0 : 1)) || ((ckWord(a.m) ? 1 : 0) - (ckWord(b.m) ? 1 : 0)) || (utilOf(a) - utilOf(b)));
        if (!takers.length) continue;
        const to = takers[0];
        sim.set(num(from.m.Id), sim.get(num(from.m.Id)) - e); sim.set(num(to.m.Id), sim.get(num(to.m.Id)) + e);
        out.push({ t, from, to, e });
      }
    });
    return out;
  };

  const checkAutoCloseParent = async (parentId) => {
    if (!num(parentId)) return;
    const p = taskById(parentId);
    if (!p || !isOpen(p.Status)) return;
    const kids = childrenOf(parentId);
    if (kids.length && kids.every(k => k.Status === 'Done')) {
      const at = new Date().toISOString();
      await spUpdate(L.tasks, p.Id, { Status: 'Done', CompletedAt: at });
      Object.assign(p, { Status: 'Done', CompletedAt: at }); // so the next level up sees it closed without waiting for a reload
      await logUpdate(p.Id, 'Auto-closed', 'All subtasks completed');
      if (num(p.ParentTaskId)) await checkAutoCloseParent(p.ParentTaskId);
    }
  };
  // When a subtask opens again, any task above it that closed itself because of it opens again too.
  const reopenAutoClosed = async (childId) => {
    let t = taskById(childId);
    for (let i = 0; i < 8 && t && num(t.ParentTaskId); i++) {
      const p = taskById(t.ParentTaskId); if (!p || isOpen(p.Status)) return;
      const last = S.updates.filter(u => num(u.TaskId) === num(p.Id) && /^(Auto-closed|Status: )/.test(u.Title || '')).sort((a, b) => String(b.CreatedAt || b.Created || '').localeCompare(String(a.CreatedAt || a.Created || '')))[0];
      if (!last || last.Title !== 'Auto-closed') return;
      await spUpdate(L.tasks, p.Id, { Status: 'Open', CompletedAt: '' }); Object.assign(p, { Status: 'Open', CompletedAt: '' });
      await logUpdate(p.Id, 'Reopened', 'A subtask was opened again'); t = p;
    }
  };

  /* ===== Load ===== */
  /* ===== Loading: big lists only fetch what changed =====
     The first load (and a full refresh every 10 minutes, or the refresh button) reads every item.
     In between, lists that grow every day (tasks, updates, roll call...) ask SharePoint only for items
     modified since the last read and merge them in by Id. If SharePoint refuses the filter (a list over
     5000 items with no index on Modified), that list falls back to a full read. Echelon-Lists adds the index. */
  const DELTA = ['tasks', 'updates', 'marks', 'absences', 'acct', 'gposts', 'gmem', 'notes', 'dash', 'watch', 'rreplies', 'accts', 'perf', 'duties', 'training', 'checkins', 'aireq', 'comp', 'decs'];
  const OPTIONAL = ['watch', 'dash', 'notes', 'absences', 'acct', 'groups', 'gmem', 'gposts', 'archive', 'recalls', 'rreplies', 'feedback', 'accts', 'perf', 'duties', 'training', 'shared', 'checkins', 'aireq', 'comp', 'decs'];
  const FULL_EVERY = 30 * 60000;
  const sync = {}; // key -> { rows: Map(Id -> item), mark: ISO watermark, at: ms of the last full read, noDelta }
  // The newest Modified seen, but never later than 2 minutes ago on this computer: a future-dated item or a clock
  // difference then only means re-reading a few recent items, never missing an edit.
  const stampOf = (rows, since) => { const m = rows.reduce((a, r) => r.Modified && r.Modified > a ? r.Modified : a, since || ''), cap = new Date(Date.now() - 2 * 60000).toISOString(); return m && m < cap ? m : cap; };
  const fullRead = async (k) => {
    const t0 = new Date(Date.now() - 5 * 60000).toISOString(); // clock slack when items carry no Modified
    const rows = await spGet(L[k], OPTIONAL.includes(k));
    sync[k] = { rows: new Map(rows.map(r => [num(r.Id), r])), mark: rows.some(r => r.Modified) ? stampOf(rows) : t0, at: Date.now(), noDelta: sync[k] && sync[k].noDelta };
    return rows;
  };
  const deltaRead = async (k) => {
    const c = sync[k];
    try {
      const rows = await spGet(L[k], OPTIONAL.includes(k), `Modified ge datetime'${c.mark.replace(/\.\d+Z$/, 'Z')}'`);
      rows.forEach(r => c.rows.set(num(r.Id), r));
      c.mark = stampOf(rows, c.mark);
      return [...c.rows.values()];
    } catch (e) {
      if (e.status === 404) throw e;
      // Only a refused filter (a big list with no index) turns quick reads off for good. A network blip, throttling (429/503)
      // or a timeout just reads in full this time and tries the quick way again later.
      const big = /threshold|SPQueryThrottled|-2147024860/i.test(String((e && e.message) || '') + String((e && e.body) || '')), busy = !big && (!e.status || e.status === 429 || e.status >= 500);
      if (!busy) { c.noDelta = true; S.slowLists = (S.slowLists || new Set()).add(L[k]); }
      return fullRead(k);
    }
  };
  const syncLists = async (full) => {
    const keys = Object.keys(L);
    const res = await Promise.all(keys.map(k => {
      const c = sync[k];
      if (full || !c || c.noDelta || !DELTA.includes(k) || S.missingLists.has(L[k]) || Date.now() - c.at > FULL_EVERY) return fullRead(k);
      return deltaRead(k);
    }));
    keys.forEach((k, i) => { S[k] = res[i].slice().sort((a, b) => num(a.Id) - num(b.Id)); });
  };
  // Something was removed (recycled) here: drop it from the cache now. Removals by others show at the next full read.
  const forget = (list, id) => { const k = Object.keys(L).find(x => L[x] === list); if (k && sync[k]) sync[k].rows.delete(num(id)); };
  // Returns the recycle bin item's id, so Undo can restore it (org chart).
  const spRecycle = async (list, id, what) => { const r = await write(`${siteUrl}/_api/web/lists/getByTitle('${list}')/items(${num(id)})/recycle()`, {}, null, what || 'Remove'); forget(list, id); return (r && (r.value || (r.d && r.d.Recycle))) || ''; };

  // Picks up what others saved, every 2 minutes and when the tab comes back.
  // Skipped while a pop-up is open, something is being saved, or anything on the page has been typed in or ticked.
  const edited = () => [...root.querySelectorAll('input, textarea, select')].some(x => x.type === 'checkbox' || x.type === 'radio' ? x.checked !== x.defaultChecked : x.tagName === 'SELECT' ? [...x.options].some(o => o.selected !== o.defaultSelected) && x.selectedIndex > 0 : x.value !== x.defaultValue);
  // Times are typed as 24-hour (0730, 730 or 07:30) and kept as HH:MM.
  const t24 = (v) => { const s = String(v || '').trim(); if (!s) return ''; const m = s.match(/^(\d{1,2}):?(\d{2})$/) || s.match(/^(\d{1,2})$/); if (!m) return ''; const h = num(m[1]), mm = num(m[2] || 0); return h < 24 && mm < 60 ? `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : ''; };
  root.addEventListener('change', (e) => { const x = e.target; if (x && x.dataset && x.dataset.t24) { const v = t24(x.value); if (x.value && !v) toast('Type the time as 24-hour, like 0730 or 1630'); x.value = v; } }, true);
  const bgRefresh = async () => {
    if (!S.me || S.busy || S.bgBusy || S.modal || document.visibilityState === 'hidden' || Date.now() - (S.loadedAt || 0) < 60000) return;
    const el = document.activeElement; if (el && root.contains(el) && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (edited()) return;
    if (S.bgPending) { S.bgPending = false; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
    S.bgBusy = true; try { await loadAll({ bg: true }); } finally { S.bgBusy = false; }
  };
  const loadAll = async (opts = {}) => {
    S.ver = null; // task history is read again after any save
    try {
      if (!S.user || opts.full) {
      const uRes = await fetch(`${siteUrl}/_api/web/currentuser`, { headers: H, credentials: 'same-origin' });
      if (!uRes.ok) throw new Error(`Could not read your SharePoint account (${uRes.status})`);
      S.user = await uRes.json();
      // Admin = can manage the site (site owners). ManageWeb is permission bit 30 (Low word, 0x20000000).
      try { const pr = await fetch(`${siteUrl}/_api/web/effectiveBasePermissions`, { headers: H, credentials: 'same-origin' }); if (pr.ok) { const pj = await pr.json(); const low = num((pj.Low ?? (pj.d && pj.d.EffectiveBasePermissions && pj.d.EffectiveBasePermissions.Low)) || 0); S.admin = (low & 0x20000000) !== 0; } } catch (e) { S.admin = false; }
      await loadAgrp();
      }
      const sig = () => Object.keys(L).map(k => { const v = S[k]; return `${Array.isArray(v) ? v.length : v ? 1 : 0}.${(sync[k] || {}).mark || ''}`; }).join(); // settings is one row after load and a list during it
      const was = opts.bg ? sig() : '';
      await syncLists(opts.full);
      const same = opts.bg && sig() === was;
      S.settings = S.settings[0] || null; S.shared = (S.shared || [])[0] || null;
      // People marked departed stay in the list for history but drop out of the app.
      S.allMembers = S.members; S.members = S.allMembers.filter(m => !m.DepartedOn && !(m.ArrivalDate && String(m.ArrivalDate).slice(0, 10) > todayStr()));
      calMerge(); // appointments from linked calendars (org box)
      const ids = myIds();
      S.me = S.members.find(m => ids.includes(String(m.Email || '').toLowerCase().trim())) || null;
      if (!S.me) { const early = S.allMembers.find(m => !m.DepartedOn && ids.includes(String(m.Email || '').toLowerCase().trim())); if (early) { S.members.push(early); S.me = early; } }
      // Site owners always get in as admins, on the roster or not. An empty roster lets the first person in to set things up.
      // Anyone else not on the roster is stopped here.
      if (!S.me && (S.admin || !S.members.length)) S.me = { Id: 0, Title: myName(), TeamName: 'Work Center', RoleLevel: 'NCOIC', Email: ids[0], _boot: true, _owner: !!S.admin };
      S.realMe = S.me;
      if (S.me && testPerson()) { const who = S.members.find(m => num(m.Id) === testPerson()); if (who) { S.me = who; S.hat = 'all'; } }
      if (!S.me) {
        root.innerHTML = `<div class="e-ban" style="${BAN_GUARD}">UNCLASSIFIED // CUI WHERE MARKED<span class="ban-x">. DO NOT ENTER CLASSIFIED INFORMATION OR PHI</span></div><div class="card" style="margin:24px"><h3>You're not on the Echelon roster yet</h3><div class="muted">Ask your NCOIC or a site owner to add you with this email:</div><div class="row" style="margin:6px 0"><b id="nr-mail">${esc(ids[0] || S.user.Title)}</b><button type="button" class="btn sm" id="nr-copy">Copy email</button></div><div class="muted" style="font-size:13px">Once they add you, reload this page. You will see your own tasks, your team and the calendar.</div></div>`;
        const cp = document.getElementById('nr-copy'); if (cp) cp.onclick = () => { const t = (document.getElementById('nr-mail') || {}).textContent || ''; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { cp.textContent = 'Copied'; }, () => { const r = document.createRange(); r.selectNodeContents(document.getElementById('nr-mail')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); cp.textContent = 'Selected: press Ctrl+C'; }); };
        return;
      }
      if (!S.prefDraft) loadPrefs();
      S.loadedAt = Date.now();
      if (same) return;
      // Someone may have started typing while the lists were loading: keep their work and draw it later.
      if (opts.bg) { const el = document.activeElement; if (S.modal || edited() || (el && root.contains(el) && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) { S.bgPending = true; return; } }
      S.bgPending = false;
      const y = window.scrollY; render(); if (opts.bg) window.scrollTo(0, y);
    } catch (e) {
      if (opts.bg) return;
      root.innerHTML = `<div style="padding:24px;color:#9b1c1c;"><strong>Echelon load error:</strong> ${esc(e.message)}</div>`;
    }
  };

