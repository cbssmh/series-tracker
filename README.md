# series-tracker

A spoiler-safe TV series tracker for two people, installed to the iPhone Home Screen, at no running cost.

There is no sign-up, on purpose: it was made for two accounts, and the database lets nobody else in.

<p>
  <img src="docs/images/home.png" width="240" alt="Home: the show being watched and one button for the next episode">
  <img src="docs/images/activity.png" width="240" alt="Activity: what the other person watched, with their review blurred until you have caught up">
  <img src="docs/images/recap.png" width="240" alt="Year recap: the genres watched most">
</p>

Screens show made-up sample data.

## Design
- **The database enforces the spoiler lock.** The other person's reaction or review is not sent to your phone
  until you have watched that far, so there is nothing to uncover. [Decision](docs/adr/0002-spoiler-lock-in-the-database.md)
- **No running cost.** A static React app on Cloudflare, Supabase's free plan with row-level security, and one
  Edge Function that keeps the TMDB key on the server. [Decision](docs/adr/0001-no-running-cost.md)
- **Database changes only add.** Home Screen apps update late, so an older one has to keep working.
  [Decision](docs/adr/0004-additive-migrations.md)

## Features
- One button per episode, with a reaction if you want one.
- A watchlist, and sending a show to the other person.
- A profile with favourites, recent shows and a diary.
- A yearly goal, badges, and a year-end recap.
- Export of your records, and a script to restore them.

## Try it
```sh
npm install
npm run dev   # without .env.local it runs on the sample data
```
`npm test` runs the logic, store and screen tests; `npm run build` type-checks and builds.

## More
- [Set up a copy for two](docs/setup.md): Supabase, TMDB, hosting, backups
- [Architecture decisions](docs/adr/)
- [Changelog](CHANGELOG.md)
- [Development log](docs/devlog.md): principles, decisions and problems found in use

Code: `src/data` holds the store interface and the pure logic, `src/ui` the screens, `supabase` the migrations,
access-rule tests and the Edge Function.

This product uses the TMDB API but is not endorsed or certified by TMDB.
