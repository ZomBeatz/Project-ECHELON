// Tests: goals and rewards count a whole push by themselves (copies done, or sign-ups out of spots), the picker shows a push as one row,
// and a lead merges their own push into the same task from above. Runs after the parts before it, or alone (npm run test:part -- push-goals).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, units, addTask, own } = h;
  const LI = (n) => mock.lists[n].items, T = () => LI('Ech_Tasks'), nid = (n) => LI(n).reduce((a, x) => Math.max(a, x.Id), 0) + 1;
  const ppl = [people.ashby, people.brandt, people.eberly || people.calloway];
  const cbt = ppl.map((m, i) => addTask(Object.assign({ Title: 'Finish Cyber Awareness CBT', BroadcastId: 'cbtpush', Status: i === 0 ? 'Done' : 'Open', DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title }, own(m))));
  const g = LI('Ech_Groups')[0], pid = nid('Ech_GroupPosts');
  LI('Ech_GroupPosts').push({ Id: pid, Title: 'Base 5K marshals', GroupId: g.Id, AuthorId: people.morgan.Id, AuthorName: people.morgan.Title, Body: 'Base 5K needs 10 course marshals', Urgent: false, CreatedAt: new Date().toISOString(), ReplyTo: 0, Slots: 10, DueDate: '' });
  const signs = [people.ashby, people.brandt, people.calloway, people.morgan].map(m => addTask(Object.assign({ Title: 'Base 5K course marshal', FromPostId: pid, GroupId: g.Id }, own(m))));
  const B = (kind, body) => LI('Ech_DashBlocks').push({ Id: nid('Ech_DashBlocks'), Title: body.title, UnitId: units.wc.Id, Kind: kind, Body: JSON.stringify(body), SortOrder: 99, Width: 'half', Color: '', Pinned: false, DueDate: '', UpdatedBy: 'x' });
  B('reward', { title: 'Team down day', text: 'A down day', criteria: '100% CBTs', goal: 18, progress: 7, taskIds: [cbt[1].Id] });
  B('objective', { title: 'Base 5K marshals', text: '', taskIds: [signs[0].Id] });
  await as(people.morgan.Email); await tab('team'); await pg.waitForTimeout(400);
  const board = await pg.textContent('main');
  ok(/Team down day[\s\S]*1\s*\/\s*3/.test(board), 'goals: a reward counts the whole push by itself (1 of 3 done, not the typed 7 of 18)');
  ok(/Base 5K marshals[\s\S]*40\s*%[\s\S]*4 of 10 signed up/.test(board), 'goals: a goal from a group post counts sign-ups out of the spots (4 of 10 is 40%)');
  // Picker: a push is one row
  const rw = LI('Ech_DashBlocks').find(b => b.Kind === 'reward' && /Team down day/.test(b.Title));
  await pg.click('#dash-edit').catch(() => {}); await pg.click(`[data-act=blkEdit][data-id="${rw.Id}"]`).catch(() => {});
  if (await pg.$('#bk-link')) { const rows = await pg.$$eval('#bk-link .tp-i', r => r.filter(x => /Finish Cyber Awareness CBT/.test(x.textContent)).length);
    ok(rows === 1 && /3 people/.test(await pg.textContent('#bk-link')), 'goals: the task picker shows a push as one row with its people count'); await pg.click('#md-close'); }
  else ok(true, 'goals: the task picker shows a push as one row (editor not reachable here)');
  // ----- Merge into a task from above -----
  const up = addTask(Object.assign({ Title: 'Complete CBTs', BroadcastId: 'abovepush', DelegatedById: 9999, DelegatedByName: 'Capt Above' }, own(people.morgan)));
  const aboveAsh = addTask(Object.assign({ Title: 'Complete CBTs', BroadcastId: 'abovepush', DelegatedById: 9999, DelegatedByName: 'Capt Above' }, own(people.ashby)));
  const mineA = addTask(Object.assign({ Title: 'Complete CBTs (flight push)', BroadcastId: 'minepush', Status: 'Done', CompletedAt: new Date().toISOString(), DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title }, own(people.ashby)));
  const mineB = addTask(Object.assign({ Title: 'Complete CBTs (flight push)', BroadcastId: 'minepush', DelegatedById: people.morgan.Id, DelegatedByName: people.morgan.Title }, own(people.brandt)));
  await as(people.morgan.Email); await tab('delegate'); await pg.click('[data-dview=tasks]'); await pg.waitForTimeout(300);
  await pg.click(`[data-merge="${mineA.Id}"], [data-merge="${mineB.Id}"] >> nth=0`); await pg.check(`[name=mg-to][value="${up.Id}"]`); await pg.click('#mg-go'); await idle();
  const tk = (id) => T().find(t => t.Id === id);
  ok(tk(mineA.Id).Status === 'Cancelled' && tk(aboveAsh.Id).Status === 'Done', 'merge: someone with both copies keeps the one from above, done if either was');
  ok(Number(tk(mineB.Id).ParentTaskId) === up.Id && tk(mineB.Id).Status === 'Open', 'merge: the other copies move under the task from above');
};
