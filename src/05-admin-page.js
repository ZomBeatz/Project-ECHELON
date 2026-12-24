  /* ===== Admin > Settings: the page around the Admin cards =====
     A side menu of sections, a box to find any setting, and an Overview that says what needs a look, who uses Echelon,
     what is turned on and who changed what. Every section stays in the page and is only hidden, so switching keeps what was typed. */
  const ADM_SECS = [
    ['overview', 'Overview', 'What needs a look, who is using Echelon and what is turned on.'],
    ['people', 'People and access', 'Who can open Echelon, who runs it and who uses it.'],
    ['features', 'Features', 'Things you can turn on, and the site-wide lists and numbers behind them.'],
    ['ai', 'Ask AI', 'Which GenAI people may use, and how their questions get there.'],
    ['links', 'Links and tools', 'Other systems Echelon links to, test mode and SharePoint pages.'],
    ['updates', 'Updates', 'New versions, the list checker and the full guide.'],
    ['data', 'Backup and data', 'Save a copy, move old records out and see how full the lists are.']
  ];
  // Other words people type for each card. The card's title and text are searched too.
  const ADM_KW = {
    'who-card': 'cannot get in locked out no access denied login sign in person check troubleshoot view as',
    'acc-card': 'permissions access group locked out fix hide lists sharepoint security leads ignore', 'adm-card': 'administrator owner group rights who runs',
    'use-card': 'usage adoption rollout last seen active never opened emails welcome', 'ros-card': 'roster email duplicate no lead departed deros separation team', 'rank-card': 'promotion rank address book gal',
    'ckadm-card': 'busy too much test feature weekly turn on', 'atadm-card': 'email outlook to do planner graph copilot ai import test feature', 'accreg-card': 'sipr nipr jwics token rename merge duplicate', 'cap-card': 'points effort load percent workload', 'feat-card': 'turn off hide areas groups accountability war board',
    'aiadm-card': 'genai url address chatgpt model', 'airelay-card': 'genai.mil power automate flow key credits roster files', 'recall-link': 'phone numbers address roster recall', 'snow-card': 'servicenow inc ritm ticket',
    'fb-card': 'suggestion form mailbox link', 'test-card': 'view as role person delete', 'links-card': 'recycle bin restore site contents permissions appregistry', 'upd-card': 'version install new download address network blocked', 'guide-card': 'help how to manual',
    'lists-card': 'missing columns list checker schema add', 'bk-card': 'export download json csv excel save copy restore load import backup file new site', 'rm-card': 'remove uninstall delete stop using echelon change my mind everything', 'arch': 'archive delete clean up slow recycle old', 'size-card': 'slow 5000 limit threshold items count full'
  };
  const admDate = (v) => /^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : '';
  const admNames = (l, n = 6) => l.slice(0, n).map(m => `<button type="button" class="lnk" data-act="person" data-id="${m.Id}">${esc(m.Title)}</button>`).join(', ') + (l.length > n ? ` and ${l.length - n} more` : '');
  const nOf = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many || one + 's'}`;
  const onChip = (on, a = 'On', b = 'Off') => on ? `<span class="chip t-grn">${a}</span>` : `<span class="chip">${b}</span>`;

  /* ----- Change log: who changed which site setting. Kept in Ech_Settings.Config, newest first, without the values. ----- */
  const ADM_LOG_MAX = 60;
  const ADM_WORD = { feedback: 'feedback link', snow: 'ServiceNow address', recallUrl: 'recall roster link', aiUrl: 'Ask AI address', updBase: 'update address' };
  const ADM_SWITCH = { aiRelay: 'the GenAI.mil relay', aiRoster: 'roster files through GenAI.mil', checkin: 'the workload check-in' };
  const admSay = (cur, p) => { const out = [], who = (e) => ((S.allMembers || []).find(m => lc(m.Email) === e) || {}).Title || e;
    Object.keys(p).forEach(k => { const a = cur[k], b = p[k]; if (JSON.stringify(a) === JSON.stringify(b)) return;
      if (ADM_WORD[k]) { if (a || b) out.push(`${!b ? 'Removed' : a ? 'Changed' : 'Set'} the ${ADM_WORD[k]}`); }
      else if (ADM_SWITCH[k]) { if (!!a !== !!b) out.push(`Turned ${b ? 'on' : 'off'} ${ADM_SWITCH[k]}`); }
      else if (k === 'aiCap') out.push(`Set Ask AI to ${num(b)} questions per person`);
      else if (k === 'admins') { const x = a || [], y = b || []; y.filter(e => !x.includes(e)).forEach(e => out.push(`Made ${who(e)} an Echelon admin`)); x.filter(e => !y.includes(e)).forEach(e => out.push(`Took ${who(e)} off the Echelon admins`)); }
      else if (k === 'accIgnore') out.push((b || []).length > (a || []).length ? 'Ignored an access problem' : 'Went back to checking an ignored access problem');
      else if (k === 'accReg') out.push('Changed the account types'); });
    return out; };
  // Called by saveOrgCfg with the settings as they are right now, so two admins saving together both stay in the log.
  const admLogged = (cur, p, note) => { const l = (note ? [note] : []).concat(admSay(cur, p)); if (!l.length) return p;
    const by = S.realMe && num(S.realMe.Id) ? S.realMe.Title : myName(), at = new Date().toISOString();
    return Object.assign({}, p, { log: l.map(t => ({ at, by, t: String(t).slice(0, 160) })).concat(Array.isArray(cur.log) ? cur.log : []).slice(0, ADM_LOG_MAX) }); };
  // Something done outside the settings themselves (a fix, an update, an archive). Never gets in the way of the thing it records.
  const admLog = async (t, patch) => { if (!orgCfgOk()) return; try { await saveOrgCfg(patch || {}, t); } catch (e) {} };

  /* ----- Checks ----- */
  const admRoster = () => { const ppl = S.members, ids = new Set(S.units.map(u => num(u.Id))), by = new Map(), today = todayStr();
    ppl.forEach(m => { const e = lc(m.Email); if (/@/.test(e)) by.set(e, (by.get(e) || []).concat([m])); });
    const past = (m) => ['SepDate', 'DEROS'].some(k => { const d = admDate(m[k]); return d && d < today; });
    return { noMail: ppl.filter(m => !/@/.test(m.Email || '')).sort(byRank), dup: [...by.values()].filter(l => l.length > 1).flat(), noTeam: ppl.filter(m => !ids.has(num(m.UnitId))).sort(byRank), past: ppl.filter(past).sort(byRank),
      noLead: S.units.filter(u => ppl.some(m => num(m.UnitId) === num(u.Id)) && !leadSeats(u.Id).some(p => holderOf(p.Id))) }; };
  const admUse = () => { const ppl = S.members, seen = hasCol(S.allMembers, 'LastSeen'), d7 = ago(7), d30 = ago(30), at = (m) => admDate(m.LastSeen);
    return { seen, n: ppl.length, week: ppl.filter(m => at(m) >= d7), month: ppl.filter(m => at(m) >= d30), older: ppl.filter(m => at(m) && at(m) < d30).sort(byRank), never: ppl.filter(m => !at(m)).sort(byRank) }; };
  const admSizes = () => Object.keys(L).map(k => ({ t: L[k], n: ['settings', 'shared'].includes(k) ? 1 : Array.isArray(S[k === 'members' ? 'allMembers' : k]) ? S[k === 'members' ? 'allMembers' : k].length : 0 })).filter(x => !S.missingLists.has(x.t) && x.n > 1).sort((a, b) => b.n - a.n);
  const BACKUP_DAYS = 30;
  /* Everything the Overview looks at. lvl: bad (fix it), warn (take a look), ok, info (not checked). go is the card that deals with it. */
  const admHealth = () => { const out = [], add = (sec, lvl, t, d, go, btn, o) => out.push(Object.assign({ sec, lvl, t, d, go, btn }, o || {}));
    const raw = S.acc, r = accEff(raw), n = accIssues();
    if (!r || r.loading) add('people', 'info', 'Access', 'Checking who can open Echelon...', 'acc-card', '');
    else if (r.err) add('people', 'info', 'Access could not be checked', r.err, 'acc-card', 'Look');
    else if (!r.group) add('people', 'bad', 'Access is not set up', 'Only site owners can open Echelon until you set it up.', 'acc-card', 'Set up access', { first: 1 });
    else { const block = [r.page && !r.page.ok ? 'the page is not open to them' : '', !r.appRead ? 'the app code cannot load' : ''].filter(Boolean);
      if (n) add('people', 'bad', nOf(n, 'access problem'), [block.length ? `People cannot open Echelon: ${block.join(' and ')}.` : '', r.missing.length ? `${nOf(r.missing.length, 'person', 'people')} on the roster cannot get in.` : '', r.noEdit.length ? `The group cannot save in ${nOf(r.noEdit.length, 'list')}.` : '', (r.loose || []).length ? `Others can change ${nOf(r.loose.length, 'thing')}.` : '', r.siteOpen ? 'The rest of the site is open to the group.' : ''].filter(Boolean).join(' ') || 'Open it to see what is wrong.', 'acc-card', 'See and fix');
      else add('people', 'ok', 'Everyone on the roster can open Echelon', '', 'acc-card');
      if ((r.seen || []).length) add('people', 'warn', `Others can read ${nOf(r.seen.length, 'Echelon list')}`, 'People on the site who are not in Echelon can read names and tasks there.', 'acc-card', 'Hide the lists'); }
    const adm = S.agrp && S.agrp.exists ? (S.agrp.hidden ? 2 : S.agrp.users.length) : adminsLive().length;
    if (!adm) add('people', 'warn', 'No Echelon admins picked', 'Every site owner sees the Admin tab until you pick who should.', 'adm-card', 'Pick admins', { first: 1 });
    else if (adm === 1) add('people', 'warn', 'Only one Echelon admin', 'Add a second person, so someone can run Echelon when the first is away.', 'adm-card', 'Add one');
    else add('people', 'ok', 'At least two Echelon admins', '', 'adm-card');
    const q = admRoster(), ros = [[q.noMail.length, 'with no email, so they cannot sign in'], [q.dup.length, 'sharing an email with someone else'], [q.noTeam.length, 'on no team'], [q.past.length, 'past their DEROS or separation date']].filter(x => x[0]);
    if (ros.length || q.noLead.length) add('people', 'warn', 'The roster needs a look', ros.map(([c, t]) => `${nOf(c, 'person', 'people')} ${t}`).concat(q.noLead.length ? [`${nOf(q.noLead.length, 'team')} with people but no lead`] : []).join(', ') + '.', 'ros-card', 'See who');
    else if (S.members.length) add('people', 'ok', 'The roster is complete', '', 'ros-card');
    const miss = adminChecks(), gone = Object.values(L).filter(t => S.missingLists.has(t));
    if (miss.length || gone.length) add('updates', miss.length ? 'bad' : 'warn', [gone.length ? nOf(gone.length, 'list') : '', miss.length ? nOf(miss.length, 'column') : ''].filter(Boolean).join(' and ') + ' missing', 'The parts of Echelon that use them stay hidden or do not save. The list checker adds them.', 'lists-card', 'See which');
    else add('updates', 'ok', 'All lists and columns are there', '', 'lists-card');
    const u = S.upd || {};
    if (u.j && verNewer(u.j.version, ECH_VERSION)) add('updates', 'warn', `Echelon ${u.j.version} is out`, `This site runs ${ECH_VERSION}.`, 'upd-card', 'See what changed');
    else if (u.j) add('updates', 'ok', `Newest version, ${ECH_VERSION}`, '', 'upd-card'); else add('updates', 'info', 'Updates not checked', '', 'upd-card');
    const bk = orgCfg().backup, bd = bk && admDate(bk.on), age = bd ? -daysTo(bd) : null;
    if (age === null || age > BACKUP_DAYS) add('data', 'warn', age === null ? 'No backup on record' : `Last backup was ${age} days ago`, 'Download a copy of every list and keep it on DAF365.', 'bk-card', 'Back up');
    else add('data', 'ok', `Backed up ${age ? nOf(age, 'day') + ' ago' : 'today'}`, '', 'bk-card');
    const big = admSizes().filter(x => x.n > 4000), slow = [...(S.slowLists || [])];
    if (big.length || slow.length) add('data', 'warn', slow.length ? `${nOf(slow.length, 'list')} ${slow.length === 1 ? 'loads' : 'load'} slowly` : `${nOf(big.length, 'list')} getting full`, `${[...new Set(slow.concat(big.map(x => x.t)))].slice(0, 3).join(', ')}. SharePoint slows down past 5,000 items in a list.`, slow.length ? 'arch' : 'size-card', 'Take a look');
    else add('data', 'ok', 'Lists are a good size', '', 'size-card');
    const last = aiLatest(); if (aiRelay() && last && last.KeyWarning) add('ai', 'warn', 'The GenAI.mil key needs a look', last.KeyWarning, 'airelay-card', 'See it');
    if (orgCfg().aiRelay && !aiRelayHas()) add('ai', 'warn', 'The GenAI.mil relay is on but its list is missing', `Add ${L.aireq} with the list checker.`, 'airelay-card', 'See it');
    const fb = fbNew(); if (fb) add('overview', 'warn', nOf(fb, 'suggestion') + ' to read', 'Sent by people using Echelon.', '', 'Read them', { nav: 'feedback' });
    return out; };
  const admTodo = (h) => h.filter(x => x.lvl === 'bad' || x.lvl === 'warn');

  /* ----- Overview ----- */
  const admGoBtn = (x, cls = 'btn sm') => !x.btn ? '' : x.nav ? `<button type="button" class="${cls}" data-nav="${x.nav}">${esc(x.btn)}</button>` : `<button type="button" class="${cls}" data-admgo="${x.go}">${esc(x.btn)}</button>`;
  const admHealthCard = (setup) => { const h = admHealth().filter(x => !(setup && x.first)), todo = admTodo(h).sort((a, b) => (b.lvl === 'bad') - (a.lvl === 'bad')), ok = h.filter(x => x.lvl === 'ok'), info = h.filter(x => x.lvl === 'info');
    return `<div class="card" id="health-card"><div class="ch"><h3>${todo.length ? `${nOf(todo.length, setup ? 'other thing' : 'thing')} ${todo.length === 1 ? 'needs' : 'need'} a look` : 'Nothing needs you right now'}</h3><button type="button" class="btn sm" id="adm-recheck">Check again</button></div>
      ${todo.length ? `<div class="adm-l">${todo.map(x => `<div class="adm-r ${x.lvl}"><span class="chip ${x.lvl === 'bad' ? 't-red' : 't-amb'}">${x.lvl === 'bad' ? 'Fix' : 'Look'}</span><div class="grow"><b>${esc(x.t)}</b><div class="muted">${esc(x.d)}</div></div>${admGoBtn(x)}</div>`).join('')}</div>` : ''}
      ${info.length ? `<div class="muted">${info.map(x => x.go === 'upd-card' ? 'Echelon only looks for a new version when you ask. <button type="button" class="lnk" data-admgo="upd-card">Go to Updates</button>' : `${esc(x.t)}: ${esc(x.d)}`).join(' ')}</div>` : ''}
      ${ok.length ? `<details class="adm-ok"${todo.length ? '' : ' open'}><summary>${nOf(ok.length, 'check')} fine</summary><ul>${ok.map(x => `<li>${esc(x.t)}</li>`).join('')}</ul></details>` : ''}</div>`; };
  const admTiles = () => { const u = admUse(), t = (n, l, go) => `<button type="button" class="otile" data-admgo="${go}"><b>${n}</b><span>${l}</span></button>`, p = (l) => u.n ? Math.round(100 * l.length / u.n) + '%' : '-';
    return `<div class="ostrip" id="adm-tiles">${t(u.n.toLocaleString(), 'People on the roster', 'ros-card')}${u.seen ? t(p(u.week), 'Opened it this week', 'use-card') + t(p(u.month), 'In the last 30 days', 'use-card') + t(u.never.length.toLocaleString(), 'Never opened it', 'use-card') : ''}${t(S.tasks.filter(x => isOpen(x.Status)).length.toLocaleString(), 'Open tasks', 'size-card')}</div>`; };
  const admAreasOff = () => FEATS.map(([k, l]) => [l.replace(/ \(.*/, ''), S.units.filter(u => (unitCfg(u.Id).featOff || []).includes(k))]).filter(x => x[1].length);
  const admOnCard = () => { const c = orgCfg(), g = S.acc && S.acc.group, off = admAreasOff();
    const rows = [['Workload check-in', !!c.checkin, 'ckadm-card', 'Weekly Good, Busy or Too much'], ['Ask AI through GenAI.mil', aiRelay(), 'airelay-card', aiRelay() ? `${aiCap()} questions a day each` : 'Off, so each person uses their own link'], ['Roster files through GenAI.mil', aiRelay() && !!c.aiRoster, 'airelay-card', 'Test feature'],
      ['One Ask AI address for everyone', !!c.aiUrl, 'aiadm-card', c.aiUrl && aiRelay() ? 'Set, not used while the relay is on' : ''], ['ServiceNow ticket links', !!snowUrl(), 'snow-card', ''], ['Official recall roster link', !!c.recallUrl, 'recall-link', ''], ['Feedback link', !!fbUrl(), 'fb-card', '']]
      .concat(g ? [['Leads can give access', !!g.AllowMembersEditMembership, 'acc-card', '']] : []);
    return `<div class="card" id="on-card"><h3>What is turned on</h3><table class="adm-on"><tbody>${rows.map(([t, on, go, d]) => `<tr><td><b>${t}</b>${d ? ` <span class="muted">${esc(d)}</span>` : ''}</td><td>${onChip(on)}</td><td><button type="button" class="lnk" data-admgo="${go}" aria-label="Change ${esc(t)}">Change</button></td></tr>`).join('')}
      ${off.length ? `<tr><td><b>Areas teams turned off</b> <span class="muted">${off.map(([l, u]) => `${esc(l)} (${nOf(u.length, 'team')})`).join(', ')}</span></td><td><span class="chip t-amb">Hidden</span></td><td><button type="button" class="lnk" data-admgo="feat-card">See teams</button></td></tr>` : ''}</tbody></table></div>`; };
  const admWhen = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${fmtDay(localISO(d))}, ${pad(d.getHours())}${pad(d.getMinutes())}`; };
  const admLogCard = () => { const l = (Array.isArray(orgCfg().log) ? orgCfg().log : []).filter(x => x && x.t), li = (x) => `<li><span class="grow">${esc(x.t)}</span><span class="muted">${esc(x.by || '')}, ${esc(admWhen(x.at))}</span></li>`;
    return `<div class="card" id="log-card"><h3>Recent changes</h3>${l.length ? `<ul class="adm-log">${l.slice(0, 6).map(li).join('')}</ul>${l.length > 6 ? `<details><summary>Show ${l.length - 6} older</summary><ul class="adm-log">${l.slice(6).map(li).join('')}</ul></details>` : ''}` : '<div class="muted">Nothing yet. Changes admins make to these settings show up here, with who and when.</div>'}</div>`; };

  /* ----- People and access: one person, usage, the roster ----- */
  const admWelcome = () => `Echelon is where our tasks, calendar and team information are kept.\n\nOpen it here: ${location.origin}${location.pathname}${location.search}\n\nSign in with your normal account. You start on My dashboard, which shows what you have to do. Press ? at the top for help.`;
  const admWho = () => { const m = S.allMembers.find(x => num(x.Id) === num(S.admWho)); if (!m) return '';
    const raw = S.acc, r = accEff(raw), ready = !!r && !r.loading && !r.err, e = lc(m.Email), out = !!m.DepartedOn, same = S.members.filter(x => num(x.Id) !== num(m.Id) && e && lc(x.Email) === e);
    const missing = ready && r.group && raw.missing.some(x => lc(x.Email) === e), broken = ready && r.group && ((r.page && !r.page.ok) || !r.appRead);
    const u = S.units.find(x => num(x.Id) === num(m.UnitId)), led = leadUnitsOf(m, 'all').map(id => (S.units.find(x => num(x.Id) === num(id)) || {}).Title).filter(Boolean);
    const isA = S.agrp && S.agrp.exists ? !S.agrp.hidden && S.agrp.users.some(x => lc(x.Email) === e || lc(x.LoginName).endsWith('|' + e)) : adminsLive().includes(e), hid = S.agrp && S.agrp.exists && S.agrp.hidden;
    const v = out ? ['bad', `${m.Title} left on ${fmtDay(m.DepartedOn)}, so Echelon does not let them in.`] : !/@/.test(e) ? ['bad', `${m.Title} has no email on the roster, so Echelon cannot tell who they are when they sign in.`]
      : !ready ? ['info', 'Still checking access. This fills in when the check is done.'] : !r.group ? ['bad', `Access is not set up yet, so only site owners can open Echelon.`] : broken ? ['bad', 'Echelon itself is not open to the group yet. Use Fix access below first; it affects everyone.']
      : missing ? ['bad', `${m.Title} is on the roster but not in the ${ACCESS_GROUP} group.`] : same.length ? ['warn', `${m.Title} can get in, but shares an email with ${same.map(x => x.Title).join(', ')}, so Echelon may open as the wrong person.`] : ['ok', `${m.Title} can open Echelon.`];
    const row = (k, x) => `<tr><td>${k}</td><td>${x}</td></tr>`;
    return `<div class="adm-r ${v[0]}"><span class="chip ${{ bad: 't-red', warn: 't-amb', ok: 't-grn' }[v[0]] || ''}">${{ bad: 'Cannot get in', warn: 'Look', ok: 'Can get in' }[v[0]] || 'Checking'}</span><div class="grow">${esc(v[1])}</div>${missing && !out ? '<button type="button" class="btn sm pri" id="who-give">Give access</button>' : ''}</div>
      <table class="acc-t"><tbody>${row('Signs in as', m.Email ? esc(m.Email) : '<span class="muted">No email</span>')}${row('Team', esc((u && u.Title) || 'None'))}${row('Leads', led.length ? esc(led.slice(0, 4).join(', ')) + (led.length > 4 ? ` and ${led.length - 4} more` : '') : '<span class="muted">Nobody, so they see the everyday pages</span>')}
        ${row('Echelon admin', hid ? '<span class="muted">The group hides who is in it</span>' : isA ? 'Yes' : 'No')}${row('Last opened Echelon', admDate(m.LastSeen) ? esc(fmtDay(m.LastSeen)) : '<span class="muted">Never</span>')}</tbody></table>
      <div class="row"><button type="button" class="btn sm" data-act="person" data-id="${m.Id}">Edit person</button>${S.admin && !out && num(m.Id) !== num(S.realMe && S.realMe.Id) ? `<button type="button" class="btn sm" id="who-view" title="Turns test mode on and shows Echelon the way they see it">See Echelon as them</button>` : ''}<button type="button" class="btn sm" data-admcopy="welcome">Copy a welcome message</button></div>`; };
  const whoCard = () => { const l = S.allMembers.filter(m => !m._boot && m.Title).slice().sort((a, b) => !!a.DepartedOn - !!b.DepartedOn || byLast(a, b));
    return `<div class="card" id="who-card"><h3>Check one person</h3><div class="muted">For "I can't get in" or "I don't see my team". Pick someone to see whether they can open Echelon and what they are set up as.</div>
      <div class="row"><select id="who-pick" class="sel" style="flex:1;min-width:220px;max-width:420px" aria-label="Person to check"><option value="">Pick a person...</option>${l.map(m => `<option value="${m.Id}" ${num(S.admWho) === num(m.Id) ? 'selected' : ''}>${esc(m.Title)}${m.DepartedOn ? ' (left)' : m.TeamName ? `, ${esc(m.TeamName)}` : ''}</option>`).join('')}</select></div>
      <div id="who-out" aria-live="polite">${admWho()}</div></div>`; };
  const useCard = () => { const u = admUse(); if (!u.seen) return `<div class="card" id="use-card"><h3>Who is using Echelon</h3><div class="muted">Add the LastSeen column with the list checker to count this.</div></div>`;
    const wk = new Set(u.week.map(m => num(m.Id))), roots = S.units.filter(x => !num(x.ParentUnitId) || !S.units.some(y => num(y.Id) === num(x.ParentUnitId))), tops = roots.length === 1 ? kidUnits(roots[0].Id) : roots;
    const rows = tops.map(x => { const ids = new Set(subtreeIds(x.Id)), p = S.members.filter(m => ids.has(num(m.UnitId))); return { t: x.Title, n: p.length, w: p.filter(m => wk.has(num(m.Id))).length }; }).filter(x => x.n).sort((a, b) => a.w / a.n - b.w / b.n);
    const quiet = u.never.concat(u.older), mails = quiet.filter(m => /@/.test(m.Email || '')).length;
    return `<div class="card" id="use-card"><h3>Who is using Echelon</h3><div class="muted">${u.week.length} of ${nOf(u.n, 'person', 'people')} opened it in the last 7 days, ${u.month.length} in the last 30. Echelon only keeps the day each person last opened it.</div>
      ${rows.length > 1 ? `<div class="adm-bars" role="list" aria-label="Opened Echelon this week, by team">${rows.map(x => { const pc = Math.round(100 * x.w / x.n); return `<div role="listitem"><span>${esc(x.t)}</span><span class="adm-bar" aria-hidden="true"><i style="width:${pc}%"></i></span><span class="muted">${x.w} of ${x.n} this week</span></div>`; }).join('')}</div>` : ''}
      ${quiet.length ? `<details><summary>${u.never.length ? `${nOf(u.never.length, 'person has', 'people have')} never opened it` : ''}${u.never.length && u.older.length ? ', ' : ''}${u.older.length ? `${nOf(u.older.length, 'person', 'people')} not in 30 days` : ''}</summary>
        ${u.never.length ? `<div><b>Never</b>: ${admNames(u.never, 40)}</div>` : ''}${u.older.length ? `<div><b>Not in 30 days</b>: ${admNames(u.older, 40)}</div>` : ''}</details>
        <div class="row"><button type="button" class="btn sm" data-admcopy="quiet" ${mails ? '' : 'disabled'}>Copy their emails (${mails})</button><button type="button" class="btn sm" data-admcopy="welcome">Copy a welcome message</button></div>` : '<div class="muted">Everyone on the roster has opened it in the last 30 days.</div>'}</div>`; };
  const rosCard = () => { const q = admRoster(), row = (t, l, why) => l.length ? `<tr><td><b>${t}</b><div class="muted">${why}</div></td><td>${admNames(l, 12)}</td></tr>` : '', any = q.noMail.length || q.dup.length || q.noTeam.length || q.past.length || q.noLead.length;
    return `<div class="card" id="ros-card"><div class="ch"><h3>Roster check</h3><button type="button" class="btn sm" data-nav="org">Open the org chart</button></div>
      ${any ? `<table class="acc-t"><tbody>${row(`No email (${q.noMail.length})`, q.noMail, 'They cannot sign in until they have one.')}${row(`Same email (${q.dup.length})`, q.dup, 'Echelon opens as only one of them.')}${row(`No team (${q.noTeam.length})`, q.noTeam, 'No lead sees them.')}${row(`Past their date (${q.past.length})`, q.past, 'Their DEROS or separation date has passed. Mark them departed or fix the date.')}
        ${q.noLead.length ? `<tr><td><b>Teams with no lead (${q.noLead.length})</b><div class="muted">Nobody hands out work or takes roll there.</div></td><td>${q.noLead.slice(0, 12).map(x => esc(x.Title)).join(', ')}${q.noLead.length > 12 ? ` and ${q.noLead.length - 12} more` : ''}</td></tr>` : ''}</tbody></table>`
        : '<div class="muted">Everyone has an email and a team, every team with people has a lead, and nobody is past their DEROS or separation date.</div>'}</div>`; };
  const featCard = () => { const off = admAreasOff();
    return `<div class="card" id="feat-card"><h3>Areas teams turned off</h3><div class="muted">Leads can hide parts of Echelon for their team and the teams under it, in Team settings > Areas. You still see everything while admin tools are on, so look here when someone cannot find a page.</div>
      ${off.length ? `<table class="acc-t"><tbody>${off.map(([l, us]) => `<tr><td><b>${esc(l)}</b></td><td>${us.map(u => `<button type="button" class="lnk" data-act="tset" data-id="${u.Id}">${esc(u.Title)}</button>`).join(', ')}</td></tr>`).join('')}</tbody></table>` : '<div class="muted"><b>Nothing is turned off.</b></div>'}</div>`; };

  /* ----- Backup and data: how full the lists are ----- */
  const sizeCard = () => { const l = admSizes(), row = (x) => `<div role="listitem"><span>${esc(x.t)}</span><span class="adm-bar ${x.n > 5000 ? 'over' : x.n > 4000 ? 'near' : ''}" aria-hidden="true"><i style="width:${Math.max(1, Math.min(100, Math.round(x.n / 50)))}%"></i></span><span class="muted">${x.n.toLocaleString()}</span></div>`;
    return `<div class="card" id="size-card"><h3>How full the lists are</h3><div class="muted">A full bar is 5,000 items, where SharePoint starts to slow down. Old records above brings the big ones back down.</div>
      <div class="adm-bars" role="list">${l.slice(0, 6).map(row).join('')}</div>${l.length > 6 ? `<details><summary>Show the other ${l.length - 6}</summary><div class="adm-bars" role="list">${l.slice(6).map(row).join('')}</div></details>` : ''}</div>`; };

  /* ----- The page ----- */
  const admCounts = () => { const c = {}; admTodo(admHealth()).forEach(x => { c[x.sec] = (c[x.sec] || 0) + 1; }); delete c.overview; return c; };
  const admOverHtml = () => { const miss = adminChecks(), set = setupCard(miss), open = /<details[^>]* open/.test(set); return `${open ? set : ''}${admHealthCard(open)}${admTiles()}<div class="adm-2">${admOnCard()}${admLogCard()}</div>${open ? '' : set}`; };
  const admNavHtml = () => { const c = admCounts(), cur = S.admSec || 'overview'; return ADM_SECS.map(([k, t]) => `<button type="button" data-admsec="${k}" ${cur === k ? 'aria-current="true"' : ''}>${t}${c[k] ? `<span class="adm-n" title="${nOf(c[k], 'thing')} to look at">${c[k]}</span>` : ''}</button>`).join('') + `<button type="button" class="adm-all" data-admsec="all" ${cur === 'all' ? 'aria-current="true"' : ''}>All settings</button>`; };
  const renderAdmin = () => {
    const site = siteUrl, miss = adminChecks(), gone = Object.values(L).filter(t => S.missingLists.has(t));
    if (!S.acc) { S.acc = { loading: true }; setTimeout(accRun, 0); }
    const body = {
      overview: () => `<div class="stk" id="adm-over">${admOverHtml()}</div>`,
      people: () => whoCard() + accCard() + adminsCard() + useCard() + rosCard() + rankCard(),
      features: () => ckAdmCard() + atAdmCard() + accRegCard() + capCard() + featCard(),
      ai: () => aiAdmCard() + aiRelayCard(),
      links: () => `<div class="adm-2">${recallCard()}${snowCard()}${fbLinkCard()}
        ${S.admin ? `<div class="card" id="test-card"><div class="ch"><h3>Test mode</h3>${onChip(ui.test)}</div><div class="muted">Only for you, in this browser. View Echelon as a role or a person, edit or remove any task, and delete people. What you save still goes to the real lists.</div>
          <div><button type="button" class="btn ${ui.test ? 'pri' : ''}" id="ad-test">${ui.test ? 'Turn test mode off' : 'Turn test mode on'}</button></div></div>` : ''}
        <div class="card" id="links-card"><h3>SharePoint shortcuts</h3><div class="stk" style="gap:6px">
            <a href="${esc(site)}/_layouts/15/viewlsts.aspx" target="_blank" rel="noopener">Site contents (all lists)</a>
            <a href="${esc(site)}/_layouts/15/user.aspx" target="_blank" rel="noopener">Site permissions and groups</a>
            <a href="${esc(site)}/_layouts/15/RecycleBin.aspx" target="_blank" rel="noopener">Recycle bin (restore deleted items)</a>
            <a href="${esc(site)}/Lists/AppRegistry" target="_blank" rel="noopener">AppRegistry (where the app code is pasted)</a>
            <a href="${esc(appUrl(''))}">List every AppRegistry item</a></div></div></div>`,
      updates: () => `${updCard()}<div class="card" id="lists-card"><h3>Lists and columns</h3>
          ${miss.length || gone.length ? `<div class="focus" style="font-size:13px"><span>${gone.length ? `Missing lists: ${gone.map(esc).join(', ')}. ` : ''}${miss.length ? `Missing columns: ${miss.map(esc).join(', ')}. ` : ''}Open the list checker and press Add what's missing.</span></div>` : '<div class="muted">Everything this version needs looks present. Run the checker after a new version.</div>'}
          <div class="row"><a class="btn pri" href="${esc(appUrl('Echelon-Lists'))}" id="ad-lists">Open the list checker</a><span class="muted">Adds missing lists and columns. Never deletes anything.</span></div></div>${guideCard()}${FEEDBACK_ON ? usageCard() : ''}`,
      data: () => { const bk = orgCfg().backup, on = bk && admDate(bk.on); return `<div class="card" id="bk-card"><div class="ch"><h3>Backup</h3>${on ? `<span class="chip ${-daysTo(on) > BACKUP_DAYS ? 't-amb' : 't-grn'}">Last one ${esc(fmtDay(on))}</span>` : '<span class="chip t-amb">None on record</span>'}</div>
          <div class="muted">Every Echelon list as one JSON file, or tasks as a CSV for Excel. The file can hold CUI: keep it on DAF365 (your OneDrive or this site), not on a personal device.${on && bk.by ? ` The last one was downloaded by ${esc(bk.by)}.` : ''}</div>
          <div class="row"><button type="button" id="bk-json" class="btn pri">Download backup (JSON)</button><button type="button" id="bk-csv" class="btn">Download tasks (CSV)</button></div>
          <div class="row" style="margin-top:6px"><label class="btn" for="rs-file">Restore from a backup</label><input type="file" id="rs-file" accept=".json,application/json" hidden /><span class="muted" style="font-size:12px">Loads a backup file into empty lists, for example on a new site or for a new unit. Lists that already have items are left alone.</span></div></div>${archCard()}${sizeCard()}${rmCard()}`; }
    };
    return `<div class="adm" id="adm">
      <aside class="adm-side"><input id="adm-q" class="inp" type="search" placeholder="Find a setting" value="${esc(S.admQ || '')}" aria-label="Find a setting" autocomplete="off" />
        <select id="adm-sel" class="sel" aria-label="Settings section">${ADM_SECS.concat([['all', 'All settings']]).map(([k, t]) => `<option value="${k}" ${(S.admSec || 'overview') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <nav class="adm-nav" id="adm-nav" aria-label="Settings sections">${admNavHtml()}</nav></aside>
      <div class="adm-main"><div class="muted" id="adm-found" role="status" hidden></div>${ADM_SECS.map(([k, t, d]) => `<section class="adm-sec" data-sec="${k}" aria-label="${t}"><div><h2>${t}</h2><div class="muted">${d}</div></div>${body[k]()}</section>`).join('')}</div></div>`;
  };
  // Shows the open section, or the cards that match what was typed. Nothing is redrawn, so boxes keep what is in them.
  const admPaint = () => { const page = $('adm'); if (!page) return; const cur = S.admSec || 'overview', w = String(S.admQ || '').toLowerCase().split(/\s+/).filter(Boolean), secs = [...page.querySelectorAll('.adm-sec')];
    page.querySelectorAll('[data-admsec]').forEach(b => { if (b.dataset.admsec === cur && !w.length) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    const sel = $('adm-sel'), fd = $('adm-found'); if (sel) sel.value = cur;
    if (!w.length) { secs.forEach(s => { s.hidden = cur !== 'all' && s.dataset.sec !== cur; s.querySelectorAll('.card').forEach(c => { c.hidden = false; }); }); fd.hidden = true; return; }
    const cards = secs.filter(s => s.dataset.sec !== 'overview').flatMap(s => [...s.querySelectorAll('.card')]), all = (t) => w.every(x => t.includes(x));
    const head = (c) => `${(c.querySelector('h3') || {}).textContent || ''} ${ADM_KW[c.id] || ''}`.toLowerCase(), text = (c) => [...c.querySelectorAll('.muted, button, label, summary, a')].map(x => x.textContent).join(' ').toLowerCase();
    let hit = new Set(cards.filter(c => all(head(c)))); if (!hit.size) hit = new Set(cards.filter(c => all(head(c) + ' ' + text(c))));
    cards.forEach(c => { c.hidden = !hit.has(c); }); secs.forEach(s => { s.hidden = ![...s.querySelectorAll('.card')].some(c => hit.has(c)); });
    fd.hidden = false; fd.textContent = hit.size ? `${nOf(hit.size, 'setting')} found` : 'No setting matches. Try another word, or open All settings.'; };
  // Opens the section a card is in and goes to the card.
  const admGo = (id) => { const el = $(id), sec = el && el.closest('.adm-sec'); if (!sec) return false; S.admQ = ''; if ($('adm-q')) $('adm-q').value = ''; if (S.admSec !== 'all' || sec.dataset.sec === 'overview') S.admSec = sec.dataset.sec; admPaint();
    if (el.tagName === 'DETAILS') el.open = true; el.style.scrollMarginTop = `${((root.querySelector('.e-head') || {}).offsetHeight || 0) + 14}px`; el.scrollIntoView({ block: 'start' }); const f = el.querySelector('button:not([disabled]), a, input, select'); if (f) f.focus({ preventScroll: true });
    el.classList.add('adm-hi'); setTimeout(() => el.classList.remove('adm-hi'), 1600); return true; };
  const admWireGo = (box) => { box.querySelectorAll('[data-admgo]').forEach(b => b.onclick = () => admGo(b.dataset.admgo)); };
  // After the access check: only the parts that show its result are redrawn.
  const admRefresh = () => { const o = $('adm-over'), n = $('adm-nav'), w = $('who-out'); if (o) { o.innerHTML = admOverHtml(); admWireOver(o); } if (n) { n.innerHTML = admNavHtml(); admWireNav(n); } if (w) { w.innerHTML = admWho(); admWireWho(w); } admPaint(); };
  const admOpen = (k) => { S.admSec = k; S.admQ = ''; if ($('adm-q')) $('adm-q').value = ''; admPaint(); const h = root.querySelector('.e-head'), p = $('adm'); if (p && p.getBoundingClientRect().top < (h ? h.offsetHeight : 0)) { p.style.scrollMarginTop = `${(h ? h.offsetHeight : 0) + 14}px`; p.scrollIntoView({ block: 'start' }); } };
  const admWireNav = (box) => box.querySelectorAll('[data-admsec]').forEach(b => b.onclick = () => admOpen(b.dataset.admsec));
  const admWireOver = (box) => { admWireGo(box); box.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { S.view = b.dataset.nav; S.modal = null; render(); }); box.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => admGo(b.dataset.jump));
    box.querySelectorAll('[data-act=gotoImport]').forEach(b => b.onclick = () => { S.view = 'org'; S.orgTab = 'import'; render(); }); on('adm-recheck', () => { S.acc = null; render(); }); };
  const admWireWho = (box) => { const m = () => S.allMembers.find(x => num(x.Id) === num(S.admWho));
    box.querySelectorAll('[data-act=person]').forEach(b => b.onclick = () => { S.modal = { type: 'person', id: num(b.dataset.id) }; render(); });
    box.querySelectorAll('[data-admcopy]').forEach(b => b.onclick = () => admCopy(b.dataset.admcopy));
    on('who-give', async () => { const x = m(); if (!x) return; const ok = await accessAdd(x.Email); if (ok) await admLog(`Gave ${x.Title} access`); toast(ok ? `${x.Title} can open Echelon now` : S.accessNote || 'That did not work'); await accRun(); });
    on('who-view', () => { const x = m(); if (!x) return; ui.test = true; saveUi(); S.testRole = 'p:' + num(x.Id); S.hat = 'all'; S.modal = null; try { sessionStorage.setItem(TEST_KEY, S.testRole); } catch (e) {} S.me = x; S.view = 'queue'; render(); window.scrollTo(0, 0); toast(`This is Echelon as ${x.Title} sees it. Press Exit test to come back.`); }); };
  const admCopy = async (k) => { const u = admUse(), l = u.never.concat(u.older).map(m => m.Email).filter(e => /@/.test(e || '')), t = k === 'quiet' ? l.join('; ') : admWelcome();
    try { await navigator.clipboard.writeText(t); toast(k === 'quiet' ? `Copied ${nOf(l.length, 'email')}. Paste them into the To line in Outlook.` : 'Welcome message copied. Paste it into an email or Teams.'); } catch (e) { prompt('Copy this:', t); } };
  const admWire = () => { const p = $('adm'); if (!p) return; admWireOver($('adm-over')); admWireNav($('adm-nav')); admWireWho($('who-out')); admWireGo(p); p.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => admGo(b.dataset.jump));
    p.querySelectorAll('[data-admcopy]').forEach(b => b.onclick = () => admCopy(b.dataset.admcopy));
    const q = $('adm-q'); q.oninput = () => { S.admQ = q.value; admPaint(); }; q.onkeydown = (e) => { if (e.key === 'Escape' && q.value) { e.preventDefault(); e.stopPropagation(); q.value = S.admQ = ''; admPaint(); } };
    $('adm-sel').onchange = () => admOpen($('adm-sel').value);
    if ($('who-pick')) $('who-pick').onchange = () => { S.admWho = num($('who-pick').value); $('who-out').innerHTML = admWho(); admWireWho($('who-out')); };
    // Enter in a box presses the Save next to it.
    p.querySelectorAll('.row > input.inp').forEach(i => { i.onkeydown = (e) => { if (e.key !== 'Enter') return; const b = [...i.parentNode.children].slice([...i.parentNode.children].indexOf(i)).find(x => x.tagName === 'BUTTON' && /-(cap)?save$/.test(x.id)); if (b) { e.preventDefault(); b.click(); } }; });
    admPaint(); if (S.admGoTo) { const id = S.admGoTo; S.admGoTo = ''; setTimeout(() => admGo(id), 0); } };
