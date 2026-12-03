# RedFriends Project Audit

**Audit date:** 2026-12-03
**Scope:** Repository, backend, frontend, and Bruno collection review. No database connection or write operation was made.

## Current architecture

- **Backend:** CommonJS Node.js/Express 4 API with Mongoose 8 models. `Backend/src/server.js` mounts four route modules under `/api`, attempts a MongoDB connection, and listens on fixed port `8000`.
- **Frontend:** React 19 application bootstrapped by Vite 7. Tailwind CSS 4 is wired through the Vite plugin and imported in the global stylesheet.
- **API collection:** Bruno requests are in `Bruno_Testing/`, grouped into users, donors, blood requests, and campaigns.
- **Persistence:** MongoDB collections are represented by User, Donor, BloodRequest, and Campaign Mongoose models.
- **Application maturity:** The frontend remains the default Vite counter page. The API has basic registration/login and resource CRUD-like operations but is not yet a production-ready product.

## Existing feature inventory

### Implemented

- User signup with bcrypt password hashing and login with bcrypt comparison.
- One-hour JWT creation and a token cookie in the login response.
- Read/create/update controller operations for donor, blood request, and campaign resources; user read, signup/login, and update operations.
- Mongoose timestamps and basic required-field constraints; a unique email constraint; a blood-request status enum.
- Frontend React/Vite starter screen and Tailwind CSS 4 integration.
- Bruno request files for several API operations.

### Not implemented or not wired

- RedFriends user-facing experience, navigation, page routes, forms, and API client.
- Frontend authentication/session handling, state management, authorization-aware UI, and API error/loading flows.
- Password reset, two-factor authentication, notifications, real-time updates, matching, urgency prioritization, donor search/filtering, campaign participation, or reminders described in the repository README.
- Resource deletion, administrative roles, and an authorization/ownership policy.
- Automated backend tests and meaningful Bruno assertions.
- Consistent validation, centralized error handling, production configuration, and deployment health/readiness behavior.

## API inventory

The API base paths below are mounted by the server on port `8000`. “JWT required” means the route invokes `authMiddleware`; currently that middleware reads the token from the URL query parameter named `token`.

| Method | Path | JWT required | Behavior |
|---|---|---:|---|
| GET | `/api/users` | No | Lists users; returns complete documents including password hashes. |
| GET | `/api/users/:id` | No | Reads a user by ID; returns the complete document including password hash. |
| POST | `/api/users/signup` | No | Creates a user and returns the created document, including its password hash. |
| POST | `/api/users/login` | No | Verifies credentials, sets a cookie, and returns a JWT in the JSON response. |
| PUT | `/api/users/update-user/:id` | No | Updates user fields; accepts and stores a supplied password without hashing. |
| GET | `/api/donors` | Yes | Lists donors and populates user name, email, blood group, and phone. |
| GET | `/api/donors/:id` | Yes | Reads a donor and populates user name, email, blood group, and phone. |
| POST | `/api/donors/create-donor` | Yes | Creates a donor using a client-provided user ID. |
| PUT | `/api/donors/update-donor/:id` | No | Updates donor availability and last donation date. |
| GET | `/api/requests` | Yes | Lists blood requests and populates requester name and email. |
| GET | `/api/requests/:id` | Yes | Reads a blood request and populates requester name and email. |
| POST | `/api/requests/create-bloodReq` | Yes | Creates a request using a client-provided requester ID and status. |
| PUT | `/api/requests/update-bloodReq/:id` | No | Updates request fields, including status; does not validate update values. |
| GET | `/api/campaigns` | Yes | Lists campaigns and populates organizer name and email. |
| GET | `/api/campaigns/:id` | Yes | Reads a campaign and populates organizer name and email. |
| POST | `/api/campaigns/create-campaign` | Yes | Creates a campaign using a client-provided organizer ID. |
| PUT | `/api/campaigns/update-campaign/:id` | No | Updates campaign fields; does not validate update values. |

No DELETE endpoints are defined. No role-based access control is present.

