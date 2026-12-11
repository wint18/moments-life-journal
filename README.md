# 拾光 · Moments — Phase 2: safe text migration

This package preserves the existing warm-style website and adds a **manual, repeat-safe** migration from the browser's `moments_archive_v1` localStorage into Supabase.

## Important safety notes
- The migration is manual; it does not run automatically on login.
- It does not delete or modify localStorage.
- It uses stable IDs derived from legacy record type + legacy ID, so retrying uses upsert rather than creating duplicate rows.
- It verifies that each submitted ID can be read back before reporting success.
- The existing share flags are preserved as metadata only. They do not publish records publicly.
- Photos/videos are not part of this text-only migration.

## Step 1 — Run the SQL
1. Open Supabase Dashboard → SQL Editor.
2. Open `supabase/phase2_migration.sql` from this package.
3. Copy the full SQL into SQL Editor and run it.
4. Confirm it completes without errors. It adds `share` columns to the existing text tables and creates the RLS-protected `people` table.

The SQL assumes the previously created tables and columns described in the earlier project setup exist:
- `journal_entries`: `id`, `user_id`, `title`, `content`, `mood`, `entry_date`, `created_at`
- `trips`: `id`, `user_id`, `title`, `location`, `start_date`, `end_date`, `description`, `created_at`
- `important_events`: `id`, `user_id`, `title`, `description`, `event_date`, `created_at`

If SQL reports a missing table or column, stop and share the exact error; do not guess at schema changes.

## Step 2 — Deploy the website
Replace the repository root files with the contents of this package (keep the root structure: `index.html`, `package.json`, `src/`, `supabase/`, `vercel.json`, and `main.js`). Commit to GitHub and let Vercel deploy. Keep the existing Vercel environment variables unchanged.

## Step 3 — Migrate
1. Sign in to the website.
2. Open 「分享中心」.
3. Confirm your existing local records are still visible in the website.
4. Click 「遷移本機文字記錄到雲端」 once.
5. Wait for the success message showing counts.
6. Do not clear browser data. Keep the JSON backup.

The migration reads the currently signed-in user's localStorage and writes to that user's Supabase rows under RLS. If it reports an error, keep the local records and report the full error message.

## Current scope
- Included: diary, travel, people, important events.
- Not included yet: media files, ebooks, private/public share pages, editing/deleting cloud rows, and full cloud-first CRUD. This phase is migration only; it does not yet switch everyday saves to cloud storage.
