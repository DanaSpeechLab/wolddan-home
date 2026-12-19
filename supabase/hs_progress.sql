-- 충남기계공고 AI 체험 연수 · 학생 진행 현황판 (wolddan 프로젝트)
-- 자리 번호별 마지막 상태 1행. 이름·기기 정보는 저장하지 않는다. 3일 지난 행은 쓰기 때 지운다.
-- 표는 RLS를 켜고 anon 정책을 두지 않는다. 바깥에서는 아래 함수로만 다룬다.
create table if not exists public.hs_progress (
  room text not null,
  seat int not null check (seat between 1 and 40),
  slide int not null check (slide between 1 and 40),
  status text not null check (status in ('done','stuck','clear')),
  updated_at timestamptz not null default now(),
  primary key (room, seat)
);
comment on table public.hs_progress is 'AI 체험 연수 진행 현황판. 자리 번호별 마지막 상태 1행. 이름 없음. 3일 지나면 지움.';
alter table public.hs_progress enable row level security;
revoke all on public.hs_progress from anon, authenticated;

create or replace function public.hs_progress_set(p_room text, p_seat int, p_slide int, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_room !~ '^[a-z0-9-]{3,32}$' or p_seat not between 1 and 40 or p_slide not between 1 and 40
     or p_status not in ('done','stuck','clear') then
    raise exception 'bad_input' using errcode = 'P0001';
  end if;
  delete from hs_progress where updated_at < now() - interval '3 days';
  insert into hs_progress(room, seat, slide, status, updated_at)
  values (p_room, p_seat, p_slide, p_status, now())
  on conflict (room, seat) do update set slide = excluded.slide, status = excluded.status, updated_at = now();
end $$;

create or replace function public.hs_progress_board(p_room text)
returns table(seat int, slide int, status text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select seat, slide, status, updated_at from hs_progress where room = p_room order by seat
$$;

create or replace function public.hs_progress_reset(p_room text)
returns void language sql security definer set search_path = public as $$
  delete from hs_progress where room = p_room
$$;

revoke all on function public.hs_progress_set(text,int,int,text), public.hs_progress_board(text), public.hs_progress_reset(text) from public;
grant execute on function public.hs_progress_set(text,int,int,text), public.hs_progress_board(text), public.hs_progress_reset(text) to anon, authenticated;
