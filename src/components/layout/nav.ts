import {
  Bell,
  BookOpenCheck,
  CalendarCheck,
  ClipboardList,
  FileBarChart,
  GraduationCap,
  Home,
  LayoutDashboard,
  MessageSquareHeart,
  Palette,
  ScanLine,
  Sparkles,
  ScrollText,
  Settings,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  CalendarClock,
  NotebookPen,
  BellRing,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/api/types";

export interface NavItem {
  href: string;
  /** Key under "nav" in the messages files. */
  label: string;
  icon: LucideIcon;
  /** Shown in the phone's bottom tab bar (max 4 plus "More"). */
  tab?: boolean;
  /** The phase that builds this screen (placeholder until then). */
  phase: number;
}

export const NAV: Record<Role, NavItem[]> = {
  parent: [
    { href: "/parent", label: "home", icon: Home, tab: true, phase: 3 },
    { href: "/parent/homework", label: "homework", icon: NotebookPen, tab: true, phase: 3 },
    { href: "/parent/marks", label: "marks", icon: GraduationCap, tab: true, phase: 3 },
    { href: "/parent/alerts", label: "alerts", icon: Bell, tab: true, phase: 3 },
    { href: "/parent/attendance", label: "attendance", icon: CalendarCheck, phase: 3 },
    { href: "/parent/remarks", label: "remarks", icon: MessageSquareHeart, phase: 3 },
    { href: "/parent/sports", label: "sports", icon: Trophy, phase: 3 },
    { href: "/parent/meetings", label: "meetings", icon: CalendarClock, phase: 3 },
    { href: "/parent/settings", label: "settings", icon: Settings, phase: 3 },
  ],
  teacher: [
    { href: "/teacher", label: "today", icon: Home, tab: true, phase: 4 },
    { href: "/teacher/attendance", label: "attendance", icon: CalendarCheck, tab: true, phase: 4 },
    { href: "/teacher/homework", label: "homework", icon: NotebookPen, tab: true, phase: 4 },
    { href: "/teacher/tests", label: "tests", icon: BookOpenCheck, tab: true, phase: 4 },
    { href: "/teacher/scan", label: "scan", icon: ScanLine, phase: 4 },
    { href: "/teacher/ai-check", label: "liveCheck", icon: Sparkles, phase: 4 },
    { href: "/teacher/students", label: "students", icon: Users, phase: 4 },
    { href: "/teacher/remarks", label: "remarks", icon: MessageSquareHeart, phase: 4 },
    { href: "/teacher/meetings", label: "meetings", icon: CalendarClock, phase: 4 },
    { href: "/teacher/requests", label: "parentRequests", icon: UserPlus, phase: 4 },
  ],
  admin: [
    { href: "/admin", label: "dashboard", icon: LayoutDashboard, tab: true, phase: 5 },
    { href: "/admin/requests", label: "parentRequests", icon: UserCheck, tab: true, phase: 5 },
    { href: "/admin/students", label: "students", icon: Users, tab: true, phase: 5 },
    { href: "/admin/reports", label: "reports", icon: FileBarChart, tab: true, phase: 5 },
    { href: "/admin/teachers", label: "teachers", icon: UsersRound, phase: 5 },
    { href: "/admin/groups", label: "groups", icon: ClipboardList, phase: 5 },
    { href: "/admin/branding", label: "branding", icon: Palette, phase: 5 },
    { href: "/admin/notifications", label: "notifications", icon: BellRing, phase: 5 },
    { href: "/admin/audit", label: "audit", icon: ScrollText, phase: 5 },
  ],
};

export function roleFromPath(pathname: string): Role | null {
  const seg = pathname.split("/")[1];
  return seg === "parent" || seg === "teacher" || seg === "admin" ? seg : null;
}

export function isActive(pathname: string, href: string) {
  return href.split("/").length === 2 ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}
