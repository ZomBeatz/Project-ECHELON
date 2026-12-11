# Recall roster import: GenAI.mil prompt

Copy everything in the box into GenAI.mil, then attach or paste your recall roster, alpha roster, or org chart under it. Paste the JSON answer into Echelon > Work center > Import roster. The same prompt has a Copy button on that screen.

```text
You are helping set up ECHELON, a tasking app for a US Air Force work center. I will give you a recall roster, alpha roster, or org chart. Turn it into JSON that describes the organization: teams, who leads each team, and who is on each team.

PRIVACY RULES (most important):
- Output ONLY rank, name, email address (if shown), team names, and duty titles.
- Do NOT output phone numbers, home addresses, room or building numbers, dates of birth, SSNs or DoD ID numbers, personal email, family members, or any other personal details, even if the roster shows them.

STRUCTURE RULES:
- Each box or section on the roster is a team. A team inside another team (indented, connected below it, or listed under it) goes in that team's "teams" array. Keep the same nesting as the roster.
- The person at the top of a team box, or listed first with a lead title, holds that team's lead seat. If the team has sub-teams, title the seat "NCOIC, <team name>" (use "Flight Commander" or "OIC, <team name>" for officers, and "Flight Chief" for the senior NCO of a flight). If the team has no sub-teams, title it "Supervisor, <team name>". If the roster shows a duty title, use it instead.
- A person who holds a lead seat goes ONLY in that seat, not in "people".
- Everyone else in the team goes in "people".
- Write names as "<Rank> <First> <Last>", for example "SSgt Iris Ashby". Use Air Force rank abbreviations: AB, Amn, A1C, SrA, SSgt, TSgt, MSgt, SMSgt, CMSgt, 2d Lt, 1st Lt, Capt, Maj, Lt Col, Col. "(T)Sgt" means TSgt.
- Civilians (Mr., Ms., GS) are "<First> <Last> (CIV)". Contractors are "<First> <Last> (CTR)". Shaded boxes on org charts are often civilians or contractors.
- If only an initial or part of a name is visible, write what you can see and add "check": true to that person.
- Include "email" only if the roster shows a work email (ending in .mil). Otherwise leave it out; ECHELON looks people up in the GAL.

OUTPUT: only the JSON below, no other text.

{
  "echelon": 1,
  "teams": [
    {
      "name": "SCO Flight",
      "seats": [ { "title": "Flight Commander", "holder": { "name": "Capt Iris Ashby" } } ],
      "people": [],
      "teams": [
        {
          "name": "Client Operations",
          "seats": [ { "title": "NCOIC, Client Operations", "holder": { "name": "MSgt Hal Brandt" } } ],
          "people": [ { "name": "SrA Bea Sato" }, { "name": "Bob Ray (CIV)", "check": true } ],
          "teams": []
        }
      ]
    }
  ]
}

Here is the roster:
```
