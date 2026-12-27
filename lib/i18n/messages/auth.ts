import type { MessageCatalog } from "../types";

export const authMessages = {
  "auth.expired.title": { en: "Your login has expired", "zh-CN": "登录已过期" },
  "auth.expired.resume": { en: "Sign in with the same account to continue editing here. Retry any interrupted action after signing in.", "zh-CN": "请用原账号重新登录，在当前页继续编辑。登录后请重试刚才中断的操作。" },
  "auth.expired.wrongAccount": { en: "Use the original account to resume this page.", "zh-CN": "请使用原账号恢复此页面。" },
  "auth.expired.leave": { en: "Discard edits and sign out", "zh-CN": "放弃编辑并退出" },
  "auth.login.eyebrow": { en: "Account access", "zh-CN": "账户访问" },
  "auth.login.title": { en: "Login", "zh-CN": "登录" },
  "auth.login.description": {
    en: "Continue practicing and review your submissions.",
    "zh-CN": "登录 Sundial，继续练习或查看提交记录。",
  },
  "auth.login.meta": { en: "Session", "zh-CN": "会话" },

  "auth.register.eyebrow": { en: "Create account", "zh-CN": "创建账户" },
  "auth.register.title": { en: "Register", "zh-CN": "注册" },
  "auth.register.description": {
    en: "Create an account to submit solutions and enter contests.",
    "zh-CN": "创建 Sundial 账户，提交解答、参加比赛。",
  },
  "auth.register.meta": { en: "Onboarding", "zh-CN": "入门" },

  "auth.form.loginTitle": { en: "Login", "zh-CN": "登录" },
  "auth.form.registerTitle": { en: "Create account", "zh-CN": "创建账户" },
  "auth.form.loginDescription": {
    en: "Use your Sundial account to continue.",
    "zh-CN": "使用 Sundial 账户继续。",
  },
  "auth.form.registerDescription": {
    en: "Submit your solutions and participate in contests.",
    "zh-CN": "注册后即可提交解答、参加比赛。",
  },
  "auth.form.email": { en: "Email", "zh-CN": "邮箱" },
  "auth.form.username": { en: "Username", "zh-CN": "用户名" },
  "auth.form.reveal": { en: "Show characters", "zh-CN": "显示密码" },
  "auth.form.hide": { en: "Hide characters", "zh-CN": "隐藏密码" },
  "auth.form.passwordHint": { en: "At least 8 characters", "zh-CN": "至少 8 个字符" },
  "auth.form.registered": { en: "Account created", "zh-CN": "注册成功" },
  "auth.form.signedIn": { en: "Signed in", "zh-CN": "登录成功" },
  "auth.form.password": { en: "Password", "zh-CN": "密码" },
  "auth.form.createAccount": { en: "Create account", "zh-CN": "创建账户" },
  "auth.form.login": { en: "Login", "zh-CN": "登录" },
  /**
   * 登录与注册的互相切换。
   *
   * 它必须是**表单页脚**的一行字，而不是旁边另一张卡片里的一个链接：
   * 切换说的是「我点错了，换一个表单」，它属于表单本身。
   * 之前登录页把「创建账户」放在右侧一张解释性卡片的末尾，
   * 注册页把「返回登录」放在同一位置——入口跑出了它该在的地方。
   */
  "auth.form.loginFooter": { en: "No account yet?", "zh-CN": "还没有账户？" },
  "auth.form.registerFooter": { en: "Already have an account?", "zh-CN": "已经有账户？" },
  "auth.validation.emailRequired": { en: "Email is required.", "zh-CN": "请输入邮箱。" },
  "auth.validation.emailInvalid": {
    en: "Enter a valid email address.",
    "zh-CN": "请输入有效的邮箱地址。",
  },
  "auth.validation.usernameRequired": { en: "Username is required.", "zh-CN": "请输入用户名。" },
  "auth.validation.passwordRequired": { en: "Password is required.", "zh-CN": "请输入密码。" },
  "auth.validation.passwordMax": { en: "Use at most 72 bytes for your password.", "zh-CN": "密码的 UTF-8 长度不能超过 72 字节。" },
  "auth.validation.passwordMin": {
    en: "Password must be at least 8 characters.",
    "zh-CN": "密码至少需要 8 个字符。",
  },
  "auth.error.storage": {
    en: "Allow site storage in your browser and make sure there is space to save this login.",
    "zh-CN": "无法保存登录状态。请允许此网站存储数据，并检查浏览器是否有可用空间。",
  },
  "auth.error.registeredWithoutSession": {
    en: "Account created. Allow site storage and sign in with your new account.",
    "zh-CN": "账号已创建。请允许此网站存储数据，再使用新账号登录。",
  },
  "auth.error.authenticationFailed": { en: "Authentication failed.", "zh-CN": "认证失败。" },

  "auth.me.eyebrow": { en: "Account", "zh-CN": "账户" },
  "auth.me.title": { en: "Me", "zh-CN": "我的账户" },
  "auth.me.description": {
    en: "Account state, problem progress, and recent Sundial activity.",
    "zh-CN": "账户状态、题目进度与最近的 Sundial 活动。",
  },
  "auth.me.guest": { en: "Guest", "zh-CN": "访客" },
  "auth.me.guestRole": { en: "guest", "zh-CN": "guest" },
  "auth.me.loading": { en: "Loading", "zh-CN": "加载中" },
  "auth.me.currentUser": { en: "Current user", "zh-CN": "当前用户" },
  "auth.me.signedIn": { en: "Signed in", "zh-CN": "已登录" },
  "auth.me.locked": { en: "Locked", "zh-CN": "锁定" },
  "auth.me.role": { en: "Role", "zh-CN": "角色" },
  "auth.me.progress": { en: "Progress", "zh-CN": "练习进度" },
  "auth.me.progressScope": { en: "Your latest {count} of {total} submissions, including contests.", "zh-CN": "共 {total} 次提交，统计最近 {count} 次，含比赛。" },
  "auth.me.allActivity": { en: "All your submissions, including contests.", "zh-CN": "统计你的全部提交，含比赛。" },
  "auth.me.submissions": { en: "Submissions", "zh-CN": "提交次数" },
  "auth.me.accepted": { en: "Accepted", "zh-CN": "通过" },
  "auth.me.failed": { en: "Not accepted", "zh-CN": "未通过" },
  "auth.me.pending": { en: "In progress", "zh-CN": "评测中" },
  "auth.me.other": { en: "Other", "zh-CN": "其他" },
  "auth.me.totalAttempted": { en: "Problems tried", "zh-CN": "已尝试题目" },
  "auth.me.totalSolved": { en: "Problems solved", "zh-CN": "已通过题目" },
  "auth.me.latest": { en: "Recent submissions", "zh-CN": "最近提交" },
  "auth.me.more": { en: "Show more", "zh-CN": "显示更多" },
  "auth.me.reset": { en: "Show all verdicts", "zh-CN": "全部判定" },
  "auth.me.progressSummary": { en: "Problem progress", "zh-CN": "题目进度" },
  "auth.me.openProblemSet": { en: "Browse problems", "zh-CN": "查看题目集" },
  "auth.me.progressEmptyTitle": { en: "No practice records yet", "zh-CN": "还没有练习记录" },
  "auth.me.progressEmptyDescription": {
    en: "Submit a solution to see your latest results here.",
    "zh-CN": "提交解答后，可以在这里查看最近的评测结果。",
  },
  "auth.me.progressFailed": { en: "Could not load your progress.", "zh-CN": "无法加载练习进度。" },

  "auth.settings.eyebrow": { en: "Preferences", "zh-CN": "偏好" },
  "auth.settings.title": { en: "Settings", "zh-CN": "设置" },
  "auth.settings.description": {
    en: "Account preferences and local workspace defaults.",
    "zh-CN": "账户偏好与本地工作区默认项。",
  },
  "auth.settings.guest": { en: "Guest", "zh-CN": "访客" },
  "auth.settings.workspace": { en: "Workspace", "zh-CN": "工作区" },
  "auth.settings.loading": { en: "Loading", "zh-CN": "加载中" },
  "auth.settings.synced": { en: "Synced", "zh-CN": "已同步" },
  "auth.settings.signedIn": { en: "Signed in", "zh-CN": "已登录" },
  "auth.settings.locked": { en: "Locked", "zh-CN": "锁定" },
  "auth.settings.profile": { en: "Profile", "zh-CN": "资料" },
  "auth.settings.handle": { en: "Handle", "zh-CN": "用户名" },
  "auth.settings.displayName": { en: "Display name", "zh-CN": "显示名称" },
  "auth.settings.readOnly": {
    en: "Read from your account. Editing arrives with the profile pass.",
    "zh-CN": "来自账户信息，编辑能力随账户设置一并开放。",
  },
  "auth.settings.preferences": { en: "Preferences", "zh-CN": "偏好设置" },
  "auth.settings.appearance": { en: "Appearance", "zh-CN": "外观" },
  "auth.settings.preferenceScope": { en: "Your theme applies to all pages in this browser.", "zh-CN": "主题选择保存在当前浏览器，对全站生效。" },
  "auth.settings.light": { en: "Light", "zh-CN": "浅色" },
  "auth.settings.dark": { en: "Dark", "zh-CN": "深色" },
  "auth.settings.system": { en: "System", "zh-CN": "跟随系统" },
  "auth.settings.language": { en: "Interface language", "zh-CN": "界面语言" },
} satisfies MessageCatalog;
