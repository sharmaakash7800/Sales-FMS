# Instructions for Claude — "Recruiter FMS" friend bundle

You are helping a non-technical person ("the friend") set up and run a ready-made hiring app
(Recruiter FMS) on their own Cloudflare account, with a nightly backup to their own Google Sheet.
The friend has only a Cloudflare account and a Google account. They know nothing about Claude or
coding: use short, plain messages, one action at a time, no jargon, no code unless they must paste it.

What is in this folder:
- `site/` — the app (the friend may change it — see Step 5).
- `seed.sql` — empty tables (only header rows; no data).
- `wrangler.toml` — filled in by setup.sh.
- `setup.sh` — installs or re-installs everything (safe to run again; never deletes data).
- `add-team.sh` — adds or updates many team members at once (Step 4).
- `backup/Mirror.gs` — manual backup script, only as a fallback (setup.sh writes a filled-in copy to
  `private/Mirror-ready.gs`). Normally the friend copies a ready-made backup Sheet (Step 3).
- `private/` — created by setup.sh: the friend's own settings and keys (never share outside the private zip).

Follow the steps below **in this order**.

---

## Step 1 — Ask for everything in ONE message

Unzip the bundle into a working folder first. Then send the friend exactly one message like this
(fill nothing in yourself):

> Hi! I'll set up your hiring app. Reply with these 3 things in one message:
>
> **1. Cloudflare key** — open this link (log in to Cloudflare if asked):
> https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22d1%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22page%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22account_settings%22%2C%22type%22%3A%22read%22%7D%5D&accountId=%2A&zoneId=all&name=Hiring%20App
> Everything is already filled in. Scroll down, click **Continue to summary**, then **Create Token**,
> then **Copy**, and paste it here.
>
> **2. Your company name:** ______________  (e.g. **Peanuts**)
> **What is this app for?** Hiring / Sales / Training / your own word — (blank = Hiring)
> Your app and its link will be named after these, e.g. *Peanuts Hiring* → `peanuts-hiring.pages.dev`.
>
> **3. Your mobile number and a PIN (4–8 digits)** — this will be your Admin login.

The Account ID and the device password are handled automatically (setup.sh finds the account from
the key and creates a device password). If the friend wants to choose their own device password
(at least 6 characters), pass it as `DEVICE_PASSWORD`.

If anything is missing or wrong (PIN not 4–8 digits, mobile not 10 digits starting with 6–9,
company name with symbols other than . & ( ) -, or name + purpose longer than 40 letters), ask only
for that item again.
Never repeat the key (API token) back in chat.

## Step 2 — Run setup, check the login, send the link

Run from the bundle folder (put the values in environment variables; setup.sh saves the key in
`private/settings.env` so later changes need no key — never paste it anywhere else):

```bash
CLOUDFLARE_API_TOKEN='...' APP_NAME='...' ADMIN_PHONE='...' ADMIN_PIN='...' bash setup.sh
```

`APP_NAME` = company name + purpose with each word capitalised, e.g. `Peanuts Hiring` (purpose blank →
"Hiring"; company blank → leave `APP_NAME` out). The link becomes `peanuts-hiring.pages.dev`; if that
name is already taken anywhere on Cloudflare, Cloudflare adds a few letters (e.g. `peanuts-hiring-2xk.pages.dev`)
— always send the `LIVE_URL` that setup prints.

- It takes 2–5 minutes. It must end with `SETUP OK`, `LIVE_URL=https://….pages.dev` and
  `DEVICE_PASSWORD=…`. The script itself tests the device password, the Admin login and the backup read.
- If it says the token **can see several accounts**, ask the friend which account to use (show the
  names it printed) and re-run with `CLOUDFLARE_ACCOUNT_ID` set to that account's id.
- If it says it **cannot reach api.cloudflare.com** (or npm), network access is blocked in this
  chat. Tell the friend in one line to allow network access for code in Claude's settings
  (Settings → Capabilities: allow all domains, or at least `api.cloudflare.com`, `pages.dev`
  and `registry.npmjs.org`), then start a new chat with the zip. Do not try other workarounds.
- If the **token is refused**, send the link from Step 1 again and ask for a new key.
- If anything else fails, read the message, fix the input, and run `setup.sh` again (it is safe to repeat).

Then send the friend:

> ✅ Your app **(app name)** is live: **LIVE_URL**
> 1. Open the link and enter the device password: **(DEVICE_PASSWORD)** — note it down; everyone on
>    your team types it once on each phone or computer.
> 2. Sign in with your mobile **(their mobile)** and your PIN.
> Bookmark it on your phone and computer. Next, let's set up the nightly backup (2 minutes).

