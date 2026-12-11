// Echelon v2 list schema plus demo data. Used by the demo server and the tests.
// Keep SCHEMA in step with tools/echelon-lists.html (test/run.js checks that they match).
const SCHEMA = {
  AppRegistry: ['Payload'],
  Ech_Units: ['ParentUnitId', 'SortOrder', 'Settings'],
  Ech_Positions: ['UnitId', 'SeatType', 'IsLead'],
  Ech_Members: ['Email', 'UnitId', 'TeamName', 'RoleLevel', 'Capacity', 'DepartedOn', 'Prefs', 'LastSeen', 'ArrivalDate', 'DEROS'],
  Ech_Assignments: ['PositionId', 'PositionName', 'UnitId', 'MemberId', 'MemberName', 'AssignType', 'EndDate'],
  Ech_Tasks: ['Kind', 'Lane', 'Priority', 'Status', 'DueDate', 'OwnerMemberId', 'OwnerName', 'UnitId', 'TeamName', 'Details', 'IsCCPriority', 'CompletedAt',
    'AssignedSeatId', 'ParentTaskId', 'AnswerOptions', 'IsCUI', 'Effort', 'IsPinned', 'LogCategory',
    'DelegatedById', 'DelegatedByName', 'PriorityRank', 'RankedBy', 'OnWar', 'Customer', 'Importance', 'GroupId'],
  Ech_TaskUpdates: ['TaskId', 'AuthorName', 'Note', 'CreatedAt'],
  Ech_Checklists: ['UnitId', 'Lane', 'DueDate', 'Audience', 'Active'],
  Ech_ChecklistItems: ['ChecklistId', 'SortOrder'],
  Ech_ChecklistMarks: ['ChecklistId', 'ChecklistTitle', 'ItemId', 'ItemName', 'MemberId', 'MemberName', 'UnitId', 'TeamName', 'Lane', 'DueDate', 'Status', 'Note'],
  Ech_Settings: ['FocusLane', 'FocusNote', 'FocusUntil', 'TestMode', 'DefaultCapacity'],
  Ech_WatchItems: ['OwnerName', 'TeamName', 'Severity', 'Note', 'NextCheck', 'ChainOnly', 'Active'],
  Ech_DashBlocks: ['UnitId', 'Kind', 'Body', 'SortOrder', 'Width', 'Color', 'Pinned', 'DueDate', 'UpdatedBy'],
  Ech_ProfileNotes: ['MemberId', 'UnitId', 'Kind', 'Field', 'Value', 'AuthorName', 'AuthorEmail', 'CreatedAt'],
  Ech_Absences: ['MemberId', 'MemberName', 'Kind', 'StartDate', 'EndDate', 'StartTime', 'EndTime', 'Note', 'AddedBy', 'Source', 'ExtId'],
  Ech_Accountability: ['Day', 'UnitId', 'MemberId', 'MemberName', 'Status', 'ArrivedAt', 'CheckTime', 'TakenBy', 'Note', 'ReportedAt', 'LateTaskId'],
  Ech_Groups: ['Description', 'Privacy', 'OwnerId', 'OwnerName', 'EndDate', 'Color', 'Active', 'Posting', 'Reach'],
  Ech_GroupPosts: ['GroupId', 'AuthorId', 'AuthorName', 'Body', 'Urgent', 'CreatedAt'],
  Ech_GroupMembers: ['GroupId', 'MemberId', 'MemberName', 'Role', 'Status', 'CreatedAt']
};

const pad = (n) => String(n).padStart(2, '0');
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const stamp = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); };

function emptyLists(mock) {
  for (const k of Object.keys(mock.lists)) delete mock.lists[k];
  for (const k in SCHEMA) mock.lists[k] = { fields: ['Title', 'Id', ...SCHEMA[k]], items: [] };
}

function put(mock, list, obj) {
  const L = mock.lists[list];
  const it = Object.assign({ Id: L.items.length + 1 }, obj);
  L.items.push(it);
  return it;
}

// Small roster used by the tests: Work Center, Team A, Team B, 6 people.
function seedRoster(mock) {
  emptyLists(mock);
  const P = (l, o) => put(mock, l, o);
  const wc = P('Ech_Units', { Title: 'Work Center', SortOrder: 1 });
  const ta = P('Ech_Units', { Title: 'Team A', ParentUnitId: wc.Id, SortOrder: 2 });
  const tb = P('Ech_Units', { Title: 'Team B', ParentUnitId: wc.Id, SortOrder: 3 });
  const pN = P('Ech_Positions', { Title: 'NCOIC', UnitId: wc.Id, SeatType: 'Lead', IsLead: true });
  const pA = P('Ech_Positions', { Title: 'Supervisor, Team A', UnitId: ta.Id, SeatType: 'Lead', IsLead: true });
  const pB = P('Ech_Positions', { Title: 'Supervisor, Team B', UnitId: tb.Id, SeatType: 'Lead', IsLead: true });
  const pH = P('Ech_Positions', { Title: 'Help Desk Lead', UnitId: ta.Id, SeatType: 'Duty', IsLead: false });
  const M = (n, e, u, r) => P('Ech_Members', { Title: n, Email: e, UnitId: u.Id, TeamName: u.Title, RoleLevel: r });
  const people = {
    morgan: M('SSgt Morgan', 'alex.morgan@us.af.mil', wc, 'NCOIC'),
    calloway: M('SSgt Calloway', 'calloway@us.af.mil', ta, 'Supervisor'),
    ashby: M('A1C Ashby', 'ashby@us.af.mil', ta, 'Member'),
    brandt: M('SrA Brandt', 'brandt@us.af.mil', ta, 'Member'),
    fairbanks: M('SSgt Fairbanks', 'fairbanks@us.af.mil', tb, 'Supervisor'),
    eberly: M('Amn Eberly', 'eberly@us.af.mil', tb, 'Member')
  };
  const A = (pos, m) => P('Ech_Assignments', { Title: `${pos.Title} Primary`, PositionId: pos.Id, PositionName: pos.Title, UnitId: pos.UnitId, MemberId: m.Id, MemberName: m.Title, AssignType: 'Primary', EndDate: '' });
  A(pN, people.morgan); A(pA, people.calloway); A(pB, people.fairbanks); A(pH, people.brandt);
  return { units: { wc, ta, tb }, seats: { pN, pA, pB, pH }, people };
}

