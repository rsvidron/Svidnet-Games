# Svidnet

Movie rankings and wrestling PPV predictions among friends.

**Stack:** Next.js 15 (App Router) · Supabase (Postgres, Auth, Storage, Realtime) · Resend · Railway

The old FastAPI + static HTML app is preserved under [`legacy/`](legacy/) for
reference while v2 is built at the root.

## Getting started

```bash
cp .env.example .env.local   # fill in Supabase, Resend, TMDB keys
npm install
npm run dev
```

Then open http://localhost:3000.

## Required environment

See [`.env.example`](.env.example). You'll need:

- A Supabase project (URL + anon key + service role key)
- A Resend API key (and a verified sending domain / address)
- A TMDB API key for movie metadata

## Supabase schema

Database schema and Row Level Security policies live in
[`supabase/migrations/`](supabase/migrations/). Apply them with the Supabase CLI
or paste them into the SQL editor in the dashboard.

## Deploying to Railway

Railway auto-detects the Next.js app via [`railway.json`](railway.json).
Set the environment variables from `.env.example` in Railway's Variables tab,
then push to `main` to deploy.
