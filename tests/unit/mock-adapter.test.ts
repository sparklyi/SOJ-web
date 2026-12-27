import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockAdapter } from "@/lib/api/mock-adapter";
import { mockAdminUser, mockAuthorUser, mockUser } from "@/lib/mock/fixtures";
import { getApiMode } from "@/lib/api/mode";

describe("api mode", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults to mock mode for local review", () => {
    expect(getApiMode({})).toBe("mock");
  });

  it("reads the public mode from the client build environment", () => {
    vi.stubEnv("NEXT_PUBLIC_SOJ_API_MODE", "http");
    expect(getApiMode()).toBe("http");
  });

  it("defaults to HTTP mode for production when no mode is configured", () => {
    expect(getApiMode({ NODE_ENV: "production" })).toBe("http");
  });

  it("returns fixture problems in mock mode", async () => {
    const client = createMockAdapter({ currentUser: mockUser });
    const problems = await client.problems.list();
    expect(problems.items.length).toBeGreaterThanOrEqual(8);
  });

  it("scopes a judge's account history without widening a participant's access", async () => {
    const judge = createMockAdapter({ currentUser: { ...mockAdminUser, id: 88 } });
    const participant = createMockAdapter({ currentUser: mockUser });
    const own = await participant.submissions.list();
    expect(own.total).toBeGreaterThan(0);
    await expect(judge.submissions.list({ userId: 88 })).resolves.toMatchObject({ total: 0 });
    await expect(judge.submissions.list({ userId: mockUser.id })).resolves.toEqual(own);
    await expect(participant.submissions.list({ userId: 88 })).resolves.toEqual(own);
  });

  it("includes contests in mock mode", async () => {
    const client = createMockAdapter({ currentUser: mockUser });
    const contests = await client.contests.list();
    expect(contests.items.length).toBeGreaterThanOrEqual(2);
  });

  it("returns a finished run for a playground run with no problem", async () => {
    const client = createMockAdapter({ currentUser: mockUser });
    const run = await client.runs.create({ languageId: 60, sourceCode: "package main", stdin: "7\n" });

    // 夹具必须回终态：回 queued 的话练习场在 mock 模式下会一路轮询到截止，
    // 评审看到的是一个永远转圈的页面。
    expect(run.status).toBe("accepted");
    expect(run.problemId).toBeUndefined();
    expect(run.stdout).toContain("7");
  });

  it("raises typed not found errors", async () => {
    const client = createMockAdapter({ currentUser: mockUser });
    await expect(client.problems.get(404)).rejects.toMatchObject({ code: "not_found", status: 404 });
  });

  it("denies problem authoring to a user without the authoring capability", async () => {
    await expect(createMockAdapter({ currentUser: mockUser }).problems.listMine()).rejects.toMatchObject({
      code: "problem.forbidden",
      status: 403,
    });
    await expect(createMockAdapter({ currentUser: mockAuthorUser }).problems.listMine()).resolves.toMatchObject({ total: expect.any(Number) });
  });
});

