begin;

alter table public.registration_guests
  add constraint registration_guests_registration_guest_unique unique (registration_id, id);

create table public.attendance (
  id bigint generated always as identity primary key,
  registration_id bigint not null references public.registrations(id),
  guest_id bigint,
  checked_in_by uuid not null references auth.users(id),
  checked_in_at timestamptz not null default now(),
  foreign key (registration_id, guest_id)
    references public.registration_guests(registration_id, id)
);
create unique index attendance_registrant_once on public.attendance(registration_id) where guest_id is null;
create unique index attendance_guest_once on public.attendance(guest_id) where guest_id is not null;
create index attendance_recent_idx on public.attendance(checked_in_at desc, id desc);
alter table public.attendance enable row level security;
revoke all on public.attendance from anon, authenticated;

create function public.require_event_staff(p_actor uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  perform 1 from public.admin_users a where a.user_id = p_actor and a.active
    and a.role in ('super_admin','event_manager');
  if not found then raise exception 'attendance_forbidden'; end if;
end;
$$;

create function public.event_attendance_lookup(p_actor uuid, p_reference uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_data jsonb;
begin
  perform public.require_event_staff(p_actor);
  select jsonb_build_object(
    'registrationCode', r.registration_code, 'name', r.full_name, 'batch', b.passing_year,
    'paymentStatus', p.status, 'checkedInAt', a.checked_in_at,
    'guests', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.full_name,
        'relationship', g.relationship, 'checkedInAt', ga.checked_in_at) order by g.id)
      from public.registration_guests g left join public.attendance ga on ga.guest_id = g.id
      where g.registration_id = r.id
    ), '[]'::jsonb)
  ) into v_data
  from public.registrations r
  left join public.batches b on b.id = r.batch_id
  left join public.payments p on p.registration_id = r.id
  left join public.attendance a on a.registration_id = r.id and a.guest_id is null
  where r.verification_reference = p_reference;
  if v_data is null then raise exception 'attendance_not_found'; end if;
  return v_data;
end;
$$;

create function public.event_check_in(p_actor uuid, p_reference uuid, p_guest_id bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_registration_id bigint;
  v_checked_at timestamptz;
  v_new boolean;
begin
  perform 1 from public.admin_users a where a.user_id = p_actor and a.active
    and a.role in ('super_admin','event_manager') for share;
  if not found then raise exception 'attendance_forbidden'; end if;
  select r.id into v_registration_id from public.registrations r
    where r.verification_reference = p_reference for key share;
  if not found then raise exception 'attendance_not_found'; end if;
  if p_guest_id is not null then
    perform 1 from public.registration_guests g where g.registration_id = v_registration_id and g.id = p_guest_id for key share;
    if not found then raise exception 'attendance_guest_not_found'; end if;
  end if;
  insert into public.attendance(registration_id, guest_id, checked_in_by)
    values (v_registration_id, p_guest_id, p_actor)
    on conflict do nothing returning checked_in_at into v_checked_at;
  v_new := found;
  if not v_new then
    select a.checked_in_at into v_checked_at from public.attendance a
      where a.registration_id = v_registration_id and a.guest_id is not distinct from p_guest_id;
  end if;
  return jsonb_build_object('created', v_new, 'checkedInAt', v_checked_at);
end;
$$;

create function public.event_attendance_summary(p_actor uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_event_staff(p_actor);
  return jsonb_build_object(
    'participants', (select count(*) from public.attendance where guest_id is null),
    'guests', (select count(*) from public.attendance where guest_id is not null),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(t) order by t."checkedInAt" desc, t.id desc)
      from (
        select a.id, r.registration_code as "registrationCode", coalesce(g.full_name, r.full_name) as name,
          a.checked_in_at as "checkedInAt", a.guest_id is not null as "isGuest"
        from public.attendance a
        join public.registrations r on r.id = a.registration_id
        left join public.registration_guests g on g.id = a.guest_id
        order by a.checked_in_at desc, a.id desc limit 12
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.require_event_staff(uuid),
  public.event_attendance_lookup(uuid,uuid), public.event_check_in(uuid,uuid,bigint),
  public.event_attendance_summary(uuid) from public, anon, authenticated;
grant execute on function public.event_attendance_lookup(uuid,uuid),
  public.event_check_in(uuid,uuid,bigint), public.event_attendance_summary(uuid) to service_role;

commit;
