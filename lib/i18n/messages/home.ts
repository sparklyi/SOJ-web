import type { MessageCatalog } from "../types";

export const homeMessages = {
  "home.plinth.category": { en: "Online Judge", "zh-CN": "在线评测平台" },
  "home.plinth.lead": {
    en: "Practice algorithms, test your code and compete in programming contests.",
    "zh-CN": "练习算法，在线调试代码，参加编程竞赛。",
  },
  "home.playground": { en: "Open playground", "zh-CN": "打开练习场" },
  "home.localTime": { en: "Local time", "zh-CN": "本地时间" },
  "home.switchUTC": { en: "Show UTC", "zh-CN": "显示世界协调时（UTC）" },
  "home.switchLocal": { en: "Show local time", "zh-CN": "显示本地时间" },
  "home.facts.problems": { en: "Problems", "zh-CN": "题目总数" },
  "home.facts.submissions": { en: "Submissions", "zh-CN": "累计提交" },
  "home.facts.languages": { en: "Languages", "zh-CN": "支持语言" },
  "home.join": { en: "Join us", "zh-CN": "加入我们" },
  "home.join.display": { en: "JOIN US", "zh-CN": "加入我们" },
  "home.join.haveAccount": { en: "Already have an account?", "zh-CN": "已有账号？" },
  "home.join.noAccount": { en: "No account yet?", "zh-CN": "还没有账号？" },
  "home.join.register": { en: "Register", "zh-CN": "注册" },
  "home.join.login": { en: "Login", "zh-CN": "登录" },
} satisfies MessageCatalog;
