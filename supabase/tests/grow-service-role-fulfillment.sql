-- Exercise the same restricted database role the payment callback uses.
-- The default integration fixture has no managed Supabase public-table grants.
begin;
grant all on all tables in schema public to service_role;
do $$
declare buyer uuid:=gen_random_uuid();
begin
  insert into auth.users(id,email) values (buyer,'bulk-role-fixture@example.invalid');
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  if has_table_privilege('service_role','auth.users','SELECT') then
    raise exception 'Service role must not read the auth.users table directly';
  end if;
end $$;

set local role service_role;
do $$
declare
  buyer uuid:=current_setting('request.jwt.claim.sub')::uuid;
  checkout jsonb;
  order_id uuid;
begin
  checkout:=public.open_grow_bulk_order(buyer,1,2);
  order_id:=(checkout->>'id')::uuid;
  if checkout->>'result' is distinct from 'NEW' or checkout->>'amount' is distinct from '269800'
    or (select o.status from public.orders o where o.id=order_id) is distinct from 'PENDING' then
    raise exception 'Expected a pending order for two computers at 269800 agorot';
  end if;
  perform set_config('clinicflow.qa.order_id',order_id::text,true);
  if public.fulfill_grow_order(order_id,'bulk-role-fixture','PAID',269800,'ILS','{}','synthetic-key') is distinct from 'PAID' then
    raise exception 'Callback could not settle the order as service_role';
  end if;
  if public.fulfill_grow_order(order_id,'bulk-role-fixture','PAID',269800,'ILS','{}','unused-key') is distinct from 'DUPLICATE' then
    raise exception 'Duplicate payment must not issue more seats';
  end if;
end $$;
reset role;

do $$
declare buyer uuid:=current_setting('request.jwt.claim.sub')::uuid;
begin
  if (select o.status from public.orders o where o.id=current_setting('clinicflow.qa.order_id')::uuid) is distinct from 'PAID'
    or (select count(*) from public.purchases p where p.user_id=buyer)<>1
    or not exists(select 1 from public.user_access a where a.user_id=buyer and a.is_active and a.expires_at is null)
  then raise exception 'Expected one paid purchase and permanent access'; end if;
end $$;

set local role authenticated;
do $$
declare n integer; token text; digest text; state text;
begin
  if public.my_desktop_license_summary() <> '{"total":2,"activated":0,"test":0,"testExpiresAt":null}'::jsonb then
    raise exception 'Two available seats should be visible in the authenticated dashboard';
  end if;
  for n in 1..3 loop
    token:=lpad(n::text,64,'0');
    digest:=encode(sha256(convert_to(token,'UTF8')),'hex');
    state:=public.resolve_paid_device('bulk-role-device-'||n,null,'claim',digest);
    if (state is not distinct from 'active')<>(n<=2) then raise exception 'Unexpected computer claim %: %',n,state; end if;
  end loop;
  if public.my_desktop_license_summary() <> '{"total":2,"activated":2,"test":0,"testExpiresAt":null}'::jsonb then
    raise exception 'Dashboard must show two active computers';
  end if;
end $$;
reset role;

do $$
begin
  if (select count(*) from public.claim_grow_receipts() r
    where r.order_id=current_setting('clinicflow.qa.order_id')::uuid and r.quantity=2 and r.amount=269800)<>1 then
    raise exception 'Expected one receipt for the two-license transaction';
  end if;
end $$;
rollback;
