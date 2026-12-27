import type { ReactNode, SVGProps } from "react";
import { cn } from "@/lib/ui/cn";

type GlyphProps = SVGProps<SVGSVGElement> & { size?: number | string };
export type GlyphIcon = (props: GlyphProps) => React.JSX.Element;

// 24-unit optical grid. Shared construction lines keep small controls legible at 16px.
function glyph(name: string, drawing: ReactNode): GlyphIcon {
  function Glyph({ size = 20, className, strokeWidth = 1.8, ...props }: GlyphProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false"
        className={cn("soj-icon", className)}
        data-icon={name}
        {...props}
      >
        {drawing}
      </svg>
    );
  }
  Glyph.displayName = name;
  return Glyph;
}

const shade = { fill: "currentColor", fillOpacity: "var(--icon-shade, .15)" };
const solid = { fill: "currentColor", stroke: "none" };
const disc = <circle cx="12" cy="12" r="9" {...shade} />;
const body = <path d="M4 20v-1.3c0-3.1 3.4-5 8-5s8 1.9 8 5V20Z" {...shade} />;
const head = <circle cx="12" cy="7" r="4" {...shade} />;
const page = <path d="M5 5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM14 3v5h5" {...shade} />;
const rays = <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m-14.2 0 1.4-1.4M17.7 6.3l1.4-1.4" />;
const monitor = <rect x="2.5" y="4" width="19" height="14" rx="3.5" {...shade} />;
const tick = <path d="m7.9 12.4 2.8 2.7 5.8-6.2" />;
const glass = <><circle cx="10.4" cy="10.4" r="7.2" {...shade} /><path d="m15.7 15.7 5.1 5.1" strokeWidth="2.4" /></>;
const shield = <path d="m12 2 8 3.5V11c0 5.6-4.3 9-8 10.7C8.3 20 4 16.6 4 11V5.5Z" {...shade} />;
const alert = <><path d="M12 9v4" /><circle cx="12" cy="16.5" r="1" {...solid} /></>;

