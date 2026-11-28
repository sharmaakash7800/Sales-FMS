#!/usr/bin/env bash
# Recruiter FMS — one-shot installer / re-installer for Cloudflare (Pages + D1).
#
# Run from this folder:
#   CLOUDFLARE_API_TOKEN=... APP_NAME="Peanuts Hiring" ADMIN_PHONE=9xxxxxxxxx ADMIN_PIN=1234 bash setup.sh
#
# Optional: CLOUDFLARE_ACCOUNT_ID (found from the token if left out), APP_NAME (default "My Hiring App"),
#           DEVICE_PASSWORD (made for you if left out — printed at the end), ADMIN_NAME (default "Admin").
# Re-running is safe: it re-uses private/settings.env (same app, database, keys and Cloudflare key — so
# later runs need no inputs at all),
# never deletes data, and re-deploys the app. Give ADMIN_PHONE + ADMIN_PIN again to reset that
# Admin's PIN; leave them out to keep the current logins as they are.
set -euo pipefail
cd "$(dirname "$0")"
umask 077

say() { printf '\n== %s\n' "$*"; }
die() { printf '\nSETUP FAILED: %s\n' "$*" >&2; exit 1; }

STATE=private/settings.env
mkdir -p private

# ---- saved settings from an earlier run (values given now win) ----
st() { [ -f "$STATE" ] && grep -E "^$1=" "$STATE" | tail -1 | cut -d= -f2- | sed -e "s/^'//" -e "s/'\$//" -e "s/'\\\\''/'/g" || true; }
for k in CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID APP_NAME DEVICE_PASSWORD ADMIN_PHONE ADMIN_NAME PROJECT DB_NAME SECRET BACKUP_KEY SETUP_KEY; do
  if [ -z "${!k:-}" ]; then v="$(st "$k")"; [ -n "$v" ] && printf -v "$k" '%s' "$v"; fi
done
ADMIN_NAME="${ADMIN_NAME:-Admin}"
APP_NAME="${APP_NAME:-My Hiring App}"
command -v node >/dev/null || { echo "SETUP FAILED: Node.js is not installed." >&2; exit 1; }
if [ -z "${DEVICE_PASSWORD:-}" ]; then
  DEVICE_PASSWORD="$(node -e 'const a="abcdefghjkmnpqrstuvwxyz",d="23456789",r=n=>require("crypto").randomInt(n);let s="";for(let i=0;i<4;i++)s+=a[r(a.length)];s+="-";for(let i=0;i<4;i++)s+=d[r(d.length)];process.stdout.write(s)')"
  DEVICE_PASSWORD_MADE=1
fi
if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ] && [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then
  acc="$(CLOUDFLARE_API_TOKEN="$CLOUDFLARE_API_TOKEN" node -e '
    fetch("https://api.cloudflare.com/client/v4/accounts?per_page=50",{headers:{Authorization:"Bearer "+process.env.CLOUDFLARE_API_TOKEN}})
      .then(r=>r.json()).then(j=>{ const a=(j.result||[]); if(!j.success){process.stdout.write("ERR token refused");return}
        if(a.length===1){process.stdout.write(a[0].id)} else if(!a.length){process.stdout.write("ERR no account")}
        else {process.stdout.write("MANY "+a.map(x=>x.name+" = "+x.id).join(" | "))} })
      .catch(e=>process.stdout.write("ERR "+e.message));')"
  case "$acc" in
    "ERR token refused") echo "SETUP FAILED: The API token was refused. Create it again with the link (D1 Edit + Cloudflare Pages Edit)." >&2; exit 1 ;;
    ERR*) echo "SETUP FAILED: Could not find the Cloudflare account (${acc#ERR }). Cannot reach api.cloudflare.com, or the token has no account." >&2; exit 1 ;;
    MANY*) echo "SETUP FAILED: This token can see several accounts — re-run with CLOUDFLARE_ACCOUNT_ID set to one of: ${acc#MANY }" >&2; exit 1 ;;
    *) CLOUDFLARE_ACCOUNT_ID="$acc" ;;
  esac
fi
FIRST_RUN=1; [ -n "${PROJECT:-}" ] && FIRST_RUN=0

