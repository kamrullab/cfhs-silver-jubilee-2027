begin;

alter table public.registrations
  add column admin_edit_version integer not null default 0 check (admin_edit_version >= 0);

create table public.registration_edit_log (
  id bigint generated always as identity primary key,
  registration_id bigint not null references public.registrations,
  editor_id uuid not null references auth.users,
  previous_values jsonb not null,
  new_values jsonb not null,
  created_at timestamptz not null default now()
);
create index registration_edit_log_registration_idx on public.registration_edit_log (registration_id, created_at desc);
alter table public.registration_edit_log enable row level security;
revoke all on public.registration_edit_log from anon, authenticated;

create function public.admin_edit_registration(
  p_actor uuid, p_id bigint, p_version integer, p_name text,
  p_address text, p_class text, p_occupation text
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.registrations%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_version integer;
begin
  perform 1 from public.admin_users where user_id = p_actor and active
    and role in ('super_admin','registration_admin') for share;
  if not found then raise exception 'edit_forbidden'; end if;

  p_name := trim(p_name);
  p_address := trim(p_address);
  p_class := nullif(trim(p_class), '');
  p_occupation := nullif(trim(p_occupation), '');
  if coalesce(length(p_name), 0) not between 1 and 160
    or coalesce(length(p_address), 0) not between 1 and 500
    or length(p_class) > 80 or length(p_occupation) > 160 then
    raise exception 'invalid_edit';
  end if;

  select * into v_row from public.registrations where id = p_id for update;
  if not found then raise exception 'registration_missing'; end if;
  if v_row.admin_edit_version is distinct from p_version then raise exception 'edit_conflict'; end if;

  v_before := jsonb_build_object('full_name', v_row.full_name, 'mailing_address', v_row.mailing_address,
    'class_name', v_row.class_name, 'occupation', v_row.occupation);
  v_after := jsonb_build_object('full_name', p_name, 'mailing_address', p_address,
    'class_name', p_class, 'occupation', p_occupation);
  if v_before = v_after then return v_row.admin_edit_version; end if;

  update public.registrations set full_name = p_name, mailing_address = p_address,
    class_name = p_class, occupation = p_occupation, admin_edit_version = admin_edit_version + 1
  where id = p_id returning admin_edit_version into v_version;
  insert into public.registration_edit_log (registration_id, editor_id, previous_values, new_values)
    values (p_id, p_actor, v_before, v_after);
  return v_version;
end;
$$;

revoke execute on function public.admin_edit_registration(uuid,bigint,integer,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.admin_edit_registration(uuid,bigint,integer,text,text,text,text)
  to service_role;

commit;
