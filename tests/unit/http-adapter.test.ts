import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { createHttpAdapter } from "@/lib/api/http-adapter";
import { request } from "@/lib/api/http-client";

describe("http adapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns data from a successful backend envelope through languages.list", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          items: [
            {
              id: 60,
              slug: "go",
              name: "Go",
              time_limit_ms: 1000,
              memory_limit_kb: 262144,
              enabled: true,
            },
          ],
          total: 1,
          page: 1,
          page_size: 100,
        },
        error: null,
        request_id: "req-test",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const languages = await createHttpAdapter().languages.list();

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/languages?page=1&page_size=100",
      { cache: "no-store" },
    );
    expect(languages).toEqual({
      items: [
        {
          id: 60,
          slug: "go",
          name: "Go",
          timeLimitMs: 1000,
          memoryLimitKb: 262144,
          enabled: true,
        },
      ],
      total: 1,
    });
  });

  it("keeps admin bios across listing and profile updates, including clearing", async () => {
    const profile = { ...userResponse({ id: 12, username: "aya" }), bio: "Existing biography" };
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "PATCH") return Response.json({ data: { ...profile, bio: "" }, error: null });
      return Response.json({ data: { items: [profile], total: 1, available_roles: [{ code: "custom_author", display_name: "Custom author" }] }, error: null });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpAdapter({ accessToken: "admin-token" });
    const page = await client.admin.listUsers();
    expect(page.items[0].bio).toBe("Existing biography");
    expect(page.availableRoles).toEqual([{ code: "custom_author", displayName: "Custom author" }]);
    expect((await client.admin.updateUser(profile.id, { bio: "" })).bio).toBe("");
    expect(fetchMock).toHaveBeenLastCalledWith(`http://localhost:8080/api/v1/admin/users/${profile.id}`, { cache: "no-store", method: "PATCH", headers: { Authorization: "Bearer admin-token", "content-type": "application/json" }, body: JSON.stringify({ bio: "" }) });
  });

  it("sends contest and offset filters to the server before paging", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: { items: [], total: 102 }, error: null }));
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpAdapter();
    await expect(client.submissions.list({ contestId: 18, page: 3, pageSize: 50 })).resolves.toEqual({ items: [], total: 102 });
    expect(fetchMock).toHaveBeenLastCalledWith("http://localhost:8080/api/v1/submissions?page=3&page_size=50&contest_id=18", { cache: "no-store" });
    await expect(client.contests.list({ page: 4, pageSize: 20 })).resolves.toEqual({ items: [], total: 102 });
    expect(fetchMock).toHaveBeenLastCalledWith("http://localhost:8080/api/v1/contests?page=4&page_size=20", { cache: "no-store" });
  });

  it("maps a backend problem page to problem summaries with inline counts", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/problems?page=1&page_size=20") {
        return Response.json({
          data: {
            items: [
              problemResponse({
                id: 101,
                title: "Two Sum",
                difficulty: "easy",
                status: "published",
                tags: [{ id: 1, name: "array" }, { id: 2, name: "hash-table" }],
                timeLimitMs: 1500,
                memoryLimitKb: 131072,
                submissionCount: 20,
                acceptedCount: 12,
              }),
              problemResponse({
                id: 102,
                title: "Knapsack",
                difficulty: "medium",
                status: "published",
                tags: [{ id: 3, name: "dp" }],
                submissionCount: 8,
                acceptedCount: 3,
              }),
            ],
            total: 2,
            page: 1,
            page_size: 100,
          },
          error: null,
        });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const problems = await createHttpAdapter().problems.list();

    expect(requestedUrls(fetchMock)).toEqual(["http://localhost:8080/api/v1/problems?page=1&page_size=20"]);
    expect(problems).toEqual({
      items: [
        {
          id: 101,
          title: "Two Sum",
          difficulty: "easy",
          tags: [{ id: 1, name: "array" }, { id: 2, name: "hash-table" }],
          status: "todo",
          acceptedCount: 12,
          submissionCount: 20,
        },
        {
          id: 102,
          title: "Knapsack",
          difficulty: "medium",
          tags: [{ id: 3, name: "dp" }],
          status: "todo",
          acceptedCount: 3,
          submissionCount: 8,
        },
      ],
      total: 2,
    });
  });

  it("propagates typed ApiError when the problem detail request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            data: null,
            error: { code: "problem.unavailable", message: "Problem catalog unavailable." },
          },
          { status: 503 },
        ),
      ),
    );

    await expect(createHttpAdapter().problems.get(999)).rejects.toMatchObject({
      name: "ApiError",
      code: "problem.unavailable",
      message: "Problem catalog unavailable.",
      status: 503,
    } satisfies Partial<ApiError>);
  });

  it("does not reuse backend publication status as solve status in HTTP mode", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const path = String(url).replace("http://localhost:8080", "");
        if (path === "/api/v1/problems?page=1&page_size=20") {
          return Response.json({
            data: {
              items: [
                problemResponse({ id: 102, title: "Draft Problem", difficulty: "medium", status: "draft" }),
                problemResponse({ id: 103, title: "Returned Problem", difficulty: "hard", status: "changes_requested" }),
              ],
              total: 2,
              page: 1,
              page_size: 100,
            },
            error: null,
          });
        }
        return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
      }),
    );

    const problems = await createHttpAdapter().problems.list();

    expect(problems.items.map((problem) => problem.status)).toEqual(["todo", "todo"]);
  });

  it("maps the authenticated problem authoring workflow", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/problems?page=1&page_size=20&mine=true") {
        return Response.json({
          data: { items: [problemResponse({ id: 201, title: "Author Problem", difficulty: "medium", status: "draft" })], total: 1, page: 1, page_size: 100 },
          error: null,
        });
      }
      if (path === "/api/v1/problems/201/authoring") {
        return Response.json({
          data: {
            problem: problemResponse({ id: 201, title: "Author Problem", difficulty: "medium", status: "draft" }),
            statement: problemStatementResponse({ problemId: 201 }),
            testcase_set: { id: 9, problem_id: 201, checksum_sha256: "abc", size_bytes: 120, case_count: 1, is_current: true, uploaded_by_user_id: 7, uploaded_at: "2026-07-11T10:00:00Z" },
            flow: { current_step: "review", remaining: 1, steps: [{ key: "create", status: "done" }, { key: "statement", status: "done" }, { key: "testcase", status: "done" }, { key: "review", status: "todo" }] },
            publishable: true,
            blockers: [],
          },
          error: null,
        });
      }
      if (path === "/api/v1/problems/201/testcase-sets") {
        expect(init?.body).toBeInstanceOf(FormData);
        const form = init?.body as FormData;
        expect(form.get("archive")).toBeInstanceOf(File);
        // 新的上传契约只有 archive：数量由后端解析，校验和由后端落盘时计算。
        expect(form.get("case_count")).toBeNull();
        expect(form.get("checksum_sha256")).toBeNull();
        return Response.json({ data: { id: 10, problem_id: 201, checksum_sha256: "def", size_bytes: 140, case_count: 2, is_current: true, uploaded_by_user_id: 7, uploaded_at: "2026-07-11T10:10:00Z", warnings: [{ severity: "warning", code: "testcase.file_ignored", file: ".DS_Store", message: "ignored" }] }, error: null }, { status: 201 });
      }
      if (path === "/api/v1/problems/201/checks") {
        return Response.json({ data: problemCheckResponse({ problemId: 201, testcaseSetId: 10, valid: true }), error: null }, { status: 200 });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpAdapter({ accessToken: "owner-token" });

    const mine = await client.problems.listMine();
    const state = await client.problems.getAuthoringState(201);
    const testcaseSet = await client.problems.uploadTestcases(201, { archive: new File(["zip"], "cases.zip", { type: "application/zip" }) });
    const check = await client.problems.runCheck(201);

    expect(mine.items[0]).toMatchObject({ id: 201, publicationStatus: "draft", ownerUserId: 1 });
    expect(state).toMatchObject({ publishable: true, flow: { currentStep: "review", remaining: 1 }, testcaseSet: { id: 9, uploadedByUserId: 7 } });
    expect(testcaseSet.id).toBe(10);
    expect(testcaseSet.caseCount).toBe(2);
    expect(testcaseSet.warnings).toEqual([{ severity: "warning", code: "testcase.file_ignored", file: ".DS_Store", message: "ignored" }]);
    expect(check).toMatchObject({ problemId: 201, testcaseSetId: 10, summary: { valid: true }, findings: [] });
    expect(Object.keys(check).sort()).toEqual(["findings", "problemId", "summary", "testcaseSetId"]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer owner-token");
    }
  });

  it("defaults upload warnings to an empty list when the backend omits them", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/problems/201/testcase-sets") {
        // 后端对空 findings 用 omitempty：干净的压缩包响应里没有 warnings 字段。
        return Response.json({ data: { id: 10, problem_id: 201, checksum_sha256: "def", size_bytes: 140, case_count: 2, is_current: true, uploaded_by_user_id: 7, uploaded_at: "2026-07-11T10:10:00Z" }, error: null }, { status: 201 });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpAdapter({ accessToken: "owner-token" });

    const testcaseSet = await client.problems.uploadTestcases(201, { archive: new File(["zip"], "cases.zip", { type: "application/zip" }) });

    expect(testcaseSet.caseCount).toBe(2);
    expect(testcaseSet.warnings).toEqual([]);
  });

  it("sends problem create, edit, statement, and review submission commands", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const path = String(url).replace("http://localhost:8080", "");
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
      if (path === "/api/v1/problems" && init?.method === "POST") {
        expect(body).toMatchObject({ title: "New Problem", difficulty: "easy", visibility: "private" });
        expect(body.tags).toEqual(["math"]);
        expect(body).not.toHaveProperty("slug");
        return Response.json({ data: problemResponse({ id: 301, title: "New Problem", difficulty: "easy", status: "draft" }), error: null }, { status: 201 });
      }
      if (path === "/api/v1/problems/301/statement") {
        // 题面不再携带标题。
        expect(body).toEqual({ content: "Solve it\n\n## Input\n\n## Output", samples: [{ input: "1", output: "1" }], source: "" });
        expect(body).not.toHaveProperty("title");
        return Response.json({ data: problemStatementResponse({ problemId: 301 }), error: null }, { status: 201 });
      }
      if (path === "/api/v1/problems/301" && init?.method === "PATCH") {
        expect(body).toEqual({ tags: ["math", "implementation"] });
        return Response.json({ data: problemResponse({ id: 301, title: "New Problem", difficulty: "easy", status: body.status ?? "draft" }), error: null });
      }
      if (path === "/api/v1/problems/301/review" && init?.method === "POST") {
        return Response.json({ data: problemResponse({ id: 301, title: "New Problem", difficulty: "easy", status: "in_review" }), error: null });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpAdapter({ accessToken: "owner-token" });

    const created = await client.problems.create({ title: "New Problem", difficulty: "easy", visibility: "private", timeLimitMs: 1000, memoryLimitKb: 262144, tags: ["math"] });
    await client.problems.saveStatement(301, { content: "Solve it\n\n## Input\n\n## Output", samples: [{ input: "1", output: "1" }], source: "" });
    await client.problems.update(301, { tags: ["math", "implementation"] });
    const submitted = await client.problems.submitReview(301);

    expect(created.id).toBe(301);
    expect(submitted.publicationStatus).toBe("in_review");
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/problems/301/review", {
      cache: "no-store",
      headers: { Authorization: "Bearer owner-token" },
      method: "POST",
    });
  });

  it("preserves the account filter and page size when paging submission history", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: { items: [], total: 0 }, error: null }));
    vi.stubGlobal("fetch", fetchMock);
    await createHttpAdapter().submissions.list({ page: 3, pageSize: 50, userId: 7 });
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/submissions?page=3&page_size=50&user_id=7", { cache: "no-store" });
  });

  it("maps a backend submission page to submission summaries", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          items: [
            submissionResponse({
              id: 501,
              problemId: 101,
              contestId: 7,
              status: "time_limit",
              timeMs: 1001,
              memoryKb: 65536,
            }),
            submissionResponse({
              id: 502,
              problemId: 102,
              contestId: null,
              status: "memory_limit",
              timeMs: null,
              memoryKb: null,
            }),
          ],
          total: 2,
          page: 1,
          page_size: 100,
        },
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const submissions = await createHttpAdapter().submissions.list();

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/submissions?page=1&page_size=100", { cache: "no-store" });
    expect(submissions).toEqual({
      items: [
        {
          id: 501,
          problemId: 101,
          problemTitle: "Problem #101",
          contestId: 7,
          status: "time_limit",
          timeMs: 1001,
          memoryKb: 65536,
          submittedAt: "2026-07-07T10:12:00Z",
        },
        {
          id: 502,
          problemId: 102,
          problemTitle: "Problem #102",
          contestId: undefined,
          status: "memory_limit",
          timeMs: undefined,
          memoryKb: undefined,
          submittedAt: "2026-07-07T10:12:00Z",
        },
      ],
      total: 2,
    });
  });

  it("creates a submission with backend field names and maps the response", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json(
        {
          data: submissionResponse({
            id: 601,
            problemId: 101,
            contestId: 7,
            status: "queued",
          }),
          error: null,
        },
        { status: 202 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const submission = await createHttpAdapter({ accessToken: "submit-token" }).submissions.create({
      problemId: 101,
      contestId: 7,
      languageId: 54,
      sourceCode: "int main() { return 0; }",
    });

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/submissions", {
      cache: "no-store",
      method: "POST",
      headers: {
        Authorization: "Bearer submit-token",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        problem_id: 101,
        contest_id: 7,
        language_id: 54,
        source_code: "int main() { return 0; }",
      }),
    });
    expect(submission).toMatchObject({
      id: 601,
      problemId: 101,
      problemTitle: "Problem #101",
      contestId: 7,
      status: "queued",
      submittedAt: "2026-07-07T10:12:00Z",
    });
  });

  it("maps backend submission detail result, cases, and diagnostics", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          ...submissionResponse({ id: 602, problemId: 101, status: "wrong_answer" }),
          status: "running",
          visibility: "visible",
          result: {
            attempt_id: 902,
            status: "wrong_answer",
            first_failed_case_index: 4,
            updated_at: "2026-07-07T10:12:39Z",
          },
          cases: [
            { case_index: 1, status: "accepted", time_ms: 2, memory_kb: 128 },
            { case_index: 4, time_ms: 0, status: "wrong_answer", checker_message: "checker rejected point 4" },
          ],
          admin_diagnostics: {
            attempt_id: 903,
            status: "running",
            trace_id: "trace-3",
            language_runtime: "cpp17",
            dispatched_at: "2026-07-07T10:13:00Z",
          },
        },
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const submission = await createHttpAdapter({ accessToken: "detail-token" }).submissions.get(602);

    expect(submission).toMatchObject({
      id: 602,
      status: "running",
      visibility: "visible",
      result: { attemptId: 902, status: "wrong_answer", firstFailedCaseIndex: 4 },
      cases: [
        { caseIndex: 1, status: "accepted", timeMs: 2, memoryKb: 128 },
        { caseIndex: 4, timeMs: 0, status: "wrong_answer", checkerMessage: "checker rejected point 4" },
      ],
      adminDiagnostics: { attemptId: 903, status: "running", traceId: "trace-3", languageRuntime: "cpp17", dispatchedAt: "2026-07-07T10:13:00Z" },
    });
  });

  it("creates and gets runs with backend field names and mapped output fields", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/runs") {
        return Response.json(
          {
            data: runResponse({
              id: 701,
              problemId: 101,
              languageId: 54,
              status: "running",
              stdout: null,
              stderr: null,
              compileOutput: null,
              timeMs: null,
              memoryKb: null,
            }),
            error: null,
          },
          { status: 202 },
        );
      }
      if (path === "/api/v1/runs/701") {
        return Response.json({
          data: runResponse({
            id: 701,
            problemId: 101,
            languageId: 54,
            status: "accepted",
            stdout: "42\n",
            stderr: "",
            compileOutput: "",
            timeMs: 38,
            memoryKb: 8192,
          }),
          error: null,
        });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = createHttpAdapter({ accessToken: "run-token" });
    const created = await client.runs.create({
      problemId: 101,
      languageId: 54,
      sourceCode: "int main() { return 0; }",
      stdin: "input\n",
    });
    const completed = await client.runs.get(701);

    expect(fetchMock).toHaveBeenNthCalledWith(1, "http://localhost:8080/api/v1/runs", {
      cache: "no-store",
      method: "POST",
      headers: {
        Authorization: "Bearer run-token",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        problem_id: 101,
        language_id: 54,
        source_code: "int main() { return 0; }",
        stdin: "input\n",
      }),
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "http://localhost:8080/api/v1/runs/701", {
      cache: "no-store",
      headers: { Authorization: "Bearer run-token" },
    });
    expect(created).toMatchObject({
      id: 701,
      problemId: 101,
      languageId: 54,
      status: "running",
      stdout: undefined,
      timeMs: undefined,
      createdAt: "2026-07-07T10:12:00Z",
    });
    expect(completed).toMatchObject({
      id: 701,
      status: "accepted",
      stdout: "42\n",
      stderr: "",
      compileOutput: "",
      timeMs: 38,
      memoryKb: 8192,
      finishedAt: "2026-07-07T10:12:03Z",
    });
  });

  it("lists and gets contests from backend contest endpoints", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/contests?page=1&page_size=100") {
        return Response.json({
          data: {
            items: [
              contestResponse({
                id: 11,
                title: "SOJ Weekly Contest",
                status: "published",
                registered: true,
                startAt: "2999-07-08T11:00:00Z",
                problems: [{ contest_id: 1, problem_id: 101, label: "A", display_order: 1, title: "Two Sum" }],
              }),
            ],
            total: 1,
            page: 1,
            page_size: 100,
          },
          error: null,
        });
      }
      if (path === "/api/v1/contests/11") {
        return Response.json({
          data: contestResponse({
            id: 11,
            title: "SOJ Weekly Contest",
            status: "running",
            endAt: "2999-07-08T12:00:00Z",
            freezeAt: "2000-07-08T09:00:00Z",
            problems: [{ contest_id: 1, problem_id: 202, label: "B", display_order: 2 }],
          }),
          error: null,
        });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = createHttpAdapter({ accessToken: "contest-token" });
    const contests = await client.contests.list();
    const contest = await client.contests.get(11);

    expect(fetchMock).toHaveBeenNthCalledWith(1, "http://localhost:8080/api/v1/contests?page=1&page_size=100", {
      cache: "no-store",
      headers: { Authorization: "Bearer contest-token" },
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "http://localhost:8080/api/v1/contests/11", {
      cache: "no-store",
      headers: { Authorization: "Bearer contest-token" },
    });
    expect(contests.items[0]).toMatchObject({
      id: 11,
      title: "SOJ Weekly Contest",
      status: "scheduled",
      registered: true,
      problems: [{ problemId: 101, label: "A", displayOrder: 1, title: "Two Sum" }],
    });
    expect(contest).toMatchObject({
      id: 11,
      status: "frozen",
      problems: [{ problemId: 202, label: "B", displayOrder: 2, title: "Problem B" }],
    });
  });

  it("registers for a contest with backend field names", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json(
        {
          data: {
            contest_id: 11,
            user_id: 7,
            display_name: "Lin",
            registered_at: "2026-07-08T10:10:00Z",
          },
          error: null,
        },
        { status: 201 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const registration = await createHttpAdapter({ accessToken: "contest-token" }).contests.register(11, {
      displayName: "Lin",
      inviteCode: "INVITE-7",
    });

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/contests/11/registrations", {
      cache: "no-store",
      method: "POST",
      headers: {
        Authorization: "Bearer contest-token",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        display_name: "Lin",
        invite_code: "INVITE-7",
      }),
    });
    expect(registration).toEqual({
      contestId: 11,
      userId: 7,
      displayName: "Lin",
      registeredAt: "2026-07-08T10:10:00Z",
    });
  });

  it("omits invite_code when contest registration has no invite code", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          contest_id: 11,
          user_id: 7,
          display_name: "Lin",
          registered_at: "2026-07-08T10:10:00Z",
        },
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createHttpAdapter().contests.register(11, {
      displayName: "Lin",
    });

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/contests/11/registrations", {
      cache: "no-store",
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        display_name: "Lin",
      }),
    });
  });

  it("loads backend ACM scoreboard rows through contests.scoreboard", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: scoreboardResponse(),
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const scoreboard = await createHttpAdapter({ accessToken: "contest-token" }).contests.scoreboard(11);

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/contests/11/scoreboard?page_size=100", {
      cache: "no-store",
      headers: { Authorization: "Bearer contest-token" },
    });
    expect(scoreboard).toMatchObject({
      view: "live",
      rows: [
        {
          rank: 1,
          id: "7",
          handle: "Lin",
          solved: 2,
          penalty: 88,
          problems: [
            { problemId: 101, label: "A", status: "accepted", attempts: 1, penalty: 18 },
            { problemId: 102, label: "B", status: "attempted", attempts: 2, penalty: 0 },
          ],
        },
      ],
    });
  });

  it("follows backend scoreboard cursors until all rows are loaded", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/contests/11/scoreboard?page_size=100") {
        return Response.json({ data: { ...scoreboardResponse(), next_cursor: "next-page" }, error: null });
      }
      if (path === "/api/v1/contests/11/scoreboard?page_size=100&cursor=next-page") {
        return Response.json({
          data: {
            ...scoreboardResponse(),
            rows: [{ ...scoreboardResponse().rows[0], rank: 2, user_id: 8, display_name: "Mira" }],
          },
          error: null,
        });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const scoreboard = await createHttpAdapter().contests.scoreboard(11);

    expect(fetchMock).toHaveBeenNthCalledWith(1, "http://localhost:8080/api/v1/contests/11/scoreboard?page_size=100", { cache: "no-store" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "http://localhost:8080/api/v1/contests/11/scoreboard?page_size=100&cursor=next-page", { cache: "no-store" });
    expect(scoreboard.rows).toHaveLength(2);
    expect(scoreboard.nextCursor).toBeUndefined();
  });

  it("combines backend problem and statement into a problem detail", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const path = String(url).replace("http://localhost:8080", "");
      if (path === "/api/v1/problems/101") {
        return Response.json({
          data: problemResponse({
              id: 101,
              title: "Two Sum",
              difficulty: "easy",
              status: "published",
              tags: [{ id: 1, name: "array" }, { id: 2, name: "hash-table" }],
              timeLimitMs: 1500,
              memoryLimitKb: 131072,
              submissionCount: 20,
              acceptedCount: 12,
            }),
          error: null,
        });
      }
      if (path === "/api/v1/problems/101/statement") {
        return Response.json({
          data: {
            title: "Two Sum",
            content: "Find two values with the target sum.\n\n## Input\nThe first line contains n and target.\n\n## Output\nPrint two indices.",
            samples: [{ input: "4 9\n2 7 11 15", output: "1 2", explanation: "2 + 7 = 9" }],
            problem_id: 101,
          },
          error: null,
        });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const problem = await createHttpAdapter().problems.get(101);

    expect(requestedUrls(fetchMock)).toEqual(
      expect.arrayContaining([
        "http://localhost:8080/api/v1/problems/101",
        "http://localhost:8080/api/v1/problems/101/statement",
      ]),
    );
    expect(problem).toMatchObject({
      id: 101,
      title: "Two Sum",
      difficulty: "easy",
      tags: [{ id: 1, name: "array" }, { id: 2, name: "hash-table" }],
      status: "todo",
      acceptedCount: 12,
      submissionCount: 20,
      content: "Find two values with the target sum.\n\n## Input\nThe first line contains n and target.\n\n## Output\nPrint two indices.",
      samples: [{ input: "4 9\n2 7 11 15", output: "1 2", explanation: "2 + 7 = 9" }],
      timeLimitMs: 1500,
      memoryLimitKb: 131072,
    });
  });

  it("propagates typed ApiError when a problem detail statement request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const path = String(url).replace("http://localhost:8080", "");
        if (path === "/api/v1/problems/101") {
          return Response.json({
            data: problemResponse({ id: 101, title: "Two Sum", difficulty: "easy", status: "published" }),
            error: null,
          });
        }
        if (path === "/api/v1/problems/101/stats") {
          return Response.json({ data: problemStatsResponse({ problemId: 101 }), error: null });
        }
        return Response.json(
          {
            data: null,
            error: { code: "problem.statement_not_found", message: "Problem statement not found." },
          },
          { status: 404 },
        );
      }),
    );

    await expect(createHttpAdapter().problems.get(101)).rejects.toMatchObject({
      name: "ApiError",
      code: "not_found",
      message: "Problem statement not found.",
      status: 404,
    } satisfies Partial<ApiError>);
  });

  it("throws ApiError with backend error code, message, and status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            data: null,
            error: { code: "auth.forbidden", message: "Admin access is required." },
          },
          { status: 403 },
        ),
      ),
    );

    await expect(createHttpAdapter().languages.list()).rejects.toMatchObject({
      name: "ApiError",
      code: "auth.forbidden",
      message: "Admin access is required.",
      status: 403,
    } satisfies Partial<ApiError>);
  });

  it("throws ApiError when a successful backend envelope is missing data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          error: null,
        }),
      ),
    );

    await expect(createHttpAdapter().languages.list()).rejects.toMatchObject({
      name: "ApiError",
      code: "api.invalid_response",
      status: 200,
    } satisfies Partial<ApiError>);
  });

  it("throws ApiError when the backend returns non-JSON content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("service unavailable", { status: 503, headers: { "content-type": "text/plain" } })),
    );

    await expect(createHttpAdapter().languages.list()).rejects.toMatchObject({
      name: "ApiError",
      code: "api.invalid_response",
      status: 503,
    } satisfies Partial<ApiError>);
  });

  it("allows callers to receive undefined from an empty successful response", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(request<undefined>("/api/v1/contests/11/registrations", { method: "DELETE" })).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/contests/11/registrations", { method: "DELETE", cache: "no-store" });
  });

  it("adds a bearer authorization header when an access token is provided", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          items: [],
          total: 0,
          page: 1,
          page_size: 100,
        },
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createHttpAdapter({ accessToken: "test-token" }).languages.list();

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/languages?page=1&page_size=100", {
      cache: "no-store",
      headers: { Authorization: "Bearer test-token" },
    });
  });

  it("logs in and maps backend username to current user identity", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: authResponse({ id: 7, username: "ada" }),
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const session = await createHttpAdapter().auth.login({ email: "ada@example.com", password: "secret" });

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/auth/login", {
      cache: "no-store",
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "ada@example.com", password: "secret" }),
    });
    expect(session).toMatchObject({
      accessToken: "access-token",
      user: {
        id: 7,
        handle: "ada",
        displayName: "ada",
        roles: ["user"],
        permissions: [],
      },
    });
    expect(Date.parse(session.expiresAt)).toBeGreaterThan(Date.now());
  });

  it("registers and maps backend username to current user identity", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          data: authResponse({ id: 8, username: "grace" }),
          error: null,
        }),
      ),
    );

    const session = await createHttpAdapter().auth.register({
      email: "grace@example.com",
      username: "grace",
      password: "secret",
    });

    expect(session.user).toEqual({
      id: 8,
      handle: "grace",
      displayName: "grace",
      roles: ["user"],
        permissions: [],
    });
  });

  it("loads the current user from /me", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          data: userResponse({ id: 10, username: "lin" }),
          error: null,
        }),
      ),
    );

    await expect(createHttpAdapter({ accessToken: "access-token" }).auth.me()).resolves.toEqual({
      id: 10,
      handle: "lin",
      displayName: "lin",
      roles: ["user"],
        permissions: [],
    });
  });

  it("returns null when /me responds with 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            data: null,
            error: { code: "auth.unauthorized", message: "Unauthorized." },
          },
          { status: 401 },
        ),
      ),
    );

    await expect(createHttpAdapter({ accessToken: "expired" }).auth.me()).resolves.toBeNull();
  });

  it("derives the local deadline from the login lifetime in seconds", async () => {
    vi.useFakeTimers();
    try {
      const data = { ...authResponse({ id: 9, username: "alan" }), expires_in: 42 };
      vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data })));
      const saved = await createHttpAdapter().auth.login({ email: "alan@example.com", password: "example-only" });
      expect(Object.keys(saved).sort()).toEqual(["accessToken", "expiresAt", "user"]);
      expect(Date.parse(saved.expiresAt)).toBe(Date.now() + 42_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it("loads and updates the role permission matrix", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const path = String(url).replace("http://localhost:8080", "");
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
      if (path === "/api/v1/admin/roles" && (init?.method ?? "GET") === "GET") {
        return Response.json({
          data: {
            permissions: [
              { code: "problem.create", scope: "global", delegable: true, consumer: "problem.RBACProblemPolicy.CanCreate" },
              { code: "contest.read", scope: "contest", delegable: true, consumer: "contest.ContestReader" },
            ],
            roles: [
              { id: 2, display_name: "Author", is_system: true, code: "author", scope: "global", locked: false, permissions: ["problem.create"] },
              { id: 5, display_name: "Administrator", is_system: true, code: "admin", scope: "global", locked: true, permissions: ["problem.create"] },
            ],
          },
          error: null,
        });
      }
      if (path === "/api/v1/admin/roles/author/permissions" && init?.method === "PUT") {
        expect(body).toEqual({ permissions: ["problem.create"], reason: "cleanup" });
        return Response.json({ data: { id: 2, display_name: "Author", is_system: true, code: "author", scope: "global", locked: false, permissions: body.permissions }, error: null });
      }
      return Response.json({ data: null, error: { code: "not_found", message: "missing mock" } }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpAdapter({ accessToken: "admin-token" });

    const matrix = await client.admin.rolePermissions();
    const updated = await client.admin.updateRolePermissions("author", { permissions: ["problem.create"], reason: "cleanup" });

    expect(fetchMock).toHaveBeenNthCalledWith(1, "http://localhost:8080/api/v1/admin/roles", {
      cache: "no-store",
      headers: { Authorization: "Bearer admin-token" },
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "http://localhost:8080/api/v1/admin/roles/author/permissions", {
      cache: "no-store",
      method: "PUT",
      headers: { Authorization: "Bearer admin-token", "content-type": "application/json" },
      body: JSON.stringify({ permissions: ["problem.create"], reason: "cleanup" }),
    });
    expect(matrix.permissions[0]).toEqual({
      code: "problem.create",
      scope: "global",
      delegable: true,
      consumer: "problem.RBACProblemPolicy.CanCreate",
    });
    expect(matrix.roles[1]).toMatchObject({ code: "admin", locked: true });
    expect(updated.permissions).toEqual(["problem.create"]);
  });
});

