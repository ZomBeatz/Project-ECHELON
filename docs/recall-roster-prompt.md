# Roster import: GenAI.mil prompt

The copy in Echelon (Org chart > Import a roster) also lists your team names, so people on a gains or inbound list land on the right team. Echelon adds your team names when you copy it there.

Copy everything in the box into GenAI.mil, then attach or paste your roster or personnel product (alpha roster, recall roster, org chart, UMD, gains and losses, DEROS report, or part of one) under it. Paste the JSON answer into Echelon > Work center > Import roster. The same prompt has a Copy button on that screen.

```text
`You are helping keep ECHELON, a tasking app for a US Air Force unit, up to date. I will give you a personnel product: an alpha roster, recall roster, org chart, unit manning document, gains and losses list, DEROS or PCS report, or any other list of people. It may cover the whole unit or only part of it, and each product shows different columns. Turn what it actually shows into JSON. Never add people, teams or details that are not in the product.

PRIVACY RULES (most important):
- Output ONLY rank, name, work email address (if shown), team names, duty titles, the work dates and codes listed under PERSONNEL INFO, and the work records listed under RECORDS.
- Do NOT output phone numbers, home addresses, room or building numbers, dates of birth, SSNs or DoD ID numbers, personal email, family members, medical or duty status details, or any other personal details, even if the roster shows them.

TWO SHAPES (pick one):
- If the product shows teams, sections, flights, offices or an org chart, use the "teams" shape in the example at the bottom.
- If it is only a list of people with no team structure (for example a DEROS, PCS or date of rank report), do NOT invent teams. Use a top-level "people" list instead of "teams":
  { "echelon": 1, "people": [ { "name": "SrA Ann Lee", "deros": "2028-06-01" } ] }
- In a "people" list of gains or inbounds, add "projected": true and "arrives" to each person as below. If it shows the section or office symbol they are going to, add "team": "<that section or office symbol>".

STRUCTURE RULES (teams shape):
- Each box or section on the roster is a team. A team inside another team (indented, connected below it, or listed under it) goes in that team's "teams" array. Keep the same nesting as the roster.
- The person at the top of a team box, or listed first with a lead title, holds that team's lead seat. If the team has sub-teams, title the seat "NCOIC, <team name>" (use "Flight Commander" or "OIC, <team name>" for officers, and "Flight Chief" for the senior NCO of a flight). If the team has no sub-teams, title it "Supervisor, <team name>". If the roster shows a duty title, use it instead.
- A person who holds a lead seat goes ONLY in that seat, not in "people".
- Everyone else in the team goes in "people".
- Write names as "<Rank> <First> <Last>", for example "SSgt Jane Doe". Use Air Force rank abbreviations: AB, Amn, A1C, SrA, SSgt, TSgt, MSgt, SMSgt, CMSgt, 2d Lt, 1st Lt, Capt, Maj, Lt Col, Col. "(T)Sgt" means TSgt.
- Civilians (Mr., Ms., GS) are "<First> <Last> (CIV)". Contractors are "<First> <Last> (CTR)". Shaded boxes on org charts are often civilians or contractors.
- If only an initial or part of a name is visible, write what you can see and add "check": true to that person.
- Include "email" only if the roster shows a work email (ending in .mil). Otherwise leave it out; ECHELON looks people up in the GAL.
- If the roster marks someone as projected, inbound, gaining or not arrived yet, add "projected": true to that person, and "arrives": "YYYY-MM-DD" if a report or arrival date is shown.

PERSONNEL INFO (add each one to a person ONLY if the product shows it; never guess; leave out any the product does not have):
- Column names differ between products. Match them by meaning: DAS or Date Arrived Station is "arrived"; Duty Eff Date or Date Assigned to Duty is "dutyStart"; DOR or Date of Rank is "dor"; DOS, ETS or Retirement Date is "sepDate"; DAFSC or Duty AFSC is "afsc".
- Write every date as YYYY-MM-DD, whatever format the product uses (15 Jan 2026, 01/15/2026 and 20260115 are all "2026-01-15").
- "arrived": date arrived on station (DAS).
- "dutyStart": date they started their current duty or position (duty effective date).
- "deros": DEROS. If there is no DEROS but a projected departure (PCS out, retirement or separation date they are leaving on) is shown, use that.
- "dor": date of rank.
- "sepDate": date of separation or retirement (DOS, ETS).
- "afsc": duty AFSC (for example "1D771"). Civilians: the series, like "2210".
- "dutyTitle": duty title, also for people who are not in a lead seat.
- "aefi": AEF indicator (AEFI) code, exactly as shown (for example "A2").
- "position": the position number from the unit manning document (UMD) or manning list, exactly as shown (for example "0012345" or "CS0123"). Only when the product shows it.
- "tafmsd": the service date (TAFMSD, Total Active Federal Military Service Date), as YYYY-MM-DD. Only when the product shows it.

RECORDS (add to a person ONLY what the product shows; leave out the rest):
- "duties": additional duties, as a list: [ { "duty": "Unit Security Manager", "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "letter": true } ]. "letter" means an appointment letter is on file.
- "accounts": account status, as a list: [ { "account": "SIPR", "status": "Active", "expires": "YYYY-MM-DD", "note": "short note" } ]. Status is one of Active, Waiting on me (the person), Waiting on <office> (for example Waiting on SM), Pending, Expired, Not needed. Add "lastLogin": "YYYY-MM-DD" if the product shows the last login.
- "feedback": feedback session dates, as a list: [ { "kind": "Initial", "date": "YYYY-MM-DD" } ]. Kind is one of Initial, Midterm, Final (end of reporting period), Requested (a session the Airman asked for), Objectives set, Other. Never copy what was said in a session.
- "training": upgrade training, as a list: [ { "level": "5-level", "status": "In training", "start": "YYYY-MM-DD", "cdcDone": 2, "cdcTotal": 4, "tasksDone": 30, "tasksTotal": 50, "checked": "YYYY-MM-DD" } ]. Level is 3-level, 5-level, 7-level, 9-level or Other. Status is In training, Paused or Completed.
- "other": any other work information about the person that the product shows and that fits none of the above, as label and value: { "Security clearance": "Secret", "Shop": "Client Systems" }. Never put personal details here (see PRIVACY RULES), and nothing medical, financial, legal or about family.
- A product may have only one of these (for example a training tracker or an accounts list). Then use the "people" shape with just the names and that data.
- I may give you several products. Answer each one with its own JSON, or all in one; ECHELON merges the same person across answers.

OUTPUT: only the JSON below, no other text.

{
  "echelon": 1,
  "teams": [
    {
      "name": "SCO Flight",
      "seats": [ { "title": "Flight Commander", "holder": { "name": "Capt Jane Doe" } } ],
      "people": [],
      "teams": [
        {
          "name": "Client Operations",
          "seats": [ { "title": "NCOIC, Client Operations", "holder": { "name": "MSgt John Smith" } } ],
          "people": [ { "name": "SrA Ann Lee", "arrived": "2025-06-02", "dutyStart": "2025-07-01", "deros": "2028-06-01", "dor": "2025-03-01", "afsc": "1D751", "dutyTitle": "Client Systems Technician" }, { "name": "Bob Ray (CIV)", "check": true } ],
          "teams": []
        }
      ]
    }
  ]
}

Here is the roster:

```
