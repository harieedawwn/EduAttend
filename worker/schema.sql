-- EduAttend D1 schema v4. Applied idempotently by the Worker (see docs/spec/data.md §7).
-- Every mutable row carries hlc (last-writer-wins) and seq (server cursor for pulls).
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS counters (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
INSERT OR IGNORE INTO counters (k, v) VALUES ('seq', 0);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  settings TEXT NOT NULL DEFAULT '{}',          -- JSON ClassSettings (mode, view, groups, level, seatsPerDesk, ...)
  created_at INTEGER NOT NULL,
  enc INTEGER NOT NULL DEFAULT 0,               -- v4: 1 = personal fields are end-to-end encrypted (spec v2 §3)
  enc_by TEXT,                                  -- v4: member whose device made the class key
  migrating INTEGER NOT NULL DEFAULT 0,         -- v4: 1 while the owner device re-uploads 1.1 rows encrypted
  hlc TEXT NOT NULL, seq INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  name TEXT NOT NULL,
  grp INTEGER NOT NULL,
  ord INTEGER NOT NULL,
  seat TEXT,                                    -- JSON {col,row,pos} or NULL
  role_tag TEXT,                                -- 'lop_truong' | 'to_truong' | NULL (display only)
  archived INTEGER NOT NULL DEFAULT 0,
  enrolled_at TEXT,                             -- v3: yyyy-mm-dd, NULL = class creation date (client default)
  archived_at TEXT,                             -- v3: yyyy-mm-dd, NULL while active
  device_pub TEXT,                              -- JWK of the student's ECDSA P-256 public key
  device_jkt TEXT,                              -- SHA-256 thumbprint of that key
  card_token TEXT,                              -- random token printed on the paper QR card
  hlc TEXT NOT NULL, seq INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS students_class_seq ON students (class_id, seq);
CREATE UNIQUE INDEX IF NOT EXISTS students_device ON students (class_id, device_jkt) WHERE device_jkt IS NOT NULL;

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'class', 'group', 'student')),
  grp INTEGER,
  student_id TEXT,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER,
  revoked_at INTEGER,
  key_pub TEXT,                                 -- v4: ECDH P-256 JWK of a device asking for the class key
  key_wrapped TEXT,                             -- v4: owner's answer {epk, data}; K never in clear here
  seq INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS members_class_seq ON members (class_id, seq);

CREATE TABLE IF NOT EXISTS codes (               -- invite, activation and recovery codes (hashed)
  code_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('invite', 'activation', 'recovery')),
  class_id TEXT NOT NULL,
  role TEXT NOT NULL,
  grp INTEGER,
  student_id TEXT,
  label TEXT,
  expires_at INTEGER,                           -- NULL for recovery
  used_at INTEGER,
  wrapped TEXT,                                 -- v4: class key wrapped by the code (invite/recovery) or the student's encrypted name (activation)
  created_by TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS codes_class ON codes (class_id);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,                          -- classId:yyyy-mm-dd:slot
  class_id TEXT NOT NULL,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,                         -- 'open' | 'closed' | 'holiday' (v3), checked in validate.ts
  closed_at INTEGER,
  closed_by TEXT,
  hlc TEXT NOT NULL, seq INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_class_seq ON sessions (class_id, seq);

CREATE TABLE IF NOT EXISTS marks (                -- only non-default marks; 'present' rows clear an earlier mark
  session_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'late_ex', 'late_unex', 'abs_ex', 'abs_unex')),
  time TEXT,                                    -- HH:mm for late / scan time
  reason TEXT,                                  -- legacy single reason ('om' | 'gia_dinh' | 'khac'), kept for 1.1 clients
  reasons TEXT,                                 -- v3: JSON array of reason codes
  note TEXT,                                    -- v3: free note, <= 60 chars
  by TEXT NOT NULL,                             -- member id
  source TEXT NOT NULL CHECK (source IN ('tap', 'scan', 'card', 'bulk')),
  hlc TEXT NOT NULL, seq INTEGER NOT NULL,
  PRIMARY KEY (session_id, student_id)
);
CREATE INDEX IF NOT EXISTS marks_class_seq ON marks (class_id, seq);

CREATE TABLE IF NOT EXISTS groups_done (
  session_id TEXT NOT NULL,
  grp INTEGER NOT NULL,
  class_id TEXT NOT NULL,
  done INTEGER NOT NULL,
  by TEXT NOT NULL,
  at INTEGER NOT NULL,
  hlc TEXT NOT NULL, seq INTEGER NOT NULL,
  PRIMARY KEY (session_id, grp)
);
CREATE INDEX IF NOT EXISTS groups_done_class_seq ON groups_done (class_id, seq);

DROP TABLE IF EXISTS seen_ops;                    -- v2: ops are idempotent by hlc, no replay table (P16)

INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '4');