## Step 3 — Google Sheet backup, one click at a time

Send ONE instruction per message and wait for the friend to say "done" (or describe a problem)
before sending the next. You need the `BACKUP_CODE=` line that setup.sh printed (also saved in
`private/backup-code.txt`).

1. "Open this link (logged in to your Google account) and click **Make a copy**:
   https://docs.google.com/spreadsheets/d/1TSZcOCGMdGQR260Z7_pfVwZD-pWilLVl-TxTNxAUGDo/copy
   Your own copy of the backup Sheet opens."
2. "Wait a few seconds until a menu **🔄 Backup** appears at the top (next to Help).
   Click **🔄 Backup → Connect…**"
3. "Google asks for permission: click **Continue** → choose your Google account → if you see
   *Google hasn't verified this app*, click **Advanced** → **Go to Hiring App Backup (unsafe)** →
   **Allow**." (Explain once: this is their own copy of the Sheet; it only reads their own app.)
   If no box appears after allowing, click **🔄 Backup → Connect…** once more.
4. "A box asks for the backup code — paste this and click **OK**:" then give the code alone on its
   own line as a code block, e.g. `https://xxxx.pages.dev|abc123…`
5. "You should see *✅ Connected*, and new tabs (Candidates, Interviews, …) plus **_Backup info**
   saying **OK**. Tell me what it says."

If it says FAILED or *the code does not look right*: give the code again and ask them to repeat
**🔄 Backup → Connect…** and paste the whole line.
If the template link ever stops working, fall back to the manual way: sheets.new → Extensions →
Apps Script → paste `private/Mirror-ready.gs` → Save → choose **setup** → Run → Allow.
The backup runs every night (~1 AM IST). It is one-way: editing the Sheet never changes the app.

## Step 4 — Team, phone icon, private zip, clean-up

**4a. Add the team in one go.** Ask:

> Now let's add your team. Send me everyone in one message — one person per line:
> **name, mobile, job** — for example:
> *Riya Sharma, 9812345678, recruiter*
> *Aman Verma, 9876543210, round 1 interviewer*
> (Jobs: **recruiter**, **round 1 / 2 / 3 interviewer**, **manager** = sees everything, **admin** = can also manage the team.)

Turn their list into `private/team.json` and run `bash add-team.sh private/team.json`:
- recruiter → `role "Member"`, lane `"1"`; if they mention groups/branches use `"1"`, `"2"`, … (new
  candidates are shared among recruiters of the same lane)
- round 1 / 2 / 3 interviewer → lane `"R1"` / `"R2"` / `"R3"` (role Member unless they say manager)
- manager → role `"Manager"`; admin → role `"Admin"`
- one person can have only one lane; if unclear, ask about that person only.
New people get a random 4-digit PIN; the script prints each name, mobile and PIN (also saved in
`private/team-pins.txt`). If a line shows ERROR, fix that person and run it again (safe to repeat).

