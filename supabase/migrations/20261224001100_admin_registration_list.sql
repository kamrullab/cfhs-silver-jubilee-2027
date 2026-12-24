begin;

create index registrations_admin_created_idx on public.registrations (created_at desc, id desc);

create function public.admin_list_registrations(
  p_query text, p_batch bigint, p_status public.payment_status,
  p_from date, p_through date, p_offset integer
) returns table (
  id bigint, registration_code text, full_name text, mobile_e164 text, passing_year smallint,
  created_at timestamptz, total_minor bigint, payment_status public.payment_status, guest_count bigint
)
language sql stable set search_path = '' as $$
  select r.id, r.registration_code, r.full_name, r.mobile_e164, b.passing_year,
    r.created_at, r.total_minor, p.status,
    (select count(*) from public.registration_guests g where g.registration_id = r.id)
  from public.registrations r
  join public.payments p on p.registration_id = r.id
  left join public.batches b on b.id = r.batch_id
  where (p_query is null or strpos(lower(r.full_name), lower(p_query)) > 0
    or strpos(lower(r.registration_code), lower(p_query)) > 0
    or (p_query ~ '^[+0-9]+$' and strpos(r.mobile_e164, p_query) > 0))
    and (p_batch is null or r.batch_id = p_batch)
    and (p_status is null or p.status = p_status)
    and (p_from is null or r.created_at >= (p_from::timestamp at time zone 'Asia/Dhaka'))
    and (p_through is null or r.created_at < ((p_through + 1)::timestamp at time zone 'Asia/Dhaka'))
  order by r.created_at desc, r.id desc
  offset greatest(0, p_offset) limit 51;
$$;

revoke execute on function public.admin_list_registrations(text,bigint,public.payment_status,date,date,integer)
  from public, anon, authenticated;
grant execute on function public.admin_list_registrations(text,bigint,public.payment_status,date,date,integer)
  to service_role;

commit;
