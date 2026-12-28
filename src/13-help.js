  // ----- Help: how Echelon works and what its words mean (user menu, or press ?) -----
  const HELP_PAGES = [
    ['My dashboard', 'Your work, one thing at a time. Do this next is the most important open item: your leads\' priorities first, then your own order. New for you lists what others did to your work since your last visit, and a blue dot marks tasks you have not opened since.'],
    ['Team', 'Leads see their teams here on six pages: Overview, Tasks (Your people and All open tasks), Workload, People (Records, Manpower and Coverage), Board and WAR. Print snapshot on Overview gives one page for a staff meeting. Workers open My team from their round menu: their team, their lead and who is out.'],
    ['Records', 'Under Team > People. Each person\'s accounts, feedback sessions, additional duties and upgrade training, and who still owes what.'],
    ['Snapshot', 'Under Team. One page per team for a staff meeting: accounts, checklists, feedback, training, roll call and overdue work.'],
    ['Calendar', 'Leave, TDY, appointments and other time away. Others see that you are out, never why.'],
    ['Groups', 'Interest groups, booster clubs and help boards. Post notes, reply, and press Take it on to turn a request into a task on your dashboard.'],
    ['Accountability', 'Roll call. Leads see who has checked in and who is missing, at the times the team set.'],
    ['Recall', 'A lead asks everyone in a team and the teams under it to say where they are (or, for an alert, to confirm they read it). A red bar stays on every page until you answer. Leads see who answered on Accountability, Recall.'],
    ['My log', 'Your record of finished work and wins, ready for the WAR (weekly activity report) and your evaluation.'],
    ['Suggestions', 'Report a problem, ask for a feature or ask a question. Only you and the Echelon admins see what you send.'],
    ['Org chart', 'For leads who set things up: the org chart, teams, seats, the roster import and team settings.']
  ];
  const HELP_WORDS = [
    ['Task', 'One piece of work for one person, or for a seat.'],
    ['Big goal (Intent)', 'A goal from a lead, with the end state they want. It gets handed out in pieces to the people below.'],
    ['Hand out', 'Pass a task down: pick Teams (each team supervisor gets it), People, or One person, then write one or more tasks. Your task stays on your dashboard and shows their progress.'],
    ['Hand out in pieces', 'Turn one task into pieces for different people. The task shows how many pieces are done.'],
    ['Task for a whole team', 'Sent to everyone on a team. Each person gets their own copy to finish.'],
    ['Question (RFI)', 'Request for information: a question sent to a team. Each person picks an answer.'],
    ['Seat', 'A job, like team lead or deputy. Work given to a seat follows whoever holds it, so it is not lost when people move.'],
    ['Lane', 'The kind of work: Mission, Readiness, Training, Equipment, Admin and so on. Focus and the Workload page use it.'],
    ['Size (points)', 'How big a task is: 1 is about an hour, 2 half a day, 3 a day, 5 a few days, 8 a week. Bigger than that, hand it out in pieces.'],
    ['Steps', 'Your own to-do steps inside a task. They do not go to anyone else. To give part of a task to someone, use Hand out.'],
    ['Checklist', 'Something everyone on a team has to do, like Annual CBTs. Each person ticks off their own items.'],
    ['Focus', 'A lane your lead moves up on everyone\'s dashboard until a set date, with a note saying why.'],
    ['Goal', 'Something a team is working toward. It follows several tasks and shows their combined progress.'],
    ['Top priority', 'Work the commander or NCOIC marked as a top priority. It goes to the top of dashboards and of Team > Tasks > All open tasks.'],
    ['Watch item (RAG)', 'Something leaders keep an eye on, rated Red, Amber or Green.'],
    ['WAR', 'Weekly activity report: the wins and work each team sends up the chain.'],
    ['Kudos', 'A thank-you for a finished task. It shows in the person\'s dashboard and log.'],
    ['Take it on', 'Claim a request posted in a group. It becomes a task on your dashboard.'],
    ['DEROS', 'Date eligible for return from overseas: when someone is due to leave the base.'],
    ['Coverage', 'Who fills a seat while the person who holds it is out.'],
    ['Workload check-in (test)', 'When an admin turns it on, everyone taps Good, Busy or Too much once a week. Echelon learns each person\'s usual week from those answers and shows leads who is Busy or Too much.']
  ];
  const HELP_TIPS = [
    'Start each week on Team > Overview. Red and amber counts are clickable and take you straight to the tasks behind them.',
    'Hand work to the people directly under you and let them pass it down. Tick Show everyone under me only when you need to skip a level.',
    'Use a task for a whole team to send one thing to everyone on it, and untick types (for example Civilian) or people who should not get it.',
    'Set priorities on the Tasks page so everyone sees the same order. People can still reorder their own list.',
    'Check Workload before giving out more. Amber and red mean that person is already near or over their weekly points.',
    'Turn on roll call at the level that takes it. If you take it for your boss\'s teams, use Move roll call up in Team settings, or have a site owner add you as someone who can take it.',
    'Link the org box calendar in Team settings so appointments fill in roll call by themselves.',
    'Put the week\'s news, goals and countdowns on the team board and pin them, so they show on everyone\'s My dashboard.',
    'After Done, press Add to weekly report on the message at the bottom and write one line on the impact. The weekly recap and the WAR pull from those lines.',
    'Use Recall when you need everyone to answer fast. Their screens show a red bar until they reply, and you see answers live.',
    'Send problems and ideas from the Suggestions tab. Admins see them in one place and reply there.'
  ];
  // How do I: the everyday jobs for the reader's role, in order, before the reference pages.
  const HOW_W = [['See what to do next', 'My dashboard. Do this next is on top; Up next has the rest in order.'],
    ['Finish a task', 'Press Done. Then Add to weekly report and write one line on what changed because of it.'],
    ['Say I am stuck', 'Open the task with Details, press It is blocked and say what you are waiting on.'],
    ['Tell my supervisor something about a task', 'Open it with Details and write in Comment. They see it in New for you.'],
    ['Put leave or an appointment in', 'Calendar, then Add. Others see that you are out, never why.'],
    ['Log something I did that was not a task', 'My log, Log an accomplishment.'],
    ['Find my supervisor and team', 'The round menu at the top right, My team.']];
  const HOW_L = [['Give someone a new task', '+ New, then One person. The names under it have the most room.'], ['Send a task down through my supervisors', '+ New, then Teams. Each supervisor gets it due a work day before you.'],
    ['Pass on work that came down to me', 'Press Hand out on the row that says From. Team, Tasks, Needs you lists all of it.'],
    ['Send one thing to everyone', '+ New, then Everyone. Each person gets their own copy.'],
    ['See who is buried or has room', 'Team, Workload. Suggested moves shows what to shift and to whom.'],
    ['Follow up on late work', 'Team, Overview, Needs attention. Open a task to comment or see its whole timeline.'],
    ['See every team under me', 'Team, Overview, Everyone below.'],
    ['Finish my own work', 'My dashboard, same as everyone: Done on the top card.']];
  const helpModal = () => `<div class="veil" id="ech-veil"><div class="modal help">
      <div class="ch"><h3 id="hp-h">How Echelon works</h3><div class="row"><button type="button" class="btn sm pri" data-guideopen="1" id="hp-full">Full guide</button>${S.guideId ? `<a class="btn sm" href="${esc(appUrl('Echelon-Guide'))}" target="_blank" rel="noopener" id="hp-guide">Guide page</a>` : ''}${fbUrl() ? `<a class="btn sm" href="${esc(fbUrl())}" target="_blank" rel="noopener">Send feedback</a>` : ''}<button type="button" class="btn sm" id="hp-close">Close</button></div></div>
      <div class="ch" style="margin:4px 0 6px"><h4 style="margin:0">How do I...</h4>${S.me && num(S.me.Id) && !testPerson() ? '<button type="button" class="btn sm pri" data-qs-open="1" id="hp-qs">Start the quick start again</button>' : ''}</div>
      <dl class="hp-dl hp-how">${(isLead() ? HOW_L : HOW_W).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <h4>Where things are</h4>
      <div class="hp-grid">${HELP_PAGES.map(([k, v]) => `<div><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join('')}</div>
      ${isLead() ? `<h4>Tips for supervisors</h4><ul class="hp-tips">${HELP_TIPS.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <h4>Words you will see</h4>
      <dl class="hp-dl">${HELP_WORDS.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <h4>Keyboard</h4>
      <dl class="hp-dl"><dt>/</dt><dd>Search everything</dd><dt>?</dt><dd>Open this help</dd><dt>Esc</dt><dd>Close a window or menu</dd><dt>Arrow keys</dt><dd>Move through an open menu</dd></dl>
    </div></div>`;

  // ----- Keyboard and screen readers -----
  // Each render replaces the page, so remember what had focus and put it back afterwards.
  const focusKey = (el) => {
    if (!el || el === document.body || !root.contains(el)) return '';
    if (el.id) return '#' + CSS.escape(el.id);
    const ds = ['act', 'nav', 'id', 'gopen', 'qmove', 'key', 'sub', 'tcard'].filter(k => el.dataset && el.dataset[k] != null);
    return ds.length ? ds.map(k => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(el.dataset[k])}"]`).join('') : '';
  };
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  const a11y = { opener: '', wasModal: false };
  const a11yBefore = () => ({ key: focusKey(document.activeElement), modal: !!root.querySelector('#ech-veil') });
  /* Segmented buttons mark the picked one with aria-selected, which a screen reader only understands on a tab. So every such button
     is a tab and its row a tablist, whatever drew it (a full render, a window, or a handler that rebuilds part of the page). */
  const segRoles = () => {
    root.querySelectorAll('button[aria-selected]:not([role])').forEach(b => b.setAttribute('role', 'tab'));
    root.querySelectorAll('[role=tab]').forEach(b => { const p = b.parentElement, r = p && p.getAttribute('role'); if (p && r !== 'tablist' && (!r || r === 'group' || r === 'radiogroup')) p.setAttribute('role', 'tablist'); });
  };
  let segQ = false;
  try { new MutationObserver(() => { if (segQ) return; segQ = true; queueMicrotask(() => { segQ = false; segRoles(); }); }).observe(root, { childList: true, subtree: true }); } catch (e) {}
  const a11yAfter = (pre) => {
    const m = root.querySelector('#ech-veil .modal');
    if (m) {
      m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      const h = m.querySelector('h2, h3, h4'); if (h) { if (!h.id) h.id = 'ech-dlg-h'; m.setAttribute('aria-labelledby', h.id); }
    }
    if (m && !pre.modal) a11y.opener = pre.key; // a window just opened: remember what opened it
    const back = !m && pre.modal ? a11y.opener : pre.key;
    let el = null; try { el = back ? root.querySelector(back) : null; } catch (e) {}
    if (m && !m.contains(el)) { if (document.activeElement && m.contains(document.activeElement)) return; const h = m.querySelector('[aria-labelledby] h2, h2, h3, h4') || m; h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); return; }
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  };
  // Tab stays inside an open window; arrow keys move through an open menu.
  document.addEventListener('keydown', (e) => {
    if (!S.me || !root.isConnected) return;
    const m = root.querySelector('#ech-veil .modal');
    if (e.key === 'Tab' && m) {
      const f = [...m.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null); if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
      return;
    }
    const d = e.target && e.target.closest && e.target.closest('details.mnu');
    if (d && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      const items = [...d.querySelectorAll('.mnu-p button:not([disabled]), .mnu-p a[href], .mnu-p input, .mnu-p select')].filter(x => x.offsetParent !== null);
      if (!d.open) { if (e.key !== 'ArrowDown') return; d.open = true; }
      if (!items.length) return; e.preventDefault();
      const i = items.indexOf(document.activeElement);
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
      items[n].focus(); return;
    }
    if (e.key === 'Escape' && d) { d.open = false; const s = d.querySelector('summary'); if (s) s.focus(); return; }
    const typing = e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable);
    if (typing || e.ctrlKey || e.metaKey || e.altKey || m) return;
    if (e.key === '/') { const s = $('ech-srch'); if (s) { e.preventDefault(); s.focus(); s.select(); } }
    else if (e.key === '?') { e.preventDefault(); S.modal = { type: 'help' }; render(); }
  });
  // Messages like "Saved" are read out by screen readers.
  const announce = (msg) => {
    let l = document.getElementById('ech-live');
    if (!l) { l = document.createElement('div'); l.id = 'ech-live'; l.setAttribute('role', 'status'); l.setAttribute('aria-live', 'polite'); l.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0'; document.body.appendChild(l); }
    l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 60);
  };
