-- =========================================================
-- School Voting System — Supabase SQL Schema (Idempotent)
-- =========================================================

create extension if not exists pgcrypto;

-- 1. ตารางงานประกวด
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  is_open boolean not null default true,
  show_scoreboard boolean not null default false,
  closes_at timestamptz,
  created_at timestamptz not null default now()
);

-- รองรับอัปเกรดตารางเดิมที่ยังไม่มีคอลัมน์ slug, show_scoreboard หรือ closes_at
alter table public.events add column if not exists slug text unique;
alter table public.events add column if not exists show_scoreboard boolean not null default false;
alter table public.events add column if not exists closes_at timestamptz;
update public.events
set slug = 'event-' || substr(id::text, 1, 6)
where slug is null;
alter table public.events alter column slug set not null;

-- 2. ตารางผู้เข้าประกวด
create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  candidate_no integer not null,
  name text not null,
  detail text,
  image_url text,
  created_at timestamptz not null default now(),
  constraint candidates_event_no_unique unique (event_id, candidate_no)
);

-- 3. ตารางนักเรียนผู้มีสิทธิ์โหวต
create table if not exists public.eligible_voters (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id text not null,
  verify_code text,
  classroom text,
  has_voted boolean not null default false,
  voted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint eligible_voters_event_student_unique unique (event_id, student_id)
);

-- 4. ตารางบันทึกคะแนนโหวต (1 คน / 1 งาน / 1 สิทธิ์)
create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  voter_id uuid not null references public.eligible_voters(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint votes_event_voter_unique unique (event_id, voter_id)
);

-- Indexes สำหรับความเร็วในการ Query / Scoreboard
create index if not exists idx_candidates_event_id on public.candidates (event_id, candidate_no);
create index if not exists idx_eligible_voters_event_voted on public.eligible_voters (event_id, has_voted);
create index if not exists idx_votes_event_candidate on public.votes (event_id, candidate_id);

-- 5. View สรุปคะแนนผู้เข้าประกวด
create or replace view public.candidate_scores as
select
  c.id,
  c.event_id,
  c.candidate_no,
  c.name,
  c.detail,
  c.image_url,
  coalesce(count(v.id), 0)::integer as total_votes
from public.candidates c
left join public.votes v
  on v.candidate_id = c.id
  and v.event_id = c.event_id
group by c.id, c.event_id, c.candidate_no, c.name, c.detail, c.image_url;

-- 6. เปิด RLS เพื่อไม่ให้หน้าเว็บอ่าน/เขียนตารางโดยตรง (Server Action ใช้ Service Role Key)
alter table public.events enable row level security;
alter table public.candidates enable row level security;
alter table public.eligible_voters enable row level security;
alter table public.votes enable row level security;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.candidate_scores to service_role;

-- 7. ฟังก์ชันโหวตแบบ Atomic Transaction (กันโหวตซ้ำ / Race Condition)
create or replace function public.cast_vote(
  p_event_id uuid,
  p_candidate_id uuid,
  p_student_id text,
  p_verify_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_open boolean;
  v_voter public.eligible_voters%rowtype;
  v_candidate_exists boolean;
begin
  -- ตรวจสถานะงานประกวด
  select is_open into v_is_open
  from public.events
  where id = p_event_id;

  if not found then
    return jsonb_build_object('success', false, 'error', 'ไม่พบงานประกวดนี้ในระบบ');
  end if;

  if not v_is_open then
    return jsonb_build_object('success', false, 'error', 'ขณะนี้ปิดรับโหวตแล้ว');
  end if;

  -- ตรวจว่าผู้เข้าประกวดอยู่ในงานนี้จริง
  select exists (
    select 1 from public.candidates
    where id = p_candidate_id and event_id = p_event_id
  ) into v_candidate_exists;

  if not v_candidate_exists then
    return jsonb_build_object('success', false, 'error', 'ไม่พบข้อมูลผู้เข้าประกวดที่เลือก');
  end if;

  -- ล็อกแถวนักเรียนเพื่อป้องกันการกดโหวตพร้อมกัน 2 เครื่อง
  select * into v_voter
  from public.eligible_voters
  where event_id = p_event_id
    and student_id = trim(p_student_id)
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'ไม่พบรหัสนักเรียนนี้ในรายชื่อผู้มีสิทธิ์โหวต');
  end if;

  if v_voter.has_voted then
    return jsonb_build_object('success', false, 'error', 'รหัสนักเรียนนี้ใช้สิทธิ์โหวตไปแล้ว');
  end if;

  -- ถ้ามีการกำหนด verify_code ในฐานข้อมูล จะบังคับตรวจรหัส 4 หลัก
  if nullif(trim(coalesce(v_voter.verify_code, '')), '') is not null then
    if trim(coalesce(p_verify_code, '')) <> trim(v_voter.verify_code) then
      return jsonb_build_object('success', false, 'error', 'รหัสยืนยัน 4 หลักไม่ถูกต้อง');
    end if;
  end if;

  -- บันทึกผลโหวตและตัดสิทธิ์
  insert into public.votes (event_id, candidate_id, voter_id)
  values (p_event_id, p_candidate_id, v_voter.id);

  update public.eligible_voters
  set has_voted = true,
      voted_at = now()
  where id = v_voter.id;

  return jsonb_build_object('success', true, 'message', 'บันทึกผลโหวตสำเร็จ');

