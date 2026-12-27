# series-tracker

Track where you are in a show and share reactions without spoilers. Built for two people.

A web app installed to the iPhone Home Screen: React and TypeScript, Supabase with row-level security, one Edge
Function for TMDB, Cloudflare hosting, at no running cost.

- [Architecture decisions](docs/adr/)
- [Changelog](CHANGELOG.md)
- [Development log](docs/devlog.md): principles, decisions and problems found in use

## Features

- One button per episode, with a reaction if you want one. The other person's stays locked until you have seen it.
- A watchlist, and sending a show to the other person.
- A profile with favourites, recent shows and a diary.
- A yearly goal of shows to finish, and badges to wear on your profile.
- A year-end recap: countries, genres, decades, five-star shows, and what you both watched.

## Database tests
`scripts/test-db.sh` runs the access rules against a throwaway local Postgres with pgTAP.

## Database setup
The app needs every file in `supabase/migrations`, applied in name order. Add new files; never edit applied ones,
and only add things, so the app already on people's phones keeps working.

## Automatic database and function deploys
The `supabase` job in `.github/workflows/ci.yml` applies new migrations and deploys `tmdb` after the tests pass
on `main`. One-time setup:

1. In GitHub, Settings → Environments, create `production` with yourself as required reviewer, limited to `main`.
2. In that environment add the secrets `SUPABASE_ACCESS_TOKEN` (from the Supabase account page) and
   `SUPABASE_DB_PASSWORD`.
3. If migrations were run by hand in the SQL editor before, run `supabase/mark-applied.sql` there once,
   so they are not run again.
4. Under Settings → Secrets and variables → Actions → Variables add `SUPABASE_PROJECT_REF` (the project's ID),
   `SUPABASE_DB_URL` (Connect → Session pooler string, with the password placeholder left as is; GitHub runners have no IPv6),
   then `DEPLOY_SUPABASE` = `true`.

Cloudflare publishes the app separately and does not wait for approval. When the app needs a new column or table,
push the migration first, approve it, then push the app change. A read of a missing table fails the whole load.

Only one deploy job runs at a time, and one left waiting for approval holds up the next. Approve or reject each.

## App
`npm install`, then `npm run dev`. Without `.env.local` it runs on made-up sample data; see `.env.example`.
`npm test` runs the logic, store and screen tests; `npm run build` type-checks and builds.

## Where things are
- `src/data`: the `Store` interface, its Supabase and sample versions, and the pure logic.
- `src/ui/Home.tsx` moves between screens; `useLibrary.ts` loads and saves.
- `supabase/migrations`, `supabase/tests/database`, `supabase/functions/tmdb`.

## Search
`supabase/functions/tmdb` is an Edge Function that talks to TMDB. Deploy it as `tmdb` with JWT verification
off (it checks the caller itself) and set the `TMDB_API_KEY` secret. Never put that key in the app or the repo.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Deploy
Cloudflare Workers Builds, from `main`: build `npm run build`, deploy `npx wrangler deploy` (see `wrangler.jsonc`).
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as **build** variables, or the site runs on sample data.

## Things to watch
- A free Supabase project is paused after about a week without use; resume it from the dashboard.
- There are no automatic backups to rely on: export one now and then.
- `SUPABASE_ACCESS_TOKEN` expires; renew it and replace the GitHub secret.

## Backup and restore
Settings (the gear on Profile) exports a CSV to read and a JSON backup of everything the account can see. Keep them out of the repository.
To put your records back, run `node scripts/restore.mjs your.backup.json > restore.sql` and run `restore.sql` in the Supabase SQL editor. It only adds what is missing and writes only the exporting account's records (`--as <user id>` for a new project).
