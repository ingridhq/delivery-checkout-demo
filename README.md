# Delivery Checkout Demo

This project aims to make it easier for you to integrate with Ingrid Delivery Checkout by looking at examples.
If you have any suggestions on how we can improve here on in [our documentation](https://developer.ingrid.com/), issues and pull requests are very welcome!

## Running locally

1. `npm install`
2. `cp .env.example .env.local` and set `INGRID_PRIVATE_KEY` (and `INGRID_API_URL` if your key isn't for stage)
3. `npm run dev`

`npm run dev` runs two processes (or run them separately with `npm run dev:server` and `npm run dev:web`):

- `web` (Vite, http://localhost:3000) serves the frontend and proxies `/api/*` to the backend
- `server` (`server/index.ts`, http://localhost:3001) is a minimal stand-in for your shop's backend ([Hono](https://hono.dev), run with `tsx`) - it holds the private key and forwards `/api/session.*` to Ingrid's `/v1/siw/session.*`

```
browser  --/api/session.*-->  server/index.ts  --/v1/siw/session.* + private key-->  Ingrid
```
