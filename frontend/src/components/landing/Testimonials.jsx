import { motion } from "framer-motion";
import { useLang } from "../../context/LanguageContext";

const t = {
  id: {
    label: "TESTIMONI",
    title: "Dipercaya builder dan tim produk.",
    items: [
      { img: "https://images.unsplash.com/photo-1560250097-0b93528c311a?crop=entropy&cs=srgb&fm=jpg&q=85&w=200", name: "Rendra Wijaya", role: "Founder, SaaS Studio", quote: "PRD yang dihasilkan lebih rapi dari yang biasa tim kami tulis dalam seminggu. Agent prompt-nya langsung saya paste ke Cursor dan hasilnya disiplin — frontend dulu, baru backend." },
      { img: "https://images.unsplash.com/photo-1580489944761-15a19d654956?crop=entropy&cs=srgb&fm=jpg&q=85&w=200", name: "Sarah Chen", role: "Product Manager", quote: "Bagian database schema dan API spec-nya detail banget. Developer kami bisa langsung kerja tanpa meeting klarifikasi berulang-ulang." },
    ],
  },
  en: {
    label: "TESTIMONIALS",
    title: "Trusted by builders and product teams.",
    items: [
      { img: "https://images.unsplash.com/photo-1560250097-0b93528c311a?crop=entropy&cs=srgb&fm=jpg&q=85&w=200", name: "Rendra Wijaya", role: "Founder, SaaS Studio", quote: "The generated PRD was cleaner than what our team usually writes in a week. I pasted the agent prompt straight into Cursor and it worked with discipline — frontend first, then backend." },
      { img: "https://images.unsplash.com/photo-1580489944761-15a19d654956?crop=entropy&cs=srgb&fm=jpg&q=85&w=200", name: "Sarah Chen", role: "Product Manager", quote: "The database schema and API spec sections are incredibly detailed. Our developers could start immediately without endless clarification meetings." },
    ],
  },
};

export default function Testimonials() {
  const { lang } = useLang();
  const c = t[lang];
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-28" data-testid="testimonials-section">
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
        <p className="text-xs font-mono tracking-[0.3em] text-indigo-400 mb-4">{c.label}</p>
        <h2 className="font-display text-3xl md:text-5xl font-bold tracking-tight">{c.title}</h2>
      </motion.div>
      <div className="mt-14 grid md:grid-cols-2 gap-6">
        {c.items.map((item, i) => (
          <motion.div key={item.name} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.55, delay: i * 0.1 }}
            className="bg-[#121212] border border-white/10 rounded-2xl p-9 card-hover">
            <p className="text-zinc-300 leading-relaxed text-[15px]">"{item.quote}"</p>
            <div className="mt-7 flex items-center gap-4">
              <img src={item.img} alt={item.name} className="w-11 h-11 rounded-full object-cover border border-white/10" />
              <div>
                <p className="font-semibold text-sm">{item.name}</p>
                <p className="text-zinc-500 text-xs">{item.role}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
