// Tests: moving roll call up, admins list, Update now, the Feedback tab (and Zomello), Find boxes, big teams on their own row, supervisor tips.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- update-feedback).
module.exports = async (h) => {
  const { pg, ok, as, people, mock, idle, tab, units, M, boxOf, SCHEMA } = h;
  if (!mock.lists.Ech_Feedback) mock.lists.Ech_Feedback = { fields: ['Title', 'Id', ...SCHEMA.Ech_Feedback], items: [] };
  const UN = mock.lists.Ech_Units.items, cfg = (id) => JSON.parse(UN.find(u => u.Id === id).Settings || '{}');
  const keep = { wc: UN.find(u => u.Id === units.wc.Id).Settings, ta: UN.find(u => u.Id === units.ta.Id).Settings };

  // ----- Roll call set up at the wrong level: move it up -----
  UN.find(u => u.Id === units.ta.Id).Settings = JSON.stringify(Object.assign(cfg(units.ta.Id), { acct: { on: true, mode: 'day', lateTo: 'none' } }));
  UN.find(u => u.Id === units.wc.Id).Settings = JSON.stringify(Object.assign(cfg(units.wc.Id), { acct: { on: false } }));
  await as(people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]').catch(() => {});
  ok(!!(await pg.$(`#ac-new option[value="${units.wc.Id}"]`)), 'roll call: Set up roll call for another team lists teams without it');
  await pg.selectOption('#ac-unit', String(units.ta.Id)).catch(() => {}); await pg.click(`[data-act=tset][data-id="${units.ta.Id}"]`);
  pg.once('dialog', d => d.accept()); await pg.click('#ts-up'); await idle();
  ok(cfg(units.wc.Id).acct.on && !cfg(units.ta.Id).acct.on && cfg(units.wc.Id).acct.mode === 'day', 'roll call: Move roll call up turns it on above with the same settings and off here');
  UN.find(u => u.Id === units.wc.Id).Settings = keep.wc; UN.find(u => u.Id === units.ta.Id).Settings = keep.ta;

  // ----- Admin: who the admins are; Update now -----
  await as(people.morgan.Email); await tab('admin'); await pg.waitForSelector('#acc-re');
  ok(/Echelon admins \(site owners, 1\)/.test(await pg.textContent('#acc-card')) && !!(await pg.$('#ad-test')), 'admin: lists the site owners, and test mode is there for them');
  const keepAR = JSON.parse(JSON.stringify(mock.lists.AppRegistry.items)), AR = () => mock.lists.AppRegistry.items;
  // The site serves Echelon in pieces (scripts/split-app.js) and the starter as app/echelon.html, with its version line.
  const { split } = require('../../scripts/split-app.js'), sp = split("<div id=\"ech\"></div><script>const ECH_VERSION = 'v9.9.9';</script>", 'v9.9.9');
  mock.updInfo = { version: 'v9.9.9', parts: sp.total, changes: [{ v: 'v9.9.9', items: ['Newest thing'] }] };
  mock.updFiles = Object.assign({ 'echelon-parts.json': JSON.stringify({ version: 'v9.9.9', sha: sp.sha, total: sp.total }) }, ...sp.parts.map((p, i) => ({ [`echelon-part-${i + 1}.html`]: p })));
  mock.updApp = "<!-- ECH_VERSION = 'v9.9.9' -->\n" + h.read('starter.html'); mock.updLists = '<div id="echl"></div>';
  await pg.click('#upd-go'); await pg.waitForSelector('#upd-install');
  pg.once('dialog', d => d.accept()); await pg.click('#upd-install'); await pg.waitForSelector('#upd-done', { timeout: 5000 }).catch(() => {});
  const it = (t) => AR().find(x => x.Title === t) || {};
  ok(/id="ech-start"/.test(it('Echelon').Payload) && /^<!--ech-part 1\/1 v9\.9\.9 /.test(it('Echelon-Part-1').Payload) && it('Echelon-Lists').Payload === '<div id="echl"></div>', 'Update now: saves the starter, the new piece and the list checker into AppRegistry');
  ok(AR().filter(x => /^Echelon-Part-([2-9]|\d\d)$/.test(x.Title)).every(x => !x.Payload), 'Update now: pieces an older, longer version left behind are emptied');
  ok(/#autofix$/.test(await pg.getAttribute('#upd-lists', 'href')), 'Update now: then opens the list checker to add what is missing');
  mock.lists.AppRegistry.items = keepAR; mock.updInfo = null; mock.updApp = null; mock.updLists = null; mock.updFiles = null;

  // ----- Feedback tab -----
  await as(people.ashby.Email); await pg.click('[data-nav=feedback]');
  await pg.selectOption('#fb-kind', 'Bug'); await pg.fill('#fb-title', 'Button does nothing'); await pg.fill('#fb-det', 'Steps here'); await pg.click('#fb-send'); await idle();
  const fb = mock.lists.Ech_Feedback.items.find(x => x.Title === 'Button does nothing');
  ok(fb && fb.Kind === 'Bug' && fb.FromEmail === people.ashby.Email.toLowerCase() && fb.Status === 'New', 'feedback: anyone can send it from inside Echelon');
  await as(people.morgan.Email);
  ok(/Suggestions\s*\d/.test(await pg.textContent('.e-nav [data-nav=feedback]')), 'feedback: admins see how many are new');
  await pg.click('[data-nav=feedback]'); await pg.selectOption(`[data-fbst="${fb.Id}"]`, 'Done'); await pg.fill(`[data-fbrep="${fb.Id}"]`, 'Fixed it'); await pg.click(`[data-fbsave="${fb.Id}"]`); await idle();
  ok(fb.Status === 'Done' && fb.Reply === 'Fixed it', 'feedback: admins mark and reply');
  await as(people.ashby.Email); await pg.click('[data-nav=feedback]'); await pg.click('[data-fbf=all]');
  ok(/Fixed it/.test(await pg.textContent('main')), 'feedback: the sender sees the reply');
  const st = mock.lists.Ech_Settings.items[0], keepCfg = st.Config;
  st.Config = JSON.stringify(Object.assign(JSON.parse(st.Config || '{}'), { feedback: 'https://zomello.example.com/b/abc' }));
  await as(people.morgan.Email); await pg.click('[data-nav=feedback]');
  ok(!!(await pg.$('#fb-zm')), 'feedback: a Zomello link gives admins Send to Zomello');
  st.Config = JSON.stringify(Object.assign(JSON.parse(keepCfg || '{}'), { feedback: 'https://zomello.example.com/form/abc' }));
  mock.lists.Ech_Feedback.items.push({ Id: 900, Title: 'Dark mode please', Kind: 'Feature', Details: 'Night shift', FromName: 'SrA Test', FromEmail: 'x@us.af.mil', Status: 'New', Reply: null, RepliedBy: null });
  await as(people.morgan.Email); await pg.click('[data-nav=feedback]'); await pg.click('#fb-zm'); await idle(); await pg.waitForTimeout(500);
  const zg = (mock.zmGot || [])[0] || {};
  ok(zg.what === 'Dark mode please' && zg.answers && zg.answers.q1 === 'Feature' && zg.source === 'echelon' && mock.lists.Ech_Feedback.items.find(x => x.Id === 900).Status === 'Seen', 'feedback: sends new feedback to a Zomello form as cards, with its type');
  ok(zg.answers && zg.answers.q2 === 'Night shift', 'feedback: the details someone wrote fill the form\'s details question, not a "Sent from Echelon" filler');
  // Sending a suggestion puts it on the Zomello board right away, and nobody who sends one sees Zomello anywhere.
  await as(people.ashby.Email); await pg.click('[data-nav=feedback]');
  ok(!/zomello/i.test(await pg.textContent('#ech')) && !/feedback form/.test(await pg.textContent('main')) && (await pg.$eval('#fb-link', e => e.tagName)) === 'BUTTON', 'feedback: with a Zomello form, the sender sees no Zomello, no outside form, and Send a suggestion stays in Echelon');
  const zn = (mock.zmGot || []).length;
  await pg.fill('#fb-title', 'Bigger calendar text'); await pg.fill('#fb-det', 'Hard to read on the small laptops'); await pg.click('#fb-send'); await idle(); await pg.waitForTimeout(400);
  const zs = (mock.zmGot || [])[zn] || {}, zi = mock.lists.Ech_Feedback.items.find(x => x.Title === 'Bigger calendar text');
  ok(zs.what === 'Bigger calendar text' && zs.answers && zs.answers.q2 === 'Hard to read on the small laptops' && zi && zi.Status === 'Seen', 'feedback: Send puts the suggestion on the Zomello board by itself, with the words, and saves it as Seen');
  mock.zmDown = true;
  await pg.fill('#fb-title', 'Offline idea'); await pg.click('#fb-send'); await idle(); await pg.waitForTimeout(400); mock.zmDown = false;
  const zo = mock.lists.Ech_Feedback.items.find(x => x.Title === 'Offline idea');
  ok(zo && zo.Status === 'New' && /Sent\. Thank you/.test(await pg.textContent('body')), 'feedback: when the form cannot be reached the suggestion is still saved, as New, and the sender sees no error');
  await as(people.morgan.Email); await pg.click('[data-nav=feedback]');
  ok(!!(await pg.$('#fb-zm')) && /could not reach it/.test(await pg.textContent('main')), 'feedback: admins can still send the ones that did not get through');
  mock.lists.Ech_Feedback.items = mock.lists.Ech_Feedback.items.filter(x => x !== zi && x !== zo);
  st.Config = keepCfg;

  // ----- Find box on long people lists -----
  await pg.click('.e-new'); await pg.check('#nt-ownall').catch(() => {});
  const who = M().find(m => !m.DepartedOn && m.Id !== people.morgan.Id && m.UnitId === units.ta.Id), last = who.Title.split(' ').pop();
  await pg.fill('#nt-owner-wrap .combo-in', last);
  ok(await pg.$$eval('#nt-owner-wrap .combo-list [role=option]', (o, l) => o.length > 0 && o.every(x => x.textContent.includes(l)), last), 'find box: typing in a long dropdown narrows it');
  await pg.press('#nt-owner-wrap .combo-in', 'Enter');
  ok(await pg.inputValue('#nt-owner') === String(who.Id) || (await pg.$eval('#nt-owner', s => s.selectedOptions[0].textContent)).includes(last), 'find box: Enter picks the match');
  await pg.uncheck('#nt-ownall').catch(() => {});

  // ----- Org chart: a team far bigger than its sister teams does not squeeze them -----
  const MEMS = mock.lists.Ech_Members.items, base = MEMS.reduce((n, m) => Math.max(n, m.Id), 0);
  for (let i = 1; i <= 16; i++) MEMS.push({ Id: base + i, Title: `Amn Temp${i}`, Email: `temp${i}@us.af.mil`, UnitId: units.ta.Id, TeamName: 'Team A', RoleLevel: 'Member' });
  await as(people.morgan.Email); await tab('org');
  ok(await pg.$$eval(`.okids > .obox`, bs => bs.every(b => b.getBoundingClientRect().width >= 200)), 'org chart: next to a much bigger team, the small ones keep their width');
  mock.lists.Ech_Members.items = MEMS.filter(m => m.Id <= base);

  // ----- Supervisor tips in Help -----
  await as(people.morgan.Email); await pg.keyboard.press('?');
  ok(!!(await pg.$('.hp-tips li')), 'help: supervisors get tips');
  await pg.click('#hp-close').catch(() => {});
};
