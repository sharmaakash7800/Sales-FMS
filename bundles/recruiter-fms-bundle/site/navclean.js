(function() {
    var REC_NAMES = [];
    var ALIAS = {
        parked: "pool",
        joined: "offers",
        remarks: "all"
    };
    function recList() {
        if (!isAdmin()) return C().some(function(c) {
            return c.Recruiter === USER.name;
        }) ? [ USER.name ] : [];
        var out = [], seen = {};
        R().slice().sort(function(a, b) {
            return (parseInt(a.Lane, 10) || 99) - (parseInt(b.Lane, 10) || 99) || String(a.Name).localeCompare(String(b.Name));
        }).forEach(function(r) {
            if (!seen[r.Name]) {
                seen[r.Name] = 1;
                out.push(r.Name);
            }
        });
        var extra = {}, unassigned = false;
        C().forEach(function(c) {
            if (!isActive(c)) return;
            var n = c.Recruiter || "";
            if (!n) unassigned = true; else if (!seen[n]) extra[n] = 1;
        });
        Object.keys(extra).sort().forEach(function(n) {
            out.push(n);
        });
        if (unassigned) out.push("");
        return out;
    }
    function recLabel(n) {
        return USER && n === USER.name && !isAdmin() ? "My Candidates" : n || "Unassigned";
    }
    function rRec() {
        var name = REC_NAMES[(VIEWARG || 1) - 1];
        if (name === undefined) {
            VIEW = "dashboard";
            VIEWARG = null;
            return rDash();
        }
        setTitle("👤 " + recLabel(name));
        var all = C().filter(function(c) {
            return c.Status === "Routed" && (c.Recruiter || "") === name;
        });
        var rows = all.filter(isActive);
        var sorted = rows.map(function(r, i) {
            return {
                r: r,
                i: i
            };
        }).sort(function(a, b) {
            var na = isNew(a.r) ? 1 : 0, nb = isNew(b.r) ? 1 : 0;
            if (na !== nb) return nb - na;
            var da = parseD(a.r["Next Follow-up"]) || new Date(864e13), db = parseD(b.r["Next Follow-up"]) || new Date(864e13);
            return da - db;
        }).map(function(x) {
            return x.r;
        });
        var ivDone = rows.filter(firstIvDone).length;
        var h = '<div class="rail" style="margin-bottom:14px">' + stop(all.length, "Total assigned", "") + stop(ivDone, "1st Interview Done", "") + stop(rows.length - ivDone, "New · 1st Interview Pending", "", "#B00020") + stop(all.filter(isClosing).length, "CTC / Joining", "") + stop(all.filter(isJoined).length, "Joined", "", "var(--green)") + "</div>" + searchBox() + '<div class="card"><h2>Active candidates <span class="mono">' + rows.length + '</span></h2><div class="hscroll"><table style="min-width:1300px"><tr><th>ID</th><th>Candidate</th><th>Phone</th><th>Position</th><th>Lane</th><th>Stage</th><th>Next Call / Interview</th><th>Steps</th><th>Last remarks</th><th>Call</th><th>Status</th><th></th></tr>' + (sorted.length ? sorted.map(function(c) {
            var nw = isNew(c), wr = waitRound(c);
            return '<tr data-s="' + sKey(c) + '"' + (nw ? ' style="background:rgba(176,0,32,.07)"' : "") + '><td class="mono">' + esc(c["Candidate ID"]) + "</td><td>" + nameLink(c) + (nw ? '<span class="newbadge">NEW</span>' : "") + '<div class="sub2">' + esc([ c.City, c["Experience (Yrs)"] ? c["Experience (Yrs)"] + " yrs" : "", c["Notice Period"] ? "NP " + c["Notice Period"] : "", c["Expected CTC"] ? "Exp " + pm(c["Expected CTC"]) : "" ].filter(Boolean).join(" · ")) + "</div>" + (wr ? '<div class="sub2" style="color:var(--blue)">⏳ waiting ' + esc(wr) + " · " + esc(planOf(wr).short) + "</div>" : "") + ageChip(c) + (c["Resume Link"] ? '<a class="sub2" href="' + esc(c["Resume Link"]) + '" target="_blank" rel="noopener">📄 Resume</a>' : "") + "</td><td>" + phCell(c) + "</td><td>" + esc(c.Position) + '</td><td class="mono">' + esc(c.Lane || "") + "</td><td>" + stageChip(c.Stage) + "</td>" + "<td>" + nextCell(c) + "</td><td>" + ivBadges(c) + '</td><td><span class="rmk" title="' + esc(c["Last Remarks"]) + '">' + esc(c["Last Remarks"] || "—") + "</span></td>" + '<td style="white-space:nowrap">' + callBtn(c) + "</td><td>" + statusCell(c) + "</td>" + '<td style="white-space:nowrap"><button class="btn sm ghost" title="History" onclick="mHist(' + jq(c.UUID) + ')">🗂</button>' + (isAdmin() ? ' <button class="btn sm ghost" title="Edit" onclick="mEdit(' + jq(c.UUID) + ')">✎</button> <button class="btn sm ghost" style="color:var(--red)" title="Delete" onclick="mDel(' + jq(c.UUID) + ')">🗑</button>' : "") + "</td></tr>";
        }).join("") : '<tr><td colspan="12" class="empty">No active candidates for ' + esc(recLabel(name)) + ".</td></tr>") + "</table></div></div>";
        $("#content").innerHTML = h;
    }
    function tabBar(list) {
        return '<div class="searchbar nc-tabs">' + list.map(function(t) {
            return '<button class="btn sm ' + (t.on ? "gold" : "ghost") + '" onclick="' + t.go + '">' + esc(t.l) + "</button>";
        }).join("") + "</div>";
    }
    function poolN() {
        return typeof window.RF_IN_POOL === "function" ? myC().filter(window.RF_IN_POOL).length : 0;
    }
    function topBtn() {
        if ($("#nc-new")) return;
        var t = $("#title");
        if (!t) return;
        t.insertAdjacentHTML("afterend", '<button id="nc-new" class="btn gold sm" style="margin-right:auto" onclick="mNewCand()">+ New Candidate</button>');
    }
    function post() {
        var ct = $("#content");
        if (!ct) return;
        topBtn();
        if (VIEW === "offers" || VIEW === "joined") {
            ct.insertAdjacentHTML("afterbegin", tabBar([ {
                l: "CTC & Joining (" + myC().filter(isClosing).length + ")",
                on: VIEW === "offers",
                go: "nav('offers')"
            }, {
                l: "✅ Joined (" + myC().filter(isJoined).length + ")",
                on: VIEW === "joined",
                go: "nav('joined')"
            } ]));
        } else if (VIEW === "pool" || VIEW === "parked") {
            ct.insertAdjacentHTML("afterbegin", tabBar([ {
                l: "🧲 Talent Pool (" + poolN() + ")",
                on: VIEW === "pool",
                go: "nav('pool')"
            }, {
                l: "Parked / Rejected (" + myC().filter(isParked).length + ")",
                on: VIEW === "parked",
                go: "nav('parked')"
            } ]));
        } else if (VIEW === "interviews") {
            ct.insertAdjacentHTML("afterbegin", tabBar(ROUND_PLAN.map(function(p, k) {
                return {
                    l: p.t + " · " + p.short + " (" + queueOf(p.r).length + ")",
                    on: false,
                    go: "nav('queue'," + (k + 1) + ")"
                };
            }).concat([ {
                l: "🗓 All interviews",
                on: true,
                go: "nav('interviews')"
            } ])));
        } else if (VIEW === "queue") {
            var sb = ct.querySelector(".searchbar");
            if (sb) sb.insertAdjacentHTML("beforeend", '<button class="btn sm ghost" onclick="nav(\'interviews\')">🗓 All interviews</button>');
        } else if (VIEW === "all") {
            var nb = ct.querySelector('.card h2 button[onclick^="mNewCand"]');
            if (nb && !ct.querySelector("#nc-rm")) nb.insertAdjacentHTML("beforebegin", '<button id="nc-rm" class="btn sm ghost" style="margin-left:auto" onclick="nav(\'remarks\')">🗒 All Remarks</button>');
        } else if (VIEW === "remarks") {
            ct.insertAdjacentHTML("afterbegin", tabBar([ {
                l: "All Candidates (" + myC().length + ")",
                on: false,
                go: "nav('all')"
            }, {
                l: "🗒 All Remarks",
                on: true,
                go: "nav('remarks')"
            } ]));
        }
        if (ALIAS[VIEW]) {
            var el = document.querySelector('#nav [data-v="' + ALIAS[VIEW] + '"]');
            if (el) el.classList.add("on");
        }
    }
    function patch() {
        if (typeof buildNav !== "function" || typeof render !== "function") return;
        var _nav = buildNav;
        window.buildNav = function() {
            _nav.apply(this, arguments);
            var N = $("#nav");
            if (!N || !USER) return;
            [].slice.call(N.querySelectorAll(".nav-item.act")).forEach(function(el) {
                if (/New Candidate/i.test(el.textContent)) el.remove();
            });
            [ "interviews", "joined", "parked", "remarks", "lane" ].forEach(function(k) {
                [].slice.call(N.querySelectorAll('[data-v="' + k + '"]')).forEach(function(el) {
                    el.remove();
                });
            });
            [].slice.call(N.querySelectorAll('[data-v="queue"]')).forEach(function(el) {
                var c = el.querySelector(".cnt");
                if (c && c.textContent.trim() === "0" && !(VIEW === "queue" && +el.dataset.a === VIEWARG)) el.remove();
            });
            var grp = [].slice.call(N.querySelectorAll(".nav-group")).filter(function(g) {
                return /Recruiter Lanes/i.test(g.textContent);
            })[0];
            if (!grp) return;
            REC_NAMES = recList();
            if (!REC_NAMES.length) {
                grp.remove();
                return;
            }
            grp.textContent = isAdmin() ? "Recruiters" : "My Work";
            grp.insertAdjacentHTML("afterend", REC_NAMES.map(function(n, i) {
                var k = C().filter(function(c) {
                    return isActive(c) && (c.Recruiter || "") === n;
                }).length;
                return '<div class="nav-item" data-v="rec" data-a="' + (i + 1) + '">👤 ' + esc(recLabel(n)) + ' <span class="cnt">' + k + "</span></div>";
            }).join(""));
            [].slice.call(N.querySelectorAll('[data-v="rec"]')).forEach(function(el) {
                el.addEventListener("click", function() {
                    nav("rec", +el.dataset.a);
                });
            });
        };
        var _render = render;
        window.render = function() {
            if (VIEW === "rec") {
                buildNav();
                document.querySelectorAll("#nav [data-v]").forEach(function(el) {
                    el.classList.toggle("on", el.dataset.v === "rec" && +el.dataset.a === VIEWARG);
                });
                rRec();
                topBtn();
                return;
            }
            _render.apply(this, arguments);
            try {
                post();
            } catch (e) {
                console.warn("navclean", e);
            }
        };
    }
    document.addEventListener("DOMContentLoaded", function() {
        setTimeout(patch, 0);
    });
})();

document.write('<script src="import.js"><\/script>');

document.write('<script src="simplecard.js"><\/script>');

document.write('<script src="myday.js"><\/script>');

document.write('<script src="handover.js"><\/script>');
