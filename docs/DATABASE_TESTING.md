# RedFriends Database Integration Testing

## Database isolation and safety

The ordinary backend suite (`npm.cmd test --prefix Backend`) is the mocked/stubbed suite and never connects to MongoDB. Database integration tests are separate and only run with `npm.cmd run test:integration --prefix Backend`.

The integration runner:

- Requires an explicit `TEST_DB_URL`, `TEST_DB_NAME`, and matching `TEST_DB_CONFIRMATION`. It never falls back to `DB_URL`.
- Accepts only database names matching `redfriends_test_<unique-name>`.
- Refuses to run if `TEST_DB_URL` equals `DB_URL`.
- Allows loopback MongoDB targets by default. Remote targets require explicit approval through `REMOTE_TEST_DB_APPROVAL` and the exact database-name confirmation.
- Verifies the connected Mongoose database name before making records.
- Uses random synthetic emails and generated identifiers; stores hashes and tokens only in process memory.
- Deletes only documents whose IDs were returned to this test run, then closes the Mongoose connection. It never calls `dropDatabase`, `dropCollection`, or a broad delete.

Do not run integration tests against production, shared, or the pre-existing configured database.

## Phase 1.3 owner-executed live verification

The owner reported a successful run of `npm.cmd run test:integration --prefix Backend` against Atlas database `redfriends_test_atlas_01` on the approved cluster. The owner reported that authentication used a database-scoped `readWrite` role restricted to this database.

| Result reported by owner | Count |
|---|---:|
| Tests | 12 |
| Passed | 12 |
| Failed / skipped / cancelled | 0 / 0 / 0 |
| Duration | Approximately 10.56 seconds |

The reported scenarios covered health/readiness, registration, password hashing and serialization, duplicate email, login, profile access/updates, donor privacy, requests/campaigns, ownership checks, invalid input, and database schema/index behavior. This is an owner-reported execution; it was not rerun from this agent environment.

The integration test's `finally` block attempts deletion only for the IDs captured from successful creations, asserts that each cleanup operation fulfilled, disconnects Mongoose, and asserts the connection is closed. The reported all-passing result includes those final assertions. No collection or database is dropped.

## Local MongoDB

1. Install/run a local MongoDB server bound to loopback (`127.0.0.1`). Use a dedicated test database name such as `redfriends_test_local_01`; do not reuse the application's existing database name.
2. Set `TEST_DB_URL`, `TEST_DB_NAME`, and `TEST_DB_CONFIRMATION` in the current process environment. The URL must select the same dedicated database name. Do not copy the existing `DB_URL`.
3. Keep the URL in local secret/environment configuration, not command history, Bruno files, source control, or terminal output. A local no-auth loopback URI is suitable only when that local server is appropriately isolated.
4. Run `npm.cmd run test:integration --prefix Backend`.

For example, set `TEST_DB_NAME` and `TEST_DB_CONFIRMATION` to the same unique test database identifier and set `TEST_DB_URL` to a loopback MongoDB URI ending in that identifier. This document intentionally does not include a runnable credential-bearing URI.

The integration suite initializes model indexes in the dedicated test database, so its MongoDB account must be able to create and inspect indexes as well as insert, query, and delete the test-owned records. The test suite does not initialize or alter a database until the explicit integration command is run.

## MongoDB Atlas

Use only a separate Atlas project/cluster or a dedicated isolated test database whose owner has approved integration testing. Apply least-privilege credentials, restrict the network allowlist to the test runner, and set the URI as a process secret. Never paste the URI in a terminal command, chat, source file, or report.

The database name in the Atlas URI must use the `redfriends_test_` prefix and match both `TEST_DB_NAME` and `TEST_DB_CONFIRMATION`. Remote targets are blocked unless `REMOTE_TEST_DB_APPROVAL` is explicitly set to the approval marker defined by the test harness; set that marker only after the database owner has explicitly approved this specific isolated target. Phase 1.3's Atlas connection and role information are owner-reported, not independently verified from this agent environment.

## Required environment variable names

