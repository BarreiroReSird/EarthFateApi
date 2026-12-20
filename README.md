# EarthFateApi

The backend that powers [EarthFateGame](https://github.com/BarreiroReSird/EarthFateGame), a free browser RPG. This repository is the REST API: user accounts, character stats, and the random opponents you battle.

**Stack:** Node.js, Express 5, JWT + bcrypt auth, Google Sheets as the datastore, Jest tests.

## What this is & how the two repos connect

This repository is the **API server**. The game client lives in the companion repository **EarthFateGame** (Angular). They are separate on purpose: the frontend is a static app that can be hosted anywhere, while this backend owns authentication, persistence and game rules, and can be deployed, tested and evolved on its own schedule.

The game calls this API at `/api/v1`. The endpoint tables below are the exact contract.

## Why it exists & the comeback story

EarthFate began as a learning project with a small PHP backend. That API eventually disappeared and the game became unplayable. This repository is the rebuild: a clean REST API with proper authentication, input validation, security headers, rate limits and tests. It is a chance to apply professional backend practices to a project small enough to explain end to end.

## Try it (non-technical / beginners)

> **Honest heads-up:** the API does not start with one click. It needs **Node.js** installed and, the part that trips people up, a **Google account** so it can use a Google Sheet as its database. Plan for about 10 minutes of one-time setup. The comments in `.env.example` explain each value; the short version:

1. Install **Node.js** (LTS) from https://nodejs.org
2. Clone this repo and the game repo side by side
3. `npm install`
4. Copy `.env.example` to `.env` and fill in the Google credentials plus a `JWT_SECRET`
5. `npm run seed` once to insert the starter monsters
6. `npm start`. The API listens on http://localhost:3000

Then start the game. `npm run start:all` inside EarthFateGame also boots the API for you, if the repos are siblings.

## Technical overview (for developers & recruiters)

### Stack

| Concern | Choice |
|---|---|
| Framework | express 5 |
| Auth | jsonwebtoken (JWT, 24h default) + bcrypt password hashes |
| Security | helmet, cors (strict origin list in prod), express-rate-limit |
| Datastore | google-spreadsheet: two tabs (`users`, `characters`) behind `API/utils/store.js` |
| Tests | jest + supertest (store mocked; 98 tests) |
| Quality | eslint + prettier, CommonJS, Node 22+ |

### Endpoints

All routes use the `/api/v1` prefix. `GET /health` (no prefix) reports `{ "status": "ok" }`.

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/auth/signup` | No | Register user |
| POST | `/api/v1/auth/login` | No | Login |
| GET | `/api/v1/characters/random` | No | Random character (monster or player) |
| GET | `/api/v1/characters` | Yes | List caller's characters |
| POST | `/api/v1/characters` | Yes | Create character |
| GET | `/api/v1/characters/:id` | No | Get character by ID |
| PATCH | `/api/v1/characters/:id` | Yes | Update own character |
| DELETE | `/api/v1/characters/:id` | Yes | Delete own character |

Ownership is enforced on writes: a write to another player's character returns **404**, not 403, so the API never confirms the character exists.

### Request bodies

**POST /api/v1/characters**

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| name | string | Yes | 2-30 characters |
| atk | number | Yes | 0-100 |
| intelligence | number | Yes | 0-100 |
| health | number | Yes | 1-500 |
| isMonster | boolean | No | Ignored. Monsters only come from seeds |

**PATCH /api/v1/characters/:id**: at least one of `name`, `atk`, `intelligence`, `health`. `id`, `idPlayer`, `isMonster`, `img` are not editable.

**POST /api/v1/auth/signup and /api/v1/auth/login**

| Field | Type | Rules |
|-------|------|-------|
| username | string | 3-30 characters, unique |
| password | string | 8+ characters |

### Responses

Success returns the resource directly, with no envelope:

```json
{ "id": "uuid", "username": "testuser", "token": "<JWT>" }
```

```json
{ "id": "uuid", "name": "Conan", "atk": 60, "intelligence": 40, "health": 250, "isMonster": false, "img": "hero.png", "idPlayer": "uuid" }
```

Errors use `{ "error": "message" }`.

| Status | Meaning |
|--------|---------|
| 200 / 201 / 204 | OK / created / deleted |
| 400 | validation error, malformed id or JSON |
| 401 | missing or invalid token |
| 404 | unknown route, or character not found / not yours |
| 409 | username already taken |
| 413 | body above 10kb limit |
| 429 | rate limit reached |
| 500 | internal error |

### Persistence

`API/utils/store.js` is the **only** file that talks to Google Sheets. The rest of the API sees plain functions (`findUserByUsername`, `createCharacter`, and so on). Two tabs act as tables: `users` and `characters`. Reads are briefly cached and read-modify-write operations are serialized per table, which keeps the spreadsheet usable at demo scale. A move to SQLite or Postgres later means a rewrite of that one file.

### Configuration

Copy `.env.example` to `.env`. Key variables: `PORT`, `JWT_SECRET`, `BCRYPT_SALT_ROUNDS`, `CORS_ORIGIN`, `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`/`GOOGLE_PRIVATE_KEY` (or `GOOGLE_SERVICE_ACCOUNT_JSON`), `RATE_LIMIT_*`, `TRUST_PROXY`, `HSTS_*`. In production the app **refuses to boot** with a missing or fallback `JWT_SECRET`, a wildcard `CORS_ORIGIN`, or a non-HTTPS origin. Misconfiguration fails fast at boot, so problems surface before deploy.

### Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Run the API |
| `npm run dev` | Run with auto-restart (nodemon) |
| `npm run seed` | Insert starter monsters (idempotent) |
| `npm test` | Jest suite: 98 tests for auth, ownership, validation, rate limits, headers |
| `npm run lint` / `npm run format` | ESLint / Prettier |

### Project structure

```
API/
├── config/index.js        # env parsing + production fail-fast checks
├── server.js              # entry point, middleware pipeline, graceful shutdown
├── routes/                # auth.js, characters.js, health.js
├── middleware/            # authMiddleware, errorHandler, notFound
├── utils/                 # store.js (Sheets), validators.js, appError.js, logger.js
├── scripts/seed.js        # monster seed data
└── tests/                 # supertest HTTP tests + unit tests
```

### Current state & known gaps

It works locally and its test suite passes. Honest backlog: no account lockout or token revocation yet, in-memory rate limits (single instance), a login timing side channel, and the Sheets datastore ceiling described above. `TASKS.md` tracks the public roadmap; deeper security notes stay in private docs.
