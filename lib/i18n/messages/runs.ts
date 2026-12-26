/**
 * self-run 的运行期文案。题目页与练习场共用（见 `features/runs`）。
 *
 * 这里只放「运行」这件事本身新增的词条。verdict 名称（`status.*`）、
 * 语言目录、编辑器、stdin 等词条已经在 `problems.*` 里，且被共享组件
 * （`components/soj/code-workspace.tsx`）使用，不在这里重复一份。
 */
export const runMessages = {
  "runs.expired": { en: "This result has expired. Run your code again.", "zh-CN": "自测结果已过期，请重新运行代码。" },
  "runs.finished": { en: "Finished", "zh-CN": "运行完成" },
  "runs.stillRunningElapsed": { en: "still running ({elapsed})", "zh-CN": "仍在运行（已 {elapsed}）" },
  "runs.stillRunningHint": {
    en: "Still running on the judge. Check again.",
    "zh-CN": "仍在判题端执行，可以再查一次。",
  },
  "runs.continuePolling": { en: "Check again", "zh-CN": "继续查询" },
  "runs.languageDisabled": {
    en: "The selected language is disabled. Pick another language and run again.",
    "zh-CN": "所选语言已停用，请重新选择语言后再运行。",
  },
} as const;
