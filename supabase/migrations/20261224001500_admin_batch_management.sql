begin;

alter table public.batches add column admin_version integer not null default 0 check (admin_version >= 0);

create table public.batch_admin_log (
  id bigint generated always as identity primary key,
  batch_id bigint not null,
  actor_id uuid not null references auth.users(id),
  action text not null check (action in ('create','update','delete')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
alter table public.batch_admin_log enable row level security;
revoke all on public.batch_admin_log from anon, authenticated;

create function public.admin_list_batches(p_actor uuid)
returns table (id bigint, passing_year smallint, active boolean, admin_version integer, registration_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform 1 from public.admin_users a where a.user_id = p_actor and a.active
    and a.role in ('super_admin','registration_admin');
  if not found then raise exception 'batch_forbidden'; end if;
  return query
    select b.id, b.passing_year, b.active, b.admin_version, count(r.id)
    from public.batches b left join public.registrations r on r.batch_id = b.id
    group by b.id, b.passing_year, b.active, b.admin_version
    order by b.passing_year desc;
end;
$$;

create function public.admin_manage_batch(
  p_actor uuid, p_action text, p_batch_id bigint, p_expected_version integer,
  p_passing_year integer, p_active boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_old public.batches%rowtype;
  v_new public.batches%rowtype;
begin
  perform 1 from public.admin_users where user_id = p_actor and active
    and role in ('super_admin','registration_admin') for share;
  if not found then raise exception 'batch_forbidden'; end if;
  if p_action is null or p_action not in ('create','update','delete') then raise exception 'batch_invalid'; end if;
  if p_action <> 'delete' and (p_passing_year is null or p_passing_year not between 1900 and 2200 or p_active is null) then
    raise exception 'batch_invalid';
  end if;
  if p_action <> 'create' then
    select * into v_old from public.batches where id = p_batch_id for update;
    if not found then raise exception 'batch_missing'; end if;
    if v_old.admin_version is distinct from p_expected_version then raise exception 'batch_conflict'; end if;
  end if;

  if p_action = 'create' then
    insert into public.batches(passing_year, active) values (p_passing_year, p_active) returning * into v_new;
  elsif p_action = 'update' then
    if (v_old.passing_year, v_old.active) is not distinct from (p_passing_year, p_active) then
      return to_jsonb(v_old);
    end if;
    update public.batches set passing_year = p_passing_year, active = p_active, admin_version = admin_version + 1
      where id = p_batch_id returning * into v_new;
  else
    perform 1 from public.registrations where batch_id = p_batch_id limit 1;
    if found then raise exception 'batch_in_use'; end if;
    begin
      delete from public.batches where id = p_batch_id;
    exception when foreign_key_violation then
      raise exception 'batch_in_use';
    end;
  end if;

  insert into public.batch_admin_log(batch_id, actor_id, action, old_data, new_data)
  values (coalesce(v_new.id, v_old.id), p_actor, p_action,
    case when p_action <> 'create' then to_jsonb(v_old) end,
    case when p_action <> 'delete' then to_jsonb(v_new) end);
  return case when p_action = 'delete' then jsonb_build_object('id', p_batch_id, 'deleted', true)
    else to_jsonb(v_new) end;
exception when unique_violation then
  raise exception 'batch_duplicate';
end;
$$;

revoke execute on function public.admin_list_batches(uuid),
  public.admin_manage_batch(uuid,text,bigint,integer,integer,boolean) from public, anon, authenticated;
grant execute on function public.admin_list_batches(uuid),
  public.admin_manage_batch(uuid,text,bigint,integer,integer,boolean) to service_role;

commit;
