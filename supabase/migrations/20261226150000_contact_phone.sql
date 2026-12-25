-- Phone number of a contact, voluntary. Stored like "+4915123456789", so that
-- the app can offer calls and WhatsApp. The existing rules of the table apply.

alter table public.club_contacts
  add column phone text not null default '' check (phone ~ '^(\+[1-9][0-9]{6,14})?$');
grant insert (phone), update (phone) on public.club_contacts to authenticated;