export const House = glyph("Home", <><path d="M3 11c0-1 .3-1.7 1.1-2.4l6.3-5.1a2.6 2.6 0 0 1 3.2 0l6.3 5.1C20.7 9.3 21 10 21 11v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" {...shade} /><path d="M9.5 21v-5a2.5 2.5 0 0 1 5 0v5" /><path d="M10 10.5h4" /></>);
export const Layers = glyph("Layers", <><path d="m12 2.5 9.5 5-9.5 5-9.5-5Z" {...shade} /><path d="m2.5 12 9.5 5 9.5-5m-19 4.5 9.5 5 9.5-5" /></>);
export const CodeXml = glyph("Code", <><path d="m7 7-5 5 5 5m10-10 5 5-5 5" /><path d="m14.1 3.5-4.2 17" strokeWidth="2.4" /></>);
export const SquareTerminal = glyph("Playground", <><rect x="2.4" y="3.5" width="19.2" height="17" rx="4.5" {...shade} /><path d="m7 9 3.5 3L7 15m6.5.2H17" /></>);
export const Terminal = glyph("Console", <path d="m4.3 5.7 6.4 6.3-6.4 6.3m9.5 0h6" strokeWidth="2.3" />);
export const Trophy = glyph("Contest", <><path d="M6.5 3.3h11v4.2c0 4.7-2.1 7.5-5.5 7.5s-5.5-2.8-5.5-7.5Z" {...shade} /><path d="M6.3 5.8H2.5c0 4.2 1.7 6.5 5.6 6.8m9.6-6.8h3.8c0 4.2-1.7 6.5-5.6 6.8M12 15v5.5m-4.5.2h9" /><path d="M10.5 7.5h3" /></>);
export const SquarePen = glyph("Author", <><path d="M12 4H7a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-5" {...shade} /><path d="M9 15.5 10 11l8-8a1.6 1.6 0 0 1 2.3 0l.8.8a1.6 1.6 0 0 1 0 2.3l-8 8ZM16.7 4.5l3.1 3" /></>);
export const LayoutDashboard = glyph("Admin", <><path d="M3 5a2 2 0 0 1 2-2h5v10H3ZM14 3h5a2 2 0 0 1 2 2v2h-7Zm0 8h7v8a2 2 0 0 1-2 2h-5ZM3 17h7v4H5a2 2 0 0 1-2-2Z" {...shade} /></>);
export const Grid2X2 = glyph("Matrix", <><rect x="3" y="3" width="7" height="7" rx="2" {...shade} /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" {...shade} /></>);
export const Search = glyph("Search", glass);
export const SearchX = glyph("SearchEmpty", <>{glass}<path d="m8.5 8.5 3.8 3.8m0-3.8-3.8 3.8" /></>);
export const Send = glyph("Send", <><path d="M3.1 9.4 20 3a.75.75 0 0 1 1 1l-6.6 16.9a.8.8 0 0 1-1.5 0l-3-6.8-6.8-3.2a.8.8 0 0 1 0-1.5Z" {...shade} /><path d="m10 14 6-6" /></>);
export const History = glyph("History", <><path d="M3.5 8.8A9 9 0 1 1 3 14" {...shade} /><path d="M3 4v5h5m4-2v5l3.4 2.3" /></>);
export const Clock3 = glyph("Clock", <>{disc}<path d="M12 6.8V12l3.7 2.6" /></>);
export const Timer = glyph("Stopwatch", <><circle cx="12" cy="13.5" r="8" {...shade} /><path d="M9.5 2.4h5M12 3v2.5m6.4 2.4 2-2M12 13.5l2.8-3.5" /></>);
export const CalendarDays = glyph("Calendar", <><rect x="3.4" y="5" width="17.2" height="16" rx="3.3" {...shade} /><path d="M3.5 10h17M8 2.5v4.3m8-4.3v4.3M8 14h1m3.5 0h1M8 17h1m3.5 0h1" /></>);
export const Activity = glyph("Activity", <path d="M2 12h4.5L10 4l4.2 16 3.2-8H22" />);
export const ChartNoAxesColumn = glyph("Ranking", <path d="M3 20v-9h4v9Zm7 0V4h4v16Zm7 0V8h4v12Z" {...shade} />);
export const Flag = glyph("Flag", <><path d="M5 21V3" /><path d="M5 4c5-2.5 9 2.5 15 0l-2 4.5 2 4.5c-6 2.5-10-2.5-15 0Z" {...shade} /></>);
export const Radio = glyph("Live", <><circle cx="12" cy="12" r="2.5" {...solid} /><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9m9-9a6.4 6.4 0 0 1 0 9M4.6 4.6a10.4 10.4 0 0 0 0 14.8m14.8-14.8a10.4 10.4 0 0 1 0 14.8" /></>);
export const Snowflake = glyph("Freeze", <path d="M12 2v20M3.4 7l17.2 10M3.4 17l17.2-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3.6-.5L7 6m10 12-.6-3.5L20 14m-13 4 .6-3.5L4 14m16-4-3.6-.5L17 6" />);
export const Copy = glyph("Copy", <><path d="M7.5 15H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v1.5" /><rect x="8.5" y="8.5" width="12.5" height="12.5" rx="3" {...shade} /></>);
export const FileText = glyph("Statement", <>{page}<path d="M9 12h6m-6 4h4" /></>);
export const FileCode2 = glyph("Solution", <>{page}<path d="m10.5 12-2 2.5 2 2.5m3-5 2 2.5-2 2.5" /></>);
export const FileArchive = glyph("Archive", <>{page}<path d="M10 4v2m0 3v2m-1.5 3h3v3h-3Z" /></>);
export const Inbox = glyph("Inbox", <path d="M2.6 13 6 5h12l3.4 8v4a2 2 0 0 1-2 2H4.6a2 2 0 0 1-2-2ZM3 13h5l1.5 3h5l1.5-3h5" {...shade} />);
export const Braces = glyph("Braces", <path d="M9 3c-3 0-3 1.6-3 4.5S5.7 12 3 12c2.7 0 3 1.6 3 4.5S6 21 9 21M15 3c3 0 3 1.6 3 4.5s.3 4.5 3 4.5c-2.7 0-3 1.6-3 4.5S18 21 15 21" />);
export const Cpu = glyph("Memory", <><rect x="5" y="5" width="14" height="14" rx="3" {...shade} /><path d="M9.5 9.5h5v5h-5ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3" /></>);
export const MessageSquareText = glyph("Feedback", <><path d="M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 3v-3a3 3 0 0 1-3-3Z" {...shade} /><path d="M7.5 9h9m-9 4h6" /></>);
export const Settings2 = glyph("Settings", <><path d="m12 2 2 2.5 3.2-.2.6 3.1 2.7 1.8-.9 3 .9 3-2.7 1.8-.6 3.1-3.2-.2-2 2.4-2-2.4-3.2.2-.6-3.1-2.7-1.8.9-3-.9-3 2.7-1.8.6-3.1 3.2.2Z" {...shade} /><circle cx="12" cy="12" r="3" /></>);
export const SlidersHorizontal = glyph("Filters", <><path d="M3 7h4m5 0h9M3 17h9m5 0h4" /><circle cx="9.5" cy="7" r="2.5" {...shade} /><circle cx="14.5" cy="17" r="2.5" {...shade} /></>);
export const Tag = glyph("Topic", <><path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7l9 9c.9.9.9 1.8 0 2.7l-5.8 5.8a1.9 1.9 0 0 1-2.7 0l-9-9Z" {...shade} /><circle cx="7.8" cy="7.8" r="1.5" {...solid} /></>);
export const Monitor = glyph("System", <>{monitor}<path d="M12 18v3m-3 0h6" /></>);
export const Sun = glyph("Sun", <>{rays}<circle cx="12" cy="12" r="5.1" {...shade} /></>);
export const Moon = glyph("Moon", <><path d="M20.6 14.8A9 9 0 1 1 9.2 3.4a8.5 8.5 0 0 0 11.4 11.4Z" {...shade} /><path d="m16.5 2 .9 2.6 2.6.9-2.6 1-.9 2.6-.9-2.6-2.6-1 2.6-.9Z" {...solid} /></>);
export const Sunrise = glyph("Dawn", <><path d="M2 17h20m-16 4h12M12 4v3M4 8l2.3 2.3M20 8l-2.3 2.3" /><path d="M6 17a6 6 0 0 1 12 0Z" {...shade} /></>);
export const Languages = glyph("Language", <><path d="M2.5 6.5h12M9 3v3.5m3 0c-.3 4.4-4.4 9.3-9 11M5 10.5a14 14 0 0 0 6 6m1.5 4L17 10l4.5 10.5M14 17h6" /></>);
export const Globe2 = glyph("World", <>{disc}<ellipse cx="12" cy="12" rx="4.1" ry="9" /><path d="M3 12h18" /></>);
export const ArrowLeft = glyph("Back", <path d="M20 12H4m7-7-7 7 7 7" />);
export const ArrowRight = glyph("Forward", <path d="M4 12h16m-7-7 7 7-7 7" />);
export const ArrowDown = glyph("Down", <path d="M12 4v16m-7-7 7 7 7-7" />);
export const ArrowUp = glyph("Up", <path d="M12 20V4m-7 7 7-7 7 7" />);
export const ArrowUpDown = glyph("Sort", <path d="M7.5 20V4m-4 4 4-4 4 4m5-4v16m-4-4 4 4 4-4" />);
export const ArrowUpRight = glyph("Open", <path d="M5 19 19 5M7 5h12v12" />);
export const CornerDownLeft = glyph("Enter", <path d="M20 5v6a3 3 0 0 1-3 3H4m5-5-5 5 5 5" />);
export const Menu = glyph("Menu", <path d="M3 5h18M3 12h18M3 19h13" />);
export const ChevronRight = glyph("Next", <path d="m9 5 7 7-7 7" />);
export const ChevronLeft = glyph("Previous", <path d="m15 5-7 7 7 7" />);
export const ChevronDown = glyph("Expand", <path d="m5 9 7 7 7-7" />);
export const Maximize = glyph("Maximize", <path d="M8 4H4v4m12-4h4v4M8 20H4v-4m12 0v4h-4" />);
export const Minimize = glyph("Restore", <path d="M4 8h4V4m12 4h-4V4M4 16h4v4m8 0v-4h4" />);
export const Play = glyph("Run", <path d="M6 5.5c0-1.5 1.2-2.2 2.5-1.4L19 10.5c1.3.8 1.3 2.2 0 3L8.5 20C7.2 20.8 6 20 6 18.5Z" fill="currentColor" />);
export const GripVertical = glyph("Handle", <path d="M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1" strokeWidth="3.2" />);
export const Plus = glyph("Add", <path d="M4 12h16M12 4v16" />);
export const Minus = glyph("Minus", <path d="M5 12h14" />);
export const X = glyph("Close", <path d="M5.5 5.5 18.5 18.5m0-13-13 13" />);
export const Check = glyph("Done", <path d="m4 12 5.5 5.5L20 6.8" />);
export const CircleCheck = glyph("Success", <>{disc}{tick}</>);
export const CircleX = glyph("Failure", <>{disc}<path d="m9 9 6 6m0-6-6 6" /></>);
export const CircleDashed = glyph("Attempted", <circle cx="12" cy="12" r="9" strokeDasharray="3.5 3.57" />);
export const LoaderCircle = glyph("Loading", <><circle cx="12" cy="12" r="9" opacity=".26" /><path d="M12 3a9 9 0 0 1 9 9" strokeWidth="2.7" /></>);
export const Info = glyph("Info", <>{disc}<path d="M12 16v-5m0-3v-.1" /></>);
export const Ban = glyph("Canceled", <>{disc}<path d="m6 6 12 12" /></>);
export const TriangleAlert = glyph("Warning", <><path d="M10.25 4.2a2 2 0 0 1 3.5 0L22 18.1c.5 1-.2 2.4-1.5 2.4h-17c-1.3 0-2-1.4-1.5-2.4Z" {...shade} />{alert}</>);
export const ShieldAlert = glyph("Restricted", <>{shield}{alert}</>);
export const ArrowDownToLine = glyph("Insert", <path d="M12 3v12m-5-5 5 5 5-5M4 20h16" />);
export const Download = glyph("Download", <path d="M12 3v11m-5-4 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />);
export const CloudUpload = glyph("Upload", <><path d="M7.5 18A5 5 0 1 1 6 8.4a6.5 6.5 0 0 1 12.4 1A4.4 4.4 0 0 1 17 18" {...shade} /><path d="M12 21V11m-3.5 3.5L12 11l3.5 3.5" /></>);
export const Eye = glyph("Visible", <><path d="M2 12c5.2-9.1 14.8-9.1 20 0-5.2 9.1-14.8 9.1-20 0Z" {...shade} /><circle cx="12" cy="12" r="3.3" /></>);
export const EyeOff = glyph("Hidden", <path d="m3 3 18 18M8 6.5A11 11 0 0 0 2 12c3.6 5.9 9 7.6 14 5.5M12 5.4c4 0 7.4 2 10 6.6-.6 1.2-1.4 2.1-2.2 2.9M9.6 9.6a3.4 3.4 0 0 0 4.8 4.8" />);
export const Link2 = glyph("Link", <path d="m9 7 2.9-2.9a5.6 5.6 0 0 1 8 8L17 15M7 9l-2.9 2.9a5.6 5.6 0 0 0 8 8L15 17M8.7 15.3l6.6-6.6" />);
export const Trash2 = glyph("Delete", <><path d="m5 7 1.1 12.2C6.2 20.4 7 21 8.2 21h7.6c1.2 0 2-.6 2.1-1.8L19 7Z" {...shade} /><path d="M3 7h18M9 7V3h6v4m-5 4v6m4-6v6" /></>);
export const ListChecks = glyph("Checks", <path d="m3 6 2 2 3-4m3 2h10M3 13l2 2 3-4m3 2h10M4 20h17" />);
export const RefreshCw = glyph("Refresh", <path d="M4 10a8.3 8.3 0 0 1 14.7-3l1.6 2m0-5v5h-5M20 14a8.3 8.3 0 0 1-14.7 3l-1.6-2m0 5v-5h5" />);
export const RotateCcw = glyph("Reset", <path d="M4 9a8.6 8.6 0 1 1 1 8M4 3.5V9h5.5" />);
export const Shuffle = glyph("Random", <path d="M3 6h2c7 0 6 12 13 12h3m-3-3 3 3-3 3M3 18h2c2.5 0 3.6-1.5 5-3.5m4-5C15.3 7.3 16.4 6 18 6h3m-3-3 3 3-3 3" />);
export const UserRound = glyph("Profile", <>{head}{body}</>);
export const CircleUserRound = glyph("Account", <>{disc}<circle cx="12" cy="10" r="3" /><path d="M5.5 18.1c1.4-2.3 3.7-3.3 6.5-3.3s5.1 1 6.5 3.3" /></>);
export const Users = glyph("Team", <><circle cx="9" cy="8" r="3.8" {...shade} /><path d="M2 20v-1c0-3 2.7-5 7-5s7 2 7 5v1Z" {...shade} /><path d="M15 4.5a3.5 3.5 0 0 1 0 7m2.5 3Q22 15.3 22 20" /></>);
export const UserRoundPlus = glyph("Register", <><circle cx="9" cy="8" r="4" {...shade} /><path d="M2 20c0-3.5 2.5-6 7-6 3.4 0 5.7 1.5 6.5 3.8M19 8v6m-3-3h6" /></>);
export const UserRoundSearch = glyph("UserSearch", <><circle cx="9.5" cy="7.5" r="4" {...shade} /><path d="M2 20c0-4 3-6 7.5-6" /><circle cx="16" cy="15" r="3.5" {...shade} /><path d="m18.6 17.6 3.2 3.2" /></>);
export const KeyRound = glyph("Key", <><circle cx="8.2" cy="8.2" r="5.4" {...shade} /><path d="M12.5 12.5 21 21m-5-5 2.6-2.6m.7 5.7 2.4-2.4" /></>);
export const LockKeyhole = glyph("Locked", <><rect x="4" y="10" width="16" height="11" rx="3" {...shade} /><path d="M7 10V8a5 5 0 1 1 10 0v2m-5 4v3" /></>);
export const LogIn = glyph("Login", <path d="M11 4h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7M3 12h11m-4-4 4 4-4 4" />);
export const LogOut = glyph("Logout", <path d="M13 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7m8-8H10m7-4 4 4-4 4" />);

export const PanelLeft = glyph("PanelLeft", <>
  <rect x="2.5" y="4" width="19" height="16" rx="3" />
  <path d="M9 4v16H5.5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" {...shade} />
  <path d="m16.5 9-3 3 3 3" />
</>);
export const RowsCompact = glyph("RowsCompact", <>
  <path d="M4 5h16M4 19h16" />
  <rect x="3" y="9" width="18" height="6" rx="1.5" {...shade} />
</>);
export const Columns = glyph("Columns", <>
  <rect x="3" y="4" width="18" height="16" rx="3" />
  <path d="M12 4v16h6a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3Z" {...shade} />
</>);
export const Kanban = glyph("Kanban", <>
  <rect x="2.5" y="4" width="5" height="16" rx="1.7" {...shade} />
  <rect x="9.5" y="4" width="5" height="10" rx="1.7" />
  <rect x="16.5" y="4" width="5" height="13" rx="1.7" />
</>);
export const Star = glyph("Star", <>
  <path d="M11.1 3.3a1 1 0 0 1 1.8 0L15.5 8l5.2 1a1 1 0 0 1 .5 1.7l-3.7 3.8.7 5.2a1 1 0 0 1-1.5 1L12 18.4l-4.7 2.3a1 1 0 0 1-1.5-1l.7-5.2-3.7-3.8A1 1 0 0 1 3.3 9l5.2-1Z" />
</>);
export const ArrowLeftRight = glyph("ArrowLeftRight", <path d="M3 8h17l-4-4M21 16H4l4 4" />);
export const Compare = glyph("Compare", <>
  <rect x="3" y="5" width="6" height="14" rx="2" {...shade} />
  <rect x="15" y="5" width="6" height="14" rx="2" />
  <path d="M12 2v20" strokeDasharray="2 3" />
</>);
