begin;

create function public.registrations_for_verified_phone(p_phone text)
returns table (
  "registrationId" text, name text, batch smallint, "createdAt" timestamptz,
  "guestCount" bigint, "totalMinor" bigint, "paymentStatus" public.payment_status, "hasCard" boolean
)
language sql stable set search_path = '' as $$
  select r.registration_code, r.full_name, b.passing_year, r.created_at,
    (select count(*) from public.registration_guests g where g.registration_id = r.id),
    r.total_minor, p.status, c.registration_id is not null
  from public.registrations r
  join public.payments p on p.registration_id = r.id
  left join public.batches b on b.id = r.batch_id
  left join public.registration_cards c on c.registration_id = r.id
  where r.mobile_e164 = p_phone
  order by r.created_at desc, r.id desc;
$$;

revoke execute on function public.registrations_for_verified_phone(text) from public, anon, authenticated;
grant execute on function public.registrations_for_verified_phone(text) to service_role;

commit;
