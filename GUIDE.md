# MGC Apps — End-to-End Guide

Sales FMS · Leave · Hiring — shuru se aakhir tak sab kuch, ek jagah.

> ⚠️ Is file mein **koi password, PIN, key ya mobile number nahi** likha hai (repo public ho sakta hai).
> Wo sab sirf har app ke **private zip** mein hain — `private/settings.env` aur setup ke waqt mila message.

---

## 0. Ek nazar mein

| App | Kiske liye | Link | Login |
|---|---|---|---|
| **MGC Sales FMS** | Leads → Proposal → Meeting → Negotiation → Order (Jaipur, Chittorgarh, Delhi) | https://sales-fms-nbd-jaipur.pages.dev | Device password + mobile + PIN |
| **MGC Leave – form** | Har employee leave maangne ke liye | https://mgc-leave.pages.dev/leave | **Koi login nahi** |
| **MGC Leave – approvers** | HOD, HR, Admin | https://mgc-leave.pages.dev | Device password + mobile + PIN |
| **MGC Hiring App** | Candidates, calls, interviews, joining | https://my-hiring-app.pages.dev | Device password + mobile + PIN |

**Device password** = har phone/computer par sirf ek baar (us device ko "unlock" karta hai).
**Mobile + PIN** = har insaan ka apna login.

---

## 1. System kaise bana hai

```
Employees / Team ──(link + login)──▶  CLOUDFLARE  ◀──(publish)── Claude ──(save code)──▶ GITHUB
                                       apps + data                    ▲
                                       (live, 24x7)                   │ key
                                                                 PRIVATE ZIP
```

| Hissa | Kya hai | Kahan |
|---|---|---|
| **Cloudflare** | App yahin chalta hai + saara data (leads, leaves, candidates, team) | Account: Digital@mgcindia.co.in |
| **Private zip** (har app ka ek) | Cloudflare key, device password, backup key, settings — app badalne ki **chaabi** | Aapke paas — Google Drive ke private folder mein rakhiye |
| **GitHub** | Sirf **code ka record** (kab kya badla). Data aur keys nahi. App GitHub se **nahi** chalta | `sharmaakash7800/sales-fms` |
| **Google Sheet backup** | Har raat (~1 AM) app ke data ki copy, sirf app → Sheet | Aapki Google Drive (connect karna baaki) |
| **Claude** | App mein badlav, naye app, import, restore | Claude chat |

**Private zips (3):** `MGC-Sales-FMS-private.zip`, `MGC-Leave-private.zip`, `My-Hiring-App-MGC-private.zip`.
Har baar badlav ke baad naya zip milta hai — **purane ki jagah naya rakhiye**.

### Roles — kaun kya kar sakta hai

| Role | Kya kar sakta hai | Kya **nahi** kar sakta |
|---|---|---|
| **Member** | Apna kaam dekhna aur poora karna, nayi lead/entry daalna | Delete, settings, team, doosron ka data (Sales mein) |
| **Manager** | Sab dekhna, reports, dashboard, sabke pending, archive | Team aur settings badalna, delete |
| **Admin** | Sab kuch: team jodna, PIN reset, settings, holidays, delete (Recycle Bin mein jaata hai) | — |

---

## 2. Pehli baar chalu karna — Admin checklist

- [ ] **1. Teeno apps mein Admin login check kijiye** (device password + Admin mobile + PIN — private zip / setup message mein).
- [ ] **2. Team jodiye** — har app mein ⚙ Settings / 👥 Team Members → **+ Add** → Naam, Mobile, Role, PIN.
  - Naam **bilkul wahi spelling** jo purani Sheet/leads mein hai, warna purana kaam us insaan ke "My Work" mein nahi dikhega.
  - Ya saare naam + mobile Claude ko bhejiye — Claude sabko jod kar **WhatsApp invite links** bana dega.
  - Sales FMS ke naam: Jaipur — Devender Sharma, Ghanshyam Sharma, Manish Seni, Nitin Tak, Pooja Sukhwal, Pooja Yogi, Pragya Sen, Akshita Maliwal · Chittorgarh — Priyanka Tailor, Ashish Dashora, Monu Nagar, Gopal Choubisa · Delhi — Gaurav Sharma, Vipul Chandel.
  - Leave approvers: Deepak Gadiya, Ghanshyam Sharma, Mahesh Maliwal, DK Shriwal, Pawan Vaishnav (HR), Ramesh Ahir, Saurabh Saboo, Gopal Choubisa, Ashok Kumar Maharana, R.S. Choubisa, Priyanka Sharma, Heeralal Prajapat, Ishita Maliwal, Surender Mittal.
- [ ] **3. Har member ko bhejiye:** app link + device password + unka mobile + PIN (WhatsApp par).
- [ ] **4. Holidays daaliye** — Sales FMS aur Leave → Settings → Holidays (2026-27).
- [ ] **5. Leave form ka link sab employees ko bhejiye:** https://mgc-leave.pages.dev/leave (Leave app → My Approvals → *Share on WhatsApp*).
- [ ] **6. Google Sheet backup connect kijiye** (section 6).
- [ ] **7. Private zips** Google Drive ke private folder mein rakhiye.
- [ ] **8. GitHub repo Private kijiye** — repo → Settings → Change visibility → Make private.

