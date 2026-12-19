// 충남기계공고 AI 체험 연수 · 진행 현황판 API (Cloudflare Pages Functions)
// 학생: POST {seat, slide, status:'done'|'stuck'} / 선생님 현황판: GET, 해결 표시 POST status:'clear', 초기화 DELETE.
// 저장은 Supabase(wolddan) 표 hs_progress. 자리 번호·장 번호·상태만 두고 이름은 받지 않는다. supabase/hs_progress.sql 참고.
// 이 경로는 상위 _middleware.js 의 선택형 비밀번호 잠금을 그대로 탄다.
import { SB_URL, SB_KEY } from '../../../../_edu-auth.js';

const roomOf = url => ((url.searchParams.get('room') || 'cmh-1221').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32)) || 'cmh-1221';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function rpc(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const t = await r.text();
  let b = null; try { b = JSON.parse(t); } catch (e) {}
  return { ok: r.ok, body: b };
}

export async function onRequestGet({ request }) {
  const r = await rpc('hs_progress_board', { p_room: roomOf(new URL(request.url)) });
  return r.ok ? json({ rows: r.body || [] }) : json({ error: 'board' }, 502);
}

export async function onRequestPost({ request }) {
  let d; try { d = JSON.parse((await request.text()).slice(0, 500)); } catch (e) { return json({ error: 'bad' }, 400); }
  const seat = parseInt(d.seat, 10), slide = parseInt(d.slide, 10), status = String(d.status || '');
  if (!(seat >= 1 && seat <= 40) || !(slide >= 1 && slide <= 40) || !['done', 'stuck', 'clear'].includes(status)) return json({ error: 'bad' }, 400);
  const r = await rpc('hs_progress_set', { p_room: roomOf(new URL(request.url)), p_seat: seat, p_slide: slide, p_status: status });
  return r.ok ? json({ ok: true }) : json({ error: 'save' }, 502);
}

export async function onRequestDelete({ request }) {
  const r = await rpc('hs_progress_reset', { p_room: roomOf(new URL(request.url)) });
  return r.ok ? json({ ok: true }) : json({ error: 'reset' }, 502);
}
