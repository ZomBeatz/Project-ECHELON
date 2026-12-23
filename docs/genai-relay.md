# Ask AI through GenAI.mil: setting up the unit relay

GenAI.mil's API (https://api.genai.mil/v1) refuses calls made from a web page, so Echelon cannot call it from SharePoint directly. With the relay on, Ask AI saves each question in the `Ech_AIRequests` list, and a Power Automate flow that you own sends it to GenAI.mil and writes the answer back. The GenAI.mil key lives in the flow (or in a file in your OneDrive that only the flow reads). It is never in a browser, a SharePoint list or Echelon's code.

GenAI.mil is approved for IL5, CUI and PII. It is not approved for PHI. Echelon still leaves CUI tasks out of a question unless the person ticks CUI tasks.

## Before you start

1. **Power Platform admins.** Ask whether the HTTP action is allowed in your Power Automate environment, and whether HTTP sits in the same data group as SharePoint (and OneDrive, if you keep the key there). A data policy that puts them in different groups blocks the whole flow.
2. **License.** The HTTP action is a premium connector, so the flow owner needs a Power Automate Premium license (or the flow needs a per-flow license).
3. **ISSM.** Brief them on the new data flow: SharePoint (DAF365) to GenAI.mil, IL5 to IL5, CUI and PII, no PHI.
4. **GenAI.mil key.** Ask GenAI.mil support whether a team key can serve a unit app. A personal key accepted under one person's user agreement may not be meant to answer for a whole unit.
5. **Network.** One thing nobody has confirmed yet is whether Power Automate's cloud can reach api.genai.mil. The first test question tells you. If every run fails to connect, GenAI.mil may only answer from base networks, and the relay would need to run on base instead.

## 1. Make the list

Open the list checker (Admin > Open the list checker) and press **Add what's missing**. It makes `Ech_AIRequests` with these columns, gives the Echelon Users group Contribute, and sets the list so each person only reads and edits the items they wrote. Site owners (and the flow) see all of them.

| Column | Type | Filled by |
| --- | --- | --- |
| Title | Text | Echelon ("Ask AI: name") |
| Kind | Text | Echelon ("Ask") |
| Prompt | Multi-line | Echelon: the messages to send, as JSON |
| Status | Text | Echelon (Waiting), then the flow (Done, Limited or Error) |
| AskedById, AskedByName, AskedAt | Number, Text, Text | Echelon |
| HasCUI | Yes/No | Echelon: the person ticked CUI tasks |
| Answer | Multi-line | Flow |
| Model, CreditsUsed, CreditsLeft, RequestId, Error, KeyWarning, AnsweredAt | Text, Number, Number, Text, Multi-line, Text, Text | Flow |

## 2. Decide where the key lives

**Option A: a file in your OneDrive (recommended).**
Save the key as the only line of a text file in your own OneDrive, for example `/Apps/Echelon/genai-key.txt`. The flow reads it at run time, so getting a new key means replacing the file, not editing the flow.

- Never share the file. Check Manage access on it after you save it.
- It has to be in the OneDrive of the account whose connection the flow uses (the flow owner).
- If the file is moved or renamed, every question fails with "The flow could not read the GenAI.mil key" until you fix the path.
- When you PCS, separate or retire, your OneDrive is removed some weeks after your account. Before you go, a co-owner switches the flow's OneDrive connection to their own account and puts the key file in their own OneDrive at the same path.
- If your admins block the OneDrive connector in this flow, use option B.

**Option B: in the flow.** Add a Compose action named `Key` and paste the key into it. To change the key, edit the flow. If your tenant has Azure Key Vault, a secret environment variable that points at Key Vault is better still.

Whichever you pick, turn on **Secure inputs** and **Secure outputs** in the Settings of every action that holds the key, the prompt or the answer. Run history then hides them.

## 3. Build the answer flow

New > Automated cloud flow. Name it "Echelon Ask AI relay".

1. **Trigger:** SharePoint, *When an item is created*. Site address: your Echelon site. List name: `Ech_AIRequests`.
2. **Get items** (SharePoint), same site and list, named `Recent`. Filter query:
   ```
   Author/EMail eq '@{triggerOutputs()?['body/Author/Email']}' and Created ge '@{addDays(utcNow(), -1)}'
   ```
   Created By (Author) is set by SharePoint, so nobody can dodge the cap by changing a column.
