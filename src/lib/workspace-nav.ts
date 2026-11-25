import {
  LayoutDashboard,
  Building2,
  Images,
  Sparkles,
  ClipboardCheck,
  CalendarDays,
  UsersRound,
  Megaphone,
  ChartNoAxesCombined,
  Send,
  Users,
  Settings2,
} from "lucide-react";

export const workspaceNav = [
  {
    group: ["Обзор", "Overview"],
    items: [{ to: "/dashboard", label: ["Дашборд", "Dashboard"], icon: LayoutDashboard }],
  },
  {
    group: ["Инвентарь", "Inventory"],
    items: [
      { to: "/properties", label: ["Объекты", "Properties"], icon: Building2 },
      { to: "/media", label: ["Медиатека", "Media library"], icon: Images },
    ],
  },
  {
    group: ["Контент", "Content"],
    items: [
      { to: "/studio", label: ["AI-студия", "AI studio"], icon: Sparkles },
      { to: "/review", label: ["На проверке", "Review"], icon: ClipboardCheck },
      { to: "/calendar", label: ["Календарь", "Calendar"], icon: CalendarDays },
    ],
  },
  {
    group: ["Продажи", "Sales"],
    items: [
      { to: "/leads", label: ["Лиды", "Leads"], icon: UsersRound },
      { to: "/broadcasts", label: ["Рассылка", "Broadcast"], icon: Megaphone },
      { to: "/analytics", label: ["Аналитика", "Analytics"], icon: ChartNoAxesCombined },
    ],
  },
  {
    group: ["Система", "System"],
    items: [
      { to: "/channels", label: ["Каналы", "Channels"], icon: Send },
      { to: "/team", label: ["Команда", "Team"], icon: Users },
      { to: "/settings", label: ["Настройки", "Settings"], icon: Settings2 },
    ],
  },
] as const;
export type WorkspaceSection =
  | "dashboard"
  | "properties"
  | "media"
  | "studio"
  | "review"
  | "calendar"
  | "leads"
  | "broadcasts"
  | "analytics"
  | "channels"
  | "settings"
  | "pipeline";
