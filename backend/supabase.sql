-- Petition, referrals and points for the Global Debt Reset site.
-- Run once in the Supabase SQL editor, then put the project URL and anon key in site/js/config.js.
-- Visitors can only call the functions below. They can never read the signatures table.

create table if not exists public.signatures (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 2 and 120),
  email       text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  country     char(2) not null check (country ~ '^[A-Z]{2}$'),
  stance      text not null check (stance in ('interested', 'approve')),
  role        text not null default 'citizen' check (role in ('citizen', 'local', 'state', 'national')),
  office      text check (char_length(office) <= 200),
  verified    boolean not null default false,  -- set by hand once an official's identity is checked
  letter_sent boolean not null default false,  -- self-reported by the signer
  code        text not null unique,            -- public, goes in referral links
  secret      uuid not null unique default gen_random_uuid(), -- private, stays on the signer's device
  referred_by uuid references public.signatures (id) on delete set null
);
create unique index if not exists signatures_email on public.signatures (lower(email));
create index if not exists signatures_referrer on public.signatures (referred_by);

alter table public.signatures enable row level security;
revoke all on public.signatures from public, anon, authenticated;

-- One place for the scoring rules. The page shows the same numbers from site/js/config.js.
create or replace function public.signature_points(p_id uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select (case s.stance when 'approve' then 100 else 50 end)
       + (case when s.letter_sent then 150 else 0 end)
       + coalesce((select sum(250 + case when r.verified then
             case r.role when 'national' then 25000 when 'state' then 5000 when 'local' then 2500 else 0 end
           else 0 end) from public.signatures r where r.referred_by = s.id), 0)
  from public.signatures s where s.id = p_id
$$;

create or replace function public.my_progress(p_secret uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'code', s.code, 'stance', s.stance, 'letter_sent', s.letter_sent,
    'points', public.signature_points(s.id),
    'referrals', (select count(*) from public.signatures r where r.referred_by = s.id),
    'officials', (select count(*) from public.signatures r where r.referred_by = s.id and r.verified and r.role <> 'citizen'))
  from public.signatures s where s.secret = p_secret
$$;

create or replace function public.sign_petition(
  p_name text, p_email text, p_country text, p_stance text,
  p_role text default 'citizen', p_office text default null, p_ref text default null
) returns json language plpgsql security definer set search_path = '' as $$
declare v_secret uuid;
begin
  insert into public.signatures (name, email, country, stance, role, office, code, referred_by)
  values (trim(p_name), lower(trim(p_email)), upper(p_country), p_stance, coalesce(p_role, 'citizen'),
          nullif(trim(p_office), ''), substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
          (select id from public.signatures where code = p_ref))
  on conflict (lower(email)) do nothing
  returning secret into v_secret;
  if v_secret is null then return json_build_object('status', 'already_signed'); end if;
  return json_build_object('status', 'signed', 'secret', v_secret, 'progress', public.my_progress(v_secret));
end $$;

create or replace function public.set_stance(p_secret uuid, p_stance text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  update public.signatures set stance = p_stance where secret = p_secret;
  return public.my_progress(p_secret);
end $$;

create or replace function public.record_letter(p_secret uuid) returns json
language plpgsql security definer set search_path = '' as $$
begin
  update public.signatures set letter_sent = true where secret = p_secret;
  return public.my_progress(p_secret);
end $$;

create or replace function public.petition_totals() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('signatures', count(*), 'approve', count(*) filter (where stance = 'approve'),
    'officials', count(*) filter (where verified and role <> 'citizen'),
    'countries', count(distinct country), 'points', coalesce(sum(public.signature_points(id)), 0))
  from public.signatures
$$;

revoke execute on function public.signature_points(uuid) from public, anon, authenticated;
revoke execute on function public.my_progress(uuid), public.set_stance(uuid, text), public.record_letter(uuid),
  public.petition_totals(), public.sign_petition(text, text, text, text, text, text, text) from public;
grant execute on function public.my_progress(uuid), public.set_stance(uuid, text), public.record_letter(uuid),
  public.petition_totals(), public.sign_petition(text, text, text, text, text, text, text) to anon, authenticated;
