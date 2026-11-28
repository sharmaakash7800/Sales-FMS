/**
 * Nightly backup of the Recruiter FMS app into THIS Google Sheet (one-way: app → Sheet).
 * Every table becomes one tab. PINs are never sent (shown as "(hidden)").
 *
 * How to install: Extensions → Apps Script → delete what is there → paste this whole file →
 * Save → pick "setup" in the function box → Run → Allow. Done — it runs every night at about 1 AM (IST).
 *
 * The two lines below are filled in for you by Claude (APP_URL and BACKUP_KEY).
 */
var APP_URL = 'PASTE_APP_URL_HERE';
var BACKUP_KEY = 'PASTE_BACKUP_KEY_HERE';

var INFO_TAB = '_Backup info';
var MAX_CELL = 49000;

/** Run once: installs the nightly schedule and makes the first backup now. */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupNow') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('backupNow').timeBased().everyDays(1).atHour(1).inTimezone('Asia/Kolkata').create();
  backupNow();
}

/** Copies every table from the app into this Sheet. */
function backupNow() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (APP_URL.indexOf('http') !== 0 || BACKUP_KEY.indexOf('PASTE_') === 0) throw new Error('APP_URL / BACKUP_KEY are not filled in.');
  var res = UrlFetchApp.fetch(APP_URL.replace(/\/+$/, '') + '/backup', {
    method: 'get', headers: { 'X-Backup-Key': BACKUP_KEY }, muteHttpExceptions: true
  });
  var j;
  try { j = JSON.parse(res.getContentText()); } catch (e) { j = { ok: false, error: 'HTTP ' + res.getResponseCode() }; }
  if (!j.ok) { info_(ss, 'FAILED: ' + (j.error || 'unknown error'), []); throw new Error('Backup failed: ' + (j.error || 'unknown error')); }

  var done = [];
  j.tabs.forEach(function (t) {
    var vals = t.values || [];
    var w = vals.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
    vals = vals.map(function (r) {
      var a = r.map(function (x) { var s = x == null ? '' : String(x); return s.length > MAX_CELL ? s.slice(0, MAX_CELL) : s; });
      while (a.length < w) a.push('');
      return a;
    });
    var sh = ss.getSheetByName(t.name) || ss.insertSheet(t.name);
    sh.clearContents();
    if (vals.length) {
      var rg = sh.getRange(1, 1, vals.length, w);
      rg.setNumberFormat('@');           // keep everything as plain text (no date / number guessing)
      rg.setValues(vals);
      sh.getRange(1, 1, 1, w).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    done.push([t.name, Math.max(vals.length - 1, 0)]);
  });

  var first = ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1 && first.getLastRow() === 0) ss.deleteSheet(first);
  info_(ss, 'OK — ' + j.app + ' backed up at ' + j.at + ' IST', done);
}

function info_(ss, status, rows) {
  var sh = ss.getSheetByName(INFO_TAB) || ss.insertSheet(INFO_TAB, 0);
  sh.clearContents();
  var out = [['Status', status], ['Checked', Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd/MM/yyyy HH:mm')], ['', ''], ['Table', 'Rows']].concat(rows);
  sh.getRange(1, 1, out.length, 2).setNumberFormat('@').setValues(out.map(function (r) { return [String(r[0]), String(r[1])]; }));
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
}
