import { motion } from "framer-motion";
import { useLang } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { Check } from "lucide-react";

const t = {
  id: {
    label: "HARGA",
    title: "Mulai gratis. Skala saat butuh.",
    plans: [
      { name: "Free", price: "Rp0", period: "/bulan", features: ["3 project", "PRD generation", "Agent prompt generation", "Export Markdown", "Bahasa ID & EN"], cta: "Mulai Gratis", popular: false },
      { name: "Pro", price: "Rp149rb", period: "/bulan", features: ["Project tanpa batas", "Regenerasi tanpa batas", "Version history", "Export PDF, DOCX, JSON", "Template PRD premium", "Priority support"], cta: "Segera Hadir", popular: true },
      { name: "Enterprise", price: "Custom", period: "", features: ["Semua fitur Pro", "Team workspace", "Custom AI model", "SSO & audit log", "SLA & dedicated support"], cta: "Hubungi Kami", popular: false },
    ],
    soon: "Segera",
  },
  en: {
    label: "PRICING",
    title: "Start free. Scale when you need to.",
    plans: [
      { name: "Free", price: "$0", period: "/month", features: ["3 projects", "PRD generation", "Agent prompt generation", "Markdown export", "ID & EN languages"], cta: "Start Free", popular: false },
      { name: "Pro", price: "$12", period: "/month", features: ["Unlimited projects", "Unlimited regenerations", "Version history", "PDF, DOCX, JSON export", "Premium PRD templates", "Priority support"], cta: "Coming Soon", popular: true },
      { name: "Enterprise", price: "Custom", period: "", features: ["Everything in Pro", "Team workspace", "Custom AI model", "SSO & audit log", "SLA & dedicated support"], cta: "Contact Us", popular: false },
    ],
    soon: "Soon",
  },
};

export default function Pricing() {
  const { lang } = useLang();
  const { login } = useAuth();
  const c = t[lang];
  return (
    <section id="pricing" className="border-t border-white/10 bg-[#0D0D0F] py-28" data-testid="pricing-section">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
          <p className="text-xs font-mono tracking-[0.3em] text-indigo-400 mb-4">{c.label}</p>
          <h2 className="font-display text-3xl md:text-5xl font-bold tracking-tight">{c.title}</h2>
        </motion.div>
        <div className="mt-14 grid md:grid-cols-3 gap-6">
          {c.plans.map((plan, i) => (
            <motion.div key={plan.name} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.55, delay: i * 0.1 }}
              className={`relative rounded-2xl p-8 card-hover ${plan.popular ? "bg-[#14141f] border border-indigo-500/50" : "bg-[#121212] border border-white/10"}`}>
              {plan.popular && (
                <span className="absolute -top-3 left-8 text-[10px] font-mono tracking-widest bg-indigo-600 text-white px-3 py-1 rounded-full">POPULAR</span>
              )}
              <h3 className="font-display font-bold text-lg">{plan.name}</h3>
              <p className="mt-4"><span className="font-display text-4xl font-black">{plan.price}</span><span className="text-zinc-500 text-sm">{plan.period}</span></p>
              <ul className="mt-7 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-zinc-400">
                    <Check size={14} className="text-indigo-400 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <button onClick={i === 0 ? login : undefined} disabled={i !== 0}
                className={`mt-8 w-full py-3 rounded-full text-sm font-semibold ${i === 0 ? "btn-primary" : "btn-ghost text-zinc-400 cursor-not-allowed opacity-60"}`}
                data-testid={`pricing-cta-${plan.name.toLowerCase()}`}>
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
