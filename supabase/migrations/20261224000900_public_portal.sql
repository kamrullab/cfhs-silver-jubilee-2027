begin;

create table public.portal_content (
  id bigint generated always as identity primary key,
  section text not null check (section in ('announcements','schedule','gallery','memories','sponsors','guestbook','contact')),
  title text not null check (length(trim(title)) between 1 and 180),
  description text not null default '' check (length(description) <= 5000),
  image_url text check (image_url like 'https://%'),
  starts_at timestamptz,
  sort_order integer not null default 0,
  published boolean not null default false
);
create index portal_content_published_idx on public.portal_content (section, sort_order, id) where published;
alter table public.portal_content enable row level security;
revoke all on public.portal_content from anon, authenticated;
grant select, insert, update, delete on public.portal_content to service_role;
grant usage on sequence public.portal_content_id_seq to service_role;

create function public.portal_batch_summary()
returns table (year smallint, registrations bigint, guests bigint)
language sql stable set search_path = '' as $$
  select b.passing_year, count(r.id), coalesce(sum(g.total), 0)::bigint
  from public.batches b
  left join public.registrations r on r.batch_id = b.id
  left join lateral (
    select count(*) as total from public.registration_guests where registration_id = r.id
  ) g on true
  where b.active
  group by b.passing_year
  order by b.passing_year desc;
$$;
revoke execute on function public.portal_batch_summary() from public, anon, authenticated;
grant execute on function public.portal_batch_summary() to service_role;

commit;
