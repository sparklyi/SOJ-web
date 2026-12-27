import { expect, test, type Page, type Route } from "@playwright/test";

const user = { id: 7, username: "test-participant", roles: ["user"], permissions: [], status: "active" };
const contest = {
  id: 5, title: "Fixture Round", status: "published", visibility: "public", owner_user_id: 90,
  start_at: "2099-01-01T10:00:00Z", freeze_at: "2099-01-01T11:00:00Z", end_at: "2099-01-01T12:00:00Z",
  current_user_roles: [], current_user_permissions: [], registered: false, problems: [],
};
const problem = { contest_id: contest.id, problem_id: 3, label: "P10", display_order: 1, title: "Shortest Path" };
const ok = (route: Route, data: unknown, status = 200) => route.fulfill({ status, json: { data, error: null } });
const fail = (route: Route, status: number, code: string) => route.fulfill({ status, json: { data: null, error: { code, message: "Fixture error" } } });

async function intercept(page: Page, respond: (route: Route, path: string) => Promise<void>, permissions: string[] = []) {
  await page.addInitScript((user) => {
    localStorage.setItem("soj.session", JSON.stringify({
      accessToken: "fixture-access", expiresAt: "2099-01-01T00:00:00Z",
      user: { id: user.id, displayName: user.username, handle: user.username, roles: user.roles, permissions: user.permissions },
    }));
  }, user);
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.split("/api/v1/")[1];
    if (path !== "languages") expect(route.request().headers().authorization).toBe("Bearer fixture-access");
    if (path === "me") return ok(route, { ...user, permissions });
    return respond(route, path);
  });
}

test("a participant registers by display name only and cancels before the round", async ({ page }) => {
  const methods: string[] = [];
  await intercept(page, async (route, path) => {
    if (path === "contests/5") return ok(route, contest);
    expect(path).toBe("contests/5/registrations");
    methods.push(route.request().method());
    if (route.request().method() === "DELETE") {
      expect(route.request().postData()).toBeNull();
      return route.fulfill({ status: 204 });
    }
    expect(route.request().postDataJSON()).toEqual({ display_name: "Team Seven" });
    return ok(route, { contest_id: 5, user_id: 7, display_name: "Team Seven", registered_at: "2026-07-01T10:00:00Z" }, 201);
  });
  await page.goto("/en/contests/5");
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await page.getByLabel("Display name").fill(" Team Seven ");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByText("Registration confirmed.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel registration" }).click();
  await expect(page.getByRole("button", { name: "Register", exact: true })).toBeEnabled();
  expect(methods).toEqual(["POST", "DELETE"]);
});

test("custom scoped permissions open the role manager with the contest's role catalog", async ({ page }) => {
  const requests: string[] = [];
  let granted = false;
  const assignment = { id: 42, contest_id: 5, user_id: 8, role: "marshal", granted_by_user_id: 7, granted_at: "2026-07-01T10:00:00Z" };
  await intercept(page, async (route, path) => {
    requests.push(path);
    if (path === "contests/5") return ok(route, { ...contest, current_user_roles: ["custom_manager"], current_user_permissions: ["contest.manage"] });
    expect(path).toBe("contests/5/roles");
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ user_id: 8, role: "marshal", reason: "Cover round" });
      granted = true;
      return ok(route, assignment, 201);
    }
    return ok(route, { items: granted ? [assignment] : [], total: Number(granted), available_roles: [{ code: "marshal", display_name: "Round marshal" }] });
  });
  await page.goto("/en/contests/5");
  await expect(page.getByRole("link", { name: "Rejudge contest" })).toBeVisible();
  await page.getByRole("link", { name: "Contest roles" }).click();
  await expect(page.getByRole("combobox", { name: "Role" })).toHaveText("Round marshal");
  await page.getByLabel("User ID").fill("8");
  await page.getByLabel("Reason for this change").fill("Cover round");
  await page.getByRole("button", { name: "Grant" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Round marshal" })).toContainText("#8");
  expect(requests).not.toContain("admin/roles");
});

