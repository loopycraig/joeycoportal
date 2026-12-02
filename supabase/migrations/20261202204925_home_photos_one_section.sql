-- Host home photos are one set now: the Joey's bedroom, the bathroom they'd use, and the common
-- spaces, all in one place. New photos have no area; ones added before keep theirs.
alter table public.host_home_photos alter column area drop not null;
