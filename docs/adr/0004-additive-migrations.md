# 4. Only add in database migrations

- Status: accepted
- Date: 2026-12-25

## Context
The app is published by Cloudflare and the database by a GitHub Actions job that waits for approval, so they
are never updated at the same instant, and phones may still run the previous app.

## Decision
Migrations only add. Applied files are never edited. When the app needs something new, the migration is
deployed first.

## Consequences
- The app already on a phone keeps working.
- Old columns and tables stay, for example `rewatches` beside `watches`.
