begin;

alter table public.pricing_settings
  add constraint available_sizes_no_nulls check (array_position(available_sizes, null) is null);

create function public.submit_registration(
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
  v_size public.shirt_size;
  v_pricing public.pricing_settings%rowtype;
  v_guest_count integer;
  v_shirt_count integer;
  v_extra bigint;
begin
  if p_key is null then
    raise exception 'registration_key_required';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key::text, 0));
  select registration_code into v_code from public.registrations where idempotency_key = p_key;
  if found then
    return v_code;
  end if;

  perform 1 from public.event_settings where id = 1 and registration_open for share;
  if not found then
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

  if v_category = 'alumni' and v_batch is null then
    raise exception 'batch_required';
  end if;
  if v_batch is not null then
    perform 1 from public.batches where id = v_batch and active for share;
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

revoke execute on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb)
  to service_role;

commit;
