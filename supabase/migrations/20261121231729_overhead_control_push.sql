-- Only version counters are broadcast. The authoritative state stays private.
create or replace function overhead_private.broadcast_control_change()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
 if old.value->'revision' is distinct from new.value->'revision'
    or old.value->'refreshVersion' is distinct from new.value->'refreshVersion'
    or old.value->'commandSeq' is distinct from new.value->'commandSeq' then
  perform realtime.send(
   jsonb_build_object('revision',new.value->'revision','refreshVersion',new.value->'refreshVersion','generation',new.generation),
   'changed',coalesce(tg_argv[0],'overhead-settings-v1'),false
  );
 end if;
 return new;
end;
$$;
revoke all on function overhead_private.broadcast_control_change() from public,anon,authenticated;
grant execute on function overhead_private.broadcast_control_change() to service_role;
drop trigger if exists overhead_control_push on overhead_private.control_state;
create trigger overhead_control_push after update on overhead_private.control_state
 for each row execute function overhead_private.broadcast_control_change('overhead-settings-v1');
