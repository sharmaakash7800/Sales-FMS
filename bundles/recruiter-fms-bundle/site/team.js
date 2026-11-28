/* 👥 Team Members — the only settings screen. Admin adds / edits / deactivates people (name, mobile, PIN, role, lane).
   Lane 1–9 = recruiter lane (new candidates are shared among recruiters of the same lane).
   Lane R1 / R2 / R3 = interviewer for Round 1 / 2 / 3. */
(function () {
  var LANES = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'R1', 'R2', 'R3'];
  var ROLES = ['Member', 'Manager', 'Admin'];
  var TEAM = null;

  function laneLabel(l) {
    l = String(l || '');
    if (!l) return '<span class="sub2">—</span>';
    if (/^R[1-3]$/.test(l)) return 'Round ' + l.slice(1) + ' interviewer';
    return 'Recruiter lane ' + esc(l);
  }

  window.syncRounds = function () {
    var t = (DB['Team'] || []).filter(function (r) { return String(r.Active || 'Yes').toLowerCase() !== 'no'; });
    ROUND_PLAN.forEach(function (p) {
      var m = t.filter(function (r) { return String(r.Lane || '').trim().toUpperCase() === p.r; })[0];
      p.who = m ? m.Name : 'Not set';
      p.short = m ? String(m.Name).split(' ')[0] : 'not set';
    });
  };

  var _logout = window.logout;
  window.logout = function () {
    var done = function () { _logout(); };
    try {
      fetch('/api', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ op: 'logout' }) }).then(done, done);
    } catch (e) { done(); }
  };

  function table() {
    if (!TEAM) return '<div class="loading">Loading…</div>';
    var act = function (r) { return C().filter(function (c) { return c.Recruiter === r.name && isActive(c); }).length; };
    return '<table><tr><th>Name</th><th>Mobile</th><th>Role</th><th>Lane</th><th>Active</th><th>Active candidates</th><th></th></tr>' +
      (TEAM.length ? TEAM.map(function (r) {
        return '<tr' + (r.active ? '' : ' style="opacity:.55"') + '><td><b>' + esc(r.name) + '</b>' + (r.me ? ' <span class="sub2">(you)</span>' : '') + '</td>' +
          '<td class="mono">' + esc(r.phone) + '</td><td>' + esc(r.role) + '</td><td>' + laneLabel(r.lane) + '</td>' +
          '<td>' + (r.active ? '<span class="chip ok">Yes</span>' : '<span class="chip bad">No</span>') + '</td>' +
          '<td class="mono">' + act(r) + '</td>' +
          '<td><button class="btn sm ghost" onclick="mTeam(' + r.id + ')">✎ Edit</button></td></tr>';
      }).join('') : '<tr><td colspan="7" class="empty">No team members yet.</td></tr>') + '</table>';
  }

  function paint() {
    var el = document.getElementById('team-box'); if (el) el.innerHTML = table();
  }

  function load() {
    return api('teamList', {}).then(function (d) { TEAM = d || []; paint(); }, function (e) {
      var el = document.getElementById('team-box'); if (el) el.innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>';
    });
  }

  window.rRecruiters = function () {
    setTitle('Team Members');
    $('#content').innerHTML = '<div class="card"><h2>👥 Team Members <button class="btn gold sm" onclick="mTeam(0)">+ Add team member</button></h2>' +
      '<div id="team-box">' + table() + '</div></div>' +
      '<div class="note"><b>Role</b>: Admin = everything incl. this screen · Manager = sees all candidates · Member = sees own candidates.<br>' +
      '<b>Lane</b>: 1–9 = recruiter lane (new candidates are shared among recruiters in the same lane) · R1 / R2 / R3 = interviewer for that round · blank = none.<br>' +
      'Each person signs in with their mobile number and PIN. To remove someone, edit them and set Active = No.</div>';
    load();
  };
  window.mRec = function () { mTeam(0); };

  window.mTeam = function (id) {
    var r = id ? (TEAM || []).filter(function (x) { return x.id === id; })[0] : null;
    if (id && !r) return;
    var opt = function (list, cur, lab) { return list.map(function (x) { return '<option value="' + esc(x) + '"' + (String(x) === String(cur) ? ' selected' : '') + '>' + esc(lab ? lab(x) : x) + '</option>'; }).join(''); };
    openModal('<h3>' + (r ? '✎ Edit team member' : '+ Add team member') + '</h3>' +
      '<div class="grid2"><div><label>Name *</label><input id="tm-n" value="' + esc(r ? r.name : '') + '"></div>' +
      '<div><label>Mobile *</label><input id="tm-p" type="tel" inputmode="numeric" placeholder="10-digit" value="' + esc(r ? r.phone : '') + '"></div>' +
      '<div><label>' + (r ? 'New PIN (leave blank to keep)' : 'PIN *') + '</label><input id="tm-pin" type="password" inputmode="numeric" placeholder="4–8 digits" autocomplete="new-password"></div>' +
      '<div><label>Role</label><select id="tm-r">' + opt(ROLES, r ? r.role : 'Member') + '</select></div>' +
      '<div><label>Lane</label><select id="tm-l">' + opt(LANES, r ? r.lane : '', function (x) { return x ? (/^R/.test(x) ? 'Round ' + x.slice(1) + ' interviewer (' + x + ')' : 'Recruiter lane ' + x) : '— none —'; }) + '</select></div>' +
      '<div><label>Active</label><select id="tm-a">' + opt(['Yes', 'No'], r ? (r.active ? 'Yes' : 'No') : 'Yes') + '</select></div></div>' +
      (r ? '<div class="hint">Renaming does not change the name on candidates already assigned.</div>' : '') +
      '<div class="actions"><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn gold" onclick="doTeam(this,' + (r ? r.id : 0) + ')">Save</button></div>');
    setTimeout(function () { var e = $('#tm-n'); if (e) e.focus(); }, 30);
  };

  window.doTeam = function (b, id) {
    var p = { id: id || 0, name: v('tm-n'), phone: digits(v('tm-p')), pin: v('tm-pin'), role: v('tm-r'), lane: v('tm-l'), active: v('tm-a') };
    if (!p.name) return showErr('Enter the name.');
    if (p.phone.length !== 10) return showErr('Enter a valid 10-digit mobile number.');
    if (!id && !p.pin) return showErr('Set a PIN for the new team member.');
    if (p.pin && !/^\d{4,8}$/.test(p.pin)) return showErr('PIN must be 4 to 8 digits.');
    b.disabled = true;
    api('teamSave', p).then(function () {
      closeModal(); toast(id ? '✅ Team member updated' : '✅ Team member added');
      return loadAll().then(function () { syncRounds(); buildNav(); if (VIEW === 'recruiters') rRecruiters(); });
    }).catch(function (e) { showErr(e.message); }).then(function () { b.disabled = false; });
  };
})();
