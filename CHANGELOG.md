# Changelog

Every change to the live code bumps the last number (v0.0.2, v0.0.3, ... v0.0.10, v0.0.11).
The version shows in the demo bar, on the setup page and in Echelon's Admin tab.

## v0.0.77 (2026-12-30)
- My dashboard: New for you now sits at the top of the dashboard, so the number beside My dashboard and the reason for it are in the same place. It says that the number counts these, and Got it still clears them.
- Calendar: leads can put one entry in for several people at once. Under Add more people, tick everyone it is for (Tick everyone and Clear help with a big team). Each person gets their own copy, so one can be changed or removed later without touching the others. The leave rule check looks at everyone at once and asks one question, and supervisors still get a task to name a temp when someone with a lead seat is out.
- Calendar: a lead's Me view now shows when their people are out all day (leave, TDY, quarters and the like), by name and kind, never the note. Before, Me showed only your own entries, so leave you put in for someone else seemed to vanish. Untick Team time away on the Calendar to go back to only your own; the choice is saved for you alone.
- Suggestions sent to a Zomello form: what the person wrote now fills the form's details question (like "Please detail your issue"). Before, Echelon put "Sent from Echelon" there, so the words never reached the card.
- Suggestions go onto the Zomello board by themselves the moment someone presses Send, and the person sending sees nothing about Zomello: no outside form button, and Send a suggestion at the bottom of the page opens the Suggestions tab. If the form cannot be reached, the suggestion is saved as New and admins see a button to send those later.

## v0.0.76 (2026-12-28)
- Write statements on My log. It turns the items My log shows (its From, To and Category) into a prompt for GenAI.mil or another AI your unit approves, to draft performance statements: for an EPB, grouped under the four Major Performance Areas at 350 characters each, or for an award on AF Form 1206, under the award categories. The AI is told to use only what you logged, mark a missing number as [add number], and list what it did not use. Items hidden from My log stay out, CUI items stay out unless you tick them in, and no names go in (work you led says the rank of who did it). Copy the prompt, or Open it in Ask AI where that is set up. Echelon sends nothing itself. A new guide article explains it.
- Screen readers: the picked button in every row of choices (Calendar views, Roll call, Team tabs, Customize and more) now reads as a picked tab. Before, most screen readers did not say which one was picked.
- Org chart: the + Add buttons on Incoming lists and the pool sit beside the fold instead of inside it, so a screen reader and the keyboard reach them as their own button.
- My calendar card: Coming up dates read like Fri, Jan 1 instead of 1 Fri.

## v0.0.75 (2026-12-28)
- My dashboard shows a short look at each task's description: the first 3 lines on Do this next and 1 line on each Up next task. See more opens the rest in place, and See less folds it again. Short descriptions show whole.
- Team > Records > Feedback has an Owed by column: the supervisor who owes the next session, the person in the nearest Lead seat above them. A Team lead seat (for example a SrA team lead) does not make someone a supervisor. People with no Lead seat above them show No supervisor set.
- The holiday test now picks the next Christmas that falls on a weekday, so it no longer fails after Dec 25.

