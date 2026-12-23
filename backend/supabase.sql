-- Petition, sign-in, referrals, letters, leaderboard and nation levels for the Global Debt Reset site.
-- Run once in the Supabase SQL editor. site/README.md has the rest of the setup.
--
-- A signature belongs to a signed-in account whose email Supabase has confirmed, so one confirmed
-- email is one signature. Visitors can only call the functions below, never read the tables.

create table if not exists public.signatures (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  signed_at    timestamptz not null default now(),
  statement    text not null default '2026-12',  -- which petition wording they signed
  name         text not null check (char_length(name) between 3 and 120),
  country      char(2) not null check (country ~ '^[A-Z]{2}$'),
  postal_code  text not null check (char_length(postal_code) between 2 and 80),
  affirmed     boolean not null check (affirmed), -- real name, resident or citizen, 16+, only signature
  stance       text not null check (stance in ('interested', 'approve')),
  role         text not null default 'citizen' check (role in ('citizen', 'local', 'state', 'legislator', 'minister', 'head')),
  office       text check (char_length(office) <= 200),
  verified     boolean not null default false,   -- set by hand once an official's identity is checked
  show_name    boolean not null default false,   -- opted in to the leaderboard
  referral_no  bigint unique,
  referred_by  uuid references public.signatures (user_id) on delete set null,
  check (role = 'citizen' or office is not null)
);
create index if not exists signatures_referrer on public.signatures (referred_by);
create index if not exists signatures_country on public.signatures (country);

create table if not exists public.letters (
  user_id  uuid not null references public.signatures (user_id) on delete cascade,
  country  char(2) not null check (country ~ '^[A-Z]{2}$'),
  official text not null check (char_length(official) between 2 and 200),
  sent_at  timestamptz not null default now(),   -- self-reported by the signer
  primary key (user_id, country, official)
);

create sequence if not exists public.referral_numbers;

alter table public.signatures enable row level security;
alter table public.letters enable row level security;
revoke all on public.signatures, public.letters from public, anon, authenticated;
revoke all on sequence public.referral_numbers from public, anon, authenticated;

-- One place for the scoring rules. The page shows the same numbers from site/js/config.js.
create or replace view public.scores as
select s.user_id,
  (case s.stance when 'approve' then 100 else 50 end)
    + 150 * least(coalesce(l.n, 0), 10) + coalesce(r.points, 0) as points,
  coalesce(r.people, 0) as referrals, coalesce(r.officials, 0) as officials
from public.signatures s
left join (select user_id, count(*) n from public.letters group by user_id) l using (user_id)
left join (
  select referred_by, count(*) people, count(*) filter (where verified and role <> 'citizen') officials,
    sum(250 + case when verified then case role when 'head' then 100000 when 'minister' then 50000
      when 'legislator' then 25000 when 'state' then 5000 when 'local' then 2500 else 0 end else 0 end) points
  from public.signatures where referred_by is not null group by referred_by
) r on r.referred_by = s.user_id;
revoke all on public.scores from public, anon, authenticated;

-- ---------- For the signed-in person

create or replace function public.my_progress() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'name', s.name, 'country', s.country, 'stance', s.stance, 'role', s.role, 'verified', s.verified,
    'show_name', s.show_name, 'referral_no', s.referral_no,
    'points', p.points, 'referrals', p.referrals, 'officials', p.officials,
    'rank', (select count(*) + 1 from public.scores o where o.points > p.points),
    'activity', (select coalesce(json_agg(a order by a.at desc), '[]') from (
      select * from (
        select 'signed' as kind, null::text as detail, s.signed_at as at
        union all select 'letter', l.official, l.sent_at from public.letters l where l.user_id = s.user_id
        union all select 'referral', r.country::text, r.signed_at from public.signatures r where r.referred_by = s.user_id
      ) every order by at desc limit 50) a))
  from public.signatures s join public.scores p using (user_id) where s.user_id = auth.uid()
$$;