describe("admin console adapter", () => {
  it("refreshes a renamed seeded account without replacing custom login identities", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const originalBio = (await admin.admin.listUsers()).items.find((user) => user.id === mockAdminUser.id)!.bio;
    try {
      await admin.admin.updateUser(mockAdminUser.id, { username: "renamed-admin", bio: "New biography" });
      expect((await admin.admin.updateUser(mockAdminUser.id, { bio: null })).bio).toBe("New biography");
      expect((await admin.admin.updateUser(mockAdminUser.id, { bio: "" })).bio).toBe("");
      expect((await createMockAdapter({ currentUser: mockAdminUser }).auth.me())?.handle).toBe("renamed-admin");
      const customUser = { ...mockAdminUser, handle: "custom-login", displayName: "Custom Login" };
      expect(await createMockAdapter({ currentUser: customUser }).auth.me()).toEqual(customUser);
    } finally {
      await admin.admin.updateUser(mockAdminUser.id, { username: mockAdminUser.handle, bio: originalBio });
    }
  });

  it("gates language administration behind system.manage and audits the toggle", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const listed = await admin.admin.languages.list();
    expect(listed.items.length).toBeGreaterThan(0);

    const target = listed.items.find((language) => language.enabled);
    expect(target).toBeDefined();
    const updated = await admin.admin.languages.update(target!.id, { enabled: false });
    expect(updated.enabled).toBe(false);
    await expect(createMockAdapter({ currentUser: mockUser }).admin.languages.update(target!.id, { enabled: true })).rejects.toMatchObject({
      status: 403,
    });

    const events = await admin.admin.audit.list({ objectType: "language", objectId: target!.id });
    expect(events.items.some((event) => event.action === "language.disabled")).toBe(true);
  });

  it("archives and restores problems for problem.manage_all", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const listed = await admin.admin.problems.list();
    const target = listed.items.find((problem) => !problem.deletedAt);
    expect(target).toBeDefined();

    await admin.admin.problems.archive(target!.id);
    const archived = await admin.admin.problems.list();
    expect(archived.items.find((problem) => problem.id === target!.id)).toMatchObject({ publicationStatus: target!.publicationStatus, deletedAt: expect.any(String) });
    const restored = await admin.admin.problems.restore(target!.id);
    expect(restored.publicationStatus).toBe(target!.publicationStatus);
    expect(restored.deletedAt).toBeUndefined();

    await expect(createMockAdapter({ currentUser: mockAuthorUser }).admin.problems.archive(target!.id)).rejects.toMatchObject({ status: 403 });
  });

  it("creates and archives contests for contest.manage_all", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const created = await admin.admin.contests.create({
      title: "Adapter Round",
      visibility: "public",
      status: "draft",
      startAt: new Date("2030-01-01T10:00:00Z").toISOString(),
      endAt: new Date("2030-01-01T12:00:00Z").toISOString(),
      freezeAt: new Date("2030-01-01T11:00:00Z").toISOString(),
    });
    expect(created.id).toBeGreaterThan(0);

    await admin.admin.contests.archive(created.id);
    const archived = await admin.admin.contests.list();
    expect(archived.items.some((contest) => contest.id === created.id)).toBe(false);
  });

  it("filters audit events by object", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const events = await admin.admin.audit.list({ objectType: "problem", objectId: 5 });
    expect(events.items.length).toBeGreaterThan(0);
    expect(events.items.every((event) => event.objectType === "problem" && event.objectId === 5)).toBe(true);
  });

  it("paginates admin lists and reports the unpaged total", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const first = await admin.admin.problems.list({ page: 1, pageSize: 2 });
    const second = await admin.admin.problems.list({ page: 2, pageSize: 2 });

    expect(first.items).toHaveLength(2);
    expect(first.total).toBeGreaterThan(2);
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
  });
});

describe("role permission matrix adapter", () => {
  it("serves the full directory and one column per role", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const matrix = await admin.admin.rolePermissions();

    expect(matrix.permissions).toHaveLength(19);
    expect(matrix.permissions.find((entry) => entry.code === "role.permission.manage")).toMatchObject({
      scope: "global",
      delegable: false,
      consumer: "user.RolePermissionService.Matrix/Replace",
    });
    expect(matrix.roles).toHaveLength(9);
    for (const role of matrix.roles) {
      if (role.locked) {
        expect(role.permissions).toHaveLength(16);
        expect(role.permissions).not.toContain("contest.read");
      }
    }
    expect(matrix.roles.find((role) => role.code === "admin")).toMatchObject({ scope: "global", locked: true });
    expect(matrix.roles.find((role) => role.code === "contest_judge")).toMatchObject({ scope: "contest", locked: false });
  });

  it("denies a session without role.permission.manage", async () => {
    const client = createMockAdapter({ currentUser: mockUser });
    await expect(client.admin.rolePermissions()).rejects.toMatchObject({ code: "auth.forbidden", status: 403 });
    await expect(client.admin.updateRolePermissions("author", { permissions: [], reason: "x" })).rejects.toMatchObject({
      code: "auth.forbidden",
      status: 403,
    });
  });

  it("replaces one role's permission set and audits the change", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const updated = await admin.admin.updateRolePermissions("reviewer", {
      permissions: ["problem.review", "problem.publish", "problem.manage_all"],
      reason: "cover the review queue end to end",
    });

    expect(updated).toMatchObject({ code: "reviewer", scope: "global", locked: false });
    expect(updated.permissions).toEqual(expect.arrayContaining(["problem.review", "problem.publish", "problem.manage_all"]));

    const events = await admin.admin.audit.list({ action: "role.permissions.updated" });
    const event = events.items.find((item) => item.metadata?.role === "reviewer");
    expect(event).toBeDefined();
    expect(event?.objectType).toBe("role");
    expect(event?.reason).toBe("cover the review queue end to end");
    expect(event?.objectId).toBe(updated.id);
    expect(event?.metadata).toEqual({ role: "reviewer", added: ["problem.manage_all"], removed: [] });
  });

  it("allows an empty set so a role can be cleared", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const updated = await admin.admin.updateRolePermissions("user", { permissions: [], reason: "reset the default role" });
    expect(updated.permissions).toEqual([]);
  });

  it("rejects edits that break the directory contract", async () => {
    const admin = createMockAdapter({ currentUser: mockAdminUser });

    await expect(admin.admin.updateRolePermissions("admin", { permissions: [], reason: "locked" })).rejects.toMatchObject({
      code: "role.locked",
      status: 409,
    });
    await expect(
      admin.admin.updateRolePermissions("user", { permissions: ["system.manage"], reason: "too much" }),
    ).rejects.toMatchObject({ code: "role.permission_not_delegable", status: 400 });
    await expect(
      admin.admin.updateRolePermissions("user", { permissions: ["contest.read"], reason: "wrong scope" }),
    ).rejects.toMatchObject({ code: "role.permission_scope_mismatch", status: 400 });
    await expect(
      admin.admin.updateRolePermissions("user", { permissions: ["problem.create"], reason: "   " }),
    ).rejects.toMatchObject({ code: "role.permission_reason_required", status: 400 });
    await expect(
      admin.admin.updateRolePermissions("user", { permissions: ["problem.create", "nope" as never], reason: "unknown" }),
    ).rejects.toMatchObject({ code: "role.permission_invalid", status: 400 });
  });
});

