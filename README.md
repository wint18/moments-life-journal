# 拾光 · Moments — Phase 3: cloud diary sync

This package builds on Phase 2. It keeps the existing Supabase login and repeat-safe migration flow, and adds cloud CRUD for diary records (`journal_entries`).

## What changed
- After login, the site reads the signed-in user's diary rows from Supabase.
- New diaries are inserted into `journal_entries`.
- Existing cloud diaries can be edited and deleted.
- The diary share flag is updated in Supabase as metadata only; it does not publish a public page.
- Other record types (travel, people, important events, photos/videos) remain in local browser storage for now.
- The existing `moments_archive_v1` localStorage data is not cleared or rewritten by the cloud diary sync.
- Local diary records not found in the cloud are kept visible as local-only entries. Saving one creates a cloud copy; the browser's original local data remains untouched.

## Deployment
1. Replace the repository root files with this package, preserving the root folder structure.
2. Keep the existing Vercel environment variables unchanged:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. No new SQL is required if Phase 2 tables, columns, RLS policies, and authenticated grants are already installed and migration has succeeded.
4. Commit to GitHub and wait for Vercel to deploy.

## Test after deployment
1. Sign in and open 「日常日記」. The migrated diary should load from Supabase.
2. Add a temporary test diary; refresh the page and confirm it remains.
3. Edit that test diary; refresh and confirm the edit remains.
4. Delete only the temporary test diary and confirm it disappears after refresh.
5. Confirm the original local JSON backup is still saved. Do not clear browser data.

## Important
If the site reports a permission or database error, do not run guessed SQL. Keep the browser data and send the exact error message for diagnosis. Never place a Supabase `service_role` or Secret key in frontend environment variables.
