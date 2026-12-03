# RedFriends Development Baseline

**Checked:** 2026-12-03
**Safety:** No MongoDB connection, database write, dependency installation, Git history change, or application source change was performed.

## Repository state

- Current branch: `chore/project-audit` (**passed**).
- Working tree before documentation: clean (**passed**).
- `Backend/.env` is tracked despite the `Backend/.gitignore` `.env` pattern. The environment file was not opened; only the variable names were checked.
- Tracked environment variable names: `DB_URL`, `JWT_SECRETKEY`. No values are included in this document.
- No tracked `node_modules`, `dist`, `build`, `.pem`, or `.key` paths were found. Backend and frontend ignore rules cover `node_modules`; the frontend ignore rules cover `dist`. The backend ignore file contains only `node_modules` and `.env`; there is no root `.gitignore`.
- No `node_modules` directory exists under either `Backend` or `Frontend`.

## Runtime versions and compatibility

| Check | Result |
|---|---|
| `node --version` | `v25.2.1` (**passed**) |
| First PowerShell `npm --version` invocation | **Unavailable:** PowerShell execution policy blocked loading `npm.ps1`; no package-manager command ran in that invocation. |
| `npm.cmd --version` | `11.6.2` (**passed**) |
| Vite engine requirement from the frontend lockfile | `^20.19.0 || >=22.12.0` |
| Node compatibility with locked Vite | Node `v25.2.1` satisfies the declared Vite engine range (**passed**) |

## Dependency information

Both projects have `package.json` and npm lockfiles (lockfile version 3). Dependencies are **not installed** in this checkout.

- **Backend:** Express `^4.21.2`, Mongoose `^8.12.1`, bcryptjs `^3.0.2`, jsonwebtoken `^9.0.3`, dotenv `^16.4.7`, cookie-parser `^1.4.7`, cors `^2.8.5`, nodemon `^3.1.9`.
- **Frontend:** React/React DOM `^19.2.0`, Vite `^7.3.1`, Tailwind CSS and `@tailwindcss/vite` `^4.2.0`; ESLint `^9.39.1` and associated React plugins are development dependencies.
- No dependency versions were upgraded or changed.

To install exactly from each lockfile when installation is approved:

```powershell
npm.cmd ci --prefix Backend
npm.cmd ci --prefix Frontend
```

## Existing commands

### Backend

- `Backend/package.json` defines only `test`, which deliberately prints “Error: no test specified” and exits with status 1.
- There are no backend `start` or `dev` npm scripts.
- The server entry file is `Backend/src/server.js`; direct execution would attempt a MongoDB connection and start listening on port `8000`. **Do not run it until `DB_URL` has been explicitly confirmed as an isolated development database.**

### Frontend

Defined in `Frontend/package.json`:

- `npm run dev` — Vite development server.
- `npm run build` — production build.
- `npm run lint` — ESLint.
- `npm run preview` — preview a built bundle.

## Validation results

| Check | Result | Details |
|---|---|---|
| Branch and worktree inspection | **Passed** | Branch is `chore/project-audit`; worktree was clean before documentation changes. |
| Tracked files and ignore rules | **Passed with finding** | Tracked `Backend/.env` found; no tracked build output or dependency directory found. See repository state above. |
| Node version | **Passed** | `node --version` returned `v25.2.1`. |
| npm version | **Passed with invocation note** | `npm --version` was blocked by the PowerShell script execution policy; `npm.cmd --version` returned `11.6.2`. |
| Backend JavaScript syntax | **Passed** | `node --check` completed successfully for all 15 `.js` files under `Backend/src`. This did not execute the server or connect to MongoDB. |
| Frontend lint | **Skipped** | Dependencies are absent; lint was not run and dependencies were not installed. |
| Frontend build | **Skipped** | Dependencies are absent; build was not run and dependencies were not installed. |
| Backend tests | **Skipped** | No backend test suite exists; the configured test script is a failing placeholder. |
| MongoDB connectivity or writes | **Not performed** | No connection or database operation was attempted. |

After dependencies are installed, the frontend checks can be run with:

```powershell
npm.cmd run lint --prefix Frontend
npm.cmd run build --prefix Frontend
```

## Environment and safe local development

The backend reads `DB_URL` and `JWT_SECRETKEY`. This audit intentionally records names only. Do not copy secret values into source control, issue comments, terminal transcripts, or Bruno request files.

Safe sequence for local setup:

1. Confirm with the database owner that the MongoDB instance is isolated development data before configuring `DB_URL`. Do not point the app at production or shared data.
2. Rotate any valid credentials represented by the tracked `Backend/.env`; repository tracking makes their exposure a concern. Remove the file from version control in a separately reviewed change and keep only a local, ignored environment file.
3. Install dependencies from the existing lockfiles using the `npm.cmd ci` commands above; do not upgrade packages as part of this baseline.
4. Run frontend lint and build. For backend execution, wait until the connection/authentication startup issues in `PROJECT_AUDIT.md` are addressed and a confirmed isolated database is configured.
5. Do not use the current Bruno sample IDs or credential-like sample values against a shared or production service.

## Known blockers

- Dependencies are not installed; frontend lint/build results are unavailable until installation.
- The tracked backend environment file requires credential exposure review and remediation.
- Backend has no usable start/dev script or real test suite.
- Backend startup does not wait for MongoDB and currently listens even after connection failure.
- Query-string JWT handling, unprotected mutation routes, missing ownership enforcement, and password-hash response exposure make the current API unsafe for production use.
- Frontend is still the Vite starter and does not provide application functionality.
