  // ----- New for you: what others did to your work since your last visit -----
  // No email or Teams alerts, so the queue says what changed. Kept in this browser (localStorage):
  // last = when you last opened Echelon, read = when you last opened each task.
  const newsKey = () => 'ech-news-' + num(S.me.Id);
  const newsStore = () => { try { return JSON.parse(localStorage.getItem(newsKey()) || '{}'); } catch (e) { return {}; } };
  const newsSave = (o) => { try { localStorage.setItem(newsKey(), JSON.stringify(o)); } catch (e) {} };
  // The start of this visit's "new" window stays the same across refreshes in one browser tab.
  const newsSince = () => {
    const id = num(S.me.Id); if (S._ns && S._ns.id === id) return S._ns.at;
    let at = null; try { at = sessionStorage.getItem('ech-since-' + id); } catch (e) {}
    if (!at) {
      const st = newsStore();
      at = st.last || new Date(Date.now() - 3 * 864e5).toISOString(); // first visit: the last 3 days
      if (!st.first) st.first = at;
      st.last = new Date().toISOString(); newsSave(st);
      try { sessionStorage.setItem('ech-since-' + id, at); } catch (e) {}
    }
    S._ns = { id, at }; return at;
  };
  const tms = (s) => { const n = Date.parse(s || ''); return isNaN(n) ? 0 : n; };
  const byMe = (a) => { a = String(a || ''); return [S.me && S.me.Title, S.realMe && S.realMe.Title].filter(Boolean).some(x => a === x || a.startsWith(x + ' (')); };
  const agoTxt = (s) => {
    const m = Math.round((Date.now() - tms(s)) / 60000);
    if (m < 2) return 'just now'; if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24); return d === 1 ? 'yesterday' : `${d} days ago`;
  };
  // What each kind of update means to the person who owns the task, or who handed it out.
  const NEWS_MINE = { Created: 'gave you', Delegated: 'gave you', Reassigned: 'gave you', Comment: 'commented on', Kudos: 'sent you kudos for', Priority: 'changed the priority of', 'Move up agreed': 'agreed to move up', 'Move up declined': 'kept the order of', Edited: 'edited', 'Bulk edit': 'edited' };
  const NEWS_OUT = { Comment: 'commented on', Answer: 'answered', 'Status: Done': 'finished', 'Status: Blocked': 'is blocked on', 'Status: In Progress': 'started', Returned: 'handed back' };
  const newsPhrase = (u, t) => {
    if (!t || byMe(u.AuthorName)) return '';
    if (num(t.OwnerMemberId) === num(S.me.Id)) return NEWS_MINE[u.Title] || '';
    if (num(t.DelegatedById) === num(S.me.Id)) return NEWS_OUT[u.Title] || '';
    return '';
  };
  // A task passed down twice reached you from the last person only, so only the newest "gave you" counts for each task.
  const newsTaskItems = (after) => { const gave = new Map();
    (S.updates || []).forEach(u => { if (num(u.TaskId) && NEWS_MINE[u.Title] === 'gave you' && tms(u.CreatedAt) > tms((gave.get(num(u.TaskId)) || {}).CreatedAt)) gave.set(num(u.TaskId), u); });
    return (S.updates || []).filter(u => num(u.TaskId) && tms(u.CreatedAt) > after && !(NEWS_MINE[u.Title] === 'gave you' && gave.get(num(u.TaskId)) !== u))
    .map(u => { const t = taskById(num(u.TaskId)); const v = newsPhrase(u, t); return v ? { at: u.CreatedAt, who: String(u.AuthorName || 'Someone').replace(/ \(testing as .*\)$/, ''), verb: v, t, note: u.Title === 'Comment' || u.Title === 'Answer' || u.Title === 'Kudos' ? u.Note : '' } : null; })
    .filter(Boolean); };
  const newsPostItems = (after) => {
    const mineG = new Set(myGroups().map(g => num(g.Id))), myPosts = new Set((S.gposts || []).filter(p => num(p.AuthorId) === num(S.me.Id)).map(p => num(p.Id)));
    const grp = (id) => (S.groups || []).find(x => num(x.Id) === num(id)) || {}, out = [], quiet = new Map();
    (S.gposts || []).filter(p => mineG.has(num(p.GroupId)) && num(p.AuthorId) !== num(S.me.Id) && tms(p.CreatedAt) > after).forEach(p => {
      // Replies to you and urgent notes get their own line; other posts are counted per group.
      if (myPosts.has(num(p.ReplyTo))) out.push({ at: p.CreatedAt, who: p.AuthorName || 'Someone', verb: 'replied to your post in', g: grp(p.GroupId), note: p.Body });
      else if (!num(p.ReplyTo) && yes(p.Urgent)) out.push({ at: p.CreatedAt, who: p.AuthorName || 'Someone', verb: 'posted an urgent note in', g: grp(p.GroupId), note: p.Body });
      else if (!num(p.ReplyTo)) { const k = num(p.GroupId), q = quiet.get(k) || { n: 0, at: '', who: p.AuthorName }; q.n++; if (tms(p.CreatedAt) > tms(q.at)) { q.at = p.CreatedAt; q.who = p.AuthorName; } quiet.set(k, q); }
    });
    quiet.forEach((q, k) => out.push({ low: 1, at: q.at, who: q.n > 1 ? `${q.n} new posts` : (q.who || 'Someone'), verb: q.n > 1 ? 'in' : 'posted in', g: grp(k), note: '' }));
    return out;
  };
  const newsItems = () => { if (!S.me) return []; const after = tms(newsSince()); return newsTaskItems(after).concat(newsPostItems(after)).sort((a, b) => (a.low || 0) - (b.low || 0) || tms(b.at) - tms(a.at)); }; // your work, replies and urgent notes first; group chatter last

  // A dot on tasks with news you have not opened yet.
  const newsRead = (tid) => { const st = newsStore(); st.read = st.read || {}; st.read[num(tid)] = new Date().toISOString(); const ks = Object.keys(st.read); if (ks.length > 400) ks.sort((a, b) => st.read[a].localeCompare(st.read[b])).slice(0, ks.length - 400).forEach(k => delete st.read[k]); newsSave(st); S._unr = null; };
  const unreadSet = () => {
    if (S._unr && S._unr.u === S.updates && S._unr.id === num(S.me.Id)) return S._unr.set;
    newsSince(); const st = newsStore(), read = st.read || {}, first = tms(st.first), set = new Set();
    (S.updates || []).forEach(u => { const tid = num(u.TaskId); if (!tid || set.has(tid) || tms(u.CreatedAt) <= Math.max(first, tms(read[tid]))) return; if (newsPhrase(u, taskById(tid))) set.add(tid); });
    S._unr = { u: S.updates, id: num(S.me.Id), set }; return set;
  };
  const unreadDot = (tid) => S.me && unreadSet().has(num(tid)) ? '<span class="udot" title="New since you last opened it" role="img" aria-label="New activity"></span>' : '';

  const newsCard = () => {
    const all = newsItems(); if (!all.length) return '';
    const line = (x) => `<li><span class="nw-who">${esc(x.who)}</span> ${esc(x.verb)} ${x.t ? `<button type="button" class="lnk" data-act="openModal" data-id="${x.t.Id}">${esc(x.t.Title)}</button>` : `<button type="button" class="lnk" data-gopen="${num(x.g.Id)}">${esc(x.g.Title || 'a group')}</button>`}
      <span class="muted nw-at">${agoTxt(x.at)}</span>${x.note ? `<div class="muted nw-note">${esc(String(x.note).slice(0, 140))}</div>` : ''}</li>`;
    const top = S.newsAll ? all : all.slice(0, 4), more = all.length - top.length;
    return `<section class="card news" aria-label="New for you"><div class="ch"><div><h3>New for you <span class="nbadge">${all.length}</span></h3><div class="muted nw-why">The number on My dashboard counts these.</div></div><button type="button" class="btn sm" id="nw-seen" title="Clear this list. Dots stay on tasks until you open them.">Got it</button></div>
      <ul class="nw">${top.map(line).join('')}</ul>
      ${more ? `<button type="button" class="lnk nw-more" id="nw-all">Show ${more} more</button>` : ''}</section>`;
  };
  const newsSeen = () => { const id = num(S.me.Id), at = new Date().toISOString(); try { sessionStorage.setItem('ech-since-' + id, at); } catch (e) {} S._ns = { id, at }; S.newsAll = false; };