- `TEST_DB_URL` — the dedicated isolated test database URI (required; no fallback).
- `TEST_DB_NAME` — expected database name parsed from that URI (required).
- `TEST_DB_CONFIRMATION` — must exactly equal the expected database name (required).
- `REMOTE_TEST_DB_APPROVAL` — required only for a remote database and only after explicit owner approval.
- `DB_URL` — compared against `TEST_DB_URL` when present to reject reuse; it is not used as a fallback.

The integration test creates a random signing secret in memory. It does not need `JWT_SECRETKEY`, application `.env` secrets, or frontend configuration.

## Test commands

```powershell
npm.cmd test --prefix Backend
npm.cmd run test:integration:safety --prefix Backend
npm.cmd run test:integration --prefix Backend
```

`npm.cmd test` runs only the mocked tests under `Backend/test/`. `test:integration:safety` runs only the MongoDB-free target-guard tests. The explicit `test:integration` script runs both target-guard and MongoDB-backed tests. If the required test variables are missing or unsafe, the database test fails before connecting or writing.

The integration scenarios use the real Express app, routes, controllers, Mongoose models, and the configured dedicated database:

1. Health and database readiness.
2. Two synthetic account registrations and persisted password hash verification.
3. Duplicate email conflict; successful and failed login.
4. Authenticated profile retrieval and update; password/role field rejection.
5. Donor creation/retrieval, ownership spoof rejection, and contact-field privacy.
6. Blood request creation/retrieval, ownership spoof rejection, and cross-user detail/update rejection.
7. Campaign creation/retrieval, ownership spoof rejection, and cross-user update rejection.
8. Invalid ObjectId/payload and persisted schema/index checks.
9. Connection close and cleanup of suite-created documents.

No scenario deletes another user's data, clears a collection, or drops a database.

## Read-only post-run cleanup verification

The automated suite records created IDs in memory and removes those IDs in its `finally` block. The following optional check connects read-only to the explicitly configured test database and checks for the suite's distinctive account email prefix and any donor/request/campaign rows still referencing those accounts. Run it from the repository root in the PowerShell session containing the test variables. It prints counts only, never a URI, credential, email, token, or record:

```powershell
@'
const mongoose = require('./Backend/node_modules/mongoose');
const User = require('./Backend/src/model/User');
const Donor = require('./Backend/src/model/Donor');
const BloodRequest = require('./Backend/src/model/BloodRequest');
const Campaign = require('./Backend/src/model/Campaign');

(async () => {
  try {
    const parsed = new URL(process.env.TEST_DB_URL || '');
    const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (parsed.protocol !== 'mongodb+srv:' ||
        parsed.hostname !== 'cluster0.ay4ny.mongodb.net' ||
        parsed.username !== 'redfriends_test_user' ||
        databaseName !== 'redfriends_test_atlas_01' ||
        process.env.TEST_DB_NAME !== databaseName ||
        process.env.TEST_DB_CONFIRMATION !== databaseName) {
      throw new Error('Configured target does not match the approved test target');
    }

    await mongoose.connect(process.env.TEST_DB_URL, { serverSelectionTimeoutMS: 10000 });
    if (mongoose.connection.name !== databaseName) {
      throw new Error('Connected database name does not match the approved test database');
    }
    const users = await User.find({
      email: /^phase12-(one|two)-.*@example\.invalid$/i,
    }).select('_id').lean();
    const ids = users.map((user) => user._id);
    const [donors, requests, campaigns] = ids.length
      ? await Promise.all([
          Donor.countDocuments({ user: { $in: ids } }),
          BloodRequest.countDocuments({ requester: { $in: ids } }),
          Campaign.countDocuments({ organizer: { $in: ids } }),
        ])
      : [0, 0, 0];
    const result = { matchingSuiteUsers: users.length, linkedDonors: donors, linkedRequests: requests, linkedCampaigns: campaigns };
    console.log(JSON.stringify(result));
    if (Object.values(result).some((count) => count !== 0)) process.exitCode = 1;
  } catch {
    console.error('Read-only cleanup verification failed; no record data or connection details were printed.');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => { process.exitCode = 1; });
  }
})();
'@ | node -
```

Expected output is all zero counts. This check is read-only and does not delete anything. It checks resources still linked to matching suite accounts; rely on the integration suite's successful cleanup assertions for the stronger per-ID cleanup result.

