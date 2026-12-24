begin;

create function public.verify_registration(p_reference uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object('registrationId', r.registration_code, 'paymentStatus', p.status)
  from public.registrations r
  join public.payments p on p.registration_id = r.id
  where r.verification_reference = p_reference;
$$;

revoke execute on function public.verify_registration(uuid) from public, anon, authenticated;
grant execute on function public.verify_registration(uuid) to service_role;

commit;
