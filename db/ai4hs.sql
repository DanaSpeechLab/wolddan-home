-- 충남기계공고 AI 체험 연수 현황판 (Cloudflare D1 · 데이터베이스 이름 ai4hs · Pages 바인딩 AI4HS_DB)
-- 회원 DB(Supabase)와 따로 둔다. 이름 없음, seat = 조×10 + 번호.
CREATE TABLE IF NOT EXISTS progress (room TEXT NOT NULL, seat INTEGER NOT NULL, slide INTEGER, cur INTEGER, status TEXT, updated_at INTEGER, seen_at INTEGER, PRIMARY KEY (room, seat));
CREATE TABLE IF NOT EXISTS stuck (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, seat INTEGER NOT NULL, slide INTEGER NOT NULL, t INTEGER NOT NULL, done_t INTEGER);
CREATE INDEX IF NOT EXISTS stuck_room ON stuck(room, seat);
CREATE TABLE IF NOT EXISTS logs (room TEXT NOT NULL, seat INTEGER NOT NULL, start INTEGER, log TEXT, updated_at INTEGER, PRIMARY KEY (room, seat));
