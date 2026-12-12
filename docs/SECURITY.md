# RedFriends Security Notes

## Phase 1 protections

- Environment configuration is validated before connecting or listening. No default database credential or JWT signing key exists.
- Backend environment files, dependencies, logs, build output, and coverage are ignored; `.env.example` remains trackable.
- Helmet, exact-origin CORS allowlisting, bounded request bodies, general/auth rate limits, and non-sensitive request logging are enabled.
- JWTs are accepted only in `Authorization: Bearer` headers, verified with HS256 and expiry, and tied to an existing user account.
- Password hashes are excluded from normal User queries and API response projections. Login explicitly selects the hash; registration uses bcrypt.
- User and resource updates require authentication and ownership. Resource creation derives ownership from the verified account.
- Donor contact details are not emitted in directory responses. Patient/request data is scoped to the requester.
- Input allowlists, validation, centralized safe errors, and readiness reporting are in place.

## Environment file and credential rotation

`Backend/.env` was tracked before Phase 1. It is now removed from the Git index, preserved locally, and ignored. This does not erase historic commits, forks, clones, backups, caches, or copies.

If any value in that file was valid:

1. Rotate the database credential and JWT signing key with their respective owners/providers.
2. Update only local secret storage/deployment configuration; never put the replacements in Git.
3. Review historical exposure through an approved process without copying secret values into reports or logs.
4. Do not rewrite shared Git history without explicit project-owner approval.

The implementation did not inspect, print, rotate, or connect using the local values.

## Remaining limitations

- There is no email verification, password reset, refresh-token flow, MFA, role/administrator system, or consent-based donor contact mechanism.
- Authentication uses one-hour bearer JWTs. Logout/revocation is not implemented; deleting a user causes protected requests to fail because the account is rechecked.
- No production database, real-data integration test, load test, penetration test, or external deployment configuration was exercised.
- Existing records were not examined. Legacy plaintext passwords may not authenticate with bcrypt comparison; mixed-case historical email addresses or values outside new validation constraints may need a migration plan.
- Donor discovery exposes a donor's name and blood group plus donor availability and last donation date to authenticated users; do not treat this as verified medical eligibility.
- Campaign discovery is authenticated but not restricted to campaign owners; only changes require ownership.
- In-memory rate limiting is process-local and not shared across instances. Use a shared store if deployment scales horizontally.
- `trust proxy` is not enabled. Configure it only when the exact trusted proxy topology is known.
- CORS is not an authentication control; API authorization remains required.
