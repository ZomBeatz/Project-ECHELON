  // ----- The full guide: every part of Echelon, step by step. Help > Full guide shows it, and search finds it. -----
  /* Each article: [id, section, title, who, extra search words, body, where it opens]. who: all, lead (anyone with people under them),
     admin (Echelon admins). Body lines: plain text is a paragraph, "1. " is a numbered step, "- " is a point, "! " is a tip.
     The last field is a page (data-nav) or "m:" plus a window to open. tools/echelon-guide.html is built from this list too. */
  const GUIDE = [
    // Getting started
    ['start', 'Getting started', 'What Echelon is', 'all', 'about overview intro first day new',
      ['Echelon is your work center\'s tasks, calendar, roll call and records on one SharePoint page. Everything is saved in SharePoint lists on this site and nothing leaves it.',
        'What you see depends on where you sit on the org chart. People with nobody under them see My dashboard, Calendar, My log and Suggestions. Anyone who leads people also gets Team. Echelon admins also get Admin.',
        '! Press ? on any page for help, and / to search everything, including this guide.'], 'queue'],
    ['first-login', 'Getting started', 'Your first login', 'all', 'welcome quick start tour onboarding not on roster',
      ['The first time you open Echelon, a short quick start walks you through the parts you will use. Next step moves on, Show me points at the part on the page, and Skip closes it.',
        'If Echelon says you are not on the roster, your supervisor or an Echelon admin has to add you. Copy email gives them the address to add.',
        '1. Open the Echelon page on your SharePoint site.',
        '2. Follow the quick start, or press Skip.',
        '3. To see it again later, open Help (?) and press Start the quick start again, or pick Quick start in the round menu at the top right.'], 'm:help'],
    ['menu', 'Getting started', 'The round menu (top right)', 'all', 'profile avatar account dark mode look my team sign',
      ['The round button with your initial at the top right holds things you use less often: My team, Customize (your look), dark mode, Ask AI, the quick start and help.',
        'If you hold more than one seat (dual-hatted), a hat picker next to search lets you look at Echelon as one seat or all of them.'], null],
    ['search', 'Getting started', 'Search', 'all', 'find look up slash where is how do i',
      ['The search box at the top finds tasks, people, groups, posts in your groups, watch items, your own calendar, and the parts of this guide that match. Results show as you type.',
        '1. Press / or click the search box.',
        '2. Type a word, a name or what you want to do, like "acting" or "leave".',
        '3. Under Help and how to, press Show me to read the steps, or Go there to open that page.',
        'Clear search, or Esc, takes you back.'], null],
    ['keys', 'Getting started', 'Keyboard and screen readers', 'all', 'shortcut keyboard accessibility a11y screen reader tab esc',
      ['- / searches everything.', '- ? opens help.', '- Esc closes a window or menu.', '- Arrow keys move through an open menu, and Tab stays inside an open window.',
        'Messages like Saved are read out by screen readers, and every window says what it is.'], null],
    ['privacy', 'Getting started', 'What not to put in Echelon', 'all', 'cui pii phi classified medical privacy rules banner',
      ['No classified information, no PHI (medical details) and no passwords. Keep PII to what the task needs. The banner at the top of every page says what the site is marked for, and it always shows.',
        'Profile notes and feedback sessions are private to whoever wrote them and the admins. Tasks can be marked CUI, and Ask AI leaves CUI tasks out unless you tick them.'], null],

    // My dashboard
    ['dash', 'My dashboard', 'How your dashboard is laid out', 'all', 'home main page queue up next order',
      ['My dashboard is your work, one thing at a time, from top to bottom:',
        '- Do this next: the one thing to do now.',
        '- Up next: the rest of your open work, in order, with a box to add a to-do for yourself.',
        '- For leads, Your people at a glance: work waiting on you to hand out, overdue work with your people, and who has too much.',
        '- New for you, your calendar, your groups and any cards your team pinned.',
        'The order is your leads\' priorities first, then your own order, then due dates.'], 'queue'],
    ['do-next', 'My dashboard', 'Work a task: Done, Start, Details', 'all', 'finish complete done start begin open task',
      ['1. Press Start when you begin, so your lead sees it is moving.',
        '2. Press Done when it is finished.',
        '3. On the message that shows after Done, press Add to weekly report and write one line on what changed because of it. Those lines fill your weekly recap and the WAR.',
        'Details opens the whole task: what it is, who sent it, comments, steps, its history and who can open it.'], 'queue'],
    ['blocked', 'My dashboard', 'Say you are stuck (It is blocked)', 'all', 'stuck waiting blocked help cannot',
      ['1. Open the task with Details.',
        '2. Press It is blocked and say what you are waiting on.',
        'Your lead sees it on their Overview and New for you, and the task stays on your dashboard until it moves again.'], 'queue'],
    ['comment', 'My dashboard', 'Talk about a task (comments)', 'all', 'comment note message reply tell supervisor',
      ['1. Open the task with Details.',
        '2. Write in Comment and press Add.',
        'Everyone who can open the task sees it, and it shows in their New for you list.'], 'queue'],
    ['todo', 'My dashboard', 'Add a to-do for yourself', 'all', 'personal todo reminder own task self',
      ['Type in the box at the top of Up next, pick a date if you want one, and press Add or Enter. It is yours alone and does not count toward your workload.'], 'queue'],
    ['order', 'My dashboard', 'Change your own order and snooze', 'all', 'reorder arrows move up down later snooze hide',
      ['- The arrows on each Up next row move it up or down. This only changes your own order; work your leads put first stays first.',
        '- More, then Later, hides a task until a day you pick (snooze).',
        '- More also has Start, and Hand out if you can pass work on.'], 'queue'],
    ['news', 'My dashboard', 'New for you and blue dots', 'all', 'notifications unread dot new',
      ['New for you lists what other people did to your work since your last visit: new tasks, comments, hand-offs and replies. A blue dot marks a task you have not opened since it changed.'], 'queue'],
    ['customize', 'My dashboard', 'Customize your look', 'all', 'theme colors background font dark mode banner title motto look studio',
      ['Customize on your dashboard (or in the round menu) opens the look studio. It only changes your own screen.',
        '- Pick a ready-made look, or set colors, fonts, size, corners, card style and a background.',
        '- Give your dashboard a title and a motto.',
        '- Share gives a theme code others can paste to get the same look.',
        'The classification banner always shows, whatever the look does.'], 'm:look'],

    // Tasks
    ['new-task', 'Making tasks', 'Give someone a task', 'all', 'new create assign task person plus',
      ['1. Press + New at the top. A task is picked.',
        '2. Write what needs doing.',
        '3. Under Who gets it, pick One person, then press Me or one of the names under it (the people right under you with the most room), or pick anyone from the list. Each name shows how loaded that person is, and a note warns you if they are overloaded or off on the due date.',
        '4. Pick a due date (Tomorrow, Friday, In a week and In 2 weeks fill it in) and a priority.',
        '5. Read the line above the button: it says who gets it and when. Press Send. The button names who it goes to.',
        'Lane, size (points) and Part of a bigger task are under More options. Who does it lists you and the people directly under you; tick Show everyone under me to reach further down.',
        'When they first open it, the task says Opened and when. Until then it says Not opened yet on the task and under What you handed out.'], 'new'],
    ['seat-task', 'Making tasks', 'Give a task to a seat instead of a person', 'lead', 'seat position follows holder',
      ['On + New, pick Give it to a seat instead. The task goes to whoever holds that seat, and follows the seat if the person changes or someone is acting in it.'], 'new'],
    ['team-task', 'Making tasks', 'Send one thing to everyone (team task)', 'lead', 'everyone all team cbt everybody copy each',
      ['1. Press + New, then under Who gets it pick Everyone.',
        '2. Send to starts on All my teams. Pick Some of my teams to tick teams one by one.',
        '3. Untick types of people (Active duty, Guard/Reserve, Civilian, Contractor) or open Choose people to leave someone out.',
        '4. Press Send. Each person gets their own copy, and you see who is done.',
        'Save this for next time keeps who it went to, with a repeat if you want one.'], 'new'],
    ['teams-task', 'Making tasks', 'Send a task down through your supervisors', 'lead', 'teams supervisors cascade push down tasker flight section',
      ['1. Press + New, write what needs doing, then under Who gets it pick Teams. You see this when you have teams under you.',
        '2. Each team you lead is ticked, with its supervisor beside it. Untick a team, or pick someone else on it.',
        '3. Set your due date. Each supervisor gets it due a work day before yours, so you have time to check it.',
        '4. Press Send. You keep one task that shows every team, and each supervisor can hand it on to their people.',
        'Save this for next time keeps the teams, with a repeat (every week, month, 3 months or year). When it is due again, it shows on your dashboard and one press sends it.'], 'new'],
    ['rfi', 'Making tasks', 'Ask a team a question (RFI)', 'lead', 'question rfi poll ask request for information',
      ['Press + New, pick A question, write the question and the answers to pick from. Each person picks an answer, and you see the results by team.'], 'new'],
    ['checklist', 'Making tasks', 'Make a checklist for a team', 'lead', 'checklist inprocessing items tick',
      ['Press + New and pick A checklist. Add the items everyone has to do (for example in-processing). Each person ticks off their own items, and progress shows by person and by team.'], 'new'],
    ['goal', 'Making tasks', 'Push a big goal down (Intent)', 'lead', 'intent big goal end state ncoic commander',
      ['NCOICs and up can pick A big goal on + New: the goal and the end state you want. It gets handed out in pieces to the people below, and shows the combined progress.'], 'new'],
    ['hand-out', 'Making tasks', 'Hand out work that came to you', 'lead', 'hand out delegate pass down give teams people',
      ['1. On a task, press Hand out (on the row that says From, or in More).',
        '2. Pick who gets it: Teams (each team\'s supervisor gets it), People, or One person. Nobody is ticked until you tick them, and each person shows how loaded they are.',
        '3. Write what needs to get done, one line per task, or leave it blank to send the task as it is.',
        '4. Pick when it is due back to you and press Hand it out.',
        'Your task stays on your dashboard and shows their progress. Saved hand-downs keep what you sent by name, with an optional repeat (weekly, monthly, every 3 months or yearly).'], 'delegate'],
    ['pieces', 'Making tasks', 'Hand out in pieces', 'lead', 'split break down pieces subtask parts',
      ['Hand out in pieces (under Advanced in Hand out) turns one task into different pieces for different people. The task shows how many pieces are done, including teams below.'], 'delegate'],
    ['steps', 'Making tasks', 'Steps inside a task', 'all', 'steps checklist inside own subtasks',
      ['Steps are your own to-do items inside a task (Details). They do not go to anyone else. To give part of a task to someone, use Hand out.'], null],
    ['who-sees', 'Making tasks', 'Who can open a task', 'all', 'privacy permission see visible who can',
      ['A task can be opened by the person it is for, whoever handed it out, the leads of its team and every team above, and admins with admin tools on. Teammates do not see each other\'s tasks. Each task says who can open it.'], null],
    ['priorities', 'Making tasks', 'Set priorities for your people', 'lead', 'priority order top priority focus rank',
      ['Team > Tasks, then Your people. Use the arrows to put tasks in the order your people should work them. Everyone under you sees the same order at the top of their dashboard. Top priority (commander or NCOIC) goes above everything.'], 'delegate'],
    ['focus', 'Making tasks', 'Focus a lane for a while', 'lead', 'focus lane training readiness until',
      ['Focus moves one lane (for example Training) up on everyone\'s dashboard until a date you pick, with a note saying why. Set it from the Focus bar on the dashboard.'], 'queue'],

    // Team
    ['overview', 'Team', 'Overview: what needs you', 'lead', 'overview counts overdue blocked red amber',
      ['Team > Overview shows counts that need attention: overdue, blocked, people overloaded, seats with nobody covering. Every count is clickable and opens the tasks behind it. My level shows your teams; Everyone below shows every team under you. Pinned tasks and watch items sit here too.'], 'overview'],
    ['snapshot', 'Team', 'Print a snapshot for a staff meeting', 'lead', 'snapshot print staff meeting slides one page',
      ['Team > Overview, Print snapshot. One page per team: people, accounts current, checklists done, feedback current, training checks, today\'s roll call and overdue work. Click a team to go one level down. Print makes a clean sheet with the banner.'], 'snapshot'],
    ['tasks-page', 'Team', 'Team > Tasks', 'lead', 'tasks your people all open tasks bulk edit',
      ['- Your people: each person\'s open work, what is waiting on you to hand out, and the priorities order.',
        '- All open tasks: every open task in your area in one table, with bulk edit and team checklists.'], 'delegate'],
    ['workload', 'Team', 'Workload: who is buried and who has room', 'lead', 'workload points capacity overloaded suggested moves',
      ['Team > Workload shows each person\'s open work in points against what they can carry. Amber and red mean near or over. Suggested moves shows what to shift and to whom. If the workload check-in is on, each person also shows Has room, Busy or Too much.'], 'workload'],
    ['checkin', 'Team', 'Weekly workload check-in', 'all', 'check in good busy too much weekly',
      ['When an admin turns it on, everyone gets a card once a week: How was your workload this week? Good, Busy or Too much. After 3 answers Echelon learns each person\'s usual week, and leads see who is Busy or Too much on Workload.'], 'queue'],
    ['board', 'Team', 'Team board: news, goals and rewards', 'lead', 'board widgets goals rewards countdown news pin',
      ['Team > Board holds widgets: news, goals, countdowns, links, checklists and rewards. Goals and rewards can count linked tasks or group sign-ups by themselves. Pin a widget to show it on everyone\'s My dashboard.'], 'team'],
    ['war', 'Team', 'WAR (weekly activity report)', 'lead', 'war weekly report activity impact',
      ['Team > WAR builds the weekly activity report from the lines people add after Done. Leads see who has put nothing in this week, the percent for each team, and can copy a reminder.'], 'war'],
    ['records', 'Team', 'Records: accounts, feedback, duties, training', 'lead', 'records accounts feedback duties training sipr nipr',
      ['Team > People > Records keeps four things for the people under you:',
        '- Accounts: one column per account type, with status (Active, Waiting on me, Waiting on an office, Expired, Not needed) and last login.',
        '- Feedback: the type and date of each session. Nothing said in the session goes in.',
        '- Additional duties: start, expected end and whether the letter is on file.',
        '- Upgrade training: level, months in training, CDCs, core tasks and the last check.',
        'Who to follow up with sits above the table. People see their own records on My log.'], 'records'],
    ['manpower', 'Team', 'Manpower: arrivals, DEROS and positions', 'lead', 'manpower deros arrivals pcs position number umd aefi',
      ['Team > People > Manpower shows arrivals, people leaving (DEROS, separation), position numbers and AEFI balance by team.'], 'manpower'],
    ['coverage', 'Team', 'Acting and temp fills (Coverage)', 'lead', 'acting temp fill cover coverage leave tdy out of office deputy fill in access stand in hand off',
      ['Coverage gives someone your seat (or any seat you lead) for set dates. While it runs, they see and assign work for that seat\'s team and the teams under it, the same as the holder. They only get that one seat, not your other seats.',
        '1. Team > People > Coverage, or click the seat on Org chart and press Someone covers this seat.',
        '2. Pick the seat and who acts. People from that seat\'s team come first, with their week.',
        '3. Pick Acting or Temp Fill, then From and Until. From can be a later date, so you can set it up before you leave.',
        '4. Press the button, which names who and which seat.',
        'Coming up lists coverage that has not started yet, with Cancel. Who holds each seat lists what runs now: change Until right in the table, or press End.',
        '! Seats with the holder out lists everyone out in the next 14 days with nobody covering, with Cover it.'], 'coverage'],
    ['team-settings', 'Team', 'Team settings', 'lead', 'team settings work days days off roll call accounts areas alerts calendar feed leave rules',
      ['Team settings (at the end of every Team page bar) holds a team\'s setup, one part at a time:',
        '- Work days, days off and days you are working anyway. Federal holidays count as days off.',
        '- Roll call: on or off, at a time or for the day, who is left out, who else can take it.',
        '- Accounts the team tracks, and the offices accounts wait on.',
        '- Areas: turn off Groups, Accountability, Records, WAR, Team board or Coverage for the team.',
        '- Leave rules, the alert time, linked calendars and the weekly recap day.',
        'Teams under yours use the same settings unless they set their own.'], null],
    ['leave-rules', 'Team', 'Leave rules', 'lead', 'leave rules minimum manning supervisor duty',
      ['Team settings > Leave rules: keep at least so many people at work each work day, with at least one supervisor or team lead, and keep someone for an additional duty. Saving leave that breaks a rule shows a warning first. Leads see a Leave rules card on the Calendar with every short day in the next 60 days.'], 'schedule'],

    // Calendar
    ['cal', 'Calendar', 'Put leave or an appointment in', 'all', 'calendar leave appointment tdy pass out of office add',
      ['1. Open Calendar and press Add.',
        '2. Pick the kind (Leave, TDY, Appointment, Comp day and so on), the dates and, for part of a day, the times.',
        '3. Save. Others see that you are out, never why.',
        'Leads can add time away for someone under them. Times are 24-hour: type 0730 or 1630.'], 'schedule'],
    ['tdy', 'Calendar', 'Long TDY or deployment', 'all', 'tdy deployed deployment return back now',
      ['Use TDY or deployed and pick the month they are back around. A week before, you and their leads are asked: Back now, 2 more weeks, or 1 more month. If the person holds a lead seat, their boss gets a task to name someone to cover it.'], 'schedule'],
    ['comp', 'Calendar', 'Comp days', 'all', 'comp time compensatory day off earned used left balance use by pass family day',
      ['Comp day takes the place of Pass on the Calendar and in roll call. Older Pass entries still show.',
        'The Comp days card on the Calendar shows how many you earned, used and have left, and the next use-by date. History lists each one.',
        '1. To take one, press Use one on the Comp days card, or press Add and pick Comp day.',
        '2. Pick the dates. A full day counts each work day in it. Part of a day counts half a day, or a whole day at 6 hours or more.',
        '3. Save. If it uses more than you have left, Echelon asks first.',
        'Leads: press Add earned, then pick who, the day it was earned, how many days, what for and a use-by date if there is one. The card lists your people with what they have left. Click a name to see their history or remove a wrong entry.',
        '! Days used come off the earned days that run out first. Earned days past their use-by date drop off.',
        '! Admins: the first time, open the list checker and press Add what\'s missing to make the Ech_CompDays list.'], 'schedule'],
    ['cal-feed', 'Calendar', 'Link an org box calendar', 'lead', 'ics outlook org box shared calendar feed link',
      ['In Team settings, link a shared calendar by its .ics address. Echelon reads it at most every 15 minutes and puts each appointment on the right person\'s calendar. Titles stay hidden unless the team turns on Show titles, because they can hold medical details.'], null],

    // Accountability
    ['acct', 'Accountability', 'Take roll call', 'lead', 'roll call accountability present late out not here',
      ['1. Open Accountability.',
        '2. Mark each person Present, Late, Out (with a reason) or Not here. People already out on the Calendar fill in by themselves.',
        '3. The counts stay in view as you scroll. After the alert time, leads see who is still not accounted for.',
        'Print sheet gives a paper roll call with boxes and signature lines.',
        'To print ahead, pick a later day (up to 60 days out). The list shows who the calendar has out, with Print this list. Nothing can be marked until the day comes.'], 'acct'],
    ['recall', 'Accountability', 'Start a recall or an alert', 'lead', 'recall alert emergency where are you red bar',
      ['1. Accountability, Recall.',
        '2. Pick the team (and the teams under it) or one building, write the message and start it.',
        '3. Everyone it reaches gets a red bar on every page until they answer. You see answers come in live and can mark people who answered another way.'], 'acct'],

    // Groups
    ['groups', 'Groups', 'Groups, posts and Take it on', 'all', 'group booster club committee post reply take it on join',
      ['Groups cut across teams: a committee, a project, a booster club or a help board. Post notes and reply. A post can ask for help with spots to fill; Take it on turns it into a task on your dashboard. Anyone can ask to join an open group.'], 'groups'],

    // My log
    ['log', 'My log', 'My log and your records', 'all', 'my log accomplishments epb award bullets records',
      ['My log lists what you finished, your weekly recap and your own records (accounts, feedback dates, duties, training). Log an accomplishment adds a win that was not a task, with a category for your evaluation or award package.'], 'log'],
    ['my-accounts', 'My log', 'Keep your own accounts current', 'all', 'account login logged in today status waiting',
      ['On My log, pick each account\'s status, press Logged in today, or set an earlier date. A reminder shows on your dashboard a week before a login is due.'], 'log'],

    // Ask AI
    ['ai', 'Ask AI', 'Ask AI about your work', 'all', 'ai genai gemini chat assistant question',
      ['Ask AI (round menu) answers questions about your own open work, like what is due this week. A preview shows exactly what is sent first: open task titles and dates you pick, never details, notes or records. CUI tasks stay out unless you tick CUI tasks.'], 'm:ai'],
    ['ai-edits', 'Ask AI', 'Let Ask AI suggest changes', 'all', 'ai edit change update api genai propose apply',
      ['Ask Ask AI to change your work, for example "move my CBT task to Friday" or "mark the network diagram done". It answers with a list of suggested changes to your own tasks.',
        '1. Read each change: the task, what it is now and what it would be.',
        '2. Untick any you do not want.',
        '3. Press Save the ticked changes. Nothing changes until you do, and Undo puts them back.',
        'It can only change tasks you could change yourself: due date, priority, status, title and adding a comment.'], 'm:ai'],
    ['ai-roster', 'Ask AI', 'Update records from a roster with GenAI', 'lead', 'roster update genai prompt records manpower import',
      ['Team > People > Records or Manpower, Update from a roster. Copy the prompt (it names only your own people), paste GenAI\'s answer, and check each change beside what Echelon has before you save. With the relay on, Send to GenAI.mil sends a CSV, Excel or text file for you. Undo works for 24 hours.'], 'records'],
    ['ai-recall', 'Ask AI', 'Use Ask AI during a recall', 'lead', 'recall alert genai who has not answered chase mark answered',
      ['With a recall or alert going, leads can tick Recalls in Ask AI. The AI then sees each live recall in your area: who answered what, and who has not answered yet.',
        '- Ask "who on Team B has not answered?" or "who is en route?".',
        '- Ask it to mark someone you reached by phone, like "mark SrA Lindqvist accounted for, reached by phone". It shows the change to tick, and the board says it was marked by you with Ask AI.',
        'Only names, teams and answers are sent, never phone numbers or addresses.'], 'acct'],

    // Org chart (setup)
    ['org', 'Org chart', 'The org chart', 'lead', 'org chart teams seats people structure drag',
      ['Structure, on the left, lists every team with its lead and how many people are in it. Press a team to open it on the right: its lead and duty positions, its people, and the teams under it. On a big roster, teams two levels down show as small cards you open.', 'The numbers on top show teams with no lead, people not placed yet, and who arrives or leaves soon. Press one to see the list.', 'Drag a person onto a team to move them, or drag a team onto another team to put it under that team. Select people moves several at once. + on a team adds people, sets its lead, adds teams under it or a level above it, or renames, moves, merges, splits or deletes it.'], 'org'],
    ['orgplan', 'Org chart', 'Plan a change before you make it', 'lead', 'plan proposal draft reorg reorganize what if propose',
      ['1. Press Plan a change. A yellow bar shows you are planning.', '2. Move people, add, merge or split teams and change leads as usual. The chart shows the result and the list on the left says each change in words. Remove any one you do not want.', '3. Press Make these changes to save them all, or Throw away. Nothing saves before that.', 'Save as a proposal keeps the plan for anyone who can change the org chart, so a commander or chief can open it from Proposals and make it.'], 'org'],
    ['orgundo', 'Org chart', 'Undo a change', 'lead', 'undo back revert mistake put back',
      ['Every change on the org chart, and every plan you make, can be undone with Undo for 24 hours on the same computer. Undo puts back the last change first. A deleted team or position comes back from the site recycle bin with its people, tasks and seats.'], 'org'],
    ['orgreorg', 'Org chart', 'Merge, split, or add a level', 'lead', 'merge split break up combine level above flight squadron new level restructure',
      ['Merge: + on the team, Merge or split, Merge into another team. Its people, teams under it, duty positions and open team tasks join the other team. Its lead can become the deputy.', 'Split or break up: name the new teams and pick where each person and team goes. Keep the old team, or untick Keep to remove it once everyone is moved.', 'Level above: + on a team, Level above. A new team goes between it and its boss, for example a flight over work centers. Tick its sister teams to put them under it too.', 'Teams under it: type several names, one per line, to add them all at once. Task history always stays with each task.'], 'org'],
    ['orgplace', 'Org chart', 'Where should new people go?', 'lead', 'place gains incoming new people suggestion where afsc',
      ['Press Not placed yet. Pick a person and Echelon suggests three teams from their AFSC, how big each team is next to its sister teams, and how busy it is. Press Place here, or pick another team.'], 'org'],
    ['seats', 'Org chart', 'Seats, leads and dual-hatting', 'lead', 'seat position lead deputy dual hat hats',
      ['A seat is a job, like team lead or deputy. A lead seat can see and assign work for its team and the teams under it. One person can hold several seats (dual-hatted) and switch hats next to search. Work given to a seat follows whoever holds it.'], 'org'],
    ['incoming', 'Org chart', 'Incoming people (gains)', 'lead', 'incoming gains inbound not here yet arrival',
      ['Each team has an Incoming spot for people not here yet, by rank and name, with no GAL account needed. They stay off roll call and task pickers until they arrive and have an email.'], 'org'],
    ['import', 'Org chart', 'Import a roster', 'lead', 'import roster alpha recall genai json',
      ['1. Copy the GenAI prompt on the import screen.',
        '2. In GenAI.mil, paste it and attach your alpha roster, recall roster, gains list or other product.',
        '3. Paste the answer back and check the preview. Untick anything you do not want.',
        'Everyone is looked up in the GAL. Importing again updates what is there and never makes duplicates or deletes anything.'], 'org'],

    // Admin
    ['admin-settings', 'Admin', 'Find your way around Admin settings', 'admin', 'admin settings overview find a setting search sections recent changes turned on',
      ['Admin > Settings opens on Overview: what needs a look, with a button that goes to it, how many people opened Echelon, what is turned on, and Recent changes, which says who changed a site setting and when.',
        'The menu on the left has the other sections. A number beside one means something in it needs a look.',
        'Type in Find a setting to see only the cards that match, for example backup, SIPR or link. All settings shows every card on one page.'], 'admin'],
    ['admin-person', 'Admin', "Help someone who can't get in", 'admin', "cannot can't get in open locked out access denied check person welcome message view as",
      ['1. Open Admin > Settings > People and access and pick them under Check one person.', '2. It says whether they can open Echelon and, if not, why: no email, not in the group, marked departed, or access not set up.',
        '3. Press Give access, or Edit person to fix their email or team. Site owners can also press See Echelon as them.', 'Copy a welcome message gives you text with the link to paste into an email.'], 'admin'],
    ['admin-usage', 'Admin', 'See who is using Echelon', 'admin', 'usage adoption rollout last opened never opened emails',
      ['People and access > Who is using Echelon shows how many people opened it this week, by team, with the quietest team first. Copy their emails takes everyone who has never opened it or not in 30 days. Echelon only keeps the day each person last opened it.'], 'admin'],
    ['admin-backup', 'Admin', 'Back up Echelon', 'admin', 'backup download json csv export old records archive',
      ['Backup and data > Download backup saves every list as one file. Overview reminds you when the last one is more than 30 days old. The file can hold CUI, so keep it on DAF365.', 'Old records moves old roll call records, history, posts and calendar entries out so the lists stay quick. Tasks and kudos always stay.'], 'admin'],
    ['admin-access', 'Admin', 'Who can open Echelon', 'admin', 'access permissions fix access group echelon users lists',
      ['Admin > Settings > People and access has Who can open Echelon. It checks the Echelon Users group, the page, the app and every list, and Fix access sets what is missing. It also shows which lists someone else can still read or change.'], 'admin'],
    ['admin-admins', 'Admin', 'Choose the admins', 'admin', 'admins echelon admins group site owners',
      ['Admin > Settings > People and access has Echelon admins. Set up the Echelon Admins group; once it has someone in it, only the people in it are admins. If it is ever empty, site owners are admins again.'], 'admin'],
    ['admin-update', 'Admin', 'Update Echelon', 'admin', 'update now version new pieces list checker',
      ['Admin > Settings > Updates: Check for updates, then Update now installs the new version for everyone. Then open the list checker to add any new lists or columns. Update by hand lists each piece to paste if Update now cannot reach the site.'], 'admin'],
    ['admin-relay', 'Admin', 'Turn on Ask AI through GenAI.mil', 'admin', 'relay genai power automate flow key stark api',
      ['GenAI.mil refuses calls from a web page, so Echelon uses a relay: Ask AI saves each question in Ech_AIRequests, and a Power Automate flow that holds the key sends it and writes the answer back. Admin > Ask AI through GenAI.mil has the switch, the daily limit per person and the setup steps. docs/genai-relay.md has the full walkthrough.'], 'admin'],
    ['admin-test', 'Admin', 'Test mode and admin tools', 'admin', 'test mode view as role admin tools',
      ['Admin tools on shows everything in every team. Test mode lets you view Echelon as a role or as one person; anything you save still goes to the real lists.'], 'admin'],

    // Suggestions
    ['suggest', 'Suggestions', 'Send a suggestion or report a problem', 'all', 'feedback bug idea question suggestion',
      ['The Suggestions tab sends a problem, an idea or a question to the Echelon admins. Only you and the admins see it, and their reply shows under it.'], 'feedback']
  ];
  const GUIDE_SECTIONS = [...new Set(GUIDE.map(g => g[1]))];
  const guideFor = () => GUIDE.filter(g => g[3] === 'all' || (g[3] === 'lead' && (isLead() || adminView())) || (g[3] === 'admin' && adminView()));
  const guideText = (g) => [g[2], g[4]].concat(g[5]).join(' ').toLowerCase();
  // Search: every word typed has to be in the article. Title matches come first.
  const guideHits = (q) => { const w = String(q || '').toLowerCase().split(/\s+/).filter(x => x.length > 1); if (!w.length) return [];
    return guideFor().filter(g => w.every(x => guideText(g).includes(x))).sort((a, b) => w.filter(x => b[2].toLowerCase().includes(x)).length - w.filter(x => a[2].toLowerCase().includes(x)).length); };
  // A page someone can open right now (the nav, the Team pages, the round menu, or Admin).
  const guideCanGo = (v) => { if (!v) return false; if (v.startsWith('m:')) return true;
    const nav = navFor(); return nav.some(([k]) => k === v) || statusSubs().some(([k]) => k === v) || menuViews().some(([k]) => k === v) || setupSubs().some(([k]) => k === v) || (v === 'new' && isLead()) || (v === 'admin' && adminView()); };
  // Admin articles open the card they are about, not just the page.
  const ADM_GUIDE = { 'admin-access': 'acc-card', 'admin-admins': 'adm-card', 'admin-update': 'upd-card', 'admin-relay': 'airelay-card', 'admin-test': 'test-card', 'admin-person': 'who-card', 'admin-usage': 'use-card', 'admin-backup': 'bk-card' };
  const guideGo = (g) => guideCanGo(g[6]) ? (g[6].startsWith('m:') ? `<button type="button" class="btn sm" data-guidemodal="${esc(g[6].slice(2))}">Go there</button>` : `<button type="button" class="btn sm" data-nav="${esc(g[6])}" data-guidego="1"${ADM_GUIDE[g[0]] ? ` data-admcard="${ADM_GUIDE[g[0]]}"` : ''}>Go there</button>`) : '';
  const guideBody = (lines) => { let out = '', ol = '', ul = '';
    const flush = () => { if (ol) out += `<ol>${ol}</ol>`; if (ul) out += `<ul>${ul}</ul>`; ol = ul = ''; };
    lines.forEach(l => { const m = l.match(/^(\d+)\. (.*)$/);
      if (m) { if (ul) flush(); ol += `<li>${esc(m[2])}</li>`; }
      else if (l.startsWith('- ')) { if (ol) flush(); ul += `<li>${esc(l.slice(2))}</li>`; }
      else { flush(); out += l.startsWith('! ') ? `<p class="gd-tip">${esc(l.slice(2))}</p>` : `<p>${esc(l)}</p>`; } });
    flush(); return out; };
  const guideArticle = (g) => `<article class="gd-a" id="gd-${esc(g[0])}"><div class="ch"><h4>${esc(g[2])}</h4>${guideGo(g)}</div>${guideBody(g[5])}</article>`;
  // Help > Full guide: contents on the left, every article you can use, and a find box that narrows both as you type.
  const guideModal = () => { const all = guideFor(), open = S.guideOpen, secs = GUIDE_SECTIONS.filter(s => all.some(g => g[1] === s));
    return `<div class="veil" id="ech-veil"><div class="modal wide gd">
      <div class="ch"><h3>Echelon guide</h3><div class="row"><button type="button" class="btn sm" data-helptab="how">Quick help</button><button type="button" class="btn sm" id="md-close">Close</button></div></div>
      <input id="gd-q" class="inp" type="search" placeholder="Find in the guide, for example acting, leave or roll call" value="${esc(S.guideQ || '')}" aria-label="Find in the guide" />
      <div class="gd-cols">
        <nav class="gd-nav" aria-label="Guide contents">${secs.map(s => `<div class="gd-s" data-sec="${esc(s)}">${esc(s)}</div>${all.filter(g => g[1] === s).map(g => `<button type="button" class="lnk" data-guide="${esc(g[0])}" aria-current="${open === g[0]}">${esc(g[2])}</button>`).join('')}`).join('')}</nav>
        <div class="gd-main">${secs.map(s => `<h3 class="gd-h" data-sec="${esc(s)}">${esc(s)}</h3>${all.filter(g => g[1] === s).map(guideArticle).join('')}`).join('')}<p class="muted" id="gd-none" hidden>Nothing in the guide matches. Try another word.</p></div>
      </div>
    </div></div>`; };
