-- Privacy requests: the public form at /privacy/request (and the in-app support form) can send
-- messages with topic 'privacy'. They show up in the /admin support inbox like other messages.

alter table public.support_messages drop constraint if exists support_messages_topic_check;
alter table public.support_messages
  add constraint support_messages_topic_check
  check (topic in ('question', 'problem', 'billing', 'idea', 'privacy', 'other'));

create index if not exists support_messages_topic_email_idx on public.support_messages (topic, email, created_at desc);

notify pgrst, 'reload schema';
