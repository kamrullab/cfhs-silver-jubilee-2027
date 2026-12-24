begin;

create function public.admin_dashboard_report(p_actor uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_role text;
  v_finance boolean;
  v_result jsonb;
begin
  select role into v_role from public.admin_users where user_id = p_actor and active;
  if v_role is null then raise exception 'report_forbidden'; end if;
  v_finance := v_role in ('super_admin', 'finance_admin');

  with registrations as materialized (
    select r.id, r.batch_id, r.mobile_e164, r.shirt_size, r.total_minor, p.status
    from public.registrations r
    left join public.payments p on p.registration_id = r.id
  ), guest_counts as (
    select r.batch_id, count(*) as total
    from public.registration_guests g join registrations r on r.id = g.registration_id
    group by r.batch_id
  ), batch_totals as (
    select batch_id, count(*) as registrations, count(distinct mobile_e164) as unique_mobiles,
      count(*) filter (where status = 'verified') as verified,
      coalesce(sum(total_minor) filter (where status = 'verified'), 0) as verified_minor,
      coalesce(sum(total_minor) filter (where status in ('submitted','unverified')), 0) as pending_minor
    from registrations group by batch_id
  ), batch_rows as (
    select b.id, b.passing_year, b.active,
      coalesce(t.registrations, 0) as registrations, coalesce(t.unique_mobiles, 0) as unique_mobiles,
      coalesce(g.total, 0) as guests, coalesce(t.verified, 0) as verified,
      case when v_finance then coalesce(t.verified_minor, 0) end as verified_minor,
      case when v_finance then coalesce(t.pending_minor, 0) end as pending_minor
    from public.batches b left join batch_totals t on t.batch_id = b.id
    left join guest_counts g on g.batch_id = b.id
    union all
    select null, null, null, t.registrations, t.unique_mobiles, coalesce(g.total, 0), t.verified,
      case when v_finance then t.verified_minor end, case when v_finance then t.pending_minor end
    from batch_totals t left join guest_counts g on g.batch_id is null where t.batch_id is null
  ), shirt_people as (
    select batch_id, shirt_size, count(*) as quantity
    from registrations where shirt_size is not null group by batch_id, shirt_size
  ), shirt_guests as (
    select r.batch_id, g.shirt_size, count(*) as quantity
    from public.registration_guests g join registrations r on r.id = g.registration_id
    where g.shirt_size is not null group by r.batch_id, g.shirt_size
  ), shirt_rows as (
    select p.batch_id, p.shirt_size, p.quantity as participants, 0::bigint as guests from shirt_people p
    union all
    select g.batch_id, g.shirt_size, 0::bigint, g.quantity from shirt_guests g
  ), shirt_totals as (
    select batch_id, shirt_size, sum(participants) as participants, sum(guests) as guests
    from shirt_rows group by batch_id, shirt_size
  )
  select jsonb_build_object(
    'totals', (select jsonb_build_object(
      'registrations', count(*), 'unique_mobiles', count(distinct mobile_e164),
      'guests', (select coalesce(sum(total), 0) from guest_counts),
      'submitted', count(*) filter (where status = 'submitted'),
      'unverified', count(*) filter (where status = 'unverified'),
      'verified', count(*) filter (where status = 'verified'),
      'rejected', count(*) filter (where status = 'rejected'),
      'verified_minor', case when v_finance then coalesce(sum(total_minor) filter (where status = 'verified'), 0) end,
      'pending_minor', case when v_finance then coalesce(sum(total_minor) filter (where status in ('submitted','unverified')), 0) end
    ) from registrations),
    'batches', (select coalesce(jsonb_agg(to_jsonb(b) order by b.passing_year desc nulls last), '[]'::jsonb) from batch_rows b),
    'shirts', (select coalesce(jsonb_agg(to_jsonb(s) order by s.shirt_size, s.batch_id), '[]'::jsonb) from shirt_totals s)
  ) into v_result;
  return v_result;
end;
$$;

revoke execute on function public.admin_dashboard_report(uuid) from public, anon, authenticated;
grant execute on function public.admin_dashboard_report(uuid) to service_role;
commit;
