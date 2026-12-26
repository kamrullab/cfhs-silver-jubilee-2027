begin;

update public.event_settings
set event_at = '2027-01-30T00:00:00+06:00',
    config_version = config_version + 1
where id = 1 and event_at is null;

commit;
