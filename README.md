# series-tracker

Track where you are in a show and share reactions without spoilers. Built for two people.

## Database tests
`scripts/test-db.sh` runs the access rules against a throwaway local Postgres with pgTAP.

## App
`npm install`, then `npm run dev`. Without `.env.local` it runs on made-up sample data; see `.env.example`.
`npm test` runs the progress logic tests; `npm run build` type-checks and builds.
