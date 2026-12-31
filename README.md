# Mini IPL Auction Dashboard

A responsive React/Vite + Express/MongoDB auction dashboard. Teams and player pool are fetched live from the supplied raw JSON sources (no static player/team substitutes). Player base prices are treated as crores. Each franchise has a persisted squad document; buying is validated and priced on the server.

## Project layout
- `frontend/` React app, Vite, Axios, Lucide icons, responsive dashboard
- `backend/` Express REST API, Mongoose model, live master-data service

## Run locally
Requirements: Node.js 18+ (native `fetch`) and MongoDB.

1. Start MongoDB locally or provision a MongoDB Atlas database.
2. `cd backend && cp .env.example .env`; set `MONGODB_URI` and optionally `FRONTEND_URL`.
3. In another terminal: `cd frontend && cp .env.example .env`; set `VITE_API_URL=http://localhost:5000/api` if needed.
4. From each folder run `npm install`, then backend `npm run dev` and frontend `npm run dev`.
5. Open Vite's printed URL (normally http://localhost:5173).

Deployment: deploy `backend/` as a Render Node service with `MONGODB_URI`, `FRONTEND_URL` (comma-separated origins), and `PORT` as environment variables. Health check path: `/health`. Deploy `frontend/` to Vercel with `VITE_API_URL=https://<your-render-host>/api`. The included Vite config accepts preview hosts. Configure production CORS origins rather than leaving `FRONTEND_URL` unset.

## REST API
All API paths are prefixed by `/api`.

- `GET /teams` → `{ "teams": [...] }` fetched from the live team master API.
- `GET /players` → `{ "players": [...] }` fetched from the live player master API.
- `GET /squad` → `{ "squads": [{ "team": {"id":"MI","name":"Mumbai Indians"}, "teamId":"MI", "teamName":"Mumbai Indians", "remainingPurse":29.5, "purchasedPlayers":[...], "totalPurchased":1, "remainingSlots":8 }] }`. Optional `?teamId=MI` adds a `squad` property.
- `POST /squad` saves a purchase (one or more IDs) and recalculates the purse using server-fetched base prices. Example request:

```json
{"teamId":"MI","teamName":"Mumbai Indians","boughtPlayerIds":["4"]}
```

Success: `200 { "message":"Squad saved successfully.", "squad": { ... } }`. Invalid/unknown team/player: `404`; malformed body: `400`; repeated ID, already bought, no slots, or insufficient purse: `409`; upstream master-data failure: `502`.
- `GET /health` → `{ "status":"ok" }`.

The frontend loads teams, players, and persisted squads on page start; team choice and squad purchase state are restored from MongoDB data. Filters combine name/country search, role and overseas toggle. Clear resets all filters.

## Validation notes / limits
- Upstream APIs have no image/logo fields, so compact franchise initials are used instead of logos.
- A squad is capped at 25 total players; each team's remaining purchasable slots start from the API's `slotsLeft` (the effective remaining slots are reduced as players are purchased). Server ignores any client purse value and only trusts live master-data prices.
- Persistence requires a reachable MongoDB connection. Master-data endpoints need outbound access to GitHub raw content. No MongoDB or network service is bundled in this repository.