describe("current project mock contracts", () => {
  it("shares tag identities, enforces the current review state and keeps validation ephemeral", async () => {
    const author = createMockAdapter({ currentUser: mockAuthorUser });
    const viewer = createMockAdapter();
    const admin = createMockAdapter({ currentUser: mockAdminUser });
    const input = { title: "Tag test", visibility: "public" as const, tags: ["中文", " C++ ", "C#"] };
    const problem = await author.problems.create(input);
    const another = await author.problems.create({ title: "B", tags: ["c++"] });
    expect(another.tags[0]).toEqual(problem.tags[1]);
    expect(problem.tags.map((tag) => tag.name)).toEqual(["中文", "C++", "C#"]);
    await expect(author.problems.create({ title: "Bad tags", tags: ["a", " A "] })).rejects.toMatchObject({ code: "tag.duplicate" });
    const check = await author.problems.runCheck(problem.id);
    expect(check.summary.valid).toBe(false);
    expect(check.testcaseSetId).toBeUndefined();
    const content = "## Sum\n\nReturn the sum.";
    await author.problems.saveStatement(problem.id, { content, samples: [{ input: "1 2", output: "3" }] });
    await author.problems.uploadTestcases(problem.id, { archive: new File(["fixture"], "tests.zip") });
    const previous = await author.problems.getAuthoringState(problem.id);
    expect(previous.publishable).toBe(true);
    expect(previous.flow.steps.map((step) => step.key)).toEqual(["create", "statement", "testcase", "review"]);
    await expect(author.problems.runCheck(problem.id)).resolves.toMatchObject({ summary: { valid: true } });
    expect(await author.problems.getAuthoringState(problem.id)).toEqual(previous);
    await author.problems.submitReview(problem.id);
    await expect(viewer.problems.get(problem.id)).rejects.toMatchObject({ status: 404 });
    const reviewer = createMockAdapter({ currentUser: { ...mockUser, id: 88, permissions: ["problem.review"] } });
    await expect(reviewer.problems.get(problem.id)).resolves.toMatchObject({ content });
    await expect(reviewer.problems.runCheck(problem.id)).rejects.toMatchObject({ status: 403 });
    await admin.problems.decideReview(problem.id, { decision: "approve" });
    expect((await viewer.problems.list({ tagId: problem.tags[1].id })).items.map((item) => item.id)).toEqual([problem.id]);
    const updated = await author.problems.update(problem.id, { title: "Updated" });
    expect(updated.publicationStatus).toBe("published");
    await admin.admin.problems.archive(problem.id);
    await expect(viewer.problems.get(problem.id)).rejects.toMatchObject({ status: 404 });
    await admin.admin.problems.restore(problem.id);
    await expect(viewer.problems.get(problem.id)).resolves.toMatchObject({ title: "Updated", content });
    await author.problems.saveStatement(problem.id, { content: "New", samples: [] });
    await expect(viewer.problems.get(problem.id)).rejects.toMatchObject({ status: 404 });
  });

  it("expires a self-run without extending its lifetime on read and guards ownership", async () => {
    vi.useFakeTimers();
    try {
      const client = createMockAdapter({ currentUser: mockUser });
      const run = await client.runs.create({ languageId: 60, sourceCode: "package main" });
      const other = createMockAdapter({ currentUser: { ...mockUser, id: 77 } });
      await expect(other.runs.get(run.id)).rejects.toMatchObject({ status: 403 });
      await expect(createMockAdapter({ currentUser: mockAdminUser }).runs.get(run.id)).resolves.toEqual(run);
      vi.advanceTimersByTime(599_999);
      await expect(client.runs.get(run.id)).resolves.toEqual(run);
      vi.advanceTimersByTime(1);
      await expect(client.runs.get(run.id)).rejects.toMatchObject({ status: 404 });
      await expect(client.runs.create({ languageId: 60, sourceCode: "中".repeat(350_000) })).rejects.toMatchObject({ code: "run.source_too_large" });
      await expect(createMockAdapter().runs.create({ languageId: 60, sourceCode: "x" })).rejects.toMatchObject({ status: 401 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("applies contest-only admission to both participants and authorized staff", async () => {
    const author = createMockAdapter({ currentUser: mockAuthorUser });
    const participant = createMockAdapter({ currentUser: mockUser });
    const judge = createMockAdapter({ currentUser: { ...mockUser, id: 33 } });
    const stranger = createMockAdapter({ currentUser: { ...mockUser, id: 78 } });
    await author.problems.update(1, { visibility: "contest_only" });
    try {
      await expect(judge.problems.get(1)).rejects.toMatchObject({ status: 404 });
      await expect(participant.problems.get(1, 1)).resolves.toMatchObject({ id: 1 });
      await expect(judge.problems.get(1, 1)).resolves.toMatchObject({ id: 1 });
      await expect(stranger.problems.get(1, 1)).rejects.toMatchObject({ code: "contest.registration_required" });
      await expect(participant.problems.get(4, 1)).rejects.toMatchObject({ status: 404 });
      await expect(participant.problems.get(1, 4)).rejects.toMatchObject({ code: "contest.ended" });
      await expect(judge.submissions.get(5)).rejects.toMatchObject({ status: 403 });
      await expect(judge.submissions.source(5)).resolves.toMatchObject({ sourceCode: expect.any(String) });
      await expect(judge.submissions.source(9)).rejects.toMatchObject({ status: 403 });
      await expect(stranger.submissions.source(5)).rejects.toMatchObject({ status: 403 });
    } finally {
      await author.problems.update(1, { visibility: "public" });
    }
  });

  it("uses the same private round for owner edits, scoped administration, signup and cancellation", async () => {
    const owner = createMockAdapter({ currentUser: { ...mockUser, id: 61, permissions: ["contest.create"] } });
    const otherCreator = createMockAdapter({ currentUser: { ...mockUser, id: 62, permissions: ["contest.create"] } });
    const manager = createMockAdapter({ currentUser: { ...mockUser, id: 21 } });
    const entrant = createMockAdapter({ currentUser: mockUser });
    const inviteCode = crypto.randomUUID();
    const future = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    const created = await owner.admin.contests.create({ title: "Private", inviteCode, visibility: "private", status: "published",
      startAt: future(30), freezeAt: future(55), endAt: future(60), problems: [{ problemId: 1, label: "P10" }] });
    const { id } = created;
    await expect(owner.admin.contests.list()).rejects.toMatchObject({ status: 403 });
    expect((await entrant.contests.list()).items.some((item) => item.id === id)).toBe(false);
    await expect(entrant.contests.get(id)).rejects.toMatchObject({ status: 403 });
    await expect(otherCreator.admin.contests.update(id, { title: "Wrong" })).rejects.toMatchObject({ status: 403 });
    await owner.contests.grantRole(id, { userId: 21, role: "contest_manager", reason: "Support" });
    await manager.admin.contests.update(id, { title: "Updated round" });
    await expect(entrant.contests.register(id, { displayName: "Test", inviteCode: "wrong" })).rejects.toMatchObject({ status: 403 });
    const signup = await entrant.contests.register(id, { displayName: " Test ", inviteCode });
    expect(Object.keys(signup).sort()).toEqual(["contestId", "displayName", "registeredAt", "userId"]);
    await expect(entrant.contests.get(id)).resolves.toMatchObject({ registered: true, title: "Updated round", problems: [] });
    await expect(manager.contests.get(id)).resolves.toMatchObject({ problems: [{ displayOrder: 1, label: "P10" }] });
    await expect(entrant.contests.scoreboard(id)).resolves.toMatchObject({ problems: [], rows: [] });
    await entrant.contests.cancelRegistration(id);
    await expect(entrant.contests.get(id)).rejects.toMatchObject({ status: 403 });
    await manager.admin.contests.archive(id);
    await expect(owner.contests.get(id)).rejects.toMatchObject({ status: 404 });
  });

  it("exposes only grantable global role options with role.grant", async () => {
    const manager = createMockAdapter({ currentUser: { ...mockUser, permissions: ["user.manage"] } });
    const grantor = createMockAdapter({ currentUser: { ...mockUser, permissions: ["user.manage", "role.grant"] } });
    expect((await manager.admin.listUsers()).availableRoles).toEqual([]);
    const { availableRoles } = await grantor.admin.listUsers();
    expect(availableRoles.map((role) => role.code)).toEqual(["admin", "author", "operator", "reviewer", "root", "user"]);
    await expect(grantor.admin.rolePermissions()).rejects.toMatchObject({ status: 403 });
  });
});