function authResponse(overrides: { id: number; username: string }) {
  return {
    access_token: "access-token",
    expires_in: 3600,
    user: userResponse(overrides),
  };
}

function userResponse(overrides: { id: number; username: string }) {
  return {
    id: overrides.id,
    email: `${overrides.username}@example.com`,
    username: overrides.username,
    bio: null,
    roles: ["user"],
        permissions: [],
    status: "active",
    created_at: "2026-07-07T10:00:00Z",
    updated_at: "2026-07-07T10:00:00Z",
  };
}

function problemResponse(overrides: {
  id: number;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  status: "draft" | "in_review" | "changes_requested" | "published";
  tags?: Array<{ id: number; name: string }>;
  timeLimitMs?: number;
  memoryLimitKb?: number;
  submissionCount?: number;
  acceptedCount?: number;
}) {
  return {
    id: overrides.id,
    title: overrides.title,
    difficulty: overrides.difficulty,
    visibility: "public",
    status: overrides.status,
    tags: overrides.tags ?? [],
    limits: {
      time_limit_ms: overrides.timeLimitMs ?? 1000,
      memory_limit_kb: overrides.memoryLimitKb ?? 262144,
    },
    submission_count: overrides.submissionCount ?? 0,
    accepted_count: overrides.acceptedCount ?? 0,
    owner_user_id: 1,
    created_at: "2026-07-07T10:00:00Z",
    updated_at: "2026-07-07T10:00:00Z",
    published_at: overrides.status === "published" ? "2026-07-07T10:00:00Z" : null,
  };
}

