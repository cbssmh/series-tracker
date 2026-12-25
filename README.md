# series-tracker

Track where you are in a show and share reactions without spoilers. Built for two people.

## Database tests
`scripts/test-db.sh` runs the access rules against a throwaway local Postgres with pgTAP.

## Database setup
Run every file in `supabase/migrations` in name order in the SQL editor. The app needs all of them.

## App
`npm install`, then `npm run dev`. Without `.env.local` it runs on made-up sample data; see `.env.example`.
`npm test` runs the progress logic tests; `npm run build` type-checks and builds.

## Search
`supabase/functions/tmdb` is an Edge Function that talks to TMDB. Deploy it as `tmdb` with JWT verification
off (it checks the caller itself) and set the `TMDB_API_KEY` secret. Never put that key in the app or the repo.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Deploy
Cloudflare Workers Builds, from `main`: build `npm run build`, deploy `npx wrangler deploy` (see `wrangler.jsonc`).
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as **build** variables, or the site runs on sample data.

## Backup and restore
Settings (the gear on Home) exports a CSV to read and a JSON backup of everything the account can see. Keep them out of the repository.
To put your records back, run `node scripts/restore.mjs your.backup.json > restore.sql` and run `restore.sql` in the Supabase SQL editor. It only adds what is missing and writes only the exporting account's records (`--as <user id>` for a new project).
