# Sunny Sprint

A mobile-first, one-tap endless runner built with Phaser 3, Vite and TypeScript.
Run, hold to jump higher, collect coins and submit a score. The repository
implements the runner game block; the other game ideas are not included.

## Local setup

Use Node.js 22.12+ (or 24+) and npm. From the repository root:

```sh
npm ci
npm ci --prefix client
npm ci --prefix server
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the Express server on port
3001. `npm run build` type-checks and builds the client; `npm test` runs the
leaderboard tests. The server can also be started with `npm --prefix server
start`. Set `PORT` and `DB_PATH` to change its port and SQLite database path.

## Leaderboard

`POST /api/score` accepts JSON `{ "name": "Player", "score": 123 }`. Names are
1–20 ASCII letters, numbers, spaces, underscores or hyphens; scores are integers
between 0 and 100000. `GET /api/leaderboard` returns `daily` and `allTime` arrays,
each with up to 20 `{name, score}` entries. Daily scores reset at midnight UTC.
The API limits requests and rejects scores above a plausible ceiling, but a
client-submitted score cannot be trusted as proof of play; use server-verified
gameplay for a competitive leaderboard. SQLite stores public submissions until
the operator deletes them.

## Deployment

Deploy `server` to a Node host such as Render or Railway using `npm ci` and
`npm start`, with a persistent disk and `DB_PATH` pointing to a file on that
disk. Ephemeral storage will lose scores on restart. The server listens on
`PORT` (default 3001). Deploy `client` to Vercel or Netlify with `npm ci`,
`npm run build` and output directory `dist`. Set the client's build-time
`VITE_API_URL` to the server's HTTPS origin (without a trailing slash), and
set the server's `CLIENT_ORIGIN` to the exact HTTPS frontend origin to permit
cross-origin API requests. Alternatively, proxy `/api` on the frontend host to
the backend and leave both unset. Rate limiting is in memory and applies per
server instance; behind a reverse proxy the default configuration may limit
all visitors as one IP. Configure a trusted proxy and a shared rate-limit
store appropriate to the deployment before scaling.

## Ads and privacy

`client/src/ads.ts` is an adapter with **simulated** ads, not a production
integration. With consent, interstitials are requested after every third game
over, never during play. The rewarded stub immediately simulates a completed ad
and grants one revive per run; without ad consent the revive button is disabled.
Replace the stubs with the selected AdSense for Games or GameDistribution SDK,
call the reward callback only after its completion event, and handle unavailable
ads and SDK errors. Implement the provider's consent requirements before loading
its SDK, and review the privacy policy, disclosures, retention and operator
contact information for your deployment. Players can change their choice on the
privacy page. No actual advertising cookies or SDK are included.

All current graphics and sounds are generated in code. The asset credits file
is at `client/public/assets/CREDITS.md`; record the source and license for each
external asset added later.
