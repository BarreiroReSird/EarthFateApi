# Tasks

## Priority 1: Make the game work with the API

- [ ] Connect the Angular game to the new API endpoints
- [ ] Update `logins.service.ts` to use JSON bodies instead of FormData
- [ ] Update field names from Portuguese to English (int -> intelligence, vida -> health)
- [ ] Implement JWT token storage and Authorization header
- [ ] Update response format handling (remove code/data wrapper)
- [ ] Fix `isMonset` typo in the game (currently `isMonster` in API)
- [ ] Test full flow: signup, login, create, list, random, patch, delete

## Priority 2: Database and validation

- [ ] Test `utils/store.js` against real Google Sheets
- [ ] Add `config/env.js` validation on startup
- [ ] Verify Google Sheets connection and schema
- [ ] Run `npm run seed` to insert test monsters

## Priority 3: Security

- [ ] Review rate limiting configuration
- [ ] Add account lockout after failed logins
- [ ] Implement token revocation
- [ ] Add shared rate limit store for production
- [ ] Review input validation on all endpoints
- [ ] Test for common injection attacks

## Priority 4: Documentation

- [ ] Write OpenAPI spec (`openapi.yaml`)
- [ ] Document all nine routes with auth, bodies and status codes
- [ ] Decide on Swagger UI or static spec serving
- [ ] Update endpoint table in README

## Priority 5: Features

- [ ] User profile endpoints (change password)
- [ ] Limit character creation per user
- [ ] Add unit tests for validators
- [ ] Add workflow tests when features have state machines

## Priority 6: Deployment

- [ ] Set up production environment
- [ ] Configure HTTPS
- [ ] Set up reverse proxy
- [ ] Configure production CORS origin
- [ ] Set up graceful shutdown
- [ ] Add health check monitoring

## Priority 7: Code quality

- [ ] Add eslint-plugin-jest
- [ ] Set up Husky pre-commit hooks
- [ ] Add Docker setup
- [ ] Improve test coverage
- [ ] Add integration tests

## Completed

- [x] Choose Google Sheets as database
- [x] Define schema in `utils/store.js`
- [x] Implement `utils/store.js` with Google Sheets API
- [x] Create seed script for monsters
- [x] Set CORS_ORIGIN in .env
- [x] Add JSDoc to `utils/store.js`
- [x] Add HTTP security tests
- [x] Set Node 22+ requirement in package.json
