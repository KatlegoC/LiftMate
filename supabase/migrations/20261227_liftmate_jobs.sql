create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'liftmate_jobs_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'liftmate_jobs_secret',
      'Shared secret pg_cron sends to the jobs Edge Function'
    );
  end if;
end;
$$;

create or replace function private.call_liftmate_job(job text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'liftmate_jobs_secret';
  if secret is null then
    raise exception 'liftmate_jobs_secret is missing from vault';
  end if;
  return net.http_post(
    url := 'https://elsrprjtwofegfhrfycr.supabase.co/functions/v1/jobs?job=' || job,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-jobs-secret', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function private.call_liftmate_job(text) from public, anon, authenticated;

create or replace function public.liftmate_jobs_secret_matches(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(candidate, '') <> ''
    and exists (
      select 1 from vault.decrypted_secrets
      where name = 'liftmate_jobs_secret' and decrypted_secret = candidate
    );
$$;

revoke all on function public.liftmate_jobs_secret_matches(text) from public, anon, authenticated;
grant execute on function public.liftmate_jobs_secret_matches(text) to service_role;