function problemStatementResponse(overrides: { problemId: number }) {
  return {
    title: "Two Sum",
    content: "Find two values with the target sum.\n\n## Input\nThe first line contains n and target.\n\n## Output\nPrint two indices.",
    samples: [{ input: "4 9\n2 7 11 15", output: "1 2" }],
    problem_id: overrides.problemId,
  };
}

function problemStatsResponse(overrides: { problemId: number; totalSubmissions?: number; acceptedSubmissions?: number }) {
  return {
    problem_id: overrides.problemId,
    total_submissions: overrides.totalSubmissions ?? 0,
    accepted_submissions: overrides.acceptedSubmissions ?? 0,
    status_counts: {},
  };
}

function submissionResponse(overrides: {
  id: number;
  problemId: number;
  contestId?: number | null;
  status: "queued" | "running" | "accepted" | "wrong_answer" | "compile_error" | "runtime_error" | "time_limit" | "memory_limit" | "system_error" | "canceled";
  timeMs?: number | null;
  memoryKb?: number | null;
}) {
  return {
    id: overrides.id,
    user_id: 7,
    problem_id: overrides.problemId,
    contest_id: overrides.contestId ?? null,
    language_id: 54,
    status: overrides.status,
    time_ms: overrides.timeMs ?? null,
    memory_kb: overrides.memoryKb ?? null,
    error_message: null,
    submitted_at: "2026-07-07T10:12:00Z",
    judged_at: null,
    updated_at: "2026-07-07T10:12:00Z",
  };
}

