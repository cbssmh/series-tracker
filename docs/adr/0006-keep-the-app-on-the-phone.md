# 6. Open the app from a copy kept on the phone

- Status: accepted
- Date: 2026-12-27

## Context
Coming back to the Home Screen app could leave a white screen while the page was loaded again from the network.

## Decision
A service worker, generated at build time with the list of built files, serves the app's own files from the
phone. The cat of the loading screen is part of the page itself. Requests to other origins are left alone.

## Consequences
- The app opens without waiting for the network; records still come from Supabase.
- A new deploy shows from the second opening.
- Removing the worker needs a deployed `sw.js` that unregisters itself.
- The effect on the white screen has not been measured on a phone.