## Database model inventory

All four schemas use Mongoose timestamps (`createdAt`, `updatedAt`).

| Model | Fields and constraints | Relationships |
|---|---|---|
| **User** | `name` (required string), `email` (required, unique string), `password` (required string), `phone` (required string), `bloodGroup` (required string), `location` (optional string), `isDonor` (boolean, default `false`) | Referenced by Donor, BloodRequest, and Campaign. |
| **Donor** | `lastDonationDate` (optional date), `availability` (boolean, default `true`) | `user` is a required ObjectId reference to User. |
| **BloodRequest** | `patientName`, `bloodGroup`, `units`, `hospital`, `city` (required); `date` (date, default now); `status` (Pending/Accepted/Completed, default Pending) | `requester` is a required ObjectId reference to User. |
| **Campaign** | `title`, `date`, `location`, `number` (required); `description` (optional) | `organizer` is a required ObjectId reference to User. |

The models do not define additional format/range constraints for email, phone, blood group, units, campaign number, or dates. The donor/user relationship is a reference, not a uniqueness or ownership guarantee.

## Security issues

Severity reflects the source-code evidence and potential impact. The contents of the tracked environment file were not inspected or disclosed, so whether its values are live credentials is unknown.

| Severity | Finding | Evidence and impact |
|---|---|---|
| **High** | Tracked environment file | `Backend/.env` is tracked by Git and contains variable assignments for `DB_URL` and `JWT_SECRETKEY`. The backend ignore file includes `.env`, but ignore rules do not untrack files already in Git. Treat the values as exposed if they are or were valid; rotate them and review repository history through an approved process. |
| **High** | Public user data and password-hash exposure | `GET /api/users`, `GET /api/users/:id`, and signup return unfiltered User documents, including password hashes and personal data. Hashes enable offline password-guessing if copied. |
| **High** | Unauthenticated profile modification and unhashed password update | `PUT /api/users/update-user/:id` has no authentication middleware and passes `password` directly to `findByIdAndUpdate`. A caller can alter user data by ID, and a submitted password is not bcrypt-hashed. |
| **High** | Unprotected resource updates and missing ownership checks | Donor, blood-request, and campaign PUT routes have no authentication middleware. No controller verifies that the authenticated user owns the resource. Protected create handlers also accept client-supplied donor `user`, request `requester`, and campaign `organizer` IDs instead of deriving ownership from the verified identity. |
| **High** | JWT in query string and identity claim mismatch | The middleware reads `req.query.token`, while login also returns the JWT as JSON. Query-string tokens can be retained in request logs, browser history, and other URL-bearing systems. Login signs `{ userId, email }`, but middleware sets `req.userId` from `verifyy.id`, which is not the claim it created; `req.userId` is therefore undefined. |
| **Medium** | Donor contact-data exposure | Any authenticated caller can list/read donors populated with email and phone. There is no privacy filtering, consent control, or access policy. |
| **Medium** | Cookie authentication is not configured | `cookie-parser` is imported in the user controller but unused; the server does not install cookie-parser. The login cookie has no explicit `httpOnly`, `secure`, or `sameSite` options. The authentication middleware does not read the cookie. |
| **Medium** | Incomplete input validation and error disclosure | Validation is mostly limited to Mongoose required fields and some ObjectId checks. Request units, blood group formats, email/phone formats, and business rules are not checked. BloodRequest and Campaign update operations omit `runValidators`. Most handlers return raw exception messages to clients and map varied errors to 500. |

## Reliability, configuration, and runtime risks

