import { motion } from "framer-motion";
import { useLang } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { ArrowRight, Sparkles } from "lucide-react";

const t = {
  id: {
    title: "Berhenti menulis PRD dari nol.",
    sub: "Mulai dari ide, akhiri dengan blueprint yang siap dieksekusi AI coding agent.",
    cta: "Mulai Gratis Sekarang",
    rights: "Semua hak dilindungi.",
    tagline: "Build Better Products. Start With Better PRDs.",
  },
  en: {
    title: "Stop writing PRDs from scratch.",
    sub: "Start with an idea, end with a blueprint ready for AI coding agents to execute.",
    cta: "Start Free Now",
    rights: "All rights reserved.",
    tagline: "Build Better Products. Start With Better PRDs.",
  },
};

export default function CTAFooter() {
  const { lang } = useLang();
  const { login, user } = useAuth();
  const c = t[lang];
  return (
    <>
      <section className="relative border-t border-white/10 py-32 overflow-hidden" data-testid="cta-section">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-[700px] h-[400px] glow-indigo rounded-full" />
        </div>
        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7 }}
          className="relative max-w-3xl mx-auto px-6 text-center">
          <h2 className="font-display text-4xl md:text-6xl font-black tracking-tighter leading-tight">{c.title}</h2>
          <p className="mt-6 text-zinc-400 text-lg">{c.sub}</p>
          <button onClick={user ? () => (window.location.href = "/dashboard") : login}
            className="btn-primary group mt-10 px-9 py-4 rounded-full font-semibold text-sm inline-flex items-center gap-2" data-testid="footer-cta-btn">
            {c.cta} <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </motion.div>
      </section>
      <footer className="border-t border-white/10 py-12" data-testid="footer">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center"><Sparkles size={14} /></span>
            <span className="font-display font-bold">PRD CreativeAI</span>
          </div>
          <p className="text-zinc-500 text-xs italic">{c.tagline}</p>
          <p className="text-zinc-600 text-xs">© 2026 PRD CreativeAI. {c.rights}</p>
        </div>
      </footer>
    </>
  );
}
