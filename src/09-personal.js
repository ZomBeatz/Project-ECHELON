  /* ===================== Personal settings saved right away ===================== */
  const savePrefsNow = async (patch) => {
    prefs = Object.assign({}, prefs, patch); const txt = JSON.stringify(prefs);
    const me = S.realMe && S.realMe.Id && S.allMembers.find(m => num(m.Id) === num(S.realMe.Id));
    if (me && hasCol(S.allMembers, 'Prefs')) { await spUpdate(L.members, me.Id, { Prefs: txt }); me.Prefs = txt; }
    else { try { localStorage.setItem('ech-prefs', txt); } catch (e) {} }
  };
  const myPrefs = () => testPerson() ? {} : prefs;

  /* ===================== Hidden from My log =====================
     Saved on your own roster item (Prefs.logHide), so it follows you. It only keeps an item off your own screens: My log,
     Work you led, Your week, Copy text and Export CSV. The task itself is not changed: your leads can still open it, and
     anything you put on the WAR stays there. Show hidden brings them back for this visit only. */
  const LOG_HIDE_MAX = 500;
  const logHidden = () => new Set((Array.isArray(myPrefs().logHide) ? myPrefs().logHide : []).map(num).filter(Boolean));
  const logHideSet = async (ids, hide) => { const s = logHidden(); [].concat(ids).map(num).filter(Boolean).forEach(id => { if (hide) s.add(id); else s.delete(id); });
    await savePrefsNow({ logHide: [...s].slice(-LOG_HIDE_MAX) }); };

  /* ===================== My own order and snooze ===================== */
  const qKey = (it) => `${it._type}:${it.id}`;
  // Snoozed tasks come back on the date you picked, or the day before they are due, whichever is first.
  const snoozedTill = (it) => {
    const d = (myPrefs().snooze || {})[qKey(it)]; if (!d || d <= todayStr()) return '';
    const dl = daysLeft(it.DueDate); return dl !== null && dl <= 1 ? '' : d;
  };
  // Your own order, under your leads' priorities. New urgent or due-soon work still goes to the top.
  const ordIdx = (it) => {
    const o = myPrefs().order || []; if (!o.length) return 0;
    const i = o.indexOf(qKey(it)); if (i >= 0) return i;
    const dl = daysLeft(it.DueDate); return it.Priority === 'Urgent' || (dl !== null && dl <= 1) ? -1 : 9999;
  };
  const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return localISO(d); };
  const renderFocusModal = () => {
    const tg = focusTargets(), uid = S.modal.uid !== undefined ? num(S.modal.uid) : (tg[0] || {}).uid || 0;
    const st = S.settings || {}, cur = uid ? (unitCfg(uid).focus || {}) : wcFocus();
    const live = liveFocus(cur), seeN = uid ? S.members.filter(m => queueUnits(m.UnitId).includes(uid)).length : S.members.length;
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Focus">
      <div class="ch"><h3>Focus</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">A focus tells people what to put first for a while, like a CBT push before a holiday block. While it is on, tasks in that lane move up on their dashboards, new tasks start in that lane, and it shows at the top of their dashboard and on Overview.</div>
      <div class="f"><label for="fc-for">Set it for</label><select id="fc-for" class="sel">${tg.map(x => `<option value="${x.uid}" ${x.uid === uid ? 'selected' : ''}>${esc(x.name)}${x.uid && liveFocus(unitCfg(x.uid).focus) ? ' (has one)' : ''}${!x.uid && liveFocus(wcFocus()) ? ' (has one)' : ''}</option>`).join('')}</select>
        <span class="muted" style="font-size:12px">${seeN} ${seeN === 1 ? 'person sees' : 'people see'} this one${uid ? ': this team and every team under it' : ': everyone'}.${live ? '' : ' None set right now.'}</span></div>
      <div class="fg"><div class="f"><label for="fc-lane">Lane</label><select id="fc-lane" class="sel">${LANES.map(l => `<option ${(live ? cur.lane : 'Training') === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="f"><label for="fc-until">Until</label><input id="fc-until" type="date" class="inp" value="${esc(String((live && cur.until) || addDays(14)).slice(0, 10))}" min="${todayStr()}" /></div></div>
      <div class="f"><label for="fc-note">What and why (one line)</label><input id="fc-note" class="inp" maxlength="160" value="${esc((live && cur.note) || '')}" placeholder="CBT push before the holiday block" /></div>
      <div class="row"><button type="button" id="fc-save" class="btn pri">${live ? 'Save focus' : 'Set focus'}</button>${live ? '<button type="button" id="fc-clear" class="btn">End it now</button>' : ''}</div>
    </div></div>`;
  };
  const renderSnooze = () => `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Snooze">
      <div class="ch"><h3>Later: ${esc(S.modal.title || '')}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">It leaves your dashboard until then. It comes back the day before it is due, no matter what. Your leads still see it as yours.</div>
      <div class="row"><button type="button" class="btn" data-snz="${addDays(1)}">Tomorrow</button><button type="button" class="btn" data-snz="${nextMonday()}">Monday</button><button type="button" class="btn" data-snz="${addDays(7)}">In a week</button></div>
      <div class="row"><input type="date" id="sz-date" class="inp" min="${addDays(1)}" aria-label="Pick a date" /><button type="button" class="btn pri" id="sz-go">Snooze until this date</button></div>
    </div></div>`;
  const snoozedCard = (list) => !list.length ? '' : `<details class="card"><summary><b>Snoozed (${list.length})</b></summary>${list.map(it => `<div class="ch"><span>${esc(it.Title)} <span class="muted">back ${esc(fmtDay(snoozedTill(it)))}</span></span><button type="button" class="btn sm" data-unsnooze="${esc(qKey(it))}">Bring back</button></div>`).join('')}</details>`;

  /* ===================== Kudos ===================== */
  const KUDOS = 'Kudos';
  const kudosOn = (tid) => updsOf(tid).filter(u => u.Title === KUDOS);
  const sentKudos = (t) => kudosOn(t.Id).some(u => String(u.AuthorName || '').indexOf(S.me.Title) === 0);
  const kudosBtn = (t) => sentKudos(t) ? '<span class="chip t-grn">Kudos sent</span>' : `<button type="button" class="btn sm" data-act="kudos" data-id="${t.Id}">Kudos</button>`;
  const kudosToMe = () => S.updates.filter(u => u.Title === KUDOS && num((taskById(u.TaskId) || {}).OwnerMemberId) === num(S.me.Id));
  const taskTitle = (id) => (taskById(id) || {}).Title || '';
  const kudosCard = () => {
    if (testPerson()) return '';
    const seen = num(myPrefs().kudosSeen), list = kudosToMe().filter(u => num(u.Id) > seen && daysLeft(localDay(u.CreatedAt || '')) >= -14);
    if (!list.length) return '';
    return `<div class="card kudos"><div class="ch"><h3>Kudos</h3><button type="button" class="btn sm" id="kd-seen" data-max="${Math.max(...list.map(u => num(u.Id)))}">Got it</button></div>
      ${list.map(u => `<div><b>${esc(u.AuthorName)}</b>: ${esc(u.Note)} <span class="muted">on ${esc(taskTitle(u.TaskId))}</span></div>`).join('')}</div>`;
  };
  const renderKudos = () => {
    const t = taskById(S.modal.id); if (!t) return '';
    const picks = ['Nice work on this.', 'Above and beyond. Thank you.', 'Thanks for the quick turn.', 'Great attention to detail.'];
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Kudos">
      <div class="ch"><h3>Kudos to ${esc(t.OwnerName)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="muted">For "${esc(t.Title)}". It shows on their dashboard and in their log.</div>
      <div class="row">${picks.map(p => `<button type="button" class="btn sm" data-kq="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <textarea id="kd-text" maxlength="400" placeholder="Say what they did well"></textarea>
      <div><button type="button" class="btn pri" id="kd-go" data-id="${t.Id}">Send kudos</button></div>
    </div></div>`;
  };


  /* ===================== Work you led (stays with you if people change teams) ===================== */
  const inLogRange = (t) => { const d = localDay(t.CompletedAt || t.DueDate || ''); return (!S.logFrom || d >= S.logFrom) && (!S.logTo || d <= S.logTo); };
  const ledLog = (m, withHid) => { const mine = !m, hid = mine && !withHid && !S.logShowHid ? logHidden() : null; m = m || S.me; return S.tasks.filter(t => num(t.DelegatedById) === num(m.Id) && num(t.OwnerMemberId) !== num(m.Id) && t.Status === 'Done' && !isSelfReq(t) && !notWork(t) && inLogRange(t) && !(hid && hid.has(num(t.Id)))).sort((a, b) => String(b.CompletedAt || '').localeCompare(String(a.CompletedAt || ''))); };
  const ledLine = (t) => `Led ${t.OwnerName} to complete ${t.Title}`;

  /* ===================== Team settings (Ech_Units.Settings) ===================== */
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const unitCfg = (uid) => { const u = S.units.find(x => num(x.Id) === num(uid)); try { return JSON.parse((u && u.Settings) || '{}') || {}; } catch (e) { return {}; } };
  const parentOf = (uid) => { const u = S.units.find(x => num(x.Id) === num(uid)); return u && num(u.ParentUnitId) !== num(u.Id) ? num(u.ParentUnitId) : 0; };
  // A setting comes from the nearest team up the chain that set it.
  const cfgUp = (uid, key) => { let id = num(uid); for (let i = 0; i < 40 && id; i++) { const c = unitCfg(id); if (c[key] !== undefined && c[key] !== null && c[key] !== '') return c[key]; id = parentOf(id); } return undefined; };
  const recapDayFor = (m) => { const v = cfgUp(m && m.UnitId, 'recapDay'); return v === undefined ? 5 : Number(v); };
  /* Work days (Team settings "workDays", weekday numbers, Sunday = 0; the nearest team up that sets it wins; Monday to Friday if none).
     "extraDays": dates a team works anyway (a weekend exercise), added up the chain. Used to warn about due dates on days off and to skip roll call alerts. */
  const WD_DEF = [1, 2, 3, 4, 5];
  const workDaysOf = (uid) => { const v = cfgUp(uid, 'workDays'); return Array.isArray(v) && v.length ? v.map(Number) : WD_DEF; };
  const extraDaysOf = (uid) => { const out = new Set(); let id = num(uid); for (let i = 0; i < 40 && id; i++) { (unitCfg(id).extraDays || []).forEach(d => out.add(String(d).slice(0, 10))); id = parentOf(id); } return out; };
  // US federal holidays (the observed day: Saturday moves to Friday, Sunday to Monday). On unless a team turns them off ("fedHol": false).
  const fedHolidays = (y) => { const iso = (m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, nth = (m, wd, n) => { const f = new Date(y, m - 1, 1).getDay(); return iso(m, 1 + ((wd - f + 7) % 7) + (n - 1) * 7); };
    const last = (m, wd) => { const ld = new Date(y, m, 0), dd = ld.getDate() - ((ld.getDay() - wd + 7) % 7); return iso(m, dd); };
    const obs = (s) => { const x = parseDay(s), w = x.getDay(); if (w === 6) x.setDate(x.getDate() - 1); if (w === 0) x.setDate(x.getDate() + 1); return localISO(x); };
    return [[obs(iso(1, 1)), "New Year's Day"], [nth(1, 1, 3), 'Martin Luther King Jr. Day'], [nth(2, 1, 3), "Washington's Birthday"], [last(5, 1), 'Memorial Day'], [obs(iso(6, 19)), 'Juneteenth'], [obs(iso(7, 4)), 'Independence Day'],
      [nth(9, 1, 1), 'Labor Day'], [nth(10, 1, 2), 'Columbus Day'], [obs(iso(11, 11)), 'Veterans Day'], [nth(11, 4, 4), 'Thanksgiving Day'], [obs(iso(12, 25)), 'Christmas Day']]; };
  const holidayOf = (uid, d) => { d = String(d || '').slice(0, 10); if (!d) return ''; if (cfgUp(uid, 'fedHol') !== false) { const y = num(d.slice(0, 4)), h = [...fedHolidays(y), ...fedHolidays(y + 1)].find(([x]) => x === d); if (h) return h[1]; }
    let id = num(uid); for (let i = 0; i < 40 && id; i++) { const o = (unitCfg(id).offDays || []).find(x => String(x.d || x).slice(0, 10) === d); if (o) return o.n || 'Day off'; id = parentOf(id); } return ''; };
  const isWorkDay = (uid, d) => { d = String(d || '').slice(0, 10); if (!d) return true; if (extraDaysOf(uid).has(d)) return true; if (holidayOf(uid, d)) return false; return workDaysOf(uid).includes(parseDay(d).getDay()); };
  // Areas a unit can turn off (Team settings): hidden for everyone in it and the teams under it. Admin tools always show everything.
  const FEATS = [['groups', 'Groups'], ['acct', 'Accountability (roll call)'], ['records', 'Records (accounts, feedback, training, duties) and the paperwork card'], ['war', 'WAR'], ['goals', 'Team board (goals, rewards, notes)'], ['coverage', 'Coverage and Manpower']];
  const featOff = (uid) => { const v = cfgUp(uid, 'featOff'); return Array.isArray(v) ? v : []; };
  const featOn = (k) => !S.me || adminView() || !featOff(S.me.UnitId).includes(k);
  const prevWorkDay = (uid, d) => { let x = d; for (let i = 0; i < 14; i++) { x = shiftDay(x, -1); if (isWorkDay(uid, x)) return x; } return d; };
  // A default due date n days out, moved back to a work day if it lands on a day off.
  const dueDefault = (n) => { const d = addDays(n), u = num((S.me || {}).UnitId); return !u || isWorkDay(u, d) ? d : prevWorkDay(u, d); };
  // Under a due date box: a warning when the day is a day off, with a button to move it to the work day before.
  const dueNote = (el, uid) => { let n = el.parentNode.querySelector('.wd-note'); const d = el.value;
    if (!d || isWorkDay(uid, d) || d < todayStr()) { if (n) n.remove(); return; }
    if (!n) { n = document.createElement('div'); n.className = 'wd-note muted'; n.style.fontSize = '12px'; el.insertAdjacentElement('afterend', n); }
    const p = prevWorkDay(uid, d); const hol = holidayOf(uid, d); n.innerHTML = `${esc(DAYS[parseDay(d).getDay()])}${hol ? ` (${esc(hol)})` : ''} is a day off for ${esc(unitTitle(uid) || 'your team')}. Keep it if you are working that day. <button type="button" class="lnk wd-move">Move to ${esc(fmtDay(p))}</button>`;
    n.querySelector('.wd-move').onclick = () => { el.value = p; el.dispatchEvent(new Event('change', { bubbles: true })); dueNote(el, uid); }; };
  // Team settings opens on one part at a time; the tabs switch parts without losing what you typed.
  const TS_PANES = [['ts-h-days', 'Work days'], ['ts-h-leave', 'Leave rules'], ['ts-h-areas', 'Areas'], ['ts-h-accts', 'Accounts'], ['ts-h-roll', 'Roll call'], ['ts-h-cal', 'Calendars'], ['ts-h-alert', 'Alerts']];
  const tsPane = () => TS_PANES.some(([k]) => k === S.tsPane) ? S.tsPane : 'ts-h-days';
  const renderTset = () => {
    const uid = num(S.modal.id), c = unitCfg(uid), a = c.acct || {}, col = hasCol(S.units, 'Settings');
    const inherit = cfgUp(parentOf(uid), 'recapDay'), inhName = inherit === undefined ? 'Friday' : Number(inherit) < 0 ? 'Off' : DAYS[Number(inherit)];
    const rv = c.recapDay === undefined || c.recapDay === null || c.recapDay === '' ? '' : String(c.recapDay);
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="Team settings">
      <div class="ch"><h3>Team settings: ${esc(unitTitle(uid))}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      ${col ? '' : '<div class="focus" style="font-size:13px">The Settings column is missing from Ech_Units. A site owner can add it from Admin, then the list checker.</div>'}
      <nav class="ts-jump seg" role="tablist" aria-label="Parts of Team settings">${TS_PANES.map(([k, l]) => `<button type="button" role="tab" data-tsjump="${k}" data-tspane="${k}" aria-selected="${tsPane() === k}">${l}</button>`).join('')}</nav>
      <section class="ts-pane" data-pane="ts-h-days" ${tsPane() === 'ts-h-days' ? '' : 'hidden'}>
      <h4>Weekly wins recap</h4>
      <div class="muted">On this day everyone on this team (and teams under it) sees a short recap of their week on their dashboard, with a nudge to add impacts to what they finished.</div>
      <div class="f"><label for="ts-recap">Recap day</label><select id="ts-recap" class="sel"><option value="" ${rv === '' ? 'selected' : ''}>Same as the team above (${esc(inhName)})</option>${DAYS.map((d, i) => `<option value="${i}" ${rv === String(i) ? 'selected' : ''}>${d}</option>`).join('')}<option value="-1" ${rv === '-1' ? 'selected' : ''}>Off</option></select></div>
      <h4 id="ts-h-days">Work days</h4>
      <div class="muted">Due dates on a day off get a warning with a button to move them. Roll call alerts skip days off. Teams under this one use the same days unless they set their own.</div>
      <div class="row" style="flex-wrap:wrap" role="group" aria-label="Work days">${DAYS.map((d, i) => `<label class="row" style="gap:4px;font-size:13px"><input type="checkbox" class="ts-wd" value="${i}" ${workDaysOf(uid).includes(i) ? 'checked' : ''} /> ${d.slice(0, 3)}</label>`).join('')}</div>
      <div class="f"><label for="ts-extra">Also working on (a weekend or holiday you are working). Pick a date and press Add, or type one per line as YYYY-MM-DD</label><textarea id="ts-extra" style="height:${(c.extraDays || []).length ? 70 : 44}px" placeholder="${esc(shiftDay(todayStr(), (6 - new Date().getDay() + 7) % 7 || 7))}">${esc((c.extraDays || []).filter(d => d >= shiftDay(todayStr(), -30)).join('\n'))}</textarea></div>
      <div class="row ts-addday"><input type="date" class="inp" id="ts-extra-d" style="width:auto" aria-label="Pick a day you are working" /><button type="button" class="btn sm" data-tsadd="ts-extra">Add</button></div>
      <div class="f"><label for="ts-off">Days off for this team (family days, a down day). Pick a date and press Add, or type one per line as YYYY-MM-DD and a name</label><textarea id="ts-off" style="height:${(c.offDays || []).length > 2 ? 90 : 56}px" placeholder="2027-01-15 Family day">${esc((c.offDays || []).map(x => `${x.d} ${x.n || ''}`.trim()).join('\n'))}</textarea></div>
      <div class="row ts-addday"><input type="date" class="inp" id="ts-off-d" style="width:auto" aria-label="Pick a day off" /><input id="ts-off-n" class="inp" maxlength="40" placeholder="Name (optional)" style="width:180px" aria-label="Name of the day off" /><button type="button" class="btn sm" data-tsadd="ts-off">Add day off</button></div>
      <label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="ts-fedhol" ${cfgUp(uid, 'fedHol') !== false ? 'checked' : ''} /> Federal holidays are days off (New Year's Day, Memorial Day, Thanksgiving and the rest)</label>
      ${(() => { const lv = c.leave || {}, dn = [...new Set((S.duties || []).map(x => String(x.Duty || '').trim()).filter(Boolean))].sort();
        return `</section><section class="ts-pane" data-pane="ts-h-leave" ${tsPane() === 'ts-h-leave' ? '' : 'hidden'}><h4 id="ts-h-leave">Leave rules</h4>
      <div class="muted">Checked on this team's work days, counting this team and the teams under it together. Anyone saving leave, TDY or another full day out that breaks a rule gets a warning first, and leads see the short days on the Calendar.</div>
      <div class="row" style="flex-wrap:wrap"><label for="ts-lv-min" style="font-size:13px">Keep at least</label><input id="ts-lv-min" class="inp" type="number" min="0" max="99" style="width:72px" value="${num(lv.min) || ''}" placeholder="0" /><span style="font-size:13px">people at work each work day (empty or 0 is no limit)</span></div>
      <label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="ts-lv-lead" ${lv.lead ? 'checked' : ''} /> One of them must be a supervisor or team lead</label>
      <div class="f"><label for="ts-lv-duties">Additional duties that need someone at work, one per line. Add a comma and a number to keep more than one, like Facility Manager Bldg 600, 1</label><textarea id="ts-lv-duties" style="height:${(lv.duties || []).length > 1 ? 70 : 48}px" placeholder="Facility Manager Bldg 600, 1">${esc((lv.duties || []).map(x => `${x.d}, ${num(x.keep) || 1}`).join('\n'))}</textarea>${dn.length ? `<div class="muted" style="font-size:12px">Duties on the roster: ${esc(dn.slice(0, 12).join(', '))}${dn.length > 12 ? '...' : ''}. The name has to match.</div>` : ''}</div>`; })()}
      </section><section class="ts-pane" data-pane="ts-h-areas" ${tsPane() === 'ts-h-areas' ? '' : 'hidden'}><h4 id="ts-h-areas">Areas</h4>
      <div class="muted">Turn off what this team does not use, so new people see less. Teams under this one follow unless they set their own. Admins still see everything.</div>
      <div class="row" style="flex-wrap:wrap;gap:6px 14px" role="group" aria-label="Areas">${FEATS.map(([k, l]) => `<label class="row" style="gap:4px;font-size:13px"><input type="checkbox" class="ts-feat" value="${k}" ${featOff(uid).includes(k) ? '' : 'checked'} /> ${esc(l)}</label>`).join('')}</div>
      </section><section class="ts-pane" data-pane="ts-h-accts" ${tsPane() === 'ts-h-accts' ? '' : 'hidden'}><h4 id="ts-h-accts">Accounts to track</h4>
      <div class="f"><label for="ts-accts">Account types for this team and the teams under it (Team > People > Records)</label><input id="ts-accts" class="inp" value="${esc((Array.isArray(c.accounts) ? c.accounts : []).join(', '))}" placeholder="Same as the team above (${esc(accTypes(parentOf(uid) || uid).join(', '))})" /></div>
      </section><section class="ts-pane" data-pane="ts-h-roll" ${tsPane() === 'ts-h-roll' ? '' : 'hidden'}><h4 id="ts-h-roll">Roll call (accountability)</h4>
      <label class="row" style="font-size:13px"><input type="checkbox" id="ts-acct" ${a.on ? 'checked' : ''} /> Take accountability at this level. It covers this team and every team under it. The lead of this team, or anyone above, can take it.</label>
      ${parentOf(uid) ? (isAdmin() || leadsAcct(parentOf(uid)) ? `<div class="row"><button type="button" class="btn sm" id="ts-up" data-id="${uid}">Move roll call up to ${esc(unitTitle(parentOf(uid)))}</button><span class="muted">Turns it off here and on for ${esc(unitTitle(parentOf(uid)))} with these settings${leadsAcct(parentOf(uid)) && !isAdmin() ? '' : ', with you as someone who can take it'}.</span></div>` : `<div class="muted" style="font-size:12px">Taking it for a higher level? Ask ${esc(((takerOf(parentOf(uid)) || {}).Title) || 'its lead')} or a site owner to turn it on for ${esc(unitTitle(parentOf(uid)))} and add you under Others who can take roll call here.</div>`) : ''}
      <div class="row"><label class="row" style="font-size:13px"><input type="radio" name="ts-mode" value="time" ${a.mode !== 'day' ? 'checked' : ''} /> At a set time</label><input type="text" inputmode="numeric" maxlength="5" placeholder="HHMM" data-t24="1" id="ts-time" class="inp" value="${esc(a.time || '07:30')}" aria-label="Accountability time" style="width:120px" />
        <label class="row" style="font-size:13px"><input type="radio" name="ts-mode" value="day" ${a.mode === 'day' ? 'checked' : ''} /> For the whole day</label></div>
      <div class="f"><label for="ts-outs">Reasons someone can be out (in this order, separated by commas)</label><input id="ts-outs" class="inp" value="${esc(outsFor(uid).join(', '))}" /><div class="muted" style="font-size:12px">For example add Sick call, Mid shift or CTO. Leave empty for the standard list.</div></div>
      <div class="f"><label for="ts-late">When someone is late, send a follow-up task to</label><select id="ts-late" class="sel">${[['sup', 'Their supervisor'], ['person', 'The person who was late'], ['both', 'Both'], ['none', 'Nobody (just record it)']].map(([v, l]) => `<option value="${v}" ${(a.lateTo || 'sup') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${(() => { const ppl = S.members.filter(m => subtreeIds(uid).includes(num(m.UnitId))).sort(byLast), all = S.members.slice().sort(byLast), st = a.skipTypes || [], sk = (a.skip || []).map(num), tk = (a.takers || []).map(num);
        const types = TYPES.filter(t => ppl.some(m => typeOf(m) === t));
        // One list, last name A to Z, ticked people first, with a Find box.
        const box = (cls, list, on) => { const l = list.filter(m => on.includes(num(m.Id))).concat(list.filter(m => !on.includes(num(m.Id))));
          return `<input type="search" class="inp pick-q" data-pickq="${cls}" placeholder="Find a name or team" aria-label="Find a person" /><div class="pick-list" data-pick="${cls}">${l.map(m => `<label class="pick-row"><input type="checkbox" class="${cls}" value="${m.Id}" ${on.includes(num(m.Id)) ? 'checked' : ''} /><span class="pick-n">${esc(m.Title)}</span><span class="muted pick-t">${esc(unitTitle(m.UnitId) || m.TeamName || '')}</span></label>`).join('')}</div>`; };
        return `<div class="f"><label for="ts-sort">Sort the roll call by</label><select id="ts-sort" class="sel"><option value="rank">Rank</option><option value="last" ${a.sort === 'last' ? 'selected' : ''}>Last name</option><option value="team" ${a.sort === 'team' ? 'selected' : ''}>Team, then rank</option></select></div>
        <label class="row" style="font-size:13px;gap:6px"><input type="checkbox" id="ts-movedone" ${a.moveDone ? 'checked' : ''} /> Move people to the bottom of the list once they are marked</label>
        ${types.length ? `<div class="f"><label>Don't account for</label><div class="row">${types.map(t => `<label class="row" style="font-size:13px"><input type="checkbox" class="ts-skipt" value="${esc(t)}" ${st.includes(t) ? 'checked' : ''} /> ${esc(t)} (${ppl.filter(m => typeOf(m) === t).length})</label>`).join('')}</div></div>` : ''}
        <details${sk.length ? ' open' : ''}><summary>Leave out people (${sk.length})</summary><div class="muted" style="font-size:12.5px">They stay on the team but are not on the roll call. For example a civilian who works another schedule.</div>${box('ts-skip', ppl, sk)}</details>
        <details${tk.length ? ' open' : ''}><summary>Others who can take roll call here (${tk.length})</summary><div class="muted" style="font-size:12.5px">The lead of this team and anyone above can always take it. Pick anyone else who should, from any team.</div>${box('ts-taker', all, tk)}</details>`; })()}
      </section><section class="ts-pane" data-pane="ts-h-cal" ${tsPane() === 'ts-h-cal' ? '' : 'hidden'}><h4 id="ts-h-cal">Linked calendars</h4>
      <div class="muted" style="font-size:13px">Link an org box calendar (or any shared calendar) and its appointments show on the calendar of the person each one is for, for this team and the teams under it. Echelon matches people by attendee email, or by a last name only one person here has. They also count in roll call.</div>
      <div class="muted" style="font-size:12.5px">The link must give an .ics calendar. Easiest: save the org box calendar as an .ics file into a library on this site (Outlook: open the org box calendar, File, Save Calendar), and paste that file's address. Save over the same file to update it. A published calendar link (Outlook on the web: Settings, Calendar, Shared calendars, Publish) also works if your network allows it.</div>
      ${(c.cal || []).concat([{}]).map((x, i) => `<div class="fg ts-cal"><div class="f"><label for="ts-caln-${i}">Name</label><input id="ts-caln-${i}" class="inp ts-caln" maxlength="60" value="${esc(x.name || '')}" placeholder="e.g. Org box appointments" /></div>
        <div class="f" style="grid-column:span 2"><label for="ts-calu-${i}">Link (.ics)</label><input id="ts-calu-${i}" class="inp ts-calu" value="${esc(x.url || '')}" placeholder="https://.../Shared Documents/orgbox.ics" /></div>
        <label class="row" style="font-size:13px"><input type="checkbox" class="ts-calt" ${x.titles ? 'checked' : ''} /> Show titles</label></div>`).join('')}
      <div class="row"><button type="button" class="btn sm" id="ts-caltest" data-id="${uid}">Check the links</button><span class="muted" id="ts-calres" style="font-size:13px"></span></div>
      </section><section class="ts-pane" data-pane="ts-h-alert" ${tsPane() === 'ts-h-alert' ? '' : 'hidden'}><h4 id="ts-h-alert">Alert me if someone is not accounted for</h4>
      ${(() => { const up = parentOf(uid) ? notifyAt(parentOf(uid)) : ''; return `<div class="muted">If anyone on this team or the teams under it still has no roll call entry (or is marked Not here) at this time, the lead of this team sees an alert on their dashboard. Each level can pick its own time, but it can't be later than the level above${up ? ` (${esc(unitTitle(parentOf(uid)))}: ${esc(time12(up))})` : ''}, so the people closest to the Airman hear first.</div>
      <div class="row"><input type="text" inputmode="numeric" maxlength="5" placeholder="HHMM" data-t24="1" id="ts-notify" class="inp" value="${esc(c.notifyAt || '')}" ${up ? `max="${esc(up)}"` : ''} style="width:140px" aria-label="Alert time" /><span class="muted">${c.notifyAt ? '' : `Blank: ${up ? `same as the level above (${esc(time12(up))})` : 'no alert'}`}</span></div>`; })()}
      </section>
      <div class="ts-foot"><button type="button" class="btn pri" id="ts-save" data-id="${uid}" ${col ? '' : 'disabled'}>Save settings</button><span class="muted" style="font-size:12.5px">Saves every part, not just this one.</span></div>
    </div></div>`;
  };

  /* ===================== Weekly wins recap ===================== */
  const weekOf = (m, skipHid) => {
    const hid = skipHid ? logHidden() : new Set(), from = addDays(-6), inWk = (t) => localDay(t.CompletedAt || '') >= from && !hid.has(num(t.Id));
    const all = S.tasks.filter(t => num(t.OwnerMemberId) === num(m.Id) && (t.Status === 'Done' || t.Kind === 'Personal') && !notWork(t) && inWk(t));
    const done = all.filter(t => !isSelfReq(t)), training = all.filter(isSelfReq);
    const led = S.tasks.filter(t => num(t.DelegatedById) === num(m.Id) && num(t.OwnerMemberId) !== num(m.Id) && t.Status === 'Done' && !isSelfReq(t) && !notWork(t) && inWk(t));
    const kudos = S.updates.filter(u => u.Title === KUDOS && localDay(u.CreatedAt || '') >= from && !hid.has(num(u.TaskId)) && num((taskById(u.TaskId) || {}).OwnerMemberId) === num(m.Id));
    // Group what I did by category, and what I led by the task it came from ("Led 3 people to finish Q1 inventory").
    const byCat = {}; done.forEach(t => { const c = t.LogCategory || t.Lane || 'Other'; (byCat[c] = byCat[c] || []).push(t); });
    const groups = {}; led.forEach(t => { const k = num(t.ParentTaskId) ? 'p' + num(t.ParentTaskId) : 't' + t.Id; (groups[k] = groups[k] || { title: num(t.ParentTaskId) ? taskTitle(t.ParentTaskId) : t.Title, ppl: [], tasks: [] }); groups[k].tasks.push(t); if (!groups[k].ppl.includes(t.OwnerName)) groups[k].ppl.push(t.OwnerName); });
    const war = all.filter(onWar);
    return { from, done, training, led, ledGroups: Object.values(groups), byCat, kudos, war };
  };
  const names = (ppl) => ppl.length <= 2 ? ppl.join(' and ') : `${ppl.slice(0, 2).join(', ')} and ${ppl.length - 2} more`;
  const ledGroupLine = (g) => g.ppl.length > 1 ? `Led ${g.ppl.length} people (${names(g.ppl)}) to complete ${g.title}` : `Led ${g.ppl[0]} to complete ${g.tasks.length > 1 ? g.title : g.tasks[0].Title}`;
  const recapText = (w) => [`Week of ${fmtDay(w.from)} to ${fmtDay(todayStr())}`,
    ...Object.keys(w.byCat).sort().flatMap(c => [``, `${c}:`, ...w.byCat[c].map(t => `- ${t.Title}${t.Customer ? ` for ${t.Customer}` : ''}${t.Details ? ': ' + t.Details : ''}`)]),
    ...(w.ledGroups.length ? ['', 'Leadership:', ...w.ledGroups.map(g => `- ${ledGroupLine(g)}`)] : []),
    ...(w.kudos.length ? ['', 'Recognition:', ...w.kudos.map(u => `- Recognized by ${u.AuthorName}: "${u.Note}" (${taskTitle(u.TaskId)})`)] : []),
    ...(w.training.length ? ['', `Training completed: ${w.training.map(t => t.Title).join('; ')}`] : [])].join('\n');
  const recapCard = (force) => {
    if (testPerson() && !force) return '';
    const d = recapDayFor(S.me);
    if (!force && (d < 0 || new Date().getDay() !== d || myPrefs().recapSeen === todayStr())) return '';
    const w = weekOf(S.me, true), cats = Object.keys(w.byCat).sort();
    return `<div class="card recap"><div class="ch"><div><h3>Your week</h3><span class="muted">Since ${esc(fmtDay(w.from))}</span></div>
        <div class="row">${force ? '' : '<button type="button" class="btn sm" id="rc-hide">Hide until next week</button>'}</div></div>
      ${(() => { const need = w.done.filter(t => !t.Details); return need.length ? `<div class="focus" style="font-size:13px"><span>${need.length} of ${w.done.length} things you finished have no impact yet. A line on what changed because of it is what makes it count on the WAR and in your record.</span><button type="button" class="btn sm pri" data-act="war" data-id="${need[0].Id}">Add impact</button></div>` : ''; })()}
      <div class="row"><span class="chip">${w.done.length} done</span>${w.ledGroups.length ? `<span class="chip">${w.ledGroups.length} led</span>` : ''}${w.war.length ? `<span class="chip">${w.war.length} on the WAR</span>` : ''}${w.kudos.length ? `<span class="chip t-grn">${w.kudos.length} kudos</span>` : ''}${w.training.length ? `<span class="chip">${w.training.length} training</span>` : ''}</div>
      ${cats.map(c => `<div class="rc-sec"><div class="rc-h">${esc(c)}</div>${w.byCat[c].slice(0, 5).map(t => `<div class="rc-i"><b>${esc(t.Title)}</b>${t.Details ? `<span class="muted"> ${esc(t.Details)}</span>` : `<button type="button" class="lnk rc-add" data-act="war" data-id="${t.Id}">add impact</button>`}</div>`).join('')}${w.byCat[c].length > 5 ? `<div class="muted">and ${w.byCat[c].length - 5} more</div>` : ''}</div>`).join('')}
      ${w.ledGroups.length ? `<div class="rc-sec"><div class="rc-h">Leadership</div>${w.ledGroups.slice(0, 4).map(g => `<div class="rc-i">${esc(ledGroupLine(g))}</div>`).join('')}</div>` : ''}
      ${w.kudos.length ? `<div class="rc-sec"><div class="rc-h">Recognition</div>${w.kudos.slice(0, 3).map(u => `<div class="rc-i">${esc(u.AuthorName)}: "${esc(u.Note)}"</div>`).join('')}</div>` : ''}
      ${w.training.length ? `<div class="muted" style="font-size:13px">Training done: ${esc(w.training.map(t => t.Title).join(', '))}. Kept apart from accomplishments.</div>` : ''}
      ${!w.done.length && !w.ledGroups.length ? '<div class="muted">Nothing finished this week yet.</div>' : ''}</div>`;
  };

  /* ===================== Quick start (first login) =====================
     One step at a time, in the spot under Do this next. People who hand out work get the lead version, everyone else
     the worker version. Show me jumps to the thing a step names. Help and the round menu open it again. */
  const QS_W = () => [['Your next task is on top', 'Do this next is the one thing to do now. Press Done when it is finished. Press Details to start it, leave a note for your supervisor, or mark It is blocked if you are stuck.', 'top'],
    ['Everything else is in Up next', 'It is in the order your leads set, and each row shows when it is due. Type in the box at the top of it to add a to-do of your own.', 'list'],
    ['Put time off on the Calendar', 'Leave, TDY and appointments go there so your supervisor can plan around you. Others see that you are out, never why.', 'schedule'],
    ['Keep a record of what you did', 'When you press Done, Add to weekly report saves a line on what changed because of it. It all collects in My log for awards, feedback and your evaluation.', 'log'],
    ...(ckOn() ? [['Tell your supervisor how the week felt', 'Once a week a card asks how your workload was: Good, Busy or Too much. Only your supervisors see your answer.', '']] : [])];
  const QS_L = () => [['Your own work is on top', 'Do this next is the one thing to do now, same as for everyone. Press Done when it is finished, or Details to start it, leave a note or mark It is blocked.', 'top'],
    ['Work that comes down to you says who sent it', 'Those rows say From and have a Hand out button that passes it to your people. If it is yours to do, do it and press Done. Team, Tasks, Needs you lists everything waiting on you, and Keep it there takes one off the list.', 'needs'],
    ['To give someone new work, press + New', 'Type what needs doing, then pick One person and choose who does it. The names under it are the people with the most room. Teams sends it through your supervisors.', 'new'],
    ['Check on your people once a day', 'The strip above Up next shows what is waiting on you, what is overdue and who has too much. Team, Overview lists each overdue or blocked task and who owns it. Team, Workload shows who has room.', 'overview'],
    ['Plan around time off', 'Leave and appointments for you and your people are on the Calendar. Hand work to someone who is here.', 'schedule'],
    ...(everyoneBelow().length > nextTier().length ? [['See every team, not just your level', 'Overview starts on My level: you and the leads right under you. The line under its numbers shows what is overdue across every team under you, and Everyone below shows all of it.', 'all']] : [])];
  const tourKey = () => 'ech-tour-' + String((S.realMe || S.me || {}).Email || '').toLowerCase();
  const tourSteps = () => isLead() ? QS_L() : QS_W();
  const tourDone = () => { if (testPerson() || !S.me || !num(S.me.Id)) return true; if (S.qsOpen) return false; if (S.tourOff || myPrefs().tour) return true;
    try { return !!localStorage.getItem(tourKey()) || localStorage.getItem('ech-qs-later') === todayStr(); } catch (e) { return false; } };
  const qsBoss = () => { const b = S.me ? supOf(S.me) : null; return b && num(b.Id) !== num(S.me.Id) ? b : null; };
  const tourCard = () => {
    if (tourDone()) return '';
    const st = tourSteps(), i = Math.min(S.tourStep || 0, st.length - 1), [h, txt, go] = st[i], last = i >= st.length - 1, boss = qsBoss();
    const foot = isLead() ? `Stuck? Press ? at the top for Help${boss ? `, or ask ${esc(boss.Title)}` : ''}.` : `${boss ? `Your supervisor is ${esc(boss.Title)}. ` : ''}Stuck? Press ? at the top for Help.`;
    return `<div class="tour qs" id="qs-card" role="region" aria-label="Quick start">${i ? '' : `<div class="qs-w"><b>Welcome to Echelon.</b> ${isLead() ? 'A few things get you through your first week.' : 'Here is all you need to start.'}</div>`}
      <div><b>Step ${i + 1} of ${st.length}: ${esc(h)}.</b> ${esc(txt)}</div>
      <div class="row">${i ? '<button type="button" class="btn sm" id="qs-back">Back</button>' : ''}<button type="button" class="btn sm pri" id="tour-next">${last ? 'Got it' : 'Next step'}</button>${go ? `<button type="button" class="btn sm" id="qs-show" data-go="${go}">Show me</button>` : ''}<button type="button" class="btn sm" id="qs-later">Show me this again later</button><button type="button" class="btn sm" id="tour-skip">Skip</button></div>
      <div class="muted qs-foot">${foot}${!isLead() && workerView() ? ' <button type="button" class="lnk" data-nav="team">See my team</button>' : ''}</div></div>`;
  };

  /* ===================== Team status (one tab for the lead views) ===================== */
  /* ===================== Weekly accomplishments (WAR) =====================
     Any finished task or log entry can go on the WAR: customer, what they did (title), impact (Details), importance.
     Leads pick a week and their area, then copy it for OneNote or download it for Excel. */
  const WAR_LVL = ['Low', 'Medium', 'High', 'Critical'];
  const onWar = (t) => yes(t.OnWar);
  const warDay = (t) => localDay(t.CompletedAt || t.DueDate || t.Created || '');
  const warList = (from, to, ids) => S.tasks.filter(t => onWar(t) && t.Status === 'Done' && ids.has(num(t.OwnerMemberId)) && warDay(t) >= from && warDay(t) <= to)
    .sort((a, b) => WAR_LVL.indexOf(b.Importance) - WAR_LVL.indexOf(a.Importance) || String(a.OwnerName).localeCompare(String(b.OwnerName)));
  const warRange = () => { const mon = S.warWeek || mondayOf(todayStr()); return [mon, shiftDay(mon, 6)]; };
  const warPeople = () => { const ids = new Set([num(S.me.Id)]); (isLead() ? everyoneBelow() : adminView() ? S.members : []).forEach(m => ids.add(num(m.Id))); return ids; };
  const warLvlChip = (l) => l ? `<span class="chip lvl-${esc(l)}">${esc(l)}</span>` : '';
  /* Leads: who has put nothing on the WAR this week, and with teams under teams, what percent of each team has. */
  const warInputCard = (team, list, sc) => {
    const done = new Set(list.map(t => num(t.OwnerMemberId))), ppl = S.members.filter(m => team.has(num(m.Id))), miss = ppl.filter(m => !done.has(num(m.Id))).sort(byRank);
    const roots = sc ? [sc] : leadUnitsOf(S.me, 'all').filter(id => !leadUnitsOf(S.me, 'all').some(o => o !== id && subtreeIds(o).includes(id)));
    const rows = []; roots.forEach(r => { const kids = kidUnits(r).sort(byTitle); if (!kids.length) { if (roots.length > 1) rows.push({ u: { Id: r, Title: unitTitle(r) }, ids: subtreeIds(r) }); return; }
      if (ppl.some(m => num(m.UnitId) === num(r))) rows.push({ u: { Id: r, Title: `${unitTitle(r)} (staff)` }, ids: [num(r)], staff: true });
      kids.forEach(k => rows.push({ u: k, ids: subtreeIds(k.Id) })); });
    const tr = rows.map(x => { const p = ppl.filter(m => x.ids.includes(num(m.UnitId))), n = p.filter(m => done.has(num(m.Id))).length, pc = p.length ? Math.round(n / p.length * 100) : 0; return Object.assign(x, { p, n, pc }); }).filter(x => x.p.length);
    const pct = ppl.length ? Math.round((ppl.length - miss.length) / ppl.length * 100) : 0;
    return `<div class="card" id="war-input"><div class="ch"><h3>WAR input this week: ${ppl.length - miss.length} of ${ppl.length} (${pct}%)</h3><span class="muted">Anyone with at least one item on the WAR this week counts.</span></div>
      ${tr.length ? `<div class="tscroll"><table class="tt war-pct"><thead><tr><th>Team</th><th>People</th><th>Put something in</th><th style="width:40%">Percent</th></tr></thead><tbody>${tr.map(x => `<tr><td>${x.staff ? esc(x.u.Title) : `<button type="button" class="lnk" data-warsc="${x.u.Id}">${esc(x.u.Title)}</button>`}</td><td>${x.p.length}</td><td>${x.n}</td>
        <td><div class="row" style="gap:6px;flex-wrap:nowrap"><div style="flex:1;height:10px;border-radius:5px;background:var(--line);overflow:hidden"><div style="height:100%;width:${x.pc}%;background:${x.pc >= 80 ? 'var(--grnInk,#1a7f37)' : x.pc >= 50 ? 'var(--ambInk,#9a6700)' : 'var(--redInk,#cf222e)'}"></div></div><b>${x.pc}%</b></div></td></tr>`).join('')}</tbody></table></div>` : ''}
      ${miss.length ? `<div><b>Nothing on the WAR yet (${miss.length}):</b></div><div class="row" style="flex-wrap:wrap;gap:6px">${miss.map(m => `<span class="chip" title="${esc(unitTitle(m.UnitId))}">${esc(m.Title)}${awayFull(m.Id, from0()) ? ' (away)' : ''}</span>`).join('')}</div>
        <div class="row"><button type="button" class="btn sm" id="war-nudge" title="Copies their names and a short note you can paste into Teams or email">Copy a reminder</button></div>` : '<div class="muted">Everyone has put something on the WAR this week.</div>'}</div>`; };
  const from0 = () => warRange()[0];
  const renderWar = () => {
    const wpAll = warPeople(), scopes = isLead() || adminView() ? scopeOpts() : [], sc = scopes.some(x => num(x.u.Id) === num(S.warScope)) ? num(S.warScope) : 0;
    const [from, to] = warRange(), team = sc ? new Set(S.members.filter(m => subtreeIds(sc).includes(num(m.UnitId)) && wpAll.has(num(m.Id))).map(m => num(m.Id))) : wpAll;
    const list = warList(from, to, team), teams = scopes.map(x => x.u);
    const wp = warPeople(), missing = S.tasks.filter(t => t.Status === 'Done' && !onWar(t) && wp.has(num(t.OwnerMemberId)) && warDay(t) >= from && warDay(t) <= to).length;
    return `<div class="calbar"><div class="row"><button type="button" class="btn" data-war="0">This week</button><button type="button" class="btn icon" data-war="-1" aria-label="Week before">‹</button><button type="button" class="btn icon" data-war="1" aria-label="Week after">›</button>
        <h2 class="cal-lbl">Week of ${esc(parseDay(from).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))} to ${esc(parseDay(to).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))}</h2></div>
        <div class="row">${teams.length > 1 ? `<select id="war-scope" class="sel" style="width:auto" aria-label="Which team"><option value="">Everyone in my area</option>${scopes.map(x => `<option value="${x.u.Id}" ${sc === num(x.u.Id) ? 'selected' : ''}>${'  '.repeat(x.d)}${esc(x.u.Title)}</option>`).join('')}</select>` : ''}
        <button type="button" class="btn" id="war-csv" ${list.length ? '' : 'disabled'}>Excel (CSV)</button><button type="button" class="btn pri" id="war-copy" ${list.length ? '' : 'disabled'}>Copy for OneNote</button></div></div>
      ${isLead() ? warInputCard(team, list, sc) : ''}
      <div class="card"><div class="ch"><h3>Weekly accomplishments (${list.length})</h3><span class="muted">People add these from My log, or when they finish a task. Highest importance first.</span></div>
        ${list.length ? `<div class="tscroll"><table class="wtab"><thead><tr><th>Who</th><th>Customer</th><th>What they did</th><th>Impact</th><th>Importance</th><th></th></tr></thead><tbody>
        ${list.map(t => `<tr><td>${esc(t.OwnerName)}</td><td>${esc(t.Customer || '')}</td><td>${esc(t.Title)}</td><td>${esc(t.Details || '')}</td><td>${warLvlChip(t.Importance)}</td><td><button type="button" class="btn sm" data-act="war" data-id="${t.Id}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="muted">Nothing on the WAR for this week yet.</div>'}
        ${missing ? `<div class="muted" style="font-size:13px">${missing} other finished item${missing === 1 ? '' : 's'} this week ${missing === 1 ? 'is' : 'are'} not on the WAR. People can add them from My log.</div>` : ''}</div>`;
  };
  const warHtml = (list) => `<table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th>Who</th><th>Customer</th><th>What they did</th><th>Impact</th><th>Importance</th></tr>${list.map(t => `<tr><td>${esc(t.OwnerName)}</td><td>${esc(t.Customer || '')}</td><td>${esc(t.Title)}</td><td>${esc(t.Details || '')}</td><td>${esc(t.Importance || '')}</td></tr>`).join('')}</table>`;
  const warText = (list) => (list.some(t => yes(t.IsCUI)) ? 'CUI\n' : '') + list.map(t => `${yes(t.IsCUI) ? '(CUI) ' : ''}${t.OwnerName} | ${t.Customer || ''} | ${t.Title} | ${t.Details || ''} | ${t.Importance || ''}`).join('\n');
  const renderWarModal = () => {
    const t = taskById(S.modal.id); if (!t) return '';
    return `<div class="veil" id="ech-veil"><div class="modal" role="dialog" aria-label="WAR entry">
      <div class="ch"><h3>WAR (weekly activity report)</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="f"><label for="wr-t">What was done</label><input id="wr-t" class="inp" maxlength="250" value="${esc(t.Title)}" /></div>
      <div class="fg"><div class="f"><label for="wr-c">Customer</label><input id="wr-c" class="inp" maxlength="200" value="${esc(t.Customer || '')}" placeholder="Who it was for" /></div>
        <div class="f"><label for="wr-l">Importance</label><select id="wr-l" class="sel"><option value="">(not set)</option>${WAR_LVL.map(l => `<option ${t.Importance === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="f"><label for="wr-i">Impact</label><textarea id="wr-i" placeholder="What changed because of it. Numbers help.">${esc(t.Details || '')}</textarea></div>
      <label class="row" style="font-size:13px"><input type="checkbox" id="wr-on" ${onWar(t) || !t.Customer ? 'checked' : ''} /> Put this on the WAR</label>
      <div class="row"><button type="button" class="btn pri" id="wr-save" data-id="${t.Id}">Save</button></div></div></div>`;
  };

  // The Team tab: one place for leads, with six pages along the top. Tasks and People each hold a few pages of their own,
  // shown in a second, smaller bar. Snapshot opens from Overview's Print snapshot button.
  const TEAM_NEED = { team: 'goals', war: 'war', coverage: 'coverage', manpower: 'coverage', records: 'records' };
  // The team picked on one People page, Snapshot or WAR stays picked on the others. WAR's "everyone in my area" (0) is its own.
  const teamScopeSet = (id, war) => { if (war) { S.warScope = id; if (id) S.recScope = S.mpScope = id; return; } S.recScope = S.mpScope = S.warScope = id; };
  const teamPanel = () => !!S.me && (isLead() || adminView());
  const teamTabs = () => { if (!teamPanel()) return []; const ok = (k) => !TEAM_NEED[k] || featOn(TEAM_NEED[k]), lead = isLead();
    const t = [
      ...(lead ? [['overview', 'Overview', [['overview', 'Overview'], ['snapshot', 'Snapshot', true]]],
        ['tasks', 'Tasks', [['delegate', 'Your people'], ['board', 'All open tasks']]],
        ['workload', 'Workload']] : [['snapshot', 'Snapshot']]),
      ['people', 'People', [['records', 'Records'], ['manpower', 'Manpower'], ['coverage', 'Coverage']]],
      ['team', 'Board'], ['war', 'WAR']];
    return t.map(([k, l, kids]) => kids ? [k, l, kids.filter(([x]) => ok(x))] : [k, l]).filter(([k, , kids]) => kids ? kids.length : ok(k)); };
  // Every view the Team tab holds, flat (the shell uses it to know the Team tab is open).
  const statusSubs = () => teamTabs().flatMap(([k, l, kids]) => kids ? kids.map(([x, y]) => [x, y]) : [[k, l]]);
  const tabOfView = (v) => teamTabs().find(([k, , kids]) => kids ? kids.some(([x]) => x === v) : k === v);
  // Team pages share one bar; Team settings sits at its end so a lead finds it from any Team page.
  const tsetUnit = () => { if (!isLead()) return 0; const id = leadUnitsOf(S.me, S.hat)[0]; return id && canEditDash(id) ? num(id) : 0; };
  const statusSeg = (g) => {
    if ((g || 'status') !== 'status') return `<div class="seg statseg">${(tabGroups()[g] || []).map(([k, l]) => `<button type="button" data-nav="${k}" aria-selected="${S.view === k}">${l}</button>`).join('')}</div>`;
    const cur = tabOfView(S.view), mem = lastSub();
    const top = `<div class="seg statseg" role="tablist" aria-label="Team pages">${teamTabs().map(([k, l, kids]) => { const on = cur && cur[0] === k, vis = kids ? kids.filter(x => !x[2]) : null;
      const go = kids ? (on ? S.view : (vis.some(([x]) => x === mem['sub:' + k]) ? mem['sub:' + k] : vis[0][0])) : k;
      return `<button type="button" role="tab" data-nav="${go}" data-tab="${k}"${kids ? ` data-kids="${kids.map(([x]) => x).join(' ')}"` : ''} aria-selected="${!!on}">${l}</button>`; }).join('')}</div>`;
    const vis = cur && cur[2] ? cur[2].filter(x => !x[2]) : [];
    const sub = vis.length > 1 && !(cur[2].find(([x]) => x === S.view) || [])[2] ? `<div class="seg subseg" role="tablist" aria-label="${esc(cur[1])} pages">${vis.map(([k, l]) => `<button type="button" role="tab" data-nav="${k}" aria-selected="${S.view === k}">${l}</button>`).join('')}</div>` : '';
    const u = tsetUnit();
    return `<div class="statbar">${top}${u ? `<button type="button" class="btn sm" id="seg-tset" data-act="tset" data-id="${u}" title="Work days, days off, roll call, accounts and areas for ${esc(unitTitle(u))}">Team settings</button>` : ''}</div>${sub}`; };

