import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { LayoutDashboard, FolderKanban, Plus, LogOut, Sparkles, Globe, ShieldCheck, CreditCard } from "lucide-react";

const t = {
  id: { dashboard: "Dashboard", projects: "Projects", create: "Buat Project", logout: "Keluar", admin: "Admin", upgrade: "Upgrade Pro" },
  en: { dashboard: "Dashboard", projects: "Projects", create: "Create Project", logout: "Sign Out", admin: "Admin", upgrade: "Upgrade Pro" },
};

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const { lang, toggle } = useLang();
  const location = useLocation();
  const c = t[lang];

  const nav = [
    { to: "/dashboard", icon: LayoutDashboard, label: c.dashboard, testid: "sidebar-dashboard" },
    { to: "/projects", icon: FolderKanban, label: c.projects, testid: "sidebar-projects" },
    { to: "/projects/new", icon: Plus, label: c.create, testid: "sidebar-create" },
    ...(user?.plan === "free" ? [{ to: "/upgrade", icon: CreditCard, label: c.upgrade, testid: "sidebar-upgrade" }] : []),
    ...(user?.role === "admin" ? [{ to: "/admin", icon: ShieldCheck, label: c.admin, testid: "sidebar-admin" }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white flex">
      <aside className="hidden md:flex flex-col w-60 border-r border-white/10 fixed inset-y-0 left-0 bg-[#0D0D0F] z-30">
        <Link to="/" className="flex items-center gap-2.5 px-6 h-16 border-b border-white/10" data-testid="sidebar-logo">
          <span className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center"><Sparkles size={14} /></span>
          <span className="font-display font-bold text-sm">PRD CreativeAI</span>
        </Link>
        <nav className="flex-1 py-6 px-3 space-y-1">
          {nav.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link key={item.to} to={item.to} data-testid={item.testid}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors duration-150 ${active ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/20" : "text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent"}`}>
                <item.icon size={17} /> {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-white/10 space-y-3">
          <button onClick={toggle} className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white transition-colors" data-testid="app-lang-toggle">
            <Globe size={13} /> {lang === "id" ? "Bahasa Indonesia" : "English"}
          </button>
          <div className="flex items-center gap-3">
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-8 h-8 rounded-full border border-white/10" referrerPolicy="no-referrer" />
            ) : (
              <span className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold">{user?.name?.[0] || "U"}</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate" data-testid="user-name">{user?.name}</p>
              <p className="text-[10px] text-zinc-500 truncate">{user?.email}</p>
              <span className="inline-block mt-1 text-[9px] font-mono uppercase tracking-widest text-indigo-300 border border-indigo-500/30 bg-indigo-500/10 rounded-full px-2 py-0.5" data-testid="user-plan-badge">{user?.plan || "free"}</span>
            </div>
            <button onClick={logout} className="text-zinc-500 hover:text-red-400 transition-colors" data-testid="logout-btn" aria-label="Logout">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="md:hidden fixed top-0 inset-x-0 z-30 h-14 flex items-center justify-between px-4 glass">
        <Link to="/dashboard" className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center"><Sparkles size={12} /></span>
          <span className="font-display font-bold text-sm">PRD CreativeAI</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/projects" className="text-zinc-400 text-xs">Projects</Link>
          <Link to="/projects/new" className="text-zinc-400"><Plus size={16} /></Link>
          {user?.plan === "free" && <Link to="/upgrade" className="text-zinc-400" data-testid="mobile-upgrade-link"><CreditCard size={15} /></Link>}
          <button onClick={logout} className="text-zinc-400" data-testid="mobile-logout-btn"><LogOut size={15} /></button>
        </div>
      </div>

      <main className="flex-1 md:ml-60 pt-14 md:pt-0 min-h-screen">
        {children}
      </main>
    </div>
  );
}
