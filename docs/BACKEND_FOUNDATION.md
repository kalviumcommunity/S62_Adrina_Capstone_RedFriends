# RedFriends Backend Foundation

## Structure

- `Backend/src/app.js` constructs and configures the Express application. Importing it does not start a listener or connect to MongoDB.
- `Backend/src/server.js` validates configuration, waits for MongoDB, starts the HTTP listener, and handles SIGINT/SIGTERM shutdown.
- `Backend/src/config/config.js` loads `Backend/.env` from an explicit path and validates required settings.
- `Backend/src/DB/database.js` owns the Mongoose connection lifecycle.
- `Backend/src/Middlewares/` contains bearer-token authentication, resource ownership checks, and centralized errors.
- `Backend/src/controllers/`, `routes/`, and `model/` implement User, Donor, BloodRequest, and Campaign API behavior.
- `Backend/src/utils/` contains request validation, async forwarding, and safe application errors.
- `Backend/test/` contains automated HTTP/security tests. They mock Mongoose access; they do not use a database.

## Runtime and local startup

Node.js 24 LTS is the recommended runtime. The Phase 1 environment ran Node `v25.2.1` and npm `11.6.2`; the locked direct dependencies declare compatible Node engine ranges for Node 24.

From the repository root, install locked dependencies:

```powershell
npm.cmd ci --prefix Backend
npm.cmd ci --prefix Frontend
```

Set up backend configuration:

1. Copy `Backend/.env.example` to `Backend/.env`.
2. Set `DB_URL` only to a MongoDB database explicitly confirmed to be isolated local development data.
3. Generate and set a unique `JWT_SECRETKEY` of at least 32 characters. Do not use the example placeholder.
4. Configure `PORT`, `NODE_ENV`, and the frontend origin list as needed.

Start and test the backend:

```powershell
npm.cmd run dev --prefix Backend
npm.cmd test --prefix Backend
```

Production entry point:

```powershell
npm.cmd start --prefix Backend
```

The backend listens only after a successful database connection. Startup exits non-zero on configuration, connection, or listener failure. Do not run these commands against the previously configured database until it has been confirmed isolated. Phase 1.3's owner-reported integration run used only the isolated test database; the original Capstone database was not used.

Verify the frontend without changing its source:

```powershell
npm.cmd run lint --prefix Frontend
npm.cmd run build --prefix Frontend
```

## Environment variables

Required: `DB_URL`, `JWT_SECRETKEY`.
Optional: `PORT` (defaults to `8000`), `NODE_ENV` (defaults to `development`), `CORS_ORIGINS` (defaults to `http://localhost:5173` outside production; required in production).

`CORS_ORIGINS` is a comma-separated list of exact HTTP(S) origins. Credentialed CORS and cookie authentication are disabled. The server does not enable `trust proxy`; configure that only for a known deployment proxy topology.

## Startup, health, and readiness

- `GET /api/health` returns `200 { "status": "ok" }` while the process can answer requests.
- `GET /api/ready` returns `200 { "status": "ready" }` only while Mongoose reports an open connection, otherwise `503 { "status": "unavailable" }`.
- Neither endpoint reveals connection strings or other infrastructure detail.
- SIGINT/SIGTERM closes the HTTP server and MongoDB connection.

## Middleware and error behavior

- Helmet security headers, exact-origin CORS allowlisting, 10 KB JSON/URL-encoded limits, a general API rate limit, and stricter signup/login rate limits are configured.
- Request logging includes method, path, status, and elapsed time only; request bodies, query strings, tokens, and credentials are not logged.
- Unknown routes return HTTP 404. Malformed JSON and invalid identifiers return HTTP 400. Validation errors return HTTP 400; duplicate keys return HTTP 409; missing authentication returns HTTP 401; authorization failures return HTTP 403; rate limits return HTTP 429.
- Error responses use `{ "error": { "code": "...", "message": "..." } }`. Unexpected server errors use a generic message, without stack traces or database details.

## Tests and verification

Run `npm.cmd test --prefix Backend` for the isolated mocked suite. Run `npm.cmd run test:integration:safety --prefix Backend` for test-target guard checks that do not connect to MongoDB. Run `npm.cmd run test:integration --prefix Backend` only after configuring the explicitly named and confirmed isolated test database described in `DATABASE_TESTING.md`. Integration tests use real routes and Mongoose, clean up only IDs created during that run, and always disconnect.

The owner reported that Phase 1.3's Atlas integration run against `redfriends_test_atlas_01` passed all 12 tests (0 failed, skipped, or cancelled; approximately 10.56 seconds) using a `readWrite` role restricted to that database. The run covered persistence, validation, privacy, ownership, schema/index behavior, cleanup, and connection closure. This result was reported by the owner and was not rerun from this environment. See `DATABASE_TESTING.md` for the read-only post-run check and manual Bruno steps.

Known data-integrity limitation: donor-to-user uniqueness is checked in application code but is not protected by a unique database index, so concurrent duplicate creates can race. A future index requires checking/migrating existing duplicates; this is deliberately not changed as part of Phase 1.

## Credential history and database considerations

`Backend/.env` was removed from the Git index but preserved locally and is ignored. Removing a file from the current index does **not** remove old commits, clones, caches, or other copies. Rotate any credentials that may have been valid; this work does not automatically rotate credentials or rewrite Git history. Do not disclose secrets while reviewing history.

No destructive database migration or remote database access was performed. Passwords are now excluded by default from Mongoose queries and selected explicitly only for login; suspected legacy plaintext passwords, mixed-case emails, or nonconforming legacy blood-group/resource values require a separately planned migration/verification. Existing records were not inspected or rewritten.

## Deployment constraints

- Configure production `CORS_ORIGINS` to the exact deployed frontend origins.
- Terminate TLS at a trusted edge and set proxy behavior only after documenting the deployment topology.
- Use a unique production JWT key and protected secret management.
- Apply external infrastructure controls (TLS, backups, monitoring, and network restrictions); they are not supplied by this application configuration.
