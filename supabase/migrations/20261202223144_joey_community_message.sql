-- Joining the JoeyCo Community (Match Ready in Clarify): its name in the journey bar and on the
-- page, and what a Joey reads there.
update public.application_stages
set step = 'Joining the JoeyCo Community',
    title = 'Joining the JoeyCo Community',
    joey_message = 'Congratulations, you''ve met the Joey bar! Our team is looking for a current opportunity that fits you, and we''ll share any potential matches with you.'
where key = 'approved';
