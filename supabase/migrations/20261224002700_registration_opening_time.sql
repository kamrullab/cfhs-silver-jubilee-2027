begin;

alter table public.event_settings
  add column registration_opens_at timestamptz,
  add constraint registration_window_order check (
    registration_opens_at is null or registration_closes_at is null
    or registration_opens_at < registration_closes_at
  );

create or replace function public.submit_registration(
  p_key uuid,
  p_person jsonb,
  p_guests jsonb,
  p_contributions jsonb,
  p_payment jsonb
) returns text
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
  v_code text;
  v_category public.registration_category;
  v_batch bigint;
  v_passing_year integer;
  v_size public.shirt_size;
  v_pricing public.pricing_settings%rowtype;
  v_guest_count integer;
  v_shirt_count integer;
  v_extra bigint;
  v_registration_open boolean;
  v_registration_closes_at timestamptz;
  v_registration_opens_at timestamptz;
begin
  if p_key is null then
    raise exception 'registration_key_required';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key::text, 0));
  select registration_code into v_code from public.registrations where idempotency_key = p_key;
  if found then
    return v_code;
  end if;

  select registration_open, registration_closes_at, registration_opens_at
    into v_registration_open, v_registration_closes_at, v_registration_opens_at
    from public.event_settings where id = 1 for share;
  if not coalesce(v_registration_open, false)
    or (v_registration_opens_at is not null and clock_timestamp() < v_registration_opens_at)
    or (v_registration_closes_at is not null and clock_timestamp() >= v_registration_closes_at) then
    raise exception 'registration_closed';
  end if;

  if p_person is null or jsonb_typeof(p_person) <> 'object'
    or p_payment is null or jsonb_typeof(p_payment) <> 'object'
    or p_guests is null or jsonb_typeof(p_guests) <> 'array'
    or p_contributions is null or jsonb_typeof(p_contributions) <> 'array' then
    raise exception 'invalid_registration_payload';
  end if;

  if coalesce(length(trim(p_person->>'email')), 0) not between 3 and 254
    or trim(p_person->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or coalesce(length(trim(p_person->>'mailing_address')), 0) not between 1 and 500
    or coalesce(length(trim(p_payment->>'sender_reference')), 0) not between 1 and 160 then
    raise exception 'invalid_registration_contact';
  end if;

  v_category := (p_person->>'category')::public.registration_category;
  v_batch := (p_person->>'batch_id')::bigint;
  v_size := (p_person->>'shirt_size')::public.shirt_size;
  select * into v_pricing from public.pricing_settings
    where category = v_category and active for share;
  if not found then
    raise exception 'registration_category_unavailable';
  end if;

  if v_category = 'alumni' and p_person->>'passing_year' is not null then
    if p_person->>'passing_year' !~ '^[0-9]{4}$' then
      raise exception 'batch_year_invalid';
    end if;
    v_passing_year := (p_person->>'passing_year')::integer;
    if v_passing_year not between 1900 and 2027 then
      raise exception 'batch_year_invalid';
    end if;
    select id into v_batch from public.batches where passing_year = v_passing_year for key share;
    if not found then
      insert into public.batches(passing_year, active) values (v_passing_year, true)
        on conflict (passing_year) do nothing;
      select id into v_batch from public.batches where passing_year = v_passing_year for key share;
    end if;
  end if;
  if v_category = 'alumni' and v_batch is null then
    raise exception 'batch_required';
  end if;
  if v_batch is not null then
    perform 1 from public.batches where id = v_batch for key share;
    if not found then
      raise exception 'batch_unavailable';
    end if;
  end if;

  perform 1 from public.payment_methods where code = p_payment->>'method_code' and active for share;
  if not found then
    raise exception 'payment_method_unavailable';
  end if;
  if nullif(trim(p_payment->>'transaction_id'), '') is null
    and nullif(trim(p_payment->>'screenshot_path'), '') is null then
    raise exception 'payment_evidence_required';
  end if;

  v_guest_count := jsonb_array_length(p_guests);
  if v_guest_count > 25 or jsonb_array_length(p_contributions) > 50 then
    raise exception 'registration_item_limit';
  end if;

  if (v_size is not null and not (v_size = any(v_pricing.available_sizes)))
    or exists (
      select 1 from jsonb_to_recordset(p_guests) as g(shirt_size public.shirt_size)
      where g.shirt_size is not null and not (g.shirt_size = any(v_pricing.available_sizes))
    ) then
    raise exception 'shirt_size_unavailable';
  end if;
  select count(*) into v_shirt_count
    from jsonb_to_recordset(p_guests) as g(shirt_size public.shirt_size)
    where g.shirt_size is not null;
  if v_size is not null then
    v_shirt_count := v_shirt_count + 1;
  end if;

  perform o.id from public.contribution_options o
    join jsonb_to_recordset(p_contributions) as c(option_id bigint) on c.option_id = o.id
    order by o.id for share of o;
  if exists (
    select 1 from jsonb_to_recordset(p_contributions) as c(option_id bigint, amount_minor integer)
    left join public.contribution_options o on o.id = c.option_id
    where o.id is null or not o.active
      or (o.fixed_amount_minor is null and coalesce(c.amount_minor, 0) <= 0)
  ) then
    raise exception 'contribution_unavailable';
  end if;
  select coalesce(sum(coalesce(o.fixed_amount_minor, c.amount_minor)), 0) into v_extra
    from jsonb_to_recordset(p_contributions) as c(option_id bigint, amount_minor integer)
    join public.contribution_options o on o.id = c.option_id;

  insert into public.registrations (
    idempotency_key, full_name, mobile_e164, email, mailing_address, category, batch_id,
    class_name, occupation, shirt_size, public_listing_consent, registration_fee_minor,
    guest_fee_minor, shirt_fee_minor, contributions_minor
  ) values (
    p_key, trim(p_person->>'full_name'), trim(p_person->>'mobile_e164'),
    trim(p_person->>'email'), trim(p_person->>'mailing_address'), v_category, v_batch,
    nullif(trim(p_person->>'class_name'), ''), nullif(trim(p_person->>'occupation'), ''),
    v_size, coalesce((p_person->>'public_listing_consent')::boolean, false),
    v_pricing.registration_fee_minor, v_guest_count * v_pricing.guest_fee_minor,
    v_shirt_count * v_pricing.shirt_fee_minor, v_extra
  ) returning id, registration_code into v_id, v_code;

  insert into public.registration_guests (registration_id, full_name, relationship, age, shirt_size)
    select v_id, trim(g.full_name), trim(g.relationship), g.age, g.shirt_size
    from jsonb_to_recordset(p_guests) as g(
      full_name text, relationship text, age smallint, shirt_size public.shirt_size
    );

  insert into public.registration_contributions (registration_id, option_id, amount_minor)
    select v_id, o.id, coalesce(o.fixed_amount_minor, c.amount_minor)
    from jsonb_to_recordset(p_contributions) as c(option_id bigint, amount_minor integer)
    join public.contribution_options o on o.id = c.option_id;

  insert into public.payments (registration_id, method_code, sender_reference, transaction_id, screenshot_path)
  values (v_id, p_payment->>'method_code', nullif(trim(p_payment->>'sender_reference'), ''),
    nullif(trim(p_payment->>'transaction_id'), ''), nullif(trim(p_payment->>'screenshot_path'), ''));

  return v_code;
end;
$$;

-- Readiness depends on enabled fees and payment destinations, not batch setup.
create or replace function public.admin_save_event_config(
  p_actor uuid, p_section text, p_version integer, p_values jsonb
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_version integer;
  v_event_at timestamptz;
  v_enabled boolean;
  v_code text;
  v_label text;
  v_details jsonb;
  v_destination text;
  v_instructions text;
  v_option_id bigint;
  v_fee integer;
  v_guest integer;
  v_shirt integer;
  v_sizes public.shirt_size[];
begin
  select a.role into v_role from public.admin_users a where a.user_id = p_actor and a.active for share;
  if v_role is null or p_section is null or not (
    v_role = 'super_admin' or (v_role = 'event_manager' and p_section = 'event')
    or (v_role = 'finance_admin' and p_section in ('pricing','method','contribution'))
  ) then raise exception 'settings_forbidden'; end if;
  if p_values is null or jsonb_typeof(p_values) <> 'object' or jsonb_typeof(p_values->'active') is distinct from 'boolean' then
    raise exception 'settings_invalid';
  end if;
  v_enabled := (p_values->>'active')::boolean;
  select config_version into v_version from public.event_settings where id = 1 for update;
  if v_version is distinct from p_version then raise exception 'settings_conflict'; end if;

  case p_section
  when 'event' then
    v_event_at := (p_values->>'event_at')::timestamptz;
    update public.event_settings set event_at = v_event_at, registration_open = v_enabled,
      registration_closes_at = case when p_values ? 'registration_closes_at'
        then (p_values->>'registration_closes_at')::timestamptz else registration_closes_at end,
      registration_opens_at = case when p_values ? 'registration_opens_at'
        then (p_values->>'registration_opens_at')::timestamptz else registration_opens_at end
      where id = 1;
  when 'pricing' then
    v_fee := (p_values->>'registration_fee_minor')::integer;
    v_guest := (p_values->>'guest_fee_minor')::integer;
    v_shirt := (p_values->>'shirt_fee_minor')::integer;
    select coalesce(array_agg(distinct value::public.shirt_size), '{}'::public.shirt_size[]) into v_sizes
      from jsonb_array_elements_text(p_values->'available_sizes');
    insert into public.pricing_settings(category, registration_fee_minor, guest_fee_minor, shirt_fee_minor, available_sizes, active)
    values ((p_values->>'category')::public.registration_category, v_fee, v_guest, v_shirt, v_sizes, v_enabled)
    on conflict (category) do update set registration_fee_minor = excluded.registration_fee_minor,
      guest_fee_minor = excluded.guest_fee_minor, shirt_fee_minor = excluded.shirt_fee_minor,
      available_sizes = excluded.available_sizes, active = excluded.active;
  when 'method' then
    v_code := p_values->>'code';
    v_label := case v_code when 'bkash' then 'বিকাশ' when 'nagad' then 'নগদ'
      when 'rocket' then 'রকেট' when 'bank' then 'ব্যাংক ট্রান্সফার' end;
    v_details := p_values->'destination';
    if v_label is null or jsonb_typeof(v_details) is distinct from 'object' then raise exception 'settings_invalid'; end if;
    v_instructions := coalesce(p_values->>'instructions_bn', '');
    if length(v_instructions) > 2000 then raise exception 'settings_invalid'; end if;
    if v_enabled and (
      (v_code <> 'bank' and coalesce(length(trim(v_details->>'number')), 0) = 0)
      or (v_code = 'bank' and (coalesce(length(trim(v_details->>'bank_name')), 0) = 0
        or coalesce(length(trim(v_details->>'account_number')), 0) = 0))
    ) then raise exception 'settings_payment_details_required'; end if;
    v_destination := concat_ws(E'\n',
      'নম্বর: ' || nullif(trim(v_details->>'number'), ''),
      'অ্যাকাউন্টের নাম: ' || nullif(trim(v_details->>'account_name'), ''),
      'অ্যাকাউন্টের ধরন: ' || nullif(trim(v_details->>'account_type'), ''),
      'ব্যাংক: ' || nullif(trim(v_details->>'bank_name'), ''),
      'অ্যাকাউন্ট নম্বর: ' || nullif(trim(v_details->>'account_number'), ''),
      'শাখা: ' || nullif(trim(v_details->>'branch'), ''),
      'রাউটিং নম্বর: ' || nullif(trim(v_details->>'routing_number'), ''));
    insert into public.payment_methods as existing(code, label_bn, account_details, public_payment_destination, instructions_bn, active)
    values (v_code, v_label, jsonb_build_object('destination', v_details), v_destination, v_instructions, v_enabled)
    on conflict (code) do update set label_bn = excluded.label_bn,
      account_details = existing.account_details || excluded.account_details,
      public_payment_destination = excluded.public_payment_destination, instructions_bn = excluded.instructions_bn, active = excluded.active;
  when 'contribution' then
    v_option_id := (p_values->>'id')::bigint;
    v_label := trim(p_values->>'label_bn');
    v_fee := (p_values->>'fixed_amount_minor')::integer;
    if coalesce(length(v_label), 0) not between 1 and 120 then raise exception 'settings_invalid'; end if;
    if v_option_id is null then
      insert into public.contribution_options(label_bn, fixed_amount_minor, active)
        values (v_label, v_fee, v_enabled) returning id into v_option_id;
    else
      update public.contribution_options set label_bn = v_label, fixed_amount_minor = v_fee, active = v_enabled where id = v_option_id;
      if not found then raise exception 'settings_not_found'; end if;
    end if;
    p_values := p_values || jsonb_build_object('id', v_option_id);
  else raise exception 'settings_invalid';
  end case;

  if exists (select 1 from public.event_settings where id = 1 and registration_open
      and (registration_closes_at is null or clock_timestamp() < registration_closes_at))
    and (not exists (select 1 from public.pricing_settings where active)
      or not exists (select 1 from public.payment_methods where active and length(trim(public_payment_destination)) > 0)
      or exists (select 1 from public.payment_methods where active and length(trim(public_payment_destination)) = 0)
      or (select count(*) from public.contribution_options where active) > 50) then
    raise exception 'settings_not_ready';
  end if;
  update public.event_settings set config_version = config_version + 1 where id = 1 returning config_version into v_version;
  insert into public.event_config_log(actor_id, section, config_version, changes)
    values (p_actor, p_section, v_version, p_values);
  return v_version;
end;
$$;

commit;