test("a role name or global problem rejudge grant cannot replace scoped judge permission", async ({ page }) => {
  const calls: string[] = [];
  await intercept(page, async (route, path) => {
    calls.push(path);
    return ok(route, { ...contest, current_user_roles: ["contest_judge"], current_user_permissions: ["contest.read"] });
  }, ["submission.rejudge"]);
  await page.goto("/en/contests/5/rejudge");
  await expect(page.getByText("403 · Permission required")).toBeVisible();
  expect(calls.every((path) => path === "contests/5")).toBe(true);
});

test("settling and stale scoreboard pages restart cleanly and show solved_count on the final board", async ({ page }) => {
  const cursors: Array<string | null> = [];
  await intercept(page, async (route, path) => {
    if (path === "contests/5") return ok(route, { ...contest, status: "ended", problems: [problem] });
    expect(path).toBe("contests/5/scoreboard");
    cursors.push(new URL(route.request().url()).searchParams.get("cursor"));
    if (cursors.length === 1) return fail(route, 503, "contest.scoreboard_not_ready");
    if (cursors.length === 3) return fail(route, 400, "invalid_cursor");
    const partial = cursors.length === 2;
    return ok(route, {
      contest_id: 5, view: "final", generated_at: "2026-07-08T12:00:00Z", problems: [problem],
      next_cursor: partial ? "stale" : undefined,
      rows: [{ rank: 1, user_id: 8, display_name: partial ? "Old results" : "Test winner", solved_count: 1, penalty_minutes: 32,
        cells: [{ problem_id: 3, alias: "P10", status: "accepted", attempts: 1, penalty_minutes: 32 }] }],
    });
  });
  await page.goto("/en/contests/5/scoreboard");
  await expect(page.getByText("The scoreboard is being prepared. Try again shortly.")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Standings changed while loading. Reload from the first page.")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Final standings")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "P10" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "Test winner" });
  await expect(row.getByRole("cell").nth(2)).toHaveText("1");
  await expect(row).toContainText("AC 32");
  await expect(page.getByText("Old results")).toHaveCount(0);
  expect(cursors).toEqual([null, null, "stale", null]);
});

test("an expired Redis result prompts an explicit rerun with the same draft and stdin", async ({ page }) => {
  let creates = 0;
  let reads = 0;
  const inputs: unknown[] = [];
  await intercept(page, async (route, path) => {
    if (path === "languages") return ok(route, { items: [{ id: 4, slug: "python3", name: "Python 3", enabled: true, time_limit_ms: 1000, memory_limit_kb: 262144 }], total: 1 });
    if (path === "runs/101") {
      reads++;
      return fail(route, 404, "run.not_found");
    }
    expect(path).toBe("runs");
    inputs.push(route.request().postDataJSON());
    creates++;
    return ok(route, { id: 100 + creates, user_id: 7, language_id: 4, problem_id: null, created_at: "2026-07-08T10:00:00Z",
      ...(creates === 1 ? { status: "queued" } : { status: "accepted", stdout: "retry succeeded" }) }, creates === 1 ? 202 : 201);
  });
  await page.goto("/en/playground");
  await page.getByLabel("Custom input").fill("7 8");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText("This result has expired. Run your code again.")).toBeVisible();
  expect([creates, reads]).toEqual([1, 1]);
  await expect(page.getByLabel("Custom input")).toHaveValue("7 8");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText("retry succeeded")).toBeVisible();
  expect(inputs).toEqual([expect.objectContaining({ language_id: 4, stdin: "7 8", source_code: expect.any(String) }), inputs[0]]);
  expect(inputs[0]).not.toHaveProperty("problem_id");
  expect([creates, reads]).toEqual([2, 1]);
});

