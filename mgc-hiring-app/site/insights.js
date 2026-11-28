(function() {
    var REASONS = [ "Timing — not available now", "CTC mismatch", "Location", "Role / designation mismatch", "Skills / experience gap", "Communication", "Not interested", "Other" ];
    var REENG = [ "Timing — not available now", "CTC mismatch", "Location", "Role / designation mismatch", "Other" ];
    var TAG = "🏷 Pool reason: ";
    function IVP() {
        return (typeof ROUND_PLAN !== "undefined" ? ROUND_PLAN : []).filter(function(p) {
            return p.who && p.who !== "Not set";
        }).map(function(p) {
            return {
                k: pKey(p.who),
                n: p.who,
                r: p.r
            };
        });
    }
    var BUCKETS = [ "Stand By", "Interview hold", "On Hold", "Offer declined", "No response" ];
    window.RF_POOL_REASONS = REASONS;
    window.RF_POOL_TAG = TAG;
    var PL_DES = "", PL_WHY = "", PL_B = "", SC_P = "today", SC_F = "", SC_T = "";
    function low(s) {
        return String(s || "").trim().toLowerCase();
    }
    function reasonOf(c) {
        var rm = remarksOf(c);
        for (var i = rm.length - 1; i >= 0; i--) {
            var r = String(rm[i].Remarks || "");
            if (r.indexOf("[Revived]") === 0) return "";
            if (r.indexOf(TAG) === 0) {
                var x = r.slice(TAG.length).trim();
                return x === "(cleared)" ? "" : x;
            }
        }
        return "";
    }
    function ivHold(c) {
        var l = ivOf(c.UUID).filter(isRoundIv), last = l[l.length - 1];
        return last && last.Status === "Done" && last.Result === "Hold" ? last.Round || "" : "";
    }
    function bucket(c) {
        if (isJoined(c)) return "";
        var r = reasonOf(c);
        if (r && REENG.indexOf(r) < 0) return "";
        if (c.Stage === "On Hold") return "On Hold";
        if (c.Stage === "Offer Declined") return "Offer declined";
        if (c.Stage === "No Response") return "No response";
        if (isParked(c) || c.Status !== "Routed") return "";
        if (ivHold(c)) return "Interview hold";
        if (early(c) && curStatus(c) === "On Stand By") return "Stand By";
        return "";
    }
    function bucketLbl(c) {
        var b = bucket(c);
        if (b === "Interview hold") return "Interview hold · " + ivHold(c);
        return b;
    }
    function inPool(c) {
        return !!bucket(c);
    }
    window.RF_IN_POOL = inPool;
    function pool() {
        return myC().filter(inPool);
    }
    function openOps() {
        return (DB["Job Openings"] || []).filter(function(o) {
            return (o.Status || "Open") === "Open" && o.Designation;
        });
    }
    function matches(des) {
        return pool().filter(function(c) {
            return low(c.Position) === low(des);
        });
    }
    function matchIds() {
        var s = {};
        openOps().forEach(function(o) {
            matches(o.Designation).forEach(function(c) {
                s[c.UUID] = 1;
            });
        });
        return Object.keys(s);
    }
    window.setPoolReason = function(id, r) {
        var c = cand(id);
        if (!c) return;
        var rec = {
            Timestamp: nowS(),
            "Candidate UUID": id,
            "Candidate ID": c["Candidate ID"],
            By: USER.name,
            Stage: c.Stage || "New",
            Remarks: TAG + (r || "(cleared)"),
            "Next Follow-up": ""
        };
        (DB["Remarks"] = DB["Remarks"] || []).push(Object.assign({
            _row: 0
        }, rec));
        render();
        if (PREVIEW) {
            toast("Preview only — not saved");
            return;
        }
        appendObj("Remarks", rec).then(function() {
            toast(r && REENG.indexOf(r) < 0 ? "🏷 Reason saved — removed from Talent Pool" : "🏷 Reason saved");
        }).catch(function(e) {
            toast("⚠ " + e.message);
        });
    };
    function mNotSuitable2(id) {
        var c = cand(id);
        if (!c) return;
        openModal('<h3>Not Suitable — close lead?</h3><div class="sub">' + esc(c["Candidate ID"]) + " · " + esc(c["Candidate Name"]) + " · " + esc(c.Position) + "</div>" + '<div class="note" style="color:var(--red);margin-top:12px">Lead will be closed → Parked as “Not Suitable” and removed from the 🧲 Talent Pool.</div>' + '<label>Reason *</label><select id="ns-why">' + sel(REASONS, "", "— pick reason —") + "</select>" + '<label>Remarks</label><textarea id="ns-rmk" rows="2" placeholder="Optional — details"></textarea>' + '<div class="actions"><button class="btn ghost" onclick="closeModal();render()">Cancel</button><button class="btn danger" onclick="doNotSuitable(this,' + jq(id) + ')">Close lead</button></div>');
    }
    function doNotSuitable2(b, id) {
        var c = cand(id), why = v("ns-why"), rmk = v("ns-rmk"), t = nowS();
        if (!c) return;
        if (!why) return showErr("Pick the reason.");
        var note = "Call done · Not Suitable — " + why + (rmk ? ": " + rmk : "");
        run(b, async function() {
            await setByUUID("Candidates", id, {
                Stage: "Not Suitable",
                "Call Status": "Not Suitable",
                "Last Remarks": note,
                "Next Follow-up": "",
                "Next Type": "",
                "Updated On": t
            });
            await appendObj("Remarks", {
                Timestamp: t,
                "Candidate UUID": id,
                "Candidate ID": c["Candidate ID"],
                By: USER.name,
                Stage: "Not Suitable",
                Remarks: note,
                "Next Follow-up": ""
            });
            await appendObj("Remarks", {
                Timestamp: t,
                "Candidate UUID": id,
                "Candidate ID": c["Candidate ID"],
                By: USER.name,
                Stage: "Not Suitable",
                Remarks: TAG + why,
                "Next Follow-up": ""
            });
            await logIt("Status set", c["Candidate ID"] + " · " + c["Candidate Name"] + " · Not Suitable (" + why + ") → closed");
        }, "🔒 Not suitable — lead closed");
    }
    window.plDes = function(d) {
        PL_DES = d;
        PL_WHY = "";
        PL_B = "";
        render();
    };
    window.plSet = function(k, val) {
        if (k === "d") PL_DES = val; else if (k === "w") PL_WHY = val; else if (k === "b") PL_B = val;
        render();
    };
    function bChip(c) {
        var b = bucket(c), cls = b === "Stand By" ? "blue" : b === "Interview hold" ? "today" : b === "On Hold" ? "up" : "bad";
        return '<span class="chip ' + cls + '">' + esc(bucketLbl(c)) + "</span>";
    }
    function poolCv(c) {
        var u = String(c["Resume Link"] || "").trim();
        if (!/^https?:\/\//i.test(u)) return '<div class="sub2" style="margin-top:3px;color:var(--slate)">📄 No resume</div>';
        return '<div style="margin-top:4px"><a class="btn sm ghost" href="' + esc(u) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">📄 Resume</a></div>';
    }
    function poolApplied(c) {
        var a = c["Created On"], s = String(c.Source || "").trim();
        if (!a && !s) return "";
        return '<div class="sub2" style="margin-top:3px;white-space:nowrap">' + (a ? "Applied " + esc(dOnly(a)) : "") + (a && s ? " · " : "") + (s ? esc(s) : "") + "</div>";
    }
    function rPool() {
        setTitle("🧲 Talent Pool");
        var all = pool(), ops = openOps();
        var des = [];
        all.forEach(function(c) {
            var p = String(c.Position || "").trim();
            if (p && des.map(low).indexOf(low(p)) < 0) des.push(p);
        });
        des.sort();
        if (PL_DES && des.map(low).indexOf(low(PL_DES)) < 0) des.push(PL_DES);
        var list = all.filter(function(c) {
            return (!PL_B || bucket(c) === PL_B) && (!PL_DES || low(c.Position) === low(PL_DES)) && (!PL_WHY || (PL_WHY === "__none__" ? !reasonOf(c) : reasonOf(c) === PL_WHY));
        }).sort(function(a, b) {
            return (parseD(b["Updated On"]) || 0) - (parseD(a["Updated On"]) || 0);
        });
        function cnt(b) {
            return all.filter(function(c) {
                return bucket(c) === b;
            }).length;
        }
        var h = '<div class="rail tight" style="margin:0 0 16px">' + '<div class="stop' + (PL_B === "" ? " sel" : "") + '" onclick="plSet(\'b\',\'\')"><div class="n">' + all.length + '</div><div class="l">In pool</div></div>' + BUCKETS.map(function(b) {
            return '<div class="stop' + (PL_B === b ? " sel" : "") + "\" onclick=\"plSet('b'," + jq(b) + ')"><div class="n">' + cnt(b) + '</div><div class="l">' + esc(b) + "</div></div>";
        }).join("") + stop(matchIds().length, "Match open openings", "", "var(--blue)") + "</div>" + '<div class="note" style="margin:-6px 0 14px">Good candidates not being hired right now. Updates live — marking anyone Not Suitable / Rejected (follow-ups, lead card, status) removes them; moving them forward in interviews takes them out of the pool too.</div>';
        h += '<div class="card"><h2><span>📌 Matches for open job openings</span><span class="sub2" style="text-transform:none;letter-spacing:0">same designation</span></h2><div class="hscroll"><table style="min-width:640px"><tr><th>Opening</th><th>Designation</th><th>Still to fill</th><th>Pool matches</th><th></th></tr>' + (ops.length ? ops.map(function(o) {
            var m = matches(o.Designation).length, filled = String(o["Joined Candidates"] || "").split(";").filter(function(x) {
                return x.trim();
            }).length;
            var left = Math.max(0, (parseInt(o.Openings, 10) || 0) - filled);
            return '<tr><td class="mono">' + esc(o["Opening ID"] || "") + "</td><td><b>" + esc(o.Designation) + '</b></td><td class="mono">' + left + "</td>" + "<td>" + (m ? '<span class="chip ok">' + m + " candidate" + (m === 1 ? "" : "s") + "</span>" : '<span class="sub2">none</span>') + "</td>" + "<td>" + (m ? '<button class="btn sm gold" onclick="plDes(' + jq(o.Designation) + ')">Show →</button>' : "") + "</td></tr>";
        }).join("") : '<tr><td colspan="5" class="empty">No open job openings.</td></tr>') + "</table></div></div>";
        h += searchBox("<select onchange=\"plSet('d',this.value)\">" + sel(des, PL_DES, "All designations") + "</select>" + "<select onchange=\"plSet('w',this.value)\">" + sel([ {
            v: "__none__",
            l: "No reason tagged"
        } ].concat(REENG), PL_WHY, "All reasons") + "</select>" + (PL_DES || PL_WHY || PL_B ? '<button class="btn sm ghost" onclick="PL_CLR()">✕ Clear</button>' : ""));
        h += '<div class="card"><h2><span>Pool candidates <span class="mono">' + list.length + '</span></span><span class="sub2" style="text-transform:none;letter-spacing:0">latest first</span></h2><div class="hscroll"><table style="min-width:1150px"><tr><th>Candidate</th><th>Phone</th><th>Why in pool</th><th>Stage / status</th><th>Reason</th><th>Last update</th><th>Last remarks</th><th></th></tr>' + (list.length ? list.map(function(c) {
            var cs = curStatus(c), r = reasonOf(c);
            return '<tr data-s="' + sKey(c) + '"><td>' + nameLink(c) + '<div class="sub2">' + esc(c["Candidate ID"]) + " · " + esc(c.Position || "") + (c.City ? " · " + esc(c.City) : "") + "</div>" + (c["Expected CTC"] ? '<div class="sub2">Exp ' + pm(c["Expected CTC"]) + "</div>" : "") + poolApplied(c) + poolCv(c) + "</td><td>" + phCell(c) + "</td>" + "<td>" + bChip(c) + "</td>" + "<td>" + stageChip(c.Stage) + (cs ? '<div style="margin-top:3px">' + outChip(cs) + "</div>" : "") + "</td>" + '<td><select class="stsel" title="Skills gap / Communication / Not interested removes them from the pool" onchange="setPoolReason(' + jq(c.UUID) + ',this.value)">' + sel(REASONS, r, "— tag reason —") + "</select></td>" + '<td class="mono" style="font-size:11px">' + esc(c["Updated On"] || "") + "</td>" + '<td><span class="rmk" title="' + esc(c["Last Remarks"]) + '">' + esc(c["Last Remarks"] || "—") + "</span>" + (c.Notes ? '<div class="sub2 rmk" title="' + esc(c.Notes) + '">📝 ' + esc(c.Notes) + "</div>" : "") + "</td>" + '<td style="white-space:nowrap">' + (isParked(c) ? '<button class="btn sm gold" onclick="mRevive(' + jq(c.UUID) + ')">↺ Re-engage</button>' : '<button class="btn sm red" onclick="mCallNotes(' + jq(c.UUID) + ')">📞 Call</button>') + ' <button class="btn sm ghost" title="History" onclick="mHist(' + jq(c.UUID) + ')">🗂</button></td></tr>';
        }).join("") : '<tr><td colspan="8" class="empty">No candidates match these filters.</td></tr>') + "</table></div></div>";
        $("#content").innerHTML = h;
    }
    window.PL_CLR = function() {
        PL_DES = "";
        PL_WHY = "";
        PL_B = "";
        render();
    };
    function poolCard() {
        var rows = openOps().map(function(o) {
            return {
                o: o,
                n: matches(o.Designation).length
            };
        }).filter(function(x) {
            return x.n;
        });
        if (!rows.length) return "";
        return '<div class="card"><h2><span>🧲 Talent pool — candidates matching open openings</span><button class="btn sm ghost" onclick="nav(\'pool\')">Open pool →</button></h2>' + '<div style="padding:10px 14px;display:flex;gap:8px;flex-wrap:wrap">' + rows.map(function(x) {
            return '<button class="btn sm ghost" onclick="nav(\'pool\');plDes(' + jq(x.o.Designation) + ')">' + esc(x.o.Designation) + " · <b>" + x.n + "</b></button>";
        }).join("") + "</div></div>";
    }
    function ivEvents(c) {
        var ev = {}, R1D = typeof R1_DONE !== "undefined" ? R1_DONE : "✅ Round 1 interview done", R1U = typeof R1_UNDO !== "undefined" ? R1_UNDO : "⬜ Round 1 interview marked not done";
        ivOf(c.UUID).forEach(function(i) {
            if (!isRoundIv(i) || i.Status !== "Done") return;
            var d = i["Scheduled On"] || i["Updated On"];
            if (!d) return;
            ev[i.Round || "Other"] = {
                d: d,
                by: String(i.Interviewer || i["Updated By"] || "").trim()
            };
        });
        var rm = remarksOf(c);
        for (var k = rm.length - 1; k >= 0; k--) {
            var x = String(rm[k].Remarks || "");
            if (x.indexOf(R1D) === 0) {
                if (rm[k].Timestamp) ev.R1 = {
                    d: rm[k].Timestamp,
                    by: ev.R1 && ev.R1.by || String(rm[k].By || "").trim()
                };
                break;
            }
            if (x.indexOf(R1U) === 0) break;
        }
        return ev;
    }
    function pKey(n) {
        return low(n).split(/\s+/)[0] || "?";
    }
    function ivCard(inR) {
        var src = isAdmin() ? C() : myC(), P = {}, order = [];
        function get(nm) {
            var k = pKey(nm);
            if (!P[k]) {
                P[k] = {
                    n: nm,
                    t: 0,
                    r1: 0,
                    r2: 0,
                    r3: 0,
                    o: 0,
                    list: []
                };
                order.push(k);
            } else if (nm.length > P[k].n.length) P[k].n = nm;
            return P[k];
        }
        IVP().forEach(function(x) {
            get(x.n);
        });
        src.forEach(function(c) {
            var ev = ivEvents(c);
            Object.keys(ev).forEach(function(r) {
                if (!inR(ev[r].d)) return;
                var p = get(ev[r].by || "(interviewer not set)");
                p.t++;
                if (r === "R1") p.r1++; else if (r === "R2") p.r2++; else if (r === "R3") p.r3++; else p.o++;
                p.list.push({
                    c: c,
                    r: r,
                    d: ev[r].d
                });
            });
        });
        var tot = {
            t: 0,
            r1: 0,
            r2: 0,
            r3: 0,
            o: 0
        };
        order.forEach(function(k) {
            [ "t", "r1", "r2", "r3", "o" ].forEach(function(f) {
                tot[f] += P[k][f];
            });
        });
        function cell(n, hi) {
            return '<td class="mono"' + (hi && n ? ' style="font-weight:700"' : "") + ">" + (n || '<span class="sub2">0</span>') + "</td>";
        }
        return '<div class="card"><h2><span>🎤 Interviews held — by interviewer</span><span class="sub2" style="text-transform:none;letter-spacing:0">by interview date · ' + tot.t + ' total</span></h2><div class="hscroll"><table style="min-width:900px">' + "<tr><th>Interviewer</th><th>Held</th><th>R1</th><th>R2</th><th>R3</th><th>Other</th><th>Candidates interviewed</th></tr>" + order.map(function(k) {
            var p = P[k], role = IVP().filter(function(x) {
                return x.k === k;
            })[0];
            var l = p.list.slice().sort(function(a, b) {
                return (parseD(a.d) || 0) - (parseD(b.d) || 0);
            });
            return "<tr><td><b>" + esc(p.n) + "</b>" + (role ? '<div class="sub2">' + role.r + " interviewer</div>" : "") + "</td>" + '<td class="mono"><span class="chip ' + (p.t ? "ok" : "up") + '">' + p.t + "</span></td>" + cell(p.r1, role && role.r === "R1") + cell(p.r2, role && role.r === "R2") + cell(p.r3, role && role.r === "R3") + cell(p.o) + "<td>" + (l.length ? '<div style="max-height:150px;overflow:auto">' + l.map(function(x) {
                return '<div style="font-size:12.5px;padding:2px 0">' + nameLink(x.c) + ' <span class="sub2">' + esc(x.r) + " · " + esc(x.c.Position || "") + " · " + esc(x.d) + (x.c.Recruiter ? " · lead: " + esc(x.c.Recruiter) : "") + "</span></div>";
            }).join("") + "</div>" : '<span class="sub2">—</span>') + "</td></tr>";
        }).join("") + '<tr style="font-weight:700;background:#FBFAF7"><td>Total</td><td class="mono">' + tot.t + '</td><td class="mono">' + tot.r1 + '</td><td class="mono">' + tot.r2 + '</td><td class="mono">' + tot.r3 + '</td><td class="mono">' + tot.o + "</td><td></td></tr>" + '</table></div><div class="note" style="padding:8px 14px 12px">Interviewer = “Interviewer” on the interview round, else (R1) whoever clicked ✅ Round 1 done. Date = interview date (R1: time marked done). Shows every interview held in the period, however old the lead.</div></div>';
    }
    var FU_WA_TAG = "💬 WhatsApp done: ";
    function fuAct(x) {
        return x.indexOf(CALL_NOTE_TAG) === 0 || x.indexOf(FU_WA_TAG) === 0 || x.indexOf("Call done · ") === 0 || x.indexOf("Status · ") === 0;
    }
    function fuClear(x) {
        return fuAct(x) || x.indexOf("⛔ Parked") === 0;
    }
    function dStart(d) {
        var o = istParts(d);
        return parseD(o.day + "/" + o.month + "/" + o.year + " 00:00");
    }
    function dk(d) {
        var o = istParts(d);
        return o.year + "-" + o.month + "-" + o.day;
    }
    function dLbl(d) {
        var o = istParts(d);
        return o.day + "/" + o.month;
    }
    function fuScore(f, t) {
        var now = new Date, end = t < now ? t : now, RM = DB["Remarks"] || [], by = {}, first = null;
        RM.forEach(function(r) {
            var u = r["Candidate UUID"], d = parseD(r.Timestamp);
            if (!u || !d) return;
            (by[u] = by[u] || []).push({
                d: d,
                r: r
            });
            if (!first || d < first) first = d;
        });
        var s0 = dStart(f.getTime() === 0 ? first || now : f), days = [];
        for (var d = s0; d < end; d = new Date(d.getTime() + 864e5)) days.push(d);
        var P = {};
        C().forEach(function(c) {
            var ev = by[c.UUID];
            if (!ev || !ev.length) return;
            ev = ev.slice().sort(function(a, b) {
                return a.d - b.d;
            });
            var rec = String(c.Recruiter || "").trim() || "(no recruiter)", i = 0, sch = null;
            days.forEach(function(d0) {
                var d1 = new Date(d0.getTime() + 864e5);
                while (i < ev.length && ev[i].d < d0) {
                    var r = ev[i].r, nf = String(r["Next Follow-up"] || "").trim(), x = String(r.Remarks || "");
                    if (nf) {
                        var pd = parseD(nf);
                        if (pd) sch = pd;
                    } else if (fuClear(x)) sch = null;
                    i++;
                }
                if (!sch || sch < d0 || sch >= d1) return;
                var done = false;
                for (var j = i; j < ev.length && ev[j].d < d1; j++) {
                    if (fuAct(String(ev[j].r.Remarks || ""))) {
                        done = true;
                        break;
                    }
                }
                var p = P[rec] = P[rec] || {}, k = dk(d0), x2 = p[k] = p[k] || {
                    d: d0,
                    due: 0,
                    done: 0
                };
                x2.due++;
                if (done) x2.done++;
            });
        });
        return {
            days: days,
            P: P
        };
    }
    window.rfFuScore = fuScore;
    function fuChip(pct) {
        return '<span class="chip ' + (pct == null ? "up" : pct >= 80 ? "ok" : pct >= 50 ? "today" : "bad") + '">' + (pct == null ? "—" : pct + "%") + "</span>";
    }
    function fuCard(f, t) {
        var S = fuScore(f, t), names = Object.keys(S.P), tk = dk(new Date);
        if (isAdmin()) {
            recNames().forEach(function(n) {
                if (names.indexOf(n) < 0) names.push(n);
            });
        } else names = [ USER.name ];
        var TD = {};
        function stat(map) {
            var ks = Object.keys(map || {}).filter(function(k) {
                return map[k].due > 0;
            }).sort(), sum = 0, due = 0, done = 0;
            ks.forEach(function(k) {
                var x = map[k];
                sum += x.done / x.due * 100;
                due += x.due;
                done += x.done;
            });
            return {
                ks: ks,
                n: ks.length,
                due: due,
                done: done,
                score: ks.length ? Math.round(sum / ks.length) : null,
                today: (map || {})[tk]
            };
        }
        var rows = names.map(function(n) {
            var m = S.P[n] || {};
            Object.keys(m).forEach(function(k) {
                var x = TD[k] = TD[k] || {
                    d: m[k].d,
                    due: 0,
                    done: 0
                };
                x.due += m[k].due;
                x.done += m[k].done;
            });
            return {
                n: n,
                m: m,
                s: stat(m)
            };
        }).sort(function(a, b) {
            return (b.s.score == null ? -1 : b.s.score) - (a.s.score == null ? -1 : a.s.score) || b.s.due - a.s.due;
        });
        function daysCell(m, s) {
            if (!s.n) return '<span class="sub2">no follow-ups due in this period</span>';
            return '<div style="display:flex;gap:4px;flex-wrap:wrap;max-height:110px;overflow:auto">' + s.ks.slice().reverse().map(function(k) {
                var x = m[k], pct = Math.round(x.done / x.due * 100);
                return '<span class="chip ' + (pct >= 80 ? "ok" : pct >= 50 ? "today" : "bad") + '" title="' + esc(dLbl(x.d)) + ": " + x.done + " done of " + x.due + ' due">' + esc(dLbl(x.d)) + " · " + x.done + "/" + x.due + " · " + pct + "%</span>";
            }).join("") + "</div>";
        }
        function row(n, m, s, bold) {
            var td = s.today;
            return "<tr" + (bold ? ' style="font-weight:700;background:#FBFAF7"' : "") + "><td>" + (bold ? "Team" : "<b>" + esc(n) + "</b>") + "</td>" + "<td>" + fuChip(s.score) + '</td><td class="mono">' + s.n + '</td><td class="mono">' + s.due + '</td><td class="mono">' + s.done + "</td>" + '<td class="mono">' + (td && td.due ? td.done + " / " + td.due + " · " + Math.round(td.done / td.due * 100) + "%" : '<span class="sub2">—</span>') + "</td>" + "<td>" + daysCell(m, s) + "</td></tr>";
        }
        var tot = stat(TD);
        return '<div class="card"><h2><span>📈 Follow-up score</span><span class="sub2" style="text-transform:none;letter-spacing:0">daily done ÷ due · averaged over the days in the period</span></h2><div class="hscroll"><table style="min-width:1000px">' + "<tr><th>Recruiter</th><th>Follow-up score</th><th>Days counted</th><th>Due</th><th>Done</th><th>Today</th><th>Day-wise (latest first)</th></tr>" + (rows.length ? rows.map(function(x) {
            return row(x.n, x.m, x.s);
        }).join("") + (rows.length > 1 ? row("", TD, tot, true) : "") : '<tr><td colspan="7" class="empty">No recruiters yet.</td></tr>') + '</table></div><div class="note" style="padding:8px 14px 12px">Daily score = follow-ups done ÷ follow-ups due that day (5 of 10 = 50%) · Follow-up score = sum of daily scores ÷ days counted (days with nothing due are skipped) · Due = the candidate\'s follow-up date fell on that day (one per candidate per day, credited to the candidate\'s recruiter) · Done = a call / call status / WhatsApp logged for that candidate that day.</div></div>';
    }
    var PERIODS = [ {
        k: "today",
        l: "Today"
    }, {
        k: "yday",
        l: "Yesterday"
    }, {
        k: "week",
        l: "This week"
    }, {
        k: "7d",
        l: "Last 7 days"
    }, {
        k: "month",
        l: "This month"
    }, {
        k: "lmonth",
        l: "Last month"
    }, {
        k: "all",
        l: "All time"
    } ];
    function isoToD(s) {
        var a = String(s || "").split("-");
        return a.length === 3 ? parseD(a[2] + "/" + a[1] + "/" + a[0] + " 00:00") : null;
    }
    function todayIso() {
        var o = istParts(new Date);
        return o.year + "-" + o.month + "-" + o.day;
    }
    function rng(p) {
        var now = new Date, o = istParts(now), t0 = parseD(o.day + "/" + o.month + "/" + o.year + " 00:00");
        if (p === "custom") {
            var s = isoToD(SC_F), e = isoToD(SC_T || SC_F);
            if (s && e) {
                if (e < s) {
                    var tmp = s;
                    s = e;
                    e = tmp;
                }
                return [ s, new Date(e.getTime() + 864e5) ];
            }
        }
        if (p === "today" || p === "custom") return [ t0, now ];
        if (p === "yday") return [ new Date(t0.getTime() - 864e5), t0 ];
        if (p === "7d") return [ new Date(now.getTime() - 7 * 864e5), now ];
        if (p === "week") {
            var dow = new Date(t0.getTime() + 330 * 6e4).getUTCDay();
            return [ new Date(t0.getTime() - (dow + 6) % 7 * 864e5), now ];
        }
        if (p === "month") return [ parseD("01/" + o.month + "/" + o.year + " 00:00"), now ];
        if (p === "lmonth") {
            var m = +o.month - 1, y = +o.year;
            if (m < 1) {
                m = 12;
                y--;
            }
            return [ parseD("01/" + String(m).padStart(2, "0") + "/" + y + " 00:00"), parseD("01/" + o.month + "/" + o.year + " 00:00") ];
        }
        return [ new Date(0), now ];
    }
    window.scP = function(p) {
        SC_P = p;
        render();
    };
    window.scD = function(k, val) {
        if (k === "f") SC_F = val; else SC_T = val;
        if (SC_F && !SC_T) SC_T = SC_F;
        if (SC_F) SC_P = "custom";
        render();
    };
    function hrsLbl(h) {
        if (h == null) return "—";
        if (h < 1) return Math.round(h * 60) + " min";
        if (h < 48) return Math.round(h * 10) / 10 + " h";
        return Math.round(h / 24 * 10) / 10 + " d";
    }
    function pc(a, b) {
        return b ? Math.round(a / b * 100) + "%" : "—";
    }
    function rScore() {
        setTitle("🏆 Recruiter Scorecard");
        var R0 = rng(SC_P), f = R0[0], t = R0[1], now = new Date;
        function inR(x) {
            var d = parseD(x);
            return !!d && d >= f && d < t;
        }
        var RM = DB["Remarks"] || [], first = {};
        RM.forEach(function(r) {
            var x = String(r.Remarks || "");
            if (x.indexOf(CALL_NOTE_TAG) !== 0 && x.indexOf("Call done · ") !== 0) return;
            var d = parseD(r.Timestamp);
            if (!d) return;
            var u = r["Candidate UUID"];
            if (!first[u] || d < first[u]) first[u] = d;
        });
        var names = recNames().slice();
        RM.forEach(function(r) {
            var by = String(r.By || "").trim();
            if (by && String(r.Remarks || "").indexOf(CALL_NOTE_TAG) === 0 && names.indexOf(by) < 0) names.push(by);
        });
        if (!isAdmin()) names = [ USER.name ];
        var T = {
            leads: 0,
            calls: 0,
            ad: 0,
            spoken: 0,
            h: [],
            iv: 0,
            r1: 0,
            r2: 0,
            r3: 0,
            sel: 0,
            join: 0,
            late: 0,
            od: 0
        };
        var rows = names.map(function(n) {
            var mine = C().filter(function(c) {
                return c.Recruiter === n;
            }), wk = mine.filter(function(c) {
                return inR(c["Created On"]);
            });
            var calls = RM.filter(function(r) {
                return String(r.By || "").trim() === n && String(r.Remarks || "").indexOf(CALL_NOTE_TAG) === 0 && inR(r.Timestamp);
            });
            var days = {};
            calls.forEach(function(r) {
                var d = parseD(r.Timestamp);
                if (d) days[dayKey(d)] = 1;
            });
            var hrs = [];
            wk.forEach(function(c) {
                var a = parseD(c["Created On"]), b = first[c.UUID];
                if (a && b && b >= a) hrs.push((b - a) / 36e5);
            });
            var iv = 0, r1 = 0, r2 = 0, r3 = 0;
            mine.forEach(function(c) {
                var ev = ivEvents(c);
                Object.keys(ev).forEach(function(k) {
                    if (!inR(ev[k].d)) return;
                    iv++;
                    if (k === "R1") r1++; else if (k === "R2") r2++; else if (k === "R3") r3++;
                });
            });
            var x = {
                n: n,
                leads: wk.length,
                calls: calls.length,
                ad: Object.keys(days).length,
                spoken: wk.filter(spoke).length,
                h: hrs,
                iv: iv,
                r1: r1,
                r2: r2,
                r3: r3,
                sel: wk.filter(isSelected).length,
                join: wk.filter(isJoined).length,
                late: mine.filter(isLate).length,
                od: mine.filter(function(c) {
                    var d = parseD(c["Next Follow-up"]);
                    return c.Status === "Routed" && !isParked(c) && !isJoined(c) && d && d < now;
                }).length
            };
            Object.keys(T).forEach(function(k) {
                if (k === "h") T.h = T.h.concat(hrs); else T[k] += x[k];
            });
            return x;
        }).sort(function(a, b) {
            return b.join - a.join || b.calls - a.calls;
        });
        function avg(a) {
            return a.length ? a.reduce(function(s, v) {
                return s + v;
            }, 0) / a.length : null;
        }
        function row(x, bold) {
            var ah = avg(x.h), in4 = x.h.filter(function(v) {
                return v <= 4;
            }).length;
            return "<tr" + (bold ? ' style="font-weight:700;background:#FBFAF7"' : "") + "><td>" + (bold ? "Total" : "<b>" + esc(x.n) + "</b>") + "</td>" + '<td class="mono">' + x.leads + '</td><td class="mono">' + x.calls + '</td><td class="mono">' + (bold ? "—" : x.ad) + '</td><td class="mono">' + (bold ? "—" : x.ad ? Math.round(x.calls / x.ad * 10) / 10 : "—") + "</td>" + '<td class="mono">' + pc(x.spoken, x.leads) + "</td>" + '<td><span class="chip ' + (ah == null ? "up" : ah <= 4 ? "ok" : ah <= 24 ? "today" : "bad") + '">' + hrsLbl(ah) + '</span></td><td class="mono">' + pc(in4, x.h.length) + "</td>" + '<td class="mono"><b>' + x.iv + '</b><div class="sub2" style="font-weight:400;white-space:nowrap">R1 ' + x.r1 + " · R2 " + x.r2 + " · R3 " + x.r3 + "</div></td>" + '<td class="mono">' + x.sel + '</td><td class="mono" style="color:var(--green)">' + x.join + '</td><td class="mono">' + pc(x.join, x.leads) + "</td>" + "<td>" + (x.late ? '<span class="chip bad">' + x.late + "</span>" : '<span class="chip ok">0</span>') + "</td><td>" + (x.od ? '<span class="chip bad">' + x.od + "</span>" : '<span class="chip ok">0</span>') + "</td></tr>";
        }
        var cust = SC_P === "custom", mx = todayIso(), dst = "padding:5px 8px;border:1px solid " + (cust ? "#E8A013" : "#C9CED8") + ";font:inherit;font-size:12px;background:" + (cust ? "#FFF6E0" : "#fff");
        var fuh = "";
        try {
            fuh = fuCard(f, t);
        } catch (e) {
            fuh = '<div class="card"><div class="note" style="padding:12px 14px">📈 Follow-up score could not be calculated: ' + esc(e.message) + "</div></div>";
        }
        var h = '<div class="searchbar" style="flex-wrap:wrap;gap:8px">' + PERIODS.map(function(p) {
            return '<button class="btn sm ' + (SC_P === p.k ? "gold" : "ghost") + '" onclick="scP(\'' + p.k + "')\">" + esc(p.l) + "</button>";
        }).join("") + '<span style="display:inline-flex;align-items:center;gap:6px;margin-left:6px"><span class="sub2">📅 From</span>' + '<input type="date" max="' + mx + '" value="' + esc(SC_F) + '" style="' + dst + '" onchange="scD(\'f\',this.value)">' + '<span class="sub2">To</span>' + '<input type="date" max="' + mx + '" value="' + esc(SC_T) + '" style="' + dst + '" onchange="scD(\'t\',this.value)"></span>' + '<span class="sub2">' + esc(dOnly(fmtD(f))) + " → " + esc(dOnly(fmtD(new Date(t.getTime() - 1)))) + "</span></div>" + fuh + '<div class="card"><h2><span>Recruiter scorecard</span><span class="sub2" style="text-transform:none;letter-spacing:0">best joins first · every person who logs calls is listed</span></h2><div class="hscroll"><table style="min-width:1250px">' + "<tr><th>Recruiter / caller</th><th>Leads</th><th>Total calls made</th><th>Active days</th><th>Avg calls / day</th><th>Spoken %</th><th>Avg 1st call</th><th>Called ≤ 4 h</th><th>Interviews (his leads)</th><th>Selected</th><th>Joined</th><th>Join %</th><th>Uncalled &gt; 24h (now)</th><th>Overdue follow-ups (now)</th></tr>" + (rows.length ? rows.map(function(x) {
            return row(x);
        }).join("") + (rows.length > 1 ? row(T, true) : "") : '<tr><td colspan="14" class="empty">No recruiters yet.</td></tr>') + '</table></div><div class="note" style="padding:8px 14px 12px">Leads = candidates created in the period and assigned to the recruiter · Total calls made = 📞 call notes logged by that person (their login) in the period · Avg calls / day = total calls ÷ active days (days with at least one call) · Avg 1st call = lead entry → first call logged · Interviews (his leads) = rounds held in the period for that recruiter\'s candidates, by interview date · Uncalled / overdue are live counts.</div></div>' + ivCard(inR);
        $("#content").innerHTML = h;
    }
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof buildNav !== "function" || typeof render !== "function" || typeof remarksOf !== "function") return;
        window.mNotSuitable = mNotSuitable2;
        window.doNotSuitable = doNotSuitable2;
        var _nav = buildNav;
        window.buildNav = function() {
            _nav.apply(this, arguments);
            if (document.querySelector('#nav [data-v="pool"]')) return;
            var a = document.querySelector('#nav [data-v="remarks"]') || document.querySelector('#nav [data-v="all"]');
            if (!a) return;
            var n = 0;
            try {
                n = pool().length;
            } catch (e) {}
            a.insertAdjacentHTML("afterend", '<div class="nav-item" data-v="pool">🧲 Talent Pool <span class="cnt">' + n + "</span></div>" + '<div class="nav-item" data-v="score">🏆 Recruiter Scorecard</div>');
            [ "pool", "score" ].forEach(function(k) {
                var el = document.querySelector('#nav [data-v="' + k + '"]');
                if (el) el.addEventListener("click", function() {
                    nav(k, null);
                });
            });
        };
        var _render = render;
        window.render = function() {
            if (VIEW !== "pool" && VIEW !== "score") return _render.apply(this, arguments);
            buildNav();
            document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                el.classList.toggle("on", el.dataset.v === "pool" === false ? el.dataset.v === VIEW : el.dataset.v === VIEW);
            });
            if (VIEW === "pool") rPool(); else rScore();
        };
        var _dash = rDash;
        window.rDash = function() {
            _dash.apply(this, arguments);
            var q = document.querySelector("#content .qgrid");
            if (q) {
                var pc = poolCard();
                if (pc) q.insertAdjacentHTML("afterend", pc);
            }
        };
    });
})();
