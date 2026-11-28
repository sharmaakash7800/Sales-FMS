// MGC Leave — server (Cloudflare Pages, advanced mode).
// All data lives in the D1 database bound as DB. Secrets (set by setup.sh):
//   DEVICE_PASS  device password shown on the lock screen
//   SECRET       random key used to sign cookies and hash PINs
//   BACKUP_KEY   key the Google Sheet backup script sends (read-only)
//   SETUP_KEY    key setup.sh uses to create / reset the Admin login
// Plain var: APP_NAME.
//
// Routes:
//   GET /__health  PUBLIC  {ok, app}
//   POST /__gate   device password -> 1-year device cookie
//   POST /__setup  X-Setup-Key -> create / reset an Admin login
//   POST /__team   X-Setup-Key -> add / update many team members at once (add-team.sh)
//   /manifest.webmanifest, /icons/*  PUBLIC  "Add to Home Screen" app icon
//   GET /backup    X-Backup-Key -> every table as JSON, PINs hidden (read-only)
//   POST /api      app data (device cookie + phone/PIN session)
//   everything else: static app files, only on an unlocked device

const DEV_COOKIE = "fdev", SES_COOKIE = "fses";
const DEV_DAYS = 365, SES_DAYS = 30;
const RO_TABS = { "Recruiters": 1, "Team": 1 };          // built from 👥 Team Members, never written directly
const ROLES = ["Admin", "Manager", "Member"];
const BIN_TAB = "Recycle Bin", LOG_TAB = "Activity Log";
const ADMIN_TABS = { "Settings": 1, "Holidays": 1 }; // only the Admin may change these