# ---- check inputs ----
[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] || die "CLOUDFLARE_ACCOUNT_ID is missing."
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || die "CLOUDFLARE_API_TOKEN is missing."
[[ "$CLOUDFLARE_ACCOUNT_ID" =~ ^[0-9a-f]{32}$ ]] || die "Account ID must be 32 characters (0-9, a-f)."
[ -n "${APP_NAME:-}" ] || die "APP_NAME is missing."
[[ "$APP_NAME" =~ ^[A-Za-z0-9][A-Za-z0-9\ .\&()-]{1,39}$ ]] || die "App name: 2-40 letters, numbers, spaces, . & ( ) - only."
[ -n "${DEVICE_PASSWORD:-}" ] || die "DEVICE_PASSWORD is missing."
[ "${#DEVICE_PASSWORD}" -ge 6 ] || die "Device password must be at least 6 characters."
if [ "$FIRST_RUN" = 1 ]; then
  [ -n "${ADMIN_PHONE:-}" ] && [ -n "${ADMIN_PIN:-}" ] || die "First install needs ADMIN_PHONE and ADMIN_PIN."
fi
if [ -n "${ADMIN_PIN:-}" ]; then
  [[ "${ADMIN_PHONE:-}" =~ ^[6-9][0-9]{9}$ ]] || die "Admin mobile must be a 10-digit Indian mobile number."
  [[ "$ADMIN_PIN" =~ ^[0-9]{4,8}$ ]] || die "Admin PIN must be 4 to 8 digits."
fi
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ] || die "Node.js 18 or newer is needed."

export CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_API_TOKEN
export CI=true WRANGLER_SEND_METRICS=false

rnd() { node -e "process.stdout.write(require('crypto').randomBytes($1).toString('hex'))"; }
SLUG="$(printf '%s' "$APP_NAME" | tr 'A-Z' 'a-z' | sed -e 's/[^a-z0-9]\+/-/g' -e 's/^-//' -e 's/-$//' | cut -c1-40)"
[ -n "$SLUG" ] || SLUG="hiring-app"
SECRET="${SECRET:-$(rnd 32)}"
BACKUP_KEY="${BACKUP_KEY:-$(rnd 24)}"
SETUP_KEY="${SETUP_KEY:-$(rnd 24)}"

save_state() {
  : > "$STATE"
  for k in CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID APP_NAME DEVICE_PASSWORD ADMIN_PHONE ADMIN_NAME PROJECT DB_NAME SECRET BACKUP_KEY SETUP_KEY URL; do
    v="${!k:-}"; printf "%s='%s'\n" "$k" "${v//\'/\'\\\'\'}" >> "$STATE"
  done
}
URL="${URL:-}"
save_state

# ---- tools ----
say "Installing Cloudflare tool (wrangler)…"
if [ ! -x .tools/node_modules/.bin/wrangler ]; then
  npm install --prefix .tools wrangler@4 --no-audit --no-fund --loglevel=error >/dev/null || die "Could not install wrangler (npm)."
fi
WR=".tools/node_modules/.bin/wrangler"

cfapi() { # METHOD PATH  -> prints HTTP status
  node -e '
    const [m,p]=process.argv.slice(1);
    fetch("https://api.cloudflare.com/client/v4"+p,{method:m,headers:{Authorization:"Bearer "+process.env.CLOUDFLARE_API_TOKEN}})
      .then(r=>{process.stdout.write(String(r.status))}).catch(e=>{process.stdout.write("ERR "+e.message)});' "$1" "$2"
}

say "Checking the Cloudflare account and token…"
code="$(cfapi GET "/accounts/$CLOUDFLARE_ACCOUNT_ID/d1/database?per_page=1")"
case "$code" in
  200) ;;
  ERR*) die "Cannot reach api.cloudflare.com ($code). Network access is blocked here." ;;
  401|403) die "The API token was refused (HTTP $code) — it may have been deleted. Make a new one with the link and re-run with CLOUDFLARE_API_TOKEN set. Check the token has: Account · D1 · Edit and Account · Cloudflare Pages · Edit, for this account." ;;
  *) die "Cloudflare answered HTTP $code — check the Account ID." ;;
esac

# ---- app name in the link: just the company name, e.g. peanuts-hiring.pages.dev ----
if [ -z "${PROJECT:-}" ]; then
  PROJECT="$SLUG"
  # a project with this name already in this account (e.g. installed twice)? never overwrite it
  [ "$(cfapi GET "/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/$PROJECT")" = "200" ] && PROJECT="${SLUG}-$(rnd 2)"
