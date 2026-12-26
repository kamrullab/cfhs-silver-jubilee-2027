begin;

alter table public.registration_guests
  drop constraint registration_guests_relationship_check,
  add constraint registration_guests_relationship_check check (length(trim(relationship)) <= 80);

commit;
