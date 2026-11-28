window.RF_CFG = {
    url: "/api",
    token: "session"
};

(function() {
    var AD_TAB = "Ad Postings", HIRE = "★ Hiring for", MARK = "Daily job-ad check";
    var AD_H = [ "Batch", "Platform", "Stamp", "Day", "Saved On", "By", "Posted", "Designations", "Details", "Ad Type" ];
    var BASE = [ "LinkedIn", "Naukri", "Apna", "Indeed", "Foundit (Monster)", "WorkIndia", "Internshala", "Consultancy" ];
    var MORE = [ "Shine", "Hirect", "Job Hai", "Glassdoor", "Cutshort", "Instagram", "Facebook", "WhatsApp Groups", "Telegram", "Company Website", "Employee Referral", "Newspaper", "College / Campus" ];
    var S = null, READY = false, HAS_TYPE = false, LOCK = false;
    function uniq(a) {
        var o = [];
        a.forEach(function(x) {
            x = String(x == null ? "" : x).trim();
            if (x && o.indexOf(x) < 0) o.push(x);
        });
        return o;
    }
    function split(s) {
        return uniq(String(s || "").split(","));
    }
    function today() {
        return dayKey(new Date);
    }
    function adRows() {
        return DB[AD_TAB] || [];
    }
    function openD() {
        try {
            return window.RF_OPEN_DESIGS ? window.RF_OPEN_DESIGS() : [];
        } catch (e) {
            return [];
        }
    }
    function batches() {
        var m = {};
        adRows().forEach(function(r) {
            var b = r.Batch;
            if (!b) return;
            (m[b] = m[b] || {
                id: b,
                stamp: +r.Stamp || 0,
                day: String(r.Day),
                at: r["Saved On"],
                by: r.By,
                items: []
            }).items.push(r);
        });
        return Object.keys(m).map(function(k) {
            return m[k];
        }).sort(function(a, b) {
            return b.stamp - a.stamp;
        });
    }
    function latest() {
        return batches()[0] || null;
    }
    function hireOf(L) {
        var h = L && L.items.filter(function(r) {
            return r.Platform === HIRE;
        })[0];
        return h ? split(h.Designations) : [];
    }
    function platsOf(L) {
        return L ? L.items.filter(function(r) {
            return r.Platform !== HIRE;
        }) : [];
    }
    function pool() {
        var all = POSITIONS.filter(function(p) {
            return p !== "Other";
        }).concat(usedIn(C(), "Position")).concat(openD());
        batches().slice(0, 30).forEach(function(b) {
            all = all.concat(hireOf(b));
        });
        return uniq(all.concat(S ? S.hire : []));
    }
    function isUrl(s) {
        return /^https?:\/\/\S+$/i.test(String(s || "").trim());
    }
    function dayLbl(k) {
        return k.slice(6, 8) + "/" + k.slice(4, 6);
    }
    function normType(t) {
        t = String(t || "").trim().toLowerCase();
        return t === "paid" ? "Paid" : t === "free" ? "Free" : "";
    }
    function typeChip(t) {
        t = normType(t);
        if (t === "Paid") return '<span class="chip" style="margin-left:6px;background:#FFF1D0;border-color:#E8B73A;color:#8A5A00">💰 Paid</span>';
        if (t === "Free") return '<span class="chip ok" style="margin-left:6px">🆓 Free</span>';
        return '<span class="chip" style="margin-left:6px;opacity:.6">Paid/Free ?</span>';
    }
    function veilOpen() {
        var vl = $("#veil");
        return !!(vl && vl.classList.contains("open"));
    }
    async function loadAds() {
        try {
            var raw = await api("read", {
                tab: AD_TAB
            });
            HAS_TYPE = !!(raw && raw[0] && raw[0].map(function(x) {
                return String(x).trim();
            }).indexOf("Ad Type") >= 0);
            DB[AD_TAB] = toObjs(raw);
        } catch (e) {
            DB[AD_TAB] = DB[AD_TAB] || [];
        }
    }
    function need() {
        if (!READY || PREVIEW || !USER || USER.level === "Admin") return false;
        return !batches().some(function(b) {
            return b.day === today() && b.by === USER.name;
        });
    }
    function init(force) {
        var L = latest(), map = {};
        platsOf(L).forEach(function(r) {
            map[r.Platform] = {
                on: r.Posted === "Yes",
                des: split(r.Designations),
                det: r.Details || "",
                type: normType(r["Ad Type"])
            };
        });
        S = {
            force: !!force && !LOCK,
            last: L,
            hire: uniq(hireOf(L).concat(openD())),
            rows: uniq(BASE.concat(Object.keys(map))).map(function(p) {
                var x = map[p];
                return {
                    p: p,
                    on: !!(x && x.on),
                    des: x ? x.des.slice() : [],
                    det: x ? x.det : "",
                    type: x ? x.type : ""
                };
            })
        };
    }
    function chip(lbl, on, click) {
        return '<button type="button" class="adchip' + (on ? " on" : "") + '" onclick="' + click + '">' + (on ? "✓ " : "") + esc(lbl) + "</button>";
    }
    function html() {
        var L = S.last, d = istParts(new Date), have = S.rows.map(function(r) {
            return r.p;
        }), od = openD();
        return "<h3>📢 " + MARK + " · " + d.day + "/" + d.month + "/" + d.year + "</h3>" + (LOCK ? '<div class="adlock">🔒 Required every morning — Recruiter FMS stays locked until you submit today\'s job-ad details.</div>' : "") + '<div class="sub">' + (L ? "Pre-filled from last save — " + esc(L.at) + " by " + esc(L.by) + ". Verify each platform and change what is different today." : "First entry — tick where ads are live, Paid or Free, and for which designations.") + "</div>" + "<label>① Designations we are hiring for *</label>" + (od.length ? '<div class="sub2" style="margin-bottom:4px">📌 Open Job Openings (auto-ticked): <b>' + esc(od.join(", ")) + "</b> — make sure each is posted somewhere below.</div>" : "") + '<div class="adchips">' + pool().map(function(x) {
            return chip(x, S.hire.indexOf(x) >= 0, "adHire(" + jq(x) + ")");
        }).join("") + "</div>" + '<div class="adadd"><input id="ad-nd" placeholder="Another designation — type &amp; Add" onkeydown="if(event.key===\'Enter\'){adAddDes();}"><button class="btn sm" onclick="adAddDes()">+ Add</button></div>' + '<label>② Where are our ads posted? — Paid or Free? *</label><div class="hscroll"><table class="adtbl" style="min-width:820px"><tr><th style="width:54px">Live</th><th>Platform</th><th style="width:170px">Paid / Free</th><th>Designations posted here</th><th style="width:220px">Ad link / details</th></tr>' + S.rows.map(function(r, i) {
            var des = !r.on ? '<span class="sub2">Not posted</span>' : S.hire.length ? '<div class="adchips">' + S.hire.map(function(x) {
                return chip(x, r.des.indexOf(x) >= 0, "adRowDes(" + i + "," + jq(x) + ")");
            }).join("") + "</div>" : '<span class="sub2">Pick designations in ① first</span>';
            var typ = !r.on ? '<span class="sub2">—</span>' : '<div class="adchips" style="flex-wrap:nowrap;margin-top:0">' + chip("💰 Paid", r.type === "Paid", "adType(" + i + ",'Paid')") + chip("🆓 Free", r.type === "Free", "adType(" + i + ",'Free')") + "</div>";
            return '<tr class="' + (r.on ? "" : "off") + '"><td><input type="checkbox"' + (r.on ? " checked" : "") + ' onchange="adTog(' + i + ',this.checked)"></td><td><b>' + esc(r.p) + "</b></td><td>" + typ + "</td><td>" + des + "</td>" + '<td><input value="' + esc(r.det) + '" placeholder="' + (r.p === "Consultancy" ? "Consultancy name(s) *" : "Ad link (optional)") + '" oninput="adDet(' + i + ',this.value)" style="font-size:12.5px;padding:5px 8px"></td></tr>';
        }).join("") + "</table></div>" + '<div class="adadd"><input id="ad-np" list="ad-pl" placeholder="Any other platform — pick or type (Shine, WhatsApp groups…)" onkeydown="if(event.key===\'Enter\'){adAddPlat();}">' + '<datalist id="ad-pl">' + MORE.filter(function(p) {
            return have.indexOf(p) < 0;
        }).map(function(p) {
            return '<option value="' + esc(p) + '">';
        }).join("") + "</datalist>" + '<button class="btn sm" onclick="adAddPlat()">+ Add platform</button></div>' + '<div class="actions">' + (S.force ? '<button class="btn ghost" onclick="closeModal()">Cancel</button>' : "") + '<button class="btn gold" onclick="adSave(this)">✓ Save — ads confirmed' + (LOCK ? " &amp; unlock" : "") + "</button></div>";
    }
    function redraw() {
        var m = $("#modal"), st = m ? m.scrollTop : 0;
        openModal(html(), true);
        m = $("#modal");
        if (m) m.scrollTop = st;
    }
    window.adOpen = function(force) {
        if (!force && need()) LOCK = true;
        init(force);
        openModal(html(), true);
    };
    window.adHire = function(x) {
        var i = S.hire.indexOf(x);
        if (i >= 0) {
            S.hire.splice(i, 1);
            S.rows.forEach(function(r) {
                var j = r.des.indexOf(x);
                if (j >= 0) r.des.splice(j, 1);
            });
        } else {
            S.hire.push(x);
            S.rows.forEach(function(r) {
                if (r.on && r.des.indexOf(x) < 0) r.des.push(x);
            });
        }
        redraw();
    };
    window.adAddDes = function() {
        var x = v("ad-nd");
        if (!x) return;
        var hit = pool().filter(function(p) {
            return p.toLowerCase() === x.toLowerCase();
        })[0] || x;
        if (S.hire.indexOf(hit) < 0) adHire(hit); else redraw();
    };
    window.adTog = function(i, on) {
        var r = S.rows[i];
        r.on = on;
        if (on && !r.des.length) r.des = S.hire.slice();
        redraw();
    };
    window.adType = function(i, t) {
        var r = S.rows[i];
        r.type = r.type === t ? "" : t;
        redraw();
    };
    window.adRowDes = function(i, x) {
        var d = S.rows[i].des, j = d.indexOf(x);
        if (j >= 0) d.splice(j, 1); else d.push(x);
        redraw();
    };
    window.adDet = function(i, val) {
        S.rows[i].det = val;
    };
    window.adAddPlat = function() {
        var p = v("ad-np");
        if (!p) return;
        var ex = S.rows.filter(function(r) {
            return r.p.toLowerCase() === p.toLowerCase();
        })[0];
        if (ex) {
            ex.on = true;
            if (!ex.des.length) ex.des = S.hire.slice();
        } else S.rows.push({
            p: p,
            on: true,
            des: S.hire.slice(),
            det: "",
            type: ""
        });
        redraw();
    };
    window.adSave = function(b) {
        var on = S.rows.filter(function(r) {
            return r.on;
        });
        if (!S.hire.length) return showErr("① Pick at least one designation we are hiring for.");
        for (var k = 0; k < on.length; k++) {
            if (!on[k].type) return showErr(on[k].p + ": mark the ad as 💰 Paid or 🆓 Free.");
            if (!on[k].des.length) return showErr(on[k].p + ": pick the designations posted there (or untick it).");
            if (on[k].p === "Consultancy" && !String(on[k].det || "").trim()) return showErr("Consultancy: enter the consultancy name(s).");
        }
        if (!on.length && !confirm('No platform ticked — save as "no ads live today"?')) return;
        var miss = openD().filter(function(x) {
            return !on.some(function(r) {
                return r.des.indexOf(x) >= 0;
            });
        });
        if (miss.length && !confirm("📌 These open Job Openings are NOT posted on any platform:\n\n" + miss.join("\n") + "\n\nSave anyway?")) return;
        var t = nowS() + " IST", st = String(Date.now()), bid = uuid().slice(0, 8), d = today(), who = USER.name;
        var out = [ [ bid, HIRE, st, d, t, who, "—", S.hire.join(", "), "", "" ] ].concat(S.rows.map(function(r) {
            return [ bid, r.p, st, d, t, who, r.on ? "Yes" : "No", r.on ? r.des.filter(function(x) {
                return S.hire.indexOf(x) >= 0;
            }).join(", ") : "", String(r.det || "").trim(), r.on ? r.type : "" ];
        }));
        var np = on.filter(function(r) {
            return r.type === "Paid";
        }).length;
        var msg = "✅ Ads confirmed — " + on.length + " platform" + (on.length === 1 ? "" : "s") + " live (" + np + " paid · " + (on.length - np) + " free)";
        function asObjs() {
            return out.map(function(r) {
                var o = {};
                AD_H.forEach(function(h, j) {
                    o[h] = r[j];
                });
                return o;
            });
        }
        if (PREVIEW) {
            DB[AD_TAB] = adRows().concat(asObjs());
            LOCK = false;
            closeModal();
            render();
            toast(msg + " (preview — not saved)");
            return;
        }
        run(b, async function() {
            await api("addTab", {
                tab: AD_TAB,
                headers: AD_H
            });
            if (!HAS_TYPE) {
                await api("set", {
                    tab: AD_TAB,
                    row: 1,
                    col: AD_H.length,
                    values: [ [ "Ad Type" ] ]
                });
                HAS_TYPE = true;
            }
            await api("append", {
                tab: AD_TAB,
                rows: out
            });
            DB[AD_TAB] = adRows().concat(asObjs());
            LOCK = false;
            await logIt("Job ads confirmed", on.map(function(r) {
                return r.p + " (" + r.type + ", " + r.des.length + ")";
            }).join(", ") + " · hiring: " + S.hire.join(", ") + (miss.length ? " · NOT posted: " + miss.join(", ") : ""));
        }, msg);
    };
    function days7() {
        var bs = batches(), o = "";
        for (var k = 6; k >= 0; k--) {
            var key = dayKey(new Date(Date.now() - k * 864e5)), b = bs.filter(function(x) {
                return x.day === key;
            });
            o += '<span class="chip ' + (b.length ? "ok" : "bad") + '" title="' + esc(b.length ? b.map(function(x) {
                return x.at + " · " + x.by;
            }).join("\n") : "Not confirmed") + '">' + dayLbl(key) + (b.length ? " ✓" : " ✗") + "</span>";
        }
        return o;
    }
    function adCard() {
        var L = latest(), ok = L && L.day === today();
        var h = '<div class="card"><h2><span>📢 Job ads — where we are posted</span><span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;text-transform:none;letter-spacing:0">' + (L ? '<span class="chip ' + (ok ? "ok" : "bad") + '">' + (ok ? "✓ Confirmed today" : "⚠ Not confirmed today") + " · " + esc(L.at) + " · " + esc(L.by) + "</span>" : '<span class="chip bad">Never recorded</span>') + '<button class="btn gold sm" onclick="adOpen(1)">✎ Update</button></span></h2>';
        if (!L) return h + '<div class="empty">No job-ad postings recorded yet — click ✎ Update.</div></div>';
        var hire = hireOf(L), ps = platsOf(L), live = ps.filter(function(r) {
            return r.Posted === "Yes";
        }), off = ps.filter(function(r) {
            return r.Posted !== "Yes";
        });
        var np = live.filter(function(r) {
            return normType(r["Ad Type"]) === "Paid";
        }).length, nf = live.filter(function(r) {
            return normType(r["Ad Type"]) === "Free";
        }).length;
        h += '<div class="grid2" style="gap:0"><div style="border-right:1px solid var(--line);min-width:0"><div class="hscroll"><table><tr><th>Platform · ' + live.length + " live" + (np || nf ? " · " + np + " paid · " + nf + " free" : "") + "</th><th>Designations</th><th>Link / details</th></tr>" + (live.length ? live.map(function(r) {
            var d = String(r.Details || "");
            return "<tr><td><b>" + esc(r.Platform) + "</b>" + typeChip(r["Ad Type"]) + "</td><td>" + split(r.Designations).map(function(x) {
                return '<span class="chip blue" style="margin:0 3px 3px 0">' + esc(x) + "</span>";
            }).join("") + "</td>" + "<td>" + (isUrl(d) ? '<a href="' + esc(d) + '" target="_blank" rel="noopener">Open ad ↗</a>' : '<span class="sub2">' + esc(d || "—") + "</span>") + "</td></tr>";
        }).join("") : '<tr><td colspan="3" class="empty">No ads live.</td></tr>') + "</table></div>" + (off.length ? '<div class="sub2" style="padding:8px 12px">Not posted: ' + esc(off.map(function(r) {
            return r.Platform;
        }).join(", ")) + "</div>" : "") + "</div>" + '<div style="min-width:0"><table><tr><th>Hiring for</th><th>Live on</th></tr>' + (hire.length ? hire.map(function(x) {
            var on = live.filter(function(r) {
                return split(r.Designations).indexOf(x) >= 0;
            }).map(function(r) {
                var t = normType(r["Ad Type"]);
                return r.Platform + (t ? " (" + t + ")" : "");
            });
            return "<tr><td><b>" + esc(x) + "</b></td><td>" + (on.length ? '<span class="mono">' + on.length + '</span> · <span class="sub2">' + esc(on.join(", ")) + "</span>" : '<span class="chip bad">Not posted anywhere</span>') + "</td></tr>";
        }).join("") : '<tr><td colspan="2" class="empty">No designations set.</td></tr>') + "</table>" + '<div style="padding:8px 12px;display:flex;gap:4px;flex-wrap:wrap;align-items:center"><span class="sub2" style="margin-right:4px">Daily check · 7 days</span>' + days7() + "</div></div></div></div>";
        return h;
    }
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof rDash !== "function" || typeof boot !== "function") return;
        var css = document.createElement("style");
        css.textContent = ".adchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}" + ".adchip{font-family:var(--sans);font-size:12px;padding:4px 10px;border:1px solid var(--line);background:#fff;color:var(--slate);cursor:pointer;border-radius:14px;white-space:nowrap}" + ".adchip:hover{border-color:var(--ink)}.adchip.on{background:var(--ink);border-color:var(--ink);color:#fff;font-weight:600}" + ".adtbl td{vertical-align:middle}.adtbl tr.off td{background:#FAF9F5;color:var(--slate)}" + ".adtbl input[type=checkbox]{width:18px;height:18px;cursor:pointer;accent-color:var(--green)}" + ".adadd{display:flex;gap:8px;margin-top:8px}.adadd input{max-width:380px}" + ".adlock{margin:6px 0 4px;padding:8px 12px;background:#FDECEC;border:1px solid #E5A3A3;color:#9B1C1C;font-size:13px;font-weight:600}";
        document.head.appendChild(css);
        var _om = openModal;
        window.openModal = function(h) {
            if (LOCK && String(h).indexOf(MARK) < 0) {
                toast("🔒 Submit today's job-ad check first");
                return;
            }
            return _om.apply(this, arguments);
        };
        var _cm = closeModal;
        window.closeModal = function() {
            if (LOCK) return;
            return _cm.apply(this, arguments);
        };
        document.addEventListener("click", function(e) {
            if (!LOCK) return;
            var vl = $("#veil"), lg = document.getElementById("login");
            if (veilOpen() && vl.contains(e.target) || lg && lg.contains(e.target)) return;
            e.preventDefault();
            e.stopPropagation();
            if (!veilOpen()) adOpen(0);
            toast("🔒 Submit today's job-ad check first");
        }, true);
        document.addEventListener("keydown", function(e) {
            if (LOCK && e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
            }
        }, true);
        setInterval(function() {
            if (LOCK) {
                if (!veilOpen()) adOpen(0);
                return;
            }
            if (need()) adOpen(0);
        }, 3e5);
        var _load = loadAll;
        window.loadAll = async function() {
            if (PREVIEW) return;
            await Promise.all([ _load(), loadAds() ]);
            READY = true;
        };
        var _dash = rDash;
        window.rDash = function() {
            _dash();
            var q = document.querySelector("#content .qgrid");
            if (q) q.insertAdjacentHTML("afterend", adCard());
        };
        var _boot = boot;
        window.boot = async function() {
            await _boot.apply(this, arguments);
            if (need()) {
                LOCK = true;
                setTimeout(function() {
                    adOpen(0);
                }, 300);
            }
        };
        var _seed = seedPreview;
        window.seedPreview = function() {
            _seed();
            var t = nowS() + " IST", st = String(Date.now() - 36e5), d = today();
            DB[AD_TAB] = [ [ "p1", HIRE, st, d, t, "Recruiter A", "—", "Relationship Manager, Sales Executive, Tele-caller", "", "" ], [ "p1", "LinkedIn", st, d, t, "Recruiter A", "Yes", "Relationship Manager, Sales Executive", "https://www.linkedin.com/jobs/", "Paid" ], [ "p1", "Naukri", st, d, t, "Recruiter A", "Yes", "Relationship Manager, Sales Executive, Tele-caller", "", "Paid" ], [ "p1", "Apna", st, d, t, "Recruiter A", "Yes", "Tele-caller", "", "Free" ], [ "p1", "Indeed", st, d, t, "Recruiter A", "No", "", "", "" ], [ "p1", "Consultancy", st, d, t, "Recruiter A", "Yes", "Relationship Manager", "Sample Placements", "Paid" ] ].map(function(r) {
                var o = {};
                AD_H.forEach(function(h, j) {
                    o[h] = r[j];
                });
                return o;
            });
        };
    });
})();

document.write('<script src="openings.js"><\/script>');

document.write('<script src="remarks.js"><\/script>');
