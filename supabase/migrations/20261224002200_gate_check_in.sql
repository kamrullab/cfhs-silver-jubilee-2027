begin;

alter table public.attendance add column email_sent_at timestamptz;
grant select (id) on public.attendance to service_role;
grant update (email_sent_at) on public.attendance to service_role;

create function public.event_gate_check_in(p_actor uuid, p_code text, p_reference uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_registration public.registrations%rowtype;
  v_attendance public.attendance%rowtype;
  v_result jsonb;
begin
  perform public.require_event_staff(p_actor);
  if p_reference is not null then
    select * into v_registration from public.registrations r where r.verification_reference = p_reference;
  else
    select * into v_registration from public.registrations r where r.registration_code = p_code;
  end if;
  if not found then raise exception 'attendance_not_found'; end if;
  v_result := public.event_check_in(p_actor, v_registration.verification_reference, null);
  select * into strict v_attendance from public.attendance a
    where a.registration_id = v_registration.id and a.guest_id is null;
  return v_result || jsonb_build_object(
    'attendanceId', v_attendance.id,
    'registrationCode', v_registration.registration_code,
    'name', v_registration.full_name,
    'email', v_registration.email,
    'emailSent', v_attendance.email_sent_at is not null
  );
end;
$$;

revoke execute on function public.event_gate_check_in(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.event_gate_check_in(uuid,text,uuid) to service_role;

commit;
