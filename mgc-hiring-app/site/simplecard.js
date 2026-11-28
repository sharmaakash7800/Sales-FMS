(function() {
    var SHOW = {};
    function css() {
        if (document.getElementById("sc-css")) return;
        var s = document.createElement("style");
        s.id = "sc-css";
        s.textContent = ".sc-top{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:10px 0 4px;padding:10px 12px;background:#FFFBF1;border:1px solid #F1DDAE}" + ".sc-top .k{font-size:11px;color:var(--slate);text-transform:uppercase;letter-spacing:.6px;margin-right:4px}" + ".sc-top b{font-family:var(--mono);font-size:13px}" + ".sc-top .btn{margin-left:auto}" + ".actbar.sc{margin-top:12px}" + ".sc-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}" + ".sc-head>b{font-size:13px;white-space:nowrap}" + ".sc-bar{flex:1;min-width:120px;height:8px;background:#DCEFE3;border-radius:4px;overflow:hidden}" + ".sc-bar i{display:block;height:100%;background:var(--green)}" + ".sc-bar.low i{background:var(--red)}" + ".sc-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0;border-top:1px dashed #CDEBD6}" + ".sc-row:first-of-type{border-top:0}" + ".sc-row .main{min-width:0;flex:0 1 auto;text-align:left}" + ".sc-row .na{margin-left:auto;font-size:10.5px;padding:2px 8px}" + ".sc-row.done .lab{font-size:12.5px;color:var(--green);font-weight:600}" + ".sc-ok{margin-top:8px;font-size:12.5px;color:var(--green);font-weight:600}" + ".sc-list{margin-top:8px}" + "#modal .kv{margin-top:6px}";
        document.head.appendChild(s);
    }
    function items(c) {
        return ACTIONS.map(function(a) {
            var s = sentAt(c, a.tag), res = testResult(c, a), nr = nrOn(c, a.k);
            return {
                a: a,
                wa: true,
                s: s,
                res: res,
                nr: nr,
                done: !!(s || res || nr)
            };
        }).concat(MARKS.map(function(a) {
            var s = markOn(c, a), nr = nrOn(c, a.k);
            return {
                a: a,
                wa: false,
                s: s,
                nr: nr,
                done: !!(s || nr)
            };
        }));
    }
    function row(c, x) {
        var a = x.a, id = jq(c.UUID), k = jq(a.k), num = '<span class="num">' + a.n + "</span>";
        if (!x.done) {
            var btn = x.wa ? '<button class="btn sm red main" onclick="sendWA(' + id + "," + k + ')">' + num + "📤 Send " + esc(a.label) + "</button>" : '<button class="btn sm red main" title="Click when done" onclick="markDone(' + id + "," + k + ')">' + num + "☐ " + esc(a.label) + "</button>";
            return '<div class="sc-row">' + btn + '<button class="btn sm ghost na" title="Not required for this candidate — not counted in the score" onclick="nrToggle(' + id + "," + k + ')">N/A</button></div>';
        }
        var info, undo;
        if (x.nr) {
            info = nrChip(x.nr);
            undo = '<button class="btn sm ghost na" onclick="nrToggle(' + id + "," + k + ')">Undo N/A</button>';
        } else if (x.wa) {
            info = x.res ? scoreHtml(x.res) : '<span class="chip ok">✓ Sent ' + esc(x.s) + "</span>" + (a.tab ? ' <span class="chip today">⏳ Awaiting result</span>' : "");
            undo = '<button class="btn sm ghost na" onclick="sendWA(' + id + "," + k + ')">↻ Resend</button>';
        } else {
            info = '<span class="chip ok">✓ ' + esc(x.s) + "</span>";
            undo = '<button class="btn sm ghost na" onclick="markDone(' + id + "," + k + ')">Undo</button>';
        }
        return '<div class="sc-row done"><span class="lab">' + num + "✓ " + esc(a.label) + "</span>" + info + undo + "</div>";
    }
    function linkRow(c) {
        var L = vLink(c);
        if (L && L.url) return '<div class="sc-row done"><a class="btn sm green" style="text-decoration:none" href="' + esc(L.url) + '" target="_blank" rel="noopener">🔗 Open interview link ↗</a><span class="sub2">saved ' + esc(L.ts) + "</span></div>";
        return vLinkRow(c);
    }
    function actBar(c) {
        css();
        var it = items(c), done = it.filter(function(x) {
            return x.done;
        }).length, tot = it.length, pend = it.filter(function(x) {
            return !x.done;
        }), show = !!SHOW[c.UUID], id = jq(c.UUID), pct = Math.round(done / tot * 100), L = vLink(c), list = (show ? it : pend).map(function(x) {
            return row(c, x);
        }).join("");
        if (show || !(L && L.url)) list += linkRow(c);
        return '<div class="actbar sc"><div class="sc-head"><b>Checklist ' + done + "/" + tot + "</b>" + '<div class="sc-bar' + (pct < 50 ? " low" : "") + '"><i style="width:' + pct + '%"></i></div>' + (done ? '<button class="btn sm ghost" style="font-size:10.5px;padding:2px 8px" onclick="scShow(' + id + ')">' + (show ? "Hide done" : "Show done (" + done + ")") + "</button>" : "") + '<button class="btn sm ghost" style="font-size:10.5px;padding:2px 8px" title="Refresh IQ / DISC scores" onclick="refreshTests(' + id + ')">🔄</button></div>' + (pend.length || show ? "" : '<div class="sc-ok">✓ All steps done</div>') + '<div class="sc-list">' + list + "</div>" + (c.Email ? "" : '<div class="sub2" style="margin-top:4px">ℹ No email on file — tests will pre-fill mobile only.</div>') + "</div>";
    }
    window.scShow = function(id) {
        SHOW[id] = !SHOW[id];
        if ($("#lead-" + id)) mLead(id);
    };
    window.scGo = function() {
        var m = $("#modal");
        if (!m) return;
        var s = [].slice.call(m.querySelectorAll(".sec")).filter(function(e) {
            return !e.classList.contains("done") && !e.classList.contains("locked");
        })[0];
        if (s) m.scrollTop = s.offsetTop - 20;
    };
    function top(id) {
        var c = cand(id), m = $("#modal");
        if (!c || !m || !$("#lead-" + id)) return;
        var sub = m.querySelector(".sub"), kv = m.querySelector(".kv"), bar = m.querySelector(".actbar");
        var ci = ivRound(id, "CTC"), ji = ivRound(id, "Joining");
        var fin = c["Final CTC"] || ctcAmt(ci);
        var ctc = fin ? pm(fin) + " (final)" : c["Current CTC"] || c["Expected CTC"] ? pm(c["Current CTC"]) + " → " + pm(c["Expected CTC"]) : "—";
        var jd = c["Joining Date"] || (ji ? dOnly(ji["Scheduled On"]) : "") || "—";
        var nxt = [].slice.call(m.querySelectorAll(".sec")).filter(function(e) {
            return !e.classList.contains("done") && !e.classList.contains("locked");
        })[0];
        var nl = nxt ? String((nxt.querySelector("h4>span") || nxt).textContent).replace(/^[✓\d]+/, "").trim() : "";
        var h = '<div class="sc-top"><span><span class="k">Stage</span>' + stageChip(c.Stage) + "</span>" + '<span><span class="k">CTC</span><b>' + esc(ctc) + "</b></span>" + '<span><span class="k">Joining</span><b>' + esc(jd) + "</b></span>" + (nl ? '<button class="btn sm gold" onclick="scGo()">Next: ' + esc(nl) + " →</button>" : '<span class="chip ok" style="margin-left:auto">✓ All steps done</span>') + "</div>";
        if (sub) sub.insertAdjacentHTML("afterend", h);
        if (kv && bar) bar.parentNode.insertBefore(kv, bar);
    }
    function patch() {
        if (typeof mLead !== "function" || typeof window.actBar !== "function") return;
        window.actBar = actBar;
        var _ml = window.mLead;
        window.mLead = function(id, focus) {
            _ml.apply(this, arguments);
            try {
                top(id);
            } catch (e) {
                console.warn("simplecard", e);
            }
        };
    }
    document.addEventListener("DOMContentLoaded", function() {
        setTimeout(patch, 0);
    });
})();

document.write('<script src="priority.js"><\/script>');
