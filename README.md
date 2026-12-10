# 拾光 · Moments — Supabase authentication migration

This is phase 1: Vite + Supabase password authentication, preserving the existing warm-style HTML prototype.

## Important status
- Login is connected to Supabase Auth.
- The existing journal UI still uses browser localStorage. It is NOT cloud-synced yet.
- Photos/videos/books are NOT uploaded to Supabase yet.
- Do not use this phase as proof that private sharing is implemented.

## Vercel environment variables
Add these names in Project → Settings → Environment Variables (Production, Preview, Development):
- `VITE_SUPABASE_URL` = Supabase Project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` = Supabase Publishable key (`sb_publishable_...`)

Vite exposes only `VITE_` variables to client code. The earlier `NEXT_PUBLIC_...` variables are not read by this Vite project. Remove old duplicates only after the new deployment works. Never put a Supabase Secret key or `service_role` key in frontend variables.

## Deploy
1. Replace the repository root contents with the contents of this folder (index.html, package.json, src/, vercel.json; .env.example is optional).
2. Commit/push to the `main` branch.
3. In Vercel → Project → Settings → General, Framework Preset should be Vite (or Other with build command `npm run build` and output directory `dist`).
4. Deploy. Vercel installs dependencies from package.json.
5. Visit the site and sign in with the user created in Supabase Authentication → Users.

## Supabase Auth URL configuration
In Supabase → Authentication → URL Configuration:
- Site URL: your canonical site URL (e.g. `https://www.xxlzovzhexx.cn`)
- Add the Vercel preview/deployment URLs you use to Redirect URLs if needed.

## Local test
`npm install`
`npm run dev`

Next phase: map the exact existing SQL schema and migrate diary/trips/events/books/media CRUD to Supabase and private Storage.
