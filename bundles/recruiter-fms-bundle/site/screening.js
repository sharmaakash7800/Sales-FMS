(function() {
    var F = {
        pos: "",
        exp: "",
        fit: "",
        sort: ""
    };
    var ST_TAB = "AI Screening", EVERY = 5, PER_RUN = 30;
    var ST = null, ST_ROW = {}, ST_T = 0, ST_BUSY = false;
    function num(x) {
        var n = parseFloat(String(x == null ? "" : x).replace(/[^\d.]/g, ""));
        return isNaN(n) ? null : n;
    }
    function appliedOf(c) {
        var v = c["Created On"];
        try {
            if (typeof parseD === "function") {
                var d = parseD(v);
                if (d) return +d;
            }
        } catch (e) {}
        var m = String(v || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
        return m ? +new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : 0;
    }
    function expOf(c) {
        var a = num(c["AI Exp (Yrs)"]);
        if (String(c["AI Exp (Yrs)"] || "").trim() !== "" && a != null) return a;
        var s = String(c["Experience (Yrs)"] || "").trim().toLowerCase();
        if (!s) return null;
        if (/fresher/.test(s)) return 0;
        var m = s.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
        if (m) return (+m[1] + +m[2]) / 2;
        return num(s);
    }
    function relOf(c) {
        var s = String(c["AI Rel Exp (Yrs)"] == null ? "" : c["AI Rel Exp (Yrs)"]).trim();
        if (!s || s === "?") return null;
        return num(s);
    }
    function band(y) {
        if (y == null) return "unk";
        if (y < .5) return "fresher";
        if (y < 2) return "0-2";
        if (y < 5) return "2-5";
        return "5+";
    }
    function fitOf(c) {
        var f = num(c["AI Fit"]);
        return String(c["AI Fit"] || "").trim() === "" ? null : f;
    }
    function fitBand(f) {
        return f == null ? "none" : f >= 70 ? "high" : f >= 40 ? "med" : "low";
    }
    function levelOf(c, y) {
        var l = String(c["AI Level"] || "").trim();
        if (l) return l;
        var b = band(y);
        return b === "unk" ? "" : b === "fresher" ? "Fresher" : b === "0-2" ? "Junior" : b === "2-5" ? "Experienced" : "Senior";
    }
    function prioOf(c) {
        var r = relOf(c), f = fitOf(c);
        if (r == null && f == null) return -1;
        return (r == null ? 0 : 1e3 + Math.min(r, 30) * 100) + (f == null ? 0 : f);
    }
    function match(c) {
        if (F.pos && String(c.Position || "").trim() !== F.pos) return false;
        if (F.exp === "rel") {
            var r = relOf(c);
            if (r == null || r < 1) return false;
        } else if (F.exp && band(expOf(c)) !== F.exp) return false;
        if (F.fit && fitBand(fitOf(c)) !== F.fit) return false;
        return true;
    }
    function anyF() {
        return !!(F.pos || F.exp || F.fit);
    }
    function opt(v, l, cur) {
        return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(l) + "</option>";
    }
    function adm() {
        try {
            return typeof isAdmin === "function" && isAdmin();
        } catch (e) {
            return false;
        }
    }
    function prev() {
        try {
            return typeof PREVIEW !== "undefined" && PREVIEW;
        } catch (e) {
            return false;
        }
    }
    function ago(ms) {
        var m = Math.max(0, Math.round((Date.now() - ms) / 6e4));
        return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago";
    }
    function loadSt(force) {
        if (ST_BUSY || prev() || typeof api !== "function") return;
        if (!force && ST && Date.now() - ST_T < 6e4) return;
        ST_BUSY = true;
        api("read", {
            tab: ST_TAB
        }).then(function(v) {
            var o = {}, rw = {};
            (v || []).forEach(function(r, i) {
                if (!i) return;
                var k = String(r[0] == null ? "" : r[0]).trim();
                if (k) {
                    o[k] = String(r[1] == null ? "" : r[1]).trim();
                    rw[k] = i + 1;
                }
            });
            ST = o;
            ST_ROW = rw;
        }, function() {
            ST = {
                _missing: 1
            };
            ST_ROW = {};
        }).then(function() {
            ST_T = Date.now();
            ST_BUSY = false;
            var el = document.getElementById("aistat");
            if (el) el.outerHTML = stHtml();
        });
    }
    function stHtml() {
        return "";
        var cs = "font-size:11.5px;white-space:nowrap";
        if (prev()) return '<span id="aistat" class="sub2" style="' + cs + '">🤖 preview mode</span>';
        if (!ST) return '<span id="aistat" class="sub2" style="' + cs + '">🤖 checking AI screening…</span>';
        var on = ST.State === "ON", last = +ST["Last Run Ms"] || 0, pend = num(ST.Pending), err = ST["Last Error"] || "", req = /rescreen/i.test(ST.Request || "");
        var btnS = "font-size:10.5px;padding:2px 8px";
        if (!on) {
            return '<span id="aistat" style="display:inline-flex;gap:6px;align-items:center"><span class="chip bad" style="' + cs + '" title="' + esc(ST["Turned Off"] ? "Turned off " + ST["Turned Off"] : "Never turned on") + '">🔴 AI screening OFF</span>' + (adm() ? '<button class="btn sm gold" style="' + btnS + '" onclick="aiHowOn()">⚙ Turn on</button>' : "") + "</span>";
        }
        var stale = !last || Date.now() - last > 20 * 6e4;
        var chip = stale ? '<span class="chip" style="' + cs + ';border-color:#E8B73A;background:#FFF6DD;color:#8A5A00" title="' + esc(err || "No run recorded recently") + '">🟠 AI screening stalled · last run ' + (last ? ago(last) : "never") + "</span>" : '<span class="chip ok" style="' + cs + '" title="' + esc(err ? "Last error: " + err : "Runs every " + EVERY + " min, ~" + PER_RUN + " per run, waiting candidates first") + '">🟢 AI ON · ' + ago(last) + (pend ? " · " + pend + " pending (~" + Math.max(EVERY, Math.ceil(pend / PER_RUN) * EVERY) + " min)" : " · all done") + (err ? " ⚠" : "") + "</span>";
        return '<span id="aistat" style="display:inline-flex;gap:6px;align-items:center">' + chip + (req ? '<span class="sub2" style="' + cs + '">↻ re-screen queued</span>' : adm() ? '<button class="btn sm ghost" style="' + btnS + '" onclick="aiRescreen(this)" title="Re-score everyone, e.g. after editing Job Openings">↻ Re-screen all</button>' : "") + (stale && adm() ? '<button class="btn sm ghost" style="' + btnS + '" onclick="aiHowOn()">⚙ Fix</button>' : "") + "</span>";
    }
    window.aiHowOn = function() {};
    window.aiStRefresh = function() {
        if (typeof closeModal === "function") closeModal();
        ST = null;
        loadSt(true);
        var el = document.getElementById("aistat");
        if (el) el.outerHTML = stHtml();
    };
    window.aiRescreen = function(b) {
        if (!ST_ROW.Request) return toast("Status tab not ready — not available");
        if (!confirm("Re-screen ALL candidates?\nEvery fit score is recalculated over the next runs (~" + PER_RUN + " per " + EVERY + " min). Stages, remarks etc. are not touched.")) return;
        var who = typeof USER !== "undefined" && USER && USER.name || "", t = typeof nowS === "function" ? nowS() : (new Date).toLocaleString("en-IN");
        var ops = [ [ "Request", "Rescreen" ], [ "Requested By", who ], [ "Requested On", t ] ].filter(function(x) {
            return ST_ROW[x[0]];
        }).map(function(x) {
            return {
                op: "set",
                tab: ST_TAB,
                row: ST_ROW[x[0]],
                col: 2,
                values: [ [ x[1] ] ]
            };
        });
        run(b, async function() {
            await api("batch", {
                ops: ops
            });
            ST.Request = "Rescreen";
            if (typeof logIt === "function") await logIt("AI re-screen requested", "All candidates");
        }, "↻ Re-screen queued — starts within " + EVERY + " min");
    };
    function bar() {
        var all = C(), cnt = {}, pos = {}, rel = 0;
        all.forEach(function(c) {
            var p = String(c.Position || "").trim();
            if (p) pos[p] = (pos[p] || 0) + 1;
            var b = band(expOf(c));
            cnt[b] = (cnt[b] || 0) + 1;
            var r = relOf(c);
            if (r != null && r >= 1) rel++;
        });
        var screened = all.filter(function(c) {
            return String(c["AI Screened On"] || "").trim();
        }).length;
        var posOpts = Object.keys(pos).sort().map(function(p) {
            return opt(p, p + " (" + pos[p] + ")", F.pos);
        }).join("");
        var on = F.pos || F.exp || F.fit || F.sort;
        return '<div id="aibar" class="card" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px;border-left:5px solid var(--marigold)">' + '<b style="font-size:13px">🤖 Screen</b>' + '<select onchange="aiFlt(\'pos\',this.value)" style="max-width:260px">' + opt("", "All posts", F.pos) + posOpts + "</select>" + "<select onchange=\"aiFlt('exp',this.value)\">" + opt("", "Any experience", F.exp) + opt("rel", "🎯 Relevant exp 1y+ (" + rel + ")", F.exp) + opt("fresher", "Fresher (" + (cnt.fresher || 0) + ")", F.exp) + opt("0-2", "0–2 yrs (" + (cnt["0-2"] || 0) + ")", F.exp) + opt("2-5", "2–5 yrs (" + (cnt["2-5"] || 0) + ")", F.exp) + opt("5+", "5+ yrs (" + (cnt["5+"] || 0) + ")", F.exp) + opt("unk", "Unknown (" + (cnt.unk || 0) + ")", F.exp) + "</select>" + "<select onchange=\"aiFlt('fit',this.value)\">" + opt("", "Any AI fit", F.fit) + opt("high", "High fit (70+)", F.fit) + opt("med", "Medium (40–69)", F.fit) + opt("low", "Low (<40)", F.fit) + opt("none", "Not screened", F.fit) + "</select>" + "<select onchange=\"aiFlt('sort',this.value)\">" + opt("", "Sort: latest applied first", F.sort) + opt("prio", "Sort: 🎯 call priority (relevant exp → fit)", F.sort) + opt("fit", "Sort: best fit first", F.sort) + opt("exp", "Sort: most experience first", F.sort) + "</select>" + (on ? '<button class="btn sm ghost" onclick="aiFltClear()">✕ Clear</button>' : "") + '<span id="aicount" class="sub2" style="margin-left:auto;font-size:12px"></span>' + '<span class="sub2" style="font-size:11.5px">AI screened ' + screened + " / " + all.length + "</span>" + stHtml() + "</div>";
    }
    function badge(c) {
        var f = fitOf(c);
        if (f == null) return "";
        var col = f >= 70 ? "#1E7B4A" : f >= 40 ? "#B7791F" : "var(--red)";
        var tip = String(c["AI Summary"] || "").trim();
        return '<div class="aibadge" style="margin-top:3px"><span class="chip" title="' + esc(tip) + '" style="font-size:10.5px;border:1px solid ' + col + ";color:" + col + ';background:#fff">Fit ' + Math.round(f) + "</span></div>";
    }
    function paint() {
        document.querySelectorAll("#content tr[data-u]").forEach(function(tr) {
            if (tr.querySelector(".aibadge")) return;
            var c = cand(tr.dataset.u), nm = tr.querySelector(".nm");
            if (!c || !nm) return;
            var anchor = tr.querySelector(".dupbadge") || tr.querySelector(".newbadge") || nm;
            var h = badge(c);
            if (h) anchor.insertAdjacentHTML("afterend", h);
        });
    }
    function expCell(c) {
        var y = expOf(c), lv = levelOf(c, y), r = relOf(c);
        var head = y == null ? "" : y === 0 ? "Fresher" : Math.round(y * 10) / 10 + " yrs";
        if (lv && !(y === 0 && /fresher/i.test(lv))) head += (head ? " · " : "") + lv;
        var relH = r == null ? "" : r >= .5 ? '<div style="font-size:11.5px;font-weight:700;color:#1E7B4A;margin-top:1px">🎯 ' + Math.round(r * 10) / 10 + "y relevant</div>" : '<div style="font-size:11px;color:var(--slate);margin-top:1px">No relevant exp</div>';
        var pts = String(c["AI Points"] || "").split("•").map(function(x) {
            return x.trim();
        }).filter(function(x) {
            return x && x !== "—";
        }).slice(0, 3);
        if (!pts.length) {
            var s = String(c["AI Summary"] || "").replace(/\s*\[no resume text[^\]]*\]/i, "").trim();
            if (s) pts = [ s.length > 60 ? s.slice(0, 58) + "…" : s ];
        }
        var screened = String(c["AI Screened On"] || "").trim();
        if (!head && !pts.length && !relH) return '<span class="sub2" style="font-size:11px">' + (screened ? "—" : "⏳ AI pending") + "</span>";
        return '<div style="font-size:12.5px;font-weight:700;white-space:nowrap">' + esc(head || "—") + "</div>" + relH + (pts.length ? '<div style="font-size:11px;line-height:1.35;color:var(--slate);margin-top:2px">' + pts.map(function(p) {
            return "• " + esc(p);
        }).join("<br>") + "</div>" : "") + (screened ? "" : '<div class="sub2" style="font-size:10px;margin-top:2px">⏳ AI pending</div>');
    }
    function expColumn() {
        document.querySelectorAll("#content table").forEach(function(tb) {
            var rows = tb.querySelectorAll("tr[data-u]");
            if (!rows.length) return;
            var hr = tb.querySelector("thead tr") || tb.querySelector("tr");
            if (!hr) return;
            var ths = [].slice.call(hr.children), pi = -1;
            ths.forEach(function(th, i) {
                if (pi < 0 && /^position$/i.test(String(th.textContent || "").trim())) pi = i;
            });
            if (pi < 0) return;
            if (!hr.querySelector(".aiexp-h")) ths[pi].insertAdjacentHTML("afterend", '<th class="aiexp-h">Experience</th>');
            rows.forEach(function(tr) {
                if (tr.querySelector("td.aiexp")) return;
                var td = tr.children[pi];
                if (!td) return;
                td.insertAdjacentHTML("afterend", '<td class="aiexp" style="min-width:150px;max-width:230px;vertical-align:top">' + expCell(cand(tr.dataset.u) || {}) + "</td>");
            });
        });
    }
    function apply() {
        var trs = [].slice.call(document.querySelectorAll("#content tr[data-u]"));
        if (!trs.length) return;
        var shown = 0;
        trs.forEach(function(tr) {
            var c = cand(tr.dataset.u);
            if (!c) return;
            if (tr.style.display === "none") return;
            if (!match(c)) tr.style.display = "none"; else shown++;
        });
        var parent = trs[0].parentNode;
        var key = F.sort === "prio" ? prioOf : F.sort === "fit" ? function(c) {
            var f = fitOf(c);
            return f == null ? -1 : f;
        } : F.sort === "exp" ? function(c) {
            var y = expOf(c);
            return y == null ? -1 : y;
        } : appliedOf;
        trs.slice().sort(function(a, b) {
            return key(cand(b.dataset.u) || {}) - key(cand(a.dataset.u) || {});
        }).forEach(function(tr) {
            parent.appendChild(tr);
        });
        var se = document.getElementById("all-shown");
        if (se) se.textContent = "showing " + shown + (F.pos ? " · " + F.pos : "");
        var ce = document.getElementById("aicount");
        if (ce) ce.textContent = anyF() ? "AI filter: " + shown + " shown" : F.sort === "prio" ? "🎯 sorted by call priority" : !F.sort ? "🕒 latest applied first" : "";
    }
    function mount() {
        var trs = document.querySelectorAll("#content tr[data-u]");
        if (!trs.length) return;
        var old = document.getElementById("aibar");
        if (old) old.remove();
        var card = trs[0].closest(".card") || trs[0].closest("table");
        if (card) card.insertAdjacentHTML("beforebegin", bar());
        loadSt(false);
    }
    window.aiFlt = function(k, v) {
        F[k] = v;
        window.rAll();
    };
    window.aiFltClear = function() {
        F = {
            pos: "",
            exp: "",
            fit: "",
            sort: ""
        };
        window.rAll();
    };
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof baseRows === "function") {
            var _br = window.baseRows;
            window.baseRows = function() {
                var r = _br.apply(this, arguments);
                return anyF() && typeof VIEW !== "undefined" && VIEW === "all" ? r.filter(match) : r;
            };
        }
        if (typeof rAll !== "function") return;
        var _all = window.rAll;
        window.rAll = function() {
            var r = _all.apply(this, arguments);
            try {
                mount();
                paint();
                expColumn();
                if (typeof updAllStats === "function") window.updAllStats();
                if (typeof applyAllFlt === "function") window.applyAllFlt(); else apply();
            } catch (e) {}
            return r;
        };
        if (typeof applyAllFlt === "function") {
            var _af = window.applyAllFlt;
            window.applyAllFlt = function() {
                var q = String(typeof ALLQ !== "undefined" && ALLQ || "").trim().toLowerCase();
                if (q) {
                    var n = 0, qd = q.replace(/\D/g, "");
                    document.querySelectorAll("#content tr[data-u]").forEach(function(tr) {
                        var c = cand(tr.dataset.u) || {};
                        var hay = (tr.dataset.s || "") + " " + String(c.Email || "").toLowerCase();
                        var ok = hay.indexOf(q) >= 0 || qd.length >= 4 && String(c.Phone || "").replace(/\D/g, "").indexOf(qd) >= 0;
                        tr.style.display = ok ? "" : "none";
                        if (ok) n++;
                    });
                    var e = document.getElementById("all-shown");
                    if (e) e.textContent = "showing " + n + " · search across all candidates";
                    return;
                }
                var r = _af.apply(this, arguments);
                try {
                    apply();
                } catch (e) {}
                return r;
            };
        }
    });
})();

document.addEventListener("DOMContentLoaded", function() {
    var ct = document.getElementById("content");
    if (!ct || typeof boot !== "function" || !window.MutationObserver) return;
    var tries = 0, pending = false;
    new MutationObserver(function() {
        if (pending || tries >= 3) return;
        var t = ct.textContent || "";
        if (!/Could not load the sheet/.test(t) || !/fetch|timed out|HTTP (404|5\d\d)|network/i.test(t)) return;
        tries++;
        pending = true;
        ct.innerHTML = '<div class="loading">Connection is slow — retrying (' + (tries + 1) + " / 4)…</div>";
        setTimeout(function() {
            pending = false;
            try {
                window.boot();
            } catch (e) {}
        }, 2e3 * tries);
    }).observe(ct, {
        childList: true,
        subtree: true
    });
});
