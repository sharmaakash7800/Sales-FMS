(function() {
    var ON = "⭐ Call First", OFF = "☆ Call First removed";
    var CALLRX = /^(Call done|📞|📵)/;
    function isCall(x) {
        if (CALLRX.test(x)) return true;
        return typeof CALL_NOTE_TAG !== "undefined" && CALL_NOTE_TAG && x.indexOf(CALL_NOTE_TAG) === 0;
    }
    function star(c) {
        if (!c) return null;
        var st = null;
        (remarksOf(c) || []).forEach(function(r) {
            var x = String(r.Remarks || "");
            if (x.indexOf(ON) === 0) st = {
                by: r.By || "",
                ts: r.Timestamp || ""
            }; else if (x.indexOf(OFF) === 0) st = null; else if (st && isCall(x)) st = null;
        });
        return st;
    }
    function starred() {
        return C().filter(function(c) {
            return isActive(c) && star(c);
        }).sort(function(a, b) {
            return (parseD(star(a).ts) || 0) - (parseD(star(b).ts) || 0);
        });
    }
    window.RF_STAR = star;
    function css() {
        if (document.getElementById("cf-css")) return;
        var s = document.createElement("style");
        s.id = "cf-css";
        s.textContent = ".cfbadge{display:inline-block;background:#B8860B;color:#fff;font-size:10px;font-weight:700;letter-spacing:.5px;padding:2px 6px;margin-left:6px;vertical-align:middle;border-radius:2px}" + ".cfbtn{font-size:12px;padding:2px 8px;margin-left:4px;cursor:pointer;border:1px solid #B8860B;background:#fff;color:#B8860B;border-radius:2px;line-height:1.5}" + ".cfbtn.on{background:#B8860B;color:#fff}" + "tr.cfrow{background:#FFF7DF !important}tr.cfrow td:first-child{box-shadow:inset 4px 0 0 #B8860B}" + ".cfcard h2{color:#8A6508}.cfcnt{background:#B8860B !important;color:#fff !important;margin-left:4px}";
        document.head.appendChild(s);
    }
    window.rfStar = function(id, ev) {
        if (ev) {
            ev.stopPropagation();
            ev.preventDefault();
        }
        var c = cand(id);
        if (!c) return;
        if (!isAdmin()) return toast("Only admin can set ⭐ Call First");
        if (PREVIEW) return toast("Preview mode — not saved");
        var on = !star(c), t = nowS();
        var r = {
            Timestamp: t,
            "Candidate UUID": id,
            "Candidate ID": c["Candidate ID"],
            By: USER.name,
            Stage: c.Stage || "New",
            Remarks: on ? ON + " — marked by " + USER.name : OFF + " by " + USER.name,
            "Next Follow-up": ""
        };
        (DB["Remarks"] = DB["Remarks"] || []).push(Object.assign({
            _row: 0
        }, r));
        render();
        toast(on ? "⭐ " + c["Candidate Name"] + " → Call First" : "☆ Call First removed — " + c["Candidate Name"]);
        appendObj("Remarks", r).then(function() {
            logIt(on ? "Call First set" : "Call First removed", c["Candidate ID"] + " · " + c["Candidate Name"] + (c.Recruiter ? " · " + c.Recruiter : "")).catch(function() {});
        }).catch(function(e) {
            var L = DB["Remarks"], i = -1;
            for (var k = L.length - 1; k >= 0; k--) {
                if (L[k].Timestamp === t && L[k]["Candidate UUID"] === id && L[k].Remarks === r.Remarks) {
                    i = k;
                    break;
                }
            }
            if (i >= 0) L.splice(i, 1);
            toast("⚠ Call First not saved — " + e.message);
            render();
        });
    };
    function badge() {
        return '<span class="cfbadge">⭐ CALL FIRST</span>';
    }
    function btn(c) {
        var on = !!star(c);
        return '<button class="cfbtn' + (on ? " on" : "") + '" title="' + (on ? "Remove Call First" : "Mark ⭐ Call First") + '" onclick="rfStar(' + jq(c.UUID) + ',event)">' + (on ? "⭐" : "☆") + "</button>";
    }
    function decorateAll() {
        var trs = [].slice.call(document.querySelectorAll("#content tr[data-u]"));
        if (!trs.length) return;
        var parent = trs[0].parentNode, first = trs[0], top = [];
        trs.forEach(function(tr) {
            var c = cand(tr.dataset.u);
            if (!c) return;
            var td = tr.querySelectorAll("td"), cell = td[2];
            if (!cell) return;
            var s = star(c);
            if (isAdmin() && !cell.querySelector(".cfbtn")) {
                var cv = cell.querySelector(".cvlink");
                if (cv) cv.insertAdjacentHTML("afterend", btn(c)); else cell.insertAdjacentHTML("beforeend", '<div style="margin-top:3px">' + btn(c) + "</div>");
            }
            if (s) {
                tr.classList.add("cfrow");
                var nm = cell.querySelector(".newbadge") || cell.querySelector(".nm");
                if (nm && !cell.querySelector(".cfbadge")) nm.insertAdjacentHTML("afterend", badge());
                top.push(tr);
            }
        });
        if (!top.length) return;
        top.sort(function(a, b) {
            return (parseD(star(cand(a.dataset.u)).ts) || 0) - (parseD(star(cand(b.dataset.u)).ts) || 0);
        });
        var anchor = [].slice.call(parent.querySelectorAll("tr[data-u]"))[0];
        top.forEach(function(tr) {
            if (tr !== anchor) parent.insertBefore(tr, anchor); else anchor = tr.nextSibling;
        });
        [].slice.call(parent.querySelectorAll("tr[data-u]")).forEach(function(tr, ix) {
            var td0 = tr.querySelector("td");
            if (td0 && /^\d+$/.test(td0.textContent.trim())) td0.textContent = String(ix + 1).padStart(2, "0");
        });
    }
    function decorateDataS() {
        var list = starred();
        if (!list.length) return;
        var map = {};
        list.forEach(function(c) {
            try {
                map[sKey(c)] = c;
            } catch (e) {}
        });
        var trs = [].slice.call(document.querySelectorAll("#content tr[data-s]")).filter(function(tr) {
            return map[tr.dataset.s] || map[tr.getAttribute("data-s")];
        });
        trs.reverse().forEach(function(tr) {
            var c = map[tr.dataset.s] || map[tr.getAttribute("data-s")], p = tr.parentNode;
            tr.classList.add("cfrow");
            var nm = tr.querySelector(".nm") || tr.querySelector("a");
            if (nm && !tr.querySelector(".cfbadge")) nm.insertAdjacentHTML("afterend", badge());
            var firstRow = [].slice.call(p.querySelectorAll("tr[data-s]"))[0];
            if (firstRow && firstRow !== tr) p.insertBefore(tr, firstRow);
        });
    }
    function decorateMyDay() {
        var list = starred();
        if (isAdmin()) {
            var sel = document.querySelector("#content .md-sum select");
            var rec = sel ? sel.value : "";
            if (rec) list = list.filter(function(c) {
                return (c.Recruiter || "") === rec;
            });
        } else list = list.filter(function(c) {
            return (c.Recruiter || "") === USER.name;
        });
        if (!list.length || document.getElementById("cf-card")) return;
        var keys = {};
        list.forEach(function(c) {
            try {
                keys[sKey(c)] = 1;
            } catch (e) {}
        });
        [].slice.call(document.querySelectorAll("#content tr.md-row")).forEach(function(tr) {
            if (keys[tr.dataset.s]) tr.remove();
        });
        var h = '<div class="card cfcard" id="cf-card"><h2><span>⭐ Call First <span class="mono">' + list.length + '</span></span><span class="sub2" style="text-transform:none;letter-spacing:0">resumes picked by admin — call these before anything else</span></h2>' + '<div class="hscroll"><table style="min-width:860px"><tr><th>#</th><th>Starred</th><th>Candidate</th><th>Phone</th><th>Position</th>' + (isAdmin() ? "<th>Recruiter</th>" : "") + "<th></th></tr>" + list.map(function(c, ix) {
            var s = star(c), id = jq(c.UUID);
            return '<tr class="cfrow"><td class="mono">' + (ix + 1) + '</td><td><span class="mono" style="font-size:11px">' + esc(s.ts) + '</span><div class="sub2">by ' + esc(s.by) + "</div></td>" + "<td>" + nameLink(c) + badge() + '<div class="sub2">' + esc(c["Candidate ID"]) + (c.City ? " · " + esc(c.City) : "") + "</div>" + (c["Resume Link"] ? '<a class="sub2" href="' + esc(c["Resume Link"]) + '" target="_blank" rel="noopener">📄 Resume</a>' : "") + "</td>" + "<td>" + phCell(c) + "</td><td>" + esc(c.Position || "") + "</td>" + (isAdmin() ? "<td>" + esc(c.Recruiter || "—") + "</td>" : "") + '<td style="white-space:nowrap"><button class="btn sm red" onclick="mCallNotes(' + id + ')">📞 Call done</button> <button class="btn sm red" style="min-width:0" onclick="mCallNotes(' + id + "," + jq("Not Picked") + ')">📵</button>' + (isAdmin() ? " " + btn(c) : "") + "</td></tr>";
        }).join("") + "</table></div></div>";
        var note = document.querySelector("#content .note");
        if (note) note.insertAdjacentHTML("afterend", h); else {
            var cards = document.querySelectorAll("#content .card");
            var tgt = cards[cards.length ? Math.min(1, cards.length - 1) : 0];
            if (tgt) tgt.insertAdjacentHTML("beforebegin", h); else $("#content").insertAdjacentHTML("afterbegin", h);
        }
    }
    function navChip() {
        var el = document.querySelector('#nav [data-v="myday"]');
        if (!el || el.querySelector(".cfcnt")) return;
        var n = starred().filter(function(c) {
            return isAdmin() || (c.Recruiter || "") === USER.name;
        }).length;
        if (n) el.insertAdjacentHTML("beforeend", '<span class="cnt cfcnt" title="Call First">⭐' + n + "</span>");
    }
    function post() {
        if (!USER) return;
        css();
        if (VIEW === "all") decorateAll(); else if (VIEW === "myday") decorateMyDay(); else if (VIEW === "rec" || VIEW === "queue" || VIEW === "followups") decorateDataS();
        navChip();
    }
    function patch() {
        if (typeof render !== "function" || typeof remarksOf !== "function") return;
        var _render = window.render;
        window.render = function() {
            var r = _render.apply(this, arguments);
            try {
                post();
            } catch (e) {
                console.warn("priority", e);
            }
            return r;
        };
        if (typeof window.rAll === "function") {
            var _all = window.rAll;
            window.rAll = function() {
                var r = _all.apply(this, arguments);
                try {
                    css();
                    decorateAll();
                } catch (e) {}
                return r;
            };
        }
        try {
            if (USER && C().length) post();
        } catch (e) {}
    }
    document.addEventListener("DOMContentLoaded", function() {
        setTimeout(function() {
            setTimeout(patch, 0);
        }, 0);
    });
})();
