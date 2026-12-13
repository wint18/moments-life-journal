# 拾光 · Moments — Phase 4: cloud sync for trips, people, and important events

This package builds on the deployed Phase 3 cloud-diary version. It preserves the existing login, migration flow, and diary CRUD, and adds cloud CRUD for:

- Travel records (`trips`): title, location, start date, description, share flag.
- People (`people`): title, relation, event date, description, share flag.
- Important events (`important_events`): title, event date, description, share flag.

## Safety and data handling
- Reads and writes use the signed-in Supabase client and existing Row Level Security policies.
- `moments_archive_v1` is not cleared or rewritten by cloud sync.
- Existing local-only records remain visible. Editing a local-only record creates its cloud copy; it does not erase the original browser backup data.
- Share flags are private metadata only. They do not publish records or create public links.
- Photos/videos remain local-only in this phase.
- No new SQL is intended if the Phase 2 tables, columns, RLS policies, and authenticated grants are already installed. Do not run guessed SQL if an error appears.

## Expected schema
- `trips`: `id`, `user_id`, `title`, `location`, `start_date`, `end_date`, `description`, `share`, `created_at`.
- `people`: `id`, `user_id`, `title`, `relation`, `description`, `event_date`, `share`, `created_at`.
- `important_events`: `id`, `user_id`, `title`, `description`, `event_date`, `share`, `created_at`.

## Deployment
1. Replace the repository root files with this package, preserving folder structure.
2. Keep the existing Vercel environment variables unchanged: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Commit to GitHub and wait for Vercel to deploy.
4. Do not clear browser data or delete the JSON backup.

## Test after deployment
1. Sign in; verify the migrated person `方老師` still appears in the People page.
2. Verify diary `第一次創建一個網站` still appears.
3. Add a temporary test travel record, person, and important event one at a time.
4. For each, refresh and confirm it remains; edit it and refresh again.
5. Delete only the temporary test record after confirming it is in Supabase.
6. In Supabase Table Editor, verify the rows in `trips`, `people`, and `important_events`.

Never place a Supabase `service_role` or Secret key in frontend environment variables.
