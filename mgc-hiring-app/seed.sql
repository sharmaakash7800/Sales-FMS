-- Recruiter FMS: empty database. Safe to run again (nothing is overwritten).
CREATE TABLE IF NOT EXISTS sheet_rows (tab TEXT NOT NULL, idx INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(tab, idx));
CREATE INDEX IF NOT EXISTS idx_sheet_tab ON sheet_rows(tab);
CREATE TABLE IF NOT EXISTS team (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, pin_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'Member', lane TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_on TEXT, updated_on TEXT);
-- header row (row 1) of every table; no data rows
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('Candidates', 1, '["UUID","Candidate ID","Created On","Candidate Name","Phone","Email","City","Position","Source","Reference","Experience (Yrs)","Current CTC","Expected CTC","Notice Period","Resume Link","Status","Lane","Recruiter","Routed On","Stage","Next Follow-up","Next Type","Last Remarks","Updated On","Entered By","Call Done","Call Status","Notes","Final CTC","Joining Date"]');
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('Interviews', 1, '["UUID","Candidate UUID","Candidate ID","Candidate Name","Round","Scheduled On","Mode","Interviewer","Status","Rating","Result","Feedback","Updated By","Updated On"]');
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('Remarks', 1, '["Timestamp","Candidate UUID","Candidate ID","By","Stage","Remarks","Next Follow-up"]');
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('Recycle Bin', 1, '["Deleted On","Deleted By","Source Tab","Row JSON","Restored On"]');
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('Activity Log', 1, '["Timestamp","Who","Action","Details"]');
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('IQ Results', 1, '["Timestamp","Name","Phone","Email","Raw Score","IQ Score","Answers"]');
INSERT OR IGNORE INTO sheet_rows(tab, idx, data) VALUES ('DISC Results', 1, '["Timestamp","Name","Phone","Email","Role","D","I","S","C","DISC Type","Top Type","Counts","Summary"]');
