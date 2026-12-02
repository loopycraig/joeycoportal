-- The Joey journey's first step is "Application" (applying, then submitted). The left nav still
-- calls the Joey's one pre-match page Getting Started, like the Host's.
update public.application_stages set step = 'Application' where key in ('draft', 'in_review');
