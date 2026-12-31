# Echelon: notes for AI sessions

Echelon is a single-file task and team app for SharePoint Online. All data stays in SharePoint lists. It is pasted into an AppRegistry list item and started by `loader.html`.

## Where the code lives
Edit `src/`, never `echelon.html`. `node scripts/build-app.js` (or `npm run build`) joins `src/` into `echelon.html`, which is committed because people paste it into SharePoint. The JS files run inside one closure, in filename order.

| File | What is in it |
|---|---|
| `src/style.css` | All CSS, scoped under `#ech` |
| `src/01-core.js` | Constants (LANES, list names `L`), state `S`, date helpers, site settings (`orgCfg`), roles (`isLead`, `isNCOIC`, `areaOf`), rollups, workload, `spGet` and loading (`syncLists`, `loadAll`, `bgRefresh` every 2 minutes) |
| `src/02-queue.js` | Scoring, focus (`focusList`, `focusHtml`), `actionBtns`, `renderSearch`, `renderQueue` (description preview `descPv`), `renderNew` (+ New: what, who gets it as One person / Teams / Everyone, quick picks `ntPicks`, `ntTeamRows`, due shortcuts `dueQuick`; the send is `nt-save` in 14-events) |
| `src/03-status.js` | Status board, Overview (`drillHtml`), timelines (`taskTrail`), Workload, Coverage |
| `src/04-records-import.js` | Roster import of records: duties, accounts, feedback, training, other info (`impRec`, `recPlan`, `recApply`), several answers at once (`jsonBlocks`) |
| `src/04-workcenter.js` | GAL lookup, the Org chart (`renderOrg`, `renderChart`, + on a team `renderAddTo`, seat window, Table), roster import |
| `src/04-workplan.js` | Org chart changes: ops played onto copies (`orgView`, `planView`), what to write (`orgDiff`, `orgApply`), Undo for 24 hours (`undoPush`, `orgUndo`, restores from the recycle bin), Plan a change and proposals (`S.plan`, `planApply`, Ech_Shared `orgPlans`), merge and split, level above, the Structure outline (`treeHtml`), placing new people (`placeFor`). Every org chart change goes through `orgDo` |
| `src/05-admin-page.js` | Admin > Settings page: sections (`ADM_SECS`), Find a setting (`ADM_KW`, `admPaint`), what needs a look (`admHealth`), Check one person (`admWho`), usage, roster check, Recent changes (`admLogged`, `admLog`). A new Admin card needs an id and goes in a section in `renderAdmin` |
| `src/05-data.js` | Admin > Backup and data: Restore from a backup into empty lists, keeping every item's Id (`rsRead`, `rsPlan`, `rsGo`, `renderRestore`), and Remove Echelon with a 72-hour wait (`rmPlan`, `rmCard`, `rmBar`, `rmGo`) |
| `src/05-admin.js` | The Admin cards, rank check, archive (`archPlan`), who can open Echelon (`accCheck`, `accFix`, `accAuto`) |
| `src/06-log-modals.js` | My log (hidden items: `logHidden`, `logHideSet` in 09-personal, Prefs.logHide), `renderModal` dispatch, task modal |
| `src/06-stmts.js` | Write performance statements on My log: the prompt for the person's own AI from what My log shows (`psAll`, `psPrompt`, EPB Major Performance Areas `PS_MPA` or award categories `PS_AWARD`), the window (`renderStmts`, `wireStmts`) |
| `src/07-team.js` | Chain of command, delegation, Opened notes (`markOpened`, `seenChip`), Tasks page (`renderDelegate`), priorities, team board, widgets (`widgetHtml`), goals (`goalsFor`) |
| `src/08-look.js` | Profiles, personal look and the look studio (`applyPrefs`, `studioTab`) |
| `src/09-personal.js` | Own order, snooze, kudos, team settings, weekly recap, tips, weekly report (WAR), `statusSubs` |
| `src/10-calendar.js` | Calendar (Ech_Absences), one new entry for several people (`evAlso`, leave rule check for all of them `lvOkMany`) |
| `src/10-comp.js` | Comp days (Ech_CompDays): earned days, Comp day calendar entries as days used, the balance (`cpCalc`), the Calendar card (`cpCard`), the window (`renderComp`) and the check before saving (`cpOk`) |
| `src/11-acct.js` | Accountability, Manpower, moving people |
| `src/11-decs.js` | Team > Records > Decorations (Ech_Decorations): awards and decorations (`decsOf`), people leaving with none started (`decOpp`), the tab and quick guide (`decTab`), the window (`renderDecModal`), work it is based on (`decWork`, TaskIds) |
| `src/11-records.js` | Team > Records: accounts (`accOf`, `accTypes`), feedback session dates (`perfOf`) and the formal feedback rules (`perfDue`, `perfNext`, close-out dates `scodSet`, the report `perfReport`, `perfPrint`), additional duties (`dutiesOf`), `myRecordsCard` on My log |
| `src/11-teamupd.js` | Update from a roster: a lead's GenAI prompt for their own people (`tuPrompt`), the preview of changes (`tuPlan`), saving with fresh reads (`tuSave`) and Undo for 24 hours (`tuUndo`) |
| `src/11-recall.js` | Recall and alerts (Ech_Recalls, Ech_RecallReplies): the red bar (`rcBar`), the board, starting one, `rcPoll` (every minute and when the tab comes back) |
| `src/12-groups.js` | Groups, posts, replies, Take it on |
| `src/12-aiedit.js` | Ask AI changes: the AI's suggested changes (`aiSplit`, `aiPlan`) checked against what the person may change, the list to tick (`aiPlanHtml`), saving with Undo (`aiSavePlan`), and live recalls in the summary (`aiRecallText`) |
| `src/12-aitasks.js` | Tasks from email and To Do, a test feature only admins see: the prompt for the work AI that reads Microsoft 365 (`atPrompt`, with what is already in Echelon from `atKnown`), reading its answer (`atItems`), matching it against tasks (`atMatch`, `atPlan`), saving as your own tasks with Undo (`atSave`, `atUndo`), the window (`renderAiTasks`) and the Admin card (`atAdmCard`) |
| `src/12-checkin.js` | Workload check-in, a test feature an admin turns on (Ech_CheckIns): the weekly Good, Busy or Too much card (`ckCard`), what Echelon counts (`ckPlate`), each person's usual week (`ckUsual`), the lead's view (`ckLeadCard`, `ckLeadLine`) and the Admin switch (`ckAdmCard`) |
| `src/12-feedback.js` | Feedback tab (Ech_Feedback): send, admins read, mark and reply (`renderFeedback`, `fbNew`) |
| `src/12-news.js` | New for you list on My queue (`newsItems`, `newsCard`), unread dots (`unreadDot`, `newsRead`) |
| `src/13-guide.js` | The full guide (`GUIDE`: every article, who sees it, where it opens), Help > Full guide (`guideModal`) and what search finds (`guideHits`). `scripts/build-guide.js` builds tools/echelon-guide.html from it |
| `src/13-help.js` | Help window (`helpModal`, glossary), keyboard and screen reader support (`a11yBefore`/`a11yAfter`, menu arrows, `/` and `?`, `announce`) |
| `src/13-shell.js` | `navFor`, `render` (top bar), `logUpdate`, write helpers |
| `src/14-events.js` | `wireEvents` (all click handlers) and boot |

