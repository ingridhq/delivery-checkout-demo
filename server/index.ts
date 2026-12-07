// A minimal stand-in for YOUR shop's backend.
//
// This is where the boundary sits:
//   browser (src/api.ts)  --/api/session.*-->  this server  --/v1/siw/session.* + private key-->  Ingrid
//
// The private key lives only here. The frontend never sees it and never talks to Ingrid's
// session API directly. A real backend would also own the cart (prices, items) instead of
// trusting what the browser sends - this one is intentionally just a forwarder.
import { serve } from "@hono/node-server";
import { Hono, type Context } from "hono";
import { logger } from "hono/logger";
import { proxy } from "hono/proxy";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local - fall back to variables from the shell environment
}

const PORT = Number(process.env.SERVER_PORT || 3001);
const INGRID_API_URL = process.env.INGRID_API_URL || "https://api-stage.ingrid.com";
const INGRID_PRIVATE_KEY = process.env.INGRID_PRIVATE_KEY;

if (!INGRID_PRIVATE_KEY) {
  console.warn(
    "INGRID_PRIVATE_KEY is not set - session.* calls will fail with 401.\n" +
      "Copy .env.example to .env.local and add your key, then restart."
  );
}

const authorization = `Bearer ${Buffer.from(INGRID_PRIVATE_KEY ?? "").toString("base64")}`;

// Forwards the request to Ingrid's SIW API with the private key attached.
// Only the body and query string are passed on - no browser headers or cookies.
const forwardToSIW = (siwPath: string) => async (c: Context) => {
  const { search } = new URL(c.req.url);

  return proxy(`${INGRID_API_URL}${siwPath}${search}`, {
    method: c.req.method,
    body: c.req.method === "POST" ? await c.req.text() : undefined,
    headers: {
      "Content-Type": "application/json",
      Authorization: authorization,
    },
  });
};

const app = new Hono();

app.use(logger());

// Only these SIW operations are exposed to the frontend
app.post("/api/session.create", forwardToSIW("/v1/siw/session.create"));
app.get("/api/session.get", forwardToSIW("/v1/siw/session.get"));
app.post("/api/session.update", forwardToSIW("/v1/siw/session.update"));
app.post("/api/session.complete", forwardToSIW("/v1/siw/session.complete"));

app.onError((error, c) => {
  console.error(`${c.req.method} ${c.req.path} failed:`, error);
  return c.json({ error: "failed to reach Ingrid API" }, 502);
});

serve({ fetch: app.fetch, port: PORT }, ({ port }) => {
  console.log(`Listening on http://localhost:${port}, forwarding to ${INGRID_API_URL}`);
});