function runResponse(overrides: {
  id: number;
  problemId: number;
  languageId: number;
  status: "queued" | "running" | "accepted" | "wrong_answer" | "compile_error" | "runtime_error" | "time_limit" | "memory_limit" | "system_error" | "canceled";
  stdout?: string | null;
  stderr?: string | null;
  compileOutput?: string | null;
  errorMessage?: string | null;
  timeMs?: number | null;
  memoryKb?: number | null;
}) {
  return {
    id: overrides.id,
    user_id: 7,
    problem_id: overrides.problemId,
    language_id: overrides.languageId,
    status: overrides.status,
    stdout: overrides.stdout ?? null,
    stderr: overrides.stderr ?? null,
    compile_output: overrides.compileOutput ?? null,
    time_ms: overrides.timeMs ?? null,
    memory_kb: overrides.memoryKb ?? null,
    error_message: overrides.errorMessage ?? null,
    created_at: "2026-07-07T10:12:00Z",
    finished_at: overrides.status === "accepted" ? "2026-07-07T10:12:03Z" : null,
    updated_at: "2026-07-07T10:12:03Z",
  };
}

function contestResponse(overrides: {
  id: number;
  title: string;
  status: "draft" | "published" | "running" | "ended";
  registered?: boolean;
  startAt?: string;
  endAt?: string;
  freezeAt?: string;
  problems?: Array<{ contest_id: number; problem_id: number; label: string; display_order: number; title?: string }>;
}) {
  return {
    id: overrides.id,
    owner_user_id: 7,
    title: overrides.title,
    description: null,
    visibility: "public",
    status: overrides.status,
    registered: overrides.registered ?? false,
    current_user_roles: [],
    current_user_permissions: [],
    start_at: overrides.startAt ?? "2026-07-08T10:00:00Z",
    end_at: overrides.endAt ?? "2026-07-08T12:00:00Z",
    freeze_at: overrides.freezeAt ?? "2026-07-08T11:30:00Z",
    problems: overrides.problems ?? [],
    created_at: "2026-07-07T10:00:00Z",
    updated_at: "2026-07-07T10:00:00Z",
  };
}

