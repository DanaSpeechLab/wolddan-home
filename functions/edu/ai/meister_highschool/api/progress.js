// 충남기계공고 AI 체험 연수 · 진행 현황판 API (Cloudflare Pages Functions + KV)
// 학생: POST {seat, slide, cur, status:'done'|'stuck'|'view'} / 선생님 현황판: GET, 해결 표시 POST status:'clear', 초기화 DELETE.
// 저장: Pages 프로젝트에 KV 네임스페이스를 변수 이름 AI4HS_KV 로 연결해 둔다(대시보드 Settings > Bindings).
// 키는 자리마다 하나(p:<room>:<seat>), 값은 메타데이터에 둔다. 이름은 받지 않고 3일 뒤 자동으로 지워진다.
// PoC 기록: 자리마다 lg:<room>:<seat> 하나에 그 학생 화면의 누적 기록(장 이동·누른 곳·한 탭 반응)을 통째로 덮어쓴다.
//   입력한 글자는 기록하지 않는다. 30일 뒤 자동 삭제. 현황판의 CSV 버튼(GET ?export=csv)으로 내려받는다.
// 이 경로는 상위 _middleware.js 의 선택형 비밀번호 잠금을 그대로 탄다.

const TTL = 60 * 60 * 24 * 3;
const LOG_TTL = 60 * 60 * 24 * 30;
const TYPES = new Set(['view', 'done', 'stuck', 'react', 'tap']);
const roomOf = url => ((url.searchParams.get('room') || 'cmh-1221').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32)) || 'cmh-1221';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const noKV = () => json({ error: 'no_kv' }, 503);

async function listAll(kv, prefix) {
  const out = []; let cursor;
  do { const r = await kv.list({ prefix, cursor }); out.push(...r.keys); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return out;
}

function cleanLog(log) {
  if (!Array.isArray(log)) return null;
  return log.slice(-2000).map(e => Array.isArray(e) ? [Math.max(0, Math.floor(+e[0] || 0)), String(e[1] || ''), Math.max(0, Math.min(40, parseInt(e[2], 10) || 0)), String(e[3] || '').replace(/[^\w\-가-힣 .#·]/g, '').slice(0, 40)] : null)
    .filter(e => e && TYPES.has(e[1]));
}

async function exportCsv(kv, room) {
  const keys = await listAll(kv, `lg:${room}:`);
  const lines = ['room,seat,group,member,time_iso,ms_from_start,type,slide,target'];
  for (const k of keys) {
    const seat = k.name.split(':')[2];
    const v = await kv.get(k.name, 'json');
    if (!v || !Array.isArray(v.log)) continue;
    for (const [t, type, slide, target] of v.log) {
      lines.push([room, seat, Math.floor(seat / 10), seat % 10, new Date((v.start || 0) + t).toISOString(), t, type, slide, '"' + String(target).replace(/"/g, '""') + '"'].join(','));
    }
  }
  return new Response('\ufeff' + lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="ai4hs-${room}.csv"`, 'cache-control': 'no-store' } });
}

export async function onRequestGet({ request, env }) {
  const kv = env.AI4HS_KV; if (!kv) return noKV();
  const url = new URL(request.url);
  const room = roomOf(url);
  if (url.searchParams.get('export') === 'csv') return exportCsv(kv, room);
  const keys = await listAll(kv, `p:${room}:`);
  const rows = keys.map(k => ({ seat: +k.name.split(':')[2], ...(k.metadata || {}) })).filter(r => r.slide).sort((a, b) => a.seat - b.seat);
  return json({ rows });
}

export async function onRequestPost({ request, env }) {
  const kv = env.AI4HS_KV; if (!kv) return noKV();
  let d; try { d = JSON.parse((await request.text()).slice(0, 200000)); } catch (e) { return json({ error: 'bad' }, 400); }
  const room = roomOf(new URL(request.url));
  const seat = parseInt(d.seat, 10);
  // 조별 진행: seat = 조×10 + 조 안 번호 (예: 23 = 2조 3번)
  if (!(seat >= 11 && seat <= 99 && seat % 10 !== 0)) return json({ error: 'bad' }, 400);
  const jobs = [];
  if (d.status != null) {
    // status: done(다음으로) · stuck(어려워요) · clear(선생님이 해결 표시) · view(지금 보는 장만 바꿈)
    // cur = 학생 화면에 지금 떠 있는 장, slide = 버튼을 누른 장. st = 어려워요 기록 [장, 누른 시각(ms), 해결 시각(ms)]
    const slide = parseInt(d.slide, 10), status = String(d.status);
    const cur = parseInt(d.cur ?? d.slide, 10);
    if (!(slide >= 1 && slide <= 40) || !(cur >= 1 && cur <= 40) || !['done', 'stuck', 'clear', 'view'].includes(status)) return json({ error: 'bad' }, 400);
    const key = `p:${room}:${seat}`;
    const old = (await kv.getWithMetadata(key)).metadata || {};
    const now = Date.now(), iso = new Date(now).toISOString();
    let st = Array.isArray(old.st) ? old.st.slice(-12) : [];
    let meta;
    if (status === 'view') {
      meta = { ...old, cur, seen_at: iso };
      if (!old.slide) meta = { ...meta, slide: cur, status: 'view', updated_at: iso };
    } else if (status === 'clear') {
      st = st.map((e, i) => (i === st.length - 1 && !e[2]) ? [e[0], e[1], now] : e);
      meta = { ...old, slide: old.slide || slide, cur: old.cur || slide, status: 'clear', updated_at: iso };
    } else {
      if (status === 'stuck') st.push([slide, now]);
      else st = st.map(e => (!e[2] && e[0] <= slide) ? [e[0], e[1], now] : e);
      meta = { slide, cur, status, updated_at: iso, seen_at: iso };
    }
    meta.st = st;
    jobs.push(kv.put(key, '', { metadata: meta, expirationTtl: TTL }));
  }
  const log = cleanLog(d.log);
  if (log && log.length) {
    const start = Math.max(0, Math.floor(+d.start || 0));
    jobs.push(kv.put(`lg:${room}:${seat}`, JSON.stringify({ start, log }), { expirationTtl: LOG_TTL }));
  }
  await Promise.all(jobs);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const kv = env.AI4HS_KV; if (!kv) return noKV();
  const room = roomOf(new URL(request.url));
  const keys = await listAll(kv, `p:${room}:`);
  await Promise.all(keys.map(k => kv.delete(k.name)));
  return json({ ok: true });
}
