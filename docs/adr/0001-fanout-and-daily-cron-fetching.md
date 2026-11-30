# Fan-out Manual Fetches and Daily Cron Collection

Manual "Fetch All Active Feeds" fans out one server request per active **Feed** from the client in bounded batches, while scheduled daily collection runs inside a single `/api/cron/fetch` endpoint with bounded concurrency and an 8-second per-feed timeout.

## Considered Options

- **Single server-side loop for manual fetch-all**: Simple, but risks hitting Vercel serverless execution timeouts as the number of **Feeds** grows and gives no per-feed progress in the UI.
- **External queue / worker (Upstash QStash, Inngest)**: Handles arbitrary scale, but adds external infrastructure and operational complexity unnecessary for a single-workspace collector.
- **Client fan-out for manual + bounded concurrent Cron**: Keeps manual fetches responsive with live per-feed status and avoids single-request timeouts, while Vercel Cron handles automated daily runs without extra services.