function scoreboardResponse() {
  return {
    contest_id: 11,
    view: "live",
    generated_at: "2026-07-08T10:30:00Z",
    problems: [
      { contest_id: 1, problem_id: 101, label: "A", display_order: 1 },
      { contest_id: 1, problem_id: 102, label: "B", display_order: 2 },
    ],
    rows: [
      {
        rank: 1,
        user_id: 7,
        display_name: "Lin",
        solved_count: 2,
        penalty_minutes: 88,
        cells: [
          {
            problem_id: 101,
            alias: "A",
            status: "accepted",
            attempts: 1,
            penalty_minutes: 18,
            accepted_at: "2026-07-08T10:12:00Z",
          },
          {
            problem_id: 102,
            alias: "B",
            status: "attempted",
            attempts: 2,
            penalty_minutes: 0,
          },
        ],
      },
    ],
  };
}

  it("omits problem_id from a playground run instead of sending it as undefined", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          id: 9,
          user_id: 1,
          problem_id: null,
          language_id: 60,
          status: "accepted",
          stdout: "42\n",
          created_at: "2026-07-11T10:00:00Z",
          updated_at: "2026-07-11T10:00:00Z",
        },
        error: null,
        request_id: "req-run",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const run = await createHttpAdapter().runs.create({ languageId: 60, sourceCode: "package main" });

    // 练习场不带 problemId，靠 JSON.stringify 丢掉 undefined 键。
    // 这条隐式行为一旦被改成显式构造 body，就会静默多发一个
    // problem_id: undefined —— 后端会当成非法输入。
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).not.toContain("problem_id");
    expect(JSON.parse(String(init.body))).toEqual({ language_id: 60, source_code: "package main" });
    expect(run.problemId).toBeUndefined();
  });

  it("still sends problem_id for a problem-attached run", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: {
          id: 10,
          user_id: 1,
          problem_id: 44,
          language_id: 60,
          status: "accepted",
          created_at: "2026-07-11T10:00:00Z",
          updated_at: "2026-07-11T10:00:00Z",
        },
        error: null,
        request_id: "req-run",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const run = await createHttpAdapter().runs.create({ problemId: 44, languageId: 60, sourceCode: "package main" });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ problem_id: 44 });
    expect(run.problemId).toBe(44);
  });

function problemCheckResponse(overrides: { problemId: number; testcaseSetId: number; valid: boolean }) {
  return {
    problem_id: overrides.problemId,
    testcase_set_id: overrides.testcaseSetId,
    summary: {
      case_count: 1,
      finding_count: overrides.valid ? 0 : 1,
      error_count: overrides.valid ? 0 : 1,
      warning_count: 0,
      info_count: 0,
      storage_readable: true,
      zip_readable: true,
      valid: overrides.valid,
    },
    findings: overrides.valid
      ? []
      : [{ severity: "error", code: "testcase.output_missing", message: "missing output", file: "1.in" }],
  };
}

function requestedUrls(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls.map(([url]) => String(url));
}
