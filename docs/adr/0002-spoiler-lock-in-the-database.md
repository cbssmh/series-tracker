# 2. Enforce the spoiler lock with row-level security

- Status: accepted
- Date: 2026-12-25

## Context
The other person's reactions and reviews must show only after the episode has been watched. A value that is
sent to the phone and hidden there can still be read.

## Decision
Row-level security decides what each account may read. A locked row is never sent; a separate function says
only that something exists, so the app can draw a lock.

## Consequences
- The rule holds whatever the app does.
- The rules are tested with pgTAP against a throwaway Postgres on every push.
- A change to who sees what is a database migration, not only an app change.
