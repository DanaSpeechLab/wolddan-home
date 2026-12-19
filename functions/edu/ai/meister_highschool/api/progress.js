// 충남기계공고 AI 체험 연수 · 진행 현황판 API (Cloudflare Pages Functions + D1)
// 저장: Pages 프로젝트에 D1 데이터베이스 ai4hs 를 변수 이름 AI4HS_DB 로 연결한다(설정 > 바인딩). 표 구조는 db/ai4hs.sql.
// 회원 DB(Supabase)와 따로 둔다. 이름은 받지 않고 조·번호(seat = 조×10 + 번호)만 쓴다.
// 학생: POST {seat, slide, cur, status:'done'|'stuck'|'view'} · PoC 기록 POST {seat, start, log}
// 선생님 현황판: GET → 지금 상태 + 어려워요 기록 + 캘린더 단계 열림(cal), POST status:'clear'(해결), POST {gate:'cal', open}(캘린더 보너스 열기·닫기), DELETE(새 반), GET ?export=csv
// 학생: GET ?gate=1 → {cal} 만 (캘린더 단계가 열렸는지). 열림 표시는 progress 의 seat 0 줄(slide 없음, cur 1=열림)에 둔다.
// 밸런스 게임 투표(5장): 학생 POST {vote:'dp', seat, choice:0|1} · 수업자료 POST {vtimer:'dp', action:'start'|'reveal'|'reset'} · GET ?vote=dp → {now, dur, start, shown, a, b}
//   타이머는 progress 의 seat 1 줄(cur 1=진행, 2=결과 공개, seen_at=시작 시각), 표는 seat 1000+조번호 줄(cur 1=A, 2=B). 이름 없음.
// 수업자료 진도: 수업자료 POST {deck:'cur', no} → seat 2 줄(cur=장 번호). 학생 GET ?deck=1 → {no}. 학생 화면은 이 장보다 앞으로 못 간다.
// 고르기 결과(4·9·12·15장): 학생 POST {poll:1~9, seat, picks:[보기 번호]} → seat 2000+poll×100+조번호 줄(cur=고른 보기 비트). 수업자료 GET ?poll=k → {n, c:[보기별 인원]}. 이름 없음.
// 이 경로는 상위 _middleware.js 의 선택형 비밀번호 잠금을 그대로 탄다.

const VOTE_SEC = 90;
const TYPES = new Set(['view', 'done', 'stuck', 'react', 'tap', 'hide', 'show']);
const roomOf = url => ((url.searchParams.get('room') || 'cmh-1221').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32)) || 'cmh-1221';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const noDB = () => json({ error: 'no_db' }, 503);
// 선생님 기능(진도·보너스·투표 타이머·해결 표시·새 반·CSV)은 선생님 열쇠(?t=)가 AI4HS_TEACHER 와 같아야 한다. 열쇠가 설정되지 않은 곳(미리보기·로컬)에서는 열어 둔다.
const teacherOk = (env, url) => !env.AI4HS_TEACHER || url.searchParams.get('t') === env.AI4HS_TEACHER;
const denied = () => json({ error: 'teacher_only' }, 401);
const iso = t => t ? new Date(t).toISOString() : null;

