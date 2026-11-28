(function() {
    var NR_STAGE = "No Response", NR_TAG = "Call done · Not Responding";
    var IS_ST = "Interview Scheduled";
    var CD_ST = "Call Done", NP_ST = "Not Picked", WA_ST = "WhatsApp Done", NEW_ST = [ CD_ST, NP_ST, WA_ST ];
    var NP_TAG = "Call done · " + NP_ST, WA_TAG = "💬 WhatsApp done: ";
    var DAILY_TARGET = 40, LATE_HOUR = 18;
    var FU_TAB = "", FU_REC = "", FU_SUB = "", FU_POS = "";
    var FU_TYPES = [ "Call", "WhatsApp", "Interview", "Document" ];
    var TABS = [ {
        k: "over",
        l: "Overdue",
        col: "var(--red)"
    }, {
        k: "today",
        l: "Today",
        col: "#8A6206"
    }, {
        k: "tom",
        l: "Tomorrow",
        col: "var(--blue)"
    }, {
        k: "later",
        l: "Upcoming",
        col: ""
    }, {
        k: "none",
        l: "No date",
        col: "var(--slate)"
    } ];
    function isNR(st) {
        return st === "Not Responding" || st === NP_ST;
    }
    function poolTag() {
        return window.RF_POOL_TAG || "🏷 Pool reason: ";
    }
    function poolReasons() {
        return window.RF_POOL_REASONS || [ "Timing — not available now", "CTC mismatch", "Location", "Role / designation mismatch", "Skills / experience gap", "Communication", "Not interested", "Other" ];
    }
    function lowS(s) {
        return String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
    }
    var BG = 0;
    window.addEventListener("beforeunload", function(e) {
        if (BG) {
            e.preventDefault();
            e.returnValue = "";
        }
    });
    function bgSave(label, fn) {
        BG++;
        Promise.resolve().then(fn).then(function() {
            toast("☁ Saved to sheet — " + label);
        }).catch(function(e) {
            toast("⚠ NOT saved (" + label + "): " + e.message + " — reloading");
            loadAll().then(function() {
                if (!$("#veil").classList.contains("open")) render();
            }).catch(function() {});
        }).then(function() {
            BG--;
        });
    }
    function nextRound(c) {
        for (var k = 0; k < ROUND_PLAN.length; k++) {
            if (!passed(ivRound(c.UUID, ROUND_PLAN[k].r))) return ROUND_PLAN[k].r;
        }
        return ROUND_PLAN[ROUND_PLAN.length - 1].r;
    }
    function shortDT(s) {
        var d = parseD(s);
        if (!d) return "";
        var o = istParts(d);
        return o.day + "/" + o.month + " " + o.hour + ":" + o.minute;
    }
    function finalSt(c) {
        var st = c.Stage || "New";
        if (st === "Joined") return "Joined";
        if (PARK.indexOf(st) >= 0) return st;
        if (st === "Joining") {
            var ji = ivRound(c.UUID, "Joining");
            return "Joining" + (ji && ji["Scheduled On"] ? " " + dOnly(ji["Scheduled On"]) : "");
        }
        if (st === "CTC Discussion") {
            var ci = ivRound(c.UUID, "CTC");
            return ci && ci.Result === "Hold" ? "CTC on Hold" : "CTC Discussion";
        }
        for (var k = ROUND_PLAN.length - 1; k >= 0; k--) {
            var r = ROUND_PLAN[k].r, i = ivRound(c.UUID, r);
            if (!i) continue;
            if (i.Status === "Scheduled") return IS_ST + " · " + r + (i["Scheduled On"] ? " " + shortDT(i["Scheduled On"]) : "");
            if (i.Status === "Done") return r + " " + (/^(Selected|Next Round)$/.test(i.Result || "") ? "Selected" : i.Result || "Done");
            return r + " " + (i.Status || "");
        }
        return curStatus(c) || (spoke(c) ? "Call done · set status" : "Not called yet");
    }
    function fsColor(s) {
        if (s === "Not called yet") return "var(--slate)";
        if (s === "Call done · set status") return "#8A6206";
        if (/^(Joined|R\d Selected|Suitable)/.test(s)) return "var(--green)";
        if (/^(Interview Scheduled|Joining|CTC|Call Done|WhatsApp Done)/.test(s)) return "var(--blue)";
        if (/^(On Stand By|Not Responding|Not Picked|R\d Hold)/.test(s)) return "#8A6206";
        if (s) return "var(--red)";
        return "";
    }
    function nrCount(c) {
        var rm = remarksOf(c), n = 0;
        for (var i = 0; i < rm.length; i++) {
            var r = String(rm[i].Remarks || "");
            if (r.indexOf("[Revived]") === 0) n = 0; else if (r.indexOf(NR_TAG) === 0 || r.indexOf(NP_TAG) === 0) n++;
        }
        return n;
    }
    function at10(days) {
        var o = istParts(new Date(Date.now() + days * 864e5));
        return o.day + "/" + o.month + "/" + o.year + " 10:00";
    }
    function plus4() {
        var o = istParts(new Date(Date.now() + 4 * 36e5)), h = +o.hour;
        if (h >= 19) return at10(1);
        if (h < 9) return o.day + "/" + o.month + "/" + o.year + " 10:00";
        return addH(4);
    }
    function defFu(st, c) {
        if (isNR(st)) {
            var k = nrCount(c) + 1;
            return k === 1 ? plus4() : k === 2 ? at10(1) : at10(2);
        }
        if (st === "On Stand By") return at10(3);
        if (st === IS_ST) {
            var i = ivRound(c.UUID, nextRound(c));
            if (i && i.Status === "Scheduled" && i["Scheduled On"]) return i["Scheduled On"];
        }
        return at10(1);
    }
    window.fuDef = function(id) {
        var c = cand(id);
        if (!c) return;
        var st = v("cn-st"), nr = isNR(st), ns = st === "Not Suitable", is = st === IS_ST, wa = st === WA_ST, k = nrCount(c) + 1, park = nr && k >= 4;
        var box = $("#cn-fubox"), pk = $("#cn-park"), rq = $("#cn-req"), e = $("#cn-fu"), h = $("#cn-fuh"), sv = $("#cn-save"), wb = $("#cn-whybox"), fl = $("#cn-ful"), ft = $("#cn-fty");
        if (box) box.style.display = ns || park ? "none" : "block";
        if (wb) wb.style.display = ns ? "block" : "none";
        if (rq) rq.style.display = nr || is || wa ? "none" : "inline";
        if (fl) fl.textContent = is ? "Interview date & time *" : "Next follow-up *";
        if (ft && is) ft.value = "Interview";
        if (ft && wa) ft.value = "WhatsApp";
        if (pk) {
            pk.style.display = park ? "block" : "none";
            pk.textContent = "⛔ No answer for the " + k + 'th time — saving parks this lead as "' + NR_STAGE + '".';
        }
        if (e && !ns && !park) e.value = toInput(defFu(st, c));
        if (h) {
            if (is) {
                var r = nextRound(c), p = planOf(r);
                h.textContent = "Books " + p.t + " with " + p.who + " — pick the interview date & time";
            } else h.textContent = nr ? "No-answer attempt " + k + " → default " + (k === 1 ? "+4 h" : k === 2 ? "next morning 10:00" : "+2 days 10:00 (last try)") : st === "On Stand By" ? "Default +3 days, 10:00" : wa ? "WhatsApp sent — default follow-up next day, 10:00 (not counted as a call)" : "Default next day, 10:00";
        }
        if (sv) sv.textContent = park ? "Save & park lead" : ns ? "Save & close lead" : is ? "Save & schedule interview" : "Save notes & follow-up";
    };
    function mCallNotes2(id, preSt) {
        var c = cand(id);
        if (!c) return;
        var st0 = preSt || curStatus(c) || "", k = nrCount(c);
        openModal("<h3>📞 " + (spoke(c) ? "Log another call (call " + (remarksOf(c).filter(function(r) {
            return String(r.Remarks || "").indexOf(CALL_NOTE_TAG) === 0;
        }).length + 1) + ")" : "Call") + ' — notes &amp; next follow-up</h3><div class="sub">' + esc(c["Candidate ID"]) + " · " + esc(c["Candidate Name"]) + " · " + esc(c.Position) + (k ? ' · <b style="color:var(--red)">' + k + " no-answer" + (k === 1 ? "" : "s") + " so far</b>" : "") + "</div>" + '<label>Status</label><select id="cn-st" onchange="fuDef(' + jq(id) + ')">' + sel(ALL_CALL_ST, st0, "— set later —") + "</select>" + '<div id="cn-whybox" style="display:none"><label>Not Suitable reason (Talent Pool) *</label><select id="cn-why">' + sel(poolReasons(), "", "— pick reason —") + "</select></div>" + '<label>Call notes <span id="cn-req">*</span></label><textarea id="cn-notes" rows="3" placeholder="What was discussed? Interest, availability, current / expected CTC, next step… (optional for Not Picked / WhatsApp Done)"></textarea>' + (c.Notes ? '<div class="hint">Previous notes: ' + esc(c.Notes) + "</div>" : "") + '<div id="cn-fubox"><div class="grid2"><div><label id="cn-ful">Next follow-up *</label><input id="cn-fu" type="datetime-local"></div>' + '<div><label>Follow-up by</label><select id="cn-fty">' + sel(FU_TYPES, "Call") + '</select></div></div><div class="hint" id="cn-fuh"></div></div>' + '<div class="note" id="cn-park" style="display:none;color:var(--red);font-weight:600"></div>' + '<div class="note">Shows to HR under 📅 Follow-ups on that date · Suitable → lead card opens for ① intro ② IQ ③ DISC · Interview Scheduled → books the next round · Not Picked counts as a no-answer · Not Suitable closes the lead.</div>' + '<div class="actions"><button class="btn ghost" onclick="closeModal();render()">Cancel</button><button class="btn green" id="cn-save" onclick="doCallNotes(this,' + jq(id) + ')">Save notes &amp; follow-up</button></div>');
        fuDef(id);
        setTimeout(function() {
            var e = $("#cn-notes");
            if (e) e.focus();
        }, 30);
    }
    function doCallNotes2(b, id) {
        var c = cand(id);
        if (!c) return;
        var st = v("cn-st"), typed = v("cn-notes"), t = nowS(), nr = isNR(st), is = st === IS_ST, wa = st === WA_ST, k = nrCount(c) + (nr ? 1 : 0), park = nr && k >= 4, ns = st === "Not Suitable", why = v("cn-why");
        var fu = ns || park ? "" : fromInput(v("cn-fu")), fty = is ? "Interview" : v("cn-fty") || "Call";
        var rnd = is ? nextRound(c) : "", rp = is ? planOf(rnd) : null;
        var notes = typed || (nr ? "Did not pick up (attempt " + k + ")" : is ? "Interview scheduled — " + rnd + " with " + rp.short + (fu ? " on " + fu : "") : wa ? "WhatsApp message sent" : "");
        if (ns && !why) return showErr("Pick the Not Suitable reason.");
        if (!notes) return showErr("Add the call notes to proceed.");
        if (!ns && !park && !fu) return showErr(is ? "Pick the interview date & time." : "Pick the next follow-up date & time.");
        if (ns && !confirm("Not Suitable closes the lead → Parked. Continue?")) return;
        if (park && !confirm("No answer for the " + k + 'th time → lead will be parked as "' + NR_STAGE + '". Continue?')) return;
        if (!guard()) {
            closeModal();
            render();
            return;
        }
        var rmk = (wa ? WA_TAG : CALL_NOTE_TAG) + notes;
        var f = {
            "Last Remarks": rmk + (st ? " · " + st : "") + (ns && why ? " — " + why : "") + (fu ? " · next " + fty + " " + fu : ""),
            "Updated On": t
        };
        if (!wa) f["Call Done"] = "Yes";
        if (typed) f.Notes = typed;
        if (st) f["Call Status"] = st;
        if (ns) {
            f.Stage = "Not Suitable";
            f["Next Type"] = "";
            f["Next Follow-up"] = "";
        } else if (park) {
            f.Stage = NR_STAGE;
            f["Next Type"] = "";
            f["Next Follow-up"] = "";
        } else if (is) {
            f.Stage = fwd(c.Stage || "New", ST_MAP[rnd]);
            f["Next Follow-up"] = fu;
            f["Next Type"] = "Interview";
        } else if (NEW_ST.indexOf(st) >= 0) {
            f["Next Follow-up"] = fu;
            f["Next Type"] = fty;
        } else {
            f["Next Follow-up"] = fu;
            f["Next Type"] = early(c) ? st || CALL_DONE : fty;
        }
        var stg = f.Stage || c.Stage || "New";
        function rec(stage, text, next) {
            return {
                Timestamp: t,
                "Candidate UUID": id,
                "Candidate ID": c["Candidate ID"],
                By: USER.name,
                Stage: stage,
                Remarks: text,
                "Next Follow-up": next || ""
            };
        }
        var recs = [ rec(stg, rmk, fu) ];
        if (st) recs.push(rec(stg, (wa ? "Status · " : "Call done · ") + st + (is ? " · " + rnd + " with " + rp.short : "") + (ns && why ? " — " + why : "") + (fu ? " · next " + fty + " " + fu : ""), fu));
        if (ns && why) recs.push(rec(stg, poolTag() + why, ""));
        if (park) recs.push(rec(NR_STAGE, "⛔ Parked — no response after " + k + " call attempts", ""));
        var ivJob = null;
        if (is) {
            var cur = ivRound(id, rnd), ivf = {
                "Scheduled On": fu,
                Interviewer: cur && cur.Interviewer || rp.who,
                Status: "Scheduled",
                Result: "",
                "Updated By": USER.name,
                "Updated On": t
            };
            if (cur) {
                Object.assign(cur, ivf);
                var wait = cur._pending || Promise.resolve();
                ivJob = function() {
                    return wait.then(function() {
                        return setByUUID("Interviews", cur.UUID, ivf);
                    });
                };
            } else {
                var row = Object.assign({
                    _row: 0,
                    UUID: uuid(),
                    "Candidate UUID": id,
                    "Candidate ID": c["Candidate ID"],
                    "Candidate Name": c["Candidate Name"],
                    Round: rnd,
                    Mode: "",
                    Rating: "",
                    Feedback: ""
                }, ivf);
                (DB["Interviews"] = DB["Interviews"] || []).push(row);
                ivJob = function() {
                    row._pending = appendObj("Interviews", row).then(function() {
                        delete row._pending;
                    });
                    return row._pending;
                };
            }
        }
        var label = c["Candidate ID"] + " · " + c["Candidate Name"];
        Object.assign(c, f);
        recs.forEach(function(r) {
            (DB["Remarks"] = DB["Remarks"] || []).push(Object.assign({
                _row: 0
            }, r));
        });
        closeModal();
        render();
        toast(ns ? "🔒 Not suitable — lead closed" : park ? "⛔ No response ×" + k + " — lead parked" : is ? "🗓 Interview scheduled — " + rnd + " · " + rp.short + " · " + fu : "✅ Saved" + (st ? " · " + st : "") + " · next " + fty + " " + fu);
        if (is) mLead(id, rnd); else if (st === "Suitable") mLead(id);
        bgSave(label, function() {
            var jobs = [ setByUUID("Candidates", id, f), api("append", {
                tab: "Remarks",
                rows: recs.map(function(r) {
                    return rowOf("Remarks", r);
                })
            }) ];
            if (ivJob) jobs.push(ivJob());
            logIt(is ? "Interview scheduled" : wa ? "WhatsApp done" : "Call logged", label + " · " + (st || "status pending") + (is ? " · " + rnd + " " + rp.short : "") + (ns && why ? " (" + why + ")" : "") + (fu ? " · next " + fty + " " + fu : "") + (park ? " · parked (no response)" : "") + " · " + notes).catch(function() {});
            return Promise.all(jobs);
        });
    }
    function active(c) {
        return c.Status === "Routed" && !isParked(c) && !isJoined(c);
    }
    function bucket(c) {
        var d = parseD(c["Next Follow-up"]);
        if (!d) return "none";
        var now = new Date;
        if (d < now) return "over";
        var dk = dayKey(d);
        if (dk === dayKey(now)) return "today";
        if (dk === dayKey(new Date(Date.now() + 864e5))) return "tom";
        return "later";
    }
    function sinkRank(c) {
        var s = "";
        try {
            s = finalSt(c) || "";
        } catch (e) {}
        s += " " + (c["Call Status"] || "") + " " + (c.Stage || "");
        return /not suitable|reject/i.test(s) ? 1 : 0;
    }
    function isFirst(c) {
        try {
            return !spoke(c);
        } catch (e) {
            return false;
        }
    }
    function agoLbl(s) {
        var d = parseD(s);
        if (!d) return "";
        var n = Math.floor(dayKey(new Date) === dayKey(d) ? 0 : (Date.now() - d.getTime()) / 864e5);
        if (n <= 0) return "today";
        return n === 1 ? "1 day ago" : n + " days ago";
    }
    function junk(s) {
        return /^\s*(nil+|n\/?a|none|no|-+|—|\.|0)?\s*$/i.test(String(s || ""));
    }
    function srcCell(c) {
        var s = String(c.Source || "").trim(), a = c["Created On"];
        return "<td>" + (s ? '<span class="chip blue">' + esc(s) + "</span>" : '<span class="sub2">Source not set</span>') + '<div class="sub2" style="margin-top:4px;white-space:nowrap">' + (a ? "Applied " + esc(dOnly(a)) + " · " + esc(agoLbl(a)) : "Applied —") + "</div>" + (!junk(c.Reference) ? '<div class="sub2">Ref: ' + esc(c.Reference) + "</div>" : "") + "</td>";
    }
    function cvBtn(c) {
        var u = String(c["Resume Link"] || "").trim();
        if (!/^https?:\/\//i.test(u)) return '<div class="sub2" style="margin-top:3px;color:var(--slate)">📄 No resume</div>';
        return '<div style="margin-top:4px"><a class="btn sm ghost" href="' + esc(u) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">📄 Resume</a></div>';
    }
    function ph10(c) {
        var d = String(c.Phone || "").replace(/\D/g, "");
        return d.length >= 10 ? d.slice(-10) : "";
    }
    window.fuDial = function(id) {
        setTimeout(function() {
            mCallNotes2(id);
        }, 1200);
    };
    function dialBtns(c) {
        var p = ph10(c);
        if (!p) return "";
        return '<div style="margin-top:5px;display:flex;gap:4px;flex-wrap:nowrap">' + '<a class="btn sm green" href="tel:+91' + p + '" title="Dial — the Log-call popup opens right after" onclick="fuDial(' + jq(c.UUID) + ')">📞 Call</a>' + '<a class="btn sm ghost" href="https://wa.me/91' + p + '" target="_blank" rel="noopener" title="Open WhatsApp chat">💬 WhatsApp</a></div>';
    }
    function callsToday() {
        var tk = dayKey(new Date), m = {};
        (DB["Remarks"] || []).forEach(function(r) {
            if (String(r.Remarks || "").indexOf(CALL_NOTE_TAG) !== 0) return;
            var d = parseD(r.Timestamp);
            if (!d || dayKey(d) !== tk) return;
            var by = String(r.By || "").trim() || "?";
            m[by] = (m[by] || 0) + 1;
        });
        return m;
    }
    function targetBar() {
        var m = callsToday(), late = +istParts(new Date).hour >= LATE_HOUR, names;
        if (isAdmin()) {
            names = recNames().slice();
            Object.keys(m).forEach(function(n) {
                if (names.indexOf(n) < 0) names.push(n);
            });
            if (names.indexOf(USER.name) < 0) names.push(USER.name);
        } else names = [ USER.name ];
        names.sort(function(a, b) {
            return (m[b] || 0) - (m[a] || 0);
        });
        function bar(n) {
            var x = m[n] || 0, pct = Math.min(100, Math.round(x / DAILY_TARGET * 100)), ok = x >= DAILY_TARGET, miss = late && !ok;
            var col = ok ? "var(--green)" : miss ? "var(--red)" : "#E8A013";
            return '<div style="min-width:220px;flex:1 1 220px">' + '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px"><b>' + esc(n === USER.name ? "Your calls today" : n) + "</b>" + '<span class="mono" style="color:' + col + ';font-weight:700">' + x + " / " + DAILY_TARGET + (ok ? " ✓" : miss ? " · Target missed" : "") + "</span></div>" + '<div style="height:8px;background:#ECEAE3;border-radius:4px;overflow:hidden"><div style="height:100%;width:' + pct + "%;background:" + col + '"></div></div></div>';
        }
        return '<div class="card" style="padding:12px 14px;margin-bottom:14px"><div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-end">' + '<div class="sub2" style="flex:0 0 auto;align-self:center">🎯 Daily target · ' + DAILY_TARGET + " calls / person" + (late ? " · after 6 PM" : "") + "</div>" + names.map(bar).join("") + "</div></div>";
    }
    function fuBase() {
        return myC().filter(function(c) {
            return active(c) && (!FU_REC || c.Recruiter === FU_REC);
        });
    }
    function fuList() {
        var p = lowS(FU_POS);
        return fuBase().filter(function(c) {
            return !p || lowS(c.Position) === p;
        });
    }
    function counts() {
        var o = {
            over: 0,
            today: 0,
            tom: 0,
            later: 0,
            none: 0
        };
        fuList().forEach(function(c) {
            o[bucket(c)]++;
        });
        return o;
    }
    function navCounts() {
        var o = {
            over: 0,
            today: 0
        };
        myC().filter(active).forEach(function(c) {
            var b = bucket(c);
            if (o[b] != null) o[b]++;
        });
        return o;
    }
    function posOpts() {
        var m = {}, lbl = {};
        fuBase().forEach(function(c) {
            var p = String(c.Position || "").trim();
            if (!p) return;
            var k = lowS(p);
            m[k] = (m[k] || 0) + 1;
            if (!lbl[k]) lbl[k] = p;
        });
        return Object.keys(m).sort(function(a, b) {
            return m[b] - m[a];
        }).map(function(k) {
            return {
                v: lbl[k],
                l: lbl[k] + " (" + m[k] + ")"
            };
        });
    }
    window.fuTab = function(k) {
        FU_TAB = k;
        render();
    };
    window.fuRec = function(r) {
        FU_REC = r;
        render();
    };
    window.fuSub = function(s) {
        FU_SUB = s;
        render();
    };
    window.fuPos = function(p) {
        FU_POS = p;
        FU_TAB = "";
        render();
    };
    function rFollow() {
        setTitle("📅 Follow-ups");
        var n = counts();
        if (!FU_TAB) FU_TAB = n.over ? "over" : n.today ? "today" : n.tom ? "tom" : n.later ? "later" : n.none ? "none" : "over";
        var inTab = fuList().filter(function(c) {
            return bucket(c) === FU_TAB;
        });
        var nFirst = inTab.filter(isFirst).length, nRep = inTab.length - nFirst;
        var list = inTab.filter(function(c) {
            return FU_SUB === "first" ? isFirst(c) : FU_SUB === "repeat" ? !isFirst(c) : true;
        }).sort(function(a, b) {
            var s = sinkRank(a) - sinkRank(b);
            if (s) return s;
            if (FU_SUB === "first") return (parseD(b["Created On"]) || 0) - (parseD(a["Created On"]) || 0);
            return (parseD(a["Next Follow-up"]) || 0) - (parseD(b["Next Follow-up"]) || 0);
        });
        function subBtn(k, l, cnt) {
            return '<button class="btn sm ' + (FU_SUB === k ? "gold" : "ghost") + '" onclick="fuSub(\'' + k + "')\">" + l + ' <span class="mono">' + cnt + "</span></button>";
        }
        var po = posOpts();
        var h = targetBar() + '<div class="rail tight" style="margin:0 0 16px">' + TABS.map(function(t) {
            return '<div class="stop' + (FU_TAB === t.k ? " sel" : "") + '" onclick="fuTab(\'' + t.k + '\')"><div class="n"' + (t.col ? ' style="color:' + t.col + '"' : "") + ">" + n[t.k] + '</div><div class="l">' + esc(t.l) + "</div></div>";
        }).join("") + "</div>" + searchBox('<select onchange="fuRec(this.value)">' + sel(recNames(), FU_REC, "All recruiters") + "</select>" + '<select onchange="fuPos(this.value)"' + (FU_POS ? ' style="border-color:#E8A013;font-weight:600"' : "") + ">" + sel(po, FU_POS, "All positions (" + fuBase().length + ")") + "</select>") + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px">' + subBtn("", "All", inTab.length) + subBtn("first", "🆕 First call pending", nFirst) + subBtn("repeat", "🔁 Repeat follow-up", nRep) + (FU_SUB === "first" ? '<span class="sub2" style="align-self:center">newest applicants first — call them while they are still interested</span>' : "") + "</div>" + '<div class="card"><h2><span>' + esc(TABS.filter(function(t) {
            return t.k === FU_TAB;
        })[0].l) + (FU_POS ? " · " + esc(FU_POS) : "") + (FU_SUB === "first" ? " · First call pending" : FU_SUB === "repeat" ? " · Repeat follow-up" : "") + ' <span class="mono">' + list.length + '</span></span><span class="sub2" style="text-transform:none;letter-spacing:0">active leads only · parked / joined hidden · not suitable / rejected at the bottom</span></h2>' + '<div class="hscroll"><table style="min-width:1360px"><tr><th>Follow-up</th><th>Candidate</th><th>Source / Applied</th><th>Phone</th><th>Recruiter</th><th>Stage / status</th><th>No-answers</th><th>Last remarks</th><th></th></tr>' + (list.length ? list.map(function(c) {
            var k = nrCount(c), cs = finalSt(c);
            return '<tr data-s="' + sKey(c) + '"><td>' + (c["Next Follow-up"] ? dueChip(c["Next Follow-up"]) : '<span class="chip bad">No date set</span>') + (c["Next Type"] ? '<div class="sub2" style="margin-top:3px">' + esc(c["Next Type"]) + "</div>" : "") + "</td>" + "<td>" + nameLink(c) + '<div class="sub2">' + esc(c["Candidate ID"]) + " · " + esc(c.Position || "") + "</div>" + cvBtn(c) + "</td>" + srcCell(c) + "<td>" + phCell(c) + dialBtns(c) + "</td><td>" + esc(c.Recruiter || "—") + "</td>" + "<td>" + stageChip(c.Stage) + (cs ? '<div style="margin-top:3px">' + outChip(cs) + "</div>" : "") + "</td>" + "<td>" + (k ? '<span class="chip ' + (k >= 3 ? "bad" : "today") + '">' + k + " / 3</span>" : '<span class="sub2">—</span>') + "</td>" + '<td><span class="rmk" title="' + esc(c["Last Remarks"]) + '">' + esc(c["Last Remarks"] || "—") + "</span></td>" + '<td style="white-space:nowrap"><button class="btn sm red" onclick="mCallNotes(' + jq(c.UUID) + ')">📞 Log call</button> <button class="btn sm ghost" title="History" onclick="mHist(' + jq(c.UUID) + ')">🗂</button></td></tr>';
        }).join("") : '<tr><td colspan="9" class="empty">Nothing here. 👍</td></tr>') + "</table></div></div>";
        $("#content").innerHTML = h;
    }
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof buildNav !== "function" || typeof render !== "function" || typeof mCallNotes !== "function") return;
        if (PARK.indexOf(NR_STAGE) < 0) PARK.push(NR_STAGE);
        if (ALL_CALL_ST.indexOf(IS_ST) < 0) ALL_CALL_ST.splice(1, 0, IS_ST);
        if (CALL_OUT.indexOf(IS_ST) < 0) CALL_OUT.splice(1, 0, IS_ST);
        NEW_ST.slice().reverse().forEach(function(s) {
            if (ALL_CALL_ST.indexOf(s) < 0) ALL_CALL_ST.unshift(s);
            if (CALL_OUT.indexOf(s) < 0) CALL_OUT.unshift(s);
        });
        window.mCallNotes = mCallNotes2;
        window.doCallNotes = doCallNotes2;
        var _spoke = spoke;
        window.spoke = function(c) {
            return !!(c && c["Call Status"] && c["Call Status"] !== WA_ST) || _spoke(c);
        };
        function callsOf(c) {
            return remarksOf(c).filter(function(r) {
                return String(r.Remarks || "").indexOf(CALL_NOTE_TAG) === 0;
            }).length;
        }
        window.callTog = function(c) {
            if (!spoke(c)) return '<button class="btn sm red" title="Click when the call is done — you will be asked for notes" onclick="togCall(this,' + jq(c.UUID) + ')">📞 Call Not Done</button>';
            var n = callsOf(c);
            return '<button class="btn sm green" title="Candidate called back / called again? Click to log another call" onclick="togCall(this,' + jq(c.UUID) + ')">✓ Call Done' + (n > 1 ? " · " + n + " calls" : "") + "</button>" + '<div class="sub2" style="margin-top:3px;cursor:pointer;color:var(--blue)" onclick="togCall(this,' + jq(c.UUID) + ')">+ log another call</div>';
        };
        window.togCall = function(b, id) {
            return mCallNotes2(id);
        };
        window.rfFinalStatus = finalSt;
        window.rfBgSave = bgSave;
        window.outChip = function(o) {
            var col = fsColor(o), cls = col === "var(--green)" ? "ok" : col === "var(--blue)" ? "blue" : col === "#8A6206" ? "today" : col === "var(--slate)" ? "up" : "bad";
            return '<span class="chip ' + cls + '">' + esc(o) + "</span>";
        };
        window.callStSel = function(c) {
            var fs = finalSt(c), opts = ALL_CALL_ST.slice(), inList = opts.indexOf(fs) >= 0, col = fsColor(fs);
            return '<select class="stsel" title="' + esc(fs || "No status yet") + '" style="' + (col ? "border-color:" + col + ";color:" + col + ";font-weight:600" : "") + '" onchange="if(this.value){setStatus(' + jq(c.UUID) + ',this.value);}">' + (inList ? sel(opts, fs, "— status —") : '<option value="" selected>' + esc(fs || "— status —") + "</option>" + sel(opts, "")) + "</select>";
        };
        var _set = setStatus;
        window.setStatus = function(id, out) {
            if (out) return mCallNotes2(id, out);
            return _set.apply(this, arguments);
        };
        var _nav = buildNav;
        window.buildNav = function() {
            _nav.apply(this, arguments);
            var d = document.querySelector('#nav [data-v="dashboard"]');
            if (!d || document.querySelector('#nav [data-v="followups"]')) return;
            var n = 0;
            try {
                var x = navCounts();
                n = x.over + x.today;
            } catch (e) {}
            d.insertAdjacentHTML("afterend", '<div class="nav-item" data-v="followups">📅 Follow-ups <span class="cnt' + (n ? " hot" : "") + '">' + n + "</span></div>");
            var el = document.querySelector('#nav [data-v="followups"]');
            if (el) el.addEventListener("click", function() {
                FU_TAB = "";
                FU_SUB = "";
                nav("followups", null);
            });
        };
        var _render = render;
        window.render = function() {
            if (VIEW !== "followups") return _render.apply(this, arguments);
            buildNav();
            document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                el.classList.toggle("on", el.dataset.v === "followups");
            });
            rFollow();
        };
    });
})();

document.write('<script src="insights.js"><\/script>');

document.write('<script src="duplicates.js"><\/script>');