- The server starts the MongoDB connection and calls `app.listen` without waiting for the database connection. Connection failure is logged but does not stop or mark the HTTP server unhealthy.
- The database helper module is commented-out dead code. There is no connection lifecycle handling, graceful shutdown, or validated startup configuration.
- `DB_URL` is used directly without an explicit missing-value check. Database connection errors are printed to the console.
- `JWT_SECRETKEY` is read when signing/verifying without a startup configuration check. A missing value will cause authentication operations to fail at runtime.
- The server hardcodes port `8000`, rather than using a configurable port.
- No CORS middleware is configured. Browser requests from a separate frontend origin will not have an explicit allowed-origin policy.
- The middleware conditionally loads dotenv from `../config/.env`, which is not the tracked `Backend/.env` path in normal Backend-directory execution. The server and controllers separately call dotenv, making configuration loading order/location inconsistent and dependent on the process working directory.
- Backend `package.json` has no `start` or `dev` script. Its only `test` script intentionally exits with an error.
- There is no request body size policy, rate limiting, structured logging, or centralized Express error handler.

## Bruno API collection audit

- Collection requests target `localhost:3000` for user requests and `localhost:5000` for donor requests; the backend listens on `8000`. Blood-request and campaign requests use `8000`.
- User signup is named `User_Signup` but sends `POST /api/users/login` with login-shaped credentials, so it does not exercise signup.
- `User_GetById` is a PUT to the update endpoint, not a GET-by-ID request. It also contains a hardcoded user ID.
- The `DONOR/PUT_Donor.bru` request has an empty URL and no body. `DONOR/POST_BR.bru` is a GET request despite its name.
- Several donor, user, request, and campaign requests embed fixed MongoDB IDs, so they depend on data that may not exist and can target unintended records.
- `auth: inherit` appears in requests, but the collection and folder metadata reviewed do not define a shared authentication configuration or environment. Requests for protected routes therefore lack a reliable token setup.
- Request bodies include client-supplied requester/organizer/user IDs; these reflect the current API contract but should be replaced with identity derived from authentication in a secure design.
- Bruno files define requests but no response assertions, test scripts, or coverage for auth failures, validation, authorization, error cases, or sensitive-field redaction.
- Some sample values are stale or inconsistent with a dependable repeatable test setup. Credential-like sample values are intentionally not reproduced here.

## Frontend audit

- `Frontend/src/App.jsx` is the stock Vite/React counter and links to the Vite and React logos; it does not implement RedFriends UI or call the backend.
- `Frontend/src/main.jsx` mounts the app with React StrictMode. There is no router, application layout, feature component, API client, state store, auth/session handling, or form validation.
- `Frontend/src/index.css` imports Tailwind CSS 4. `vite.config.js` includes `@tailwindcss/vite`; this is the existing Tailwind 4 integration. Styling otherwise remains starter CSS.
- `Frontend/index.html` retains the Vite favicon and generic title.
- ESLint 9 flat configuration is present with React Hooks and React Refresh rules. The package defines `lint`, `build`, `dev`, and `preview` scripts.
- No frontend test script or test suite is configured.

## Recommended implementation priorities

1. **Contain credential exposure:** rotate any valid secrets present in the tracked environment file; move secrets to local environment configuration; stop tracking the file through a reviewed change and evaluate history exposure.
2. **Establish authentication and authorization:** define a stable JWT identity claim, use authorization headers or a correctly configured secure cookie, protect every mutation, enforce per-resource ownership, and derive requester/organizer/donor identity server-side.
3. **Protect personal and credential data:** exclude password hashes from every response by default, remove public user-list exposure or restrict it, and design privacy/consent controls for donor contact data.
4. **Harden validation and error handling:** validate request schemas and business rules, enable update validators, normalize errors, and avoid returning internal exception details.
5. **Make startup reliable:** validate required configuration, connect to MongoDB before accepting requests, fail clearly on startup errors, support graceful shutdown and configurable port, and configure CORS/cookie handling deliberately.
6. **Create a repeatable backend verification baseline:** add usable start/dev scripts and automated tests; repair Bruno URLs, endpoint verbs, auth setup, data setup, and assertions.
7. **Build the actual frontend:** implement routed RedFriends screens, API integration, auth state, and accessible loading/error/empty states, replacing starter assets and styles.
8. **Implement domain features iteratively:** donor matching, request lifecycle, campaign participation, notifications, and other README-described workflows only after authorization and privacy foundations are in place.
