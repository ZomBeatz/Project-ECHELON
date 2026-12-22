# Echelon

A tasking board for a work center that runs inside a SharePoint Online page. No server, no outside hosting, nothing to install: the app is one HTML file, and all data lives in SharePoint lists on your own site.

**Try the demo:** https://zombeatz.github.io/Project-ECHELON/ (sample data, kept only in your browser; use "View as" to see it as a lead or an Airman)

The demo is a public website with made-up data. It cannot hold CUI: never type CUI, PII or real unit information into it. The real app runs inside your own SharePoint site.

## What it does

- **My dashboard**: the one task to do next, then the rest in order. **New for you** lists what others did to your work since your last visit, and a dot marks tasks you have not opened since. Beside it, your calendar for the day and what your leads pinned for your team.
- **Team tab** (leads): Overview, Tasks, Workload, People (Records, Manpower, Coverage), Board and WAR. **Tasks**: work that came down to you and still needs handing out, plus who has what, by person or by task. Hand a task to one person, to every team lead, or split it into steps; progress rolls back up.
- **Board** (Team > Board): widgets a lead keeps current: news, goals, checklists, countdowns, links, rewards.
- **Calendar**: leave, appointments, TDY, quarters. Day, work week and list views, for you or your whole team. Outlook import and export with .ics files.
- **Weekly report (WAR)**: customer, what was done, impact and importance, tracked as work gets done. Leads pick a week and copy it straight into OneNote or Excel.
- **Accountability, weekly recap, kudos, My log** (finished work ready for EPB bullets), personal look (colors, fonts, banner), calm view.
- **Search** across tasks, people, groups, posts and your calendar (press /). **Help** (press ?) explains each page and Echelon's words. Works with a keyboard and screen readers, and on phones.
- **History** on every task: each saved change, who made it and when, from SharePoint's own version history.

## Set it up on SharePoint (about 20 minutes)

You need to be a site owner, and your tenant needs the Modern Script Editor web part. The full guide with copy buttons is at https://zombeatz.github.io/Project-ECHELON/setup.html

1. Make a list named `AppRegistry` with a **Multiple lines of text, Plain text** column named `Payload`.
2. Add the items. SharePoint holds only about 1 MB in one item and Echelon is bigger, so it comes in pieces: Title `Echelon` with all of [`starter.html`](starter.html) in Payload, then `Echelon-Part-1`, `Echelon-Part-2` and so on with one piece each (the pieces are on the [setup page](https://zombeatz.github.io/Project-ECHELON/setup.html#pieces)), and Title `Echelon-Lists` with all of [`tools/echelon-lists.html`](tools/echelon-lists.html).
3. Make a page, add the Modern Script Editor web part, paste [`loader.html`](loader.html) into it, publish.
4. Open the page with `?app=Echelon-Lists` and press **Add what's missing** (creates the lists), then **Set up Echelon Users access**, **Turn on version history**, and **Lock AppRegistry** if it says anyone besides site owners can change the app code.
5. Open the page normally, build your teams in **Work center**, add people, and in **Admin** check **Who can open Echelon** and press **Fix access** if it shows anything red.

Before a team starts using it, go through [docs/GO-LIVE.md](docs/GO-LIVE.md): access, a two-week pilot, and what only the real site can show.

Updating later: Admin, Updates, **Update now** saves every piece for you. By hand: paste each piece into its `Echelon-Part` item and refresh; if a piece is missing or not pasted whole, Echelon says which, and site owners get a button that downloads and saves the pieces. Lists and columns are only ever added, never renamed, so older versions keep working.

## Contact

Questions, bugs or a new setup: info@zombeatzmedia.com.

## Versions

The last number goes up with every change (v0.0.2, v0.0.3 ... v0.0.10). See [CHANGELOG.md](CHANGELOG.md). The running version shows in the Admin tab.

## Working on it

```bash
npm install
npm run demo          # fake SharePoint at http://localhost:4173
CHROME=/usr/bin/chromium npm test                     # every test, about 3 minutes
CHROME=/usr/bin/chromium npm run test:part -- groups  # one area (test/parts/), from the last full run
npm run build:site    # builds the GitHub Pages demo into _site/
```

| File | What it is |
| --- | --- |
| `src/` | The app source, joined into `echelon.html` by `npm run build` |
| `echelon.html` | The built app (style, markup and script in one file), split into pieces for SharePoint by `scripts/split-app.js` |
| `starter.html` | Goes in the `Echelon` item: reads the `Echelon-Part` items, checks they belong together, and starts Echelon |
| `loader.html` | Goes in the Script Editor web part once; loads apps from AppRegistry |
| `tools/echelon-lists.html` | Creates missing lists and columns, sets up access |
| `demo/`, `site/` | Local demo server and the browser-only GitHub Pages demo |
| `test/` | Playwright tests against a fake SharePoint API, one file per area in `test/parts/` |
| `docs/GO-LIVE.md` | Checklist for going live with a team |