## v0.0.74 (2026-12-24)
- Hide items from My log. Each item on My log, and each line under Work you led, has Hide, for things like paperwork you gave someone that a passer-by should not see. Hidden items stay off My log, Your week, Copy text and Export CSV. Show hidden brings them back, marked Hidden with Unhide, until you leave My log. It is saved on your own roster item (Prefs), so it follows you to any computer. Hiding only changes your screen: the task is not changed, your leads can still open it, and anything on the WAR stays there.
- Tasks from email and To Do, a test feature only Echelon admins see (From email, above Up next). It builds a prompt for the work AI that can read Microsoft 365 (mail, To Do, Planner, Teams, calendar) and lists what is already in Echelon: your open and recent tasks, what you handed out, and what is open on your team with the task it came down from. The AI skips work someone above you already handed out and answers with JSON. Echelon checks every item against its tasks again (the AI's task number, then the same words), leaves matches and repeats unticked, and adds the ticked ones as your own tasks with due date, priority, lane, size and where they came from. Undo removes the batch for 24 hours. Items hidden from My log and CUI task titles stay out of the prompt unless you tick List CUI task titles too. Echelon sends nothing itself. No new lists or columns.

## v0.0.73 (2026-12-24)
- Formal feedback, for the report to leadership. Team > Records > Feedback has a Next due column, late first, from the feedback rules: initial within 60 days of the supervisor starting, midterm halfway to the evaluation close-out, end of period within 60 days after a close-out the supervisor rated, requested within 30 days of the Airman asking, and every 180 days for AB to A1C and SrA under 20 months of service until an evaluation is written or the rater changes.
- Close-out dates start as the Regular Air Force ones (SrA Mar 31, SSgt Jan 31, TSgt Nov 30, MSgt Sep 30, SMSgt Jul 31, CMSgt May 31). A lead over the team or an admin can change them for their teams.
- Print feedback report (one page with each person's next session, due date, status and past sessions) and Copy table (the same list for Excel or Teams).
- The feedback window has They asked for feedback (a requested session is then due in 30 days), shows the next one due, and calls Final End of period. Overdue midterms and end-of-period feedback now show on the supervisor's paperwork list too.
- Service date (TAFMSD) is a new personnel field, in Edit person and the roster import, for the 20-month rule. The GenAI roster prompt asks for it and for Requested feedback.
- Decorations, a new tab on Team > Records: each person's decorations and awards with why, status (Not started to Presented, or Not recommended) and dates, never the write-up. Possible decorations lists people leaving in the next 120 days with no end-of-tour decoration, to start one or mark it not recommended. Any task has Put in for a decoration for a leader, and a decoration can be based on ticked tasks. A quick guide says who can recommend, the time limits and where to look. The list checker adds Ech_Decorations.
- Incoming lists on the Org chart fold: a list of more than 3 starts folded to one line with the count, and stays the way you leave it. Clicking a team's name folds that team instead of opening it on its own.
- Admin > Backup and data: Restore from a backup loads a backup file into empty lists (a new site or a new unit). Every item keeps its number, so links between tasks, people and teams still work. Lists that already have items are left alone.
- Admin > Backup and data: Remove Echelon from this site. Admins only, after downloading a backup that day, then a 72-hour wait that any admin can cancel. After the wait, a fresh backup and REMOVE take away every Echelon list, the Echelon groups and their permissions, and the Echelon items in AppRegistry. Lists and app items go to the site recycle bin for 93 days.
- Tests no longer fail on Christmas Eve and other holidays (leave rules and the My calendar check).

## v0.0.72 (2026-12-23)
- + New, reworked for handing out work. It asks what you are sending (a task, a question, a checklist or a big goal), then what needs doing, who gets it and when, in numbered steps.
- Who gets it: One person, Teams or Everyone. Teams is new on + New: each team's supervisor gets a piece for their team and can pass it on, due back a work day before yours, and you keep one task that shows every team. Before, that took making the task for yourself and then Hand out.
- One person has quick picks: Me, then the people right under you with the most room who are not off that day. Picking someone who is over a full plate or off on the due date shows a warning and who has more room.
- Due date shortcuts: Tomorrow, Friday, In a week and In 2 weeks (a day off moves back to the work day before).
- A line above the button says exactly what will happen, and the button says it too: Add to my dashboard, Send to SSgt Calloway, Send to 5 teams, Send to 12 people.
- Saved sends on + New: Start from one you saved, and Save this for next time (with a repeat) for Teams and Everyone. They are the same saved hand-downs Hand out uses.
- Switching between choices keeps the title, details, priority and a due date you picked.
- Opened: the first time the person a task was given to opens it, the task says Opened and when. Until then the one who gave it sees Not opened yet on the task and under What you handed out.
- The guide, Help and the quick start say how it works now.

## v0.0.71 (2026-12-22)
- Admin > Settings, reworked. It was one long page of 19 cards; now a menu on the left has Overview, People and access, Features, Ask AI, Links and tools, Updates, and Backup and data. A number beside a section means something in it needs a look. On phones the menu is a drop-down. All settings still shows every card on one page.
- Overview says what needs a look, worst first, each with a button that goes to it: access problems, others who can read the lists, too few admins, roster gaps, missing lists or columns, a new version, an old backup, lists getting full, the GenAI.mil key, and suggestions to read. Below that: how many people opened Echelon, what is turned on, and recent changes.
- Find a setting narrows the page to the cards that match, by title or by words like SIPR, archive or recycle bin.
- Check one person: pick someone who says they can't get in and see why (no email, not in the group, marked departed, a shared email, or access not set up), with Give access, Edit person and See Echelon as them (site owners).
- Who is using Echelon: opened this week and in the last 30 days, by team with the quietest first, and who never has. Copy their emails, or copy a welcome message with the link.
- Roster check: people with no email, a shared email or no team, people past their DEROS or separation date, and teams with people but no lead.
- Recent changes: who changed a site setting, fixed access, updated Echelon, archived records or downloaded a backup, and when. The last 60 are kept in Ech_Settings, without the values.
- Backup remembers when the last one was downloaded and by whom, and Overview reminds you after 30 days.
- Who can open Echelon puts problems on top and folds the checks that passed.
- How full the lists are: each list against SharePoint's 5,000 item mark. Areas teams turned off: which teams hid which parts of Echelon, for when someone cannot find a page.
- Each setting shows On or Off in its corner, Enter saves the box you are in, and switching sections keeps what you typed. Old records shows the year in its cutoff date.
- Guide: new articles on Admin settings, helping someone who can't get in, usage and backups, and Go there opens the card itself.

## v0.0.70 (2026-12-23)
- Comp days. Leads press Add earned on the Calendar's new Comp days card: who, the day it was earned, how many days (halves too), what for and an optional use-by date. Taking one is a Calendar entry of the new kind Comp day (Use one opens it). A full day counts each work day; part of a day counts half, or a whole day at 6 hours or more.
- The card shows your own earned, used, on the calendar and left, and the next use-by date. Leads see a row for each of their people with what they have left. History lists each earned and used day; leads can remove a wrong entry.
- Days used come off the earned days that run out first, and earned days past their use-by date show as ran out. Saving a comp day that uses more than is left asks first.
- Comp day replaces Pass on the Calendar and in roll call's default reasons. Older Pass entries still show and keep Pass when opened. Comp day counts as out for leave rules and has a Full guide article (search "comp").
- New list Ech_CompDays (list checker: Add what's missing). Until it is there, admins see a note on the card and nobody else sees the card.

## v0.0.69 (2026-12-23)
- People and teams is now the Org chart, rebuilt for reorganizing at any level:
  - Structure, on the left, lists every team with its lead and headcount, folded where you fold it. Press a team to open it on the right. Teams under it sit in a grid, so names are never squeezed one letter per line, and on a big roster teams two levels down show as small cards you open. A squadron now opens about 1,500px tall instead of 5,400px.
  - Numbers on top: people, teams, teams with no lead, people not placed yet, arriving in 60 days and leaving in 90 days. Each one opens its list.
  - Find a person or team searches the whole area, not just the open team.
  - Drag a team onto another team to move it under that team. Select people moves several people at once.
- Plan a change: moves, new teams, merges, splits, leads and positions show on the chart with what changed marked, and nothing saves until Make these changes. Each change is listed in words and can be removed. Save as a proposal keeps a plan in Ech_Shared for anyone who can change the org chart to open and make (Proposals on the toolbar).
- Undo: every change on the org chart, the table, Edit person's team and lead, and every plan you make can be undone for 24 hours on the same computer, newest first. A deleted team or position comes back from the site recycle bin with its people, tasks, seats and holders. Deleting a team or a position no longer needs to be final.
- Merge or split, from + on a team: merge a team into another (its people, teams under it, duty positions and open team tasks go along, and its lead can become the deputy), split it into new teams and say where each person and team goes, or break it up. Level above puts a new team between a team and its boss, for example a flight over work centers. Teams under it takes several names, one per line.
- A lead who is not an admin can change only their own area, in a plan, a proposal or live: changes that reach outside it, or move, merge, split away, delete or put a level above the top of their area, are refused, and in a proposal from someone with a wider reach they show as not possible.
- Not placed yet suggests three teams for each gain, from their AFSC, team sizes next to the sister teams, and workload, with Place here.
- Table (was Edit as table) lists teams in org chart order, indented under the team they report to, and its saves can be undone or go into a plan.
- No more colored top lines on the org chart's team boxes, and a lead's seat no longer repeats its title in a tag.
- New guide articles: Plan a change, Undo, Merge, split or add a level, and Where should new people go.

## v0.0.68 (2026-12-22)
- New default look, Navy and steel. A flat dark top bar with a line under the open tab, square panels with a header band, numbers in one joined strip, underlined page tabs instead of pills, and smaller, squarer buttons and tags. Colored side bars on cards, colored shadows and the small all-caps labels are gone. Personal looks from Customize still work as before.
- Fewer lines that explain the screen: the hint above Up next, the line under Overview, "Load counts effort points..." under Teams, the focus bar's "Tasks in this lane move up" and the opening lines on All open tasks, My log, Manpower, Recall, Records, Suggestions and Groups.
- Acting and temp fills:
  - Cover a seat has a From date, so coverage can be set up before you leave. It counts only from that day: until then it sits under Coming up, with Cancel.
  - Who holds each seat shows when each cover started, and its Until date can be changed right in the table.
  - Acting rows with no team on them (made by older versions) now show for the seat's lead, with End, so they can be stopped.
  - The seat window on People and teams lists everyone covering the seat with End or Cancel, and Someone covers this seat opens Coverage with the seat picked.
  - New column Ech_Assignments.StartDate. Open the list checker after updating; coverage that starts today works without it.
- Full guide: Help > Full guide has about 60 articles, step by step, on every part of Echelon, with contents, a find box, and Go there to open the page each one is about. Workers see the everyday articles; leads and admins also see theirs. tools/echelon-guide.html (the guide page) is now built from the same list (scripts/build-guide.js).
- Search finds features too: typing "acting", "leave" or "roll call" lists Help and how to first, with Show me (opens the guide there) and Go there.
- Ask AI can suggest changes. Each task in the summary has a key ([T123]), and the AI can end its answer with a list of changes (due date, priority, status, title, a comment). Echelon shows them to tick, each checked against what you may change yourself; anything else is shown greyed with the reason. Nothing saves until Save the ticked changes, each change goes on the task's timeline as made with Ask AI, and Undo puts them back. It works through the GenAI.mil relay and with your own link; the flow still only reads and answers.
- Roll call lists for days ahead: Accountability's Day can now be a later day, up to 60 days out. The list shows who the calendar has out and who is expected, with Print this list, and nothing can be marked until the day comes. Every roll call shows each team's count with Print.
- Ask AI and recalls: leads can tick Recalls to give the AI each live recall in their area, with who answered what and who has not. It can say who to chase, and suggest marking someone reached another way, which the lead ticks and saves like any answer they mark.

## v0.0.67 (2026-12-22)
- Reliability and SharePoint concurrency hardening:
  - Team settings (`Ech_Units.Settings`) now read fresh and save with ETag optimistic concurrency (`saveUnitCfg` via `spSaveFresh`), so two leads updating different settings on the same team no longer overwrite each other.
  - SharePoint reads and writes (`spGet`, `write`, `spUpdateAt`) now retry with `Retry-After` / exponential backoff on `429`/`503` throttling, and writes refresh the cached `FormDigestValue` and retry once on a stale-digest `403`.
  - Window resizes no longer redraw the entire page and wipe unsaved form or modal input when a modal is open or fields are edited; they only refit navigation and widgets.
  - Full 28-list re-reads now run every 30 minutes instead of every 10 minutes (delta sync still runs every 2 minutes), cutting SharePoint read traffic for large units.
  - Update now verifies the joined SHA-256 checksum of downloaded pieces before writing any piece to `AppRegistry`.
  - Wrapped the "Logged in today" (`[data-acclog]`) handler in `run()` to prevent duplicate writes on double-click and surface errors cleanly.
- Accessibility and form polish:
  - Added semantic `<h2>` headings on My log and Accountability empty/missing-list states and wired missing `for` attributes on My log form labels.
  - Switched account and feedback modal validation (`ra-save`, `ac-colgo`, `rp-save`) to inline accessible `fieldErr()` errors.

## v0.0.66 (2026-12-22)
- Echelon now comes in pieces. SharePoint holds only about 1 MB in one item, and Echelon passed that in v0.0.63, so pasting it or pressing Update now was refused with "Item length is too long".
  - The AppRegistry item named Echelon holds a small starter. The app itself is in the items Echelon-Part-1, Echelon-Part-2 and so on, each well under the limit. The starter checks that the pieces belong together and starts Echelon. Nothing changes on the page or in the loader.
  - Update now downloads and checks every piece before it saves anything, saves the pieces first and the starter last, adds any Part item that is missing and empties ones left over. A piece too long for one item stops it before anything is saved, with the reason on the Updates card.
  - If a piece is missing or not pasted whole, Echelon says which one instead of failing, and site owners get Download the newest pieces and save them, which works even when Echelon cannot open.
  - Sites with all of Echelon in one item keep working and move over with Update now. Older versions' Update now saves the starter, and the starter then offers the pieces.
  - Update by hand lists each piece, the starter and the list checker. The setup page has the pieces under Add the items.
- Update now's error message now stays on the Updates card. Before, the page redrew right away and took it with it.

## v0.0.65 (2026-12-22)
- Test feature: roster files through GenAI.mil. With the GenAI.mil relay on, Admin > Ask AI through GenAI.mil has a second switch, Turn roster files on (marked Test, off by default). Update from a roster (Team > People > Records or Manpower) then has Send to GenAI.mil: a lead attaches a CSV, Excel (.xlsx) or text file, or pastes the product's text, and GenAI.mil's answer drops into the same preview as a pasted answer.
  - Columns whose heading looks medical (profile, medical, IMR, PHA, dental, immunization, duty limitation and the like) are cut out in code before anything is sent, and the lead is told which. GenAI.mil is approved for CUI and PII, not PHI, and the screen says so.
  - See exactly what will be sent shows the whole prompt and the file's text first. Only the lead's own people are named, and Echelon sends none of its own records.
  - Anyone outside the lead's team and the teams under it is skipped, with who can update them, whatever GenAI.mil returns. Nothing saves until the lead ticks and presses Save, and Undo works for 24 hours.
  - Excel is read in the browser, every sheet, with no add-on. Excel dates come through as serial numbers and the prompt tells GenAI.mil how to read them. For a PDF, copy its text into the box.
  - The flow gives Roster requests 8000 output tokens (docs/genai-relay.md has the expression). A roster send counts as one Ask AI question.

## v0.0.64 (2026-12-22)
- Ask AI through GenAI.mil. GenAI.mil refuses calls from a web page, so an admin can now turn on a unit relay (Admin > Ask AI through GenAI.mil). With it on, Ask AI saves each question, with the same summary people can preview, in the new Ech_AIRequests list, and a Power Automate flow that holds the GenAI.mil key sends it and writes the answer back. Echelon checks every 3 seconds and waits up to 3 minutes. Nobody types a key into Echelon, and the key is never in a list or the code.
  - Each person only reads the questions they asked (the list checker and Who can open Echelon set that). CUI tasks still stay out unless ticked.
  - Admins set questions per person per 24 hours (20 by default). Echelon shows how many are left, and the flow enforces the same number by Created By.
  - Limits and errors from GenAI.mil show plainly, with the request id for a support ticket. The admin card shows the credits left today and a warning when the key is within 7 days of expiring.
  - The admin card has the flow setup steps, including keeping the key in a text file in the flow owner's OneDrive. docs/genai-relay.md has the full walkthrough with every expression, the daily clean-up flow, and what to ask your Power Platform admins and ISSM.
  - With the relay off, Ask AI works exactly as before.

## v0.0.63 (2026-12-22)
- Team tab, reworked after a review of every Team page.
  - Six pages instead of ten: Overview, Tasks, Workload, People, Board and WAR. Tasks holds Your people and All open tasks; People holds Records, Manpower and Coverage, in a small second bar. Snapshot opens from Print snapshot on Overview. Status board is gone: its open-task table (bulk edit) and checklists are Tasks > All open tasks, and pinned tasks and watch items (with Add) are on Overview.
  - Team rows follow one rule: a row counts its team and the teams under it that have no row of their own, and says so ("incl. Cable crew"). On Tasks, a team that only shows its lead at My level says "showing 1 of 6 people". Checklist rows by team say "N of M people finished" beside the percent of items.
  - The team picked on Records, Manpower, Snapshot or WAR stays picked on the others.
- Coverage reads the Calendar. Seats whose holder is out (a full day of leave, TDY, pass, quarters or training) in the next 14 days with nobody acting are listed, with Cover it, and counted on Overview.
- Coverage no longer changes a seat in one press. Cover a seat starts with nobody picked, suggests people from that seat's team first with their week, and its button names who and which seat. Taking someone out of a Primary seat asks first and gives Undo. Hand off my seat is folded into Cover a seat.
- My team (airmen): Out today is only for a full day away. A part-day appointment shows its hours, and Busy shows nothing. The widget order list shows only to people who can edit the board.
- Task order lists 12 tasks with a find box and Show all when there are more than 25. The task picker on Shop priorities shows a task sent to several people once.
- Team settings opens on one part at a time, in tabs, with Save in sight on every tab.
- Workload and every Who does it list give one word per person: the check-in's Busy or Too much when it says so, otherwise the points band.
- Records: Who to follow up with folds into one line above the table. A feedback warning long past due with nothing on record says "no feedback on record (arrived Aug 2025)".
- Admins with admin tools on get the Team tab (Snapshot, People, Board and WAR) for any team.
- Phones: Overview's team table stacks one card per team, and record chips wrap above Nudge.
- New: Update from a roster (Team > People > Records or Manpower). A lead copies a prompt that names only their own people, pastes GenAI's answer, and checks each change beside what Echelon has. Changes that would go backwards, and names GenAI was unsure of, start unticked. Nothing is added, moved, cleared or deleted, people outside the lead's area are skipped with who can update them, each save reads the item fresh, and Undo puts the whole batch back for 24 hours.

## v0.0.62 (2026-12-22)
- Quick start on a first login, in place of the old tips, right under Do this next. People who hand out work get the lead version (own work, work that came down, + New, checking on people, time off, and for anyone with leads under them, seeing every team). Everyone else gets the worker version (next task, Up next, Calendar, keeping a record, the weekly check-in when it is on). One step at a time, with Back, Show me, Show me this again later and Skip. It names their supervisor. Help (Start the quick start again) and the round menu (Quick start) open it again. The weekly check-in card waits until it is done.
- Leads: a "Your people at a glance" strip above Up next: waiting on you to hand out, overdue with your people, have too much.
- Work that came down to you says From and who sent it on your dashboard. If you can pass it on, Hand out is in sight next to Done.
- Overview on My level: a line under the numbers gives the overdue and blocked counts across every team under you, with See every team. Team rows now count the whole team on either level, so Open and Overdue match the Load beside them.
- With the workload check-in on, Who does it and Hand out show the check-in word next to the points (for example Available, 33%, check-in: Busy), and Suggested moves never gives work to someone the check-in calls Too much and tries Has room before Busy.
- Hand out to People starts with nobody ticked and shows how loaded each person is. Tick everyone ticks them all.
- Create says where the task went: "Sent to A1C Quarles. Track it on Team, Tasks."
- New for you: a task passed on twice shows only the last hand-off, so the person sees who really gave it to them.
- WAR means weekly activity report everywhere. After Done, the button reads Add to weekly report.
- Up next's hint matches what More holds for you. Part of a bigger task in + New shows each task's owner and due date.
- Help starts with How do I, the everyday jobs for your role.

## v0.0.61 (2026-12-22)
- Workload check-in, a test feature. It is off until an admin turns it on (Admin > Settings > Workload check-in), and points and Workload percents stay as they are.
  - Once a week everyone sees a card on My dashboard: How was your workload this week? Good, Busy or Too much. From Thursday it asks about this week; Monday to Wednesday it asks about last week if that has no answer yet. Ask me tomorrow puts it off for a day.
  - Each answer is saved with what Echelon counted that week: tasks finished plus tasks still open and due by its end (overdue included), and the days the person was here.
  - After 3 answers Echelon learns their usual week (what a Good week held, scaled to a full week). Leads see Has room, Busy or Too much on Workload and on Your people when this week passes it.
  - Before then, and always for anyone with 2 or more overdue or more due than days left to do it, plain counts decide, whatever the person tapped.
- New list: Ech_CheckIns. Open the list checker after updating, then turn the check-in on in Admin. The demo has it on, with a few weeks of answers.

## v0.0.60 (2026-12-22)
- Site settings (Ech_Settings) are now changed only by admins. After updating, press Fix access under Admin > Who can open Echelon: Echelon Users keep Read on Ech_Settings, and site owners and the Echelon Admins group can change it. A new row there shows it.
- What leads change for the whole work center (calls logged to an office, the work center focus and shop priorities) is kept in a new list, Ech_Shared, that everyone can save in. Open the list checker after updating to add it; until then these save where they did before.
- The update address under Admin > Updates has to end with the Echelon site address (a web filter in front of it still works). Any other saved address is not used, and the card says so.
- Ask AI leaves CUI tasks out unless you tick CUI tasks. Admins can set the one GenAI address everyone on the site may use (Admin > Ask AI address).
- Saving site settings or a person's record reads the newest copy first, so two people saving close together no longer undo each other.
- loader.js: the loader as a file, for sites where SharePoint's script policy blocks the loader pasted into the Script Editor web part. See docs/GO-LIVE.md.
- New list: Ech_Shared (Config). Open the list checker after updating.

## v0.0.59 (2026-12-21)
- Admin > Updates has Update by hand: links to the AppRegistry list and to plain text copies of the newest echelon.html and echelon-lists.html, ready to copy and paste, with Open all three.
- Who can open Echelon has a new row, Only Echelon people can read the lists. It names every Echelon list that someone else (for example the site Members or Visitors group) can still read. Hide the lists takes their access to those lists away; site owners, Echelon Users and Echelon Admins keep theirs.
- The GenAI import prompt now lists your teams, so people on a gains or inbound list are put on the team they are going to, with the same spelling.
- Position number (UMD): a new field on each person (Edit person and the roster import). Manpower shows every position, anyone sharing one, and who has none.
- Sort names: pick Rank then last name, Last name, or Team then rank on Records, Manpower and Tasks. Your pick is used for lists of names everywhere. Roll call can also sort by team.
- Supervisors (SSgt and up, officers, and civilians holding a lead seat) can keep their own feedback dates and accounts on Records, including setting an account to Not needed.
- Account column header colors: 19 colors to pick from, plus any hex code or a color picker.
- Remove column on Records > Accounts now works. The column used to come back because people still had records for it, and removing the last column brought back the defaults. Admins can delete an account type for good under Admin > Account types: it comes off every team and its records go to the site recycle bin.
- Records > Feedback can leave civilians or contractors out (for example when someone above handles civilian appraisals). They are not counted as late anywhere.
- Click a date on Records > Feedback to add that kind of session. Sessions now remember the supervisor; when someone gets a new supervisor, Initial shows New supervisor: initial needed, and it counts as late 60 days after the change.
- Roll call no longer moves people to the bottom when they are marked. Team settings has Move people to the bottom once they are marked for teams that want it.
- Subtask boxes (Hand out a piece and Hand out in pieces) are two lines tall. Enter still adds it.
- New columns: Ech_Members PositionNum, Ech_PerfFeedback SupervisorId and SupervisorName. Open the list checker after updating; Echelon works without them until then.

## v0.0.58 (2026-12-21)
- Leave rules (Team settings > Leave rules): keep at least so many people at work on each work day, with at least one supervisor or team lead among them, and keep someone at work for an additional duty, like a building's facility manager. The team and the teams under it count together, and only the team's work days are checked.
- Saving leave, TDY or any other full day out that breaks a rule shows a warning first that names the days and the rule. Cancel saves nothing; Save anyway saves it. Part-day appointments are not checked.
- Leads (and admins) see a Leave rules card on the Calendar with every short day in the next 60 days, the rule it breaks and who is out, with Show day.
- Echelon admins can be their own SharePoint group, Echelon Admins (Admin > Echelon admins > Set up the Echelon Admins group). Once it has someone in it, only the people in it see the Admin tab: owning the site or the Team no longer makes someone an admin, and the picked list in Ech_Settings no longer counts. Site owners and people in the group can add and remove admins. If the group is ever empty, site owners are admins again, so nobody is locked out.
- A site owner who is not in the group sees a line in their menu saying why they have no admin tools.

## v0.0.57 (2026-12-21)
- Fix access (Admin > Who can open Echelon) and Set up Echelon Users access (list checker) now lock Echelon down all the way. Giving a list, the app code or the page its own permissions copies the site's roles, so the site Members group kept Edit on them. Now anyone besides site owners and Echelon Users loses their edit rights there and keeps Read. Running it again cleans up a site set up by an older version.
- Who can open Echelon has a new row, Only site owners and the group can change Echelon, that names every list, the app code or the page someone else can still change. The list checker shows the same.
- Lists the list checker creates start locked down.
- The site itself is not changed. People in the site Members group can still edit other pages and libraries on the site, as before.
- The top bar no longer flickers when the page is scrolled just a few pixels in full screen.

## v0.0.56 (2026-12-21)
Ease-of-use review 2 fixes, desktop first.
- Overload is never hidden: Overview's People overloaded counts everyone under you, Workload names anyone overloaded below your level with Show everyone below, team rows show "2 overloaded", and a lead's Your people card lists who is overloaded with See workload.
- Suggested moves leave out group sign-ups and urgent overdue work.
- My dashboard: Do this next, then Up next (with the to-do box), then Your people, New for you and the other cards.
- One word per idea: the Feedback tab is now Suggestions, Work center (the setup tab) is now People and teams, the Admin sub-tab is Settings, a task's own checklist is Steps, and handing work down is Hand out everywhere (Split into steps is now Hand out in pieces; Subtasks is Handed out).
- Task Details: the piece title gets its own full-width line, the progress reads "4 of 11 done, including teams below", and a done piece no longer shows Overdue.
- Hand it out says who it goes to ("Hand it out to 5 teams"), and team rows name the teams under them ("8 people, includes Cable crew").
- Done offers Add to WAR on its message.
- Help: a ? button in the top bar; Help lists Records, Snapshot, Suggestions and People and teams, and explains Steps and Checklist.
- Team settings: a button at the end of every Team page bar, jump buttons inside, and date pickers for days off and working days.
- Admin: a Get set up list at the top (check the lists, add your people, set up access, pick admins), with a tick on each step that is done.
- People and teams: a big roster opens folded to the flights and remembers what you opened; empty Incoming rows are gone (add incoming people from + Add or change); headers wrap in narrow boxes.
- Counts that disagreed: Records' Who to follow up with no longer counts your own items, the dashboard says "5 of 16" people, and the Accountability badge explains it counts Not here too.
- Snapshot: short column headers (full names on hover), so the last column fits at 1366.
- Accounts: a status that is already set gets Update, not Where is it at?; your own reads Waiting on you; the card is titled Accounts not active yet.
- Roll call picker: "20 of 35 marked" instead of "taken, 20/35".
- Upgrade training lists people with a check due, then people in training, first.
- Plain words: points instead of pts (1 point), Who to follow up with, Top priority, "Tasks in this lane move up", Dashboard instead of "Queue" on the team board.
- The top bar no longer shakes on a page that is just a little taller than the window (its padding stayed fixed while scrolling).

## v0.0.55 (2026-12-20)
- Paperwork that needs action (was Accounts that need action) now covers all paperwork, sorted by who has to act:
  - They need to act: accounts, checklist boxes past due, overdue Admin tasks, and no WAR input by Thursday.
  - Supervisors need to act: initial feedback not done 60 days after arriving, sessions over 180 days old, upgrade training checks over 30 days, and accounts waiting on a supervisor, grouped by supervisor.
  - Waiting on an office: grouped by office, with Log a call (what they said and when to follow up). Everyone sees the last call, and a follow-up that is due is flagged.
- Nudge everyone waiting 7, 14 or 21+ days in one press. Nudge now lists every kind of paperwork the person owes.
- Escalation: on a lead's dashboard the list shows the people they lead directly, plus anyone further down whose oldest item passed 21 days (marked Escalated). Records shows everyone.
- Saved hand-downs: Hand out can save what you sent (the tasks, the teams or people) by name, with an optional repeat (every week, month, 3 months or year). Pick it next time under Use a saved hand-down. A repeat that is due shows on your dashboard: Send now or Skip this time.
- Team > Snapshot: one page per unit for a staff meeting: people, accounts current, checklists done, feedback current, training checks, today's roll call, overdue tasks and paperwork to chase, for each team. Click a team to go one level down. Print makes a clean sheet with the banner.
- Holidays: federal holidays (observed days) count as days off for due date warnings and roll call alerts, and the warning names the holiday. Team settings can add the team's own days off (family days) or turn federal holidays off.
- Account types (Admin): Rename a type (every record and team column moves to the new name), and Not a duplicate clears the flag on names that look alike but are different accounts. The flag now says which name it looks like.
- Areas: Team settings can turn off Groups, Accountability, Records, WAR, Team board, or Coverage and Manpower for a team and the teams under it. Admins still see everything.
- Phones and narrow windows: top tabs and Team sub-tabs that do not fit go into a More menu, so nothing hides off the side (this also fixes the first tab sliding under the logo inside SharePoint). Up next rows stack (title, then tags, then buttons), the to-do box gets the full width, the header card buttons go under the title, and buttons and links are bigger on touch screens. The Snapshot stacks into cards.
- Dashboard: the paperwork card sits below Up next and keeps the chase list folded behind a button.
- Accounts: Logged in today only shows once an account is Active, and overdue logins sort first.
- Calendar on phones and narrow windows: Day and List only (Work week needs a wide screen), and swiping left or right moves a day. Records sub-tabs sit in a 2 by 2 grid on phones.
- Hand out: the task line starts empty (blank sends the original task, with the team name added for teams), and Due back to you defaults to a work day before your own due date.
- Work center: dragging a person near the top or bottom of the window scrolls the page.
- Search shows results as you type. A missing title shows under the box instead of a pop-up message.
- Task details: Delete is at the bottom, and the timeline opens on This task.
- Workload says when there are suggestions for everyone below you.
- Roll call explains Out and Not here.
- Chip text stays readable on any look (the studio checks the contrast).
- Wording: "queue" and "delegated" are gone from what you read; Board is now Team board; Setup is called Admin; singular counts (1 person, 1 pt).
- Not on the roster: Copy email button and what happens next.
- Demo: about 200 people in a full communications squadron (Commander Support Staff, Operations, Plans and Resources, Mission Systems flights) with a Squadron Commander button; App admin opens with admin tools on; upgrade training samples; the welcome card is centered and hides the tips while open; the banner is read once by screen readers; holiday dates line up.

## v0.0.54 (2026-12-20)
- Who to get onto: the Accounts card on a lead's dashboard and the top of Records > Accounts now say who to chase. They owe paperwork lists each person with what they still owe (waiting on them, login overdue, log in this week, expired) and how many days it has sat, longest wait first. Waiting on an office groups accounts by office (WCO, SM and so on) so you know who to call. Waiting on a supervisor shows what is on the lead.
- Nudge: one button puts a task on the person's queue listing every account they owe, due in three work days (High when a login is overdue). The list shows when you last nudged them.

## v0.0.53 (2026-12-20)
- Account types for the whole site: Admin has an Account types list. Admins tick the official names, add new ones, and merge duplicates (for example "Sipr acct" into SIPR), which moves every record and team column to the one name. Once the list is set, teams pick their columns from it, so a unit has one SIPR instead of several spellings. Names close to each other are flagged as possible duplicates.
- Everyone with an account: Records > Accounts can list everyone under you who holds one account (for example SIPR), across every team, with status and last login.
- Accounts that need action: leads get a card on My dashboard with what needs doing on their people's accounts (login overdue or due this week, waiting on them, waiting on an office, expired or ending). Anyone with teams under them sees a bar for each team, and Records > Accounts shows the same bars. Click a team to open it.
- Hand out is simpler: pick who gets it (Teams, People or One person), write what needs to get done (one line or several), then pick when. With Teams, each team's supervisor gets every task you wrote and can pass it on. Teams with nobody on them are skipped. Different pieces for different people is under Advanced.

## v0.0.52 (2026-12-20)
- Records > Accounts: put the columns in the order you want with the arrows on each header, or pick a spot in Edit (Place it). Edit also gives a column a header color (blue, green, amber, red, purple, teal, pink or gray); the column's cells get a light tint to match. Teams under yours use the same order and colors unless they set their own.
- Goals and rewards can count a checklist: every box people check off, out of all of them. The demo's Team down day now counts the Annual CBTs checklist (Cyber Awareness, SABC, CBRN) as people check them off.
- Pop-ups no longer close when you select text and let go of the mouse outside the window. A plain click outside still closes them.

## v0.0.51 (2026-12-20)
- Goals and rewards count by themselves:
  - Link any task of a push (every copy of one send) and the whole push counts, including copies made later and copies handed further down: done out of everyone who got it. Rewards have "Count it automatically" on by default, so Goal and So far no longer need typing.
  - Link a group post's sign-up (for example Base 5K needs 10 course marshals) and it counts people signed up out of the spots needed: 4 of 10 is 40%.
  - The task picker shows each push as one row with how many people have it (or signed up of how many needed), with a bigger, easier list.
- Merge into a task from above: under Team > Tasks, By task, a push you sent has "Merge into a task from above". Your people's copies move under the task that came down to you, so everyone counts once and up the chain. Anyone with both copies keeps the one from above (done if either was done).
- Work days: Team settings has Work days (Monday to Friday unless a team picks others; teams under it use the same) and "Also working on" for a weekend or holiday you are working. A due date on a day off gets a warning with a button to move it to the work day before. New tasks start on a work day. Roll call alerts skip days off. The demo has nothing due on a weekend.
- Roll call: each person has Present, Late, Out and Not here. Out opens the reasons. Picking TDY or Deployed offers to put the trip on the calendar. Not here yet, TDY or deployed for a while, and Skip from roll call are under More. People already out from their schedule wait in a closed group at the bottom, people not marked yet come first, and the counts stay in view while you scroll.
- Long dropdowns are one box: it shows the choice, you type to filter, and the arrow opens the list. No more separate Find box above them.
- Accounts: when an account is not Active, the person says where it is at (waiting on them or an office) from My log and My dashboard, even if their supervisor keeps the rest. Only supervisors set Not needed. The end or renewal date is now a column setting (Track an end or renewal date), off unless a supervisor turns it on.
- Demo: the welcome card stays on top when the app is in full screen.

## v0.0.50 (2026-12-20)
- Accounts (Team > Records), reworked:
  - Supervisors add a column with + Column, and change or remove one with Edit on its header. Each column can say how often someone must log in to keep access (every N days) and whether each person updates their own status and login date.
  - Statuses: Active, Waiting on me, Waiting on Supervisor, Waiting on CL, Waiting on SM, Waiting on WCO, Expired, Not needed. Waiting on list sets the offices for a team (add your own).
  - People keep their own accounts current from My log: pick a status, press Logged in today, or set an earlier date if they forgot. A reminder card shows on My dashboard a week before a login is due. Overdue logins count as needing attention.
  - New column Ech_Accounts.LastLogin (list checker). The roster import reads Waiting on statuses and last login dates.
- WAR: Weekly report is now WAR (weekly action report). Leads see who has put nothing on the WAR this week, the percent for each team under them (click a team to look closer), and can copy a reminder to paste into Teams or email.
- Accountability: the Out for list turns blue when a reason is picked, so it is clear the person is out.
- Look templates use plain, readable fonts (no handwriting, comic or typewriter body text). If you picked one before, pick it again to get the new fonts.
- Demo: a welcome card on the first visit explains how to switch people and look around. How to look around in the top bar opens it again. Demo accounts show login dates and Waiting on statuses.

## v0.0.49 (2026-12-20)
- One task to all your teams at once (like Complete CBTs), easier to find:
  - New task: the choice is now "For everyone on my teams". Send to starts on All my teams, and Some of my teams shows a box for each team to tick. Each person gets their own copy.
  - Hand it down: a new choice, "Everyone on all my teams does it", gives everyone under you, on every team and level, their own copy, and lists the teams it reaches. It replaces the small "Everyone under me instead" box.

## v0.0.48 (2026-12-20)
- Accountability: Print sheet, for taking roll call without a computer. A paper sheet of everyone on the roll call, A to Z and grouped by team, with boxes for Present, Late and Out, and columns for time in, initials, signature and a note. Each column can be turned off. It can fill in who is already out from the calendar, or what is already saved, and adds blank rows for people not on the list, plus Taken by and signature lines at the bottom. Pick any day, including tomorrow. The classification line prints at the top and bottom of every page. Save as PDF works too.

## v0.0.47 (2026-12-20)
Import everything:
- One import for every kind of personnel data. Besides teams, seats, people and personnel dates, each person can now bring additional duties (start, end, appointment letter), account status (status, end date, note), feedback session dates, upgrade training (level, status, start, CDC volumes, core tasks, last check) and other work info (label and value, for example Security clearance). The GenAI prompt asks for all of it, only when the product shows it.
- Paste several GenAI answers at once (a roster, a training tracker, an accounts list, a gains list...). The same person across answers is merged. Lists with no teams pasted with a roster update people already on Echelon and add new ones as Incoming.
- Preview: What to import boxes (Personnel info, Additional duties, Accounts, Feedback sessions, Upgrade training, Other info) to leave any kind out. Each person shows what would be added or changed (hover for the list), with Update to untick someone and Skip for new people.
- Incoming people pick their section in the preview (the list's section when it names one), or wait in Incoming, not placed yet.
- Importing again updates what is there and never makes duplicates. An import never deletes anything.
- Accounts down to one person: Team > Records > Accounts has + on each row to track another account just for that person, and Stop tracking for them. A team's own list is still in Team settings, and teams under it use it unless they set their own. Set Not needed to stop a team account for one person.
- Edit person shows Other info (one per line, Label: value). New column Ech_Members.OtherInfo (list checker).
- Roll call people lists keep one name per line, A to Z, even where SharePoint's styles changed the layout.

## v0.0.46 (2026-12-20)
Easier for everyone:
- My queue is now My dashboard. Anyone can type a to-do for themselves at the top of Up next and press Enter.
- Workers (nobody under them, no roll call to take) see only what they need on top: My dashboard, Calendar, My log and Feedback, plus Groups while they are in a group. My team and Groups are in their round menu.
- Leads get a Your people card on their dashboard: to hand out, overdue, blocked and open, each one press away from Team > Tasks.
- New starts with what you need: for one person, for everyone on a team, a question for a team, a checklist, or (NCOICs) a big goal. Each shows only the boxes it uses. Lane, size and Part of a bigger task moved under More options.
- Hand out and Split into steps use plain words (they were Delegate and Break down). Help explains both, and calls an Intent a big goal and an RFI a question.
- Words across the app, the full guide, the README and the setup page say dashboard instead of queue. The full guide explains the New choices, Hand out, Split into steps and who can see a task.
- Work center: every team shows + Add or change, so you no longer have to hover to find it (it did not show on phones or tablets).
- Privacy: a worker no longer sees or opens a teammate's tasks in Echelon. People see their own tasks, what they handed out, their group's tasks and, for leads, everything in the teams they lead and under them. Admins with admin tools on see everything. Each task says who can open it. This is what Echelon shows: anyone on the site can still open the Ech_Tasks list in SharePoint itself.

## v0.0.45 (2026-12-20)
Team feedback:
- Inbounds: a gains or inbound list with no teams can add the people not on Echelon yet as Incoming. Each goes under the section the list names (GenAI adds "team" when the list shows it), or waits in Incoming, not placed yet, to drag to a section. People already on Echelon are only updated.
- Upgrade training: Team > Records > Training keeps each person's level (3, 5, 7, 9 or other), date they entered training, months in training, CDC volumes and core tasks done, and the last check. A supervisor gets "Upgrade training check due" on My queue when someone they lead directly has had no check in 30 days. Copy table gives a line per person for the CuOps slides. People see their own on My log. New list Ech_Training (list checker).
- AEFI: each person has an AEFI (Edit person, or the roster import reads it). Manpower shows people by AEFI code per team and says whether the codes are balanced. New Ech_Members column AEFI.
- Echelon admins: Admin > Echelon admins picks who sees the Admin tab and admin tools (Make it just me, Add, Remove). Until someone is picked, site owners are admins as before. The person setting up a new roster becomes the first admin. If none of the picked admins is on the roster any more, site owners are admins again.
- Roll call: a Find box narrows a long roll call to the names or team you type.
- Work building: each person has a Work building (Edit person). A recall or alert can go to only the people in one building, and Copy their emails gives an Outlook To line for them. New columns Ech_Members.Building and Ech_Recalls.Building (list checker).
- ServiceNow: Admin > ServiceNow ticket links. Ticket numbers (INC, RITM, REQ, SCTASK, TASK, CHG, PRB) in a task's title or details open the ticket. Echelon does not read or change tickets.

## v0.0.44 (2026-12-18)
- Incoming spot under every section on the org chart (Work center). It lists gains who are not here yet or not in the GAL yet, with their arrival date and AFSC. "+ Add" puts someone there by rank and name, no GAL account needed.
- "Incoming, not placed yet" pool above the chart for gains not given to a section yet. Drag each one to a section to distribute them, or change Section in Edit person.
- Incoming people stay off roll call and out of task pickers until they arrive and have an email.
- Edit person: GAL looks someone up by name when there is no email yet, and adding their email later gives them access. People with no email can be edited and saved.
- People imported from a roster who were not in the GAL now show in Incoming too.

## v0.0.43 (2026-12-18)
- Roster import works with any personnel product: alpha roster, recall roster, org chart, UMD, gains and losses, DEROS or PCS report, or a product that covers only part of the unit. The GenAI prompt says so, maps the different column names (DAS, Duty Eff Date, DOR, DOS, ETS, DAFSC) and never invents people, teams or details.
- A plain list of people with no teams is accepted. It can only update people already on Echelon; people not on Echelon are listed as skipped.
- New "Only update info" box on the preview: updates personnel fields only, and adds nobody, changes no teams or seats and moves nobody. Use it for products that cover part of the unit.
- When only updating, people are matched to Echelon by name first. A full import still asks the GAL first, so namesakes still get a pick.
- Dates from GenAI are also read as 20260115, 01/15/2026 or 15 Jan 2026.

## v0.0.42 (2026-12-18)
- Roster import brings personnel info when the roster shows it: arrived on station (DAS), duty start, DEROS (or projected departure), date of rank, separation or retirement date (DOS), duty AFSC and duty title. The GenAI prompt asks for these and still leaves out phone numbers, addresses, birth dates, SSNs and other personal details.
- Importing again updates people already on Echelon. The preview shows "Update DEROS, Duty start..." per person (hover for old and new values), ticked by default; untick to leave someone as they are. A field the roster leaves blank is never cleared.
- Edit person shows and saves all of these fields.
- New Ech_Members columns: DutyStart, RankDate, SepDate, AFSC, DutyTitle. Run the list checker and press Add what's missing. Until then the import says which fields it skipped.

## v0.0.41 (2026-12-18)
- Leave cover: when someone who holds a supervisor (lead) seat puts in leave, TDY, deployment or any other all-day time away, their boss gets a task to name a temp for those dates, due the day before. No task when someone else already covers the seat then, and the same trip never makes two. Adding a Temp Fill or Acting for the seat on Status > Coverage closes the task.
- Ask AI (from the user menu): connect your own GenAI by address, model and key, kept only in this browser. A preview shows exactly what is sent (open task titles and dates you pick, never details, notes or records). The AI only answers; it cannot change anything.
- Back now on a TDY or deployment that started today removes the entry, so the person is on roll call right away.

## v0.0.40 (2026-12-17)
Fixes from a code review:
- New task: a seat picked and then hidden (switching to a team task or question) no longer routes every copy to that seat. A task given to a seat takes that seat's team.
- Seats: only the person covering a seat right now (Temp Fill, then Acting, then Primary) has its tasks on their queue, so two people never both own the same task.
- Finishing the last subtask closes every level above it, not just the parent. Opening a subtask again (or Undo) reopens the tasks above it that closed on their own. Progress counts go to any depth.
- Roll call: one rule for who counts, used by roll call, alerts and reports. Alerts leave out people and types the team left out, and an appointment covering roll call counts as out. Past days include people with saved records even if they have since left.
- Background refresh no longer redraws while you are typing or have unsaved changes; it waits and draws after. A settings check that caused needless redraws is fixed.
- Answers to questions are saved before the question is marked Done, so an answer is never lost. A timeline note that fails to save now says so.
- Each team task or question send gets its own ID (new BroadcastId column on Ech_Tasks), so two sends with the same title and due date stay separate.
- Calendar on phones: the arrows move one day in Day view. Linked calendar entries are read-only for everyone. The picture widget preview updates.
- Exports: CSV cells that start like a formula are written as text. The weekly report CSV and copy keep the CUI marking.
- Archive: after downloading, pick the saved file so Echelon checks it holds every record before Archive turns on.
- Who can open Echelon: lists whose permissions could not be read show as Could not check instead of passing. Taking access away reads the group again and says if it could not be confirmed.
- Update now replaces exactly the AppRegistry item that is running (newer loader), and will not guess when several copies hold the same version.
- Search no longer shows invite-only or hidden groups you cannot see.
- Roster import: a team is reused only by the same name under the same parent (or a single match in the chosen area). Best-guess GAL picks ask for confirmation before importing.
- A brief network or throttling error no longer turns off quick loading for the rest of the session.
- Personal information: Admin has an Official recall roster link, shown as a button on Recall. Profile details no longer suggest Phone, and recall notes say status or ETA only.

## v0.0.39 (2026-12-17)
- Admin > Updates: Update address. If your network blocks the Echelon site, admins can put the address the browser uses to reach it, for example through a web filter (https://safe.menlosecurity.com/https://zombeatz.github.io/Project-ECHELON/). Check for updates, Update now and the guide download all use it. Use the normal address puts it back.
- Feedback to Zomello: matches the final Zomello form API (0.7.9). Picks Other when the type has no matching option and fills required questions Echelon has no answer for.

## v0.0.38 (2026-12-17)
- Shop priorities: on Team > Tasks > Priorities, leads set a few standing aims for a team or the whole work center (like "Lower the ticket queue"), with an optional why, end date and linked tasks. Everyone in that team and teams under it sees them on My queue. Linked tasks and their subtasks move up and get a "For:" chip. The task ranking is now called Task order.
- Repeating calendar entries: every weekday, every day, every week (pick the days), every 2 weeks, monthly on the date, monthly on the same weekday (like the 2nd Tuesday) or yearly, with an optional end date. Opening one shows how it repeats, with Skip only this day. Add to my Outlook carries the repeat. Needs the new Repeat column on Ech_Absences (list checker, Add what's missing).
- Admins see the app like everyone else by default. Show admin tools in your menu brings back the Admin tab and the whole work center view (remembered on that computer).

## v0.0.37 (2026-12-17)
- A task you make for yourself no longer asks to be handed out, at any level. Only work someone gave you (or your seat) shows under To hand out, and each has Keep it to do it yourself.
- New tasks for someone else now record who gave them.
- Whoever handed out a task can open it to edit it, Take it back (it moves to their own queue, noted in the timeline) or Delete it (to the site recycle bin). Leads can also delete tasks of people under them, and anyone can delete tasks they made for themselves.
- Team > Tasks, By person: teams indent under the team above them, and people indent under their team's lead.

## v0.0.36 (2026-12-17)
- Accountability settings: Leave out people and Others who can take roll call are one clean list, last name A to Z, ticked people first, with a Find box.
- Roll call: Not here yet on a person's row sets when they arrive, and they are left off roll call until then (and show as inbound on Manpower). Import roster ticks Not here yet for people the roster marks projected or inbound, with their arrival date when it shows one.
- Roll call reasons now include Sick call and Deployed. Leads and admins set their own list in Team settings (for example add CTO or Mid shift).
- Times are 24-hour (military) everywhere: shown as 0730, typed as 0730, 730 or 07:30.
- TDY or deployed: on the Calendar or a roll call row, pick who, when they leave and the month they are back around. They show as away on the calendar and roll call until then. A week before, they and their leads see Due back soon on My queue with Back now, 2 more weeks and 1 more month.
- Team board: a picture no longer takes the whole screen. Pictures are capped in height and are not widened to the full row.

## v0.0.35 (2026-12-17)
- Team > Records: three things kept for the people under you. Only supervisors over a person and admins change them; people see their own on My log, read only.
- Accounts: one column per account type (each team picks its types in Team settings, for example NIPR, SIPR, Admin, BUEM). Set Active, Pending, Expired or Not needed and the date it ends or renews. Ending within 30 days, expired and pending are flagged.
- Feedback sessions: only the type (Initial, Midterm, Final, Objectives set) and the date. Someone more than 60 days past arrival with no initial feedback is flagged.
- Additional duties: duty, start date, expected end date, and whether the appointment letter is on file. Duties ending within 30 days are flagged.
- Full guide: an optional how-to guide for everyone, kept as its own AppRegistry item (Echelon-Guide). Admin > Full guide adds or updates it, Update now keeps it current, and Help shows Open the full guide when it is there.
- New lists Ech_Accounts, Ech_PerfFeedback and Ech_Duties (list checker).

## v0.0.34 (2026-12-17)
- Feedback tab: anyone sends a bug, feature idea or question from inside Echelon (new Ech_Feedback list). Only the sender and site admins see it. Admins see how many are new, mark each one (New, Seen, Planned, Done, Won't do) and reply, and the sender sees the reply.
- Zomello: when the feedback link in Admin is a Zomello link, admins get Send to Zomello. With a Zomello form link it sends new feedback straight onto the board as cards (when Zomello's form API is there and the network allows it); otherwise it copies them as a Zomello block to paste.
- Update now: Check for updates can install the new version. It saves the new app (and the list checker) into AppRegistry for everyone, and SharePoint keeps the old one in version history. Then the list checker opens and adds new lists and columns by itself.
- Accountability: Set up roll call for another team (top of the page), and Move roll call up to the team above (in Team settings), for when roll call was turned on at the wrong level. Moving it up keeps the settings and adds you as someone who can take it.
- Import roster: someone already on Echelon in another team is moved to the team the roster puts them in (untick Move here to leave them). When the GAL has two people with one name, the one in the unit most of the roster shares is picked as a Best guess you can change.
- Long dropdowns in forms (people, teams) have a Find box that narrows the list as you type.
- Org chart: a team far bigger than its sister teams gets its own row under them, so the small ones are not squeezed beside it.
- Admin: Who can open Echelon lists the Echelon admins (site owners). Test mode is only for site owners.
- Help: tips for supervisors.

## v0.0.33 (2026-12-17)
- Echelon now picks up what others saved on its own: every 2 minutes, and when you come back to the tab. It waits while a pop-up is open or anything on the page has been typed in or ticked, keeps your place on the page, and only redraws when something changed.
- Assigning a task lists you and the people directly under you. Tick Show everyone under me for the rest. The task window's Assign to person works the same way, and the box remembers your choice.
- Team board: a widget much taller than the one beside it gets the whole row, so small widgets are not stretched next to it.
- Admin: Feedback button. Set a link (https or mailto) and everyone sees Send feedback at the bottom of every page and in Help.
- Import roster: Your unit as it shows in GAL names (for example 52 CS). When the GAL has more than one person with a name, the one in your unit is picked. People search on + People also lists your unit first.
- Admin, Who can open Echelon: each problem has an Ignore button for ones that cannot be fixed from here (for example ones only IT can change). Ignored problems are not counted, are left out of Fix access, and are listed with Check these again.
- Needs the new Config column on Ech_Settings (list checker) for the feedback link, the GAL unit and ignored problems.

## v0.0.32 (2026-12-17)
- Team tasks, questions and checklists: after picking the team, pick who gets it. A box for each type of person on the team (Active duty, Guard/Reserve, Civilian, Contractor, Other) ticks them all on or off, and Choose people lists everyone to tick one by one, with All and None. The count shows how many it will reach. It will not send to nobody.
- A person's type comes from their GAL name: civilians (CIV) and contractors (CTR) are marked there, and anyone with a rank counts as Active duty. Change it on the person (Type) for Guard/Reserve or anyone the name gets wrong. Needs the new MemberType column on Ech_Members (list checker).
- Accountability settings: Don't account for (pick types, for example civilians), Leave out people (they stay on the team but are not on the roll call), and Sort the roll call by rank or last name.
- Accountability settings: Others who can take roll call here. Pick anyone, from any team, to take a team's roll call. They get the Accountability tab and can take it, but cannot change the team's settings.
- Linked calendars, in team settings: link an org box calendar (or any shared calendar) by an .ics address. Its appointments show on the calendar of the person each one is for, matched by attendee email or by a last name only one person on the team has, for that team and the teams under it. They also count in roll call. Echelon reads the link each time it loads (at most every 15 minutes) and writes nothing to SharePoint. Titles stay hidden (shown as Appointment) unless the team turns on Show titles. Check the links says how many appointments it found and who it matched.
- Echelon cannot read an org box straight from Exchange without an app IT approves. The link works with an .ics file saved in a library on this site (save over it to update), or a published calendar link if the network allows it.
- Demo: the top bar is calmer (gray, no auto-opening What changed panel), and the Before/After switch and side-by-side compare page are gone.

## v0.0.31 (2026-12-14)
- Groups: owners can make someone a moderator (and back to member) from the member list. Moderators let people in, remove posts and replies, and remove members, but cannot change settings or roles. Owners can also turn another owner back into a member when there is more than one owner.
- Groups have two new settings in Edit. Who can hand out group tasks: everyone in the group (as before) or owners and moderators; members can always add tasks for themselves. Who can add people: only owners (as before) or any member.
- Private groups already hide their posts, tasks and member list from people outside; only the number of members shows.
- Run the list checker after pasting this version: it adds two columns to Ech_Groups, TaskBy and AddBy. Until then groups work as before, and a changed setting says it needs the list checker. Admin lists the two columns as missing.

## v0.0.30 (2026-12-14)
- New: Recall and alerts, on Accountability > Recall. A lead starts a recall (everyone says Accounted for, En route or Can't make it, with an optional note such as an ETA) or an alert (everyone presses Got it) for a team and every team under it. It asks first, saying how many people it will reach.
- Everyone it covers sees a red bar at the top of every page of Echelon until they answer. After answering, the bar shrinks to what they said, and they can change it. Echelon checks for new recalls every minute while it is open, and as soon as the tab comes back into view.
- Leads see a live board: how many answered, a bar for each team under the recall, and every person with their answer, time and note. Chips filter to one answer or No answer. Leads can mark someone they reached by phone (it shows who marked them), copy a summary for email or chat, and end it. Leads above the team see a slim line with how many answered. Ended recalls stay under Earlier.
- It only reaches people who open Echelon. There is no email, Teams or phone push.
- Run the list checker after pasting this version: it adds two lists, Ech_Recalls and Ech_RecallReplies. Until then the Recall tab says so and nothing else changes.
- Demo: a recall exercise from three days ago is on the Recall board.

## v0.0.29 (2026-12-14)
- Admin has a new Updates card with a Check for updates button. It asks the public Echelon site which version is newest and lists everything that changed since the version pasted on this site, with a link to the setup page. It only runs when pressed, and no Echelon data is sent. If the network blocks the site, it says so.
- Status board: checklists and team tasks (like a CBT or a brief everyone must read) have a new By team view. It starts at the lowest team that holds everyone and shows each team's percent done and how many people are finished. Open a team to see the teams under it and each person as Done, In progress, Blocked or Not started.
- Team tasks have a Remind button for everyone not done. Each open copy gets a reminder note, which shows in New for you on that person's queue.

## v0.0.28 (2026-12-14)
- Roster import: every new person in the preview has a Skip box. When the GAL finds more than one match, "Which one?" also offers "None of these: type an email" and "Skip this person", so one unclear name no longer holds up the whole import. People not in the GAL can still have an email typed in.
- Overview: numbers that look like buttons now show what they count. In the Teams table, a team's Open, Overdue and Blocked counts open those tasks for that team. On Intents and big tasks, each team chip (like "Systems 2/5") opens that team's parts with each one's status, owner and latest update. The Red, Amber and Green chips on Watch items show only that color; press again to show all.
- Search: watch items in the results open their details.

## v0.0.27 (2026-12-14)
- Site owners are always admins and can always open Echelon, on the roster or not. Before, a site owner who was not on the roster was shut out with "You're not on the Echelon roster yet" as soon as anyone else was on it. That is how an admin lost access right after adding the first person.
- A site owner who is not on the roster sees a card on My queue with Add me to the roster (pick your team), or Not now. Their name comes from the GAL, as with everyone else.
- Someone setting up an empty roster who is not a site owner goes on the roster (as NCOIC) when they add the first person or import a roster, so they keep access.
- The "not on the roster" page now shows the classification banner.
- Echelon Users can now open only Echelon: its page, the app code and the Echelon lists. Typing the address of the home page or any other page is refused. Fix access (Admin > Who can open Echelon) and Set up access (list checker) take away the Read on the whole site that older versions gave, give the page, AppRegistry and every Ech_ list their own permissions with the group on them, then give each one again so SharePoint adds the hidden Limited Access people need to reach them.
- Who can open Echelon has a new row, Rest of the site, and lists others besides owners who can open every page (such as the site Members and Visitors groups). Echelon does not change those groups.
- Demo: the Code button in the top bar now says GitHub.

## v0.0.26 (2026-12-14)
- Who can open Echelon: when the Echelon Users group does not exist yet, the card says so at the top, counts it as one problem, and the button reads Set up access. It no longer blames the page or AppRegistry for something only the missing group causes.

## v0.0.25 (2026-12-14)
- Admin has a new card, Who can open Echelon. It checks everything a person on the roster needs: the Echelon Users group, reading the site, the page Echelon is on, the app code (AppRegistry), saving in every Echelon list, and whether each person on the roster is in the group. Fix access sorts out all of it at once.
- This catches what older versions left behind: lists added after the group was set up (people could open them but not save), AppRegistry locked before the group existed (Echelon would not load for them), a page with its own permissions, profile notes that were not private, and people added to the roster before Echelon gave access or by a lead who could not.
- When a site owner opens Echelon, anyone on the roster who still cannot get in is given access, with a message saying who. Setup and Admin show a count when the last check found problems.
- New switch on that card: Let leads give access. Leads who are not site owners can then give people access the moment they add them. Off by default, because anyone in the group could then add or remove people in it.
- People are looked up in the directory before they are added to the group, so it also works when someone's sign-in name is not their email.
- In the group but not on the roster: lists people who still have access after leaving, with a button to take it away (it asks first).
- List checker: lists it creates are open to Echelon Users right away. It also flags lists and AppRegistry the group cannot reach, and Set up Echelon Users access fixes them.
- No new lists or columns.

## v0.0.24 (2026-12-13)
- Phones: after you open a tab further along the top menu (like Accountability), the menu stays scrolled so you can see which tab you are on.
- Demo: the top task (Prep the work center for UEI) has a short saved-change history, so you can try History in its details.

## v0.0.23 (2026-12-13)
- Task details have History: every saved change, who made it and when, read from SharePoint's own version history. It also shows edits made straight in the list, outside Echelon.
- List checker (?app=Echelon-Lists) checks two more things. Version history: Turn on version history switches it on for every Echelon list and AppRegistry (keeps the last 50 changes of each item). App code: it lists anyone besides site owners who can change AppRegistry, and Lock AppRegistry leaves them read-only, because whoever can edit AppRegistry can change Echelon for everyone.
- New docs/GO-LIVE.md: a checklist for going live (access, a two-week pilot with one team, what only the real site can show, how to roll back). The README and setup page list the new list checker steps.
- No new lists or columns.

## v0.0.22 (2026-12-13)
- Search looks at everything you can see: tasks (open first, then done), people, groups, posts in your groups, watch items and your own calendar. Results are grouped, and the words that matched are highlighted.
- Phones: the top bar is one row (logo, search, New, your menu). The Team sub-tabs scroll on their own instead of pushing the page sideways, and the open one stays in view. The calendar opens on Day. Work to hand out stacks its buttons under the title.

## v0.0.21 (2026-12-13)
- Help: press ? (or open your round menu, then Help and shortcuts) for how each page works and what Echelon's words mean: Intent, RFI, Seat, Lane, Size, Focus, Goal, WAR, DEROS and more.
- Keyboard: / jumps to search. Pop-up windows take focus when they open, keep Tab inside, close with Esc, and hand focus back to what opened them. Arrow keys move through open menus. A focus ring shows where you are, and Skip to main content is the first Tab stop.
- Screen readers: windows are announced as dialogs with their title, and messages like Saved or Done are read out.
- Colors: text on buttons stays readable with every theme and accent. Light accents (green, pink, sky blue, amber) now get dark button text, and dark mode's blue is a little deeper.
- Wording: Size (points) everywhere, sentence case on the Status board and Coverage, and the change log on a task says Size instead of Effort.

## v0.0.20 (2026-12-13)
- My queue has a New for you list under Do this next: who gave you a task, commented on your work, sent kudos, or finished, started or got blocked on a task you handed out. Replies to your group posts and urgent notes show too; other group posts are counted per group.
- Got it clears the list. It shows what happened since your last visit (the last 3 days the first time) and stays the same if you refresh.
- A small blue dot marks tasks with news you have not opened yet, on My queue and the Team pages. Opening the task clears it.
- The My queue tab shows how many new things are waiting while you are on another page.
- Tests: split into 11 areas in `test/parts/`. `npm run test:part -- groups` runs one area alone from the state the full run left, in under a minute.

## v0.0.19 (2026-12-13)
- My queue: Do this next is now the first thing on the page, on phones too. Notices (roll call alerts, Focus, time away, tips) sit under it, and Focus is one line you can open.
- Queue rows show Done and the move arrows. Start, Hand out, Break down and Later are under More. Click a task's name for its details.
- Top bar is one row: New is a button, and your name, dark mode, full screen and refresh are in the round menu on the right. Full screen is hidden on phones.
- Work center and Admin share one Setup tab (for people who have both), like the Team tab.
- Task details open as a read view: what it is, Start, Done, It is blocked, your checklist, goals, the timeline and comments. Edit shows the full form.
- New task: starts assigned to you, not whoever sorts first. Seats, CC/NCOIC priority and Pin to Status Board are under More options. Plain labels and a line on what the points mean.
- Members' Team tab shows their team, their lead, and who is out this week (never why).
- The Team tab's People page is now called Board, which is what it is. The Beside the queue list is no longer in all capitals.
- Calendar: on a Saturday or Sunday the work week shows the coming week.
- Demo: a New / Before switch in the yellow bar, a What changed list, and a side-by-side page (compare.html).
- Code: the app source is now split into files in `src/`, joined into `echelon.html` by `npm run build`. Nothing changes in how it is pasted into SharePoint.

## v0.0.18 (2026-12-11)
- One Team tab for leads. Overview, Tasks (was Team tasks), People (was Team), Workload, Weekly report, Status board, Coverage and Manpower sit along its top. Members still get a plain Team tab.
- The banner and top bar stay at the top while you scroll, with a shadow once you are not at the top. The Echelon shield logo is in the top bar (drawn in code, no picture file).
- Goals and tasks:
  - A goal (or any widget) can follow several tasks. Progress is the average of them, and the goal lists each task with its status.
  - Tasks on your queue that count toward a goal (the task itself, or anything in the same effort) show a "Goal:" tag. Click it to jump to the goal.
  - Hover a task and its goal lights up. Hover a goal and the tasks behind it light up.
  - Goals on your queue say how many of your open tasks count toward them, and a task's details show what it counts toward.
  - Picking tasks for a widget is now a searchable checklist.
- Focus, reworked:
  - Any team can have its own focus, set by its leads or anyone above them. The work center focus (NCOIC or admin) still works.
  - You see the work center focus plus your team's and every team above it, each with who set it and until when.
  - The box says what it does (tasks in that lane move up in queues), with a Change focus button for anyone allowed to set one. Overview has Set a focus when none is on.
  - The editor explains focus, shows how many people will see it, and has End it now.
- The urgent bar on group posts no longer touches the text.
- Fixed: someone added in the evening could show as Inbound because their add date was read in UTC.
- Demo: a flight goal that follows three tasks from different efforts, and team focus for Cyber Readiness and Infrastructure.

## v0.0.17 (2026-12-11)
- Look studio (Customize on My queue), with new tabs:
  - Themes: ten full looks to start from (Paper notebook, Green terminal, Arcade night, Field camo, Ocean glass, Sunset, Blueprint, Candy shop, Carbon, Starfield).
  - Colors: page, cards, text, quiet text, borders, soft fills, top bar, top bar text, links and accent, from a color wheel or a hex code. Dark card colors switch tags and warnings to the dark palette on their own.
  - Background: up to six stacked layers. Solid, straight, circle and sweep gradients (up to 3 colors, angle, center), 14 patterns (dots, grid, stripes, lines, pinstripes, checkerboard, diamonds, zigzag, plaid, scales, rings, stars, carbon fiber, grain) with color, strength and size, and pictures (link or upload) that fill, stretch, fit, tile or center, with darken or lighten. Behind My queue or behind every page, and it can stay put when you scroll.
  - Cards and text: see-through, frosted glass, corner round, border width and color, six shadow styles. Body font and headings font from 28 Windows and Office fonts, or any installed font by name. Letter spacing and line height.
  - Your own CSS: for your screen only, up to 20,000 characters. No @import, scripts or outside links; https and uploaded pictures work. The classification banner always stays visible.
  - Share: your look as a theme code (ECH1:...) to send someone, and paste one to load theirs. Greeting and motto stay out of it.
- Demo: A1C Ashby, TSgt Tolliver and SSgt Prescott use studio looks (see them with "See it as").

## v0.0.16 (2026-12-11)
- Groups: reply to any post, announcements included (for example "On my way, I have jumper cables"). Replies show under the post; the queue panel shows how many.
- Groups: a post can be an open task. Tick "People can take it on", set how many people and by when. Members press Take it on and it becomes a group task they can track and finish; the post shows spots left and who took it, and Drop it opens the spot again. Open spots stay in the queue panel until filled or past due.
- New columns: Ech_GroupPosts.Slots and DueDate, Ech_Tasks.FromPostId (the list checker adds them).
- Demo: accomplishments now match the work (customer and impact follow from the task). Questions, sign-offs and read-and-acknowledge items are no longer on the weekly report. Car-trouble post has replies, volunteer posts have spots people took, and the Bldg 600 watch item has a comment trail.

## v0.0.15 (2026-12-11)
- Big lists: after the first load, Echelon asks SharePoint only for items changed since the last read and merges them in. A full read still runs on open, every 10 minutes, and with the refresh button. Tested with 60,000 updates, 46,000 roll call records and 12,000 tasks. Pages of 5000 follow SharePoint's next-page links.
- List checker: indexes Modified on the lists that grow (tasks, updates, roll call, checklist marks, calendar, group posts and members, profile notes). Past 5000 items SharePoint needs that index for the quick check; without it, that list just loads in full and Admin says so.
- Admin, Old records: keep the last 6, 12, 18 or 24 months. Download first, then archive: roll call records, history on long-closed tasks, old group posts and ended calendar entries go to the recycle bin, with monthly counts kept in the new Ech_Archive list. Tasks and kudos always stay.
- Overview and Status board follow "My level" / "Everyone below".
- Overview tiles open a list of what they count: tasks with owner, status, due date and the latest update (or what a blocked task is waiting on), people with their load, or vacant seats.
- Task timeline: comments anyone can add, and "Whole effort" merges the updates and comments of a task, its parent and every subtask, newest first, with which task each one is on.
- Watch items open with a comment trail. Severity changes and closing are logged to it (needs the new Ech_TaskUpdates.WatchId column).
- Widgets can link to a task; clicking the widget opens the task with its timeline.
- Team tab: "Beside the queue" lists what your people see next to their tasks. Leads set the order and can hide widgets from teams above, unless that team ticked "Teams below can't hide it".
- Faster views on big lists (updates and tasks are indexed once per load).

## v0.0.14 (2026-12-11)
- Manpower (Team status): headcount for the past 12 months and the next 12, stacked by team, from arrival dates, DEROS and departures. By-team table for now, 3, 6 and 12 months out, plus who is leaving, who left, who is inbound and who arrived.
- Inbound people (arrival date in the future) stay out of tasks, roll call and team lists until they arrive.
- Demo: a fuller day. Arrival dates and DEROS for everyone, five people who left and five inbound, roll call for all three work centers for 45 workdays (one Airman not here today, one roll call not taken yet), alert times at each level, projects for every team (fiber backbone, SAN migration, cyber inspection readiness, records cleanup, antenna lighting, UPS swap, sponsorship), boards for every work center and several teams, a holiday leave block, a long ALS class, an exercise TDY, appointments for everyone, a commander's call, watch items, kudos, and a personal look for a dozen people.

## v0.0.13 (2026-12-11)
- Accountability: only the leads of the team that takes a roll call can take it. People above see it read-only. The dropdown lists every roll call under you with today's status, plus "Every roll call" at a glance.
- Alert times: each lead sets when they want to hear about anyone still not accounted for. A lower level can only pick an earlier time than the level above. After the time passes, the lead sees who is missing on their queue, and Accountability gets a badge.
- Trends and forecast: pick any team under you (the whole flight for flight leadership). Higher levels get a by-team table with daily bars, and the two-week forecast is split by team with green, amber and red days.
- Calendar: leave, TDY, classes and other multi-day entries draw as one bar across the days, in both My team and Me week views.
- Members: arrival date and DEROS. People not yet arrived or past DEROS drop out of roll call and the forecast. New columns Ech_Members.ArrivalDate and DEROS (add them with the list checker).

## v0.0.12 (2026-12-11)
- Sent-out tasks and questions: "Copy Nudge" is gone. Each person still working on it shows where it sits in their queue. Their direct supervisor can move it to the top. Anyone higher in the chain asks that supervisor, who sees the request on their queue and agrees or says not now. Every step is in the task's history.
- Demo: "Attending the holiday party?" goes to the whole flight, the SOP sign-off goes to all of Team B, and a holiday safety brief goes to everyone.

## v0.0.11 (2026-12-11)
- Groups: announcement groups where only owners post (volunteer opportunities, the shirt's notes), and posts in any group, marked urgent when help is needed today. "Who can find it": everyone, only people in one of your teams, or invite only.
- Group tasks moved out of the main queue into the "Your groups" panel beside it, with urgent and recent posts and a Done button.
- Only people with someone under them (supervisors, team leads) can break a task into more tasks, change its points or reassign it. Everyone can keep a personal checklist of steps on their own tasks.
- Blocked tasks show what they are waiting on (queue, task window, chip tooltip). Saving a blocked task with no reason asks for one.
- Demo: Unit Control Center, Volunteer Opportunities, Emergency Help Bulletin, Rising 5, D&D Night, Flight Events, a team-only coffee fund and a hidden leadership group, with posts. Every blocked task has a reason.
- New list Ech_GroupPosts and new columns Ech_Groups.Posting and Reach (add them with the list checker).

## v0.0.10 (2026-12-11)
- Groups: clubs, councils, committees and short projects that cross teams. Public groups anyone can join; private groups anyone can find and ask to join, and an owner approves. Group tasks land on members' queues with the group name. Owners add and remove people, make other owners, and close the group. A badge on Groups shows waiting requests. New lists: Ech_Groups, Ech_GroupMembers; new column Ech_Tasks.GroupId (add them with the list checker).
- More lanes: Customer support, Facilities, Safety, Security, Personnel, Morale.
- Questions (RFIs) and sign-for-everyone tasks no longer show in the weekly recap, the "led" lines or My log.
- My log: "My Log & EPB Report Builder" is now "Accomplishments".
- Org chart: the workload dot sits in front of the name, and leader tags no longer stretch across the row.
- Demo: the banner says plainly that the public demo cannot hold CUI. Groups added to the demo.

## v0.0.9 (2026-12-11)
- Team board: "Add a widget" starts with ready-made examples (news, countdown, goal, award race, links, checklist, PT schedule, shout-outs), then blank widgets grouped into Share information and Track progress. Custom HTML is under Advanced.
- Widget editor: live preview beside the form, checklist items and links as rows (no more special syntax), Small / Medium / Large buttons, color swatches, a clear "Show on My queue" switch. Drag widgets to reorder while editing.
- Leaders start on "My level": their own team and the leads right under them, plus everything they handed out. "Everyone below" shows the whole area (Team tasks and Workload).
- Weekly recap: grouped by category, leadership lines grouped by task ("Led 3 people to complete..."), training kept apart and never counted as leading someone. "Copy for EPB" is gone; it now prompts for missing impacts instead.
- Suggested moves never include training or CBTs.

## v0.0.8 (2026-12-11)
- Demo: switch to "Not on the roster" to see what someone who is not on any team gets (they are kept out).

## v0.0.7 (2026-12-11)
- Demo: files load fresh for each version, and saved demo data is thrown out if it is missing anyone from the current sample, so old names cannot stick around.

## v0.0.6 (2026-12-11)
- NCOICs can edit their own work center: Work center tab shows only the teams they lead and everything under them. They can add people and teams, set leads, rename, move and delete teams inside their area. Only a site owner can move or delete the top of their area, import rosters or use the table editor.
- People show by their position name (Flight Commander, Flight Chief, NCOIC, Supervisor, Team lead). An officer at the top tier with no named seat shows as OIC.
- App admin (site owner) is shown separately from leadership ("App admin" in the header).
- Demo: SSgt Diaz, Knowledge Manager, is the app admin; SSgt Morgan is the Client Systems NCOIC without admin rights.
- Demo and test names all replaced with new made-up names.
- Phones: slim header (one-line banner, tabs scroll sideways), slim demo bar with a Switch person button, and nothing hidden at the bottom of the screen.

## v0.0.5 (2026-12-11)
- Usage numbers, stats email, Register this setup and Report a problem are hidden for now.

## v0.0.4 (2026-12-11)
- Weekly report (WAR): customer, what was done, impact and importance on any log entry or finished task. Team status has a Weekly report view with Copy for OneNote and Excel (CSV).
- Team lead seat that is not a supervisor (for example a SrA without ALS): hands out work, but their people's supervisor stays the next lead up.
- Admin: Rank check against the address book (promotions), Usage numbers, email stats to the developer, Register this setup.
- "Report a problem or idea" at the bottom of every page.
- New columns: Ech_Tasks OnWar, Customer, Importance; Ech_Members LastSeen (list checker, Add what's missing).
- Demo: a whole flight (Flight Commander and Chief, 3 work centers, 14 teams, 48 people), generic names, quick buttons to switch person.

## v0.0.3 (2026-12-11)
- Test mode is turned on from the Admin tab. The header only shows Exit test while it is on.
- Demo appointments land on work days.

## v0.0.2 (2026-12-11)
- First version on GitHub, with a demo anyone can try in the browser.
- My queue: two columns. Your tasks on the left; your calendar for the day and your team's pinned widgets on the right.
- Team board rebuilt as widgets: add from a gallery, resize, reorder, and one tap to show a widget on everyone's queue.
- Calendar rebuilt: Day, Work week and List views, a Me / My team switch, "Busy" entries, and Outlook import and export (.ics).
- Banner text stays readable on every banner style, in light and dark mode. Pictures get a dark wash.
- Cleaner look: the page background recedes, cards and buttons stand out.
- New columns on Ech_Absences: Source, ExtId (run Echelon-Lists, Add what's missing).