test("contest-only statements use the contest context for both reads and the submission", async ({ page }) => {
  const reads = new Set<string>();
  let submitted = false;
  await intercept(page, async (route, path) => {
    if (path === "contests/5") return ok(route, { ...contest, status: "running", registered: true, problems: [problem] });
    if (path === "languages") return ok(route, { items: [{ id: 11, slug: "cpp17", name: "C++17", enabled: true, time_limit_ms: 1000, memory_limit_kb: 262144 }], total: 1 });
    if (path === "submissions") {
      expect(route.request().postDataJSON()).toEqual({ contest_id: 5, problem_id: 3, language_id: 11, source_code: expect.any(String) });
      submitted = true;
      return ok(route, { id: 98, problem_id: 3, contest_id: 5, language_id: 11, user_id: 7, status: "accepted", submitted_at: "2026-07-07T12:00:00Z" }, 201);
    }
    expect(new URL(route.request().url()).search).toBe("?contest_id=5");
    reads.add(path);
    if (path === "problems/3/statement") return ok(route, { problem_id: 3, title: "Shortest Path", content: "## Contest only\n\nFind the path.", samples: [] });
    expect(path).toBe("problems/3");
    return ok(route, { id: 3, title: "Shortest Path", visibility: "contest_only", status: "published", difficulty: "medium",
      owner_user_id: 90, tags: [], limits: { time_limit_ms: 1000, memory_limit_kb: 262144 }, submission_count: 0, accepted_count: 0 });
  });
  await page.goto("/en/contests/5/problems/3");
  await expect(page.getByRole("heading", { name: "Contest only" })).toBeVisible();
  expect([...reads].sort()).toEqual(["problems/3", "problems/3/statement"]);
  await page.getByRole("button", { name: "Submit solution" }).click();
  await expect(page.getByText("Accepted", { exact: true }).first()).toBeVisible();
  expect(submitted).toBe(true);
});

