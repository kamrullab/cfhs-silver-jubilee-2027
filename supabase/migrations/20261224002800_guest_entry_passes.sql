begin;

alter table public.registration_guests
  add column verification_reference uuid not null default gen_random_uuid() unique;

create or replace function public.registration_card_snapshot(p_key uuid)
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
        'name', g.full_name, 'relationship', g.relationship, 'shirt', g.shirt_size,
        'verificationReference', g.verification_reference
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
    'paymentAutoApproved', p.status = 'verified' and p.auto_approved and not exists (
      select 1 from public.payment_review_log l where l.registration_id = p.registration_id
    ),
    'registeredAt', r.created_at,
    'committeeContact', 'রজতজয়ন্তী উদযাপন কমিটি'
  )
  from public.registrations r
  join public.payments p on p.registration_id = r.id
  join public.payment_methods m on m.code = p.method_code
  left join public.batches b on b.id = r.batch_id
  where r.idempotency_key = p_key;
$$;

create or replace function public.event_gate_check_in(p_actor uuid, p_code text, p_reference uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_registration public.registrations%rowtype;
  v_attendance public.attendance%rowtype;
  v_guest public.registration_guests%rowtype;
  v_result jsonb;
begin
  perform public.require_event_staff(p_actor);
  if p_reference is not null then
    select * into v_registration from public.registrations r where r.verification_reference = p_reference;
    if not found then
      select * into v_guest from public.registration_guests g where g.verification_reference = p_reference;
      if found then
        select * into v_registration from public.registrations r where r.id = v_guest.registration_id;
      end if;
    end if;
  else
    select * into v_registration from public.registrations r where r.registration_code = p_code;
  end if;
  if not found then raise exception 'attendance_not_found'; end if;
  v_result := public.event_check_in(p_actor, v_registration.verification_reference, v_guest.id);
  select * into strict v_attendance from public.attendance a
    where a.registration_id = v_registration.id and a.guest_id is not distinct from v_guest.id;
  return v_result || jsonb_build_object(
    'attendanceId', v_attendance.id,
    'registrationCode', v_registration.registration_code,
    'name', coalesce(v_guest.full_name, v_registration.full_name),
    'isGuest', v_guest.id is not null,
    'email', v_registration.email,
    'emailSent', v_attendance.email_sent_at is not null
  );
end;
$$;

commit;
