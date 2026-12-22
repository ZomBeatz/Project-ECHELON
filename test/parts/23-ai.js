// Tests: Ask AI, the browser-level link to a person's own GenAI (nothing saved to SharePoint).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- ai).
module.exports = async (h) => {
  const { pg, mock, ok, as, people, idle, menus, addTask, own, day } = h;
  const secret = addTask(Object.assign({ Title: 'AI secret job', IsCUI: true, DueDate: day(3) }, own(people.morgan)));
  const plain = addTask(Object.assign({ Title: 'AI plain job', DueDate: day(2) }, own(people.morgan)));
  const before = JSON.stringify(mock.lists);
  await as(people.morgan.Email);
  await menus(); await pg.click('#ech-ai'); await idle();
  ok(!!(await pg.$('#ai-url')) && !!(await pg.$('#ai-key[type=password]')), 'ai: not connected yet, the menu opens the connect form with a hidden key box');
  await pg.fill('#ai-url', 'https://genai.example.com/api/v1/'); await pg.fill('#ai-model', 'test-model'); await pg.fill('#ai-key', 'k-123');
  await pg.click('#ai-connect'); await idle();
  const ls = await pg.evaluate(() => JSON.stringify(localStorage));
  ok(ls.includes('k-123') && ls.includes('genai.example.com'), 'ai: the address and key are kept in this browser');
  ok(!JSON.stringify(mock.lists).includes('k-123') && !JSON.stringify(mock.lists).includes('genai.example.com'), 'ai: nothing about the AI link is saved to SharePoint');
  const prev = await pg.textContent('#ai-ctx');
  ok(prev.includes('AI plain job') && !prev.includes('AI secret job'), 'ai: the preview shows what will be sent, and CUI tasks are left out by default');
  ok(/CUI tasks are left out/.test(await pg.textContent('.modal')), 'ai: a note says CUI tasks are left out');
  await pg.check('[data-aipick=cui]'); await idle();
  ok((await pg.textContent('#ai-ctx')).includes('AI secret job [CUI]') && await pg.isVisible('text=CUI task'), 'ai: ticking CUI tasks adds them, marked, with a note');
  await pg.uncheck('[data-aipick=cui]'); await idle();
  ok(!(await pg.textContent('#ai-ctx')).includes('AI secret job'), 'ai: unchecking CUI tasks leaves them out');
  await pg.fill('#ai-q', 'What is due this week?'); await pg.click('#ai-ask'); await pg.waitForTimeout(800);
  const got = (mock.aiGot || []).slice(-1)[0] || {};
  ok(got.url === 'https://genai.example.com/api/v1/chat/completions' && got.auth === 'Bearer k-123' && got.body.model === 'test-model', 'ai: sends to {address}/chat/completions with the key and model');
  const sent = JSON.stringify(got.body || {});
  ok(sent.includes('AI plain job') && !sent.includes('AI secret job') && sent.includes('What is due this week?'), 'ai: sends the question with only the summary that was shown');
  ok((await pg.textContent('.ai-chat')).includes('You have 2 tasks due this week.'), 'ai: shows the answer');
  ok(JSON.stringify(mock.lists) === before || !JSON.stringify(mock.lists).includes('due this week'), 'ai: asking writes nothing to SharePoint');
  mock.aiFail = true; await pg.fill('#ai-q', 'Again?'); await pg.click('#ai-ask'); await pg.waitForTimeout(800);
  ok((await pg.textContent('#ai-err')).includes('401'), 'ai: a failed call shows the raw error');
  mock.aiFail = false;
  await pg.click('#ai-off'); await idle();
  ok(!(await pg.evaluate(() => JSON.stringify(localStorage))).includes('k-123'), 'ai: Disconnect removes the key from this browser');
  T_clean(mock, [secret.Id, plain.Id]);
};
const T_clean = (mock, ids) => { const L = mock.lists.Ech_Tasks; L.items = L.items.filter(t => !ids.includes(t.Id)); };
