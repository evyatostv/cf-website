-- Email step-up is staged off until both current clients and the installer are verified.
create table if not exists public.email_step_up_config (
  id boolean primary key default true check (id),
  enforced boolean not null default false
);
insert into public.email_step_up_config (id, enforced) values (true, false) on conflict (id) do nothing;
alter table public.email_step_up_config enable row level security;
revoke all on public.email_step_up_config from anon, authenticated;

create table if not exists public.email_step_up_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  code_hash text,
  sent_at timestamptz,
  expires_at timestamptz,
  attempts integer not null default 0,
  day_key date not null default (now() at time zone 'utc')::date,
  day_send_count integer not null default 0,
  verified_at timestamptz,
  primary key (user_id, session_id)
);
create index if not exists email_step_up_expiry_idx on public.email_step_up_sessions (expires_at);
alter table public.email_step_up_sessions enable row level security;
revoke all on public.email_step_up_sessions from anon, authenticated;

create or replace function public.email_step_up_enforced() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select enforced from public.email_step_up_config where id), false)
$$;
revoke all on function public.email_step_up_enforced() from public;
grant execute on function public.email_step_up_enforced() to authenticated, service_role;

create or replace function public.email_step_up_verified() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.email_step_up_sessions s
    where s.user_id = (select auth.uid())
      and s.session_id = nullif((select auth.jwt() ->> 'session_id'), '')::uuid
      and s.verified_at is not null
      and ((select auth.jwt() ->> 'aal') = 'aal2' or not exists (
        select 1 from auth.mfa_factors f where f.user_id = s.user_id
          and f.factor_type = 'totp' and f.status = 'verified'
      ))
  )
$$;
revoke all on function public.email_step_up_verified() from public;
grant execute on function public.email_step_up_verified() to authenticated, service_role;

-- Restrictive policies combine with each table's existing permissive policies.
-- Avoid touching auth/bootstrap tables. The switch remains OFF until live audit.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'user_access', 'purchases', 'orders',
    'deletion_requests', 'policy_acceptances', 'email_campaign_events', 'email_campaign_contacts'] loop
    if to_regclass('public.' || t) is not null then
      execute format('create policy email_step_up_gate on public.%I as restrictive for all to authenticated using (not public.email_step_up_enforced() or public.email_step_up_verified()) with check (not public.email_step_up_enforced() or public.email_step_up_verified())', t);
    end if;
  end loop;
end $$;

-- The service role alone creates/verifies challenges. A password-only client
-- cannot mark its own session verified or inspect any code hash.
create or replace function public.begin_email_step_up(p_user uuid, p_session uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare previous timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 0));
  if exists (select 1 from public.email_step_up_sessions where user_id = p_user
    and sent_at > now() - interval '60 seconds') then return false; end if;
  if (select coalesce(sum(day_send_count), 0) from public.email_step_up_sessions
    where user_id = p_user and day_key = (now() at time zone 'utc')::date) >= 15 then return false; end if;
  select sent_at into previous from public.email_step_up_sessions
    where user_id = p_user and session_id = p_session for update;
  if exists (select 1 from public.email_step_up_sessions
    where user_id = p_user and session_id = p_session and verified_at is not null) then return false; end if;
  if previous is not null and previous > now() - interval '60 seconds' then return false; end if;
  insert into public.email_step_up_sessions (user_id, session_id, code_hash, sent_at, expires_at, attempts, verified_at, day_key, day_send_count)
    values (p_user, p_session, p_hash, now(), now() + interval '5 minutes', 0, null, (now() at time zone 'utc')::date, 1)
    on conflict (user_id, session_id) do update set
      code_hash = excluded.code_hash, sent_at = excluded.sent_at,
      expires_at = excluded.expires_at, attempts = 0, verified_at = null,
      day_send_count = case when public.email_step_up_sessions.day_key = excluded.day_key
        then public.email_step_up_sessions.day_send_count + 1 else 1 end,
      day_key = excluded.day_key;
  return true;
end $$;
revoke all on function public.begin_email_step_up(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.begin_email_step_up(uuid, uuid, text) to service_role;

create or replace function public.verify_email_step_up(p_user uuid, p_session uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare row_data public.email_step_up_sessions%rowtype;
begin
  select * into row_data from public.email_step_up_sessions
    where user_id = p_user and session_id = p_session for update;
  if not found or row_data.verified_at is not null or row_data.expires_at <= now()
      or row_data.attempts >= 6 then return false; end if;
  update public.email_step_up_sessions set attempts = attempts + 1
    where user_id = p_user and session_id = p_session;
  if row_data.code_hash <> p_hash then return false; end if;
  update public.email_step_up_sessions set verified_at = now(), code_hash = null
    where user_id = p_user and session_id = p_session;
  return true;
end $$;
revoke all on function public.verify_email_step_up(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.verify_email_step_up(uuid, uuid, text) to service_role;
