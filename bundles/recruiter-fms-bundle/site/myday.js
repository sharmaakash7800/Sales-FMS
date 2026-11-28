(function() {
    var LANDED = false, MDR = "";
    var RL = {
        R1: "Round 1",
        R2: "Round 2",
        R3: "Round 3"
    };
    var HR_HIDE = [ "dashboard", "followups", "score", "rec" ];
    function css() {
        if (document.getElementById("md-css")) return;
        var s = document.createElement("style");
        s.id = "md-css";
        s.textContent = ".md-row td{vertical-align:top}" + ".md-what{font-weight:600;font-size:13px}" + ".md-go{white-space:nowrap}" + ".md-go .btn{min-width:120px}" + ".md-cand{min-width:300px;max-width:440px}" + ".md-rm{margin-top:5px;max-height:118px;overflow:auto;border:1px solid #F0EEE7;background:#FBFAF7;border-radius:4px}" + ".md-rm div{font-size:11.5px;padding:3px 7px;border-bottom:1px dashed #E3E0D8;line-height:1.35;white-space:normal}" + ".md-rm div:last-child{border-bottom:0}" + ".md-rm .t{font-family:var(--mono);font-size:10.5px;color:var(--slate);white-space:nowrap}" + ".md-rm .nt{background:#FFFBF1}" + ".md-rmh{font-size:10.5px;color:var(--slate);margin-top:4px;display:flex;gap:8px;align-items:center}" + ".md-rmh button{font-size:10.5px;padding:1px 7px}" + ".md-sum{display:flex;gap:18px;flex-wrap:wrap;align-items:center;padding:12px 14px}" + ".md-sum .n{font-family:var(--mono);font-size:26px;font-weight:600;line-height:1}" + ".md-sum .l{font-size:11px;color:var(--slate);text-transform:uppercase;letter-spacing:.6px}";
        document.head.appendChild(s);
    }
    function tsOf(r) {
        var d = parseD(r.Timestamp);
        return d ? d.getTime() : 0;
    }
    function mergedOf(c) {
        try {
            return remarksOf(c).slice().sort(function(a, b) {
                return tsOf(b) - tsOf(a);
            });
        } catch (e) {
            return [];
        }
    }
    function shortTs(s) {
        var d = parseD(s);
        if (!d) return esc(s || "");
        var p = function(n) {
            return String(n).padStart(2, "0");
        };
        return p(d.getDate()) + "/" + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    }
    function rmBox(c) {
        var m = mergedOf(c), notes = String(c.Notes || "").trim();
        if (!m.length && !notes) return c["Last Remarks"] ? '<div class="md-rm"><div>' + esc(c["Last Remarks"]) + "</div></div>" : "";
        var h = '<div class="md-rm">' + (notes ? '<div class="nt">📝 <b>Notes:</b> ' + esc(notes) + "</div>" : "") + m.map(function(r) {
            return '<div><span class="t">' + shortTs(r.Timestamp) + "</span> <b>" + esc(r.By || "") + "</b> — " + esc(r.Remarks || "") + (r["Next Follow-up"] ? ' <span class="t">→ ' + esc(r["Next Follow-up"]) + "</span>" : "") + "</div>";
        }).join("") + "</div>";
        return h + '<div class="md-rmh">' + m.length + " remark" + (m.length === 1 ? "" : "s") + ' <button class="btn sm ghost" onclick="mHist(' + jq(c.UUID) + ')">🗂 History</button></div>';
    }
    var NRT = [ "Call done · Not Responding", "Call done · Not Picked", "📵 Follow-up call — no answer" ], NRS = "No Response", PK_TAG = "⛔ Auto-parked — no answer on 3 calls", SWEPT = false;
    function nrc(c) {
        var n = 0;
        remarksOf(c).forEach(function(r) {
            var x = String(r.Remarks || "");
            if (x.indexOf("[Revived]") === 0) n = 0; else if (NRT.some(function(t) {
                return x.indexOf(t) === 0;
            })) n++;
        });
        return n;
    }
    function isNRst(s) {
        return s === "Not Responding" || s === "Not Picked";
    }
    function parkF(t) {
        return {
            Stage: NRS,
            "Next Follow-up": "",
            "Next Type": "",
            "Last Remarks": PK_TAG,
            "Updated On": t
        };
    }
    function rmk(c, t, text) {
        return {
            Timestamp: t,
            "Candidate UUID": c.UUID,
            "Candidate ID": c["Candidate ID"],
            By: USER.name,
            Stage: NRS,
            Remarks: text,
            "Next Follow-up": ""
        };
    }
    async function sweep() {
        var list = C().filter(function(c) {
            return isActive(c) && nrc(c) >= 3;
        });
        if (!list.length) return;
        var t = nowS(), vals = await api("read", {
            tab: "Candidates"
        }), h = vals[0].map(function(x) {
            return String(x).trim();
        }), ui = h.indexOf("UUID"), at = {};
        if (ui < 0) throw new Error("Candidates has no UUID column");
        for (var i = 1; i < vals.length; i++) at[String(vals[i][ui]).trim()] = i + 1;
        var ops = [], recs = [], done = [];
        list.forEach(function(c) {
            var row = at[c.UUID];
            if (!row) return;
            var f = parkF(t);
            Object.keys(f).forEach(function(k) {
                var ci = h.indexOf(k);
                if (ci >= 0) ops.push({
                    op: "set",
                    tab: "Candidates",
                    row: row,
                    col: ci + 1,
                    values: [ [ f[k] ] ]
                });
            });
            recs.push(rmk(c, t, PK_TAG + " (auto-sweep, " + nrc(c) + " no-answers)"));
            done.push(c);
        });
        for (var j = 0; j < ops.length; j += 250) await api("batch", {
            ops: ops.slice(j, j + 250)
        });
        if (recs.length) await api("append", {
            tab: "Remarks",
            rows: recs.map(function(r) {
                return rowOf("Remarks", r);
            })
        });
        done.forEach(function(c) {
            Object.assign(c, parkF(t));
        });
        recs.forEach(function(r) {
            (DB["Remarks"] = DB["Remarks"] || []).push(Object.assign({
                _row: 0
            }, r));
        });
        logIt("Auto-park sweep", done.length + " leads parked as No Response (3+ unanswered calls)").catch(function() {});
        toast("⛔ Auto-parked " + done.length + " leads with 3+ unanswered calls → 🧲 Talent Pool");
        if (!$("#veil").classList.contains("open")) render();
    }
    function parkPatch() {
        var _fd = window.fuDef;
        if (typeof _fd === "function") window.fuDef = function(id) {
            _fd.apply(this, arguments);
            var c = cand(id), st = v("cn-st");
            if (!c || !isNRst(st)) return;
            var k = nrc(c) + 1;
            if (k !== 3) return;
            var box = $("#cn-fubox"), pk = $("#cn-park"), sv = $("#cn-save");
            if (box) box.style.display = "none";
            if (pk) {
                pk.style.display = "block";
                pk.textContent = '⛔ No answer for the 3rd time — saving parks this lead as "' + NRS + '" (moves to 🧲 Talent Pool).';
            }
            if (sv) sv.textContent = "Save & park lead";
        };
        var _dc = window.doCallNotes;
        window.doCallNotes = function(b, id) {
            var c = cand(id), st = v("cn-st");
            if (!c || !isNRst(st) || nrc(c) + 1 !== 3) return _dc.apply(this, arguments);
            if (!confirm('No answer for the 3rd time → lead will be parked as "' + NRS + '" (Talent Pool). Continue?')) return;
            if (!guard()) {
                closeModal();
                render();
                return;
            }
            var t = nowS(), notes = v("cn-notes") || "Did not pick up (attempt 3)", f = parkF(t);
            f["Call Status"] = st;
            f["Call Done"] = "Yes";
            f["Last Remarks"] = CALL_NOTE_TAG + notes + " · " + st + " · " + PK_TAG;
            var recs = [ rmk(c, t, CALL_NOTE_TAG + notes), rmk(c, t, "Call done · " + st), rmk(c, t, PK_TAG) ], label = c["Candidate ID"] + " · " + c["Candidate Name"];
            Object.assign(c, f);
            recs.forEach(function(r) {
                (DB["Remarks"] = DB["Remarks"] || []).push(Object.assign({
                    _row: 0
                }, r));
            });
            closeModal();
            render();
            toast("⛔ No answer ×3 — lead parked → 🧲 Talent Pool");
            var job = function() {
                logIt("Call logged", label + " · " + st + " · parked (no response ×3) · " + notes).catch(function() {});
                return Promise.all([ setByUUID("Candidates", id, f), api("append", {
                    tab: "Remarks",
                    rows: recs.map(function(r) {
                        return rowOf("Remarks", r);
                    })
                }) ]);
            };
            if (typeof window.rfBgSave === "function") window.rfBgSave(label, job); else job().catch(function(e) {
                toast("⚠ " + e.message);
            });
        };
    }
    function pool() {
        if (isAdmin()) return C().filter(function(c) {
            return !MDR || (c.Recruiter || "") === MDR;
        });
        return myC();
    }
    function today(d) {
        return d && dayKey(d) <= dayKey(new Date);
    }
    function taskOf(c) {
        if (!isActive(c)) return null;
        var id = jq(c.UUID);
        var iv = ivOf(c.UUID).filter(function(i) {
            return i.Status === "Scheduled" && isRoundIv(i) && today(parseD(i["Scheduled On"]));
        })[0];
        if (iv) return {
            p: 1,
            when: iv["Scheduled On"],
            what: "🎯 Take " + (RL[iv.Round] || iv.Round) + " interview" + (iv.Mode ? " · " + iv.Mode : ""),
            btn: "Open interview",
            go: "mLead(" + id + "," + jq(iv.Round) + ")"
        };
        if (!spoke(c)) return {
            p: 2,
            when: c["Created On"],
            what: "📞 First call — new candidate",
            btn: "📞 Call done",
            go: "mCallNotes(" + id + ")",
            red: 1
        };
        if (callDone(c)) return {
            p: 3,
            when: c["Updated On"],
            what: "Set call status (Suitable / Stand By / …)",
            btn: "Set status",
            go: "mCallNotes(" + id + ")"
        };
        if (pendingOut(c) === "Suitable") return {
            p: 4,
            when: c["Updated On"],
            what: "✅ Suitable — send intro & tests, book Round 1",
            btn: "Open",
            go: "mLead(" + id + ")"
        };
        var d = parseD(c["Next Follow-up"]);
        if (!today(d)) return null;
        var ty = String(c["Next Type"] || "Call");
        if (/Joining/i.test(ty)) return {
            p: 5,
            when: c["Next Follow-up"],
            what: "🎉 Confirm joining",
            btn: "Open",
            go: "mLead(" + id + ")"
        };
        if (/CTC/i.test(ty)) return {
            p: 5,
            when: c["Next Follow-up"],
            what: "💰 Discuss / close CTC",
            btn: "Open",
            go: "mLead(" + id + ")"
        };
        if (/Interview/i.test(ty)) {
            var w = waitRound(c);
            return {
                p: 5,
                when: c["Next Follow-up"],
                what: "🗓 Book " + (RL[w] || "next") + " interview",
                btn: "Open",
                go: "mLead(" + id + "," + jq(w || "") + ")"
            };
        }
        var k = nrc(c);
        return {
            p: 5,
            when: c["Next Follow-up"],
            what: "📞 Follow-up call" + (k ? " — " + k + " no-answer" + (k > 1 ? "s" : "") + " so far" + (k >= 2 ? " (next no-answer parks)" : "") : ""),
            btn: "✅ Spoke",
            go: "mCallNotes(" + id + "," + jq("Call Done") + ")",
            btn2: "📵 No answer",
            go2: "mCallNotes(" + id + "," + jq("Not Picked") + ")"
        };
    }
    function tasks() {
        return pool().map(function(c) {
            var t = taskOf(c);
            if (t) {
                t.c = c;
            }
            return t;
        }).filter(Boolean).sort(function(a, b) {
            return a.p - b.p || (parseD(a.when) || 0) - (parseD(b.when) || 0);
        });
    }
    function doneToday() {
        var k = dayKey(new Date), s = {};
        (DB["Remarks"] || []).forEach(function(r) {
            if (r.By === USER.name) {
                var d = parseD(r.Timestamp);
                if (d && dayKey(d) === k) s[r["Candidate UUID"]] = 1;
            }
        });
        return Object.keys(s).length;
    }
    function dashParts() {
        var o = {
            top: "",
            bottom: ""
        };
        try {
            if (typeof window.rDash !== "function") return o;
            window.rDash();
            var ct = $("#content");
            if (!ct) return o;
            var rail = ct.querySelector(".rail"), q = ct.querySelector(".qgrid");
            var cards = [].slice.call(ct.querySelectorAll(".card")).filter(function(c) {
                var h = c.querySelector("h2");
                return h && /job openings|talent pool/i.test(h.textContent || "");
            });
            cards.sort(function(a, b) {
                return (/job openings/i.test(a.textContent) ? 0 : 1) - (/job openings/i.test(b.textContent) ? 0 : 1);
            });
            o.top = (rail ? rail.outerHTML : "") + (q ? q.outerHTML : "");
            o.bottom = cards.map(function(c) {
                return c.outerHTML;
            }).join("");
        } catch (e) {
            console.warn("myday dash", e);
        }
        return o;
    }
    function rMyDay() {
        css();
        var D = dashParts();
        setTitle("☀ My Day");
        var T = tasks(), first = T.filter(function(t) {
            return t.p === 2;
        }).length, iv = T.filter(function(t) {
            return t.p === 1;
        }).length, fu = T.filter(function(t) {
            return t.p === 5;
        }).length, late = T.filter(function(t) {
            var d = parseD(t.when);
            return t.p === 5 && d && dayKey(d) < dayKey(new Date);
        }).length;
        var recSel = isAdmin() ? '<select onchange="mdRec(this.value)" style="max-width:220px">' + sel(recNames(), MDR, "All recruiters") + "</select>" : "";
        var h = D.top + '<div class="card"><div class="md-sum">' + '<div><div class="n">' + T.length + '</div><div class="l">To do now</div></div>' + '<div><div class="n" style="color:var(--blue)">' + iv + '</div><div class="l">Interviews today</div></div>' + '<div><div class="n" style="color:#B00020">' + first + '</div><div class="l">New — first call</div></div>' + '<div><div class="n">' + fu + '</div><div class="l">Follow-ups' + (late ? " (" + late + " overdue)" : "") + "</div></div>" + '<div><div class="n" style="color:var(--green)">' + doneToday() + '</div><div class="l">Updated by you today</div></div>' + '<div style="margin-left:auto">' + recSel + "</div></div></div>" + '<div class="note" style="margin:-6px 0 12px">Work top to bottom. Press the button on the right when the task is done — the row disappears.</div>' + '<div class="card"><div class="hscroll"><table style="min-width:980px"><tr><th>#</th><th>When</th><th>Candidate · all remarks</th><th>Phone</th><th>What to do</th>' + (isAdmin() ? "<th>Recruiter</th>" : "") + "<th></th></tr>" + (T.length ? T.map(function(t, ix) {
            var c = t.c;
            return '<tr class="md-row" data-s="' + sKey(c) + '"><td class="mono">' + (ix + 1) + "</td><td>" + dueChip(t.when) + "</td>" + '<td class="md-cand">' + nameLink(c) + '<div class="sub2">' + esc(c["Candidate ID"]) + " · " + esc(c.Position || "") + "</div>" + rmBox(c) + "</td>" + "<td>" + phCell(c) + '</td><td class="md-what">' + esc(t.what) + "</td>" + (isAdmin() ? "<td>" + esc(c.Recruiter || "—") + "</td>" : "") + '<td class="md-go"><button class="btn sm ' + (t.red ? "red" : "gold") + '" onclick="' + t.go + '">' + esc(t.btn) + "</button>" + (t.go2 ? ' <button class="btn sm red" style="min-width:0" onclick="' + t.go2 + '">' + esc(t.btn2) + "</button>" : "") + "</td></tr>";
        }).join("") : '<tr><td colspan="7" class="empty">🎉 All done for today.</td></tr>') + "</table></div></div>" + D.bottom;
        $("#content").innerHTML = h;
    }
    window.mdRec = function(v) {
        MDR = v;
        render();
    };
    window.mdFollow = function(id) {
        var c = cand(id);
        if (!c) return;
        openModal('<h3>📞 Follow-up call</h3><div class="sub">' + esc(c["Candidate ID"]) + " · " + esc(c["Candidate Name"]) + " · " + esc(c.Position || "") + "</div>" + (c["Last Remarks"] ? '<div class="note">Last: ' + esc(c["Last Remarks"]) + "</div>" : "") + '<label>Did the candidate pick up? *</label><div class="joinq">' + '<label><input type="radio" name="mdp" value="yes" onchange="mdPick()"> ✅ Yes — spoke</label>' + '<label><input type="radio" name="mdp" value="no" onchange="mdPick()"> ❌ No answer</label></div>' + '<label>Notes</label><textarea id="md-notes" rows="3" placeholder="What was discussed? (required if spoke)"></textarea>' + '<label>Next follow-up *</label><input id="md-next" type="datetime-local" value="' + toInput(addH(24)) + '">' + '<div class="actions"><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn green" onclick="mdFollowSave(this,' + jq(id) + ')">Save</button></div>');
    };
    window.mdPick = function() {
        var n = $("#md-next");
        if (n) n.value = toInput(addH(rv("mdp") === "no" ? 4 : 24));
    };
    window.mdFollowSave = function(b, id) {
        var c = cand(id), pick = rv("mdp"), notes = v("md-notes"), next = fromInput(v("md-next")), t = nowS();
        if (!pick) return showErr("Select Yes / No answer.");
        if (pick === "yes" && !notes) return showErr("Add what was discussed.");
        if (!next) return showErr("Pick the next follow-up date & time.");
        var note = (pick === "yes" ? "📞 Follow-up call: " + notes : "📵 Follow-up call — no answer" + (notes ? " · " + notes : "")) + " · next " + next;
        var f = {
            "Next Follow-up": next,
            "Last Remarks": note,
            "Updated On": t
        };
        if (pick === "yes") {
            f["Call Done"] = "Yes";
            f["Notes"] = notes;
        }
        run(b, async function() {
            await setByUUID("Candidates", id, f);
            await appendObj("Remarks", {
                Timestamp: t,
                "Candidate UUID": id,
                "Candidate ID": c["Candidate ID"],
                By: USER.name,
                Stage: c.Stage || "New",
                Remarks: note,
                "Next Follow-up": next
            });
            await logIt("Follow-up call", c["Candidate ID"] + " · " + c["Candidate Name"] + " · " + (pick === "yes" ? "spoke" : "no answer") + " · next " + next);
        }, pick === "yes" ? "✅ Follow-up saved" : "📵 No answer — next call " + next);
    };
    function patch() {
        if (typeof render !== "function" || typeof buildNav !== "function") return;
        var _nav = window.buildNav;
        window.buildNav = function() {
            _nav.apply(this, arguments);
            var N = $("#nav");
            if (!N || !USER || N.querySelector('[data-v="myday"]')) return;
            var n = 0;
            try {
                n = tasks().length;
            } catch (e) {}
            var g = N.querySelector(".nav-group");
            var html = '<div class="nav-item" data-v="myday">☀ My Day <span class="cnt' + (n ? " hot" : "") + '">' + n + "</span></div>";
            if (g) g.insertAdjacentHTML("afterend", html); else N.insertAdjacentHTML("afterbegin", html);
            var el = N.querySelector('[data-v="myday"]');
            el.addEventListener("click", function() {
                nav("myday");
            });
            if (VIEW === "myday") el.classList.add("on");
            (isAdmin() ? [ "score" ] : HR_HIDE).forEach(function(k) {
                [].slice.call(N.querySelectorAll('[data-v="' + k + '"]')).forEach(function(x) {
                    x.remove();
                });
            });
            [].slice.call(N.querySelectorAll(".nav-group")).forEach(function(g) {
                var nx = g.nextElementSibling;
                if (!nx || nx.classList.contains("nav-group")) g.remove();
            });
        };
        parkPatch();
        var _render = window.render;
        window.render = function() {
            if (USER && isAdmin() && !PREVIEW && !SWEPT && C().length) {
                SWEPT = true;
                sweep().catch(function(e) {
                    toast("⚠ Auto-park sweep failed: " + e.message);
                });
            }
            if (USER && !isAdmin() && HR_HIDE.indexOf(VIEW) >= 0) {
                VIEW = "myday";
                VIEWARG = null;
            }
            if (USER && isAdmin() && VIEW === "score") VIEW = "dashboard";
            if (USER && isAdmin() && VIEW === "dashboard") {
                var sc = "";
                try {
                    VIEW = "score";
                    _render.apply(this, arguments);
                    sc = $("#content").innerHTML;
                } catch (e) {
                    console.warn("myday score", e);
                }
                VIEW = "dashboard";
                _render.apply(this, arguments);
                if (sc) $("#content").insertAdjacentHTML("beforeend", '<div id="dash-score" style="margin-top:26px;padding-top:16px;border-top:2px solid var(--line)"><h2 style="font-size:16px;margin:0 0 12px">🏆 Recruiter Scorecard</h2>' + sc + "</div>");
                setTitle("Dashboard");
                document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                    el.classList.toggle("on", el.dataset.v === "dashboard");
                });
                return;
            }
            if (VIEW === "myday") {
                buildNav();
                document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                    el.classList.toggle("on", el.dataset.v === "myday");
                });
                rMyDay();
                if (!$("#nc-new") && $("#title")) $("#title").insertAdjacentHTML("afterend", '<button id="nc-new" class="btn gold sm" style="margin-right:auto" onclick="mNewCand()">+ New Candidate</button>');
                return;
            }
            _render.apply(this, arguments);
        };
        var _go = window.nav;
        window.nav = function(v, a) {
            if (!LANDED && USER) {
                LANDED = true;
                if (!isAdmin()) {
                    v = "myday";
                    a = null;
                }
            }
            return _go.call(this, v, a);
        };
        if (USER && C().length && !LANDED) {
            LANDED = true;
            if (!isAdmin()) nav("myday"); else buildNav();
        }
    }
    document.addEventListener("DOMContentLoaded", function() {
        setTimeout(patch, 0);
    });
})();
