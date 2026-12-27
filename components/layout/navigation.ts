import {
  CircleUserRound, SquareTerminal, Layers, History, House, LayoutDashboard, LogIn, Settings2,
  SquarePen, Trophy, UserRoundPlus, type GlyphIcon,
} from "@/components/icons";
import type { MessageKey } from "@/lib/i18n/messages";

export type Destination = {
  href: string;
  labelKey: MessageKey;
  icon: GlyphIcon;
  keywords?: string[];
};

export const mainPages: Destination[] = [
  { href: "/", labelKey: "nav.home", icon: House },
  { href: "/problems", labelKey: "nav.problems", icon: Layers, keywords: ["题库", "练习", "problem set"] },
  { href: "/playground", labelKey: "nav.playground", icon: SquareTerminal, keywords: ["编辑器", "运行", "editor", "run"] },
  { href: "/contests", labelKey: "nav.contests", icon: Trophy, keywords: ["竞赛", "competition"] },
];

export const workbench: Destination = { href: "/manage", labelKey: "nav.workbench", icon: SquarePen };
export const admin: Destination = { href: "/admin", labelKey: "nav.admin", icon: LayoutDashboard };

export const accountPages: Destination[] = [
  { href: "/me", labelKey: "nav.account.me", icon: CircleUserRound, keywords: ["profile", "个人中心"] },
  { href: "/submissions", labelKey: "nav.account.submissions", icon: History },
  { href: "/settings", labelKey: "nav.account.settings", icon: Settings2 },
];

export const guestPages: Destination[] = [
  { href: "/auth/login", labelKey: "nav.account.login", icon: LogIn },
  { href: "/auth/register", labelKey: "nav.account.register", icon: UserRoundPlus },
];
