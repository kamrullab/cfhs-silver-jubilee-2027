begin;
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin','registration_admin','finance_admin','event_manager')),
  active boolean not null default true
);
create table public.payment_review_log (
  id bigint generated always as identity primary key,
  registration_id bigint not null references public.payments(registration_id),
  reviewer_id uuid not null references auth.users(id),
  previous_status public.payment_status not null,
  new_status public.payment_status not null,
  note text not null check (length(note) <= 2000),
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
alter table public.payment_review_log enable row level security;
revoke all on public.admin_users, public.payment_review_log from anon, authenticated;
grant select on public.admin_users, public.payment_review_log to service_role;
grant insert on public.payment_review_log to service_role;
grant usage on sequence public.payment_review_log_id_seq to service_role;

create function public.admin_review_payment(
  p_actor uuid, p_id bigint, p_expected public.payment_status,
  p_status public.payment_status, p_note text
) returns public.payment_status language plpgsql security definer set search_path = '' as $$
declare v_previous public.payment_status;
begin
  perform 1 from public.admin_users where user_id = p_actor and active
    and role in ('super_admin','finance_admin') for share;
  if not found then raise exception 'review_forbidden'; end if;
  if p_status is null or p_status not in ('verified','rejected','unverified')
    or p_note is null or length(p_note) > 2000
    or (p_status = 'rejected' and trim(p_note) = '') then
    raise exception 'invalid_review';
  end if;
  select status into v_previous from public.payments where registration_id = p_id for update;
  if not found or v_previous is distinct from p_expected then raise exception 'review_conflict'; end if;
  if v_previous = p_status then return v_previous; end if;
  update public.payments set status = p_status where registration_id = p_id;
  insert into public.payment_review_log (registration_id, reviewer_id, previous_status, new_status, note)
    values (p_id, p_actor, v_previous, p_status, trim(p_note));
  return p_status;
end;
$$;
revoke execute on function public.admin_review_payment(uuid,bigint,public.payment_status,public.payment_status,text)
  from public, anon, authenticated;
grant execute on function public.admin_review_payment(uuid,bigint,public.payment_status,public.payment_status,text)
  to service_role;
commit;
