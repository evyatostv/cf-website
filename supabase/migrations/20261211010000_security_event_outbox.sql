create table if not exists public.security_event_outbox (
  event_key text primary key,
  user_id uuid references auth.users(id) on delete set null,
  recipient text not null,
  event_type text not null,
  device_label text,
  occurred_at timestamptz not null default now(),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.security_event_outbox enable row level security;
revoke all on public.security_event_outbox from anon, authenticated;
create index if not exists security_event_pending_idx on public.security_event_outbox (next_attempt_at)
  where sent_at is null;

create or replace function public.queue_password_change_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.encrypted_password is distinct from new.encrypted_password and new.email is not null then
    insert into public.security_event_outbox (event_key, user_id, recipient, event_type)
    values ('password:' || new.id || ':' || pg_catalog.gen_random_uuid(), new.id, new.email, 'password_changed')
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists email_password_change_notice on auth.users;
create trigger email_password_change_notice after update of encrypted_password on auth.users
  for each row execute function public.queue_password_change_notice();

create or replace function public.queue_account_email_change_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.email is distinct from new.email then
    if old.email is not null then
      insert into public.security_event_outbox (event_key, user_id, recipient, event_type)
      values ('email:old:' || new.id || ':' || pg_catalog.gen_random_uuid(), new.id, old.email, 'email_changed')
      on conflict do nothing;
    end if;
    if new.email is not null then
      insert into public.security_event_outbox (event_key, user_id, recipient, event_type)
      values ('email:new:' || new.id || ':' || pg_catalog.gen_random_uuid(), new.id, new.email, 'email_changed')
      on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists email_account_change_notice on auth.users;
create trigger email_account_change_notice after update of email on auth.users
  for each row execute function public.queue_account_email_change_notice();

create or replace function public.queue_factor_change_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target_user uuid;
declare target_email text;
declare event_name text;
declare factor_id text;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'verified' then return old; end if;
    target_user := old.user_id; factor_id := old.id::text; event_name := 'mfa_disabled';
  elsif tg_op = 'INSERT' then
    if new.status <> 'verified' then return new; end if;
    target_user := new.user_id; factor_id := new.id::text; event_name := 'mfa_enabled';
  elsif new.status = 'verified' and old.status is distinct from new.status then
    target_user := new.user_id; factor_id := new.id::text; event_name := 'mfa_enabled';
  else return new;
  end if;
  select email into target_email from auth.users where id = target_user;
  if target_email is not null then
    insert into public.security_event_outbox (event_key, user_id, recipient, event_type)
    values ('mfa:' || factor_id || ':' || pg_catalog.gen_random_uuid() || ':' || event_name,
      target_user, target_email, event_name) on conflict do nothing;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists email_factor_change_notice on auth.mfa_factors;
create trigger email_factor_change_notice after insert or update or delete on auth.mfa_factors
  for each row execute function public.queue_factor_change_notice();

create or replace function public.queue_license_change_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare type_name text;
declare target_user uuid;
declare target_email text;
begin
  if tg_op = 'INSERT' then
    type_name := 'license_issued';
  elsif (to_jsonb(new)->>'is_active') is distinct from (to_jsonb(old)->>'is_active') then
    type_name := case when (to_jsonb(new)->>'is_active') = 'false'
      then 'license_revoked' else 'license_reactivated' end;
  elsif (to_jsonb(new)->>'machine_fingerprint') is distinct from (to_jsonb(old)->>'machine_fingerprint') then
    type_name := case when nullif(to_jsonb(old)->>'machine_fingerprint', '') is null
      then 'license_activated' else 'license_transferred' end;
  elsif (to_jsonb(new)->>'plan') is distinct from (to_jsonb(old)->>'plan') then
    type_name := 'license_changed';
  else return new;
  end if;
  target_user := (to_jsonb(new)->>'user_id')::uuid;
  select email into target_email from auth.users where id = target_user;
  if target_email is not null and target_email <> '' then
    insert into public.security_event_outbox (event_key, user_id, recipient, event_type)
    values ('license:' || target_user || ':' || pg_catalog.gen_random_uuid() || ':' || type_name,
      target_user, target_email, type_name) on conflict do nothing;
  end if;
  return new;
end $$;
do $$ begin
  if to_regclass('public.user_access') is not null then
    drop trigger if exists email_license_change_notice on public.user_access;
    create trigger email_license_change_notice after insert or update on public.user_access
      for each row execute function public.queue_license_change_notice();
  end if;
end $$;
