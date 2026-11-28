(function() {
    var JUNK = /@(indeedemail\.com|naukri\.com)$/;
    function realEmail(c) {
        var e = String(c.Email || "").trim().toLowerCase();
        return e && !JUNK.test(e) ? e : "";
    }
    function nameKey(c) {
        return String(c["Candidate Name"] || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
    }
    function key(c) {
        var out = [], p = digits(c.Phone), e = realEmail(c);
        if (p.length === 10) out.push("p" + p);
        if (e) out.push("e" + e);
        return out;
    }
    function groups() {
        var par = {}, list = C();
        function f(x) {
            while (par[x] !== x) {
                par[x] = par[par[x]];
                x = par[x];
            }
            return x;
        }
        function u(a, b) {
            a = f(a);
            b = f(b);
            if (a !== b) par[b] = a;
        }
        var by = {};
        list.forEach(function(c) {
            par[c.UUID] = c.UUID;
            key(c).forEach(function(k) {
                if (by[k]) u(by[k], c.UUID); else by[k] = c.UUID;
            });
        });
        var byN = {};
        list.forEach(function(c) {
            var n = nameKey(c);
            if (n.split(" ").length >= 2) (byN[n] = byN[n] || []).push(c);
        });
        Object.keys(byN).forEach(function(n) {
            var b = byN[n];
            if (b.length < 2) return;
            var ph = {}, em = {};
            b.forEach(function(c) {
                var p = digits(c.Phone);
                if (p.length === 10) ph[p] = 1;
                var e = realEmail(c);
                if (e) em[e] = 1;
            });
            if (Object.keys(ph).length > 1 || Object.keys(em).length > 1) return;
            var ts = b.map(function(c) {
                return +(parseD(c["Created On"]) || 0);
            }).filter(Boolean);
            if (ts.length > 1 && Math.max.apply(null, ts) - Math.min.apply(null, ts) > 60 * 864e5) return;
            b.forEach(function(c) {
                u(b[0].UUID, c.UUID);
            });
        });
        var g = {};
        list.forEach(function(c) {
            var r = f(c.UUID);
            (g[r] = g[r] || []).push(c);
        });
        return Object.keys(g).map(function(k) {
            return g[k];
        }).filter(function(x) {
            return x.length > 1;
        });
    }
    function score(c) {
        var st = c.Stage || "New", si = PIPE.indexOf(st);
        return (si < 0 ? 0 : si) * 100 + ivOf(c.UUID).length * 20 + (spoke(c) ? 10 : 0) + remarksOf(c).length;
    }
    function keeperOf(g) {
        return g.slice().sort(function(a, b) {
            var d = score(b) - score(a);
            if (d) return d;
            return (parseD(a["Created On"]) || 0) - (parseD(b["Created On"]) || 0);
        })[0];
    }
    function groupMap() {
        var m = {};
        groups().forEach(function(g) {
            g.forEach(function(c) {
                m[c.UUID] = g;
            });
        });
        return m;
    }
    var COPY = [ "Phone", "Email", "Resume Link", "City", "Position", "Source", "Experience (Yrs)", "Current CTC", "Expected CTC", "Notice Period", "Reference" ];
    async function mergeOne(g) {
        var k = keeperOf(g), others = g.filter(function(c) {
            return c.UUID !== k.UUID;
        }), t = nowS(), f = {};
        COPY.forEach(function(h) {
            var kv = String(k[h] || "").trim();
            var blank = !kv || h === "Email" && JUNK.test(kv.toLowerCase()) || h === "Phone" && digits(kv).length !== 10 || h === "Position" && /^other$/i.test(kv);
            if (blank) {
                var o = others.filter(function(x) {
                    var xv = String(x[h] || "").trim();
                    if (!xv) return false;
                    if (h === "Phone") return digits(xv).length === 10;
                    if (h === "Email") return !JUNK.test(xv.toLowerCase());
                    if (h === "Position") return !/^other$/i.test(xv);
                    return true;
                })[0];
                if (o) f[h] = o[h];
            }
        });
        var nts = [ k.Notes ].concat(others.map(function(o) {
            return o.Notes;
        })).filter(function(x) {
            return String(x || "").trim();
        });
        var uniq = [];
        nts.forEach(function(x) {
            if (uniq.indexOf(x) < 0) uniq.push(x);
        });
        if (uniq.length > 1 || !k.Notes && uniq.length) f.Notes = uniq.join(" | ");
        var ids = others.map(function(o) {
            return o["Candidate ID"] + " (" + (o.Source || "—") + ", " + (o["Created On"] || "") + ")";
        }).join(", ");
        f["Updated On"] = t;
        await setByUUID("Candidates", k.UUID, f);
        for (var i = 0; i < others.length; i++) {
            var ivs = ivOf(others[i].UUID);
            for (var j = 0; j < ivs.length; j++) await setByUUID("Interviews", ivs[j].UUID, {
                "Candidate UUID": k.UUID,
                "Candidate ID": k["Candidate ID"],
                "Updated On": t
            });
        }
        await appendObj("Remarks", {
            Timestamp: t,
            "Candidate UUID": k.UUID,
            "Candidate ID": k["Candidate ID"],
            By: USER && USER.name || "Auto",
            Stage: k.Stage || "New",
            Remarks: "🔁 Duplicate merged: " + ids + " → kept " + k["Candidate ID"],
            "Next Follow-up": ""
        });
        for (var x = 0; x < others.length; x++) await api("del", {
            tab: "Candidates",
            by: {
                col: "UUID",
                value: others[x].UUID
            },
            actor: USER && USER.name || "Auto"
        });
        await logIt("Duplicates merged", k["Candidate ID"] + " · " + k["Candidate Name"] + " ← " + ids);
    }
    window.dupMerge = function(b, id) {
        var g = groupMap()[id];
        if (!g) return toast("No duplicate found");
        var k = keeperOf(g);
        if (!confirm("Merge " + g.length + " entries of " + k["Candidate Name"] + "?\nKeeps " + k["Candidate ID"] + " (" + (k.Stage || "New") + "); the other " + (g.length - 1) + " go to the Recycle Bin.")) return;
        run(b, function() {
            return mergeOne(g);
        }, "🔁 Merged — kept " + k["Candidate ID"]);
    };
    window.dupMergeAll = function(b) {
        var gs = groups();
        if (!gs.length) return toast("No duplicates 👍");
        var n = gs.reduce(function(s, g) {
            return s + g.length - 1;
        }, 0);
        if (!confirm("Merge all " + gs.length + " duplicate groups?\n" + n + " extra rows go to the Recycle Bin (restorable). The most-progressed entry of each is kept.")) return;
        run(b, async function() {
            for (var i = 0; i < gs.length; i++) {
                if (b) b.textContent = "Merging " + (i + 1) + " / " + gs.length + "…";
                await mergeOne(gs[i]);
            }
        }, "🔁 " + gs.length + " duplicate groups merged");
    };
    var autoBusy = false, autoLast = 0;
    function autoMerge() {
        if (autoBusy || typeof isAdmin !== "function" || !isAdmin()) return;
        if (Date.now() - autoLast < 10 * 60 * 1e3) return;
        autoLast = Date.now();
        var gs;
        try {
            gs = groups();
        } catch (e) {
            return;
        }
        if (!gs.length) return;
        autoBusy = true;
        run(null, async function() {
            for (var i = 0; i < gs.length; i++) {
                try {
                    await mergeOne(gs[i]);
                } catch (e) {}
            }
        }, "🔁 Auto-merged " + gs.length + " duplicate candidate" + (gs.length > 1 ? "s" : ""), function() {
            autoBusy = false;
        });
        setTimeout(function() {
            autoBusy = false;
        }, 12e4);
    }
    function paint() {
        var gm = groupMap(), gs = groups();
        document.querySelectorAll("#content tr[data-u]").forEach(function(tr) {
            var g = gm[tr.dataset.u];
            if (!g || tr.querySelector(".dupbadge")) return;
            var others = g.filter(function(c) {
                return c.UUID !== tr.dataset.u;
            }).map(function(c) {
                return c["Candidate ID"];
            }).join(", ");
            var nm = tr.querySelector(".nm");
            if (!nm) return;
            var anchor = tr.querySelector(".newbadge") || nm;
            anchor.insertAdjacentHTML("afterend", '<div class="dupbadge" style="margin-top:3px"><span class="chip bad" title="Same phone / email / name as ' + esc(others) + '">DUPLICATE ×' + g.length + "</span>" + (isAdmin() ? ' <button class="btn sm ghost" style="font-size:10.5px;padding:2px 8px;color:var(--red)" onclick="dupMerge(this,' + jq(tr.dataset.u) + ')">⇄ Merge</button>' : "") + "</div>");
        });
        if (isAdmin() && gs.length && !$("#dupbanner")) {
            var n = gs.reduce(function(s, g) {
                return s + g.length - 1;
            }, 0), card = document.querySelector("#content .card");
            if (card) card.insertAdjacentHTML("beforebegin", '<div id="dupbanner" class="card" style="border-left:5px solid var(--red);display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;flex-wrap:wrap">' + '<span><b style="color:var(--red)">⚠ ' + gs.length + " duplicate candidate" + (gs.length > 1 ? "s" : "") + "</b> — " + n + " extra row" + (n > 1 ? "s" : "") + " with the same phone / email / name.</span>" + '<button class="btn sm danger" onclick="dupMergeAll(this)">⇄ Merge all</button></div>');
        }
    }
    var CN_TAG = "📞 Call notes: ", PR_TAG = "🏷 Pool reason: ";
    function sameCall(a, b) {
        return a["Candidate UUID"] === b["Candidate UUID"] && String(a.Timestamp || "") === String(b.Timestamp || "") && String(a.By || "") === String(b.By || "");
    }
    function rmCollapse(list) {
        var out = [], used = {};
        list.forEach(function(r, i) {
            if (used[i]) return;
            var x = String(r.Remarks || ""), isN = x.indexOf(CN_TAG) === 0, isS = /^(Call done · |Status · )/.test(x);
            if (isN || isS) {
                for (var j = 0; j < list.length; j++) {
                    if (j === i || used[j]) continue;
                    var o = list[j], y = String(o.Remarks || "");
                    if (o["Candidate UUID"] !== r["Candidate UUID"] || String(o.Timestamp || "") !== String(r.Timestamp || "") || String(o.By || "") !== String(r.By || "")) continue;
                    var oN = y.indexOf(CN_TAG) === 0, oS = /^(Call done · |Status · )/.test(y);
                    if (isN && oS || isS && oN) {
                        var n = isN ? r : o, st = isN ? o : r, notes = String(n.Remarks).slice(CN_TAG.length).trim(), m = {};
                        for (var k in st) m[k] = st[k];
                        m["Next Follow-up"] = st["Next Follow-up"] || n["Next Follow-up"] || "";
                        m.Remarks = "📞 " + (m["Next Follow-up"] ? String(st.Remarks).replace(/ · next [^·—]*$/, "") : String(st.Remarks)) + (notes ? " — “" + notes + "”" : "");
                        m["Next Follow-up"] = st["Next Follow-up"] || n["Next Follow-up"] || "";
                        m._merged = 1;
                        used[i] = used[j] = 1;
                        out.push(m);
                        return;
                    }
                }
            }
            used[i] = 1;
            out.push(r);
        });
        var res = [];
        out.forEach(function(r) {
            var x = String(r.Remarks || "");
            if (x.indexOf(PR_TAG) !== 0) {
                res.push(r);
                return;
            }
            var hi = -1;
            for (var j = 0; j < out.length; j++) {
                var o = out[j];
                if (o !== r && String(o.Remarks || "").indexOf(PR_TAG) !== 0 && sameCall(o, r)) {
                    hi = j;
                    break;
                }
            }
            if (hi < 0) {
                res.push(r);
                return;
            }
            var why = x.slice(PR_TAG.length).trim(), h = out[hi];
            if (why && String(h.Remarks || "").toLowerCase().indexOf(why.toLowerCase()) < 0) {
                var m = {};
                for (var k in h) m[k] = h[k];
                m.Remarks = String(h.Remarks || "") + " — " + why;
                m._merged = 1;
                out[hi] = m;
                var ri = res.indexOf(h);
                if (ri >= 0) res[ri] = m;
            }
        });
        return res;
    }
    window.rmCollapse = rmCollapse;
    function rmSorted(c) {
        return rmCollapse(remarksOf(c).slice().sort(function(a, b) {
            return (parseD(b.Timestamp) || 0) - (parseD(a.Timestamp) || 0);
        }));
    }
    function rmLine(r) {
        return '<div style="font-size:12px;padding:4px 6px;border-bottom:1px dashed #E3E0D8;line-height:1.35"><span class="mono" style="font-size:10.5px;color:var(--slate)">' + esc(r.Timestamp || "") + "</span> <b>" + esc(r.By || "") + "</b> — " + esc(r.Remarks || "") + (r["Next Follow-up"] ? ' <span class="sub2">→ ' + esc(r["Next Follow-up"]) + "</span>" : "") + "</div>";
    }
    function rmCell(c) {
        var rm = rmSorted(c), last = rm[0];
        if (!last && !String(c.Notes || "").trim()) return '<span class="sub2">—</span>';
        var txt = last ? String(last.Remarks || "").replace(/^📞 Call notes:\s*/, "[Call] ").replace(/^📞 Call done · /, "[Call] ").replace(/^📞 Status · /, "[Status] ") : "[Notes] " + String(c.Notes);
        return '<div style="width:180px"><div title="' + esc(txt) + '" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(txt) + "</div>" + '<a href="javascript:void(0)" style="font-size:11.5px;color:var(--marigold);font-weight:600;text-decoration:none" onclick="rmView(' + jq(c.UUID) + ')">view all (' + rm.length + ") »</a></div>";
    }
    window.rmView = function(id) {
        var c = cand(id);
        if (!c) return;
        var rm = rmSorted(c), nt = String(c.Notes || "").trim();
        function nz(x) {
            return String(x || "").toLowerCase().replace(/\s+/g, " ").trim();
        }
        if (nt && rm.some(function(r) {
            return nz(r.Remarks).indexOf(nz(nt)) >= 0;
        })) nt = "";
        openModal("<h3>🗒 All remarks — " + esc(c["Candidate Name"]) + '</h3><div class="sub">' + esc(c["Candidate ID"]) + " · " + esc(c.Position || "") + " · " + rm.length + " remark" + (rm.length === 1 ? "" : "s") + " · newest first</div>" + '<div style="margin-top:12px;border:1px solid #F0EEE7;background:#FBFAF7;max-height:60vh;overflow:auto">' + (nt ? '<div style="font-size:12.5px;padding:6px 8px;background:#FFFBF1;border-bottom:1px dashed #E3E0D8">📝 <b>Notes:</b> ' + esc(nt) + "</div>" : "") + (rm.length ? rm.map(rmLine).join("") : '<div class="empty">No remarks yet</div>') + "</div>" + '<div class="actions"><button class="btn ghost" onclick="mHist(' + jq(id) + ')">🗂 Full history</button><button class="btn" onclick="closeModal()">Close</button></div>', true);
    };
    function addRemarksCol() {
        var trs = document.querySelectorAll("#content tr[data-u]");
        if (!trs.length) return;
        var tbl = trs[0].closest("table");
        if (!tbl || tbl.querySelector("th.rmcol")) return;
        var ths = [].slice.call(tbl.querySelectorAll("tr:first-child th")), si = -1;
        ths.forEach(function(th, i) {
            if (th.textContent.trim().toLowerCase() === "status") si = i;
        });
        if (si < 0) return;
        ths[si].insertAdjacentHTML("afterend", '<th class="rmcol">Remarks</th>');
        trs.forEach(function(tr) {
            var c = cand(tr.dataset.u), td = tr.children[si];
            if (!c || !td) return;
            td.insertAdjacentHTML("afterend", "<td>" + rmCell(c) + "</td>");
            var ss = td.querySelector("select.stsel");
            if (ss) {
                ss.style.minWidth = "0";
                ss.style.width = "175px";
            }
            [].slice.call(tr.querySelectorAll(".chip.ok")).forEach(function(ch) {
                if (/^FMS /.test(ch.textContent)) {
                    ch.style.whiteSpace = "normal";
                    ch.style.display = "inline-block";
                    ch.style.maxWidth = "120px";
                }
            });
        });
        tbl.style.minWidth = "0";
        var empty = tbl.querySelector("td.empty");
        if (empty) empty.colSpan = ths.length + 1;
    }
    function uuidOf(tr) {
        if (tr.dataset.u) return tr.dataset.u;
        var nm = tr.querySelector(".nm"), m = nm && String(nm.getAttribute("onclick") || "").match(/mLead\("([^"]+)"/);
        return m ? m[1] : "";
    }
    function enhanceLastRemarks() {
        document.querySelectorAll("#content table").forEach(function(tbl) {
            var ths = [].slice.call(tbl.querySelectorAll("tr:first-child th")), li = -1;
            ths.forEach(function(th, i) {
                if (th.textContent.trim().toLowerCase() === "last remarks") {
                    li = i;
                    th.textContent = "Remarks";
                }
            });
            if (li < 0) return;
            [].slice.call(tbl.querySelectorAll("tr")).slice(1).forEach(function(tr) {
                var td = tr.children[li], c = cand(uuidOf(tr));
                if (!td || !c || td.dataset.rm) return;
                td.dataset.rm = "1";
                td.innerHTML = rmCell(c);
            });
        });
    }
    document.addEventListener("DOMContentLoaded", function() {
        if (typeof rAll !== "function" || typeof render !== "function") return;
        var _rnd = render;
        window.render = function() {
            var r = _rnd.apply(this, arguments);
            try {
                enhanceLastRemarks();
            } catch (e) {}
            setTimeout(function() {
                try {
                    autoMerge();
                } catch (e) {}
            }, 0);
            return r;
        };
        var _all = rAll;
        window.rAll = function() {
            _all.apply(this, arguments);
            try {
                paint();
            } catch (e) {}
            try {
                addRemarksCol();
            } catch (e) {}
        };
        if (typeof doNewCand === "function") {
            var _new = doNewCand;
            window.doNewCand = async function(b) {
                if (b) delete b.dataset.force;
                var ph = digits(v("n-phone")), em = v("n-email").toLowerCase();
                var d = C().filter(function(c) {
                    return ph.length === 10 && digits(c.Phone) === ph || em && String(c.Email || "").trim().toLowerCase() === em;
                })[0];
                if (d) return showErr("⛔ Duplicate — " + d["Candidate ID"] + " · " + d["Candidate Name"] + " (" + (d.Stage || "New") + ", " + (d.Recruiter || "unassigned") + ") already has this " + (ph.length === 10 && digits(d.Phone) === ph ? "phone" : "email") + ". Not added — open the existing candidate instead.");
                var r = await _new.apply(this, arguments);
                if (b) delete b.dataset.force;
                var e = $("#m-err");
                if (e && /already exists/.test(e.textContent)) e.textContent = e.textContent.replace(/^⚠ This phone already exists:/, "⛔ Duplicate —").replace(/Click Save again to add anyway\./, "Not added — open the existing candidate instead.");
                return r;
            };
        }
    });
})();

document.write('<script src="screening.js"><\/script>');
