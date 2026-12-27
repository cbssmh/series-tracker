# 3. Show changes at once and never show partial records

- Status: accepted
- Date: 2026-12-25

## Context
Waiting for the network made every tap feel slow. A screen built from a partly loaded library looks like
records have been lost.

## Decision
A change appears on screen first and is saved in order behind it; after the last save the library is read
again. If any read fails, the whole load fails.

## Consequences
- Taps feel immediate; a failed save is reported and the screen is put right.
- Every save reads the whole library again, which grows with the records.
