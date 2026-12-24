begin;

create table public.confirmation_emails (
  registration_id bigint primary key references public.registrations on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'failed', 'submitted')),
  provider_message_id text unique,
  last_attempt_at timestamptz not null default now(),
  submitted_at timestamptz,
  check ((status = 'submitted') = (provider_message_id is not null and submitted_at is not null))
);

alter table public.confirmation_emails enable row level security;
revoke all on public.confirmation_emails from anon, authenticated;
grant select, insert, update on public.confirmation_emails to service_role;

commit;
