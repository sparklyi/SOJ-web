# SOJ-web HTTP contract

This frontend targets the 19-table SOJ project. The backend reference is [SOJ OpenAPI](https://github.com/sparklyi/SOJ/blob/main/api/openapi.yaml). The web boundary is `lib/api/backend-types.ts` and `lib/api/http-adapter.ts`. Mappers convert HTTP names to the models in `lib/api/types.ts`. The mock adapter uses the same page-facing models.

All paths below are relative to `/api/v1`. Successful JSON responses provide `data`. Errors use `error.code`, `error.message` and optional `error.details`. Mutations returning 204 have no body. Offset lists use `page` and `page_size`. The scoreboard follows its own cursor.

## Identity and access

| Endpoint | Behavior |
| --- | --- |
| `POST /auth/register`, `POST /auth/login` | Only these endpoints issue credentials. The three fields of `data` are `user`, `access_token` and `expires_in` in seconds. Registration requires at least eight characters and at most 72 UTF-8 bytes for the password. |
| `GET /me` | Validate a saved JWT with a bearer header and read current global permissions. |
| `GET /admin/users`, `PATCH /admin/users/{id}` | Filter users and update username, bio or status. Setting a deleted user to active restores the saved status, which can be disabled. |
| `POST /admin/users/{id}/roles`, `DELETE /admin/users/{id}/roles/{role}` | Global role assignments use role codes and a reason. Responses may include `granted_by_user_id`. |
| `GET /admin/roles`, `PUT /admin/roles/{role}/permissions` | Requires `role.permission.manage`. Use the returned role ID, code, display name, scope, system flag, lock and permission list. Locked roles retain exactly their server grants. |
| `GET /admin/audit-events` | Each object ID is numeric. Role permission diffs are `metadata.role`, `metadata.added` and `metadata.removed`. Both changes are arrays. |
| `GET /stats/site` | Public counters for problems, submissions and languages. |

The browser keeps the JWT, its absolute expiry and the display identity in `soj.session`. On startup, protected content waits for `/me`. Expiry or a matching HTTP 401 clears the credential. An open editor stays mounted behind a same-account login prompt. Interrupted mutations require an explicit retry. A late rejection for an older token cannot clear a newer login. Logout is local. A previously issued JWT remains valid until expiry.

Global UI gates read `user.permissions`. The built-in admin and root roles start with 16 global permissions. The other three catalog permissions apply within a contest. Role codes may be database-defined. Both `GET /admin/users` and `GET /admin/users/cursor` return `available_roles` with codes and display names for holders of `role.grant`, otherwise an empty array. Assignment choices are independent of permission matrix access.

## Problems and review

| Endpoint | Behavior |
| --- | --- |
| `GET /problems`, `GET /problems/{id}` | Anonymous reads cover published public content. The catalog uses `keyword`, `difficulty` and a positive `tag_id`. Authoring uses `mine=true`. Management also filters by owner, status and visibility. Contest workspaces supply `contest_id` on both the problem and statement reads. |
| `POST /problems`, `PATCH /problems/{id}` | Numeric problem IDs. Send title, optional difficulty, visibility, limits and tag names. Difficulty is `easy`, `medium` or `hard`. Defaults are `medium` and `private`. Read limits from `limits` and tags as `[{id,name}]`. Tag names retain punctuation and Unicode. Duplicate names in one write are rejected case-insensitively. |
| `GET /problems/{id}/statement`, `POST /problems/{id}/statement` | Send Markdown `content`, `samples` with literal input/output and optional explanation, and optional `source`. The server supplies `problem_id` and `title`. Each sample field is limited to 64 KiB. |
| `POST /problems/{id}/testcase-sets` | Multipart `archive`. Display case count, size, checksum, current flag, upload time and uploader. Surface upload warnings and validation errors from `details.findings`. |
| `GET /problems/{id}/authoring` | Returns problem, optional statement and current test set, flow, structural readiness and blockers. Steps are `create`, `statement`, `testcase`, `review`. |
| `POST /problems/{id}/checks` | 200 with `problem_id`, optional `testcase_set_id`, `summary` and `findings`. Validation reads the current inputs. Results last only in the current test-data view. |
| `POST /problems/{id}/review`, `GET /problems/review-queue` | Submit a structurally ready draft or returned problem. A prior validation request is optional. |
| `POST /problems/{id}/review/decision`, `GET /problems/{id}/review/events` | Approve or request changes. Returning a problem requires a comment. The limit is 1,000 characters. Approval checks the current archive. History records review decisions. |
| `DELETE /problems/{id}`, `POST /problems/{id}/restore` | Soft deletion uses `deleted_at` independently of `draft`, `in_review`, `changes_requested` or `published`. |

Statement or archive changes return published or pending work to draft. Metadata updates invalidate pending review. Public rendering and author preview share [markdown-it with HTML disabled](https://github.com/markdown-it/markdown-it/blob/master/docs/safety.md) and [KaTeX with trust disabled](https://katex.org/docs/options.html). Fenced code and sample input/output stay literal.

## Execution and rejudge

| Endpoint | Behavior |
| --- | --- |
| `GET /languages`, `GET /admin/languages`, `PATCH /admin/languages/{id}` | The public catalog supplies enabled languages. Each row has `id`, `slug`, `name`, `enabled`, `time_limit_ms` and `memory_limit_kb`. Admins can update enablement and limits. The editor matches `c`, `cpp17`, `go`, `java`, `nodejs`, `python3` and `rust` by slug and sends the returned numeric ID. |
| `POST /submissions`, `GET /submissions`, `GET /submissions/{id}` | Create with `problem_id`, optional `contest_id`, `language_id` and `source_code`. Show the latest execution status separately from `result.status`, the effective verdict retained across rejudges. `frozen` hides a verdict. |
| `GET /submissions/{id}/source` | The server applies owner, inspection and contest access rules. A detail 403 still permits an independent source request. Only that endpoint can authorize source display. |
| `POST /runs`, `GET /runs/{id}` | Send source, language and stdin. Omit `problem_id` in the playground. Redis results expire without an extension on read. A polling 404 prompts a fresh run. Only the owner and holders of `judge.inspect` may read a run. |
| `POST /rejudge-batches`, `GET /rejudge-batches` | Supply exactly one of `problem_id` and `contest_id` plus a reason of 1–500 characters. Problem rejudges target practice submissions. Contest batches require an ended contest and contest judging access. List and detail use current grants. After a contest is deleted, its owner and global contest managers retain batch history. |
| `GET /rejudge-batches/{id}`, `POST /rejudge-batches/{id}/cancel` | Batches expose requester, reason, timestamps, progress and optional cancellation fields. Items reference batch, submission and attempt. Cancellation affects only queued attempts that have never been dispatched. |

Source text must be UTF-8 without NUL and at most 1 MiB. Only executed cases are displayed. A zero `time_ms` is meaningful. Effective results may include the first failed case and compiler output. Privileged `admin_diagnostics` describe the latest attempt with its status and optional runtime, trace ID, compiler output, error and timestamps. Self-run output streams are separate from formal diagnostics.

## Contests and standings

| Endpoint | Behavior |
| --- | --- |
| `GET /contests`, `GET /contests/{id}` | Read `draft`, `published`, `running` or `ended` with schedule, registration and scoped grants. The server determines the phase. A `published` response means upcoming, regardless of the browser clock. Problem rows have `contest_id`, `problem_id`, `label`, `display_order` and optional title. Before the round starts, only staff see the problems. |
| `POST /contests`, `PATCH /contests/{id}`, `DELETE /contests/{id}` | Write `draft` or `published`. Problem input is an ordered list of `{problem_id,label}`. After start, omit locked start time, problem list and publication state. Deletion removes the round from the list. |
| `POST /contests/{id}/registrations`, `DELETE /contests/{id}/registrations` | Before a published round starts, register with `display_name` and optional `invite_code` or cancel with DELETE. Registration returns contest ID, user ID, display name and registration time. |
| `GET /contests/{id}/roles` | Returns `items`, `total` and `available_roles` with code and display name. The manager uses this catalog directly. |
| `POST /contests/{id}/roles`, `DELETE /contests/{id}/roles/{role}/users/{user_id}` | Grant or remove a scoped assignment with a reason. |
| `GET /contests/{id}/scoreboard` | ACM views are `live`, `frozen` and `final`. Rows carry rank, display name, user ID, `solved_count`, `penalty_minutes` and cells. The cell field `alias` is the problem label. Hidden attempts use `frozen_attempts`. |

Each contest supplies `current_user_roles` and `current_user_permissions` as arrays for this viewer in that round. The UI combines scoped permissions with ownership and global `contest.manage_all`. Managers control scoped roles. Managers and judges can rejudge. Participants and staff with read, manage or judge access may submit while the round runs, including during a freeze.

An `attempted` cell indicates an unsuccessful attempt without a specific verdict. A `frozen` cell hides results. A 503 `contest.scoreboard_not_ready` means settlement is in progress. A 400 `invalid_cursor` invalidates the partial board. Retry begins from page one in both cases. Contest and submission lists use the API total and server paging. Arena activity uses the most recent visible submissions filtered by `contest_id` before paging. Rank movement is hidden when absent.
