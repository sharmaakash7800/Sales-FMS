#!/usr/bin/env bash
# Add or update many team members at once (after setup.sh has run).
#   bash add-team.sh team.json
# team.json: {"members":[{"name":"Riya Sharma","phone":"9812345678","role":"Member","lane":"1"},
#                        {"name":"Aman","phone":"9876543210","role":"Manager","lane":"R1","pin":"4321"}]}
# role: Admin | Manager | Member (default Member) · lane: "" | 1-9 | R1 | R2 | R3 · pin optional (new people get a random 4-digit PIN)
# An existing mobile number is updated (its PIN changes only if "pin" is given). Nobody is removed.
# Prints one line per person and saves the list (with PINs) to private/team-pins.txt.
set -euo pipefail
cd "$(dirname "$0")"
[ -f private/settings.env ] || { echo "Run setup.sh first (private/settings.env missing)." >&2; exit 1; }
[ -n "${1:-}" ] && [ -f "$1" ] || { echo "Usage: bash add-team.sh team.json" >&2; exit 1; }
st() { grep -E "^$1=" private/settings.env | tail -1 | cut -d= -f2- | sed -e "s/^'//" -e "s/'\$//" -e "s/'\\\\''/'/g"; }
URL="$(st URL)"; KEY="$(st SETUP_KEY)"
umask 077
node -e '
  const fs=require("fs"); const [u,k,f]=process.argv.slice(1);
  const body=fs.readFileSync(f,"utf8"); JSON.parse(body);
  fetch(u+"/__team",{method:"POST",headers:{"Content-Type":"application/json","X-Setup-Key":k},body})
    .then(r=>r.json()).then(j=>{
      if(!j.ok){console.error("FAILED: "+j.error);process.exit(1)}
      const lines=j.results.map(r=>r.error?("ERROR  "+(r.name||"?")+"  "+r.phone+"  — "+r.error):(r.status.toUpperCase()+"  "+r.name+"  "+r.phone+"  PIN "+r.pin));
      console.log(lines.join("\n"));
      fs.appendFileSync("private/team-pins.txt", new Date().toISOString().slice(0,16)+"\n"+lines.join("\n")+"\n\n");
    }).catch(e=>{console.error("FAILED: "+e.message);process.exit(1)});' "$URL" "$KEY" "$1"
