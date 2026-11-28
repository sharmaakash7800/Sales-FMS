/* MGC Leave — approver app. Leaves come from the public form (/leave). HOD approves, then HR approves.
   Times are "dd/mm/yyyy hh:mm:ss" in India time (IST). */
(function () {
  "use strict";
  var APP = "__APP_NAME__";
  var S = { user: null, leaves: [], settings: {}, holidays: {}, view: "work", f: { q: "", st: "", month: "", appr: "" }, rep: { year: "" } };
  var $ = function (id) { return document.getElementById(id); };

  // ── helpers ────────────────────────────────────────────────────────────────
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function p2(n) { return String(n).padStart(2, "0"); }
  var IST = 330 * 60000, DAY = 86400000;
  function fmt(ms, noTime) { if (ms == null || isNaN(ms)) return ""; var d = new Date(ms + IST); var s = p2(d.getUTCDate()) + "/" + p2(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); return noTime ? s : s + " " + p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes()) + ":" + p2(d.getUTCSeconds()); }
  function parse(s) { var m = String(s || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/); if (!m) return null; return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - IST; }
  function now() { return Date.now(); }
  function dayStart(ms) { var d = new Date(ms + IST); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - IST; }
  function dur(ms) { ms = Math.abs(ms); var h = Math.floor(ms / 3600000), d = Math.floor(h / 24); h = h % 24; var m = Math.floor(ms % 3600000 / 60000); return d ? d + "d " + h + "h" : h ? h + "h " + m + "m" : m + "m"; }
  function toast(msg, err) { var t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, err ? 5000 : 2500); }
  function low(s) { return String(s || "").trim().toLowerCase(); }
  function same(a, b) { return low(a) && low(a) === low(b); }
  function api(body) {
    return fetch("/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" })
      .then(function (r) { if (r.status === 401) { location.reload(); throw new Error("Device locked"); } return r.json(); })
      .then(function (j) { if (!j.ok) { if (/login has expired/i.test(j.error || "")) { S.user = null; save(); render(); } throw new Error(j.error || "Error"); } return j.data; });
  }
  function save() { try { if (S.user) localStorage.setItem("lv_user", JSON.stringify(S.user)); else localStorage.removeItem("lv_user"); } catch (e) {} }
  function sel(id, opts, val, blank, labels) {
    return '<select id="' + id + '" style="width:auto;max-width:220px">' + (blank != null ? '<option value="">' + esc(blank) + "</option>" : "") +
      opts.map(function (o) { return '<option value="' + esc(o) + '"' + (o === val ? " selected" : "") + ">" + esc(labels && labels[o] || o) + "</option>"; }).join("") + "</select>";
  }
  function modal(html) { var d = document.createElement("div"); d.className = "modal"; d.innerHTML = '<div class="box">' + html + "</div>"; d.onclick = function (e) { if (e.target === d) d.remove(); }; document.body.appendChild(d); return d; }

  // working hours (same rule as the server): Work Start, Work Hours, Weekly Off, Holidays
  function isOff(ms) { var d = new Date(ms + IST); return low(S.settings["Weekly Off"] || "Sunday").indexOf(["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][d.getUTCDay()]) >= 0 || !!S.holidays[fmt(ms, true)]; }
  function addWorkHours(ms, hours) {
    var m = String(S.settings["Work Start"] || "09:00").match(/^(\d{1,2}):(\d{2})/), start = m ? +m[1] * 60 + +m[2] : 540, len = Math.max(1, parseFloat(S.settings["Work Hours"]) || 10) * 60;
    var need = Math.max(0, parseFloat(hours) || 0) * 60, t = ms, g = 0;
    while (g++ < 1000) {
      var s0 = dayStart(t) + start * 60000, e0 = s0 + len * 60000;
      if (isOff(t) || t >= e0) { t = dayStart(t + DAY) + start * 60000; continue; }
      if (t < s0) t = s0;
      var room = (e0 - t) / 60000; if (need <= room) return t + need * 60000;
      need -= room; t = dayStart(t + DAY) + start * 60000;
    }
    return t;
  }

  // ── data ───────────────────────────────────────────────────────────────────
  function rowsToObjs(v) { var h = (v[0] || []).map(function (x) { return String(x).trim(); }); return v.slice(1).filter(function (r) { return r.some(function (c) { return String(c).trim(); }); }).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = r[i] == null ? "" : String(r[i]); }); return o; }); }
  function load() {
    return api({ op: "readMany", tabs: ["Leaves", "Settings", "Holidays"] }).then(function (d) {
      var t = {}; d.forEach(function (x) { t[x.tab] = rowsToObjs(x.values); });
      S.leaves = t.Leaves; PK = null; S.settings = {}; t.Settings.forEach(function (r) { S.settings[r.Key] = r.Value; });
      S.holidays = {}; t.Holidays.forEach(function (r) { var ms = parse(r.Date); if (ms != null) S.holidays[fmt(ms, true)] = r.Holiday || "Holiday"; });
      S.loaded = now();
    });
  }
  function approvers() { return String(S.settings.Approvers || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean); }
  function hrName() { return S.settings["HR Approver"] || ""; }
  function me() { return S.user ? S.user.name : ""; }
  function isAdmin() { return S.user && S.user.role === "Admin"; }
  function isMgr() { return S.user && (S.user.role === "Admin" || S.user.role === "Manager"); }
  function isHR() { return isAdmin() || same(me(), hrName()); }
  function stage(L) { var s = L["Leave Status"]; return s === "Pending HOD" ? "HOD" : s === "Pending HR" ? "HR" : ""; }
  function pending() {
    return S.leaves.filter(function (L) { return stage(L); }).map(function (L) {
      var st = stage(L);
      return { L: L, st: st, who: st === "HOD" ? L.Approver : hrName(), planned: parse(L[st + " Planned"]) };
    }).sort(function (a, b) { return (a.planned || 9e15) - (b.planned || 9e15); });
  }
  function mine(t) { return t.st === "HOD" ? same(t.who, me()) : isHR(); }
  function badge(s) { var c = /^Approved/.test(s) ? "b-won" : /^Not/.test(s) ? "b-lost" : /Cancel/.test(s) ? "b-cancelled" : "b-open"; return '<span class="badge ' + c + '">' + esc(s || "—") + "</span>"; }
  function dueText(pl) {
    if (pl == null) return "";
    var d = now() - pl;
    return d > 0 ? '<span class="late">' + dur(d) + " late</span>" : '<span class="due">due in ' + dur(d) + "</span>";
  }
  function days(L) { var n = parseFloat(L.Days); return isNaN(n) ? 0 : n; }
  function dates(L) { return L.From === L.To ? L.From : L.From + " → " + L.To; }

  // ── render ─────────────────────────────────────────────────────────────────
  function render() {
    var root = $("app");
    if (!S.user) { root.innerHTML = loginHtml(); bindLogin(); return; }
    var my = pending().filter(mine);
    var tabs = [["work", "My Approvals" + (my.length ? '<span class="n">' + my.length + "</span>" : "")], ["onleave", "On Leave"], ["all", "All Leaves"]];
    if (isMgr()) tabs.push(["month", "This Month"], ["pend", "All Pending"], ["rep", "Reports"]);
    if (isAdmin()) tabs.push(["settings", "Settings"]);
    root.innerHTML = '<header><h1>' + esc(APP) + '</h1><span class="who">' + esc(me()) + " · " + esc(S.user.role) + '</span><button id="rf" title="Refresh">⟳</button><button id="lo">Sign out</button></header>' +
      "<nav>" + tabs.map(function (t) { return '<button data-v="' + t[0] + '" class="' + (S.view === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + '</nav><main id="main"></main>';
    root.querySelectorAll("nav button").forEach(function (b) { b.onclick = function () { S.view = b.dataset.v; render(); }; });
    $("lo").onclick = function () { api({ op: "logout" }).catch(function () {}); S.user = null; save(); render(); };
    $("rf").onclick = function () { load().then(render).then(function () { toast("Updated"); }).catch(function (e) { toast(e.message, true); }); };
    ({ month: viewMonth, work: viewWork, onleave: viewOn, all: viewAll, pend: viewPend, rep: viewRep, settings: viewSettings }[S.view] || viewWork)($("main"));
  }
  function loginHtml() {
    return '<div class="login card"><h2>' + esc(APP) + '</h2><p class="mut small">For approvers (HOD / HR). Employees apply here: <a href="/leave">leave form</a>.</p>' +
      '<label>Mobile number</label><input id="ph" inputmode="numeric" maxlength="10" autocomplete="username"><label>PIN</label><input id="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password">' +
      '<div style="margin-top:14px"><button class="btn" id="go" style="width:100%">Sign in</button></div><p id="er" class="late small"></p></div>';
  }
  function bindLogin() {
    var go = function () { $("go").disabled = true; $("er").textContent = "";
      api({ op: "auth", phone: $("ph").value, pin: $("pin").value }).then(function (u) { S.user = u; save(); return load(); }).then(function () { S.view = "work"; render(); })
        .catch(function (e) { $("er").textContent = e.message; $("go").disabled = false; }); };
    $("go").onclick = go; $("pin").onkeydown = function (e) { if (e.key === "Enter") go(); };
  }

  function card(t, showWho) {
    var L = t.L, late = t.planned != null && t.planned < now();
    var bud = L["Buddy Status"] === "Confirmed" ? '<span class="ontime">✓ confirmed</span>' : L["Buddy Status"] === "Rejected" ? '<span class="late">✗ rejected</span>' : '<span class="mut">not confirmed yet</span>';
    return '<div class="task ' + (late ? "l" : "") + '"><div class="grow"><div class="t">' + esc(L.Name) + ' <span class="mut small">· ' + esc(L.Days) + " day(s) · " + esc(dates(L)) + "</span></div>" +
      "<div>" + esc(L.Description).slice(0, 200) + "</div>" +
      '<div class="small mut">' + esc(L["Leave ID"]) + (L.Mobile ? ' · <a href="tel:' + esc(L.Mobile) + '">' + esc(L.Mobile) + "</a>" : "") + " · buddy " + esc(L.Buddy || "—") + " " + bud + "</div>" +
      '<div class="small">' + (t.st === "HOD" ? "HOD approval" : "HR approval (HOD " + esc(L.Approver) + " approved)") + " · " + dueText(t.planned) + (showWho ? " · <b>" + esc(t.who || "—") + "</b>" : "") + "</div></div>" +
      '<div class="row" style="flex-direction:column;align-items:stretch"><button class="btn ok" data-ok="' + esc(L["Leave ID"]) + '">Approve</button><button class="btn sec" data-no="' + esc(L["Leave ID"]) + '">Not approve</button><button class="btn ghost" data-open="' + esc(L["Leave ID"]) + '">Details</button></div></div>';
  }
  function bindCards(m) {
    m.querySelectorAll("[data-ok]").forEach(function (b) { b.onclick = function () { decide(find(b.dataset.ok), true); }; });
    m.querySelectorAll("[data-no]").forEach(function (b) { b.onclick = function () { decide(find(b.dataset.no), false); }; });
    m.querySelectorAll("[data-open]").forEach(function (b) { b.onclick = function () { openLeave(find(b.dataset.open)); }; });
  }
  function find(id) { return S.leaves.find(function (L) { return L["Leave ID"] === id; }); }

  function viewWork(m) {
    var my = pending().filter(mine);
    m.innerHTML = '<div class="card row"><div class="grow"><b>Leave form link for employees</b><div class="small mut">' + esc(location.origin) + '/leave</div></div><button class="btn sec" id="cp">Copy link</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent("Apply for leave here: " + location.origin + "/leave") + '">Share on WhatsApp</a></div>' +
      (my.length ? "<h3>Waiting for your approval (" + my.length + ")</h3>" + my.map(function (t) { return card(t); }).join("") : '<div class="card empty">🎉 No leave is waiting for your approval.</div>');
    $("cp").onclick = function () { try { navigator.clipboard.writeText(location.origin + "/leave"); toast("Link copied"); } catch (e) { toast(location.origin + "/leave"); } };
    bindCards(m);
  }
  function viewPend(m) {
    var all = pending(), who = S.f.pw || "";
    var people = {}; all.forEach(function (t) { var k = t.who || "—"; people[k] = (people[k] || 0) + 1; });
    var list = who ? all.filter(function (t) { return (t.who || "—") === who; }) : all;
    m.innerHTML = '<div class="card row"><h2 class="grow" style="margin:0">All pending approvals</h2>' + sel("pw", Object.keys(people).sort(), who, "Everyone (" + all.length + ")", null) + "</div>" +
      (list.length ? list.map(function (t) { return card(t, true); }).join("") : '<div class="card empty">Nothing pending.</div>');
    $("pw").onchange = function () { S.f.pw = this.value; render(); };
    bindCards(m);
  }

  function decide(L, yes) {
    if (!L) return;
    var st = stage(L); if (!st) return toast("This leave is already decided.", true);
    if (st === "HOD" && !same(L.Approver, me()) && !isMgr()) return toast("This leave is for " + L.Approver + " to approve.", true);
    if (st === "HR" && !isHR()) return toast("Only HR (" + hrName() + ") approves this step.", true);
    var d = modal("<h2>" + (yes ? "Approve" : "Not approve") + " · " + esc(L.Name) + '</h2><p class="mut small">' + esc(L["Leave ID"]) + " · " + esc(L.Days) + " day(s) · " + esc(dates(L)) + " · " + (st === "HOD" ? "HOD step" : "HR step") + "</p>" +
      "<label>Remark" + (yes ? " (optional)" : " *") + '</label><textarea id="rm"></textarea><div class="row" style="margin-top:14px"><button class="btn ' + (yes ? "ok" : "bad") + '" id="sv">' + (yes ? "Approve" : "Not approve") + '</button><button class="btn sec" id="cn">Cancel</button></div>');
    $("cn").onclick = function () { d.remove(); };
    $("sv").onclick = function () {
      var rm = $("rm").value.trim(); if (!yes && !rm) return toast("Write the reason.", true);
      var t = now(), T = fmt(t), v = {}, status = yes ? "Approved" : "Not Approved";
      if (st === "HOD") {
        v["HOD Actual"] = T; v["HOD Status"] = status; v["HOD Remark"] = rm;
        if (!yes) v["Leave Status"] = "Not Approved";
        else if (same(L.Approver, hrName())) { v["HR Planned"] = T; v["HR Actual"] = T; v["HR Status"] = "Approved"; v["HR By"] = me(); v["Leave Status"] = "Approved"; }
        else { v["HR Planned"] = fmt(addWorkHours(t, S.settings["HR TAT Hours"] || 4)); v["Leave Status"] = "Pending HR"; }
      } else { v["HR Actual"] = T; v["HR Status"] = status; v["HR Remark"] = rm; v["HR By"] = me(); v["Leave Status"] = status; }
      v["Updated On"] = T; v["Updated By"] = me();
      this.disabled = true;
      api({ op: "batch", ops: [{ op: "setBy", tab: "Leaves", keyCol: "Leave ID", key: L["Leave ID"], values: v },
        { op: "append", tab: "Activity Log", rows: [[T, me(), st + " " + status, L["Leave ID"] + " · " + L.Name + (rm ? " · " + rm : "")]] }] })
        .then(function () { Object.keys(v).forEach(function (k) { L[k] = v[k]; }); d.remove(); render(); toast(status); })
        .catch(function (e) { toast(e.message, true); $("sv").disabled = false; });
    };
  }
  function openLeave(L) {
    if (!L) return;
    var row = function (k, v) { return '<div><span class="mut small">' + esc(k) + "</span><br>" + v + "</div>"; };
    var step = function (n, who, pl, ac, st, rm) { var p = parse(pl), a = parse(ac); return '<div class="s ' + (st === "Approved" ? "done" : /^Not/.test(st) ? "can" : stage(L) === n ? "cur" : "") + '"><b>' + n + "</b> · " + esc(who || "—") + '<div class="small">' + (st ? esc(st) + (a != null ? " " + esc(fmt(a).slice(0, 16)) : "") + " · " : "") + (p != null ? "planned " + esc(fmt(p).slice(0, 16)) + (a != null ? (a > p ? ' · <span class="late">' + dur(a - p) + " late</span>" : ' · <span class="ontime">on time</span>') : stage(L) === n ? " · " + dueText(p) : "") : "") + "</div>" + (rm ? '<div class="small mut">“' + esc(rm) + "”</div>" : "") + "</div>"; };
    var d = modal('<div class="row"><h2 class="grow" style="margin:0">' + esc(L.Name) + "</h2>" + badge(L["Leave Status"]) + '<button class="btn ghost" id="x">✕</button></div>' +
      '<p class="mut small">' + esc(L["Leave ID"]) + " · applied " + esc((L["Created On"] || "").slice(0, 16)) + (L.Source ? " · " + esc(L.Source) : "") + "</p>" +
      '<div class="grid small">' + row("Dates", esc(dates(L))) + row("Days", esc(L.Days)) + row("Email", esc(L.Email)) + row("Mobile", L.Mobile ? '<a href="tel:' + esc(L.Mobile) + '">' + esc(L.Mobile) + "</a>" : "—") +
      row("Buddy", esc(L.Buddy || "—") + (L["Buddy Mobile"] ? " · " + esc(L["Buddy Mobile"]) : "")) + row("Buddy status", esc(L["Buddy Status"] || "not confirmed") + (L["Buddy On"] ? " · " + esc(L["Buddy On"].slice(0, 16)) : "") + (L["Buddy Remark"] ? " · “" + esc(L["Buddy Remark"]) + "”" : "")) + "</div>" +
      '<p><span class="mut small">Reason</span><br>' + esc(L.Description) + "</p>" + (L.Remark ? '<p class="small mut">Remark: ' + esc(L.Remark) + "</p>" : "") +
      '<h3>Approvals</h3><div class="tl">' + step("HOD", L.Approver, L["HOD Planned"], L["HOD Actual"], L["HOD Status"], L["HOD Remark"]) + step("HR", L["HR By"] || hrName(), L["HR Planned"], L["HR Actual"], L["HR Status"], L["HR Remark"]) + "</div>" +
      '<div class="row">' + (stage(L) ? '<button class="btn ok" id="ap">Approve</button><button class="btn sec" id="na">Not approve</button>' : "") + (isAdmin() && L["Leave Status"] !== "Cancelled" ? '<button class="btn ghost" id="cx" style="color:var(--bad)">Cancel leave</button>' : "") + "</div>");
    $("x").onclick = function () { d.remove(); };
    if ($("ap")) $("ap").onclick = function () { d.remove(); decide(L, true); };
    if ($("na")) $("na").onclick = function () { d.remove(); decide(L, false); };
    if ($("cx")) $("cx").onclick = function () {
      var r = prompt("Why is this leave cancelled?"); if (!r) return;
      var T = fmt(now()), v = { "Leave Status": "Cancelled", Remark: (L.Remark ? L.Remark + " | " : "") + "Cancelled: " + r, "Updated On": T, "Updated By": me() };
      api({ op: "batch", ops: [{ op: "setBy", tab: "Leaves", keyCol: "Leave ID", key: L["Leave ID"], values: v }, { op: "append", tab: "Activity Log", rows: [[T, me(), "Leave cancelled", L["Leave ID"] + " · " + L.Name + " · " + r]] }] })
        .then(function () { Object.keys(v).forEach(function (k) { L[k] = v[k]; }); d.remove(); render(); toast("Cancelled"); }).catch(function (e) { toast(e.message, true); });
    };
  }

  // who is on leave: approved (and pending, marked) leaves overlapping a day
  function onDay(ms) { return S.leaves.filter(function (L) { var a = parse(L.From), b = parse(L.To); return a != null && b != null && /^(Approved|Pending)/.test(L["Leave Status"]) && a <= ms && ms <= b; }); }
  function viewOn(m) {
    var t0 = dayStart(now()), html = "";
    for (var i = 0; i < 8; i++) {
      var d = t0 + i * DAY; if (i > 0 && isOff(d)) continue;
      var list = onDay(d);
      html += '<div class="card"><h3>' + (i === 0 ? "Today" : i === 1 ? "Tomorrow" : esc(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(d + IST).getUTCDay()])) + ' <span class="mut small">' + esc(fmt(d, true)) + (S.holidays[fmt(d, true)] ? " · " + esc(S.holidays[fmt(d, true)]) : "") + " · " + list.length + " on leave</span></h3>" +
        (list.length ? "<table>" + list.map(function (L) { return '<tr class="click" data-open="' + esc(L["Leave ID"]) + '"><td><b>' + esc(L.Name) + '</b><div class="small mut">' + esc(L.Description).slice(0, 80) + "</div></td><td class=\"small\">" + esc(L.Days) + " day(s)<br>" + esc(dates(L)) + '</td><td class="small">buddy ' + esc(L.Buddy || "—") + "</td><td>" + badge(L["Leave Status"]) + "</td></tr>"; }).join("") + "</table>" : '<p class="mut small" style="margin:0">Nobody.</p>') + "</div>";
    }
    m.innerHTML = html;
    m.querySelectorAll("[data-open]").forEach(function (r) { r.onclick = function () { openLeave(find(r.dataset.open)); }; });
  }

  function months() { var o = {}; S.leaves.forEach(function (L) { var x = parse(L.From); if (x != null) o[fmt(x, true).slice(3)] = 1; }); return Object.keys(o).sort(function (a, b) { return parse("01/" + b) - parse("01/" + a); }); }
  function viewAll(m) {
    var f = S.f, q = low(f.q);
    var list = S.leaves.filter(function (L) {
      if (!isMgr() && !same(L.Approver, me()) && !isHR()) return false;
      if (f.st && L["Leave Status"] !== f.st) return false;
      if (f.appr && !same(L.Approver, f.appr)) return false;
      if (f.month) { var x = parse(L.From); if (x == null || fmt(x, true).slice(3) !== f.month) return false; }
      if (q && low([L["Leave ID"], L.Name, L.Email, L.Description, L.Buddy].join(" ")).indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return (parse(b["Created On"]) || 0) - (parse(a["Created On"]) || 0); });
    var total = list.filter(function (L) { return L["Leave Status"] === "Approved"; }).reduce(function (s, L) { return s + days(L); }, 0);
    m.innerHTML = '<div class="card"><div class="row"><input id="q" class="grow" style="min-width:200px;flex:2" placeholder="Search name, email, ID, reason…" value="' + esc(f.q) + '">' +
      sel("fst", ["Pending HOD", "Pending HR", "Approved", "Not Approved", "Cancelled"], f.st, "All statuses") + sel("fmo", months(), f.month, "All months") + sel("fap", approvers(), f.appr, "All approvers") +
      '</div><p class="small mut" style="margin:8px 0 0">' + list.length + " leave(s) · " + total + " approved day(s)</p></div>" +
      '<div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>Leave</th><th>Employee</th><th>Dates</th><th class="hide-s">Approver</th><th>Status</th></tr></thead><tbody>' +
      list.slice(0, 600).map(function (L) { return '<tr class="click" data-open="' + esc(L["Leave ID"]) + '"><td><b>' + esc(L["Leave ID"]) + '</b><div class="small mut">' + esc((L["Created On"] || "").slice(0, 10)) + "</div></td><td>" + esc(L.Name) + '<div class="small mut">' + esc(L.Description).slice(0, 60) + '</div></td><td class="small">' + esc(dates(L)) + "<br>" + esc(L.Days) + ' day(s)</td><td class="hide-s small">' + esc(L.Approver) + "</td><td>" + badge(L["Leave Status"]) + "</td></tr>"; }).join("") +
      "</tbody></table>" + (list.length ? "" : '<div class="empty">No leaves match.</div>') + "</div>";
    var tm; $("q").oninput = function () { var v = this.value; clearTimeout(tm); tm = setTimeout(function () { S.f.q = v; render(); var e = $("q"); e.focus(); e.setSelectionRange(v.length, v.length); }, 250); };
    [["fst", "st"], ["fmo", "month"], ["fap", "appr"]].forEach(function (p) { $(p[0]).onchange = function () { S.f[p[1]] = this.value; render(); }; });
    m.querySelectorAll("tr[data-open]").forEach(function (r) { r.onclick = function () { openLeave(find(r.dataset.open)); }; });
  }

  // leave days that fall in a given month; a leave spanning months is split by calendar days
  function daysIn(L, y, mi) {
    var a = parse(L.From), b = parse(L.To); if (a == null) return 0; if (b == null || b < a) b = a;
    var tot = days(L), cal = Math.round((dayStart(b) - dayStart(a)) / DAY) + 1, ov = 0;
    for (var t = dayStart(a), k = 0; k < cal && k < 400; k++, t += DAY) { var d = new Date(t + IST); if (d.getUTCFullYear() === +y && d.getUTCMonth() === mi) ov++; }
    return ov ? tot * ov / cal : 0;
  }
  // one line per person: same name (any capitals/spaces) = same person
  function nkey(n) { return low(n).replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim(); }
  // names written in different ways ("Devraj singh" / "Devraj Singh Chouhan") with the same email are one person
  var PK = null, PKn = 0;
  function people() {
    if (PK && PKn === S.leaves.length) return PK;
    var par = {}, f = function (x) { while (par[x] && par[x] !== x) x = par[x] = par[par[x]] || par[x]; return x; };
    var byMail = {};
    S.leaves.forEach(function (L) { var n = nkey(L.Name); if (!n) return; par[n] = par[n] || n; var e = low(L.Email); if (e) (byMail[e] = byMail[e] || {})[n] = 1; });
    Object.keys(byMail).forEach(function (e) { var ns = Object.keys(byMail[e]); ns.forEach(function (a) { ns.forEach(function (b) { if (a !== b && (b.indexOf(a + " ") === 0)) { var ra = f(a), rb = f(b); if (ra !== rb) par[rb] = ra; } }); }); });
    PK = { f: f }; PKn = S.leaves.length; return PK;
  }
  function pkey(L) { var n = nkey(L.Name); return n ? people().f(n) : low(L.Email); }
  function pname(n) { n = String(n || "").trim().replace(/\s+/g, " "); return n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().replace(/(^|[\s.])([a-z])/g, function (x, a, b) { return a + b.toUpperCase(); }) : n; }
  function r1(x) { return Math.round(x * 10) / 10; }
  var MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function tipOn(root) {
    var tip = document.getElementById("tip") || (function () { var t = document.createElement("div"); t.id = "tip"; t.style.cssText = "position:fixed;z-index:40;pointer-events:none;background:#1f2937;color:#fff;font-size:13px;line-height:1.35;padding:7px 10px;border-radius:8px;max-width:320px;display:none;box-shadow:0 4px 14px #0003"; document.body.appendChild(t); return t; })();
    root.querySelectorAll("[data-tip]").forEach(function (e) {
      e.onmousemove = function (ev) { tip.innerHTML = e.getAttribute("data-tip"); tip.style.display = "block"; var x = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = x + "px"; tip.style.top = (ev.clientY + 16) + "px"; };
      e.onmouseleave = function () { tip.style.display = "none"; };
      e.onclick = e.onclick || function (ev) { e.onmousemove(ev); };
    });
  }
  function viewMonth(m) {
    var cur = new Date(now() + IST), cy = cur.getUTCFullYear(), cm = cur.getUTCMonth();
    var opts = {}; S.leaves.forEach(function (L) { var x = parse(L.From); if (x != null) { var d = new Date(x + IST); opts[d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1)] = 1; } });
    opts[cy + "-" + p2(cm + 1)] = 1;
    if (S.rep.month) opts[S.rep.month] = 1;
    var keys = Object.keys(opts).sort().reverse(), key = S.rep.month || cy + "-" + p2(cm + 1);
    var y = +key.slice(0, 4), mi = +key.slice(5) - 1;
    var emp = {}, pendN = 0, cnt = 0;
    S.leaves.forEach(function (L) {
      var st = L["Leave Status"], ok = st === "Approved", pend = /^Pending/.test(st); if (!ok && !pend) return;
      var d = daysIn(L, y, mi); if (!d) return;
      var k = pkey(L), e = emp[k] = emp[k] || { name: pname(L.Name), d: 0, p: 0, n: 0, list: [] };
      if (pname(L.Name).length > e.name.length) e.name = pname(L.Name);
      if (ok) { e.d += d; e.n++; cnt++; } else { e.p += d; pendN++; }
      e.list.push(esc(dates(L)) + " · " + esc(L.Days) + "d" + (pend ? " (pending)" : ""));
    });
    var rows = Object.keys(emp).map(function (k) { return emp[k]; }).filter(function (e) { return e.d || e.p; }).sort(function (a, b) { return b.d - a.d || b.p - a.p || a.name.localeCompare(b.name); });
    var tot = rows.reduce(function (s, e) { return s + e.d; }, 0), mx = Math.max.apply(null, rows.map(function (e) { return e.d + e.p; }).concat([1]));
    // year trend: approved days per month of the chosen year
    var yr = Array(12).fill(0); S.leaves.forEach(function (L) { if (L["Leave Status"] !== "Approved") return; for (var i = 0; i < 12; i++) yr[i] += daysIn(L, y, i); });
    var ymx = Math.max.apply(null, yr.concat([1]));
    var label = MN[mi] + " " + y;
    m.innerHTML = '<div class="card row"><h2 class="grow" style="margin:0">Leave this month</h2>' + sel("mo", keys, key, null, (function () { var o = {}; keys.forEach(function (k) { o[k] = MN[+k.slice(5) - 1] + " " + k.slice(0, 4); }); return o; })()) + "</div>" +
      '<div class="stats"><div class="stat"><span class="mut small">Approved leave days · ' + label + "</span><b>" + r1(tot) + '</b></div><div class="stat"><span class="mut small">Employees on leave</span><b>' + rows.filter(function (e) { return e.d; }).length + '</b></div><div class="stat"><span class="mut small">Approved leaves</span><b>' + cnt + '</b></div><div class="stat"><span class="mut small">Waiting for approval</span><b class="' + (pendN ? "due" : "") + '">' + pendN + "</b></div></div>" +
      '<div class="card" style="margin-top:12px"><h3>Who took how many days · ' + label + '</h3><p class="small mut" style="margin:0 0 10px">Approved days' + (pendN ? '; the light part is still waiting for approval' : "") + ". Hover a bar for the dates.</p>" +
      (rows.length ? '<div class="bars">' + rows.map(function (e) {
        var w = e.d / mx * 100, wp = e.p / mx * 100;
        return '<div class="br" data-tip="<b>' + esc(e.name) + "</b><br>" + r1(e.d) + " approved day(s)" + (e.p ? " · " + r1(e.p) + " pending" : "") + "<br>" + e.list.join("<br>") + '"><div class="bn">' + esc(e.name) + '</div><div class="bt"><span class="bf" style="width:' + w + '%"></span>' + (e.p ? '<span class="bp" style="width:' + wp + '%"></span>' : "") + '</div><div class="bv">' + r1(e.d) + (e.p ? ' <span class="mut">+' + r1(e.p) + "</span>" : "") + "</div></div>";
      }).join("") + "</div>" : '<p class="mut">No leave in ' + label + ".</p>") + "</div>" +
      '<div class="card"><h3>Approved leave days per month · ' + y + '</h3><div class="cols">' + yr.map(function (v, i) {
        return '<div class="cl' + (i === mi ? " on" : "") + '" data-m="' + y + "-" + p2(i + 1) + '" data-tip="<b>' + MN[i] + " " + y + "</b><br>" + r1(v) + ' approved day(s)"><div class="cv">' + (v ? r1(v) : "") + '</div><div class="cb"><span style="height:' + (v / ymx * 100) + '%"></span></div><div class="cm">' + MN[i] + "</div></div>";
      }).join("") + '</div><p class="small mut">Tap a month to see who took leave in it.</p></div>' +
      '<div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>Employee</th><th>Approved days</th><th>Leaves</th><th>Pending days</th></tr></thead><tbody>' + rows.map(function (e) { return "<tr><td>" + esc(e.name) + "</td><td><b>" + r1(e.d) + "</b></td><td>" + e.n + "</td><td>" + (e.p ? r1(e.p) : "") + "</td></tr>"; }).join("") + "</tbody></table></div>";
    $("mo").onchange = function () { S.rep.month = this.value; render(); };
    m.querySelectorAll(".cl[data-m]").forEach(function (c) { c.onclick = function () { if (opts[c.dataset.m] || true) { S.rep.month = c.dataset.m; render(); } }; });
    tipOn(m);
  }
  function viewRep(m) {
    var years = {}; S.leaves.forEach(function (L) { var x = parse(L.From); if (x != null) years[new Date(x + IST).getUTCFullYear()] = 1; });
    var cy = String(new Date(now() + IST).getUTCFullYear()), ys = Object.keys(years).sort().reverse(), y = S.rep.year || (ys.indexOf(cy) >= 0 ? cy : ys[0]) || cy;
    var emp = {}, appr = {};
    S.leaves.forEach(function (L) {
      var x = parse(L.From); if (x == null || String(new Date(x + IST).getUTCFullYear()) !== String(y)) return;
      var k = pkey(L), e = emp[k] = emp[k] || { name: pname(L.Name), m: Array(12).fill(0), n: 0, tot: 0, rej: 0 };
      if (pname(L.Name).length > e.name.length) e.name = pname(L.Name);
      if (L["Leave Status"] === "Approved") { e.m[new Date(x + IST).getUTCMonth()] += days(L); e.tot += days(L); e.n++; }
      if (L["Leave Status"] === "Not Approved") e.rej++;
      [["HOD", L.Approver], ["HR", L["HR By"] || hrName()]].forEach(function (s) {
        var who = s[1]; if (!who) return; var a = appr[low(who)] = appr[low(who)] || { name: who, n: 0, on: 0, late: 0, pend: 0 };
        var pl = parse(L[s[0] + " Planned"]), ac = parse(L[s[0] + " Actual"]);
        if (stage(L) === s[0]) a.pend++;
        else if (ac != null) { a.n++; if (pl == null || ac <= pl) a.on++; else a.late += ac - pl; }
      });
    });
    var rows = Object.keys(emp).map(function (k) { return emp[k]; }).filter(function (e) { return e.tot || e.rej; }).sort(function (a, b) { return b.tot - a.tot; });
    var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    m.innerHTML = '<div class="card row"><h2 class="grow" style="margin:0">Reports</h2>' + sel("yr", ys, y) + "</div>" +
      '<div class="card" style="overflow:auto"><h3>Approved leave days per employee · ' + esc(y) + "</h3><table><thead><tr><th>Employee</th>" + M.map(function (x) { return '<th class="hide-s">' + x + "</th>"; }).join("") + "<th>Total</th><th>Leaves</th><th>Not approved</th></tr></thead><tbody>" +
      rows.map(function (e) { return "<tr><td>" + esc(e.name) + "</td>" + e.m.map(function (v) { return '<td class="hide-s">' + (v || "") + "</td>"; }).join("") + "<td><b>" + e.tot + "</b></td><td>" + e.n + "</td><td>" + (e.rej || "") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<div class="card" style="overflow:auto"><h3>Approvers · ' + esc(y) + '</h3><table><thead><tr><th>Approver</th><th>Decided</th><th>On time</th><th>Avg delay when late</th><th>Pending now</th></tr></thead><tbody>' +
      Object.keys(appr).map(function (k) { return appr[k]; }).sort(function (a, b) { return b.n - a.n; }).map(function (a) { var lateN = a.n - a.on; return "<tr><td>" + esc(a.name) + "</td><td>" + a.n + "</td><td>" + (a.n ? Math.round(a.on / a.n * 100) + "%" : "—") + "</td><td>" + (lateN ? dur(a.late / lateN) : "—") + '</td><td class="' + (a.pend ? "late" : "") + '">' + a.pend + "</td></tr>"; }).join("") +
      '</tbody></table><p class="small mut">TAT: HOD ' + esc(S.settings["HOD TAT Hours"] || 4) + "h, HR " + esc(S.settings["HR TAT Hours"] || 4) + "h, counted in working hours.</p></div>";
    $("yr").onchange = function () { S.rep.year = this.value; render(); };
  }

  // ── settings (Admin) ───────────────────────────────────────────────────────
  function setVal(k, v) { return { op: "setBy", tab: "Settings", keyCol: "Key", key: k, values: { Value: v } }; }
  function viewSettings(m) {
    var s = S.settings;
    m.innerHTML = '<div class="card"><h2>Approvers (HODs)</h2><p class="small mut">One name per line — shown in the leave form. Give each the same name in Team Members so they see their approvals.</p><textarea id="ap" style="min-height:160px">' + esc(approvers().join("\n")) + "</textarea>" +
      '<div class="grid"><div><label>HR approver (second step)</label>' + sel("hr", approvers(), hrName()) + '</div><div><label>HOD TAT (working hours)</label><input id="th" type="number" min="0" step="0.5" value="' + esc(s["HOD TAT Hours"] || 4) + '"></div><div><label>HR TAT (working hours)</label><input id="tr" type="number" min="0" step="0.5" value="' + esc(s["HR TAT Hours"] || 4) + '"></div>' +
      '<div><label>Work starts</label><input id="ws" type="time" value="' + esc(s["Work Start"] || "09:00") + '"></div><div><label>Work hours per day</label><input id="wh" type="number" min="1" max="24" value="' + esc(s["Work Hours"] || 10) + '"></div></div>' +
      '<label>Leave policies (shown on the form)</label><textarea id="pol" style="min-height:140px">' + esc(s.Policies || "") + '</textarea><button class="btn" id="ss" style="margin-top:10px">Save</button></div>' +
      '<div class="card"><h2>Holidays</h2><p class="small mut">One per line: date, name — e.g. <i>26/01/2027, Republic Day</i>. ' + esc(s["Weekly Off"] || "Sunday") + ' is always off.</p><textarea id="hd" style="min-height:140px">' + esc(Object.keys(S.holidays).sort(function (a, b) { return parse(a) - parse(b); }).map(function (k) { return k + ", " + S.holidays[k]; }).join("\n")) + '</textarea><button class="btn" id="sh" style="margin-top:10px">Save holidays</button></div>' +
      '<div class="card"><div class="row"><h2 class="grow" style="margin:0">👥 Team Members (approvers & HR)</h2><button class="btn" id="ta">+ Add</button></div><div id="tl" class="small mut" style="margin-top:10px">Loading…</div></div>';
    $("ss").onclick = function () {
      var ap = $("ap").value.split("\n").map(function (x) { return x.trim().replace(/\|/g, ""); }).filter(Boolean);
      if (!ap.length) return toast("Add at least one approver.", true);
      api({ op: "batch", ops: [setVal("Approvers", ap.join("|")), setVal("HR Approver", $("hr").value), setVal("HOD TAT Hours", $("th").value), setVal("HR TAT Hours", $("tr").value), setVal("Work Start", $("ws").value), setVal("Work Hours", $("wh").value), setVal("Policies", $("pol").value.trim())] })
        .then(load).then(function () { render(); toast("Saved"); }).catch(function (e) { toast(e.message, true); });
    };
    $("sh").onclick = function () {
      var bad = [], rows = $("hd").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { var p = x.split(/\s*,\s*/), ms = parse(p[0]); if (ms == null) bad.push(x); return [fmt(ms, true), p.slice(1).join(", ") || "Holiday"]; });
      if (bad.length) return toast("Date not understood: " + bad[0] + " (use dd/mm/yyyy)", true);
      api({ op: "read", tab: "Holidays" }).then(function (v) {
        var ops = [{ op: "set", tab: "Holidays", row: 2, col: 1, values: rows }], clear = [];
        for (var i = rows.length; i < v.length - 1; i++) clear.push(["", ""]);
        if (clear.length) ops.push({ op: "set", tab: "Holidays", row: 2 + rows.length, col: 1, values: clear });
        return api({ op: "batch", ops: ops });
      }).then(load).then(function () { render(); toast("Holidays saved"); }).catch(function (e) { toast(e.message, true); });
    };
    $("ta").onclick = function () { teamEdit({}); };
    api({ op: "teamList" }).then(function (list) {
      $("tl").innerHTML = "<table><thead><tr><th>Name</th><th>Mobile</th><th>Role</th><th>Active</th><th></th></tr></thead><tbody>" + list.map(function (x) {
        return "<tr><td>" + esc(x.name) + (x.me ? " (you)" : "") + (approvers().some(function (a) { return same(a, x.name); }) ? "" : (x.role === "Admin" ? "" : ' <span class="late small">not in approver list</span>')) + "</td><td>" + esc(x.phone) + "</td><td>" + esc(x.role) + "</td><td>" + (x.active ? "Yes" : "No") + '</td><td><button class="btn ghost" data-t="' + x.id + '">✎ Edit</button></td></tr>';
      }).join("") + "</tbody></table>";
      $("tl").querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { teamEdit(list.find(function (x) { return String(x.id) === b.dataset.t; })); }; });
    }).catch(function (e) { $("tl").textContent = e.message; });
  }
  function teamEdit(x) {
    var d = modal("<h2>" + (x.id ? "Edit " + esc(x.name) : "Add approver / HR") + '</h2><label>Name (same as in the approver list)</label><input id="t_n" list="apl" value="' + esc(x.name) + '"><datalist id="apl">' + approvers().map(function (a) { return "<option>" + esc(a) + "</option>"; }).join("") + "</datalist>" +
      '<label>Mobile</label><input id="t_p" inputmode="numeric" maxlength="10" value="' + esc(x.phone) + '"><label>Role</label>' + sel("t_r", ["Member", "Manager", "Admin"], x.role || "Member", null, { Member: "Approver (sees own approvals)", Manager: "Manager (sees all leaves & reports)", Admin: "Admin (also settings & team)" }) +
      "<label>" + (x.id ? "New PIN (leave blank to keep)" : "PIN (4–8 digits)") + '</label><input id="t_pin" inputmode="numeric" maxlength="8">' + (x.id ? "<label>Active</label>" + sel("t_a", ["Yes", "No"], x.active === false ? "No" : "Yes") : "") +
      '<div class="row" style="margin-top:14px"><button class="btn" id="sv">Save</button><button class="btn sec" id="cn">Cancel</button></div>');
    $("cn").onclick = function () { d.remove(); };
    $("sv").onclick = function () {
      api({ op: "teamSave", id: x.id || 0, name: $("t_n").value, phone: $("t_p").value, role: $("t_r").value, pin: $("t_pin").value, lane: x.lane || "", active: $("t_a") ? $("t_a").value : "Yes" })
        .then(function () { d.remove(); render(); toast("Saved"); }).catch(function (e) { toast(e.message, true); });
    };
  }

  // ── start ──────────────────────────────────────────────────────────────────
  try { S.user = JSON.parse(localStorage.getItem("lv_user") || "null"); } catch (e) {}
  if (S.user) load().then(render).catch(function (e) { $("app").innerHTML = '<div class="card empty">' + esc(e.message) + ' <button class="btn" onclick="location.reload()">Retry</button></div>'; });
  else render();
  setInterval(function () { if (S.user && !document.querySelector(".modal") && document.visibilityState === "visible" && now() - (S.loaded || 0) > 120000) load().then(render).catch(function () {}); }, 30000);
})();