// Roster plus a realistic spread of work, for the home demo.
function seedDemo(mock) {
  const r = seedRoster(mock), { people: p, seats, units } = r;
  const P = (l, o) => put(mock, l, o);
  const base = (m, o) => Object.assign({ Kind: 'Task', Lane: 'Mission', Priority: 'Normal', Status: 'Open', DueDate: day(3), OwnerMemberId: m ? m.Id : 0, OwnerName: m ? m.Title : '', UnitId: m ? m.UnitId : units.ta.Id, TeamName: m ? m.TeamName : 'Team A', Details: '', IsCCPriority: false, CompletedAt: '', AssignedSeatId: 0, ParentTaskId: 0, AnswerOptions: '', IsCUI: false, Effort: 2, IsPinned: false, LogCategory: '' }, o);
  const T = (m, o) => P('Ech_Tasks', base(m, o));
  const U = (t, title, who, note, ago) => P('Ech_TaskUpdates', { Title: title, TaskId: t.Id, AuthorName: who.Title, Note: note || '', CreatedAt: stamp(ago || 0) });

  // ----- A bigger work center so the lead views have something to show -----
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647, pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const tc = P('Ech_Units', { Title: 'Team C', ParentUnitId: units.wc.Id, SortOrder: 4 });
  const cc = P('Ech_Units', { Title: 'Cable crew', ParentUnitId: units.tb.Id, SortOrder: 5 });
  units.tc = tc; units.cc = cc;
  const pC = P('Ech_Positions', { Title: 'Supervisor, Team C', UnitId: tc.Id, SeatType: 'Lead', IsLead: true });
  const pK = P('Ech_Positions', { Title: 'Lead, Cable crew', UnitId: cc.Id, SeatType: 'Lead', IsLead: true });
  const NM = (n, e, u, r) => P('Ech_Members', { Title: n, Email: e + '@us.af.mil', UnitId: u.Id, TeamName: u.Title, RoleLevel: r });
  Object.assign(p, {
    lindqvist: NM('SrA Lindqvist', 'lindqvist', units.ta, 'Member'), quarles: NM('A1C Quarles', 'quarles', units.ta, 'Member'), zeller: NM('Amn Zeller', 'zeller', units.ta, 'Member'),
    wexler: NM('SrA Wexler', 'wexler', units.tb, 'Member'), yarrow: NM('A1C Yarrow', 'yarrow', units.tb, 'Member'),
    albright: NM('SrA Albright', 'albright', cc, 'Supervisor'),sorensen: NM('A1C Sorensen', 'sorensen', cc, 'Member'), thackery: NM('Amn Thackery', 'thackery', cc, 'Member'), upton: NM('A1C Upton', 'upton', cc, 'Member'),
    dunmore: NM('TSgt Dunmore', 'dunmore', tc, 'Supervisor'), galloway: NM('SrA Galloway', 'galloway', tc, 'Member'), hargrove: NM('SrA Hargrove', 'hargrove', tc, 'Member'), ingram: NM('A1C Ingram', 'ingram', tc, 'Member'), jansen: NM('Amn Jansen', 'jansen', tc, 'Member'), northcott: NM('A1C Northcott', 'northcott', tc, 'Member')
  });
  const SA = (pos, m) => P('Ech_Assignments', { Title: `${pos.Title} Primary`, PositionId: pos.Id, PositionName: pos.Title, UnitId: pos.UnitId, MemberId: m.Id, MemberName: m.Title, AssignType: 'Primary', EndDate: '' });
  SA(pC, p.dunmore); SA(pK, p.albright);
  const by = (lead) => ({ DelegatedById: lead.Id, DelegatedByName: lead.Title });
  const done = (n) => ({ Status: 'Done', CompletedAt: stamp(-n) });
  const LEADS = { [units.ta.Id]: p.calloway, [units.tb.Id]: p.fairbanks, [tc.Id]: p.dunmore, [cc.Id]: p.albright, [units.wc.Id]: p.morgan };
  const leadOf = (m) => LEADS[m.UnitId] || p.morgan;
  // ----- The whole flight: Flight leadership over three work centers, each with teams and sub-teams -----
  const flt = P('Ech_Units', { Title: 'Operations Flight', SortOrder: 0 });
  units.wc.ParentUnitId = flt.Id; units.wc.Title = 'Client Systems';
  mock.lists.Ech_Members.items.filter(m => m.UnitId === units.wc.Id).forEach(m => { m.TeamName = 'Client Systems'; });
  seats.pN.Title = 'NCOIC, Client Systems';
  const fc = P('Ech_Positions', { Title: 'Flight Commander', UnitId: flt.Id, SeatType: 'Lead', IsLead: true });
  const fch = P('Ech_Positions', { Title: 'Flight Chief', UnitId: flt.Id, SeatType: 'Lead', IsLead: true });
  p.hollis = NM('Capt Hollis', 'hollis', flt, 'Flight Commander'); p.kessler = NM('MSgt Kessler', 'kessler', flt, 'Flight Chief');
  // The app admin (site owner) is a separate job from leading a work center: here it is the flight's knowledge manager.
  const km = P('Ech_Positions', { Title: 'Knowledge Manager', UnitId: flt.Id, SeatType: 'Duty', IsLead: false });
  p.diaz = NM('SSgt Diaz', 'diaz', flt, 'Member'); SA(km, p.diaz);
  if (mock.admins) { mock.admins.clear(); mock.admins.add('diaz@us.af.mil'); }
  SA(fc, p.hollis); SA(fch, p.kessler); LEADS[flt.Id] = p.hollis;
  const team = (title, parent, seat, lead, crew, kind) => {
    const u = P('Ech_Units', { Title: title, ParentUnitId: parent.Id, SortOrder: 10 + mock.lists.Ech_Units.items.length });
    const pos = P('Ech_Positions', { Title: `${seat}, ${title}`, UnitId: u.Id, SeatType: kind || 'Lead', IsLead: true });
    const [rank, last] = lead; const key = last.toLowerCase();
    p[key] = NM(`${rank} ${last}`, key, u, seat === 'NCOIC' ? 'NCOIC' : 'Supervisor'); SA(pos, p[key]); LEADS[u.Id] = p[key];
    crew.forEach(([r, l]) => { p[l.toLowerCase()] = NM(`${r} ${l}`, l.toLowerCase(), u, 'Member'); });
    return u;
  };
  const inf = team('Infrastructure', flt, 'NCOIC', ['TSgt', 'Abernathy'], [['SrA', 'Birch']]);
  const ca = team('Cable and Antenna', inf, 'Supervisor', ['SSgt', 'Corwin'], [['SrA', 'Dalton'], ['A1C', 'Everly'], ['Amn', 'Finch']]);
  team('Antenna crew', ca, 'Lead', ['SrA', 'Gentry'], [['A1C', 'Holloway'], ['Amn', 'Iwata']], 'TeamLead');
  const no = team('Network Ops', inf, 'Supervisor', ['SSgt', 'Kaplan'], [['SrA', 'Langley'], ['A1C', 'Mercer'], ['A1C', 'Nash'], ['Amn', 'Oakes']]);
  team('Server room', no, 'Lead', ['SrA', 'Prescott'], [['A1C', 'Rowe'], ['Amn', 'Sutter']], 'TeamLead');
  const cr = team('Cyber Readiness', flt, 'NCOIC', ['TSgt', 'Tolliver'], []);
  team('Training', cr, 'Supervisor', ['SSgt', 'Ulrich'], [['SrA', 'Vickers'], ['A1C', 'Whitlock']]);
  team('Plans and Records', cr, 'Supervisor', ['SSgt', 'Yates'], [['SrA', 'Ota'], ['A1C', 'Pruitt'], ['Amn', 'Radford']]);
  // Flight-level work handed to each work center NCOIC
  const fi = T(p.hollis, { Title: 'Flight readiness review', Kind: 'Intent', Lane: 'Readiness', Priority: 'High', DueDate: day(14), IsCCPriority: true, Effort: 5, Details: 'Each work center briefs manning, equipment status and top 3 risks.' });
  [[p.morgan, 'Client Systems'], [p.abernathy, 'Infrastructure'], [p.tolliver, 'Cyber Readiness']].forEach(([m, n], i) => T(m, Object.assign({ Title: `Flight readiness review (${n})`, Lane: 'Readiness', DueDate: day(12), ParentTaskId: fi.Id, Status: i === 2 ? 'Done' : i ? 'In Progress' : 'Open', CompletedAt: i === 2 ? stamp(-1) : '' }, by(p.hollis))));
  T(p.kessler, { Title: 'Holiday party volunteers', Lane: 'Admin', DueDate: day(6), Status: 'In Progress', Effort: 2 });
  p.ashby.Capacity = 5; // smaller weekly capacity so the Workload tab shows someone overloaded
  const uei = T(p.morgan, { Title: 'Prep the work center for UEI', Kind: 'Intent', Lane: 'Readiness', Priority: 'High', DueDate: day(10), IsCCPriority: true, Effort: 8, IsPinned: true, Details: 'End state: every binder current and every spare counted before the inspection team arrives.' });
  U(uei, 'Created', p.morgan, 'by SSgt Morgan', -3);
  const s1 = T(p.calloway, Object.assign({ Title: 'Update continuity binder', Lane: 'Readiness', DueDate: day(5), Status: 'In Progress', ParentTaskId: uei.Id, Effort: 3 }, by(p.morgan)));
  const s2 = T(p.fairbanks, Object.assign({ Title: 'Inventory spare parts cage', Lane: 'Equipment', DueDate: day(7), ParentTaskId: uei.Id, Effort: 5, UnitId: units.tb.Id, Status: 'In Progress' }, by(p.morgan)));
  T(p.ashby, { Title: 'Run the self-inspection checklist', Lane: 'Readiness', Status: 'Done', DueDate: day(-1), CompletedAt: stamp(-1), ParentTaskId: uei.Id });
  U(s1, 'Status: In Progress', p.calloway, 'Halfway through the recall section', -1);

  const s3 = T(p.dunmore, Object.assign({ Title: 'Radio room inspection prep', Lane: 'Readiness', DueDate: day(6), ParentTaskId: uei.Id, Status: 'In Progress', Effort: 5 }, by(p.morgan)));
  T(p.galloway, Object.assign({ Title: 'Radio room inspection prep: COMSEC binder', DueDate: day(4), ParentTaskId: s3.Id }, by(p.dunmore), done(2)));
  T(p.hargrove, Object.assign({ Title: 'Radio room inspection prep: equipment logs', DueDate: day(5), ParentTaskId: s3.Id, Status: 'In Progress' }, by(p.dunmore)));
  T(p.ingram, Object.assign({ Title: 'Radio room inspection prep: clean and label racks', DueDate: day(-2), ParentTaskId: s3.Id }, by(p.dunmore)));
  T(p.lindqvist, Object.assign({ Title: 'Continuity binder: recall section', DueDate: day(3), ParentTaskId: s1.Id }, by(p.calloway), done(1)));
  T(p.quarles, Object.assign({ Title: 'Continuity binder: SOP index', DueDate: day(4), ParentTaskId: s1.Id, Status: 'In Progress' }, by(p.calloway)));
  T(p.wexler, Object.assign({ Title: 'Spare parts cage: shelves A to C', DueDate: day(5), ParentTaskId: s2.Id, Status: 'In Progress' }, by(p.fairbanks)));
  T(p.yarrow, Object.assign({ Title: 'Spare parts cage: shelves D to F', DueDate: day(6), ParentTaskId: s2.Id }, by(p.fairbanks)));
  const s4 = T(p.albright, Object.assign({ Title: 'Spare parts cage: cable and fiber stock', DueDate: day(5), ParentTaskId: s2.Id, Status: 'In Progress', Effort: 3 }, by(p.fairbanks)));
  T(p.sorensen, Object.assign({ Title: 'Count fiber spools', DueDate: day(3), ParentTaskId: s4.Id }, by(p.albright), done(0)));
  T(p.thackery, Object.assign({ Title: 'Count patch cables by length', DueDate: day(-1), ParentTaskId: s4.Id }, by(p.albright)));
  T(p.upton, Object.assign({ Title: 'Update the cable stock sheet', DueDate: day(5), ParentTaskId: s4.Id, Status: 'Blocked' }, by(p.albright)));
  // Came down to the NCOIC and not handed out yet
  T(p.morgan, { Title: 'Holiday block manning plan', Lane: 'Admin', Priority: 'High', DueDate: day(4), DelegatedByName: 'Capt Hollis', Effort: 3, Details: 'Who is on, who is off, 24 Dec to 2 Jan. Two people minimum per shift.' });
  T(p.morgan, { Title: 'Validate Q2 training forecast', Lane: 'Training', DueDate: day(9), DelegatedByName: 'Capt Hollis', Effort: 2 });
  // Handed out one per team
  const inv = T(p.morgan, { Title: 'Q1 equipment inventory', Lane: 'Equipment', Priority: 'High', DueDate: day(12), DelegatedByName: 'Capt Hollis', Effort: 5 });
  const iA = T(p.calloway, Object.assign({ Title: 'Q1 equipment inventory (Team A)', Lane: 'Equipment', DueDate: day(12), ParentTaskId: inv.Id, Status: 'In Progress' }, by(p.morgan)));
  T(p.fairbanks, Object.assign({ Title: 'Q1 equipment inventory (Team B)', Lane: 'Equipment', DueDate: day(12), ParentTaskId: inv.Id }, by(p.morgan)));
  T(p.dunmore, Object.assign({ Title: 'Q1 equipment inventory (Team C)', Lane: 'Equipment', DueDate: day(12), ParentTaskId: inv.Id }, by(p.morgan), done(1)));
  T(p.brandt, Object.assign({ Title: 'Inventory: help desk loaners', DueDate: day(8), ParentTaskId: iA.Id }, by(p.calloway), done(3)));
  T(p.zeller, Object.assign({ Title: 'Inventory: training room laptops', DueDate: day(9), ParentTaskId: iA.Id, Status: 'In Progress' }, by(p.calloway)));
  // Passed whole
  T(p.dunmore, Object.assign({ Title: 'Coordinate the base comm outage window', Lane: 'Mission', Priority: 'High', DueDate: day(2), Status: 'In Progress', Effort: 3 }, by(p.morgan)));
  // Day-to-day work for everyone
  const POOL = [['Close out trouble tickets', 'Mission'], ['Re-image returned laptops', 'Equipment'], ['Update the network diagram', 'Mission'], ['Finish Cyber Awareness CBT', 'Training'], ['Swap UPS batteries in Bldg 402', 'Equipment'],
    ['Patch the conference room VTC', 'Mission'], ['Review the account audit list', 'Admin'], ['Pull fiber to the new office', 'Mission'], ['Inventory the radio shop', 'Equipment'], ['Write the outage after-action', 'Admin'],
    ['Test LMR radios', 'Mission'], ['Upgrade switch firmware', 'Mission'], ['Turn in old hard drives', 'Admin'], ['Shadow the help desk lead', 'Training'], ['Label new network drops', 'Equipment']];
  const ST = ['Open', 'Open', 'Open', 'In Progress', 'In Progress', 'Done', 'Done', 'Done', 'Open', 'In Progress', 'Done', 'Blocked', 'Open', 'In Progress'];
  Object.values(p).filter(m => m !== p.morgan && m !== p.hollis).forEach((m, i) => {
    const n = 2 + Math.floor(rnd() * 3), lead = leadOf(m);
    for (let k = 0; k < n; k++) {
      const [title, lane] = pick(POOL), st = pick(ST), due = rnd() < 0.08 ? -1 - Math.floor(rnd() * 3) : Math.floor(rnd() * 13) + 1;
      T(m, Object.assign({ Title: title, Lane: lane, DueDate: day(st === 'Done' ? Math.min(due, 0) : due), Status: st, Effort: pick([1, 2, 2, 3, 5]), Priority: pick(['Normal', 'Normal', 'Normal', 'High', 'Low']), CompletedAt: st === 'Done' ? stamp(-Math.floor(rnd() * 6)) : '' }, lead && lead !== m ? by(lead) : {}));
    }
  });
  const sw = T(p.ashby, { Title: 'Replace failed switch in Bldg 600', Priority: 'Urgent', DueDate: day(-1), Effort: 3, Details: 'Spare is on shelf B2. Coordinate the outage window with the comm focal point.' });
  U(sw, 'Created', p.calloway, 'by SSgt Calloway', -2);
  T(null, { Title: 'Clear the help desk ticket backlog', DueDate: day(2), Effort: 5, AssignedSeatId: seats.pH.Id, OwnerName: seats.pH.Title, Priority: 'High' });
  T(p.ashby, { Title: 'Label new laptops for issue', Lane: 'Equipment', DueDate: day(0), Effort: 2 });
  T(p.ashby, { Title: 'Finish SABC refresher', Lane: 'Training', DueDate: day(4), Priority: 'Low', Effort: 1 });
  const lv = T(p.eberly, { Title: 'Turn in leave request for Dec block', Lane: 'Admin', Priority: 'Low', DueDate: day(4), Status: 'Blocked' });
  U(lv, 'Updated (Blocked)', p.eberly, 'Waiting on supervisor signature', 0);
  T(p.calloway, { Title: 'Review access roster', Lane: 'Admin', DueDate: day(6), IsCUI: true, Effort: 2 });
  T(p.brandt, { Title: 'Image two spare workstations', DueDate: day(1), Effort: 3 });
  T(p.fairbanks, { Title: 'Schedule vehicle inspection', Lane: 'Equipment', DueDate: day(8), Effort: 1, UnitId: units.tb.Id });

  // Questions and sign-offs go to everyone they apply to
  Object.values(p).filter(m => m !== p.kessler).forEach((m, i) => {
    const q = T(m, Object.assign({ Title: 'Attending the holiday party?', Kind: 'RFI', Lane: 'Morale', DueDate: day(5), AnswerOptions: 'Yes, No, Maybe', Effort: 1 }, by(p.kessler)));
    if (m !== p.ashby && i % 5 < 3) { const ans = ['Yes', 'Yes', 'Maybe', 'No', 'Yes'][i % 5]; q.Status = 'Done'; q.CompletedAt = stamp(-(i % 3)); U(q, 'Answer', m, ans, -(i % 3)); }
  });
  mock.lists.Ech_Members.items.filter(m => [units.tb.Id, units.cc.Id].includes(m.UnitId)).forEach((m, i) => T(m, Object.assign({ Title: 'Sign the updated SOP', Kind: 'Mass', Lane: 'Admin', DueDate: day(5), Status: i % 2 ? 'Done' : 'Open', CompletedAt: i % 2 ? stamp(0) : '' }, m === p.fairbanks ? {} : by(p.fairbanks))));
  mock.lists.Ech_Members.items.filter(m => m.UnitId !== flt.Id).forEach((m, i) => T(m, Object.assign({ Title: 'Read the holiday safety brief', Kind: 'Mass', Lane: 'Safety', DueDate: day(8), Status: i % 3 ? 'Open' : 'Done', CompletedAt: i % 3 ? '' : stamp(-1) }, by(p.kessler))));

  T(p.ashby, { Title: 'Fixed the 2nd floor printer queue', Kind: 'Personal', Lane: 'Admin', LogCategory: 'Mission', Status: 'Done', DueDate: day(-2), CompletedAt: stamp(-2), Details: 'Restored printing for 40 users in under an hour.' });
  T(p.morgan, { Title: 'Mentored two Airmen on EPB bullets', Kind: 'Personal', Lane: 'Admin', LogCategory: 'Leadership', Status: 'Done', DueDate: day(-5), CompletedAt: stamp(-5) });

  const cl = P('Ech_Checklists', { Title: 'Annual CBTs', UnitId: units.wc.Id, Lane: 'Training', DueDate: day(12), Audience: 'All', Active: true });
  const items = ['Cyber Awareness', 'SABC', 'CBRN'].map((n, i) => P('Ech_ChecklistItems', { Title: n, ChecklistId: cl.Id, SortOrder: i + 1 }));
  Object.values(p).forEach((m, mi) => items.forEach((it, ii) => P('Ech_ChecklistMarks', {
    Title: `${it.Title} - ${m.Title}`, ChecklistId: cl.Id, ChecklistTitle: cl.Title, ItemId: it.Id, ItemName: it.Title, MemberId: m.Id, MemberName: m.Title,
    UnitId: m.UnitId, TeamName: m.TeamName, Lane: 'Training', DueDate: cl.DueDate, Status: (mi + ii) % 3 === 0 ? 'Done' : (mi + ii) % 4 === 1 ? 'In Progress' : 'Open', Note: mi === 2 && ii === 2 ? 'Mask fitting on the 15th' : ''
  })));

  P('Ech_Settings', { Title: 'Main', FocusLane: 'Training', FocusNote: 'CBT push before the holiday block', FocusUntil: day(5), TestMode: true, DefaultCapacity: 15 });
  units.wc.Settings = JSON.stringify({ recapDay: 5, acct: { on: true, mode: 'time', time: '07:30', lateTo: 'sup' } });
  const A = (m, o) => P('Ech_Absences', Object.assign({ Title: o.Kind + ': ' + m.Title, MemberId: m.Id, MemberName: m.Title, EndDate: o.StartDate, StartTime: '', EndTime: '', Note: '', AddedBy: m.Title }, o));
  A(p.fairbanks, { Kind: 'Leave', StartDate: day(3), EndDate: day(9), Note: 'Holiday leave' });
  A(p.brandt, { Kind: 'Appointment', StartDate: day(0), StartTime: '07:00', EndTime: '09:00' });
  A(p.eberly, { Kind: 'TDY', StartDate: day(6), EndDate: day(12), Note: 'Tech school' });
  A(p.ashby, { Kind: 'Pass', StartDate: day(1) });
  A(p.hargrove, { Kind: 'Leave', StartDate: day(-1), EndDate: day(4), Note: 'Family visit' });
  A(p.northcott, { Kind: 'Training', StartDate: day(2), EndDate: day(4), Note: 'Network+ class' });
  A(p.wexler, { Kind: 'Quarters', StartDate: day(0) });
  A(p.jansen, { Kind: 'Appointment', StartDate: day(1), StartTime: '13:00', EndTime: '15:00' });
  A(p.galloway, { Kind: 'Leave', StartDate: day(8), EndDate: day(15), Note: 'Holiday leave' });
  A(p.quarles, { Kind: 'Leave', StartDate: day(9), EndDate: day(16) });
  // Four weeks of accountability history
  for (let back = 28; back >= 1; back--) {
    const d = new Date(); d.setDate(d.getDate() - back); if ([0, 6].includes(d.getDay())) continue; const ds = day(-back);
    Object.values(p).forEach(m => { const r = rnd(); const st = r < 0.05 ? 'Late' : r < 0.09 ? 'Leave' : r < 0.11 ? 'Appointment' : r < 0.12 ? 'Quarters' : 'Present';
      P('Ech_Accountability', { Title: `${ds} ${m.Title}`, Day: ds, UnitId: units.wc.Id, MemberId: m.Id, MemberName: m.Title, Status: st, ArrivedAt: st === 'Late' ? '07:4' + Math.floor(rnd() * 9) : '', CheckTime: '07:30', TakenBy: p.morgan.Title, Note: '', ReportedAt: stamp(-back), LateTaskId: 0 }); });
  }
  // A couple of kudos
  mock.lists.Ech_Tasks.items.filter(t => t.Status === 'Done' && t.DelegatedById === p.morgan.Id).slice(0, 1).concat(mock.lists.Ech_Tasks.items.filter(t => t.Status === 'Done' && t.DelegatedById === p.dunmore.Id).slice(0, 1))
    .forEach(t => P('Ech_TaskUpdates', { Title: 'Kudos', TaskId: t.Id, AuthorName: t.DelegatedByName, Note: 'Nice work on this.', CreatedAt: stamp(0) }));
  const B = (o) => P('Ech_DashBlocks', Object.assign({ UnitId: units.wc.Id, Width: 'half', Color: '', Pinned: false, DueDate: '', UpdatedBy: p.morgan.Title }, o, { Body: JSON.stringify(o.Body) }));
  B({ Title: 'Welcome', Kind: 'note', SortOrder: 1, Color: 'navy', Pinned: true, Body: { title: 'Welcome to the Work Center', text: '# This week\n**UEI prep** is the main effort.\n- Binders current by Friday\n- Spares counted\nQuestions? Find SSgt Morgan.' } });
  B({ Title: 'UEI', Kind: 'deadline', SortOrder: 2, Color: 'red', Pinned: true, DueDate: day(10), Width: 'third', Body: { title: 'UEI team arrives', text: 'Everything inspection-ready.' } });
  B({ Title: 'Objective', Kind: 'objective', SortOrder: 3, Color: 'blue', Pinned: true, DueDate: day(10), Width: 'third', Body: { title: 'Pass UEI', text: 'Zero repeat findings.', taskId: uei.Id } });
  B({ Title: 'Reward', Kind: 'reward', SortOrder: 4, Color: 'amber', Width: 'third', Pinned: true, Body: { title: 'Team down day', text: 'A down day for the whole work center.', criteria: '100% CBTs done', goal: 18, progress: 7 } });
  B({ Title: 'Links', Kind: 'links', SortOrder: 5, Body: { title: 'Useful links', links: [{ label: 'Leave request', url: 'https://example.mil/leave' }, { label: 'Training tracker', url: 'https://example.mil/training' }] } });
  B({ Title: 'Bring', Kind: 'list', SortOrder: 6, Body: { title: 'Before the holiday block', items: [{ t: 'Turn in leave forms', done: true }, { t: 'Clear your queue', done: false }, { t: 'Sign the SOP', done: false }] } });
  B({ Title: 'Team A news', Kind: 'note', UnitId: units.ta.Id, SortOrder: 1, Color: 'green', Pinned: true, UpdatedBy: p.calloway.Title, Body: { title: 'Help desk this week', text: '**Ticket goal:** under 15 open by Friday.\n- New laptops arrive Wednesday\n- SrA Lindqvist has the on-call phone' } });
  const wd = (n) => { let k = 0, d = 0; const step = n < 0 ? -1 : 1; while (k < Math.abs(n) || [0, 6].includes(new Date(Date.now() + d * 864e5).getDay())) { d += step; if (![0, 6].includes(new Date(Date.now() + d * 864e5).getDay())) k++; } return d; };
  const AP = (m, d, t1, t2, note, kind) => A(m, { Kind: kind || 'Appointment', StartDate: day(wd(d)), StartTime: t1, EndTime: t2, Note: note || '' });
  AP(p.morgan, 0, '09:00', '10:00', 'Flight CC sync', 'Busy'); AP(p.morgan, 0, '13:30', '14:00', 'Dental', 'Appointment'); AP(p.morgan, 1, '08:00', '09:30', 'UEI planning', 'Busy');
  AP(p.morgan, 2, '10:00', '11:00', 'Supervisor call', 'Busy'); AP(p.morgan, 3, '14:00', '16:00', 'Training: NCO PME prep', 'Training'); AP(p.morgan, -1, '15:00', '15:30', 'Records review', 'Busy');
  AP(p.calloway, 0, '10:00', '11:00', 'Vendor meeting', 'Busy'); AP(p.dunmore, 1, '07:30', '08:30', 'PT test', 'Appointment'); AP(p.ingram, 2, '09:00', '11:00', '', 'Appointment');
  A(p.morgan, { Kind: 'Leave', StartDate: day(14), EndDate: day(18), Note: 'Holiday leave' });
  P('Ech_WatchItems', { Title: 'Generator maintenance overdue', OwnerName: p.fairbanks.Title, TeamName: 'Team B', Severity: 'Amber', Note: 'Contractor visit pending', NextCheck: day(3), ChainOnly: false, Active: true });
  P('Ech_WatchItems', { Title: 'Bldg 600 network outage risk', OwnerName: p.calloway.Title, TeamName: 'Team A', Severity: 'Red', Note: 'Single uplink until the switch is replaced', NextCheck: day(1), ChainOnly: true, Active: true });
  // Weekly report entries and who has opened Echelon lately
  const CUST = ['Squadron CC', 'Base hospital', 'Wing staff', 'MPF', 'Security Forces', 'Flight CC', 'Maintenance Group'], IMP = ['Restored service for 40 users', 'Saved 6 hours a week', 'Cleared a 2-week backlog', 'Passed inspection with no findings', 'Kept the mission network up during the exercise'];
  mock.lists.Ech_Tasks.items.filter(t => t.Status === 'Done' && t.OwnerMemberId).forEach((t, i) => { if (i % 2 === 0) Object.assign(t, { OnWar: true, Customer: CUST[i % CUST.length], Importance: ['Low', 'Medium', 'Medium', 'High', 'Critical'][i % 5], Details: t.Details || IMP[i % IMP.length] }); });
  // Every blocked task says what it is waiting on
  const WHY = ['Waiting on the part from supply (ETA Friday)', 'Need the customer to pick a time for the outage', 'Waiting on the contractor to finish the room', 'Account request stuck at the help desk', 'Need the supervisor to sign the form', 'Vendor has not shipped the license key'];
  mock.lists.Ech_Tasks.items.filter(t => t.Status === 'Blocked' && !mock.lists.Ech_TaskUpdates.items.some(u => u.TaskId === t.Id && /Blocked/.test(u.Title))).forEach((t, i) => P('Ech_TaskUpdates', { Title: 'Status: Blocked', TaskId: t.Id, AuthorName: t.OwnerName, Note: `Status: In Progress to Blocked. Note: ${WHY[i % WHY.length]}`, CreatedAt: stamp(-1) }));
  // ----- Groups: outside the chain of command -----
  const G = (title, desc, privacy, color, owner, members, o) => {
    const g = P('Ech_Groups', Object.assign({ Title: title, Description: desc, Privacy: privacy, OwnerId: owner.Id, OwnerName: owner.Title, EndDate: '', Color: color, Active: true }, o || {}));
    const gm = (m, role, status, ago) => P('Ech_GroupMembers', { Title: `${m.Title} in ${title}`, GroupId: g.Id, MemberId: m.Id, MemberName: m.Title, Role: role, Status: status, CreatedAt: stamp(-(ago || 20)) });
    gm(owner, 'Owner', 'Member', 60); members.forEach((m, i) => gm(m, 'Member', 'Member', 50 - i));
    g.ask = (m, ago) => gm(m, 'Member', 'Requested', ago || 1);
    g.T = (m, o2) => T(m, Object.assign({ Lane: 'Admin', Effort: 1, GroupId: g.Id }, m === owner ? {} : by(owner), o2));
    return g;
  };
  const booster = G('Booster Club', 'Raises money for squadron morale events. Bake sales, coin drives, the holiday party fund.', 'Public', 'green', p.kessler, [p.ota, p.birch, p.calloway, p.dalton, p.langley, p.whitlock, p.galloway, p.everly]);
  booster.T(p.ota, { Title: 'Run the bake sale table Friday', DueDate: day(wd(3)) });
  booster.T(p.birch, { Title: 'Count the coin drive jars', DueDate: day(2), Status: 'In Progress' });
  booster.T(p.kessler, { Title: 'Post the fund balance', DueDate: day(-3), Status: 'Done', CompletedAt: stamp(-3) });
  const party = G('Holiday Party Committee', 'Planning the flight holiday party: venue, food, gifts, music.', 'Public', 'red', p.yates, [p.ashby, p.lindqvist, p.dalton, p.holloway, p.kessler], { EndDate: day(16) });
  party.T(p.yates, { Title: 'Book the venue', DueDate: day(-6), Status: 'Done', CompletedAt: stamp(-6) });
  party.T(p.ashby, { Title: 'Collect RSVPs and food choices', DueDate: day(5), Status: 'In Progress' });
  party.T(p.dalton, { Title: 'Buy decorations', DueDate: day(8) });
  party.T(p.lindqvist, { Title: 'Line up music', DueDate: day(9) });
  party.T(p.holloway, { Title: 'White elephant rules and sign-up', DueDate: day(6) });
  const ucc = G('Unit Control Center (UCC)', 'Staffs the control center for exercises and real-world events: recalls, checklists, the shift roster.', 'Private', 'purple', p.hollis, [p.tolliver, p.morgan, p.prescott, p.vickers]);
  ucc.T(p.tolliver, { Title: 'Update the UCC recall roster', DueDate: day(10) });
  ucc.T(p.prescott, { Title: 'Check the UCC checklists before the exercise', DueDate: day(4), Status: 'In Progress' });
  ucc.ask(p.zeller, 2);
  const mentor = G('Mentorship Circle', 'Monthly sessions for Airmen working toward their next stripe: EPBs, PME, board prep.', 'Private', 'navy', p.morgan, [p.calloway, p.brandt, p.quarles, p.galloway]);
  mentor.T(p.morgan, { Title: 'Set the January session topic', DueDate: day(7) });
  mentor.T(p.brandt, { Title: 'Bring two practice board questions', DueDate: day(7) });
  mentor.ask(p.eberly, 1); mentor.ask(p.ashby, 0);
  const run5k = G('Running Club', 'Group runs Tuesday and Thursday at 1600 from the fitness center. All paces.', 'Public', 'blue', p.ulrich, [p.ashby, p.kaplan, p.finch, p.mercer, p.radford, p.hargrove, p.sutter]);
  run5k.T(p.ulrich, { Title: 'Sign the club up for the Turkey Trot 5K', DueDate: day(12) });
  G('Network+ Study Group', 'Working through Security+ and Network+ together before the January exam window.', 'Public', 'amber', p.northcott, [p.ingram, p.rowe, p.sutter, p.nash], { EndDate: day(45) })
    .T(p.northcott, { Title: 'Book the training room for Wednesdays', DueDate: day(3) });
  G('Facility Managers', 'Building custodians for the flight. Work orders, keys, fire drills.', 'Private', '', p.abernathy, [p.fairbanks, p.kaplan, p.yates]);
  G('Safety Reps', 'One rep per team. Monthly spot checks and the safety briefing before every long weekend.', 'Private', 'amber', p.kaplan, [p.albright, p.prescott, p.dunmore]);
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const post = (g, m, body, h, urgent) => P('Ech_GroupPosts', { Title: `${g.Title}: ${body}`.slice(0, 250), GroupId: g.Id, AuthorId: m.Id, AuthorName: m.Title, Body: body, Urgent: !!urgent, CreatedAt: ago(h) });
  const everyone = Object.values(p).filter(m => m !== p.kessler && m !== p.hollis);
  const vol = G('Volunteer Opportunities', 'Volunteer chances from the shirt and flight leadership: base events, school visits, honor guard details. Owners post, everyone reads.', 'Public', 'navy', p.kessler, everyone.filter((m, i) => i % 3 !== 2), { Posting: 'Owners' });
  P('Ech_GroupMembers', { Title: `${p.hollis.Title} in ${vol.Title}`, GroupId: vol.Id, MemberId: p.hollis.Id, MemberName: p.hollis.Title, Role: 'Owner', Status: 'Member', CreatedAt: ago(900) });
  post(vol, p.kessler, 'Base 5K needs 10 course marshals Saturday 0700 to 1000. Reply here or tell your supervisor.', 5);
  post(vol, p.hollis, 'Elementary school career day, Jan 8. Two Airmen to talk about cyber jobs. Counts toward your volunteer hours.', 30);
  post(vol, p.kessler, 'Honor guard is short for the Friday retirement ceremony. Need 2 people with a clean service dress.', 52);
  const help = G('Emergency Help Bulletin', 'Last-minute help: a ride, a shift swap, hands for a move, a vehicle jump. Anyone in the group can post. Mark it urgent if it is for today.', 'Public', 'red', p.diaz, everyone.filter((m, i) => i % 2 === 0));
  post(help, p.wexler, 'Car will not start in the Bldg 402 lot. Anyone have jumper cables? I am by the back door.', 1, true);
  post(help, p.ota, 'Need one person to swap the Sunday CQ shift. I can take any weekday next week.', 20);
  const r5 = G('Rising 5', 'Junior enlisted council: Amn to SrA. Meets the first Thursday of the month. Community service and a voice to leadership.', 'Private', 'green', p.langley, [p.birch, p.ota, p.vickers, p.wexler, p.mercer], { Reach: 'unit:' + flt.Id });
  r5.T(p.langley, { Title: 'Plan the January food bank volunteer day', DueDate: day(18) });
  post(r5, p.langley, 'Meeting moved to the training room this month. Bring ideas for the spring fundraiser.', 26);
  r5.ask(p.ashby, 3);
  const dnd = G('D&D Night', 'Tabletop games every other Friday at 1800, rec center room B. New players welcome; we have spare dice and character sheets.', 'Public', 'purple', p.rowe, [p.everly, p.iwata, p.sutter, p.pruitt]);
  post(dnd, p.rowe, 'Session 7 this Friday. Level up your characters before we start!', 40);
  const ev = G('Flight Events', 'Everything social: holiday party, sports day, promotion parties, farewells. Join to hear about them first.', 'Public', 'amber', p.kessler, everyone.filter((m, i) => i % 4 !== 3), { Posting: 'Owners' });
  post(ev, p.kessler, 'Promotion party for SrA Langley, Friday 1500 in the break room. Cake provided.', 8);
  post(ev, p.kessler, 'Sports day is Feb 14. Teams of 6. Sign-up sheet goes out next week.', 74);
  G('Client Systems Coffee Fund', '$5 a month keeps the coffee pot going. Only shows for people in Client Systems.', 'Public', 'amber', p.calloway, [p.brandt, p.zeller, p.dunmore], { Reach: 'unit:' + units.wc.Id });
  const lead = G('Flight Leadership', 'Commander, chief and NCOICs. Hidden: only members see it.', 'Private', 'navy', p.hollis, [p.kessler, p.morgan, p.abernathy, p.tolliver], { Reach: 'hidden', Posting: 'Owners' });
  post(lead, p.hollis, 'Readiness review slides due to me by Thursday COB. One slide per work center.', 18);
  post(party, p.yates, 'Venue is booked: rec center ballroom, Dec 19 at 1800. RSVPs to A1C Ashby by Wednesday.', 28);
  post(booster, p.kessler, 'Bake sale raised $412 last week. Thank you to everyone who baked!', 60);
  G('Fall Cleanup Day', 'Done for the year.', 'Public', 'green', p.corwin, [p.dalton], { EndDate: day(-10) });
  mock.lists.Ech_Members.items.forEach((m, i) => { m.LastSeen = i % 7 === 6 ? day(-20) : day(-(i % 4)); });
  return r;
}

module.exports = { SCHEMA, seedRoster, seedDemo, day };
