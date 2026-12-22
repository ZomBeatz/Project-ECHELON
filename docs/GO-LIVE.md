# Go-live checklist

Use this to move Echelon from "pasted in" to "a team uses it every day". Tick each box in order. Nothing here needs Teams, Power Automate or outside hosting.

## 1. Before anyone else sees it (site owner, about 30 minutes)

- [ ] Put the newest Echelon in AppRegistry: the starter in the `Echelon` item and each piece in `Echelon-Part-1` and on (the [setup page](https://zombeatz.github.io/Project-ECHELON/setup.html#pieces) lists them), or press Update now in Admin. Refresh the page and check the version in Admin matches the top of [CHANGELOG.md](../CHANGELOG.md).
- [ ] Open the page with `?app=Echelon-Lists`:
  - [ ] Press **Add what's missing** until every list and column shows OK.
  - [ ] Press **Set up Echelon Users access**.
  - [ ] Press **Turn on version history**, so every change to every item can be traced and undone.
  - [ ] Check **Who can change the app code**. Only site owners should be able to edit AppRegistry. If it says anyone else can, press **Lock AppRegistry**.
  - [ ] Check that the site Members group is empty, or move those people into Echelon Users (Site settings > People and groups). Anyone in Members or Visitors can open every page; Echelon Users can open only Echelon.
- [ ] Decide on CUI: the banner says "CUI where marked". If your site is not approved for CUI, say so in the first message to the team and do not use the CUI box.
- [ ] Build the teams in **Work center** (or import a recall roster).
- [ ] In **Admin**, look at **Who can open Echelon**. Every row should be green. If not, press **Fix access**. It also fixes what older versions left behind (lists added later, people added before Echelon gave access).
- [ ] Set up who runs Echelon: **Admin > Echelon admins > Set up the Echelon Admins group**. After that only the people in that group see the Admin tab, even if they own the site or the Team. Add the other admins there.
- [ ] Decide whether leads may give access themselves (**Let leads give access**). If it stays off, people a lead adds can get in the next time a site owner opens Echelon.
- [ ] Open **Admin > Test mode** and look at Echelon as a team lead and as an Airman. Fix anything that looks wrong before the pilot.
- [ ] Try a recall with one team before you need it: **Accountability > Recall**, start one for a small team, answer it from another account, then end it. It only reaches people who open Echelon, so decide who calls the people who do not answer.

## 2. Pilot with one team (two weeks)

- [ ] Pick one team lead who wants it. Give them 10 minutes: My dashboard, New task, the Team tab, Calendar.
- [ ] Send the team the page link and one line: "Your tasks are here now. Press ? on the page for help."
- [ ] Day 1: the lead hands out real work through Echelon, not email.
- [ ] Day 3: ask the lead who has not opened it yet, and why.
- [ ] End of week 1: ask the team three questions: What do you use? What do you skip? What is confusing?
- [ ] End of week 2: decide to keep, change, or stop. Write down why.

## 3. Things only the real site can show

Check these on the DAF365 site during the pilot. They cannot be tested in the demo.

- [ ] The top bar stays at the top while scrolling inside the SharePoint page.
- [ ] Edge at 125% zoom: the top bar, the task window and the tables fit.
- [ ] A phone (Edge or the SharePoint app): My dashboard, a task's details, Calendar.
- [ ] Lists over 5,000 items: after a few months, Ech_TaskUpdates grows fastest. Admin > Old records moves old items to Ech_Archive.
- [ ] Load time: note how long the first load takes for a lead, so you can tell later if it gets slower.

## 4. Who can do what (summary)

| Who | Can | Cannot |
| --- | --- | --- |
| Site owners | Change the app code, Fix access, and change who is in Echelon Admins. They can always open Echelon, on the roster or not | The Admin tab, once the Echelon Admins group has someone in it (unless they are in it too) |
| Echelon Admins | The Admin tab and admin tools, test mode if they also own the site, adding or removing Echelon admins, and changing site settings (Ech_Settings) | |
| Echelon Users | Open the Echelon page and load the app; add, edit and delete items in the Ech_ lists except Ech_Settings, which they can only read | Open the home page or any other page of the site, change pages, AppRegistry (the app code), or site settings (Ech_Settings) |
| Site Members, Visitors and anyone else | Read the Ech_ lists, the app code and the Echelon page (Fix access leaves them Read there); whatever the site gives them elsewhere | Change anything Echelon runs on. Fix access and Set up access take those edit rights away |
| Leads (in Echelon) | Hand out work, see their teams, set focus and goals, roll call | Anything outside the teams they lead |

Echelon hides buttons people should not use, but SharePoint is what actually allows or blocks a change. Ech_Settings (who the admins are, where updates come from, site links) is locked to site owners and Echelon Admins by Fix access. Anyone in Echelon Users could still open another Ech_ list directly and edit an item there. Version history records who did it, and task details show every saved change under **History: every saved change**, including edits made straight in the list. For most teams that is enough. If it is not, keep the pilot small and review History when something looks off.

## 5. If SharePoint's script policy blocks the loader

Microsoft is adding a Content Security Policy to SharePoint Online. Once a tenant enforces it, script typed into the Modern Script Editor web part (like `loader.html`) does not run, and Echelon shows nothing. Scripts kept in the site itself still run. `loader.js` is the same loader as a file:

1. Upload `loader.js` (from the setup page downloads, or the repo) to a library on the Echelon site, for example Site Assets.
2. Echelon Users need to read that file. Fix access closes the rest of the site to them, so on the file (or the library) choose Manage access and give Echelon Users Read.
3. In the Script Editor web part, replace the loader with these two lines, using the file's own address:

```html
<div id="ech-mount" data-app="Echelon"></div>
<script src="/sites/YourSite/SiteAssets/loader.js"></script>
```

4. Publish, then open the page as someone in Echelon Users to check it loads. `?app=` works the same as before.

Test this on a copy of the page first. Ask your tenant admins whether the policy is enforced on your tenant; until it is, the pasted loader keeps working.

## 6. When something breaks

- Press F12, open Console, and copy any red lines. Send them with a screenshot of the page.
- To roll back, restore the previous version of each `Echelon-Part` item from its version history (or paste the previous pieces). Lists are only ever added to, so an older version still works with newer lists.