function cleanLog(log) {
  if (!Array.isArray(log)) return null;
  return log.slice(-2000).map(e => Array.isArray(e) ? [Math.max(0, Math.floor(+e[0] || 0)), String(e[1] || ''), Math.max(0, Math.min(40, parseInt(e[2], 10) || 0)), String(e[3] || '').replace(/[^\w\-가-힣 .#·]/g, '').slice(0, 40)] : null)
    .filter(e => e && TYPES.has(e[1]));
}

// 장별 머문 시간(초): 'view'(장 바뀜)부터 다음 'view'까지. 'hide'~'show'(다른 창·화면 꺼짐)는 뺀다.
// 지금 보고 있는 장은 open=[장, 시작 시각(ms)]으로 따로 돌려주고, 현황판이 지금까지 흐른 시간을 더한다.
function dwellOf(r) {
  let log; try { log = JSON.parse(r.log); } catch (e) { return null; }
  const out = {}; let slide = 0, since = null, hidden = false;
  const add = t => { if (slide && since != null && !hidden) out[slide] = (out[slide] || 0) + Math.max(0, t - since); };
  for (const [t, type, s] of log) {
    if (type === 'view') { add(t); slide = s; since = t; hidden = false; }
    else if (type === 'hide') { add(t); hidden = true; }
    else if (type === 'show') { if (hidden) { hidden = false; since = t; } }
    else if (!slide && s) { slide = s; since = t; }
  }
  for (const k in out) out[k] = Math.round(out[k] / 1000);
  return { d: out, open: slide && since != null && !hidden && r.start ? [slide, r.start + since] : null };
}

async function dwellRows(db, room) {
  const { results } = await db.prepare('SELECT seat, start, log, updated_at FROM logs WHERE room = ? ORDER BY seat').bind(room).all();
  return results.map(r => Object.assign({ seat: r.seat }, dwellOf(r) || {})).filter(x => x.d);
}

async function exportCsv(db, room) {
  const { results } = await db.prepare('SELECT seat, start, log FROM logs WHERE room = ? ORDER BY seat').bind(room).all();
  const lines = ['room,seat,group,member,time_iso,ms_from_start,type,slide,target'];
  for (const r of results) {
    let log; try { log = JSON.parse(r.log); } catch (e) { continue; }
    for (const [t, type, slide, target] of log) {
      lines.push([room, r.seat, Math.floor(r.seat / 10), r.seat % 10, new Date((r.start || 0) + t).toISOString(), t, type, slide, '"' + String(target).replace(/"/g, '""') + '"'].join(','));
    }
  }
  return new Response('\ufeff' + lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="ai4hs-${room}.csv"`, 'cache-control': 'no-store' } });
}

export async function onRequestGet({ request, env }) {
  const db = env.AI4HS_DB; if (!db) return noDB();
  const url = new URL(request.url), room = roomOf(url);
  if (url.searchParams.get('export') === 'csv') return teacherOk(env, url) ? exportCsv(db, room) : denied();
  if (url.searchParams.get('dwell')) return json({ rows: await dwellRows(db, room) });
  if (url.searchParams.get('export') === 'dwell') {
    if (!teacherOk(env, url)) return denied();
    const rows = await dwellRows(db, room); const now = Date.now();
    for (const r of rows) if (r.open) r.d[r.open[0]] = (r.d[r.open[0]] || 0) + Math.round(Math.min(1200000, Math.max(0, now - r.open[1])) / 1000);
    const lines = ['room,seat,group,member,slide,seconds,m_ss'];
    for (const r of rows) for (const k of Object.keys(r.d).sort((a, b) => a - b)) { const v = r.d[k]; lines.push([room, r.seat, Math.floor(r.seat / 10), r.seat % 10, k, v, Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0')].join(',')); }
    return new Response('\ufeff' + lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="ai4hs-${room}-dwell.csv"`, 'cache-control': 'no-store' } });
  }
  if (url.searchParams.get('vote') === 'dp') {
    const [t, v] = await db.batch([
      db.prepare('SELECT cur, seen_at FROM progress WHERE room = ? AND seat = 1').bind(room),
      db.prepare("SELECT cur, COUNT(*) AS n FROM progress WHERE room = ? AND seat > 1000 AND status = 'vote' GROUP BY cur").bind(room),
    ]);
    const tr = t.results[0], cnt = k => (v.results.find(r => r.cur === k) || { n: 0 }).n;
    return json({ now: Date.now(), dur: VOTE_SEC, start: tr && tr.seen_at || null, shown: !!(tr && tr.cur === 2), a: cnt(1), b: cnt(2) });
  }
  if (url.searchParams.get('poll')) {
    const k = parseInt(url.searchParams.get('poll'), 10);
    if (!(k >= 1 && k <= 9)) return json({ error: 'bad' }, 400);
    const base = 2000 + k * 100;
    const { results } = await db.prepare("SELECT cur FROM progress WHERE room = ? AND seat > ? AND seat < ? AND status = 'poll'").bind(room, base, base + 100).all();
    const c = [0, 0, 0, 0, 0, 0, 0, 0];
    let n = 0;
    for (const r of results) { if (!r.cur) continue; n++; for (let i = 0; i < 8; i++) if (r.cur & (1 << i)) c[i]++; }
    return json({ n, c });
  }
  if (url.searchParams.get('deck')) {
    const t = await db.prepare('SELECT cur, seen_at FROM progress WHERE room = ? AND seat = 2').bind(room).first();
    return json({ no: t ? t.cur : null, at: t ? t.seen_at : null });
  }
  if (url.searchParams.get('gate')) {
    const g = await db.prepare('SELECT cur FROM progress WHERE room = ? AND seat = 0').bind(room).first();
    return json({ cal: !!(g && g.cur === 1) });
  }
  const [p, s, lg] = await db.batch([
    db.prepare('SELECT seat, slide, cur, status, updated_at, seen_at FROM progress WHERE room = ? ORDER BY seat').bind(room),
    db.prepare('SELECT seat, slide, t, done_t FROM stuck WHERE room = ? ORDER BY t').bind(room),
    db.prepare('SELECT seat, start FROM logs WHERE room = ?').bind(room),
  ]);
  const first = {}; // 접속 기록: 그 자리에서 처음 들어온 시각
  for (const l of lg.results) if (l.start) first[l.seat] = l.start;
  const st = {};
  for (const e of s.results) (st[e.seat] = st[e.seat] || []).push(e.done_t ? [e.slide, e.t, e.done_t] : [e.slide, e.t]);
  const gate = p.results.find(r => r.seat === 0);
  const rows = p.results.filter(r => r.slide && r.seat !== 0).map(r => ({ seat: r.seat, slide: r.slide, cur: r.cur || r.slide, status: r.status, updated_at: iso(r.updated_at), seen_at: iso(r.seen_at), first: first[r.seat] ? iso(first[r.seat]) : null, st: st[r.seat] || [] }));
  return json({ rows, cal: !!(gate && gate.cur === 1) });
}

export async function onRequestPost({ request, env }) {
  const db = env.AI4HS_DB; if (!db) return noDB();
  let d; try { d = JSON.parse((await request.text()).slice(0, 200000)); } catch (e) { return json({ error: 'bad' }, 400); }
  const url = new URL(request.url), room = roomOf(url);
  if ((d.gate != null || d.deck != null || d.vtimer != null || d.status === 'clear') && !teacherOk(env, url)) return denied();
  if (d.gate === 'cal') {
    await db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at) VALUES (?1, 0, NULL, ?2, 'gate', ?3)
      ON CONFLICT(room, seat) DO UPDATE SET cur = ?2, updated_at = ?3`).bind(room, d.open ? 1 : 0, Date.now()).run();
    return json({ ok: true, cal: !!d.open });
  }
  if (d.deck === 'cur') {
    const no = parseInt(d.no, 10);
    if (!(no >= 1 && no <= 40)) return json({ error: 'bad' }, 400);
    await db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at, seen_at) VALUES (?1, 2, NULL, ?2, 'deck', ?3, ?3)
      ON CONFLICT(room, seat) DO UPDATE SET cur = ?2, updated_at = ?3, seen_at = ?3`).bind(room, no, Date.now()).run();
    return json({ ok: true });
  }
  if (d.vtimer === 'dp') {
    const now = Date.now();
    if (d.action === 'start') await db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at, seen_at) VALUES (?1, 1, NULL, 1, 'vtimer', ?2, ?2)
        ON CONFLICT(room, seat) DO UPDATE SET cur = 1, updated_at = ?2, seen_at = ?2`).bind(room, now).run();
    else if (d.action === 'reveal') await db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at, seen_at) VALUES (?1, 1, NULL, 2, 'vtimer', ?2, NULL)
        ON CONFLICT(room, seat) DO UPDATE SET cur = 2, updated_at = ?2`).bind(room, now).run();
    else if (d.action === 'reset') await db.prepare('DELETE FROM progress WHERE room = ? AND (seat = 1 OR (seat > 1000 AND seat < 2000))').bind(room).run();
    else return json({ error: 'bad' }, 400);
    return json({ ok: true });
  }
  const seat = parseInt(d.seat, 10);
  if (!(seat >= 11 && seat <= 99 && seat % 10 !== 0)) return json({ error: 'bad' }, 400);
  const now = Date.now(), q = [];
  if (d.poll != null) {
    const k = parseInt(d.poll, 10);
    if (!(k >= 1 && k <= 9) || !Array.isArray(d.picks)) return json({ error: 'bad' }, 400);
    let mask = 0;
    for (const x of d.picks.slice(0, 8)) { const i = parseInt(x, 10); if (i >= 0 && i < 8) mask |= 1 << i; }
    const ps = 2000 + k * 100 + seat;
    if (!mask) await db.prepare('DELETE FROM progress WHERE room = ? AND seat = ?').bind(room, ps).run();
    else await db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at) VALUES (?1, ?2, NULL, ?3, 'poll', ?4)
      ON CONFLICT(room, seat) DO UPDATE SET cur = ?3, updated_at = ?4`).bind(room, ps, mask, now).run();
    return json({ ok: true });
  }
  if (d.vote === 'dp') {
    const ch = parseInt(d.choice, 10);
    if (ch !== 0 && ch !== 1) return json({ error: 'bad' }, 400);
    const t = await db.prepare('SELECT cur, seen_at FROM progress WHERE room = ? AND seat = 1').bind(room).first();
    if (t && (t.cur === 2 || (t.seen_at && now > t.seen_at + (VOTE_SEC + 3) * 1000))) return json({ error: 'closed' }, 409);
    await db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at) VALUES (?1, ?2, NULL, ?3, 'vote', ?4)
      ON CONFLICT(room, seat) DO UPDATE SET cur = ?3, updated_at = ?4`).bind(room, 1000 + seat, ch + 1, now).run();
    return json({ ok: true });
  }
  if (d.status != null) {
    const slide = parseInt(d.slide, 10), status = String(d.status);
    const cur = parseInt(d.cur ?? d.slide, 10);
    if (!(slide >= 1 && slide <= 40) || !(cur >= 1 && cur <= 40) || !['done', 'stuck', 'clear', 'view'].includes(status)) return json({ error: 'bad' }, 400);
    if (status === 'view') {
      // 지금 보는 장만 바꾼다. 처음 보는 학생이면 줄을 만든다.
      q.push(db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at, seen_at) VALUES (?1, ?2, ?3, ?3, 'view', ?4, ?4)
        ON CONFLICT(room, seat) DO UPDATE SET cur = ?3, seen_at = ?4`).bind(room, seat, cur, now));
    } else if (status === 'clear') {
      q.push(db.prepare(`UPDATE progress SET status = 'clear', updated_at = ?3 WHERE room = ?1 AND seat = ?2`).bind(room, seat, now));
      q.push(db.prepare(`UPDATE stuck SET done_t = ?3 WHERE room = ?1 AND seat = ?2 AND done_t IS NULL`).bind(room, seat, now));
    } else {
      q.push(db.prepare(`INSERT INTO progress (room, seat, slide, cur, status, updated_at, seen_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
        ON CONFLICT(room, seat) DO UPDATE SET slide = ?3, cur = ?4, status = ?5, updated_at = ?6, seen_at = ?6`).bind(room, seat, slide, cur, status, now));
      if (status === 'stuck') q.push(db.prepare('INSERT INTO stuck (room, seat, slide, t) VALUES (?, ?, ?, ?)').bind(room, seat, slide, now));
      else q.push(db.prepare('UPDATE stuck SET done_t = ?4 WHERE room = ?1 AND seat = ?2 AND done_t IS NULL AND slide <= ?3').bind(room, seat, slide, now));
    }
  }
  const log = cleanLog(d.log);
  if (log && log.length) {
    const start = Math.max(0, Math.floor(+d.start || 0));
    q.push(db.prepare(`INSERT INTO logs (room, seat, start, log, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(room, seat) DO UPDATE SET start = ?3, log = ?4, updated_at = ?5`).bind(room, seat, start, JSON.stringify(log), now));
  }
  if (q.length) await db.batch(q);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const db = env.AI4HS_DB; if (!db) return noDB();
  const url = new URL(request.url), room = roomOf(url);
  if (!teacherOk(env, url)) return denied();
  // 새 반: 현황판(지금 상태·어려워요 기록)만 비운다. PoC 기록(logs)은 남긴다.
  await db.batch([
    db.prepare('DELETE FROM progress WHERE room = ?').bind(room),
    db.prepare('DELETE FROM stuck WHERE room = ?').bind(room),
    db.prepare('DELETE FROM logs WHERE updated_at < ?').bind(Date.now() - 30 * 24 * 3600 * 1000), // 30일 지난 기록 정리
  ]);
  return json({ ok: true });
}
