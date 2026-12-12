# RedFriends Development Baseline

**Updated:** 2026-12-04 (Phase 1 final verification)
**Database safety:** The owner reports the approved isolated Atlas integration suite passed. No connection to the original Capstone database was performed.

## Repository and environment

- Branch: `fix/backend-foundation`.
- `Backend/.env` was confirmed tracked without displaying its content, removed from the Git index with `git rm --cached -- Backend/.env`, and preserved locally. Root/backend ignore rules now cover environment files while allowing `.env.example`.
- Required backend variable names: `DB_URL`, `JWT_SECRETKEY`. Optional names: `PORT`, `NODE_ENV`, `CORS_ORIGINS`. No credential values are documented.
- The tracked env removal does not remove any historic copies. Rotate any credentials that may have been valid; no credentials were read, rotated, or used to connect.
- `node_modules`, `dist`, `build`, `coverage`, and logs are ignored. Build output is generated locally by the frontend build and is not committed.

## Runtime and dependencies

| Runtime/check | Result |
|---|---|
| Node used in this environment | `v25.2.1` |
| npm used in this environment | `11.6.2` via `npm.cmd` |
| Recommended project runtime | Node.js 24 LTS |
| Node 24 compatibility | Every locked backend/frontend package with a declared `engines.node` range accepts Node `24.12.0`. The local execution environment is Node 25, not Node 24. |

Both projects have npm v3 lockfiles. Final `npm ci` runs passed for both projects after dependency updates; neither install required regenerating a lockfile. Dependency ranges were not major-upgraded.

- Backend retains Express 4, Mongoose 8, bcryptjs, jsonwebtoken, dotenv, cors, and nodemon. `cookie-parser` was removed because cookie authentication is not used. Helmet and express-rate-limit were added for the requested headers and rate limits. Supertest was added as a development-only HTTP test dependency. A `qs` override pins patched `qs@6.16.2`, compatible with the Express 4 dependency tree.
- Frontend manifest remains React 19, Vite 7 (lockfile resolves `7.3.8`), and Tailwind CSS 4. Audit-compatible locked transitive updates were applied without changing declared dependency ranges.
- Backend scripts: `npm.cmd start --prefix Backend`, `npm.cmd run dev --prefix Backend`, `npm.cmd test --prefix Backend`, `npm.cmd run test:integration:safety --prefix Backend`, and `npm.cmd run test:integration --prefix Backend` (the last requires explicit isolated test DB configuration).
- Frontend scripts: `npm.cmd run dev --prefix Frontend`, `npm.cmd run lint --prefix Frontend`, `npm.cmd run build --prefix Frontend`, `npm.cmd run preview --prefix Frontend`.

## Configuration and safe local setup

1. Copy `Backend/.env.example` to ignored `Backend/.env`.
2. Set `DB_URL` only to a MongoDB instance explicitly confirmed as isolated development data. The old local value was not read or tested; do not assume it is safe.
3. Generate a unique `JWT_SECRETKEY` of at least 32 characters. Do not use the example placeholder.
4. Configure `PORT` and `NODE_ENV` as needed. Set `CORS_ORIGINS` to exact comma-separated frontend origins; production requires at least one.
5. Run `npm.cmd ci --prefix Backend` and `npm.cmd ci --prefix Frontend`.
6. Run backend tests and frontend lint/build. Start the server only after the database isolation check and secret configuration.

No trust-proxy setting is enabled automatically. Document the actual trusted reverse-proxy topology before configuring it.

## Commands and actual validation results

| Command/check | Result |
|---|---|
| `node --version` | Passed: `v25.2.1`. |
| `npm --version` | PowerShell invocation unavailable because execution policy blocked `npm.ps1`; `npm.cmd --version` passed with `11.6.2`. |
| `npm.cmd ci --prefix Backend` | Passed against final lockfile (162 packages added; 0 vulnerabilities reported). |
| `npm.cmd ci --prefix Frontend` | Passed against final lockfile (171 packages added; 0 vulnerabilities reported). |
| Backend `npm audit` | Initially reported 8 advisories (including 2 critical); compatible dependency updates and a patched `qs` override yielded 0 reported vulnerabilities. |
| Frontend `npm audit` | Initially reported 18 advisories (including 1 critical); semver-compatible lockfile fixes yielded 0 reported vulnerabilities. |
| Backend tests (`npm.cmd test --prefix Backend`) | Agent rerun: passed, 21 tests, 0 failures, 0 skipped; exit 0. These use Mongoose stubs/test doubles and do not connect to MongoDB. |
| Integration target guards (`npm.cmd run test:integration:safety --prefix Backend`) | Agent rerun: passed, 3 tests, 0 failures, 0 skipped; exit 0; no MongoDB connection. |
| MongoDB-backed integration suite | Owner-reported: 12 tests passed, 0 failed/skipped/cancelled, approximately 10.56 seconds against Atlas `redfriends_test_atlas_01`; owner reports authenticated role was `readWrite` restricted to that database. Not rerun by this agent. |
| Backend `node --check` | Agent rerun: passed for all 29 JavaScript/CommonJS files under `Backend`, excluding dependencies; exit 0. |
| Backend and frontend full/production npm audits | Agent rerun: all four commands passed with 0 vulnerabilities; exit 0 for each. |
| Frontend `npm.cmd run lint --prefix Frontend` | Agent rerun passed; exit 0. Frontend application source was not modified. |
| Frontend `npm.cmd run build --prefix Frontend` | Agent rerun passed; Vite 7.3.8 built the production bundle; exit 0. |
| `git diff --check HEAD` | Agent rerun passed; exit 0. |
| Bruno collection validation | Not run; no Bruno CLI validation was available. Requests were revised for the new contract and environment variables. |
| MongoDB connectivity/writes | Owner reports the integration suite ran only against the approved isolated test database; this agent did not connect to MongoDB or the original Capstone database. |

## Known blockers and limitations

- Node 24 itself was not installed or used; compatibility is based on locked package engine declarations. The current runtime is Node 25.
- `npm ci` passed against the final Phase 1 lockfiles; Phase 1.1 full and production-only audits report zero vulnerabilities for both projects.
- The owner-reported MongoDB integration run does not replace deployment, load, or security penetration testing. See `docs/DATABASE_TESTING.md` for exact scope and a read-only cleanup verification command.
- Local credentials may have been historically exposed because `Backend/.env` was tracked. Rotation is an owner/provider action; no history rewrite or automatic rotation was done.
- Legacy plaintext passwords or data outside the new validation rules need a separately reviewed migration. No existing records were inspected or modified.
- Frontend remains the starter interface; no frontend source changes were made.
- In-memory rate limiting is per process, not distributed across multiple service instances.
- Donor uniqueness remains application-level and can race on concurrent requests; adding a unique index requires duplicate-data review and a migration plan.
