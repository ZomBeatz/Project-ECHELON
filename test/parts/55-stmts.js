// Tests: Write statements on My log (a prompt for the person's own AI, EPB or award), segmented buttons read as tabs,
// no buttons inside a fold's summary on the Org chart, and dates on the My calendar card's Coming up.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- stmts).
module.exports = async (h) => {
  const { pg, ok, as, people, tab, day, M, addTask, own, idle } = h;
  const mem = (k) => M().find(m => m.Id === people[k].Id);
  const ash = mem('ashby'), cal = mem('calloway'), last = (m) => String(m.Title).split(' ').pop();
  const rk = (m) => String(m.Title).split(' ')[0];
  const done = (n) => new Date(Date.now() - n * 864e5).toISOString();

  /* ===== Write statements ===== */
  addTask(Object.assign(own(ash), { Title: 'Rebuilt the spare switch stock list', Details: 'Found 14 unused switches, saved 9000 dollars', Status: 'Done', CompletedAt: done(3), LogCategory: 'Mission' }));
  addTask(Object.assign(own(ash), { Title: 'Taught the new CBT block to the flight', Details: 'Got 18 people current before the deadline', Status: 'Done', CompletedAt: done(4), LogCategory: 'Training' }));
  addTask(Object.assign(own(ash), { Title: 'Marked secret outage plan', Details: 'CUI details here', Status: 'Done', CompletedAt: done(5), LogCategory: 'Mission', IsCUI: true }));
  addTask(Object.assign(own(ash), { Title: 'Ran the vault inventory', Status: 'Done', CompletedAt: done(6), LogCategory: 'Admin', DelegatedById: cal.Id, DelegatedByName: cal.Title }));
  await as(ash.Email); await tab('log'); await pg.waitForSelector('#lg-ps');
  ok(!!(await pg.$('#lg-ps')), 'statements: My log has Write statements');
  await pg.click('#lg-ps'); await pg.waitForSelector('.modal.ps');
  const prompt = () => pg.$eval('#ps-prompt', t => t.value);
  let p = await prompt();
  ok(/Enlisted Performance Brief/.test(p) && /Executing the Mission; Leading People; Managing Resources; Improving the Unit/.test(p) && /350 characters/.test(p), 'statements: an EPB prompt asks for the four Major Performance Areas, 350 characters each');
  ok(/Rebuilt the spare switch stock list \| Impact: Found 14 unused switches/.test(p) && /Taught the new CBT block/.test(p), 'statements: the prompt lists My log items with their impact');
  ok(!/Marked secret outage plan/.test(p) && !!(await pg.$('#ps-cui')), 'statements: CUI items stay out until ticked in');
  ok(!new RegExp('\\b' + last(ash) + '\\b').test(p) && p.includes(`member (rank: ${rk(ash)})`), 'statements: no names go in, only the rank');
  ok(/do not invent numbers/i.test(p) && /\[add number\]/.test(p) && /Not used/.test(p), 'statements: the AI is told to use only the facts given and mark missing numbers');
  await pg.check('#ps-cui'); await idle();
  ok(/\[CUI\] Marked secret outage plan/.test(await prompt()), 'statements: ticking CUI puts those items in, marked CUI');
  await pg.click('[data-psfor=award]'); await idle();
  p = await prompt();
  ok(/AF Form 1206/.test(p) && /Leadership and Job Performance in Primary Duty/.test(p) && !/350 characters/.test(p), 'statements: Award builds an AF Form 1206 prompt with the award categories');
  ok((await pg.getAttribute('[data-psfor=award]', 'aria-selected')) === 'true', 'statements: the picked kind shows as picked');
  await pg.click('#md-close'); await idle();
  await pg.selectOption('#lg-fcat', 'Training'); await idle();
  await pg.click('#lg-ps'); await pg.waitForSelector('.modal.ps');
  p = await prompt();
  ok(/Taught the new CBT block/.test(p) && !/Rebuilt the spare switch/.test(p) && /1 item\)/.test(p), 'statements: the prompt follows the category picked on My log');
  await pg.click('#md-close'); await idle(); await pg.selectOption('#lg-fcat', 'All'); await idle();
  // Work you led: the rank of who did it, never the name.
  await as(cal.Email); await tab('log'); await pg.waitForSelector('#lg-ps'); await pg.click('#lg-ps'); await pg.waitForSelector('.modal.ps');
  p = await prompt();
  ok(p.includes(`Work they led: a ${rk(mem('ashby'))} finished "Ran the vault inventory"`) && !new RegExp('\\b' + last(ash) + '\\b').test(p), 'statements: work you led says the rank of who did it, not their name');
  await pg.click('#md-close'); await idle();

  /* ===== Segmented buttons are tabs to a screen reader ===== */
  const bare = () => pg.$$eval('#ech button[aria-selected]:not([role])', xs => xs.length);
  const badParent = () => pg.$$eval('#ech [role=tab]', xs => xs.filter(b => (b.parentElement.getAttribute('role') || '') !== 'tablist').length);
  await tab('schedule'); await idle();
  ok(await bare() === 0 && await badParent() === 0, 'a11y: Calendar view buttons are tabs in a tablist');
  await tab('log'); await idle(); await pg.click('#lg-ps'); await pg.waitForSelector('.modal.ps');
  ok(await bare() === 0 && await badParent() === 0, 'a11y: buttons in a window are tabs too');
  await pg.click('#md-close'); await idle();

  /* ===== No button inside a summary on the Org chart ===== */
  await as('alex.morgan@us.af.mil'); await tab('org'); await idle();
  if (await pg.$('[data-act=orgTab][data-tab=people][aria-selected=false]')) { await pg.click('[data-act=orgTab][data-tab=people]'); await idle(); }
  ok(await pg.$$eval('#ech summary button, #ech summary a[href]', xs => xs.length) === 0, 'org chart: no button sits inside a fold\'s summary');
  ok(!!(await pg.$('[data-act=incNew][data-id="0"]')), 'org chart: + Add incoming is still there');

  /* ===== Coming up on My calendar shows the month ===== */
  await as(ash.Email); await pg.waitForSelector('.myday');
  const ups = await pg.$$eval('.myday .md-it.up span', xs => xs.map(x => x.textContent));
  ok(!ups.length || ups.every(t => /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/.test(t)), 'calendar card: Coming up dates read like Fri, Jan 1');
};
