begin;

-- Only the approved public payment destination is sent to the browser.
alter table public.payment_methods
  add column public_payment_destination text not null default '',
  add constraint payment_destination_max_length
    check (length(public_payment_destination) <= 2000);

commit;
