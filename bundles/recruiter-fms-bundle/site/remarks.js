(function() {
    var RM_ONLY = true, RM_ST = "", RM_REC = "";
    function tsOf(r) {
        var d = parseD(r.Timestamp);
        return d ? d.getTime() : 0;
    }
    function merged(c) {
        var l = remarksOf(c).slice().sort(function(a, b) {
            return tsOf(b) - tsOf(a);
        });
        return typeof window.rmCollapse === "function" ? window.rmCollapse(l) : l;
    }
    function lastTs(list) {
        return list.length ? tsOf(list[0]) : 0;
    }
    function rows() {
        return myC().map(function(c) {
            var m = merged(c);
            return {
                c: c,
                m: m,
                t: lastTs(m)
            };
        }).sort(function(a, b) {
            if (!!b.m.length !== !!a.m.length) return b.m.length ? 1 : -1;
            return b.t - a.t;
        });
    }
    function stOf(c) {
        return c.Status !== "Routed" ? "Not routed" : c.Stage || "New";
    }
    function line(r) {
        return '<div class="rmline"><span class="mono rmts">' + esc(r.Timestamp || "") + "</span> <b>" + esc(r.By || "") + "</b>" + (r.Stage ? ' <span class="sub2">[' + esc(r.Stage) + "]</span>" : "") + " — " + esc(r.Remarks || "") + (r["Next Follow-up"] ? ' <span class="sub2">→ next ' + esc(r["Next Follow-up"]) + "</span>" : "") + "</div>";
    }
    function apply() {
        var q = String(($("#rm-q") || {}).value || "").toLowerCase(), n = 0;
        document.querySelectorAll("#content tr[data-rm]").forEach(function(tr) {
            var ok = (!q || tr.dataset.s.indexOf(q) >= 0) && (!RM_ST || tr.dataset.st === RM_ST) && (!RM_REC || tr.dataset.rc === RM_REC) && (!RM_ONLY || tr.dataset.n !== "0");
            tr.style.display = ok ? "" : "none";
            if (ok) n++;
        });
        var e = $("#rm-shown");
        if (e) e.textContent = "showing " + n;
    }
    window.rmSet = function(k, val) {
        if (k === "st") RM_ST = val; else if (k === "rc") RM_REC = val; else if (k === "only") RM_ONLY = !!val;
        apply();
    };
    window.rmApply = apply;
    window.rmCSV = function() {
        function q(x) {
            return '"' + String(x == null ? "" : x).replace(/"/g, '""') + '"';
        }
        var out = [ [ "Candidate ID", "Candidate Name", "Position", "Source", "Recruiter", "Stage", "Call Status", "Created On", "Remarks Count", "Last Remark On", "All Remarks (newest first)" ].map(q).join(",") ];
        rows().forEach(function(x) {
            var c = x.c;
            if (RM_ONLY && !x.m.length) return;
            if (RM_ST && stOf(c) !== RM_ST) return;
            if (RM_REC && c.Recruiter !== RM_REC) return;
            out.push([ c["Candidate ID"], c["Candidate Name"], c.Position, c.Source, c.Recruiter, stOf(c), curStatus(c), c["Created On"], x.m.length, x.m.length ? x.m[0].Timestamp : "", x.m.map(function(r) {
                return (r.Timestamp || "") + " · " + (r.By || "") + (r.Stage ? " [" + r.Stage + "]" : "") + " — " + (r.Remarks || "");
            }).join("\n") ].map(q).join(","));
        });
        var blob = new Blob([ "\ufeff" + out.join("\r\n") ], {
            type: "text/csv;charset=utf-8"
        }), a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "Recruiter FMS - All Remarks " + nowS().replace(/[\/: ]/g, "-") + ".csv";
        document.body.appendChild(a);
        a.click();
        setTimeout(function() {
            URL.revokeObjectURL(a.href);
            a.remove();
        }, 500);
        if (!PREVIEW) logIt("All remarks exported (CSV)", out.length - 1 + " candidates").catch(function() {});
    };
    function rRemarks() {
        setTitle("All Remarks");
        var list = rows(), total = 0;
        list.forEach(function(x) {
            total += x.m.length;
        });
        var withR = list.filter(function(x) {
            return x.m.length;
        }).length;
        var stages = [];
        list.forEach(function(x) {
            var s = stOf(x.c);
            if (stages.indexOf(s) < 0) stages.push(s);
        });
        var h = '<div class="searchbar"><input id="rm-q" placeholder="Search name / ID / position / remark text…" oninput="rmApply()">' + "<select onchange=\"rmSet('st',this.value)\">" + sel(stages, RM_ST, "All stages") + "</select>" + "<select onchange=\"rmSet('rc',this.value)\">" + sel(recNames(), RM_REC, "All recruiters") + "</select>" + '<label class="chk"><input type="checkbox"' + (RM_ONLY ? " checked" : "") + " onchange=\"rmSet('only',this.checked)\"> Only with remarks</label>" + '<button class="btn sm ghost" onclick="rmCSV()">⬇ Download CSV</button></div>' + '<div class="card"><h2><span>All merged remarks — ' + withR + " candidates · " + total + ' remarks <span class="mono" id="rm-shown" style="text-transform:none;letter-spacing:0;color:var(--slate)"></span></span><span class="sub2" style="text-transform:none;letter-spacing:0">newest first</span></h2>' + '<div class="hscroll"><table style="min-width:1100px"><tr><th>S.No</th><th>Candidate</th><th>Stage / status</th><th>Recruiter</th><th>#</th><th>All remarks (merged)</th></tr>' + (list.length ? list.map(function(x, ix) {
            var c = x.c, cs = curStatus(c);
            var s = esc([ c["Candidate ID"], c["Candidate Name"], c.Position, c.City, c.Recruiter, c.Source, stOf(c), c.Notes ].concat(x.m.map(function(r) {
                return r.Remarks + " " + r.By;
            })).join(" ").toLowerCase());
            return '<tr data-rm="1" data-s="' + s + '" data-st="' + esc(stOf(c)) + '" data-rc="' + esc(c.Recruiter || "") + '" data-n="' + x.m.length + '">' + '<td class="mono">' + String(ix + 1).padStart(2, "0") + "</td>" + '<td style="min-width:170px">' + nameLink(c) + '<div class="sub2">' + esc(c["Candidate ID"]) + " · " + esc(c.Position || "") + '</div><div class="sub2">' + esc(c.Source || "") + (c.City ? " · " + esc(c.City) : "") + "</div>" + '<div style="margin-top:4px"><button class="btn sm ghost" style="font-size:10.5px;padding:2px 8px" onclick="mHist(' + jq(c.UUID) + ')">🗂 History</button></div></td>' + "<td>" + stageChip(c.Stage) + (cs ? '<div style="margin-top:3px">' + outChip(cs) + "</div>" : "") + "</td>" + "<td>" + esc(c.Recruiter || "—") + '</td><td class="mono">' + x.m.length + "</td>" + "<td>" + (c.Notes ? '<div class="rmline" style="background:#FFFBF1">📝 <b>Notes:</b> ' + esc(c.Notes) + "</div>" : "") + (x.m.length ? '<div class="rmbox">' + x.m.map(line).join("") + "</div>" : '<span class="sub2">No remarks yet</span>') + "</td></tr>";
        }).join("") : '<tr><td colspan="6" class="empty">No candidates yet.</td></tr>') + "</table></div></div>";
        $("#content").innerHTML = h;
        apply();
    }
    function freshOnTop() {
        var trs = [].slice.call(document.querySelectorAll("#content tr[data-u]"));
        if (!trs.length) return;
        var parent = trs[0].parentNode;
        var tbl = parent.closest ? parent.closest("table") : null;
        if (tbl) {
            [].slice.call(tbl.querySelectorAll("th")).forEach(function(th) {
                if (th.textContent.trim() === "Timestamp") th.textContent = "Applied On";
            });
        }
        function ts(tr) {
            var c = cand(tr.dataset.u), d = c ? parseD(c["Created On"]) : null;
            return d ? d.getTime() : 0;
        }
        trs.sort(function(a, b) {
            return ts(b) - ts(a);
        });
        var now = Date.now();
        trs.forEach(function(tr, ix) {
            parent.appendChild(tr);
            var c = cand(tr.dataset.u);
            if (!c) return;
            var td = tr.querySelectorAll("td");
            if (td[0]) td[0].textContent = String(ix + 1).padStart(2, "0");
            var t = ts(tr);
            if (td[1] && t && !td[1].querySelector(".appago")) {
                var dd = Math.floor((now - t) / 864e5);
                td[1].insertAdjacentHTML("beforeend", '<div class="sub2 appago">' + (dd <= 0 ? "today" : dd === 1 ? "1 day ago" : dd + " days ago") + "</div>");
            }
            var h = waitHrs(c), nm = tr.querySelector(".nm");
            if (nm && h >= 0 && h < 24 && !tr.querySelector(".newbadge")) nm.insertAdjacentHTML("afterend", '<span class="newbadge">NEW</span>');
            if (td[2] && c["Resume Link"] && !td[2].querySelector(".cvlink")) {
                td[2].insertAdjacentHTML("beforeend", '<div style="margin-top:3px"><a class="cvlink btn sm ghost" style="font-size:10.5px;padding:2px 8px;text-decoration:none" href="' + esc(c["Resume Link"]) + '" target="_blank" rel="noopener">📄 Resume</a></div>');
            }
        });
    }
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof buildNav !== "function" || typeof render !== "function" || typeof remarksOf !== "function") return;
        var css = document.createElement("style");
        css.textContent = ".rmbox{max-height:230px;overflow:auto;border:1px solid #F0EEE7;background:#FBFAF7}" + ".rmline{font-size:12.5px;padding:5px 8px;border-bottom:1px dashed #E3E0D8;line-height:1.4}.rmline:last-child{border-bottom:0}" + ".rmts{font-size:11px;color:var(--slate);white-space:nowrap}";
        document.head.appendChild(css);
        if (typeof rAll === "function" && typeof waitHrs === "function") {
            var _all = rAll;
            window.rAll = function() {
                _all.apply(this, arguments);
                try {
                    freshOnTop();
                    applyAllFlt();
                } catch (e) {}
            };
        }
        var CAND_AT = 0, CAND_P = null, UP_PENDING = 0, TOUCH = null;
        function readCands() {
            if (CAND_P) return CAND_P;
            CAND_P = api("read", {
                tab: "Candidates"
            }).then(function(vals) {
                DB["Candidates"] = toObjs(vals);
                CAND_AT = Date.now();
            });
            CAND_P.then(function() {
                CAND_P = null;
            }, function() {
                CAND_P = null;
            });
            return CAND_P;
        }
        function typing() {
            var a = document.activeElement;
            return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
        }
        function idleRender() {
            if (!$("#veil").classList.contains("open") && !typing()) render();
        }
        window.addEventListener("beforeunload", function(e) {
            if (UP_PENDING) {
                e.preventDefault();
                e.returnValue = "";
            }
        });
        if (typeof api === "function") {
            var _api = api;
            window.api = function(op, params) {
                var p = params || {};
                if (TOUCH) {
                    if (/^(append|set|del)$/.test(op) && p.tab) TOUCH[p.tab] = 1;
                    if (op === "del") TOUCH["Recycle Bin"] = 1;
                    if (op === "addTab") TOUCH["*"] = 1;
                    if (op === "batch") (p.ops || []).forEach(function(o) {
                        if (o && o.tab) TOUCH[o.tab] = 1;
                    });
                }
                if (op === "append" && p.tab === "Activity Log" && H["Activity Log"]) {
                    (p.rows || []).forEach(function(r) {
                        var o = {
                            _row: 0
                        };
                        H["Activity Log"].forEach(function(h, j) {
                            o[h] = r[j] == null ? "" : String(r[j]);
                        });
                        (DB["Activity Log"] = DB["Activity Log"] || []).push(o);
                    });
                }
                return _api.apply(this, arguments);
            };
        }
        async function reloadTouched(t) {
            var tabs = Object.keys(t).filter(function(x) {
                return x !== "Activity Log";
            });
            if (!tabs.length) return;
            if (t["*"] || tabs.some(function(x) {
                return TAB_LIST.indexOf(x) < 0;
            })) return loadAll();
            var res = await api("readMany", {
                tabs: tabs
            });
            (res || []).forEach(function(x) {
                DB[x.tab] = toObjs(x.values);
            });
            if (t["Candidates"]) CAND_AT = Date.now();
        }
        if (typeof run === "function") {
            window.run = async function(btn, fn, okMsg, after) {
                if (!guard()) {
                    render();
                    return;
                }
                if (btn) btn.disabled = true;
                var mine = {}, prev = TOUCH;
                TOUCH = mine;
                try {
                    await fn();
                    TOUCH = prev;
                    await reloadTouched(mine);
                    if (okMsg) toast(okMsg);
                    closeModal();
                    render();
                    if (after) after();
                } catch (e) {
                    TOUCH = prev;
                    toast("⚠ " + e.message);
                    var er = $("#m-err");
                    if (er) {
                        er.textContent = e.message;
                        er.style.display = "block";
                    }
                } finally {
                    if (btn) btn.disabled = false;
                }
            };
        }
        if (typeof mNewCand === "function") {
            var _mNew = mNewCand;
            window.mNewCand = function() {
                var r = _mNew.apply(this, arguments);
                if (!PREVIEW && USER) readCands().catch(function() {});
                return r;
            };
        }
        function bgResume(obj, file) {
            UP_PENDING++;
            uploadFile(file, obj["Candidate ID"] + " - " + obj["Candidate Name"]).then(function(url) {
                return setByUUID("Candidates", obj.UUID, {
                    "Resume Link": url
                }).then(function() {
                    var c = cand(obj.UUID);
                    if (c) c["Resume Link"] = url;
                    toast("📄 Resume attached — " + obj["Candidate ID"]);
                    idleRender();
                });
            }).catch(function(e) {
                toast("⚠ Resume upload failed for " + obj["Candidate ID"] + " — " + e.message + " · paste the Drive link via ✎ Edit");
            }).then(function() {
                UP_PENDING--;
            });
        }
        if (typeof doNewCand === "function") {
            var _newCand = doNewCand;
            window.doNewCand = async function(b) {
                if (PREVIEW) return _newCand.apply(this, arguments);
                if (b && b.dataset.busy) return;
                var name = v("n-name"), ph = digits(v("n-phone"));
                if (!name) return showErr("Candidate name is required.");
                if (ph.length !== 10) return showErr("Enter a valid 10-digit phone number.");
                if (!v("n-pos") || !v("n-src")) return showErr("Position and Source are required (pick from list or type).");
                var cvf = $("#n-cvf"), file = cvf && cvf.files && cvf.files[0];
                if (file && file.size > 5 * 1024 * 1024) return showErr("Resume file too large — max 5 MB.");
                var lbl = b ? b.textContent : "";
                if (b) {
                    b.dataset.busy = "1";
                    b.disabled = true;
                    b.textContent = "Saving…";
                }
                try {
                    if (CAND_P || Date.now() - CAND_AT > 45e3) {
                        try {
                            await readCands();
                        } catch (e) {}
                    }
                    var dup = C().filter(function(c) {
                        return digits(c.Phone) === ph;
                    })[0];
                    if (dup && !(b && b.dataset.force)) {
                        if (b) b.dataset.force = "1";
                        return showErr("⚠ This phone already exists: " + dup["Candidate ID"] + " · " + dup["Candidate Name"] + " (" + (dup.Stage || "New") + "). Click Save again to add anyway.");
                    }
                    var rt = resolveRoute(v("n-route")), t = nowS();
                    var obj = {
                        UUID: uuid(),
                        "Candidate ID": nextCandId(),
                        "Created On": t,
                        "Candidate Name": name,
                        Phone: ph,
                        Email: v("n-email"),
                        City: v("n-city"),
                        Position: v("n-pos"),
                        Source: v("n-src"),
                        Reference: v("n-ref"),
                        "Experience (Yrs)": "",
                        "Current CTC": "",
                        "Expected CTC": "",
                        "Notice Period": "",
                        "Resume Link": v("n-cv"),
                        Status: rt ? "Routed" : "Unrouted",
                        Lane: rt ? rt.lane : "",
                        Recruiter: rt ? rt.rec : "",
                        "Routed On": rt ? t : "",
                        Stage: "New",
                        "Next Follow-up": rt ? addH(2) : "",
                        "Next Type": rt ? "Call" : "",
                        "Last Remarks": "",
                        "Updated On": t,
                        "Entered By": USER.name
                    };
                    await appendObj("Candidates", obj);
                    (DB["Candidates"] = DB["Candidates"] || []).push(Object.assign({
                        _row: 0
                    }, obj));
                    logIt("New candidate", obj["Candidate ID"] + " · " + name + " · " + obj.Position + (rt ? " → FMS " + rt.lane + " / " + (rt.rec || "unassigned") : " (not routed)") + (file ? " · resume uploading" : "")).catch(function() {});
                    closeModal();
                    render();
                    toast("✅ " + obj["Candidate ID"] + " saved" + (rt ? " → FMS " + rt.lane + (rt.rec ? " · " + rt.rec : "") : "") + (file ? " · 📄 resume uploading…" : ""));
                    if (file) bgResume(obj, file);
                } catch (e) {
                    showErr(e.message);
                    toast("⚠ " + e.message);
                } finally {
                    if (b) {
                        delete b.dataset.busy;
                        b.disabled = false;
                        b.textContent = lbl || "Save candidate";
                    }
                }
            };
        }
        var _nav = buildNav;
        window.buildNav = function() {
            _nav.apply(this, arguments);
            var a = document.querySelector('#nav [data-v="all"]');
            if (!a || document.querySelector('#nav [data-v="remarks"]')) return;
            a.insertAdjacentHTML("afterend", '<div class="nav-item" data-v="remarks">🗒 All Remarks</div>');
            var el = document.querySelector('#nav [data-v="remarks"]');
            if (el) el.addEventListener("click", function() {
                nav("remarks", null);
            });
        };
        var _render = render;
        window.render = function() {
            if (VIEW !== "remarks") return _render.apply(this, arguments);
            buildNav();
            document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                el.classList.toggle("on", el.dataset.v === "remarks");
            });
            rRemarks();
        };
    });
})();

document.write('<script src="followups.js"><\/script>');

document.write('<script src="navclean.js"><\/script>');
