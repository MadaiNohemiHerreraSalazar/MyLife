import { NavLink, Outlet } from "react-router-dom";
import { LogOut } from "lucide-react";
import { NAV } from "./nav";
import { useAuth } from "../../context/AuthContext";

export function AppLayout() {
  const { logout } = useAuth();

  return (
    <div className="mx-auto flex h-full max-w-7xl gap-4 p-0 md:p-4">
      {/* Desktop sidebar: soft pink panel */}
      <aside className="cozy-card hidden w-56 shrink-0 flex-col bg-[#f3d5de] p-4 text-cocoa-800 md:flex">
        <div className="mb-6 rounded-2xl border-2 border-cocoa/35 bg-[#fbe8ee] px-3 py-2 text-center font-display text-cocoa-800 shadow-cozy">
          <div className="text-xs text-cocoa-300">Welcome to</div>
          <div className="text-xl">Cozy Life</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-full px-4 py-2 font-display transition ${
                  isActive
                    ? "border border-cocoa/35 bg-cream-50 text-cocoa-800 shadow-cozy"
                    : "text-cocoa-800/85 hover:bg-[#fbe8ee]/80"
                }`
              }
            >
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={logout}
          className="flex items-center gap-2 rounded-2xl px-4 py-2 text-sm text-cocoa-800/80 hover:bg-[#fbe8ee]/80 hover:text-cocoa-800"
        >
          <LogOut size={16} /> Sign out
        </button>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto px-3 pb-24 pt-3 md:px-0 md:pb-4 md:pt-0">
        <Outlet />
      </main>

      {/* Mobile bottom bar: soft pink style */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t-2 border-cocoa/70 bg-[#fbe8ee] px-1 pt-1 md:hidden"
        style={{ paddingBottom: "calc(0.25rem + var(--safe-bottom))" }}
      >
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1 text-[11px] font-display ${
                isActive ? "bg-[#e89bb2] text-cocoa-800 shadow-cozy" : "text-cocoa"
              }`
            }
          >
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}