create function public.restrict_signup_domains(event jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when (event #>> '{user,email}') ~* '^[^@[:space:]]+@(gmail|yahoo|hotmail)[.]com$'
      then '{}'::jsonb
    else jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Sign up with a gmail.com, yahoo.com or hotmail.com email address.'
    ))
  end
$$;

revoke execute on function public.restrict_signup_domains(jsonb) from public, anon, authenticated, service_role;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.restrict_signup_domains(jsonb) to supabase_auth_admin;
