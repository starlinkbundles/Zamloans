# Cloudflare deployment

The project now includes a Cloudflare Workers entrypoint at `cloudflare/worker.ts`. It serves the Vite output from `dist/public` through the Workers Assets binding and implements the application and Telegram webhook routes used by the frontend.

## Build and local preview

Run `pnpm build:cloudflare` to create the static bundle expected by Wrangler. With Wrangler installed, run `pnpm preview:cloudflare` for a local Workers preview.

## Deploy

Authenticate Wrangler with `wrangler login`, then set the Telegram secrets on the Worker:

```bash
wrangler secret put TELEGRAM_BOT_TOKEN
wrangler secret put TELEGRAM_CHAT_ID
wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

Deploy with:

```bash
pnpm deploy:cloudflare
```

After deployment, register the webhook by sending a POST request to `/api/telegram/register-webhook` with the Worker’s HTTPS URL in the JSON body and the derived webhook token in `X-Telegram-Bot-Api-Secret-Token`. The Worker derives a Telegram-compatible SHA-256 token when the stored secret contains unsupported characters, matching the validation used by `/api/telegram/webhook`.

## Persistence

Review records are stored in the `Applications` Durable Object configured in `wrangler.toml`. This is required because the phone submission and Telegram callback can be handled by different Worker isolates; isolate-local memory would cause the Approve/Reject buttons to report “Application not found.” The first deployment applies the `v1` Durable Object migration automatically.
