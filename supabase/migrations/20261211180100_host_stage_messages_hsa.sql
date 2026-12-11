-- Host stage messages, matched to the Host Binder: the Host Services Agreement is signed during
-- Getting to Know You (before the search starts), and JoeyCo screens candidate Joeys during Search.
update public.host_application_stages set host_message =
  'We''re talking with you about the help you''d like, how a Joey would fit into your week, and your home. When you''re ready, you''ll sign your agreement with JoeyCo right here, and then we start looking.'
 where key = 'discovery';

update public.host_application_stages set host_message =
  'We''re looking for a Joey who fits your home and the help you need, and checking their background and references. We''ll introduce you before anything is decided.'
 where key = 'search';