## Credential-safe comparison with the original application database

Run this in a fresh PowerShell session after setting the approved `TEST_DB_URL`, without setting a temporary `DB_URL` override. It loads the local ignored `Backend/.env` only to compare URI host/database metadata; it never connects to either URI and prints only a boolean. It does not display credentials or either URI:

```powershell
@'
require('./Backend/node_modules/dotenv').config({ path: 'Backend/.env' });
try {
  const test = new URL(process.env.TEST_DB_URL || '');
  const original = new URL(process.env.DB_URL || '');
  const testDatabase = decodeURIComponent(test.pathname.replace(/^\/+/, ''));
  const originalDatabase = decodeURIComponent(original.pathname.replace(/^\/+/, ''));
  const sameTarget = test.hostname.toLowerCase() === original.hostname.toLowerCase() &&
    testDatabase === originalDatabase;
  console.log(`testTargetDistinctFromOriginalDbUrl=${!sameTarget}`);
  if (sameTarget) process.exitCode = 1;
} catch {
  console.error('Target comparison unavailable; URI values were not printed.');
  process.exitCode = 1;
}
'@ | node -
```

The check is metadata-only and does not validate network connectivity or permissions. If the result is false or unavailable, stop and investigate without connecting to the original database.

## Manual Bruno verification

Manual Bruno verification is separate from the automated integration suite. To test against the isolated test database, use a temporary process-level override in a dedicated PowerShell window; do not edit `Backend/.env`. The approved `TEST_DB_URL` must already be configured privately. Set `DB_URL` to that value only in this process, and set a fresh ephemeral JWT secret without printing it:

```powershell
$env:DB_URL = $env:TEST_DB_URL
$secretBytes = New-Object byte[] 48
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $rng.GetBytes($secretBytes)
    $env:JWT_SECRETKEY = [Convert]::ToBase64String($secretBytes)
}
finally {
    $rng.Dispose()
    [Array]::Clear($secretBytes, 0, $secretBytes.Length)
}
$env:PORT = '8000'
$env:NODE_ENV = 'development'
$env:CORS_ORIGINS = 'http://localhost:5173'
npm.cmd run dev --prefix Backend
```

Stop with Ctrl+C when finished. In that same window, clear temporary overrides:

```powershell
Remove-Item Env:DB_URL, Env:JWT_SECRETKEY, Env:PORT, Env:NODE_ENV, Env:CORS_ORIGINS -ErrorAction SilentlyContinue
```

The original `Backend/.env` is not overwritten. Do not use this test database concurrently for unrelated development or production work.

From the repository root, start it:

```powershell
npm.cmd run dev --prefix Backend
```

The Bruno Local environment's API base is `http://localhost:8000`. Configure its test email/password with synthetic values only; each password must be at least 12 UTF-8 bytes. The sample `.invalid` email domain is reserved and will not receive mail.

In Bruno's local environment, keep tokens and IDs local and use synthetic account A and a different synthetic account B. Execute requests in this order:

1. `HEALTH/Health` — `GET /api/health`, expect **200**.
2. `HEALTH/Readiness` — `GET /api/ready`, expect **200** after the database connection completes; expect **503** if it is unavailable.
3. `USER/User_Signup` — create synthetic account A. Expect **201**; response must not include `password`.
4. `USER/User_Login` — login as A. Expect **200**; copy `token` from the response into the Bruno Local environment's `token` variable.
5. `USER/User_Get` — `GET /api/users/me` with A's bearer token, expect **200** and only A's public profile fields.
6. `DONOR/Post_Donor` — create A's donor profile; expect **201**. Copy returned `_id` into `donorId`.
7. `DONOR/POST_BR` and `DONOR/get donor by id` — use A's token; expect **200**. Verify there is no email, phone, or location in donor data.
8. `BLOOD_REQ/Post_BloodReq` — create a request using synthetic patient/hospital/city values; expect **201**. Copy returned `_id` into `requestId`. Do not send `requester`.
9. `BLOOD_REQ/Get_ReqById` — with A's token and `requestId`, expect **200**.
10. `CAMPAIGN/Post_campaigns` — create a campaign with a future date, synthetic location, and positive numeric `number`; expect **201**. Copy returned `_id` into `campaignId`.
11. `CAMPAIGN/Get_campById` — expect **200**. Organizer email must not appear.
12. Register/login as synthetic account B using a separate test email/password. Replace the local token with B's token.
13. Try `GET /api/requests/{{requestId}}`, `PUT /api/requests/update-bloodReq/{{requestId}}`, and `PUT /api/campaigns/update-campaign/{{campaignId}}` as B. Expect **403** for each. Donor directory/detail remains authenticated discovery data, but has no contact fields.
14. Send `requester`, `organizer`, or `user` owner fields during create operations; expect **400**. Send an invalid ObjectId to an ID route; expect **400**. Duplicate A's signup email should return **409**.

