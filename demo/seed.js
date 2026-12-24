// Echelon v2 list schema plus demo data. Used by the demo server and the tests.
// Keep SCHEMA in step with tools/echelon-lists.html (test/run.js checks that they match).
const SCHEMA = {
  AppRegistry: ['Payload'],
  Ech_Units: ['ParentUnitId', 'SortOrder', 'Settings'],
  Ech_Positions: ['UnitId', 'SeatType', 'IsLead'],
  Ech_Members: ['Email', 'UnitId', 'TeamName', 'RoleLevel', 'Capacity', 'DepartedOn', 'Prefs', 'LastSeen', 'ArrivalDate', 'DEROS', 'MemberType', 'DutyStart', 'RankDate', 'SepDate', 'AFSC', 'DutyTitle', 'AEFI', 'Building', 'OtherInfo', 'PositionNum', 'TAFMSD'],
  Ech_Assignments: ['PositionId', 'PositionName', 'UnitId', 'MemberId', 'MemberName', 'AssignType', 'EndDate', 'StartDate'],
  Ech_Tasks: ['Kind', 'Lane', 'Priority', 'Status', 'DueDate', 'OwnerMemberId', 'OwnerName', 'UnitId', 'TeamName', 'Details', 'IsCCPriority', 'CompletedAt',
    'AssignedSeatId', 'ParentTaskId', 'AnswerOptions', 'IsCUI', 'Effort', 'IsPinned', 'LogCategory',
    'DelegatedById', 'DelegatedByName', 'PriorityRank', 'RankedBy', 'OnWar', 'Customer', 'Importance', 'GroupId', 'FromPostId', 'BroadcastId'],
  Ech_TaskUpdates: ['TaskId', 'AuthorName', 'Note', 'CreatedAt', 'WatchId'],
  Ech_Checklists: ['UnitId', 'Lane', 'DueDate', 'Audience', 'Active'],
  Ech_ChecklistItems: ['ChecklistId', 'SortOrder'],
  Ech_ChecklistMarks: ['ChecklistId', 'ChecklistTitle', 'ItemId', 'ItemName', 'MemberId', 'MemberName', 'UnitId', 'TeamName', 'Lane', 'DueDate', 'Status', 'Note'],
  Ech_Settings: ['FocusLane', 'FocusNote', 'FocusUntil', 'TestMode', 'DefaultCapacity', 'Config'],
  Ech_WatchItems: ['OwnerName', 'TeamName', 'Severity', 'Note', 'NextCheck', 'ChainOnly', 'Active'],
  Ech_DashBlocks: ['UnitId', 'Kind', 'Body', 'SortOrder', 'Width', 'Color', 'Pinned', 'DueDate', 'UpdatedBy'],
  Ech_ProfileNotes: ['MemberId', 'UnitId', 'Kind', 'Field', 'Value', 'AuthorName', 'AuthorEmail', 'CreatedAt'],
  Ech_Absences: ['MemberId', 'MemberName', 'Kind', 'StartDate', 'EndDate', 'StartTime', 'EndTime', 'Note', 'AddedBy', 'Source', 'ExtId', 'Repeat'],
  Ech_Accountability: ['Day', 'UnitId', 'MemberId', 'MemberName', 'Status', 'ArrivedAt', 'CheckTime', 'TakenBy', 'Note', 'ReportedAt', 'LateTaskId'],
  Ech_Groups: ['Description', 'Privacy', 'OwnerId', 'OwnerName', 'EndDate', 'Color', 'Active', 'Posting', 'Reach', 'TaskBy', 'AddBy'],
  Ech_GroupPosts: ['GroupId', 'AuthorId', 'AuthorName', 'Body', 'Urgent', 'CreatedAt', 'ReplyTo', 'Slots', 'DueDate'],
  Ech_GroupMembers: ['GroupId', 'MemberId', 'MemberName', 'Role', 'Status', 'CreatedAt'],
  Ech_Archive: ['ListName', 'Period', 'UnitId', 'Count', 'Summary', 'ArchivedBy'],
  Ech_Recalls: ['Kind', 'UnitId', 'Details', 'StartedById', 'StartedByName', 'StartedAt', 'EndedAt', 'EndedByName', 'Building'],
  Ech_RecallReplies: ['RecallId', 'MemberId', 'MemberName', 'UnitId', 'Status', 'Note', 'AnsweredAt', 'MarkedBy'],
  Ech_Accounts: ['MemberId', 'MemberName', 'UnitId', 'Account', 'Status', 'Expires', 'Note', 'UpdatedBy', 'LastLogin'],
  Ech_PerfFeedback: ['MemberId', 'MemberName', 'UnitId', 'Kind', 'DoneOn', 'RecordedBy', 'SupervisorId', 'SupervisorName'],
  Ech_Duties: ['MemberId', 'MemberName', 'UnitId', 'Duty', 'StartDate', 'EndDate', 'Letter', 'UpdatedBy'],
  Ech_Training: ['MemberId', 'MemberName', 'UnitId', 'Level', 'Status', 'StartDate', 'CDCDone', 'CDCTotal', 'TasksDone', 'TasksTotal', 'CheckedOn', 'Note', 'UpdatedBy'],
  Ech_Feedback: ['Kind', 'Details', 'FromName', 'FromEmail', 'Status', 'Reply', 'RepliedBy'],
  Ech_Shared: ['Config'],
  Ech_CheckIns: ['MemberId', 'MemberName', 'UnitId', 'Week', 'Feel', 'Plate', 'Done', 'Due', 'Overdue', 'DaysHere', 'WorkDays', 'CreatedAt'],
  Ech_AIRequests: ['Kind', 'Prompt', 'Status', 'Answer', 'AskedById', 'AskedByName', 'AskedAt', 'HasCUI', 'Model', 'CreditsUsed', 'CreditsLeft', 'RequestId', 'Error', 'KeyWarning', 'AnsweredAt'],
  Ech_CompDays: ['MemberId', 'MemberName', 'UnitId', 'EarnedOn', 'Days', 'Reason', 'UseBy', 'AddedBy'],
  Ech_Decorations: ['MemberId', 'MemberName', 'UnitId', 'Award', 'Reason', 'Status', 'PeriodStart', 'PeriodEnd', 'DueDate', 'Note', 'UpdatedBy', 'TaskIds']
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
  // A short saved-change history (SharePoint versions), so History in the task's details has something to show
  { const v = (o, who, hrs, label) => Object.assign({}, uei, o, { VersionLabel: label, IsCurrentVersion: label === '3.0', Created: new Date(Date.now() - hrs * 36e5).toISOString(), Editor: { LookupId: who.Id, LookupValue: who.Title, Email: who.Email } });
    mock.lists.Ech_Tasks.versions = Object.assign(mock.lists.Ech_Tasks.versions || {}, { [uei.Id]: [v({}, p.morgan, 3, '3.0'), v({ Priority: 'Normal' }, p.hollis, 27, '2.0'), v({ Priority: 'Normal', DueDate: day(14) }, p.morgan, 72, '1.0')] }); }
  const s1 = T(p.calloway, Object.assign({ Title: 'Update continuity binder', Lane: 'Readiness', DueDate: day(5), Status: 'In Progress', ParentTaskId: uei.Id, Effort: 3 }, by(p.morgan)));
  const s2 = T(p.fairbanks, Object.assign({ Title: 'Inventory spare parts cage', Lane: 'Equipment', DueDate: day(7), ParentTaskId: uei.Id, Effort: 5, UnitId: units.tb.Id, Status: 'In Progress' }, by(p.morgan)));
  T(p.ashby, { Title: 'Run the self-inspection checklist', Lane: 'Readiness', Status: 'Done', DueDate: day(-1), CompletedAt: stamp(-1), ParentTaskId: uei.Id });
  U(s1, 'Status: In Progress', p.calloway, 'Halfway through the recall section', -1);
  P('Ech_TaskUpdates', { Title: 'Comment', TaskId: s1.Id, AuthorName: p.calloway.Title, Note: 'Recall roster section is done. Waiting on two phone numbers from the orderly room.', CreatedAt: new Date(Date.now() - 3 * 36e5).toISOString() });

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
  const POOL = [['Close out trouble tickets', 'Mission'], ['Re-image returned laptops', 'Equipment'], ['Update the network diagram', 'Mission'], ['Swap UPS batteries in Bldg 402', 'Equipment'],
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

  Object.values(p).forEach((m, i) => {
    const AC = (a, st, ex, ll) => { const it = P('Ech_Accounts', { Title: `${m.Title}: ${a}`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Account: a, Status: st, Expires: ex || '', Note: '', UpdatedBy: p.morgan.Title, LastLogin: ll || '' });
      // How long it has sat: waiting ones were last touched 2 to 25 days ago.
      if (it && st !== 'Active') it.Modified = stamp(-[3, 9, 17, 25, 6, 12, 2][(i + a.length) % 7]);
      return it; };
    AC('NIPR', i === 4 ? 'Waiting on me' : 'Active', '');
    // SIPR needs a login every 30 days: some recent, one due soon, one overdue. Some are still waiting on an office or on the person.
    AC('SIPR', i % 3 === 0 ? 'Waiting on SM' : i % 5 === 2 ? 'Waiting on me' : 'Active', '', i % 3 === 0 ? '' : day([-3, -26, -9, -34, -14][i % 5]));
    if (i % 2 === 0) AC('Admin (elevated)', i % 4 === 0 ? 'Active' : 'Waiting on WCO', i % 4 === 0 ? day(90) : '', i % 4 === 0 ? day(-20) : '');
    // Upgrade training for the newer Airmen: 5-levels in progress, one check over 30 days old.
    if (/^(Amn|A1C)\b/.test(m.Title) && i % 2 === 0) P('Ech_Training', { Title: `${m.Title}: 5-level`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Level: '5-level', Status: 'In training', StartDate: day(-60 - i * 9),
      CDCDone: (i % 4) + 1, CDCTotal: 4, TasksDone: 10 + i * 3, TasksTotal: 60, CheckedOn: day(i % 6 === 0 ? -41 : -6 - (i % 9)), Note: i % 6 === 0 ? 'Behind on volume 3. Study time set for Tuesdays.' : '', UpdatedBy: p.morgan.Title });
    P('Ech_PerfFeedback', { Title: `${m.Title}: Initial`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Kind: 'Initial', DoneOn: day(-150 - i * 7), RecordedBy: p.morgan.Title });
    if (i % 2) P('Ech_PerfFeedback', { Title: `${m.Title}: Midterm`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Kind: 'Midterm', DoneOn: day(-20 - i), RecordedBy: p.morgan.Title });
  });
  [['Unit Deployment Manager', -200, 160, true], ['Safety Rep', -90, 20, true], ['Fitness Program Manager', -30, 335, false], ['Key Control Custodian', -400, -3, true]].forEach(([d, s0, e0, l], i) => { const m = Object.values(p)[i + 1]; if (m) P('Ech_Duties', { Title: `${m.Title}: ${d}`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Duty: d, StartDate: day(s0), EndDate: day(e0), Letter: l, UpdatedBy: p.morgan.Title }); });
  P('Ech_Feedback', { Title: 'Show my dashboard as a list', Kind: 'Feature', Details: 'A plain list view of my dashboard would be easier to print.', FromName: p.ashby.Title, FromEmail: p.ashby.Email, Status: 'New' });
  P('Ech_Feedback', { Title: 'Calendar date was off by a day', Kind: 'Bug', Details: 'Leave I added for Friday showed on Thursday once.', FromName: p.brandt.Title, FromEmail: p.brandt.Email, Status: 'Done', Reply: 'Fixed in the last update. Thanks for the steps.', RepliedBy: p.morgan.Title });
  P('Ech_Settings', { Title: 'Main', FocusLane: 'Training', FocusNote: 'CBT push before the holiday block', FocusUntil: day(5), TestMode: true, DefaultCapacity: 15, Config: JSON.stringify({ checkin: true, feedback: 'https://github.com/ZomBeatz/Project-ECHELON/issues' }) });
  // Workload check-in (a test feature, on in the demo): a few weeks of answers, so Ashby has a usual week and Brandt is still being learned.
  const monAgo = (w) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * w); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const CK = (m, w, Feel, Plate, DaysHere) => P('Ech_CheckIns', { Title: `${m.Title}: week of ${monAgo(w)}`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Week: monAgo(w), Feel, Plate, Done: Math.max(0, Plate - 1), Due: Math.min(1, Plate), Overdue: 0, DaysHere, WorkDays: 5, CreatedAt: new Date().toISOString() });
  CK(p.ashby, 4, 'Good', 5, 5); CK(p.ashby, 3, 'Busy', 7, 5); CK(p.ashby, 2, 'Good', 4, 4); CK(p.ashby, 1, 'Too much', 9, 5);
  CK(p.brandt, 2, 'Good', 6, 5); CK(p.brandt, 1, 'Busy', 8, 5);
  CK(p.zeller, 3, 'Good', 6, 5); CK(p.zeller, 2, 'Good', 5, 5); CK(p.zeller, 1, 'Good', 7, 5);
  units.wc.Settings = JSON.stringify({ recapDay: 5, acct: { on: true, mode: 'time', time: '07:30', lateTo: 'sup' },
    accounts: ['NIPR', 'SIPR', 'Admin (elevated)', 'BUEM'], accSet: { SIPR: { every: 30, self: true, color: '#3b82f6' }, 'Admin (elevated)': { every: 45, self: true, ends: true, color: '#8b5cf6' }, NIPR: { every: 0, self: true, color: '#22c55e' } } });
  const A = (m, o) => P('Ech_Absences', Object.assign({ Title: o.Kind + ': ' + m.Title, MemberId: m.Id, MemberName: m.Title, EndDate: o.StartDate, StartTime: '', EndTime: '', Note: '', AddedBy: m.Title }, o));
  A(p.fairbanks, { Kind: 'Leave', StartDate: day(3), EndDate: day(9), Note: 'Holiday leave' });
  A(p.brandt, { Kind: 'Appointment', StartDate: day(0), StartTime: '07:00', EndTime: '09:00' });
  A(p.eberly, { Kind: 'TDY', StartDate: day(6), EndDate: day(12), Note: 'Tech school' });
  // Comp days: earned days (Ech_CompDays) and one on the calendar.
  const CD = (m, o) => P('Ech_CompDays', Object.assign({ Title: `${m.Title}: ${o.Days} comp`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Reason: '', UseBy: '', AddedBy: 'Demo lead' }, o));
  CD(p.ashby, { EarnedOn: day(-24), Days: 2, Reason: 'Worked the weekend exercise', UseBy: day(36) });
  CD(p.ashby, { EarnedOn: day(-6), Days: 0.5, Reason: 'Late network outage call' });
  CD(p.brandt, { EarnedOn: day(-12), Days: 1, Reason: 'Holiday duty desk', UseBy: day(18) });
  const midWeek = (n) => { const d = new Date(); d.setDate(d.getDate() + n); while (![2, 3, 4].includes(d.getDay())) d.setDate(d.getDate() + (n < 0 ? -1 : 1)); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  A(p.ashby, { Kind: 'Comp day', StartDate: midWeek(-10), EndDate: midWeek(-10) });
  A(p.brandt, { Kind: 'Comp day', StartDate: midWeek(16), EndDate: midWeek(16) });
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
  B({ Title: 'Reward', Kind: 'reward', SortOrder: 4, Color: 'amber', Width: 'third', Pinned: true, Body: { title: 'Team down day', text: 'A down day for the whole work center.', criteria: 'Everyone checks off all three annual CBTs', auto: true, taskIds: [], goal: 1, progress: 0, checklistId: cl.Id } });
  B({ Title: 'Links', Kind: 'links', SortOrder: 5, Body: { title: 'Useful links', links: [{ label: 'Leave request', url: 'https://example.mil/leave' }, { label: 'Training tracker', url: 'https://example.mil/training' }] } });
  B({ Title: 'Bring', Kind: 'list', SortOrder: 6, Body: { title: 'Before the holiday block', items: [{ t: 'Turn in leave forms', done: true }, { t: 'Clear your list', done: false }, { t: 'Sign the SOP', done: false }] } });
  B({ Title: 'Team A news', Kind: 'note', UnitId: units.ta.Id, SortOrder: 1, Color: 'green', Pinned: true, UpdatedBy: p.calloway.Title, Body: { title: 'Help desk this week', text: '**Ticket goal:** under 15 open by Friday.\n- New laptops arrive Wednesday\n- SrA Lindqvist has the on-call phone' } });
  const wd = (n) => { let k = 0, d = 0; const step = n < 0 ? -1 : 1; while (k < Math.abs(n) || [0, 6].includes(new Date(Date.now() + d * 864e5).getDay())) { d += step; if (![0, 6].includes(new Date(Date.now() + d * 864e5).getDay())) k++; } return d; };
  const AP = (m, d, t1, t2, note, kind) => A(m, { Kind: kind || 'Appointment', StartDate: day(wd(d)), StartTime: t1, EndTime: t2, Note: note || '' });
  AP(p.morgan, 0, '09:00', '10:00', 'Flight CC sync', 'Busy'); AP(p.morgan, 0, '13:30', '14:00', 'Dental', 'Appointment'); AP(p.morgan, 1, '08:00', '09:30', 'UEI planning', 'Busy');
  AP(p.morgan, 2, '10:00', '11:00', 'Supervisor call', 'Busy'); AP(p.morgan, 3, '14:00', '16:00', 'Training: NCO PME prep', 'Training'); AP(p.morgan, -1, '15:00', '15:30', 'Records review', 'Busy');
  AP(p.calloway, 0, '10:00', '11:00', 'Vendor meeting', 'Busy'); AP(p.dunmore, 1, '07:30', '08:30', 'PT test', 'Appointment'); AP(p.ingram, 2, '09:00', '11:00', '', 'Appointment');
  A(p.morgan, { Kind: 'Leave', StartDate: day(14), EndDate: day(18), Note: 'Holiday leave' });
  P('Ech_WatchItems', { Title: 'Generator maintenance overdue', OwnerName: p.fairbanks.Title, TeamName: 'Team B', Severity: 'Amber', Note: 'Contractor visit pending', NextCheck: day(3), ChainOnly: false, Active: true });
  const w600 = P('Ech_WatchItems', { Title: 'Bldg 600 network outage risk', OwnerName: p.calloway.Title, TeamName: 'Team A', Severity: 'Red', Note: 'Single uplink until the switch is replaced', NextCheck: day(1), ChainOnly: true, Active: true });
  [['Opened as Amber', p.calloway, 'Second uplink failed its port test during the weekend check.', -6], ['Comment', p.fairbanks, 'Pulled a spare SFP from Bldg 410 stock. Same errors, so it is the switch, not the optic.', -5],
   ['Severity: Amber to Red', p.calloway, '', -4], ['Comment', p.morgan, 'Squadron CC briefed. If the uplink drops, the help desk moves to the Bldg 410 annex.', -3],
   ['Comment', p.calloway, 'Replacement switch shipped. Tracking says Monday. Install window requested for Tuesday 0600.', -1]]
    .forEach(([t, who, note, d]) => P('Ech_TaskUpdates', { Title: t, TaskId: 0, WatchId: w600.Id, AuthorName: who.Title, Note: note, CreatedAt: stamp(d) }));
  // Weekly report entries and who has opened Echelon lately
  // Weekly report entries: the customer and impact follow from what the task was. Questions, sign-offs and
  // read-and-acknowledge items are not accomplishments, so they never go on the WAR.
  const WAR = [
    [/outage after-action/i, 'Squadron CC', ['Root cause and fixes briefed to the commander. Two repeat-outage risks closed.', 'After-action turned into three SOP changes so the same outage cannot happen twice.', 'Timeline and lessons learned sent to the wing within 48 hours.'], 'High'],
    [/trouble tickets/i, 'Base users', ['Cleared the ticket backlog. Average wait dropped from 3 days to same day.', 'Closed 37 tickets this week, oldest one 9 days old.', 'Closed out every ticket older than a week before the holiday block.'], 'Medium'],
    [/account audit/i, 'Wing Cybersecurity Office', ['Removed stale accounts ahead of the quarterly audit. Zero findings.', 'Disabled 22 accounts of people who PCSed, closing an open audit item.'], 'High'],
    [/shadow the help desk/i, 'Help desk', 'Can now run the front counter alone, adding a second person to the rotation.', 'Low'],
    [/network diagram/i, 'Flight leadership', 'Diagram matches the floor again, so outage calls get routed in minutes, not hours.', 'Medium'],
    [/readiness review/i, 'Flight CC', 'Readiness slides delivered on time. Every work center reported green or with a plan.', 'High'],
    [/COMSEC binder/i, 'COMSEC account manager', 'Binder current for the inspection. No discrepancies at the pre-check.', 'Critical'],
    [/fiber spools/i, 'Infrastructure work center', 'Spool count matches the property book, so the backbone job can be ordered.', 'Low'],
    [/loaners/i, 'Help desk', 'Every loaner laptop accounted for and back on the hand receipt.', 'Medium'],
    [/radio shop/i, 'Equipment custodian', ['Annual inventory signed with no missing items.', 'Found and tagged 6 radios missing from the hand receipt.'], 'Medium'],
    [/hard drives/i, 'Base IT asset manager', 'Old drives turned in for destruction, closing out a year of demilitarization paperwork.', 'Medium'],
    [/UPS batteries/i, 'Building custodian', 'Fresh batteries in the comm room UPS. Keeps the network up through short power cuts.', 'High'],
    [/pull fiber/i, 'Mission support group', 'New run is live, giving the office its own uplink instead of a daisy-chained switch.', 'High'],
    [/re-image/i, 'Base users', 'Returned laptops are ready to reissue, saving a new purchase for incoming Airmen.', 'Medium'],
    [/printer/i, '2nd floor staff', 'Printing works again for 40 people.', 'Low'],
    [/cutover plan/i, 'Plans and Ops', 'Cutover can roll back in 15 minutes if anything breaks.', 'High'],
    [/move shares/i, 'Plans and Ops', 'Shared drives moved to the new SAN with no lost files.', 'High']
  ];
  const notAcc = (t) => t.Kind === 'RFI' || t.Kind === 'Mass' || /^(sign|read|attending)\b/i.test(t.Title || '');
  mock.lists.Ech_Tasks.items.filter(t => t.Status === 'Done' && t.OwnerMemberId).forEach(t => {
    if (notAcc(t)) { t.OnWar = false; return; }
    const w = WAR.find(([re]) => re.test(t.Title || ''));
    if (w) Object.assign(t, { OnWar: true, Customer: w[1], Importance: w[3], Details: Array.isArray(w[2]) ? w[2][t.Id % w[2].length] : w[2] });
  });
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
  const v5k = post(vol, p.kessler, 'Base 5K needs 10 course marshals Saturday 0700 to 1000. Press Take it on and it lands in your group tasks.', 5); Object.assign(v5k, { Slots: 10, DueDate: day(1) });
  const vcd = post(vol, p.hollis, 'Elementary school career day, Jan 8. Two Airmen to talk about cyber jobs. Counts toward your volunteer hours.', 30); Object.assign(vcd, { Slots: 2, DueDate: day(28) });
  const vhg = post(vol, p.kessler, 'Honor guard is short for the Friday retirement ceremony. Need 2 people with a clean service dress.', 52); Object.assign(vhg, { Slots: 2, DueDate: day(0) });
  const help = G('Emergency Help Bulletin', 'Last-minute help: a ride, a shift swap, hands for a move, a vehicle jump. Anyone in the group can post. Mark it urgent if it is for today.', 'Public', 'red', p.diaz, everyone.filter((m, i) => i % 2 === 0));
  const car = post(help, p.wexler, 'Car will not start in the Bldg 402 lot. Anyone have jumper cables? I am by the back door.', 1, true);
  const reply = (to, m, body, h) => P('Ech_GroupPosts', { Title: `Re: ${body}`.slice(0, 250), GroupId: to.GroupId, AuthorId: m.Id, AuthorName: m.Title, Body: body, Urgent: false, ReplyTo: to.Id, CreatedAt: ago(h) });
  reply(car, p.ota, 'I have cables in my truck. Walking over now.', 0.8); reply(car, p.wexler, 'Thank you! Silver Corolla by the dumpster.', 0.7); reply(car, p.ota, 'Running. Let it idle 15 minutes before you shut it off.', 0.3);
  post(help, p.ota, 'Need one person to swap the Sunday CQ shift. I can take any weekday next week.', 20);
  const took = (x, g, m, st) => P('Ech_Tasks', { Title: String(x.Body).split('.')[0].slice(0, 120) + '...', Kind: 'Task', Lane: 'Morale', Priority: 'Normal', Status: st || 'Open', DueDate: x.DueDate || '', Effort: 1, OwnerMemberId: m.Id, OwnerName: m.Title, UnitId: m.UnitId, TeamName: m.TeamName || '', AssignedSeatId: 0, ParentTaskId: 0, Details: `${g.Title}, posted by ${x.AuthorName}:\n${x.Body}`, IsCUI: false, CompletedAt: '', GroupId: g.Id, FromPostId: x.Id });
  [p.morgan, p.brandt, p.eberly, p.langley, p.rowe, p.northcott].forEach(m => { took(v5k, vol, m); reply(v5k, m, "I'll take this on.", 4); });
  took(vhg, vol, p.yates); took(vhg, vol, p.albright); took(vcd, vol, p.ota);
  reply(vhg, p.yates, "I'll take this on.", 40); reply(vhg, p.albright, "I'll take this on. Service dress is at the cleaners, back Thursday.", 30); reply(v5k, p.kessler, 'Marshal brief is 0645 at the start line. Reflective belts provided.', 2);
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
  // ===================== A real day in the flight =====================
  const MEM = mock.lists.Ech_Members.items, UNITS = mock.lists.Ech_Units.items, uBy = (t) => UNITS.find(u => u.Title === t);
  const uTrain = uBy('Training'), uPlans = uBy('Plans and Records'), uAnt = uBy('Antenna crew'), uSrv = uBy('Server room');
  // Arrival dates and DEROS: history behind the roster and a future in front of it
  MEM.forEach((m, i) => { const lead = /^(Capt|MSgt|TSgt)/.test(m.Title) ? 18 : 2; m.ArrivalDate = day(-30 * (lead + Math.floor(rnd() * 30))); if (i % 3 === 1) m.DEROS = day(30 * (1 + Math.floor(rnd() * 14))); });
  // Duty start, date of rank and AFSC (made up), as a roster import would bring them
  MEM.forEach((m, i) => { const a = Math.round((new Date(m.ArrivalDate) - Date.now()) / 864e5); m.DutyStart = day(Math.min(0, a + 14 + Math.floor(rnd() * Math.max(1, -a))));
    if (/\((CIV|CTR)\)/.test(m.Title)) return; m.RankDate = day(-30 * (3 + Math.floor(rnd() * 30))); m.AFSC = ['1D751', '1D771', '1D731', '1D751'][i % 4]; });
  [[p.wexler, 40], [p.birch, 75], [p.dalton, 58], [p.galloway, 120], [p.yates, 160], [p.kaplan, 200]].forEach(([m, d]) => { m.DEROS = day(d); });
  p.zeller.ArrivalDate = day(-24); p.radford.ArrivalDate = day(-50); p.iwata.ArrivalDate = day(-9);
  const gone = [['SSgt Pell', units.ta, -40], ['SrA Okafor', uSrv, -95], ['TSgt Brennan', inf, -150], ['A1C Delacroix', uPlans, -210], ['SrA Marsh', units.cc, -300]];
  gone.forEach(([n, u, d]) => { const m = NM(n, n.split(' ')[1].toLowerCase() + '.left', u, 'Member'); m.ArrivalDate = day(d - 700); m.DepartedOn = day(d); });
  const inbound = [['Amn Quill', units.ta, 20], ['A1C Vance', uSrv, 45], ['SSgt Maddox', uTrain, 75], ['Amn Sato', uAnt, 110], ['SrA Bishop', units.tc, 150]];
  inbound.forEach(([n, u, d]) => { const m = NM(n, n.split(' ')[1].toLowerCase(), u, 'Member'); m.ArrivalDate = day(d); });
  // Accountability for all three work centers, with alert times at each level
  const setS = (u, o) => { u.Settings = JSON.stringify(Object.assign(JSON.parse(u.Settings || '{}'), o)); };
  setS(flt, { notifyAt: '08:30' }); setS(units.wc, { notifyAt: '08:00' });
  // Leave rules: Team B keeps two people at work with a lead, so the Calendar shows the days Fairbanks' leave leaves it short.
  setS(units.tb, { leave: { min: 2, lead: true } }); setS(units.wc, { leave: { duties: [{ d: 'Safety Rep', keep: 1 }] } });
  setS(inf, { acct: { on: true, mode: 'time', time: '07:00', lateTo: 'sup' }, notifyAt: '07:45' });
  setS(cr, { acct: { on: true, mode: 'time', time: '07:30', lateTo: 'sup' }, notifyAt: '08:15' });
  const coverU = (m) => { let id = m.UnitId; for (let i = 0; i < 20 && id; i++) { const u = UNITS.find(x => x.Id === id); if (JSON.parse(u.Settings || '{}').acct && JSON.parse(u.Settings).acct.on) return u; id = u.ParentUnitId; } return null; };
  const ABS = mock.lists.Ech_Absences.items, awayOn = (m, d) => ABS.find(a => a.MemberId === m.Id && !a.StartTime && a.StartDate <= d && (a.EndDate || a.StartDate) >= d && !['Appointment', 'Busy'].includes(a.Kind));
  // ----- More calendar: holiday block, a long PME class, an exercise TDY, appointments for everyone, a commander's call -----
  const live = MEM.filter(m => !m.DepartedOn && !(m.ArrivalDate > day(0)));
  live.filter((m, i) => i % 4 === 0 && m !== p.morgan && m !== p.fairbanks).forEach((m, i) => A(m, { Kind: 'Leave', StartDate: day(12 + (i % 3)), EndDate: day(19 + (i % 4)), Note: 'Holiday block' }));
  A(p.langley, { Kind: 'Training', StartDate: day(-10), EndDate: day(25), Note: 'Airman Leadership School' });
  [p.dalton, p.everly, p.mercer, p.nash].forEach(m => A(m, { Kind: 'TDY', StartDate: day(wd(3)), EndDate: day(wd(3) + 4), Note: 'Comm exercise, Camp Grayling' }));
  A(p.kessler, { Kind: 'TDY', StartDate: day(wd(6)), EndDate: day(wd(6) + 2), Note: 'Senior NCO conference' });
  A(p.hollis, { Kind: 'Leave', StartDate: day(-8), EndDate: day(-4), Note: 'Leave' });
  const APPT = [['Dental', 'Appointment'], ['Medical', 'Appointment'], ['Finance', 'Appointment'], ['PT test', 'Appointment'], ['Supervisor feedback', 'Busy'], ['Vehicle inspection', 'Busy'], ['MPF', 'Appointment'], ['Training: CompTIA lab', 'Training']];
  live.forEach((m, i) => { const k = 1 + (i % 3); for (let j = 0; j < k; j++) { const [note, kind] = APPT[(i + j * 3) % APPT.length], dd = wd(((i * 7 + j * 5) % 12) - 3), h = 8 + ((i + j) % 7); AP(m, (i * 7 + j * 5) % 12 - 3, `${pad(h)}:00`, `${pad(h + 1)}:${j % 2 ? '30' : '00'}`, note, kind); } });
  live.filter(m => m.UnitId !== flt.Id || m === p.hollis || m === p.kessler).forEach(m => AP(m, 4, '15:00', '16:00', "Commander's call", 'Busy'));
  // Roll call history for 45 workdays, then today
  mock.lists.Ech_Accountability.items.length = 0;
  for (let back = 45; back >= 0; back--) {
    const dd = new Date(); dd.setDate(dd.getDate() - back); if ([0, 6].includes(dd.getDay())) continue; const ds = day(-back);
    live.forEach((m, mi) => { const cu = coverU(m); if (!cu || m.ArrivalDate > ds) return; if (back === 0 && cu === cr) return; // Cyber Readiness has not taken today's roll call yet
      const aw = awayOn(m, ds), r = rnd(); let st = aw ? aw.Kind : r < 0.045 ? 'Late' : r < 0.06 ? 'Appointment' : r < 0.07 ? 'Quarters' : 'Present';
      if (back === 0 && m === p.upton) st = 'Not here';
      const time = JSON.parse(cu.Settings).acct.time, lead = LEADS[cu.Id] || p.morgan;
      P('Ech_Accountability', { Title: `${ds} ${m.Title}`, Day: ds, UnitId: cu.Id, MemberId: m.Id, MemberName: m.Title, Status: st, ArrivedAt: st === 'Late' ? time.slice(0, 3) + pad(15 + Math.floor(rnd() * 40)) : '', CheckTime: time, TakenBy: lead.Title, Note: st === 'Not here' ? 'No answer on phone, texted at 0745' : '', ReportedAt: back ? stamp(-back) : new Date(new Date().setHours(+time.slice(0, 2), +time.slice(3) + 4, 0, 0)).toISOString(), LateTaskId: 0 });
    });
  }
  // ----- Projects for every team: big, small, done and in flight -----
  const fib = T(p.abernathy, Object.assign({ Title: 'Fiber backbone upgrade, Bldgs 400 to 600', Kind: 'Intent', Lane: 'Mission', Priority: 'High', DueDate: day(34), IsCCPriority: true, Effort: 13, Status: 'In Progress', Details: 'End state: every building on the new 10G ring, old copper trunks pulled, as-builts in the drawing set.' }, by(p.hollis)));
  const f1 = T(p.corwin, Object.assign({ Title: 'Pull new fiber, 400 row', Lane: 'Mission', DueDate: day(18), ParentTaskId: fib.Id, Effort: 8, Status: 'In Progress' }, by(p.abernathy)));
  T(p.dalton, Object.assign({ Title: 'Pull fiber: Bldg 401 to 405', DueDate: day(6), ParentTaskId: f1.Id, Effort: 5 }, by(p.corwin), done(4)));
  T(p.everly, Object.assign({ Title: 'Pull fiber: Bldg 406 to 410', DueDate: day(10), ParentTaskId: f1.Id, Effort: 5, Status: 'In Progress' }, by(p.corwin)));
  T(p.finch, Object.assign({ Title: 'Label and test new strands', DueDate: day(14), ParentTaskId: f1.Id, Effort: 3 }, by(p.corwin)));
  const f2 = T(p.kaplan, Object.assign({ Title: 'Cut over core switches to the new ring', Lane: 'Mission', DueDate: day(30), ParentTaskId: fib.Id, Effort: 8 }, by(p.abernathy)));
  T(p.langley, Object.assign({ Title: 'Write the cutover plan and rollback steps', Lane: 'Admin', DueDate: day(12), ParentTaskId: f2.Id, Effort: 3 }, by(p.kaplan), done(2)));
  T(p.mercer, Object.assign({ Title: 'Stage and configure the new core switches', DueDate: day(20), ParentTaskId: f2.Id, Effort: 5, Status: 'In Progress' }, by(p.kaplan)));
  T(p.oakes, Object.assign({ Title: 'Schedule the outage with every building custodian', Lane: 'Customer support', DueDate: day(16), ParentTaskId: f2.Id, Effort: 2 }, by(p.kaplan)));
  const san = T(p.prescott, Object.assign({ Title: 'Migrate file shares to the new SAN', Lane: 'Mission', DueDate: day(21), Effort: 8, Status: 'In Progress', Details: '12 TB across 40 shares. Move after hours, one department a night.' }, by(p.kaplan)));
  T(p.rowe, Object.assign({ Title: 'Move shares: Ops and Plans', DueDate: day(8), ParentTaskId: san.Id, Effort: 3 }, by(p.prescott), done(1)));
  T(p.sutter, Object.assign({ Title: 'Move shares: Finance and HR', DueDate: day(15), ParentTaskId: san.Id, Effort: 3 }, by(p.prescott)));
  T(p.gentry, Object.assign({ Title: 'Replace antenna mast lighting', Lane: 'Safety', DueDate: day(9), Effort: 3, Status: 'In Progress' }, by(p.corwin)));
  T(p.holloway, Object.assign({ Title: 'Order replacement obstruction lights', Lane: 'Equipment', DueDate: day(3), Effort: 1 }, by(p.gentry), done(3)));
  const cyb = T(p.tolliver, Object.assign({ Title: 'Cyber inspection readiness', Kind: 'Intent', Lane: 'Readiness', Priority: 'High', DueDate: day(40), IsCCPriority: true, Effort: 8, Details: 'Every Airman current on CBTs, every record within disposition, every self-inspection item green.' }, by(p.hollis)));
  const c1 = T(p.ulrich, Object.assign({ Title: 'Get every Airman current on CBTs', Lane: 'Training', DueDate: day(21), ParentTaskId: cyb.Id, Effort: 5, Status: 'In Progress' }, by(p.tolliver)));
  T(p.vickers, Object.assign({ Title: 'Pull the overdue CBT report for each work center', Lane: 'Admin', DueDate: day(4), ParentTaskId: c1.Id, Effort: 2 }, by(p.ulrich), done(2)));
  T(p.whitlock, Object.assign({ Title: 'Book the training room for a CBT catch-up day', Lane: 'Admin', DueDate: day(7), ParentTaskId: c1.Id, Effort: 1 }, by(p.ulrich)));
  const c2 = T(p.yates, Object.assign({ Title: 'Records cleanup: files past disposition', Lane: 'Admin', DueDate: day(30), ParentTaskId: cyb.Id, Effort: 5 }, by(p.tolliver)));
  T(p.ota, Object.assign({ Title: 'Records cleanup: shared drive, 2019 and older', DueDate: day(14), ParentTaskId: c2.Id, Effort: 3, Status: 'In Progress' }, by(p.yates)));
  T(p.pruitt, Object.assign({ Title: 'Records cleanup: file plan update', DueDate: day(18), ParentTaskId: c2.Id, Effort: 2 }, by(p.yates)));
  T(p.radford, Object.assign({ Title: 'Records cleanup: shred bin pickup', Lane: 'Security', DueDate: day(5), ParentTaskId: c2.Id, Effort: 1 }, by(p.yates), done(0)));
  T(p.fairbanks, Object.assign({ Title: 'Replace UPS units in the comm closet', Lane: 'Facilities', DueDate: day(11), Effort: 3, Status: 'In Progress' }, by(p.morgan)));
  const trn = T(p.ulrich, Object.assign({ Title: 'Build the new Airman training plan', Lane: 'Training', DueDate: day(28), Effort: 5, Details: 'First 90 days: who teaches what, which CDCs, which shadow shifts.' }, by(p.tolliver)));
  const spn = T(p.kessler, { Title: 'Flight sponsorship for inbound Airmen', Lane: 'Personnel', DueDate: day(15), Effort: 2, Details: 'Sponsors for Amn Quill, A1C Vance, SSgt Maddox, Amn Sato and SrA Bishop.' });
  T(p.calloway, Object.assign({ Title: 'Sponsor Amn Quill (arrives in 3 weeks)', Lane: 'Personnel', DueDate: day(14), Effort: 2 }, by(p.kessler)));
  T(p.hollis, { Title: 'Quarterly awards package', Lane: 'Personnel', DueDate: day(20), Effort: 3, Priority: 'High' });
  T(p.diaz, { Title: 'Clean up the flight SharePoint site', Lane: 'Admin', DueDate: day(10), Effort: 3, Status: 'In Progress' });
  // ----- Team boards for every work center and team -----
  const BB = (u, who, o) => P('Ech_DashBlocks', Object.assign({ UnitId: u.Id, Width: 'third', Color: '', Pinned: false, DueDate: '', UpdatedBy: who.Title, SortOrder: 1 }, o, { Body: JSON.stringify(o.Body) }));
  BB(flt, p.hollis, { Title: 'Flight news', Kind: 'note', Width: 'half', Color: 'navy', Pinned: true, Body: { title: 'From the Flight Commander', text: '**Two big efforts this month:** the fiber backbone and cyber inspection readiness.\n- Holiday block starts ' + new Date(day(12) + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + '. Get leave in now.\n- Five Airmen are inbound. Sponsors, reach out this week.' } });
  BB(flt, p.hollis, { Title: 'Ready for inbound', Kind: 'objective', Color: 'green', Pinned: true, DueDate: day(28), SortOrder: 1, Body: { title: 'Ready for our five inbound Airmen', text: 'Sponsors set, CBTs current, a training plan for their first 90 days.', taskIds: [spn.Id, c1.Id, trn.Id], taskId: spn.Id } });
  // Team focus: set by the team lead, shown to the team and everyone under it.
  setS(cr, { focus: { lane: 'Training', note: 'Every CBT current before the inspection', until: day(21), by: 'TSgt Tolliver', at: new Date().toISOString() } });
  setS(inf, { focus: { lane: 'Equipment', note: 'Fiber cutover prep: labels, spares, rollback plan', until: day(30), by: 'TSgt Abernathy', at: new Date().toISOString() } });
  BB(flt, p.kessler, { Title: 'Holiday block', Kind: 'deadline', Color: 'red', Pinned: true, DueDate: day(12), SortOrder: 2, Body: { title: 'Holiday block starts', text: 'Turn in leave and clear your list.' } });
  BB(flt, p.kessler, { Title: 'Links', Kind: 'links', SortOrder: 3, Body: { title: 'Flight links', links: [{ label: 'Leave request', url: 'https://example.mil/leave' }, { label: 'Sponsor checklist', url: 'https://example.mil/sponsor' }, { label: 'Awards guide', url: 'https://example.mil/awards' }] } });
  BB(inf, p.abernathy, { Title: 'Fiber goal', Kind: 'objective', Width: 'half', Color: 'blue', Pinned: true, DueDate: day(34), Body: { title: 'Fiber backbone upgrade', text: 'Every building on the 10G ring before the end of the quarter.', taskId: fib.Id } });
  BB(inf, p.abernathy, { Title: 'Cutover', Kind: 'deadline', Color: 'amber', Pinned: true, DueDate: day(30), SortOrder: 2, Body: { title: 'Core cutover weekend', text: 'All hands Saturday 0600.' } });
  BB(inf, p.abernathy, { Title: 'Safety', Kind: 'list', SortOrder: 3, Body: { title: 'Before you climb', items: [{ t: 'Harness inspected', done: true }, { t: 'Spotter on the ground', done: true }, { t: 'Weather check', done: false }] } });
  BB(cr, p.tolliver, { Title: 'Inspection', Kind: 'objective', Width: 'half', Color: 'purple', Pinned: true, DueDate: day(40), Body: { title: 'Cyber inspection ready', text: 'Zero overdue CBTs, zero records past disposition.', taskId: cyb.Id } });
  BB(cr, p.tolliver, { Title: 'CBT race', Kind: 'reward', Color: 'green', Pinned: true, SortOrder: 2, Body: { title: 'Pizza for the first team at 100%', text: 'First team with every CBT current wins lunch.', criteria: 'Every CBT current', goal: 3, progress: 1 } });
  BB(units.tb, p.fairbanks, { Title: 'Team B', Kind: 'note', Color: 'green', Pinned: true, Body: { title: 'Team B this week', text: '- UPS swap Tuesday night\n- SrA Wexler leaves in 6 weeks: shadow him on the generator checks' } });
  BB(units.tc, p.dunmore, { Title: 'Radio room', Kind: 'deadline', Color: 'red', Pinned: true, DueDate: day(6), Body: { title: 'Radio room inspection', text: 'Racks labeled, logs current.' } });
  BB(units.cc, p.albright, { Title: 'Cable stock', Kind: 'list', Pinned: true, Body: { title: 'Cable cage count', items: [{ t: 'Fiber spools', done: true }, { t: 'Patch cables', done: false }, { t: 'Update the stock sheet', done: false }] } });
  BB(uTrain, p.ulrich, { Title: 'CBTs', Kind: 'note', Color: 'amber', Pinned: true, Body: { title: 'CBT catch-up day', text: 'Thursday 0800 to 1200, training room. Bring your CAC.' } });
  BB(uPlans, p.yates, { Title: 'Records', Kind: 'objective', Color: 'blue', Pinned: true, DueDate: day(30), Body: { title: 'Records cleanup', text: 'Shared drive and file plan.', taskId: c2.Id } });
  BB(uSrv, p.prescott, { Title: 'SAN', Kind: 'note', Color: 'navy', Pinned: true, Body: { title: 'File share moves', text: 'One department a night after 1800. Users get an email the day before.' } });
  // ----- Watch items, kudos and WAR entries across the flight -----
  P('Ech_WatchItems', { Title: 'Antenna mast lighting out', OwnerName: p.gentry.Title, TeamName: 'Antenna crew', Severity: 'Amber', Note: 'Replacement lights ordered', NextCheck: day(3), ChainOnly: false, Active: true });
  P('Ech_WatchItems', { Title: 'Three Airmen overdue on Cyber Awareness', OwnerName: p.ulrich.Title, TeamName: 'Training', Severity: 'Amber', Note: 'Catch-up day Thursday', NextCheck: day(4), ChainOnly: true, Active: true });
  P('Ech_WatchItems', { Title: 'Network Ops losing SSgt Kaplan in 7 months', OwnerName: p.abernathy.Title, TeamName: 'Infrastructure', Severity: 'Green', Note: 'Grooming SrA Langley as backup', NextCheck: day(30), ChainOnly: true, Active: true });
  const TK = mock.lists.Ech_Tasks.items;
  [[TK.find(t => t.Title === 'Pull fiber: Bldg 401 to 405'), p.corwin, 'Two days ahead of schedule. Great work.'], [TK.find(t => t.Title === 'Write the cutover plan and rollback steps'), p.kaplan, 'Clear and complete. This plan is the model.'], [TK.find(t => t.Title === 'Move shares: Ops and Plans'), p.prescott, 'Zero tickets the next morning.']]
    .forEach(([t, who, note]) => { if (!t) return; P('Ech_TaskUpdates', { Title: 'Kudos', TaskId: t.Id, AuthorName: who.Title, Note: note, CreatedAt: stamp(0) }); const w = WAR.find(([re]) => re.test(t.Title)); Object.assign(t, { OnWar: true, Customer: w ? w[1] : 'Flight leadership', Importance: 'High', Details: w ? (Array.isArray(w[2]) ? w[2][0] : w[2]) : 'Finished ahead of schedule.' }); });
  // ----- Everyone makes Echelon their own -----
  const LOOK = { morgan: { bg: 'navy', accent: '#2563eb', title: 'Client Systems HQ', motto: 'Take care of people, get the mission done' }, hollis: { bg: 'steel', accent: '#1e3a8a', title: 'Ops Flight', motto: 'Ready, relevant, resilient' },
    kessler: { bg: 'sand', accent: '#92400e', title: 'Chief\'s desk', motto: 'People first' }, calloway: { bg: 'ocean', accent: '#0e7490', title: 'Help desk', motto: 'Close it today' }, ashby: { bg: 'dusk', accent: '#7c3aed', title: 'My day', motto: 'One ticket at a time' },
    gentry: { bg: 'forest', accent: '#15803d', title: 'Antenna crew', motto: 'Up the tower, safe and steady' }, abernathy: { bg: 'grid', accent: '#0f766e', title: 'Infrastructure', motto: 'Build it right once' }, tolliver: { bg: 'dots', accent: '#6d28d9', title: 'Cyber Readiness', motto: 'Inspection ready, every day' },
    diaz: { bg: 'stripes', accent: '#be123c', title: 'Knowledge Management', motto: 'Find it in 2 clicks' }, prescott: { bg: 'night', accent: '#38bdf8', title: 'Server room', motto: 'Five nines' }, ulrich: { bg: 'sunrise', accent: '#c2410c', title: 'Training', motto: 'Teach it, test it, track it' }, eberly: { calm: true, title: 'Focus mode' } };
  // A few people went all in with the look studio (layered backgrounds, own colors, fonts, custom CSS).
  Object.assign(LOOK, {
    ashby: { title: 'Ashby HQ', motto: 'Level up every day', accent: '#ec4899', fontHead: 'Impact, "Arial Black", sans-serif', col: { bg: '#12052e', panel: '#1d0b45', ink: '#f5e9ff', sub: '#c4b5fd', line: '#3b1d73', soft: '#26105a', navy: '#0b0220', navInk: '#f9a8d4', link: '#f472b6' }, layers: [{ k: 'pattern', pat: 'stars', c1: '#ffffff', a: 70, z: 70 }, { k: 'pattern', pat: 'grid', c1: '#ec4899', a: 22, z: 34 }, { k: 'radial', c1: '#7c3aed', c2: '#12052e', a: 70, x: 50, y: 0 }], card: { radius: 14, shadow: 'glow', alpha: 88, blur: 6 }, bgWhere: 'all', css: '#ech .qb-title{letter-spacing:.06em;text-transform:uppercase}\n#ech .next{border-left-width:6px}' },
    tolliver: { title: 'root@cyber-readiness', motto: '> stay patched', accent: '#22c55e', font: '"Lucida Console", Monaco, monospace', col: { bg: '#050a05', panel: '#0b140b', ink: '#b6f7c2', sub: '#5fbf74', line: '#1f3b22', soft: '#0f1f10', navy: '#020602', navInk: '#4ade80', link: '#4ade80' }, layers: [{ k: 'pattern', pat: 'hstripes', c1: '#22c55e', a: 8, z: 4 }], card: { radius: 0, shadow: 'glow', alpha: 92 }, bgWhere: 'all' },
    prescott: { motto: 'Five nines, written down', accent: '#9a3412', font: 'Georgia, "Times New Roman", serif', fontHead: '"Segoe Print", "Comic Sans MS", cursive', col: { bg: '#f7f1e3', panel: '#fffdf6', ink: '#3b2f22', sub: '#6b5a45', line: '#e3d6bb' }, layers: [{ k: 'pattern', pat: 'hstripes', c1: '#93c5fd', a: 35, z: 28 }, { k: 'pattern', pat: 'noise', c1: '#000000', a: 100, z: 30 }], card: { radius: 4, shadow: 'lifted' }, bgWhere: 'all' }
  });
  Object.entries(LOOK).forEach(([k, v]) => { if (p[k]) p[k].Prefs = JSON.stringify(Object.assign(JSON.parse(p[k].Prefs || '{}'), v)); });
  // ----- A recall exercise three days ago, ended, so the Recall board has history -----
  {
    const t0 = new Date(); t0.setDate(t0.getDate() - 3); t0.setHours(5, 30, 0, 0);
    const at = (min) => new Date(t0.getTime() + min * 60000).toISOString();
    const rc = P('Ech_Recalls', { Title: 'Recall exercise. Report to Bldg 401 by 0700.', Kind: 'Recall', UnitId: units.wc.Id, Details: 'Answer here as soon as you see this. Leads call anyone who has not answered by 0545.', StartedById: p.morgan.Id, StartedByName: p.morgan.Title, StartedAt: at(0), EndedAt: at(85), EndedByName: p.morgan.Title });
    const sub = new Set([units.wc.Id]); for (let i = 0; i < 6; i++) mock.lists.Ech_Units.items.forEach(u => { if (sub.has(u.ParentUnitId)) sub.add(u.Id); });
    mock.lists.Ech_Members.items.filter(m => sub.has(m.UnitId) && !m.DepartedOn).forEach((m, i) => {
      const R = (st, min, note, by) => P('Ech_RecallReplies', { Title: `${m.Title}: ${st}`, RecallId: rc.Id, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Status: st, Note: note || '', AnsweredAt: at(min), MarkedBy: by ? by.Title : '' });
      if (i % 11 === 5) return R("Can't make it", 9 + i % 7, 'On leave, out of state');
      if (i % 9 === 4) return R('Accounted for', 22 + i % 5, 'Reached by phone', leadOf(m) === m ? p.morgan : leadOf(m));
      if (i % 4 === 1) R('En route', 4 + i % 6, `ETA 06${pad(10 + (i * 7) % 40)}`);
      R('Accounted for', 30 + (i * 5) % 50);
    });
  }
  mock.lists.Ech_Members.items.forEach((m, i) => { m.LastSeen = i % 7 === 6 ? day(-20) : day(-(i % 4)); });
  // ----- The whole squadron (about 200 people): Commander Support Staff, Operations Flight (above), Plans and Resources, Mission Systems -----
  {
    const SUR = ['Ainsley', 'Barlow', 'Bexley', 'Calder', 'Carrow', 'Dempsey', 'Draper', 'Ellery', 'Emberly', 'Farrow', 'Fenwick', 'Garner', 'Gilmore', 'Halden', 'Harlow', 'Hensley', 'Ibarra', 'Jessop', 'Keane', 'Kirby', 'Lachlan', 'Larkin', 'Lowell', 'Maddox', 'Marlow', 'Merritt', 'Nolan', 'Norris', 'Orwin', 'Paxton', 'Penrose', 'Quentin', 'Ramsey', 'Redding', 'Rhodes', 'Sawyer', 'Sexton', 'Sterling', 'Tanner', 'Thorne', 'Tilden', 'Underhill', 'Vaughn', 'Voss', 'Walcott', 'Warrick', 'Weston', 'Winslow', 'Yardley', 'Zimmer',
      'Ashford', 'Blythe', 'Brennan', 'Carver', 'Colby', 'Crane', 'Dorsey', 'Easton', 'Fairley', 'Fielding', 'Gaines', 'Greer', 'Hadley', 'Hollins', 'Huxley', 'Irwin', 'Jarvis', 'Kendall', 'Langford', 'Linden', 'Mallory', 'Mercer2', 'Mosley', 'Newell', 'Oakley', 'Pierson', 'Prentice', 'Quinlan', 'Raleigh', 'Royce', 'Sheldon', 'Stratton', 'Talbot', 'Thatcher', 'Tremont', 'Vance2', 'Wakefield', 'Whitaker', 'Wilder', 'Wolcott',
      'Abbott', 'Bancroft', 'Beckett', 'Bramley', 'Caldwell', 'Chandler', 'Conley', 'Darby', 'Delaney', 'Eckert', 'Ellison', 'Fairfax', 'Foley', 'Galvin', 'Gentry2', 'Grady', 'Hampton', 'Hargreave', 'Holt', 'Inman', 'Kearney', 'Kingsley', 'Landry', 'Lockwood', 'Lyle', 'Malone', 'Marsh', 'Monroe', 'Nesbitt', 'Ogden', 'Parrish', 'Pruett', 'Rainer', 'Rowland', 'Salter', 'Shepard', 'Somers', 'Stanton', 'Tate', 'Tolbert', 'Upshaw', 'Vail', 'Waller', 'Wendell', 'Wyatt', 'Yeager',
      'Alder', 'Ames', 'Benning', 'Birchall', 'Burke', 'Cass', 'Coburn', 'Dale', 'Dunbar', 'Elwood', 'Finley', 'Ford', 'Gale', 'Hale', 'Hart', 'Hayes', 'Hoyt', 'Kerr', 'Lane', 'Lowe', 'Mace', 'Mann', 'Nash2', 'Neal', 'Page', 'Pratt', 'Reed', 'Rice', 'Sloan', 'Stone', 'Tull', 'Webb', 'Wells', 'Wynn', 'York', 'Zane'];
    let si = 0; const nm = () => { const used = new Set(mock.lists.Ech_Members.items.map(m => String(m.Email).split('@')[0])); for (;;) { const l = SUR[si++ % SUR.length]; if (/\d$/.test(l)) continue; const k = l.toLowerCase(); if (!p[k] && !used.has(k)) return [l, k]; } };
    const RK = ['Amn', 'A1C', 'A1C', 'A1C', 'SrA', 'SrA', 'SrA', 'SrA', 'SSgt', 'SSgt'];
    const crew = (n, rk) => Array.from({ length: n }, (_, i) => { const [l] = nm(); return [rk ? rk[i % rk.length] : RK[Math.floor(rnd() * RK.length)], l]; });
    const ld = (r) => { const [l] = nm(); return [r, l]; };
    const sq = P('Ech_Units', { Title: 'Demo Communications Squadron', SortOrder: -1 }); flt.ParentUnitId = sq.Id; units.sq = sq;
    const scc = P('Ech_Positions', { Title: 'Squadron Commander', UnitId: sq.Id, SeatType: 'Lead', IsLead: true }), sel = P('Ech_Positions', { Title: 'Senior Enlisted Leader', UnitId: sq.Id, SeatType: 'Lead', IsLead: true });
    p.radcliffe = NM('Lt Col Radcliffe', 'radcliffe', sq, 'Commander'); p.okonkwo = NM('CMSgt Okonkwo', 'okonkwo', sq, 'Senior Enlisted Leader'); SA(scc, p.radcliffe); SA(sel, p.okonkwo); LEADS[sq.Id] = p.radcliffe;
    team('Commander Support Staff', sq, 'Superintendent', ['MSgt', 'Delacroix'], crew(6, ['TSgt', 'SSgt', 'SrA', 'SrA', 'A1C', 'CIV']));
    // Operations Flight: add RF Transmissions and the Comm Focal Point, and fill out Client Systems
    const rf = team('RF Transmissions', inf, 'Supervisor', ld('SSgt'), crew(7)); team('Radio shop', rf, 'Lead', ld('SrA'), crew(4), 'TeamLead');
    team('Comm Focal Point', flt, 'NCOIC', ld('TSgt'), crew(7));
    team('Team D', units.wc, 'Supervisor', ld('SSgt'), crew(6)); team('Team E', units.wc, 'Supervisor', ld('SSgt'), crew(6));
    // Plans and Resources Flight
    const scx = P('Ech_Units', { Title: 'Plans and Resources Flight', ParentUnitId: sq.Id, SortOrder: 1 });
    const xfc = P('Ech_Positions', { Title: 'Flight Commander, Plans and Resources', UnitId: scx.Id, SeatType: 'Lead', IsLead: true }), xch = P('Ech_Positions', { Title: 'Flight Chief, Plans and Resources', UnitId: scx.Id, SeatType: 'Lead', IsLead: true });
    p.ferreira = NM('1st Lt Ferreira', 'ferreira', scx, 'Flight Commander'); p.lindgren = NM('SMSgt Lindgren', 'lindgren', scx, 'Flight Chief'); SA(xfc, p.ferreira); SA(xch, p.lindgren); LEADS[scx.Id] = p.ferreira;
    team('Knowledge Operations', scx, 'NCOIC', ld('TSgt'), crew(6));
    const cy = team('Cybersecurity', scx, 'NCOIC', ld('TSgt'), crew(3)); team('COMSEC', cy, 'Supervisor', ld('SSgt'), crew(4)); team('Wireless and EMSEC', cy, 'Supervisor', ld('SSgt'), crew(3));
    team('Plans and Programs', scx, 'NCOIC', ld('MSgt'), crew(5, ['TSgt', 'SSgt', 'SrA', 'CIV', 'CTR']));
    team('Resources', scx, 'NCOIC', ld('TSgt'), crew(6, ['SSgt', 'SrA', 'A1C', 'CIV']));
    // Mission Systems Flight
    const scm = P('Ech_Units', { Title: 'Mission Systems Flight', ParentUnitId: sq.Id, SortOrder: 2 });
    const mfc = P('Ech_Positions', { Title: 'Flight Commander, Mission Systems', UnitId: scm.Id, SeatType: 'Lead', IsLead: true }), mch = P('Ech_Positions', { Title: 'Flight Chief, Mission Systems', UnitId: scm.Id, SeatType: 'Lead', IsLead: true });
    p.castellano = NM('Capt Castellano', 'castellano', scm, 'Flight Commander'); p.brightwater = NM('MSgt Brightwater', 'brightwater', scm, 'Flight Chief'); SA(mfc, p.castellano); SA(mch, p.brightwater); LEADS[scm.Id] = p.castellano;
    const eit = team('Enterprise IT', scm, 'NCOIC', ld('TSgt'), crew(2)); ['Service Desk', 'Systems Administration', 'Field Services'].forEach(t => team(t, eit, 'Supervisor', ld('SSgt'), crew(8)));
    const cdo = team('Cyber Defense Operations', scm, 'NCOIC', ld('TSgt'), crew(2)); ['Network Defense', 'Vulnerability Management'].forEach(t => team(t, cdo, 'Supervisor', ld('SSgt'), crew(8)));
    team('Mission Assurance', scm, 'NCOIC', ld('MSgt'), crew(9));
    // Day-to-day data for everyone added here: tasks, accounts, feedback, training, roll call, a squadron CBT checklist.
    const known = new Set(Object.values(p).filter(Boolean).map(m => m.Id)), fresh = mock.lists.Ech_Members.items.filter(m => m.Id > 0 && !m.DepartedOn && ![units.wc.Id, units.ta.Id, units.tb.Id, tc.Id, cc.Id].includes(m.UnitId));
    const newOnes = Object.values(p).filter(m => m && [sq, scx, scm].some(u => subtreeIdsSeed(u.Id).includes(m.UnitId)) || (m && ['RF Transmissions', 'Radio shop', 'Comm Focal Point', 'Team D', 'Team E'].includes(m.TeamName)));
    function subtreeIdsSeed(id) { const U = mock.lists.Ech_Units.items, out = [id]; for (let i = 0; i < out.length; i++) U.filter(u => u.ParentUnitId === out[i]).forEach(u => out.push(u.Id)); return out; }
    const SQPOOL = [['Close out trouble tickets', 'Mission'], ['Patch the Tuesday servers', 'Mission'], ['Update the SOP', 'Admin'], ['Inventory crypto keys', 'Security'], ['Re-image returned laptops', 'Equipment'], ['Turn in old radios', 'Equipment'], ['Review the account audit list', 'Admin'], ['Shadow the section chief', 'Training'], ['Write the after-action report', 'Admin'], ['Run the weekly scan', 'Security'], ['Order spare SFPs', 'Equipment'], ['Brief the commander', 'Readiness']];
    const SQST = ['Open', 'Open', 'In Progress', 'In Progress', 'Done', 'Done', 'Blocked', 'Open'];
    newOnes.forEach((m, i) => {
      for (let k = 0; k < 1 + (i % 3); k++) { const [title, lane] = SQPOOL[(i * 3 + k) % SQPOOL.length], st = SQST[(i + k) % SQST.length], due = (i + k) % 11 === 0 ? -2 : 1 + ((i * 7 + k * 3) % 14);
        T(m, { Title: title, Lane: lane, DueDate: day(st === 'Done' ? Math.min(due, 0) : due), Status: st, Effort: [1, 2, 3, 5][(i + k) % 4], CompletedAt: st === 'Done' ? stamp(-((i + k) % 6)) : '', DelegatedById: (leadOf(m) || p.morgan).Id, DelegatedByName: (leadOf(m) || p.morgan).Title }); }
      const AC = (a, st, ll) => { const it = P('Ech_Accounts', { Title: `${m.Title}: ${a}`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Account: a, Status: st, Expires: '', Note: '', UpdatedBy: 'Records', LastLogin: ll || '' }); if (st !== 'Active') it.Modified = stamp(-[3, 9, 17, 25, 6, 12, 2][i % 7]); };
      AC('NIPR', i % 23 === 5 ? 'Waiting on me' : 'Active'); AC('SIPR', i % 6 === 0 ? 'Waiting on SM' : i % 9 === 4 ? 'Waiting on me' : 'Active', i % 6 === 0 ? '' : day(-[2, 31, 12, 26, 8, 19][i % 6]));
      if (i % 3 === 0) P('Ech_PerfFeedback', { Title: `${m.Title}: Initial`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Kind: 'Initial', DoneOn: day(-30 - (i % 200)), RecordedBy: 'Records' });
      if (!m.ArrivalDate) m.ArrivalDate = day(-40 - (i * 13) % 700);
      if (/^(Amn|A1C)\b/.test(m.Title)) P('Ech_Training', { Title: `${m.Title}: 5-level`, MemberId: m.Id, MemberName: m.Title, UnitId: m.UnitId, Level: '5-level', Status: 'In training', StartDate: day(-45 - (i % 9) * 20), CDCDone: i % 5, CDCTotal: 4, TasksDone: (i * 7) % 60, TasksTotal: 60, CheckedOn: day(i % 5 === 0 ? -45 : -(i % 25)), Note: '', UpdatedBy: 'Records' });
      m.LastSeen = i % 13 === 7 ? '' : i % 17 === 3 ? day(-41) : i % 6 === 5 ? day(-11) : day(-(i % 5));
    });
    const scl = P('Ech_Checklists', { Title: 'Squadron annual training', UnitId: sq.Id, Lane: 'Training', DueDate: day(10), Audience: 'All', Active: true });
    ['Cyber Awareness', 'Records Management', 'Antiterrorism Level 1'].forEach((t, j) => { const it = P('Ech_ChecklistItems', { Title: t, ChecklistId: scl.Id, SortOrder: j });
      newOnes.forEach((m, i) => P('Ech_ChecklistMarks', { Title: `${t} - ${m.Title}`, ChecklistId: scl.Id, ChecklistTitle: scl.Title, ItemId: it.Id, ItemName: t, MemberId: m.Id, MemberName: m.Title, TeamName: m.TeamName, UnitId: m.UnitId, Status: (i + j) % 4 === 0 ? 'Open' : 'Done' })); });
  }
  // The demo team works Monday to Friday: nothing is due on a weekend (it moves to the Friday before).
  const wkday = (v) => { const t = String(v || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return v; const d = new Date(t + 'T00:00:00'), w = d.getDay(); if (w !== 0 && w !== 6) return v;
    d.setDate(d.getDate() - (w === 6 ? 1 : 2)); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` + String(v).slice(10); };
  // ... and nothing on a federal holiday either (it moves to the work day before).
  const HOL = (() => { const out = new Set(), f = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; const y0 = new Date().getFullYear();
    for (const y of [y0, y0 + 1]) { const obs = (m, d) => { const x = new Date(y, m - 1, d), w = x.getDay(); if (w === 6) x.setDate(d - 1); if (w === 0) x.setDate(d + 1); return f(x); }, nth = (m, wd, n) => { const x = new Date(y, m - 1, 1); x.setDate(1 + ((wd - x.getDay() + 7) % 7) + (n - 1) * 7); return f(x); }, last = (m) => { const x = new Date(y, m, 0); x.setDate(x.getDate() - ((x.getDay() - 1 + 7) % 7)); return f(x); };
      [obs(1, 1), nth(1, 1, 3), nth(2, 1, 3), last(5), obs(6, 19), obs(7, 4), nth(9, 1, 1), nth(10, 1, 2), obs(11, 11), nth(11, 4, 4), obs(12, 25)].forEach(d => out.add(d)); } return out; })();
  const offDay = (v) => { let t = wkday(v); for (let g = 0; g < 7 && HOL.has(String(t).slice(0, 10)); g++) { const d = new Date(String(t).slice(0, 10) + 'T00:00:00'); d.setDate(d.getDate() - 1); t = wkday(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` + String(v).slice(10)); } return t; };
  Object.values(mock.lists).forEach(l => (l.items || []).forEach(it => { if (it.DueDate) it.DueDate = offDay(it.DueDate); }));
  return r;
}

module.exports = { SCHEMA, seedRoster, seedDemo, day };
