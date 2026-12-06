-- Text consent: when a client ticked "text me about this appointment" on the booking page,
-- and when they replied STOP. Kept as proof of consent for text reminders (TCPA / carrier rules).

alter table public.clients
  add column if not exists sms_opt_in_at timestamptz,
  add column if not exists sms_opt_out_at timestamptz;

-- This Supabase project doesn't grant table access to the API roles automatically.
grant select, insert, update, delete on table public.clients to authenticated;
grant all on table public.clients to service_role;

notify pgrst, 'reload schema';
