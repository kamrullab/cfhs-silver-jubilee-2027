begin;

create table public.event_settings (
  id integer primary key default 1 check (id = 1),
  event_at timestamptz,
  registration_open boolean not null default false
);
insert into public.event_settings default values;

create table public.batches (
  id bigint generated always as identity primary key,
  passing_year smallint not null unique check (passing_year between 1900 and 2200),
  active boolean not null default true
);

create type public.registration_category as enum
  ('alumni', 'student', 'teacher', 'former_teacher', 'guest', 'other');
create type public.shirt_size as enum ('S', 'M', 'L', 'XL', 'XXL', 'XXXL');
create type public.payment_status as enum ('submitted', 'unverified', 'verified', 'rejected');

create table public.pricing_settings (
  category public.registration_category primary key,
  registration_fee_minor integer not null check (registration_fee_minor >= 0),
  guest_fee_minor integer not null check (guest_fee_minor >= 0),
  shirt_fee_minor integer not null default 0 check (shirt_fee_minor >= 0),
  available_sizes public.shirt_size[] not null default '{}',
  active boolean not null default false
);

create table public.payment_methods (
  code text primary key check (code in ('bkash', 'nagad', 'rocket', 'bank')),
  label_bn text not null,
  account_details jsonb not null default '{}' check (jsonb_typeof(account_details) = 'object'),
  instructions_bn text not null default '',
  active boolean not null default false
);

create table public.contribution_options (
  id bigint generated always as identity primary key,
  label_bn text not null,
  fixed_amount_minor integer check (fixed_amount_minor > 0),
  active boolean not null default false
);

create table public.registrations (
  id bigint generated always as identity primary key,
  registration_code text generated always as (
    'CFHS-SJ27-' || lpad(id::text, greatest(6, length(id::text)), '0')
  ) stored unique,
  idempotency_key uuid not null unique,
  verification_reference uuid not null default gen_random_uuid() unique,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  mobile_e164 text not null check (mobile_e164 ~ '^[+][1-9][0-9]{7,14}$'),
  email text not null,
  mailing_address text not null,
  category public.registration_category not null,
  batch_id bigint references public.batches,
  class_name text,
  occupation text,
  shirt_size public.shirt_size,
  public_listing_consent boolean not null default false,
  registration_fee_minor integer not null check (registration_fee_minor >= 0),
  guest_fee_minor integer not null check (guest_fee_minor >= 0),
  shirt_fee_minor integer not null check (shirt_fee_minor >= 0),
  contributions_minor integer not null check (contributions_minor >= 0),
  total_minor bigint generated always as (
    registration_fee_minor::bigint + guest_fee_minor + shirt_fee_minor + contributions_minor
  ) stored,
  created_at timestamptz not null default now()
);
create index registrations_mobile_created_idx on public.registrations (mobile_e164, created_at desc, id desc);
create index registrations_batch_idx on public.registrations (batch_id);

create table public.registration_guests (
  id bigint generated always as identity primary key,
  registration_id bigint not null references public.registrations on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  relationship text not null check (length(trim(relationship)) between 1 and 80),
  age smallint check (age between 0 and 130),
  shirt_size public.shirt_size
);
create index registration_guests_registration_idx on public.registration_guests (registration_id);

create table public.registration_contributions (
  registration_id bigint not null references public.registrations on delete cascade,
  option_id bigint not null references public.contribution_options,
  amount_minor integer not null check (amount_minor > 0),
  primary key (registration_id, option_id)
);

create table public.payments (
  registration_id bigint primary key references public.registrations on delete cascade,
  method_code text not null references public.payment_methods,
  sender_reference text not null,
  transaction_id text check (length(trim(transaction_id)) between 1 and 128),
  screenshot_path text check (length(trim(screenshot_path)) > 0),
  status public.payment_status not null default 'submitted',
  submitted_at timestamptz not null default now(),
  check (transaction_id is not null or screenshot_path is not null)
);
create unique index payments_transaction_idx
  on public.payments (method_code, upper(trim(transaction_id)))
  where transaction_id is not null;

create table public.registration_cards (
  registration_id bigint primary key references public.registrations on delete cascade,
  object_path text not null unique,
  generated_at timestamptz not null default now()
);

-- All application tables start closed to browser clients. Future Pages
-- Functions must validate callers and explicitly select public fields.
alter table public.event_settings enable row level security;
alter table public.batches enable row level security;
alter table public.pricing_settings enable row level security;
alter table public.payment_methods enable row level security;
alter table public.contribution_options enable row level security;
alter table public.registrations enable row level security;
alter table public.registration_guests enable row level security;
alter table public.registration_contributions enable row level security;
alter table public.payments enable row level security;
alter table public.registration_cards enable row level security;

revoke all on public.event_settings, public.batches, public.pricing_settings,
  public.payment_methods, public.contribution_options, public.registrations,
  public.registration_guests, public.registration_contributions, public.payments,
  public.registration_cards from anon, authenticated;
grant select, insert, update, delete on public.event_settings, public.batches,
  public.pricing_settings, public.payment_methods, public.contribution_options,
  public.registrations, public.registration_guests, public.registration_contributions,
  public.payments, public.registration_cards to service_role;
grant usage on sequence public.batches_id_seq, public.contribution_options_id_seq,
  public.registrations_id_seq, public.registration_guests_id_seq to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('payment-evidence', 'payment-evidence', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('registration-cards', 'registration-cards', false, 10485760, array['image/jpeg']);

commit;