---

## 3. MGC Sales FMS

### Steps (har branch ke apne)

| # | Step | Kaun karta hai | TAT Jaipur | TAT Chittorgarh | TAT Delhi |
|---|---|---|---|---|---|
| 1 | Proposal (email) | Jaipur/Delhi: **Pooja Yogi** · Chittorgarh: **Priyanka Tailor** | 1 din | 2 din | 1 din |
| 2 | Client meeting | Lead Assign Person | 2 | 2 | 2 |
| 3 | Technical Discussion *(optional)* | Lead Assign Person | 2 | 2 | 2 |
| 4 | Negotiation | Lead Assign Person | 1 | 2 | 2 |
| 5 | Actual Closer → Order **Received / Lost** | Lead Assign Person | 2 | 2 | 2 |

TAT = working days (Sunday + holidays skip). Planned time **apne-aap** banta hai; late hone par laal dikhta hai.

### Member — roz ka kaam
1. App kholiye → **My Work** — aapke pending steps, overdue sabse upar (laal).
2. Kaam karke **Mark done** → Done / Not required (sirf optional step) / Cancel lead (wajah likhni zaruri) + remark.
   - Step 1 par **offer copy ka link** daal sakte hain; lead kisi ko assign nahi hai to yahin assign kijiye.
   - Step 5 par **Order received** ya **Lost** chuniye (Lost par wajah zaruri).
3. Nayi enquiry → **+ New Lead** → Branch, Business type, Company, Contact, Phone, Requirement, Assign. Lead ID (SL-…) apne-aap. Same company/phone ki open lead ho to warning aati hai.
4. **Leads** tab — search, filter (status, person, type), kisi lead par click → poori history.

### Manager / Admin
- Header mein **Branch picker** (All / Jaipur / Chittorgarh / Delhi).
- **All Pending** — har insaan ke pending + overdue.
- **Dashboard** — leads, open/won/lost, win rate, har step par kitni leads, har person ka on-time %.
- Lead → **Archive / Reopen**; Admin → **Delete** (Recycle Bin mein jaata hai).

### Settings (Admin)
Branches (nayi branch jodne par steps copy ho jaate hain) · har branch ke Steps (naam, doer, TAT, optional) · Business types · Holidays · Team Members.
> Steps ki **ginti 5 fixed** hai — naam/doer/TAT badal sakte hain; naya step jodna ho to Claude se kahiye.

---

## 4. MGC Leave

### Employee (bina login)
1. https://mgc-leave.pages.dev/leave → naam, mobile, email, wajah, From/To, din (0.5 = half day), **Approver (HOD)**, **Buddy** (jo aapka kaam sambhalega).
2. Submit → **Leave ID** milta hai (note kijiye) + **"Send to buddy on WhatsApp"** button.
3. Status dekhne ke liye **Check status** → Leave ID (sirf number bhi chalega, jaise `2131`) + wahi email.

### Buddy
WhatsApp par aaya link kholiye → **Yes, I confirm** ya **No**. (Buddy ka jawab approval ko rokta nahi — HOD ko dikhta hai.)

### HOD (approver)
1. https://mgc-leave.pages.dev → login → **My Approvals** — aapke liye pending leaves.
2. **Approve** ya **Not approve** (wajah zaruri). **TAT 4 working hours** (9 baje se 10 ghante ka din, Sunday/holiday skip).

### HR (Pawan Vaishnav)
HOD approve karte hi leave HR ke paas — **Approve / Not approve**, TAT 4 working hours. Agar HOD khud Pawan ji hain to HR step apne-aap ho jaata hai.

### Manager / Admin
- **This Month** — is mahine kisne kitne din leave li (bar graph) + saal ka mahine-wise graph + table. Kisi bhi mahine par tap.
- **On Leave** — aaj + agle 7 din kaun chhutti par.
- **All Leaves** — filter: status, mahina, approver, search.
- **All Pending** · **Reports** — har employee ke mahine-wise din, approvers ka on-time %.
- Admin: leave **Cancel** (wajah ke saath).

### Settings (Admin)
Approvers list (form mein dikhti hai) · HR approver · HOD/HR TAT ghante · office start time + ghante · Leave policies (form par dikhti hain) · Holidays · Team Members.
> Approver ko login dene ke liye Team Members mein **usi naam** se jodiye jo approver list mein hai.

---

## 5. MGC Hiring App

- **My Day** — har recruiter ke aaj ke kaam: calls, follow-ups, interviews.
- **Candidates** — har candidate ka poora safar: call → screening → interview rounds → CTC → joining.
- **Openings**, **Follow-ups**, **Duplicates** check, **Insights** (reports), **Team Members**.
- Roles same: Member (Recruiter) / Manager / Admin.

---

## 6. Backup aur data wapas laana

### a) Nightly Google Sheet backup (har app ke liye ek baar)
1. Google account mein login karke kholiye → **Make a copy**:
   https://docs.google.com/spreadsheets/d/1TSZcOCGMdGQR260Z7_pfVwZD-pWilLVl-TxTNxAUGDo/copy
