begin;

create table public.phone_search_limits (
  bucket text primary key,
  window_started_at timestamptz not null,
  requests integer not null check (requests > 0)
);
alter table public.phone_search_limits enable row level security;
revoke all on public.phone_search_limits from anon, authenticated;

create function public.search_phone_registration_summary(p_phone text, p_bucket text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_requests integer;
begin
  if p_phone is null or p_phone !~ '^\+8801[3-9][0-9]{8}$'
    or p_bucket is null or p_bucket !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_phone_lookup';
  end if;
  insert into public.phone_search_limits as limits(bucket, window_started_at, requests)
    values (p_bucket, now(), 1)
    on conflict (bucket) do update set
      requests = case when limits.window_started_at <= now() - interval '5 minutes' then 1
        else least(limits.requests + 1, 11) end,
      window_started_at = case when limits.window_started_at <= now() - interval '5 minutes'
        then now() else limits.window_started_at end
    returning requests into v_requests;
  if v_requests > 10 then return jsonb_build_object('limited', true); end if;

  return jsonb_build_object('registrations', coalesce((
    select jsonb_agg(jsonb_build_object('reference', 'CFHS-SJ27-•••' || right(r.registration_code, 3))
      order by r.created_at desc, r.id desc)
    from (
      select id, registration_code, created_at from public.registrations
      where mobile_e164 = p_phone order by created_at desc, id desc limit 50
    ) r
  ), '[]'::jsonb));
end;
$$;

revoke execute on function public.search_phone_registration_summary(text,text) from public, anon, authenticated;
grant execute on function public.search_phone_registration_summary(text,text) to service_role;

commit;
