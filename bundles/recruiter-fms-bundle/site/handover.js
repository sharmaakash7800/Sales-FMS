(function() {
    var TAG = "📝 Handover note: ", K = "notes";
    var SCALE = [ "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10" ];
    function note(c) {
        var rm = remarksOf(c);
        for (var i = rm.length - 1; i >= 0; i--) {
            var r = String(rm[i].Remarks || "");
            if (r.indexOf(TAG) === 0) {
                try {
                    var o = JSON.parse(r.slice(TAG.length));
                    o._ts = rm[i].Timestamp;
                    o._by = rm[i].By;
                    return o;
                } catch (e) {}
            }
        }
        return null;
    }
    window.RF_HANDOVER = note;
    function tests(c) {
        var iq = ACTIONS.filter(function(a) {
            return a.k === "iq";
        })[0], dc = ACTIONS.filter(function(a) {
            return a.k === "disc";
        })[0];
        var ri = iq && testResult(c, iq), rd = dc && testResult(c, dc);
        function f(r, k) {
            if (!r) return "";
            var x = r.fields.filter(function(p) {
                return p[0] === k;
            })[0];
            return x ? x[1] : "✓";
        }
        return {
            iq: ri ? f(ri, "IQ Score") : "",
            disc: rd ? f(rd, "DISC Type") : "",
            ok: !!(ri && rd),
            iqSent: iq && sentAt(c, iq.tag),
            discSent: dc && sentAt(c, dc.tag)
        };
    }
    function testsTxt(t) {
        return [ t.iq ? "IQ " + esc(t.iq) : "", t.disc ? "DISC " + esc(t.disc) : "" ].filter(Boolean).join(" · ");
    }
    function testsBar(c) {
        var t = tests(c), id = jq(c.UUID);
        if (t.ok) return "";
        var miss = [ !t.iq ? "IQ test" + (t.iqSent ? " (sent, awaiting result)" : "") : "", !t.disc ? "DISC profile" + (t.discSent ? " (sent, awaiting result)" : "") : "" ].filter(Boolean).join(" + ");
        return '<div class="ho-box miss" style="margin-top:8px">🧠 Before Round 3: ' + esc(miss) + " pending — Round 3 is locked. " + (!t.iq ? '<button class="btn sm red" style="margin-left:6px" onclick="sendWA(' + id + ",'iq')\">📤 " + (t.iqSent ? "Resend" : "Send") + " IQ</button>" : "") + (!t.disc ? '<button class="btn sm red" style="margin-left:6px" onclick="sendWA(' + id + ",'disc')\">📤 " + (t.discSent ? "Resend" : "Send") + " DISC</button>" : "") + '<button class="btn sm ghost" style="margin-left:6px" onclick="refreshTests(' + id + ')">🔄 Refresh results</button></div>';
    }
    function css() {
        if (document.getElementById("ho-css")) return;
        var s = document.createElement("style");
        s.id = "ho-css";
        s.textContent = ".ho-box{margin-top:10px;padding:10px 12px;background:#FFF8DC;border:1px solid #E8C766;border-left:5px solid var(--marigold);font-size:12.5px}" + ".ho-box .t{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;font-size:12px;letter-spacing:.6px;text-transform:uppercase;color:#8A6206;margin-bottom:6px}" + ".ho-box .g{display:grid;grid-template-columns:150px 1fr;gap:3px 10px}" + ".ho-box .g span{color:var(--slate)}" + ".ho-box.miss{background:#FBEFEE;border-color:var(--red);border-left-color:var(--red);color:var(--red);font-weight:600}" + ".ho-nd{display:inline-block;font-family:var(--mono);font-size:11px;font-weight:700;padding:1px 7px;border-radius:2px;color:#fff}" + ".ho-nd.hi{background:var(--green)}.ho-nd.mid{background:var(--marigold);color:var(--ink)}.ho-nd.lo{background:var(--red)}.ho-nd.nd{background:var(--slate)}" + "@media (max-width:820px){.ho-box .g{grid-template-columns:1fr}}";
        document.head.appendChild(s);
    }
    function chip(l, n) {
        if (n === undefined || n === "") return "";
        var x = parseFloat(n), cls = isNaN(x) ? "nd" : x >= 7 ? "hi" : x >= 4 ? "mid" : "lo";
        return '<span class="ho-nd ' + cls + '">' + esc(l) + " " + esc(n) + (isNaN(x) ? "" : "/10") + "</span>";
    }
    function box(c) {
        var o = note(c), id = jq(c.UUID);
        if (!o) return '<div class="ho-box miss">⚠ No handover note yet — Round 2 / Round 3 are locked. <button class="btn sm gold" style="margin-left:8px" onclick="mHandover(' + id + ')">📝 Write handover note</button></div>';
        function r(l, v) {
            return v ? "<span>" + esc(l) + "</span><div>" + v + "</div>" : "";
        }
        return '<div class="ho-box"><div class="t"><span>📝 Handover note — by ' + esc(o._by || "") + " · " + esc(o._ts || "") + '</span><button class="btn sm ghost" style="font-size:10.5px;padding:2px 8px" onclick="mHandover(' + id + ')">✎ Edit</button></div><div class="g">' + r("Current role / company", esc(o.role) + (o.exp ? " · " + esc(o.exp) + " yrs" : "")) + r("CTC (₹ / month)", esc(pm(o.cctc)) + " → <b>" + esc(pm(o.ectc)) + "</b>" + (o.np ? " · NP " + esc(o.np) : "")) + r("Why leaving / why us", esc(o.why)) + r("Strengths", esc(o.str)) + r("Concerns / red flags", o.con ? '<b style="color:var(--red)">' + esc(o.con) + "</b>" : "") + r("English", chip("English", o.eng)) + r("Equity knowledge", chip("Equity", o.eq)) + r("Needy", chip("Needy", o.needy) + (o.needw ? " " + esc(o.needw) : "")) + r("Location / travel", esc(o.loc)) + r("IQ / DISC", testsTxt(tests(c)) || '<b style="color:var(--red)">pending</b>') + r("Overall fit", o.fit ? chip("Fit", o.fit) : o.rt ? "<b>" + esc(o.rt) + "/5</b>" : "") + "</div></div>";
    }
    function clist(c) {
        var it = ACTIONS.map(function(a) {
            return {
                n: a.n,
                l: a.label,
                d: !!(sentAt(c, a.tag) || testResult(c, a) || nrOn(c, a.k))
            };
        }).concat(MARKS.map(function(a) {
            return {
                n: a.n,
                l: String(a.label).replace(/^📝 /, ""),
                d: !!(markOn(c, a) || nrOn(c, a.k))
            };
        }));
        var d = it.filter(function(x) {
            return x.d;
        }).length, all = d === it.length;
        return '<div style="margin-top:4px;font-size:11px"><b style="color:' + (all ? "var(--green)" : "var(--red)") + '">' + (all ? "✅" : "⚠") + " Checklist " + d + "/" + it.length + "</b> " + it.map(function(x) {
            return '<span class="chip ' + (x.d ? "ok" : "bad") + '" style="font-size:10px;padding:0 5px;margin:1px" title="' + esc(x.l) + '">' + (x.d ? "✓" : "✗") + " " + x.n + " " + esc(x.l.length > 22 ? x.l.slice(0, 22) + "…" : x.l) + "</span>";
        }).join("") + "</div>";
    }
    function line(c) {
        var o = note(c);
        var t = tests(c), tl = t.ok ? '<div class="sub2" style="margin-top:3px">🧠 ' + testsTxt(t) + "</div>" : '<div class="sub2" style="color:var(--red);font-weight:600;margin-top:3px">⚠ IQ / DISC pending' + (testsTxt(t) ? " (" + testsTxt(t) + " in)" : "") + "</div>";
        if (!o) return '<div class="sub2" style="color:var(--red);font-weight:600;margin-top:3px">⚠ No handover note</div>' + tl;
        return tl + '<div class="sub2" style="margin-top:3px">' + [ chip("Fit", o.fit), chip("English", o.eng), chip("Equity", o.eq), chip("Needy", o.needy) ].filter(Boolean).join(" ") + (o.fit ? "" : o.rt ? " HR " + esc(o.rt) + "/5" : "") + (o.loc ? " · 📍 " + esc(o.loc) : "") + (o.con ? ' · <b style="color:var(--red)">⚠ ' + esc(o.con) + "</b>" : "") + "</div>";
    }
    window.mHandover = function(id) {
        var c = cand(id);
        if (!c) return;
        var o = note(c) || {}, np = o.np || c["Notice Period"] || "", npOpts = NOTICE.indexOf(np) < 0 && np ? NOTICE.concat([ np ]) : NOTICE;
        openModal('<h3>📝 Handover note — for the Round 2 / Round 3 interviewers</h3><div class="sub">' + esc(c["Candidate ID"]) + " · " + esc(c["Candidate Name"]) + " · " + esc(c.Position || "") + "</div>" + '<div class="grid2"><div><label>Current role / company *</label><input id="ho-role" value="' + esc(o.role || "") + '" placeholder="e.g. RM at HDFC Bank"></div>' + '<div><label>Experience (yrs) *</label><input id="ho-exp" type="number" min="0" step="0.5" value="' + esc(o.exp || c["Experience (Yrs)"] || "") + '"></div>' + "<div>" + ctcInput("ho-cctc", o.cctc || c["Current CTC"], "Current CTC (₹ / month) *") + "</div><div>" + ctcInput("ho-ectc", o.ectc || c["Expected CTC"], "Expected CTC (₹ / month) *") + "</div>" + '<div><label>Notice period *</label><select id="ho-np">' + sel(npOpts, np, "—") + "</select></div>" + '<div><label>Overall fit (0-10) *</label><select id="ho-fit">' + sel(SCALE, o.fit || "", "—") + "</select></div></div>" + '<label>Location / travel time to office *</label><input id="ho-loc" value="' + esc(o.loc || "") + '" placeholder="e.g. Zirakpur · 35 min by bike">' + '<label>Why leaving / why us *</label><input id="ho-why" value="' + esc(o.why || "") + '" placeholder="One line">' + '<label>Strengths *</label><input id="ho-str" value="' + esc(o.str || "") + '" placeholder="One line">' + '<label>Concerns / red flags</label><input id="ho-con" value="' + esc(o.con || "") + '" placeholder="Optional — job hopping, CTC gap, distance…">' + '<div class="grid3"><div><label>English (0-10) *</label><select id="ho-eng">' + sel(SCALE, o.eng || "", "—") + "</select></div>" + '<div><label>Equity knowledge (0-10) *</label><select id="ho-eq">' + sel(SCALE, o.eq || "", "—") + "</select></div>" + '<div><label>Needy (0-10) *</label><select id="ho-needy">' + sel(SCALE, SCALE.indexOf(String(o.needy)) >= 0 ? o.needy : "", "—") + '</select><div class="hint">10 = badly needs this job</div></div></div>' + '<label>Why (needy) *</label><input id="ho-needw" value="' + esc(o.needw || "") + '" placeholder="e.g. unemployed 3 months, family sole earner">' + '<div class="actions"><button class="btn ghost" onclick="mLead(' + jq(id) + ')">← Back</button><button class="btn gold" onclick="doHandover(this,' + jq(id) + ')">Save handover note</button></div>', true);
        setTimeout(function() {
            var e = $("#ho-role");
            if (e) e.focus();
        }, 30);
    };
    window.doHandover = function(b, id) {
        var c = cand(id);
        if (!c) return;
        var o = {
            role: v("ho-role"),
            exp: v("ho-exp"),
            cctc: v("ho-cctc"),
            ectc: v("ho-ectc"),
            np: v("ho-np"),
            fit: v("ho-fit"),
            loc: v("ho-loc"),
            why: v("ho-why"),
            str: v("ho-str"),
            con: v("ho-con"),
            eng: v("ho-eng"),
            eq: v("ho-eq"),
            needy: v("ho-needy"),
            needw: v("ho-needw")
        };
        var miss = [ [ "role", "Current role / company" ], [ "exp", "Experience" ], [ "cctc", "Current CTC" ], [ "ectc", "Expected CTC" ], [ "np", "Notice period" ], [ "loc", "Location / travel time" ], [ "fit", "Overall fit" ], [ "why", "Why leaving / why us" ], [ "str", "Strengths" ], [ "eng", "English" ], [ "eq", "Equity knowledge" ], [ "needy", "Needy" ], [ "needw", "Why (needy)" ] ].filter(function(f) {
            return !o[f[0]];
        }).map(function(f) {
            return f[1];
        });
        if (miss.length) return showErr("Fill: " + miss.join(", "));
        var t = nowS(), stg = c.Stage || "New", mk = MARKS.filter(function(a) {
            return a.k === K;
        })[0];
        var f = {
            "Experience (Yrs)": o.exp,
            "Current CTC": o.cctc,
            "Expected CTC": o.ectc,
            "Notice Period": o.np,
            "Updated On": t
        };
        run(b, async function() {
            await appendObj("Remarks", {
                Timestamp: t,
                "Candidate UUID": id,
                "Candidate ID": c["Candidate ID"],
                By: USER.name,
                Stage: stg,
                Remarks: TAG + JSON.stringify(o),
                "Next Follow-up": ""
            });
            if (mk && !markOn(c, mk)) await appendObj("Remarks", {
                Timestamp: t,
                "Candidate UUID": id,
                "Candidate ID": c["Candidate ID"],
                By: USER.name,
                Stage: stg,
                Remarks: mk.tag,
                "Next Follow-up": ""
            });
            await setByUUID("Candidates", id, f);
            await logIt("Handover note saved", c["Candidate ID"] + " · " + c["Candidate Name"] + " · Eng " + o.eng + " · Equity " + o.eq + " · Needy " + o.needy + "/10 · Fit " + o.fit + "/10");
        }, "📝 Handover note saved — Round 2 / 3 unlocked", reopen(id));
    };
    var SUB = [ "zoomown", "calcand", "calfinal" ], BK = "booked";
    function sub(k) {
        return MARKS.filter(function(a) {
            return a.k === k;
        })[0];
    }
    function checklist() {
        if (MARKS.some(function(a) {
            return a.k === BK;
        })) return;
        var subs = SUB.map(sub).filter(Boolean), zf = sub("zoomfms");
        if (subs.length !== 3) return;
        window.RF_HIDDEN_MARKS = {};
        subs.concat(zf ? [ zf ] : []).forEach(function(a) {
            RF_HIDDEN_MARKS[a.k] = a;
        });
        var keep = MARKS.filter(function(a) {
            return SUB.indexOf(a.k) < 0 && a.k !== "zoomfms";
        });
        var bi = keep.map(function(a) {
            return a.k;
        }).indexOf("notes") + 1;
        keep.splice(bi, 0, {
            k: BK,
            label: "Interview booked (Zoom owner + calendar invites)",
            tag: "",
            undo: ""
        });
        MARKS.length = 0;
        keep.forEach(function(a, i) {
            a.n = ACTIONS.length + i + 1;
            MARKS.push(a);
        });
        var _mo = window.markOn;
        window.markOn = function(c, a) {
            if (a && a.k === BK) {
                var t = "";
                for (var i = 0; i < subs.length; i++) {
                    var x = _mo(c, subs[i]);
                    if (!x) return "";
                    t = x;
                }
                return t;
            }
            return _mo.apply(this, arguments);
        };
        var _no = window.nrOn;
        window.nrOn = function(c, k) {
            if (k === BK) {
                var t = "";
                for (var i = 0; i < SUB.length; i++) {
                    var x = _no(c, SUB[i]);
                    if (!x) return "";
                    t = x;
                }
                return t;
            }
            return _no.apply(this, arguments);
        };
        function write(c, id, texts, toastMsg, logMsg) {
            var t = nowS();
            var recs = texts.map(function(x) {
                return {
                    Timestamp: t,
                    "Candidate UUID": id,
                    "Candidate ID": c["Candidate ID"],
                    By: USER.name,
                    Stage: c.Stage || "New",
                    Remarks: x,
                    "Next Follow-up": ""
                };
            });
            recs.forEach(function(r) {
                (DB["Remarks"] = DB["Remarks"] || []).push(Object.assign({
                    _row: 0
                }, r));
            });
            if (!PREVIEW) {
                api("append", {
                    tab: "Remarks",
                    rows: recs.map(function(r) {
                        return rowOf("Remarks", r);
                    })
                }).catch(function(e) {
                    toast("⚠ " + e.message);
                });
                if (logMsg) logIt(logMsg, c["Candidate ID"] + " · " + c["Candidate Name"]).catch(function() {});
            }
            if (toastMsg) toast(toastMsg);
        }
        var _md = window.markDone;
        window.markDone = function(id, k) {
            if (k !== BK) return _md.apply(this, arguments);
            var c = cand(id);
            if (!c) return;
            var on = !window.markOn(c, {
                k: BK
            });
            write(c, id, subs.map(function(a) {
                return on ? a.tag : a.undo;
            }), on ? "✅ Interview booked — Zoom + calendars done" : "⬜ Interview booked — marked not done", "Interview booked (Zoom + calendars) — " + (on ? "done" : "not done"));
            render();
            if ($("#veil").classList.contains("open") && $("#lead-" + id)) mLead(id);
        };
        var _nt = window.nrToggle;
        window.nrToggle = function(id, k) {
            if (k !== BK) return _nt.apply(this, arguments);
            var c = cand(id);
            if (!c) return;
            var on = !window.nrOn(c, BK);
            write(c, id, subs.map(function(a) {
                return (on ? NR_ON : NR_OFF) + a.label + " [" + a.k + "]";
            }), on ? "⊘ Interview booked — Not Required" : "↺ Interview booked — required again", "Interview booked — " + (on ? "not required" : "required again"));
            render();
            if ($("#veil").classList.contains("open") && $("#lead-" + id)) mLead(id);
        };
        var _sv = window.saveVLink;
        window.saveVLink = function(id) {
            var c = cand(id), before = c && vLink(c);
            _sv.apply(this, arguments);
            var after = c && vLink(c);
            if (zf && c && after && after.url && after.url !== (before && before.url) && !_mo(c, zf)) write(c, id, [ zf.tag ], "", "Zoom interview link in FMS — auto-ticked");
        };
    }
    function patch() {
        if (typeof mLead !== "function" || typeof doRound !== "function") return;
        css();
        var mk = MARKS.filter(function(a) {
            return a.k === K;
        })[0];
        if (mk) mk.label = "📝 Handover note for the Round 2 / Round 3 interviewers";
        checklist();
        var _md = window.markDone;
        window.markDone = function(id, k) {
            if (k === K) {
                var c = cand(id);
                if (c && !note(c)) return mHandover(id);
            }
            return _md.apply(this, arguments);
        };
        var _dr = window.doRound;
        window.doRound = function(b, id, r, focus) {
            var c = cand(id);
            if ((r === "R2" || r === "R3") && c && !note(c)) return showErr("📝 Write the Handover note first (yellow box at the top) — Round 2 / Round 3 are locked until then.");
            if (r === "R3" && c && !tests(c).ok) return showErr("🧠 IQ test + DISC profile results are required before Round 3 — send them from the red bar at the top, then 🔄 Refresh results.");
            return _dr.apply(this, arguments);
        };
        var _ml = window.mLead;
        window.mLead = function(id, focus) {
            _ml.apply(this, arguments);
            try {
                var c = cand(id), m = $("#modal");
                if (!c || !m || !$("#lead-" + id)) return;
                var at = m.querySelector(".sc-top") || m.querySelector(".sub");
                if (at) at.insertAdjacentHTML("afterend", box(c) + (passed(ivRound(id, "R3")) ? "" : testsBar(c)));
            } catch (e) {
                console.warn("handover", e);
            }
        };
        var _bn = window.buildNav;
        window.buildNav = function() {
            _bn.apply(this, arguments);
            try {
                var N = $("#nav");
                if (!N || !USER || !isAdmin() || N.querySelector('[data-v="queue"][data-a="3"]')) return;
                var q = N.querySelectorAll('[data-v="queue"]'), at = q[q.length - 1] || N.querySelector('[data-v="pool"]') || N.querySelector('[data-v="all"]');
                if (!at) return;
                var n = queueOf("R3").length;
                at.insertAdjacentHTML("afterend", '<div class="nav-item" data-v="queue" data-a="3">R3 · ' + esc(ROUND_PLAN[2].short) + ' <span class="cnt' + (n ? " hot" : "") + '">' + n + "</span></div>");
                var el = N.querySelector('[data-v="queue"][data-a="3"]');
                el.addEventListener("click", function() {
                    nav("queue", 3);
                });
                if (VIEW === "queue" && VIEWARG === 3) el.classList.add("on");
            } catch (e) {
                console.warn("handover nav", e);
            }
        };
        var _r = window.render;
        window.render = function() {
            _r.apply(this, arguments);
            if (VIEW !== "queue" || !(VIEWARG >= 2)) return;
            try {
                document.querySelectorAll("#content tr[data-s]").forEach(function(tr) {
                    var bt = tr.querySelector('button[onclick^="mLead("]');
                    if (!bt) return;
                    var m = String(bt.getAttribute("onclick")).match(/^mLead\("([^"]+)"/);
                    var c = m && cand(m[1]);
                    if (!c) return;
                    var td = tr.querySelector("td");
                    if (td) td.insertAdjacentHTML("beforeend", line(c) + clist(c));
                });
            } catch (e) {
                console.warn("handover queue", e);
            }
        };
    }
    document.addEventListener("DOMContentLoaded", function() {
        setTimeout(patch, 0);
    });
})();
