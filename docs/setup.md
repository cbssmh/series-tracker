# Set up a copy for two

The app assumes exactly two people: you and one other. A third account would not be shown properly.
You need a free Supabase project, a TMDB API key and somewhere to host static files.

## 1. Database
1. Create a Supabase project.
2. In the SQL editor, run every file in `supabase/migrations`, in name order.

## 2. The two accounts
1. Under Authentication, add the two users with email and password, and turn **Allow new users to sign up** off.
2. In the SQL editor, let them in:

```sql
insert into public.allowed_users (user_id, display_name)
select id, 'Your name' from auth.users where email = 'you@example.com';
insert into public.allowed_users (user_id, display_name)
select id, 'Their name' from auth.users where email = 'them@example.com';
```

## 3. Search
Deploy `supabase/functions/tmdb` as an Edge Function called `tmdb`, with JWT verification off (it checks the
caller itself), and set the secret `TMDB_API_KEY`. Never put that key in the app or the repository.

## 4. Hosting
Cloudflare Workers Builds, from `main`: build `npm run build`, deploy `npx wrangler deploy` (see `wrangler.jsonc`).
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as **build** variables, or the site runs on sample data.
On the iPhone, open the site, choose **Share → Add to Home Screen**, then sign in from the icon.

## Automatic database and function deploys (optional)
The `supabase` job in `.github/workflows/ci.yml` applies new migrations and deploys `tmdb` after the tests pass
on `main`.

1. In GitHub, Settings → Environments, create `production` with yourself as required reviewer, limited to `main`.
2. In that environment add the secrets `SUPABASE_ACCESS_TOKEN` (from the Supabase account page) and
   `SUPABASE_DB_PASSWORD`.
3. Migrations run by hand in step 1 have to be recorded once, or they would run again: add any file names missing
   from `supabase/mark-applied.sql` to it, then run it in the SQL editor.
4. Under Settings → Secrets and variables → Actions → Variables add `SUPABASE_PROJECT_REF` (the project's ID),
   `SUPABASE_DB_URL` (Connect → Session pooler string, with the password placeholder left as is; GitHub runners
   have no IPv6), then `DEPLOY_SUPABASE` = `true`.

Cloudflare publishes the app separately and does not wait for approval. When the app needs a new column or table,
push the migration first, approve it, then push the app change. A read of a missing table fails the whole load.
Only one deploy job runs at a time, and one left waiting for approval holds up the next. Approve or reject each.

## Changing the database
Add new files to `supabase/migrations`; never edit applied ones, and only add things.
`scripts/test-db.sh` runs the access rules against a throwaway local Postgres with pgTAP.

## Backup and restore
Settings (the gear on Profile) exports a CSV to read and a JSON backup of everything the account can see. Keep
them out of the repository. To put your records back, run `node scripts/restore.mjs your.backup.json > restore.sql`
and run `restore.sql` in the SQL editor. It only adds what is missing and writes only the exporting account's
records (`--as <user id>` for a new project).

## Things to watch
- A free Supabase project is paused after about a week without use; resume it from the dashboard.
- There are no automatic backups to rely on: export one now and then.
- `SUPABASE_ACCESS_TOKEN` expires; renew it and replace the GitHub secret.
