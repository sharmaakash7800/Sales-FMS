/* Sales FMS — app (one file). Data lives on the server in tabs: Leads, Steps, Settings, Holidays, Team.
   Times are stored as "dd/mm/yyyy hh:mm:ss" in India time (IST). */
(function () {
  "use strict";
  var APP = "__APP_NAME__";
  var N_STEPS = 5;
  var S = { user: null, leads: [], head: [], steps: [], settings: {}, holidays: {}, team: [], view: "work", f: { q: "", st: "Open", who: "", type: "", arch: "no" }, dash: "all", branch: "", branches: [], stepsBy: {}, stepRows: [] };
  var $ = function (id) { return document.getElementById(id); };

  // ── helpers ────────────────────────────────────────────────────────────────
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function p2(n) { return String(n).padStart(2, "0"); }
  var IST = 330 * 60000;
  function fmt(ms, noTime) { if (ms == null || isNaN(ms)) return ""; var d = new Date(ms + IST); var s = p2(d.getUTCDate()) + "/" + p2(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); return noTime ? s : s + " " + p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes()) + ":" + p2(d.getUTCSeconds()); }
  function parse(s) {
    var m = String(s || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - IST;
  }
  function now() { return Date.now(); }
  function dayKey(ms) { return fmt(ms, true); }
  function isOff(ms) { var d = new Date(ms + IST); return (S.settings["Weekly Off"] || "Sunday").toLowerCase().indexOf(["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][d.getUTCDay()]) >= 0 || !!S.holidays[dayKey(ms)]; }
  function addWork(ms, days) { days = parseFloat(days) || 0; var t = ms, n = Math.round(days), g = 0; while (n > 0 && g++ < 400) { t += 86400000; if (!isOff(t)) n--; } while (isOff(t) && g++ < 400) t += 86400000; return t; }
  function dur(ms) { ms = Math.abs(ms); var h = Math.floor(ms / 3600000), d = Math.floor(h / 24); h = h % 24; var m = Math.floor(ms % 3600000 / 60000); return d ? d + "d " + h + "h" : h ? h + "h " + m + "m" : m + "m"; }
  function toast(msg, err) { var t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, err ? 5000 : 2500); }
  function isoToDmy(v) { var m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; }
  function dmyToIso(v) { var m = String(v || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + "-" + p2(m[2]) + "-" + p2(m[1]) : ""; }
  function link(v) { v = String(v || "").trim(); if (!v) return ""; return v.split(/,\s*/).map(function (u, i) { return /^https?:\/\//.test(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + (i ? "File " + (i + 1) : "Open") + "</a>" : esc(u); }).join(" · "); }

  function api(body) {
    return fetch("/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" })
      .then(function (r) { if (r.status === 401) { location.reload(); throw new Error("Device locked"); } return r.json(); })
      .then(function (j) { if (!j.ok) { if (/login has expired/i.test(j.error || "")) { S.user = null; save(); render(); } throw new Error(j.error || "Error"); } return j.data; });
  }
  function save() { try { if (S.user) localStorage.setItem("sfms_user", JSON.stringify(S.user)); else localStorage.removeItem("sfms_user"); } catch (e) {} }

  // ── data ───────────────────────────────────────────────────────────────────
  function rowsToObjs(v) { var h = (v[0] || []).map(function (x) { return String(x).trim(); }); return { head: h, rows: v.slice(1).filter(function (r) { return r.some(function (c) { return String(c).trim(); }); }).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = r[i] == null ? "" : String(r[i]); }); return o; }) }; }
  function load() {
    return api({ op: "readMany", tabs: ["Leads", "Steps", "Settings", "Holidays", "Team"] }).then(function (d) {
      var t = {}; d.forEach(function (x) { t[x.tab] = rowsToObjs(x.values); });
      S.head = t.Leads.head; S.leads = t.Leads.rows;
      S.settings = {}; t.Settings.rows.forEach(function (r) { S.settings[r.Key] = r.Value; });
      S.branches = String(S.settings.Branches || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean);
      if (!S.branches.length) S.branches = ["Main"];
      S.stepRows = t.Steps.rows.map(function (r, i) { r._row = i + 2; r.Branch = r.Branch || S.branches[0]; return r; });
      S.stepsBy = {};
      S.stepRows.forEach(function (r) { (S.stepsBy[r.Branch] = S.stepsBy[r.Branch] || []).push(r); });
      Object.keys(S.stepsBy).forEach(function (b) { S.stepsBy[b].sort(function (a, c) { return +a["Step No"] - +c["Step No"]; }); });
      try { var sb = localStorage.getItem("sfms_branch"); if (sb != null && (sb === "" || S.branches.indexOf(sb) >= 0)) S.branch = sb; } catch (e) {}
      S.holidays = {}; t.Holidays.rows.forEach(function (r) { var k = dayKey(parse(r.Date)); if (k) S.holidays[k] = r.Holiday || "Holiday"; });
      S.team = t.Team.rows.filter(function (r) { return r.Active === "Yes"; }).map(function (r) { return r.Name; }).sort();
      S.loaded = now();
    });
  }
  function types() { return String(S.settings["Business Types"] || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean); }
  function brOf(L) { var b = L && L.Branch; return b && S.stepsBy[b] ? b : S.branches[0]; }
  function step(n, L) { var a = S.stepsBy[brOf(L)] || S.stepsBy[Object.keys(S.stepsBy)[0]] || []; return a[n - 1] || { Step: "Step " + n, How: "", Doer: "Lead Assign Person", "TAT Days": "1", Optional: "No" }; }
  function inBranch(L) { return !S.branch || (L.Branch || S.branches[0]) === S.branch; }
  function doerOf(L, n) { var d = String(step(n, L).Doer || "").trim(); return !d || /lead assign/i.test(d) ? (L["Lead Assign"] || "") : d; }
  function isMgr() { return S.user && (S.user.role === "Admin" || S.user.role === "Manager"); }
  function isAdmin() { return S.user && S.user.role === "Admin"; }
  function me() { return S.user ? S.user.name : ""; }

  // current open step of a lead: 1..5, "R" (result needed) or 0 (closed)
  function cur(L) {
    if (L["Lead Status"] && L["Lead Status"] !== "Open") return 0;
    for (var n = 1; n <= N_STEPS; n++) { var st = L["S" + n + " Status"]; if (st !== "Done" && st !== "Not required") return n; }
    return "R";
  }
  function plannedOf(L, n) {
    var p = parse(L["S" + n + " Planned"]); if (p != null) return p;
    var base = null;
    for (var k = n - 1; k >= 1; k--) { base = parse(L["S" + k + " Actual"]); if (base != null) break; }
    if (base == null) base = parse(L["Created On"]);
    return base == null ? null : addWork(base, step(n, L)["TAT Days"]);
  }
  function pendingTasks() {
    var out = [];
    S.leads.forEach(function (L) {
      if (!inBranch(L)) return;
      var c = cur(L); if (!c) return;
      if (c === "R") { out.push({ L: L, n: "R", who: L["Lead Assign"] || "", planned: parse(L["S5 Actual"]), title: "Set order result" }); return; }
      out.push({ L: L, n: c, who: doerOf(L, c), planned: plannedOf(L, c), title: step(c, L).Step });
    });
    return out.sort(function (a, b) { return (a.planned || 9e15) - (b.planned || 9e15); });
  }
  function canSee(L) {
    if (isMgr()) return true;
    var m = me(), c = cur(L);
    return L["Lead Assign"] === m || L["Created By"] === m || (c && c !== "R" && doerOf(L, c) === m);
  }
  function statusBadge(s) { s = s || "Open"; return '<span class="badge b-' + esc(s.toLowerCase()) + '">' + esc(s === "Won" ? "Won (Order)" : s) + "</span>"; }
  function dueText(planned, done) {
    if (planned == null) return '<span class="mut">—</span>';
    var t = done != null ? done : now(), diff = t - planned;
    if (done != null) return diff > 0 ? '<span class="late">' + dur(diff) + " late</span>" : '<span class="ontime">on time</span>';
    if (diff > 0) return '<span class="late">' + dur(diff) + " overdue</span>";
    if (-diff < 86400000) return '<span class="due">due in ' + dur(diff) + "</span>";
    return '<span class="mut">due ' + fmt(planned, true) + "</span>";
  }

  // ── writes ─────────────────────────────────────────────────────────────────
  function upd(L, vals, action, details) {
    vals["Updated On"] = fmt(now()); vals["Updated By"] = me();
    return api({ op: "batch", ops: [
      { op: "setBy", tab: "Leads", keyCol: "Lead ID", key: L["Lead ID"], values: vals },
      { op: "append", tab: "Activity Log", rows: [[fmt(now()), me(), action, L["Lead ID"] + " · " + (L["Company Name"] || "") + (details ? " · " + details : "")]] },
    ] }).then(function () { Object.keys(vals).forEach(function (k) { L[k] = vals[k]; }); });
  }

  // ── rendering ──────────────────────────────────────────────────────────────
  function render() {
    var root = $("app");
    if (!S.user) { root.innerHTML = loginHtml(); bindLogin(); return; }
    var mine = pendingTasks().filter(function (t) { return t.who === me(); });
    var lateN = mine.filter(function (t) { return t.planned != null && t.planned < now(); }).length;
    var tabs = [["work", "My Work" + (mine.length ? '<span class="n">' + mine.length + "</span>" : "")], ["leads", "Leads"], ["new", "+ New Lead"]];
    if (isMgr()) tabs.push(["pending", "All Pending"], ["dash", "Dashboard"]);
    if (isAdmin()) tabs.push(["settings", "Settings"]);
    root.innerHTML = '<header><h1>' + esc(APP) + '</h1>' + (S.branches.length > 1 ? sel("hb", S.branches, S.branch, "All branches", "Branch") : "") + '<span class="who">' + esc(me()) + " · " + esc(S.user.role) + '</span><button id="rf" title="Refresh">⟳</button><button id="lo">Sign out</button></header>' +
      "<nav>" + tabs.map(function (t) { return '<button data-v="' + t[0] + '" class="' + (S.view === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</nav>" +
      '<main id="main"></main>';
    root.querySelectorAll("nav button").forEach(function (b) { b.onclick = function () { S.view = b.dataset.v; render(); }; });
    $("lo").onclick = function () { api({ op: "logout" }).catch(function () {}); S.user = null; save(); render(); };
    if ($("hb")) { $("hb").style.cssText = "width:auto;background:#ffffff1a;color:#fff;border-color:#ffffff55;padding:5px 8px"; $("hb").onchange = function () { S.branch = this.value; try { localStorage.setItem("sfms_branch", S.branch); } catch (e) {} render(); }; }
    $("rf").onclick = function () { load().then(render).then(function () { toast("Updated"); }).catch(function (e) { toast(e.message, true); }); };
    var m = $("main");
    ({ work: viewWork, leads: viewLeads, "new": viewNew, pending: viewPending, dash: viewDash, settings: viewSettings }[S.view] || viewWork)(m, lateN);
  }

  function loginHtml() {
    return '<div class="login card"><h2>' + esc(APP) + '</h2><p class="mut small">Sign in with your mobile number and PIN.</p>' +
      '<label>Mobile number</label><input id="ph" inputmode="numeric" maxlength="10" autocomplete="username">' +
      '<label>PIN</label><input id="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password">' +
      '<div style="margin-top:14px"><button class="btn" id="go" style="width:100%">Sign in</button></div><p id="er" class="late small"></p></div>';
  }
  function bindLogin() {
    var go = function () {
      $("go").disabled = true; $("er").textContent = "";
      api({ op: "auth", phone: $("ph").value, pin: $("pin").value }).then(function (u) { S.user = u; save(); return load(); }).then(function () { S.view = "work"; render(); })
        .catch(function (e) { $("er").textContent = e.message; $("go").disabled = false; });
    };
    $("go").onclick = go; $("pin").onkeydown = function (e) { if (e.key === "Enter") go(); };
  }

  function taskHtml(t, showWho) {
    var L = t.L, late = t.planned != null && t.planned < now(), soon = !late && t.planned != null && t.planned - now() < 86400000;
    var how = t.n === "R" ? "Order received or lost?" : step(t.n, L).How;
    return '<div class="task ' + (late ? "l" : soon ? "d" : "") + '"><div class="grow"><div class="t">' + (t.n === "R" ? "" : "Step " + t.n + ": ") + esc(t.title) + ' <span class="mut small">· ' + esc(how) + "</span></div>" +
      "<div>" + esc(L["Company Name"]) + (L["Contact Person"] ? " · " + esc(L["Contact Person"]) : "") + (L.Phone ? ' · <a href="tel:' + esc(L.Phone.replace(/\s/g, "")) + '">' + esc(L.Phone) + "</a>" : "") + "</div>" +
      '<div class="small mut">' + esc(L["Lead ID"]) + " · " + esc(L.Requirement).slice(0, 140) + "</div>" +
      '<div class="small">' + (t.planned != null ? "Planned " + fmt(t.planned).slice(0, 16) + " · " : "") + dueText(t.planned) + (showWho ? " · <b>" + esc(t.who || "Not assigned") + "</b>" : "") + "</div></div>" +
      '<div class="row" style="flex-direction:column;align-items:stretch"><button class="btn ok" data-do="' + esc(L["Lead ID"]) + '">' + (t.n === "R" ? "Set result" : "Mark done") + '</button><button class="btn ghost" data-open="' + esc(L["Lead ID"]) + '">Details</button></div></div>';
  }
  function bindTasks(m) {
    m.querySelectorAll("[data-do]").forEach(function (b) { b.onclick = function () { doStep(find(b.dataset.do)); }; });
    m.querySelectorAll("[data-open]").forEach(function (b) { b.onclick = function () { openLead(find(b.dataset.open)); }; });
  }
  function find(id) { return S.leads.find(function (L) { return L["Lead ID"] === id; }); }

  function viewWork(m) {
    var mine = pendingTasks().filter(function (t) { return t.who === me(); });
    var late = mine.filter(function (t) { return t.planned != null && t.planned < now(); });
    var rest = mine.filter(function (t) { return !(t.planned != null && t.planned < now()); });
    var unassigned = isMgr() ? pendingTasks().filter(function (t) { return !t.who; }) : [];
    m.innerHTML = '<div class="stats" style="margin-bottom:12px"><div class="stat"><span class="mut small">My pending</span><b>' + mine.length + '</b></div><div class="stat"><span class="mut small">Overdue</span><b class="late">' + late.length + '</b></div><div class="stat"><span class="mut small">Due today/tomorrow</span><b>' + rest.filter(function (t) { return t.planned - now() < 86400000; }).length + "</b></div></div>" +
      (late.length ? '<h3 class="late">Overdue</h3>' + late.map(function (t) { return taskHtml(t); }).join("") : "") +
      (rest.length ? "<h3>Coming up</h3>" + rest.map(function (t) { return taskHtml(t); }).join("") : "") +
      (!mine.length ? '<div class="card empty">🎉 Nothing pending for you right now.</div>' : "") +
      (unassigned.length ? '<h3 style="margin-top:18px">Leads with no person assigned (' + unassigned.length + ")</h3>" + unassigned.slice(0, 50).map(function (t) { return taskHtml(t, true); }).join("") : "");
    bindTasks(m);
  }
  function viewPending(m) {
    var all = pendingTasks(), who = S.f.pwho || "";
    var people = {}; all.forEach(function (t) { var k = t.who || "Not assigned"; people[k] = people[k] || { n: 0, l: 0 }; people[k].n++; if (t.planned != null && t.planned < now()) people[k].l++; });
    var list = who ? all.filter(function (t) { return (t.who || "Not assigned") === who; }) : all;
    m.innerHTML = '<div class="card"><div class="row"><h2 class="grow" style="margin:0">All pending steps</h2><select id="pw" style="max-width:240px"><option value="">Everyone (' + all.length + ")</option>" +
      Object.keys(people).sort().map(function (k) { return '<option value="' + esc(k) + '"' + (k === who ? " selected" : "") + ">" + esc(k) + " (" + people[k].n + ", " + people[k].l + " overdue)</option>"; }).join("") + "</select></div></div>" +
      (list.length ? list.map(function (t) { return taskHtml(t, true); }).join("") : '<div class="card empty">Nothing pending.</div>');
    $("pw").onchange = function () { S.f.pwho = this.value; render(); };
    bindTasks(m);
  }

  function viewLeads(m) {
    var f = S.f, q = f.q.toLowerCase();
    var list = S.leads.filter(canSee).filter(inBranch).filter(function (L) {
      var st = L["Lead Status"] || "Open";
      if (f.st && f.st !== "All" && st !== f.st) return false;
      if (f.arch === "no" && L.Archived) return false;
      if (f.who && L["Lead Assign"] !== f.who) return false;
      if (f.type && L["Business Type"] !== f.type) return false;
      if (q && [L["Lead ID"], L["Company Name"], L["Contact Person"], L.Phone, L.Email, L.Requirement, L["Reference No"]].join(" ").toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return (parse(b["Created On"]) || 0) - (parse(a["Created On"]) || 0); });
    m.innerHTML = '<div class="card"><div class="row"><input id="q" class="grow" placeholder="Search company, contact, phone, ID, requirement…" value="' + esc(f.q) + '" style="min-width:200px;flex:2">' +
      sel("fst", ["Open", "Won", "Lost", "Cancelled", "All"], f.st, null, "Status") + sel("fwho", S.team, f.who, "All people") + sel("ftype", types(), f.type, "All types") +
      sel("farch", ["no", "all"], f.arch, null, null, { no: "Hide archived", all: "Show archived" }) + '</div><p class="small mut" style="margin:8px 0 0">' + list.length + " lead(s)</p></div>" +
      '<div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>Lead</th><th>Company</th><th class="hide-s">Requirement</th><th>Assigned</th><th>Now at</th><th>Status</th></tr></thead><tbody>' +
      list.slice(0, 500).map(function (L) {
        var c = cur(L), at = !c ? (L["Closed On"] ? '<span class="mut small">closed ' + esc(L["Closed On"].slice(0, 10)) + "</span>" : "—") : c === "R" ? "Order result" : esc(step(c, L).Step) + "<br>" + dueText(plannedOf(L, c));
        return '<tr class="click" data-open="' + esc(L["Lead ID"]) + '"><td><b>' + esc(L["Lead ID"]) + '</b><div class="small mut">' + esc((L["Created On"] || "").slice(0, 10)) + (S.branches.length > 1 && !S.branch ? " · " + esc(L.Branch || S.branches[0]) : "") + '</div></td><td>' + esc(L["Company Name"]) + '<div class="small mut">' + esc(L["Contact Person"]) + "</div></td><td class=\"hide-s small\">" + esc(L.Requirement).slice(0, 90) + "</td><td>" + esc(L["Lead Assign"] || "—") + '</td><td class="small">' + at + "</td><td>" + statusBadge(L["Lead Status"]) + (L.Archived ? '<div class="small mut">archived</div>' : "") + "</td></tr>";
      }).join("") + "</tbody></table>" + (list.length ? "" : '<div class="empty">No leads match.</div>') + "</div>";
    var t; $("q").oninput = function () { var v = this.value; clearTimeout(t); t = setTimeout(function () { S.f.q = v; render(); var e = $("q"); e.focus(); e.setSelectionRange(v.length, v.length); }, 250); };
    [["fst", "st"], ["fwho", "who"], ["ftype", "type"], ["farch", "arch"]].forEach(function (p) { $(p[0]).onchange = function () { S.f[p[1]] = this.value; render(); }; });
    m.querySelectorAll("tr[data-open]").forEach(function (r) { r.onclick = function () { openLead(find(r.dataset.open)); }; });
  }
  function sel(id, opts, val, blank, title, labels) {
    return '<select id="' + id + '" style="width:auto;max-width:200px"' + (title ? ' title="' + esc(title) + '"' : "") + ">" + (blank ? '<option value="">' + esc(blank) + "</option>" : "") +
      opts.map(function (o) { return '<option value="' + esc(o) + '"' + (o === val ? " selected" : "") + ">" + esc(labels && labels[o] || o) + "</option>"; }).join("") + "</select>";
  }

  function leadForm(L) {
    L = L || {};
    var ty = types(), team = S.team.slice(); if (L["Lead Assign"] && team.indexOf(L["Lead Assign"]) < 0) team.push(L["Lead Assign"]);
    return '<div class="grid">' +
      (S.branches.length > 1 ? '<div><label>Branch *</label>' + sel("f_br", S.branches, L.Branch || S.branch || S.branches[0]) + "</div>" : "") +
      '<div><label>Business type *</label>' + sel("f_type", ty, L["Business Type"] || ty[0]) + "</div>" +
      '<div><label>Enquiry date *</label><input id="f_date" type="date" value="' + esc(dmyToIso(L["Enquiry Date"]) || dmyToIso(fmt(now(), true))) + '"></div>' +
      '<div><label>Reference enquiry no.</label><input id="f_ref" value="' + esc(L["Reference No"]) + '"></div>' +
      '<div><label>Company name *</label><input id="f_co" value="' + esc(L["Company Name"]) + '"></div>' +
      '<div><label>Contact person</label><input id="f_cp" value="' + esc(L["Contact Person"]) + '"></div>' +
      '<div><label>Phone</label><input id="f_ph" inputmode="tel" value="' + esc(L.Phone) + '"></div>' +
      '<div><label>Email</label><input id="f_em" type="email" value="' + esc(L.Email) + '"></div>' +
      '<div><label>Lead assigned to</label>' + sel("f_as", team, L["Lead Assign"] || "", "— not yet —") + "</div>" +
      '</div><label>Requirement *</label><textarea id="f_req">' + esc(L.Requirement) + '</textarea>' +
      '<label>Attachment link (Google Drive etc.)</label><input id="f_att" placeholder="https://…" value="' + esc(L.Attachment) + '">';
  }
  function readForm(L0) {
    var v = { Branch: $("f_br") ? $("f_br").value : (L0 && L0.Branch) || S.branches[0], "Business Type": $("f_type").value, "Enquiry Date": isoToDmy($("f_date").value), "Reference No": $("f_ref").value.trim(), "Company Name": $("f_co").value.trim(), "Contact Person": $("f_cp").value.trim(),
      Phone: $("f_ph").value.trim(), Email: $("f_em").value.trim(), "Lead Assign": $("f_as").value, Requirement: $("f_req").value.trim(), Attachment: $("f_att").value.trim() };
    if (!v["Company Name"]) throw new Error("Enter the company name.");
    if (!v.Requirement) throw new Error("Enter the requirement.");
    if (!v["Enquiry Date"]) throw new Error("Choose the enquiry date.");
    if (v.Phone && v.Phone.replace(/\D/g, "").length < 10) throw new Error("Phone number looks too short.");
    return v;
  }
  function viewNew(m) {
    m.innerHTML = '<div class="card"><h2>New lead</h2>' + leadForm() + '<div class="row" style="margin-top:14px"><button class="btn" id="sv">Save lead</button><span class="mut small" id="hint"></span></div></div>';
    var hint = function () { var L0 = { Branch: $("f_br") ? $("f_br").value : S.branches[0] }; $("hint").textContent = "Step 1 (" + step(1, L0).Step + ") goes to " + (doerOf(L0, 1) || "the assigned person") + ", due in " + step(1, L0)["TAT Days"] + " working day(s)."; };
    hint(); if ($("f_br")) $("f_br").onchange = hint;
    $("sv").onclick = function () {
      var b = this, v; try { v = readForm(); } catch (e) { return toast(e.message, true); }
      var dup = S.leads.filter(function (L) { return L["Lead Status"] === "Open" && ((v.Phone && L.Phone.replace(/\D/g, "").slice(-10) === v.Phone.replace(/\D/g, "").slice(-10)) || L["Company Name"].trim().toLowerCase() === v["Company Name"].toLowerCase()); });
      if (dup.length && !confirm("An open lead already exists for this company/phone (" + dup.map(function (d) { return d["Lead ID"]; }).join(", ") + "). Save anyway?")) return;
      b.disabled = true;
      var t = now();
      v["Created On"] = fmt(t); v["Created By"] = me(); v["Lead Status"] = "Open"; v.Stage = "1"; v["S1 Planned"] = fmt(addWork(t, step(1, v)["TAT Days"])); v["Updated On"] = fmt(t); v["Updated By"] = me();
      api({ op: "appendWithId", tab: "Leads", idCol: "Lead ID", prefix: S.settings["Lead ID Prefix"] || "SL-", width: 5, values: v }).then(function (id) {
        api({ op: "append", tab: "Activity Log", rows: [[fmt(now()), me(), "Lead added", id + " · " + v["Company Name"]]] }).catch(function () {});
        toast("Saved as " + id); return load();
      }).then(function () { S.view = "leads"; S.f.st = "Open"; render(); }).catch(function (e) { b.disabled = false; toast(e.message, true); });
    };
  }

  // ── lead detail ────────────────────────────────────────────────────────────
  function modal(html) { var d = document.createElement("div"); d.className = "modal"; d.innerHTML = '<div class="box">' + html + "</div>"; d.onclick = function (e) { if (e.target === d) d.remove(); }; document.body.appendChild(d); return d; }
  function openLead(L) {
    if (!L) return toast("Lead not found — refresh", true);
    var c = cur(L), canEdit = isMgr() || L["Lead Assign"] === me() || L["Created By"] === me();
    var tl = "";
    for (var n = 1; n <= N_STEPS; n++) {
      var st = L["S" + n + " Status"], pl = plannedOf(L, n), ac = parse(L["S" + n + " Actual"]);
      var cls = st === "Done" ? "done" : st === "Not required" ? "skip" : st === "Cancelled" ? "can" : c === n ? "cur" : "";
      tl += '<div class="s ' + cls + '"><b>' + n + ". " + esc(step(n, L).Step) + '</b> <span class="mut small">· ' + esc(doerOf(L, n) || "not assigned") + "</span><div class=\"small\">" +
        (st ? esc(st) + (ac != null ? " " + fmt(ac).slice(0, 16) : "") + (L["S" + n + " By"] ? " by " + esc(L["S" + n + " By"]) : "") + " · " : "") +
        (pl != null && (st || c === n) ? "planned " + fmt(pl).slice(0, 16) + " · " + dueText(pl, st === "Done" ? ac : null) : c && c !== "R" && n > c ? '<span class="mut">waiting</span>' : "") + "</div>" +
        (L["S" + n + " Remark"] ? '<div class="small mut">“' + esc(L["S" + n + " Remark"]) + "”</div>" : "") + (n === 1 && L["Offer Copy"] ? '<div class="small">Offer copy: ' + link(L["Offer Copy"]) + "</div>" : "") + "</div>";
    }
    var d = modal('<div class="row"><h2 class="grow" style="margin:0">' + esc(L["Company Name"]) + "</h2>" + statusBadge(L["Lead Status"]) + '<button class="btn ghost" id="x">✕</button></div>' +
      '<p class="mut small">' + esc(L["Lead ID"]) + " · " + esc(L.Branch || S.branches[0]) + " · " + esc(L["Business Type"]) + " · enquiry " + esc(L["Enquiry Date"]) + (L["Reference No"] ? " · ref " + esc(L["Reference No"]) : "") + " · added " + esc((L["Created On"] || "").slice(0, 16)) + (L["Created By"] ? " by " + esc(L["Created By"]) : "") + "</p>" +
      '<div class="grid small"><div><span class="mut">Contact</span><br>' + esc(L["Contact Person"] || "—") + "</div><div><span class=\"mut\">Phone</span><br>" + (L.Phone ? '<a href="tel:' + esc(L.Phone.replace(/\s/g, "")) + '">' + esc(L.Phone) + "</a>" : "—") + '</div><div><span class="mut">Email</span><br>' + (L.Email ? '<a href="mailto:' + esc(L.Email) + '">' + esc(L.Email) + "</a>" : "—") + '</div><div><span class="mut">Assigned to</span><br>' + esc(L["Lead Assign"] || "—") + "</div></div>" +
      '<p><span class="mut small">Requirement</span><br>' + esc(L.Requirement).replace(/\n/g, "<br>") + "</p>" + (L.Attachment ? '<p class="small">Attachment: ' + link(L.Attachment) + "</p>" : "") +
      (L["Order Status"] ? '<p class="small"><b>Order: ' + esc(L["Order Status"]) + "</b>" + (L["Closed On"] ? " · " + esc(L["Closed On"].slice(0, 16)) : "") + "</p>" : "") +
      (L.Remark ? '<p class="small mut">Remark: ' + esc(L.Remark) + "</p>" : "") +
      '<h3 style="margin-top:14px">Steps</h3><div class="tl">' + tl + "</div>" +
      '<div class="row" style="margin-top:8px">' + (c ? '<button class="btn ok" id="dn">' + (c === "R" ? "Set order result" : "Mark step " + c + " done") + "</button>" : "") +
      (canEdit ? '<button class="btn sec" id="ed">Edit details</button>' : "") +
      (isMgr() && !c ? '<button class="btn sec" id="ro">Reopen</button>' : "") +
      (isMgr() ? '<button class="btn sec" id="ar">' + (L.Archived ? "Unarchive" : "Archive") + "</button>" : "") +
      (isAdmin() ? '<button class="btn ghost" id="del" style="color:var(--bad)">Delete</button>' : "") + "</div>");
    $("x").onclick = function () { d.remove(); };
    if ($("dn")) $("dn").onclick = function () { d.remove(); doStep(L); };
    if ($("ed")) $("ed").onclick = function () { d.remove(); editLead(L); };
    if ($("ar")) $("ar").onclick = function () { upd(L, { Archived: L.Archived ? "" : "Archive" }, L.Archived ? "Unarchived" : "Archived").then(function () { d.remove(); render(); toast("Done"); }).catch(function (e) { toast(e.message, true); }); };
    if ($("ro")) $("ro").onclick = function () {
      if (!confirm("Reopen this lead? It goes back to its last open step.")) return;
      var v = { "Lead Status": "Open", "Closed On": "", "Order Status": "" };
      for (var n = 1; n <= N_STEPS; n++) if (L["S" + n + " Status"] === "Cancelled") { v["S" + n + " Status"] = ""; v["S" + n + " Actual"] = ""; }
      upd(L, v, "Reopened").then(function () { var c2 = cur(L); L.Stage = String(c2); d.remove(); render(); toast("Reopened"); }).catch(function (e) { toast(e.message, true); });
    };
    if ($("del")) $("del").onclick = function () {
      if (!confirm("Delete lead " + L["Lead ID"] + " (" + L["Company Name"] + ")? A copy is kept in the Recycle Bin.")) return;
      api({ op: "del", tab: "Leads", by: { col: "Lead ID", value: L["Lead ID"] }, actor: me() }).then(load).then(function () { d.remove(); render(); toast("Deleted"); }).catch(function (e) { toast(e.message, true); });
    };
  }
  function editLead(L) {
    var d = modal('<h2>Edit ' + esc(L["Lead ID"]) + "</h2>" + leadForm(L) + '<label>Remark</label><input id="f_rm" value="' + esc(L.Remark) + '"><div class="row" style="margin-top:14px"><button class="btn" id="sv">Save</button><button class="btn sec" id="cn">Cancel</button></div>');
    $("cn").onclick = function () { d.remove(); };
    $("sv").onclick = function () {
      var v; try { v = readForm(L); } catch (e) { return toast(e.message, true); }
      v.Remark = $("f_rm").value.trim();
      var ch = Object.keys(v).filter(function (k) { return (L[k] || "") !== v[k]; });
      if (!ch.length) return d.remove();
      var vals = {}; ch.forEach(function (k) { vals[k] = v[k]; });
      upd(L, vals, "Lead edited", ch.join(", ")).then(function () { d.remove(); render(); toast("Saved"); }).catch(function (e) { toast(e.message, true); });
    };
  }

  // ── completing a step ──────────────────────────────────────────────────────
  function doStep(L) {
    if (!L) return;
    var c = cur(L); if (!c) return toast("This lead is closed.", true);
    var who = c === "R" ? L["Lead Assign"] : doerOf(L, c);
    if (!isMgr() && who && who !== me()) return toast("This step belongs to " + who + ".", true);
    var opts = c === "R" || c === N_STEPS ? [["Received", "✅ Order received"], ["Lost", "❌ Lost (Loose)"]] : [["Done", "✅ Done"]];
    if (c !== "R" && /^y/i.test(step(c, L).Optional || "")) opts.push(["Not required", "⏭ Not required"]);
    opts.push(["Cancelled", "🚫 Cancel this lead"]);
    var title = c === "R" ? "Order result" : "Step " + c + ": " + step(c, L).Step;
    var d = modal('<h2>' + esc(title) + '</h2><p class="mut small">' + esc(L["Lead ID"]) + " · " + esc(L["Company Name"]) + (c !== "R" ? " · " + esc(step(c, L).How) : "") + "</p>" +
      '<div class="seg">' + opts.map(function (o, i) { return '<label><input type="radio" name="res" value="' + o[0] + '"' + (i ? "" : " checked") + "><span>" + o[1] + "</span></label>"; }).join("") + "</div>" +
      (c === 1 ? '<label>Offer copy link (Google Drive etc.)</label><input id="d_off" placeholder="https://…" value="' + esc(L["Offer Copy"]) + '">' : "") +
      (c === 1 && !L["Lead Assign"] ? "<label>Assign the lead to (for the next steps)</label>" + sel("d_as", S.team, "", "— choose —") : "") +
      '<label>Remark</label><textarea id="d_rm" placeholder="What happened?"></textarea>' +
      '<div class="row" style="margin-top:14px"><button class="btn ok" id="sv">Save</button><button class="btn sec" id="cn">Cancel</button></div>');
    $("cn").onclick = function () { d.remove(); };
    $("sv").onclick = function () {
      var b = this, res = d.querySelector("input[name=res]:checked").value, rm = $("d_rm").value.trim(), t = now(), T = fmt(t), v = {};
      if (res === "Cancelled" && !rm) return toast("Write why the lead is cancelled.", true);
      if (res === "Lost" && !rm) return toast("Write why the order was lost.", true);
      if (c !== "R") {
        v["S" + c + " Actual"] = T; v["S" + c + " By"] = me(); v["S" + c + " Remark"] = rm;
        if (!L["S" + c + " Planned"]) { var pl = plannedOf(L, c); if (pl != null) v["S" + c + " Planned"] = fmt(pl); }
        v["S" + c + " Status"] = res === "Received" || res === "Lost" ? "Done" : res;
      }
      if (c === 1) { if ($("d_off")) v["Offer Copy"] = $("d_off").value.trim(); if ($("d_as") && $("d_as").value) v["Lead Assign"] = $("d_as").value; }
      if (res === "Cancelled") { v["Lead Status"] = "Cancelled"; v["Closed On"] = T; v.Stage = "Closed"; }
      else if (res === "Received" || res === "Lost") { v["Order Status"] = res === "Received" ? "Received" : "Lost"; v["Lead Status"] = res === "Received" ? "Won" : "Lost"; v["Closed On"] = T; v.Stage = "Closed"; if (c === "R" && rm) v.Remark = (L.Remark ? L.Remark + " | " : "") + rm; }
      else if (c < N_STEPS) { v["S" + (c + 1) + " Planned"] = fmt(addWork(t, step(c + 1, L)["TAT Days"])); v.Stage = String(c + 1); }
      b.disabled = true;
      upd(L, v, c === "R" ? "Order result: " + res : "Step " + c + " " + res, rm).then(function () { d.remove(); render(); toast("Saved"); }).catch(function (e) { b.disabled = false; toast(e.message, true); });
    };
  }

  // ── dashboard ──────────────────────────────────────────────────────────────
  function viewDash(m) {
    var range = S.dash, t = now(), d0 = new Date(t + IST), mStart = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1) - IST, pStart = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() - 1, 1) - IST;
    var inR = function (ms) { if (ms == null) return false; return range === "all" ? true : range === "month" ? ms >= mStart : range === "last" ? ms >= pStart && ms < mStart : ms >= t - 90 * 86400000; };
    var leads = S.leads.filter(function (L) { return inBranch(L) && inR(parse(L["Created On"])); });
    var cnt = function (s) { return leads.filter(function (L) { return (L["Lead Status"] || "Open") === s; }).length; };
    var won = cnt("Won"), lost = cnt("Lost");
    var stage = {}; leads.forEach(function (L) { var c = cur(L); if (c) { var k = c === "R" ? "Order result" : c + ". " + step(c, L).Step; stage[k] = (stage[k] || 0) + 1; } });
    // per-person step performance (steps whose actual falls in range) + pending now
    var P = {};
    var get = function (k) { k = k || "Not assigned"; return P[k] = P[k] || { done: 0, ontime: 0, pend: 0, late: 0, won: 0, lost: 0, lateMs: 0 }; };
    S.leads.forEach(function (L) {
      if (!inBranch(L)) return;
      for (var n = 1; n <= N_STEPS; n++) {
        if (L["S" + n + " Status"] !== "Done") continue; var ac = parse(L["S" + n + " Actual"]); if (!inR(ac)) continue;
        var p = get(L["S" + n + " By"] || doerOf(L, n)), pl = parse(L["S" + n + " Planned"]); p.done++;
        if (pl == null || ac <= pl) p.ontime++; else p.lateMs += ac - pl;
      }
      if (inR(parse(L["Closed On"]))) { if (L["Lead Status"] === "Won") get(L["Lead Assign"]).won++; if (L["Lead Status"] === "Lost") get(L["Lead Assign"]).lost++; }
    });
    pendingTasks().forEach(function (x) { var p = get(x.who); p.pend++; if (x.planned != null && x.planned < t) p.late++; });
    var rows = Object.keys(P).sort().map(function (k) { var p = P[k]; return "<tr><td><b>" + esc(k) + "</b></td><td>" + p.pend + '</td><td class="' + (p.late ? "late" : "") + '">' + p.late + "</td><td>" + p.done + "</td><td>" + (p.done ? Math.round(p.ontime / p.done * 100) + "%" : "—") + '</td><td class="hide-s">' + (p.done - p.ontime ? dur(p.lateMs / (p.done - p.ontime)) : "—") + "</td><td>" + p.won + " / " + p.lost + "</td></tr>"; }).join("");
    m.innerHTML = '<div class="card row"><h2 class="grow" style="margin:0">Dashboard</h2>' + sel("dr", ["all", "month", "last", "90"], range, null, null, { all: "All time", month: "This month", last: "Last month", "90": "Last 90 days" }) + "</div>" +
      '<div class="stats"><div class="stat"><span class="mut small">Leads added</span><b>' + leads.length + '</b></div><div class="stat"><span class="mut small">Open</span><b>' + cnt("Open") + '</b></div><div class="stat"><span class="mut small">Won (order)</span><b class="ontime">' + won + '</b></div><div class="stat"><span class="mut small">Lost</span><b class="late">' + lost + '</b></div><div class="stat"><span class="mut small">Cancelled</span><b>' + cnt("Cancelled") + '</b></div><div class="stat"><span class="mut small">Win rate</span><b>' + (won + lost ? Math.round(won / (won + lost) * 100) + "%" : "—") + "</b></div></div>" +
      '<div class="card" style="margin-top:12px"><h3>Open leads by step</h3>' + (Object.keys(stage).length ? "<table>" + Object.keys(stage).sort().map(function (k) { return "<tr><td>" + esc(k) + "</td><td style=\"width:80px\"><b>" + stage[k] + "</b></td></tr>"; }).join("") + "</table>" : '<p class="mut">No open leads.</p>') + "</div>" +
      '<div class="card" style="overflow:auto"><h3>People</h3><table><thead><tr><th>Person</th><th>Pending</th><th>Overdue</th><th>Steps done</th><th>On time</th><th class="hide-s">Avg delay</th><th>Won / Lost</th></tr></thead><tbody>' + rows + "</tbody></table><p class=\"small mut\">Steps done, on time and won/lost count the chosen period; pending and overdue are as of now.</p></div>";
    $("dr").onchange = function () { S.dash = this.value; render(); };
  }

  // ── settings (Admin) ───────────────────────────────────────────────────────
  function viewSettings(m) {
    var eb = S.setBr && S.branches.indexOf(S.setBr) >= 0 ? S.setBr : (S.branch || S.branches[0]); S.setBr = eb;
    var list = (S.stepsBy[eb] || S.stepsBy[S.branches[0]] || []).slice(0, N_STEPS);
    m.innerHTML = '<div class="card"><h2>Branches</h2><p class="small mut">One per line. A new branch starts with a copy of the first branch\'s steps.</p><textarea id="brs" style="min-height:60px">' + esc(S.branches.join("\n")) + '</textarea><button class="btn" id="sbr" style="margin-top:10px">Save branches</button></div>' +
      '<div class="card"><div class="row"><h2 class="grow" style="margin:0">Steps</h2>' + (S.branches.length > 1 ? sel("sbsel", S.branches, eb, null, "Branch") : "") + '</div><p class="small mut">Doer = a person\'s name, or "Lead Assign Person". TAT = working days after the previous step (Sundays and holidays are skipped).</p><div style="overflow:auto"><table><thead><tr><th>#</th><th>Step</th><th>How</th><th>Doer</th><th>TAT days</th><th>Optional</th></tr></thead><tbody>' +
      list.map(function (s, i) { return "<tr><td>" + (i + 1) + '</td><td><input data-s="Step" data-i="' + i + '" value="' + esc(s.Step) + '"></td><td><input data-s="How" data-i="' + i + '" value="' + esc(s.How) + '"></td><td><select data-s="Doer" data-i="' + i + '">' +
        ["Lead Assign Person"].concat(S.team).concat(S.team.indexOf(s.Doer) < 0 && s.Doer !== "Lead Assign Person" ? [s.Doer] : []).map(function (o) { return '<option' + (o === s.Doer ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") +
        '</select></td><td><input data-s="TAT Days" data-i="' + i + '" type="number" min="0" step="1" style="width:80px" value="' + esc(s["TAT Days"]) + '"></td><td><select data-s="Optional" data-i="' + i + '"><option' + (/^y/i.test(s.Optional) ? "" : " selected") + ">No</option><option" + (/^y/i.test(s.Optional) ? " selected" : "") + ">Yes</option></select></td></tr>"; }).join("") +
      '</tbody></table></div><button class="btn" id="ss" style="margin-top:10px">Save steps</button></div>' +
      '<div class="card"><h2>Business types</h2><p class="small mut">One per line.</p><textarea id="bt">' + esc(types().join("\n")) + '</textarea><button class="btn" id="sb" style="margin-top:10px">Save types</button></div>' +
      '<div class="card"><h2>Holidays</h2><p class="small mut">One per line: date, name — e.g. <i>26/01/2027, Republic Day</i>. Sundays are always off.</p><textarea id="hd" style="min-height:120px">' + esc(Object.keys(S.holidays).sort(function (a, b) { return parse(a) - parse(b); }).map(function (k) { return k + ", " + S.holidays[k]; }).join("\n")) + '</textarea><button class="btn" id="sh" style="margin-top:10px">Save holidays</button></div>' +
      '<div class="card"><div class="row"><h2 class="grow" style="margin:0">👥 Team Members</h2><button class="btn" id="ta">+ Add</button></div><div id="tl" class="small mut" style="margin-top:10px">Loading…</div></div>';
    $("ss").onclick = function () {
      var rows = list.map(function (s, i) { var r = {}; m.querySelectorAll('[data-i="' + i + '"]').forEach(function (e) { r[e.dataset.s] = e.value.trim(); }); return [String(i + 1), r.Step, r.How, r.Doer, String(Math.max(0, parseInt(r["TAT Days"], 10) || 0)), r.Optional, eb]; });
      if (rows.some(function (r) { return !r[1]; })) return toast("Every step needs a name.", true);
      var own = S.stepRows.filter(function (r) { return r.Branch === eb; });
      var ops = own.length >= rows.length ? rows.map(function (r, i) { return { op: "set", tab: "Steps", row: own[i]._row, col: 1, values: [r] }; }) : [{ op: "append", tab: "Steps", rows: rows }];
      api({ op: "batch", ops: ops }).then(load).then(function () { render(); toast("Steps saved"); }).catch(function (e) { toast(e.message, true); });
    };
    if ($("sbsel")) $("sbsel").onchange = function () { S.setBr = this.value; render(); };
    $("sbr").onclick = function () {
      var bs = $("brs").value.split("\n").map(function (x) { return x.trim().replace(/\|/g, ""); }).filter(Boolean);
      if (!bs.length) return toast("Add at least one branch.", true);
      var ops = [{ op: "setBy", tab: "Settings", keyCol: "Key", key: "Branches", values: { Value: bs.join("|") } }];
      var tpl = (S.stepsBy[S.branches[0]] || []).slice(0, N_STEPS);
      bs.forEach(function (b) { if (!S.stepsBy[b] && tpl.length) ops.push({ op: "append", tab: "Steps", rows: tpl.map(function (r) { return [r["Step No"], r.Step, r.How, r.Doer, r["TAT Days"], r.Optional, b]; }) }); });
      api({ op: "batch", ops: ops }).then(load).then(function () { render(); toast("Branches saved"); }).catch(function (e) { toast(e.message, true); });
    };
    $("sb").onclick = function () {
      var v = $("bt").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).join("|"); if (!v) return toast("Add at least one type.", true);
      api({ op: "setBy", tab: "Settings", keyCol: "Key", key: "Business Types", values: { Value: v } }).then(load).then(function () { render(); toast("Saved"); }).catch(function (e) { toast(e.message, true); });
    };
    $("sh").onclick = function () {
      var bad = [], rows = $("hd").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { var p = x.split(/\s*,\s*/), ms = parse(p[0]); if (ms == null) bad.push(x); return [fmt(ms, true), p.slice(1).join(", ") || "Holiday"]; });
      if (bad.length) return toast("Date not understood: " + bad[0] + " (use dd/mm/yyyy)", true);
      api({ op: "read", tab: "Holidays" }).then(function (v) {
        var old = v.length - 1, ops = [{ op: "set", tab: "Holidays", row: 2, col: 1, values: rows }];
        var clear = []; for (var i = rows.length; i < old; i++) clear.push(["", ""]);
        if (clear.length) ops.push({ op: "set", tab: "Holidays", row: 2 + rows.length, col: 1, values: clear });
        return api({ op: "batch", ops: ops });
      }).then(load).then(function () { render(); toast("Holidays saved"); }).catch(function (e) { toast(e.message, true); });
    };
    $("ta").onclick = function () { teamEdit({}); };
    teamList();
  }
  function teamList() {
    api({ op: "teamList" }).then(function (list) {
      $("tl").innerHTML = '<table><thead><tr><th>Name</th><th>Mobile</th><th>Role</th><th>Active</th><th></th></tr></thead><tbody>' + list.map(function (x) {
        return "<tr><td>" + esc(x.name) + (x.me ? " (you)" : "") + "</td><td>" + esc(x.phone) + "</td><td>" + esc(x.role) + "</td><td>" + (x.active ? "Yes" : "No") + '</td><td><button class="btn ghost" data-t="' + x.id + '">✎ Edit</button></td></tr>';
      }).join("") + "</tbody></table>";
      $("tl").querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { teamEdit(list.find(function (x) { return String(x.id) === b.dataset.t; })); }; });
    }).catch(function (e) { $("tl").textContent = e.message; });
  }
  function teamEdit(x) {
    var d = modal("<h2>" + (x.id ? "Edit " + esc(x.name) : "Add team member") + '</h2><label>Name (same spelling as used in leads)</label><input id="t_n" value="' + esc(x.name) + '"><label>Mobile</label><input id="t_p" inputmode="numeric" maxlength="10" value="' + esc(x.phone) + '">' +
      '<label>Role</label>' + sel("t_r", ["Member", "Manager", "Admin"], x.role || "Member", null, null, { Member: "Member (sees own leads)", Manager: "Manager (sees everything)", Admin: "Admin (also manages team & settings)" }) +
      "<label>" + (x.id ? "New PIN (leave blank to keep)" : "PIN (4–8 digits)") + '</label><input id="t_pin" inputmode="numeric" maxlength="8">' +
      (x.id ? '<label>Active</label>' + sel("t_a", ["Yes", "No"], x.active === false ? "No" : "Yes") : "") +
      '<div class="row" style="margin-top:14px"><button class="btn" id="sv">Save</button><button class="btn sec" id="cn">Cancel</button></div>');
    $("cn").onclick = function () { d.remove(); };
    $("sv").onclick = function () {
      api({ op: "teamSave", id: x.id || 0, name: $("t_n").value, phone: $("t_p").value, role: $("t_r").value, pin: $("t_pin").value, lane: x.lane || "", active: $("t_a") ? $("t_a").value : "Yes" })
        .then(load).then(function () { d.remove(); render(); toast("Saved"); }).catch(function (e) { toast(e.message, true); });
    };
  }

  // ── start ──────────────────────────────────────────────────────────────────
  try { S.user = JSON.parse(localStorage.getItem("sfms_user") || "null"); } catch (e) {}
  if (S.user) load().then(render).catch(function (e) { if (S.user) { $("app").innerHTML = '<div class="card empty">' + esc(e.message) + ' <button class="btn" onclick="location.reload()">Retry</button></div>'; } });
  else render();
  setInterval(function () { if (S.user && !document.querySelector(".modal") && document.visibilityState === "visible" && now() - (S.loaded || 0) > 120000) load().then(render).catch(function () {}); }, 30000);
})();