Other files: `starter.html` and `scripts/split-app.js` (SharePoint holds about 1 MB in one item, so the `Echelon` item holds the starter and the app goes in `Echelon-Part-1` and on; the build and the site split `echelon.html`, the tests load it that way, and Update now saves every piece), `loader.js` (built from `loader.html` by the build; never edit it), `.github/workflows/test.yml` (runs the full suite on every pull request), `tools/echelon-lists.html` (list checker; its SCHEMA must match `demo/seed.js`), `demo/seed.js` (demo data, no real names), `test/mock.js` (fake SharePoint), `test/run.js` (test runner and helpers), `test/parts/` (the tests, by area), `site/` (GitHub Pages demo).

## Test and ship
- Test: `CHROME=/usr/bin/chromium npm test 2>&1 | grep -E "FAIL|ALL PASSED|rror"`. It builds first and must end with ALL PASSED. It takes about 5 minutes.
- Tests live in `test/parts/NN-area.js` (shared helpers in `test/run.js`). While working on one area, run just that part: `CHROME=/usr/bin/chromium npm run test:part -- groups`. It starts from the state saved by the last full run (in `test/out/`), so run the full suite once first and again before pushing. New tests go at the end of the matching part, or in a new part at the end.
- Every pushed change bumps the last version number in three places: `ECH_VERSION` in `src/01-core.js`, `package.json`, and a new entry at the top of `CHANGELOG.md`.
- Build the demo with `node scripts/build-site.js`.
- Before every commit, run `git status`. Nothing from `private/`, `archive/` or `HANDOFF*.md` may be staged.
- Commit, then push to main. GitHub Actions deploys https://zombeatz.github.io/Project-ECHELON/. Check that the live `app/echelon.html` shows the new `ECH_VERSION`.
- The owner wants the demo pushed after each chunk of work.

## Rules
- No em dashes anywhere: UI, docs or replies. No AI-looking emojis in the UI.
- Ech_Settings is admin-only (Fix access gives Echelon Users Read). Anything a non-admin saves for the whole work center goes in Ech_Shared (`saveShared`), and nothing that decides admins or where code comes from is ever read from it.
- Never rename SharePoint lists or columns. Adding them is fine; also add them to the list checker SCHEMA and to `demo/seed.js`.
- No real names or unit details in demo data or anything public.
- `private/` (the owner's stats app) never goes to GitHub.
- The classification banner must always stay visible.
- Saving tokens: search with `grep -n ... | cut -c1-200`. Avoid reading whole files and avoid screenshots unless the work is visual. `HANDOFF.md` is long local history, so read it only when needed.