create or replace function public.sign_petition(
  p_name text, p_country text, p_postal text, p_affirmed boolean, p_stance text,
  p_role text default 'citizen', p_office text default null, p_show_name boolean default false, p_ref bigint default null
) returns json language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirm your email address first';
  end if;
  insert into public.signatures (user_id, name, country, postal_code, affirmed, stance, role, office, show_name, referred_by)
  values (auth.uid(), trim(p_name), upper(p_country), trim(p_postal), p_affirmed, p_stance, coalesce(p_role, 'citizen'),
          nullif(trim(p_office), ''), coalesce(p_show_name, false),
          (select user_id from public.signatures where referral_no = p_ref))
  on conflict (user_id) do nothing;
  return public.my_progress();
end $$;

create or replace function public.update_signature(p_stance text default null, p_show_name boolean default null) returns json
language plpgsql security definer set search_path = '' as $$
begin
  update public.signatures set stance = coalesce(p_stance, stance), show_name = coalesce(p_show_name, show_name)
  where user_id = auth.uid();
  return public.my_progress();
end $$;

-- Numbers go up by one for each person who generates a link. Only signers can have one.
create or replace function public.claim_referral() returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.signatures where user_id = auth.uid() and referral_no is null for update;
  if found then
    update public.signatures set referral_no = nextval('public.referral_numbers') where user_id = auth.uid();
  end if;
  return public.my_progress();
end $$;

create or replace function public.record_letter(p_country text, p_official text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.letters (user_id, country, official) values (auth.uid(), upper(p_country), trim(p_official))
  on conflict do nothing;
  return public.my_progress();
end $$;

create or replace function public.withdraw_signature() returns void
language sql security definer set search_path = '' as $$
  delete from public.signatures where user_id = auth.uid()
$$;

-- ---------- Public: counts, opted-in names shortened to "Ann L.", and checked officials

create or replace function public.leaderboard() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(t), '[]') from (
    select rank() over (order by p.points desc) as rank,
      split_part(s.name, ' ', 1) || coalesce(' ' || left(nullif(regexp_replace(s.name, '^.*\s', ''), s.name), 1) || '.', '') as name,
      s.country, p.points, p.referrals
    from public.signatures s join public.scores p using (user_id)
    where s.show_name order by p.points desc, s.signed_at limit 25) t
$$;

create or replace function public.nation_progress() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(t), '[]') from (
    select country, count(*) as signatures,
      count(*) filter (where verified and role <> 'citizen') as officials,
      -- must match levelOf() in site/js/config.js
      coalesce(max(case when not verified then 0 when role = 'head' and stance = 'approve' then 3
        when role in ('head', 'minister') then 2 when role <> 'citizen' then 1 else 0 end), 0) as official_level
    from public.signatures group by country) t
$$;

create or replace function public.supporters() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(t), '[]') from (
    select name, office, role, country, stance, signed_at from public.signatures
    where verified and role <> 'citizen'
    order by array_position(array['head','minister','legislator','state','local'], role), signed_at limit 100) t
$$;

create or replace function public.petition_totals() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('signatures', count(*), 'countries', count(distinct country),
    'points', coalesce((select sum(points) from public.scores), 0)) from public.signatures
$$;

revoke execute on function public.my_progress(), public.sign_petition(text, text, text, boolean, text, text, text, boolean, bigint),
  public.update_signature(text, boolean), public.claim_referral(), public.record_letter(text, text), public.withdraw_signature(),
  public.leaderboard(), public.nation_progress(), public.supporters(), public.petition_totals() from public, anon, authenticated;
grant execute on function public.my_progress(), public.sign_petition(text, text, text, boolean, text, text, text, boolean, bigint),
  public.update_signature(text, boolean), public.claim_referral(), public.record_letter(text, text), public.withdraw_signature() to authenticated;
grant execute on function public.leaderboard(), public.nation_progress(), public.supporters(), public.petition_totals() to anon, authenticated;