2. Kuch second mein upar **🔄 Backup** menu → **Connect…**
3. Google permission: **Continue** → account → *Advanced* → *Go to … (unsafe)* → **Allow** (ye aapki apni Sheet hai).
4. **Backup code** paste kijiye — har app ka alag, private zip ki `private/backup-code.txt` mein (ya Claude se maangiye).
5. **✅ Connected** + nayi tabs dikhengi. Ab har raat ~1 AM copy update hogi. Sheet badalne se app **nahi** badalta.

Har app ke liye alag copy banaiye: "Sales FMS Backup", "Leave Backup", "Hiring Backup".

### b) Cloudflare Time Travel
Galti se data mit jaye to Cloudflare database ko pichhle kisi bhi minute par wapas la sakta hai — **free plan: 7 din, paid: 30 din**. Claude se kahiye: *"<App> ka data kal shaam 5 baje wala wapas lao"* + private zip.

### c) Sheet se restore
Backup Sheet → File → Download → .xlsx → Claude ko private zip ke saath dijiye: *"Is backup se <App> restore karo"*. (Ye current data ko Sheet wale data se badal deta hai — Claude pehle poochhega.)

---

## 7. App mein badlav karwana (Claude ke saath)

1. Naya Claude chat (isi Project mein) → **private zip upload** → likhiye kya chahiye. Example:
   > *"Sales FMS mein lead form mein 'City' field jodo aur Dashboard mein city-wise count dikhao."*
   > *"Leave mein Saturday half-day hai — TAT mein Saturday 4 ghante gino."*
2. Claude code badalta hai → **Cloudflare par publish** → khud test karta hai.
3. Claude **naya private zip** deta hai (purane ki jagah rakhiye) aur code **GitHub par save** karta hai.
4. Data kabhi nahi mitta — sirf app ka code badalta hai.

**Aam kaam jo seedha app mein ho jaate hain (Claude ki zarurat nahi):** team jodna/hatana, PIN reset, holidays, steps ka doer/TAT, approvers list, business types, branches.

---

## 8. Naya project / copy banana

Dekhiye **[NEW-PROJECT.md](NEW-PROJECT.md)**. Short mein:
- **Naya, khali app** (doosri company/branch/kaam): naye Claude chat mein — *"repo `sharmaakash7800/sales-fms` jodo, `<folder>` ko starter le kar naya app banao: <naam>"* + Cloudflare key.
- **Hiring app kisi ko dena:** `bundles/recruiter-fms-bundle/` ka zip → Claude chat → *"set this up"*.
- **Data ke saath shift karna:** private zip + naye account ki Cloudflare key → Claude.

---

## 9. Security — kya karein, kya nahi

✅ Karein
- Private zips sirf aapke paas — Google Drive private folder.
- Har member ka **apna mobile + PIN**; koi chhod de to Team Members → **Active = No** (history bachi rehti hai).
- Purani Google Sheets employees ke saath **Viewer** banakar share kijiye (Editor nahi). Shared Drive mein **Contributor** role delete nahi kar sakta.
- GitHub repo **Private**; developer ko code dikhana ho to repo ko organization (`mgcdigital`) mein rakh kar **Read** role.

❌ Na karein
- Private zip, Cloudflare key, backup code — WhatsApp group / email / GitHub par **kabhi nahi**.
- Employees ko GitHub access — zarurat nahi (personal repo mein collaborator = edit + delete access).
- Device password public jagah par.

---

## 10. Problem aaye to

| Problem | Hal |
|---|---|
| "Device password" baar-baar maang raha hai | Browser ki history/cookies saaf hui hain — dobara device password daaliye |
| PIN bhool gaye | Admin: Team Members → ✎ Edit → naya PIN. Admin khud bhool gaya → Claude + private zip |
| "Too many tries" | 10 minute ruk kar dobara |
| Kisi ka kaam "My Work" mein nahi dikh raha | Team Members mein naam ki spelling leads/approver list jaisi hai? |
| Leave status "No leave found" | Sahi Leave ID + **wahi email** jo form mein daala tha |
| Planned time galat lag raha | Settings → Holidays / TAT / office time check kijiye |
| App khul hi nahi raha | Internet check; phir Claude se *"<App> ka health check karo"* |
| Kuch galti se delete/badal gaya | Section 6 — Time Travel ya Sheet backup |

---

## 11. Files ki list (kya kahan rakhna hai)

| File | Kahan | Kya hai |
|---|---|---|
| `MGC-Sales-FMS-private.zip` | Google Drive (private) | Sales FMS ki chaabi + data copies |
| `MGC-Leave-private.zip` | Google Drive (private) | Leave app ki chaabi |
| `My-Hiring-App-MGC-private.zip` | Google Drive (private) | Hiring app ki chaabi |
| GitHub `sharmaakash7800/sales-fms` | GitHub | Teeno apps ka code + bundle + ye guide |
| Claude Project "HR FMS" → `MGC-apps-setup.md` | Claude | Technical notes (Claude ke liye) |

*Last updated: 28 Nov 2026*