test("a scoped judge may see source independently while verdict and diagnostics remain restricted", async ({ page }) => {
  const paths: string[] = [];
  await intercept(page, async (route, path) => {
    paths.push(path);
    if (path === "submissions/44/source") return ok(route, { source_code: "print(42)", language_id: 5 });
    return fail(route, 403, "submission.not_allowed");
  });
  await page.goto("/en/submissions/44");
  const source = page.getByRole("region", { name: "Source code" });
  await expect(source.getByText("print(42)")).toBeVisible();
  await expect(page.getByRole("region", { name: "Test point matrix" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Judge diagnostics" })).toHaveCount(0);
  expect(paths).toEqual(["submissions/44", "submissions/44/source"]);
  await page.goto("/en/submissions/45");
  await expect(source.getByText("Fixture error")).toBeVisible();
  await expect(source.locator("code")).toHaveCount(0);
});

test("contest and submission lists retain server totals and request pages beyond row 100", async ({ page }) => {
  const offsets: string[] = [];
  await intercept(page, async (route, path) => {
    expect(["submissions", "contests"]).toContain(path);
    const params = new URL(route.request().url()).searchParams;
    const page = Number(params.get("page"));
    const pageSize = Number(params.get("page_size"));
    offsets.push(`${path}:${page}:${pageSize}`);
    const start = (page - 1) * pageSize;
    const items = Array.from({ length: Math.min(pageSize, 101 - start) }, (_, index) => {
      const id = start + index + 1;
      if (path === "contests") return { ...contest, id, title: `Test round ${id}` };
      return { id, user_id: 7, problem_id: id, language_id: 4, status: "accepted", submitted_at: "2026-07-01T12:00:00Z" };
    });
    return ok(route, { items, total: 101, page, page_size: pageSize });
  });
  for (const path of ["submissions", "contests"]) {
    await page.goto(`/en/${path}`);
    await expect(page.getByText("101 total", { exact: true })).toBeVisible();
    await page.getByRole("combobox", { name: "Per page" }).click();
    await page.getByRole("option", { name: "100", exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Per page" })).toHaveText("100");
    await page.getByRole("navigation", { name: "Pagination" }).getByRole("button", { name: "Next" }).click();
    if (path === "submissions") await expect(page.locator("tbody tr")).toContainText("#101");
    else await expect(page.getByRole("heading", { name: "Test round 101" })).toBeVisible();
    expect(offsets).toContain(`${path}:2:100`);
  }
});

test("attempted and frozen scoreboard cells preserve aggregate meaning and counts", async ({ page }) => {
  const problems = [problem, { ...problem, problem_id: 4, display_order: 2, label: "P2" }];
  await intercept(page, async (route, path) => {
    if (path === "contests/5") return ok(route, { ...contest, status: "running", problems });
    expect(path).toBe("contests/5/scoreboard");
    return ok(route, { contest_id: 5, view: "frozen", generated_at: "2026-07-01T12:00:00Z", problems,
      rows: [{ rank: 1, user_id: 7, display_name: "Test participant", solved_count: 0, penalty_minutes: 0, cells: [
        { problem_id: 3, alias: "P10", status: "attempted", attempts: 2, penalty_minutes: 0 },
        { problem_id: 4, alias: "P2", status: "frozen", attempts: 1, frozen_attempts: 3, penalty_minutes: 0 },
      ] }] });
  });
  await page.goto("/en/contests/5/scoreboard");
  const table = page.getByRole("table");
  await expect(table.getByText("Unsolved 2")).toBeVisible();
  await expect(table.getByText("Frozen 3")).toBeVisible();
  await expect(table).not.toContainText(/WA|Pending/);
  await expect(table.getByRole("columnheader").nth(4)).toHaveText("P10");
  await expect(table.getByRole("columnheader").nth(5)).toHaveText("P2");
});

test("a private invitation is checked by the backend before revealing the contest, including after cancellation", async ({ page }) => {
  const invite = crypto.randomUUID();
  const methods: string[] = [];
  let registered = false;
  await intercept(page, async (route, path) => {
    const request = route.request();
    methods.push(request.method());
    expect(new URL(request.url()).search).toBe("");
    if (path === "contests/5") return registered
      ? ok(route, { ...contest, visibility: "private", registered })
      : fail(route, 403, "contest.not_allowed");
    expect(path).toBe("contests/5/registrations");
    if (request.method() === "DELETE") {
      registered = false;
      return route.fulfill({ status: 204 });
    }
    const body = request.postDataJSON();
    expect(Object.keys(body).sort()).toEqual(["display_name", "invite_code"]);
    if (body.invite_code !== invite) return fail(route, 403, "contest.invite_code_invalid");
    registered = true;
    return ok(route, { contest_id: 5, user_id: 7, display_name: body.display_name, registered_at: "2026-07-01T10:00:00Z" }, 201);
  });
  await page.goto("/en/contests/5");
  await page.getByLabel("Display name").fill("Test team");
  await page.getByLabel("Invite code").fill("rejected");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check the contest ID" })).toBeVisible();
  await expect(page.getByText(contest.title)).toHaveCount(0);
  await page.getByLabel("Invite code").fill(invite);
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByRole("heading", { name: contest.title })).toBeVisible();
  await page.getByRole("button", { name: "Cancel registration" }).click();
  await expect(page.getByLabel("Invite code")).toBeVisible();
  await expect(page.getByText(contest.title)).toHaveCount(0);
  expect(methods).toEqual(["GET", "POST", "POST", "GET", "DELETE", "GET"]);
});

test("the effective verdict survives a later running attempt with separate current diagnostics", async ({ page }) => {
  await intercept(page, async (route, path) => {
    if (path === "submissions/91/source") return ok(route, { source_code: "print(42)", language_id: 5 });
    expect(path).toBe("submissions/91");
    return ok(route, {
      id: 91, user_id: 7, problem_id: 3, language_id: 5, status: "running", submitted_at: "2026-07-08T10:00:00Z",
      result: { attempt_id: 600, status: "accepted", time_ms: 0, updated_at: "2026-07-08T10:00:01Z" },
      cases: [{ case_index: 1, time_ms: 0, status: "accepted" }],
      admin_diagnostics: { attempt_id: 601, status: "running", trace_id: "fixture-trace", language_runtime: "python3" },
    });
  }, ["judge.inspect"]);
  await page.goto("/en/submissions/91");
  await expect(page.getByText("Effective verdict · #600 · Accepted")).toBeVisible();
  const diagnostics = page.getByRole("region", { name: "Judge diagnostics" });
  await expect(diagnostics).toContainText("#601");
  await expect(diagnostics).toContainText("Running");
  await expect(diagnostics).toContainText("fixture-trace");
  await expect(diagnostics).not.toContainText("#600");
});

test("the account chart requests only the signed-in judge's submissions and counts each problem once", async ({ page }) => {
  await intercept(page, async (route, path) => {
    expect(path).toBe("submissions");
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("user_id")).toBe(String(user.id));
    const items = ["accepted", "wrong_answer", "accepted", "frozen"].map((status, index) => ({
      id: index + 101, problem_id: index === 3 ? 2 : 1, user_id: user.id, language_id: 4, status,
      submitted_at: new Date(2026, 5, index + 1).toISOString(),
    }));
    return ok(route, { items, total: 150, page: 1, page_size: 100 });
  }, ["judge.inspect"]);
  await page.goto("/en/me");
  const progress = page.getByRole("region", { name: "Progress" });
  await expect(progress).toContainText("Your latest 4 of 150 submissions");
  await expect(progress.getByRole("definition")).toHaveText(["2", "1"]);
  const recent = page.getByRole("region", { name: "Recent submissions" });
  await expect(recent.getByRole("link")).toHaveCount(4);
  await progress.getByRole("button", { name: "Accepted 2", exact: true }).click();
  await expect(recent.getByRole("link")).toHaveCount(2);
  await expect(recent.getByRole("link").first()).toHaveAttribute("href", "/en/submissions/103");
  await recent.getByRole("button", { name: "Show all verdicts" }).click();
  await expect(recent.getByRole("link")).toHaveCount(4);
});

test("pending submission details refresh once without reloading source when the result arrives", async ({ page }) => {
  let reads = 0;
  let sources = 0;
  await intercept(page, async (route, path) => {
    if (path === "submissions/8/source") {
      sources++;
      return ok(route, { source_code: "print(1)", language_id: 4 });
    }
    expect(path).toBe("submissions/8");
    return ok(route, {
      id: 8, user_id: user.id, problem_id: 1, language_id: 4, status: ++reads === 1 ? "running" : "accepted",
      submitted_at: "2026-07-01T12:00:00Z",
    });
  });
  await page.goto("/en/submissions/8");
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible({ timeout: 10_000 });
  expect(reads).toBe(2);
  expect(sources).toBe(1);
});

test("wide standings keep identity columns visible and a selected tied participant survives refresh", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.install();
  const problems = Array.from({ length: 14 }, (_, index) => ({
    ...problem, problem_id: index + 1, label: String.fromCharCode(65 + index), display_order: index + 1,
  }));
  let reads = 0;
  await intercept(page, async (route, path) => {
    if (path === "contests/5") return ok(route, { ...contest, status: "running", problems });
    expect(path).toBe("contests/5/scoreboard");
    reads++;
    const rows = Array.from({ length: 65 }, (_, index) => ({
      rank: index === 2 ? 2 : index + 1,
      user_id: index + 1,
      display_name: index === 2 && reads > 1 ? "Renamed" : `Player-${index + 1}`,
      solved_count: 1,
      penalty_minutes: index === 2 ? 11 : 10 + index,
      cells: [{ problem_id: 14, alias: "N", status: "accepted", attempts: 1, penalty_minutes: index === 2 ? 11 : 10 + index }],
    }));
    return ok(route, { contest_id: 5, view: "live", generated_at: "2026-07-01T12:00:00Z", problems, rows });
  });
  await page.goto("/en/contests/5/scoreboard");
  const table = page.getByRole("table");
  const line = table.locator("tbody tr").nth(2);
  await expect(table.locator("tbody tr")).toHaveCount(50);
  await expect(line.getByRole("cell").first()).toHaveText("2");
  await expect(line.getByRole("cell").nth(4)).toHaveText("—");
  await expect(line.getByRole("cell").last()).toHaveText("AC 11");
  const left = await line.getByRole("cell").nth(1).boundingBox();
  const moved = await table.evaluate((el) => {
    const scroller = el.parentElement!;
    scroller.scrollLeft = scroller.scrollWidth;
    return scroller.scrollLeft;
  });
  expect(moved).toBeGreaterThan(0);
  expect((await line.getByRole("cell").nth(1).boundingBox())!.x).toBeCloseTo(left!.x, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280);
  await line.getByRole("button", { name: "Compare Player-3", exact: true }).click();
  await line.getByRole("button", { name: "Follow Player-3", exact: true }).click();
  await page.getByRole("button", { name: /Following/ }).click();
  await expect(page.getByText("Tied on solves and penalty")).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(page.getByRole("button", { name: /Choose first participant · Renamed/ })).toBeVisible();
  await expect(table.getByText("Renamed")).toBeVisible();
  await expect(table.locator("tbody tr")).toHaveCount(1);
});
