begin;

create table public.admin_card_actions (
  request_id uuid primary key,
  registration_id bigint not null references public.registrations,
  actor_id uuid not null references auth.users,
  action text not null check (action in ('regenerate','resend')),
  state text not null default 'running' check (state in ('running','completed','failed')),
  previous_state text not null check (previous_state in ('pending','completed')),
  provider_message_id text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.admin_card_actions enable row level security;
revoke all on public.admin_card_actions from anon, authenticated;
create index admin_card_actions_registration_idx on public.admin_card_actions (registration_id, created_at desc);

create function public.begin_admin_card_action(p_actor uuid, p_id bigint, p_action text, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_key uuid;
  v_job public.confirmation_jobs%rowtype;
  v_action public.admin_card_actions%rowtype;
begin
  perform 1 from public.admin_users where user_id = p_actor and active
    and role in ('super_admin','registration_admin') for share;
  if not found then raise exception 'card_forbidden'; end if;
  if p_action is null or p_action not in ('regenerate','resend') or p_request is null then raise exception 'card_invalid'; end if;
  select r.idempotency_key into v_key from public.registrations r where r.id = p_id;
  if not found then raise exception 'card_registration_missing'; end if;
  insert into public.confirmation_jobs (registration_id) values (p_id) on conflict do nothing;
  select * into v_job from public.confirmation_jobs where registration_id = p_id for update;
  select * into v_action from public.admin_card_actions where request_id = p_request;
  if found then
    if (v_action.registration_id, v_action.actor_id, v_action.action) is distinct from (p_id, p_actor, p_action) then
      raise exception 'card_invalid';
    end if;
    return jsonb_build_object('state', v_action.state);
  end if;
  if v_job.lease_until > now() then raise exception 'card_busy'; end if;
  if exists (select 1 from public.admin_card_actions where registration_id = p_id
    and action = p_action and created_at > now() - interval '30 seconds') then
    raise exception 'card_busy';
  end if;
  update public.admin_card_actions set state = 'failed', finished_at = now()
    where registration_id = p_id and state = 'running';
  insert into public.admin_card_actions (request_id, registration_id, actor_id, action, previous_state)
    values (p_request, p_id, p_actor, p_action,
      case when v_job.state = 'completed' then 'completed' else 'pending' end);
  update public.confirmation_jobs set state = 'running', lease_id = p_request, lease_until = now() + interval '5 minutes'
    where registration_id = p_id;
  return jsonb_build_object('state', 'claimed', 'submissionKey', v_key);
end;
$$;

create function public.finish_admin_card_action(p_request uuid, p_success boolean, p_provider_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_action public.admin_card_actions%rowtype;
begin
  select * into v_action from public.admin_card_actions where request_id = p_request;
  if not found then return; end if;
  perform 1 from public.confirmation_jobs where registration_id = v_action.registration_id
    and lease_id = p_request for update;
  if not found then return; end if;
  update public.admin_card_actions set state = case when p_success then 'completed' else 'failed' end,
    provider_message_id = p_provider_id, finished_at = now()
    where request_id = p_request and state = 'running';
  update public.confirmation_jobs set
    state = case when p_success and v_action.action = 'resend' then 'completed' else v_action.previous_state end,
    lease_id = null, lease_until = null
    where registration_id = v_action.registration_id and lease_id = p_request;
end;
$$;

revoke execute on function public.begin_admin_card_action(uuid,bigint,text,uuid),
  public.finish_admin_card_action(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.begin_admin_card_action(uuid,bigint,text,uuid),
  public.finish_admin_card_action(uuid,boolean,text) to service_role;

commit;
