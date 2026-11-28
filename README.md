# MGC Sales FMS

Live app: https://sales-fms-nbd-jaipur.pages.dev

Runs on Cloudflare Pages + D1. This repository holds **code only**.
Keys, passwords and imported data live in the separate private zip and are never committed (see `.gitignore`).

To publish a change: put the private zip's `private/` folder next to these files, then run `bash setup.sh`.

## Other MGC apps in this repository

| Folder | App | Live link |
|---|---|---|
| (top level) | MGC Sales FMS | https://sales-fms-nbd-jaipur.pages.dev |
| `mgc-leave/` | MGC Leave | https://mgc-leave.pages.dev (employee form: `/leave`) |
| `mgc-hiring-app/` | MGC Hiring App (Recruiter FMS) | https://my-hiring-app.pages.dev |
| `bundles/recruiter-fms-bundle/` | Blank Hiring App bundle (v3) to set up for anyone | — |

**📘 Poori guide (end-to-end): [GUIDE.md](GUIDE.md)** · **Naya project banana hai? → [NEW-PROJECT.md](NEW-PROJECT.md)**

Each folder is a complete app: put that app's `private/` folder (from its private zip) inside the folder and run `bash setup.sh` there.
Keys, passwords and data are never stored here.
