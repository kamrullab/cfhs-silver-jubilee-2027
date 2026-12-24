begin;

create function public.registration_card_snapshot(p_key uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.registration_code,
    'verificationReference', r.verification_reference,
    'fullName', r.full_name,
    'maskedMobile', left(r.mobile_e164, 4) || '••••' || right(r.mobile_e164, 3),
    'email', r.email,
    'category', r.category,
    'batch', b.passing_year::text,
    'shirt', r.shirt_size,
    'guests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', g.full_name, 'relationship', g.relationship, 'shirt', g.shirt_size
      ) order by g.id)
      from public.registration_guests g where g.registration_id = r.id
    ), '[]'::jsonb),
    'registrationFee', r.registration_fee_minor,
    'guestFee', r.guest_fee_minor,
    'shirtFee', r.shirt_fee_minor,
    'contributions', r.contributions_minor,
    'total', r.total_minor,
    'paymentMethod', m.label_bn,
    'paymentStatus', p.status,
    'registeredAt', r.created_at,
    'committeeContact', 'রজতজয়ন্তী উদযাপন কমিটি'
  )
  from public.registrations r
  join public.payments p on p.registration_id = r.id
  join public.payment_methods m on m.code = p.method_code
  left join public.batches b on b.id = r.batch_id
  where r.idempotency_key = p_key;
$$;

revoke execute on function public.registration_card_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.registration_card_snapshot(uuid) to service_role;

commit;
