create or replace function public.restrict_signup_domains(event jsonb)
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
      'message', 'Please use a different email address, such as Gmail, to sign up.'
    ))
  end
$$;
