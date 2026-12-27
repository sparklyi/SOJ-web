import type { MessageCatalog } from "../types";

export const manageMessages = {
  "nav.workbench": { en: "Workbench", "zh-CN": "工作台" },

  "manage.title": { en: "Workbench", "zh-CN": "工作台" },
  "manage.description": {
    en: "Write problems, review submissions from authors, and track rejudging.",
    "zh-CN": "维护题库，审核新题，跟踪重测进度。",
  },

  "manage.card.authoring.label": { en: "Authoring", "zh-CN": "出题" },
  "manage.card.review.label": { en: "Review", "zh-CN": "审核" },
  "manage.card.rejudge.label": { en: "Rejudge", "zh-CN": "重测" },
  "manage.contests.edit": { en: "Edit contest", "zh-CN": "编辑比赛" },
  "manage.contests.invalidProblemId": { en: "Enter a valid numeric problem ID.", "zh-CN": "请输入有效的数字题目 ID。" },
} satisfies MessageCatalog;
