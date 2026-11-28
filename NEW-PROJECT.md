# Naya project kaise banayein (How to start a new project)

Is repo mein 4 cheezein hain. Har ek se naya app ban sakta hai:

| Folder | Kya hai | Kis kaam ka starter |
|---|---|---|
| `bundles/recruiter-fms-bundle/` | Hiring App ka khali bundle (v3) | Kisi bhi company/dost ke liye naya Hiring App |
| (top level) | MGC Sales FMS | Step-wise kaam: leads, orders, purchase, service — "X steps, har step ka doer aur TAT" |
| `mgc-leave/` | MGC Leave | Request + approval wale kaam: leave, gate pass, expense, advance |
| `mgc-hiring-app/` | MGC Hiring App | Hiring (MGC ki copy) |

Kisi folder mein **koi key, password ya data nahi hai**. Wo sab sirf har app ke private zip mein hai.

---

## Tareeka 1 — Claude se banwayein (sabse aasaan)

Naye Claude chat mein ye likhiye:

> GitHub repo `sharmaakash7800/sales-fms` jodo. `<folder ka naam>` ko starter le kar mere liye naya app banao: **<app ka naam>**. Steps / form fields: … . Purani Google Sheet (agar hai): <link>.

Saath mein Cloudflare key dijiye (neeche dekhiye). Claude code copy karega, badlega, Cloudflare par naya link banayega aur naya private zip dega.

## Tareeka 2 — Hiring App ka bundle kisi ko dena

1. `bundles/recruiter-fms-bundle/` folder download/zip kijiye (GitHub → Code → Download ZIP, phir ye folder).
2. Us zip ko Claude chat mein daal kar likhiye: **"set this up"**.
3. Claude `CLAUDE.md` ke hisaab se 3 cheezein maangega: Cloudflare key, company naam, Admin mobile + PIN — aur 2–5 minute mein app live.

---

## Cloudflare key kaise banti hai

Jis Cloudflare account par app chahiye, usme login karke ye link kholiye → **Continue to summary** → **Create Token** → **Copy**:

https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22d1%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22page%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22account_settings%22%2C%22type%22%3A%22read%22%7D%5D&accountId=%2A&zoneId=all&name=Hiring%20App

(Permissions: D1 Edit, Pages Edit, Account Settings Read.) Key sirf ek baar dikhti hai.

## Technical (developer ke liye)

```bash
cp -R mgc-leave ../my-new-app && cd ../my-new-app      # ya koi aur folder
rm -rf private                                          # naya app = nayi keys
# seed.sql mein default settings/steps badlo, site/ mein screens badlo
CLOUDFLARE_API_TOKEN=... APP_NAME='My New App' ADMIN_PHONE=98xxxxxxxx ADMIN_PIN=1234 bash setup.sh
```

- `setup.sh` naya Cloudflare Pages project + D1 database banata hai, deploy karta hai, khud test karta hai, aur keys `private/settings.env` mein rakhta hai.
- **`private/` folder kabhi GitHub par mat daaliye** (`.gitignore` ise rokta hai). Use zip karke safe jagah rakhiye.
- Baad mein badlav: wahi folder + uska `private/` → `bash setup.sh` dobara (data safe rehta hai).
- Claude ke sandbox mein `d1 execute --file` block hota hai; bada data SQL 20-20 lines ke batch mein `--command` se chalayein.
