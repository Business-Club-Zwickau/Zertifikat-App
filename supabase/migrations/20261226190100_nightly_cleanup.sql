-- Every night at 2:17 (UTC) the database starts the deletion. Both extensions
-- are part of Supabase; the local test database does not have them.
do $$
begin
  if (select count(*) from pg_available_extensions where name in ('pg_cron', 'pg_net')) = 2 then
    create extension if not exists pg_cron with schema pg_catalog;
    create extension if not exists pg_net with schema extensions;
    perform cron.schedule('cleanup', '17 2 * * *', 'select private.start_cleanup()');
  end if;
end;
$$;