3. **Condition:** `length(outputs('Recent')?['body/value'])` is greater than `20` (or the number in Admin > Ask AI through GenAI.mil). If yes: *Update item* (Id = the trigger's ID) with Status `Limited`, Error `You have asked the most questions allowed for 24 hours. Try again later.`, AnsweredAt `utcNow()`, then *Terminate* (Succeeded). Put the rest in the No branch.
4. **Get the key.**
   - Option A: OneDrive for Business, *Get file content using path*, File path `/Apps/Echelon/genai-key.txt`. Then a Compose named `Key`:
     ```
     trim(if(contains(string(body('Get_file_content_using_path')), '$content'), base64ToString(body('Get_file_content_using_path')?['$content']), string(body('Get_file_content_using_path'))))
     ```
   - Option B: the Compose named `Key` holding the key.
   - Secure inputs and secure outputs on both actions.
5. **HTTP**, named `GenAI`:
   - Method: POST
   - URI: `https://api.genai.mil/v1/chat/completions`
   - Headers: `Content-Type` = `application/json`, `Authorization` = `Bearer @{outputs('Key')}`
   - Body:
     ```
     {
       "model": "gemini-3.1-flash-lite-withtools",
       "messages": @{json(triggerOutputs()?['body/Prompt'])},
       "max_tokens": @{if(equals(triggerOutputs()?['body/Kind'], 'Roster'), 8000, 800)}
     }
     ```
   - Ask AI questions get 800 output tokens. Roster files (a test feature, below) get 8000, since the answer lists every change.
   - Ask AI can suggest changes (v0.0.68): the answer may end with a short JSON list of changes. The flow does nothing different; it passes the answer back as text. Echelon reads the list and shows it to the person, and only their own Save writes to the lists, under their own name. If long change lists get cut off, raise 800 to 1500.
   - Settings: Secure inputs and Secure outputs on. Retry policy: Default (it waits and retries on 429 and server errors).
   - Use a model whose name ends in `-withtools`. The free assist-lane models (such as `gemini-3.8-flash`) drop the system message, which is where Echelon puts the summary, so their answers would ignore it. `gemini-3.8-flash-withtools` gives better answers at 1x input and 2x output credits.
6. **Switch** on `outputs('GenAI')?['statusCode']`. Open its *Configure run after* and tick *is successful*, *has failed*, *is skipped* and *has timed out*, so a failure still reaches the item.
   - **Case 200:** *Update item*, Id = the trigger's ID, secure inputs on:
     - Status: `Done`
     - Answer: `body('GenAI')?['choices']?[0]?['message']?['content']`
     - Model: `body('GenAI')?['model']`
     - CreditsUsed: `float(coalesce(outputs('GenAI')?['headers']?['X-RateLimit-Credits-Used'], '0'))`
     - CreditsLeft: `float(coalesce(outputs('GenAI')?['headers']?['X-RateLimit-Remaining-Credits-Day'], '0'))`
     - RequestId: `outputs('GenAI')?['headers']?['x-request-id']`
     - KeyWarning: `if(equals(string(outputs('GenAI')?['headers']?['X-Stark-Key-Expiring-Soon']), 'true'), concat('GenAI.mil key expires ', outputs('GenAI')?['headers']?['X-Stark-Key-Expires-At']), '')`
     - AnsweredAt: `utcNow()`
   - **Case 429:** *Update item*: Status `Limited`, Error `concat('GenAI.mil limit reached. Try again in ', string(coalesce(outputs('GenAI')?['headers']?['Retry-After'], 'a few')), ' seconds.')`, RequestId, AnsweredAt.
   - **Default:** *Update item*: Status `Error`, RequestId, AnsweredAt, and Error:
     ```
     if(empty(outputs('GenAI')?['statusCode']), 'The flow could not read the GenAI.mil key or reach GenAI.mil. Check the key file or the Key step.', concat(string(outputs('GenAI')?['statusCode']), ': ', string(coalesce(body('GenAI')?['error']?['message'], body('GenAI')))))
     ```
     A 401 means the key is wrong or expired, a 403 can mean the GenAI.mil user agreement has not been accepted, and a locked key's error carries the link to unlock it.
7. Save, then add a co-owner (Details > Owners) so the flow keeps running when you PCS.

## 4. Build the clean-up flow

New > Scheduled cloud flow, once a day:

1. *Get items* on `Ech_AIRequests`, filter `Created lt '@{addDays(utcNow(), -7)}'`, top count 5000.
2. *Apply to each* item: *Delete item*.

Questions and answers can hold CUI and PII, so they should not stay in the list. Add the same co-owner.

## 5. Turn it on

Admin > **Ask AI through GenAI.mil (unit relay)** > Turn the relay on. Set the questions per person to the same number as the flow's Condition. Then open Ask AI and ask something simple, like "What is due this week?". The answer usually comes back within a minute; Echelon waits up to 3 minutes.

The admin card shows the credits left today from the newest answer, and a warning when the key is within 7 days of expiring.

## Test feature: roster files through GenAI.mil

With the relay on, Admin > Ask AI through GenAI.mil has a second switch, **Turn roster files on** (marked Test, off by default). With it on, Update from a roster (Team > People > Records or Manpower) gets a **Send to GenAI.mil** part:

- The lead attaches the product (CSV, Excel .xlsx or a text file) or pastes its text. A PDF's text can be copied in. Excel dates come through as Excel serial numbers, and the prompt tells GenAI.mil how to read them.
- Echelon leaves out any column whose heading looks medical (profile, medical, IMR, PHA, dental, immunization, duty limitation and the like) before anything is sent, and the prompt tells GenAI.mil to skip health details. GenAI.mil is not approved for PHI.
- The prompt names only the lead's own people. Echelon does not send its own records: GenAI.mil only reads the product, and Echelon compares.
- "See exactly what will be sent" shows the whole prompt and product text first.
- GenAI.mil's answer drops into the same preview as a pasted answer. Anyone outside the lead's team and the teams under it is skipped, with who can update them, whatever GenAI.mil returns. Nothing saves until the lead ticks the changes and presses Save, and Undo puts the batch back for 24 hours.
- A roster send counts as one question against the per-person cap, and its item has Kind = Roster, so the flow gives it 8000 output tokens.

## Limits to know

- GenAI.mil gives each key a daily credit quota plus per-minute token and request limits. Every answer reports what's left, and Echelon shows it to admins.
- The SharePoint trigger can take from a few seconds to about a minute to start, so the relay suits questions and drafts better than fast back-and-forth chat.
- The API is a beta. If GenAI.mil changes an endpoint, the flow is the only thing to update.
