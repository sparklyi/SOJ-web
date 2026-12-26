# Verifying SOJ-web against SOJ

Use Node.js 22 or newer, npm, Playwright Chromium and a dedicated test database. The [HTTP inventory](openapi-inventory.md) describes the 19-table backend contract.

## Local checks

Run in the web repository. The fixture suite needs neither Docker nor a backend. The production mock suite uses the same mode at build and serve time.

```sh
npm ci
npx playwright install chromium
npm run typecheck
npm run lint
npm run lint:style
npm run test -- --maxWorkers=2
NEXT_PUBLIC_SOJ_API_MODE=mock npm run build
CI=1 NEXT_PUBLIC_SOJ_API_MODE=mock SOJ_WEB_PORT=3101 npm run test:e2e -- --workers=2
SOJ_HTTP_API_PORT=3199 SOJ_HTTP_WEB_PORT=3100 npm run test:e2e:http:fixtures
```

Use distinct free loopback ports. Run these suites sequentially in one checkout because they share Next and Playwright output directories. The HTTP fixture suite serves local test data for SSR and intercepts browser requests. It exercises login expiry, interrupted actions, problem filters and pagination, admin profiles, scoped roles, registration, scoreboard recovery and expired runs.

## Isolated authoring test

CI checks out `sparklyi/SOJ` at `main` in a sibling directory. The backend must contain the 19-table schema and seeded roles. The real test creates a unique test account, a draft, a statement, samples and a test archive, then submits the problem for review. It also verifies a broken archive, validates the current package and checks that reloading drops validation results. It ends at the review queue.

For a pre-started test backend, export its Compose project settings in the same shell. Point `SOJ_BACKEND_DIR` at the backend repository root and set the API port to the isolated service's loopback port. The default web port is 3100.

```sh
SOJ_BACKEND_DIR=../SOJ SOJ_HTTP_REUSE_BACKEND=1 \
  SOJ_HTTP_API_PORT=8080 SOJ_HTTP_WEB_PORT=3100 npm run test:e2e:http
```

Reuse mode never starts or tears down services. It waits for `/readyz`, then uses the configured Compose project's `postgres` service to insert a global `author` assignment for the generated account in `role_assignments`. Use a disposable test stack. The created data remains there. Tests generate credentials in memory and disable HTTP tracing.

For a fresh, disposable stack on a machine with the default Compose ports free, run `SOJ_BACKEND_DIR=../SOJ npm run test:e2e:http`. This mode starts the API and its dependencies under a dedicated Compose project name and removes that project's containers and volumes on exit. Both modes need Docker Compose, `zip` and Chromium.

## Manual integration

To connect the local app to a running test API, leave `NEXT_PUBLIC_SOJ_API_BASE_URL` unset and start the development server with the internal API origin.

```sh
NEXT_PUBLIC_SOJ_API_MODE=http SOJ_API_INTERNAL_BASE_URL=http://127.0.0.1:8080 npm run dev
```

In the browser the same-origin `/soj-api/*` rewrite forwards to the internal URL. Local development defaults to mock data. Production defaults to HTTP. Public Next environment values are selected at build time.

1. Register or log in using only test identities. Check that `GET /me` supplies the current user. Confirm local logout and sign back in. During editing, wait for token expiry or use the HTTP fixture test. Verify the prompt, the same-account requirement and the preserved draft. Confirm the interrupted write runs only when explicitly retried.
2. Create a problem in `/manage/problems`. Use tags such as `C++` and `中文`. Save Markdown and separate samples. Upload a valid archive. Submit without first running validation. A second draft can exercise the optional validation result and its removal on archive replacement.
3. As another user with review and publish access, inspect a pending problem and request changes with a comment. Edit, resubmit and approve it. Check that published public content appears in `/problems` and can be filtered by tag ID. Archive and restore it from management and verify the publication state survives.
4. In the playground, run code with stdin. For an expired result, verify the rerun prompt and preserved input. Submit a practice solution, inspect the effective verdict and executed cases, and verify source visibility with another account.
5. Register for a published upcoming contest, cancel, then register again. For a private round, use the contest ID and invite code from the lobby. Verify the detail stays hidden after cancellation. During the round, check problem order and submission access. During freeze, verify hidden results. After settlement, check the final solved count and penalty.
6. As the owner or a scoped manager, open the contest role editor and check its database-provided choices. A custom judge grant should unlock the contest rejudge page and the separate source view for the round, even when verdict details remain restricted. A role name without the permission should not unlock it. Create a contest batch only after the round ends.
7. With `submission.rejudge`, create a practice batch against a published problem with completed submissions. Compare latest execution and effective result. Cancel queued work and check actor, reason and timestamps. With `judge.inspect`, check only the diagnostic fields actually returned.
8. Open `/admin/users` as a user manager. Edit a profile, disable and restore a test account. Check grant and revoke actions on a different account. With `role.permission.manage`, verify scope, non-delegable permissions, locked role grants and the corresponding audit diff.
