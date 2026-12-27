import type { MessageCatalog } from "../types";

export const manageMessages = {
  "nav.workbench": { en: "Workbench", "zh-CN": "工作台" },

  "manage.title": { en: "Workbench", "zh-CN": "工作台" },
  "manage.description": {
    en: "Write problems, review submissions from authors, and track rejudging.",
    "zh-CN": "维护题库，审核新题，跟踪重测进度。",
  },

  "manage.card.authoring.label": { en: "Authoring", "zh-CN": "出题" },
  "manage.card.authoring.description": {
    en: "Create problems, keep statements and test data up to date, and submit them for review.",
    "zh-CN": "创建题目，维护题面与测试数据，并提交审核。",
  },
  "manage.card.review.label": { en: "Review", "zh-CN": "审核" },
  "manage.card.review.description": {
    en: "Approve problems in the review queue or send them back to the author with a reason.",
    "zh-CN": "审核待发布的题目，或给作者留下修改建议。",
  },
  "manage.card.rejudge.label": { en: "Rejudge", "zh-CN": "重测" },
  "manage.card.rejudge.description": {
    en: "Re-run submissions for a problem and follow the batch progress.",
    "zh-CN": "重新评测指定题目的提交，查看批次进度。",
  },
  "manage.contests.createDescription": {
    en: "Create a contest, then edit it or archive it from its contest page.",
    "zh-CN": "创建比赛后，可在该场比赛的详情页编辑或归档。",
  },
  "manage.contests.edit": { en: "Edit contest", "zh-CN": "编辑比赛" },
  "manage.contests.invalidProblemId": { en: "Enter a valid numeric problem ID.", "zh-CN": "请输入有效的数字题目 ID。" },
} satisfies MessageCatalog;
