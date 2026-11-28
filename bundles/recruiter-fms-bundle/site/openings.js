(function() {
    var JO_TAB = "Job Openings";
    var JO_H = [ "UUID", "Opening ID", "Posted On", "Posted By", "Designation", "Openings", "Location", "Experience", "Qualification", "CTC Min", "CTC Max", "Key Skills / JD", "Priority", "Platforms", "Target Date", "Status", "Notes for HR", "Updated On", "Updated By", "Closed On", "Closed By", "Days to Close", "Joined Candidates", "Category", "Languages", "Gender Pref", "Age Category", "Marital Status" ];
    var DN_TAB = "Job Post Names", DN_H = [ "UUID", "Name", "Status", "Updated On", "Updated By" ];
    var JO_ST = [ "Open", "On Hold", "Filled", "Closed" ];
    var JO_PR = [ "Urgent", "High", "Normal" ];
    var GP_ANY = "Doesn't Matter", JO_GP = [ GP_ANY, "Male", "Female" ];
    var JO_CAT = [ "Mutual Funds", "Equity", "MDO" ];
    var JO_LANG = [ "Basic English", "Good English", "Hindi", "Punjabi" ], JO_ENG = [ "Basic English", "Good English" ];
    var JO_PL = [ "LinkedIn", "Naukri", "Apna", "Indeed", "Foundit (Monster)", "WorkIndia", "Internshala", "Consultancy", "Instagram", "Facebook", "WhatsApp Groups", "Employee Referral" ];
    var DEF_LOC = "Head office";
    var JO_LOC = [ DEF_LOC ];
    var Q_ANY = "Doesn't Matter", JO_Q = [ "Graduate", "Post Graduate", Q_ANY ];
    var JO_AGE = [ "20-25", "25-30", "30-35", "35-40", "Above 40" ];
    var DM = "Doesn't Matter", JO_MAR = [ "Married", "Unmarried", DM ];
    var MON = [ "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" ];
    var PR_ORD = {
        Urgent: 0,
        High: 1,
        Normal: 2
    }, ST_ORD = {
        Open: 0,
        "On Hold": 1,
        Filled: 2,
        Closed: 3
    };
    var NEW_DES = "__new__", MANAGE_DES = "__manage__", NEW_CAT = "__newcat__", NEW_LOC = "__newloc__", NEW_Q = "__newq__", AD_MARK = "Daily job-ad check";
    var F = {
        pl: [],
        lang: []
    }, JO_HDR = null, FROM_STEP = false, CUR_JO = "", DN_FROM_FORM = false;
    var STD_POS = (typeof POSITIONS !== "undefined" ? POSITIONS : []).slice();
    var DNQ = Promise.resolve(), DN_PENDING = 0;
    var JOQ = Promise.resolve(), JO_PENDING = 0;
    function rows() {
        return DB[JO_TAB] || [];
    }
    function low(s) {
        return String(s || "").trim().toLowerCase();
    }
    function uniq(a) {
        var o = [];
        a.forEach(function(x) {
            x = String(x == null ? "" : x).trim();
            if (x && o.indexOf(x) < 0) o.push(x);
        });
        return o;
    }
    function uniqCI(a) {
        var o = [], seen = {};
        a.forEach(function(x) {
            x = String(x == null ? "" : x).trim();
            if (x && !seen[low(x)]) {
                seen[low(x)] = 1;
                o.push(x);
            }
        });
        return o;
    }
    function split(s) {
        return uniq(String(s || "").split(","));
    }
    function stOf(o) {
        return o.Status || "Open";
    }
    function isShut(o) {
        var s = stOf(o);
        return s === "Filled" || s === "Closed";
    }
    function openRows() {
        return rows().filter(function(o) {
            return stOf(o) === "Open";
        });
    }
    window.RF_OPEN_DESIGS = function() {
        var o = [];
        openRows().forEach(function(r) {
            var d = String(r.Designation || "").trim();
            if (d && o.indexOf(d) < 0) o.push(d);
        });
        return o;
    };
    function byId(id) {
        return rows().filter(function(o) {
            return o.UUID === id;
        })[0];
    }
    function nextId() {
        var mx = 0;
        rows().forEach(function(o) {
            var m = String(o["Opening ID"] || "").match(/(\d+)$/);
            if (m) mx = Math.max(mx, +m[1]);
        });
        return "JO-" + String(mx + 1).padStart(3, "0");
    }
    function catList() {
        return uniqCI(JO_CAT.concat(rows().map(function(r) {
            return r.Category;
        })));
    }
    function catChip(o) {
        return o.Category ? ' <span class="chip blue">' + esc(o.Category) + "</span>" : "";
    }
    function locList() {
        return uniqCI(JO_LOC.concat(rows().map(function(r) {
            return r.Location;
        })));
    }
    function qList() {
        return uniqCI(JO_Q.concat(rows().map(function(r) {
            return r.Qualification;
        })));
    }
    function qShow(q) {
        return !!q && low(q) !== low(Q_ANY);
    }
    function langList() {
        var a = JO_LANG.slice();
        rows().forEach(function(r) {
            a = a.concat(split(r.Languages));
        });
        return uniqCI(a.concat(F.lang || []));
    }
    function gpOf(o) {
        var g = String(o && o["Gender Pref"] || "").trim();
        return g || GP_ANY;
    }
    function gpTxt(o) {
        var g = gpOf(o);
        return g === GP_ANY ? "" : "👤 " + g + " preferred";
    }
    function ageTxt(o) {
        var a = String(o && o["Age Category"] || "").trim(), m = String(o && o["Marital Status"] || "").trim();
        if (!a) return "";
        return "🎂 Age " + a + (a === "Above 40" ? "" : " yrs") + (m && low(m) !== low(DM) ? " · " + m : "");
    }
    function dnRows() {
        return DB[DN_TAB] || [];
    }
    function dnActive() {
        return uniqCI(dnRows().filter(function(r) {
            return (r.Status || "Active") !== "Deleted";
        }).map(function(r) {
            return r.Name;
        }));
    }
    function desFallback() {
        return uniqCI(STD_POS.filter(function(x) {
            return x !== "Other";
        }).concat(rows().map(function(r) {
            return r.Designation;
        })).concat(usedIn(C(), "Position")));
    }
    function desList() {
        return dnRows().length ? dnActive() : desFallback();
    }
    function dnRow(n) {
        return dnRows().filter(function(r) {
            return low(r.Name) === low(n) && (r.Status || "Active") !== "Deleted";
        })[0];
    }
    function useC(n) {
        return C().filter(function(c) {
            return low(c.Position) === low(n);
        }).length;
    }
    function useO(n) {
        return rows().filter(function(o) {
            return low(o.Designation) === low(n);
        }).length;
    }
    function syncPositions() {
        if (typeof POSITIONS === "undefined" || !dnRows().length) return;
        var a = dnActive().concat([ "Other" ]);
        POSITIONS.splice.apply(POSITIONS, [ 0, POSITIONS.length ].concat(a));
    }
    function dnPrep() {
        if (dnRows().length) return null;
        var t = nowS() + " IST", who = USER ? USER.name : "";
        DB[DN_TAB] = desFallback().map(function(n) {
            return {
                UUID: uuid(),
                Name: n,
                Status: "Active"
            };
        });
        return DB[DN_TAB].map(function(r) {
            return [ r.UUID, r.Name, "Active", t, who ];
        });
    }
    async function seedRemote(seedRows) {
        if (!seedRows) return;
        var have = [];
        try {
            have = toObjs(await api("read", {
                tab: DN_TAB
            }));
        } catch (e) {}
        if (have.length) return;
        await api("addTab", {
            tab: DN_TAB,
            headers: DN_H
        });
        if (seedRows.length) await api("append", {
            tab: DN_TAB,
            rows: seedRows
        });
    }
    function dnRefreshIfOpen() {
        var m = $("#modal");
        if (m && m.querySelector("#dn-list") && $("#veil").classList.contains("open")) mDN(DN_FROM_FORM);
    }
    function dnSave(label, job) {
        DN_PENDING++;
        DNQ = DNQ.then(job).then(function() {
            DN_PENDING--;
            toast("✅ " + label + " — saved");
            dnRefreshIfOpen();
        }).catch(function(e) {
            DN_PENDING--;
            toast("⚠ " + label + " — NOT saved: " + e.message);
            loadJO().then(function() {
                try {
                    DB["Candidates"] = DB["Candidates"];
                    render();
                } catch (x) {}
                dnRefreshIfOpen();
            });
        });
    }
    function joSave(label, job) {
        JO_PENDING++;
        JOQ = JOQ.then(function() {
            return DNQ;
        }).then(job).then(function() {
            JO_PENDING--;
            toast("✅ " + label + " — saved");
        }).catch(function(e) {
            JO_PENDING--;
            toast("⚠ " + label + " — NOT saved: " + e.message);
            loadJO().then(function() {
                try {
                    render();
                } catch (x) {}
            });
        });
    }
    async function loadHdr() {
        var raw = await api("read", {
            tab: JO_TAB
        });
        JO_HDR = (raw && raw[0] || []).map(function(x) {
            return String(x).trim();
        });
    }
    function cands(o) {
        return C().filter(function(c) {
            return low(c.Position) === low(o.Designation);
        });
    }
    function pipeN(o) {
        return cands(o).filter(isActive).length;
    }
    function candKey(c) {
        return c["Candidate ID"] + " · " + c["Candidate Name"];
    }
    function autoJoined(o) {
        var since = parseD(o["Posted On"]);
        return cands(o).filter(function(c) {
            if (c.Stage !== "Joined") return false;
            var d = parseD(c["Updated On"]);
            return !since || !d || d >= since;
        });
    }
    function joinedList(o) {
        return String(o["Joined Candidates"] || "").split(";").map(function(x) {
            return x.trim();
        }).filter(Boolean);
    }
    function nOf(o) {
        return parseInt(o.Openings, 10) || 0;
    }
    function daysBetween(a, b) {
        var x = parseD(a), y = parseD(b);
        if (!x || !y) return "";
        return Math.max(0, Math.round((y - x) / 864e5));
    }
    function ageDays(o) {
        var x = parseD(o["Posted On"]);
        return x ? Math.max(0, Math.floor((Date.now() - x) / 864e5)) : 0;
    }
    function dLbl(n) {
        if (n === "" || n == null || isNaN(+n)) return "—";
        n = +n;
        return n === 0 ? "same day" : n + " day" + (n === 1 ? "" : "s");
    }
    function avg(a) {
        return a.length ? Math.round(a.reduce(function(s, x) {
            return s + x;
        }, 0) / a.length * 10) / 10 : "";
    }
    function lateBy(o) {
        var t = parseD(o["Target Date"]), c = parseD(o["Closed On"]);
        if (!t || !c) return null;
        return Math.round((parseD(dOnly(fmtD(c)) + " 00:00") - parseD(dOnly(fmtD(t)) + " 00:00")) / 864e5);
    }
    function liveOn(o) {
        var ad = DB["Ad Postings"] || [], best = null;
        ad.forEach(function(r) {
            if (r.Batch) {
                var s = +r.Stamp || 0;
                if (best == null || s > best) best = s;
            }
        });
        if (best == null) return null;
        return ad.filter(function(r) {
            return (+r.Stamp || 0) === best && r.Posted === "Yes" && split(r.Designations).map(low).indexOf(low(o.Designation)) >= 0;
        }).map(function(r) {
            var t = String(r["Ad Type"] || "").trim();
            return r.Platform + (t ? " (" + t + ")" : "");
        });
    }
    function dShow(s) {
        var d = parseD(s);
        return d ? dOnly(fmtD(d)) : s || "";
    }
    function txtDate(isoIn) {
        var m = String(isoIn || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? +m[3] + " " + MON[+m[2] - 1] + " " + m[1] : "";
    }
    function ctcR(o) {
        var a = inr(o["CTC Min"]), b = inr(o["CTC Max"]);
        if (a && b) return a + " – " + b + " / month";
        if (b) return "up to " + b + " / month";
        if (a) return "from " + a + " / month";
        return "";
    }
    function prChip(p) {
        p = p || "Normal";
        return p === "Urgent" ? '<span class="chip bad">🔴 Urgent</span>' : p === "High" ? '<span class="chip today">🟠 High</span>' : '<span class="chip up">Normal</span>';
    }
    function stChip(s) {
        s = s || "Open";
        var c = {
            Open: "ok",
            "On Hold": "today",
            Filled: "blue",
            Closed: "up"
        }[s] || "up";
        return '<span class="chip ' + c + '">' + esc(s) + "</span>";
    }
    function tgtChip(o) {
        if (!o["Target Date"]) return '<span class="sub2">—</span>';
        var d = parseD(o["Target Date"]), late = d && stOf(o) === "Open" && dayKey(d) < dayKey(new Date);
        return '<span class="chip ' + (late ? "overdue" : "up") + '">' + (late ? "⚠ " : "") + esc(dShow(o["Target Date"])) + "</span>";
    }
    function fillCell(o) {
        var s = joinedList(o).length, n = nOf(o), a = autoJoined(o).length, done = n && s >= n;
        return '<span class="mono"' + (done ? ' style="color:var(--green);font-weight:700"' : "") + ">" + s + " / " + n + (done ? " ✓" : "") + "</span>" + (!isShut(o) && a > s ? '<div class="sub2" style="color:var(--green)">🎉 ' + (a - s) + " joined — mark filled</div>" : "");
    }
    function timeCell(o) {
        var s = stOf(o);
        if (s === "Filled") {
            var lb = lateBy(o);
            return '<span class="chip ok">✓ ' + esc(dLbl(o["Days to Close"])) + '</span><div class="sub2">closed ' + esc(dShow(o["Closed On"])) + (lb != null ? lb > 0 ? ' · <b style="color:var(--red)">late ' + lb + "d</b>" : " · on time" : "") + "</div>";
        }
        if (s === "Closed") return '<span class="chip up">Closed ' + esc(dShow(o["Closed On"]) || "") + '</span><div class="sub2">not filled</div>';
        var a = ageDays(o), t = parseD(o["Target Date"]), late = t && dayKey(t) < dayKey(new Date);
        return '<span class="chip ' + (late ? "overdue" : a > 30 ? "today" : "up") + '">Open ' + esc(dLbl(a)) + "</span>";
    }
    function liveCell(o) {
        var lv = liveOn(o);
        if (isShut(o)) return '<span class="sub2">—</span>';
        if (lv === null) return '<span class="sub2">No ad check yet</span>';
        if (!lv.length) return stOf(o) === "Open" ? '<span class="chip bad">Not advertised</span>' : '<span class="sub2">—</span>';
        return '<span class="mono">' + lv.length + '</span> · <span class="sub2">' + esc(lv.join(", ")) + "</span>";
    }
    function sorted(list) {
        return list.slice().sort(function(a, b) {
            var s = (ST_ORD[stOf(a)] || 0) - (ST_ORD[stOf(b)] || 0);
            if (s) return s;
            if (isShut(a)) return (parseD(b["Closed On"]) || 0) - (parseD(a["Closed On"]) || 0);
            var p = (PR_ORD[a.Priority || "Normal"] || 2) - (PR_ORD[b.Priority || "Normal"] || 2);
            if (p) return p;
            return (parseD(a["Posted On"]) || 0) - (parseD(b["Posted On"]) || 0);
        });
    }
    function adText(o) {
        var c = ctcR(o), n = nOf(o) || 1;
        return "📢 *We are hiring — " + o.Designation + "*" + (n > 1 ? " (" + n + " openings)" : "") + "\n\n" + "🏢 __APP_NAME__\n" + (o.Location ? "📍 Location: " + o.Location + "\n" : "") + (o.Experience ? "🧑‍💼 Experience: " + o.Experience + "\n" : "") + (qShow(o.Qualification) ? "🎓 Qualification: " + o.Qualification + "\n" : "") + (o.Languages ? "🗣 Language: " + o.Languages + "\n" : "") + (c ? "💰 Salary: " + c + "\n" : "") + "\n" + String(o["Key Skills / JD"] || "").trim() + "\n\n" + "📩 Interested? Share your CV with us.";
    }
    function actBtns(o) {
        return '<button class="btn sm ghost" title="View JD" onclick="mJD(' + jq(o.UUID) + ')">📄 JD</button>' + (isShut(o) ? "" : ' <button class="btn sm" title="Copy ready-to-post ad text" onclick="joCopy(' + jq(o.UUID) + ')">📋 Copy ad</button> <button class="btn sm green" title="Candidate joined → mark this position filled" onclick="mFill(' + jq(o.UUID) + ')">✅ Mark filled</button>') + ' <button class="btn sm ghost" title="Edit" onclick="mJO(' + jq(o.UUID) + ')">✎</button>';
    }
    async function loadJO() {
        if (!JO_PENDING) {
            try {
                var raw = await api("read", {
                    tab: JO_TAB
                });
                DB[JO_TAB] = toObjs(raw);
                JO_HDR = (raw && raw[0] || []).map(function(x) {
                    return String(x).trim();
                });
            } catch (e) {
                DB[JO_TAB] = DB[JO_TAB] || [];
                JO_HDR = null;
            }
        }
        if (!DN_PENDING) {
            try {
                DB[DN_TAB] = toObjs(await api("read", {
                    tab: DN_TAB
                }));
            } catch (e) {
                DB[DN_TAB] = DB[DN_TAB] || [];
            }
        }
        syncPositions();
    }
    async function ensureCols() {
        if (!JO_HDR || !JO_HDR.length) return;
        var hdr = JO_HDR.slice();
        while (hdr.length && !hdr[hdr.length - 1]) hdr.pop();
        var miss = JO_H.filter(function(h) {
            return hdr.indexOf(h) < 0;
        });
        if (!miss.length) return;
        if (!JO_H.slice(0, hdr.length).every(function(h, i) {
            return hdr[i] === h;
        })) throw new Error('"Job Openings" tab header row was changed by hand — restore it, then try again.');
        await api("batch", {
            ops: miss.map(function(h, k) {
                return {
                    op: "set",
                    tab: JO_TAB,
                    row: 1,
                    col: hdr.length + k + 1,
                    values: [ [ h ] ]
                };
            })
        });
        JO_HDR = hdr.concat(miss);
    }
    function stat(n, l, col) {
        return '<div class="stop" style="cursor:default"><div class="n"' + (col ? ' style="color:' + col + '"' : "") + ">" + n + '</div><div class="l">' + esc(l) + "</div></div>";
    }
    function ttcReport() {
        var fl = rows().filter(function(o) {
            return stOf(o) === "Filled" && o["Days to Close"] !== "" && o["Days to Close"] != null && !isNaN(+o["Days to Close"]);
        });
        var ds = fl.map(function(o) {
            return +o["Days to Close"];
        });
        var withT = fl.filter(function(o) {
            return lateBy(o) != null;
        }), onT = withT.filter(function(o) {
            return lateBy(o) <= 0;
        }).length;
        var op = openRows(), ages = op.map(ageDays);
        var h = '<div class="card"><h2><span>⏱ Time to close a position</span><span class="sub2" style="text-transform:none;letter-spacing:0">Posted On → Closed On (candidate joined)</span></h2>' + '<div class="rail" style="margin:12px 14px 6px">' + stat(fl.length, "Positions closed") + stat(ds.length ? dLbl(avg(ds)) : "—", "Avg time to close", "var(--blue)") + stat(ds.length ? dLbl(Math.min.apply(null, ds)) : "—", "Fastest", "var(--green)") + stat(ds.length ? dLbl(Math.max.apply(null, ds)) : "—", "Slowest", "var(--red)") + stat(withT.length ? onT + " / " + withT.length : "—", "Closed by fill-by date") + stat(op.length ? dLbl(avg(ages)) : "—", "Open roles · avg age", ages.some(function(a) {
            return a > 30;
        }) ? "var(--red)" : "") + "</div>";
        if (!fl.length) return h + '<div class="empty">No position closed yet — when a candidate joins, click <b>✅ Mark filled</b> on the opening. The time taken is calculated automatically.</div></div>';
        var byD = {}, byP = {};
        fl.forEach(function(o) {
            var d = o.Designation || "—", p = o["Closed By"] || "—", x = +o["Days to Close"];
            (byD[d] = byD[d] || []).push(x);
            (byP[p] = byP[p] || []).push(x);
        });
        function grp(m, lbl) {
            return "<table><tr><th>" + lbl + "</th><th>Closed</th><th>Avg</th><th>Fastest</th><th>Slowest</th></tr>" + Object.keys(m).sort(function(a, b) {
                return avg(m[a]) - avg(m[b]);
            }).map(function(k) {
                var a = m[k];
                return "<tr><td><b>" + esc(k) + '</b></td><td class="mono">' + a.length + '</td><td class="mono">' + esc(dLbl(avg(a))) + '</td><td class="mono">' + esc(dLbl(Math.min.apply(null, a))) + '</td><td class="mono">' + esc(dLbl(Math.max.apply(null, a))) + "</td></tr>";
            }).join("") + "</table>";
        }
        var recent = fl.slice().sort(function(a, b) {
            return (parseD(b["Closed On"]) || 0) - (parseD(a["Closed On"]) || 0);
        }).slice(0, 15);
        h += '<div class="grid2" style="gap:0"><div style="border-right:1px solid var(--line);min-width:0"><div class="hscroll">' + grp(byD, "By designation") + '</div></div><div style="min-width:0"><div class="hscroll">' + grp(byP, "Closed by") + "</div></div></div>" + '<div class="hscroll" style="border-top:1px solid var(--line)"><table style="min-width:900px"><tr><th>Opening</th><th>Posted</th><th>Closed</th><th>Time taken</th><th>vs fill-by</th><th>Joined</th><th>Closed by</th></tr>' + recent.map(function(o) {
            var lb = lateBy(o);
            return '<tr><td class="mono">' + esc(o["Opening ID"]) + '<div style="font-family:var(--sans)"><b>' + esc(o.Designation) + '</b> <span class="sub2">× ' + nOf(o) + '</span></div></td><td class="mono">' + esc(dShow(o["Posted On"])) + '</td><td class="mono">' + esc(dShow(o["Closed On"])) + "</td>" + '<td><span class="chip ok">' + esc(dLbl(o["Days to Close"])) + "</span></td><td>" + (lb == null ? '<span class="sub2">no target</span>' : lb > 0 ? '<span class="chip bad">late ' + lb + "d</span>" : '<span class="chip ok">on time</span>') + "</td>" + '<td class="sub2">' + esc(joinedList(o).join(", ")) + "</td><td>" + esc(o["Closed By"] || "") + "</td></tr>";
        }).join("") + "</table></div></div>";
        return h;
    }
    function rOpenings() {
        setTitle("Job Openings");
        var all = sorted(rows()), op = openRows();
        var pos = op.reduce(function(s, o) {
            return s + Math.max(0, nOf(o) - joinedList(o).length);
        }, 0);
        var urg = op.filter(function(o) {
            return o.Priority === "Urgent";
        }).length;
        var noAd = op.filter(function(o) {
            var l = liveOn(o);
            return l && !l.length;
        }).length;
        var h = '<div class="rail" style="margin-bottom:14px">' + stop(op.length, "Open roles", "") + stop(pos, "Positions still to fill", "") + stop(urg, "Urgent", "", urg ? "var(--red)" : "") + stop(noAd, "Open · not advertised", "", noAd ? "var(--red)" : "") + "</div>" + ttcReport() + searchBox('<select id="jo-f"><option value="">All statuses</option>' + sel(JO_ST, "") + '</select><select id="jo-fc"><option value="">All categories</option>' + sel(catList(), "") + "</select>") + '<div class="card"><h2>Job openings <span style="display:flex;gap:8px;align-items:center"><button class="btn sm ghost" onclick="mDN()">✎ Job post names</button><button class="btn gold sm" onclick="mJO()">+ Post opening</button></span></h2>' + '<div class="hscroll"><table style="min-width:1300px"><tr><th>ID · posted</th><th>Designation</th><th>Filled</th><th>Open for / time taken</th><th>CTC (₹ / month)</th><th>Fill by</th><th>Live on (latest ad check)</th><th>Pipeline</th><th>Status</th><th></th></tr>' + (all.length ? all.map(function(o) {
            return '<tr data-s="' + esc([ o["Opening ID"], o.Designation, o.Category, o.Location, o.Languages, o["Gender Pref"], o["Age Category"], o["Marital Status"], o.Priority, o.Status, o["Joined Candidates"] ].join(" ").toLowerCase()) + '" data-st="' + esc(stOf(o)) + '" data-ct="' + esc(low(o.Category)) + '">' + '<td class="mono">' + esc(o["Opening ID"]) + '<div class="sub2">' + esc(dShow(o["Posted On"])) + '</div><div class="sub2">' + esc(o["Posted By"] || "") + "</div></td>" + '<td><span class="nm" onclick="mJD(' + jq(o.UUID) + ')">' + esc(o.Designation) + "</span>" + catChip(o) + " " + prChip(o.Priority) + '<div class="sub2">' + esc([ o.Location, o.Experience, gpTxt(o), ageTxt(o) ].filter(Boolean).join(" · ")) + "</div>" + (o.Languages ? '<div class="sub2">🗣 ' + esc(o.Languages) + "</div>" : "") + (o["Notes for HR"] ? '<div class="sub2 rmk" title="' + esc(o["Notes for HR"]) + '">📝 ' + esc(o["Notes for HR"]) + "</div>" : "") + "</td>" + "<td>" + fillCell(o) + (joinedList(o).length ? '<div class="sub2 rmk" title="' + esc(joinedList(o).join(", ")) + '">' + esc(joinedList(o).join(", ")) + "</div>" : "") + "</td>" + "<td>" + timeCell(o) + '</td><td class="sub2" style="font-size:12px">' + esc(ctcR(o) || "—") + "</td>" + "<td>" + tgtChip(o) + "</td><td>" + liveCell(o) + "</td>" + '<td class="mono">' + pipeN(o) + "</td><td>" + stChip(stOf(o)) + "</td>" + '<td style="white-space:nowrap">' + actBtns(o) + "</td></tr>";
        }).join("") : '<tr><td colspan="10" class="empty">No job openings yet — click + Post opening.</td></tr>') + "</table></div></div>";
        $("#content").innerHTML = h;
        var fs = $("#jo-f"), fc = $("#jo-fc");
        function applyF() {
            var sv = fs ? fs.value : "", cv = fc ? low(fc.value) : "";
            document.querySelectorAll("#content tr[data-st]").forEach(function(tr) {
                tr.style.display = (!sv || tr.dataset.st === sv) && (!cv || tr.dataset.ct === cv) ? "" : "none";
            });
        }
        if (fs) fs.onchange = applyF;
        if (fc) fc.onchange = applyF;
    }
    function joCard() {
        var op = sorted(openRows());
        var fl = rows().filter(function(o) {
            return stOf(o) === "Filled" && o["Days to Close"] !== "" && !isNaN(+o["Days to Close"]);
        }).map(function(o) {
            return +o["Days to Close"];
        });
        var h = '<div class="card"><h2><span>📌 Job openings — ' + op.length + " open role" + (op.length === 1 ? "" : "s") + (fl.length ? " · avg time to close " + dLbl(avg(fl)) : "") + '</span><span style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0">' + '<button class="btn gold sm" onclick="mJO()">+ Post opening</button><button class="btn sm ghost" onclick="nav(\'openings\')">View all →</button></span></h2>';
        if (!op.length) return h + '<div class="empty">No open job openings — click + Post opening to add what we are hiring for.</div></div>';
        return h + '<div class="hscroll"><table style="min-width:900px"><tr><th>Designation</th><th>Filled</th><th>Open for</th><th>Fill by</th><th>Live on</th><th>Pipeline</th><th></th></tr>' + op.map(function(o) {
            return '<tr><td><span class="nm" onclick="mJD(' + jq(o.UUID) + ')">' + esc(o.Designation) + "</span>" + catChip(o) + " " + prChip(o.Priority) + '<div class="sub2">' + esc(o["Opening ID"]) + " · posted " + esc(dShow(o["Posted On"])) + (gpTxt(o) ? " · " + esc(gpTxt(o)) : "") + (ageTxt(o) ? " · " + esc(ageTxt(o)) : "") + "</div></td><td>" + fillCell(o) + "</td>" + "<td>" + timeCell(o) + "</td><td>" + tgtChip(o) + "</td><td>" + liveCell(o) + '</td><td class="mono">' + pipeN(o) + "</td>" + '<td style="white-space:nowrap"><button class="btn sm" onclick="joCopy(' + jq(o.UUID) + ')">📋 Copy ad</button> <button class="btn sm green" onclick="mFill(' + jq(o.UUID) + ')">✅ Mark filled</button></td></tr>';
        }).join("") + "</table></div></div>";
    }
    function ackKey() {
        return "rf_jo_ack_" + dayKey(new Date) + "_" + (USER ? USER.name : "");
    }
    function acked() {
        try {
            return sessionStorage.getItem(ackKey()) === "1";
        } catch (e) {
            return false;
        }
    }
    function mk() {
        return FROM_STEP ? "<span hidden>" + AD_MARK + "</span>" : "";
    }
    function step1() {
        var op = sorted(openRows()), d = istParts(new Date);
        return "<span hidden>" + AD_MARK + "</span><h3>📌 Step 1 of 2 · Today's job openings · " + d.day + "/" + d.month + "/" + d.year + "</h3>" + '<div class="adlock">🔒 Morning check — update today\'s job openings first (add new ones, edit changes), then confirm where the ads are posted (Step 2).</div>' + '<div style="display:flex;justify-content:flex-end;margin:8px 0"><button class="btn gold sm" onclick="joFromStep()">+ Add job opening</button></div>' + (op.length ? '<div class="hscroll"><table style="min-width:800px"><tr><th>Opening</th><th>Filled</th><th>Open for</th><th>Fill by</th><th>Post on</th><th>Live on (last check)</th><th></th></tr>' + op.map(function(o) {
            return "<tr><td><b>" + esc(o.Designation) + "</b>" + catChip(o) + " " + prChip(o.Priority) + '<div class="sub2">' + esc(o["Opening ID"]) + " · " + nOf(o) + " opening" + (nOf(o) === 1 ? "" : "s") + (ctcR(o) ? " · " + esc(ctcR(o)) : "") + (o.Languages ? " · 🗣 " + esc(o.Languages) : "") + (gpTxt(o) ? " · " + esc(gpTxt(o)) : "") + (ageTxt(o) ? " · " + esc(ageTxt(o)) : "") + " · by " + esc(o["Posted By"] || "") + "</div>" + (o["Notes for HR"] ? '<div style="font-size:12.5px;margin-top:3px">📝 <b>' + esc(o["Notes for HR"]) + "</b></div>" : "") + '<details style="margin-top:3px"><summary class="sub2" style="cursor:pointer">📄 JD</summary><div style="white-space:pre-wrap;font-size:12.5px;padding:6px 0">' + esc(o["Key Skills / JD"] || "—") + "</div></details></td>" + "<td>" + fillCell(o) + "</td><td>" + timeCell(o) + "</td><td>" + tgtChip(o) + '</td><td class="sub2" style="font-size:12px">' + esc(o.Platforms || "—") + "</td><td>" + liveCell(o) + "</td>" + '<td><button class="btn sm ghost" title="Edit / change status" onclick="joFromStep(' + jq(o.UUID) + ')">✎ Edit</button></td></tr>';
        }).join("") + "</table></div>" : '<div class="empty">No open job openings. If we are hiring for anything, add it with <b>+ Add job opening</b>.</div>') + '<label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13.5px;color:var(--ink);margin-top:14px;cursor:pointer"><input type="checkbox" id="jo-ack" style="width:auto">' + " Job openings list is up to date for today" + (op.length ? " — I have read all " + op.length + " JD" + (op.length === 1 ? "" : "s") + " and notes" : "") + "</label>" + '<div class="actions"><button class="btn gold" onclick="joStep2()">Next → Step 2: where are the ads posted</button></div>';
    }
    window.joFromStep = function(id) {
        FROM_STEP = true;
        mJO(id);
    };
    window.joBack = function() {
        FROM_STEP = false;
        openModal(step1(), true);
    };
    window.joStep2 = function() {
        var c = $("#jo-ack");
        if (c && !c.checked) return showErr("Tick that the job openings list is up to date.");
        try {
            sessionStorage.setItem(ackKey(), "1");
        } catch (e) {}
        if (!PREVIEW) logIt("Job openings reviewed (morning)", openRows().map(function(o) {
            return o["Opening ID"] + " " + o.Designation;
        }).join(", ") || "none open").catch(function() {});
        window.adOpen(0);
    };
    window.mDN = function(fromForm) {
        DN_FROM_FORM = !!fromForm;
        var list = desList().slice().sort(function(a, b) {
            return a.localeCompare(b);
        });
        openModal(mk() + '<h3>✎ Job post names</h3><div class="sub">Rename = fixes the name everywhere (candidates + job openings) · Delete = removes it from the dropdowns only</div>' + (DN_PENDING ? '<div class="sub2" style="margin-top:6px;color:#8A6206">⏳ Saving ' + DN_PENDING + " change" + (DN_PENDING === 1 ? "" : "s") + " to the sheet…</div>" : "") + '<div class="hscroll" id="dn-list" style="margin-top:10px"><table style="min-width:520px"><tr><th>Job post name</th><th>Used by</th><th></th></tr>' + (list.length ? list.map(function(n) {
            var a = useC(n), b = useO(n);
            return "<tr><td><b>" + esc(n) + '</b></td><td class="sub2">' + (a || b ? a + " candidate" + (a === 1 ? "" : "s") + " · " + b + " opening" + (b === 1 ? "" : "s") : "not used") + "</td>" + '<td style="white-space:nowrap;text-align:right"><button class="btn sm ghost" onclick="dnRename(' + jq(n) + ')">✎ Rename</button> <button class="btn sm ghost" style="color:var(--red)" onclick="dnDelete(' + jq(n) + ')">🗑 Delete</button></td></tr>';
        }).join("") : '<tr><td colspan="3" class="empty">No names yet.</td></tr>') + "</table></div>" + '<div class="adadd"><input id="dn-new" placeholder="Add a new job post name" onkeydown="if(event.key===\'Enter\'){dnAdd();}"><button class="btn sm" onclick="dnAdd()">+ Add</button></div>' + '<div class="actions"><button class="btn ghost" onclick="dnDone()">' + (DN_FROM_FORM ? "← Back to job opening" : FROM_STEP ? "← Back to Step 1" : "Close") + "</button></div>", true);
    };
    window.dnDone = function() {
        if (DN_FROM_FORM) {
            DN_FROM_FORM = false;
            mJO(CUR_JO || undefined);
            return;
        }
        if (FROM_STEP) {
            joBack();
            return;
        }
        closeModal();
        if (VIEW === "openings") render();
    };
    window.dnAdd = function() {
        var n = v("dn-new");
        if (!n) return;
        if (desList().some(function(d) {
            return low(d) === low(n);
        })) return showErr('"' + n + '" is already in the list.');
        var seed = dnPrep(), u = uuid(), t = nowS() + " IST";
        DB[DN_TAB].push({
            UUID: u,
            Name: n,
            Status: "Active"
        });
        syncPositions();
        mDN(DN_FROM_FORM);
        if (PREVIEW) {
            toast("Preview only — not saved");
            return;
        }
        dnSave('"' + n + '" added', async function() {
            await seedRemote(seed);
            await api("append", {
                tab: DN_TAB,
                rows: [ [ u, n, "Active", t, USER.name ] ]
            });
            logIt("Job post name added", n).catch(function() {});
        });
    };
    window.dnRename = function(old) {
        var nn = prompt('Rename "' + old + '" to:', old);
        if (nn == null) return;
        nn = String(nn).trim();
        if (!nn || nn === old) return;
        var target = desList().filter(function(d) {
            return low(d) === low(nn) && low(d) !== low(old);
        })[0], nm = target || nn;
        var a = useC(old), b = useO(old);
        if (!confirm('Rename "' + old + '" → "' + nm + '"?\n\nThis also updates ' + a + " candidate(s) and " + b + " job opening(s)." + (target ? '\n\n"' + target + '" already exists — the two will be merged.' : ""))) return;
        var seed = dnPrep(), r = dnRow(old), uid = r ? r.UUID : uuid(), t = nowS() + " IST";
        C().forEach(function(c) {
            if (low(c.Position) === low(old)) c.Position = nm;
        });
        rows().forEach(function(o) {
            if (low(o.Designation) === low(old)) o.Designation = nm;
        });
        if (r) {
            if (target) r.Status = "Deleted"; else r.Name = nn;
        } else DB[DN_TAB].push({
            UUID: uid,
            Name: nn,
            Status: "Active"
        });
        syncPositions();
        mDN(DN_FROM_FORM);
        if (PREVIEW) {
            toast("Preview only — not saved");
            return;
        }
        dnSave('"' + old + '" → "' + nm + '"', async function() {
            await seedRemote(seed);
            if (r) {
                if (target) await setByUUID(DN_TAB, uid, {
                    Status: "Deleted",
                    "Updated On": t,
                    "Updated By": USER.name
                }); else await setByUUID(DN_TAB, uid, {
                    Name: nn,
                    "Updated On": t,
                    "Updated By": USER.name
                });
            } else await api("append", {
                tab: DN_TAB,
                rows: [ [ uid, nn, "Active", t, USER.name ] ]
            });
            var ops = [];
            var cv = await api("read", {
                tab: "Candidates"
            }), ch = (cv[0] || []).map(function(x) {
                return String(x).trim();
            }), pi = ch.indexOf("Position");
            if (pi >= 0) for (var i = 1; i < cv.length; i++) {
                if (low(cv[i][pi]) === low(old)) ops.push({
                    op: "set",
                    tab: "Candidates",
                    row: i + 1,
                    col: pi + 1,
                    values: [ [ nm ] ]
                });
            }
            var jv = null;
            try {
                jv = await api("read", {
                    tab: JO_TAB
                });
            } catch (e) {}
            if (jv && jv.length) {
                var jh = jv[0].map(function(x) {
                    return String(x).trim();
                }), di = jh.indexOf("Designation");
                if (di >= 0) for (var k = 1; k < jv.length; k++) {
                    if (low(jv[k][di]) === low(old)) ops.push({
                        op: "set",
                        tab: JO_TAB,
                        row: k + 1,
                        col: di + 1,
                        values: [ [ nm ] ]
                    });
                }
            }
            for (var s = 0; s < ops.length; s += 100) await api("batch", {
                ops: ops.slice(s, s + 100)
            });
            logIt("Job post name renamed", old + " → " + nm + " · " + a + " candidate(s), " + b + " opening(s) updated").catch(function() {});
        });
    };
    window.dnDelete = function(n) {
        var a = useC(n), b = useO(n);
        if (!confirm('Delete "' + n + '" from the job post list?' + (a || b ? "\n\nStill used by " + a + " candidate(s) and " + b + " job opening(s) — they keep the old name.\nTo FIX a wrong name everywhere, use ✎ Rename instead." : ""))) return;
        var seed = dnPrep(), r = dnRow(n), t = nowS() + " IST";
        if (!r) return;
        r.Status = "Deleted";
        syncPositions();
        mDN(DN_FROM_FORM);
        if (PREVIEW) {
            toast("Preview only — not saved");
            return;
        }
        var uid = r.UUID;
        dnSave('"' + n + '" deleted', async function() {
            await seedRemote(seed);
            await setByUUID(DN_TAB, uid, {
                Status: "Deleted",
                "Updated On": t,
                "Updated By": USER.name
            });
            logIt("Job post name deleted", n + (a || b ? " · still on " + a + " candidate(s), " + b + " opening(s)" : "")).catch(function() {});
        });
    };
    window.mJD = function(id) {
        var o = byId(id);
        if (!o) return;
        openModal("<h3>📌 " + esc(o.Designation) + catChip(o) + " " + prChip(o.Priority) + " " + stChip(stOf(o)) + '</h3><div class="sub">' + esc(o["Opening ID"]) + " · posted " + esc(dShow(o["Posted On"])) + " by " + esc(o["Posted By"]) + (isShut(o) ? " · closed " + esc(dShow(o["Closed On"])) + " by " + esc(o["Closed By"] || "") : "") + "</div>" + '<div class="kv"><div>Category: <b>' + esc(o.Category || "—") + "</b></div><div>Openings: <b>" + nOf(o) + "</b> · filled <b>" + joinedList(o).length + "</b></div>" + "<div>Time: " + timeCell(o) + "</div><div>CTC: <b>" + esc(ctcR(o) || "—") + "</b></div>" + "<div>Fill by: " + tgtChip(o) + "</div><div>Location: <b>" + esc(o.Location || "—") + "</b></div>" + "<div>Experience: <b>" + esc(o.Experience || "—") + "</b></div><div>Qualification: <b>" + esc(o.Qualification || "—") + "</b></div>" + "<div>Language: <b>" + esc(o.Languages || "—") + "</b></div><div>Gender pref: <b>" + esc(gpOf(o)) + "</b></div>" + "<div>Age: <b>" + esc(o["Age Category"] || "Any") + "</b></div><div>Marital status: <b>" + esc(o["Age Category"] ? o["Marital Status"] || DM : "—") + "</b></div>" + "<div>Pipeline: <b>" + pipeN(o) + "</b> active</div><div>Post on: <b>" + esc(o.Platforms || "—") + "</b></div>" + "<div>Live on: " + liveCell(o) + "</div></div>" + (joinedList(o).length ? '<label>Joined against this opening</label><div style="font-size:13px">' + esc(joinedList(o).join(", ")) + "</div>" : "") + '<label>Job description / key skills</label><div style="white-space:pre-wrap;font-size:13px;border:1px solid var(--line);background:#FBFAF7;padding:10px 12px">' + esc(o["Key Skills / JD"] || "—") + "</div>" + (o["Notes for HR"] ? '<label>Notes for HR</label><div style="white-space:pre-wrap;font-size:13px">' + esc(o["Notes for HR"]) + "</div>" : "") + '<div class="actions"><button class="btn ghost" onclick="mJO(' + jq(id) + ')">✎ Edit</button>' + (isShut(o) ? "" : '<button class="btn" onclick="joCopy(' + jq(id) + ')">📋 Copy ad text</button><button class="btn green" onclick="mFill(' + jq(id) + ')">✅ Mark filled</button>') + '<button class="btn ghost" onclick="closeModal()">Close</button></div>', true);
    };
    window.joCopy = function(id) {
        var o = byId(id);
        if (!o) return;
        var t = adText(o);
        function fallback() {
            openModal("<h3>📋 Ad text — " + esc(o.Designation) + '</h3><div class="sub">Select all &amp; copy</div><textarea rows="14" style="margin-top:10px;font-size:12.5px" onfocus="this.select()">' + esc(t) + '</textarea><div class="actions"><button class="btn ghost" onclick="closeModal()">Close</button></div>', true);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function() {
            toast("📋 Ad text copied — paste on Naukri / LinkedIn / WhatsApp");
        }, fallback); else fallback();
        if (!PREVIEW) logIt("Job ad text copied", o["Opening ID"] + " · " + o.Designation).catch(function() {});
    };
    window.mFill = function(id) {
        var o = byId(id);
        if (!o) return;
        var have = joinedList(o), auto = autoJoined(o).map(candKey), since = parseD(o["Posted On"]);
        var pre = have.length ? have : auto;
        var list = C().filter(function(c) {
            return c.Stage === "Joined";
        }).sort(function(a, b) {
            var sa = low(a.Position) === low(o.Designation) ? 0 : 1, sb = low(b.Position) === low(o.Designation) ? 0 : 1;
            if (sa !== sb) return sa - sb;
            return (parseD(b["Updated On"]) || 0) - (parseD(a["Updated On"]) || 0);
        });
        var keys = list.map(candKey), manual = have.filter(function(k) {
            return keys.indexOf(k) < 0;
        });
        openModal('<h3>✅ Mark position filled</h3><div class="sub">' + esc(o["Opening ID"]) + " · " + esc(o.Designation) + " × " + nOf(o) + " · posted " + esc(dShow(o["Posted On"])) + " (" + esc(dLbl(ageDays(o))) + " ago)</div>" + '<div class="note">Tick the candidate(s) who JOINED against this opening. When all ' + nOf(o) + " position" + (nOf(o) === 1 ? " is" : "s are") + " filled, the opening closes automatically — Closed On = now, time taken is calculated.</div>" + "<label>Joined candidates (same designation first)</label>" + (list.length ? '<div style="max-height:260px;overflow:auto;border:1px solid var(--line)">' + list.map(function(c) {
            var k = candKey(c), same = low(c.Position) === low(o.Designation), jd = parseD(c["Updated On"]);
            return '<label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px;color:var(--ink);margin:0;padding:7px 10px;border-bottom:1px solid #F0EEE7;cursor:pointer">' + '<input type="checkbox" class="jf-c" value="' + esc(k) + '" style="width:auto"' + (pre.indexOf(k) >= 0 ? " checked" : "") + ">" + "<span><b>" + esc(c["Candidate Name"]) + '</b> <span class="sub2">' + esc(c["Candidate ID"]) + " · " + esc(c.Position || "") + (jd ? " · joined ~" + esc(dOnly(fmtD(jd))) : "") + "</span>" + (same ? "" : ' <span class="chip up">other role</span>') + (since && jd && jd < since ? ' <span class="chip today">before posting</span>' : "") + "</span></label>";
        }).join("") + "</div>" : '<div class="sub2">No candidate is marked Joined in the FMS yet.</div>') + '<label>Joined but not in FMS — name(s), comma separated</label><input id="jf-man" value="' + esc(manual.join(", ")) + '" placeholder="Optional">' + '<div class="actions"><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn green" onclick="doFill(this,' + jq(id) + ')">Save</button></div>', true);
    };
    window.doFill = function(b, id) {
        var o = byId(id);
        if (!o) return;
        var picked = [].slice.call(document.querySelectorAll("#modal .jf-c:checked")).map(function(e) {
            return e.value;
        });
        var list = uniq(picked.concat(split(v("jf-man"))));
        if (!list.length) return showErr("Tick at least one joined candidate (or type a name).");
        var n = nOf(o), t = nowS() + " IST", full = n > 0 && list.length >= n, days = daysBetween(o["Posted On"], t);
        if (n && list.length > n && !confirm(list.length + " candidates ticked but only " + n + " opening" + (n === 1 ? "" : "s") + ". Save anyway?")) return;
        if (full && !confirm("All " + n + " position" + (n === 1 ? "" : "s") + " filled → close " + o["Opening ID"] + " (" + o.Designation + ")?\n\nPosted " + dShow(o["Posted On"]) + " → closed today = " + dLbl(days) + ".")) return;
        var f = {
            "Joined Candidates": list.join("; "),
            "Updated On": t,
            "Updated By": USER.name
        };
        if (full) {
            f.Status = "Filled";
            f["Closed On"] = t;
            f["Closed By"] = USER.name;
            f["Days to Close"] = String(days);
        }
        var msg = full ? "🎉 " + o.Designation + " filled & closed — took " + dLbl(days) : "✅ " + list.length + " / " + n + " filled — opening stays open";
        Object.assign(o, f);
        closeModal();
        render();
        if (PREVIEW) {
            toast(msg + " (preview — not saved)");
            return;
        }
        toast(msg);
        var jid = o["Opening ID"], jdes = o.Designation;
        joSave(jid + (full ? " closed" : " updated"), async function() {
            await ensureCols();
            await setByUUID(JO_TAB, id, f);
            logIt(full ? "Job opening filled & closed" : "Job opening partly filled", jid + " · " + jdes + " · " + list.length + "/" + n + " · " + list.join(", ") + (full ? " · " + dLbl(days) : "")).catch(function() {});
        });
    };
    function plChips() {
        return JO_PL.concat(F.pl.filter(function(p) {
            return JO_PL.indexOf(p) < 0;
        })).map(function(p) {
            var on = F.pl.indexOf(p) >= 0;
            return '<button type="button" class="adchip' + (on ? " on" : "") + '" onclick="joPl(' + jq(p) + ')">' + (on ? "✓ " : "") + esc(p) + "</button>";
        }).join("");
    }
    window.joPl = function(p) {
        var i = F.pl.indexOf(p);
        if (i >= 0) F.pl.splice(i, 1); else F.pl.push(p);
        var e = $("#jo-pl");
        if (e) e.innerHTML = plChips();
    };
    function isEng(p) {
        return JO_ENG.map(low).indexOf(low(p)) >= 0;
    }
    function langChips() {
        return langList().map(function(p) {
            var on = F.lang.map(low).indexOf(low(p)) >= 0;
            return '<button type="button" class="adchip' + (on ? " on" : "") + '" onclick="joLang(' + jq(p) + ')">' + (on ? "✓ " : "") + esc(p) + "</button>";
        }).join("");
    }
    function langRedraw() {
        var e = $("#jo-lang");
        if (e) e.innerHTML = langChips();
    }
    function langPut(p) {
        if (F.lang.map(low).indexOf(low(p)) >= 0) return;
        if (isEng(p)) F.lang = F.lang.filter(function(x) {
            return !isEng(x);
        });
        F.lang.push(p);
    }
    window.joLang = function(p) {
        var i = F.lang.map(low).indexOf(low(p));
        if (i >= 0) F.lang.splice(i, 1); else langPut(p);
        langRedraw();
    };
    window.joLangAdd = function() {
        var e = $("#jo-langnew");
        if (!e) return;
        var n = String(e.value || "").trim();
        if (!n) return;
        var hit = langList().filter(function(x) {
            return low(x) === low(n);
        })[0];
        langPut(hit || n);
        e.value = "";
        langRedraw();
        e.focus();
    };
    function catSelect(cur) {
        var cl = catList();
        if (cur && cl.map(low).indexOf(low(cur)) < 0) cl.push(cur);
        return '<select id="jo-csel" onchange="joCat(this.value)">' + '<option value="">— Select category —</option>' + cl.map(function(c) {
            return '<option value="' + esc(c) + '"' + (low(c) === low(cur) ? " selected" : "") + ">" + esc(c) + "</option>";
        }).join("") + '<option value="' + NEW_CAT + '">➕ Add new category…</option></select>' + '<input id="jo-cnew" style="display:none;margin-top:6px" placeholder="Type the new category — e.g. Insurance">';
    }
    window.joCat = function(val) {
        var e = $("#jo-cnew");
        if (!e) return;
        if (val === NEW_CAT) {
            e.style.display = "block";
            e.focus();
        } else {
            e.style.display = "none";
            e.value = "";
        }
    };
    function locSelect(cur) {
        var ll = locList();
        if (cur && ll.map(low).indexOf(low(cur)) < 0) ll.push(cur);
        return '<select id="jo-lsel" onchange="joLoc(this.value)">' + '<option value=""' + (cur ? "" : " selected") + ">— Select location —</option>" + ll.map(function(l) {
            return '<option value="' + esc(l) + '"' + (low(l) === low(cur) ? " selected" : "") + ">" + esc(l) + "</option>";
        }).join("") + '<option value="' + NEW_LOC + '">➕ Add new location…</option></select>' + '<input id="jo-lnew" style="display:none;margin-top:6px" placeholder="Type the new location — e.g. Branch office">';
    }
    window.joLoc = function(val) {
        var e = $("#jo-lnew");
        if (!e) return;
        if (val === NEW_LOC) {
            e.style.display = "block";
            e.focus();
        } else {
            e.style.display = "none";
            e.value = "";
        }
    };
    function qSelect(cur) {
        var ql = qList();
        if (cur && ql.map(low).indexOf(low(cur)) < 0) ql.push(cur);
        return '<select id="jo-qsel" onchange="joQ(this.value)">' + '<option value=""' + (cur ? "" : " selected") + ">— Select qualification —</option>" + ql.map(function(q) {
            return '<option value="' + esc(q) + '"' + (low(q) === low(cur) ? " selected" : "") + ">" + esc(q) + "</option>";
        }).join("") + '<option value="' + NEW_Q + '">➕ Add qualification…</option></select>' + '<input id="jo-qnew" style="display:none;margin-top:6px" placeholder="Type the qualification — e.g. MBA (Finance) · NISM V-A">';
    }
    window.joQ = function(val) {
        var e = $("#jo-qnew");
        if (!e) return;
        if (val === NEW_Q) {
            e.style.display = "block";
            e.focus();
        } else {
            e.style.display = "none";
            e.value = "";
        }
    };
    function optList(list, cur) {
        return list.map(function(x) {
            return '<option value="' + esc(x) + '"' + (low(x) === low(cur) ? " selected" : "") + ">" + esc(x) + "</option>";
        }).join("");
    }
    function ageSelect(curA, curM) {
        curA = String(curA || "").trim();
        curM = String(curM || "").trim() || DM;
        return '<div><label>Age category</label><select id="jo-age" onchange="joAge(this.value)"><option value="">— Any age —</option>' + optList(JO_AGE, curA) + '</select><div class="hint">For HR only — not shown in the ad text</div></div>' + '<div id="jo-marw" style="visibility:' + (curA ? "visible" : "hidden") + '"><label>Marital status</label><select id="jo-mar">' + optList(JO_MAR, curM) + "</select></div>";
    }
    window.joAge = function(val) {
        var w = $("#jo-marw"), s = $("#jo-mar");
        if (!w) return;
        if (val) {
            w.style.visibility = "visible";
            if (s) {
                s.focus();
                try {
                    if (s.showPicker) s.showPicker();
                } catch (e) {}
            }
        } else w.style.visibility = "hidden";
    };
    function desSelect(cur) {
        var dl = desList();
        if (cur && dl.map(low).indexOf(low(cur)) < 0) dl.push(cur);
        return '<select id="jo-dsel" onchange="joDes(this.value)">' + '<option value="">— Select job post —</option>' + dl.map(function(d) {
            return '<option value="' + esc(d) + '"' + (low(d) === low(cur) ? " selected" : "") + ">" + esc(d) + "</option>";
        }).join("") + '<option value="' + NEW_DES + '">➕ Add new job post name…</option>' + '<option value="' + MANAGE_DES + '">✎ Edit / delete job post names…</option></select>' + '<input id="jo-new" style="display:none;margin-top:6px" placeholder="Type the new job post name — e.g. Wealth Manager (HNI)">';
    }
    window.joDes = function(val) {
        if (val === MANAGE_DES) {
            mDN(true);
            return;
        }
        var e = $("#jo-new");
        if (!e) return;
        if (val === NEW_DES) {
            e.style.display = "block";
            e.focus();
        } else {
            e.style.display = "none";
            e.value = "";
        }
    };
    window.mJO = function(id) {
        CUR_JO = id || "";
        var o = id ? byId(id) : null;
        F = {
            pl: o ? split(o.Platforms) : [ "Naukri", "LinkedIn" ],
            lang: o ? split(o.Languages) : []
        };
        openModal(mk() + "<h3>" + (o ? "✎ Edit opening · " + esc(o["Opening ID"]) : "📌 Post a job opening") + '</h3><div class="sub">' + (o ? "Posted " + esc(dShow(o["Posted On"])) + " by " + esc(o["Posted By"]) : "Posted date is stamped automatically") + " · CTC in ₹ / month</div>" + '<div class="grid2"><div><label>Category *</label>' + catSelect(o ? o.Category : "") + "</div>" + "<div><label>Job post / designation *</label>" + desSelect(o ? o.Designation : "") + "</div>" + '<div><label>No. of openings *</label><input id="jo-n" type="number" min="1" step="1" value="' + esc(o ? o.Openings : 1) + '"></div>' + "<div><label>Location</label>" + locSelect(o ? o.Location : DEF_LOC) + "</div>" + '<div><label>Experience</label><input id="jo-exp" placeholder="e.g. 0–2 yrs · Freshers OK" value="' + esc(o ? o.Experience : "") + '"></div>' + "<div><label>Qualification</label>" + qSelect(o ? o.Qualification : "") + "</div>" + ageSelect(o ? o["Age Category"] : "", o ? o["Marital Status"] : "") + '<div><label>Priority</label><select id="jo-pr">' + sel(JO_PR, o ? o.Priority || "Normal" : "Normal") + "</select></div>" + '<div><label>Gender pref</label><select id="jo-gp">' + sel(JO_GP, o ? gpOf(o) : GP_ANY) + '</select><div class="hint">For HR only — not shown in the ad text</div></div>' + "<div>" + ctcInput("jo-min", o ? o["CTC Min"] : "", "CTC from (₹ / month)") + "</div><div>" + ctcInput("jo-max", o ? o["CTC Max"] : "", "CTC up to (₹ / month)") + "</div>" + '<div><label>Fill by (target date)</label><input id="jo-tgt" type="date" value="' + esc(o ? toDateIn(o["Target Date"]) : "") + '"></div>' + (o ? '<div><label>Status</label><select id="jo-st">' + sel(JO_ST, stOf(o)) + '</select><div class="hint">Filled / Closed stamps Closed On now · Open clears it</div></div>' : "<div></div>") + "</div>" + '<label>Language he/she can speak</label><div class="adchips" id="jo-lang">' + langChips() + "</div>" + '<div class="adadd"><input id="jo-langnew" placeholder="Add another language — e.g. Marathi" onkeydown="if(event.key===\'Enter\'){event.preventDefault();joLangAdd();}"><button type="button" class="btn sm" onclick="joLangAdd()">+ Add language</button></div>' + '<label>Job description / responsibilities / key skills *</label><textarea id="jo-jd" rows="7" placeholder="• Handle HNI client portfolios &amp; SIP reviews&#10;• Convert leads from calls / Zoom meetings&#10;• Good communication in Hindi &amp; English…">' + esc(o ? o["Key Skills / JD"] : "") + "</textarea>" + '<label>Post on</label><div class="adchips" id="jo-pl">' + plChips() + "</div>" + '<label>Notes for HR</label><textarea id="jo-nt" rows="2" placeholder="e.g. Prefer local candidates · boost Naukri ad if no response in 3 days">' + esc(o ? o["Notes for HR"] : "") + "</textarea>" + '<div class="actions">' + (FROM_STEP ? '<button class="btn ghost" onclick="joBack()">← Back to Step 1</button>' : '<button class="btn ghost" onclick="closeModal()">Cancel</button>') + '<button class="btn gold" onclick="doJO(this,' + jq(id || "") + ')">' + (o ? "Save changes" : "📌 Post opening") + "</button></div>", true);
    };
    window.doJO = function(b, id) {
        var o = id ? byId(id) : null, ds = v("jo-dsel"), des = ds === NEW_DES ? v("jo-new") : ds, n = parseInt(v("jo-n"), 10), jd = v("jo-jd"), mn = v("jo-min"), mx = v("jo-max"), t = nowS() + " IST";
        var cs = v("jo-csel"), cat = cs === NEW_CAT ? v("jo-cnew") : cs;
        var ls = v("jo-lsel"), loc = ls === NEW_LOC ? v("jo-lnew") : ls;
        var qs = v("jo-qsel"), qual = qs === NEW_Q ? v("jo-qnew") : qs;
        var age = v("jo-age");
        if (JO_AGE.indexOf(age) < 0) age = "";
        var mar = age ? v("jo-mar") || DM : "";
        if (mar && JO_MAR.indexOf(mar) < 0) mar = DM;
        var lg = v("jo-langnew");
        if (lg) {
            var lgh = langList().filter(function(x) {
                return low(x) === low(lg);
            })[0];
            langPut(lgh || lg);
        }
        if (cs === NEW_CAT && !cat) return showErr("Type the new category.");
        if (!cat) return showErr("Select the category (or ➕ Add new category).");
        var chit = catList().filter(function(c) {
            return low(c) === low(cat);
        })[0];
        if (chit) cat = chit;
        if (ds === MANAGE_DES) des = "";
        if (ds === NEW_DES && !des) return showErr("Type the new job post name.");
        if (!des) return showErr("Select the job post / designation (or ➕ Add new).");
        var hit = desList().filter(function(d) {
            return low(d) === low(des);
        })[0];
        if (hit) des = hit;
        if (ls === NEW_LOC && !loc) return showErr("Type the new location.");
        var lhit = locList().filter(function(l) {
            return low(l) === low(loc);
        })[0];
        if (lhit) loc = lhit;
        if (qs === NEW_Q && !qual) return showErr("Type the qualification.");
        var qhit = qList().filter(function(q) {
            return low(q) === low(qual);
        })[0];
        if (qhit) qual = qhit;
        if (!(n > 0)) return showErr("Enter the number of openings.");
        if (!jd) return showErr("Add the job description / key skills — needed for the ad.");
        if (mn && mx && +mx < +mn) return showErr('CTC "up to" is lower than "from".');
        var gp = v("jo-gp");
        if (JO_GP.indexOf(gp) < 0) gp = GP_ANY;
        var f = {
            Category: cat,
            Designation: des,
            Openings: String(n),
            Location: loc || "",
            Experience: v("jo-exp"),
            Qualification: qual || "",
            Languages: F.lang.join(", "),
            "Gender Pref": gp,
            "Age Category": age,
            "Marital Status": mar,
            "CTC Min": mn,
            "CTC Max": mx,
            "Key Skills / JD": jd,
            Priority: v("jo-pr") || "Normal",
            Platforms: F.pl.join(", "),
            "Target Date": txtDate(v("jo-tgt")),
            "Notes for HR": v("jo-nt"),
            "Updated On": t,
            "Updated By": USER.name
        };
        if (o) {
            var ns = v("jo-st") || "Open", was = isShut(o), now = ns === "Filled" || ns === "Closed";
            f.Status = ns;
            if (now && !was) {
                f["Closed On"] = t;
                f["Closed By"] = USER.name;
                f["Days to Close"] = ns === "Filled" ? String(daysBetween(o["Posted On"], t)) : "";
            } else if (now && was && ns !== stOf(o)) {
                f["Days to Close"] = ns === "Filled" ? String(daysBetween(o["Posted On"], o["Closed On"] || t)) : "";
            } else if (!now && was) {
                f["Closed On"] = "";
                f["Closed By"] = "";
                f["Days to Close"] = "";
            }
        }
        var back = FROM_STEP ? function() {
            FROM_STEP = false;
            openModal(step1(), true);
        } : null;
        var addDN = !hit && dnRows().length > 0 && !dnRow(des), dnU = uuid();
        var obj = o ? null : Object.assign({
            UUID: uuid(),
            "Opening ID": nextId(),
            "Posted On": t,
            "Posted By": USER.name,
            Status: "Open",
            "Closed On": "",
            "Closed By": "",
            "Days to Close": "",
            "Joined Candidates": ""
        }, f);
        if (o) Object.assign(o, f); else DB[JO_TAB] = rows().concat([ obj ]);
        if (addDN) {
            DB[DN_TAB].push({
                UUID: dnU,
                Name: des,
                Status: "Active"
            });
            syncPositions();
        }
        closeModal();
        render();
        if (back) back();
        if (PREVIEW) {
            toast("Preview only — not saved");
            return;
        }
        toast(o ? "✅ Opening updated" : "📌 Opening posted " + dShow(t));
        var jid = o ? o["Opening ID"] : obj["Opening ID"];
        joSave(jid + " · " + des, async function() {
            if (addDN) await api("append", {
                tab: DN_TAB,
                rows: [ [ dnU, des, "Active", t, USER.name ] ]
            });
            if (!JO_HDR || !JO_HDR.length) {
                await api("addTab", {
                    tab: JO_TAB,
                    headers: JO_H
                });
                await loadHdr();
            }
            await ensureCols();
            if (o) {
                await setByUUID(JO_TAB, id, f);
                logIt("Job opening updated", jid + " · " + cat + " · " + des + " × " + n + " · " + f.Status + (f["Closed On"] ? " · closed " + dShow(f["Closed On"]) : "")).catch(function() {});
            } else {
                await appendObj(JO_TAB, obj);
                logIt("Job opening posted", jid + " · " + cat + " · " + des + " × " + n + " · " + f.Priority + (gp !== GP_ANY ? " · " + gp + " pref" : "") + (age ? " · age " + age + (mar && mar !== DM ? " " + mar : "") : "") + (ctcR(obj) ? " · " + ctcR(obj) : "")).catch(function() {});
            }
        });
    };
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof rDash !== "function" || typeof buildNav !== "function" || typeof render !== "function") return;
        H[JO_TAB] = JO_H;
        if (typeof POSITIONS !== "undefined") STD_POS = POSITIONS.slice();
        window.addEventListener("beforeunload", function(e) {
            if (JO_PENDING || DN_PENDING) {
                e.preventDefault();
                e.returnValue = "";
            }
        });
        var _load = loadAll;
        window.loadAll = async function() {
            if (PREVIEW) return _load.apply(this, arguments);
            await Promise.all([ _load.apply(this, arguments), loadJO() ]);
        };
        var _nav = buildNav;
        window.buildNav = function() {
            _nav.apply(this, arguments);
            var d = document.querySelector('#nav [data-v="dashboard"]');
            if (!d) return;
            var n = openRows().length;
            d.insertAdjacentHTML("afterend", '<div class="nav-item" data-v="openings">📌 Job Openings <span class="cnt' + (n ? " hot" : "") + '">' + n + "</span></div>");
            var el = document.querySelector('#nav [data-v="openings"]');
            if (el) el.addEventListener("click", function() {
                nav("openings", null);
            });
        };
        var _render = render;
        window.render = function() {
            if (VIEW !== "openings") return _render.apply(this, arguments);
            buildNav();
            document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                el.classList.toggle("on", el.dataset.v === "openings");
            });
            rOpenings();
        };
        var _dash = rDash;
        window.rDash = function() {
            _dash.apply(this, arguments);
            var q = document.querySelector("#content .qgrid");
            if (q) q.insertAdjacentHTML("afterend", joCard());
        };
        if (typeof window.adOpen === "function") {
            var _adOpen = window.adOpen;
            window.adOpen = function(force) {
                if (!force && !PREVIEW && USER && USER.level !== "Admin" && !acked()) {
                    openModal(step1(), true);
                    return;
                }
                return _adOpen.apply(this, arguments);
            };
        }
        var _seed = seedPreview;
        window.seedPreview = function() {
            _seed.apply(this, arguments);
            var t = nowS() + " IST", ago = function(d) {
                return fmtD(new Date(Date.now() - d * 864e5)) + " IST";
            };
            DB[DN_TAB] = [];
            DB[JO_TAB] = [ {
                UUID: "jo-1",
                "Opening ID": "JO-001",
                "Posted On": ago(12),
                "Posted By": "Admin",
                Category: "Mutual Funds",
                Designation: "Relationship Manager",
                Openings: "2",
                Location: DEF_LOC,
                Experience: "1–3 yrs",
                Qualification: "Graduate",
                Languages: "Good English, Hindi",
                "Gender Pref": GP_ANY,
                "Age Category": "25-30",
                "Marital Status": DM,
                "CTC Min": "25000",
                "CTC Max": "35000",
                "Key Skills / JD": "• Manage HNI client relationships & SIP reviews\n• Convert leads over calls / Zoom\n• Strong communication (Hindi & English)",
                Priority: "Urgent",
                Platforms: "Naukri, LinkedIn",
                "Target Date": "31 Oct 2026",
                Status: "Open",
                "Notes for HR": "Boost Naukri if no response in 3 days",
                "Updated On": t,
                "Updated By": "Admin",
                "Closed On": "",
                "Closed By": "",
                "Days to Close": "",
                "Joined Candidates": ""
            }, {
                UUID: "jo-2",
                "Opening ID": "JO-002",
                "Posted On": ago(5),
                "Posted By": "Admin",
                Category: "Equity",
                Designation: "Equity Advisory",
                Openings: "1",
                Location: "Branch office",
                Experience: "2+ yrs",
                Qualification: "Post Graduate",
                Languages: "Basic English, Hindi, Punjabi",
                "Gender Pref": "Female",
                "Age Category": "",
                "Marital Status": "",
                "CTC Min": "30000",
                "CTC Max": "45000",
                "Key Skills / JD": "• Equity research & client advisory\n• Market updates for clients",
                Priority: "High",
                Platforms: "LinkedIn, Instagram",
                "Target Date": "15 Nov 2026",
                Status: "Open",
                "Notes for HR": "",
                "Updated On": t,
                "Updated By": "Admin",
                "Closed On": "",
                "Closed By": "",
                "Days to Close": "",
                "Joined Candidates": ""
            }, {
                UUID: "jo-3",
                "Opening ID": "JO-000",
                "Posted On": ago(40),
                "Posted By": "Admin",
                Category: "MDO",
                Designation: "Tele-caller",
                Openings: "1",
                Location: DEF_LOC,
                Experience: "Freshers OK",
                Qualification: Q_ANY,
                Languages: "Hindi",
                "Gender Pref": GP_ANY,
                "Age Category": "20-25",
                "Marital Status": "Unmarried",
                "CTC Min": "12000",
                "CTC Max": "15000",
                "Key Skills / JD": "• Calling leads",
                Priority: "Normal",
                Platforms: "Apna",
                "Target Date": ago(20).slice(0, 10),
                Status: "Filled",
                "Notes for HR": "",
                "Updated On": ago(17),
                "Updated By": "Recruiter B",
                "Closed On": ago(17),
                "Closed By": "Recruiter B",
                "Days to Close": "23",
                "Joined Candidates": "RC-0006 · Farah Mock"
            } ];
        };
    });
})();