Use the synthetic payload examples below, changing emails to unique `.invalid` addresses for each manual run:

```json
{"name":"Synthetic Donor A","email":"donor-a-unique@example.invalid","password":"Synthetic-Only-Password-123","phone":"+15555550101","bloodGroup":"O+","location":"Synthetic Area"}
{"lastDonationDate":"2024-02-15T00:00:00.000Z","availability":true}
{"patientName":"Synthetic Patient","bloodGroup":"AB-","units":1,"hospital":"Synthetic Hospital","city":"Synthetic City"}
{"title":"Synthetic Blood Drive","date":"2035-03-21T10:00:00.000Z","location":"Synthetic Venue","description":"Synthetic local API test","number":5550101}
```

Bruno resource IDs and tokens must remain in the local environment, not request files committed to Git. Manual requests create persistent synthetic records in the isolated development database. Remove only those known synthetic records using a controlled database/admin tool after verification; do not use collection-wide or database-wide deletion.

Use synthetic request bodies such as these (with unique `.invalid` email addresses and a password of at least 12 UTF-8 bytes):

```json
{
  "name": "Synthetic Donor A",
  "email": "donor-a-unique@example.invalid",
  "password": "Synthetic-Only-Password-123",
  "phone": "+15555550101",
  "bloodGroup": "O+",
  "location": "Synthetic Area"
}
```

```json
{
  "lastDonationDate": "2024-02-15T00:00:00.000Z",
  "availability": true
}
```

```json
{
  "patientName": "Synthetic Patient",
  "bloodGroup": "AB-",
  "units": 1,
  "hospital": "Synthetic Hospital",
  "city": "Synthetic City"
}
```

```json
{
  "title": "Synthetic Blood Drive",
  "date": "2035-03-21T10:00:00.000Z",
  "location": "Synthetic Venue",
  "description": "Synthetic local API test",
  "number": 5550101
}
```

Use `POST /api/users/login` with the same email/password to authenticate. For a profile update, send `PUT /api/users/update-user/{{userId}}` with A's bearer token and a body such as `{"name":"Synthetic Donor A Updated"}`; expect **200**. A password, role, owner, or another user's `userId` must not be accepted. Replace all sample emails with unique values for each run. These values are examples only; keep access tokens, IDs, and any local connection URI in untracked local configuration.

## Cleanup and verification boundaries

The automated integration runner uses exact document IDs collected from its own successful responses and closes Mongoose in a `finally` block. It does not drop a database. On abnormal process termination, inspect only the unique synthetic records for that run and remove those exact records after verifying ownership.

**Executed in this phase:** mocked backend tests and integration-target safety tests may be run without MongoDB.
**Awaiting isolated database configuration/approval:** MongoDB-backed integration scenarios and manual Bruno resource workflows. No database integration result is claimed until they are explicitly run against the confirmed isolated database.

## Remaining limitations

- No database-backed integration test has been executed yet.
- Local environment and application startup have not been tested end-to-end.
- User email uniqueness has a MongoDB unique index; donor `user`, request requester, and campaign organizer references do not have unique indexes. The donor duplicate check is application-level and could race under concurrent creates.
- Donor uniqueness is a known race: two concurrent donor-create requests for one user may both pass the application-level existence check. A unique index needs a separately planned duplicate-data check and migration; no schema migration is included here.
- The test suite does not verify Atlas network configuration, backup/restore, production TLS, or deployment behavior.
- Existing records are not migrated or inspected. Legacy values and plaintext passwords require a separately approved migration plan.