const te = new TextEncoder();
function J(o, status, extra) {
  const h = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  if (extra) for (const [k, v] of Object.entries(extra)) h.append(k, v);
  return new Response(JSON.stringify(o), { status: status || 200, headers: h });
}
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function b64u(buf) { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function randHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); }
function safeEq(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function sign(env, msg) {
  const k = await crypto.subtle.importKey("raw", te.encode(String(env.SECRET || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", k, te.encode(msg)));
}
async function pinHash(env, pin, salt) { salt = salt || randHex(8); return "h1$" + salt + "$" + (await sign(env, "pin|" + salt + "|" + pin)); }
async function pinOk(env, pin, stored) { const p = String(stored || "").split("$"); if (p.length !== 3) return false; return safeEq(await pinHash(env, pin, p[1]), stored); }
function cookies(req) { const o = {}; (req.headers.get("Cookie") || "").split(";").forEach((p) => { const i = p.indexOf("="); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }); return o; }
function cookie(name, val, days) { return name + "=" + val + "; Max-Age=" + Math.round(days * 86400) + "; Path=/; Secure; HttpOnly; SameSite=Lax"; }
function phone10(v) { const d = String(v == null ? "" : v).replace(/\D/g, ""); return d.length > 10 ? d.slice(-10) : d; }
function clip(v, n) { return String(v == null ? "" : v).trim().slice(0, n); }
function ist() { const d = new Date(Date.now() + 330 * 60000), p = (n) => String(n).padStart(2, "0"); return p(d.getUTCDate()) + "/" + p(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()); }
function appName(env) { return String(env.APP_NAME || "MGC Leave"); }

// ── simple in-memory rate limit (per Worker instance) ──────────────────────
const RL = new Map();
function rateOk(key, max, ms) {
  const now = Date.now(), e = RL.get(key);
  if (!e || now - e.t > ms) { RL.set(key, { t: now, n: 1 }); if (RL.size > 5000) RL.clear(); return true; }
  e.n++; return e.n <= max;
}

// ── device lock ─────────────────────────────────────────────────────────────
async function devCookieOk(req, env) {
  const v = cookies(req)[DEV_COOKIE]; if (!v || !env.DEVICE_PASS || !env.SECRET) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || +exp < Date.now() / 1000) return false;
  return safeEq(sig, await sign(env, "dev|" + exp + "|" + env.DEVICE_PASS));
}
async function devCookie(env) { const exp = Math.floor(Date.now() / 1000) + DEV_DAYS * 86400; return cookie(DEV_COOKIE, exp + "." + (await sign(env, "dev|" + exp + "|" + env.DEVICE_PASS)), DEV_DAYS); }
function gatePage(env, msg) {
  const n = esc(appName(env));
  return new Response('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + n + '</title><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icons/apple-180.png"><meta name="theme-color" content="#1f2937">' +
    '<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F4F2EC;display:flex;min-height:100vh;align-items:center;justify-content:center}' +
    'form{background:#fff;padding:28px 26px;border-radius:14px;box-shadow:0 6px 28px rgba(0,0,0,.08);width:300px}h1{font-size:18px;margin:0 0 4px}p{color:#6b7280;font-size:13px;margin:0 0 16px}' +
    'input{width:100%;box-sizing:border-box;padding:11px;border:1px solid #d1d5db;border-radius:8px;font-size:15px}button{margin-top:12px;width:100%;padding:11px;border:0;border-radius:8px;background:#1f2937;color:#fff;font-size:15px;cursor:pointer}' +
    '.e{color:#b91c1c;font-size:13px;margin-top:10px}</style></head><body><form method="post" action="/__gate"><h1>🔒 ' + n + '</h1><p>Enter the device password to unlock this device.</p>' +
    '<input type="password" name="password" autocomplete="current-password" autofocus required><button>Unlock</button>' + (msg ? '<div class="e">' + esc(msg) + '</div>' : '') + '</form></body></html>',
    { status: msg ? 401 : 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY" } });
}
async function handleGate(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "";
  if (!rateOk("gate:" + ip, 10, 10 * 60000)) return gatePage(env, "Too many tries. Wait 10 minutes.");
  let pw = "";
  const ct = req.headers.get("Content-Type") || "";
  try { if (ct.includes("json")) pw = (await req.json()).password; else pw = (await req.formData()).get("password"); } catch (e) {}
  if (!env.DEVICE_PASS || !safeEq(String(pw || ""), env.DEVICE_PASS)) return gatePage(env, "Wrong password.");
  return new Response(null, { status: 303, headers: { "Location": "/", "Set-Cookie": await devCookie(env), "Cache-Control": "no-store" } });
}

// ── sheet-style tables in D1 (row 1 = header) ──────────────────────────────
async function tabExists(env, tab) { return !!(await env.DB.prepare("SELECT 1 x FROM sheet_rows WHERE tab=?1 AND idx=1").bind(tab).first()); }
async function readTab(env, tab) {
  if (tab === "Recruiters" || tab === "Team") return synthTab(env, tab);
  const rs = await env.DB.prepare("SELECT idx,data FROM sheet_rows WHERE tab=?1 ORDER BY idx").bind(tab).all();
  if (!rs.results.length) return null;
  const max = rs.results[rs.results.length - 1].idx;
  const values = Array.from({ length: max }, () => []);
  for (const r of rs.results) values[r.idx - 1] = JSON.parse(r.data);
  const w = values.reduce((m, r) => Math.max(m, r.length), 0);
  return values.map((r) => { const a = r.slice(); while (a.length < w) a.push(""); return a; });
}
async function appendRows(env, tab, rows) {
  const m = await env.DB.prepare("SELECT COALESCE(MAX(idx),0) mx FROM sheet_rows WHERE tab=?1").bind(tab).first();
  if (!m || !m.mx) throw new Error('Tab "' + tab + '" not found');
  const st = rows.map((r, i) => env.DB.prepare("INSERT INTO sheet_rows(tab,idx,data) VALUES(?1,?2,?3)").bind(tab, m.mx + 1 + i, JSON.stringify((r || []).map((x) => (x == null ? "" : x)))));
  for (let i = 0; i < st.length; i += 50) await env.DB.batch(st.slice(i, i + 50));
  return rows.length;
}
async function setBlock(env, tab, row, col, values) {
  row = parseInt(row, 10); col = parseInt(col, 10);
  if (!(row >= 1) || !(col >= 1)) throw new Error("set: bad row/col");
  if (!(await tabExists(env, tab))) throw new Error('Tab "' + tab + '" not found');
  const n = (values || []).length; if (!n) return true;
  const rs = await env.DB.prepare("SELECT idx,data FROM sheet_rows WHERE tab=?1 AND idx>=?2 AND idx<=?3").bind(tab, row, row + n - 1).all();
  const have = {}; for (const r of rs.results) have[r.idx] = JSON.parse(r.data);
  const st = [];
  for (let i = 0; i < n; i++) {
    const idx = row + i, arr = have[idx] ? have[idx].slice() : [], vr = values[i] || [];
    for (let j = 0; j < vr.length; j++) { while (arr.length < col - 1 + j) arr.push(""); arr[col - 1 + j] = vr[j] == null ? "" : vr[j]; }
    st.push(env.DB.prepare("INSERT INTO sheet_rows(tab,idx,data) VALUES(?1,?2,?3) ON CONFLICT(tab,idx) DO UPDATE SET data=excluded.data").bind(tab, idx, JSON.stringify(arr)));
  }
  await env.DB.batch(st);
  return true;
}
async function delRow(env, b, who) {
  const vals = await readTab(env, b.tab);
  if (!vals) throw new Error('Tab "' + b.tab + '" not found');
  const head = (vals[0] || []).map((x) => String(x).trim());
  const where = b.by && typeof b.by === "object" ? b.by : (b.where || null);
  let row = 0;
  if (where && where.col) {
    const ci = head.indexOf(String(where.col)); if (ci < 0) throw new Error('Column "' + where.col + '" not found in tab "' + b.tab + '"');
    const want = String(where.value == null ? "" : where.value).trim(); if (!want) throw new Error("del: empty lookup value");
    for (let i = 1; i < vals.length; i++) if (String(vals[i][ci] == null ? "" : vals[i][ci]).trim() === want) { row = i + 1; break; }
    if (!row) throw new Error('No row in "' + b.tab + '" where ' + where.col + " = " + want);
  } else {
    row = parseInt(b.row, 10);
    if (!row || row < 2 || row > vals.length) throw new Error("del: need a valid row number");
  }
  const obj = {}; head.forEach((h, j) => { obj[h] = vals[row - 1][j]; });
  if (b.tab !== BIN_TAB && (await tabExists(env, BIN_TAB))) {
    const bh = ((await readTab(env, BIN_TAB))[0] || []).map((x) => String(x).trim().toLowerCase());
    const actor = typeof b.by === "string" ? b.by : (b.actor || who || "");
    await appendRows(env, BIN_TAB, [bh.map((k) => k === "deleted on" || k === "timestamp" ? ist() : k === "deleted by" || k === "by" ? String(actor) : k === "source tab" || k === "tab" ? b.tab : k === "row json" ? JSON.stringify(obj) : "")]);
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sheet_rows WHERE tab=?1 AND idx=?2").bind(b.tab, row),
    env.DB.prepare("UPDATE sheet_rows SET idx=-idx WHERE tab=?1 AND idx>?2").bind(b.tab, row),
    env.DB.prepare("UPDATE sheet_rows SET idx=(-idx)-1 WHERE tab=?1 AND idx<0").bind(b.tab),
  ]);
  return true;
}
async function addTab(env, tab, headers) {
  tab = clip(tab, 90); if (!tab) throw new Error("addTab: name required");
  if (RO_TABS[tab]) return true;
  if (!(await tabExists(env, tab))) await env.DB.prepare("INSERT OR IGNORE INTO sheet_rows(tab,idx,data) VALUES(?1,1,?2)").bind(tab, JSON.stringify(headers || [])).run();
  return true;
}
// update named columns of the row whose keyCol = key (row numbers can shift; ids do not)
async function setBy(env, tab, keyCol, key, obj) {
  const vals = await readTab(env, tab); if (!vals) throw new Error('Tab "' + tab + '" not found');
  const head = (vals[0] || []).map((x) => String(x).trim()), ci = head.indexOf(String(keyCol || ""));
  if (ci < 0) throw new Error('Column "' + keyCol + '" not found in "' + tab + '"');
  const want = String(key == null ? "" : key).trim(); if (!want) throw new Error("setBy: empty key");
  let r = -1; for (let i = 1; i < vals.length; i++) if (String(vals[i][ci]).trim() === want) { r = i; break; }
  if (r < 0) throw new Error("Not found: " + want);
  const arr = vals[r].slice();
  for (const [k, v] of Object.entries(obj || {})) { const c = head.indexOf(k); if (c < 0) throw new Error('Column "' + k + '" not found in "' + tab + '"'); arr[c] = v == null ? "" : String(v); }
  await env.DB.prepare("UPDATE sheet_rows SET data=?3 WHERE tab=?1 AND idx=?2").bind(tab, r + 1, JSON.stringify(arr)).run();
  return arr;
}
// append one row (given as {column: value}) with the next id, e.g. SL-00533
async function appendWithId(env, tab, idCol, prefix, width, obj) {
  const vals = await readTab(env, tab); if (!vals) throw new Error('Tab "' + tab + '" not found');
  const head = (vals[0] || []).map((x) => String(x).trim()), ci = head.indexOf(String(idCol || ""));
  if (ci < 0) throw new Error('Column "' + idCol + '" not found in "' + tab + '"');
  prefix = String(prefix || ""); width = Math.min(Math.max(parseInt(width, 10) || 5, 1), 10);
  let mx = 0; for (let i = 1; i < vals.length; i++) { const v = String(vals[i][ci] || ""); if (v.indexOf(prefix) === 0) { const n = parseInt(v.slice(prefix.length), 10); if (n > mx) mx = n; } }
  const id = prefix + String(mx + 1).padStart(width, "0");
  const row = head.map((h, j) => (j === ci ? id : obj && obj[h] != null ? String(obj[h]) : ""));
  await appendRows(env, tab, [row]);
  return id;
}
async function logAct(env, who, action, details) { try { if (await tabExists(env, LOG_TAB)) await appendRows(env, LOG_TAB, [[ist(), who, action, details || ""]]); } catch (e) {} }

// ── team members ────────────────────────────────────────────────────────────
async function members(env) { return (await env.DB.prepare("SELECT id,name,phone,pin_hash,role,lane,active,created_on,updated_on FROM team ORDER BY id").all()).results; }
async function synthTab(env, tab) {
  const m = await members(env);
  if (tab === "Team") return [["Name", "Lane", "Role", "Active"]].concat(m.map((x) => [x.name, x.lane, x.role, x.active ? "Yes" : "No"]));
  return [["Name", "Phone", "Lane", "Active"]].concat(m.filter((x) => /^\d+$/.test(x.lane)).map((x) => [x.name, x.phone, x.lane, x.active ? "Yes" : "No"]));
}
function levelOf(m) { return m.role === "Admin" ? "Admin" : m.role === "Manager" ? "Manager" : "Doer"; }
async function sessionCookie(env, m) { const exp = Math.floor(Date.now() / 1000) + SES_DAYS * 86400; return cookie(SES_COOKIE, m.id + "." + exp + "." + (await sign(env, "ses|" + m.id + "|" + exp + "|" + m.pin_hash)), SES_DAYS); }
async function sessionUser(req, env) {
  const v = cookies(req)[SES_COOKIE]; if (!v) return null;
  const [id, exp, sig] = v.split(".");
  if (!id || !exp || !sig || +exp < Date.now() / 1000) return null;
  const m = await env.DB.prepare("SELECT * FROM team WHERE id=?1").bind(+id).first();
  if (!m || !m.active) return null;
  return safeEq(sig, await sign(env, "ses|" + m.id + "|" + exp + "|" + m.pin_hash)) ? m : null;
}
function checkLane(l) { l = String(l == null ? "" : l).trim().toUpperCase(); if (l && !/^([1-9]|R[1-3])$/.test(l)) throw new Error("Lane must be blank, 1–9, or R1 / R2 / R3."); return l; }
async function teamSave(env, me, p) {
  const id = p.id ? parseInt(p.id, 10) : 0;
  const name = clip(p.name, 60).replace(/\s+/g, " "), phone = phone10(p.phone), pin = String(p.pin == null ? "" : p.pin).trim();
  const role = ROLES.indexOf(p.role) >= 0 ? p.role : "Member", lane = checkLane(p.lane), active = p.active === false || p.active === "No" ? 0 : 1;
  if (name.length < 2) throw new Error("Enter the name.");
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a valid 10-digit mobile number.");
  if (pin && !/^\d{4,8}$/.test(pin)) throw new Error("PIN must be 4 to 8 digits.");
  const all = await members(env);
  const cur = id ? all.find((x) => x.id === id) : null;
  if (id && !cur) throw new Error("Team member not found.");
  if (!id && !pin) throw new Error("Set a PIN for the new team member.");
  if (all.some((x) => x.id !== id && x.phone === phone)) throw new Error("This mobile number is already used by another team member.");
  if (all.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) throw new Error("Another team member already has this name.");
  if (cur && cur.role === "Admin" && cur.active && (role !== "Admin" || !active) && !all.some((x) => x.id !== id && x.role === "Admin" && x.active))
    throw new Error("Keep at least one active Admin.");
  if (cur && cur.id === me.id && !active) throw new Error("You cannot deactivate yourself.");
  const now = ist();
  if (cur) {
    const ph = pin ? await pinHash(env, pin) : cur.pin_hash;
    await env.DB.prepare("UPDATE team SET name=?1,phone=?2,pin_hash=?3,role=?4,lane=?5,active=?6,updated_on=?7 WHERE id=?8").bind(name, phone, ph, role, lane, active, now, id).run();
    await logAct(env, me.name, "Team member updated" + (pin ? " (PIN reset)" : ""), name + " · " + role + (lane ? " · lane " + lane : "") + (active ? "" : " · deactivated"));
  } else {
    await env.DB.prepare("INSERT INTO team(name,phone,pin_hash,role,lane,active,created_on,updated_on) VALUES(?1,?2,?3,?4,?5,?6,?7,?7)").bind(name, phone, await pinHash(env, pin), role, lane, active, now).run();
    await logAct(env, me.name, "Team member added", name + " · " + role + (lane ? " · lane " + lane : ""));
  }
  return true;
}

// ── /api ────────────────────────────────────────────────────────────────────
async function handleApi(req, env) {
  let b; try { b = JSON.parse(await req.text()); } catch (e) { return J({ ok: false, error: "Bad request" }, 400); }
  const op = b && b.op;
  try {
    if (op === "auth") {
      const ip = req.headers.get("CF-Connecting-IP") || "", ph = phone10(b.phone || b.email);
      if (!rateOk("auth:" + ip, 20, 10 * 60000) || !rateOk("authp:" + ph, 8, 10 * 60000)) return J({ ok: false, error: "Too many tries — wait 10 minutes." });
      const m = await env.DB.prepare("SELECT * FROM team WHERE phone=?1").bind(ph).first();
      if (!m || !m.active || !(await pinOk(env, String(b.pin || "").trim(), m.pin_hash))) return J({ ok: false, error: "Phone or PIN incorrect" });
      const u = { name: m.name, level: levelOf(m), role: m.role, phone: m.phone };
      return J({ ok: true, data: u, user: u }, 200, { "Set-Cookie": await sessionCookie(env, m) });
    }
    if (op === "logout") return J({ ok: true, data: true }, 200, { "Set-Cookie": cookie(SES_COOKIE, "", 0) });
    const me = await sessionUser(req, env);
    if (!me) return J({ ok: false, error: "Your login has expired — please sign in again." });
    let data;
    const guard = (t) => { if (ADMIN_TABS[t] && me.role !== "Admin") throw new Error("Only the Admin can change " + t + "."); };
    switch (op) {
      case "setBy": guard(b.tab); if (RO_TABS[b.tab]) throw new Error("Use 👥 Team Members to change the team."); data = await setBy(env, b.tab, b.keyCol, b.key, b.values); break;
      case "appendWithId": guard(b.tab); if (RO_TABS[b.tab]) throw new Error("Use 👥 Team Members to change the team."); data = await appendWithId(env, b.tab, b.idCol, b.prefix, b.width, b.values); break;
      case "read": { const v = await readTab(env, b.tab); if (!v) throw new Error('Tab "' + b.tab + '" not found'); data = v; break; }
      case "readMany": {
        data = [];
        for (const t of b.tabs || []) { const v = await readTab(env, t); if (!v) throw new Error('Tab "' + t + '" not found'); data.push({ tab: t, values: v }); }
        break;
      }
      case "listTabs": data = (await env.DB.prepare("SELECT DISTINCT tab FROM sheet_rows ORDER BY tab").all()).results.map((r) => r.tab); break;
      case "append": guard(b.tab); if (RO_TABS[b.tab]) throw new Error("Use 👥 Team Members to change the team."); data = await appendRows(env, b.tab, b.rows || []); break;
      case "set": guard(b.tab); if (RO_TABS[b.tab]) throw new Error("Use 👥 Team Members to change the team."); data = await setBlock(env, b.tab, b.row, b.col, b.values); break;
      case "del": guard(b.tab); if (RO_TABS[b.tab]) throw new Error("Use 👥 Team Members to change the team."); data = await delRow(env, b, me.name); break;
      case "batch": {
        data = [];
        for (const o of b.ops || []) {
          if (RO_TABS[o.tab]) throw new Error("Use 👥 Team Members to change the team.");
          guard(o.tab);
          if (o.op === "set") data.push(await setBlock(env, o.tab, o.row, o.col, o.values));
          else if (o.op === "append") data.push(await appendRows(env, o.tab, o.rows || []));
          else if (o.op === "del") data.push(await delRow(env, o, me.name));
          else if (o.op === "setBy") data.push(await setBy(env, o.tab, o.keyCol, o.key, o.values));
          else throw new Error("batch supports set/append/del/setBy only");
        }
        break;
      }
      case "addTab": if (me.role !== "Admin") throw new Error("Only the Admin can add tables."); data = await addTab(env, b.tab, b.headers); break;
      case "upload": throw new Error("File uploads are switched off in this app — paste a link instead.");
      case "teamList":
        if (me.role !== "Admin") throw new Error("Only the Admin can manage team members.");
        data = (await members(env)).map((x) => ({ id: x.id, name: x.name, phone: x.phone, role: x.role, lane: x.lane, active: !!x.active, me: x.id === me.id, updated: x.updated_on }));
        break;
      case "teamSave":
        if (me.role !== "Admin") throw new Error("Only the Admin can manage team members.");
        data = await teamSave(env, me, b); break;
      default: throw new Error("Unknown op: " + op);
    }
    return J({ ok: true, data });
  } catch (e) { return J({ ok: false, error: e.message || String(e) }); }
}

// ── candidate tests (public) ────────────────────────────────────────────────

// ── backup (read-only, PINs hidden) ─────────────────────────────────────────
async function handleBackup(req, env) {
  const key = req.headers.get("X-Backup-Key") || "";
  if (!env.BACKUP_KEY || !safeEq(key, env.BACKUP_KEY)) return J({ ok: false, error: "Wrong backup key" }, 403);
  const tabs = [];
  const names = (await env.DB.prepare("SELECT DISTINCT tab FROM sheet_rows ORDER BY tab").all()).results.map((r) => r.tab);
  for (const t of names) tabs.push({ name: t, values: await readTab(env, t) });
  tabs.push({ name: "Team Members", values: [["Name", "Mobile", "PIN", "Role", "Lane", "Active", "Added On", "Updated On"]]
    .concat((await members(env)).map((m) => [m.name, m.phone, "(hidden)", m.role, m.lane, m.active ? "Yes" : "No", m.created_on || "", m.updated_on || ""])) });
  return J({ ok: true, app: appName(env), at: ist(), tabs });
}

// ── bulk add / update team members (setup tools only) ───────────────────────
async function handleTeamBulk(req, env) {
  const key = req.headers.get("X-Setup-Key") || "";
  if (!env.SETUP_KEY || !safeEq(key, env.SETUP_KEY)) return J({ ok: false, error: "Wrong setup key" }, 403);
  let b; try { b = await req.json(); } catch (e) { return J({ ok: false, error: "Bad JSON" }, 400); }
  const list = Array.isArray(b.members) ? b.members.slice(0, 200) : [];
  if (!list.length) return J({ ok: false, error: "members: [] is empty" }, 400);
  const me = { id: 0, name: "Setup" }, out = [];
  for (const x of list) {
    const phone = phone10(x.phone);
    try {
      const cur = await env.DB.prepare("SELECT * FROM team WHERE phone=?1").bind(phone).first();
      let pin = String(x.pin == null ? "" : x.pin).trim();
      if (!cur && !pin) { pin = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)); }
      await teamSave(env, me, { id: cur ? cur.id : 0, name: x.name || (cur && cur.name), phone, pin,
        role: x.role || (cur ? cur.role : "Member"), lane: x.lane != null ? x.lane : (cur ? cur.lane : ""),
        active: x.active != null ? x.active : (cur ? !!cur.active : true) });
      out.push({ name: clip(x.name || (cur && cur.name), 60), phone, pin: pin || "(unchanged)", status: cur ? "updated" : "added" });
    } catch (e) { out.push({ name: clip(x.name, 60), phone, error: e.message }); }
  }
  return J({ ok: true, results: out });
}

// ── first Admin / Admin PIN reset (setup.sh only) ───────────────────────────
async function handleSetup(req, env) {
  const key = req.headers.get("X-Setup-Key") || "";
  if (!env.SETUP_KEY || !safeEq(key, env.SETUP_KEY)) return J({ ok: false, error: "Wrong setup key" }, 403);
  let b; try { b = await req.json(); } catch (e) { return J({ ok: false, error: "Bad JSON" }, 400); }
  const phone = phone10(b.phone), pin = String(b.pin || "").trim(), name = clip(b.name || "Admin", 60) || "Admin";
  if (!/^[6-9]\d{9}$/.test(phone)) return J({ ok: false, error: "Admin mobile must be a 10-digit Indian mobile number." }, 400);
  if (!/^\d{4,8}$/.test(pin)) return J({ ok: false, error: "Admin PIN must be 4 to 8 digits." }, 400);
  const now = ist(), cur = await env.DB.prepare("SELECT id FROM team WHERE phone=?1").bind(phone).first();
  if (cur) await env.DB.prepare("UPDATE team SET pin_hash=?1, role='Admin', active=1, updated_on=?2 WHERE id=?3").bind(await pinHash(env, pin), now, cur.id).run();
  else await env.DB.prepare("INSERT INTO team(name,phone,pin_hash,role,lane,active,created_on,updated_on) VALUES(?1,?2,?3,'Admin','',1,?4,?4)").bind(name, phone, await pinHash(env, pin), now).run();
  const n = await env.DB.prepare("SELECT COUNT(*) c FROM team").first();
  return J({ ok: true, admin: cur ? "reset" : "created", members: n.c });
}

async function serveStatic(req, env) {
  const r = await env.ASSETS.fetch(req);
  const h = new Headers(r.headers);
  h.set("Cache-Control", "no-cache"); h.set("X-Frame-Options", "DENY"); h.set("Referrer-Policy", "same-origin"); h.set("X-Content-Type-Options", "nosniff");
  return new Response(r.body, { status: r.status, headers: h });
}

// ── public leave form (no device password, no login) ────────────────────────
const LEAVE_TAB = "Leaves";
function istAt(ms) { const d = new Date(ms + 330 * 60000), p = (n) => String(n).padStart(2, "0"); return p(d.getUTCDate()) + "/" + p(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()); }
function dmyKey(ms) { return istAt(ms).slice(0, 10); }
async function readSettings(env) {
  const v = (await readTab(env, "Settings")) || [];
  const o = {}; for (let i = 1; i < v.length; i++) if (v[i][0]) o[String(v[i][0]).trim()] = String(v[i][1] == null ? "" : v[i][1]);
  const h = (await readTab(env, "Holidays")) || []; o._hol = {};
  for (let i = 1; i < h.length; i++) { const m = String(h[i][0] || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) o._hol[String(m[1]).padStart(2, "0") + "/" + String(m[2]).padStart(2, "0") + "/" + m[3]] = 1; }
  return o;
}
function listOf(v) { return String(v || "").split("|").map((x) => x.trim()).filter(Boolean); }
// add working hours (IST), skipping the weekly off day and holidays
function addWorkHours(ms, hours, set) {
  const start = (() => { const m = String(set["Work Start"] || "09:00").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : 540; })();
  const len = Math.max(1, parseFloat(set["Work Hours"]) || 10) * 60;
  const off = String(set["Weekly Off"] || "Sunday").toLowerCase(), days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  let need = Math.max(0, parseFloat(hours) || 0) * 60, t = ms, guard = 0;
  const isOff = (x) => { const d = new Date(x + 330 * 60000); return off.indexOf(days[d.getUTCDay()]) >= 0 || !!(set._hol || {})[dmyKey(x)]; };
  const dayStart = (x) => { const d = new Date(x + 330 * 60000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 330 * 60000; };
  while (guard++ < 1000) {
    const ds = dayStart(t), s0 = ds + start * 60000, e0 = s0 + len * 60000;
    if (isOff(t) || t >= e0) { t = dayStart(t + 86400000) + start * 60000; continue; }
    if (t < s0) t = s0;
    const room = (e0 - t) / 60000;
    if (need <= room) return t + need * 60000;
    need -= room; t = dayStart(t + 86400000) + start * 60000;
  }
  return t;
}
async function buddyTok(env, id) { return (await sign(env, "buddy|" + id)).slice(0, 16); }
function isoToDmy(v) { const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; }
function dmyNum(v) { const m = String(v || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? +(m[3] + m[2] + m[1]) : 0; }
function normId(x) { return String(x || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
async function findLeave(env, id, prefix) {
  const v = await readTab(env, LEAVE_TAB); if (!v) throw new Error("Leave table missing");
  const h = v[0].map((x) => String(x).trim()), ci = h.indexOf("Leave ID");
  let want = normId(id); if (/^\d+$/.test(want)) want = normId(prefix || "MGC-LEAVE") + want;
  for (let i = 1; i < v.length; i++) if (normId(v[i][ci]) === want) { const o = {}; h.forEach((k, j) => (o[k] = v[i][j] == null ? "" : String(v[i][j]))); return o; }
  return null;
}
async function handleLeavePublic(req, env) {
  let b; try { b = await req.json(); } catch (e) { return J({ ok: false, error: "Bad request" }, 400); }
  const ip = req.headers.get("CF-Connecting-IP") || "";
  if (!rateOk("lp:" + ip, 80, 10 * 60000)) return J({ ok: false, error: "Too many requests — please wait a few minutes." }, 429);
  try {
    const set = await readSettings(env);
    if (b.op === "meta") return J({ ok: true, data: { app: appName(env), approvers: listOf(set.Approvers), policies: set.Policies || "", company: set.Company || "" } });
    if (b.op === "submit") {
      if (!rateOk("ls:" + ip, 8, 10 * 60000)) return J({ ok: false, error: "Too many requests — please wait a few minutes." }, 429);
      const f = b.f || {}, t = (k, n) => clip(String(f[k] == null ? "" : f[k]).replace(/\s+/g, " "), n);
      const name = t("name", 60), email = t("email", 80).toLowerCase(), mobile = phone10(f.mobile), desc = clip(String(f.desc || "").trim(), 600);
      const days = parseFloat(f.days), from = isoToDmy(f.from), to = isoToDmy(f.to), approver = t("approver", 60), buddy = t("buddy", 60), bmob = phone10(f.buddyMobile), bmail = t("buddyEmail", 80).toLowerCase();
      if (name.length < 2) throw new Error("Enter your name.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Enter a valid email.");
      if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error("Enter your 10-digit mobile number.");
      if (desc.length < 3) throw new Error("Write the reason for leave.");
      if (!(days > 0 && days <= 90 && Math.round(days * 2) === days * 2)) throw new Error("Number of days must be like 0.5, 1, 1.5, 2 …");
      if (!from || !to) throw new Error("Choose the leave dates.");
      if (dmyNum(to) < dmyNum(from)) throw new Error("The end date is before the start date.");
      const yNow = new Date(Date.now() + 330 * 60000).getUTCFullYear(), yF = +from.slice(6), yT = +to.slice(6);
      if (yF < yNow - 1 || yT > yNow + 1) throw new Error("Please check the year of the leave dates.");
      if (listOf(set.Approvers).indexOf(approver) < 0) throw new Error("Choose your approver (HOD) from the list.");
      if (buddy.length < 2) throw new Error("Enter your buddy's name (who will do your work).");
      if (bmob && !/^[6-9]\d{9}$/.test(bmob)) throw new Error("Buddy mobile must be 10 digits.");
      const now = Date.now();
      const row = { "Created On": istAt(now), Email: email, Name: name, Mobile: mobile, Description: desc, Days: String(days), From: from, To: to, Approver: approver,
        Buddy: buddy, "Buddy Mobile": bmob, "Buddy Email": bmail, "HOD Planned": istAt(addWorkHours(now, set["HOD TAT Hours"] || 4, set)), "Leave Status": "Pending HOD", Source: "Form", "Updated On": istAt(now), "Updated By": name };
      const id = await appendWithId(env, LEAVE_TAB, "Leave ID", set["Leave ID Prefix"] || "MGC-LEAVE", 3, row);
      await logAct(env, name, "Leave requested", id + " · " + from + " to " + to + " · " + days + " day(s) · approver " + approver);
      const origin = new URL(req.url).origin;
      return J({ ok: true, data: { id, buddyLink: origin + "/leave?b=" + encodeURIComponent(id) + "." + (await buddyTok(env, id)) } });
    }
    if (b.op === "status") {
      if (!rateOk("lst:" + ip, 20, 10 * 60000)) return J({ ok: false, error: "Too many tries — please wait a few minutes." }, 429);
      if (!String(b.id || "").trim()) throw new Error("Enter your Leave ID (for example MGC-LEAVE2131).");
      const L = await findLeave(env, b.id, set["Leave ID Prefix"]);
      if (!L) throw new Error("No leave found with ID " + String(b.id).trim() + ". Check the ID you got after applying (for example MGC-LEAVE2131).");
      if (L.Email.toLowerCase() !== String(b.email || "").trim().toLowerCase()) throw new Error("This Leave ID was applied with a different email. Enter the same email you used in the form.");
      const keys = ["Leave ID", "Created On", "Name", "Days", "From", "To", "Approver", "Buddy", "Buddy Status", "HOD Status", "HOD Remark", "HR Status", "HR Remark", "Leave Status"];
      const o = {}; keys.forEach((k) => (o[k] = L[k] || "")); return J({ ok: true, data: o });
    }
    if (b.op === "buddyGet" || b.op === "buddySet") {
      const [id, tok] = String(b.key || "").split(".");
      if (!id || !tok || !safeEq(tok, await buddyTok(env, id))) throw new Error("This link is not valid.");
      const L = await findLeave(env, id); if (!L) throw new Error("Leave not found.");
      if (b.op === "buddyGet") { const o = {}; ["Leave ID", "Name", "Description", "Days", "From", "To", "Buddy", "Buddy Status", "Leave Status"].forEach((k) => (o[k] = L[k] || "")); return J({ ok: true, data: o }); }
      if (L["Buddy Status"]) throw new Error("You already answered: " + L["Buddy Status"] + ".");
      const yes = b.answer === "yes";
      await setBy(env, LEAVE_TAB, "Leave ID", id, { "Buddy Status": yes ? "Confirmed" : "Rejected", "Buddy On": istAt(Date.now()), "Buddy Remark": clip(String(b.remark || ""), 300) });
      await logAct(env, L.Buddy || "Buddy", yes ? "Buddy confirmed" : "Buddy rejected", id + " · " + L.Name);
      return J({ ok: true, data: true });
    }
    return J({ ok: false, error: "Unknown request" }, 400);
  } catch (e) { return J({ ok: false, error: e.message || String(e) }); }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (!env.DB) return J({ ok: false, error: "Database not connected (D1 binding DB missing)." }, 500);
    if (p === "/__health") return J({ ok: true, app: appName(env), ready: !!(env.SECRET && env.DEVICE_PASS) });
    if (p === "/backup") return handleBackup(req, env);
    if (p === "/__setup" && req.method === "POST") return handleSetup(req, env);
    if (p === "/__team" && req.method === "POST") return handleTeamBulk(req, env);
    if (p === "/manifest.webmanifest" || p.startsWith("/icons/")) return serveStatic(req, env);
    if (p === "/__gate" && req.method === "POST") return handleGate(req, env);
    if (p === "/leave" || p === "/leave/" || p === "/leave.html") return serveStatic(req, env);
    if (p === "/lapi" && req.method === "POST") return handleLeavePublic(req, env);
    if (!(await devCookieOk(req, env))) {
      if (p === "/api") return J({ ok: false, error: "This device is locked — reload the page and enter the device password." }, 401);
      return gatePage(env, "");
    }
    if (p === "/api" && req.method === "POST") return handleApi(req, env);
    if (p === "/_worker.js" || p.endsWith(".gs") || p.endsWith(".sql") || p.endsWith(".toml")) return new Response("Not found", { status: 404 });
    return serveStatic(req, env);
  },
};
