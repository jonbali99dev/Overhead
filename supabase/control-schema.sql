-- Server-only state. The browser never receives the Supabase credential or lease hashes.
create schema if not exists overhead_private;
revoke all on schema overhead_private from public, anon, authenticated;
grant usage on schema overhead_private to service_role;
create table if not exists overhead_private.control_state (
 id boolean primary key default true check(id), generation bigint not null default 0,
 value jsonb not null check(jsonb_typeof(value)='object')
);
alter table overhead_private.control_state enable row level security;
do $$ begin
 if not exists (select 1 from pg_policies where schemaname='overhead_private' and tablename='control_state' and policyname='overhead_server_only') then
  create policy overhead_server_only on overhead_private.control_state for all to service_role using(true) with check(true);
 end if;
end $$;
revoke all on overhead_private.control_state from public, anon, authenticated;
grant select,update on overhead_private.control_state to service_role;
insert into overhead_private.control_state(id,value) values(true,'{"revision":0,"settings":null,"metro":null,"lease":null,"commandSeq":0,"commands":[],"clients":{}}') on conflict do nothing;
create or replace function public.overhead_read() returns jsonb
 language sql security invoker set search_path='' stable
 as $$ select jsonb_build_object('generation',generation,'value',value) from overhead_private.control_state where id=true $$;
create or replace function public.overhead_compare_swap(p_generation bigint,p_value jsonb) returns boolean
 language plpgsql security invoker set search_path=''
 as $$ begin
 if jsonb_typeof(p_value)<>'object' or pg_column_size(p_value)>1000000 then raise exception 'Invalid state';end if;
 update overhead_private.control_state set value=p_value,generation=generation+1 where id=true and generation=p_generation;
 return found;
 end; $$;
revoke all on function public.overhead_read() from public,anon,authenticated;
revoke all on function public.overhead_compare_swap(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.overhead_read() to service_role;
grant execute on function public.overhead_compare_swap(bigint,jsonb) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('overhead-media','overhead-media',false,262144000,array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml','video/mp4','video/webm','video/quicktime'])
 on conflict(id) do nothing;