fi
DB_NAME="${DB_NAME:-${PROJECT}-db}"
save_state

# ---- database ----
say "Database ($DB_NAME)…"
# minimal valid config until the database id is known (the template has placeholders)
printf 'name = "%s"\ncompatibility_date = "2026-07-16"\npages_build_output_dir = "build/site"\n' "$PROJECT" > wrangler.toml
db_id() { "$WR" d1 list --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const a=JSON.parse(s.slice(s.indexOf("[")));const x=a.find(d=>d.name===process.argv[1]);process.stdout.write(x?x.uuid:"")}catch(e){}})' "$DB_NAME" || true; }
DB_ID="$(db_id)"
if [ -z "$DB_ID" ]; then
  "$WR" d1 create "$DB_NAME" >/dev/null || die "Could not create the database."
  DB_ID="$(db_id)"
fi
[ -n "$DB_ID" ] || die "Database id not found."

cat > wrangler.toml <<EOF
# Written by setup.sh — do not edit by hand.
name = "$PROJECT"
compatibility_date = "2026-07-16"
pages_build_output_dir = "build/site"

[vars]
APP_NAME = "$APP_NAME"

[[d1_databases]]
binding = "DB"
database_name = "$DB_NAME"
database_id = "$DB_ID"
EOF

say "Preparing tables (existing data is kept)…"
# --file uploads through Cloudflare storage, which some networks (e.g. Claude's sandbox) block;
# if it fails, run the statements one by one with --command instead (same result, safe to repeat).
if ! "$WR" d1 execute "$DB_NAME" --remote --file seed.sql >/dev/null 2>&1; then
  node -e '
    const s=require("fs").readFileSync("seed.sql","utf8").split("\n").filter(l=>!/^\s*--/.test(l)).join("\n");
    let out=[],cur="",q=false;
    for(const c of s){ cur+=c; if(c==="\x27") q=!q; else if(c===";"&&!q){ if(cur.trim()!==";") out.push(cur.trim()); cur=""; } }
    if(cur.trim()) out.push(cur.trim());
    process.stdout.write(out.join("\0"));' > build-seed.tmp || die "Could not read seed.sql."
  while IFS= read -r -d "" stmt || [ -n "$stmt" ]; do
    "$WR" d1 execute "$DB_NAME" --remote --command "$stmt" >/dev/null || { rm -f build-seed.tmp; die "Could not prepare the database tables."; }
  done < build-seed.tmp
  rm -f build-seed.tmp
fi

# ---- app files ----
say "Building the app…"
rm -rf build && mkdir -p build && cp -R site build/site
APP_NAME="$APP_NAME" node -e '
  const fs=require("fs"),path=require("path");
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
  for(const f of walk("build/site")){ if(!/\.(html|js|webmanifest)$/.test(f)) continue; const s=fs.readFileSync(f,"utf8"); if(s.includes("__APP_NAME__")) fs.writeFileSync(f,s.split("__APP_NAME__").join(process.env.APP_NAME)); }'

# ---- Pages project + secrets ----
say "Website project ($PROJECT)…"
pc="$(cfapi GET "/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/$PROJECT")"
if [ "$pc" != "200" ]; then
  # created through the API: newer wrangler versions redirect "pages project create" to Workers
  node -e '
    fetch("https://api.cloudflare.com/client/v4/accounts/"+process.env.CLOUDFLARE_ACCOUNT_ID+"/pages/projects",{method:"POST",
      headers:{Authorization:"Bearer "+process.env.CLOUDFLARE_API_TOKEN,"Content-Type":"application/json"},
      body:JSON.stringify({name:process.argv[1],production_branch:"main"})})
      .then(r=>r.json()).then(j=>{ if(!j.success){ console.error(JSON.stringify(j.errors)); process.exit(1) } })
      .catch(e=>{ console.error(e.message); process.exit(1) });' "$PROJECT" || die "Could not create the website project."
fi
# Cloudflare gives <name>.pages.dev, or <name>-xyz.pages.dev if that name is taken worldwide
URL="https://$(node -e '
  fetch("https://api.cloudflare.com/client/v4/accounts/"+process.env.CLOUDFLARE_ACCOUNT_ID+"/pages/projects/"+process.argv[1],{headers:{Authorization:"Bearer "+process.env.CLOUDFLARE_API_TOKEN}})
    .then(r=>r.json()).then(j=>process.stdout.write((j.result&&j.result.subdomain)||(process.argv[1]+".pages.dev"))).catch(()=>process.stdout.write(process.argv[1]+".pages.dev"))' "$PROJECT")"
