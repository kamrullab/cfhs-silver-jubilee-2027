begin;

create table public.confirmation_jobs (
  registration_id bigint primary key references public.registrations on delete cascade,
  state text not null default 'pending' check (state in ('pending', 'running', 'completed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  check ((state = 'running') = (lease_id is not null and lease_until is not null))
);
create index confirmation_jobs_ready_idx on public.confirmation_jobs (next_attempt_at)
  where state <> 'completed';
alter table public.confirmation_jobs enable row level security;
revoke all on public.confirmation_jobs from anon, authenticated;
grant select, insert, update on public.confirmation_jobs to service_role;

create function public.enqueue_confirmation_job() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.confirmation_jobs (registration_id) values (new.registration_id)
  on conflict (registration_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.enqueue_confirmation_job() from public, anon, authenticated;
grant execute on function public.enqueue_confirmation_job() to service_role;

create trigger enqueue_confirmation_after_payment after insert on public.payments
for each row execute function public.enqueue_confirmation_job();

insert into public.confirmation_jobs (registration_id)
select p.registration_id from public.payments p
left join public.confirmation_emails e on e.registration_id = p.registration_id
where e.status is distinct from 'submitted'
on conflict do nothing;

create function public.claim_confirmation_job(p_key uuid default null)
returns table (registration_id bigint, lease_id uuid, submission_key uuid)
language sql set search_path = '' as $$
  with candidate as (
    select j.registration_id
    from public.confirmation_jobs j
    join public.registrations r on r.id = j.registration_id
    where j.state <> 'completed' and j.attempts < 10 and j.next_attempt_at <= now()
      and (j.lease_until is null or j.lease_until <= now())
      and (p_key is null or r.idempotency_key = p_key)
    order by j.next_attempt_at, j.registration_id
    for update of j skip locked
    limit 1
  ), claimed as (
    update public.confirmation_jobs j set
      state = 'running', lease_id = gen_random_uuid(), lease_until = now() + interval '5 minutes',
      attempts = j.attempts + 1
    from candidate c where j.registration_id = c.registration_id
    returning j.registration_id, j.lease_id
  )
  select c.registration_id, c.lease_id, r.idempotency_key
  from claimed c join public.registrations r on r.id = c.registration_id;
$$;

create function public.finish_confirmation_job(p_id bigint, p_lease uuid, p_success boolean)
returns void
language sql set search_path = '' as $$
  update public.confirmation_jobs j set
    state = case when p_success then 'completed' else 'pending' end,
    lease_id = null, lease_until = null,
    next_attempt_at = now() + make_interval(mins => least(60, 1 << least(j.attempts, 6)))
  where j.registration_id = p_id and j.lease_id = p_lease;
$$;

revoke execute on function public.claim_confirmation_job(uuid),
  public.finish_confirmation_job(bigint, uuid, boolean) from public, anon, authenticated;
grant execute on function public.claim_confirmation_job(uuid),
  public.finish_confirmation_job(bigint, uuid, boolean) to service_role;

commit;