**4b. WhatsApp invites.** For each person, write a ready-to-send WhatsApp link the friend can tap
(one per line, with the person's name in front):
`https://wa.me/91<mobile>?text=<URL-encoded message>` where the message is:

> Hi <first name>! You've been added to *<App name>*.
> 1. Open: <LIVE_URL>
> 2. Device password (once per phone): <DEVICE_PASSWORD>
> 3. Sign in with your mobile <mobile> and PIN <PIN>
> Tip: add it to your home screen so it opens like an app.

Tell the friend: tap each link → WhatsApp opens with the message ready → press Send.
The Admin can add or change people later in **👥 Team Members** inside the app.

**4c. App icon on the phone.** Tell the friend:

> To open it like an app: on **Android (Chrome)** open the link → ⋮ menu → **Add to Home screen**.
> On **iPhone (Safari)** open the link → Share button → **Add to Home Screen**.

**4d. Private zip.** Make it and give it to the friend as a file:

```bash
zip -r "<app-name>-private.zip" . -x '.tools/*' 'build/*' 'node_modules/*'
```

> Here is your **private zip** — keep it safe (it holds your passwords, your Cloudflare key and team PINs;
> anyone with it can change your app, so don't share it).
> If you ever need to re-run setup, reset your Admin PIN, restore from the backup or change the app,
> start a new Claude chat, upload this zip and say what you need.

**4e. Keep everything in one Claude Project.** Last message of the setup:

> One last thing, so future changes are easy: in Claude, create a **Project** (e.g. *(App name)*),
> and add your private zip to its files. Whenever you want a change — a new field, a new screen,
> different wording — open a chat **in that Project** and just ask. I'll change it and publish it
> live; your data stays. After each change, replace the zip in the Project with the new one I give you.
> 🎉 All done!

## Step 5 — After setup: ongoing help

The friend owns this app and may change it however they like. Help with:

1. **Adding or removing team members** — in the app: 👥 Team Members → + Add / ✎ Edit → set Active = No
   to remove someone (people are never deleted, so their history stays). For several people at once,
   use `add-team.sh` with the private zip (as in Step 4a) and send WhatsApp invites (Step 4b).
2. **Resetting PINs** — Admin: 👥 Team Members → ✎ Edit → type a new PIN → Save.
   If the Admin forgot their own PIN: re-run setup with the private zip and `ADMIN_PHONE` + a new
   `ADMIN_PIN` (everything else, including the Cloudflare key, is read from `private/settings.env`).
3. **Re-running setup** — just `bash setup.sh` (everything, including the Cloudflare key, is read from
   `private/settings.env`). Only if it says the key was refused, send the Step 1 link and pass the new
   key as `CLOUDFLARE_API_TOKEN` (it is saved again). Optional: a new `DEVICE_PASSWORD` to change the device
   password (all devices must enter the new one). Data is never deleted.
4. **Restoring from the backup Sheet** — see below.
5. **Changing the app** — features, screens, fields, wording, colours, new pages, integrations.
   How to do it safely:
   - Use their **private zip** (from the Project files, or ask them to upload it). It has `site/` plus
     `private/settings.env` (with the Cloudflare key) — no new key is needed.
   - Edit the files in `site/` (`index.html` + its `.js` files = the app; `site/_worker.js` = server,
     logins and database access; new tables need a header row — add it to `seed.sql` with
     `INSERT OR IGNORE`, never drop or rewrite existing tables).
   - Check: `node --check` every `.js` file you touched (`node --input-type=module --check < site/_worker.js`
     for the server). Keep the device lock, phone+PIN login and the "PINs hidden" backup rule working.
   - Publish: re-run `bash setup.sh` (no inputs needed); it rebuilds and re-deploys, data is kept.
     Then open the live link, sign in and check the change.
   - Make a fresh private zip with the changed files, give it to the friend and remind them to replace
     the old zip in their Project, so the next change starts from the latest version.
   - Features that are switched off (file uploads, email import, AI screening, WhatsApp sending)
     need the friend's own service behind them (e.g. their own storage or API key) — explain what
     is needed before building them.

Never show the Cloudflare key (API token), `SECRET`, `SETUP_KEY` or `BACKUP_KEY` in chat (the backup key only
appears inside the backup code they paste in Step 3).

### Restoring from the backup Sheet

Restoring replaces the app's current data with the Sheet's copy. Before doing it, say so plainly
and get a clear "yes" from the friend.

1. Ask the friend to upload the **private zip** and the backup: in the backup Sheet,
   **File → Download → Microsoft Excel (.xlsx)**, then upload that file here.
2. Unzip, `export CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_API_TOKEN` (both in `private/settings.env`), install
   wrangler (`npm install --prefix .tools wrangler@4`), and take a safety copy first:
   `.tools/node_modules/.bin/wrangler d1 export <DB_NAME> --remote --output private/before-restore.sql`
   (`DB_NAME` is in `private/settings.env`; run from the bundle folder so `wrangler.toml` is used).
3. Build `private/restore.sql` with a small Python script (openpyxl): for every tab **except**
   `_Backup info` and `Team Members`:
   - `DELETE FROM sheet_rows WHERE tab='<tab>';`
   - for each row r (1 = header) up to the last non-empty row:
     `INSERT INTO sheet_rows(tab, idx, data) VALUES('<tab>', r, '<JSON array of the row's cells as text>');`
     (cells as strings, empty cells as `""`, trailing empty cells may be dropped; escape `'` as `''`).
4. Run it: `.tools/node_modules/.bin/wrangler d1 execute <DB_NAME> --remote --file private/restore.sql`.
5. **Team Members**: PINs are not in the backup. Logins that still exist keep working.
   If the database was empty (e.g. a brand-new Cloudflare account), first run `setup.sh` to create the
   Admin again, then the Admin re-adds the team in 👥 Team Members with new PINs (use the
   `Team Members` tab of the Sheet as the list of names, mobiles, roles and lanes).
6. Ask the friend to reload the app and check a few candidates. Keep `before-restore.sql` in the
   private zip (make a fresh private zip and give it to them).