save_state
for k in DEVICE_PASS SECRET BACKUP_KEY SETUP_KEY; do
  case "$k" in DEVICE_PASS) val="$DEVICE_PASSWORD" ;; *) val="${!k}" ;; esac
  printf '%s' "$val" | "$WR" pages secret put "$k" --project-name "$PROJECT" >/dev/null || die "Could not save the secret $k."
done

say "Publishing…"
"$WR" pages deploy build/site --project-name "$PROJECT" --branch main --commit-dirty=true >/dev/null || die "Publishing failed."

# ---- wait until live ----
say "Waiting for $URL …"
ok=""
for i in $(seq 1 40); do
  r="$(node -e 'fetch(process.argv[1]+"/__health",{cache:"no-store"}).then(r=>r.json()).then(j=>process.stdout.write(j.ok&&j.ready?"yes":"no")).catch(()=>process.stdout.write("no"))' "$URL")"
  [ "$r" = "yes" ] && { ok=1; break; }
  sleep 6
done
[ -n "$ok" ] || die "The site did not come up at $URL (waited 4 minutes). Run setup.sh again."

# ---- Admin login ----
if [ -n "${ADMIN_PIN:-}" ]; then
  say "Admin login…"
  node -e '
    const [u,k,name,ph,pin]=process.argv.slice(1);
    fetch(u+"/__setup",{method:"POST",headers:{"Content-Type":"application/json","X-Setup-Key":k},body:JSON.stringify({name,phone:ph,pin})})
      .then(r=>r.json()).then(j=>{ if(!j.ok){console.error(j.error);process.exit(1)} console.log("Admin "+j.admin+" ("+j.members+" team member(s))"); })
      .catch(e=>{console.error(e.message);process.exit(1)});' "$URL" "$SETUP_KEY" "$ADMIN_NAME" "$ADMIN_PHONE" "$ADMIN_PIN" || die "Could not create the Admin login."
fi

# ---- self-test ----
say "Testing…"
node -e '
  const [u,dp,ph,pin,bk]=process.argv.slice(1);
  (async()=>{
    const g=await fetch(u+"/__gate",{method:"POST",redirect:"manual",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"password="+encodeURIComponent(dp)});
    const dev=(g.headers.get("set-cookie")||"").split(";")[0];
    if(g.status!==303||!dev) throw new Error("device password not accepted");
    if(pin){
      const a=await (await fetch(u+"/api",{method:"POST",headers:{Cookie:dev},body:JSON.stringify({op:"auth",phone:ph,pin})})).json();
      if(!a.ok) throw new Error("Admin login failed: "+a.error);
      console.log("Admin login OK ("+a.data.name+")");
    }
    const b=await (await fetch(u+"/backup",{headers:{"X-Backup-Key":bk}})).json();
    if(!b.ok) throw new Error("backup read failed: "+b.error);
    console.log("Backup read OK ("+b.tabs.length+" tables)");
  })().catch(e=>{console.error(e.message);process.exit(1)});' "$URL" "$DEVICE_PASSWORD" "${ADMIN_PHONE:-}" "${ADMIN_PIN:-}" "$BACKUP_KEY" || die "Self-test failed."

# ---- private copies for the owner ----
sed -e "s|PASTE_APP_URL_HERE|$URL|" -e "s|PASTE_BACKUP_KEY_HERE|$BACKUP_KEY|" backup/Mirror.gs > private/Mirror-ready.gs
save_state
cat > private/README.txt <<EOF
$APP_NAME — private settings. Keep this folder private; it contains passwords and keys.
App link:         $URL
Device password:  $DEVICE_PASSWORD
Admin mobile:     ${ADMIN_PHONE:-}
Backup code:      backup-code.txt (paste it in the backup Sheet: 🔄 Backup → Connect…)
To re-run setup, restore a backup or reset the Admin PIN: upload this whole zip to a new Claude chat.
EOF

printf '%s|%s\n' "$URL" "$BACKUP_KEY" > private/backup-code.txt
printf '\nSETUP OK\nLIVE_URL=%s\nDEVICE_PASSWORD=%s\nBACKUP_CODE=%s|%s\n' "$URL" "$DEVICE_PASSWORD" "$URL" "$BACKUP_KEY"
