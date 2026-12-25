# Development log

A two-person TV series tracker: a Letterboxd-like habit app for shows, installed on iPhone from the browser.

Author: [cbssmh](https://github.com/cbssmh). Collaborator: Claude (Anthropic's AI), used for implementation and review.
Product decisions were made through use and discussion.

## Constraints
- No running cost: Cloudflare static hosting, Supabase free tier, TMDB for show data.
- Two accounts only, public code, no keys or personal records in the repository.
- Records must always be exportable and restorable.

## Architecture
- React and TypeScript single-page app, installed to the Home Screen. No service worker.
- Supabase Postgres with row-level security. The database, not the app, decides what each person may see.
- One Edge Function proxies TMDB so its key never reaches the phone.
- All user data goes through one `Store` interface, with a Supabase and a sample implementation.

## Decisions
| Decision | Why |
| --- | --- |
| Spoiler lock enforced by row-level security | A hidden element can still be read; a row that is never sent cannot |
| Changes appear on screen before they are saved | Waiting for the network made every tap feel slow |
| One screen per show, however it is reached | Several similar screens behaved differently and confused use |
| Second viewings live in `rewatches`, `watches` keeps the first | Old data and the spoiler lock stay as they were, and the deployed app keeps working |
| Migrations only add | The app and the database are not updated at the same instant |
| Episode titles blurred until seen | A title can give away the plot |
| A failed read fails the whole load | A partly loaded screen looks like lost records |

## Problems found in use
| Problem | Fix |
| --- | --- |
| "Watch later" could not be found | One show screen with the action at the top |
| The system date picker was awkward | A bottom sheet with wheels, today preselected |
| Changing the last episode's date left the rest behind | Episodes logged together can move together |
| A pasted function edit failed to deploy | Deploys from GitHub Actions |
| First automated deploy could not reach the database (the runner has no IPv6) | Connect through the session pooler |
| "Where to watch" was empty for well-known shows: TMDB often lists nothing per season | Fall back to what is listed for the whole series |

## Testing
- Unit and screen tests (Vitest, Testing Library).
- Store tests that run the real Supabase client against an in-memory server.
- Access rules tested with pgTAP on a throwaway Postgres.
- All run on every push.

## Known limits
- Once a second viewing has started, the dates of the first cannot be edited.
- The app and the database deploy separately.
- `Home` and `ShowScreen` are large and due to be split.
