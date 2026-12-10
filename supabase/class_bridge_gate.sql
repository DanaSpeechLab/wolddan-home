-- 클래스 브릿지 비밀번호 입장 + 행동 기록 (wolddan 프로젝트)
-- 표 3개는 RLS를 켜고 anon 정책을 두지 않는다. 바깥에서는 아래 함수로만 다룬다.
-- 관리자(대시보드·비밀번호 변경)는 contact@wolddan.com 로그인 세션일 때만.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.cb_gate (
  id int primary key default 1 check (id = 1),
  pw_hash text not null,
  updated_at timestamptz not null default now()
);
comment on table public.cb_gate is '클래스 브릿지 입장 비밀번호(해시만). 행 1개.';

create table if not exists public.cb_visits (
  token uuid primary key default gen_random_uuid(),
  label text,              -- 입장 때 스스로 적은 이름표(선택). 비우면 null
  device text,             -- mobile / tablet / desktop
  browser text,            -- Chrome / Safari / Samsung / ... (버전 없음)
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
comment on table public.cb_visits is '클래스 브릿지 입장 1회 = 1행. IP·전체 UA·연락처는 저장하지 않음. 90일 뒤 삭제.';

create table if not exists public.cb_events (
  id bigint generated always as identity primary key,
  token uuid not null references public.cb_visits(token) on delete cascade,
  at timestamptz not null default now(),
  type text not null check (type in ('enter','view','click','beat','hide')),
  target text,             -- 화면 id 또는 버튼 이름(입력한 글자는 기록하지 않음)
  ms int                   -- beat: 이번 구간 동안 화면이 보였던 시간
);
create index if not exists cb_events_token_at on public.cb_events(token, at);
create index if not exists cb_events_at on public.cb_events(at);
comment on table public.cb_events is '클래스 브릿지 행동 기록: 입장·화면 전환·버튼 클릭·체류 박동. 90일 뒤 삭제.';

create table if not exists public.cb_gate_fails (
  at timestamptz not null default now()
);
comment on table public.cb_gate_fails is '틀린 비밀번호 시각만(무차별 대입 제한용).';

alter table public.cb_gate enable row level security;
alter table public.cb_visits enable row level security;
alter table public.cb_events enable row level security;
alter table public.cb_gate_fails enable row level security;
revoke all on public.cb_gate, public.cb_visits, public.cb_events, public.cb_gate_fails from anon, authenticated;

create or replace function public.cb_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'contact@wolddan.com'
$$;

-- 입장: 맞으면 새 방문 토큰, 틀리면 null. 10분에 30번 넘게 틀리면 잠시 막는다.
create or replace function public.cb_gate_enter(pw text, p_label text default null, p_device text default null, p_browser text default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare h text; t uuid;
begin
  if (select count(*) from cb_gate_fails where at > now() - interval '10 minutes') >= 30 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  select pw_hash into h from cb_gate where id = 1;
  if h is null or pw is null or crypt(pw, h) <> h then
    insert into cb_gate_fails default values;
    return null;
  end if;
  delete from cb_visits where created_at < now() - interval '90 days';
  delete from cb_gate_fails where at < now() - interval '1 day';
  insert into cb_visits(label, device, browser)
  values (nullif(left(btrim(coalesce(p_label,'')), 30), ''), left(p_device, 10), left(p_browser, 20))
  returning token into t;
  insert into cb_events(token, type, target) values (t, 'enter', null);
  return t;
end $$;

create or replace function public.cb_gate_check(p_token uuid) returns boolean
language sql security definer set search_path = public as $$
  update cb_visits set last_seen = now()
  where token = p_token and created_at > now() - interval '30 days'
  returning true
$$;

-- 행동 묶음 저장: [{type, target, ms, at}] 최대 60개
create or replace function public.cb_track(p_token uuid, p_events jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not exists (select 1 from cb_visits where token = p_token) then return 0; end if;
  insert into cb_events(token, at, type, target, ms)
  select p_token,
         least(now(), greatest(now() - interval '10 minutes', coalesce((e->>'at')::timestamptz, now()))),
         e->>'type', left(e->>'target', 60),
         least(greatest(coalesce((e->>'ms')::int, 0), 0), 120000)
  from jsonb_array_elements(case when jsonb_typeof(p_events) = 'array' then p_events else '[]'::jsonb end) with ordinality as x(e, i)
  where i <= 60 and e->>'type' in ('view','click','beat','hide');
  get diagnostics n = row_count;
  update cb_visits set last_seen = now() where token = p_token;
  return n;
end $$;

create or replace function public.cb_admin_set_password(pw text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not cb_is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if pw is null or length(pw) < 4 then raise exception 'too_short' using errcode = 'P0001'; end if;
  insert into cb_gate(id, pw_hash, updated_at) values (1, crypt(pw, gen_salt('bf')), now())
  on conflict (id) do update set pw_hash = excluded.pw_hash, updated_at = now();
  return true;
end $$;

-- 대시보드 자료: 기간 안의 방문과 행동, 비번 실패 수
create or replace function public.cb_admin_insights(p_since timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not cb_is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'visits', coalesce((select jsonb_agg(to_jsonb(v) - 'token' || jsonb_build_object('id', left(v.token::text, 8)) order by v.created_at desc)
                        from cb_visits v where v.created_at >= p_since), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', left(e.token::text, 8), 'at', e.at, 'type', e.type, 'target', e.target, 'ms', e.ms) order by e.at)
                        from cb_events e join cb_visits v on v.token = e.token where v.created_at >= p_since), '[]'),
    'fails', (select count(*) from cb_gate_fails where at >= greatest(p_since, now() - interval '1 day')),
    'pw_updated_at', (select updated_at from cb_gate where id = 1)
  );
end $$;

create or replace function public.cb_admin_clear() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not cb_is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from cb_visits where true; get diagnostics n = row_count; return n;
end $$;

revoke all on function public.cb_gate_enter(text,text,text,text), public.cb_gate_check(uuid), public.cb_track(uuid,jsonb),
  public.cb_admin_set_password(text), public.cb_admin_insights(timestamptz), public.cb_admin_clear(), public.cb_is_admin() from public;
grant execute on function public.cb_gate_enter(text,text,text,text), public.cb_gate_check(uuid), public.cb_track(uuid,jsonb) to anon, authenticated;
grant execute on function public.cb_admin_set_password(text), public.cb_admin_insights(timestamptz), public.cb_admin_clear(), public.cb_is_admin() to authenticated;

-- 2026-12-10 추가: 비밀번호 없이 열 때 방문 토큰을 바로 만든다(이용 기록용). 10분에 300건 넘게는 만들지 않는다.
create or replace function public.cb_visit_start(p_device text default null, p_browser text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if (select count(*) from cb_visits where created_at > now() - interval '10 minutes') >= 300 then return null; end if;
  delete from cb_visits where created_at < now() - interval '90 days';
  insert into cb_visits(label, device, browser) values (null, left(p_device, 10), left(p_browser, 20)) returning token into t;
  insert into cb_events(token, type, target) values (t, 'enter', null);
  return t;
end $$;
revoke all on function public.cb_visit_start(text,text) from public;
grant execute on function public.cb_visit_start(text,text) to anon, authenticated;
