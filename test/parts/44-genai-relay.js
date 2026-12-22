// Tests: Ask AI through the GenAI.mil unit relay (Ech_AIRequests and a Power Automate flow, played here by the test).
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- genai).
module.exports = async (h) => {
  const { pg, mock, ok, as, tab, people, idle, menus, addTask, own, day, read } = h;
  const cfg = () => JSON.parse((mock.lists.Ech_Settings.items[0] || {}).Config || '{}');
  const setCfg = (o) => { const it = mock.lists.Ech_Settings.items[0]; it.Config = JSON.stringify(Object.assign(cfg(), o)); };
  const RQ = () => mock.lists.Ech_AIRequests.items;
  const last = () => RQ().slice(-1)[0];
  // The flow: answer the newest waiting question the way the Power Automate steps in the docs do.
  const flow = (o) => { const it = last(); Object.assign(it, { AnsweredAt: new Date().toISOString(), Modified: new Date().toISOString() }, o); };
  const ask = async (q) => { await pg.fill('#ai-q', q); await pg.click('#ai-ask'); await pg.waitForTimeout(700); };
  const answerWait = () => pg.waitForTimeout(3800); // Echelon checks the item every 3 seconds

  // The list is missing: the admin card says so and the switch is off.
  const saved = mock.lists.Ech_AIRequests; delete mock.lists.Ech_AIRequests;
  await as(people.morgan.Email); await tab('admin');
  ok(/not on this site yet/.test(await pg.textContent('#airelay-card')) && await pg.isDisabled('#airelay-tog'), 'relay: with no Ech_AIRequests list the admin card says to run the list checker and the switch is off');
  mock.lists.Ech_AIRequests = saved;
  ok(read('tools/echelon-lists.html').includes("const PRIVATE = ['Ech_ProfileNotes', 'Ech_Feedback', 'Ech_AIRequests'];") && read('tools/echelon-lists.html').includes('Ech_AIRequests: {'), 'relay: the list checker makes Ech_AIRequests, private to whoever wrote each item');

  await as(people.morgan.Email); await tab('admin');
  const card = await pg.textContent('#airelay-card');
  ok(/Turn the relay on/.test(card) && /Secure inputs/.test(card) && /OneDrive/.test(card) && /gemini-3\.1-flash-lite-withtools/.test(card) && /api\.genai\.mil/.test(card), 'relay: the admin card has the switch and the flow setup steps (OneDrive key, secure inputs, model, address)');
  ok(!/[A-Za-z0-9]{20,}_[A-Za-z0-9]{40,}/.test(card), 'relay: no key in the setup steps');
  await pg.click('#airelay-tog'); await idle();
  ok(cfg().aiRelay === true && /Turn the relay off/.test(await pg.textContent('#airelay-card')), 'relay: an admin turns the relay on for the site');
  await pg.fill('#airelay-cap', '2'); await pg.click('#airelay-capsave'); await idle();
  ok(cfg().aiCap === 2, 'relay: an admin sets the questions per person per 24 hours');
  ok(/relay below is on/.test(await pg.textContent('#aiadm-card')), 'relay: the Ask AI address card says the address is not used while the relay is on');

  // A person asks: the question goes to the list, never to an AI address from the browser.
  const secret = addTask(Object.assign({ Title: 'Relay secret job', IsCUI: true, DueDate: day(3) }, own(people.ashby)));
  const plain = addTask(Object.assign({ Title: 'Relay plain job', DueDate: day(2) }, own(people.ashby)));
  await as(people.ashby.Email);
  await menus(); await pg.click('#ech-ai'); await idle();
  ok(await pg.isVisible('#ai-relay') && !(await pg.$('#ai-url')) && !(await pg.$('#ai-key')) && !(await pg.$('#ai-off')), 'relay: Ask AI opens ready to ask, with no address or key boxes');
  ok(/0 of 2 questions/.test(await pg.textContent('#ai-relay')), 'relay: it shows how many questions are left');
  const n0 = RQ().length, ai0 = (mock.aiGot || []).length;
  await ask('What is due this week?');
  const it = last();
  ok(RQ().length === n0 + 1 && it.Status === 'Waiting' && it.AskedById === people.ashby.Id && it.Kind === 'Ask', 'relay: asking saves one waiting question with who asked');
  let msgs = []; try { msgs = JSON.parse(it.Prompt); } catch (e) {}
  ok(msgs[0] && msgs[0].role === 'system' && msgs[0].content.includes('Relay plain job') && msgs.slice(-1)[0].content === 'What is due this week?', 'relay: the item holds the messages to send: the summary as the system message and the question last');
  ok(!it.Prompt.includes('Relay secret job') && it.HasCUI === false, 'relay: CUI tasks stay out unless ticked');
  ok((mock.aiGot || []).length === ai0, 'relay: the browser calls no AI address itself');
  ok(await pg.isVisible('#ai-wait') && await pg.isDisabled('#ai-ask'), 'relay: it shows that it is waiting for GenAI.mil');
  flow({ Status: 'Done', Answer: 'Two tasks are due this week.', Model: 'gemini-3.1-flash-lite-withtools', CreditsUsed: 3, CreditsLeft: 4980, RequestId: 'req-ok', KeyWarning: 'GenAI.mil key expires 2026-12-29T00:00:00Z' });
  await answerWait();
  ok((await pg.textContent('.ai-chat')).includes('Two tasks are due this week.') && !(await pg.$('#ai-wait')), 'relay: the flow\'s answer shows in the chat');

  // The flow says the unit is out of credits.
  await ask('And next week?');
  ok(JSON.parse(last().Prompt).some(m => m.role === 'assistant' && m.content.includes('Two tasks')), 'relay: a follow-up carries the earlier answer');
  flow({ Status: 'Limited', Error: 'GenAI.mil limit reached. Try again in 30 seconds.' });
  await answerWait();
  ok((await pg.textContent('#ai-err')).includes('Try again in 30 seconds'), 'relay: a limit from GenAI.mil shows what the flow said');

  // The cap: two questions in 24 hours, so the third is not sent.
  const n1 = RQ().length;
  await ask('One more?');
  ok(RQ().length === n1 && /asked 2 questions in the last 24 hours/.test(await pg.textContent('#ai-err')), 'relay: past the cap Echelon says so and saves nothing');

  // An error from GenAI.mil shows with its request id for a ticket.
  setCfg({ aiCap: 5 });
  await as(people.ashby.Email); await menus(); await pg.click('#ech-ai'); await idle();
  ok(/2 of 5 questions/.test(await pg.textContent('#ai-relay')), 'relay: questions already asked count against the cap after a reload');
  await ask('Who is out?');
  flow({ Status: 'Error', Error: '401: Missing authorization', RequestId: 'req-401' });
  await answerWait();
  const err = await pg.textContent('#ai-err');
  ok(err.includes('401: Missing authorization') && err.includes('request id req-401'), 'relay: an error shows what GenAI.mil said and the request id');
  await pg.click('#md-close'); await idle();

  // Admins see the credits left and the key warning.
  await as(people.morgan.Email); await tab('admin');
  ok((await pg.textContent('#airelay-credits')).includes('4980') && (await pg.textContent('#airelay-keywarn')).includes('key expires 2026-12-29'), 'relay: the admin card shows the credits left today and a key expiry warning');
  ok(!Object.entries(mock.lists).some(([n, l]) => n !== 'AppRegistry' && JSON.stringify(l.items).includes('Bearer ')), 'relay: no key or Authorization header is saved in any list (the app code itself aside)');

  // Off again: Ask AI goes back to each person's own link.
  await pg.click('#airelay-tog'); await idle();
  ok(cfg().aiRelay === false, 'relay: an admin turns the relay off');
  await as(people.ashby.Email); await menus(); await pg.click('#ech-ai'); await idle();
  ok(!!(await pg.$('#ai-url')) && !(await pg.$('#ai-relay')), 'relay: with the relay off, Ask AI shows the connect form again');
  await pg.click('#md-close'); await idle();

  const c = cfg(); delete c.aiCap; delete c.aiRelay; mock.lists.Ech_Settings.items[0].Config = JSON.stringify(c);
  mock.lists.Ech_AIRequests.items = [];
  const T = mock.lists.Ech_Tasks; T.items = T.items.filter(t => t.Id !== secret.Id && t.Id !== plain.Id);
};
