import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const templateArchive = join(process.cwd(), "public", "examples", "testcases.zip");
const backendDir = process.env.SOJ_BACKEND_DIR ?? join(process.cwd(), "..", "SOJ");
const composeFile = join(backendDir, "deploy", "docker-compose.yaml");

test("real backend parses the template archive and supports stateless validation before review", async ({ page }) => {
  const run = Date.now();
  const broken = brokenArchive();

  try {
    await page.goto("/auth/register");
    await page.getByLabel("Email").fill(`http-author-${run}@example.com`);
    await page.getByLabel("Username").fill(`http-author-${run}`);
    await page.getByLabel("Password").fill(crypto.randomUUID());
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/me$/);

    // Grant the isolated test account a database-backed global author role.
    grantAuthorRole(`http-author-${run}@example.com`);

    await page.goto("/manage/problems");
    await page.getByRole("link", { name: "New problem" }).click();
    await expect(page).toHaveURL(/\/manage\/problems\/new$/);
    await page.getByLabel("Title").fill("HTTP Author Flow");
    await page.getByRole("button", { name: "Custom settings" }).click();
    await page.getByLabel("Tags", { exact: true }).fill("中文, C++, C#");
    await page.getByRole("button", { name: "Create and continue" }).click();
    await expect(page).toHaveURL(/\/manage\/problems\/\d+\?step=statement$/);
    const problemId = Number(new URL(page.url()).pathname.split("/").at(-1));

    const content = "Return the sum of two integers.\n\n## Input\nTwo integers.\n\n## Output\nTheir sum.";
    await page.getByLabel("Statement (Markdown)", { exact: true }).fill(content);
    await page.getByLabel("Sample 1 input").fill("1 1");
    await page.getByLabel("Sample 1 output").fill("2");
    await page.getByRole("button", { name: "Save statement" }).click();
    await expect(page.getByText("Statement saved.")).toBeVisible();

    // 题面已就绪、还没有测试集：flow 落在 testcase，blocker 点名该步。
    const afterStatement = await fetchAuthoringState(page, problemId);
    expect(afterStatement.statement).toMatchObject({ content, samples: [{ input: "1 1", output: "2" }] });
    expect(afterStatement.problem.tags.map((tag) => tag.name).sort()).toEqual(["C#", "C++", "中文"]);
    expect(new Set(afterStatement.problem.tags.map((tag) => tag.id)).size).toBe(3);
    expect(afterStatement.flow.steps.map((step) => step.key)).toEqual(["create", "statement", "testcase", "review"]);
    expect(afterStatement.publishable).toBe(false);
    expect(afterStatement.blockers.map((blocker) => [blocker.code, blocker.step])).toContainEqual(["problem.testcase_required", "testcase"]);
    expect(afterStatement.flow.current_step).toBe("testcase");

    await page.getByRole("button", { name: "Test data" }).click();
    // 用例数由后端解析，界面上没有数量输入。
    await expect(page.getByLabel("Case count")).toHaveCount(0);

    await page.getByLabel("Archive", { exact: true }).setInputFiles(broken.path);
    await page.getByRole("button", { name: "Upload archive" }).click();
    await expect(page.getByText("3.in has no matching output.")).toBeVisible();

    expect(existsSync(templateArchive)).toBe(true);
    await page.getByLabel("Archive", { exact: true }).setInputFiles(templateArchive);
    await page.getByRole("button", { name: "Upload archive" }).click();
    await expect(page.getByText("Testcase archive uploaded.")).toBeVisible();
    await expect(page.getByText("Parsed 2 cases.")).toBeVisible();

    const beforeCheck = await fetchAuthoringState(page, problemId);
    expect(beforeCheck.publishable).toBe(true);
    expect(beforeCheck.blockers).toEqual([]);
    expect(beforeCheck.flow.current_step).toBe("review");
    expect(beforeCheck.testcase_set).toMatchObject({ case_count: 2, is_current: true });
    expect(beforeCheck.testcase_set.uploaded_by_user_id).toBeGreaterThan(0);
    const response = page.waitForResponse((res) => res.url().endsWith(`/problems/${problemId}/checks`));
    await page.getByRole("button", { name: "Run validation" }).click();
    expect((await response).status()).toBe(200);
    const { data: check } = await (await response).json();
    expect(check).toMatchObject({ problem_id: problemId, testcase_set_id: beforeCheck.testcase_set.id, summary: { valid: true, case_count: 2 } });
    expect(Object.keys(check).sort()).toEqual(["findings", "problem_id", "summary", "testcase_set_id"]);
    await expect(page.getByText("Validation passed.")).toBeVisible();
    const afterCheck = await fetchAuthoringState(page, problemId);
    expect(afterCheck).toEqual(beforeCheck);
    await page.reload();
    await expect(page.getByRole("button", { name: "Run validation" })).toBeVisible();
    await expect(page.getByText("Validation passed.")).toHaveCount(0);

    await page.getByRole("button", { name: "Review" }).click();
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByText("Problem submitted for review.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Review in progress" })).toBeDisabled();
  } finally {
    rmSync(broken.dir, { recursive: true, force: true });
  }
});

type AuthoringProbe = {
  problem: { tags: Array<{ id: number; name: string }> };
  statement: { content: string; samples: Array<{ input: string; output: string }> };
  testcase_set: { id: number; uploaded_by_user_id: number };
  flow: { current_step: string; remaining: number; steps: Array<{ key: string }> };
  publishable: boolean;
  blockers: Array<{ code: string; step: string }>;
};

/** 直读 authoring state，核对后端算出的 flow/blockers 契约（前端 stepper 与门禁的依据）。 */
async function fetchAuthoringState(page: import("@playwright/test").Page, problemId: number): Promise<AuthoringProbe> {
  const envelope = await page.evaluate(async (id) => {
    const session = JSON.parse(window.localStorage.getItem("soj.session") ?? "null") as { accessToken: string };
    const response = await fetch(`/soj-api/api/v1/problems/${id}/authoring`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    return (await response.json()) as { data: unknown };
  }, problemId);
  return envelope.data as AuthoringProbe;
}

/** 给刚注册的账号授 author，使之后的建题/上传/校验请求满足后端 RBAC。 */
function grantAuthorRole(email: string) {
  execFileSync(
    "docker",
    [
      "compose",
      "-f",
      composeFile,
      "exec",
      "-T",
      "postgres",
      "sh",
      "-c",
      'exec psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -v author_email="$1"',
      "sh",
      email,
    ],
    {
      input: `INSERT INTO role_assignments (user_id, role_id)
        SELECT u.id, r.id FROM users u CROSS JOIN roles r
        WHERE u.email = :'author_email' AND r.code = 'author' AND r.scope = 1
        ON CONFLICT DO NOTHING;`,
    },
  );
}

/** 只含 `3.in`、缺 `3.ans` 的坏包：后端应在 details.findings 里点名这个文件。 */
function brokenArchive() {
  const dir = mkdtempSync(join(tmpdir(), "soj-http-authoring-"));
  writeFileSync(join(dir, "3.in"), "1 2\n");
  execFileSync("zip", ["-q", "broken.zip", "3.in"], { cwd: dir });
  return { dir, path: join(dir, "broken.zip") };
}