exception
  when unique_violation then
    return jsonb_build_object('success', false, 'error', 'รหัสนักเรียนนี้ใช้สิทธิ์โหวตไปแล้ว');
end;
$$;

-- จำกัดสิทธิ์เรียก cast_vote เฉพาะ service_role เท่านั้น
revoke all on function public.cast_vote(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.cast_vote(uuid, uuid, text, text) to service_role;

-- 7b. ฟังก์ชันคัดลอกรายชื่อนักเรียนจากงานเดิมไปงานใหม่ (รีเซ็ตสถานะ has_voted เป็น false)
create or replace function public.copy_voters_between_events(
  p_source_event_id uuid,
  p_target_event_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer;
begin
  insert into public.eligible_voters (event_id, student_id, verify_code, classroom, has_voted)
  select p_target_event_id, student_id, verify_code, classroom, false
  from public.eligible_voters
  where event_id = p_source_event_id
  on conflict (event_id, student_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

revoke all on function public.copy_voters_between_events(uuid, uuid) from public, anon, authenticated;
grant execute on function public.copy_voters_between_events(uuid, uuid) to service_role;

-- 7c. ฟังก์ชันดึงตารางคะแนนโหวตของงานประกวด (สำหรับรายงาน Excel)
create or replace function public.get_event_score_report(p_event_id uuid)
returns table (
  candidate_no int,
  name text,
  detail text,
  total_votes bigint
)
language sql
security definer
set search_path = public
as $$
  select
    c.candidate_no,
    c.name,
    coalesce(c.detail, '') as detail,
    count(v.id) as total_votes
  from public.candidates c
  left join public.votes v
    on v.candidate_id = c.id
   and v.event_id = p_event_id
  where c.event_id = p_event_id
  group by c.id, c.candidate_no, c.name, c.detail
  order by total_votes desc, c.candidate_no asc;
$$;

-- 7d. ฟังก์ชันสรุปสถิติการมาใช้สิทธิ์แยกตามห้องเรียน (รองรับนักเรียนเกิน 1,000 คนไม่ตกหล่น)
create or replace function public.get_classroom_turnout(p_event_id uuid)
returns table (
  classroom text,
  total_students bigint,
  voted_count bigint,
  not_voted_count bigint,
  turnout_percent numeric
)
language sql
security definer
set search_path = public
as $$
  select
    coalesce(nullif(trim(ev.classroom), ''), 'ไม่ระบุห้องเรียน') as classroom,
    count(*) as total_students,
    count(*) filter (where ev.has_voted = true) as voted_count,
    count(*) filter (where coalesce(ev.has_voted, false) = false) as not_voted_count,
    round(
      (count(*) filter (where ev.has_voted = true)::numeric / nullif(count(*), 0)) * 100,
      2
    ) as turnout_percent
  from public.eligible_voters ev
  where ev.event_id = p_event_id
  group by 1
  order by 1 asc;
$$;

revoke all on function public.get_event_score_report(uuid) from public, anon, authenticated;
grant execute on function public.get_event_score_report(uuid) to service_role;

revoke all on function public.get_classroom_turnout(uuid) from public, anon, authenticated;
grant execute on function public.get_classroom_turnout(uuid) to service_role;

-- 7e. ฟังก์ชันล้างคะแนนทดสอบและคืนสิทธิ์ผู้โหวตแบบ Atomic Transaction
create or replace function public.reset_event_votes(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_open boolean;
  v_deleted_votes integer;
  v_reset_voters integer;
begin
  select is_open into v_is_open from public.events where id = p_event_id;
  if not found then
    return jsonb_build_object('success', false, 'error', 'ไม่พบข้อมูลงานประกวด');
  end if;

  if v_is_open = true then
    return jsonb_build_object('success', false, 'error', 'กรุณาปิดรับโหวตงานนี้ก่อนล้างคะแนน');
  end if;

  delete from public.votes where event_id = p_event_id;
  get diagnostics v_deleted_votes = row_count;

  update public.eligible_voters
  set has_voted = false, voted_at = null
  where event_id = p_event_id and has_voted = true;
  get diagnostics v_reset_voters = row_count;

  return jsonb_build_object(
    'success', true,
    'deleted_votes', v_deleted_votes,
    'reset_voters', v_reset_voters
  );
end;
$$;

revoke all on function public.reset_event_votes(uuid) from public, anon, authenticated;
grant execute on function public.reset_event_votes(uuid) to service_role;

-- 8. Storage Bucket สำหรับเก็บรูปผู้เข้าประกวด (WebP)
insert into storage.buckets (id, name, public)
values ('candidates', 'candidates', true)
on conflict (id) do nothing;

drop policy if exists "Public read candidate images" on storage.objects;
create policy "Public read candidate images"
on storage.objects for select
using (bucket_id = 'candidates');

-- 9. สร้างงานประกวดตั้งต้น 1 รายการ (หากยังไม่มี)
insert into public.events (title, slug, is_open)
select 'ประกวดดาว-เดือน ประจำปีการศึกษา 2569', 'star-2569', true
where not exists (select 1 from public.events);

-- 10. ตารางตั้งค่าโรงเรียน (ชื่อและโลโก้โรงเรียน)
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  school_name text not null default 'โรงเรียนวิทยาคม',
  logo_url text,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
grant all on table public.app_settings to service_role;

insert into public.app_settings (id, school_name)
values (1, 'โรงเรียนวิทยาคม')
on conflict (id) do nothing;

notify pgrst, 'reload schema';
