import {
  CircleCheck, History, KeyRound, Layers, RefreshCw, SquarePen,
  SquareTerminal, Trophy, Users, type GlyphIcon,
} from "@/components/icons";
import type { AdminModuleKey } from "@/features/admin/modules";
import type { ManageModuleKey } from "@/features/manage/modules";

type ModuleKey = AdminModuleKey | ManageModuleKey;

export const moduleIcons = {
  languages: SquareTerminal,
  problems: Layers,
  contests: Trophy,
  users: Users,
  roles: KeyRound,
  audit: History,
  authoring: SquarePen,
  review: CircleCheck,
  rejudge: RefreshCw,
} satisfies Record<ModuleKey, GlyphIcon>;
