-- The Grow Edge Function authenticates and verifies the capture before calling
-- this RPC as service_role. The RPC needs the customer's auth.users email,
-- which service_role must not be granted permission to read directly.
-- Keep the existing fixed search path and service-only execution boundary.
begin;
do $$
declare
  fn oid := 'public.fulfill_grow_order(uuid,text,text,integer,text,jsonb,text)'::regprocedure;
begin
  if not exists (
    select 1 from pg_proc p
    where p.oid = fn
      and md5(p.prosrc) = '9ef50c059a4863f183c1fa0467d45a3a'
      and pg_get_userbyid(p.proowner) = 'postgres'
      and p.proconfig = array['search_path=""']
      and p.proacl::text = '{postgres=X/postgres,service_role=X/postgres}'
  ) then
    raise exception 'Unexpected Grow fulfillment function or privileges; review before applying';
  end if;

  alter function public.fulfill_grow_order(uuid,text,text,integer,text,jsonb,text) security definer;

  if not exists (select 1 from pg_proc where oid = fn and prosecdef)
    or has_function_privilege('anon', fn, 'EXECUTE')
    or has_function_privilege('authenticated', fn, 'EXECUTE')
    or not has_function_privilege('service_role', fn, 'EXECUTE')
  then
    raise exception 'Grow fulfillment execution boundary failed';
  end if;
end $$;
commit;
