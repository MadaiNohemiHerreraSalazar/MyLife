import { CalendarDays, CheckSquare, GraduationCap, Heart, Home, KanbanSquare } from "lucide-react";

export const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/habits", label: "Habits", icon: CheckSquare },
  { to: "/projects", label: "Projects", icon: KanbanSquare },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/school", label: "School", icon: GraduationCap },
  { to: "/personal", label: "Me", icon: Heart },
] as const;
