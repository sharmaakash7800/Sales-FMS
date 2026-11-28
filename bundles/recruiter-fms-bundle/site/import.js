(function() {
    var XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    var SRC_DEF = "Apna Database", DEF_REC = "", CHUNK = 100, SHOW = 150;
    var SRC_LIST = [ "Apna Database", "Apna", "Naukri Database", "Naukri", "Indeed", "LinkedIn", "WorkIndia", "Foundit (Monster)", "Shine", "Internshala", "Job Hai", "Consultant", "Referral", "Walk-in", "Campus", "Other" ];
    var FIELDS = [ {
        k: "name",
        l: "Candidate name *",
        re: [ /^(full\s*name|candidate'?s?\s*name|applicant'?s?\s*name|name|candidate)$/i, /name/i ],
        not: /company|father|mother|college|institute|school|job|file|user\s*name|employer/i
    }, {
        k: "phone",
        l: "Phone *",
        re: [ /^(phone|mobile|contact|whatsapp)(\s*(number|no\.?|num))?$/i, /phone|mobile|contact\s*(no|number)|whatsapp/i ],
        not: /alternate|alt\b|e-?mail|person/i
    }, {
        k: "email",
        l: "Email",
        re: [ /^e-?mail(\s*(id|address))?$/i, /e-?mail/i ]
    }, {
        k: "pos",
        l: "Position (from file)",
        re: [ /^job\s*title$/i, /job\s*(title|name|post)|applied\s*(for|to)|^position$|^role$/i ],
        not: /current|previous|last|recent/i
    }, {
        k: "city",
        l: "City",
        re: [ /^(current\s*)?city$/i, /^(current\s*|candidate\s*)?location$/i, /city|location/i ],
        not: /prefer|desired|job\s*location/i
    }, {
        k: "area",
        l: "Area / locality",
        re: [ /^(current\s*)?(area|locality)$/i, /area|locality/i ],
        not: /prefer|functional/i
    }, {
        k: "exp",
        l: "Experience (yrs)",
        re: [ /years?\s*of\s*(work\s*)?exp/i, /total\s*exp/i, /^(work\s*)?experience/i, /\bexp\b|experience/i ],
        not: /fresher|expected|level|domain/i
    }, {
        k: "fresher",
        l: "Fresher / Experienced",
        re: [ /fresher/i ]
    }, {
        k: "ctc",
        l: "Current salary / CTC",
        re: [ /annual\s*salary/i, /current\s*(ctc|salary)/i, /^ctc$/i, /salary|ctc|lpa/i ],
        not: /expected/i
    }, {
        k: "ectc",
        l: "Expected CTC",
        re: [ /expected\s*(ctc|salary)/i ]
    }, {
        k: "notice",
        l: "Notice period",
        re: [ /notice/i ]
    }, {
        k: "cv",
        l: "Resume / profile link",
        re: [ /profile\s*link/i, /resume|\bcv\b/i, /link|url/i ]
    } ];
    var SKIP_NOTE = /^(s\.?\s*no\.?|sr\.?\s*no\.?|#|serial|fms import)$/i;
    var IM = null;
    function loadX() {
        if (window.XLSX) return Promise.resolve();
        if (loadX.p) return loadX.p;
        loadX.p = new Promise(function(res, rej) {
            var s = document.createElement("script");
            s.src = XLSX_URL;
            s.onload = function() {
                res();
            };
            s.onerror = function() {
                loadX.p = null;
                rej(new Error("Could not load the Excel reader — save the file as CSV and upload that."));
            };
            document.head.appendChild(s);
        });
        return loadX.p;
    }
    function csv(txt) {
        txt = String(txt || "").replace(/^\ufeff/, "");
        var out = [], row = [], f = "", q = false, sep = txt.split("\n")[0].split("\t").length > txt.split("\n")[0].split(",").length ? "\t" : ",";
        for (var i = 0; i < txt.length; i++) {
            var ch = txt[i];
            if (q) {
                if (ch === '"') {
                    if (txt[i + 1] === '"') {
                        f += '"';
                        i++;
                    } else q = false;
                } else f += ch;
                continue;
            }
            if (ch === '"') q = true; else if (ch === sep) {
                row.push(f);
                f = "";
            } else if (ch === "\n") {
                row.push(f.replace(/\r$/, ""));
                out.push(row);
                row = [];
                f = "";
            } else f += ch;
        }
        if (f !== "" || row.length) {
            row.push(f.replace(/\r$/, ""));
            out.push(row);
        }
        return out;
    }
    function hitField(h, F, tier) {
        h = String(h || "").trim();
        if (!h) return false;
        if (F.not && F.not.test(h)) return false;
        return tier == null ? F.re.some(function(r) {
            return r.test(h);
        }) : F.re[tier].test(h);
    }
    function hdrScore(row) {
        var n = 0;
        FIELDS.forEach(function(F) {
            if ((row || []).some(function(h) {
                return hitField(h, F);
            })) n++;
        });
        var hasN = (row || []).some(function(h) {
            return hitField(h, FIELDS[0]);
        }), hasP = (row || []).some(function(h) {
            return hitField(h, FIELDS[1]);
        });
        return n + (hasN ? 5 : 0) + (hasP ? 5 : 0);
    }
    function bestHeader(aoa) {
        var bi = 0, bs = -1;
        for (var i = 0; i < Math.min(aoa.length, 15); i++) {
            var s = hdrScore(aoa[i]);
            if (s > bs) {
                bs = s;
                bi = i;
            }
        }
        return {
            i: bi,
            s: bs
        };
    }
    async function readFile(f) {
        var sheets = [];
        if (/\.(csv|tsv|txt)$/i.test(f.name)) sheets.push({
            name: f.name,
            aoa: csv(await f.text())
        }); else {
            await loadX();
            var wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), {
                type: "array"
            });
            wb.SheetNames.forEach(function(n) {
                sheets.push({
                    name: n,
                    aoa: XLSX.utils.sheet_to_json(wb.Sheets[n], {
                        header: 1,
                        raw: false,
                        defval: ""
                    })
                });
            });
        }
        var best = null;
        sheets.forEach(function(s) {
            var h = bestHeader(s.aoa);
            if (!best || h.s > best.h.s) best = {
                s: s,
                h: h
            };
        });
        if (!best || best.h.s < 10) throw new Error("Could not find a header row with Name and Phone columns in this file.");
        var aoa = best.s.aoa, hdr = (aoa[best.h.i] || []).map(function(x) {
            return String(x == null ? "" : x).replace(/\s+/g, " ").trim();
        });
        var rows = aoa.slice(best.h.i + 1).map(function(r) {
            return hdr.map(function(_, j) {
                return String(r[j] == null ? "" : r[j]).trim();
            });
        }).filter(function(r) {
            return r.some(function(x) {
                return x !== "";
            });
        });
        return {
            sheet: best.s.name,
            hdr: hdr,
            rows: rows
        };
    }
    function autoMap(hdr) {
        var map = {}, used = {};
        FIELDS.forEach(function(F) {
            map[F.k] = -1;
            for (var t = 0; t < F.re.length && map[F.k] < 0; t++) {
                for (var j = 0; j < hdr.length; j++) {
                    if (!used[j] && hitField(hdr[j], F, t)) {
                        map[F.k] = j;
                        used[j] = 1;
                        break;
                    }
                }
            }
        });
        return map;
    }
    function cell(r, k) {
        var j = IM.map[k];
        return j >= 0 ? String(r[j] || "").trim() : "";
    }
    function clean(s) {
        return String(s || "").replace(/\s+/g, " ").trim();
    }
    function title(s) {
        s = clean(s);
        if (s && (s === s.toUpperCase() || s === s.toLowerCase())) s = s.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, function(x, p, c) {
            return p + c.toUpperCase();
        });
        return s;
    }
    function phoneOf(s) {
        var m = String(s || "").match(/\+?\d[\d\s().-]{8,}\d/);
        return m ? digits(m[0]) : digits(s);
    }
    function emailOf(s) {
        var m = String(s || "").match(/[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}/i);
        return m ? m[0].toLowerCase() : "";
    }
    function expOf(r) {
        if (/fresher/i.test(cell(r, "fresher"))) return "0";
        var s = cell(r, "exp");
        if (!s) return "";
        if (/fresher/i.test(s)) return "0";
        var y = s.match(/(\d+(?:\.\d+)?)\s*(?:y|yr|yrs|year)/i), m = s.match(/(\d+)\s*(?:m\b|mo|mon|month)/i);
        if (y || m) {
            var n = (y ? +y[1] : 0) + (m ? +m[1] / 12 : 0);
            return String(Math.round(n * 10) / 10);
        }
        var x = parseFloat(s);
        return isNaN(x) ? "" : String(Math.round(x * 10) / 10);
    }
    function money(s, annual) {
        var t = String(s || "").replace(/,/g, "").replace(/₹|rs\.?|inr/gi, "").trim();
        if (!t || /not\s*disclosed|^n\/?a$|^-+$|^nil$/i.test(t)) return "";
        var lt = /</.test(t) ? "< " : "", m = t.match(/(\d+(?:\.\d+)?)\s*(lpa|lakhs?|lacs?|l\b|k\b|thousand)?/i);
        if (!m) return t;
        var n = +m[1], u = (m[2] || "").toLowerCase();
        if (u === "lpa") return lt + Math.round(n * 1e5 / 12);
        if (/^(lakh|lac|l$)/.test(u)) n *= 1e5; else if (/^(k|thousand)/.test(u)) n *= 1e3;
        var perMonth = /month|p\.?\s*m\.?\b|\/\s*m\b/i.test(t), perYear = /annum|year|yearly|p\.?\s*a\.?\b|\/\s*y/i.test(t);
        if (annual && !perMonth || perYear) n = n / 12;
        return lt + Math.round(n);
    }
    function noticeOf(s) {
        s = clean(s);
        if (!s || /not\s*disclosed/i.test(s)) return "";
        return /^\d+$/.test(s) ? s + " days" : s;
    }
    function notesOf(r) {
        var mapped = {};
        Object.keys(IM.map).forEach(function(k) {
            if (IM.map[k] >= 0) mapped[IM.map[k]] = 1;
        });
        var out = [];
        IM.hdr.forEach(function(h, j) {
            var val = clean(r[j]);
            if (mapped[j] || !h || !val || SKIP_NOTE.test(h)) return;
            out.push(h + ": " + val.replace(/\.0$/, ""));
        });
        var s = out.join(" | ");
        return s.length > 900 ? s.slice(0, 897) + "…" : s;
    }
    function build(r) {
        return {
            name: title(cell(r, "name")),
            phone: phoneOf(cell(r, "phone")),
            email: emailOf(cell(r, "email")),
            pos: clean(cell(r, "pos")),
            city: [ clean(cell(r, "area")), clean(cell(r, "city")) ].filter(Boolean).filter(function(x, i, a) {
                return a.indexOf(x) === i;
            }).join(", "),
            exp: expOf(r),
            ctc: money(cell(r, "ctc"), IM.annual),
            ectc: money(cell(r, "ectc"), IM.annual),
            notice: noticeOf(cell(r, "notice")),
            cv: /^https?:\/\//i.test(cell(r, "cv")) ? cell(r, "cv") : "",
            notes: notesOf(r)
        };
    }
    function classify() {
        var have = {}, seen = {};
        C().forEach(function(c) {
            var p = digits(c.Phone);
            if (p) have[p] = c["Candidate ID"] || "existing";
        });
        var out = [];
        IM.rows.forEach(function(r, i) {
            var o = build(r);
            if (!o.name && !o.phone) return;
            o.n = i + 1;
            if (!o.name) {
                o.st = "bad";
                o.msg = "No name";
            } else if (o.phone.length !== 10) {
                o.st = "bad";
                o.msg = "No 10-digit phone";
            } else if (have[o.phone]) {
                o.st = "dup";
                o.msg = "Already in FMS · " + have[o.phone];
            } else if (seen[o.phone]) {
                o.st = "rep";
                o.msg = "Repeated in file (row " + seen[o.phone] + ")";
            } else {
                o.st = "ok";
                o.msg = "New";
                seen[o.phone] = o.n;
            }
            out.push(o);
        });
        return out;
    }
    function routeDef() {
        if (R().some(function(r) {
            return r.Name === DEF_REC;
        })) return "R" + DEF_REC;
        if (isAdmin()) return R().length ? "L" + lanes()[0] : "";
        return R().some(function(r) {
            return r.Name === USER.name;
        }) ? "R" + USER.name : "";
    }
    function chipOf(o) {
        var cls = o.st === "ok" ? "ok" : o.st === "bad" ? "bad" : "today";
        return '<span class="chip ' + cls + '">' + (o.st === "ok" ? "✅ " : o.st === "bad" ? "✖ " : "⚠ ") + esc(o.msg) + "</span>";
    }
    function posFromFile() {
        return IM && IM.map && IM.map.pos >= 0;
    }
    function html() {
        var h = '<h3>⬆ Import Excel / Database</h3><div class="sub">Apna Database, Naukri / Indeed export, or any sheet with Name + Phone · duplicates (same phone) are skipped automatically</div>' + '<label>Excel / CSV file *</label><input id="im-file" type="file" accept=".xlsx,.xls,.csv,.tsv" style="padding:5px 8px" onchange="imFile(this)">' + (IM.file ? '<div class="hint">📄 ' + esc(IM.file) + (IM.sheet && IM.sheet !== IM.file ? " · sheet “" + esc(IM.sheet) + "”" : "") + " · " + IM.rows.length + " rows</div>" : "") + '<div class="grid2">' + "<div><label>Source *</label>" + comboList("im-src", SRC_LIST, used("Source"), IM.src, "Apna Database / Naukri… or type") + "</div>" + '<div><label>Reference</label><input id="im-ref" value="' + esc(IM.ref) + '" placeholder="e.g. Apna Database · Oct batch"></div>' + "<div><label>" + (posFromFile() ? "Position (only if job title blank in file)" : "Position (for all rows) *") + "</label>" + combo("im-pos", POSITIONS, "Position", IM.pos) + "</div>" + '<div><label>Route to</label><select id="im-route">' + sel(routeOpts(), IM.route) + "</select></div>" + "</div>";
        if (IM.rows.length) {
            var list = classify(), n = {
                ok: 0,
                dup: 0,
                rep: 0,
                bad: 0
            };
            list.forEach(function(o) {
                n[o.st]++;
            });
            h += '<label>Column mapping <span style="text-transform:none;letter-spacing:0">(auto-detected — change if wrong)</span></label>' + '<div class="grid3">' + FIELDS.map(function(F) {
                return '<div><div class="sub2" style="margin-top:6px">' + esc(F.l) + '</div><select data-imk="' + F.k + '" onchange="imMap(this)" style="font-size:12.5px;padding:5px 8px">' + sel([ {
                    v: "-1",
                    l: "— none —"
                } ].concat(IM.hdr.map(function(x, j) {
                    return {
                        v: String(j),
                        l: x || "Column " + (j + 1)
                    };
                })), String(IM.map[F.k])) + "</select></div>";
            }).join("") + "</div>" + '<label class="chk" style="display:flex;align-items:center;gap:6px;text-transform:none;letter-spacing:0;font-size:12.5px;color:var(--ink);margin-top:10px"><input type="checkbox" style="width:auto"' + (IM.annual ? " checked" : "") + ' onchange="imAnnual(this.checked)"> Salary in file is ANNUAL → save as ₹ per month (÷12)</label>' + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px">' + '<span class="chip ok">✅ New: ' + n.ok + '</span><span class="chip today">⚠ Already in FMS: ' + n.dup + "</span>" + '<span class="chip today">⚠ Repeated in file: ' + n.rep + '</span><span class="chip bad">✖ Skipped: ' + n.bad + "</span></div>" + '<div class="hscroll" style="margin-top:8px;max-height:340px;overflow:auto;border:1px solid var(--line)"><table style="min-width:1000px"><tr><th>#</th><th>Name</th><th>Phone</th><th>Position</th><th>Email</th><th>City</th><th>Exp</th><th>CTC / mo</th><th>Notice</th><th>Result</th></tr>' + list.slice(0, SHOW).map(function(o) {
                return "<tr" + (o.st === "ok" ? "" : ' style="opacity:.6"') + '><td class="mono">' + o.n + "</td><td><b>" + esc(o.name || "—") + "</b>" + (o.cv ? ' <a class="sub2" href="' + esc(o.cv) + '" target="_blank" rel="noopener">📄</a>' : "") + '</td><td class="mono">' + esc(o.phone || "—") + '</td><td class="sub2">' + esc(o.pos || IM.pos || "—") + '</td><td class="sub2">' + esc(o.email) + '</td><td class="sub2">' + esc(o.city) + "</td>" + '<td class="mono">' + esc(o.exp) + '</td><td class="mono">' + esc(o.ctc ? /^\d+$/.test(o.ctc) ? inr(o.ctc) : o.ctc : "") + '</td><td class="sub2">' + esc(o.notice) + "</td><td>" + chipOf(o) + "</td></tr>";
            }).join("") + (list.length > SHOW ? '<tr><td colspan="10" class="empty">+ ' + (list.length - SHOW) + " more rows (all will be processed)</td></tr>" : "") + "</table></div>";
            IM.ready = n.ok;
        }
        h += '<div class="actions"><button class="btn ghost" onclick="closeModal()">Cancel</button>' + '<button class="btn gold" id="im-go" onclick="imGo(this)"' + (IM.rows.length && IM.ready ? "" : " disabled") + ">⬆ Import " + (IM.rows.length ? (IM.ready || 0) + " new candidate" + (IM.ready === 1 ? "" : "s") : "") + "</button></div>";
        return h;
    }
    function keep() {
        [ "src", "ref", "pos", "route" ].forEach(function(k) {
            var e = document.getElementById("im-" + k);
            if (e) IM[k] = String(e.value).trim();
        });
    }
    function redraw() {
        var m = $("#modal"), st = m ? m.scrollTop : 0;
        openModal(html(), true);
        m = $("#modal");
        if (m) m.scrollTop = st;
    }
    window.mImport = function() {
        IM = {
            file: "",
            sheet: "",
            hdr: [],
            rows: [],
            map: {},
            annual: false,
            src: SRC_DEF,
            ref: "",
            pos: "",
            route: routeDef(),
            ready: 0
        };
        openModal(html(), true);
        if (!PREVIEW && USER) api("read", {
            tab: "Candidates"
        }).then(function(v) {
            DB["Candidates"] = toObjs(v);
        }).catch(function() {});
        loadX().catch(function() {});
    };
    window.imFile = async function(inp) {
        keep();
        var f = inp.files && inp.files[0];
        if (!f) return;
        if (f.size > 15 * 1024 * 1024) return showErr("File too large — max 15 MB.");
        try {
            var d = await readFile(f);
            IM.file = f.name;
            IM.sheet = d.sheet;
            IM.hdr = d.hdr;
            IM.rows = d.rows;
            IM.map = autoMap(d.hdr);
            IM.annual = IM.map.ctc >= 0 && /annual|lpa|per\s*annum|yearly/i.test(IM.hdr[IM.map.ctc]);
            if (/indeed/i.test(f.name) && (!IM.src || IM.src === SRC_DEF)) IM.src = "Indeed";
            if (!IM.ref) IM.ref = f.name.replace(/\.[^.]+$/, "");
            redraw();
            if (!IM.rows.length) showErr("No data rows found under the header row.");
        } catch (e) {
            showErr(e.message || String(e));
        }
    };
    window.imMap = function(s) {
        keep();
        var k = s.dataset.imk, j = +s.value;
        Object.keys(IM.map).forEach(function(x) {
            if (x !== k && IM.map[x] === j && j >= 0) IM.map[x] = -1;
        });
        IM.map[k] = j;
        redraw();
    };
    window.imAnnual = function(on) {
        keep();
        IM.annual = !!on;
        redraw();
    };
    window.imGo = async function(b) {
        keep();
        if (!IM.rows.length) return showErr("Pick the Excel / CSV file first.");
        if (IM.map.name < 0 || IM.map.phone < 0) return showErr("Map the Name and Phone columns.");
        if (!IM.src) return showErr("Source is required (e.g. Apna Database).");
        if (!IM.pos && !posFromFile()) return showErr("Position is required — which role are these candidates for?");
        var lbl = b.textContent;
        b.disabled = true;
        b.textContent = "Checking live data…";
        try {
            if (!PREVIEW) DB["Candidates"] = toObjs(await api("read", {
                tab: "Candidates"
            }));
            var list = classify(), ok = list.filter(function(o) {
                return o.st === "ok";
            });
            if (!ok.length) throw new Error("Nothing new to import — every row is already in FMS or skipped.");
            var mx = 0;
            C().forEach(function(c) {
                var m = String(c["Candidate ID"] || "").match(/(\d+)$/);
                if (m) mx = Math.max(mx, +m[1]);
            });
            var val = IM.route, recs = null, k = 0, t = nowS(), fu = addH(2);
            if (val && val[0] === "L") {
                var ln = +val.slice(1);
                recs = R().filter(function(r) {
                    return parseInt(r.Lane, 10) === ln;
                }).map(function(r) {
                    return r.Name;
                });
            }
            function route() {
                if (!val) return null;
                if (recs) return {
                    lane: +val.slice(1),
                    rec: recs.length ? recs[k++ % recs.length] : ""
                };
                return resolveRoute(val);
            }
            var objs = ok.map(function(o) {
                var rt = route();
                mx++;
                return {
                    UUID: uuid(),
                    "Candidate ID": "RC-" + String(mx).padStart(4, "0"),
                    "Created On": t,
                    "Candidate Name": o.name,
                    Phone: o.phone,
                    Email: o.email,
                    City: o.city,
                    Position: o.pos || IM.pos || "Other",
                    Source: IM.src,
                    Reference: IM.ref,
                    "Experience (Yrs)": o.exp,
                    "Current CTC": o.ctc,
                    "Expected CTC": o.ectc,
                    "Notice Period": o.notice,
                    "Resume Link": o.cv,
                    Status: rt ? "Routed" : "Unrouted",
                    Lane: rt ? rt.lane : "",
                    Recruiter: rt ? rt.rec : "",
                    "Routed On": rt ? t : "",
                    Stage: "New",
                    "Next Follow-up": rt ? fu : "",
                    "Next Type": rt ? "Call" : "",
                    "Last Remarks": "Imported from " + IM.src + (IM.file ? " (" + IM.file + ")" : ""),
                    "Updated On": t,
                    "Entered By": USER.name,
                    "Call Done": "",
                    "Call Status": "",
                    Notes: o.notes
                };
            });
            if (!PREVIEW) {
                for (var i = 0; i < objs.length; i += CHUNK) {
                    b.textContent = "Importing " + Math.min(i + CHUNK, objs.length) + " / " + objs.length + "…";
                    await api("append", {
                        tab: "Candidates",
                        rows: objs.slice(i, i + CHUNK).map(function(o) {
                            return rowOf("Candidates", o);
                        })
                    });
                }
            }
            objs.forEach(function(o) {
                (DB["Candidates"] = DB["Candidates"] || []).push(Object.assign({
                    _row: 0
                }, o));
            });
            var skip = list.length - ok.length, by = {};
            objs.forEach(function(o) {
                var r = o.Recruiter || "unrouted";
                by[r] = (by[r] || 0) + 1;
            });
            var who = Object.keys(by).map(function(r) {
                return r + " " + by[r];
            }).join(", ");
            if (!PREVIEW) logIt("Excel import", objs.length + " added (" + objs[0]["Candidate ID"] + " – " + objs[objs.length - 1]["Candidate ID"] + ") · Source " + IM.src + " · " + (posFromFile() ? "Position from file" : IM.pos) + " · " + who + (skip ? " · " + skip + " skipped (dup / bad)" : "") + " · " + IM.file).catch(function() {});
            closeModal();
            VIEW = "all";
            VIEWARG = null;
            render();
            window.scrollTo(0, 0);
            toast("✅ " + objs.length + " imported → " + who + (skip ? " · " + skip + " skipped" : "") + (PREVIEW ? " (preview — not saved)" : ""));
        } catch (e) {
            showErr(e.message || String(e));
            toast("⚠ " + (e.message || e));
        } finally {
            b.disabled = false;
            b.textContent = lbl;
        }
    };
    function addBtn() {
        if (!USER || $("#im-btn")) return;
        var anchor = $("#nc-new") || $("#title");
        if (!anchor) return;
        anchor.insertAdjacentHTML("afterend", '<button id="im-btn" class="btn sm ghost" style="margin-left:8px;margin-right:auto" onclick="mImport()">⬆ Import Excel</button>');
        var nb = $("#nc-new");
        if (nb) nb.style.marginRight = "0";
    }
    function patch() {
        if (typeof render !== "function") return;
        var _render = render;
        window.render = function() {
            var r = _render.apply(this, arguments);
            try {
                addBtn();
            } catch (e) {}
            return r;
        };
        addBtn();
    }
    document.addEventListener("DOMContentLoaded", function() {
        setTimeout(function() {
            setTimeout(patch, 0);
        }, 0);
    });
})();
