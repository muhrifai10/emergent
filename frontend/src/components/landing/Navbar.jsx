import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { Sparkles, Globe } from "lucide-react";

const t = {
  id: { features: "Fitur", how: "Cara Kerja", pricing: "Harga", faq: "FAQ", login: "Masuk", dashboard: "Dashboard", start: "Mulai Gratis" },
  en: { features: "Features", how: "How It Works", pricing: "Pricing", faq: "FAQ", login: "Sign In", dashboard: "Dashboard", start: "Start Free" },
};

export default function Navbar() {
  const { lang, toggle } = useLang();
  const { user, login } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const c = t[lang];

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 ${scrolled ? "backdrop-blur-xl bg-[#0A0A0A]/60 border-b border-white/10" : "bg-transparent border-b border-transparent"}`}>
      <nav className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5" data-testid="nav-logo">
          <span className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Sparkles size={16} className="text-white" />
          </span>
          <span className="font-display font-800 font-bold text-lg tracking-tight">PRD CreativeAI</span>
        </a>
        <div className="hidden md:flex items-center gap-8 text-sm text-zinc-400">
          <a href="#manifesto" className="hover:text-white transition-colors" data-testid="nav-how">{c.how}</a>
          <a href="#features" className="hover:text-white transition-colors" data-testid="nav-features">{c.features}</a>
          <a href="#pricing" className="hover:text-white transition-colors" data-testid="nav-pricing">{c.pricing}</a>
          <a href="#faq" className="hover:text-white transition-colors" data-testid="nav-faq">{c.faq}</a>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={toggle} className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors px-2 py-1.5 rounded-md border border-white/10" data-testid="lang-toggle">
            <Globe size={13} /> {lang.toUpperCase()}
          </button>
          {user ? (
            <Link to="/dashboard" className="btn-primary text-sm px-5 py-2 rounded-full font-semibold" data-testid="nav-dashboard-btn">{c.dashboard}</Link>
          ) : (
            <button onClick={login} className="btn-primary text-sm px-5 py-2 rounded-full font-semibold" data-testid="nav-login-btn">{c.login}</button>
          )}
        </div>
      </nav>
    </header>
  );
}
