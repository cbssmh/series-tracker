# 1. Run at no cost, with the data behind the database's own rules

- Status: accepted
- Date: 2026-12-25

## Context
Two people use the app. It must cost nothing to run, the code is public, and records must always be exportable.

## Decision
A static React app on Cloudflare, Postgres and sign-in on Supabase's free tier, and one Edge Function that
talks to TMDB so that the API key never reaches the phone. No server of our own.

## Consequences
- Nothing to patch or pay for.
- A free Supabase project is paused after about a week without use.
- No automatic backups to rely on, so the app exports CSV and JSON and ships a restore script.
- All data goes through one `Store` interface, with a Supabase and a sample implementation.
