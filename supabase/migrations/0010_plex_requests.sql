-- Per-user permissions for the Overseerr/Radarr/Sonarr integration.
-- can_request_plex   -> shows the generic "Request on Plex" button
-- can_manual_search  -> shows the Radarr/Sonarr interactive release picker
alter table public.profiles
  add column if not exists can_request_plex boolean not null default false,
  add column if not exists can_manual_search boolean not null default false;

-- Seed the admin so they have both from day one.
update public.profiles
   set can_request_plex = true,
       can_manual_search = true
 where role = 'admin';
