# RedFriends API Contract

Base path: `/api`. Local backend port defaults to `8000`. JSON requests use `Content-Type: application/json`.

Protected endpoints require `Authorization: Bearer <access-token>`. Tokens are signed with HS256, carry `userId`, and expire after one hour. Query-string token authentication is unsupported. Login returns the access token in the JSON response; the API does not set or read an authentication cookie.

## Endpoint access matrix

| Method | Path | Access | Ownership and response notes |
|---|---|---|---|
| GET | `/health` | Public | Process health only. |
| GET | `/ready` | Public | Database readiness; 503 when database is disconnected. |
| POST | `/users/signup` | Public, rate-limited | Creates a user; response contains an explicit public user projection, never a password hash. |
| POST | `/users/login` | Public, rate-limited | Generic invalid-credentials response; returns bearer token and public user projection. |
| GET | `/users/me` | Authenticated | Reads only the authenticated user's profile. |
| GET | `/users/:id` | Authenticated, owner-only | ID must match authenticated user. |
| PUT | `/users/update-user/:id` | Authenticated, owner-only | Only name, phone, bloodGroup, and location can be changed. Password and email changes are not supported here. |
| GET | `/donors` | Authenticated | Donor discovery fields only; no phone, email, or precise location. |
| GET | `/donors/:id` | Authenticated | Same limited donor projection. |
| POST | `/donors/create-donor` | Authenticated | Donor owner is the authenticated user; body cannot set `user`. |
| PUT | `/donors/update-donor/:id` | Authenticated, donor owner | Only availability and lastDonationDate are accepted. |
| GET | `/requests` | Authenticated | Returns only requests owned by the authenticated user. |
| GET | `/requests/:id` | Authenticated, request owner | Patient/request details are not public. |
| POST | `/requests/create-bloodReq` | Authenticated | `requester` is derived from the token; initial status defaults to Pending. |
| PUT | `/requests/update-bloodReq/:id` | Authenticated, request owner | Ownership is checked before updating; requester cannot be changed. |
| GET | `/campaigns` | Authenticated | Campaign discovery; organizer email is not populated. |
| GET | `/campaigns/:id` | Authenticated | Organizer email is not populated. |
| POST | `/campaigns/create-campaign` | Authenticated | `organizer` is derived from the token. |
| PUT | `/campaigns/update-campaign/:id` | Authenticated, campaign owner | Organizer cannot be changed. |

`GET /users` was removed because it exposed all users and password hashes. There are no DELETE routes. No admin role or administrative access is implemented.

## Request fields

- **Signup:** `name`, `email`, `password`, `phone`, `bloodGroup`; optional `location`, `isDonor`.
- **Login:** `email`, `password`.
- **User profile update:** `name`, `phone`, `bloodGroup`, `location` (any non-empty subset).
- **Donor create/update:** optional/allowed `lastDonationDate`, `availability`; never `user`.
- **Blood request create:** `patientName`, `bloodGroup`, `units`, `hospital`, `city`; optional `date`; never `requester` or `status`.
- **Blood request update:** allowed request fields and optional `status`; never `requester`.
- **Campaign create/update:** `title`, `date`, `location`, `description`, `number`; never `organizer`.

Unknown fields are rejected rather than mass-assigned. Blood groups are `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, or `O-`. Passwords must be 12–72 UTF-8 bytes. Units must be a positive integer no greater than 100. Emails are validated and lowercased. Dates and ObjectIds are validated; donor last-donation dates cannot be future dates.

## Errors

Errors have this shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request data is invalid"
  }
}
```

Expected status codes include 400 (malformed JSON, invalid ID, or validation), 401 (missing/invalid/expired token or deleted account), 403 (authenticated non-owner), 404 (missing route/resource), 409 (duplicate), 429 (rate limit), and 500 (generic unexpected error).

## Compatibility changes

- Send tokens in the Authorization bearer header; query-string tokens are rejected.
- Login no longer sets a cookie.
- User listing has been removed; callers should use `/users/me`.
- Profile and resource updates require authentication and ownership.
- Client-supplied owner IDs are no longer accepted for donor/request/campaign creation or update.
- Signup/profile responses no longer include password hashes.
- User profiles are owner-only; donor contacts are omitted; blood-request lists are owner-scoped.

## Bruno local collection

Select the `Local` environment in Bruno. Run signup, then login with the same environment variables. Copy the returned token into the local `token` environment variable; create resources before using their returned IDs in the `userId`, `donorId`, `requestId`, or `campaignId` variables. Those values are local placeholders, not real credentials or database IDs.
