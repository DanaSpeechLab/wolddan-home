// 충남기계공고 AI 체험 연수 · 학생 결과물 캡처 올리기 (Cloudflare Pages Functions + KV)
// 학생: POST {seat, slide, data:'data:image/jpeg;base64,...'}  (학생 화면에서 줄여서 JPEG로 보냄)
// 선생님 현황판: GET ?room= → 목록, GET ?room=&key= → 그림, DELETE ?room=&key= → 한 장 지우기
// 이름은 받지 않는다(조·번호만). 키 img:<room>:<seat>:<ms>, 30일 뒤 자동 삭제. 회원 DB와 따로 둔다.
// 보기·지우기는 선생님 열쇠가 있어야 한다: Pages 환경 변수 AI4HS_TEACHER 에 정한 값과 ?t= 가 같아야 함.
// 이 변수가 없으면 아무도 볼 수 없다(올리기만 됨). 학생 화면은 열쇠 없이 올리기만 한다.

const TTL = 60 * 60 * 24 * 30;
const MAX = 1_500_000; // 줄인 JPEG 한 장 최대 1.5MB
const roomOf = url => ((url.searchParams.get('room') || 'cmh-1221').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32)) || 'cmh-1221';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const noKV = () => json({ error: 'no_kv' }, 503);
const keyOk = (room, key) => typeof key === 'string' && key.startsWith(`img:${room}:`) && /^img:[a-z0-9-]+:\d{2}:\d{10,14}$/.test(key);

async function listAll(kv, prefix) {
  const out = []; let cursor;
  do { const r = await kv.list({ prefix, cursor }); out.push(...r.keys); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return out;
}

const teacherOk = (env, url) => !!env.AI4HS_TEACHER && url.searchParams.get('t') === env.AI4HS_TEACHER;

export async function onRequestGet({ request, env }) {
  const kv = env.AI4HS_KV; if (!kv) return noKV();
  const url = new URL(request.url), room = roomOf(url), key = url.searchParams.get('key');
  if (!env.AI4HS_TEACHER) return json({ error: 'no_teacher_key' }, 403);
  if (!teacherOk(env, url)) return json({ error: 'teacher_only' }, 401);
  if (key) {
    if (!keyOk(room, key)) return json({ error: 'bad' }, 400);
    const buf = await kv.get(key, 'arrayBuffer');
    if (!buf) return json({ error: 'gone' }, 404);
    const p = key.split(':');
    const name = `${room}_${Math.floor(p[2] / 10)}조${p[2] % 10}번_${p[3]}.jpg`;
    return new Response(buf, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600', 'content-disposition': `inline; filename="${encodeURIComponent(name)}"` } });
  }
  const keys = await listAll(kv, `img:${room}:`);
  const items = keys.map(k => ({ key: k.name, ...(k.metadata || {}) })).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  return json({ items });
}

export async function onRequestPost({ request, env }) {
  const kv = env.AI4HS_KV; if (!kv) return noKV();
  const room = roomOf(new URL(request.url));
  let d; try { d = JSON.parse(await request.text()); } catch (e) { return json({ error: 'bad' }, 400); }
  const seat = parseInt(d.seat, 10), slide = parseInt(d.slide, 10);
  if (!(seat >= 11 && seat <= 99 && seat % 10 !== 0) || !(slide >= 1 && slide <= 40)) return json({ error: 'bad' }, 400);
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(d.data || ''));
  if (!m) return json({ error: 'bad' }, 400);
  const bin = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0));
  if (bin.length > MAX || bin[0] !== 0xFF || bin[1] !== 0xD8) return json({ error: 'bad' }, 400);
  const ts = Date.now();
  await kv.put(`img:${room}:${seat}:${ts}`, bin, { metadata: { seat, slide, ts, size: bin.length }, expirationTtl: TTL });
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const kv = env.AI4HS_KV; if (!kv) return noKV();
  const url = new URL(request.url), room = roomOf(url), key = url.searchParams.get('key');
  if (!teacherOk(env, url)) return json({ error: 'teacher_only' }, 401);
  if (!keyOk(room, key)) return json({ error: 'bad' }, 400);
  await kv.delete(key);
  return json({ ok: true });
}
