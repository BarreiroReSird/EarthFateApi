# EarthFateApi

Backend API for EarthFateGame. The game lost access to its original API, so I am rebuilding the backend from scratch.

**About this project:** This is a personal project to revive a game I built when I started studying programming. The original API is no longer available, so I am taking the chance to improve the code, add proper structure, and include professional features (auth, persistence, tests).

Related project: https://github.com/BarreiroReSird/EarthFateGame

## Stack

- express - Web framework
- helmet - Security headers
- cors - CORS configuration
- bcrypt - Password hashing
- jsonwebtoken - JWT authentication
- express-rate-limit - Rate limiting
- google-spreadsheet - Database (Google Sheets)
- jest - Testing framework

## Setup

### Prerequisites

- Node.js v22 or higher
- npm
- Google account for the database

### Installation

```bash
npm install
cp .env.example .env
```

### Running

Production:
```bash
npm start
```

Development (auto-restart):
```bash
npm run dev
```

The API runs at `http://localhost:3000`

### Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 3000) |
| `GOOGLE_SHEET_ID` | Spreadsheet ID from URL |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service account email |
| `GOOGLE_PRIVATE_KEY` | Service account private key |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Full key file JSON (alternative) |
| `JWT_SECRET` | JWT signing secret |
| `BCRYPT_SALT_ROUNDS` | Bcrypt salt rounds |
| `CORS_ORIGIN` | Allowed CORS origins (comma separated) |
| `RATE_LIMIT_GENERAL_MAX` | Requests per 15 min (default: 300) |
| `RATE_LIMIT_AUTH_MAX` | Auth requests per 15 min (default: 25) |
| `TRUST_PROXY` | Number of reverse proxies (default: false) |
| `HSTS_INCLUDE_SUBDOMAINS` | HSTS for subdomains (default: false) |
| `HSTS_PRELOAD` | HSTS preload (default: false) |

Set `TRUST_PROXY` to the exact number of proxies. Without this, rate limiting shares one bucket across all users.

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Run the API |
| `npm run dev` | Run with auto-restart |
| `npm run seed` | Insert monsters into spreadsheet |
| `npm test` | Run tests |
| `npm run test:coverage` | Run tests with coverage |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |

## Endpoints

All routes use `/api/v1` prefix.

### General

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check |

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/auth/signup` | No | Register user |
| POST | `/api/v1/auth/login` | No | Login |

### Characters

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/characters/random` | No | Random character |
| GET | `/api/v1/characters` | Yes | List user characters |
| POST | `/api/v1/characters` | Yes | Create character |
| GET | `/api/v1/characters/:id` | No | Get character by ID |
| PATCH | `/api/v1/characters/:id` | Yes | Update character |
| DELETE | `/api/v1/characters/:id` | Yes | Delete character |

### Request Bodies

**POST /api/v1/characters:**

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| name | string | Yes | 2-30 characters |
| atk | number | Yes | 0-100 |
| intelligence | number | Yes | 0-100 |
| health | number | Yes | 1-500 |
| isMonster | boolean | No | Ignored |

**PATCH /api/v1/characters/:id:** At least one field required. id, idPlayer, isMonster and img are not editable.

**POST /api/v1/auth/signup and /api/v1/auth/login:**

| Field | Type | Rules |
|-------|------|-------|
| username | string | 3-30 characters, unique |
| password | string | 8+ characters |

### Response Format

Success returns the resource directly:

```json
{
    "id": "uuid",
    "username": "testuser",
    "token": "<JWT>"
}
```

Character response:

```json
{
    "id": "uuid",
    "name": "Conan",
    "atk": 60,
    "intelligence": 40,
    "health": 250,
    "isMonster": false,
    "img": "hero.png",
    "idPlayer": "uuid"
}
```

Error response:

```json
{
    "error": "Character not found"
}
```

### Status Codes

- 200 OK
- 201 Created
- 204 No Content (delete)
- 400 validation error, malformed id or JSON
- 401 missing or invalid token
- 404 unknown route, character not found, or character owned by another user
- 409 username already taken
- 413 payload above 10kb limit
- 429 rate limit reached
- 500 internal error

## Project Structure

```
API/
├── config/
│   └── index.js              # Configuration
├── server.js                 # Entry point
├── routes/
│   ├── auth.js               # Auth routes
│   ├── characters.js         # Character routes
│   └── health.js             # Health check
├── utils/
│   ├── appError.js           # Error with HTTP status
│   ├── store.js              # Database access
│   ├── validators.js         # Input validation
│   └── logger.js             # Logging
├── scripts/
│   └── seed.js               # Seed monsters
├── tests/
│   ├── setupEnv.js           # Test environment
│   └── api.test.js           # HTTP tests
└── middleware/
    ├── authMiddleware.js     # JWT auth
    ├── notFound.js           # 404 handler
    └── errorHandler.js       # Error handler
```

## Breaking Changes

Old endpoints moved to `/api/v1` prefix with RESTful paths. The Angular client needs to update its service calls. See TASKS.md for details.

## Tests

Run the test suite:

```bash
npm test
```

Tests cover auth, permissions, validation, rate limiting and error responses. They use their own environment and mock the database.
